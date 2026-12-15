import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize'

export class Lesson extends Model<InferAttributes<Lesson>, InferCreationAttributes<Lesson>> {
  declare id: CreationOptional<number>
  declare moduleId: number
  declare title: string
  declare content: CreationOptional<string | null>
  declare position: number
  declare createdAt: CreationOptional<Date>
  declare updatedAt: CreationOptional<Date>
  declare deletedAt: CreationOptional<Date | null>

  static initModel(sequelize: Sequelize): typeof Lesson {
    Lesson.init(
      {
        id: {
          type: DataTypes.BIGINT.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
        },
        moduleId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'module_id' },
        title: { type: DataTypes.STRING(255), allowNull: false },
        content: { type: DataTypes.TEXT, allowNull: true },
        position: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
        updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' },
        deletedAt: { type: DataTypes.DATE, allowNull: true, field: 'deleted_at' },
      },
      {
        sequelize,
        tableName: 'lessons',
        modelName: 'Lesson',
        underscored: true,
        paranoid: true,
      },
    )
    return Lesson
  }

  toLessonJSON() {
    return {
      id: this.id,
      title: this.title,
      content: this.content,
      position: this.position,
    }
  }
}
