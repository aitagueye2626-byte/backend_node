import { initializeModels } from '../../database/models.js'
import { Op } from 'sequelize'
import { CourseModule } from '../../modules/courses/course-module.model.js'
import type {
  CreateCourseModuleRecord,
  ICourseModuleRepository,
} from '../../modules/courses/course-module.repository.js'
import type {
  CourseDetail,
  CourseWithTeacher,
  CreateCourseRecord,
  ICourseRepository,
  ListCoursesInput,
  CourseWhereOptions,
  UpdateCourseRecord,
} from '../../modules/courses/course.repository.js'
import { Course } from '../../modules/courses/course.model.js'
import { Lesson } from '../../modules/courses/lesson.model.js'
import type {
  CreateLessonRecord,
  ILessonRepository,
} from '../../modules/courses/lesson.repository.js'

initializeModels()

/**
 * Magasin partagé par les trois faux repositories : le service a besoin que
 * `findDetail` puisse rattacher les modules et leçons, comme le fait Sequelize.
 */
export class InMemoryCourseStore {
  readonly courses = new Map<number, Course>()
  readonly modules = new Map<number, CourseModule>()
  readonly lessons = new Map<number, Lesson>()

  private nextCourseId = 1
  private nextModuleId = 1
  private nextLessonId = 1

  newCourseId(): number {
    return this.nextCourseId++
  }

  newModuleId(): number {
    return this.nextModuleId++
  }

  newLessonId(): number {
    return this.nextLessonId++
  }
}

export class InMemoryCourseRepository implements ICourseRepository {
  constructor(private readonly store: InMemoryCourseStore) {}

  create(data: CreateCourseRecord): Promise<Course> {
    const now = new Date()
    const course = Course.build(
      {
        id: this.store.newCourseId(),
        teacherId: data.teacherId,
        title: data.title,
        description: data.description ?? null,
        category: data.category ?? 'Other',
        status: 'draft',
        publishedAt: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      { isNewRecord: false },
    )
    this.store.courses.set(course.id, course)
    return Promise.resolve(course)
  }

  findById(id: number): Promise<Course | null> {
    return Promise.resolve(this.store.courses.get(id) ?? null)
  }

  findDetail(id: number): Promise<CourseDetail | null> {
    const course = this.store.courses.get(id)
    if (!course) return Promise.resolve(null)

    const modules = [...this.store.modules.values()]
      .filter((module) => module.courseId === id)
      .sort((left, right) => left.position - right.position)
      .map((module) => {
        const detail = module as CourseModule & { lessons?: Lesson[] }
        detail.lessons = [...this.store.lessons.values()]
          .filter((lesson) => lesson.moduleId === module.id)
          .sort((left, right) => left.position - right.position)
        return detail
      })

    return Promise.resolve(Object.assign(course, { modules }) as CourseDetail)
  }

  list(input: ListCoursesInput): Promise<{
    rows: CourseWithTeacher[]
    count: number
    pagination: { page: number; per_page: number; total: number; total_pages: number }
  }> {
    let rows = [...this.store.courses.values()]

    // Build WHERE conditions from the new input.where format
    const where = input.where || {}

    // Default to published status unless overridden
    if (
      !where.status &&
      !Object.prototype.hasOwnProperty.call(where, 'status') &&
      !where.or
    ) {
      where.status = 'published'
    }

    if (where.status) {
      rows = rows.filter((course) => course.status === where.status)
    }
    if (where.category) {
      rows = rows.filter((course) => course.category === where.category)
    }
    if (where.teacherId) {
      rows = rows.filter((course) => course.teacherId === where.teacherId)
    }
    const orConditions = where.or
    if (orConditions) {
      rows = rows.filter((course) =>
        orConditions.some(
          (condition) =>
            (!condition.status || course.status === condition.status) &&
            (!condition.teacherId || course.teacherId === condition.teacherId),
        ),
      )
    }
    if (where.title) {
      const titleInput = where.title
      const search =
        typeof titleInput === 'string'
          ? titleInput
          : titleInput[Op.like].replace(/^%|%$/g, '')
      rows = rows.filter((course) => course.title.toLowerCase().includes(search.toLowerCase()))
    }

    const count = rows.length
    const perPage = input.per_page ?? 10
    const page = input.page ?? 1
    const offset = (page - 1) * perPage
    const paginatedRows = rows.slice(offset, offset + perPage)

    return Promise.resolve({
      rows: paginatedRows as CourseWithTeacher[],
      count,
      pagination: {
        page,
        per_page: perPage,
        total: count,
        total_pages: Math.ceil(count / perPage),
      },
    })
  }

  update(id: number, data: UpdateCourseRecord): Promise<Course | null> {
    const course = this.store.courses.get(id)
    if (!course) return Promise.resolve(null)
    course.set({ ...data, updatedAt: new Date() })
    return Promise.resolve(course)
  }

  markPublished(id: number, at: Date): Promise<Course | null> {
    const course = this.store.courses.get(id)
    if (!course) return Promise.resolve(null)
    course.set({ status: 'published', publishedAt: at, updatedAt: at })
    return Promise.resolve(course)
  }

  softDeleteCascade(id: number): Promise<boolean> {
    if (!this.store.courses.has(id)) return Promise.resolve(false)

    const moduleIds = [...this.store.modules.values()]
      .filter((module) => module.courseId === id)
      .map((module) => module.id)

    for (const moduleId of moduleIds) {
      for (const lesson of [...this.store.lessons.values()]) {
        if (lesson.moduleId === moduleId) this.store.lessons.delete(lesson.id)
      }
      this.store.modules.delete(moduleId)
    }
    this.store.courses.delete(id)
    return Promise.resolve(true)
  }
}

export class InMemoryCourseModuleRepository implements ICourseModuleRepository {
  constructor(private readonly store: InMemoryCourseStore) {}

