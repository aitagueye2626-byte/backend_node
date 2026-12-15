import { Sequelize } from 'sequelize';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
/**
 * Analyse DATABASE_URL de façon tolérante : une valeur tronquée ou mal formée
 * ne doit jamais faire planter le module (et donc échapper au logging), on
 * retombe alors sur les variables DB_*.
 */
function parseConnectionUrl(raw) {
    if (!raw)
        return null;
    try {
        const parsed = new URL(raw);
        const supported = ['postgres:', 'postgresql:', 'mysql:'];
        if (!supported.includes(parsed.protocol) || !parsed.hostname)
            return null;
        return parsed;
    }
    catch {
        return null;
    }
}
const rawConnectionUrl = process.env.DATABASE_URL;
const parsedConnectionUrl = parseConnectionUrl(rawConnectionUrl);
if (rawConnectionUrl && !parsedConnectionUrl) {
    // On ne journalise jamais la valeur : elle peut contenir un mot de passe.
    logger.warn({ variable: 'DATABASE_URL' }, 'DATABASE_URL est ignorée car invalide (format attendu postgresql://utilisateur:motdepasse@hote:5432/base). Les variables DB_* sont utilisées à la place.');
}
// MySQL est le dialecte historique du projet (modèles, migrations, seeders).
// PostgreSQL reste possible mais doit être demandé explicitement, via
// DB_DIALECT=postgres ou une DATABASE_URL en postgres://.
// Le dialecte n'est plus déduit de NODE_ENV : un déploiement de production
// visant MySQL tentait Postgres et échouait à la connexion.
function resolveDialect() {
    const forced = process.env.DB_DIALECT;
    if (forced === 'postgres' || forced === 'mysql')
        return forced;
    const protocol = parsedConnectionUrl?.protocol;
    if (protocol === 'postgres:' || protocol === 'postgresql:')
        return 'postgres';
    if (protocol === 'mysql:')
        return 'mysql';
    return 'mysql';
}
export const dialect = resolveDialect();
/** Port effectif : DB_PORT s'il est fourni, sinon celui du dialecte. */
export const resolvedPort = env.DB_PORT ?? (dialect === 'postgres' ? 5432 : 3306);
// `sslmode` dans l'URL est interprété par pg-connection-string, qui impose alors
// une vérification du certificat et ignore dialectOptions. On gère le SSL nous-mêmes.
const urlRequestsSsl = parsedConnectionUrl
    ? /sslmode=require/.test(parsedConnectionUrl.search)
    : false;
const useSsl = env.DB_SSL || urlRequestsSsl;
function withoutSslParams(url) {
    const cleaned = new URL(url.toString());
    cleaned.searchParams.delete('sslmode');
    cleaned.searchParams.delete('ssl');
    return cleaned.toString();
}
const connectionUrl = parsedConnectionUrl && useSsl ? withoutSslParams(parsedConnectionUrl) : parsedConnectionUrl?.toString();
const dialectOptions = useSsl
    ? {
        ssl: {
            require: true,
            // Supabase présente un certificat non vérifié par les CA système.
            rejectUnauthorized: dialect === 'postgres' ? false : true,
        },
    }
    : {};
const commonOptions = {
    dialect,
    logging: env.DB_LOGGING ? (message) => logger.debug(message) : false,
    ...(useSsl ? { dialectOptions } : {}),
    define: { underscored: true, timestamps: true },
    pool: { max: 10, min: 0, acquire: 30_000, idle: 10_000 },
};
export const sequelize = connectionUrl
    ? new Sequelize(connectionUrl, commonOptions)
    : new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
        ...commonOptions,
        host: env.DB_HOST,
        port: resolvedPort,
    });
/** Cible de connexion, sans secret, pour diagnostiquer un démarrage raté. */
export function databaseTarget() {
    if (parsedConnectionUrl) {
        return {
            source: 'DATABASE_URL',
            dialect,
            host: parsedConnectionUrl.hostname,
            port: parsedConnectionUrl.port || resolvedPort,
            database: parsedConnectionUrl.pathname.replace(/^\//, ''),
            ssl: useSsl,
        };
    }
    return {
        source: 'DB_*',
        dialect,
        host: env.DB_HOST,
        port: resolvedPort,
        database: env.DB_NAME,
        ssl: useSsl,
    };
}
export async function connectDatabase() {
    await sequelize.authenticate();
    logger.info(dialect === 'postgres' ? 'Connexion PostgreSQL établie.' : 'Connexion MySQL établie.');
}
export async function disconnectDatabase() {
    await sequelize.close();
}
//# sourceMappingURL=sequelize.js.map