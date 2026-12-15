'use strict'

const { randomUUID } = require('node:crypto')
const bcrypt = require('bcryptjs')

module.exports = {
  async up(queryInterface) {
    const now = new Date()
    const passwordHash = await bcrypt.hash('Password123!', 12)

    // UUIDs fixes pour les comptes de démonstration (login)
    const adminId = 'admin-demo-001'
    const teacherId = 'teacher-demo-001'
    const learnerId = 'learner-demo-001'

    // UUIDs pour les nouveaux users du seeder
    const teacherMathId = randomUUID()
    const teacherPhysId = randomUUID()
    const teacherChemId = randomUUID()
    const student1Id = randomUUID()
    const student2Id = randomUUID()
    const student3Id = randomUUID()
    const student4Id = randomUUID()
    const student5Id = randomUUID()

    // CRÉER D'ABORD les comptes de login spéciaux (admin, teacher, learner)
    await queryInterface.bulkInsert('users', [
      {
        id: adminId,
        name: 'Administrateur Démo',
        email: 'admin@cours-alygne.test',
        password_hash: passwordHash,
        role: 'admin',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: teacherId,
        name: 'Professeur Démo',
        email: 'teacher@cours-alygne.test',
        password_hash: passwordHash,
        role: 'teacher',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: learnerId,
        name: 'Apprenant Démo',
        email: 'learner@cours-alygne.test',
        password_hash: passwordHash,
        role: 'learner',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
    ])

    // Puis les nouveaux users pour le test de multi-professeurs
    await queryInterface.bulkInsert('users', [
      {
        id: teacherMathId,
        name: 'Professeur Mathématiques',
        email: 'teacher.math@cours-alygne.test',
        password_hash: passwordHash,
        role: 'teacher',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: teacherPhysId,
        name: 'Professeur Physique',
        email: 'teacher.phys@cours-alygne.test',
        password_hash: passwordHash,
        role: 'teacher',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: teacherChemId,
        name: 'Professeur Chimie',
        email: 'teacher.chem@cours-alygne.test',
        password_hash: passwordHash,
        role: 'teacher',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: student1Id,
        name: 'Élève 1',
        email: 'student1@cours-alygne.test',
        password_hash: passwordHash,
        role: 'learner',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: student2Id,
        name: 'Élève 2',
        email: 'student2@cours-alygne.test',
        password_hash: passwordHash,
        role: 'learner',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: student3Id,
        name: 'Élève 3',
        email: 'student3@cours-alygne.test',
        password_hash: passwordHash,
        role: 'learner',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: student4Id,
        name: 'Élève 4',
        email: 'student4@cours-alygne.test',
        password_hash: passwordHash,
        role: 'learner',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: student5Id,
        name: 'Élève 5',
        email: 'student5@cours-alygne.test',
        password_hash: passwordHash,
        role: 'learner',
        is_active: true,
        email_verified_at: now,
        auth_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        password_changed_at: null,
        created_at: now,
        updated_at: now,
      },
    ])

    await queryInterface.bulkInsert('courses', [
      {
        id: 1,
        teacher_id: teacherMathId,
        title: 'Mathématiques fondamentales',
        description: 'Cours de base en mathématiques',
        category: 'Dev',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 2,
        teacher_id: teacherMathId,
        title: 'Algèbre avancée',
        description: 'Approches algébriques complexes',
        category: 'Data',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 3,
        teacher_id: teacherPhysId,
        title: 'Physique classique',
        description: 'Mécanique et thermodynamique',
        category: 'Dev',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 4,
        teacher_id: teacherPhysId,
        title: 'Électromagnétisme',
        description: 'Électrique, magnetisme et ondes',
        category: 'Data',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 5,
        teacher_id: teacherChemId,
        title: 'Chimie organique',
        description: 'Structure et réactions organiques',
        category: 'Other',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: 6,
        teacher_id: teacherChemId,
        title: 'Chimie analytique',
        description: 'Méthodes d\'analyse chimique',
        category: 'Dev',
        status: 'published',
        published_at: now,
        created_at: now,
        updated_at: now,
      },
    ])

    await queryInterface.bulkInsert('enrollments', [
      { userId: student1Id, courseId: 1, enrolledAt: now },
      { userId: student2Id, courseId: 1, enrolledAt: now },
      { userId: student3Id, courseId: 2, enrolledAt: now },
      { userId: student4Id, courseId: 3, enrolledAt: now },
      { userId: student5Id, courseId: 3, enrolledAt: now },
      { userId: student1Id, courseId: 4, enrolledAt: now },
      { userId: student2Id, courseId: 5, enrolledAt: now },
      { userId: student3Id, courseId: 6, enrolledAt: now },
    ])
  },

  async down(queryInterface) {
    // Supprimer d'abord les inscriptions, puis les courses, puis les users spéciaux
    await queryInterface.bulkDelete('enrollments', null, {})
    await queryInterface.bulkDelete('courses', null, {})
    // Supprimer les users par leurs emails connus
    await queryInterface.bulkDelete('users', {
      email: [
        'admin@cours-alygne.test',
        'teacher@cours-alygne.test',
        'learner@cours-alygne.test',
        'teacher.math@cours-alygne.test',
        'teacher.phys@cours-alygne.test',
        'teacher.chem@cours-alygne.test',
        'student1@cours-alygne.test',
        'student2@cours-alygne.test',
        'student3@cours-alygne.test',
        'student4@cours-alygne.test',
        'student5@cours-alygne.test',
      ],
    }, {})
  },
}