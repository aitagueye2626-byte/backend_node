import { sendSuccess } from '../../shared/api-response.js';
import { UserService } from './user.service.js';
import { CourseService } from '../courses/course.service.js';
const courseService = new CourseService();
const service = new UserService();
export const UserController = {
    async create(request, response) {
        const input = request.validated?.body;
        return sendSuccess(response, await service.create(request.auth.userId, input), 201);
    },
    async index(request, response) {
        const query = request.validated?.query;
        const result = await service.list({
            page: query.page,
            perPage: query.per_page,
            ...(query.role ? { role: query.role } : {}),
            ...(query.search ? { search: query.search } : {}),
            ...(query.is_active === undefined ? {} : { isActive: query.is_active }),
            ...(query.is_verified === undefined ? {} : { isVerified: query.is_verified }),
        });
        return sendSuccess(response, result.users, 200, result.pagination);
    },
    async show(request, response) {
        const { id } = request.validated?.params;
        return sendSuccess(response, await service.show(id));
    },
    async updateRole(request, response) {
        const { id } = request.validated?.params;
        const { role } = request.validated?.body;
        return sendSuccess(response, await service.updateRole(request.auth.userId, id, role));
    },
    async updateActive(request, response) {
        const { id } = request.validated?.params;
        const { is_active } = request.validated?.body;
        return sendSuccess(response, await service.updateActive(request.auth.userId, id, is_active));
    },
    async revokeSessions(request, response) {
        const { id } = request.validated?.params;
        return sendSuccess(response, await service.revokeSessions(request.auth.userId, id));
    },
    async securityEvents(request, response) {
        const { id } = request.validated?.params;
        return sendSuccess(response, await service.securityEvents(id));
    },
    ///
    async courses(request, response) {
        const { id } = request.validated.params;
        const courses = await courseService.listByTeacher(id);
        return sendSuccess(response, courses);
    }
};
//# sourceMappingURL=user.controller.js.map