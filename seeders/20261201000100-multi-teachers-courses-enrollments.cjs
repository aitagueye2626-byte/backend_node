'use strict'

const { randomUUID } = require('node:crypto')
const bcrypt = require('bcryptjs')

// Jeu de données multi-formateurs. Compatible MySQL et PostgreSQL :
// - les utilisateurs sont créés seulement s'ils manquent (recherche par email),
//   au lieu d'être insérés avec des identifiants textuels invalides en UUID
// - les cours et inscriptions sont retrouvés par titre/paire, donc rejouables
// - aucun identifiant n'est imposé à la base
const teachers = [
  { name: 'Professeur Mathématiques', email: 'teacher.math@cours-alygne.test' },
  { name: 'Professeur Physique', email: 'teacher.phys@cours-alygne.test' },
  { name: 'Professeur Chimie', email: 'teacher.chem@cours-alygne.test' },
]

const students = [
  { name: 'Élève 1', email: 'student1@cours-alygne.test' },
  { name: 'Élève 2', email: 'student2@cours-alygne.test' },
  { name: 'Élève 3', email: 'student3@cours-alygne.test' },
  { name: 'Élève 4', email: 'student4@cours-alygne.test' },
  { name: 'Élève 5', email: 'student5@cours-alygne.test' },
]

const courses = [
  {
    teacherEmail: 'teacher.math@cours-alygne.test',
    title: 'Mathématiques fondamentales',
    description: 'Cours de base en mathématiques',
    category: 'Dev',
  },
  {
    teacherEmail: 'teacher.math@cours-alygne.test',
    title: 'Algèbre avancée',
    description: 'Approches algébriques complexes',
    category: 'Data',
  },
  {
    teacherEmail: 'teacher.phys@cours-alygne.test',
    title: 'Physique classique',
    description: 'Mécanique et thermodynamique',
    category: 'Dev',
  },
  {
    teacherEmail: 'teacher.phys@cours-alygne.test',
    title: 'Électromagnétisme',
    description: 'Électrique, magnetisme et ondes',
    category: 'Data',
  },
  {
    teacherEmail: 'teacher.chem@cours-alygne.test',
    title: 'Chimie organique',
    description: 'Structure et réactions organiques',
    category: 'Other',
  },
  {
    teacherEmail: 'teacher.chem@cours-alygne.test',
    title: 'Chimie analytique',
    description: "Méthodes d'analyse chimique",
    category: 'Dev',
  },
]

const enrollments = [
  { studentEmail: 'student1@cours-alygne.test', courseTitle: 'Mathématiques fondamentales' },
  { studentEmail: 'student2@cours-alygne.test', courseTitle: 'Mathématiques fondamentales' },
  { studentEmail: 'student3@cours-alygne.test', courseTitle: 'Algèbre avancée' },
  { studentEmail: 'student4@cours-alygne.test', courseTitle: 'Physique classique' },
  { studentEmail: 'student5@cours-alygne.test', courseTitle: 'Physique classique' },
  { studentEmail: 'student1@cours-alygne.test', courseTitle: 'Électromagnétisme' },
  { studentEmail: 'student2@cours-alygne.test', courseTitle: 'Chimie organique' },
  { studentEmail: 'student3@cours-alygne.test', courseTitle: 'Chimie analytique' },
]

async function ensureUsers(queryInterface, entries, role, passwordHash, now) {
  const emails = entries.map((entry) => entry.email)
  const [existing] = await queryInterface.sequelize.query(
    'SELECT id, email FROM users WHERE email IN (:emails)',
    { replacements: { emails } },
  )
  const byEmail = new Map(existing.map((user) => [user.email, user.id]))

  const missing = entries.filter((entry) => !byEmail.has(entry.email))
  if (missing.length > 0) {
    await queryInterface.bulkInsert(
      'users',
      missing.map((entry) => ({
        id: randomUUID(),
        name: entry.name,
        email: entry.email,
        password_hash: passwordHash,
        role,
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      })),
    )

    const [created] = await queryInterface.sequelize.query(
      'SELECT id, email FROM users WHERE email IN (:emails)',
      { replacements: { emails: missing.map((entry) => entry.email) } },
    )
    for (const user of created) byEmail.set(user.email, user.id)
  }

  return byEmail
}

module.exports = {
  async up(queryInterface) {
    const now = new Date()
    const passwordHash = await bcrypt.hash('Password123!', 12)

    const teacherIds = await ensureUsers(queryInterface, teachers, 'teacher', passwordHash, now)
    const studentIds = await ensureUsers(queryInterface, students, 'learner', passwordHash, now)

    const titles = courses.map((course) => course.title)
    const [existingCourses] = await queryInterface.sequelize.query(
      'SELECT id, title FROM courses WHERE title IN (:titles)',
      { replacements: { titles } },
    )
    const knownTitles = new Set(existingCourses.map((course) => course.title))

    const missingCourses = courses
      .filter((course) => !knownTitles.has(course.title))
      .map((course) => ({
        teacher_id: teacherIds.get(course.teacherEmail),
        title: course.title,
        description: course.description,
        category: course.category,
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      }))

    if (missingCourses.length > 0) {
      await queryInterface.bulkInsert('courses', missingCourses)
    }

    const [courseRows] = await queryInterface.sequelize.query(
      'SELECT id, title FROM courses WHERE title IN (:titles)',
      { replacements: { titles } },
    )
    const courseIdByTitle = new Map(courseRows.map((course) => [course.title, course.id]))

    const [existingEnrollments] = await queryInterface.sequelize.query(
      'SELECT "userId", "courseId" FROM enrollments',
    )
    const knownPairs = new Set(
      existingEnrollments.map((row) => `${row.userId}:${row.courseId}`),
    )

    const enrollmentsToCreate = enrollments
      .map((entry) => ({
        userId: studentIds.get(entry.studentEmail),
        courseId: courseIdByTitle.get(entry.courseTitle),
        enrolledAt: now,
      }))
      .filter(
        (entry) =>
          entry.userId && entry.courseId && !knownPairs.has(`${entry.userId}:${entry.courseId}`),
      )

    if (enrollmentsToCreate.length > 0) {
      await queryInterface.bulkInsert('enrollments', enrollmentsToCreate)
    }
  },

  async down(queryInterface) {
    const emails = [...teachers, ...students].map((entry) => entry.email)
    await queryInterface.bulkDelete('courses', { title: courses.map((course) => course.title) }, {})
    await queryInterface.bulkDelete('users', { email: emails }, {})
  },
}
