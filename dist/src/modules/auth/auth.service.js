import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { BadRequestError, ConflictError, ForbiddenError, GoneError, NotFoundError, TooManyRequestsError, UnauthorizedError, } from '../../shared/errors.js';
import { hashPassword, verifyPassword } from '../../shared/password.js';
import { generateOpaqueToken, hashText, hashToken, signAccessToken, signRefreshToken, tokenExpiration, tokenLifetimeSeconds, verifyRefreshToken, } from '../../shared/token.js';
import { UserRepository, } from '../users/user.repository.js';
import { AuthAuditRepository, } from './auth-audit.repository.js';
import { createMailService } from './mail.service.js';
import { OneTimeTokenRepository, } from './one-time-token.repository.js';
import { RefreshTokenRepository, } from './refresh-token.repository.js';
const dummyPasswordHash = hashPassword('InvalidPassword123!');
export class AuthService {
    users;
    refreshTokens;
    oneTimeTokens;
    audit;
    mail;
    constructor(users = new UserRepository(), refreshTokens = new RefreshTokenRepository(), oneTimeTokens = new OneTimeTokenRepository(), audit = new AuthAuditRepository(), mail = createMailService()) {
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.oneTimeTokens = oneTimeTokens;
        this.audit = audit;
        this.mail = mail;
    }
    async register(input, context) {
        if (await this.users.findByEmail(input.email)) {
            throw new ConflictError('Cette adresse email possède déjà un compte.', undefined, 'EMAIL_ALREADY_USED');
        }
        const user = await this.users.create({
            name: input.name,
            email: input.email,
            passwordHash: await hashPassword(input.password),
            role: 'learner',
        });
        logger.info({ userId: user.id, name: user.name, message: 'nouveau compte créé' }, 'Inscription réussie');
        const verificationToken = await this.issueOneTimeToken(user.id, 'verify_email', env.EMAIL_VERIFICATION_TTL_MINUTES, context, user.email);
        await this.mail.sendEmailVerification(user, verificationToken);
        const tokens = await this.issueTokens(user, context);
        await this.recordAudit('auth.registered', 'success', user.id, user.email, context);
        return {
            user: user.toSafeJSON(),
            ...tokens,
            verification_required: true,
            message: 'Consultez votre messagerie pour vérifier votre adresse.',
            ...(env.AUTH_EXPOSE_DEBUG_TOKENS
                ? { debug: { verification_token: verificationToken } }
                : {}),
        };
    }
    async login(input, context) {
        const user = await this.users.findByEmail(input.email);
        const hash = user?.passwordHash ?? (await dummyPasswordHash);
        const validPassword = await verifyPassword(input.password, hash);
        const now = new Date();
        const lockMessage = `Ce compte est temporairement verrouillé après plusieurs tentatives. Réessaie après le délai de ${env.LOGIN_LOCK_MINUTES} min.`;
        if (user?.lockedUntil && user.lockedUntil > now) {
            await this.recordAudit('auth.login.failed', 'failure', user.id, user.email, context, {
                reason: 'locked',
            });
            throw new TooManyRequestsError(lockMessage);
        }
        if (!user || !validPassword || !user.isActive) {
            if (user && user.isActive && !validPassword) {
                const attempts = user.failedLoginAttempts + 1;
                const lockedUntil = attempts >= env.LOGIN_MAX_ATTEMPTS
                    ? new Date(now.getTime() + env.LOGIN_LOCK_MINUTES * 60_000)
                    : null;
                await this.users.recordLoginFailure(user.id, attempts, lockedUntil);
                await this.recordAudit('auth.login.failed', 'failure', user.id, user.email, context, {
                    reason: lockedUntil ? 'too_many_attempts' : 'invalid_credentials',
                });
                if (lockedUntil)
                    throw new TooManyRequestsError(lockMessage);
            }
            else {
                await this.recordAudit('auth.login.failed', 'failure', user?.id, input.email, context, {
                    reason: 'invalid_credentials',
                });
            }
            throw new UnauthorizedError('Email ou mot de passe incorrect.', 'INVALID_CREDENTIALS');
        }
        const updatedUser = (await this.users.recordLoginSuccess(user.id, now)) ?? user;
        const tokens = await this.issueTokens(updatedUser, context);
        await this.recordAudit('auth.login.succeeded', 'success', user.id, user.email, context, {
            session_id: tokens.session_id,
        });
        return { user: updatedUser.toSafeJSON(), ...tokens };
    }
    async refresh(rawToken, context) {
        let payload;
        try {
            payload = verifyRefreshToken(rawToken);
        }
        catch {
            throw new UnauthorizedError('Le jeton de renouvellement est invalide ou expiré.', 'INVALID_REFRESH_TOKEN');
        }
        const current = await this.refreshTokens.findByHash(hashToken(rawToken));
        if (!current ||
            current.userId !== payload.sub ||
            current.sessionId !== payload.sid ||
            current.jwtId !== payload.jti) {
            throw new UnauthorizedError('Session de renouvellement introuvable.', 'INVALID_REFRESH_TOKEN');
        }
        if (current.replacedById || current.revokeReason === 'rotated') {
            await this.handleRefreshReuse(current.userId, current.sessionId, context);
        }
        if (current.revokedAt) {
            throw new UnauthorizedError('Cette session a été révoquée.', 'SESSION_REVOKED');
        }
        if (current.expiresAt <= new Date()) {
            throw new UnauthorizedError('Cette session a expiré.', 'INVALID_REFRESH_TOKEN');
        }
        const user = await this.users.findById(payload.sub);
        if (!user?.isActive) {
            throw new UnauthorizedError('Ce compte n’est plus actif.', 'ACCOUNT_DISABLED');
        }
        if (user.authVersion !== payload.ver) {
            await this.refreshTokens.revokeFamily(current.sessionId, 'auth_version_changed');
            throw new UnauthorizedError('Cette session a été révoquée.', 'SESSION_REVOKED');
        }
        const next = this.buildRefreshRecord(user.id, current.sessionId, user.authVersion, context);
        const rotated = await this.refreshTokens.rotate(current.id, next.record);
        if (!rotated)
            await this.handleRefreshReuse(user.id, current.sessionId, context);
        await this.recordAudit('auth.token.refreshed', 'success', user.id, user.email, context, {
            session_id: current.sessionId,
        });
        return this.tokenPair(user, current.sessionId, next.rawToken);
    }
    async logout(rawToken, context) {
        const current = await this.refreshTokens.findByHash(hashToken(rawToken));
        if (!current)
            return;
        await this.refreshTokens.revokeFamily(current.sessionId, 'logout');
        const user = await this.users.findById(current.userId);
        await this.recordAudit('auth.logout', 'success', current.userId, user?.email, context, {
            session_id: current.sessionId,
        });
    }
    async logoutAll(userId, context) {
        const user = await this.requireUser(userId);
        await this.refreshTokens.revokeAllForUser(userId, 'logout_all');
        await this.users.bumpAuthVersion(userId);
        await this.recordAudit('auth.logout_all', 'success', userId, user.email, context);
    }
    async me(userId) {
        return (await this.requireUser(userId)).toSafeJSON();
    }
    async updateProfile(userId, name) {
        const user = await this.users.updateName(userId, name);
        if (!user)
            throw new NotFoundError('Utilisateur introuvable.');
        return user.toSafeJSON();
    }
    async changePassword(userId, input, context) {
        const user = await this.requireUser(userId);
        if (!(await verifyPassword(input.current_password, user.passwordHash))) {
            throw new UnauthorizedError('Le mot de passe actuel est incorrect.', 'INVALID_PASSWORD');
        }
        if (await verifyPassword(input.password, user.passwordHash)) {
            throw new BadRequestError('Le nouveau mot de passe doit être différent de l’ancien.');
        }
        await this.users.updatePassword(userId, await hashPassword(input.password), new Date());
        await this.oneTimeTokens.invalidateForUser(userId, 'reset_password');
        await this.refreshTokens.revokeAllForUser(userId, 'password_changed');
        await this.recordAudit('auth.password.changed', 'success', userId, user.email, context);
        return { message: 'Mot de passe modifié. Reconnectez-vous sur vos appareils.' };
    }
    async forgotPassword(email, context) {
        const user = await this.users.findByEmail(email);
        let rawToken;
        if (user?.isActive) {
            rawToken = await this.issueOneTimeToken(user.id, 'reset_password', env.PASSWORD_RESET_TTL_MINUTES, context, `reset:${user.authVersion}`);
            // La réponse de récupération ne doit pas dépendre de la latence ni de la
            // disponibilité du serveur SMTP : cela révélerait si l'adresse existe.
            // Une file d'attente persistante reste préférable en production ; ce
            // lancement asynchrone constitue le repli sûr du kit pédagogique.
            void Promise.resolve()
                .then(() => this.mail.sendPasswordReset(user, rawToken))
                .catch((error) => {
                logger.warn({ error, userId: user.id }, 'Impossible d’envoyer l’email de réinitialisation du mot de passe.');
            });
            await this.recordAudit('auth.password.reset_requested', 'success', user.id, user.email, context);
        }
        else {
            await this.recordAudit('auth.password.reset_requested', 'success', undefined, email, context);
        }
        return {
            message: 'Si cette adresse existe, un lien de réinitialisation a été envoyé.',
            ...(env.AUTH_EXPOSE_DEBUG_TOKENS && rawToken
                ? { debug: { reset_token: rawToken } }
                : {}),
        };
    }
    async resetPassword(input, context) {
        const token = await this.oneTimeTokens.findByHash(hashToken(input.token), 'reset_password');
        if (!token || token.consumedAt || token.expiresAt <= new Date()) {
            throw new GoneError();
        }
        const user = await this.requireUser(token.userId);
        if (!user.isActive ||
            !token.contextHash ||
            token.contextHash !== hashText(`reset:${user.authVersion}`)) {
            throw new GoneError();
        }
        if (await verifyPassword(input.password, user.passwordHash)) {
            throw new BadRequestError('Le nouveau mot de passe doit être différent de l’ancien.');
        }
        const passwordHash = await hashPassword(input.password);
        // Valider toutes les préconditions avant la consommation atomique. Ainsi,
        // une erreur corrigeable (par exemple le même mot de passe) ne détruit pas
        // un lien encore valable.
        if (!(await this.oneTimeTokens.claim(token.id)))
            throw new GoneError();
        await this.users.updatePassword(user.id, passwordHash, new Date());
        await this.refreshTokens.revokeAllForUser(user.id, 'password_reset');
        await this.recordAudit('auth.password.reset', 'success', user.id, user.email, context);
        return { message: 'Mot de passe réinitialisé. Vous pouvez maintenant vous connecter.' };
    }
    async resendVerification(userId, context) {
        const user = await this.requireUser(userId);
        if (user.emailVerifiedAt) {
            return { message: 'Cette adresse email est déjà vérifiée.' };
        }
        const rawToken = await this.issueOneTimeToken(user.id, 'verify_email', env.EMAIL_VERIFICATION_TTL_MINUTES, context, user.email);
        await this.mail.sendEmailVerification(user, rawToken);
        await this.recordAudit('auth.email.verification_requested', 'success', user.id, user.email, context);
        return {
            message: 'Un nouveau lien de vérification a été envoyé.',
            ...(env.AUTH_EXPOSE_DEBUG_TOKENS
                ? { debug: { verification_token: rawToken } }
                : {}),
        };
    }
    async verifyEmail(rawToken, context) {
        const token = await this.oneTimeTokens.findByHash(hashToken(rawToken), 'verify_email');
        if (!token || token.consumedAt || token.expiresAt <= new Date())
            throw new GoneError();
        const user = await this.requireUser(token.userId);
        if (!user.isActive || !token.contextHash || token.contextHash !== hashText(user.email)) {
            throw new GoneError();
        }
        // Ne consommer le lien qu'après avoir vérifié que sa cible existe encore.
        if (!(await this.oneTimeTokens.claim(token.id)))
            throw new GoneError();
        await this.users.markEmailVerified(user.id, new Date());
        await this.recordAudit('auth.email.verified', 'success', user.id, user.email, context);
        return { message: 'Adresse email vérifiée avec succès.' };
    }
    async changeEmail(userId, input, context) {
        const user = await this.requireUser(userId);
        if (!(await verifyPassword(input.current_password, user.passwordHash))) {
            throw new UnauthorizedError('Le mot de passe actuel est incorrect.', 'INVALID_PASSWORD');
        }
        if (input.email === user.email)
            throw new BadRequestError('Cette adresse est déjà utilisée par ce compte.');
        if (await this.users.findByEmail(input.email)) {
            throw new ConflictError('Cette adresse email est déjà utilisée.', undefined, 'EMAIL_ALREADY_USED');
        }
        const updated = await this.users.changeEmail(user.id, input.email);
        if (!updated)
            throw new NotFoundError('Utilisateur introuvable.');
        await this.oneTimeTokens.invalidateForUser(user.id, 'reset_password');
        await this.refreshTokens.revokeAllForUser(user.id, 'email_changed');
        const rawToken = await this.issueOneTimeToken(user.id, 'verify_email', env.EMAIL_VERIFICATION_TTL_MINUTES, context, updated.email);
        await this.mail.sendEmailVerification(updated, rawToken);
        await this.recordAudit('auth.email.changed', 'success', user.id, updated.email, context);
        return {
            user: updated.toSafeJSON(),
            message: 'Adresse modifiée. Vérifiez-la puis reconnectez-vous.',
            ...(env.AUTH_EXPOSE_DEBUG_TOKENS
                ? { debug: { verification_token: rawToken } }
                : {}),
        };
    }
    async listSessions(userId, currentSessionId) {
        const sessions = await this.refreshTokens.listActiveByUser(userId);
        return sessions.map((session) => session.toSessionJSON(currentSessionId));
    }
    async revokeSession(userId, sessionId, context) {
        const revoked = await this.refreshTokens.revokeSession(userId, sessionId, 'user_revoked');
        if (!revoked)
            throw new NotFoundError('Session active introuvable.');
        const user = await this.requireUser(userId);
        await this.recordAudit('auth.session.revoked', 'success', userId, user.email, context, {
            session_id: sessionId,
        });
        return { message: 'Session révoquée.' };
    }
    async deactivateAccount(userId, currentPassword, context) {
        const user = await this.requireUser(userId);
        if (user.role === 'admin') {
            throw new ForbiddenError('Un administrateur doit faire désactiver son compte par un autre administrateur.');
        }
        if (!(await verifyPassword(currentPassword, user.passwordHash))) {
            throw new UnauthorizedError('Le mot de passe actuel est incorrect.', 'INVALID_PASSWORD');
        }
        await this.users.updateActive(userId, false);
        await this.refreshTokens.revokeAllForUser(userId, 'account_deactivated');
        await this.oneTimeTokens.invalidateForUser(userId);
        await this.recordAudit('auth.account.deactivated', 'success', userId, user.email, context);
        return { message: 'Compte désactivé.' };
    }
    async issueTokens(user, context) {
        const sessionId = randomUUID();
        const refresh = this.buildRefreshRecord(user.id, sessionId, user.authVersion, context);
        await this.refreshTokens.create(refresh.record);
        return this.tokenPair(user, sessionId, refresh.rawToken);
    }
    tokenPair(user, sessionId, refreshToken) {
        const accessToken = signAccessToken(user, sessionId);
        return {
            access_token: accessToken,
            refresh_token: refreshToken,
            token_type: 'Bearer',
            expires_in: tokenLifetimeSeconds(accessToken),
            session_id: sessionId,
        };
    }
    buildRefreshRecord(userId, sessionId, authVersion, context) {
        const signed = signRefreshToken(userId, sessionId, authVersion);
        return {
            rawToken: signed.token,
            record: {
                userId,
                sessionId,
                tokenHash: hashToken(signed.token),
                jwtId: signed.jti,
                expiresAt: tokenExpiration(signed.token),
                userAgent: context.userAgent ?? null,
                ipAddress: context.ipAddress ?? null,
                lastUsedAt: new Date(),
            },
        };
    }
    async issueOneTimeToken(userId, purpose, ttlMinutes, context, contextValue) {
        if (!contextValue) {
            throw new Error('Un contexte cible est obligatoire pour un jeton à usage unique.');
        }
        const rawToken = generateOpaqueToken();
        await this.oneTimeTokens.issue({
            userId,
            purpose,
            tokenHash: hashToken(rawToken),
            contextHash: contextValue ? hashText(contextValue) : null,
            expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
            requestedIp: context.ipAddress ?? null,
        });
        return rawToken;
    }
    async handleRefreshReuse(userId, sessionId, context) {
        await this.refreshTokens.revokeFamily(sessionId, 'reuse_detected', true);
        const user = await this.users.bumpAuthVersion(userId);
        await this.recordAudit('auth.refresh.reuse_detected', 'failure', userId, user?.email, context, {
            session_id: sessionId,
        });
        throw new UnauthorizedError('Réutilisation d’un ancien jeton détectée. La session a été révoquée.', 'TOKEN_REUSE_DETECTED');
    }
    async requireUser(userId) {
        const user = await this.users.findById(userId);
        if (!user)
            throw new NotFoundError('Utilisateur introuvable.');
        return user;
    }
    async recordAudit(eventType, status, userId, email, context, metadata) {
        try {
            await this.audit.create({
                userId: userId ?? null,
                eventType,
                status,
                emailHash: email ? hashText(email) : null,
                ipAddress: context.ipAddress ?? null,
                userAgent: context.userAgent ?? null,
                metadata: metadata ?? null,
            });
        }
        catch (error) {
            logger.warn({ error, eventType }, 'Impossible d’écrire l’événement d’audit.');
        }
    }
}
//# sourceMappingURL=auth.service.js.map