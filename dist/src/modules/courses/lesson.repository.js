import { CourseModule } from './course-module.model.js';
import { Lesson } from './lesson.model.js';
export class LessonRepository {
    async createAtEnd(data) {
        const parent = await CourseModule.findByPk(data.moduleId);
        if (!parent)
            return null;
        const max = await Lesson.max('position', {
            where: { moduleId: data.moduleId },
        });
        return Lesson.create({
            moduleId: data.moduleId,
            title: data.title,
            content: data.content,
            position: Number(max ?? 0) + 1,
        });
    }
    findById(id) {
        return Lesson.findByPk(id);
    }
    countByCourse(courseId) {
        return Lesson.count({
            include: [
                {
                    model: CourseModule,
                    as: 'module',
                    where: { courseId },
                    attributes: [],
                    required: true,
                },
            ],
        });
    }
}
//# sourceMappingURL=lesson.repository.js.map