  createAtEnd(data: CreateCourseModuleRecord): Promise<CourseModule | null> {
    if (!this.store.courses.has(data.courseId)) return Promise.resolve(null)

    const max = Math.max(
      0,
      ...[...this.store.modules.values()]
        .filter((module) => module.courseId === data.courseId)
        .map((module) => module.position),
    )
    const now = new Date()
    const module = CourseModule.build(
      {
        id: this.store.newModuleId(),
        courseId: data.courseId,
        title: data.title,
        position: max + 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      { isNewRecord: false },
    )
    this.store.modules.set(module.id, module)
    return Promise.resolve(module)
  }

  findById(id: number): Promise<CourseModule | null> {
    return Promise.resolve(this.store.modules.get(id) ?? null)
  }

  countByCourse(courseId: number): Promise<number> {
    const count = [...this.store.modules.values()].filter(
      (module) => module.courseId === courseId,
    ).length
    return Promise.resolve(count)
  }
}

export class InMemoryLessonRepository implements ILessonRepository {
  constructor(private readonly store: InMemoryCourseStore) {}

  createAtEnd(data: CreateLessonRecord): Promise<Lesson | null> {
    if (!this.store.modules.has(data.moduleId)) return Promise.resolve(null)

    const max = Math.max(
      0,
      ...[...this.store.lessons.values()]
        .filter((lesson) => lesson.moduleId === data.moduleId)
        .map((lesson) => lesson.position),
    )
    const now = new Date()
    const lesson = Lesson.build(
      {
        id: this.store.newLessonId(),
        moduleId: data.moduleId,
        title: data.title,
        content: data.content,
        position: max + 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      { isNewRecord: false },
    )
    this.store.lessons.set(lesson.id, lesson)
    return Promise.resolve(lesson)
  }

  findById(id: number): Promise<Lesson | null> {
    return Promise.resolve(this.store.lessons.get(id) ?? null)
  }

  countByCourse(courseId: number): Promise<number> {
    const moduleIds = new Set(
      [...this.store.modules.values()]
        .filter((module) => module.courseId === courseId)
        .map((module) => module.id),
    )
    const count = [...this.store.lessons.values()].filter((lesson) =>
      moduleIds.has(lesson.moduleId),
    ).length
    return Promise.resolve(count)
  }
}
