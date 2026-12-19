import { getEventPublisher } from '@napgram/plugin-kit'
import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import Instance from '../Instance'

const envMock = (() => ({
  DATA_DIR: '/tmp/napgram',
  CACHE_DIR: '/tmp/napgram/cache',
  TG_BOT_TOKEN: 'token',
  NAPCAT_WS_URL: 'ws://napcat',
  ENABLE_OFFLINE_NOTIFICATION: false,
  OFFLINE_NOTIFICATION_COOLDOWN: 60,
  ADMIN_QQ: 123,
  ADMIN_TG: 456,
}))()

const dbMocks = (() => ({
  query: {
    instance: {
      findFirst: mock(),
    },
    session: {
      findFirst: mock(),
    },
  },
  insert: mock(() => ({
    values: mock(() => ({
      returning: mock().mockResolvedValue([]),
      onConflictDoUpdate: mock(() => ({
        returning: mock().mockResolvedValue([]),
      })),
    })),
  })),
  update: mock(() => ({
    set: mock(() => ({
      where: mock().mockResolvedValue(undefined),
    })),
  })),
}))()

const schemaMocks = (() => ({
  instance: {
    id: 'id',
    owner: 'owner',
    isSetup: 'isSetup',
    workMode: 'workMode',
    botSessionId: 'botSessionId',
    userSessionId: 'userSessionId',
    qqBotId: 'qqBotId',
    flags: 'flags',
  },
  session: {
    id: 'id',
    dcId: 'dcId',
    serverAddress: 'serverAddress',
    authKey: 'authKey',
  },
}))()

const eqMock = (() => mock((left, right) => ({ left, right })))()

const loggerMocks = (() => ({
  trace: mock(),
  debug: mock(),
  info: mock(),
  warn: mock(),
  error: mock(),
}))()

const telemetryMocks = (() => ({
  captureException: mock(),
}))()

const eventPublisherMocks = (() => ({
  publishFriendRequest: mock(),
  publishGroupRequest: mock(),
  publishNotice: mock(),
  publishInstanceStatus: mock(),
}))()

const forwardMapMocks = (() => ({
  load: mock(),
}))()

const telegramMocks = (() => ({
  connect: mock(),
  create: mock(),
}))()

const telegramBotMocks = (() => ({
  connected: {
    sessionId: 10,
    me: { id: 1 },
    isOnline: true,
    disconnect: mock().mockResolvedValue(undefined),
  },
  created: {
    sessionId: 20,
    me: { id: 2 },
    isOnline: true,
    disconnect: mock().mockResolvedValue(undefined),
  },
}))()

const qqMocks = (() => {
  const handlers = new Map<string, any>()
  const client = {
    login: mock().mockResolvedValue(undefined),
    logout: mock().mockResolvedValue(undefined),
    on: mock((event: string, handler: any) => {
      handlers.set(event, handler)
    }),
    handleFriendRequest: mock().mockResolvedValue(undefined),
    handleGroupRequest: mock().mockResolvedValue(undefined),
    uin: '123456',
  }
  const factory = {
    create: mock().mockResolvedValue(client),
  }
  return { handlers, client, factory }
})()

function configuredInstance(overrides: Record<string, unknown> = {}) {
  return {
    workMode: 'group',
    ...overrides,
  }
}

mock.module('@napgram/env-kit', () => ({
  env: envMock,
}))

mock.module('@napgram/db-kit', () => ({
  db: dbMocks,
  schema: schemaMocks,
  eq: eqMock,
  ForwardMap: {
    load: mock().mockResolvedValue({ map: true }),
  },
}))

mock.module('@napgram/logger-kit', () => ({
  getLogger: mock(() => loggerMocks),
  telemetry: telemetryMocks,
}))

mock.module('@napgram/plugin-kit', () => ({
  getEventPublisher: mock(() => eventPublisherMocks),
}))

mock.module('../ForwardMap', () => ({
  default: {
    load: forwardMapMocks.load,
  },
}))

mock.module('../../../infrastructure/clients/qq', () => ({
  qqClientFactory: qqMocks.factory,
}))

mock.module('../../../infrastructure/clients/telegram', () => ({
  telegramClientFactory: {
    connect: telegramMocks.connect,
    create: telegramMocks.create,
  },
}))

const instanceRegistryMocks = (() => ({
  add: mock(),
  remove: mock(),
  get: mock(),
}))()

mock.module('../../../features/runtime/instance-registry', () => ({
  instanceRegistry: instanceRegistryMocks,
}))

