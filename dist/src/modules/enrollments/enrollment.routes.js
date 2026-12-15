import { Router } from 'express';
import { EnrollmentController } from './enrollment.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { asyncHandler } from '../../shared/async-handler.js';
export const enrollmentRouter = Router();
enrollmentRouter.post('/courses/:courseId/enroll', authenticate, asyncHandler(EnrollmentController.enroll));
enrollmentRouter.get('/courses/:courseId/enrollments', authenticate, asyncHandler(EnrollmentController.listEnrollments));
enrollmentRouter.post('/courses/:courseId/enrollments', authenticate, asyncHandler(EnrollmentController.createEnrollment));
enrollmentRouter.get('/enrollments/me', authenticate, asyncHandler(EnrollmentController.listMyEnrollments));
// enrollmentRouter.put(
//   '/enrollments/:enrollmentId/lessons/:lessonId/progress',
//   authenticate,
//   asyncHandler(EnrollmentController.updateProgress),
// )
//# sourceMappingURL=enrollment.routes.js.map