import { DataTypes, Model, } from 'sequelize';
export const COURSE_STATUSES = ['draft', 'published'];
export const COURSE_CATEGORIES = ['Dev', 'Data', 'Other'];
export class Course extends Model {
    static initModel(sequelize) {
        Course.init({
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            teacherId: { type: DataTypes.UUID, allowNull: false, field: 'teacher_id' },
            title: { type: DataTypes.STRING(255), allowNull: false },
            description: { type: DataTypes.TEXT, allowNull: true },
            category: {
                type: DataTypes.ENUM(...COURSE_CATEGORIES),
                allowNull: false,
                defaultValue: 'Other',
            },
            status: {
                type: DataTypes.STRING(20),
                allowNull: false,
                defaultValue: 'draft',
            },
            publishedAt: { type: DataTypes.DATE, allowNull: true, field: 'published_at' },
            createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
            updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' },
            deletedAt: { type: DataTypes.DATE, allowNull: true, field: 'deleted_at' },
        }, {
            sequelize,
            tableName: 'courses',
            modelName: 'Course',
            underscored: true,
            paranoid: true,
        });
        return Course;
    }
    toSummaryJSON() {
        return {
            id: this.id,
            title: this.title,
            description: this.description,
            category: this.category,
            status: this.status,
            published_at: this.publishedAt,
            created_at: this.createdAt,
            updated_at: this.updatedAt,
        };
    }
    toDetailJSON() {
        return this.toSummaryJSON();
    }
}
//# sourceMappingURL=course.model.js.map