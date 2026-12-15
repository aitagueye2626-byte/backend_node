'use strict'

module.exports = {
  async up(queryInterface) {
    const now = new Date()
    await queryInterface.bulkInsert('enrollments', [
      {
        userId: '2160cdc7-151d-465b-848f-127dcb69e33c', // Apprenant 1
        courseId: 1,
        enrolledAt: now,
      },
      {
        userId: 'faaee7ac-f7c0-4cbd-b107-e141e0f03754', // Apprenant 2
        courseId: 1,
        enrolledAt: now,
      },
      {
        userId: '281a47ff-b5e8-4014-930b-6244b3a56621', // Apprenant 3
        courseId: 2,
        enrolledAt: now,
      },
      {
        userId: 'a0a2b551-081d-4262-b196-b1edfcf05aba', // Apprenant Démo
        courseId: 3,
        enrolledAt: now,
      },
    ])
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('enrollments', null, {})
  },
}