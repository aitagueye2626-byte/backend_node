import { randomUUID } from 'node:crypto';
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const requestId = (request, response, next) => {
    const candidate = request.header('x-request-id')?.trim();
    const id = candidate && uuidPattern.test(candidate) ? candidate : randomUUID();
    request.requestId = id;
    response.setHeader('x-request-id', id);
    next();
};
//# sourceMappingURL=request-id.js.map