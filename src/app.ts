import cors from 'cors'
import express from 'express'
import path from 'node:path'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import swaggerUi from 'swagger-ui-express'
import { env } from './config/env.js'
import { logger } from './config/logger.js'
import { openApiDocument } from './config/openapi.js'
import { initializeModels } from './database/models.js'
import { sequelize } from './database/sequelize.js'
import { apiVersion } from './middlewares/api-version.js'
import { errorHandler } from './middlewares/error-handler.js'
import { notFound } from './middlewares/not-found.js'
import { requestId } from './middlewares/request-id.js'
import { createRateLimiter, generalRateLimitKey } from './middlewares/rate-limit.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { authenticate } from './middlewares/authenticate.js'
import { demoRouter } from './modules/demo/demo.routes.js'
import { userRouter } from './modules/users/user.routes.js'
import { courseRouter } from './modules/courses/course.routes.js'
import { enrollmentRouter } from './modules/enrollments/enrollment.routes.js'
import { liveReadiness } from './modules/live/live.service.js'
import { liveRouter } from './modules/live/live.routes.js'
import { EnrollmentController } from './modules/enrollments/enrollment.controller.js'
import { Op } from 'sequelize'
import { CourseRepository } from './modules/courses/course.repository.js'
import type { CourseWithTeacher } from './modules/courses/course.repository.js'
import { User } from './modules/users/user.model.js'
import { COURSE_CATEGORIES, type CourseCategory } from './modules/courses/course.model.js'
import { asyncHandler } from './shared/async-handler.js'
import { sendSuccess } from './shared/api-response.js'

interface ServiceLinks {
  version: string
  environment: string
  docs: string
  health: string
  databaseHealth: string
}

