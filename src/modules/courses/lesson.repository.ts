import { CourseModule } from './course-module.model.js'
import { Lesson } from './lesson.model.js'

export interface CreateLessonRecord {
  moduleId: number
  title: string
  content: string
}

export interface ILessonRepository {

  createAtEnd(data: CreateLessonRecord): Promise<Lesson | null>
  findById(id: number): Promise<Lesson | null>
  countByCourse(courseId: number): Promise<number>
  
}

export class LessonRepository implements ILessonRepository {
  async createAtEnd(data: CreateLessonRecord): Promise<Lesson | null> {
    const parent = await CourseModule.findByPk(data.moduleId)
    if (!parent) return null

    const max = await Lesson.max('position', {
      where: { moduleId: data.moduleId },
    })

    return Lesson.create(
      {
        moduleId: data.moduleId,
        title: data.title,
        content: data.content,
        position: Number(max ?? 0) + 1,
      }
    )
  }

  findById(id: number): Promise<Lesson | null> {
    return Lesson.findByPk(id)
  }

  countByCourse(courseId: number): Promise<number> {
    return Lesson.count({
      include: [
        {
          model: CourseModule,
          as: 'module',
          where: { courseId },
          attributes: [],
          required: true,
        },
      ],
    })
  }
}