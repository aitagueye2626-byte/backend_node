'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('enrollments', {
      id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      userId: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      courseId: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
      },
      enrolledAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
    })

    await queryInterface.addIndex('enrollments', ['userId', 'courseId'], {
      name: 'enrollments_user_course_idx',
      unique: true,
    })
  },

  async down(queryInterface) {
    await queryInterface.dropTable('enrollments')
  },
}