import { bunEnv, onBunSignal } from './shared/utils/runtime.js'
import { builtins } from '@napgram/builtins'
import { db } from '@napgram/db-kit'
import { env } from '@napgram/env-kit'
import { performanceMonitor } from '@napgram/infra-kit'
import { getLogger, telemetry } from '@napgram/logger-kit'
import { PluginRuntime } from '@napgram/plugin-kit'
import { resetGlobalRuntime as resetRuntimeKit } from '@napgram/runtime-kit'
import Instance from './domain/models/Instance'
import { coreFeatureBuiltins } from './features/runtime/builtins'
import { instanceRegistry } from './features/runtime/instance-registry'
import {
  configureRuntimeBridge,
  createServer,
  registerWebRoutes,
  startServer,
  stopServer,
} from './interfaces'
import random from './shared/utils/random'

export function maskProxyUrl(rawUrl: string) {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.username || parsed.password) {
      const username = decodeURIComponent(parsed.username || 'user')
      parsed.username = encodeURIComponent(username)
      parsed.password = '***'
    }
    return parsed.toString()
  } catch {
    return rawUrl.replace(/\/\/([^:/@]+)(?::[^@]*)?@/, '//$1:***@')
  }
}

export function startWindowedPerformanceLog(log: ReturnType<typeof getLogger>) {
  let lastSampleAt = Date.now()
  let lastTotalMessages = 0
  let lastEstimatedErrors = 0

  setInterval(() => {
    try {
      const stats = performanceMonitor.getStats()
      const now = Date.now()
      const deltaSeconds = (now - lastSampleAt) / 1000
      const totalMessages = stats.totalMessages
      const estimatedErrors = Math.max(0, stats.totalMessages * stats.errorRate)

      const deltaMessages = Math.max(0, totalMessages - lastTotalMessages)
      const deltaErrors = Math.max(0, estimatedErrors - lastEstimatedErrors)
      const windowMps = deltaSeconds > 0 ? deltaMessages / deltaSeconds : 0
      const windowErrorRate =
        deltaMessages > 0 ? (deltaErrors / deltaMessages) * 100 : 0

      log.debug(
        `[PerformanceWindow] 1m messages=${deltaMessages}, mps=${windowMps.toFixed(2)}, errorRate=${windowErrorRate.toFixed(2)}%, total=${totalMessages}`,
      )

      lastSampleAt = now
      lastTotalMessages = totalMessages
      lastEstimatedErrors = estimatedErrors
    } catch (error) {
      log.warn('Failed to print windowed performance stats:', error)
    }
  }, 60_000)
}

