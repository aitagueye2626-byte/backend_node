import { Router } from 'express'
import { authenticate, authorize, requireVerifiedEmail } from '../../middlewares/authenticate.js'
import { createRateLimiter } from '../../middlewares/rate-limit.js'
import { asyncHandler } from '../../shared/async-handler.js'
import { validateBody, validateParams } from '../../middlewares/validate.js'
import { LiveController } from './live.controller.js'
import { liveRequestParamsSchema, publicJoinSchema, publicTicketParamsSchema, publicTokenParamsSchema, requestDecisionSchema, startLiveSchema } from './live.schema.js'

export const liveRouter = Router()
const publicLiveLimiter = createRateLimiter({ windowMs: 60_000, limit: 30 })

liveRouter.post('/public/:token/join', publicLiveLimiter, validateParams(publicTokenParamsSchema), validateBody(publicJoinSchema), asyncHandler(LiveController.joinPublic))
liveRouter.get('/public/:token', publicLiveLimiter, validateParams(publicTokenParamsSchema), asyncHandler(LiveController.publicSession))
liveRouter.get('/public/:token/requests/:ticket', publicLiveLimiter, validateParams(publicTicketParamsSchema), asyncHandler(LiveController.publicRequestStatus))

liveRouter.use(authenticate)
liveRouter.get('/current', authorize('teacher', 'learner'), asyncHandler(LiveController.current))
liveRouter.post('/token', authorize('teacher', 'learner'), asyncHandler(LiveController.token))
liveRouter.post('/', authorize('teacher'), requireVerifiedEmail, validateBody(startLiveSchema), asyncHandler(LiveController.start))
liveRouter.get('/requests', authorize('teacher'), asyncHandler(LiveController.requests))
liveRouter.post('/requests/:requestId/decision', authorize('teacher'), validateParams(liveRequestParamsSchema), validateBody(requestDecisionSchema), asyncHandler(LiveController.decideRequest))
liveRouter.post('/end', authorize('teacher'), asyncHandler(LiveController.end))
