import { DataTypes, Model } from 'sequelize';
export class LiveJoinRequest extends Model {
    static initModel(sequelize) {
        LiveJoinRequest.init({
            id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
            ticket: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, allowNull: false, unique: 'live_join_ticket_uq' },
            liveId: { type: DataTypes.UUID, allowNull: false, field: 'live_id' },
            userId: { type: DataTypes.UUID, allowNull: true, field: 'user_id' },
            displayName: { type: DataTypes.STRING(120), allowNull: false, field: 'display_name' },
            status: { type: DataTypes.ENUM('pending', 'accepted', 'rejected'), allowNull: false, defaultValue: 'pending' },
            createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
            decidedAt: { type: DataTypes.DATE, allowNull: true, field: 'decided_at' },
            updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' },
        }, { sequelize, tableName: 'live_join_requests', modelName: 'LiveJoinRequest', underscored: true });
        return LiveJoinRequest;
    }
}
//# sourceMappingURL=live-join-request.model.js.map