describe('instance', () => {
  beforeEach(() => {
    // mocks cleared
    telegramMocks.connect.mockClear()
    telegramMocks.create.mockClear()
    telegramMocks.connect.mockResolvedValue(telegramBotMocks.connected)
    telegramMocks.create.mockResolvedValue(telegramBotMocks.created)
    qqMocks.factory.create.mockClear()
    qqMocks.client.logout.mockClear()
    qqMocks.client.handleFriendRequest.mockClear()
    qqMocks.client.handleGroupRequest.mockClear()
    eventPublisherMocks.publishFriendRequest.mockClear()
    eventPublisherMocks.publishGroupRequest.mockClear()
    eventPublisherMocks.publishNotice.mockClear()
    eventPublisherMocks.publishInstanceStatus.mockClear()
    instanceRegistryMocks.add.mockClear()
    instanceRegistryMocks.remove.mockClear()
    ;(getEventPublisher as any).mockClear()
    qqMocks.handlers.clear()
    qqMocks.client.login.mockReset().mockResolvedValue(undefined)
    qqMocks.client.on.mockImplementation((event: string, handler: any) => {
      qqMocks.handlers.set(event, handler)
    })
    envMock.TG_BOT_TOKEN = 'token'
    envMock.NAPCAT_WS_URL = 'ws://napcat'
    envMock.ENABLE_OFFLINE_NOTIFICATION = false
    envMock.OFFLINE_NOTIFICATION_COOLDOWN = 60
    envMock.ADMIN_QQ = 123
    envMock.ADMIN_TG = 456
    telegramBotMocks.connected.disconnect.mockClear()
    telegramBotMocks.created.disconnect.mockClear()
    telegramMocks.connect.mockResolvedValue(telegramBotMocks.connected)
    telegramMocks.create.mockResolvedValue(telegramBotMocks.created)
    forwardMapMocks.load.mockResolvedValue({ map: true })
    dbMocks.query.instance.findFirst.mockResolvedValue(null)
    dbMocks.insert.mockReturnValue({
      values: mock().mockReturnValue({
        returning: mock().mockResolvedValue([{ id: 0 }]),
      }),
    })
  })

  it('creates instance zero record when missing', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(null)
    const instance = new (Instance as any)(0)

    await (instance as any).load()

    expect(dbMocks.insert).toHaveBeenCalled()
  })

  it('throws when instance record is missing', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(null)
    const instance = new (Instance as any)(1)

    await expect((instance as any).load()).rejects.toThrow('Instance not found')
  })

  it('starts instance and bridges qq events', async () => {
    envMock.ENABLE_OFFLINE_NOTIFICATION = true
    dbMocks.query.instance.findFirst.mockResolvedValue({
      owner: 100,
      qqBot: { wsUrl: 'ws://db', id: 5 },
      botSessionId: 55,
      isSetup: false,
      workMode: 'group',
      flags: 2,
    })

    const instance = await Instance.start(1, 'token')

    expect(telegramMocks.connect).toHaveBeenCalledWith({
      type: 'mtcute',
      sessionId: 55,
      authMode: 'bot',
      botToken: 'token',
      appName: 'NapGram',
    })
    expect(telegramMocks.create).not.toHaveBeenCalled()
    expect(qqMocks.factory.create).toHaveBeenCalledWith({
      type: 'napcat',
      wsUrl: 'ws://db',
      reconnect: { maxAttempts: 3, interval: 5000 },
    })
    expect(qqMocks.client.login).toHaveBeenCalled()
    expect(instance.forwardPairs as any).toEqual({ map: true })
    expect(instance.isInit).toBe(true)
    expect(instance.isSetup).toBe(true)
    expect(instanceRegistryMocks.add).toHaveBeenCalledWith(instance)

    const friendHandler = qqMocks.handlers.get('request.friend')
    await friendHandler({
      flag: 'req1',
      userId: '42',
      userName: 'Alice',
      comment: 'hi',
      timestamp: 100,
    })
    const friendArgs = eventPublisherMocks.publishFriendRequest.mock.calls[0][0]
    await friendArgs.approve()
    await friendArgs.reject('nope')
    expect(friendArgs.userId).toBe('42')
    expect(qqMocks.client.handleFriendRequest).toHaveBeenCalledWith(
      'req1',
      true,
    )
    expect(qqMocks.client.handleFriendRequest).toHaveBeenCalledWith(
      'req1',
      false,
      'nope',
    )

    const groupHandler = qqMocks.handlers.get('request.group')
    await groupHandler({
      flag: 'g1',
      groupId: '100',
      userId: '200',
      userName: 'Bob',
      subType: 'invite',
    })
    const groupArgs = eventPublisherMocks.publishGroupRequest.mock.calls[0][0]
    await groupArgs.approve()
    await groupArgs.reject('deny')
    expect(groupArgs.groupId).toBe('100')
    expect(qqMocks.client.handleGroupRequest).toHaveBeenCalledWith(
      'g1',
      'invite',
      true,
    )
    expect(qqMocks.client.handleGroupRequest).toHaveBeenCalledWith(
      'g1',
      'invite',
      false,
      'deny',
    )

    const recallHandler = qqMocks.handlers.get('recall')
    await recallHandler({ chatId: '11', operatorId: '22', timestamp: 1 })
    await recallHandler({ chatId: '33', operatorId: '33' })
    const noticeCalls = eventPublisherMocks.publishNotice.mock.calls.map(
      (call) => call[0],
    )
    expect(
      noticeCalls.find((call) => call.noticeType === 'group-recall'),
    ).toEqual(expect.objectContaining({ groupId: '11', operatorId: '22' }))
    expect(
      noticeCalls.find((call) => call.noticeType === 'friend-recall'),
    ).toEqual(expect.objectContaining({ userId: '33' }))

    const pokeHandler = qqMocks.handlers.get('poke')
    await pokeHandler('100', '200', '300')
    const noticeCallsAfterPoke =
      eventPublisherMocks.publishNotice.mock.calls.map((call) => call[0])
    expect(
      noticeCallsAfterPoke.find((call) => call.noticeType === 'other'),
    ).toEqual(
      expect.objectContaining({
        groupId: '100',
        userId: '300',
        operatorId: '200',
      }),
    )

    const lostHandler = qqMocks.handlers.get('connection:lost')
    await lostHandler({ reason: 'offline' })
    expect(instance.isSetup).toBe(false)
    const lostNotice = eventPublisherMocks.publishNotice.mock.calls
      .map((call) => call[0])
      .find((call) => call.noticeType === 'connection-lost')
    expect(lostNotice).toEqual(
      expect.objectContaining({ noticeType: 'connection-lost' }),
    )

    const restoreHandler = qqMocks.handlers.get('connection:restored')
    await restoreHandler({ reason: 'back' })
    expect(instance.isSetup).toBe(true)
    const restoreNotice = eventPublisherMocks.publishNotice.mock.calls
      .map((call) => call[0])
      .find((call) => call.noticeType === 'connection-restored')
    expect(restoreNotice).toEqual(
      expect.objectContaining({ noticeType: 'connection-restored' }),
    )
  })

  it('keeps personal mode running without a configured user session', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue({
      owner: 100,
      qqBot: { wsUrl: 'ws://db', id: 5 },
      botSessionId: 55,
      userSessionId: null,
      isSetup: false,
      workMode: 'personal',
      flags: 2,
    })

    const instance = await Instance.start(26, 'token')

    expect(telegramMocks.connect).toHaveBeenCalledTimes(1)
    expect(telegramMocks.connect).toHaveBeenCalledWith({
      type: 'mtcute',
      sessionId: 55,
      authMode: 'bot',
      botToken: 'token',
      appName: 'NapGram',
    })
    expect(instance.tgUserBot).toBeUndefined()
    expect(instance.getPersonalModeDiagnostics()).toEqual(
      expect.objectContaining({
        workMode: 'personal',
        userBotRequired: true,
        userSessionId: null,
        userBotStatus: 'not-configured',
        hasTgUserBot: false,
        canAutoProvisionPairs: false,
        manualPairingAvailable: true,
      }),
    )
    expect(instance.getPersonalModeDiagnostics().reason).toContain(
      '未配置 TG User session',
    )
  })

  it('connects a TG UserBot for personal mode when user session is configured', async () => {
    const userBot = {
      sessionId: 66,
      me: { id: 66 },
      isOnline: true,
      disconnect: mock().mockResolvedValue(undefined),
    }
    telegramMocks.connect
      .mockResolvedValueOnce(telegramBotMocks.connected)
      .mockResolvedValueOnce(userBot)
    dbMocks.query.instance.findFirst.mockResolvedValue({
      owner: 100,
      qqBot: { wsUrl: 'ws://db', id: 5 },
      botSessionId: 55,
      userSessionId: 66,
      isSetup: false,
      workMode: 'personal',
      flags: 2,
    })

    const instance = await Instance.start(27, 'token')

    expect(telegramMocks.connect).toHaveBeenNthCalledWith(1, {
      type: 'mtcute',
      sessionId: 55,
      authMode: 'bot',
      botToken: 'token',
      appName: 'NapGram',
    })
    expect(telegramMocks.connect).toHaveBeenNthCalledWith(2, {
      type: 'mtcute',
      sessionId: 66,
      authMode: 'user',
      appName: 'NapGram User',
    })
    expect(instance.tgUserBot as any).toBe(userBot)
    expect(instance.getPersonalModeDiagnostics()).toEqual(
      expect.objectContaining({
        workMode: 'personal',
        userBotRequired: true,
        userSessionId: 66,
        userBotStatus: 'running',
        hasTgUserBot: true,
        canAutoProvisionPairs: true,
        manualPairingAvailable: true,
      }),
    )
  })

  it('records UserBot login failure as personal diagnostics without stopping manual pairing', async () => {
    const error = new Error('user login failed')
    telegramMocks.connect
      .mockResolvedValueOnce(telegramBotMocks.connected)
      .mockRejectedValueOnce(error)
    dbMocks.query.instance.findFirst.mockResolvedValue({
      owner: 100,
      qqBot: { wsUrl: 'ws://db', id: 5 },
      botSessionId: 55,
      userSessionId: 66,
      isSetup: false,
      workMode: 'personal',
      flags: 2,
    })

    const instance = await Instance.start(28, 'token')

    expect(instance.isInit).toBe(true)
    expect(instance.getPersonalModeDiagnostics()).toEqual(
      expect.objectContaining({
        workMode: 'personal',
        userBotRequired: true,
        userSessionId: 66,
        userBotStatus: 'error',
        hasTgUserBot: false,
        canAutoProvisionPairs: false,
        manualPairingAvailable: true,
        error: 'user login failed',
      }),
    )
    expect(telemetryMocks.captureException).toHaveBeenCalledWith(error, {
      stage: 'personal-userbot-init',
      instanceId: 28,
    })
  })

  it('reports init failure when bot token missing', async () => {
    envMock.TG_BOT_TOKEN = ''
    const instance = new (Instance as any)(2)

    await expect((instance as any).init()).rejects.toThrow('botToken 未指定')
    await Promise.resolve()

    expect(telemetryMocks.captureException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        stage: 'instance-init',
      }),
    )
  })

  it('updates instance fields via setters', () => {
    const instance = new (Instance as any)(3)
    ;(instance as any)._qq = {}
    const whereMock = mock().mockResolvedValue(undefined)
    const setMock = mock().mockReturnValue({ where: whereMock })
    dbMocks.update.mockReturnValue({ set: setMock })

    instance.owner = 10
    instance.isSetup = true
    instance.workMode = 'public'
    instance.botSessionId = 77
    instance.qqBotId = 88
    instance.flags = 5

    expect(dbMocks.update).toHaveBeenCalledWith(schemaMocks.instance)
    expect(setMock).toHaveBeenCalledWith({ owner: BigInt(10) })
    expect(setMock).toHaveBeenCalledWith({ isSetup: true })
    expect(setMock).toHaveBeenCalledWith({ workMode: 'public' })
    expect(setMock).toHaveBeenCalledWith({ botSessionId: 77 })
    expect(setMock).toHaveBeenCalledWith({ qqBotId: 88 })
    expect(setMock).toHaveBeenCalledWith({ flags: 5 })
    expect((instance as any)._qq.id).toBe(88)
  })

  it('validates getters', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue({
      owner: 99,
      qqBot: { id: 10, wsUrl: 'ws://' },
      botSessionId: 88,
      isSetup: true,
      workMode: 'personal',
      flags: 1,
    })
    const instance = await Instance.start(4, 'token')
    // Mock qqClient.uin getter
    Object.defineProperty(qqMocks.client, 'uin', { value: '123456' })

    expect(instance.owner).toBe(99)
    expect(instance.qq).toEqual({ id: 10, wsUrl: 'ws://' })
    expect(instance.qqUin as any).toBe('123456')
    expect(instance.isSetup).toBe(true)
    expect(instance.workMode).toBe('personal')
    expect(instance.botMe).toEqual({ id: 1 }) // from mocks
    expect(instance.ownerChat).toBeUndefined()
    expect(instance.botSessionId).toBe(88)
    expect(instance.flags).toBe(1)
    expect(instance.qqBotId).toBe(10)
  })

  it('handles group and friend increase/decrease events', async () => {
    // Setup instance to register handlers
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(5, 'token')

    const groupIncrease = qqMocks.handlers.get('group.increase')
    const groupDecrease = qqMocks.handlers.get('group.decrease')
    const friendIncrease = qqMocks.handlers.get('friend.increase')

    await groupIncrease('100', { id: '200' })
    await groupDecrease('100', '200')
    await friendIncrease({ id: '300' })

    const calls = eventPublisherMocks.publishNotice.mock.calls.map((c) => c[0])

    expect(calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          noticeType: 'group-member-increase',
          groupId: '100',
          userId: '200',
        }),
        expect.objectContaining({
          noticeType: 'group-member-decrease',
          groupId: '100',
          userId: '200',
        }),
        expect.objectContaining({ noticeType: 'friend-add', userId: '300' }),
      ]),
    )
  })

  it('creates new instance via createNew', async () => {
    const returningMock = mock().mockResolvedValue([{ id: 999 }])
    const valuesMock = mock().mockReturnValue({ returning: returningMock })
    dbMocks.insert.mockReturnValue({ values: valuesMock })
    dbMocks.query.instance.findFirst.mockResolvedValue({})

    const instance = await Instance.createNew('newtoken')

    expect(dbMocks.insert).toHaveBeenCalledWith(schemaMocks.instance)
    expect(valuesMock).toHaveBeenCalledWith({})
    expect(returningMock).toHaveBeenCalledWith({ id: schemaMocks.instance.id })
    expect(telegramMocks.create).toHaveBeenCalledWith({
      type: 'mtcute',
      authMode: 'bot',
      botToken: 'newtoken',
      appName: 'NapGram',
    })
    expect(instance.id).toBe(999)
  })

  it('ignores invalid request events', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(6, 'token')

    const friendHandler = qqMocks.handlers.get('request.friend')
    const groupHandler = qqMocks.handlers.get('request.group')

    // Empty events should return early
    await friendHandler({})
    await groupHandler({})

    expect(eventPublisherMocks.publishFriendRequest).not.toHaveBeenCalled()
    expect(eventPublisherMocks.publishGroupRequest).not.toHaveBeenCalled()
  })

  it('handles group request add subType', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(7, 'token')
    const groupHandler = qqMocks.handlers.get('request.group')

    await groupHandler({ flag: 'g2', subType: 'add', groupId: '1' })

    const args = eventPublisherMocks.publishGroupRequest.mock.calls[0][0]
    expect(args.requestId).toBe('g2')
    // Verification of approve calls
    await args.approve()
    expect(qqMocks.client.handleGroupRequest).toHaveBeenCalledWith(
      'g2',
      'add',
      true,
    )
  })

  it('handles missing handleFriendRequest/handleGroupRequest methods', async () => {
    // Remove the mocked methods from client
    await qqMocks.factory.create({})
    // Wait, factory returns the hoisted `client` object. I modify it.
    const originalFriend = qqMocks.client.handleFriendRequest
    const originalGroup = qqMocks.client.handleGroupRequest

    // Set to undefined
    ;(qqMocks.client as any).handleFriendRequest = undefined
    ;(qqMocks.client as any).handleGroupRequest = undefined

    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(8, 'token')

    const friendHandler = qqMocks.handlers.get('request.friend')
    await friendHandler({ flag: 'f1', userId: 'u1' })
    const friendArgs = eventPublisherMocks.publishFriendRequest.mock.calls[0][0]

    await expect(friendArgs.approve()).rejects.toThrow(TypeError)
    await expect(friendArgs.reject()).rejects.toThrow(TypeError)

    const groupHandler = qqMocks.handlers.get('request.group')
    await groupHandler({ flag: 'g1', groupId: 'g1' })
    const groupArgs = eventPublisherMocks.publishGroupRequest.mock.calls[0][0]

    await expect(groupArgs.approve()).rejects.toThrow(TypeError)
    await expect(groupArgs.reject()).rejects.toThrow(TypeError)

    // Restore
    qqMocks.client.handleFriendRequest = originalFriend
    qqMocks.client.handleGroupRequest = originalGroup
  })

  it('handles plugin bridge init failure', async () => {
    const error = new Error('Bus Init Failed')
    // Mock getEventPublisher to throw ONCE
    ;(getEventPublisher as any).mockImplementationOnce(() => {
      throw error
    })

    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(9, 'token')

    // Should warn but not fail instance start
    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Plugin event bridge init failed:',
      error,
    )
    expect(instanceRegistryMocks.add).toHaveBeenCalled()
  })

  it('reuses existing init promise', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue({ botSessionId: 123 })
    const instance = new (Instance as any)(11)
    await (instance as any).load()

    const p1 = (instance as any).init('token')
    const p2 = (instance as any).init('token')

    await Promise.all([p1, p2])
    // Verify side effects happened only once
    expect(telegramMocks.connect).toHaveBeenCalledTimes(1)
  })

  it('throws if WS URL is missing', async () => {
    envMock.NAPCAT_WS_URL = ''
    dbMocks.query.instance.findFirst.mockResolvedValue({ qqBot: null })
    const instance = new (Instance as any)(12)
    await (instance as any).load()

    await expect((instance as any).init('token')).rejects.toThrow(
      'NapCat WebSocket 地址未配置',
    )
    // Reset env
    envMock.NAPCAT_WS_URL = 'ws://napcat'
  })
  it('handles instance status publish failure', async () => {
    // Mock publishInstanceStatus to throw ONCE (for the 'running' status)
    const error = new Error('Status Pub Failed')
    eventPublisherMocks.publishInstanceStatus
      .mockReturnValueOnce(Promise.resolve()) // starting
      .mockImplementationOnce(() => {
        throw error
      }) // running

    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(13, 'token')

    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Failed to publish instance running status:',
      error,
    )
  })

  it('handles connection lost/restored events and errors', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    const instance = await Instance.start(14, 'token')

    // Reset mocks to track specific calls
    loggerMocks.warn.mockClear()

    const lostHandler = qqMocks.handlers.get('connection:lost')
    const restoreHandler = qqMocks.handlers.get('connection:restored')

    // Test connection lost success
    await lostHandler({})
    expect(instance.isSetup).toBe(false)

    // Test connection lost failure
    eventPublisherMocks.publishNotice.mockImplementationOnce(() => {
      throw new Error('Notice Failed')
    })
    await lostHandler({})
    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Failed to publish connection-lost notice:',
      expect.any(Error),
    )

    // Test connection restored success
    await restoreHandler({})
    expect(instance.isSetup).toBe(true)

    // Test connection restored failure
    eventPublisherMocks.publishNotice.mockImplementationOnce(() => {
      throw new Error('Notice Failed 2')
    })
    await restoreHandler({})
    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Failed to publish connection-restored notice:',
      expect.any(Error),
    )
  })

  it('handles events with missing fields', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(15, 'token')

    const friendHandler = qqMocks.handlers.get('request.friend')
    // Missing userId, should fallback to empty string and then Unknown for name
    await friendHandler({ flag: 'f_empty' })
    const friendCalls = eventPublisherMocks.publishFriendRequest.mock.calls
    const lastFriendCall = friendCalls[friendCalls.length - 1][0]
    expect(lastFriendCall.userId).toBe('')
    expect(lastFriendCall.userName).toBe('Unknown')

    const groupHandler = qqMocks.handlers.get('request.group')
    // Missing groupId, should fallback
    await groupHandler({ flag: 'g_empty', userId: 'u1' })
    const groupCalls = eventPublisherMocks.publishGroupRequest.mock.calls
    const lastGroupCall = groupCalls[groupCalls.length - 1][0]
    expect(lastGroupCall.groupId).toBe('')
    expect(lastGroupCall.userName).toBe('u1')

    const groupIncrease = qqMocks.handlers.get('group.increase')
    await groupIncrease(undefined, {}) // undefined group, empty member
    const noticeCalls = eventPublisherMocks.publishNotice.mock.calls
    const lastNotice = noticeCalls[noticeCalls.length - 1][0]
    expect(lastNotice.groupId).toBe('undefined') // String(undefined) -> 'undefined'
    expect(lastNotice.userId).toBe('')

    const recallHandler = qqMocks.handlers.get('recall')
    await recallHandler({}) // Missing chatId/operatorId
    // noticeType logic: '' === '' is true -> 'friend-recall'
    const recallCalls = eventPublisherMocks.publishNotice.mock.calls
    const lastRecall = recallCalls[recallCalls.length - 1][0]
    expect(lastRecall.noticeType).toBe('group-recall')
  })

  it('starts successfully without host feature manager coupling', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    qqMocks.client.logout.mockClear()
    telegramBotMocks.created.disconnect.mockClear()

    const instance = await Instance.start(16, 'token')

    expect(instance.status).toBe('running')
    expect(qqMocks.client.logout).not.toHaveBeenCalled()
    expect(telegramBotMocks.created.disconnect).not.toHaveBeenCalled()
    await instance.stop()
    expect(qqMocks.client.logout).toHaveBeenCalled()
    expect(telegramBotMocks.created.disconnect).toHaveBeenCalled()
    expect(instanceRegistryMocks.remove).toHaveBeenCalledWith(16)
  })

  it('handles connection listeners correctly', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    const instance = await Instance.start(17, 'token')

    // Test connection:lost
    const lostHandler = qqMocks.handlers.get('connection:lost')
    expect(lostHandler).toBeDefined()
    await lostHandler({ timestamp: 123456 })

    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'NapCat connection lost:',
      expect.anything(),
    )
    expect(instance.isSetup).toBe(false)
    expect(eventPublisherMocks.publishNotice).toHaveBeenCalledWith(
      expect.objectContaining({
        noticeType: 'connection-lost',
        timestamp: 123456,
      }),
    )

    // Test connection:restored
    const restoreHandler = qqMocks.handlers.get('connection:restored')
    expect(restoreHandler).toBeDefined()
    await restoreHandler({ timestamp: 654321 })

    expect(loggerMocks.info).toHaveBeenCalledWith(
      'NapCat connection restored:',
      expect.anything(),
    )
    expect(instance.isSetup).toBe(true)
    expect(eventPublisherMocks.publishNotice).toHaveBeenCalledWith(
      expect.objectContaining({
        noticeType: 'connection-restored',
        timestamp: 654321,
      }),
    )
  })

  it('updates setters and logs trace (floating promises)', async () => {
    // Mock qqBot structure to ensure _qq property is set during load()
    dbMocks.query.instance.findFirst.mockResolvedValue({ qqBot: { id: 0 } })
    const whereMock = mock().mockResolvedValue(undefined)
    const setMock = mock().mockReturnValue({ where: whereMock })
    dbMocks.update.mockReturnValue({ set: setMock })
    const instance = await Instance.start(18, 'token')
    setMock.mockClear()

    // Helper to wait for floating promises
    const flushPromises = () => new Promise((resolve) => setImmediate(resolve))

    // owner
    instance.owner = 999
    expect(setMock).toHaveBeenCalledWith({ owner: BigInt(999) })
    await flushPromises()
    expect(loggerMocks.trace).toHaveBeenCalledWith({ owner: BigInt(999) })

    // isSetup
    loggerMocks.trace.mockClear()
    instance.isSetup = false
    expect(setMock).toHaveBeenCalledWith({ isSetup: false })
    await flushPromises()
    expect(loggerMocks.trace).toHaveBeenCalledWith({ isSetup: false })

    // workMode
    loggerMocks.trace.mockClear()
    instance.workMode = 'b' as any
    expect(setMock).toHaveBeenCalledWith({ workMode: 'b' })
    await flushPromises()
    expect(loggerMocks.trace).toHaveBeenCalledWith({ workMode: 'b' })

    // botSessionId
    loggerMocks.trace.mockClear()
    instance.botSessionId = 555
    expect(setMock).toHaveBeenCalledWith({ botSessionId: 555 })
    await flushPromises()
    expect(loggerMocks.trace).toHaveBeenCalledWith({ botSessionId: 555 })

    // qqBotId
    loggerMocks.trace.mockClear()
    instance.qqBotId = 777
    expect(setMock).toHaveBeenCalledWith({ qqBotId: 777 })
    await flushPromises()
    expect(loggerMocks.trace).toHaveBeenCalledWith({ qqBotId: 777 })
    expect(instance.qqBotId).toBe(777)

    // flags
    loggerMocks.trace.mockClear()
    instance.flags = 888
    expect(setMock).toHaveBeenCalledWith({ flags: 888 })
    await flushPromises()
    expect(loggerMocks.trace).toHaveBeenCalledWith({ flags: 888 })
    expect(instance.flags).toBe(888)
  })

  it('handles group request defaults', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(19, 'token')
    const groupHandler = qqMocks.handlers.get('request.group')

    // Missing subType (should default to 'add') and comment (undefined)
    await groupHandler({
      flag: 'g_def',
      groupId: 'g1',
      userId: 'u1',
      // subType missing, comment missing
    })

    const calls = eventPublisherMocks.publishGroupRequest.mock.calls
    const lastCall = calls[calls.length - 1][0]
    expect(lastCall.subType).toBe('add')
    expect(lastCall.comment).toBeUndefined()
  })

  it('handles friend increase missing id', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(20, 'token')
    const handler = qqMocks.handlers.get('friend.increase')
    await handler({}) // missing id
    const calls = eventPublisherMocks.publishNotice.mock.calls
    const last = calls[calls.length - 1][0]
    expect(last.userId).toBe('')
  })

  it('handles explicit fields and fallbacks in requests', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(21, 'token')

    // request.friend with explicit fields
    const friendHandler = qqMocks.handlers.get('request.friend')
    await friendHandler({
      flag: 'f_exp',
      userId: 'u_exp',
      comment: 'friend comment',
      timestamp: 1001,
    })
    const fCalls = eventPublisherMocks.publishFriendRequest.mock.calls
    const lastF = fCalls[fCalls.length - 1][0]
    expect(lastF.comment).toBe('friend comment')
    expect(lastF.timestamp).toBe(1001)

    // request.friend fallback logic: userName missing -> takes userId
    await friendHandler({
      flag: 'f_fb',
      userId: 'u_fb',
      // no userName
    })
    const lastF2 = fCalls[fCalls.length - 1][0]
    expect(lastF2.userName).toBe('u_fb')

    // request.group with explicit fields including invite subType
    const groupHandler = qqMocks.handlers.get('request.group')
    await groupHandler({
      flag: 'g_exp',
      groupId: 'g_1',
      userId: 'u_g_exp',
      subType: 'invite',
      comment: 'group comment',
      timestamp: 2002,
    })
    const gCalls = eventPublisherMocks.publishGroupRequest.mock.calls
    const lastG = gCalls[gCalls.length - 1][0]
    expect(lastG.subType).toBe('invite')
    expect(lastG.comment).toBe('group comment')
    expect(lastG.timestamp).toBe(2002)

    // request.group fallback: userName missing -> takes userId
    await groupHandler({
      flag: 'g_fb',
      groupId: 'g_2',
      userId: 'u_g_fb',
    })
    const lastG2 = gCalls[gCalls.length - 1][0]
    expect(lastG2.userName).toBe('u_g_fb')
  })

  it('handles setter when qq property is missing (Line 407)', async () => {
    // Return empty object so this._qq is undefined
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    const whereMock = mock().mockResolvedValue(undefined)
    const setMock = mock().mockReturnValue({ where: whereMock })
    dbMocks.update.mockReturnValue({ set: setMock })
    const instance = await Instance.start(22, 'token')
    setMock.mockClear()

    const flushPromises = () => new Promise((resolve) => setImmediate(resolve))

    // Set qqBotId - should skip internal _qq update but still do DB update
    loggerMocks.trace.mockClear()
    instance.qqBotId = 111

    expect(setMock).toHaveBeenCalledWith({ qqBotId: 111 })
    await flushPromises()
    expect(loggerMocks.trace).toHaveBeenCalledWith({ qqBotId: 111 })
    // instance.qqBotId getter checks this._qq?.id, so it should be undefined
    expect(instance.qqBotId).toBeUndefined()
  })

  it('handles offline/online events correctly', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    const instance = await Instance.start(23, 'token')

    // Clear previous calls
    loggerMocks.warn.mockClear()
    loggerMocks.info.mockClear()
    eventPublisherMocks.publishNotice.mockClear()

    // Test offline event
    const offlineHandler = qqMocks.handlers.get('offline')
    expect(offlineHandler).toBeDefined()
    await offlineHandler()

    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'QQ connection offline (disconnect)',
    )
    expect(instance.isSetup).toBe(false)
    expect(eventPublisherMocks.publishNotice).toHaveBeenCalledWith(
      expect.objectContaining({
        noticeType: 'connection-lost',
        platform: 'qq',
        instanceId: 23,
      }),
    )

    // Test online event
    const onlineHandler = qqMocks.handlers.get('online')
    expect(onlineHandler).toBeDefined()
    await onlineHandler()

    expect(loggerMocks.info).toHaveBeenCalledWith(
      'QQ connection online (connect)',
    )
    expect(instance.isSetup).toBe(true)
    expect(eventPublisherMocks.publishNotice).toHaveBeenCalledWith(
      expect.objectContaining({
        noticeType: 'connection-restored',
        platform: 'qq',
        instanceId: 23,
      }),
    )
  })

  it('handles offline/online notice publish failures', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    await Instance.start(24, 'token')

    loggerMocks.warn.mockClear()

    // Test offline with publish failure
    eventPublisherMocks.publishNotice.mockImplementationOnce(() => {
      throw new Error('Offline Notice Failed')
    })
    const offlineHandler = qqMocks.handlers.get('offline')
    await offlineHandler()
    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Failed to publish connection-lost notice:',
      expect.any(Error),
    )

    // Test online with publish failure
    eventPublisherMocks.publishNotice.mockImplementationOnce(() => {
      throw new Error('Online Notice Failed')
    })
    const onlineHandler = qqMocks.handlers.get('online')
    await onlineHandler()
    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Failed to publish connection-restored notice:',
      expect.any(Error),
    )
  })

  it('stops instances with ordered lifecycle transitions', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    const instance = await Instance.start(25, 'token')

    eventPublisherMocks.publishInstanceStatus.mockClear()
    qqMocks.client.logout.mockClear()

    await instance.stop()

    expect(qqMocks.client.logout).toHaveBeenCalled()
    expect(instance.status).toBe('stopped')
    expect(instanceRegistryMocks.remove).toHaveBeenCalledWith(25)
    expect(eventPublisherMocks.publishInstanceStatus).toHaveBeenCalledWith({
      instanceId: 25,
      status: 'stopping',
    })
    expect(eventPublisherMocks.publishInstanceStatus).toHaveBeenCalledWith({
      instanceId: 25,
      status: 'stopped',
    })
  })

  it('handles updateDb rejection gracefully', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    const instance = await Instance.start(100, 'token')

    loggerMocks.error.mockClear()
    dbMocks.update.mockReturnValueOnce({
      set: mock().mockReturnValueOnce({
        where: mock().mockRejectedValueOnce(new Error('db update failed')),
      }),
    })

    // Trigger updateDb by changing a property
    instance.isSetup = true

    // Wait for floating promise
    await new Promise((resolve) => setImmediate(resolve))

    expect(loggerMocks.error).toHaveBeenCalledWith(
      expect.objectContaining({ err: expect.any(Error) }),
      'Failed to update instance in DB',
    )
  })

  it('handles setWorkMode transitions', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(
      configuredInstance({ workMode: 'group' }),
    )
    const instance = await Instance.start(101, 'token')

    spyOn(instance, 'startUserBot').mockResolvedValue(undefined)
    spyOn(instance, 'stopUserBot').mockResolvedValue(undefined)
    dbMocks.update.mockReturnValue({
      set: mock().mockReturnValue({
        where: mock().mockResolvedValue(undefined),
      }),
    })

    // Switch to personal
    await instance.setWorkMode('personal')
    expect(instance.startUserBot).toHaveBeenCalled()

    // Switch away from personal
    await instance.setWorkMode('public')
    expect(instance.stopUserBot).toHaveBeenCalled()

    // Switch to group
    ;(instance as any).tgUserBot = undefined
    await instance.setWorkMode('group')
    expect(instance.userBotStatus).toBe('disabled')
  })

  it('updates userSessionId and recalculates userBotStatus', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(
      configuredInstance({ workMode: 'personal' }),
    )
    const instance = await Instance.start(102, 'token')

    dbMocks.update.mockReturnValue({
      set: mock().mockReturnValue({
        where: mock().mockResolvedValue(undefined),
      }),
    })

    instance.userSessionId = 123
    expect(instance.userBotStatus).toBe('stopped')
    expect(instance.userSessionId).toBe(123)

    instance.userSessionId = null
    expect(instance.userBotStatus).toBe('not-configured')

    ;(instance as any)._workMode = 'group'
    instance.userSessionId = null
    expect(instance.userBotStatus).toBe('disabled')
  })

  it('disconnects existing UserBot during start and stop with error handling', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(
      configuredInstance({ workMode: 'personal', userSessionId: 123 }),
    )
    const userBotMock = {
      disconnect: mock().mockRejectedValue(new Error('disconnect error')),
      isOnline: true,
    }

    telegramMocks.connect.mockImplementation(async (opts) => {
      if (opts.authMode === 'user') return userBotMock
      return telegramBotMocks.connected
    })

    const instance = await Instance.start(103, 'token')

    // At this point, startUserBot is already called during start
    expect(instance.tgUserBot as any).toBe(userBotMock)

    // Mock connect for the next start
    const userBotMock2 = {
      disconnect: mock().mockResolvedValue(undefined),
      isOnline: true,
    }
    telegramMocks.connect.mockImplementation(async (opts) => {
      if (opts.authMode === 'user') return userBotMock2
      return telegramBotMocks.connected
    })

    loggerMocks.debug.mockClear()

    // Start again, which should trigger the old tgUserBot to disconnect and throw
    await instance.startUserBot()
    expect(userBotMock.disconnect).toHaveBeenCalled()
    expect(loggerMocks.debug).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.any(Error) }),
      'Error disconnecting existing UserBot',
    )
    expect(instance.tgUserBot as any).toBe(userBotMock2)

    // Stop, which should disconnect userBotMock2
    await instance.stopUserBot()
    expect(userBotMock2.disconnect).toHaveBeenCalled()
    expect(instance.tgUserBot).toBeUndefined()
  })

  it('clears userBotError during initIfNeeded', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(
      configuredInstance({ workMode: 'personal', userSessionId: 123 }),
    )

    telegramMocks.connect.mockImplementation(async (opts) => {
      if (opts.authMode === 'user') throw new Error('auth err')
      return telegramBotMocks.connected
    })

    const instance = await Instance.start(104, 'token')

    expect(instance.userBotStatus).toBe('error')
    expect(instance.userBotError).toBe('auth err')

    telegramMocks.connect.mockImplementation(async (opts) => {
      if (opts.authMode === 'user') return { isOnline: true }
      return telegramBotMocks.connected
    })
    await instance.startUserBot()

    expect(instance.userBotError).toBeUndefined()
    expect(instance.userBotStatus).toBe('running')
  })

  it('handles disposeRuntimeResources errors gracefully', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    const instance = await Instance.start(105, 'token')

    // Force qqClient logout to throw
    ;(instance as any).qqClient = {
      logout: mock().mockRejectedValue(new Error('qq logout err')),
      on: mock(),
    }

    // Force tgBot disconnect to throw
    ;(instance as any).tgBot = {
      disconnect: mock().mockRejectedValue(new Error('tg disconnect err')),
    }

    loggerMocks.warn.mockClear()

    await instance.stop()

    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Failed to disconnect QQ client during cleanup:',
      expect.any(Error),
    )
    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Failed to disconnect Telegram client during cleanup:',
      expect.any(Error),
    )
    expect(instance.status).toBe('stopped')
  })

  it('handles connection:restored with no configured workMode', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())
    const instance = await Instance.start(106, 'token')

    spyOn(instance, 'hasConfiguredWorkMode').mockReturnValue(false)

    const handler = qqMocks.handlers.get('connection:restored')
    eventPublisherMocks.publishNotice.mockClear()

    await handler({ timestamp: 1234 })

    expect(eventPublisherMocks.publishNotice).not.toHaveBeenCalled()
    expect(instance.isSetup).toBe(true)
  })

  it('handles publish error when instance init fails', async () => {
    dbMocks.query.instance.findFirst.mockResolvedValue(configuredInstance())

    // The lower-level client owns retries, so the supervisor calls login once.
    qqMocks.client.login.mockRejectedValue(new Error('init fail'))

    // Make publishInstanceStatus throw to cover catch block
    eventPublisherMocks.publishInstanceStatus.mockRejectedValueOnce(
      new Error('publish err'),
    )

    loggerMocks.warn.mockClear()

    await expect(Instance.start(107, 'token')).rejects.toThrow('init fail')

    // Floating promise catch takes a tick
    await new Promise((resolve) => setImmediate(resolve))

    expect(loggerMocks.warn).toHaveBeenCalledWith(
      'Failed to publish instance error status:',
      expect.any(Error),
    )
    expect(qqMocks.client.login).toHaveBeenCalledTimes(1)
  })

  describe('instance remaining paths', () => {
    it('delegates command reload', async () => {
      const inst: any = Object.create(Instance.prototype)
      inst.commandsFeature = {
        reloadCommands: mock().mockResolvedValue(undefined),
      }

      await inst.reloadCommands()

      expect(inst.commandsFeature.reloadCommands).toHaveBeenCalled()
    })

    it('tolerates event publisher failures during stop', async () => {
      const registryAny = instanceRegistryMocks as any
      if (typeof registryAny.remove !== 'function') registryAny.remove = mock()
      const { getEventPublisher } = await import('@napgram/plugin-kit')
      const publisher =
        (getEventPublisher as any).mock.results[0]?.value ?? getEventPublisher()
      publisher.publishInstanceStatus.mockRejectedValue(
        new Error('publish boom'),
      )

      const inst: any = Object.create(Instance.prototype)
      inst.id = 9
      let logCalls = 0
      inst.log = { warn: mock(() => logCalls++), info: mock(), error: mock() }
      inst.status = ''
      inst.connectionSupervisor = {
        disposeRuntimeResources: mock().mockResolvedValue(undefined),
      }

      await inst.stop()

      expect(logCalls).toBeGreaterThanOrEqual(2)
      expect(inst.status).toBe('stopped')
    })
  })
})
