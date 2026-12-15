'use strict'

const courses = [
  {
    title: 'HTML et CSS : créer son premier site',
    description: 'Construisez une page responsive avec une structure claire et une mise en forme soignée.',
    category: 'Dev',
    module: 'Les bases du web',
    lessons: [
      ['Structurer une page en HTML', 'Découvrez les éléments HTML essentiels et organisez le contenu d’une page.'],
      ['Mettre en forme avec CSS', 'Utilisez les couleurs, les espacements et les grilles pour créer une interface lisible.'],
    ],
  },
  {
    title: 'Développer une API avec Express',
    description: 'Créez des routes REST, validez les entrées et structurez un serveur Node.js.',
    category: 'Dev',
    module: 'Construire son serveur',
    lessons: [
      ['Créer les premières routes', 'Organisez les routes Express et retournez des réponses JSON cohérentes.'],
      ['Valider et gérer les erreurs', 'Contrôlez les données entrantes et renvoyez des erreurs compréhensibles.'],
    ],
  },
  {
    title: 'Git et GitHub pour collaborer',
    description: 'Maîtrisez les commits, les branches et les demandes de fusion en équipe.',
    category: 'Dev',
    module: 'Un workflow de travail efficace',
    lessons: [
      ['Suivre ses changements avec Git', 'Créez des commits clairs et retrouvez l’historique de votre projet.'],
      ['Collaborer avec les branches', 'Proposez vos changements avec une branche et une pull request.'],
    ],
  },
  {
    title: 'Python pour l’analyse de données',
    description: 'Nettoyez, explorez et résumez des jeux de données avec Python.',
    category: 'Data',
    module: 'Explorer un jeu de données',
    lessons: [
      ['Préparer les données', 'Repérez les valeurs manquantes et mettez les colonnes au bon format.'],
      ['Calculer des indicateurs', 'Résumez un jeu de données avec des mesures simples et utiles.'],
    ],
  },
  {
    title: 'SQL avancé et modélisation',
    description: 'Reliez vos tables et écrivez des requêtes fiables pour répondre à des questions métier.',
    category: 'Data',
    module: 'Interroger plusieurs tables',
    lessons: [
      ['Comprendre les jointures', 'Reliez des tables à partir de clés et évitez les doublons involontaires.'],
      ['Regrouper et analyser', 'Utilisez les agrégations pour produire des résultats synthétiques.'],
    ],
  },
  {
    title: 'Visualiser ses données avec Power BI',
    description: 'Transformez des données brutes en rapports clairs et faciles à parcourir.',
    category: 'Data',
    module: 'Du tableau de données au rapport',
    lessons: [
      ['Préparer une source de données', 'Nettoyez les champs et vérifiez les relations entre vos tables.'],
      ['Créer un tableau de bord', 'Choisissez des graphiques adaptés et mettez en avant les indicateurs importants.'],
    ],
  },
  {
    title: 'UX/UI design : concevoir une expérience',
    description: 'Apprenez à organiser une interface autour des besoins réels de ses utilisateurs.',
    category: 'Other',
    module: 'Concevoir une interface utile',
    lessons: [
      ['Comprendre les besoins', 'Définissez les objectifs et les parcours prioritaires des utilisateurs.'],
      ['Prototyper et tester', 'Réalisez un prototype simple et améliorez-le avec des retours concrets.'],
    ],
  },
  {
    title: 'Gestion de projet agile',
    description: 'Découpez un projet en étapes courtes et rendez le travail d’équipe plus visible.',
    category: 'Other',
    module: 'Avancer par itérations',
    lessons: [
      ['Formuler des objectifs utiles', 'Transformez un besoin en tâches compréhensibles et priorisées.'],
      ['Suivre une itération', 'Planifiez, partagez les avancées et adaptez la suite selon les résultats.'],
    ],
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
      throw new Error('Seeder catalogue : teacher@cours-alygne.test introuvable.')
    }

    const titles = courses.map((course) => course.title)
    const [existingCourses] = await queryInterface.sequelize.query(
      'SELECT title FROM courses WHERE title IN (:titles)',
      { replacements: { titles } },
    )
    const existingTitles = new Set(existingCourses.map((course) => course.title))
    const missingCourses = courses.filter((course) => !existingTitles.has(course.title))

    if (missingCourses.length > 0) {
      await queryInterface.bulkInsert(
        'courses',
        missingCourses.map((course) => ({
          teacher_id: teacherId,
          title: course.title,
          description: course.description,
          category: course.category,
          status: 'published',
          published_at: now,
          created_at: now,
          updated_at: now,
        })),
      )
    }

    const [courseRows] = await queryInterface.sequelize.query(
      'SELECT id, title FROM courses WHERE title IN (:titles)',
      { replacements: { titles } },
    )
    const courseIds = courseRows.map((course) => course.id)
    const [existingModules] = await queryInterface.sequelize.query(
      'SELECT id, course_id FROM modules WHERE course_id IN (:courseIds) AND deleted_at IS NULL',
      { replacements: { courseIds } },
    )
    const coursesWithModules = new Set(existingModules.map((module) => String(module.course_id)))
    const missingModules = courseRows
      .filter((course) => !coursesWithModules.has(String(course.id)))
      .map((course) => {
        const details = courses.find((item) => item.title === course.title)
        return {
          course_id: course.id,
          title: details.module,
          position: 1,
          created_at: now,
          updated_at: now,
        }
      })

    if (missingModules.length > 0) {
      await queryInterface.bulkInsert('modules', missingModules)
    }

    const [modules] = await queryInterface.sequelize.query(
      'SELECT id, course_id FROM modules WHERE course_id IN (:courseIds) AND deleted_at IS NULL',
      { replacements: { courseIds } },
    )
    const moduleIds = modules.map((module) => module.id)
    const [existingLessons] = await queryInterface.sequelize.query(
      'SELECT module_id FROM lessons WHERE module_id IN (:moduleIds) AND deleted_at IS NULL',
      { replacements: { moduleIds } },
    )
    const modulesWithLessons = new Set(existingLessons.map((lesson) => String(lesson.module_id)))
    const lessons = modules.flatMap((module) => {
      if (modulesWithLessons.has(String(module.id))) return []
      const course = courseRows.find((item) => String(item.id) === String(module.course_id))
      const details = courses.find((item) => item.title === course.title)
      return details.lessons.map(([title, content], index) => ({
        module_id: module.id,
        title,
        content,
        position: index + 1,
        created_at: now,
        updated_at: now,
      }))
    })

    if (lessons.length > 0) {
      await queryInterface.bulkInsert('lessons', lessons)
    }
  },

  async down(queryInterface) {
    const titles = courses.map((course) => course.title)
    await queryInterface.bulkDelete('courses', { title: titles }, {})
  },
}
