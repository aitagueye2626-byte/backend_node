import { ValidationError } from '../shared/errors.js';
function validationMiddleware(target, schema) {
    return (request, _response, next) => {
        const result = schema.safeParse(request[target]);
        if (!result.success) {
            return next(new ValidationError(result.error.flatten()));
        }
        request.validated = { ...request.validated, [target]: result.data };
        next();
    };
}
export const validateBody = (schema) => validationMiddleware('body', schema);
export const validateParams = (schema) => validationMiddleware('params', schema);
export const validateQuery = (schema) => validationMiddleware('query', schema);
//# sourceMappingURL=validate.js.map