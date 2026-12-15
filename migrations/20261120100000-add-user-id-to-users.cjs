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

    // UPDATE ... JOIN est propre à MySQL ; PostgreSQL exige UPDATE ... FROM.
    const numbered = `
      SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS rang
      FROM users
      WHERE user_id IS NULL
    `

    if (queryInterface.sequelize.getDialect() === 'postgres') {
      await queryInterface.sequelize.query(`
        UPDATE users AS u
        SET user_id = numbered.rang
        FROM (${numbered}) AS numbered
        WHERE numbered.id = u.id
      `)
    } else {
      await queryInterface.sequelize.query(`
        UPDATE users u
        JOIN (${numbered}) numbered ON numbered.id = u.id
        SET u.user_id = numbered.rang
      `)
    }
  },

  async down(queryInterface) {
    const described = await queryInterface.describeTable('users')
    if (described.user_id) {
      await queryInterface.removeColumn('users', 'user_id')
    }
  },
}
