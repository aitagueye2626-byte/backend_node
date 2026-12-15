import { createServer } from 'node:http';
import { app } from './app.js';
import { assertSafeProductionConfiguration, env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './database/sequelize.js';
import { liveService } from './modules/live/live.service.js';
async function bootstrap() {
    assertSafeProductionConfiguration();
    await connectDatabase();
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