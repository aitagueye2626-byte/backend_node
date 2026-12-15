import { Sequelize } from 'sequelize';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
// En production on utilise PostgreSQL (Supabase) ; en local MySQL.
// DB_DIALECT permet de forcer l'un ou l'autre si besoin.
const dialect = process.env.DB_DIALECT === 'postgres' || process.env.DB_DIALECT === 'mysql'
    ? process.env.DB_DIALECT
    : env.NODE_ENV === 'production'
        ? 'postgres'
        : 'mysql';
export const sequelize = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
    dialect,
    host: env.DB_HOST,
    port: env.DB_PORT,
    logging: env.DB_LOGGING ? (message) => logger.debug(message) : false,
    ...(env.DB_SSL
        ? {
            dialectOptions: {
                ssl: {
                    require: true,
                    // Supabase présente un certificat non vérifié par les CA système.
                    rejectUnauthorized: dialect === 'postgres' ? false : true,
                },
            },
        }
        : {}),
    define: { underscored: true, timestamps: true },
    pool: { max: 10, min: 0, acquire: 30_000, idle: 10_000 },
});
export async function connectDatabase() {
    await sequelize.authenticate();
    logger.info(dialect === 'postgres' ? 'Connexion PostgreSQL établie.' : 'Connexion MySQL établie.');
}
export async function disconnectDatabase() {
    await sequelize.close();
}
//# sourceMappingURL=sequelize.js.map