// quiet : évite les messages publicitaires de dotenv dans les logs de migration.
require('dotenv').config({ quiet: true })

// Une DATABASE_URL tronquée ne doit pas faire planter la CLI : on l'ignore et
// on retombe sur les variables DB_*.
function parseConnectionUrl(value) {
  if (!value) return null
  try {
    const parsed = new URL(value)
    const supported = ['postgres:', 'postgresql:', 'mysql:']
    if (!supported.includes(parsed.protocol) || !parsed.hostname) return null
    return parsed
  } catch {
    return null
  }
}

const parsedConnectionUrl = parseConnectionUrl(process.env.DATABASE_URL)
if (process.env.DATABASE_URL && !parsedConnectionUrl) {
  console.warn(
    '[config] DATABASE_URL ignorée car invalide (attendu postgresql://utilisateur:motdepasse@hote:5432/base) : utilisation des variables DB_*.',
  )
}
const rawConnectionUrl = parsedConnectionUrl ? process.env.DATABASE_URL : ''

// Même logique que src/database/sequelize.ts, sinon les migrations viseraient
// un dialecte différent de celui utilisé par l'API au démarrage.
function resolveDialect() {
  const forced = process.env.DB_DIALECT
  if (forced === 'postgres' || forced === 'mysql') return forced

  const protocol = parsedConnectionUrl ? parsedConnectionUrl.protocol : ''
  if (protocol === 'postgres:' || protocol === 'postgresql:') return 'postgres'
  if (protocol === 'mysql:') return 'mysql'

  return 'mysql'
}

const dialect = resolveDialect()

// `sslmode` dans l'URL est interprété par pg-connection-string, qui impose alors
// une vérification du certificat et ignore dialectOptions. On gère le SSL nous-mêmes.
const urlRequestsSsl = parsedConnectionUrl
  ? parsedConnectionUrl.searchParams.get('sslmode') === 'require'
  : false
const useSsl = process.env.DB_SSL === 'true' || urlRequestsSsl

function withoutSslParams(url) {
  const parsed = new URL(url)
  parsed.searchParams.delete('sslmode')
  parsed.searchParams.delete('ssl')
  return parsed.toString()
}

const connectionUrl =
  rawConnectionUrl && useSsl ? withoutSslParams(rawConnectionUrl) : rawConnectionUrl

const dialectOptions = useSsl
  ? {
      ssl: {
        require: true,
        // Supabase présente un certificat non vérifié par les CA système.
        rejectUnauthorized: dialect !== 'postgres',
      },
    }
  : {}

const common = {
  dialect,
  logging: false,
  define: { underscored: true, timestamps: true },
  dialectOptions,
  ...(dialect === 'mysql' ? { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' } : {}),
}

const withCredentials = connectionUrl
  ? { ...common, use_env_variable: 'DATABASE_URL' }
  : {
      ...common,
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || (dialect === 'postgres' ? 5432 : 3306)),
      username: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'cours_alygne_auth',
    }

// sequelize-cli lit la valeur de use_env_variable dans process.env : on y place
// l'URL nettoyée de ses paramètres SSL pour rester cohérent avec l'API.
if (connectionUrl) {
  process.env.DATABASE_URL = connectionUrl
}

module.exports = {
  development: withCredentials,
  test: {
    ...withCredentials,
    ...(connectionUrl ? {} : { database: process.env.DB_TEST_NAME || 'cours_alygne_auth_test' }),
  },
  production: withCredentials,
}
