import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes, type Sequelize } from 'sequelize'

export type LiveJoinRequestStatus = 'pending' | 'accepted' | 'rejected'

export class LiveJoinRequest extends Model<InferAttributes<LiveJoinRequest>, InferCreationAttributes<LiveJoinRequest>> {
  declare id: CreationOptional<string>
  declare ticket: CreationOptional<string>
  declare liveId: string
  declare userId: CreationOptional<string | null>
  declare displayName: string
  declare status: CreationOptional<LiveJoinRequestStatus>
  declare createdAt: CreationOptional<Date>
  declare decidedAt: CreationOptional<Date | null>
  declare updatedAt: CreationOptional<Date>

  static initModel(sequelize: Sequelize): typeof LiveJoinRequest {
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
    }, { sequelize, tableName: 'live_join_requests', modelName: 'LiveJoinRequest', underscored: true })
    return LiveJoinRequest
  }
}
