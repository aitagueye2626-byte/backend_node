import type { Response } from 'express'

export function sendSuccess<T>(response: Response, data: T, status = 200, meta?: unknown): Response {
  const requestId = response.get('x-request-id') as string
  return response.status(status).json({ success: true, data, requestId, ...(meta ? { meta } : {}) })
}
