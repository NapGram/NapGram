import type { NapCatAdapter as NapCatAdapterType } from '@napgram/qq-client'
import { bunEnv } from '../../../../shared/utils/runtime.js'
import { beforeEach, describe, expect, it, mock } from 'bun:test'

// Mock dependencies
const {
  mockNapLinkInstance,
  mockLogger,
  mockMessageConverter,
  mockNapLinkConstructor,
} = (() => {
  const mockNapLink = {
    on: mock(),
    once: mock(),
    off: mock(),
    connect: mock(),
    disconnect: mock(),
    sendMessage: mock(),
    sendGroupForwardMessage: mock(),
    deleteMessage: mock(),
    getMessage: mock(),
    getForwardMessage: mock(),
    getFile: mock(),
    getFriendList: mock(),
    getGroupList: mock(),
    getGroupMemberList: mock(),
    getStrangerInfo: mock(),
    getGroupInfo: mock(),
    getGroupMemberInfo: mock(),
    callApi: mock(),
    getLoginInfo: mock(),
    getStatus: mock(),
    setGroupBan: mock(),
    unsetGroupBan: mock(),
    setGroupKick: mock(),
    setGroupCard: mock(),
    setGroupWholeBan: mock(),
    setGroupAdmin: mock(),
    setGroupName: mock(),
    setGroupSpecialTitle: mock(),
    handleFriendRequest: mock(),
    handleGroupRequest: mock(),
    sendLike: mock(),
    getGroupHonorInfo: mock(),
    hydrateMessage: mock(),
    api: {
      getStrangerInfo: mock(),
      getVersionInfo: mock(),
      hydrateMedia: mock(),
      getImage: mock(),
      getRecord: mock(),
      sendPrivateMessage: mock(),
      sendGroupMessage: mock(),
      setEssenceMessage: mock(),
      deleteEssenceMessage: mock(),
      getEssenceMessageList: mock(),
      markMessageAsRead: mock(),
      getGroupAtAllRemain: mock(),
      getGroupSystemMsg: mock(),
      setGroupLeave: mock(),
      setGroupAnonymousBan: mock(),
      uploadGroupFile: mock(),
      uploadPrivateFile: mock(),
      setGroupPortrait: mock(),
      getGroupFileSystemInfo: mock(),
      getGroupRootFiles: mock(),
      getGroupFilesByFolder: mock(),
      getGroupFileUrl: mock(),
      deleteGroupFile: mock(),
      createGroupFileFolder: mock(),
      deleteGroupFolder: mock(),
      downloadFile: mock(),
      uploadFileStream: mock(),
      getUploadStreamStatus: mock(),
      sendGroupPoke: mock(),
      sendFriendPoke: mock(),
      sendPoke: mock(),
      markGroupMsgAsRead: mock(),
      markPrivateMsgAsRead: mock(),
      markAllMsgAsRead: mock(),
      getGroupMsgHistory: mock(),
      getFriendMsgHistory: mock(),
      getRecentContact: mock(),
      downloadFileStreamToFile: mock(),
      downloadFileImageStreamToFile: mock(),
      downloadFileRecordStreamToFile: mock(),
      cleanStreamTempFile: mock(),
      getOnlineClients: mock(),
      getRobotUinRange: mock(),
      canSendImage: mock(),
      canSendRecord: mock(),
      getCookies: mock(),
      getCsrfToken: mock(),
      getCredentials: mock(),
      setInputStatus: mock(),
      ocrImage: mock(),
      translateEn2zh: mock(),
      checkUrlSafely: mock(),
      handleQuickOperation: mock(),
      getModelShow: mock(),
      setModelShow: mock(),
      getPacketStatus: mock(),
      getRkeyEx: mock(),
      getRkeyServer: mock(),
      getRkey: mock(),
      setFriendRemark: mock(),
      deleteFriend: mock(),
      getUnidirectionalFriendList: mock(),
      setGroupRemark: mock(),
      getGroupInfoEx: mock(),
      getGroupDetailInfo: mock(),
      getGroupIgnoredNotifies: mock(),
      getGroupShutList: mock(),
      sendPrivateForwardMessage: mock(),
      forwardFriendSingleMsg: mock(),
      forwardGroupSingleMsg: mock(),
      sendForwardMsg: mock(),
      sendGroupNotice: mock(),
      getGroupNotice: mock(),
      delGroupNotice: mock(),
      setOnlineStatus: mock(),
      setDiyOnlineStatus: mock(),
      sendArkShare: mock(),
      sendGroupArkShare: mock(),
      getMiniAppArk: mock(),
      getAiCharacters: mock(),
      getAiRecord: mock(),
      sendGroupAiRecord: mock(),
      setGroupSign: mock(),
      sendGroupSign: mock(),
      getClientkey: mock(),
      clickInlineKeyboardButton: mock(),
    },
  }

  const mockLog = {
    debug: mock(),
    info: mock(),
    warn: mock(),
    error: mock(),
  }

  const mockMsgConv = {
    fromNapCat: mock(),
    toNapCat: mock(),
  }

  const mockNapLinkConstructor = mock()

  return {
    mockNapLinkInstance: mockNapLink,
    mockLogger: mockLog,
    mockMessageConverter: mockMsgConv,
    mockNapLinkConstructor,
  }
})()

mock.module('@napgram/logger-kit', () => ({
  getLogger: mock(() => mockLogger),
}))

mock.module('@napgram/message-kit', () => ({
  messageConverter: mockMessageConverter,
}))

mock.module('@naplink/naplink', () => ({
  NapLink: mock((config: any) => {
    mockNapLinkConstructor(config)
    return mockNapLinkInstance
  }),
}))

