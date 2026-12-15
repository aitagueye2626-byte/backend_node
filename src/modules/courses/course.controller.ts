import type { Request, Response } from 'express'
import z from 'zod'
import { sendSuccess } from '../../shared/api-response.js'
import { CourseService } from './course.service.js'
import type { CourseActor } from './course.policy.js'

import {
  listCoursesSchema,
  publicCourseListSchema,
  createCourseSchema,
  updateCourseSchema,
  createModuleSchema,
  createLessonSchema,
} from './course.schema.js'

const service = new CourseService()

export const CourseController = {
  async list(request: Request, response: Response) {
    const actor: CourseActor = {
      userId: request.auth!.userId,
      role: request.auth!.role,
    }
    const query = request.validated!.query as z.infer<typeof listCoursesSchema>
    const result = await service.list(actor, query)
    return sendSuccess(response, result, 200)
  },

  async listPublished(request: Request, response: Response) {
    const query = request.validated!.query as z.infer<typeof publicCourseListSchema>
    const result = await service.listPublished(query)
    return sendSuccess(response, result, 200)
  },

  async showPublished(request: Request, response: Response) {
    const { id } = request.validated!.params as { id: number }
    const course = await service.showPublished(id)
    return sendSuccess(response, course)
  },

  async create(request: Request, response: Response) {
    const actor: CourseActor = {
      userId: request.auth!.userId,
      role: request.auth!.role,
    }
    const input = request.validated!.body as z.infer<typeof createCourseSchema>
    const course = await service.create(actor, input)
    return sendSuccess(response, course, 201)
  },

  async show(request: Request, response: Response) {
    const { id } = request.validated!.params as { id: number }
    const actor: CourseActor = {
      userId: request.auth!.userId,
      role: request.auth!.role,
    }
    const course = await service.show(actor, id)
    return sendSuccess(response, course)
  },

  async update(request: Request, response: Response) {
    const { id } = request.validated!.params as { id: number }
    const actor: CourseActor = {
      userId: request.auth!.userId,
      role: request.auth!.role,
    }
    const input = request.validated!.body as z.infer<typeof updateCourseSchema>
    const course = await service.update(actor, id, input)
    return sendSuccess(response, course)
  },

  async destroy(request: Request, response: Response) {
    const { id } = request.validated!.params as { id: number }
    const actor: CourseActor = {
      userId: request.auth!.userId,
      role: request.auth!.role,
    }
    await service.destroy(actor, id)
    return sendSuccess(response, { message: 'Cours supprimé.' })
  },

  async publish(request: Request, response: Response) {
    const { id } = request.validated!.params as { id: number }
    const actor: CourseActor = {
      userId: request.auth!.userId,
      role: request.auth!.role,
    }
    const course = await service.publish(actor, id)
    return sendSuccess(response, course)
  },

  async createModule(request: Request, response: Response) {
    const { courseId } = request.validated!.params as { courseId: number }
    const actor: CourseActor = {
      userId: request.auth!.userId,
      role: request.auth!.role,
    }
    const input = request.validated!.body as z.infer<typeof createModuleSchema>
    const module = await service.createModule(actor, courseId, input)
    return sendSuccess(response, module)
  },

  async createLesson(request: Request, response: Response) {
    const { courseId, moduleId } = request.validated!.params as {
      courseId: number
      moduleId: number
    }
    const actor: CourseActor = {
      userId: request.auth!.userId,
      role: request.auth!.role,
    }
    const input = request.validated!.body as z.infer<typeof createLessonSchema>
    const lesson = await service.createLesson(actor, moduleId, input)
    return sendSuccess(response, lesson)
  },
}