import type { PluginSpec } from '../core/interfaces.js'
import YAML from 'yaml'
import { env } from '@napgram/env-kit'
import { getLogger } from '@napgram/logger-kit'
import { runtimeFileIO, spawnFileWithBun } from '@napgram/runtime-kit'
import {
  basename,
  bunRuntime,
  dirname,
  extname,
  fileURLToPath,
  isWithin,
  joinPath,
  pathToFileURL,
  resolvePath,
} from './path.js'
import { readBoolEnv, readStringEnv } from './env.js'
import { getManagedPluginsConfigPath } from './store.js'

const logger = getLogger('PluginHost')

export function resolvePluginsEnabled(): boolean {
  return readBoolEnv(['PLUGINS_ENABLED'])
}

export function resolveGatewayEndpoint(): string {
  return readStringEnv(['PLUGINS_GATEWAY_URL']) || 'ws://127.0.0.1:8765'
}

export function resolveAllowTsPlugins(): boolean {
  return readBoolEnv(['PLUGINS_ALLOW_TS'])
}

export function resolveDebugSessions(): boolean {
  return readBoolEnv(['PLUGINS_DEBUG_SESSIONS'])
}

function resolveDataDir(): string {
  const dataDir = String(env.DATA_DIR || bunRuntime.env.DATA_DIR || '/app/data')
  return resolvePath(dataDir)
}

async function resolveRealPath(p: string): Promise<string> {
  const { stdout } = await spawnFileWithBun('realpath', ['-m', p])
  return stdout.trim()
}

async function resolvePathUnderDataDir(inputPath: string): Promise<string> {
  const abs = resolvePath(inputPath)
  const real = await resolveRealPath(abs)
  const dataReal = await resolveRealPath(resolveDataDir())

  if (!isWithin(dataReal, real))
    throw new Error(`Path is outside DATA_DIR: ${inputPath}`)
  return real
}

async function loadConfigFile(filePath: string): Promise<any> {
  const raw = await runtimeFileIO.readText(filePath)
  const ext = extname(filePath).toLowerCase()
  if (ext === '.yaml' || ext === '.yml') return YAML.parse(raw)
  return JSON.parse(raw)
}

async function exists(p: string): Promise<boolean> {
  try {
    await runtimeFileIO.access(p)
    return true
  } catch {
    return false
  }
}

function resolveModuleSpecifier(spec: string, baseDir: string): string {
  if (!spec) return spec
  if (spec.startsWith('file://')) return spec
  if (spec.startsWith('.') || spec.startsWith('/'))
    return resolvePath(baseDir, spec)
  return ''
}

function isTsFile(specifier: string): boolean {
  const s = specifier.startsWith('file://')
    ? specifier.slice('file://'.length)
    : specifier
  return /\.ts$/i.test(s)
}

function inferIdFromPath(modulePath: string): string {
  const clean = modulePath.startsWith('file://')
    ? fileURLToPath(modulePath)
    : modulePath
  const ext = extname(clean)
  const base = basename(clean, ext)
  if (base.toLowerCase() === 'index') {
    return basename(dirname(clean)) || 'plugin'
  }
  return base || 'plugin'
}

