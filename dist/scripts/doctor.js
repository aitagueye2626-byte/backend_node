import { env } from '../src/config/env.js';
import { databaseTarget, dialect, resolvedPort, sequelize } from '../src/database/sequelize.js';
const EXPECTED_TABLES = [
    'users',
    'refresh_tokens',
    'one_time_tokens',
    'auth_audit_events',
    'courses',
    'modules',
    'lessons',
    'enrollments',
    'live_sessions',
];
const checks = [];
let section = 'Configuration';
const useSection = (name) => {
    section = name;
};
const check = (label, ok, detail) => {
    checks.push({ section, label, ok, detail });
};
const isLocalHost = (host) => host === '127.0.0.1' || host === 'localhost' || host === '::1';
const secret = (name) => {
    const value = process.env[name];
    if (!value) {
        check(name, false, 'MANQUANT');
        return;
    }
    check(name, value.length >= 32, `${value.length} caractères`);
};
const present = (name, required = true) => {
    const value = process.env[name];
    check(name, !required || Boolean(value), value ? 'défini' : required ? 'MANQUANT' : 'non défini');
};
function configurationChecks() {
    useSection('Configuration');
    check('NODE_ENV', true, env.NODE_ENV);
    present('APP_URL');
    present('FRONTEND_URL');
    present('TRUST_PROXY', false);
    secret('JWT_ACCESS_SECRET');
    secret('JWT_REFRESH_SECRET');
    check('Secrets distincts', process.env.JWT_ACCESS_SECRET !== process.env.JWT_REFRESH_SECRET, 'accès et renouvellement différents');
    present('MAIL_DRIVER');
    if (env.MAIL_DRIVER === 'smtp') {
        present('MAIL_HOST');
        present('MAIL_USER');
        present('MAIL_PASSWORD');
    }
    else if (env.NODE_ENV === 'production') {
        check('Envoi des e-mails', env.ALLOW_LOG_MAIL_IN_PRODUCTION, env.ALLOW_LOG_MAIL_IN_PRODUCTION
            ? 'désactivé par dérogation : e-mails seulement journalisés'
            : 'MAIL_DRIVER=smtp requis, ou ALLOW_LOG_MAIL_IN_PRODUCTION=true');
    }
    if (env.NODE_ENV === 'production') {
        check('APP_URL publique', !env.APP_URL.includes('localhost'), env.APP_URL);
        check('FRONTEND_URL publique', !env.FRONTEND_URL.includes('localhost'), env.FRONTEND_URL);
        check('TRUST_PROXY', env.TRUST_PROXY !== false, env.TRUST_PROXY === false
            ? 'false : mettez TRUST_PROXY=1 derrière le proxy Render'
            : String(env.TRUST_PROXY));
    }
    check('AUTH_EXPOSE_DEBUG_TOKENS', env.NODE_ENV !== 'production' || !env.AUTH_EXPOSE_DEBUG_TOKENS, env.AUTH_EXPOSE_DEBUG_TOKENS ? 'true (interdit en production)' : 'false');
    if (env.LIVE_FEATURE_ENABLED) {
        present('LIVEKIT_URL');
        present('LIVEKIT_API_KEY');
        present('LIVEKIT_API_SECRET');
    }
}
function databaseConfigurationChecks() {
    useSection('Base de données');
    const target = databaseTarget();
    const usesUrl = Boolean(process.env.DATABASE_URL);
    const remote = !isLocalHost(String(target.host));
    check('Source', true, usesUrl ? 'DATABASE_URL' : 'variables DB_*');
    check('Dialecte', true, dialect);
    check('Hôte', Boolean(target.host), String(target.host));
    check('Port', Boolean(target.port), String(target.port));
    check('Base', Boolean(target.database), String(target.database));
    check('SSL', true, target.ssl ? 'activé' : 'désactivé');
    if (!usesUrl) {
        present('DB_USER');
        present('DB_PASSWORD');
    }
    if (remote) {
        check('TLS sur hôte distant', Boolean(target.ssl), target.ssl ? 'oui' : 'non : DB_SSL=true est souvent requis (MySQL géré, Supabase)');
    }
    if (dialect === 'postgres' && !process.env.DB_DIALECT) {
        check('Dialecte explicite', false, 'Postgres déduit de DATABASE_URL : ajoutez DB_DIALECT=mysql si la base est MySQL');
    }
}
async function connectionChecks() {
    useSection('Connexion');
    const target = databaseTarget();
    try {
        await sequelize.authenticate();
        check('Connexion', true, `${dialect} ${String(target.host)}:${resolvedPort} joignable`);
        const existing = (await sequelize.getQueryInterface().showAllTables()).map((table) => typeof table === 'string' ? table : table.tableName);
        const missing = EXPECTED_TABLES.filter((table) => !existing.includes(table));
        check('Tables métier', missing.length === 0, missing.length === 0 ? 'toutes présentes' : `manquantes : ${missing.join(', ')}`);
        const quoted = dialect === 'postgres' ? '"SequelizeMeta"' : '`SequelizeMeta`';
        try {
            const [rows] = await sequelize.query(`SELECT name FROM ${quoted} ORDER BY name`);
            const applied = rows.length;
            check('Migrations', applied > 0, applied > 0 ? `${applied} migration(s) appliquée(s)` : 'aucune : lancez npm run db:migrate');
        }
        catch {
            check('Migrations', false, 'table SequelizeMeta absente : lancez npm run db:migrate');
        }
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const host = String(target.host);
        const supabaseIpv6 = /ENETUNREACH|EHOSTUNREACH/i.test(message) &&
            /\.supabase\.co$/i.test(host) &&
            !host.includes('pooler');
        check('Connexion', false, supabaseIpv6
            ? `${message} → hôte Supabase direct en IPv6 : utilisez le pooler (aws-0-<region>.pooler.supabase.com, port 5432, utilisateur postgres.<project-ref>)`
            : message);
    }
}
function report() {
    let currentSection = '';
    let failures = 0;
    for (const { section: group, label, ok, detail } of checks) {
        if (group !== currentSection) {
            currentSection = group;
            console.log(`\n— ${group} —`);
        }
        if (!ok)
            failures += 1;
        console.log(`${ok ? 'OK  ' : 'KO  '} ${label.padEnd(26)} ${detail}`);
    }
    console.log('');
    if (failures === 0) {
        console.log('Tout est en place : le serveur devrait démarrer.');
    }
    else {
        console.log(`${failures} point(s) à corriger. Voir la section Déploiement du README.`);
    }
    return failures;
}
async function main() {
    console.log(`Diagnostic Cours-Alygne — Node ${process.version}`);
    configurationChecks();
    databaseConfigurationChecks();
    await connectionChecks();
    const failures = report();
    await sequelize.close().catch(() => undefined);
    if (failures > 0)
        process.exitCode = 1;
}
main().catch((error) => {
    console.error('Diagnostic interrompu :', error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
//# sourceMappingURL=doctor.js.map