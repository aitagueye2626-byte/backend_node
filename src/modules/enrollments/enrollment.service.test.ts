import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Transaction } from 'sequelize'
import { verifyPassword } from '../../shared/password.js'
import { Enrollment } from './enrollment.model.js'
import { EnrollmentService } from './enrollment.service.js'
import { Course } from '../courses/course.model.js'
import { User } from '../users/user.model.js'

function courseWithTeacher(teacherId: string) {
  return Object.assign(Object.create(Course.prototype), { teacherId, title: 'Cours de test' })
}

describe('EnrollmentService', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('uses the declared aliases when listing the current user enrollments', async () => {
    const findAll = vi.spyOn(Enrollment, 'findAll').mockResolvedValue([])
    const service = new EnrollmentService()

    await service.listMyEnrollments('learner-id')

    expect(findAll).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'learner-id' },
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title', 'status', 'category'],
          include: [{ model: User, as: 'teacher', attributes: ['name'] }],
        },
      ],
    }))
  })

  it('uses the declared user alias when listing course enrollments', async () => {
    const findAll = vi.spyOn(Enrollment, 'findAll').mockResolvedValue([])
    vi.spyOn(Course, 'findByPk').mockResolvedValue(courseWithTeacher('teacher-id'))
    const service = new EnrollmentService()

    await service.listEnrollments({ userId: 'teacher-id', role: 'teacher' }, 42)

    expect(findAll).toHaveBeenCalledWith(expect.objectContaining({
      where: { courseId: 42 },
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
    }))
  })

  it('refuses to show enrollments to a teacher who does not own the course', async () => {
    vi.spyOn(Course, 'findByPk').mockResolvedValue(courseWithTeacher('owner-id'))
    const findAll = vi.spyOn(Enrollment, 'findAll').mockResolvedValue([])
    const service = new EnrollmentService()

    await expect(service.listEnrollments({ userId: 'other-id', role: 'teacher' }, 42))
      .rejects.toMatchObject({ status: 403 })
    expect(findAll).not.toHaveBeenCalled()
  })

  it('refuses to create and enroll a learner for a course the teacher does not own', async () => {
    vi.spyOn(Course, 'findByPk').mockResolvedValue(courseWithTeacher('owner-id'))
    const findOne = vi.spyOn(User, 'findOne')
    const service = new EnrollmentService()

    await expect(service.createAndEnrollLearner(
      { userId: 'other-id', role: 'teacher' },
      42,
      {
        name: 'Awa Ndiaye',
        email: 'awa@example.com',
        password: 'Student123!',
        password_confirmation: 'Student123!',
      },
    )).rejects.toMatchObject({ status: 403 })
    expect(findOne).not.toHaveBeenCalled()
  })

  it('crée le compte apprenant et son inscription dans une transaction', async () => {
    vi.spyOn(Course, 'findByPk').mockResolvedValue(courseWithTeacher('teacher-id'))
    vi.spyOn(User, 'findOne').mockResolvedValue(null)
    const learner = Object.assign(Object.create(User.prototype), {
      id: 'learner-id',
      name: 'Awa Ndiaye',
      email: 'awa@example.com',
    })
    const createUser = vi.spyOn(User, 'create').mockResolvedValue(learner)
    const enrollment = Object.assign(Object.create(Enrollment.prototype), { id: 7 })
    const createEnrollment = vi.spyOn(Enrollment, 'create').mockResolvedValue(enrollment)
    const service = new EnrollmentService(
      <T>(callback: (transaction: Transaction) => Promise<T>) => callback({} as Transaction),
    )

    const result = await service.createAndEnrollLearner(
      { userId: 'teacher-id', role: 'teacher' },
      42,
      {
        name: 'Awa Ndiaye',
        email: 'awa@example.com',
        password: 'Student123!',
        password_confirmation: 'Student123!',
      },
    )

    expect(User.create).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Awa Ndiaye',
      email: 'awa@example.com',
      role: 'learner',
      isActive: true,
      emailVerifiedAt: null,
    }), expect.objectContaining({ transaction: expect.any(Object) }))
    const storedPasswordHash = createUser.mock.calls[0]?.[0]?.passwordHash
    expect(storedPasswordHash).toEqual(expect.any(String))
    if (!storedPasswordHash) throw new Error('Le mot de passe haché doit être transmis au modèle.')
    expect(await verifyPassword('Student123!', storedPasswordHash)).toBe(true)
    expect(createEnrollment).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'learner-id',
      courseId: 42,
    }), expect.objectContaining({ transaction: expect.any(Object) }))
    expect(result).toMatchObject({
      user: { id: 'learner-id', name: 'Awa Ndiaye', email: 'awa@example.com' },
      courseTitle: 'Cours de test',
    })
  })
})
