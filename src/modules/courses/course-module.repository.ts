import { CourseModule } from './course-module.model.js'
import { Course } from './course.model.js'

export interface CreateCourseModuleRecord {
  courseId: number
  title: string
}

export interface ICourseModuleRepository {
  createAtEnd(data: CreateCourseModuleRecord): Promise<CourseModule | null>
  findById(id: number): Promise<CourseModule | null>
  countByCourse(courseId: number): Promise<number>
  
}

export class CourseModuleRepository implements ICourseModuleRepository {
  async createAtEnd(data: CreateCourseModuleRecord): Promise<CourseModule | null> {
    const course = await Course.findByPk(data.courseId)
    if (!course) return null

    const max = await CourseModule.max('position', {
      where: { courseId: data.courseId },
    })

    return CourseModule.create({
      courseId: data.courseId,
      title: data.title,
      position: Number(max ?? 0) + 1,
    })
  }

  findById(id: number): Promise<CourseModule | null> {
    return CourseModule.findByPk(id)
  }

  countByCourse(courseId: number): Promise<number> {
    return CourseModule.count({ where: { courseId } })
  }
}