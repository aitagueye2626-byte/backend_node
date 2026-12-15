import { env } from '../config/env.js';
export const apiVersion = (_request, response, next) => {
    response.setHeader('X-API-Version', env.APP_VERSION);
    next();
};
//# sourceMappingURL=api-version.js.map