export function getTelemetryErrorMessage(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`
  if (typeof error === 'object' && error != null && 'message' in error)
    return String((error as { message?: unknown }).message ?? '')
  return String(error ?? '')
}

export function isTransientConnectionError(message: string): boolean {
  return [
    /ConnectionError: WebSocket 错误/i,
    /ConnectionClosedError: .*connect\(\)/i,
    /ConnectionError: 连接超时/i,
    /WebSocket error/i,
  ].some((pattern) => pattern.test(message))
}

export interface BootstrapOptions {
  startWeb?: boolean
}

export async function initInfra(log: ReturnType<typeof getLogger>) {
  telemetry.init()
  telemetry.setExceptionFilter(
    (error) => !isTransientConnectionError(getTelemetryErrorMessage(error)),
  )
  telemetry.event('app.boot', { stage: 'infrastructure' })
  startWindowedPerformanceLog(log)

  globalThis.addEventListener('unhandledrejection', (event) => {
    const reason = (event as Event & { reason?: unknown }).reason
    log.error(reason, 'UnhandledRejection: ')
    telemetry.captureException(reason, { type: 'unhandledRejection' })
  })

  globalThis.addEventListener('error', (event) => {
    const errorEvent = event as Event & { error?: unknown; message?: string }
    const error = errorEvent.error ?? errorEvent.message
    log.error(error, 'UncaughtException: ')
    telemetry.captureException(error, { type: 'uncaughtException' })
  })
}

export async function initRuntime() {
  const instanceEntries = await db.query.instance.findMany()
  const targets = instanceEntries.length
    ? instanceEntries.map((entry) => entry.id)
    : [0]

  PluginRuntime.setInstanceResolvers(
    (id) => instanceRegistry.getById(id) as any,
    () => instanceRegistry.getAll() as any,
  )

  await PluginRuntime.start({
    webRoutes: registerWebRoutes,
    builtins: [...coreFeatureBuiltins, ...builtins],
  })

  return targets
}

export async function initWeb(
  app: ReturnType<typeof createServer>,
  options: BootstrapOptions,
) {
  if (options.startWeb !== false) {
    await startServer(app)
  }
}

export async function initInstances(
  targets: number[],
  activeInstances: Map<number, Instance>,
  log: ReturnType<typeof getLogger>,
) {
  const startupResults = await Promise.allSettled(
    targets.map(async (id) => {
      const instance = await Instance.start(id)
      activeInstances.set(instance.id, instance)
      return instance
    }),
  )

  const succeeded = startupResults
    .filter(
      (result): result is PromiseFulfilledResult<Instance> =>
        result.status === 'fulfilled',
    )
    .map((result) => result.value)
  const failed = startupResults
    .map((result, index) =>
      result.status === 'rejected'
        ? { instanceId: targets[index], error: result.reason }
        : null,
    )
    .filter(Boolean) as Array<{ instanceId: number; error: unknown }>

  log.info(
    { instances: succeeded.map((instance) => instance.id) },
    'Started instances',
  )
  if (failed.length > 0) {
    log.error(
      {
        instances: failed.map((entry) => ({
          instanceId: entry.instanceId,
          error: String((entry.error as any)?.message || entry.error),
        })),
      },
      'Failed instances',
    )
  }

  for (const instance of succeeded) {
    try {
      await instance.reloadCommands?.()
    } catch (error) {
      log.warn(
        { error, instanceId: instance.id },
        'Failed to reload commands after startup',
      )
    }
  }

  return { succeeded, failed, targetCount: targets.length }
}

export async function bootstrap(options: BootstrapOptions = {}) {
  const log = getLogger('Main')
  const app = createServer()
  configureRuntimeBridge(app, {
    getInstance: (instanceId) => instanceRegistry.getById(instanceId) as any,
    listInstances: () => instanceRegistry.getAll() as any[],
    getRuntimeReport: () => {
      try {
        return PluginRuntime.getLastReport()
      } catch {
        return null
      }
    },
  })
  const activeInstances = new Map<number, Instance>()
  let shuttingDown = false

  const shutdown = async (reason: string, exitCode = 0) => {
    if (shuttingDown) {
      return
    }
    shuttingDown = true

    log.info({ reason }, 'Shutting down NapGram')

    try {
      await stopServer()
    } catch (error) {
      log.error({ error }, 'Failed to stop web server')
    }

    try {
      await PluginRuntime.stop()
    } catch (error) {
      log.error({ error }, 'Failed to stop plugin runtime')
    }

    for (const instance of activeInstances.values()) {
      try {
        await instance.stop()
      } catch (error) {
        log.error({ error, instanceId: instance.id }, 'Failed to stop instance')
      }
    }

    try {
      await telemetry.flush(3_000)
      await telemetry.shutdown(3_000)
    } catch (error) {
      log.error({ error }, 'Failed to shut down telemetry')
    }

    try {
      resetRuntimeKit()
      instanceRegistry.reset()
    } catch (error) {
      log.warn({ error }, 'Failed to reset runtime registry')
    }

    if (exitCode !== 0) {
      throw new Error(`NapGram shutdown failed with exit code ${exitCode}`)
    }
  }

  onBunSignal('SIGINT', () => {
    void shutdown('SIGINT', 0)
  })
  onBunSignal('SIGTERM', () => {
    void shutdown('SIGTERM', 0)
  })

  log.info('=== Environment Configuration ===')
  log.info(
    `FORWARD_MODE: ${env.FORWARD_MODE} (QQ→TG: ${env.FORWARD_MODE[0]}, TG→QQ: ${env.FORWARD_MODE[1]})`,
  )
  log.info(
    `SHOW_NICKNAME_MODE: ${env.SHOW_NICKNAME_MODE} (QQ→TG: ${env.SHOW_NICKNAME_MODE[0]}, TG→QQ: ${env.SHOW_NICKNAME_MODE[1]})`,
  )
  log.info(`TG_CONNECTION: ${env.TG_CONNECTION}`)
  log.info(`TG_INITIAL_DCID: ${env.TG_INITIAL_DCID || 'auto'}`)
  log.info(`TG_INITIAL_SERVER: ${env.TG_INITIAL_SERVER || 'auto'}`)
  log.info(`NAPCAT_WS_URL: ${env.NAPCAT_WS_URL || 'not set'}`)
  log.info(`WEB_ENDPOINT: ${env.WEB_ENDPOINT || 'not set'}`)
  log.info(`LOG_LEVEL: ${env.LOG_LEVEL}`)
  log.info(`TG_LOG_LEVEL: ${env.TG_LOG_LEVEL}`)

  const proxyUrl = bunEnv.PROXY_URL || bunEnv.PROXY
  if (proxyUrl) {
    log.info(`PROXY: ${maskProxyUrl(proxyUrl)}`)
  } else if (env.PROXY_IP && env.PROXY_PORT) {
    const proxyType = (bunEnv.PROXY_TYPE || 'socks5').toLowerCase()
    log.info(`PROXY: ${proxyType}://${env.PROXY_IP}:${env.PROXY_PORT}`)
  }

  if (bunEnv.ADMIN_TOKEN) {
    if (
      bunEnv.SHOW_FULL_TOKEN === 'true' ||
      bunEnv.NODE_ENV === 'development'
    ) {
      log.info(`ADMIN_TOKEN (FULL): ${env.ADMIN_TOKEN}`)
      log.info(
        `Login URL: ${env.WEB_ENDPOINT || 'http://localhost:8080'}/login`,
      )
    } else {
      const tokenValue = env.ADMIN_TOKEN ?? ''
      const maskedToken =
        tokenValue.length > 12
          ? `${'*'.repeat(tokenValue.length - 8)}${tokenValue.slice(-8)}`
          : tokenValue
      log.info(`ADMIN_TOKEN: ${maskedToken} (use this to login to /login)`)
    }
  } else {
    const randomToken = random.hex(32)
    bunEnv.ADMIN_TOKEN = randomToken
    ;(env as any).ADMIN_TOKEN = randomToken

    log.info('━'.repeat(80))
    log.info('⚠️  ADMIN_TOKEN auto-generated for this session:')
    log.info('')
    log.info(`    ${randomToken}`)
    log.info('')
    log.info('    Copy this token to access the admin panel at /login')
    log.info('    This token is temporary and will change on restart.')
    log.info('    To use a permanent token, set ADMIN_TOKEN in your .env file.')
    log.info('━'.repeat(80))
  }
  log.info('=================================')

  await initInfra(log)
  const targets = await initRuntime()
  await initWeb(app, options)
  const { succeeded, failed, targetCount } = await initInstances(
    targets,
    activeInstances,
    log,
  )

  if (succeeded.length === 0) {
    await shutdown('all-instances-failed', 1)
    return
  }

  log.info(
    `启动完成 (instances=${targetCount}, succeeded=${succeeded.length}, failed=${failed.length})`,
  )
}

export async function handleFatalStartupError(error: unknown) {
  const log = getLogger('Main')
  log.error({ error }, 'Fatal startup error')
  telemetry.captureException(error, { stage: 'main-startup' })
  try {
    await stopServer()
  } catch {}
  try {
    await PluginRuntime.stop()
  } catch {}
  try {
    await telemetry.flush(3_000)
    await telemetry.shutdown(3_000)
  } catch {}
  throw error instanceof Error
    ? error
    : new Error(getTelemetryErrorMessage(error))
}