describe('napCatAdapter', () => {
  let NapCatAdapter: typeof import('@napgram/qq-client').NapCatAdapter
  let napCatForwardMultiple: typeof import('@napgram/qq-client').napCatForwardMultiple
  let adapter: NapCatAdapterType
  const createParams: any = {
    type: 'napcat',
    wsUrl: 'ws://localhost:3000',
    reconnect: true,
  }

  const waitTick = () => new Promise((resolve) => setTimeout(resolve, 10))

  // Helper to trigger an event on the mock client
  const triggerClientEvent = (event: string, ...args: any[]) => {
    const calls = [
      ...mockNapLinkInstance.on.mock.calls,
      ...mockNapLinkInstance.once.mock.calls,
    ]
    calls
      .filter((call: any) => call[0] === event)
      .forEach((call: any) => call[1](...args))
  }

  beforeEach(async () => {
    mock.clearAllMocks()
    ;(globalThis as any).__naplinkMockInstance = mockNapLinkInstance
    ;(globalThis as any).__naplinkMockConstructor = mockNapLinkConstructor
    // Reset resolved values to avoid pollution
    mockNapLinkInstance.getMessage.mockReset()
    mockNapLinkInstance.getLoginInfo.mockReset()
    mockNapLinkInstance.hydrateMessage.mockReset()
    mockMessageConverter.toNapCat.mockReset()
    mockMessageConverter.fromNapCat.mockReset()
    mockNapLinkInstance.sendMessage.mockReset()
    mockNapLinkInstance.getFile.mockReset()
    mockNapLinkInstance.getFriendList.mockReset()
    mockNapLinkInstance.getGroupList.mockReset()
    mockNapLinkInstance.getGroupMemberList.mockReset()
    mockNapLinkInstance.getStrangerInfo.mockReset()
    mockNapLinkInstance.getGroupInfo.mockReset()
    mockNapLinkInstance.getGroupMemberInfo.mockReset()
    mockNapLinkInstance.setGroupBan.mockReset()
    mockNapLinkInstance.unsetGroupBan.mockReset()
    mockNapLinkInstance.setGroupKick.mockReset()
    mockNapLinkInstance.setGroupCard.mockReset()
    mockNapLinkInstance.setGroupWholeBan.mockReset()
    mockNapLinkInstance.setGroupAdmin.mockReset()
    mockNapLinkInstance.setGroupName.mockReset()
    mockNapLinkInstance.setGroupSpecialTitle.mockReset()
    mockNapLinkInstance.handleFriendRequest.mockReset()
    mockNapLinkInstance.handleGroupRequest.mockReset()
    mockNapLinkInstance.sendLike.mockReset()
    mockNapLinkInstance.getGroupHonorInfo.mockReset()
    mockNapLinkInstance.connect.mockReset().mockResolvedValue(undefined)

    // Default success overrides
    mockNapLinkInstance.hydrateMessage.mockResolvedValue(undefined)
    mockNapLinkInstance.getLoginInfo.mockResolvedValue({
      user_id: 123456,
      nickname: 'Me',
    })

    await import('../index')
    const module = await import('@napgram/qq-client')
    NapCatAdapter = module.NapCatAdapter
    napCatForwardMultiple = module.napCatForwardMultiple
    adapter = new NapCatAdapter(createParams)
  })

  it('should initialize correctly', () => {
    expect(adapter.clientType).toBe('napcat')
    expect(mockNapLinkInstance.on).toHaveBeenCalledWith(
      'connect',
      expect.any(Function),
    )
    expect(mockNapLinkInstance.on).toHaveBeenCalledWith(
      'disconnect',
      expect.any(Function),
    )
    expect(mockNapLinkInstance.on).toHaveBeenCalledWith(
      'message',
      expect.any(Function),
    )
  })

  it('should pass a fixed reconnect policy to NapLink', () => {
    const customAdapter = new NapCatAdapter({
      type: 'napcat',
      wsUrl: 'ws://localhost:3000',
      reconnect: { maxAttempts: 3, interval: 5000 },
    })

    expect(customAdapter.clientType).toBe('napcat')
    const lastCall = mockNapLinkConstructor.mock.calls.at(-1)
    expect(lastCall).toBeDefined()
    const config = lastCall![0]
    expect(config.reconnect).toEqual({
      enabled: true,
      maxAttempts: 3,
      backoff: { initial: 5000, max: 5000, multiplier: 1 },
    })
    expect(config.api).toEqual({ timeout: 1_800_000 })
  })

  it('should let NapLink finish an initial reconnect without calling connect again', async () => {
    const initialError = new Error('initial connection failed')
    mockNapLinkInstance.connect.mockRejectedValueOnce(initialError)

    const loginPromise = adapter.login()
    await new Promise(process.nextTick)
    triggerClientEvent('connect')

    await expect(loginPromise).resolves.toBeUndefined()
    expect(mockNapLinkInstance.connect).toHaveBeenCalledTimes(1)
  })

  it('should reject the initial login error after NapLink exhausts reconnects', async () => {
    const initialError = new Error('initial connection failed')
    mockNapLinkInstance.connect.mockRejectedValueOnce(initialError)

    const loginPromise = adapter.login()
    await new Promise(process.nextTick)
    triggerClientEvent('connection:lost', { attempts: 3 })

    await expect(loginPromise).rejects.toBe(initialError)
    expect(mockNapLinkInstance.connect).toHaveBeenCalledTimes(1)
  })

  it('should forward NapLink warn/error logs', () => {
    const [config] = mockNapLinkConstructor.mock.calls[0]
    config.logging.logger.warn('warn-msg', { detail: 'w' })
    config.logging.logger.error('error-msg', new Error('boom'))

    expect(mockLogger.warn).toHaveBeenCalledWith('warn-msg', { detail: 'w' })
    expect(mockLogger.error).toHaveBeenCalledWith(
      'error-msg',
      expect.any(Error),
    )
  })

  it('should handle connect event', () => {
    const onOnline = mock()
    adapter.on('online', onOnline)

    mockNapLinkInstance.getLoginInfo.mockResolvedValue({
      user_id: 123456,
      nickname: 'TestUser',
    })

    triggerClientEvent('connect')

    expect(onOnline).toHaveBeenCalled()
    expect(mockNapLinkInstance.getLoginInfo).toHaveBeenCalled()
    // We can't check adapter.uin directly unless getting it via getter
    expect(adapter.uin).toBe(0) // It's async, so initially 0. Wait for promise?
  })

  it('should update self info on connect', async () => {
    mockNapLinkInstance.getLoginInfo.mockResolvedValue({
      user_id: 9991,
      nickname: 'Updated1',
    })
    triggerClientEvent('connect')

    // Wait for async refreshSelfInfo
    await waitTick()

    expect(adapter.uin).toBe(9991)
    expect(adapter.nickname).toBe('Updated1')
    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.stringContaining('Logged in as Updated1'),
    )
  })

  it('should handle getLoginInfo failure', async () => {
    mockNapLinkInstance.getLoginInfo.mockRejectedValue(new Error('Login fail'))
    triggerClientEvent('connect')
    await new Promise(process.nextTick)
    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.stringContaining('Failed to get login info'),
      expect.any(Error),
    )
  })

  it('should handle disconnect event', () => {
    const onOffline = mock()
    adapter.on('offline', onOffline)
    triggerClientEvent('disconnect')
    expect(onOffline).toHaveBeenCalled()
  })

  it('should handle connection lost', () => {
    const onLost = mock()
    adapter.on('connection:lost', onLost)
    triggerClientEvent('connection:lost', { timestamp: 1000, attempts: 5 })
    expect(onLost).toHaveBeenCalledWith(
      expect.objectContaining({
        timestamp: 1000,
        reason: expect.stringContaining('exceeded (5)'),
        attempts: 5,
      }),
    )
  })

  it('should handle connection restored', () => {
    const onRestored = mock()
    adapter.on('connection:restored', onRestored)
    triggerClientEvent('connection:restored', { timestamp: 2000 })
    expect(onRestored).toHaveBeenCalledWith({ timestamp: 2000 })
  })

  it('should check isOnline status', async () => {
    mockNapLinkInstance.getStatus.mockResolvedValue({ online: true })
    expect(await adapter.isOnline()).toBe(true)

    mockNapLinkInstance.getStatus.mockResolvedValue({ online: false })
    expect(await adapter.isOnline()).toBe(false)

    mockNapLinkInstance.getStatus.mockRejectedValue(new Error('fail'))
    expect(await adapter.isOnline()).toBe(false)
  })

  describe('message Events', () => {
    it('should handle incoming message', async () => {
      const onMessage = mock()
      adapter.on('message', onMessage)

      const rawMsg = {
        message: [{ type: 'text', data: { text: 'hello' } }],
      }
      mockMessageConverter.fromNapCat.mockReturnValue({
        id: 'msg1',
        content: 'hello',
      })

      triggerClientEvent('message', rawMsg)
      await waitTick()

      expect(mockNapLinkInstance.hydrateMessage).toHaveBeenCalled()
      expect(mockMessageConverter.fromNapCat).toHaveBeenCalledWith(rawMsg)
      expect(onMessage).toHaveBeenCalledWith({ id: 'msg1', content: 'hello' })
    })

    it('should normalize media IDs in message', async () => {
      // Test normalizeMediaIds private method indirectly via message event
      const rawMsg = {
        message: [
          { type: 'image', data: { file: '/img.png' } },
          { type: 'file', data: { file_id: '/file.doc' } },
          { type: 'video', data: { file: 'path/clean.mp4' } }, // already clean
          { type: 'image', data: null },
          { type: 'file', data: { file: '/tmp/nested/file.bin' } },
        ],
      }
      triggerClientEvent('message', rawMsg)
      await waitTick()

      // Check side effects on rawMsg (since it's passed by reference)
      expect((rawMsg.message[0].data as any).file).toBe('img.png')
      expect((rawMsg.message[1].data as any).file_id).toBe('file.doc')
      expect((rawMsg.message[2].data as any).file).toBe('path/clean.mp4')
      expect((rawMsg.message[4].data as any).file).toBe('/tmp/nested/file.bin')
    })

    it('should handle message processing error', async () => {
      mockNapLinkInstance.hydrateMessage.mockRejectedValue(
        new Error('Hydrate failed'),
      )
      triggerClientEvent('message', {})
      await waitTick()
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to handle message event'),
        expect.any(Error),
      )
    })
  })

  describe('notice Events', () => {
    it('should handle group recall', () => {
      const onRecall = mock()
      adapter.on('recall', onRecall)
      triggerClientEvent('notice.group_recall', {
        message_id: 100,
        group_id: 200,
        operator_id: 300,
        time: 1234567890,
      })
      expect(onRecall).toHaveBeenCalledWith({
        messageId: '100',
        chatId: '200',
        chatType: 'group',
        operatorId: '300',
        timestamp: 1234567890000,
      })
    })

    it('should handle friend recall', () => {
      const onRecall = mock()
      adapter.on('recall', onRecall)
      triggerClientEvent('notice.friend_recall', {
        message_id: 101,
        user_id: 400,
        time: 1234567890,
      })
      expect(onRecall).toHaveBeenCalledWith({
        messageId: '101',
        chatId: '400',
        chatType: 'private',
        operatorId: '400',
        timestamp: 1234567890000,
      })
    })

    it('should handle group increase/decrease', () => {
      const onGroupIncrease = mock()
      const onGroupDecrease = mock()
      adapter.on('group.increase', onGroupIncrease)
      adapter.on('group.decrease', onGroupDecrease)

      triggerClientEvent('notice.group_increase', { group_id: 10, user_id: 11 })
      expect(onGroupIncrease).toHaveBeenCalledWith('10', { id: '11', name: '' })

      triggerClientEvent('notice.group_decrease', { group_id: 10, user_id: 12 })
      expect(onGroupDecrease).toHaveBeenCalledWith('10', '12')
    })

    it('should handle friend add', () => {
      const onFriendIncrease = mock()
      adapter.on('friend.increase', onFriendIncrease)
      triggerClientEvent('notice.friend_add', { user_id: 20 })
      expect(onFriendIncrease).toHaveBeenCalledWith({ id: '20', name: '' })
    })

    it('should handle friend decrease variants', () => {
      const onFriendDecrease = mock()
      adapter.on('friend.decrease', onFriendDecrease)
      triggerClientEvent('notice.friend_decrease', { user_id: 20 })
      triggerClientEvent('notice.friend_delete', { user_id: 21 })
      triggerClientEvent('notice.friend_del', { user_id: 22 })
      expect(onFriendDecrease).toHaveBeenCalledWith('20')
      expect(onFriendDecrease).toHaveBeenCalledWith('21')
      expect(onFriendDecrease).toHaveBeenCalledWith('22')
    })

    it('should handle poke', () => {
      const onPoke = mock()
      adapter.on('poke', onPoke)
      // Group poke
      triggerClientEvent('notice.notify.poke', {
        group_id: 50,
        user_id: 60,
        target_id: 70,
      })
      expect(onPoke).toHaveBeenCalledWith('50', '60', '70')

      // Private poke (group_id missing)
      triggerClientEvent('notice.notify.poke', { user_id: 60, target_id: 70 })
      expect(onPoke).toHaveBeenCalledWith('60', '60', '70')
    })

    it('should handle input status notices', () => {
      const onInputStatus = mock()
      adapter.on('input.status', onInputStatus)

      triggerClientEvent('notice.notify.input_status', {
        user_id: 60,
        group_id: 50,
        status_text: 'typing',
      })
      expect(onInputStatus).toHaveBeenCalledWith(
        expect.objectContaining({
          chatId: '50',
          chatType: 'group',
          userId: '60',
          typing: true,
        }),
      )

      triggerClientEvent('notice.input_status', {
        user_id: 60,
        status_text: '',
      })
      expect(onInputStatus).toHaveBeenCalledWith(
        expect.objectContaining({
          chatId: '60',
          chatType: 'private',
          userId: '60',
          typing: false,
        }),
      )
    })
  })

  describe('request Events', () => {
    it('should handle friend request', () => {
      const onRequest = mock()
      adapter.on('request.friend', onRequest)
      triggerClientEvent('request.friend', {
        flag: 'f1',
        user_id: 33,
        comment: 'hi',
        time: 123,
      })
      expect(onRequest).toHaveBeenCalledWith({
        flag: 'f1',
        userId: '33',
        comment: 'hi',
        timestamp: 123000,
      })
    })

    it('should handle group request', () => {
      const onRequest = mock()
      adapter.on('request.group', onRequest)
      triggerClientEvent('request.group', {
        flag: 'g1',
        group_id: 44,
        user_id: 55,
        sub_type: 'add',
        comment: 'join',
        time: 456,
      })
      expect(onRequest).toHaveBeenCalledWith({
        flag: 'g1',
        groupId: '44',
        userId: '55',
        subType: 'add',
        comment: 'join',
        timestamp: 456000,
      })
    })
  })

  describe('message Operations', () => {
    it('should send group message with conversion', async () => {
      const msg: any = { chat: { type: 'group' }, content: 'hello' }
      mockMessageConverter.toNapCat.mockResolvedValue(['converted'])
      mockNapLinkInstance.sendMessage.mockResolvedValue({ message_id: 12345 })

      const receipt = await adapter.sendMessage('100', msg)

      expect(mockMessageConverter.toNapCat).toHaveBeenCalledWith(msg)
      expect(mockNapLinkInstance.sendMessage).toHaveBeenCalledWith({
        group_id: 100,
        message: ['converted'],
      })
      expect(receipt).toEqual(
        expect.objectContaining({
          messageId: '12345',
          timestamp: expect.any(Number),
          success: true,
          seq: 12345,
        }),
      )
    })

    it('should send private message with pre-converted segments', async () => {
      const msg: any = {
        chat: { type: 'private' },
        content: ['pre'],
        __napCatSegments: true,
      }
      mockNapLinkInstance.sendMessage.mockResolvedValue({ message_id: 67890 })

      const receipt = await adapter.sendMessage('200', msg)

      expect(mockMessageConverter.toNapCat).not.toHaveBeenCalled()
      expect(mockNapLinkInstance.sendMessage).toHaveBeenCalledWith({
        user_id: 200,
        message: ['pre'],
      })
      expect(receipt).toEqual(
        expect.objectContaining({
          messageId: '67890',
          timestamp: expect.any(Number),
          success: true,
          seq: 67890,
        }),
      )
    })

    it('should enrich sent message receipts from getMessage when send result is sparse', async () => {
      const msg: any = {
        chat: { type: 'private' },
        content: ['pre'],
        __napCatSegments: true,
      }
      mockNapLinkInstance.sendMessage.mockResolvedValue({ message_id: 67890 })
      mockNapLinkInstance.getMessage.mockResolvedValue({
        message_id: 67890,
        time: 123456,
        rand: 999,
        sender: { user_id: 123456 },
      })

      const receipt = await adapter.sendMessage('200', msg)

      expect(mockNapLinkInstance.getMessage).toHaveBeenCalledWith('67890')
      expect(receipt).toEqual(
        expect.objectContaining({
          messageId: '67890',
          seq: 67890,
          rand: 999,
          time: 123456,
          senderId: '123456',
        }),
      )
    })

    it('should handle sendMessage error', async () => {
      // Use __napCatSegments to bypass converter and force error in sendMessage call
      mockNapLinkInstance.sendMessage.mockRejectedValue(new Error('Send fail'))

      const receipt = await adapter.sendMessage('300', {
        chat: { type: 'private' },
        content: [],
        __napCatSegments: true,
      } as any)
      expect(receipt).toEqual({
        messageId: '',
        timestamp: expect.any(Number),
        success: false,
        error: 'Send fail',
      })
    })

    it('should send group forward message with configurable timeout', async () => {
      const previousTimeout = bunEnv.NAPCAT_FORWARD_TIMEOUT_MS
      bunEnv.NAPCAT_FORWARD_TIMEOUT_MS = '900000'

      try {
        mockNapLinkInstance.sendGroupForwardMessage.mockResolvedValue({
          message_id: 111,
        })
        const receipt = await adapter.sendGroupForwardMsg('400', [])
        expect(
          mockNapLinkInstance.sendGroupForwardMessage,
        ).toHaveBeenCalledWith('400', [], {
          timeout: 900000,
          retries: 0,
        })
        expect(receipt).toEqual(
          expect.objectContaining({
            messageId: '111',
            timestamp: expect.any(Number),
            success: true,
            seq: 111,
          }),
        )

        mockNapLinkInstance.sendGroupForwardMessage.mockRejectedValue(
          new Error('Fail'),
        )
        const receipt2 = await adapter.sendGroupForwardMsg('400', [])
        expect(receipt2.success).toBe(false)
      } finally {
        if (previousTimeout === undefined) {
          delete bunEnv.NAPCAT_FORWARD_TIMEOUT_MS
        } else {
          bunEnv.NAPCAT_FORWARD_TIMEOUT_MS = previousTimeout
        }
      }
    })

    it('should recall message', async () => {
      await adapter.recallMessage('555')
      expect(mockNapLinkInstance.deleteMessage).toHaveBeenCalledWith('555')
    })

    it('should get message', async () => {
      mockNapLinkInstance.getMessage.mockResolvedValue({ raw: 'msg' })
      mockMessageConverter.fromNapCat.mockReturnValue({ id: 'mapped' })

      const res = await adapter.getMessage('666')
      expect(mockNapLinkInstance.getMessage).toHaveBeenCalledWith('666')
      expect(mockMessageConverter.fromNapCat).toHaveBeenCalledWith({
        raw: 'msg',
      })
      expect(res).toEqual({ id: 'mapped' })

      mockNapLinkInstance.getMessage.mockRejectedValue(new Error('Not found'))
      const res2 = await adapter.getMessage('777')
      expect(res2).toBeNull()
    })

    it('should get forward message with hydration', async () => {
      const nodes = [
        {
          message: [{ type: 'image', data: { file: 'img.jpg' } }],
          sender: { card: 'A', nickname: 'A', user_id: 1 },
          message_id: 1,
          time: 1,
          raw_message: 'x',
          message_type: 'group',
          group_id: 100,
        },
        {
          message: null, // should handle empty/null
          sender: { card: '', nickname: 'B', user_id: 2 },
          message_id: 2,
          time: 2,
          raw_message: 'y',
          message_type: 'private',
        },
      ]
      mockNapLinkInstance.getForwardMessage.mockResolvedValue({
        messages: nodes,
      })
      const expected = napCatForwardMultiple(nodes as any)

      const res = await adapter.getForwardMsg('888')

      // normalizeMediaIds and hydrateMessage should be called
      // normalizeMediaIds modifies 'message' in place, hard to check directly unless we check hydrate call arg
      expect(mockNapLinkInstance.hydrateMessage).toHaveBeenCalled()
      expect(res).toEqual(expected)
    })

    it('should get file', async () => {
      mockNapLinkInstance.getFile.mockResolvedValue({ url: 'u' })
      await adapter.getFile('/path') // normalized
      expect(mockNapLinkInstance.getFile).toHaveBeenCalledWith('path')

      mockNapLinkInstance.getFile.mockRejectedValue(new Error('e'))
      expect(await adapter.getFile('p')).toBeNull()
    })
  })

  describe('info & API Methods', () => {
    it('should get friend list', async () => {
      mockNapLinkInstance.getFriendList.mockResolvedValue([
        { user_id: 1, nickname: 'n1', remark: 'r1' },
      ])
      const list = await adapter.getFriendList()
      expect(list).toEqual([{ id: '1', name: 'n1' }])
    })

    it('should get group list', async () => {
      mockNapLinkInstance.getGroupList.mockResolvedValue([
        { group_id: 10, group_name: 'g1' },
      ])
      const list = await adapter.getGroupList()
      expect(list).toEqual([{ id: '10', type: 'group', name: 'g1' }])
    })

    it('should get group member list', async () => {
      mockNapLinkInstance.getGroupMemberList.mockResolvedValue([
        { user_id: 2, card: 'c2', nickname: 'n2' },
      ])
      const list = await adapter.getGroupMemberList('10')
      expect(mockNapLinkInstance.getGroupMemberList).toHaveBeenCalledWith('10')
      expect(list).toEqual([{ id: '2', name: 'c2' }])
    })

    it('should get friend info', async () => {
      mockNapLinkInstance.getStrangerInfo.mockResolvedValue({
        user_id: 3,
        nickname: 'n3',
      })
      const info = await adapter.getFriendInfo('3')
      expect(info).toEqual({ id: '3', name: 'n3' })

      mockNapLinkInstance.getStrangerInfo.mockRejectedValue(new Error('no'))
      expect(await adapter.getFriendInfo('4')).toBeNull()
    })

    it('should get group info', async () => {
      mockNapLinkInstance.getGroupInfo.mockResolvedValue({
        group_id: 11,
        group_name: 'g11',
      })
      const info = await adapter.getGroupInfo('11')
      expect(info).toEqual({ id: '11', type: 'group', name: 'g11' })

      mockNapLinkInstance.getGroupInfo.mockRejectedValue(new Error('no'))
      expect(await adapter.getGroupInfo('12')).toBeNull()
    })

    it('should pass through basic API calls', async () => {
      await adapter.getGroupMemberInfo('1', '2')
      expect(mockNapLinkInstance.getGroupMemberInfo).toHaveBeenCalledWith(
        '1',
        '2',
      )

      await adapter.getUserInfo('3')
      expect(mockNapLinkInstance.getStrangerInfo).toHaveBeenCalledWith('3')

      await adapter.login()
      expect(mockNapLinkInstance.connect).toHaveBeenCalled()

      await adapter.logout()
      expect(mockNapLinkInstance.disconnect).toHaveBeenCalled()

      await adapter.destroy()
      expect(mockNapLinkInstance.disconnect).toHaveBeenCalled()

      await adapter.callApi('method', { a: 1 })
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('method', {
        a: 1,
      })
    })

    it('should handle ban/kick user', async () => {
      await adapter.banUser('g', 'u', 100)
      expect(mockNapLinkInstance.setGroupBan).toHaveBeenCalledWith(
        'g',
        'u',
        100,
      )

      await adapter.unbanUser('g', 'u')
      expect(mockNapLinkInstance.unsetGroupBan).toHaveBeenCalledWith('g', 'u')

      await adapter.kickUser('g', 'u', true)
      expect(mockNapLinkInstance.setGroupKick).toHaveBeenCalledWith(
        'g',
        'u',
        true,
      )

      await adapter.setGroupCard('g', 'u', 'card')
      expect(mockNapLinkInstance.setGroupCard).toHaveBeenCalledWith(
        'g',
        'u',
        'card',
      )
    })

    it('should handle advanced group config', async () => {
      await adapter.setGroupWholeBan('g', true)
      expect(mockNapLinkInstance.setGroupWholeBan).toHaveBeenCalledWith(
        'g',
        true,
      )

      await adapter.setGroupAdmin('g', 'u', true)
      expect(mockNapLinkInstance.setGroupAdmin).toHaveBeenCalledWith(
        'g',
        'u',
        true,
      )

      await adapter.setGroupName('g', 'name')
      expect(mockNapLinkInstance.setGroupName).toHaveBeenCalledWith('g', 'name')

      await adapter.setGroupSpecialTitle('g', 'u', 'title', 10)
      expect(mockNapLinkInstance.setGroupSpecialTitle).toHaveBeenCalledWith(
        'g',
        'u',
        'title',
        10,
      )
    })

    it('should handle requests', async () => {
      await adapter.handleFriendRequest('f', true, 'rem')
      expect(mockNapLinkInstance.handleFriendRequest).toHaveBeenCalledWith(
        'f',
        true,
        'rem',
      )

      await adapter.handleGroupRequest('g', 'add', false, 'reason')
      expect(mockNapLinkInstance.handleGroupRequest).toHaveBeenCalledWith(
        'g',
        'add',
        false,
        'reason',
      )
    })

    it('should send like and get honor', async () => {
      await adapter.sendLike('u', 5)
      expect(mockNapLinkInstance.sendLike).toHaveBeenCalledWith('u', 5)

      await adapter.getGroupHonorInfo('g', 'all')
      expect(mockNapLinkInstance.getGroupHonorInfo).toHaveBeenCalledWith(
        'g',
        'all',
      )
    })
    it('should delegate all API methods', async () => {
      const methods = [
        'getStrangerInfo',
        'getVersionInfo',
        'hydrateMedia',
        'getImage',
        'getRecord',
        'sendPrivateMessage',
        'sendGroupMessage',
        'setEssenceMessage',
        'deleteEssenceMessage',
        'getEssenceMessageList',
        'markMessageAsRead',
        'getGroupAtAllRemain',
        'getGroupSystemMsg',
        'setGroupLeave',
        'setGroupAnonymousBan',
        'uploadGroupFile',
        'uploadPrivateFile',
        'setGroupPortrait',
        'getGroupFileSystemInfo',
        'getGroupRootFiles',
        'getGroupFilesByFolder',
        'getGroupFileUrl',
        'deleteGroupFile',
        'createGroupFileFolder',
        'deleteGroupFolder',
        'downloadFile',
        'uploadFileStream',
        'getUploadStreamStatus',
        'sendGroupPoke',
        'sendFriendPoke',
        'sendPoke',
        'markGroupMsgAsRead',
        'markPrivateMsgAsRead',
        'markAllMsgAsRead',
        'getGroupMsgHistory',
        'getFriendMsgHistory',
        'getRecentContact',
        'downloadFileStreamToFile',
        'downloadFileImageStreamToFile',
        'downloadFileRecordStreamToFile',
        'cleanStreamTempFile',
        'getOnlineClients',
        'getRobotUinRange',
        'canSendImage',
        'canSendRecord',
        'getCookies',
        'getCsrfToken',
        'getCredentials',
        'setInputStatus',
        'ocrImage',
        'translateEn2zh',
        'checkUrlSafely',
        'handleQuickOperation',
        'getModelShow',
        'setModelShow',
        'getPacketStatus',
        'getRkeyEx',
        'getRkeyServer',
        'getRkey',
        'setFriendRemark',
        'deleteFriend',
        'getUnidirectionalFriendList',
        'setGroupRemark',
        'getGroupInfoEx',
        'getGroupDetailInfo',
        'getGroupIgnoredNotifies',
        'getGroupShutList',
        'sendPrivateForwardMessage',
        'forwardFriendSingleMsg',
        'forwardGroupSingleMsg',
        'sendForwardMsg',
        'sendGroupNotice',
        'getGroupNotice',
        'delGroupNotice',
        'setOnlineStatus',
        'setDiyOnlineStatus',
        'sendArkShare',
        'sendGroupArkShare',
        'getMiniAppArk',
        'getAiCharacters',
        'getAiRecord',
        'sendGroupAiRecord',
        'setGroupSign',
        'sendGroupSign',
        'getClientkey',
        'clickInlineKeyboardButton',
      ]

      for (const method of methods) {
        // Ensure mock exists
        expect(mockNapLinkInstance.api).toHaveProperty(method)

        // Mock return value
        ;(mockNapLinkInstance.api as any)[method].mockResolvedValue('success')

        // Call adapter method (safely cast to any)
        const res = await (adapter as any)[method]('arg')

        // Verify delegation
        expect((mockNapLinkInstance.api as any)[method]).toHaveBeenCalled()
        expect(res).toBe('success')
      }
    })
  })

  describe('wrapper Error Handling', () => {
    it('should handle banUser error', async () => {
      mockNapLinkInstance.setGroupBan.mockRejectedValue(new Error('fail'))
      await expect(adapter.banUser('g', 'u', 100)).rejects.toThrow('fail')
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle unbanUser error', async () => {
      mockNapLinkInstance.unsetGroupBan.mockRejectedValue(new Error('fail'))
      await expect(adapter.unbanUser('g', 'u')).rejects.toThrow('fail')
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle kickUser error', async () => {
      mockNapLinkInstance.setGroupKick.mockRejectedValue(new Error('fail'))
      await expect(adapter.kickUser('g', 'u')).rejects.toThrow('fail')
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle setGroupCard error', async () => {
      mockNapLinkInstance.setGroupCard.mockRejectedValue(new Error('fail'))
      await expect(adapter.setGroupCard('g', 'u', '')).rejects.toThrow('fail')
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle setGroupWholeBan error', async () => {
      mockNapLinkInstance.setGroupWholeBan.mockRejectedValue(
        new Error('upstream'),
      )
      await expect(adapter.setGroupWholeBan('g', true)).rejects.toThrow(
        '设置全员禁言失败: upstream',
      )
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle setGroupAdmin error', async () => {
      mockNapLinkInstance.setGroupAdmin.mockRejectedValue(new Error('upstream'))
      await expect(adapter.setGroupAdmin('g', 'u', true)).rejects.toThrow(
        '设置管理员失败: upstream',
      )
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle setGroupName error', async () => {
      mockNapLinkInstance.setGroupName.mockRejectedValue(new Error('upstream'))
      await expect(adapter.setGroupName('g', 'n')).rejects.toThrow(
        '修改群名失败: upstream',
      )
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle setGroupSpecialTitle error', async () => {
      mockNapLinkInstance.setGroupSpecialTitle.mockRejectedValue(
        new Error('upstream'),
      )
      await expect(adapter.setGroupSpecialTitle('g', 'u', 't')).rejects.toThrow(
        '设置专属头衔失败: upstream',
      )
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle handleFriendRequest error', async () => {
      mockNapLinkInstance.handleFriendRequest.mockRejectedValue(
        new Error('upstream'),
      )
      await expect(adapter.handleFriendRequest('f', true)).rejects.toThrow(
        '处理好友申请失败: upstream',
      )
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle handleGroupRequest error', async () => {
      mockNapLinkInstance.handleGroupRequest.mockRejectedValue(
        new Error('upstream'),
      )
      await expect(
        adapter.handleGroupRequest('g', 'add', true),
      ).rejects.toThrow('处理加群申请失败: upstream')
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle sendLike error', async () => {
      mockNapLinkInstance.sendLike.mockRejectedValue(new Error('upstream'))
      await expect(adapter.sendLike('u', 1)).rejects.toThrow(
        '点赞失败: upstream',
      )
      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should validate sendLike times', async () => {
      await expect(adapter.sendLike('u', 0)).rejects.toThrow(
        '点赞次数必须在1-10之间',
      )
      await expect(adapter.sendLike('u', 11)).rejects.toThrow(
        '点赞次数必须在1-10之间',
      )
    })

    it('should handle getGroupHonorInfo error', async () => {
      mockNapLinkInstance.getGroupHonorInfo.mockRejectedValue(
        new Error('upstream'),
      )
      await expect(adapter.getGroupHonorInfo('g')).rejects.toThrow(
        '获取群荣誉信息失败: upstream',
      )
      await expect(adapter.getGroupHonorInfo('g')).rejects.toThrow(
        '获取群荣誉信息失败: upstream',
      )
      expect(mockLogger.error).toHaveBeenCalled()
    })
  })

  describe('aPI Fallbacks', () => {
    // Map of method name to expected callApi name and args
    const fallbacks: Record<string, [string, any]> = {
      getGroupShutList: ['get_group_shut_list', { group_id: 'g' }],
      sendPrivateForwardMessage: ['send_private_forward_msg', { u: 1 }],
      forwardFriendSingleMsg: [
        'forward_friend_single_msg',
        { user_id: 'u', message_id: 'm' },
      ],
      forwardGroupSingleMsg: [
        'forward_group_single_msg',
        { group_id: 'g', message_id: 'm' },
      ],
      sendForwardMsg: ['send_forward_msg', { f: 1 }],
      sendGroupNotice: ['_send_group_notice', { n: 1 }],
      getGroupNotice: ['_get_group_notice', { group_id: 'g' }],
      // delGroupNotice requires notice_id cast to number
      // setOnlineStatus, setDiyOnlineStatus have simpler args
      sendArkShare: ['send_ark_share', { a: 1 }],
      sendGroupArkShare: ['send_group_ark_share', { group_id: 'g' }],
      getMiniAppArk: ['get_mini_app_ark', { m: 1 }],
      getAiCharacters: ['get_ai_characters', { group_id: 'g', chat_type: 1 }],
      getAiRecord: [
        'get_ai_record',
        { group_id: 'g', character: 'c', text: 't' },
      ],
      sendGroupAiRecord: [
        'send_group_ai_record',
        { group_id: 'g', character: 'c', text: 't' },
      ],
      setGroupSign: ['set_group_sign', { group_id: 'g' }],
      sendGroupSign: ['send_group_sign', { group_id: 'g' }],
      getClientkey: ['get_clientkey', undefined], // no args
      clickInlineKeyboardButton: ['click_inline_keyboard_button', { b: 1 }],
    }

    it('should fallback to callApi when method missing', async () => {
      // Temporarily remove methods from api
      const api: any = mockNapLinkInstance.api
      const backup: any = {}
      for (const k of Object.keys(fallbacks)) {
        backup[k] = api[k]
        api[k] = undefined
      }

      // Test each
      for (const [method, [apiName, args]] of Object.entries(fallbacks)) {
        try {
          // Construct args based on method signature
          // This is a bit hacky, we try to pass reasonable args
          // If method matches key in fallbacks map
          if (
            method === 'getGroupShutList' ||
            method === 'getGroupNotice' ||
            method === 'sendGroupArkShare' ||
            method === 'setGroupSign' ||
            method === 'sendGroupSign'
          ) {
            await (adapter as any)[method]('g')
          } else if (method === 'forwardFriendSingleMsg') {
            await (adapter as any)[method]('u', 'm')
          } else if (method === 'forwardGroupSingleMsg') {
            await (adapter as any)[method]('g', 'm')
          } else if (method === 'getAiCharacters') {
            await (adapter as any)[method]('g') // chatType default 1
          } else if (
            method === 'getAiRecord' ||
            method === 'sendGroupAiRecord'
          ) {
            await (adapter as any)[method]('g', 'c', 't')
          } else if (method === 'getClientkey') {
            await (adapter as any)[method]()
          } else {
            // Params object
            await (adapter as any)[method](args)
          }

          if (args) {
            expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
              apiName,
              expect.objectContaining(args),
            )
          } else {
            expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(apiName)
          }
        } catch (e) {
          throw new Error(`Fallback test failed for ${method}: ${e}`)
        }
      }

      // Restore
      Object.assign(api, backup)
    })

    it('should fallback for delGroupNotice', async () => {
      ;(mockNapLinkInstance.api as any).delGroupNotice = undefined
      await adapter.delGroupNotice('g', '123')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        '_del_group_notice',
        { group_id: 'g', notice_id: 123 },
      )
      ;(mockNapLinkInstance.api as any).delGroupNotice = mock()
    })

    it('should fallback for setOnlineStatus', async () => {
      ;(mockNapLinkInstance.api as any).setOnlineStatus = undefined
      await adapter.setOnlineStatus(1, 2, 3)
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'set_online_status',
        { status: 1, ext_status: 2, battery_status: 3 },
      )
      ;(mockNapLinkInstance.api as any).setOnlineStatus = mock()
    })

    it('should fallback for setDiyOnlineStatus', async () => {
      ;(mockNapLinkInstance.api as any).setDiyOnlineStatus = undefined
      await adapter.setDiyOnlineStatus(1, 'w', 2)
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'set_diy_online_status',
        { face_id: 1, wording: 'w', face_type: 2 },
      )
      ;(mockNapLinkInstance.api as any).setDiyOnlineStatus = mock()
    })

    it('should fallback for setGroupRemark', async () => {
      ;(mockNapLinkInstance.api as any).setGroupRemark = undefined
      await adapter.setGroupRemark('g', 'remark')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'set_group_remark',
        { group_id: 'g', remark: 'remark' },
      )
      ;(mockNapLinkInstance.api as any).setGroupRemark = mock()
    })

    it('should fallback for getGroupInfoEx', async () => {
      ;(mockNapLinkInstance.api as any).getGroupInfoEx = undefined
      await adapter.getGroupInfoEx('g')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_group_info_ex',
        { group_id: 'g' },
      )
      ;(mockNapLinkInstance.api as any).getGroupInfoEx = mock()
    })

    it('should fallback for getGroupDetailInfo', async () => {
      ;(mockNapLinkInstance.api as any).getGroupDetailInfo = undefined
      await adapter.getGroupDetailInfo('g')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_group_detail_info',
        { group_id: 'g' },
      )
      ;(mockNapLinkInstance.api as any).getGroupDetailInfo = mock()
    })

    it('should fallback for getGroupIgnoredNotifies', async () => {
      ;(mockNapLinkInstance.api as any).getGroupIgnoredNotifies = undefined
      await adapter.getGroupIgnoredNotifies()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_group_ignored_notifies',
      )
      ;(mockNapLinkInstance.api as any).getGroupIgnoredNotifies = mock()
    })

    it('should fallback for getRkeyEx', async () => {
      ;(mockNapLinkInstance.api as any).getRkeyEx = undefined
      await adapter.getRkeyEx()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('get_rkey')
      ;(mockNapLinkInstance.api as any).getRkeyEx = mock()
    })

    it('should fallback for getRkeyServer', async () => {
      ;(mockNapLinkInstance.api as any).getRkeyServer = undefined
      await adapter.getRkeyServer()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_rkey_server',
      )
      ;(mockNapLinkInstance.api as any).getRkeyServer = mock()
    })

    it('should fallback for getRkey', async () => {
      ;(mockNapLinkInstance.api as any).getRkey = undefined
      await adapter.getRkey()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('nc_get_rkey')
      ;(mockNapLinkInstance.api as any).getRkey = mock()
    })

    it('should fallback for setFriendRemark', async () => {
      ;(mockNapLinkInstance.api as any).setFriendRemark = undefined
      await adapter.setFriendRemark('u', 'remark')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'set_friend_remark',
        { user_id: 'u', remark: 'remark' },
      )
      ;(mockNapLinkInstance.api as any).setFriendRemark = mock()
    })

    it('should fallback for deleteFriend', async () => {
      ;(mockNapLinkInstance.api as any).deleteFriend = undefined
      await adapter.deleteFriend('u')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'delete_friend',
        { user_id: 'u' },
      )
      ;(mockNapLinkInstance.api as any).deleteFriend = mock()
    })

    it('should fallback for getUnidirectionalFriendList', async () => {
      ;(mockNapLinkInstance.api as any).getUnidirectionalFriendList = undefined
      await adapter.getUnidirectionalFriendList()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_unidirectional_friend_list',
      )
      ;(mockNapLinkInstance.api as any).getUnidirectionalFriendList = mock()
    })

    it('should fallback for handleQuickOperation', async () => {
      ;(mockNapLinkInstance.api as any).handleQuickOperation = undefined
      await adapter.handleQuickOperation({ ctx: 'test' }, { op: 'approve' })
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        '.handle_quick_operation',
        { context: { ctx: 'test' }, operation: { op: 'approve' } },
      )
      ;(mockNapLinkInstance.api as any).handleQuickOperation = mock()
    })

    it('should fallback for getModelShow', async () => {
      ;(mockNapLinkInstance.api as any).getModelShow = undefined
      await adapter.getModelShow('model1')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        '_get_model_show',
        { model: 'model1' },
      )
      ;(mockNapLinkInstance.api as any).getModelShow = mock()
    })

    it('should fallback for setModelShow', async () => {
      ;(mockNapLinkInstance.api as any).setModelShow = undefined
      await adapter.setModelShow('model1', 'show1')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        '_set_model_show',
        { model: 'model1', model_show: 'show1' },
      )
      ;(mockNapLinkInstance.api as any).setModelShow = mock()
    })

    it('should fallback for getPacketStatus', async () => {
      ;(mockNapLinkInstance.api as any).getPacketStatus = undefined
      await adapter.getPacketStatus()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'nc_get_packet_status',
      )
      ;(mockNapLinkInstance.api as any).getPacketStatus = mock()
    })

    it('should fallback for setInputStatus', async () => {
      ;(mockNapLinkInstance.api as any).setInputStatus = undefined
      await adapter.setInputStatus('u', 1)
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'set_input_status',
        { user_id: 'u', event_type: 1, eventType: 1 },
      )
      ;(mockNapLinkInstance.api as any).setInputStatus = mock()
    })

    it('should fallback for ocrImage', async () => {
      ;(mockNapLinkInstance.api as any).ocrImage = undefined
      await adapter.ocrImage('img.jpg', false)
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('ocr_image', {
        image: 'img.jpg',
      })
      ;(mockNapLinkInstance.api as any).ocrImage = mock()
    })

    it('should fallback for translateEn2zh', async () => {
      ;(mockNapLinkInstance.api as any).translateEn2zh = undefined
      await adapter.translateEn2zh(['hello', 'world'])
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'translate_en2zh',
        { words: ['hello', 'world'] },
      )
      ;(mockNapLinkInstance.api as any).translateEn2zh = mock()
    })

    it('should fallback for checkUrlSafely', async () => {
      ;(mockNapLinkInstance.api as any).checkUrlSafely = undefined
      await adapter.checkUrlSafely('https://example.com')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'check_url_safely',
        { url: 'https://example.com' },
      )
      ;(mockNapLinkInstance.api as any).checkUrlSafely = mock()
    })

    it('should fallback for canSendRecord', async () => {
      ;(mockNapLinkInstance.api as any).canSendRecord = undefined
      await adapter.canSendRecord()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'can_send_record',
      )
      ;(mockNapLinkInstance.api as any).canSendRecord = mock()
    })

    it('should fallback for getCookies', async () => {
      ;(mockNapLinkInstance.api as any).getCookies = undefined
      await adapter.getCookies('example.com')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('get_cookies', {
        domain: 'example.com',
      })
      ;(mockNapLinkInstance.api as any).getCookies = mock()
    })

    it('should fallback for getCsrfToken', async () => {
      ;(mockNapLinkInstance.api as any).getCsrfToken = undefined
      await adapter.getCsrfToken()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('get_csrf_token')
      ;(mockNapLinkInstance.api as any).getCsrfToken = mock()
    })

    it('should fallback for getCredentials', async () => {
      ;(mockNapLinkInstance.api as any).getCredentials = undefined
      await adapter.getCredentials('example.com')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_credentials',
        { domain: 'example.com' },
      )
      ;(mockNapLinkInstance.api as any).getCredentials = mock()
    })

    it('should fallback for getOnlineClients', async () => {
      ;(mockNapLinkInstance.api as any).getOnlineClients = undefined
      await adapter.getOnlineClients(true)
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_online_clients',
        { no_cache: true },
      )
      ;(mockNapLinkInstance.api as any).getOnlineClients = mock()
    })

    it('should fallback for getRobotUinRange', async () => {
      ;(mockNapLinkInstance.api as any).getRobotUinRange = undefined
      await adapter.getRobotUinRange()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_robot_uin_range',
      )
      ;(mockNapLinkInstance.api as any).getRobotUinRange = mock()
    })

    it('should fallback for canSendImage', async () => {
      ;(mockNapLinkInstance.api as any).canSendImage = undefined
      await adapter.canSendImage()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('can_send_image')
      ;(mockNapLinkInstance.api as any).canSendImage = mock()
    })

    it('should throw error for cleanStreamTempFile when not available', async () => {
      ;(mockNapLinkInstance.api as any).cleanStreamTempFile = undefined
      await expect(adapter.cleanStreamTempFile()).rejects.toThrow(
        'cleanStreamTempFile is not available',
      )
      ;(mockNapLinkInstance.api as any).cleanStreamTempFile = mock()
    })

    it('should fallback for getRecentContact', async () => {
      ;(mockNapLinkInstance.api as any).getRecentContact = undefined
      await adapter.getRecentContact(10)
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_recent_contact',
        { count: 10 },
      )
      ;(mockNapLinkInstance.api as any).getRecentContact = mock()
    })

    it('should throw error for downloadFileStreamToFile when not available', async () => {
      ;(mockNapLinkInstance.api as any).downloadFileStreamToFile = undefined
      await expect(adapter.downloadFileStreamToFile('file123')).rejects.toThrow(
        'downloadFileStreamToFile is not available',
      )
      ;(mockNapLinkInstance.api as any).downloadFileStreamToFile = mock()
    })

    it('should throw error for downloadFileImageStreamToFile when not available', async () => {
      ;(mockNapLinkInstance.api as any).downloadFileImageStreamToFile =
        undefined
      await expect(
        adapter.downloadFileImageStreamToFile('img123'),
      ).rejects.toThrow('downloadFileImageStreamToFile is not available')
      ;(mockNapLinkInstance.api as any).downloadFileImageStreamToFile = mock()
    })

    it('should throw error for downloadFileRecordStreamToFile when not available', async () => {
      ;(mockNapLinkInstance.api as any).downloadFileRecordStreamToFile =
        undefined
      await expect(
        adapter.downloadFileRecordStreamToFile('rec123'),
      ).rejects.toThrow('downloadFileRecordStreamToFile is not available')
      ;(mockNapLinkInstance.api as any).downloadFileRecordStreamToFile = mock()
    })

    it('should fallback for markPrivateMsgAsRead', async () => {
      ;(mockNapLinkInstance.api as any).markPrivateMsgAsRead = undefined
      await adapter.markPrivateMsgAsRead('u123')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'mark_private_msg_as_read',
        { user_id: 'u123' },
      )
      ;(mockNapLinkInstance.api as any).markPrivateMsgAsRead = mock()
    })

    it('should fallback for markAllMsgAsRead', async () => {
      ;(mockNapLinkInstance.api as any).markAllMsgAsRead = undefined
      await adapter.markAllMsgAsRead()
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        '_mark_all_as_read',
      )
      ;(mockNapLinkInstance.api as any).markAllMsgAsRead = mock()
    })

    it('should fallback for getGroupMsgHistory', async () => {
      ;(mockNapLinkInstance.api as any).getGroupMsgHistory = undefined
      const params = { group_id: 'g123', message_seq: 100, count: 20 }
      await adapter.getGroupMsgHistory(params)
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_group_msg_history',
        params,
      )
      ;(mockNapLinkInstance.api as any).getGroupMsgHistory = mock()
    })

    it('should fallback for getFriendMsgHistory', async () => {
      ;(mockNapLinkInstance.api as any).getFriendMsgHistory = undefined
      const params = { user_id: 'u123', message_seq: 100, count: 20 }
      await adapter.getFriendMsgHistory(params)
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'get_friend_msg_history',
        params,
      )
      ;(mockNapLinkInstance.api as any).getFriendMsgHistory = mock()
    })

    it('should fallback for sendGroupPoke', async () => {
      ;(mockNapLinkInstance.api as any).sendGroupPoke = undefined
      await adapter.sendGroupPoke('g123', 'u456')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('group_poke', {
        group_id: 'g123',
        user_id: 'u456',
      })
      ;(mockNapLinkInstance.api as any).sendGroupPoke = mock()
    })

    it('should fallback for sendFriendPoke', async () => {
      ;(mockNapLinkInstance.api as any).sendFriendPoke = undefined
      await adapter.sendFriendPoke('u123')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('friend_poke', {
        user_id: 'u123',
      })
      ;(mockNapLinkInstance.api as any).sendFriendPoke = mock()
    })

    it('should fallback for sendPoke with groupId', async () => {
      ;(mockNapLinkInstance.api as any).sendPoke = undefined
      await adapter.sendPoke('u123', 'g456')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith('send_poke', {
        group_id: 'g456',
        target_id: 'u123',
      })
      ;(mockNapLinkInstance.api as any).sendPoke = mock()
    })

    it('should fallback for markGroupMsgAsRead', async () => {
      ;(mockNapLinkInstance.api as any).markGroupMsgAsRead = undefined
      await adapter.markGroupMsgAsRead('g123')
      expect(mockNapLinkInstance.callApi).toHaveBeenCalledWith(
        'mark_group_msg_as_read',
        { group_id: 'g123' },
      )
      ;(mockNapLinkInstance.api as any).markGroupMsgAsRead = mock()
    })
  })

  describe('edge Cases', () => {
    it('should handle getGroupMemberInfo error', async () => {
      mockNapLinkInstance.getGroupMemberInfo.mockRejectedValueOnce(
        new Error('Not found'),
      )
      const result = await adapter.getGroupMemberInfo('g123', 'u456')
      expect(result).toBeNull()
    })

    it('should handle getUserInfo error', async () => {
      mockNapLinkInstance.getStrangerInfo.mockRejectedValueOnce(
        new Error('Not found'),
      )
      const result = await adapter.getUserInfo('u123')
      expect(result).toBeNull()
    })
  })
})
