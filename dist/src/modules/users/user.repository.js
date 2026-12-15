import { Op } from 'sequelize';
import { sequelize } from '../../database/sequelize.js';
import { User } from './user.model.js';
export class UserRepository {
    findById(id) {
        return User.findByPk(id);
    }
    findByEmail(email) {
        return User.findOne({ where: { email: email.trim().toLowerCase() } });
    }
    create(data) {
        return User.create({ ...data, email: data.email.trim().toLowerCase() });
    }
    async updateName(id, name) {
        const user = await this.findById(id);
        return user ? user.update({ name }) : null;
    }
    async changeEmail(id, email) {
        const user = await this.findById(id);
        if (!user)
            return null;
        return user.update({
            email: email.trim().toLowerCase(),
            emailVerifiedAt: null,
            authVersion: user.authVersion + 1,
        });
    }
    async markEmailVerified(id, at) {
        const user = await this.findById(id);
        return user ? user.update({ emailVerifiedAt: at }) : null;
    }
    async recordLoginFailure(id, attempts, lockedUntil) {
        await User.update({ failedLoginAttempts: attempts, lockedUntil }, { where: { id } });
    }
    async recordLoginSuccess(id, at) {
        const user = await this.findById(id);
        return user
            ? user.update({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: at })
            : null;
    }
    async updatePassword(id, passwordHash, at) {
        const user = await this.findById(id);
        if (!user)
            return null;
        return user.update({
            passwordHash,
            passwordChangedAt: at,
            failedLoginAttempts: 0,
            lockedUntil: null,
            authVersion: user.authVersion + 1,
        });
    }
    async bumpAuthVersion(id) {
        const user = await this.findById(id);
        return user ? user.update({ authVersion: user.authVersion + 1 }) : null;
    }
    async list(input) {
        const where = {
            ...(input.role ? { role: input.role } : {}),
            ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
            ...(input.isVerified === undefined
                ? {}
                : {
                    emailVerifiedAt: input.isVerified ? { [Op.ne]: null } : { [Op.is]: null },
                }),
            ...(input.search
                ? {
                    [Op.or]: [
                        { name: { [Op.like]: `%${input.search}%` } },
                        { email: { [Op.like]: `%${input.search}%` } },
                    ],
                }
                : {}),
        };
        return User.findAndCountAll({
            where,
            limit: input.perPage,
            offset: (input.page - 1) * input.perPage,
            order: [['createdAt', 'DESC']],
        });
    }
    countActiveAdmins() {
        return User.count({ where: { role: 'admin', isActive: true } });
    }
    async updateRole(id, role) {
        const user = await this.findById(id);
        return user ? user.update({ role, authVersion: user.authVersion + 1 }) : null;
    }
    async updateActive(id, isActive) {
        const user = await this.findById(id);
        return user
            ? user.update({ isActive, authVersion: user.authVersion + 1 })
            : null;
    }
    /**
     * Serialize les mutations d'administrateurs actifs. Le verrou porte sur la
     * liste entière, dans un ordre déterministe, afin que deux rétrogradations
     * simultanées ne puissent pas toutes deux observer « deux administrateurs ».
     */
    async updateRoleGuarded(id, role) {
        return sequelize.transaction(async (transaction) => {
            const activeAdmins = await User.findAll({
                where: { role: 'admin', isActive: true },
                attributes: ['id'],
                order: [['id', 'ASC']],
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            const user = await User.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!user)
                return { status: 'not_found' };
            if (user.role === 'admin' &&
                user.isActive &&
                role !== 'admin' &&
                activeAdmins.length <= 1) {
                return { status: 'last_active_admin' };
            }
            await user.update({ role, authVersion: user.authVersion + 1 }, { transaction });
            return { status: 'updated', user };
        });
    }
    async updateActiveGuarded(id, isActive) {
        return sequelize.transaction(async (transaction) => {
            const activeAdmins = await User.findAll({
                where: { role: 'admin', isActive: true },
                attributes: ['id'],
                order: [['id', 'ASC']],
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            const user = await User.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!user)
                return { status: 'not_found' };
            if (user.role === 'admin' &&
                user.isActive &&
                !isActive &&
                activeAdmins.length <= 1) {
                return { status: 'last_active_admin' };
            }
            await user.update({ isActive, authVersion: user.authVersion + 1 }, { transaction });
            return { status: 'updated', user };
        });
    }
}
//# sourceMappingURL=user.repository.js.map