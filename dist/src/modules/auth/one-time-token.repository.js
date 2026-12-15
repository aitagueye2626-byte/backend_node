import { Op } from 'sequelize';
import { OneTimeToken } from './one-time-token.model.js';
export class OneTimeTokenRepository {
    async issue(data) {
        await OneTimeToken.update({ consumedAt: new Date() }, {
            where: {
                userId: data.userId,
                purpose: data.purpose,
                consumedAt: null,
            },
        });
        return OneTimeToken.create(data);
    }
    findByHash(tokenHash, purpose) {
        return OneTimeToken.findOne({ where: { tokenHash, purpose } });
    }
    async claim(id) {
        const [count] = await OneTimeToken.update({ consumedAt: new Date() }, {
            where: {
                id,
                consumedAt: null,
                expiresAt: { [Op.gt]: new Date() },
            },
        });
        return count === 1;
    }
    async invalidateForUser(userId, purpose) {
        const [count] = await OneTimeToken.update({ consumedAt: new Date() }, {
            where: {
                userId,
                ...(purpose ? { purpose } : {}),
                consumedAt: null,
            },
        });
        return count;
    }
    async purgeOlderThan(date) {
        return OneTimeToken.destroy({
            where: {
                [Op.or]: [
                    { expiresAt: { [Op.lt]: date } },
                    { consumedAt: { [Op.lt]: date } },
                ],
            },
        });
    }
}
//# sourceMappingURL=one-time-token.repository.js.map