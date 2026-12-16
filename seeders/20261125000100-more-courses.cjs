'use strict'

// Cours supplémentaires, sans contenu. Compatible MySQL et PostgreSQL :
// - le formateur est retrouvé par email au lieu d'un UUID codé en dur
// - les identifiants sont laissés à la base (séquence), plus de id imposé
// - le seeder est rejouable : les titres déjà présents sont ignorés
const courses = [
  {
    title: 'React.js complet',
    description: 'Maîtrisez React et le développement d interfaces modernes',
    category: 'Dev',
    status: 'published',
  },
  {
    title: 'Node.js avancé',
    description: 'Programmation serveur avec Node.js et Express',
    category: 'Dev',
    status: 'published',
  },
  {
    title: 'Python pour la data',
    description: 'Analyse de données et Python avancé',
    category: 'Data',
    status: 'published',
  },
  {
    title: 'TypeScript basics',
    description: 'Introduction à TypeScript pour les débutants',
    category: 'Dev',
    status: 'draft',
  },
  {
    title: 'SQL practice',
    description: 'Exercices pratiques SQL et bases de données',
    category: 'Data',
    status: 'draft',
  },
]

module.exports = {
  async up(queryInterface) {
    const now = new Date()
    const [teachers] = await queryInterface.sequelize.query(
      "SELECT id FROM users WHERE email = 'teacher@cours-alygne.test' LIMIT 1",
    )
    const teacherId = teachers[0]?.id
    if (!teacherId) {
      throw new Error('Seeder more-courses : teacher@cours-alygne.test introuvable.')
    }

    const titles = courses.map((course) => course.title)
    const [existing] = await queryInterface.sequelize.query(
      'SELECT title FROM courses WHERE title IN (:titles)',
      { replacements: { titles } },
    )
    const known = new Set(existing.map((course) => course.title))

    const rows = courses
      .filter((course) => !known.has(course.title))
      .map((course) => ({
        teacher_id: teacherId,
        title: course.title,
        description: course.description,
        category: course.category,
        status: course.status,
        published_at: course.status === 'published' ? now : null,
        created_at: now,
        updated_at: now,
      }))

    if (rows.length > 0) {
      await queryInterface.bulkInsert('courses', rows)
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('courses', { title: courses.map((course) => course.title) }, {})
  },
}
