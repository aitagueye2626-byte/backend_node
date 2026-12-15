import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize'

export class CourseModule extends Model<
  InferAttributes<CourseModule>,
  InferCreationAttributes<CourseModule>
> {
  declare id: CreationOptional<number>
  declare courseId: number
  declare title: string
  declare position: number
  declare createdAt: CreationOptional<Date>
  declare updatedAt: CreationOptional<Date>
  declare deletedAt: CreationOptional<Date | null>

  static initModel(sequelize: Sequelize): typeof CourseModule {
    CourseModule.init(
      {
        id: {
          type: DataTypes.BIGINT.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
        },
        courseId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'course_id' },
        title: { type: DataTypes.STRING(255), allowNull: false },
        position: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
        updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' },
        deletedAt: { type: DataTypes.DATE, allowNull: true, field: 'deleted_at' },
      },
      {
        sequelize,
        tableName: 'modules',
        modelName: 'CourseModule',
        underscored: true,
        paranoid: true,
      },
    )
    return CourseModule
  }

  toCourseJSON() {
    return {
      id: this.id,
      title: this.title,
      position: this.position,
    }
  }
}
