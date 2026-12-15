import { DataTypes, Model, } from 'sequelize';
export const TOKEN_PURPOSES = ['verify_email', 'reset_password'];
export class OneTimeToken extends Model {
    static initModel(sequelize) {
        OneTimeToken.init({
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
            purpose: { type: DataTypes.ENUM(...TOKEN_PURPOSES), allowNull: false },
            tokenHash: { type: DataTypes.CHAR(64), allowNull: false, unique: 'ott_token_hash_uq', field: 'token_hash' },
            contextHash: { type: DataTypes.CHAR(64), allowNull: true, field: 'context_hash' },
            expiresAt: { type: DataTypes.DATE, allowNull: false, field: 'expires_at' },
            consumedAt: { type: DataTypes.DATE, allowNull: true, field: 'consumed_at' },
            requestedIp: { type: DataTypes.STRING(45), allowNull: true, field: 'requested_ip' },
            createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
            updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' },
        }, { sequelize, tableName: 'one_time_tokens', modelName: 'OneTimeToken', underscored: true });
        return OneTimeToken;
    }
}
//# sourceMappingURL=one-time-token.model.js.map