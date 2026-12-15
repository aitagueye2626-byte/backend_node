import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js'
import {
  CourseModuleRepository,
  type ICourseModuleRepository,
} from './course-module.repository.js'
import {
  CourseRepository,
  type CourseDetail,
  type CourseWithTeacher,
  type ICourseRepository,
} from './course.repository.js'
import {
  assertCanManageCourse,
  canViewCourse,
  type CourseActor,
} from './course.policy.js'
import type {
  CreateCourseInput,
  CreateLessonInput,
  CreateModuleInput,
  ListCoursesQuery,
  UpdateCourseInput,
} from './course.schema.js'
import { Op } from 'sequelize'
import type { CourseWhereOptions } from './course.repository.js'
import { LessonRepository, type ILessonRepository } from './lesson.repository.js'

export class CourseService {
  constructor(
    private readonly courses: ICourseRepository = new CourseRepository(),
    private readonly modules: ICourseModuleRepository = new CourseModuleRepository(),
    private readonly lessons: ILessonRepository = new LessonRepository(),
  ) {}

  async list(actor: CourseActor, query: ListCoursesQuery) {
    if (actor.role === 'learner' && query.status === 'draft') {
      return {
        courses: [],
        pagination: {
          page: query.page,
          per_page: query.per_page,
          total: 0,
          total_pages: 0,
        },
      }
    }

    const where: CourseWhereOptions = {}

    if (actor.role === 'learner') {
      where.status = 'published'
    } else if (actor.role === 'teacher') {
      if (query.status === 'draft') {
        where.status = 'draft'
        where.teacherId = actor.userId
      } else if (query.status === 'published') {
        where.status = 'published'
      } else {
        where.status = undefined
        where.or = [{ status: 'published' }, { teacherId: actor.userId }]
      }
    } else if (query.status) {
      where.status = query.status
    } else {
      where.status = undefined
    }

    if (query.category) where.category = query.category
    if (query.search) where.title = { [Op.like]: `%${query.search}%` }
    if (query.teacher_id) where.teacherId = query.teacher_id

    const result = await this.courses.list({
      page: query.page,
      per_page: query.per_page,
      where,
    })
    return {
      courses: result.rows,
      pagination: result.pagination,
    }
  }

  async listPublished(query: Pick<ListCoursesQuery, 'page' | 'per_page' | 'search' | 'category'>) {
    const where: CourseWhereOptions = { status: 'published' }
    if (query.category) where.category = query.category
    if (query.search) where.title = { [Op.like]: `%${query.search}%` }

    const result = await this.courses.list({
      page: query.page,
      per_page: query.per_page,
      where,
    })
    return {
      courses: result.rows,
      pagination: result.pagination,
    }
  }

  async show(actor: CourseActor, id: number) {
    const course = await this.courses.findDetail(id)
    if (!course || !canViewCourse(actor, course)) {
    
      throw new NotFoundError('Cours introuvable.')
    }
    return this.toDetail(course)
  }

  async showPublished(id: number) {
    const course = await this.courses.findDetail(id)
    if (!course || course.status !== 'published') {
      throw new NotFoundError('Cours introuvable.')
    }
    return this.toDetail(course)
  }

  async create(actor: CourseActor, input: CreateCourseInput) {
    if (actor.role !== 'admin' && actor.role !== 'teacher') {
      throw new ForbiddenError(
        'Seul un teacher ou un administrateur peut créer un cours.',
        'COURSE_FORBIDDEN',
      )
    }
    const course = await this.courses.create({
      teacherId: actor.userId,
      title: input.title,
      description: input.description ?? null,
      category: input.category,
    })
    return this.show(actor, course.id)
  }

  async update(actor: CourseActor, id: number, input: UpdateCourseInput) {
    const course = await this.requireManagedCourse(actor, id)
    const updated = await this.courses.update(course.id, input)
    if (!updated) throw new NotFoundError('Cours introuvable.')
    return this.show(actor, updated.id)
  }

  async destroy(actor: CourseActor, id: number) {
    const course = await this.requireManagedCourse(actor, id)
    const deleted = await this.courses.softDeleteCascade(course.id)
    if (!deleted) throw new NotFoundError('Cours introuvable.')
    return { message: 'Cours supprimé.' }
  }

  async publish(actor: CourseActor, id: number) {
    const course = await this.requireManagedCourse(actor, id)

    if (course.status !== 'published') {
      if ((await this.modules.countByCourse(course.id)) === 0) {
        throw new BadRequestError(
          'Ajoutez au moins un module avant de publier le cours.',
        )
      }
      if ((await this.lessons.countByCourse(course.id)) === 0) {
        throw new BadRequestError(
          'Ajoutez au moins une leçon avant de publier le cours.',
        )
      }

      const published = await this.courses.markPublished(course.id, new Date())
      if (!published) throw new NotFoundError('Cours introuvable.')
    }

    return this.show(actor, course.id)
  }

  async createModule(actor: CourseActor, courseId: number, input: CreateModuleInput) {
    const course = await this.requireManagedCourse(actor, courseId)
    const module = await this.modules.createAtEnd({
      courseId: course.id,
      title: input.title,
    })
    if (!module) throw new NotFoundError('Cours introuvable.')
    return module.toCourseJSON()
  }

  async createLesson(actor: CourseActor, moduleId: number, input: CreateLessonInput) {
    const parent = await this.modules.findById(moduleId)
    if (!parent) throw new NotFoundError('Module introuvable.')
    await this.requireManagedCourse(actor, parent.courseId)

    const lesson = await this.lessons.createAtEnd({
      moduleId: parent.id,
      title: input.title,
      content: input.content,
    })
    if (!lesson) throw new NotFoundError('Module introuvable.')
    return lesson.toLessonJSON()
  }

  private async requireManagedCourse(actor: CourseActor, id: number) {
    const course = await this.courses.findById(id)
    if (!course) throw new NotFoundError('Cours introuvable.')
    assertCanManageCourse(actor, course)
    return course
  }

  private toSummary(course: CourseWithTeacher) {
    return {
      ...course.toSummaryJSON(),
      teacher: course.teacher                                                                                                             
        ? { id: course.teacher.id, name: course.teacher.name }
        : null,
    }
  }

  private toDetail(course: CourseDetail) {
    const modules = course.modules ?? []
    const lessonCount = modules.reduce(
      (total, module) => total + (module.lessons?.length ?? 0),
      0,
    )

    return {
      ...course.toDetailJSON(),
      teacher: course.teacher
        ? { id: course.teacher.id, name: course.teacher.name }
        : null,
      modules: modules.map((module) => ({
        ...module.toCourseJSON(),
        lessons: (module.lessons ?? []).map((lesson) => lesson.toLessonJSON()),
      })),
      counts: {
        modules: modules.length,
        lessons: lessonCount,
      },
    }
  }
/////

  async listByTeacher(teacherId: string) {
    const result = await this.courses.list({
      page: 1,
      per_page: 100,
      where: { teacherId },
    })

    return result.rows
  }
}
