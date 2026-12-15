import { logger } from '../../config/logger.js'
import { Op, UniqueConstraintError, type Transaction } from 'sequelize'
import { sequelize } from '../../database/sequelize.js'
import { hashPassword } from '../../shared/password.js'
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js'
import { Enrollment } from '../enrollments/enrollment.model.js'
import { Course } from '../courses/course.model.js'
import { User, type UserRole } from '../users/user.model.js'
import type { CreateCourseLearnerInput } from './enrollment.schema.js'

type TransactionExecutor = <T>(callback: (transaction: Transaction) => Promise<T>) => Promise<T>
const executeTransaction: TransactionExecutor = (callback) => sequelize.transaction(callback)

export class EnrollmentService {
  constructor(private readonly runTransaction: TransactionExecutor = executeTransaction) {}

  async enrollUser(courseId: number, userId: string) {
    const course = await Course.findByPk(courseId)
    if (!course) {
      throw new NotFoundError('Cours introuvable.')
    }
    if (course.status !== 'published') {
      throw new BadRequestError('Ce cours n\'est pas encore publié.')
    }

    const existingEnrollment = await Enrollment.findOne({
      where: { userId, courseId },
    })
    if (existingEnrollment) {
      throw new BadRequestError('Vous êtes déjà inscrit à ce cours.')
    }

    const enrollment = await Enrollment.create({
      userId,
      courseId,
      enrolledAt: new Date(),
    })

    logger.info({ enrollmentId: enrollment.id, courseId, userId }, 'Inscription créée.')
    return enrollment
  }

