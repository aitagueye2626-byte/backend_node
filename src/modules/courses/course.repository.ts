import { Op, type WhereOptions } from 'sequelize'
import { User } from '../users/user.model.js'
import { Course, type CourseCategory, type CourseStatus } from './course.model.js'
import { CourseModule } from './course-module.model.js'
import { Lesson } from './lesson.model.js'

export interface CreateCourseRecord {
  teacherId: string
  title: string
  description?: string | null
  category?: CourseCategory
}

export interface UpdateCourseRecord {
  title?: string
  description?: string | null
  category?: CourseCategory
}

export type CourseWhereOptions = {
  status?: CourseStatus
  category?: CourseCategory
  title?: string | { [Op.like]: string }
  teacherId?: string
  or?: Array<{ status?: CourseStatus; teacherId?: string }>
  [key: string]: any
}

export interface ListCoursesInput {
  page: number
  per_page: number
  where?: CourseWhereOptions
}

export type CourseWithTeacher = Course & { teacher?: User }
export type CourseDetail = CourseWithTeacher & {
  modules?: Array<CourseModule & { lessons?: Lesson[] }>
}

export interface ICourseRepository {
  create(data: CreateCourseRecord): Promise<Course>
  findById(id: number): Promise<Course | null>
  findDetail(id: number): Promise<CourseDetail | null>
  list(input: ListCoursesInput): Promise<{
    rows: CourseWithTeacher[]
    count: number
    pagination: { page: number; per_page: number; total: number; total_pages: number }
  }>
  update(id: number, data: UpdateCourseRecord): Promise<Course | null>
  markPublished(id: number, at: Date): Promise<Course | null>
  softDeleteCascade(id: number): Promise<boolean>
}

export class CourseRepository implements ICourseRepository {
  create(data: CreateCourseRecord): Promise<Course> {
    return Course.create({
      teacherId: data.teacherId,
      title: data.title,
      description: data.description ?? null,
      category: data.category ?? 'Other',
      status: 'draft',
    })
  }

  findById(id: number): Promise<Course | null> {
    return Course.findByPk(id)
  }

  async findDetail(id: number): Promise<CourseDetail | null> {
    const course = await Course.findByPk(id, {
      include: [
        { model: User, as: 'teacher', attributes: ['id', 'name'] },
        {
          model: CourseModule,
          as: 'modules',
          include: [{ model: Lesson, as: 'lessons' }],
        },
      ],
      order: [
        [{ model: CourseModule, as: 'modules' }, 'position', 'ASC'],
        [
          { model: CourseModule, as: 'modules' },
          { model: Lesson, as: 'lessons' },
          'position',
          'ASC',
        ],
      ],
    })
    return course as CourseDetail | null
  }

  async list(input: ListCoursesInput): Promise<{
    rows: CourseWithTeacher[]
    count: number
    pagination: { page: number; per_page: number; total: number; total_pages: number }
  }> {
    const defaultConditions: WhereOptions = { status: 'published' }

    const { or, ...whereConditions } = input.where || {}
    const conditions: WhereOptions = {
      ...defaultConditions,
      ...whereConditions,
      ...(or ? { [Op.or]: or } : {}),
    }

    // Sans statut explicite, seuls les cours publiés sont listés.
    if (input.where?.status) {
      conditions.status = input.where.status
    } else if (input.where && Object.prototype.hasOwnProperty.call(input.where, 'status')) {
      // Statut explicitement neutralisé (ex. liste admin sans filtre) : aucun filtre.
      delete (conditions as { status?: unknown }).status
    }

    const offset = (input.page - 1) * input.per_page

    const result = await Course.findAndCountAll({
      where: conditions,
      order: [['createdAt', 'DESC']],
      limit: input.per_page,
      offset: offset,
      include: [{ model: User, as: 'teacher', attributes: ['id', 'name'] }],
    })

    return {
      rows: result.rows as CourseWithTeacher[],
      count: result.count,
      pagination: {
        page: input.page,
        per_page: input.per_page,
        total: result.count,
        total_pages: Math.ceil(result.count / input.per_page),
      },
    }
  }

  async update(id: number, data: UpdateCourseRecord): Promise<Course | null> {
    const course = await Course.findByPk(id)
    return course ? course.update(data) : null
  }

  async markPublished(id: number, at: Date): Promise<Course | null> {
    const course = await Course.findByPk(id)
    return course ? course.update({ status: 'published', publishedAt: at }) : null
  }

  async softDeleteCascade(id: number): Promise<boolean> {
    const course = await Course.findByPk(id)
    if (!course) return false

    const modules = await CourseModule.findAll({
      where: { courseId: id },
      attributes: ['id'],
      paranoid: false,
    })
    const moduleIds = modules.map((module) => module.id)

    if (moduleIds.length > 0) {
      await Lesson.destroy({
        where: { moduleId: { [Op.in]: moduleIds } },
      })
    }
    await CourseModule.destroy({ where: { courseId: id } })
    await course.destroy()
    return true
  }
}
