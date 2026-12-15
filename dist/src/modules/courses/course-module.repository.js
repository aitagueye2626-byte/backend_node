import { CourseModule } from './course-module.model.js';
import { Course } from './course.model.js';
export class CourseModuleRepository {
    async createAtEnd(data) {
        const course = await Course.findByPk(data.courseId);
        if (!course)
            return null;
        const max = await CourseModule.max('position', {
            where: { courseId: data.courseId },
        });
        return CourseModule.create({
            courseId: data.courseId,
            title: data.title,
            position: Number(max ?? 0) + 1,
        });
    }
    findById(id) {
        return CourseModule.findByPk(id);
    }
    countByCourse(courseId) {
        return CourseModule.count({ where: { courseId } });
    }
}
//# sourceMappingURL=course-module.repository.js.map