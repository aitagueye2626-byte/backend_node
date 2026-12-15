import { logger } from '../../config/logger.js';
import { Op } from 'sequelize';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { Course } from '../courses/course.model.js';
import { User } from '../users/user.model.js';
export class EnrollmentService {
    async enrollUser(courseId, userId) {
        const course = await Course.findByPk(courseId);
        if (!course) {
            throw new NotFoundError('Cours introuvable.');
        }
        if (course.status !== 'published') {
            throw new BadRequestError('Ce cours n\'est pas encore publié.');
        }
        const existingEnrollment = await Enrollment.findOne({
            where: { userId, courseId },
        });
        if (existingEnrollment) {
            throw new BadRequestError('Vous êtes déjà inscrit à ce cours.');
        }
        const enrollment = await Enrollment.create({
            userId,
            courseId,
            enrolledAt: new Date(),
        });
        logger.info({ enrollmentId: enrollment.id, courseId, userId }, 'Inscription créée.');
        return enrollment;
    }
    async listEnrollments(courseId) {
        const enrollments = await Enrollment.findAll({
            where: { courseId },
            include: [
                {
                    model: User,
                    as: 'user',
                    attributes: ['id', 'name', 'email'],
                },
            ],
            order: [['enrolledAt', 'DESC']],
        });
        return enrollments;
    }
    async listMyEnrollments(userId) {
        const enrollments = await Enrollment.findAll({
            where: { userId },
            include: [
                {
                    model: Course,
                    as: 'course',
                    attributes: ['id', 'title', 'status', 'category'],
                    include: [
                        {
                            model: User,
                            as: 'teacher',
                            attributes: ['name'],
                        },
                    ],
                },
            ],
            order: [['enrolledAt', 'DESC']],
        });
        return enrollments;
    }
    async enrollStudents(actor, courseId, userIds) {
        const course = await Course.findByPk(courseId);
        if (!course) {
            throw new NotFoundError('Cours introuvable.');
        }
        const isOwner = course.teacherId === actor.userId;
        if (actor.role !== 'admin' && !(actor.role === 'teacher' && isOwner)) {
            throw new ForbiddenError('Seul l’administrateur ou le teacher propriétaire du cours peut y ajouter des étudiants.', 'ENROLLMENT_FORBIDDEN');
        }
        const resolved = await this.resolveUserIds(userIds);
        if (resolved.unknown.length > 0) {
            throw new BadRequestError('Certains utilisateurs sont introuvables.', {
                unknownIds: resolved.unknown,
            });
        }
        const users = await User.findAll({
            where: { id: resolved.ids },
            attributes: ['id', 'role'],
        });
        const foundIds = new Set(users.map((user) => user.id));
        const unknownIds = resolved.ids.filter((id) => !foundIds.has(id));
        if (unknownIds.length > 0) {
            throw new BadRequestError('Certains utilisateurs sont introuvables.', { unknownIds });
        }
        const existing = await Enrollment.findAll({
            where: { courseId },
            attributes: ['userId'],
        });
        const alreadyEnrolled = new Set(existing.map((enrollment) => enrollment.userId));
        const targetIds = [...new Set(resolved.ids)];
        const toCreate = targetIds.filter((id) => !alreadyEnrolled.has(id));
        if (toCreate.length > 0) {
            const now = new Date();
            await Enrollment.bulkCreate(toCreate.map((userId) => ({ userId, courseId, enrolledAt: now })), { ignoreDuplicates: true });
            logger.info({ courseId, actorId: actor.userId, added: toCreate.length }, 'Inscriptions ajoutées au cours.');
        }
        return {
            added: toCreate.length,
            courseTitle: course.title,
        };
    }
    async resolveUserIds(values) {
        const ranks = values.filter((value) => /^\d+$/.test(value)).map(Number);
        const uuids = values.filter((value) => !/^\d+$/.test(value));
        if (ranks.length === 0 && uuids.length === 0)
            return { ids: [], unknown: [] };
        const users = await User.findAll({
            attributes: ['id', 'userId'],
            where: {
                [Op.or]: [
                    ...(uuids.length ? [{ id: { [Op.in]: uuids } }] : []),
                    ...(ranks.length ? [{ userId: { [Op.in]: ranks } }] : []),
                ],
            },
        });
        const byUuid = new Set(users.map((user) => user.id));
        const byRank = new Map(users.map((user) => [String(user.userId), user.id]));
        const ids = [];
        const unknown = [];
        for (const value of values) {
            const match = /^\d+$/.test(value) ? byRank.get(value) : byUuid.has(value) ? value : undefined;
            if (match)
                ids.push(match);
            else
                unknown.push(value);
        }
        return { ids, unknown };
    }
}
//# sourceMappingURL=enrollment.service.js.map