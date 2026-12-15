import { DataTypes, Model, } from 'sequelize';
export class Enrollment extends Model {
    static initModel(sequelize) {
        return Enrollment.init({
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
        }, {
            sequelize,
            tableName: 'enrollments',
            modelName: 'Enrollment',
            underscored: true,
            timestamps: true,
            createdAt: false,
            updatedAt: false,
        });
    }
}
//# sourceMappingURL=enrollment.model.js.map