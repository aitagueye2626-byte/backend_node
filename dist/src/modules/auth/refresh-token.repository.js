import { Op } from 'sequelize';
import { sequelize } from '../../database/sequelize.js';
import { RefreshToken } from './refresh-token.model.js';
export class RefreshTokenRepository {
    create(data) {
        return RefreshToken.create(data);
    }
    findByHash(hash) {
        return RefreshToken.findOne({ where: { tokenHash: hash } });
    }
    async rotate(currentId, next) {
        return sequelize.transaction(async (transaction) => {
            const current = await RefreshToken.findByPk(currentId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!current || current.revokedAt || current.expiresAt <= new Date())
                return null;
            const created = await RefreshToken.create(next, { transaction });
            await current.update({
                revokedAt: new Date(),
                revokeReason: 'rotated',
                replacedById: created.id,
                lastUsedAt: new Date(),
            }, { transaction });
            return created;
        });
    }
    async revokeFamily(sessionId, reason, reuseDetected = false) {
        const now = new Date();
        await RefreshToken.update({
            revokedAt: now,
            revokeReason: reason,
            ...(reuseDetected ? { reuseDetectedAt: now } : {}),
        }, { where: { sessionId, revokedAt: null } });
        if (reuseDetected) {
            await RefreshToken.update({ reuseDetectedAt: now }, { where: { sessionId } });
        }
    }
    async revokeSession(userId, sessionId, reason) {
        const [count] = await RefreshToken.update({ revokedAt: new Date(), revokeReason: reason }, { where: { userId, sessionId, revokedAt: null } });
        return count > 0;
    }
    async revokeAllForUser(userId, reason) {
        await RefreshToken.update({ revokedAt: new Date(), revokeReason: reason }, { where: { userId, revokedAt: null } });
    }
    listActiveByUser(userId) {
        return RefreshToken.findAll({
            where: { userId, revokedAt: null, expiresAt: { [Op.gt]: new Date() } },
            order: [['lastUsedAt', 'DESC'], ['createdAt', 'DESC']],
        });
    }
    async hasActiveSession(userId, sessionId) {
        return ((await RefreshToken.count({
            where: {
                userId,
                sessionId,
                revokedAt: null,
                expiresAt: { [Op.gt]: new Date() },
            },
        })) > 0);
    }
    async purgeOlderThan(date) {
        return RefreshToken.destroy({
            where: {
                [Op.or]: [
                    { expiresAt: { [Op.lt]: date } },
                    { revokedAt: { [Op.lt]: date } },
                ],
            },
        });
    }
}
//# sourceMappingURL=refresh-token.repository.js.map