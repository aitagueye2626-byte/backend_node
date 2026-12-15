import { sendSuccess } from '../../shared/api-response.js';
import { AuthService } from './auth.service.js';
const service = new AuthService();
function sessionContext(request) {
    return {
        // Les colonnes SQL sont volontairement bornées : ne jamais laisser un
        // en-tête client arbitrairement long provoquer une erreur d'écriture.
        ipAddress: request.ip?.slice(0, 45) ?? null,
        userAgent: request.get('user-agent')?.slice(0, 255) ?? null,
    };
}
export const AuthController = {
    async register(request, response) {
        const result = await service.register(request.validated?.body, sessionContext(request));
        response.location(`/api/users/${result.user.id}`);
        return sendSuccess(response, result, 201);
    },
    async login(request, response) {
        const result = await service.login(request.validated?.body, sessionContext(request));
        return sendSuccess(response, result);
    },
    async refresh(request, response) {
        const { refresh_token } = request.validated?.body;
        return sendSuccess(response, await service.refresh(refresh_token, sessionContext(request)));
    },
    async logout(request, response) {
        const { refresh_token } = request.validated?.body;
        await service.logout(refresh_token, sessionContext(request));
        return sendSuccess(response, { message: 'Déconnexion effectuée.' });
    },
    async logoutAll(request, response) {
        await service.logoutAll(request.auth.userId, sessionContext(request));
        return sendSuccess(response, { message: 'Toutes les sessions ont été déconnectées.' });
    },
    async me(request, response) {
        return sendSuccess(response, await service.me(request.auth.userId));
    },
    async updateProfile(request, response) {
        const { name } = request.validated?.body;
        return sendSuccess(response, await service.updateProfile(request.auth.userId, name));
    },
    async changePassword(request, response) {
        return sendSuccess(response, await service.changePassword(request.auth.userId, request.validated?.body, sessionContext(request)));
    },
    async forgotPassword(request, response) {
        const { email } = request.validated?.body;
        return sendSuccess(response, await service.forgotPassword(email, sessionContext(request)), 202);
    },
    async resetPassword(request, response) {
        return sendSuccess(response, await service.resetPassword(request.validated?.body, sessionContext(request)));
    },
    async resendVerification(request, response) {
        return sendSuccess(response, await service.resendVerification(request.auth.userId, sessionContext(request)), 202);
    },
    async verifyEmail(request, response) {
        const { token } = request.validated?.body;
        return sendSuccess(response, await service.verifyEmail(token, sessionContext(request)));
    },
    async changeEmail(request, response) {
        return sendSuccess(response, await service.changeEmail(request.auth.userId, request.validated?.body, sessionContext(request)));
    },
    async sessions(request, response) {
        return sendSuccess(response, await service.listSessions(request.auth.userId, request.auth.sessionId));
    },
    async revokeSession(request, response) {
        const { sessionId } = request.validated?.params;
        return sendSuccess(response, await service.revokeSession(request.auth.userId, sessionId, sessionContext(request)));
    },
    async deactivateAccount(request, response) {
        const { current_password } = request.validated?.body;
        return sendSuccess(response, await service.deactivateAccount(request.auth.userId, current_password, sessionContext(request)));
    },
};
//# sourceMappingURL=auth.controller.js.map