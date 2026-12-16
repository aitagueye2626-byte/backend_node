#!/usr/bin/env node
/**
 * Diagnostic du direct sur l'API déployée.
 *
 * Objectif : répondre en une commande à « pourquoi le direct ne marche pas en
 * production ? » sans accès au Shell Render. Le script ne fait que des appels
 * publics en lecture : aucun jeton, aucun secret.
 *
 *   npm run live:check
 *   API_URL=https://mon-service.onrender.com npm run live:check
 */

const DEFAULT_BASE_URL = 'https://backend-node-2b8i.onrender.com'
const baseUrl = (process.env.API_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')

// --wait : après un git push, Render met quelques minutes à reconstruire. On
// attend que le nouveau code réponde avant de rendre un verdict définitif.
const waitFlag = process.argv.includes('--wait')
const waitSeconds = Number(process.env.LIVE_CHECK_WAIT || 300)

async function probe(path) {
  try {
    const response = await fetch(`${baseUrl}${path}`, { headers: { accept: 'application/json' } })
    const body = await response.json().catch(() => null)
    return { status: response.status, body }
  } catch (error) {
    return { status: 0, error: String(error.message || error) }
  }
}

function line(symbol, label, detail = '') {
  console.log(`${symbol} ${label}${detail ? ` — ${detail}` : ''}`)
}

/** Attend que le service expose /api/live/status (nouveau code déployé). */
async function waitForDeployment() {
  const deadline = Date.now() + waitSeconds * 1000
  let attempt = 0

  while (Date.now() < deadline) {
    attempt += 1
    const status = await probe('/api/live/status')
    // autoEnabled n'apparaît qu'à partir de la version qui déduit l'activation
    // des clés LiveKit : c'est le marqueur du déploiement attendu.
    if (status.status === 200 && status.body?.data?.autoEnabled !== undefined) return true
    const remaining = Math.max(0, Math.round((deadline - Date.now()) / 1000))
    console.log(`… attente du redéploiement Render (essai ${attempt}, ${remaining}s restantes)`)
    await new Promise((resolve) => setTimeout(resolve, 20_000))
  }

  return false
}

async function main() {
  console.log(`Diagnostic du direct sur ${baseUrl}\n`)

  if (waitFlag) {
    const deployed = await waitForDeployment()
    if (!deployed) {
      console.log('\n✗ Le service n’expose toujours pas /api/live/status après attente.')
      console.log('Vérifie dans Render → Events qu’un déploiement a bien démarré après le push.')
      process.exit(1)
    }
    console.log('✓ Nouveau code détecté\n')
  }

  const health = await probe('/api/health')
  if (health.status === 0) {
    line('✗', 'API injoignable', health.error)
    process.exit(1)
  }

  if (health.status === 200 && health.body?.data?.uptime_seconds !== undefined) {
    const uptime = health.body.data.uptime_seconds
    const startedAt = new Date(Date.now() - uptime * 1000).toISOString()
    line('•', 'Service démarré', `${startedAt} (uptime ${Math.round(uptime / 60)} min)`)
  }

  const status = await probe('/api/live/status')
  const current = await probe('/api/live/current')
  let verdict = 'inconnu'
  let advice = ''

  if (status.status === 200 && status.body?.data) {
    const { featureEnabled, credentialsConfigured, ready, autoEnabled } = status.body.data
    if (autoEnabled) {
      line(featureEnabled ? '✓' : '•', 'LIVE_FEATURE_ENABLED', 'non définie : mode automatique, le direct suit les clés LiveKit')
    } else {
      line(featureEnabled ? '✓' : '✗', 'LIVE_FEATURE_ENABLED', featureEnabled ? 'true' : 'false (interrupteur d’arrêt)')
    }
    line(credentialsConfigured ? '✓' : '✗', 'Clés LiveKit', credentialsConfigured ? 'présentes' : 'manquantes (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)')

    if (ready) {
      verdict = 'opérationnel'
    } else if (!featureEnabled) {
      verdict = 'désactivé'
      advice = 'Retire LIVE_FEATURE_ENABLED=false du service Render (ou mets true), puis redéploie.'
    } else {
      verdict = 'mal configuré'
      advice = 'Renseigne les trois variables LiveKit sur le service Render, puis redéploie.'
    }
  } else if (status.status === 404) {
    line('✗', '/api/live/status', 'absent : le serveur exécute une version antérieure du code')
    verdict = 'code antérieur'
    advice = 'Pousse le dépôt backend (git push) : Render redéploiera une version qui expose cet état.'
  } else {
    line('✗', '/api/live/status', `réponse inattendue (${status.status})`)
  }

  // /api/live/current distingue un module monté (401) d'un module absent (404).
  if (current.status === 401) {
    line('✓', 'Module live monté', 'la route protégée réclame une session (401)')
    if (verdict === 'code antérieur') verdict = 'monté, état non exposé'
  } else if (current.status === 404) {
    line('✗', 'Module live absent', 'le routeur n’est pas monté : la variable n’était pas true au démarrage')
    if (!advice) advice = 'Définis LIVE_FEATURE_ENABLED=true sur Render, puis redéploie.'
  } else if (current.status === 503) {
    const code = current.body?.error?.code ?? 'inconnu'
    line('✗', 'Module live monté mais indisponible', code)
    if (!advice) advice = current.body?.error?.message ?? ''
  } else if (current.status === 0) {
    line('✗', '/api/live/current', current.error)
  }

  console.log(`\nVerdict : ${verdict}`)
  if (advice) console.log(`Action   : ${advice}`)
  process.exit(verdict === 'opérationnel' ? 0 : 1)
}

main().catch((error) => {
  console.error('Diagnostic interrompu :', error)
  process.exit(1)
})
