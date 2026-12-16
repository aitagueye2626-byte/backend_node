import { createServer } from 'node:http';
import { app } from './app.js';
import { assertSafeProductionConfiguration, env, productionWarnings, } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, databaseTarget, dialect, disconnectDatabase, } from './database/sequelize.js';
import { liveReadiness, liveService } from './modules/live/live.service.js';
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
/** Pistes concrètes à afficher avec l'erreur de connexion. */
function connectionHints(target, cause) {
    const host = String(target.host);
    const isLocal = host === '127.0.0.1' || host === 'localhost' || host === '::1';
    const unreachable = /ENETUNREACH|EHOSTUNREACH|ETIMEDOUT/i.test(cause);
    const supabaseDirect = /\.supabase\.co$/i.test(host) && !host.includes('pooler');
    const hints = [];
    if (supabaseDirect && unreachable) {
        hints.push('Hôte Supabase direct en IPv6 alors que cet hébergeur ne route pas l’IPv6 : prenez la chaîne « Session pooler » du dashboard Supabase et utilisez DB_HOST=aws-0-<region>.pooler.supabase.com, DB_PORT=5432, DB_USER=postgres.<project-ref>.');
    }
    if (/tenant\/user .* not found/i.test(cause)) {
        hints.push('Le pooler Supabase ne connaît pas ce projet : la région de DB_HOST n’est pas celle du projet (Connect → Session pooler), ou DB_USER doit valoir postgres.<project-ref>.');
    }
    if (isLocal && !process.env.DATABASE_URL) {
        hints.push('Aucune base distante configurée : renseignez DATABASE_URL ou les variables DB_*.');
    }
    if (!isLocal && dialect === 'postgres' && !target.ssl) {
        hints.push('Base distante sans TLS : ajoutez DB_SSL=true ou sslmode=require dans DATABASE_URL.');
    }
    if (dialect === 'postgres' && !process.env.DB_DIALECT) {
        hints.push('Postgres a été déduit de DATABASE_URL : ajoutez DB_DIALECT=mysql si la base est MySQL.');
    }
    return hints.length > 0 ? ` Pistes : ${hints.join(' ')}` : '';
}
async function bootstrap() {
    logger.info(startupContext(), 'Configuration de démarrage.');
    assertSafeProductionConfiguration();
    for (const warning of productionWarnings()) {
        logger.warn(warning);
    }
    try {
        await connectDatabase();
    }
    catch (error) {
        const target = databaseTarget();
        const cause = error instanceof Error ? error.message : String(error);
        throw new Error(`Connexion ${dialect} impossible sur ${String(target.host)}:${String(target.port)} (base ${String(target.database)}, source ${String(target.source)}). Cause : ${cause}.${connectionHints(target, cause)}`, { cause: error });
    }
    if (liveReadiness().ready) {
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