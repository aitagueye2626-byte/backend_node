import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
export function signAccessToken(user, sessionId) {
    return jwt.sign({
        email: user.email,
        role: user.role,
        type: 'access',
        ver: user.authVersion,
        sid: sessionId,
    }, env.JWT_ACCESS_SECRET, {
        subject: user.id,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    });
}
export function signRefreshToken(userId, sessionId, authVersion) {
    const jti = randomUUID();
    const token = jwt.sign({ type: 'refresh', sid: sessionId, ver: authVersion }, env.JWT_REFRESH_SECRET, {
        subject: userId,
        jwtid: jti,
        expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    });
    return { token, jti };
}
export function verifyAccessToken(token) {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (payload.type !== 'access' ||
        !payload.sub ||
        !payload.sid ||
        !Number.isInteger(payload.ver)) {
        throw new Error('Type de jeton invalide.');
    }
    return payload;
}
export function verifyRefreshToken(token) {
    const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
    if (payload.type !== 'refresh' ||
        !payload.sub ||
        !payload.jti ||
        !payload.sid ||
        !Number.isInteger(payload.ver)) {
        throw new Error('Type de jeton invalide.');
    }
    return payload;
}
export function hashToken(token) {
    return createHash('sha256').update(token).digest('hex');
}
export function hashText(value) {
    return createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}
export function generateOpaqueToken() {
    return randomBytes(32).toString('base64url');
}
export function tokenExpiration(token) {
    const decoded = jwt.decode(token);
    if (!decoded?.exp)
        throw new Error('Le jeton ne contient pas de date d’expiration.');
    return new Date(decoded.exp * 1000);
}
export function tokenLifetimeSeconds(token) {
    const decoded = jwt.decode(token);
    if (!decoded?.exp || !decoded.iat)
        return 0;
    return decoded.exp - decoded.iat;
}
//# sourceMappingURL=token.js.map