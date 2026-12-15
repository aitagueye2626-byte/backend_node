'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('live_sessions', 'scheduled_end_at', {
      type: Sequelize.DATE,
      allowNull: true,
    })
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('live_sessions', 'scheduled_end_at')
  },
}
