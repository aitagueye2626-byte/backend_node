import { z } from 'zod'
import { COURSE_CATEGORIES, COURSE_STATUSES } from './course.model.js'

export const courseIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
})

export const moduleIdParamsSchema = z.object({
  moduleId: z.coerce.number().int().positive(),
})

export const listCoursesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  category: z.enum(COURSE_CATEGORIES).optional(),
  status: z.enum(COURSE_STATUSES).optional(),
  teacher_id: z.string().uuid().optional(),
})

export const publicCourseListSchema = listCoursesSchema.pick({
  page: true,
  per_page: true,
  search: true,
  category: true,
})

export const createCourseSchema = z.object({
  title: z.string().trim().min(3).max(255),
  description: z.string().trim().max(10_000).nullable().optional(),
  category: z.enum(COURSE_CATEGORIES).default('Other'),
})

export const updateCourseSchema = z
  .object({
    title: z.string().trim().min(3).max(255).optional(),
    description: z.string().trim().max(10_000).nullable().optional(),
    category: z.enum(COURSE_CATEGORIES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Au moins un champ doit être fourni.',
  })

export const createModuleSchema = z.object({
  title: z.string().trim().min(3).max(255),
})

// Un contenu fourni ne peut pas être vide (espaces compris) et doit tenir dans
// un TEXT. L'absence de contenu reste permise : la colonne est nullable.
const lessonContentSchema = z
  .string()
  .trim()
  .refine((value) => value.length > 0, {
    message: 'Le contenu ne doit pas être vide.',
  })
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 65_535, {
    message: 'Le contenu ne doit pas dépasser 65 535 octets.',
  })

export const createLessonSchema = z.object({
  title: z.string().trim().min(3).max(255),
  content: lessonContentSchema.optional().default(''),
})

export type CreateCourseInput = z.infer<typeof createCourseSchema>
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>
export type CreateModuleInput = z.infer<typeof createModuleSchema>
export type CreateLessonInput = z.infer<typeof createLessonSchema>
export const courseModuleLessonParamsSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  moduleId: z.coerce.number().int().positive().optional(),
})

export type ListCoursesQuery = z.infer<typeof listCoursesSchema>
