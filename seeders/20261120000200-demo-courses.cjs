'use strict'

const { randomUUID } = require('node:crypto')

module.exports = {
  async up(queryInterface) {
    const now = new Date()
    const [teachers] = await queryInterface.sequelize.query(
      "SELECT id FROM users WHERE email = 'teacher@cours-alygne.test' LIMIT 1",
    )
    const teacherId = teachers[0]?.id
    if (!teacherId) {
      throw new Error('Seeder courses : teacher@cours-alygne.test introuvable.')
    }
    await queryInterface.bulkInsert('courses', [
      {
        id: 1,
        teacher_id: teacherId,
        title: 'Introduction à JavaScript',
        description: 'Apprenez les bases de JavaScript moderne',
        category: 'Dev',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 2,
        teacher_id: teacherId,
        title: 'Base de données SQL',
        description: 'Maîtrisez les concepts SQL et PostgreSQL',
        category: 'Data',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 3,
        teacher_id: teacherId,
        title: 'TypeScript avancé',
        description: 'Alliez TypeScript et développement professionnel',
        category: 'Dev',
        status: 'draft',
        created_at: now,
        updated_at: now,
      },
    ])
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('courses', null, {})
  },
}