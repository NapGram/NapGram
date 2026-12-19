/* eslint-disable eslint-comments/no-unlimited-disable */
/* eslint-disable */
import type { UnifiedMessage } from '@napgram/message-kit'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from 'bun:test'
import { bunEnv } from '../../../../../shared/utils/runtime.js'

const waitFor = async (assertion: () => void, timeout = 1000) => {
  const deadline = Date.now() + timeout
  let lastError: unknown
  while (Date.now() < deadline) {
    try {
      assertion()
      return
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
  }
  throw lastError
}

/* ---------- hoisted mocks ---------- */
const loggerMocks = (() => ({
  debug: mock(),
  info: mock(),
  warn: mock(),
  error: mock(),
}))()

const eventPublisherMocks = (() => ({
  publishMessage: mock(),
  publishMessageCreated: mock(),
}))()

const performanceMonitorMocks = (() => ({
  recordMessage: mock(),
  recordError: mock(),
}))()

const personalPairProvisionerMocks = (() => ({
  instances: [] as any[],
}))()

const mapperMocks = (() => ({
  instances: [] as any[],
}))()

const telegramMessageHandlerMocks = (() => ({
  instances: [] as any[],
}))()

mock.module('@napgram/db-kit', async () => ({
  db: {
    execute: mock().mockResolvedValue({ rows: [], rowCount: 1 }),
    update: mock().mockReturnValue({
      set: mock().mockReturnValue({
        where: mock().mockResolvedValue(undefined),
      }),
    }),
    delete: mock().mockReturnValue({
      where: mock().mockResolvedValue(undefined),
    }),
  },
  sql: mock((strings: TemplateStringsArray, ...values: unknown[]) => ({
    strings: [...strings],
    values,
  })),
  eq: mock((a: any, b: any) => ({ a, b })),
  and: mock((...conditions: any[]) => ({ and: conditions })),
  schema: {
    forwardPair: { id: 'forwardPair.id' },
    message: {
      instanceId: 'message.instanceId',
      tgChatId: 'message.tgChatId',
      tgMsgId: 'message.tgMsgId',
      seq: 'message.seq',
    },
  },
}))

mock.module('@napgram/logger-kit', async () => ({
  getLogger: mock(() => loggerMocks),
}))

mock.module('@napgram/plugin-kit', async () => ({
  getEventPublisher: mock(() => eventPublisherMocks),
}))

mock.module('@napgram/infra-kit', async () => ({
  performanceMonitor: performanceMonitorMocks,
}))

mock.module('@napgram/env-kit', async () => ({
  env: { FORWARD_MODE: '11', SHOW_NICKNAME_MODE: '11' },
}))

mock.module('../../../work-mode-gate.js', () => ({
  hasConfiguredWorkMode: mock().mockReturnValue(true),
  CONFIGURED_WORK_MODES: new Set(['group', 'personal', 'public']),
}))

mock.module('@napgram/message-kit', () => ({
  messageConverter: {
    fromTelegram: mock().mockReturnValue({
      id: 'converted-1',
      platform: 'telegram',
      content: [{ type: 'text', data: { text: 'converted' } }],
      sender: { id: '100', name: 'TgUser' },
      chat: { id: '-100', type: 'group' },
    }),
  },
}))

mock.module('../../../../../shared/utils/index.js', () => ({
  telegramSend: {
    normalizeTelegramChatId: mock((id: any) => Number(id)),
    normalizeTelegramMessageId: mock((id: any) =>
      id ? Number(id) : undefined,
    ),
  },
}))

mock.module('../../commands/services/ThreadIdExtractor.js', () => ({
  ThreadIdExtractor: class {
    extractFromRaw() {
      return undefined
    }
  },
}))

mock.module('../../commands/utils/ForwardPairChatType.js', () => ({
  findPairByTGWithChatType: mock().mockResolvedValue(undefined),
  findPairByQQWithChatType: mock().mockResolvedValue(undefined),
}))

mock.module('../handlers/MediaGroupHandler.js', () => ({
  MediaGroupHandler: class {
    destroy = mock()
  },
}))

mock.module('../handlers/TelegramMessageHandler.js', () => ({
  TelegramMessageHandler: class {
    handleTGMessage = mock().mockResolvedValue(undefined)

    constructor() {
      telegramMessageHandlerMocks.instances.push(this)
    }
  },
}))

mock.module('../senders/MediaPreparer.js', () => ({
  ForwardMediaPreparer: class {
    prepareMediaForQQ = mock()
  },
}))

mock.module('../senders/TelegramSender.js', () => ({
  TelegramSender: class {
    sendToTelegram = mock().mockResolvedValue({ id: 999 })
  },
}))

mock.module('../services/MessageMapper.js', () => ({
  ForwardMapper: class {
    saveMessage = mock().mockResolvedValue(undefined)
    findQqSource = mock().mockResolvedValue(undefined)

    constructor() {
      mapperMocks.instances.push(this)
    }
  },
}))

mock.module('../services/PersonalPairProvisioner.js', () => ({
  PersonalPairProvisioner: class {
    ensurePairForQQMessage = mock().mockResolvedValue(undefined)

    constructor() {
      personalPairProvisionerMocks.instances.push(this)
    }
  },
}))

mock.module('../services/PersonalSyncService.js', () => ({
  PersonalSyncService: class {
    start = mock()
    stop = mock()
  },
}))

mock.module('../services/ReplyResolver.js', () => ({
  ReplyResolver: class {
    resolveQQReply = mock().mockResolvedValue(undefined)
  },
}))

mock.module('../utils/MessageUtils.js', () => ({
  MessageUtils: {
    populateAtDisplayNames: mock().mockResolvedValue(undefined),
    replyTG: mock().mockResolvedValue(undefined),
    isAdmin: mock().mockReturnValue(true),
  },
}))

/* ---------- helpers ---------- */
function createInstance(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    owner: 'owner-tg-123',
    flags: 0,
    forwardPairs: {
      findByQQ: mock(),
      findByTG: mock(),
      getAll: mock().mockReturnValue([]),
      reload: mock().mockResolvedValue(undefined),
      add: mock(),
      remove: mock().mockResolvedValue(true),
    },
    tgBot: createTgBot(),
    ...overrides,
  } as any
}

function createTgBot() {
  return {
    addNewMessageEventHandler: mock(),
    removeNewMessageEventHandler: mock(),
    addEditedMessageEventHandler: mock(),
    removeEditedMessageEventHandler: mock(),
    getChat: mock().mockResolvedValue({
      sendMessage: mock().mockResolvedValue({ id: 500 }),
      deleteMessages: mock().mockResolvedValue(undefined),
      setTyping: mock().mockResolvedValue(undefined),
    }),
  } as any
}

function createQqClient(overrides: Record<string, unknown> = {}) {
  const handlers: Record<string, Function[]> = {}
  return {
    uin: '88888',
    nickname: 'BotNick',
    on: mock((event: string, handler: Function) => {
      if (!handlers[event]) handlers[event] = []
      handlers[event].push(handler)
    }),
    off: mock((event: string, handler: Function) => {
      if (handlers[event])
        handlers[event] = handlers[event].filter((h) => h !== handler)
    }),
    emit: (event: string, ...args: any[]) => {
      ;(handlers[event] || []).forEach((h) => h(...args))
    },
    sendMessage: mock().mockResolvedValue({ messageId: 'qq-sent-1' }),
    recallMessage: mock().mockResolvedValue(undefined),
    getGroupMemberInfo: mock().mockResolvedValue({
      card: 'Card',
      nickname: 'Nick',
    }),
    getGroupInfo: mock().mockResolvedValue({ name: 'TestGroup' }),
    getFriendInfo: mock().mockResolvedValue({ name: 'FriendName' }),
    setInputStatus: mock().mockResolvedValue(undefined),
    _handlers: handlers,
    ...overrides,
  } as any
}

