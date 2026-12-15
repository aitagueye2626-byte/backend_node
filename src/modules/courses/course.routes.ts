import { Router } from 'express'
import {
  listCoursesSchema,
  publicCourseListSchema,
  createCourseSchema,
  updateCourseSchema,
  createModuleSchema,
  createLessonSchema,
  courseIdParamsSchema,
  moduleIdParamsSchema,
  courseModuleLessonParamsSchema,
} from './course.schema.js'
import { validateBody, validateParams, validateQuery } from '../../middlewares/validate.js'
import { authenticate, authorize, requireVerifiedEmail } from '../../middlewares/authenticate.js'
import { asyncHandler } from '../../shared/async-handler.js'
import { CourseController } from './course.controller.js'

export const courseRouter = Router()


courseRouter.get(
  '/',
  authenticate,
  validateQuery(listCoursesSchema),
  asyncHandler(CourseController.list),
)

courseRouter.get(
  '/catalog',
  validateQuery(publicCourseListSchema),
  asyncHandler(CourseController.listPublished),
)

courseRouter.get(
  '/catalog/:id',
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.showPublished),
)

courseRouter.post(
  '/',
  authenticate,
  authorize('admin', 'teacher'),
  requireVerifiedEmail,
  validateBody(createCourseSchema),
  asyncHandler(CourseController.create),
)

courseRouter.get(
  '/:id',
  authenticate,
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.show),
)


courseRouter.patch(
  '/:id',
  authenticate,
  authorize('admin', 'teacher'),
  requireVerifiedEmail,
  validateParams(courseIdParamsSchema),
  validateBody(updateCourseSchema),
  asyncHandler(CourseController.update),
)


courseRouter.delete(
  '/:id',
  authenticate,
  authorize('admin', 'teacher'),
  requireVerifiedEmail,
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.destroy),
)


courseRouter.post(
  '/:id/publish',
  authenticate,
  authorize('admin', 'teacher'),
  requireVerifiedEmail,
  validateParams(courseIdParamsSchema),
  asyncHandler(CourseController.publish),
)


courseRouter.post(
  '/:courseId/modules',
  authenticate,
  authorize('admin', 'teacher'),
  requireVerifiedEmail,
  validateParams(courseModuleLessonParamsSchema), 
  validateBody(createModuleSchema),
  asyncHandler(CourseController.createModule),
)


courseRouter.post(
  '/:courseId/modules/:moduleId/lessons',
  authenticate,
  authorize('admin', 'teacher'),
  requireVerifiedEmail,
  validateParams(courseModuleLessonParamsSchema), 
  validateBody(createLessonSchema),
  asyncHandler(CourseController.createLesson),
)