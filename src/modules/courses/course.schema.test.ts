import { describe, expect, it } from 'vitest'
import {
  courseIdParamsSchema,
  createCourseSchema,
  createLessonSchema,
  createModuleSchema,
  listCoursesSchema,
  moduleIdParamsSchema,
  updateCourseSchema,
} from './course.schema.js'

describe('validation Courses', () => {
  it('nettoie le titre et ignore les champs interdits', () => {
    const result = createCourseSchema.parse({
      title: '  JavaScript avancé  ',
      description: '  Un cours complet  ',
      status: 'published',
      teacher_id: '00000000-0000-0000-0000-000000000000',
    })

    expect(result.title).toBe('JavaScript avancé')
    expect(result.description).toBe('Un cours complet')
    expect(result).not.toHaveProperty('status')
    expect(result).not.toHaveProperty('teacher_id')
  })

  it('refuse un titre de cours trop court', () => {
    expect(createCourseSchema.safeParse({ title: 'ab' }).success).toBe(false)
  })

  it('refuse une mise à jour de cours vide', () => {
    expect(updateCourseSchema.safeParse({}).success).toBe(false)
  })

  it('accepte de vider la description avec null', () => {
    expect(updateCourseSchema.safeParse({ description: null }).success).toBe(true)
  })

  it('convertit les paramètres de route en nombres', () => {
    expect(courseIdParamsSchema.parse({ id: '42' }).id).toBe(42)
    expect(moduleIdParamsSchema.parse({ moduleId: '7' }).moduleId).toBe(7)
  })

  it('exige un contenu de leçon non vide et sous la limite de TEXT', () => {
    expect(createLessonSchema.safeParse({ title: 'Variables', content: '   ' }).success).toBe(false)
    expect(createLessonSchema.safeParse({ title: 'Variables', content: 'Un vrai contenu' }).success).toBe(
      true,
    )
    expect(
      createLessonSchema.safeParse({ title: 'Variables', content: 'a'.repeat(65_536) }).success,
    ).toBe(false)
  })

  it('valide le titre d’un module', () => {
    expect(createModuleSchema.safeParse({ title: 'Introduction' }).success).toBe(true)
    expect(createModuleSchema.safeParse({ title: 'a' }).success).toBe(false)
  })
})
