import { sendSuccess } from '../../shared/api-response.js';
import { liveService } from './live.service.js';
export const LiveController = {
    async start(request, response) {
        const body = request.validated.body;
        return sendSuccess(response, await liveService.start(request.auth.userId, body.course_id, body.access_mode, body.scheduled_start_at, body.scheduled_end_at), 201);
    },
    async current(request, response) {
        const current = request.auth.role === 'teacher'
            ? await liveService.currentForTeacher(request.auth.userId)
            : await liveService.currentForLearner(request.auth.userId);
        return sendSuccess(response, current);
    },
    async token(request, response) {
        return sendSuccess(response, await liveService.tokenForUser(request.auth.userId, request.auth.role));
    },
    async joinPublic(request, response) {
        const { display_name } = request.validated.body;
        const { token } = request.validated.params;
        return sendSuccess(response, await liveService.joinPublic(token, display_name), 201);
    },
    async publicSession(request, response) {
        const { token } = request.validated.params;
        return sendSuccess(response, await liveService.publicSessionForToken(token));
    },
    async publicRequestStatus(request, response) {
        const { token, ticket } = request.validated.params;
        return sendSuccess(response, await liveService.publicRequestStatus(token, ticket));
    },
    async requests(_request, response) {
        return sendSuccess(response, await liveService.listRequests(_request.auth.userId));
    },
    async decideRequest(request, response) {
        const { requestId } = request.validated.params;
        const { status } = request.validated.body;
        return sendSuccess(response, await liveService.decideRequest(request.auth.userId, requestId, status));
    },
    async end(request, response) {
        return sendSuccess(response, await liveService.end(request.auth.userId));
    },
};
//# sourceMappingURL=live.controller.js.map