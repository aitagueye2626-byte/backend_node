'use strict'

const { randomUUID } = require('node:crypto')
const now = new Date()

module.exports = {
  async up(queryInterface) {
    const teacherId = 'b08e0d8c-f6b9-4b98-a693-fa4ca5f8f9f8'
    await queryInterface.bulkInsert('courses', [
      {
        id: 4,
        teacher_id: teacherId,
        title: 'React.js complet',
        description: 'Maîtrisez React et le développement d interfaces modernes',
        category: 'Dev',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 13,
        teacher_id: teacherId,
        title: 'Node.js avancé',
        description: 'Programmation serveur avec Node.js et Express',
        category: 'Dev',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 14,
        teacher_id: teacherId,
        title: 'Python pour la data',
        description: 'Analyse de données et Python avancé',
        category: 'Data',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 15,
        teacher_id: teacherId,
        title: 'TypeScript basics',
        description: 'Introduction à TypeScript pour les débutants',
        category: 'Dev',
        status: 'draft',
        created_at: now,
        updated_at: now,
      },
      {
        id: 16,
        teacher_id: teacherId,
        title: 'SQL practice',
        description: 'Exercices pratiques SQL et bases de données',
        category: 'Data',
        status: 'draft',
        created_at: now,
        updated_at: now,
      },
    ])
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('courses', { id: [4, 5, 6, 7, 8] }, {})
  },
}