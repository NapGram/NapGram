import type { FastifyInstance } from 'fastify'
import type { default as TelegramClient } from '@napgram/telegram-client'
const bunRuntime = (
  globalThis as typeof globalThis & {
    Bun: { file(path: string): { stream(): ReadableStream<Uint8Array> } }
  }
).Bun
import { convert, getLogger } from './web-deps.js'
import { ErrorResponses, registerDualRoute } from './web-http.js'
import { createMessageBridgeContext } from './runtime-context.js'

const log = getLogger('telegramAvatar')

async function getUserAvatarPath(tgBot: TelegramClient, userId: string) {
  try {
    const buffer = await tgBot.downloadProfilePhoto(Number(userId))
    if (!buffer) return ''
    return await convert.cachedBuffer(
      `avatar_${userId}.jpg`,
      async () => buffer,
    )
  } catch (e) {
    log.warn(`Failed to download avatar for ${userId}:`, e)
    return ''
  }
}

export default async function (fastify: FastifyInstance) {
  const messageBridgeContext = createMessageBridgeContext(fastify)
  const handler = async (request: any, reply: any) => {
    const { instanceId, userId } = request.params
    log.debug('请求头像', userId)

    const instance = messageBridgeContext.getInstance(Number(instanceId)) as any
    if (!instance) {
      return ErrorResponses.notFound(reply, 'Instance not found')
    }

    const avatar = await getUserAvatarPath(instance.tgBot, userId)

    if (!avatar) {
      return ErrorResponses.notFound(reply)
    }

    reply.header('content-type', 'image/jpeg')
    return bunRuntime.file(avatar).stream()
  }

  registerDualRoute(
    fastify,
    '/telegramAvatar/:instanceId/:userId',
    '/api/avatar/telegram/:instanceId/:userId',
    handler,
  )
}
