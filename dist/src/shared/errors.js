export class AppError extends Error {
    status;
    code;
    details;
    constructor(status, code, message, details) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
        this.name = new.target.name;
    }
}
export class BadRequestError extends AppError {
    constructor(message, details) {
        super(400, 'BAD_REQUEST', message, details);
    }
}
export class ValidationError extends AppError {
    constructor(details) {
        super(400, 'VALIDATION_ERROR', 'Les données envoyées sont invalides.', details);
    }
}
export class UnauthorizedError extends AppError {
    constructor(message = 'Authentification requise.', code = 'UNAUTHORIZED') {
        super(401, code, message);
    }
}
export class ForbiddenError extends AppError {
    constructor(message = 'Vous ne disposez pas de cette autorisation.', code = 'FORBIDDEN') {
        super(403, code, message);
    }
}
export class NotFoundError extends AppError {
    constructor(message = 'Ressource introuvable.') {
        super(404, 'NOT_FOUND', message);
    }
}
export class ConflictError extends AppError {
    constructor(message, details, code = 'CONFLICT') {
        super(409, code, message, details);
    }
}
export class GoneError extends AppError {
    constructor(message = 'Ce lien a expiré ou a déjà été utilisé.', code = 'TOKEN_EXPIRED') {
        super(410, code, message);
    }
}
export class TooManyRequestsError extends AppError {
    constructor(message = 'Trop de tentatives. Réessayez plus tard.', code = 'TOO_MANY_ATTEMPTS') {
        super(429, code, message);
    }
}
//# sourceMappingURL=errors.js.map