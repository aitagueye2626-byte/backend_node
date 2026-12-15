import { ForbiddenError } from '../../shared/errors.js'
import type { UserRole } from '../users/user.model.js'
import type { Course } from './course.model.js'

export interface CourseActor {
  userId: string
  role: UserRole
}


export function canViewCourse(actor: CourseActor, course: Course): boolean {
  if (actor.role === 'admin') return true
  if (course.status === 'published') return true
  return actor.role === 'teacher' && course.teacherId === actor.userId
}


export function assertCanManageCourse(actor: CourseActor, course: Course): void {
  if (actor.role === 'admin') return
  if (actor.role === 'teacher' && course.teacherId === actor.userId) return
  throw new ForbiddenError(
    'Vous ne pouvez pas gérer ce cours.',
    'COURSE_FORBIDDEN',
  )
}

export function draftOwnerIdFor(actor: CourseActor): string | null {
  return actor.role === 'teacher' ? actor.userId : null
}

export function seesAllCourses(actor: CourseActor): boolean {
  return actor.role === 'admin'
}