function createPair(overrides: Record<string, unknown> = {}) {
  return {
    id: 10,
    instanceId: 1,
    qqRoomId: '20002',
    tgChatId: '-100400',
    tgThreadId: null,
    flags: 0,
    apiKey: 'key',
    forwardMode: null,
    nicknameMode: null,
    ignoreSenders: null,
    ignoreRegex: null,
    qqChatType: 'group',
    ...overrides,
  } as any
}

function createQqMessage(
  overrides: Partial<UnifiedMessage> = {},
): UnifiedMessage {
  return {
    id: 'qq-msg-1',
    platform: 'qq',
    sender: { id: '10001', name: 'TestUser' },
    chat: { id: '20002', type: 'group', name: 'TestGroup' },
    content: [{ type: 'text', data: { text: 'hello world' } }],
    timestamp: Date.now(),
    metadata: { raw: {} },
    ...overrides,
  } as UnifiedMessage
}

function createTgMessage(overrides: Record<string, unknown> = {}) {
  return {
    id: 1001,
    text: 'hello from tg',
    chat: { id: -100400 },
    sender: { id: 100, displayName: 'TgUser', username: 'tguser' },
    date: Date.now(),
    raw: {},
    ...overrides,
  } as any
}

function buildFeature(instance?: any, tgBot?: any, qqClient?: any) {
  const inst = instance ?? createInstance()
  const bot = tgBot ?? inst.tgBot ?? createTgBot()
  const qq = qqClient ?? createQqClient()
  return {
    feature: new ForwardFeature(inst, bot, qq),
    instance: inst,
    tgBot: bot,
    qqClient: qq,
  }
}

/* ---------- tests ---------- */

let db: any
let eq: any
let schema: any
let hasConfiguredWorkMode: any
let findPairByQQWithChatType: any
let findPairByTGWithChatType: any
let ForwardFeature: any
let MessageUtils: any

beforeAll(async () => {
  ;({ db, eq, schema } = await import('@napgram/db-kit'))
  ;({ hasConfiguredWorkMode } = await import('../../../work-mode-gate.js'))
  ;({ findPairByQQWithChatType, findPairByTGWithChatType } =
    await import('../../commands/utils/ForwardPairChatType.js'))
  ;({ ForwardFeature } = await import('../ForwardFeature.js'))
  ;({ MessageUtils } = await import('../utils/MessageUtils.js'))
})

