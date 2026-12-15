import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize'

export class Enrollment extends Model<
  InferAttributes<Enrollment>,
  InferCreationAttributes<Enrollment>
> {
  declare id: CreationOptional<number>
  declare userId: string
  declare courseId: number
  declare enrolledAt: Date


  static initModel(sequelize: Sequelize): typeof Enrollment {
    return Enrollment.init(
      {
        id: {
          type: DataTypes.BIGINT.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
        },
        userId: {
          type: new DataTypes.UUID(),
          allowNull: false,
          field: 'userId',
        },
        courseId: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          field: 'courseId',
        },
        enrolledAt: {
          type: DataTypes.DATE,
          defaultValue: DataTypes.NOW,
          field: 'enrolledAt',
        },
      },
      {
        sequelize,
        tableName: 'enrollments',
        modelName: 'Enrollment',
        underscored: true,
        timestamps: true,
        createdAt: false,
        updatedAt: false,
      }
    )
  }
}

