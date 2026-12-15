import { z } from 'zod'
import { emailSchema, passwordSchema } from '../auth/auth.schema.js'

export const enrollCourseSchema = z.object({
  courseId: z.coerce.number().int().positive(),
})

export const enrollExistingLearnerSchema = z.object({
  userId: z.string().uuid(),
})

export const createCourseLearnerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: passwordSchema,
  password_confirmation: z.string(),
}).superRefine((data, context) => {
  if (data.password !== data.password_confirmation) {
    context.addIssue({
      code: 'custom',
      path: ['password_confirmation'],
      message: 'Les deux mots de passe ne correspondent pas.',
    })
  }
})

export const courseLearnerSearchSchema = z.object({
  search: z.string().trim().max(100).optional(),
})

export type EnrollCourseInput = z.infer<typeof enrollCourseSchema>
export type CreateCourseLearnerInput = z.infer<typeof createCourseLearnerSchema>

const uuidSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
const numberSchema = z.coerce.number().int().positive()

export const enrollStudentsSchema = z.object({
  id: z.coerce.number().int().positive(),
  // Accepte un UUID réel ou un rang (1, 2, 3...) renvoyé par GET /test/courses
  idEtudients: z
    .array(uuidSchema.or(numberSchema))
    .min(1)
    .transform((ids) => [...new Set(ids.map(String))]),
})

export type EnrollStudentsInput = z.infer<typeof enrollStudentsSchema>