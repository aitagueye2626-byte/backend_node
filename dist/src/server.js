import { createServer } from 'node:http';
import { app } from './app.js';
import { assertSafeProductionConfiguration, env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, databaseTarget, dialect, disconnectDatabase, } from './database/sequelize.js';
import { liveService } from './modules/live/live.service.js';
function startupContext() {
    return {
        nodeEnv: env.NODE_ENV,
        port: env.PORT,
        appUrl: env.APP_URL,
        database: databaseTarget(),
        mailDriver: env.MAIL_DRIVER,
        liveEnabled: env.LIVE_FEATURE_ENABLED,
        // Booléens uniquement : jamais la valeur des secrets.
        secretsConfigured: {
            access: Boolean(process.env.JWT_ACCESS_SECRET),
            refresh: Boolean(process.env.JWT_REFRESH_SECRET),
        },
    };
}
async function bootstrap() {
    logger.info(startupContext(), 'Configuration de démarrage.');
    assertSafeProductionConfiguration();
    try {
        await connectDatabase();
    }
    catch (error) {
        const target = databaseTarget();
        throw new Error(`Connexion ${dialect} impossible sur ${String(target.host)}:${String(target.port)} (base ${String(target.database)}, source ${String(target.source)}). Cause : ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
    if (env.LIVE_FEATURE_ENABLED) {
        const finishExpiredLive = () => {
            void liveService.endScheduledLiveIfDue().catch((error) => {
                logger.error({ error }, 'Impossible de vérifier l’heure de fin du live.');
            });
        };
        finishExpiredLive();
        const liveEndTimer = setInterval(finishExpiredLive, 10_000);
        liveEndTimer.unref();
    }
    const server = createServer(app);
    server.listen(env.PORT, () => {
        logger.info({ port: env.PORT, docs: `${env.APP_URL}/api/docs` }, 'Cours-Alygne Auth API démarrée.');
    });
    const shutdown = (signal) => {
        logger.info({ signal }, 'Arrêt gracieux demandé.');
        server.close(() => {
            void disconnectDatabase().finally(() => process.exit(0));
        });
    };
    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
}
bootstrap().catch((error) => {
    logger.fatal({ error }, 'Impossible de démarrer le serveur.');
    process.exit(1);
});
//# sourceMappingURL=server.js.map