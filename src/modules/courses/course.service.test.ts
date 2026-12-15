import { beforeEach, describe, expect, it } from 'vitest'
import {
  InMemoryCourseModuleRepository,
  InMemoryCourseRepository,
  InMemoryCourseStore,
  InMemoryLessonRepository,
} from '../../tests/fakes/course-fakes.js'
import type { CourseActor } from './course.policy.js'
import { CourseService } from './course.service.js'

const teacherA: CourseActor = { userId: 'teacher-a', role: 'teacher' }
const teacherB: CourseActor = { userId: 'teacher-b', role: 'teacher' }
const admin: CourseActor = { userId: 'admin-1', role: 'admin' }
const learner: CourseActor = { userId: 'learner-1', role: 'learner' }

describe('CourseService', () => {
  let store: InMemoryCourseStore
  let service: CourseService

  beforeEach(() => {
    store = new InMemoryCourseStore()
    service = new CourseService(
      new InMemoryCourseRepository(store),
      new InMemoryCourseModuleRepository(store),
      new InMemoryLessonRepository(store),
    )
  })

  async function createCourse(actor: CourseActor = teacherA, title = 'Cours A') {
    return service.create(actor, { title, category: 'Other' })
  }

  async function addLesson(actor: CourseActor, courseId: number): Promise<number> {
    const module = await service.createModule(actor, courseId, { title: 'Module 1' })
    const lesson = await service.createLesson(actor, module.id, {
      title: 'Leçon 1',
      content: 'Contenu de la leçon.',
    })
    return lesson.id
  }

  it('crée un brouillon appartenant à son auteur', async () => {
    const course = await service.create(teacherA, {
      title: 'JavaScript avancé',
      description: 'Un cours complet.',
      category: 'Dev',
    })

    expect(course).toMatchObject({
      title: 'JavaScript avancé',
      description: 'Un cours complet.',
      category: 'Dev',
      status: 'draft',
      teacher: null,
      counts: { modules: 0, lessons: 0 },
    })
    expect(store.courses.get(course.id)?.teacherId).toBe('teacher-a')
  })

  it('interdit à un learner de créer un cours', async () => {
    await expect(service.create(learner, { title: 'Interdit', category: 'Other' })).rejects.toMatchObject({
      status: 403,
      code: 'COURSE_FORBIDDEN',
    })
  })

  it('réserve la modification au propriétaire ou à l’administrateur', async () => {
    const course = await createCourse()

    await expect(
      service.update(teacherB, course.id, { title: 'Volé' }),
    ).rejects.toMatchObject({ status: 403, code: 'COURSE_FORBIDDEN' })

    await expect(service.update(learner, course.id, { title: 'Learner' })).rejects.toMatchObject({
      status: 403,
    })

    const updated = await service.update(teacherA, course.id, {
      title: 'Titre modifié',
      description: null,
    })
    expect(updated.title).toBe('Titre modifié')
    expect(updated.description).toBeNull()

    const byAdmin = await service.update(admin, course.id, { title: 'Par admin' })
    expect(byAdmin.title).toBe('Par admin')
  })

  it('masque le brouillon d’un autre teacher mais le montre à l’administrateur', async () => {
    const course = await createCourse(teacherA)

    await expect(service.show(teacherB, course.id)).rejects.toMatchObject({ status: 404 })
    await expect(service.show(learner, course.id)).rejects.toMatchObject({ status: 404 })
    await expect(service.show(teacherA, course.id)).resolves.toMatchObject({ id: course.id })
    await expect(service.show(admin, course.id)).resolves.toMatchObject({ id: course.id })
  })

  it('ne liste que les cours publiés pour un learner', async () => {
    const draftA = await createCourse(teacherA, 'Brouillon A')
    const draftB = await createCourse(teacherB, 'Brouillon B')
    const published = await createCourse(teacherB, 'Cours publié B')
    await addLesson(teacherB, published.id)
    await service.publish(teacherB, published.id)

    const learnerList = await service.list(learner, { page: 1, per_page: 10 })
    expect(learnerList.courses.map((course) => course.id)).toEqual([published.id])

    const teacherAList = await service.list(teacherA, { page: 1, per_page: 10 })
    expect(teacherAList.courses.map((course) => course.id).sort()).toEqual(
      [draftA.id, published.id].sort(),
    )

    const teacherBList = await service.list(teacherB, { page: 1, per_page: 10 })
    expect(teacherBList.courses.map((course) => course.id).sort()).toEqual(
      [draftB.id, published.id].sort(),
    )

    const adminList = await service.list(admin, { page: 1, per_page: 10 })
    expect(adminList.courses).toHaveLength(3)

    const learnerDrafts = await service.list(learner, { page: 1, per_page: 10, status: 'draft' })
    expect(learnerDrafts.courses).toHaveLength(0)

    const adminDrafts = await service.list(admin, { page: 1, per_page: 10, status: 'draft' })
    expect(adminDrafts.courses).toHaveLength(2)
  })

  it('expose uniquement les cours publiés dans le catalogue public', async () => {
    const draft = await createCourse(teacherA, 'Cours privé')
    const published = await createCourse(teacherA, 'Cours public')
    await addLesson(teacherA, published.id)
    await service.publish(teacherA, published.id)

    const result = await service.listPublished({ page: 1, per_page: 10 })

    expect(result.courses.map((course) => course.id)).toEqual([published.id])
    await expect(service.showPublished(published.id)).resolves.toMatchObject({
      id: published.id,
      status: 'published',
    })
    await expect(service.showPublished(draft.id)).rejects.toMatchObject({ status: 404 })
  })

  it('filtre la liste', async () => {
    await createCourse(teacherA, 'Cours alpha')
    await createCourse(teacherA, 'Cours beta')
    await createCourse(teacherB, 'Cours gamma')

    const search = await service.list(admin, { page: 1, per_page: 10, search: 'beta' })
    expect(search.courses.map((course) => course.title)).toEqual(['Cours beta'])

    const byTeacher = await service.list(admin, { page: 1, per_page: 10, teacher_id: teacherB.userId })
    expect(byTeacher.courses.map((course) => course.title)).toEqual(['Cours gamma'])
  })

  it('refuse de publier un cours sans module ni leçon', async () => {
    const course = await createCourse()

    await expect(service.publish(teacherA, course.id)).rejects.toMatchObject({ status: 400 })

    await service.createModule(teacherA, course.id, { title: 'Module 1' })
    await expect(service.publish(teacherA, course.id)).rejects.toMatchObject({ status: 400 })
  })

  it('publie un cours complet et reste idempotent', async () => {
    const course = await createCourse()
    await addLesson(teacherA, course.id)

    const published = await service.publish(teacherA, course.id)
    expect(published.status).toBe('published')
    expect(published.published_at).toBeInstanceOf(Date)

    const again = await service.publish(teacherA, course.id)
    expect(again.status).toBe('published')
    expect(store.modules.size).toBe(1)
    expect(store.lessons.size).toBe(1)

    await expect(service.show(learner, course.id)).resolves.toMatchObject({
      status: 'published',
      counts: { modules: 1, lessons: 1 },
    })
  })

  it('calcule les positions des modules et des leçons à la suite', async () => {
    const course = await createCourse()

    const firstModule = await service.createModule(teacherA, course.id, { title: 'Module 1' })
    const secondModule = await service.createModule(teacherA, course.id, { title: 'Module 2' })
    expect([firstModule.position, secondModule.position]).toEqual([1, 2])

    const firstLesson = await service.createLesson(teacherA, firstModule.id, {
      title: 'Leçon 1',
      content: 'A',
    })
    const secondLesson = await service.createLesson(teacherA, firstModule.id, {
      title: 'Leçon 2',
      content: 'B',
    })
    expect([firstLesson.position, secondLesson.position]).toEqual([1, 2])

    await expect(
      service.createModule(teacherB, course.id, { title: 'Intrus' }),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('supprime le cours et ses enfants, et protège le propriétaire', async () => {
    const course = await createCourse()
    await addLesson(teacherA, course.id)

    await expect(service.destroy(teacherB, course.id)).rejects.toMatchObject({ status: 403 })

    await expect(service.destroy(teacherA, course.id)).resolves.toEqual({
      message: 'Cours supprimé.',
    })
    await expect(service.show(teacherA, course.id)).rejects.toMatchObject({ status: 404 })
    expect(store.modules.size).toBe(0)
    expect(store.lessons.size).toBe(0)
  })

  it('permet à l’administrateur de supprimer le cours d’un teacher', async () => {
    const course = await createCourse(teacherA, 'Cours à supprimer')

    await expect(service.destroy(admin, course.id)).resolves.toEqual({
      message: 'Cours supprimé.',
    })
  })
})
