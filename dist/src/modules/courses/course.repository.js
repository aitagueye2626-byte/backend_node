import { Op } from 'sequelize';
import { User } from '../users/user.model.js';
import { Course } from './course.model.js';
import { CourseModule } from './course-module.model.js';
import { Lesson } from './lesson.model.js';
export class CourseRepository {
    create(data) {
        return Course.create({
            teacherId: data.teacherId,
            title: data.title,
            description: data.description ?? null,
            category: data.category ?? 'Other',
            status: 'draft',
        });
    }
    findById(id) {
        return Course.findByPk(id);
    }
    async findDetail(id) {
        const course = await Course.findByPk(id, {
            include: [
                { model: User, as: 'teacher', attributes: ['id', 'name'] },
                {
                    model: CourseModule,
                    as: 'modules',
                    include: [{ model: Lesson, as: 'lessons' }],
                },
            ],
            order: [
                [{ model: CourseModule, as: 'modules' }, 'position', 'ASC'],
                [
                    { model: CourseModule, as: 'modules' },
                    { model: Lesson, as: 'lessons' },
                    'position',
                    'ASC',
                ],
            ],
        });
        return course;
    }
    async list(input) {
        const defaultConditions = { status: 'published' };
        const { or, ...whereConditions } = input.where || {};
        const conditions = {
            ...defaultConditions,
            ...whereConditions,
            ...(or ? { [Op.or]: or } : {}),
        };
        // Sans statut explicite, seuls les cours publiés sont listés.
        if (input.where?.status) {
            conditions.status = input.where.status;
        }
        else if (input.where && Object.prototype.hasOwnProperty.call(input.where, 'status')) {
            // Statut explicitement neutralisé (ex. liste admin sans filtre) : aucun filtre.
            delete conditions.status;
        }
        const offset = (input.page - 1) * input.per_page;
        const result = await Course.findAndCountAll({
            where: conditions,
            order: [['createdAt', 'DESC']],
            limit: input.per_page,
            offset: offset,
            include: [{ model: User, as: 'teacher', attributes: ['id', 'name'] }],
        });
        return {
            rows: result.rows,
            count: result.count,
            pagination: {
                page: input.page,
                per_page: input.per_page,
                total: result.count,
                total_pages: Math.ceil(result.count / input.per_page),
            },
        };
    }
    async update(id, data) {
        const course = await Course.findByPk(id);
        return course ? course.update(data) : null;
    }
    async markPublished(id, at) {
        const course = await Course.findByPk(id);
        return course ? course.update({ status: 'published', publishedAt: at }) : null;
    }
    async softDeleteCascade(id) {
        const course = await Course.findByPk(id);
        if (!course)
            return false;
        const modules = await CourseModule.findAll({
            where: { courseId: id },
            attributes: ['id'],
            paranoid: false,
        });
        const moduleIds = modules.map((module) => module.id);
        if (moduleIds.length > 0) {
            await Lesson.destroy({
                where: { moduleId: { [Op.in]: moduleIds } },
            });
        }
        await CourseModule.destroy({ where: { courseId: id } });
        await course.destroy();
        return true;
    }
}
//# sourceMappingURL=course.repository.js.map