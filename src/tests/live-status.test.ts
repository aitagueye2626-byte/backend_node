import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../app.js'
import { env } from '../config/env.js'

describe('disponibilité du direct', () => {
  it('expose l’état de la fonctionnalité sans divulguer de secret', async () => {
    const response = await request(app).get('/api/live/status').expect(200)
    const readiness = response.body.data as Record<string, unknown>

    expect(response.body.success).toBe(true)
    expect(readiness.featureEnabled).toBe(env.LIVE_FEATURE_ENABLED)
    expect(readiness.credentialsConfigured).toBe(
      Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET),
    )
    expect(readiness.ready).toBe(Boolean(readiness.featureEnabled && readiness.credentialsConfigured))
    // Aucune valeur sensible ne doit fuiter dans cette réponse publique.
    expect(JSON.stringify(readiness)).not.toMatch(/livekit|secret|key|wss?:/i)
  })

  it('ne renvoie jamais « route introuvable » pour une route de direct', async () => {
    const response = await request(app).get('/api/live/current')

    // Module prêt → la route protégée réclame une session ; sinon → 503 motivé.
    expect([401, 503]).toContain(response.status)

    if (response.status === 503) {
      expect(response.body.success).toBe(false)
      expect(response.body.error.code).toMatch(/^LIVE_(DISABLED|NOT_CONFIGURED)$/)
      expect(response.body.error.message).toMatch(/direct|vidéo/i)
    }
  })
})
