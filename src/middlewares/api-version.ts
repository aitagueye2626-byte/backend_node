import type { RequestHandler } from 'express'
import { env } from '../config/env.js'


export const apiVersion: RequestHandler = (_request, response, next) => {
  response.setHeader('X-API-Version', env.APP_VERSION)
  next()
}
