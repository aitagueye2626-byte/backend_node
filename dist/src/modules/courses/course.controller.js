import { sendSuccess } from '../../shared/api-response.js';
import { CourseService } from './course.service.js';
const service = new CourseService();
export const CourseController = {
    async list(request, response) {
        const actor = {
            userId: request.auth.userId,
            role: request.auth.role,
        };
        const query = request.validated.query;
        const result = await service.list(actor, query);
        return sendSuccess(response, result, 200);
    },
    async listPublished(request, response) {
        const query = request.validated.query;
        const result = await service.listPublished(query);
        return sendSuccess(response, result, 200);
    },
    async showPublished(request, response) {
        const { id } = request.validated.params;
        const course = await service.showPublished(id);
        return sendSuccess(response, course);
    },
    async create(request, response) {
        const actor = {
            userId: request.auth.userId,
            role: request.auth.role,
        };
        const input = request.validated.body;
        const course = await service.create(actor, input);
        return sendSuccess(response, course, 201);
    },
    async show(request, response) {
        const { id } = request.validated.params;
        const actor = {
            userId: request.auth.userId,
            role: request.auth.role,
        };
        const course = await service.show(actor, id);
        return sendSuccess(response, course);
    },
    async update(request, response) {
        const { id } = request.validated.params;
        const actor = {
            userId: request.auth.userId,
            role: request.auth.role,
        };
        const input = request.validated.body;
        const course = await service.update(actor, id, input);
        return sendSuccess(response, course);
    },
    async destroy(request, response) {
        const { id } = request.validated.params;
        const actor = {
            userId: request.auth.userId,
            role: request.auth.role,
        };
        await service.destroy(actor, id);
        return sendSuccess(response, { message: 'Cours supprimé.' });
    },
    async publish(request, response) {
        const { id } = request.validated.params;
        const actor = {
            userId: request.auth.userId,
            role: request.auth.role,
        };
        const course = await service.publish(actor, id);
        return sendSuccess(response, course);
    },
    async createModule(request, response) {
        const { courseId } = request.validated.params;
        const actor = {
            userId: request.auth.userId,
            role: request.auth.role,
        };
        const input = request.validated.body;
        const module = await service.createModule(actor, courseId, input);
        return sendSuccess(response, module);
    },
    async createLesson(request, response) {
        const { courseId, moduleId } = request.validated.params;
        const actor = {
            userId: request.auth.userId,
            role: request.auth.role,
        };
        const input = request.validated.body;
        const lesson = await service.createLesson(actor, moduleId, input);
        return sendSuccess(response, lesson);
    },
};
//# sourceMappingURL=course.controller.js.map