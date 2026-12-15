'use strict'

module.exports = {
  async up(queryInterface, Sequelize) {
    const described = await queryInterface.describeTable('users')

    if (!described.user_id) {
      await queryInterface.addColumn('users', 'user_id', {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        unique: 'users_user_id_uq',
        after: 'id',
      })
    }

    await queryInterface.sequelize.query(`
      UPDATE users u
      JOIN (
        SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS rang
        FROM users
        WHERE user_id IS NULL
      ) numbered ON numbered.id = u.id
      SET u.user_id = numbered.rang
    `)
  },

  async down(queryInterface) {
    const described = await queryInterface.describeTable('users')
    if (described.user_id) {
      await queryInterface.removeColumn('users', 'user_id')
    }
  },
}
