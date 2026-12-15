'use strict'

const CATEGORIES = ['Dev', 'Data', 'Other']

module.exports = {
  async up(queryInterface, Sequelize) {
    const described = await queryInterface.describeTable('courses')

    if (!described.category) {
      await queryInterface.addColumn('courses', 'category', {
        type: Sequelize.ENUM(...CATEGORIES),
        allowNull: false,
        defaultValue: 'Other',
        after: 'description',
      })
    }

    const indexes = await queryInterface.showIndex('courses')
    if (!indexes.some((index) => index.name === 'courses_category_idx')) {
      await queryInterface.addIndex('courses', ['category'], {
        name: 'courses_category_idx',
      })
    }
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('courses', 'courses_category_idx')
    await queryInterface.removeColumn('courses', 'category')
    // PostgreSQL conserve le type ENUM après la suppression de la colonne ;
    // les backticks de la variante historique sont une syntaxe MySQL.
    if (queryInterface.sequelize.getDialect() === 'postgres') {
      await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_courses_category"')
    }
  },
}
