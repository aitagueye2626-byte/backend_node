import dotenv from 'dotenv';
import { z } from 'zod';
// quiet : évite les messages publicitaires de dotenv dans les logs de déploiement.
dotenv.config({ quiet: true });
const booleanString = z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true');
const optionalString = z.string().transform((value) => value || undefined).optional();
const trustProxy = z
    .union([z.literal('false'), z.string().regex(/^\d+$/)])
    .default('false')
    .transform((value) => {
    if (value === 'false')
        return false;
    return Number(value);
});
const DEVELOPMENT_ACCESS_SECRET = 'development-access-secret-change-me-123456789';
const DEVELOPMENT_REFRESH_SECRET = 'development-refresh-secret-change-me-12345678';
const DOCUMENTED_ACCESS_PLACEHOLDER = 'change-this-access-secret-with-at-least-32-characters';
const DOCUMENTED_REFRESH_PLACEHOLDER = 'change-this-refresh-secret-with-at-least-32-characters';
// CORS compare l'origine de façon exacte : un slash final dans FRONTEND_URL
// (« https://front.vercel.app/ ») provoque un refus du navigateur. On normalise.
const publicUrl = (fallback) => z
    .url()
    .transform((value) => value.replace(/\/+$/, ''))
    .default(fallback);
const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    APP_VERSION: z.string().min(1).default('1.0.0'),
    APP_URL: publicUrl('http://localhost:3000'),
    FRONTEND_URL: publicUrl('http://localhost:5173'),
    TRUST_PROXY: trustProxy,
    DB_HOST: z.string().default('127.0.0.1'),
    // Pas de défaut ici : le port dépend du dialecte (5432 en PostgreSQL,
    // 3306 en MySQL). Il est résolu dans database/sequelize.ts.
    DB_PORT: z.coerce.number().int().positive().optional(),
    DB_NAME: z.string().min(1).default('cours_alygne_auth'),
    DB_TEST_NAME: z.string().min(1).default('cours_alygne_auth_test'),
    DB_USER: z.string().min(1).default('root'),
    DB_PASSWORD: z.string().default(''),
    DB_LOGGING: booleanString,
    DB_SSL: booleanString,
    JWT_ACCESS_SECRET: z.string().min(32).default(DEVELOPMENT_ACCESS_SECRET),
    JWT_REFRESH_SECRET: z.string().min(32).default(DEVELOPMENT_REFRESH_SECRET),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
    EMAIL_VERIFICATION_TTL_MINUTES: z.coerce.number().int().positive().default(1440),
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().default(30),
    LOGIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),
    MAIL_DRIVER: z.enum(['log', 'smtp']).default('log'),
    MAIL_FROM: z.string().default('Cours-Alygne <no-reply@cours-alygne.test>'),
    MAIL_HOST: z.string().default('127.0.0.1'),
    MAIL_PORT: z.coerce.number().int().positive().default(1025),
    MAIL_SECURE: booleanString,
    MAIL_USER: optionalString,
    MAIL_PASSWORD: optionalString,
    // Dérogation explicite : accepter MAIL_DRIVER=log en production. Les e-mails
    // sont alors seulement journalisés. À retirer dès qu'un vrai SMTP est branché.
    ALLOW_LOG_MAIL_IN_PRODUCTION: booleanString,
    LIVE_FEATURE_ENABLED: booleanString,
    LIVEKIT_URL: optionalString,
    LIVEKIT_API_KEY: optionalString,
    LIVEKIT_API_SECRET: optionalString,
    AUTH_EXPOSE_DEBUG_TOKENS: booleanString,
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('Configuration invalide :', z.treeifyError(parsed.error));
    throw new Error('Les variables d’environnement sont invalides.');
}
export const env = parsed.data;
export function assertSafeProductionConfiguration() {
    if (env.NODE_ENV !== 'production')
        return;
    const unsafeSecrets = new Set([
        DEVELOPMENT_ACCESS_SECRET,
        DEVELOPMENT_REFRESH_SECRET,
        DOCUMENTED_ACCESS_PLACEHOLDER,
        DOCUMENTED_REFRESH_PLACEHOLDER,
    ]);
    // On rassemble tous les manquements : un déploiement raté doit tout révéler
    // d'un coup au lieu de n'afficher que la première erreur rencontrée.
    const problems = [];
    if (unsafeSecrets.has(env.JWT_ACCESS_SECRET) ||
        unsafeSecrets.has(env.JWT_REFRESH_SECRET)) {
        problems.push('JWT_ACCESS_SECRET et JWT_REFRESH_SECRET doivent être définis (plus de 32 caractères, valeurs par défaut interdites).');
    }
    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
        problems.push('JWT_ACCESS_SECRET et JWT_REFRESH_SECRET doivent être différents.');
    }
    if (env.AUTH_EXPOSE_DEBUG_TOKENS) {
        problems.push('AUTH_EXPOSE_DEBUG_TOKENS doit valoir false.');
    }
    if (env.MAIL_DRIVER !== 'smtp' && !env.ALLOW_LOG_MAIL_IN_PRODUCTION) {
        problems.push('MAIL_DRIVER doit valoir smtp (MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASSWORD requis), ou ALLOW_LOG_MAIL_IN_PRODUCTION=true pour démarrer sans envoi réel.');
    }
    if (problems.length > 0) {
        throw new Error(`Configuration de production invalide : ${problems.join(' ')}`);
    }
}
/** Réglages acceptés mais à corriger : ils ne bloquent pas le démarrage. */
export function productionWarnings() {
    if (env.NODE_ENV !== 'production')
        return [];
    const warnings = [];
    if (env.MAIL_DRIVER !== 'smtp') {
        warnings.push('MAIL_DRIVER=log : aucun e-mail ne sera envoyé (vérification de compte et reset de mot de passe seulement journalisés).');
    }
    if (env.APP_URL.includes('localhost')) {
        warnings.push(`APP_URL vaut ${env.APP_URL} : liens des e-mails et URL Swagger incorrects. Renseignez le domaine public.`);
    }
    if (env.FRONTEND_URL.includes('localhost')) {
        warnings.push(`FRONTEND_URL vaut ${env.FRONTEND_URL} : le navigateur sera refusé par CORS. Renseignez l'origine du front.`);
    }
    if (env.TRUST_PROXY === false) {
        warnings.push('TRUST_PROXY=false derrière le proxy Render : les IP clientes seront celles du proxy (limitation de débit par IP faussée). Utilisez TRUST_PROXY=1.');
    }
    // Diagnostic explicite : sans ces variables, Sequelize retombe silencieusement
    // sur 127.0.0.1 / cours_alygne_auth, ce qui ne ressemble pas à un oubli.
    if (!process.env.DATABASE_URL) {
        const missing = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'].filter((name) => !process.env[name]);
        if (missing.length > 0) {
            warnings.push(`Variables de base de données absentes : ${missing.join(', ')}. La connexion utilise les valeurs par défaut (${env.DB_HOST}:${String(env.DB_PORT ?? 'port du dialecte')} / ${env.DB_NAME}).`);
        }
    }
    return warnings;
}
//# sourceMappingURL=env.js.map