describe('forwardFeature', () => {
  beforeEach(() => {
    mock.clearAllMocks()
    hasConfiguredWorkMode.mockReturnValue(true)
    findPairByTGWithChatType.mockResolvedValue(undefined)
    findPairByQQWithChatType.mockResolvedValue(undefined)
    MessageUtils.isAdmin.mockReturnValue(true)
    MessageUtils.replyTG.mockResolvedValue(undefined)
    MessageUtils.populateAtDisplayNames.mockResolvedValue(undefined)
    personalPairProvisionerMocks.instances.length = 0
    mapperMocks.instances.length = 0
    telegramMessageHandlerMocks.instances.length = 0
  })

  /* ---- constructor ---- */
  describe('constructor', () => {
    it('initializes with a valid ForwardMap and registers listeners', () => {
      const { qqClient, tgBot } = buildFeature()
      expect(qqClient.on).toHaveBeenCalledWith('message', expect.any(Function))
      expect(qqClient.on).toHaveBeenCalledWith('poke', expect.any(Function))
      expect(qqClient.on).toHaveBeenCalledWith(
        'friend.increase',
        expect.any(Function),
      )
      expect(qqClient.on).toHaveBeenCalledWith(
        'friend.decrease',
        expect.any(Function),
      )
      expect(qqClient.on).toHaveBeenCalledWith(
        'group.increase',
        expect.any(Function),
      )
      expect(qqClient.on).toHaveBeenCalledWith(
        'group.decrease',
        expect.any(Function),
      )
      expect(qqClient.on).toHaveBeenCalledWith(
        'input.status',
        expect.any(Function),
      )
      expect(tgBot.addEditedMessageEventHandler).toHaveBeenCalledWith(
        expect.any(Function),
      )
    })

    it('throws when forwardPairs is not a ForwardMap', () => {
      const inst = createInstance({ forwardPairs: [] })
      expect(
        () => new ForwardFeature(inst, createTgBot(), createQqClient()),
      ).toThrow('Forward map is not initialized')
    })

    it('registers mode command when commands feature is provided', () => {
      const commands = { registerCommand: mock() }
      buildFeature(createInstance(), createTgBot(), createQqClient())
      // Without commands, no registration — just a smoke test
    })
  })

  /* ---- QQ → TG forwarding ---- */
  describe('handleQQMessage (QQ→TG)', () => {
    it('skips when work mode is not configured', async () => {
      hasConfiguredWorkMode.mockReturnValue(false)
      const { qqClient } = buildFeature()
      qqClient.emit('message', createQqMessage())
      await waitFor(() => {
        expect(performanceMonitorMocks.recordMessage).not.toHaveBeenCalled()
      })
    })

    it('skips self QQ messages', async () => {
      const { qqClient } = buildFeature()
      qqClient.emit(
        'message',
        createQqMessage({ sender: { id: '88888', name: 'Self' } }),
      )
      await waitFor(() => {
        expect(findPairByQQWithChatType).not.toHaveBeenCalled()
      })
    })

    it('skips QQ messages carrying q2tgSkip loopback marker', async () => {
      const { qqClient } = buildFeature()
      qqClient.emit(
        'message',
        createQqMessage({
          id: 'skip-loopback-1',
          metadata: {
            raw: {
              message: [
                { type: 'mirai', data: JSON.stringify({ q2tgSkip: true }) },
              ],
            },
          },
        }),
      )

      await waitFor(() => {
        expect(findPairByQQWithChatType).not.toHaveBeenCalled()
      })
    })

    it('deduplicates QQ messages with same id', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient, tgBot } = buildFeature()
      tgBot.getChat.mockResolvedValue({
        sendMessage: mock().mockResolvedValue({ id: 501 }),
      })

      const msg = createQqMessage({ id: 'dup-1' })
      qqClient.emit('message', msg)
      qqClient.emit('message', { ...msg })
      await waitFor(() => {
        // findPairByQQWithChatType should be called only once (second is dedup)
        expect(loggerMocks.info).toHaveBeenCalledWith(
          expect.stringContaining('Duplicate'),
        )
      })
    })

    it('does not deduplicate same QQ message id from different chats', async () => {
      findPairByQQWithChatType
        .mockResolvedValueOnce(
          createPair({ qqRoomId: '20002', tgChatId: '-100400' }),
        )
        .mockResolvedValueOnce(
          createPair({ qqRoomId: '30003', tgChatId: '-100500' }),
        )

      const { qqClient, tgBot } = buildFeature()
      tgBot.getChat.mockResolvedValue({
        sendMessage: mock().mockResolvedValue({ id: 501 }),
      })

      qqClient.emit(
        'message',
        createQqMessage({
          id: 'shared-qq-id',
          chat: { id: '20002', type: 'group', name: 'GroupA' },
        }),
      )
      qqClient.emit(
        'message',
        createQqMessage({
          id: 'shared-qq-id',
          chat: { id: '30003', type: 'group', name: 'GroupB' },
        }),
      )

      await waitFor(() => {
        expect(findPairByQQWithChatType).toHaveBeenCalledTimes(2)
      })
      expect(findPairByQQWithChatType).toHaveBeenNthCalledWith(
        2,
        expect.anything(),
        1,
        '30003',
        'group',
      )
    })

    it('skips command messages starting with /', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.emit(
        'message',
        createQqMessage({
          content: [{ type: 'text', data: { text: '/help' } }],
        }),
      )
      await waitFor(() => {
        expect(loggerMocks.debug).toHaveBeenCalledWith(
          expect.objectContaining({ text: '/help' }),
          expect.stringContaining('Skipping command'),
        )
      })
    })

    it('skips when no pair mapping found', async () => {
      findPairByQQWithChatType.mockResolvedValue(undefined)
      const { qqClient } = buildFeature()
      qqClient.emit('message', createQqMessage())
      await waitFor(() => {
        expect(loggerMocks.debug).toHaveBeenCalledWith(
          expect.stringContaining('No TG mapping'),
        )
      })
    })

    it('auto provisions unbound QQ group messages in personal mode', async () => {
      const pair = createPair({ qqChatType: 'group' })
      findPairByQQWithChatType.mockResolvedValue(undefined)
      const { qqClient } = buildFeature(
        createInstance({ workMode: 'personal' }),
      )
      const provisioner = personalPairProvisionerMocks.instances[0]
      provisioner.ensurePairForQQMessage.mockResolvedValueOnce(pair)

      qqClient.emit('message', createQqMessage({ id: 'personal-group-1' }))

      await waitFor(() => {
        expect(provisioner.ensurePairForQQMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            chat: expect.objectContaining({ id: '20002', type: 'group' }),
          }),
          'group',
        )
        expect(performanceMonitorMocks.recordMessage).toHaveBeenCalled()
      })
    })

    it('skips when forward mode QQ→TG is disabled', async () => {
      const pair = createPair({ forwardMode: '01' }) // QQ→TG disabled, TG→QQ enabled
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.emit('message', createQqMessage())
      await waitFor(() => {
        expect(loggerMocks.debug).toHaveBeenCalledWith(
          expect.stringContaining('disabled'),
        )
      })
    })

    it('filters messages by ignoreSenders blocklist', async () => {
      const pair = createPair({ ignoreSenders: '10001,10002' })
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.emit(
        'message',
        createQqMessage({ sender: { id: '10001', name: 'Blocked' } }),
      )
      await waitFor(() => {
        expect(loggerMocks.info).toHaveBeenCalledWith(
          expect.stringContaining('blocklist'),
        )
      })
    })

    it('filters messages by ignoreRegex', async () => {
      const pair = createPair({ ignoreRegex: '^hello' })
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.emit(
        'message',
        createQqMessage({
          content: [{ type: 'text', data: { text: 'hello world' } }],
        }),
      )
      await waitFor(() => {
        expect(loggerMocks.info).toHaveBeenCalledWith(
          expect.stringContaining('matched regex'),
        )
      })
    })

    it('handles invalid ignoreRegex gracefully', async () => {
      const pair = createPair({ ignoreRegex: '[invalid' })
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.emit('message', createQqMessage())
      await waitFor(() => {
        expect(loggerMocks.warn).toHaveBeenCalledWith(
          expect.stringContaining('Invalid ignoreRegex'),
          expect.anything(),
        )
      })
    })

    it('forwards QQ message to TG and records performance', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient, tgBot } = buildFeature()
      const chatMock = { sendMessage: mock().mockResolvedValue({ id: 501 }) }
      tgBot.getChat.mockResolvedValue(chatMock)

      qqClient.emit('message', createQqMessage({ id: 'fwd-1' }))
      await waitFor(() => {
        expect(performanceMonitorMocks.recordMessage).toHaveBeenCalled()
      })
    })

    it('records error on forwarding failure', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient, tgBot } = buildFeature()
      tgBot.getChat.mockRejectedValue(new Error('TG unavailable'))

      qqClient.emit('message', createQqMessage({ id: 'err-1' }))
      await waitFor(() => {
        expect(performanceMonitorMocks.recordError).toHaveBeenCalled()
      })
    })

    it('publishes plugin events for QQ messages', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient, tgBot } = buildFeature()
      tgBot.getChat.mockResolvedValue({
        sendMessage: mock().mockResolvedValue({ id: 502 }),
      })

      qqClient.emit('message', createQqMessage({ id: 'plugin-1' }))
      await waitFor(() => {
        expect(eventPublisherMocks.publishMessage).toHaveBeenCalled()
        const call = eventPublisherMocks.publishMessage.mock.calls[0][0]
        expect(call.platform).toBe('qq')
        expect(call.eventId).toBe('qq:plugin-1')
      })
    })
  })

  /* ---- TG → QQ forwarding ---- */
  describe('handleTgMessage (TG→QQ)', () => {
    function getTgHandler(tgBot: any): Function {
      return tgBot.addNewMessageEventHandler.mock.calls[0][0]
    }

    function getEditedTgHandler(tgBot: any): Function {
      return tgBot.addEditedMessageEventHandler.mock.calls[0][0]
    }

    it('skips when work mode is not configured', async () => {
      hasConfiguredWorkMode.mockReturnValue(false)
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)
      await handler(createTgMessage())
      expect(findPairByTGWithChatType).not.toHaveBeenCalled()
    })

    it('skips when no pair mapping found for TG chat', async () => {
      findPairByTGWithChatType.mockResolvedValue(undefined)
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)
      await handler(createTgMessage())
      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.stringContaining('No QQ mapping'),
      )
    })

    it('skips command messages starting with /', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)
      await handler(createTgMessage({ text: '/help args' }))
      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.objectContaining({ text: '/help args' }),
        expect.stringContaining('Skipping command'),
      )
    })

    it('skips when forward mode TG→QQ is disabled', async () => {
      const pair = createPair({ forwardMode: '10' }) // QQ→TG enabled, TG→QQ disabled
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)
      await handler(createTgMessage())
      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.stringContaining('TG->QQ disabled'),
      )
    })

    it('publishes plugin and gateway events for TG messages', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)
      await handler(createTgMessage())
      expect(eventPublisherMocks.publishMessage).toHaveBeenCalled()
      expect(eventPublisherMocks.publishMessageCreated).toHaveBeenCalled()
    })

    it('recalls mapped QQ message before reposting edited TG messages', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot, qqClient } = buildFeature()
      const mapper = mapperMocks.instances[0]
      mapper.findQqSource.mockResolvedValueOnce({ seq: 4321 })

      const handler = getEditedTgHandler(tgBot)
      await handler(createTgMessage({ id: 1001, text: 'edited' }))

      expect(qqClient.recallMessage).toHaveBeenCalledWith('4321')
      expect(db.update).toHaveBeenCalledWith(schema.message)
    })

    it('treats edited /rm as recall command without reposting to QQ', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot, qqClient } = buildFeature()
      const mapper = mapperMocks.instances[0]
      mapper.findQqSource.mockResolvedValueOnce({ seq: 4321 })
      const deleteMessages = mock().mockResolvedValue(undefined)
      tgBot.getChat.mockResolvedValueOnce({ deleteMessages })

      const handler = getEditedTgHandler(tgBot)
      await handler(createTgMessage({ id: 1001, text: '/rm@bot' }))

      expect(qqClient.recallMessage).toHaveBeenCalledWith('4321')
      expect(deleteMessages).toHaveBeenCalledWith([1001])
      expect(
        telegramMessageHandlerMocks.instances[0].handleTGMessage,
      ).not.toHaveBeenCalled()
    })
  })

  /* ---- poke event ---- */
  describe('handlePokeEvent', () => {
    it('skips when work mode not configured', async () => {
      hasConfiguredWorkMode.mockReturnValue(false)
      const { qqClient } = buildFeature()
      qqClient.emit('poke', '20002', '10001', '10002')
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })

    it('skips when no pair for the group', async () => {
      findPairByQQWithChatType.mockResolvedValue(undefined)
      const { qqClient } = buildFeature()
      qqClient.emit('poke', '20002', '10001', '10002')
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })

    it('skips when forward mode QQ→TG is disabled', async () => {
      const pair = createPair({ forwardMode: '01' })
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.emit('poke', '20002', '10001', '10002')
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })

    it('forwards poke event with member names', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.emit('poke', '20002', '10001', '10002')
      await waitFor(() => {
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          BigInt('-100400'),
          expect.stringContaining('戳了戳'),
          undefined,
        )
      })
    })

    it('shows self-poke text when operator equals target', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.emit('poke', '20002', '10001', '10001')
      await waitFor(() => {
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          BigInt('-100400'),
          expect.stringContaining('poked themselves'),
          undefined,
        )
      })
    })
  })

  /* ---- friend increase ---- */
  describe('handleFriendIncrease', () => {
    it('notifies owner in personal mode', async () => {
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('friend.increase', { id: '55555', name: 'NewFriend' })
      await waitFor(() => {
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          'owner-tg-123',
          expect.stringContaining('新 QQ 好友'),
        )
      })
    })

    it('skips in non-personal mode', async () => {
      const inst = createInstance({ workMode: 'group' })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('friend.increase', { id: '55555' })
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })

    it('skips when no owner is set', async () => {
      const inst = createInstance({ workMode: 'personal', owner: undefined })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('friend.increase', { id: '55555' })
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })
  })

  /* ---- group increase ---- */
  describe('handleGroupIncrease', () => {
    it('notifies owner when bot itself joins a new group', async () => {
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('group.increase', '30003', { id: '88888' }) // self uin
      await waitFor(() => {
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          'owner-tg-123',
          expect.stringContaining('新 QQ 群'),
        )
      })
    })

    it('skips when a non-self member joins', async () => {
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('group.increase', '30003', { id: '99999' })
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })

    it('skips in non-personal mode', async () => {
      const inst = createInstance({ workMode: 'group' })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('group.increase', '30003', { id: '88888' })
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })
  })

  describe('personal lifecycle cleanup', () => {
    it('removes personal friend binding when the QQ friend is deleted', async () => {
      const pair = createPair({
        qqChatType: 'private',
        qqRoomId: BigInt(55555),
        tgChatId: BigInt(-100555),
      })
      findPairByQQWithChatType.mockResolvedValue(pair)
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient, instance } = buildFeature(inst)

      qqClient.emit('friend.decrease', '55555')

      await waitFor(() => {
        expect(instance.forwardPairs.remove).toHaveBeenCalledWith({
          type: 'private',
          id: '55555',
        })
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          'owner-tg-123',
          expect.stringContaining('好友 55555 已删除'),
        )
      })
    })

    it('removes personal group binding only when the bot itself leaves', async () => {
      const pair = createPair({
        qqChatType: 'group',
        qqRoomId: BigInt(30003),
        tgChatId: BigInt(-10030003),
      })
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient, instance } = buildFeature(inst)

      qqClient.emit('group.decrease', '30003', '99999')
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(instance.forwardPairs.remove).not.toHaveBeenCalled()

      findPairByQQWithChatType.mockResolvedValueOnce(pair)
      qqClient.emit('group.decrease', '30003', '88888')

      await waitFor(() => {
        expect(instance.forwardPairs.remove).toHaveBeenCalledWith({
          type: 'group',
          id: '30003',
        })
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          'owner-tg-123',
          expect.stringContaining('QQ 群 30003 已退出'),
        )
      })
    })

    it('skips friend decrease when pair is not found', async () => {
      findPairByQQWithChatType.mockReset()
      findPairByQQWithChatType.mockResolvedValue(undefined)
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient, instance } = buildFeature(inst)

      qqClient.emit('friend.decrease', '55555')
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(instance.forwardPairs.remove).not.toHaveBeenCalled()
    })

    it('handles friend decrease error gracefully', async () => {
      findPairByQQWithChatType.mockReset()
      const pair = createPair({
        qqChatType: 'private',
        qqRoomId: BigInt(55555),
        tgChatId: BigInt(-100555),
      })
      findPairByQQWithChatType.mockResolvedValue(pair)
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient, instance } = buildFeature(inst)

      instance.forwardPairs.remove = mock().mockRejectedValue(
        new Error('DB error'),
      )

      qqClient.emit('friend.decrease', '55555')
      await waitFor(() => {
        expect(loggerMocks.error).toHaveBeenCalledWith(
          'Failed to handle friend decrease:',
          expect.any(Error),
        )
      })
    })

    it('skips group decrease when pair is not found', async () => {
      findPairByQQWithChatType.mockReset()
      findPairByQQWithChatType.mockResolvedValue(undefined)
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient, instance } = buildFeature(inst)

      qqClient.emit('group.decrease', '30003', '88888')
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(instance.forwardPairs.remove).not.toHaveBeenCalled()
    })

    it('handles group decrease error gracefully', async () => {
      findPairByQQWithChatType.mockReset()
      const pair = createPair({
        qqChatType: 'group',
        qqRoomId: BigInt(30003),
        tgChatId: BigInt(-10030003),
      })
      findPairByQQWithChatType.mockResolvedValue(pair)
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient, instance } = buildFeature(inst)

      instance.forwardPairs.remove = mock().mockRejectedValue(
        new Error('DB error'),
      )

      qqClient.emit('group.decrease', '30003', '88888')
      await waitFor(() => {
        expect(loggerMocks.error).toHaveBeenCalledWith(
          'Failed to handle group decrease:',
          expect.any(Error),
        )
      })
    })
  })

  describe('handleInputStatus', () => {
    it('forwards QQ typing status to the mapped Telegram chat', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const tgChat = { setTyping: mock().mockResolvedValue(undefined) }
      const { qqClient, tgBot } = buildFeature()
      tgBot.getChat.mockResolvedValue(tgChat)

      qqClient.emit('input.status', {
        chatId: '20002',
        chatType: 'group',
        typing: true,
      })

      await waitFor(() => {
        expect(tgChat.setTyping).toHaveBeenCalledWith('typing')
      })

      qqClient.emit('input.status', {
        chatId: '20002',
        chatType: 'group',
        typing: false,
      })

      await waitFor(() => {
        expect(tgChat.setTyping).toHaveBeenCalledWith('cancel')
      })
    })

    it('skips when work mode is not configured', async () => {
      hasConfiguredWorkMode.mockReturnValue(false)
      const { qqClient } = buildFeature()
      qqClient.emit('input.status', {
        chatId: '20002',
        chatType: 'private',
        typing: true,
      })
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(findPairByQQWithChatType).not.toHaveBeenCalled()
    })

    it('skips when pair is not found', async () => {
      findPairByQQWithChatType.mockResolvedValue(undefined)
      const { qqClient, tgBot } = buildFeature()
      qqClient.emit('input.status', {
        chatId: '20002',
        chatType: 'private',
        typing: true,
      })
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(tgBot.getChat).not.toHaveBeenCalled()
    })

    it('skips when QQ to TG forward is disabled', async () => {
      const pair = createPair({ forwardMode: '01' })
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient, tgBot } = buildFeature()
      qqClient.emit('input.status', {
        chatId: '20002',
        chatType: 'private',
        typing: true,
      })
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(tgBot.getChat).not.toHaveBeenCalled()
    })

    it('handles error gracefully when getChat fails', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient, tgBot } = buildFeature()
      tgBot.getChat.mockRejectedValue(new Error('Network error'))

      qqClient.emit('input.status', {
        chatId: '20002',
        chatType: 'group',
        typing: true,
      })

      await waitFor(() => {
        expect(loggerMocks.debug).toHaveBeenCalledWith(
          expect.any(Error),
          expect.stringContaining('Failed to forward QQ input status to TG'),
        )
      })
    })
  })

  /* ---- renderContent ---- */
  describe('renderContent', () => {
    it('renders various content types', () => {
      const { feature } = buildFeature()
      const render = (feature as any).renderContent.bind(feature)

      expect(render({ type: 'text', data: { text: 'hello\\nworld' } })).toBe(
        'hello\nworld',
      )
      expect(render({ type: 'image', data: {} })).toBe('[图片]')
      expect(render({ type: 'video', data: {} })).toBe('[视频]')
      expect(render({ type: 'audio', data: {} })).toBe('[语音]')
      expect(render({ type: 'file', data: { filename: 'test.pdf' } })).toBe(
        '[文件:test.pdf]',
      )
      expect(render({ type: 'file', data: {} })).toBe('[文件:文件]')
      expect(render({ type: 'at', data: { userName: 'Alice' } })).toBe('@Alice')
      expect(render({ type: 'at', data: { userId: '123' } })).toBe('@123')
      expect(render({ type: 'face', data: { text: '😊' } })).toBe('😊')
      expect(render({ type: 'face', data: {} })).toBe('[表情]')
      expect(
        render({ type: 'reply', data: { messageId: '42', text: 'ref' } }),
      ).toBe('(回复 42:ref)')
      expect(render({ type: 'reply', data: { messageId: '42' } })).toBe(
        '(回复 42)',
      )
      expect(render({ type: 'forward', data: { messages: [1, 2, 3] } })).toBe(
        '[转发消息x3]',
      )
      expect(
        render({
          type: 'location',
          data: { title: 'Home', latitude: 30.5, longitude: 120.1 },
        }),
      ).toBe('[位置:Home 30.5,120.1]')
      expect(render({ type: 'unknown', data: {} })).toBe('[unknown]')
    })
  })

  /* ---- getForwardMode / getNicknameMode ---- */
  describe('mode helpers', () => {
    it('uses pair forwardMode when set, otherwise env default', () => {
      const { feature } = buildFeature()
      const getMode = (feature as any).getForwardMode.bind(feature)
      expect(getMode(createPair({ forwardMode: '01' }))).toBe('01')
      expect(getMode(createPair({ forwardMode: null }))).toBe('11') // env default
    })

    it('uses personal mode default for nicknameMode when unset', () => {
      const inst = createInstance({ workMode: 'personal' })
      const { feature } = buildFeature(inst)
      const getMode = (feature as any).getNicknameMode.bind(feature)
      expect(getMode(createPair({ nicknameMode: null }))).toBe('10')
      expect(getMode(createPair({ nicknameMode: '01' }))).toBe('01')
    })
  })

  /* ---- isSelfQQMessage ---- */
  describe('isSelfQQMessage', () => {
    it('identifies self messages by uin match', () => {
      const { feature } = buildFeature()
      const isSelf = (feature as any).isSelfQQMessage.bind(feature)
      expect(
        isSelf(createQqMessage({ sender: { id: '88888', name: 'Bot' } })),
      ).toBe(true)
      expect(
        isSelf(createQqMessage({ sender: { id: '99999', name: 'Other' } })),
      ).toBe(false)
      expect(isSelf(createQqMessage({ sender: { id: '', name: '' } }))).toBe(
        false,
      )
    })
  })

  /* ---- extractFloodWaitSeconds ---- */
  describe('extractFloodWaitSeconds', () => {
    it('extracts seconds from FLOOD_WAIT error messages', () => {
      const { feature } = buildFeature()
      const extract = (feature as any).extractFloodWaitSeconds.bind(feature)
      expect(extract(new Error('FLOOD_WAIT_30'))).toBe(30)
      expect(extract(new Error('A wait of 15 seconds'))).toBe(15)
      expect(extract(new Error('Some other error'))).toBeNull()
      expect(extract(null)).toBeNull()
    })
  })

  /* ---- toPluginSegments ---- */
  describe('toPluginSegments', () => {
    it('converts various content types to plugin segments', () => {
      const { feature } = buildFeature()
      const convert = (feature as any).toPluginSegments.bind(feature)

      const result = convert(
        [
          { type: 'text', data: { text: 'hi' } },
          { type: 'at', data: { userId: '123', userName: 'Alice' } },
          { type: 'reply', data: { messageId: '42' } },
          { type: 'image', data: { url: 'https://img.test/a.jpg' } },
          { type: 'video', data: { file: '/tmp/v.mp4' } },
          { type: 'audio', data: { url: 'https://audio.test/a.mp3' } },
          {
            type: 'file',
            data: { url: 'https://f.test/f.zip', filename: 'f.zip' },
          },
          {
            type: 'forward',
            data: {
              messages: [
                {
                  sender: { id: '1', name: 'A' },
                  content: [{ type: 'text', data: { text: 'nested' } }],
                },
              ],
            },
          },
          { type: 'custom', data: { foo: 'bar' } },
          null,
        ],
        'qq',
      )

      expect(result).toHaveLength(9) // null is skipped
      expect(result[0]).toEqual({ type: 'text', data: { text: 'hi' } })
      expect(result[1].type).toBe('at')
      expect(result[1].data.userName).toBe('Alice')
      expect(result[2]).toEqual({ type: 'reply', data: { messageId: '42' } })
      expect(result[3].type).toBe('image')
      expect(result[4].type).toBe('video')
      expect(result[5].type).toBe('audio')
      expect(result[6].type).toBe('file')
      expect(result[6].data.name).toBe('f.zip')
      expect(result[7].type).toBe('forward')
      expect(result[7].data.messages).toHaveLength(1)
      expect(result[8]).toEqual({
        type: 'raw',
        data: {
          platform: 'qq',
          content: { type: 'custom', data: { foo: 'bar' } },
        },
      })
    })
  })

  /* ---- contentToText ---- */
  describe('contentToText', () => {
    it('converts string content directly', () => {
      const { feature } = buildFeature()
      const toText = (feature as any).contentToText.bind(feature)
      expect(toText('plain text')).toBe('plain text')
    })

    it('converts array of segments to text', () => {
      const { feature } = buildFeature()
      const toText = (feature as any).contentToText.bind(feature)
      expect(
        toText([
          { type: 'text', data: { text: 'hello ' } },
          { type: 'at', data: { userName: 'Bob' } },
          'raw string',
          null,
        ]),
      ).toBe('hello @Bobraw string')
    })

    it('handles non-array non-string content', () => {
      const { feature } = buildFeature()
      const toText = (feature as any).contentToText.bind(feature)
      expect(toText(undefined)).toBe('')
      expect(toText(42)).toBe('42')
    })
  })

  /* ---- destroy ---- */
  describe('destroy', () => {
    it('removes all listeners and stops services', () => {
      const { feature, qqClient, tgBot } = buildFeature()
      feature.destroy()
      expect(qqClient.off).toHaveBeenCalledWith('message', expect.any(Function))
      expect(qqClient.off).toHaveBeenCalledWith('poke', expect.any(Function))
      expect(qqClient.off).toHaveBeenCalledWith(
        'friend.increase',
        expect.any(Function),
      )
      expect(qqClient.off).toHaveBeenCalledWith(
        'friend.decrease',
        expect.any(Function),
      )
      expect(qqClient.off).toHaveBeenCalledWith(
        'group.increase',
        expect.any(Function),
      )
      expect(qqClient.off).toHaveBeenCalledWith(
        'group.decrease',
        expect.any(Function),
      )
      expect(qqClient.off).toHaveBeenCalledWith(
        'input.status',
        expect.any(Function),
      )
      expect(tgBot.removeNewMessageEventHandler).toHaveBeenCalled()
      expect(tgBot.removeEditedMessageEventHandler).toHaveBeenCalled()
    })
  })

  /* ---- sleep / getMinSendIntervalMs ---- */
  describe('internal utilities', () => {
    it('sleep resolves immediately for ms <= 0', async () => {
      const { feature } = buildFeature()
      const sleep = (feature as any).sleep.bind(feature)
      await expect(sleep(0)).resolves.toBeUndefined()
      await expect(sleep(-1)).resolves.toBeUndefined()
    })

    it('getMinSendIntervalMs returns 0 in test environment', () => {
      const { feature } = buildFeature()
      const getInterval = (feature as any).getMinSendIntervalMs.bind(feature)
      expect(getInterval()).toBe(0)
    })
  })

  /* ---- handleModeCommand ---- */
  describe('handleModeCommand', () => {
    function buildModeCommandMsg(overrides: Record<string, unknown> = {}) {
      return {
        id: 'mode-msg-1',
        platform: 'telegram',
        chat: { id: '-100400', type: 'group' },
        sender: { id: '100', name: 'Admin' },
        content: [{ type: 'text', data: { text: '/mode nickname 10' } }],
        timestamp: Date.now(),
        metadata: { raw: {} },
        ...overrides,
      } as any
    }

    it('rejects non-admin users', async () => {
      MessageUtils.isAdmin.mockReturnValue(false)
      const { feature } = buildFeature()
      const handleMode = (feature as any).handleModeCommand.bind(feature)
      await handleMode(buildModeCommandMsg(), ['nickname', '10'])
      expect(MessageUtils.replyTG).toHaveBeenCalledWith(
        expect.anything(),
        '-100400',
        expect.stringContaining('没有权限'),
        undefined,
      )
    })

    it('shows usage when args are missing', async () => {
      const { feature } = buildFeature()
      const handleMode = (feature as any).handleModeCommand.bind(feature)
      await handleMode(buildModeCommandMsg(), [])
      expect(MessageUtils.replyTG).toHaveBeenCalledWith(
        expect.anything(),
        '-100400',
        expect.stringContaining('用法'),
        undefined,
      )
    })

    it('shows usage when value format is invalid', async () => {
      const { feature } = buildFeature()
      const handleMode = (feature as any).handleModeCommand.bind(feature)
      await handleMode(buildModeCommandMsg(), ['nickname', '99'])
      expect(MessageUtils.replyTG).toHaveBeenCalledWith(
        expect.anything(),
        '-100400',
        expect.stringContaining('用法'),
        undefined,
      )
    })

    it('reports error when pair not found', async () => {
      const inst = createInstance()
      inst.forwardPairs.findByTG = mock().mockReturnValue(undefined)
      const { feature } = buildFeature(inst)
      const handleMode = (feature as any).handleModeCommand.bind(feature)
      await handleMode(buildModeCommandMsg(), ['nickname', '10'])
      expect(MessageUtils.replyTG).toHaveBeenCalledWith(
        expect.anything(),
        '-100400',
        expect.stringContaining('未找到'),
        undefined,
      )
    })

    it('updates nickname mode successfully', async () => {
      const pair = createPair({ forwardMode: '11', nicknameMode: '11' })
      const inst = createInstance()
      inst.forwardPairs.findByTG = mock().mockReturnValue(pair)
      const { feature } = buildFeature(inst)
      const handleMode = (feature as any).handleModeCommand.bind(feature)
      await handleMode(buildModeCommandMsg(), ['nickname', '10'])
      expect(pair.nicknameMode).toBe('10')
      expect(MessageUtils.replyTG).toHaveBeenCalledWith(
        expect.anything(),
        '-100400',
        expect.stringContaining('昵称显示模式已更新为: 10'),
        undefined,
      )
    })

    it('updates forward mode successfully', async () => {
      const pair = createPair({ forwardMode: '11', nicknameMode: '11' })
      const inst = createInstance()
      inst.forwardPairs.findByTG = mock().mockReturnValue(pair)
      const { feature } = buildFeature(inst)
      const handleMode = (feature as any).handleModeCommand.bind(feature)
      await handleMode(buildModeCommandMsg(), ['forward', '01'])
      expect(pair.forwardMode).toBe('01')
      expect(MessageUtils.replyTG).toHaveBeenCalledWith(
        expect.anything(),
        '-100400',
        expect.stringContaining('转发模式已更新为: 01'),
        undefined,
      )
    })

    it('rejects unknown mode type', async () => {
      const pair = createPair()
      const inst = createInstance()
      inst.forwardPairs.findByTG = mock().mockReturnValue(pair)
      const { feature } = buildFeature(inst)
      const handleMode = (feature as any).handleModeCommand.bind(feature)
      await handleMode(buildModeCommandMsg(), ['unknown', '10'])
      expect(MessageUtils.replyTG).toHaveBeenCalledWith(
        expect.anything(),
        '-100400',
        expect.stringContaining('未知模式类型'),
        undefined,
      )
    })

    it('handles db update error', async () => {
      const pair = createPair({ forwardMode: '11' })
      const inst = createInstance()
      inst.forwardPairs.findByTG = mock().mockReturnValue(pair)
      const { feature } = buildFeature(inst)
      // Make db.update().set().where() throw
      const { db: dbMock } = await import('@napgram/db-kit')
      ;(dbMock.update as any).mockReturnValue({
        set: mock().mockReturnValue({
          where: mock().mockRejectedValue(new Error('DB error')),
        }),
      })
      const handleMode = (feature as any).handleModeCommand.bind(feature)
      await handleMode(buildModeCommandMsg(), ['nickname', '10'])
      expect(MessageUtils.replyTG).toHaveBeenCalledWith(
        expect.anything(),
        '-100400',
        expect.stringContaining('更新失败'),
        undefined,
      )
    })
  })

  /* ---- executeTelegramSendWithRetry ---- */
  describe('executeTelegramSendWithRetry', () => {
    it('retries on FLOOD_WAIT errors', async () => {
      const { feature } = buildFeature()
      // Mock sleep to avoid real delays
      const sleepSpy = spyOn(feature as any, 'sleep').mockResolvedValue(
        undefined,
      )
      const exec = (feature as any).executeTelegramSendWithRetry.bind(feature)
      let callCount = 0
      const task = mock().mockImplementation(async () => {
        callCount++
        if (callCount < 3) throw new Error('FLOOD_WAIT_5')
        return 'ok'
      })
      const result = await exec(task)
      expect(result).toBe('ok')
      expect(task).toHaveBeenCalledTimes(3)
      expect(sleepSpy).toHaveBeenCalled()
      sleepSpy.mockRestore()
    })

    it('throws after max attempts on FLOOD_WAIT', async () => {
      const { feature } = buildFeature()
      spyOn(feature as any, 'sleep').mockResolvedValue(undefined)
      const exec = (feature as any).executeTelegramSendWithRetry.bind(feature)
      const task = mock().mockRejectedValue(new Error('FLOOD_WAIT_30'))
      await expect(exec(task)).rejects.toThrow('FLOOD_WAIT_30')
      expect(task).toHaveBeenCalledTimes(3)
    })

    it('throws immediately on non-FLOOD errors', async () => {
      const { feature } = buildFeature()
      const exec = (feature as any).executeTelegramSendWithRetry.bind(feature)
      const task = mock().mockRejectedValue(new Error('Network error'))
      await expect(exec(task)).rejects.toThrow('Network error')
      expect(task).toHaveBeenCalledTimes(1)
    })
  })

  /* ---- handleFriendIncrease error path ---- */
  describe('handleFriendIncrease errors', () => {
    it('handles error when notifying owner fails', async () => {
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient } = buildFeature(inst)
      MessageUtils.replyTG.mockRejectedValueOnce(new Error('TG down'))
      qqClient.emit('friend.increase', { id: '55555', name: 'NewFriend' })
      await waitFor(() => {
        expect(loggerMocks.error).toHaveBeenCalledWith(
          expect.stringContaining('Failed to notify friend increase'),
          expect.anything(),
        )
      })
    })
  })

  /* ---- handleGroupIncrease error paths ---- */
  describe('handleGroupIncrease edge cases', () => {
    it('skips when work mode is not configured', async () => {
      hasConfiguredWorkMode.mockReturnValue(false)
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('group.increase', '30003', { id: '88888' })
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })

    it('skips when no owner is set', async () => {
      const inst = createInstance({ workMode: 'personal', owner: undefined })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('group.increase', '30003', { id: '88888' })
      await waitFor(() => {
        expect(MessageUtils.replyTG).not.toHaveBeenCalled()
      })
    })

    it('handles error when notifying owner fails', async () => {
      const inst = createInstance({ workMode: 'personal' })
      const { qqClient } = buildFeature(inst)
      MessageUtils.replyTG.mockRejectedValueOnce(new Error('TG down'))
      qqClient.emit('group.increase', '30003', { id: '88888' })
      await waitFor(() => {
        expect(loggerMocks.error).toHaveBeenCalledWith(
          expect.stringContaining('Failed to notify group increase'),
          expect.anything(),
        )
      })
    })

    it('uses getPersonalModeDiagnostics when workMode is not direct property', async () => {
      const inst = createInstance({
        workMode: undefined,
        getPersonalModeDiagnostics: mock().mockReturnValue({
          workMode: 'personal',
        }),
      })
      const { qqClient } = buildFeature(inst)
      qqClient.emit('group.increase', '30003', { id: '88888' })
      await waitFor(() => {
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          'owner-tg-123',
          expect.stringContaining('新 QQ 群'),
        )
      })
    })
  })

  /* ---- handleTgMessage error paths ---- */
  describe('handleTgMessage edge cases', () => {
    function getTgHandler(tgBot: any): Function {
      return tgBot.addNewMessageEventHandler.mock.calls[0][0]
    }

    it('handles messageConverter.fromTelegram throwing', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const messageConverter = (await import('@napgram/message-kit'))
        .messageConverter as any
      messageConverter.fromTelegram.mockImplementationOnce(() => {
        throw new Error('convert error')
      })
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)
      // Should not throw, just logs debug
      await handler(createTgMessage())
      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('Failed to convert'),
      )
    })

    it('handles publishMessageCreated throwing', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      eventPublisherMocks.publishMessageCreated.mockRejectedValueOnce(
        new Error('publish error'),
      )
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)
      await handler(createTgMessage())
      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('publishMessageCreated (TG) failed'),
      )
    })
  })

  /* ---- remaining paths ---- */
  describe('remaining paths', () => {
    function getTgHandler(bot: any): Function {
      return bot.addNewMessageEventHandler.mock.calls[0][0]
    }
    function getEditedTgHandler(bot: any): Function {
      return bot.addEditedMessageEventHandler.mock.calls[0][0]
    }

    it('registers the mode command when a commands feature is provided', () => {
      const commands = { registerCommand: mock() }
      new ForwardFeature(
        createInstance(),
        createTgBot(),
        createQqClient(),
        undefined,
        commands,
      )
      expect(commands.registerCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'mode',
          aliases: ['模式'],
          adminOnly: true,
        }),
      )
    })

    it('ignores bot-authored TG messages before any mapping work', async () => {
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)
      const msg = createTgMessage({
        sender: { id: 55, isBot: true, displayName: 'Bot' },
      })
      await handler(msg)
      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.stringContaining('Ignored self/bot TG message'),
      )
    })

    it('edited /rm with no QQ mapping only deletes the command message', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      const handler = getEditedTgHandler(tgBot)

      await handler(createTgMessage({ text: '/rm' }))

      const chat = await tgBot.getChat(-100400)
      expect(chat.deleteMessages).toHaveBeenCalledWith([1001])
      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.stringContaining('has no QQ mapping to recall'),
      )
    })

    it('edited /rm tolerates a failing QQ recall', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot, qqClient } = buildFeature()
      mapperMocks.instances[0].findQqSource.mockResolvedValue({ seq: '55' })
      qqClient.recallMessage.mockRejectedValue(new Error('recall boom'))
      const handler = getEditedTgHandler(tgBot)

      await handler(createTgMessage({ text: '/rm' }))

      expect(loggerMocks.warn).toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('failed to recall old QQ message'),
      )
    })

    it('edited /rm tolerates a failing command-message deletion', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      tgBot.getChat.mockRejectedValue(new Error('chat boom'))
      const handler = getEditedTgHandler(tgBot)

      await handler(createTgMessage({ text: '/rm' }))

      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('failed to delete edited /rm command'),
      )
    })

    it('skips command-message deletion when the message id is not normalizable', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      const handler = getEditedTgHandler(tgBot)

      await handler(createTgMessage({ text: '/rm', id: 0 }))

      const chat = await tgBot.getChat(-100400)
      expect(chat.deleteMessages).not.toHaveBeenCalled()
    })

    it('sends plugin messages through the telegram sender with a synthetic pair', async () => {
      const { feature } = buildFeature()
      const chat = { sendMessage: mock() }
      const msg = createQqMessage({ id: 'plugin-send-1' })

      const result = await (feature as any).sendPluginMessageToTelegram(
        chat,
        msg,
        { threadId: 7, replyToMsgId: 9 },
      )

      expect(result).toEqual({ id: 999 })
    })

    it('exposes working reply/send/recall callbacks on published TG events', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      const handler = getTgHandler(tgBot)

      await handler(createTgMessage({ id: 1001, text: 'hello tg' }))
      await waitFor(() => {
        expect(eventPublisherMocks.publishMessage).toHaveBeenCalledWith(
          expect.objectContaining({ platform: 'tg' }),
        )
      })
      const event = eventPublisherMocks.publishMessage.mock.calls.find(
        (c: any[]) => c[0].platform === 'tg',
      )[0]

      const stringReply = await event.reply('plain text')
      expect(stringReply.messageId).toContain('tg:')

      const arrayReply = await event.reply([
        { type: 'text', data: { text: 'segment text' } },
      ])
      expect(arrayReply.messageId).toContain('tg:')

      const sent = await event.send('broadcast')
      expect(sent.messageId).toContain('tg:')

      await event.recall()
      const chat = await tgBot.getChat(-100400)
      expect(chat.deleteMessages).toHaveBeenCalledWith([1001])
    })

    it('skips the TG recall callback when the message id is not normalizable', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      await getTgHandler(tgBot)(createTgMessage({ id: 0, text: 'no id' }))
      await waitFor(() => {
        expect(eventPublisherMocks.publishMessage).toHaveBeenCalledWith(
          expect.objectContaining({ eventId: 'tg:0' }),
        )
      })
      const event = eventPublisherMocks.publishMessage.mock.calls.find(
        (c: any[]) => c[0].eventId === 'tg:0',
      )[0]

      await event.recall()
      const chat = await tgBot.getChat(-100400)
      expect(chat.deleteMessages).not.toHaveBeenCalled()
    })

    it('keeps forwarding working when the TG plugin event publish throws', async () => {
      const pair = createPair()
      findPairByTGWithChatType.mockResolvedValue(pair)
      const { tgBot } = buildFeature()
      eventPublisherMocks.publishMessage.mockImplementationOnce(() => {
        throw new Error('publish boom')
      })

      await getTgHandler(tgBot)(createTgMessage({ id: 2001, text: 'boom' }))

      expect(loggerMocks.debug).toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('publishMessage (TG) failed'),
      )
    })

    it('expires processed QQ message keys from the dedup cache', async () => {
      const originalSetTimeout = globalThis.setTimeout
      ;(globalThis as any).setTimeout = ((fn: any, _ms?: any, ...rest: any[]) =>
        originalSetTimeout(fn, 5, ...rest)) as any
      const { feature, qqClient } = buildFeature()
      try {
        qqClient.emit('message', createQqMessage({ id: 'dedup-exp-1' }))
        await new Promise((resolve) => originalSetTimeout(resolve, 40))
        const key = ['1', 'qq', 'group', '20002', 'dedup-exp-1'].join(':')
        expect((feature as any).processedMsgIds.has(key)).toBe(false)
      } finally {
        ;(globalThis as any).setTimeout = originalSetTimeout
      }
    })

    it('maps private and other QQ chat types onto plugin channel types', async () => {
      findPairByQQWithChatType.mockResolvedValue(createPair())
      const { qqClient } = buildFeature()

      qqClient.emit(
        'message',
        createQqMessage({
          id: 'chan-priv-1',
          chat: { id: '20002', type: 'private', name: 'p' } as any,
        }),
      )
      await waitFor(() => {
        expect(eventPublisherMocks.publishMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            eventId: 'qq:chan-priv-1',
            channelType: 'private',
          }),
        )
      })

      qqClient.emit(
        'message',
        createQqMessage({
          id: 'chan-other-1',
          chat: { id: '20002', type: 'discuss', name: 'd' } as any,
        }),
      )
      await waitFor(() => {
        expect(eventPublisherMocks.publishMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            eventId: 'qq:chan-other-1',
            channelType: 'channel',
          }),
        )
      })
    })

    it('exposes working reply/send/recall callbacks on published QQ events', async () => {
      findPairByQQWithChatType.mockResolvedValue(createPair())
      const { qqClient } = buildFeature()

      qqClient.emit('message', createQqMessage({ id: 'cb-1' }))
      await waitFor(() => {
        expect(eventPublisherMocks.publishMessage).toHaveBeenCalledWith(
          expect.objectContaining({ eventId: 'qq:cb-1' }),
        )
      })
      const event = eventPublisherMocks.publishMessage.mock.calls.find(
        (c: any[]) => c[0].eventId === 'qq:cb-1',
      )[0]

      const stringReply = await event.reply('plain')
      expect(stringReply.messageId).toBe('qq:qq-sent-1')

      const arrayReply = await event.reply([
        { type: 'text', data: { text: 'hi ' } },
        { type: 'at', data: { userName: 'you' } },
      ])
      expect(arrayReply.messageId).toBe('qq:qq-sent-1')

      const sent = await event.send([
        { type: 'text', data: { text: 'broadcast' } },
      ])
      expect(sent.messageId).toBe('qq:qq-sent-1')

      await event.recall()
      expect(qqClient.recallMessage).toHaveBeenCalledWith('cb-1')
    })

    it('keeps forwarding working when the QQ plugin event publish throws', async () => {
      findPairByQQWithChatType.mockResolvedValue(createPair())
      const { qqClient } = buildFeature()
      eventPublisherMocks.publishMessage.mockImplementationOnce(() => {
        throw new Error('publish boom')
      })

      qqClient.emit('message', createQqMessage({ id: 'cb-boom-1' }))

      await waitFor(() => {
        expect(loggerMocks.debug).toHaveBeenCalledWith(
          expect.anything(),
          expect.stringContaining('publishMessage (QQ) failed'),
        )
      })
    })

    it('keeps forwarding working when the gateway event publish fails', async () => {
      findPairByQQWithChatType.mockResolvedValue(createPair())
      const { qqClient } = buildFeature()
      eventPublisherMocks.publishMessageCreated.mockRejectedValueOnce(
        new Error('gateway boom'),
      )

      qqClient.emit('message', createQqMessage({ id: 'gw-boom-1' }))

      await waitFor(() => {
        expect(loggerMocks.debug).toHaveBeenCalledWith(
          expect.anything(),
          expect.stringContaining('publishMessageCreated (QQ) failed'),
        )
      })
    })

    it('falls back to raw ids and survives poke lookup failures', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { qqClient } = buildFeature()
      qqClient.getGroupMemberInfo.mockRejectedValue(
        new Error('member lookup boom'),
      )

      qqClient.emit('poke', '20002', '10001', '10002')
      await waitFor(() => {
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          expect.anything(),
          expect.stringContaining('👉 User 10001 poked 10002'),
          undefined,
        )
      })

      MessageUtils.replyTG.mockRejectedValueOnce(new Error('tg boom'))
      qqClient.emit('poke', '20002', '10003', '10004')
      await waitFor(() => {
        expect(loggerMocks.error).toHaveBeenCalledWith(
          'Failed to handle poke event:',
          expect.anything(),
        )
      })
    })

    it('ignores friend and group membership events outside personal mode', async () => {
      const { qqClient } = buildFeature()
      qqClient.emit('friend.increase', { id: 'u1', name: 'n' })
      await waitFor(() => {
        expect(findPairByQQWithChatType).not.toHaveBeenCalled()
      })

      const personal = createInstance({ workMode: 'personal' })
      const { qqClient: qq2 } = buildFeature(personal)
      // friend decrease consults the pair map first; no pair -> early return
      qq2.emit('friend.decrease', 'ghost-uin')
      await waitFor(() => {
        expect(findPairByQQWithChatType).toHaveBeenCalledTimes(1)
      })

      // group decrease with a foreign uin returns before any lookup
      qq2.emit('group.decrease', '20002', '99999')
      await waitFor(() => {
        expect(findPairByQQWithChatType).toHaveBeenCalledTimes(1)
      })
    })

    it('removes the personal pair through the db when the map lacks remove()', async () => {
      const inst = createInstance({ workMode: 'personal' })
      delete (inst.forwardPairs as any).remove
      const { qqClient } = buildFeature(inst)
      findPairByQQWithChatType.mockResolvedValue(createPair())

      qqClient.emit('friend.decrease', 'ghost-uin')

      await waitFor(() => {
        expect(inst.forwardPairs.reload).toHaveBeenCalled()
        expect(MessageUtils.replyTG).toHaveBeenCalledWith(
          expect.anything(),
          expect.anything(),
          expect.stringContaining('已删除'),
        )
      })
    })

    it('paces TG sends through the queue and honors the configured interval', async () => {
      const pair = createPair()
      findPairByQQWithChatType.mockResolvedValue(pair)
      const { feature, qqClient } = buildFeature()
      ;(feature as any).telegramSendQueue.nextAvailableAt = Date.now() + 25
      const originalNodeEnv = bunEnv.NODE_ENV
      bunEnv.NODE_ENV = 'development'
      try {
        qqClient.emit('message', createQqMessage({ id: 'paced-1' }))
        await waitFor(() => {
          expect(
            (feature as any).telegramSender.sendToTelegram,
          ).toHaveBeenCalled()
        })
        expect(
          (feature as any).telegramSendQueue.nextAvailableAt,
        ).toBeGreaterThan(Date.now() + 100)
      } finally {
        bunEnv.NODE_ENV = originalNodeEnv
      }
    }, 5000)
  })
})