  async listEnrollments(actor: { userId: string; role: UserRole }, courseId: number) {
    const course = await Course.findByPk(courseId)
    if (!course) {
      throw new NotFoundError('Cours introuvable.')
    }

    const isOwner = String(course.teacherId) === actor.userId
    if (actor.role !== 'admin' && !(actor.role === 'teacher' && isOwner)) {
      throw new ForbiddenError(
        'Seul l’administrateur ou le formateur responsable du cours peut consulter ses inscriptions.',
        'ENROLLMENT_FORBIDDEN',
      )
    }

    const enrollments = await Enrollment.findAll({
      where: { courseId },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email'],
        },
      ],
      order: [['enrolledAt', 'DESC']],
    })

    return enrollments
  }

  async enrollExistingLearner(
    actor: { userId: string; role: UserRole },
    courseId: number,
    userId: string,
  ) {
    const course = await this.findManageableCourse(actor, courseId)
    const learner = await User.findByPk(userId)
    if (!learner || learner.role !== 'learner') {
      throw new NotFoundError('Apprenant introuvable.')
    }

    const [enrollment, created] = await Enrollment.findOrCreate({
      where: { userId, courseId },
      defaults: { userId, courseId, enrolledAt: new Date() },
    })
    if (created) {
      logger.info({ enrollmentId: enrollment.id, courseId, userId, actorId: actor.userId }, 'Apprenant inscrit au cours.')
    }
    return { enrollment, created, courseTitle: course.title }
  }

  async searchLearnersForCourse(
    actor: { userId: string; role: UserRole },
    courseId: number,
    search = '',
  ) {
    await this.findManageableCourse(actor, courseId)
    const trimmedSearch = search.trim()
    return User.findAll({
      where: {
        role: 'learner',
        isActive: true,
        ...(trimmedSearch
          ? {
              [Op.or]: [
                { name: { [Op.like]: `%${trimmedSearch}%` } },
                { email: { [Op.like]: `%${trimmedSearch}%` } },
              ],
            }
          : {}),
      },
      attributes: ['id', 'name', 'email'],
      order: [['name', 'ASC']],
      limit: 20,
    })
  }

  async createAndEnrollLearner(
    actor: { userId: string; role: UserRole },
    courseId: number,
    input: CreateCourseLearnerInput,
  ) {
    const course = await this.findManageableCourse(actor, courseId)
    const existing = await User.findOne({ where: { email: input.email } })
    if (existing) {
      throw new ConflictError('Cette adresse e-mail possède déjà un compte. Recherche l’apprenant existant pour l’inscrire.')
    }

    const passwordHash = await hashPassword(input.password)
    try {
      const user = await this.runTransaction(async (transaction) => {
        const duplicate = await User.findOne({ where: { email: input.email }, transaction })
        if (duplicate) {
          throw new ConflictError('Cette adresse e-mail possède déjà un compte. Recherche l’apprenant existant pour l’inscrire.')
        }

        const learner = await User.create({
          name: input.name,
          email: input.email,
          passwordHash,
          role: 'learner',
          isActive: true,
          emailVerifiedAt: null,
        }, { transaction })
        await Enrollment.create({
          userId: learner.id,
          courseId,
          enrolledAt: new Date(),
        }, { transaction })
        return learner
      })

      logger.info(
        { userId: user.id, courseId, actorId: actor.userId },
        'Nouveau compte apprenant créé et inscrit par un formateur.',
      )
      return {
        user: { id: user.id, name: user.name, email: user.email },
        courseTitle: course.title,
      }
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictError('Cette adresse e-mail possède déjà un compte. Recherche l’apprenant existant pour l’inscrire.')
      }
      throw error
    }
  }

  async listMyEnrollments(userId: string) {
    const enrollments = await Enrollment.findAll({
      where: { userId },
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title', 'status', 'category'],
          include: [
            {
              model: User,
              as: 'teacher',
              attributes: ['name'],
            },
          ],
        },
      ],
      order: [['enrolledAt', 'DESC']],
    })

    return enrollments
  }

  async enrollStudents(
    actor: { userId: string; role: UserRole },
    courseId: number,
    userIds: string[],
  ) {
    const course = await Course.findByPk(courseId)
    if (!course) {
      throw new NotFoundError('Cours introuvable.')
    }

    const isOwner = course.teacherId === actor.userId
    if (actor.role !== 'admin' && !(actor.role === 'teacher' && isOwner)) {
      throw new ForbiddenError(
        'Seul l’administrateur ou le teacher propriétaire du cours peut y ajouter des étudiants.',
        'ENROLLMENT_FORBIDDEN',
      )
    }

    const resolved = await this.resolveUserIds(userIds)
    if (resolved.unknown.length > 0) {
      throw new BadRequestError('Certains utilisateurs sont introuvables.', {
        unknownIds: resolved.unknown,
      })
    }

    const users = await User.findAll({
      where: { id: resolved.ids },
      attributes: ['id', 'role'],
    })
    const foundIds = new Set(users.map((user) => user.id))
    const unknownIds = resolved.ids.filter((id) => !foundIds.has(id))
    if (unknownIds.length > 0) {
      throw new BadRequestError('Certains utilisateurs sont introuvables.', { unknownIds })
    }

    const existing = await Enrollment.findAll({
      where: { courseId },
      attributes: ['userId'],
    })
    const alreadyEnrolled = new Set(existing.map((enrollment) => enrollment.userId))

    const targetIds = [...new Set(resolved.ids)]
    const toCreate = targetIds.filter((id) => !alreadyEnrolled.has(id))

    if (toCreate.length > 0) {
      const now = new Date()
      await Enrollment.bulkCreate(
        toCreate.map((userId) => ({ userId, courseId, enrolledAt: now })),
        { ignoreDuplicates: true },
      )
      logger.info(
        { courseId, actorId: actor.userId, added: toCreate.length },
        'Inscriptions ajoutées au cours.',
      )
    }

    return {
      added: toCreate.length,
      courseTitle: course.title,
    }
  }

 
  private async resolveUserIds(values: string[]) {
    const ranks = values.filter((value) => /^\d+$/.test(value)).map(Number)
    const uuids = values.filter((value) => !/^\d+$/.test(value))

    if (ranks.length === 0 && uuids.length === 0) return { ids: [], unknown: [] }

    const users = await User.findAll({
      attributes: ['id', 'userId'],
      where: {
        [Op.or]: [
          ...(uuids.length ? [{ id: { [Op.in]: uuids } }] : []),
          ...(ranks.length ? [{ userId: { [Op.in]: ranks } }] : []),
        ],
      },
    })

    const byUuid = new Set(users.map((user) => user.id))
    const byRank = new Map(users.map((user) => [String(user.userId), user.id]))

    const ids: string[] = []
    const unknown: string[] = []
    for (const value of values) {
      const match = /^\d+$/.test(value) ? byRank.get(value) : byUuid.has(value) ? value : undefined
      if (match) ids.push(match)
      else unknown.push(value)
    }

    return { ids, unknown }
  }

  private async findManageableCourse(actor: { userId: string; role: UserRole }, courseId: number) {
    const course = await Course.findByPk(courseId)
    if (!course) throw new NotFoundError('Cours introuvable.')

    const isOwner = String(course.teacherId) === actor.userId
    if (actor.role !== 'admin' && !(actor.role === 'teacher' && isOwner)) {
      throw new ForbiddenError(
        'Seul l’administrateur ou le formateur responsable du cours peut gérer ses inscriptions.',
        'ENROLLMENT_FORBIDDEN',
      )
    }
    return course
  }
}