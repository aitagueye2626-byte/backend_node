import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes, type Sequelize } from 'sequelize'

export const LIVE_ACCESS_MODES = ['enrolled', 'public_direct', 'public_waiting'] as const
export type LiveAccessMode = (typeof LIVE_ACCESS_MODES)[number]

export class LiveSession extends Model<InferAttributes<LiveSession>, InferCreationAttributes<LiveSession>> {
  declare id: CreationOptional<string>
  declare activeSlot: CreationOptional<number | null>
  declare teacherId: string
  declare courseId: number
  declare roomName: string
  declare accessMode: LiveAccessMode
  declare publicToken: CreationOptional<string | null>
  declare status: 'scheduled' | 'live' | 'ended'
  declare scheduledStartAt: Date
  declare startedAt: CreationOptional<Date | null>
  declare scheduledEndAt: CreationOptional<Date | null>
  declare endedAt: CreationOptional<Date | null>
  declare createdAt: CreationOptional<Date>
  declare updatedAt: CreationOptional<Date>

  static initModel(sequelize: Sequelize): typeof LiveSession {
    LiveSession.init({
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      activeSlot: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true, unique: 'live_one_active_uq', field: 'active_slot' },
      teacherId: { type: DataTypes.UUID, allowNull: false, field: 'teacher_id' },
      courseId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'course_id' },
      roomName: { type: DataTypes.STRING(80), allowNull: false, unique: true, field: 'room_name' },
      accessMode: { type: DataTypes.ENUM(...LIVE_ACCESS_MODES), allowNull: false, field: 'access_mode' },
      publicToken: { type: DataTypes.UUID, allowNull: true, unique: true, field: 'public_token' },
      status: { type: DataTypes.ENUM('scheduled', 'live', 'ended'), allowNull: false, defaultValue: 'live' },
      scheduledStartAt: { type: DataTypes.DATE, allowNull: false, field: 'scheduled_start_at' },
      startedAt: { type: DataTypes.DATE, allowNull: true, field: 'started_at' },
      scheduledEndAt: { type: DataTypes.DATE, allowNull: true, field: 'scheduled_end_at' },
      endedAt: { type: DataTypes.DATE, allowNull: true, field: 'ended_at' },
      createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
      updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' },
    }, { sequelize, tableName: 'live_sessions', modelName: 'LiveSession', underscored: true })
    return LiveSession
  }
}
