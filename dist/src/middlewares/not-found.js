import { NotFoundError } from '../shared/errors.js';
export const notFound = (request, _response, next) => {
    next(new NotFoundError(`Route ${request.method} ${request.originalUrl} introuvable.`));
};
//# sourceMappingURL=not-found.js.map