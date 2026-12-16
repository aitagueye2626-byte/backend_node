import { randomUUID } from 'node:crypto';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { UniqueConstraintError } from 'sequelize';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError, BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { Course } from '../courses/course.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { User } from '../users/user.model.js';
import { LiveJoinRequest } from './live-join-request.model.js';
import { LiveSession } from './live-session.model.js';
/**
 * État de la fonctionnalité direct, sans jamais exposer de secret : permet à
 * l'API et au front de distinguer « pas activée » de « mal configurée » au lieu
 * de renvoyer une route introuvable.
 */
export function liveReadiness() {
    const credentialsConfigured = Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
    // `LIVE_FEATURE_ENABLED` n'est plus une condition d'activation à elle seule :
    // - valeur absente : mode automatique, le direct suit la présence des clés ;
    // - `false` explicite : interrupteur d'arrêt, même si les clés existent ;
    // - `true` : activé, à condition que les clés soient là.
    // Sans cela, un déploiement correctement configuré en LiveKit restait bloqué
    // par une variable d'activation oubliée.
    const flag = process.env.LIVE_FEATURE_ENABLED;
    const autoEnabled = flag === undefined;
    const featureEnabled = flag === 'false' ? false : credentialsConfigured || env.LIVE_FEATURE_ENABLED;
    return {
        featureEnabled,
        credentialsConfigured,
        autoEnabled,
        ready: featureEnabled && credentialsConfigured,
    };
}
export class LiveService {
    getRoomClient() {
        if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) {
            throw new AppError(503, 'LIVE_NOT_CONFIGURED', 'Le service vidéo n’est pas configuré. Contactez l’administrateur.');
        }
        const apiUrl = env.LIVEKIT_URL.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
        return new RoomServiceClient(apiUrl, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
    }
    getLiveKitConfig() {
        if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) {
            throw new AppError(503, 'LIVE_NOT_CONFIGURED', 'Le service vidéo n’est pas configuré. Contactez l’administrateur.');
        }
        return { url: env.LIVEKIT_URL, key: env.LIVEKIT_API_KEY, secret: env.LIVEKIT_API_SECRET };
    }
    async makeToken(session, identity, name, canPublish) {
        const { key, secret } = this.getLiveKitConfig();
        const accessToken = new AccessToken(key, secret, { identity, name, ttl: '10m' });
        accessToken.addGrant({
            roomJoin: true,
            room: session.roomName,
            canPublish,
            canSubscribe: true,
            canPublishData: true,
        });
        return { server_url: env.LIVEKIT_URL, token: await accessToken.toJwt() };
    }
    async getActive() {
        return LiveSession.findOne({ where: { activeSlot: 1, status: ['scheduled', 'live'] } });
    }
    async getCourseSummary(session) {
        const [course, teacher] = await Promise.all([
            Course.findByPk(session.courseId, { attributes: ['id', 'title', 'status'] }),
            User.findByPk(session.teacherId, { attributes: ['id', 'name'] }),
        ]);
        return { course, teacher };
    }
    async publicSessionSummary(session, includeLink = false) {
        const { course, teacher } = await this.getCourseSummary(session);
        return {
            id: session.id,
            course_id: session.courseId,
            course_title: course?.title ?? 'Cours',
            teacher_name: teacher?.name ?? 'Formateur',
            access_mode: session.accessMode,
            status: session.status,
            scheduled_start_at: session.scheduledStartAt,
            started_at: session.startedAt,
            scheduled_end_at: session.scheduledEndAt,
            ...(includeLink && session.publicToken ? { public_token: session.publicToken } : {}),
        };
    }
    async start(teacherId, courseId, accessMode, scheduledStartAtValue, scheduledEndAtValue) {
        this.getLiveKitConfig();
        const scheduledStartAt = new Date(scheduledStartAtValue);
        const scheduledEndAt = new Date(scheduledEndAtValue);
        const now = Date.now();
        if (!Number.isFinite(scheduledStartAt.getTime()) || scheduledStartAt.getTime() <= now - 60_000) {
            throw new BadRequestError('Choisis une date et une heure de début dans le présent ou dans le futur.');
        }
        if (!Number.isFinite(scheduledEndAt.getTime()) || scheduledEndAt.getTime() <= scheduledStartAt.getTime()) {
            throw new BadRequestError('La date et l’heure de fin doivent être après le début du live.');
        }
        const course = await Course.findByPk(courseId);
        if (!course || course.deletedAt)
            throw new NotFoundError('Cours introuvable.');
        if (course.teacherId !== teacherId)
            throw new ForbiddenError('Tu peux démarrer un live uniquement pour ton propre cours.', 'LIVE_COURSE_FORBIDDEN');
        if (course.status !== 'published')
            throw new BadRequestError('Publie le cours avant de démarrer un live.');
        if (await this.getActive())
            throw new ConflictError('Un live est déjà en cours. Termine-le avant d’en démarrer un autre.', undefined, 'LIVE_ALREADY_ACTIVE');
        const session = await LiveSession.create({
            teacherId,
            courseId,
            activeSlot: 1,
            roomName: `class-${randomUUID()}`,
            accessMode,
            publicToken: accessMode === 'enrolled' ? null : randomUUID(),
            status: scheduledStartAt.getTime() > now ? 'scheduled' : 'live',
            scheduledStartAt,
            startedAt: scheduledStartAt.getTime() > now ? null : new Date(),
            scheduledEndAt,
            endedAt: null,
        }).catch((error) => {
            if (error instanceof UniqueConstraintError) {
                throw new ConflictError('Un live vient d’être démarré. Un seul live peut être actif à la fois.', undefined, 'LIVE_ALREADY_ACTIVE');
            }
            throw error;
        });
        if (session.status === 'scheduled')
            return { session: await this.publicSessionSummary(session, true) };
        const host = await this.makeToken(session, `teacher-${teacherId}`, 'Formateur', true);
        return { session: await this.publicSessionSummary(session, true), ...host };
    }
    async currentForTeacher(teacherId) {
        const session = await this.getActive();
        if (!session || session.teacherId !== teacherId)
            return null;
        return this.publicSessionSummary(session, true);
    }
    async currentForLearner(userId) {
        const session = await this.getActive();
        if (!session || session.accessMode !== 'enrolled')
            return null;
        const enrollment = await Enrollment.findOne({ where: { userId, courseId: session.courseId } });
        if (!enrollment)
            return null;
        return this.publicSessionSummary(session);
    }
    async tokenForUser(userId, role) {
        const session = await this.getActive();
        if (!session)
            throw new NotFoundError('Aucun live n’est en cours.');
        if (session.status !== 'live')
            throw new BadRequestError('Le live n’a pas encore commencé.');
        if (session.teacherId === userId && role === 'teacher') {
            const teacher = await User.findByPk(userId, { attributes: ['name'] });
            return { session: await this.publicSessionSummary(session, true), ...(await this.makeToken(session, `teacher-${userId}`, teacher?.name ?? 'Formateur', true)) };
        }
        if (role !== 'learner' || session.accessMode !== 'enrolled')
            throw new ForbiddenError('Ce live n’est pas accessible à ton compte.', 'LIVE_FORBIDDEN');
        const enrollment = await Enrollment.findOne({ where: { userId, courseId: session.courseId } });
        if (!enrollment)
            throw new ForbiddenError('Tu n’es pas inscrit à ce cours.', 'LIVE_ENROLLMENT_REQUIRED');
        const learner = await User.findByPk(userId, { attributes: ['name'] });
        return { session: await this.publicSessionSummary(session), ...(await this.makeToken(session, `learner-${userId}`, learner?.name ?? 'Apprenant', true)) };
    }
    async joinPublic(publicToken, displayName) {
        const session = await LiveSession.findOne({ where: { publicToken, activeSlot: 1, status: 'live' } });
        if (!session || session.accessMode === 'enrolled')
            throw new NotFoundError('Ce lien de live est invalide ou expiré.');
        if (session.accessMode === 'public_direct') {
            return {
                status: 'accepted',
                session: await this.publicSessionSummary(session),
                ...(await this.makeToken(session, `guest-${randomUUID()}`, displayName, true)),
            };
        }
        const request = await LiveJoinRequest.create({
            liveId: session.id,
            displayName,
            userId: null,
            status: 'pending',
            decidedAt: null,
        });
        return { status: 'pending', ticket: request.ticket, session: await this.publicSessionSummary(session) };
    }
    async publicSessionForToken(publicToken) {
        const session = await LiveSession.findOne({ where: { publicToken, activeSlot: 1, status: ['scheduled', 'live'] } });
        if (!session || session.accessMode === 'enrolled')
            throw new NotFoundError('Ce lien de live est invalide ou expiré.');
        return this.publicSessionSummary(session);
    }
    async publicRequestStatus(publicToken, ticket) {
        const session = await LiveSession.findOne({ where: { publicToken, activeSlot: 1, status: 'live' } });
        if (!session || session.accessMode !== 'public_waiting')
            throw new NotFoundError('Ce live est terminé ou ce lien est invalide.');
        const request = await LiveJoinRequest.findOne({ where: { liveId: session.id, ticket } });
        if (!request)
            throw new NotFoundError('Demande introuvable.');
        if (request.status !== 'accepted')
            return { status: request.status, session: await this.publicSessionSummary(session) };
        return {
            status: 'accepted',
            session: await this.publicSessionSummary(session),
            ...(await this.makeToken(session, `guest-${request.id}`, request.displayName, true)),
        };
    }
    async listRequests(teacherId) {
        const session = await this.getActive();
        if (!session || session.status !== 'live' || session.teacherId !== teacherId)
            throw new NotFoundError('Aucun live actif dans ton espace.');
        const requests = await LiveJoinRequest.findAll({ where: { liveId: session.id, status: 'pending' }, order: [['createdAt', 'ASC']] });
        return requests.map((request) => ({ id: request.id, name: request.displayName, requested_at: request.createdAt }));
    }
    async decideRequest(teacherId, requestId, status) {
        const session = await this.getActive();
        if (!session || session.status !== 'live' || session.teacherId !== teacherId)
            throw new NotFoundError('Aucun live actif dans ton espace.');
        const request = await LiveJoinRequest.findOne({ where: { id: requestId, liveId: session.id, status: 'pending' } });
        if (!request)
            throw new NotFoundError('Cette demande n’est plus en attente.');
        request.status = status;
        request.decidedAt = new Date();
        await request.save();
        return { id: request.id, status: request.status };
    }
    async end(teacherId) {
        const session = await this.getActive();
        if (!session || session.teacherId !== teacherId)
            throw new NotFoundError('Aucun live actif dans ton espace.');
        await this.finish(session);
        return { message: 'Le live est terminé.' };
    }
    async finish(session) {
        await session.update({ status: 'ended', activeSlot: null, endedAt: new Date(), publicToken: null });
        await LiveJoinRequest.update({ status: 'rejected', decidedAt: new Date() }, { where: { liveId: session.id, status: 'pending' } });
        try {
            await this.getRoomClient().deleteRoom(session.roomName);
        }
        catch (error) {
            logger.warn({ error, liveId: session.id }, 'Le salon LiveKit n’a pas pu être fermé après la fin du live.');
        }
    }
    async endScheduledLiveIfDue() {
        const session = await this.getActive();
        if (!session)
            return;
        const now = Date.now();
        if (session.status === 'scheduled' && session.scheduledEndAt && session.scheduledEndAt.getTime() <= now) {
            await this.finish(session);
            logger.info({ liveId: session.id }, 'Le live programmé a expiré avant son démarrage.');
            return;
        }
        if (session.status === 'scheduled' && session.scheduledStartAt.getTime() <= now) {
            await session.update({ status: 'live', startedAt: session.scheduledStartAt });
            logger.info({ liveId: session.id }, 'Le live programmé a démarré automatiquement.');
        }
        if (session.status === 'live' && session.scheduledEndAt && session.scheduledEndAt.getTime() <= now) {
            await this.finish(session);
            logger.info({ liveId: session.id }, 'Le live a été terminé automatiquement à l’heure prévue.');
        }
    }
}
export const liveService = new LiveService();
//# sourceMappingURL=live.service.js.map