// Page affichée quand on ouvre l'URL du service dans un navigateur : sans elle,
// `/` renvoyait un 404 JSON, ce qui ressemble à une panne pour un humain.
function landingPage(links: ServiceLinks): string {
  const entries: Array<[string, string]> = [
    ['Documentation OpenAPI', links.docs],
    ['État du service', links.health],
    ['État de la base', links.databaseHealth],
  ]

  const rows = entries
    .map(
      ([label, href]) =>
        `<li><span>${label}</span><a href="${href}">${href.replace(/^https?:\/\//, '')}</a></li>`,
    )
    .join('')

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cours-Alygne Auth API</title>
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 32px;
    font: 16px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    background: #f8fafc; color: #0f172a;
  }
  main { width: 100%; max-width: 560px; }
  p.eyebrow {
    margin: 0 0 8px; font: 600 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
    letter-spacing: .12em; text-transform: uppercase; color: #64748b;
  }
  h1 { margin: 0 0 4px; font-size: 28px; letter-spacing: -.02em; }
  p.lead { margin: 0 0 28px; color: #475569; }
  ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid #e2e8f0; }
  li {
    display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap;
    padding: 14px 0; border-bottom: 1px solid #e2e8f0;
  }
  li span { color: #475569; }
  a { color: #1d4ed8; text-decoration: none; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; }
  a:hover { text-decoration: underline; }
  footer { margin-top: 24px; font-size: 13px; color: #64748b; }
  @media (prefers-color-scheme: dark) {
    body { background: #0b1120; color: #e2e8f0; }
    p.lead, li span, footer { color: #94a3b8; }
    ul, li { border-color: #1e293b; }
    a { color: #93c5fd; }
  }
</style>
</head>
<body>
<main>
  <p class="eyebrow">API · v${links.version} · ${links.environment}</p>
  <h1>Cours-Alygne Auth API</h1>
  <p class="lead">Service d'authentification et de catalogue. Les routes sont exposées sous <code>/api</code>.</p>
  <ul>${rows}</ul>
  <footer>Réponse JSON disponible avec <code>Accept: application/json</code>.</footer>
</main>
</body>
</html>`
}

initializeModels()

export const app = express()
app.disable('x-powered-by')   
app.set('trust proxy', env.TRUST_PROXY)
const publicDirectory = path.resolve(process.cwd(), 'public')
app.use(apiVersion)
app.use(requestId)
app.use(pinoHttp({ logger }))
app.use(helmet())
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false }))
app.use(
  createRateLimiter({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX,
    keyGenerator: generalRateLimitKey,
  }),
)

app.use(express.static(publicDirectory))

app.get('/', (request, response) => {
  const baseUrl = env.APP_URL.replace(/\/+$/, '')
  const links: ServiceLinks = {
    version: env.APP_VERSION,
    environment: env.NODE_ENV,
    docs: `${baseUrl}/api/docs`,
    health: `${baseUrl}/api/health`,
    databaseHealth: `${baseUrl}/api/health/database`,
  }

  if (request.accepts(['json', 'html']) === 'html') {
    return response.type('html').send(landingPage(links))
  }

  return sendSuccess(response, {
    service: 'cours-alygne-auth-api',
    status: 'ok',
    ...links,
  })
})

app.get('/api/health', (_request, response) =>
  sendSuccess(response, {
    status: 'ok',
    uptime_seconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  }),
)
app.get(
  '/api/health/database',
  asyncHandler(async (_request, response) => {
    await sequelize.authenticate()
    return sendSuccess(response, { status: 'ok', database: 'reachable' })
  }),
)
app.get(
  '/test/courses',
  authenticate,
  asyncHandler(async (request, response) => {
    const repository = new CourseRepository()

    const allowedKeys = ['page', 'per_page', 'search', 'category']
    const unknownKeys = Object.keys(request.query).filter((key) => !allowedKeys.includes(key))
    if (unknownKeys.length > 0) {
      return response.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Paramètres de requête non autorisés.',
          details: { unknown: unknownKeys, allowed: allowedKeys },
        },
      })
    }

    const rawCategory = request.query.category as string | undefined
    const categoryMap: Record<string, CourseCategory> = { '1': 'Dev', '2': 'Data', '3': 'Other' }
    const categoryValue = rawCategory !== undefined ? categoryMap[rawCategory] || rawCategory : undefined
    if (rawCategory !== undefined && !COURSE_CATEGORIES.includes(categoryValue as CourseCategory)) {
      return response.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Catégorie invalide.',
          details: { category: rawCategory, allowed: [...COURSE_CATEGORIES] },
        },
      })
    }
    const category = categoryValue as CourseCategory | undefined

    let page = Number.parseInt(String(request.query.page ?? ''), 10)
    let perPage = Number.parseInt(String(request.query.per_page ?? ''), 10)
    page = Math.max(1, Math.min(50, Number.isFinite(page) ? page : 1))
    perPage = Math.max(1, Math.min(50, Number.isFinite(perPage) ? perPage : 2))

    const search = ((request.query.search as string) || '').trim()
    let where: any = {}
    const safeSearch = search.replace(/[^a-zA-Z0-9\s\-]/g, '')
    if (search.length === 0) {
      where = {}
    } else if (safeSearch.length < 2) {
      where = { id: { [Op.in]: [] } }
    } else {
      where = {
        [Op.or]: [
          { title: { [Op.like]: `%${safeSearch}%` } },
          { description: { [Op.like]: `%${safeSearch}%` } },
        ],
      }
    }
    if (category) where.category = category

    const result = await repository.list({ page, per_page: perPage, where })

    const courses = result.rows ?? []

    // Rang de chaque propriétaire (1, 2, 3...) pour tester /enrols avec des ids simples.
    const teacherIds = [...new Set(courses.map((course: CourseWithTeacher) => course.teacherId))]
    const teachers = teacherIds.length
      ? await User.findAll({ where: { id: teacherIds }, attributes: ['id', 'userId'] })
      : []
    const teacherRanks = new Map<string, number | null>(
      teachers.map((teacher) => [teacher.id, teacher.userId]),
    )

    const user = request.auth
      ? { id: request.auth.userId, email: request.auth.email, role: request.auth.role, emailVerifiedAt: request.auth.emailVerifiedAt }
      : {}

    const extra = {
      page,
      per_page: perPage,
      total: result.pagination?.total ?? result.count ?? 0,
      total_pages: result.pagination?.total_pages ?? Math.ceil((result.count ?? 0) / perPage),
      ...(category ? { category } : {}),
    }

    return response.status(200).json({
      success: true,
      courses: courses.map((course: CourseWithTeacher) => ({
        ...course.toJSON(),
        teacherUserId: teacherRanks.get(course.teacherId) ?? null,
      })),
      extra,
      user,
    })
  }),
)

app.post(
  '/test/courses/:id/enrols',
  authenticate,
  asyncHandler(EnrollmentController.enrollStudents),
)

app.get('/api/docs', (request, response, next) => {
  if (request.path !== '/api/docs') return next()
  return response.redirect(308, '/api/docs/')
})
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument))
app.use('/api/auth', authRouter)
app.use('/api/users', userRouter)
app.use('/api/demo', demoRouter)
app.use('/api/courses', courseRouter)
app.use('/api/enrollments', enrollmentRouter)

// Le module direct est toujours monté : quand il n'est pas prêt, on répond 503
// avec la cause exacte, au lieu d'un 404 « route introuvable » qui laisse croire
// à un bug de l'application.
app.get('/api/live/status', (_request, response) =>
  sendSuccess(response, liveReadiness()),
)

app.use('/api/live', (request, response, next) => {
  const readiness = liveReadiness()
  if (readiness.ready) return next()

  return response.status(503).json({
    success: false,
    error: readiness.featureEnabled
      ? {
          code: 'LIVE_NOT_CONFIGURED',
          message:
            'Le direct est activé mais le service vidéo n’est pas configuré : renseignez LIVEKIT_URL, LIVEKIT_API_KEY et LIVEKIT_API_SECRET.',
        }
      : {
          code: 'LIVE_DISABLED',
          message:
            'Le direct n’est pas activé sur ce serveur : définissez LIVE_FEATURE_ENABLED=true puis les clés LiveKit.',
        },
    request_id: response.get('x-request-id'),
    requestId: response.get('x-request-id'),
  })
}, liveRouter)


app.use(notFound)
app.use(errorHandler)
