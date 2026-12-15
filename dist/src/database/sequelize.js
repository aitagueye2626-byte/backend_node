import { Sequelize } from 'sequelize';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
// En production on utilise PostgreSQL (Supabase) ; en local MySQL.
// DB_DIALECT permet de forcer l'un ou l'autre si besoin.
function resolveDialect() {
    const forced = process.env.DB_DIALECT;
    if (forced === 'postgres' || forced === 'mysql')
        return forced;
    const url = process.env.DATABASE_URL;
    if (url?.startsWith('postgres'))
        return 'postgres';
    if (url?.startsWith('mysql'))
        return 'mysql';
    return env.NODE_ENV === 'production' ? 'postgres' : 'mysql';
}
export const dialect = resolveDialect();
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
        port: env.DB_PORT,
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
            port: parsed.port || (dialect === 'postgres' ? 5432 : 3306),
            database: parsed.pathname.replace(/^\//, ''),
            ssl: useSsl,
        };
    }
    return {
        source: 'DB_*',
        dialect,
        host: env.DB_HOST,
        port: env.DB_PORT,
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