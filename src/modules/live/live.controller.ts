import type { Request, Response } from 'express'
import { sendSuccess } from '../../shared/api-response.js'
import { liveService } from './live.service.js'
import type { LiveAccessMode } from './live-session.model.js'

export const LiveController = {
  async start(request: Request, response: Response) {
    const body = request.validated!.body as { course_id: number; access_mode: LiveAccessMode; scheduled_start_at: string; scheduled_end_at: string }
    return sendSuccess(response, await liveService.start(request.auth!.userId, body.course_id, body.access_mode, body.scheduled_start_at, body.scheduled_end_at), 201)
  },
  async current(request: Request, response: Response) {
    const current = request.auth!.role === 'teacher'
      ? await liveService.currentForTeacher(request.auth!.userId)
      : await liveService.currentForLearner(request.auth!.userId)
    return sendSuccess(response, current)
  },
  async token(request: Request, response: Response) {
    return sendSuccess(response, await liveService.tokenForUser(request.auth!.userId, request.auth!.role))
  },
  async joinPublic(request: Request, response: Response) {
    const { display_name } = request.validated!.body as { display_name: string }
    const { token } = request.validated!.params as { token: string }
    return sendSuccess(response, await liveService.joinPublic(token, display_name), 201)
  },
  async publicSession(request: Request, response: Response) {
    const { token } = request.validated!.params as { token: string }
    return sendSuccess(response, await liveService.publicSessionForToken(token))
  },
  async publicRequestStatus(request: Request, response: Response) {
    const { token, ticket } = request.validated!.params as { token: string; ticket: string }
    return sendSuccess(response, await liveService.publicRequestStatus(token, ticket))
  },
  async requests(_request: Request, response: Response) {
    return sendSuccess(response, await liveService.listRequests(_request.auth!.userId))
  },
  async decideRequest(request: Request, response: Response) {
    const { requestId } = request.validated!.params as { requestId: string }
    const { status } = request.validated!.body as { status: 'accepted' | 'rejected' }
    return sendSuccess(response, await liveService.decideRequest(request.auth!.userId, requestId, status))
  },
  async end(request: Request, response: Response) {
    return sendSuccess(response, await liveService.end(request.auth!.userId))
  },
}
