import { ForbiddenError } from '../../shared/errors.js';
export function canViewCourse(actor, course) {
    if (actor.role === 'admin')
        return true;
    if (course.status === 'published')
        return true;
    return actor.role === 'teacher' && course.teacherId === actor.userId;
}
export function assertCanManageCourse(actor, course) {
    if (actor.role === 'admin')
        return;
    if (actor.role === 'teacher' && course.teacherId === actor.userId)
        return;
    throw new ForbiddenError('Vous ne pouvez pas gérer ce cours.', 'COURSE_FORBIDDEN');
}
export function draftOwnerIdFor(actor) {
    return actor.role === 'teacher' ? actor.userId : null;
}
export function seesAllCourses(actor) {
    return actor.role === 'admin';
}
//# sourceMappingURL=course.policy.js.map