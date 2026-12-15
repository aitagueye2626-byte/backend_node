'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    // PostgreSQL n'a pas de TINYINT : Sequelize l'émet tel quel et la création
    // échoue. SMALLINT est l'équivalent suffisant pour un marqueur de verrou.
    const slotType =
      queryInterface.sequelize.getDialect() === 'postgres'
        ? Sequelize.SMALLINT
        : Sequelize.TINYINT.UNSIGNED

    await queryInterface.createTable('live_sessions', {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      active_slot: { type: slotType, allowNull: true, unique: 'live_one_active_uq' },
      teacher_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE' },
      course_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, references: { model: 'courses', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE' },
      room_name: { type: Sequelize.STRING(80), allowNull: false, unique: true },
      access_mode: { type: Sequelize.ENUM('enrolled', 'public_direct', 'public_waiting'), allowNull: false },
      public_token: { type: Sequelize.UUID, allowNull: true, unique: true },
      status: { type: Sequelize.ENUM('live', 'ended'), allowNull: false, defaultValue: 'live' },
      started_at: { type: Sequelize.DATE, allowNull: false },
      ended_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    })
    await queryInterface.addIndex('live_sessions', ['teacher_id', 'status'], { name: 'live_teacher_status_idx' })
    await queryInterface.addIndex('live_sessions', ['course_id', 'status'], { name: 'live_course_status_idx' })

    await queryInterface.createTable('live_join_requests', {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      ticket: { type: Sequelize.UUID, allowNull: false, unique: 'live_join_ticket_uq' },
      live_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'live_sessions', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      user_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      display_name: { type: Sequelize.STRING(120), allowNull: false },
      status: { type: Sequelize.ENUM('pending', 'accepted', 'rejected'), allowNull: false, defaultValue: 'pending' },
      created_at: { type: Sequelize.DATE, allowNull: false },
      decided_at: { type: Sequelize.DATE, allowNull: true },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    })
    await queryInterface.addIndex('live_join_requests', ['live_id', 'status', 'created_at'], { name: 'live_requests_status_idx' })
  },
  async down(queryInterface) {
    await queryInterface.dropTable('live_join_requests')
    await queryInterface.dropTable('live_sessions')
  },
}
