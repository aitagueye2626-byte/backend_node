import { Sequelize } from 'sequelize';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
// MySQL est le dialecte historique du projet (modèles, migrations, seeders).
// PostgreSQL reste possible mais doit être demandé explicitement, via
// DB_DIALECT=postgres ou une DATABASE_URL en postgres://.
// Le dialecte n'est plus déduit de NODE_ENV : un déploiement de production
// visant MySQL tentait Postgres et échouait à la connexion.
function resolveDialect() {
    const forced = process.env.DB_DIALECT;
    if (forced === 'postgres' || forced === 'mysql')
        return forced;
    const url = process.env.DATABASE_URL;
    if (url?.startsWith('postgres'))
        return 'postgres';
    if (url?.startsWith('mysql'))
        return 'mysql';
    return 'mysql';
}
export const dialect = resolveDialect();
/** Port effectif : DB_PORT s'il est fourni, sinon celui du dialecte. */
export const resolvedPort = env.DB_PORT ?? (dialect === 'postgres' ? 5432 : 3306);
const rawConnectionUrl = process.env.DATABASE_URL;
// `sslmode` dans l'URL est interprété par pg-connection-string, qui impose alors
// une vérification du certificat et ignore dialectOptions. On gère le SSL nous-mêmes.
const urlRequestsSsl = rawConnectionUrl ? /sslmode=require/.test(rawConnectionUrl) : false;
const useSsl = env.DB_SSL || urlRequestsSsl;
function withoutSslParams(url) {
    const parsed = new URL(url);
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('ssl');
    return parsed.toString();
}
const connectionUrl = rawConnectionUrl && useSsl ? withoutSslParams(rawConnectionUrl) : rawConnectionUrl;
const dialectOptions = useSsl
    ? {
        ssl: {
            require: true,
            // Supabase présente un certificat non vérifié par les CA système.
            rejectUnauthorized: dialect === 'postgres' ? false : true,
        },
    }
    : {};
export const sequelize = connectionUrl
    ? new Sequelize(connectionUrl, {
        dialect,
        logging: env.DB_LOGGING ? (message) => logger.debug(message) : false,
        ...(useSsl ? { dialectOptions } : {}),
        define: { underscored: true, timestamps: true },
        pool: { max: 10, min: 0, acquire: 30_000, idle: 10_000 },
    })
    : new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
        dialect,
        host: env.DB_HOST,
        port: resolvedPort,
        logging: env.DB_LOGGING ? (message) => logger.debug(message) : false,
        ...(useSsl ? { dialectOptions } : {}),
        define: { underscored: true, timestamps: true },
        pool: { max: 10, min: 0, acquire: 30_000, idle: 10_000 },
    });
/** Cible de connexion, sans secret, pour diagnostiquer un démarrage raté. */
export function databaseTarget() {
    if (rawConnectionUrl) {
        const parsed = new URL(rawConnectionUrl);
        return {
            source: 'DATABASE_URL',
            dialect,
            host: parsed.hostname,
            port: parsed.port || resolvedPort,
            database: parsed.pathname.replace(/^\//, ''),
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