function sanitizeId(input: string): string {
  return (
    String(input || '')
      .trim()
      .replace(/[^\w-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '')
      .slice(0, 64) || 'plugin'
  )
}

const legacyLocalBuiltinPathPattern = /^\.\/local\/[^/]+\/index\.(?:mjs|js)$/i

async function loadModule(specifier: string): Promise<any> {
  if (isTsFile(specifier) && !resolveAllowTsPlugins()) {
    throw new Error(
      `Refusing to load TypeScript plugin without PLUGINS_ALLOW_TS=1: ${specifier}`,
    )
  }
  if (specifier.startsWith('file://')) {
    const mod = await import(specifier)
    return mod?.default ?? mod
  }
  if (specifier.startsWith('/') || specifier.startsWith('.')) {
    const url = pathToFileURL(specifier)
    const mod = await import(url)
    return mod?.default ?? mod
  }
  throw new Error(`Refusing to load package module: ${specifier}`)
}

export async function loadPluginSpecs(
  builtins: PluginSpec[] = [],
): Promise<PluginSpec[]> {
  type BuiltinOverride = {
    enabled: boolean
    hasConfig: boolean
    config: any
    hasSource: boolean
    source: any
    reason: 'id-only' | 'legacy-missing-local-module'
  }
  type SpecOrigin = 'config' | 'local' | 'builtin'
  const priorityByOrigin: Record<SpecOrigin, number> = {
    config: 3,
    local: 2,
    builtin: 1,
  }
  const specsById = new Map<
    string,
    { spec: PluginSpec; origin: SpecOrigin; priority: number; order: number }
  >()
  let order = 0
  const allowTs = resolveAllowTsPlugins()
  const dataDir = resolveDataDir()
  const builtinIds = new Set(builtins.map((builtin) => sanitizeId(builtin.id)))
  const builtinOverrides = new Map<string, BuiltinOverride>()
  const hasSpec = (predicate: (spec: PluginSpec) => boolean): boolean => {
    for (const entry of specsById.values()) {
      if (predicate(entry.spec)) return true
    }
    return false
  }
  const rememberBuiltinOverride = (
    id: string,
    p: any,
    reason: BuiltinOverride['reason'],
  ) => {
    if (!builtinIds.has(id)) return
    builtinOverrides.set(id, {
      enabled: p?.enabled !== false,
      hasConfig: typeof p === 'object' && p !== null && 'config' in p,
      config: p?.config,
      hasSource: typeof p === 'object' && p !== null && 'source' in p,
      source: p?.source,
      reason,
    })
    logger.info({ id, reason }, 'Builtin plugin override loaded from config')
  }
  const addSpec = (spec: PluginSpec, origin: SpecOrigin) => {
    const priority = priorityByOrigin[origin]
    const existing = specsById.get(spec.id)
    if (!existing) {
      specsById.set(spec.id, { spec, origin, priority, order: order++ })
      return
    }
    if (priority > existing.priority) {
      logger.info(
        {
          id: spec.id,
          module: spec.module,
          origin,
          previous: existing.origin,
          previousModule: existing.spec.module,
        },
        'Plugin spec overridden by higher priority source',
      )
      specsById.set(spec.id, { spec, origin, priority, order: order++ })
      return
    }
    if (origin === 'builtin') {
      logger.info(
        { id: spec.id },
        'Builtin plugin skipped (overridden by user plugin)',
      )
      return
    }
    logger.warn(
      {
        id: spec.id,
        module: spec.module,
        origin,
        previous: existing.origin,
        previousModule: existing.spec.module,
      },
      'Duplicate plugin id skipped',
    )
  }

  const managedConfigPath = await getManagedPluginsConfigPath()
  const configPath = readStringEnv(['PLUGINS_CONFIG_PATH']) || managedConfigPath
  if (configPath && (await exists(configPath))) {
    try {
      const abs = await resolvePathUnderDataDir(configPath)
      const baseDir = dirname(abs)
      const config = await loadConfigFile(abs)
      const plugins = Array.isArray(config?.plugins) ? config.plugins : []

      for (const p of plugins) {
        const rawId = typeof p?.id === 'string' ? p.id : ''
        const idFromRaw = rawId ? sanitizeId(rawId) : ''
        const moduleRaw = typeof p?.module === 'string' ? p.module.trim() : ''
        if (!moduleRaw) {
          if (idFromRaw && builtinIds.has(idFromRaw))
            rememberBuiltinOverride(idFromRaw, p, 'id-only')
          else
            logger.warn(
              { id: idFromRaw || rawId, module: moduleRaw },
              'Skip plugin config without usable module',
            )
          continue
        }

        const module = resolveModuleSpecifier(moduleRaw, baseDir)
        if (!module) {
          logger.warn(
            { module: moduleRaw },
            'Skip non-file plugin (only DATA_DIR file paths are allowed)',
          )
          continue
        }
        if (
          idFromRaw &&
          builtinIds.has(idFromRaw) &&
          legacyLocalBuiltinPathPattern.test(moduleRaw)
        ) {
          const modulePathForCheck = module.startsWith('file://')
            ? fileURLToPath(module)
            : module
          if (!(await exists(modulePathForCheck))) {
            rememberBuiltinOverride(idFromRaw, p, 'legacy-missing-local-module')
            continue
          }
        }
        if (isTsFile(module) && !allowTs) {
          logger.warn(
            { module },
            'Skip .ts plugin (set PLUGINS_ALLOW_TS=1 to enable)',
          )
          continue
        }
        const resolved = module.startsWith('file://')
          ? await resolvePathUnderDataDir(fileURLToPath(module))
          : await resolvePathUnderDataDir(module)
        const enabled = p?.enabled !== false
        const id = sanitizeId(rawId || inferIdFromPath(resolved))
        addSpec(
          {
            id,
            module: resolved,
            enabled,
            config: p?.config,
            source: p?.source,
            load: () => loadModule(resolved),
          },
          'config',
        )
      }
    } catch (error: any) {
      logger.error(
        { configPath, dataDir, error },
        'Failed to load PLUGINS_CONFIG_PATH',
      )
    }
  }

  async function loadLocalPluginSpecs() {
    const defaultDir = joinPath(dataDir, 'plugins')
    const pluginsDir = readStringEnv(['PLUGINS_DIR']) || defaultDir

    if (!(await exists(pluginsDir))) return

    try {
      const entries = await runtimeFileIO.readdirEntries(pluginsDir)

      // 1. 加载文件
      const files = entries
        .filter((e) => e.isFile())
        .map((e) => e.name)
        .filter((name) => !name.startsWith('.'))
        .filter(
          (name) =>
            /\.(?:mjs|cjs|js)$/i.test(name) || (allowTs && /\.ts$/i.test(name)),
        )
        .sort((a, b) => a.localeCompare(b))

      for (const filename of files) {
        try {
          const modulePath = joinPath(pluginsDir, filename)
          const id = sanitizeId(inferIdFromPath(modulePath))
          if (specsById.has(id) || hasSpec((s) => s.module === modulePath))
            continue
          addSpec(
            {
              id,
              module: modulePath,
              enabled: true,
              load: () => loadModule(modulePath),
            },
            'local',
          )
        } catch (err) {
          logger.warn({ filename, error: err }, 'Failed to parse file plugin')
        }
      }

      // 2. 加载目录
      const dirs = entries
        .filter((e) => e.isDirectory())
        .map((e) => e.name)
        .filter((name) => !name.startsWith('.'))
        .sort((a, b) => a.localeCompare(b))

      for (const dirname of dirs) {
        const dirPath = joinPath(pluginsDir, dirname)
        const pkgPath = joinPath(dirPath, 'package.json')

        if (await exists(pkgPath)) {
          try {
            const pkg = JSON.parse(await runtimeFileIO.readText(pkgPath))
            let mainFile = pkg.main
            if (!mainFile) {
              if (await exists(joinPath(dirPath, 'index.mjs')))
                mainFile = 'index.mjs'
              else if (await exists(joinPath(dirPath, 'index.js')))
                mainFile = 'index.js'
            }
            if (!mainFile) continue

            const modulePath = joinPath(dirPath, mainFile)
            if (await exists(modulePath)) {
              const pkgName = typeof pkg.name === 'string' ? pkg.name : ''
              const rawId = pkgName.split('/').pop() || dirname
              const id = sanitizeId(rawId)
              if (
                specsById.has(id) ||
                hasSpec((s) => s.module === modulePath || s.module === dirPath)
              )
                continue
              addSpec(
                {
                  id,
                  module: modulePath,
                  enabled: true,
                  load: () => loadModule(modulePath),
                },
                'local',
              )
            }
          } catch (err: any) {
            logger.warn(
              { dir: dirname, error: err.message },
              'Failed to load directory plugin',
            )
          }
        }
      }
    } catch (error: any) {
      logger.error(
        { pluginsDir, error: error.message },
        'Failed to scan pluginsDir',
      )
    }
  }

  await loadLocalPluginSpecs()

  // 加载内置插件（低优先级：仅当外部未提供同名 id）
  try {
    for (const builtin of builtins) {
      const builtinId = sanitizeId(builtin.id)
      const override = !specsById.has(builtinId)
        ? builtinOverrides.get(builtinId)
        : undefined
      const specToAdd = override
        ? {
            ...builtin,
            enabled: override.enabled,
            ...(override.hasConfig ? { config: override.config } : {}),
            ...(override.hasSource ? { source: override.source } : {}),
          }
        : builtin
      if (override) {
        logger.info(
          { id: builtinId, reason: override.reason },
          'Applying builtin plugin override from config',
        )
      }
      addSpec(specToAdd, 'builtin')
      if (specsById.get(builtin.id)?.spec === specToAdd) {
        logger.debug(
          { id: builtin.id, module: builtin.module },
          'Builtin plugin added',
        )
      }
    }
  } catch (error) {
    logger.error({ error }, 'Failed to load builtin plugins')
  }

  return Array.from(specsById.values())
    .sort((a, b) => a.order - b.order)
    .map((entry) => entry.spec)
}
