import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../app.js'
import { env } from '../config/env.js'
import { liveReadiness } from '../modules/live/live.service.js'

const credentialsConfigured = Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET)

describe('disponibilité du direct', () => {
  it('expose l’état de la fonctionnalité sans divulguer de secret', async () => {
    const response = await request(app).get('/api/live/status').expect(200)
    const readiness = response.body.data as Record<string, unknown>

    expect(response.body.success).toBe(true)
    expect(readiness.featureEnabled).toBe(liveReadiness().featureEnabled)
    expect(readiness.credentialsConfigured).toBe(credentialsConfigured)
    expect(readiness.ready).toBe(Boolean(readiness.featureEnabled && readiness.credentialsConfigured))
    expect(typeof readiness.autoEnabled).toBe('boolean')
    // Aucune valeur sensible ne doit fuiter dans cette réponse publique.
    expect(JSON.stringify(readiness)).not.toMatch(/livekit|secret|wss?:/i)
  })

  it('déduit l’activation des clés LiveKit quand la variable est absente', () => {
    const previous = process.env.LIVE_FEATURE_ENABLED
    delete process.env.LIVE_FEATURE_ENABLED
    try {
      const readiness = liveReadiness()
      expect(readiness.autoEnabled).toBe(true)
      // Mode automatique : le direct suit uniquement la présence des clés.
      expect(readiness.featureEnabled).toBe(credentialsConfigured)
    } finally {
      if (previous !== undefined) process.env.LIVE_FEATURE_ENABLED = previous
    }
  })

  it('respecte un interrupteur d’arrêt explicite', () => {
    const previous = process.env.LIVE_FEATURE_ENABLED
    process.env.LIVE_FEATURE_ENABLED = 'false'
    try {
      const readiness = liveReadiness()
      expect(readiness.autoEnabled).toBe(false)
      expect(readiness.featureEnabled).toBe(false)
      expect(readiness.ready).toBe(false)
    } finally {
      if (previous === undefined) delete process.env.LIVE_FEATURE_ENABLED
      else process.env.LIVE_FEATURE_ENABLED = previous
    }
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
