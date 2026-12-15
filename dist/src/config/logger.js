import pino from 'pino';
import { env } from './env.js';
export const logger = pino({
    level: env.NODE_ENV === 'test' ? 'silent' : 'info',
    base: { service: 'cours-alygne-auth-api' },
    // Sans ce sérialiseur, un `logger.fatal({ error })` produit "error": {} :
    // pino ne sérialise par défaut que la clé `err`.
    serializers: { error: pino.stdSerializers.err },
    redact: {
        paths: [
            'req.headers.authorization',
            'req.body.password',
            'req.body.password_confirmation',
            'req.body.current_password',
            'req.body.refresh_token',
            'req.body.token',
            'res.headers["set-cookie"]',
        ],
        censor: '[REDACTED]',
    },
});
//# sourceMappingURL=logger.js.map