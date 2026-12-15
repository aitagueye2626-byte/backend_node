import { AuthAuditEvent } from './auth-audit-event.model.js';
export class AuthAuditRepository {
    async create(data) {
        await AuthAuditEvent.create(data);
    }
    listForUser(userId, limit = 50) {
        return AuthAuditEvent.findAll({
            where: { userId },
            limit,
            order: [['createdAt', 'DESC']],
        });
    }
}
//# sourceMappingURL=auth-audit.repository.js.map