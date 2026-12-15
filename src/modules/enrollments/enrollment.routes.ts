import { Router } from 'express'
import { EnrollmentController } from './enrollment.controller.js'
import { authenticate, authorize, requireVerifiedEmail } from '../../middlewares/authenticate.js'
import { validateBody, validateQuery } from '../../middlewares/validate.js'
import { asyncHandler } from '../../shared/async-handler.js'
import { createCourseLearnerSchema, courseLearnerSearchSchema, enrollExistingLearnerSchema } from './enrollment.schema.js'

export const enrollmentRouter = Router()

enrollmentRouter.post(
  '/courses/:courseId/enroll',
  authenticate,
  authorize('learner'),
  asyncHandler(EnrollmentController.enroll),
)

enrollmentRouter.get(
  '/courses/:courseId/enrollments',
  authenticate,
  authorize('admin', 'teacher'),
  asyncHandler(EnrollmentController.listEnrollments),
)

enrollmentRouter.get(
  '/courses/:courseId/learners',
  authenticate,
  authorize('admin', 'teacher'),
  validateQuery(courseLearnerSearchSchema),
  asyncHandler(EnrollmentController.listEligibleLearners),
)

enrollmentRouter.post(
  '/courses/:courseId/enrollments',
  authenticate,
  authorize('admin', 'teacher'),
  requireVerifiedEmail,
  validateBody(enrollExistingLearnerSchema),
  asyncHandler(EnrollmentController.createEnrollment),
)

enrollmentRouter.post(
  '/courses/:courseId/enrollments/new-learner',
  authenticate,
  authorize('admin', 'teacher'),
  requireVerifiedEmail,
  validateBody(createCourseLearnerSchema),
  asyncHandler(EnrollmentController.createLearner),
)

enrollmentRouter.get(
  '/enrollments/me',
  authenticate,
  asyncHandler(EnrollmentController.listMyEnrollments),
)

// enrollmentRouter.put(
//   '/enrollments/:enrollmentId/lessons/:lessonId/progress',
//   authenticate,
//   asyncHandler(EnrollmentController.updateProgress),
// )
