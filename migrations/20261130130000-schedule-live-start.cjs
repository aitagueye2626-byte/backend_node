'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('live_sessions', 'scheduled_start_at', {
      type: Sequelize.DATE,
      allowNull: true,
    })
    await queryInterface.sequelize.query("UPDATE live_sessions SET scheduled_start_at = started_at WHERE scheduled_start_at IS NULL")
    await queryInterface.changeColumn('live_sessions', 'started_at', {
      type: Sequelize.DATE,
      allowNull: true,
    })
    await queryInterface.changeColumn('live_sessions', 'status', {
      type: Sequelize.ENUM('scheduled', 'live', 'ended'),
      allowNull: false,
      defaultValue: 'live',
    })
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query("UPDATE live_sessions SET status = 'live', started_at = COALESCE(started_at, scheduled_start_at) WHERE status = 'scheduled'")
    await queryInterface.changeColumn('live_sessions', 'status', {
      type: Sequelize.ENUM('live', 'ended'),
      allowNull: false,
      defaultValue: 'live',
    })
    await queryInterface.changeColumn('live_sessions', 'started_at', {
      type: Sequelize.DATE,
      allowNull: false,
    })
    await queryInterface.removeColumn('live_sessions', 'scheduled_start_at')
  },
}
