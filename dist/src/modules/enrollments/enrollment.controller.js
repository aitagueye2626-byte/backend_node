import { sendSuccess } from '../../shared/api-response.js';
import { BadRequestError, ValidationError } from '../../shared/errors.js';
import { EnrollmentService } from './enrollment.service.js';
import { enrollCourseSchema, enrollStudentsSchema } from './enrollment.schema.js';
const service = new EnrollmentService();
export const EnrollmentController = {
    async enroll(request, response) {
        const courseId = Number(request.params.courseId);
        const userId = request.auth.userId;
        const payload = enrollCourseSchema.parse({ courseId });
        const enrollment = await service.enrollUser(payload.courseId, userId);
        return sendSuccess(response, enrollment, 201);
    },
    async listEnrollments(request, response) {
        const courseId = Number(request.params.courseId);
        const enrollments = await service.listEnrollments(courseId);
        return sendSuccess(response, enrollments, 200);
    },
    async createEnrollment(request, response) {
        const courseId = Number(request.params.courseId);
        const { userId } = request.body;
        const adminUserId = request.auth.userId;
        if (!userId) {
            throw new BadRequestError('L\'ID de l\'utilisateur est requis.');
        }
        const enrollment = await service.enrollUser(courseId, userId);
        return sendSuccess(response, enrollment, 201);
    },
    async listMyEnrollments(request, response) {
        const userId = request.auth.userId;
        const enrollments = await service.listMyEnrollments(userId);
        return sendSuccess(response, enrollments, 200);
    },
    // async updateProgress(request: Request, response: Response) {
    //   const enrollmentId = Number(request.params.enrollmentId)
    //   const enrollment = await service.updateProgress(enrollmentId, Number(request.params.lessonId))
    //   return sendSuccess(response, enrollment, 200)
    // },
    /** POST /test/courses/:id/enrols - Ajouter des étudiants à un cours (admin/teacher propriétaire) */
    async enrollStudents(request, response) {
        const parsed = enrollStudentsSchema.safeParse({
            id: request.params.id,
            idEtudients: request.body?.idEtudients,
        });
        if (!parsed.success) {
            throw new ValidationError(parsed.error.flatten());
        }
        const bodyId = Number(request.body?.id);
        if (request.body?.id !== undefined && bodyId !== parsed.data.id) {
            throw new ValidationError({ id: ['L\'id du corps ne correspond pas à celui de la route.'] });
        }
        const result = await service.enrollStudents(request.auth, parsed.data.id, parsed.data.idEtudients);
        const message = `${result.added} ${result.added === 1 ? 'étudiant' : 'étudiants'} ajoutés au cours ${result.courseTitle}`;
        return response.status(200).json({
            success: true,
            message: message,
        });
    },
};
//# sourceMappingURL=enrollment.controller.js.map