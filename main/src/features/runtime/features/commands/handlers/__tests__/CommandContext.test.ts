import type { UnifiedMessage } from '@napgram/message-kit'
import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { CommandContext } from '../CommandContext.js'

function createMessage(
  platform: 'telegram' | 'qq' = 'telegram',
): UnifiedMessage {
  return {
    id: '12345',
    platform,
    sender: {
      id: '999999',
      name: 'TestUser',
    },
    chat: {
      id: '777777',
      type: 'group',
    },
    content: [],
    timestamp: Date.now(),
    metadata: {},
  }
}

describe('commandContext', () => {
  let qqClient: any
  let replyTG: any
  let extractThreadId: any
  let forwardPairs: any
  let context: CommandContext

  beforeEach(() => {
    qqClient = {
      uin: 123456,
      sendMessage: mock().mockResolvedValue({}),
    }
    replyTG = mock().mockResolvedValue(undefined)
    extractThreadId = mock().mockReturnValue(undefined)
    forwardPairs = {
      findByTG: mock(),
      findByQQ: mock(),
    }

    context = new CommandContext(
      { id: 1, forwardPairs } as any,
      {} as any,
      qqClient,
      {} as any,
      {} as any,
      {} as any,
      replyTG,
      extractThreadId,
    )
  })

  it('replyQQ sends a text message via QQ client', async () => {
    await context.replyQQ('888888', 'hello')

    expect(qqClient.sendMessage).toHaveBeenCalledWith(
      '888888',
      expect.objectContaining({
        platform: 'qq',
        chat: { id: '888888', type: 'group' },
        sender: { id: '123456', name: 'Bot' },
        content: [{ type: 'text', data: { text: 'hello' } }],
      }),
    )
  })

  it('replyQQ swallows send failures', async () => {
    qqClient.sendMessage.mockRejectedValueOnce(new Error('fail'))

    await expect(context.replyQQ('888888', 'oops')).resolves.toBeUndefined()
  })

  it('replies both sides for TG when allowed by pair settings', async () => {
    extractThreadId.mockReturnValue(123)
    forwardPairs.findByTG.mockReturnValue({
      id: 1,
      qqRoomId: 222222,
      commandReplyMode: '1',
      commandReplyFilter: 'whitelist',
      commandReplyList: 'help,status',
    })

    const msg = createMessage('telegram')
    await context.replyBoth(msg, 'ok', 'help')

    expect(replyTG).toHaveBeenCalledWith('777777', 'ok', 123)
    expect(qqClient.sendMessage).toHaveBeenCalledWith(
      '222222',
      expect.any(Object),
    )
  })

  it('skips QQ reply when command is filtered out', async () => {
    forwardPairs.findByTG.mockReturnValue({
      id: 2,
      qqRoomId: 333333,
      commandReplyMode: '1',
      commandReplyFilter: 'whitelist',
      commandReplyList: 'help',
    })

    const msg = createMessage('telegram')
    await context.replyBoth(msg, 'nope', 'ban')

    expect(replyTG).toHaveBeenCalledWith('777777', 'nope', undefined)
    expect(qqClient.sendMessage).not.toHaveBeenCalled()
  })

  it('blocks TG reply when QQ command is blacklisted', async () => {
    forwardPairs.findByQQ.mockReturnValue({
      id: 3,
      tgChatId: '555555',
      tgThreadId: 9,
      commandReplyMode: '1',
      commandReplyFilter: 'blacklist',
      commandReplyList: 'help',
    })

    const msg = createMessage('qq')
    await context.replyBoth(msg, 'ok', 'help')

    expect(qqClient.sendMessage).toHaveBeenCalled()
    expect(replyTG).not.toHaveBeenCalled()
  })

  it('replies TG only when no QQ pair found', async () => {
    forwardPairs.findByTG.mockReturnValue(null)
    const msg = createMessage('telegram')
    await context.replyBoth(msg, 'hello')
    expect(replyTG).toHaveBeenCalledWith('777777', 'hello', undefined)
    expect(qqClient.sendMessage).not.toHaveBeenCalled()
  })

  it('skips QQ reply when both-sides disabled', async () => {
    forwardPairs.findByTG.mockReturnValue({
      id: 1,
      qqRoomId: 222222,
      commandReplyMode: '0',
    })
    const msg = createMessage('telegram')
    await context.replyBoth(msg, 'hello')
    expect(replyTG).toHaveBeenCalled()
    expect(qqClient.sendMessage).not.toHaveBeenCalled()
  })

  it('replies QQ only when no TG pair found', async () => {
    forwardPairs.findByQQ.mockReturnValue(null)
    const msg = createMessage('qq')
    await context.replyBoth(msg, 'hello')
    expect(qqClient.sendMessage).toHaveBeenCalled()
    expect(replyTG).not.toHaveBeenCalled()
  })

  it('replies both sides for QQ origin when pair found and both-sides enabled', async () => {
    forwardPairs.findByQQ.mockReturnValue({
      id: 4,
      tgChatId: '666666',
      tgThreadId: undefined,
      commandReplyMode: '1',
      commandReplyFilter: undefined,
      commandReplyList: undefined,
    })
    const msg = createMessage('qq')
    await context.replyBoth(msg, 'hello')
    expect(qqClient.sendMessage).toHaveBeenCalled()
    expect(replyTG).toHaveBeenCalledWith(666666, 'hello', undefined)
  })

  it('skips TG reply when both-sides disabled for QQ origin', async () => {
    forwardPairs.findByQQ.mockReturnValue({
      id: 5,
      tgChatId: '777777',
      commandReplyMode: '0',
    })
    const msg = createMessage('qq')
    await context.replyBoth(msg, 'hello')
    expect(qqClient.sendMessage).toHaveBeenCalled()
    expect(replyTG).not.toHaveBeenCalled()
  })

  it('allows commands not in blacklist', async () => {
    forwardPairs.findByTG.mockReturnValue({
      id: 6,
      qqRoomId: 888888,
      commandReplyMode: '1',
      commandReplyFilter: 'blacklist',
      commandReplyList: 'help',
    })
    const msg = createMessage('telegram')
    await context.replyBoth(msg, 'hello', 'status')
    expect(replyTG).toHaveBeenCalled()
    expect(qqClient.sendMessage).toHaveBeenCalled()
  })

  it('allows all commands when filter/list not set', async () => {
    forwardPairs.findByTG.mockReturnValue({
      id: 7,
      qqRoomId: 999999,
      commandReplyMode: '1',
      commandReplyFilter: undefined,
      commandReplyList: undefined,
    })
    const msg = createMessage('telegram')
    await context.replyBoth(msg, 'hello', 'anything')
    expect(replyTG).toHaveBeenCalled()
    expect(qqClient.sendMessage).toHaveBeenCalled()
  })

  it('allows all commands for unknown filter type', async () => {
    forwardPairs.findByTG.mockReturnValue({
      id: 8,
      qqRoomId: 111111,
      commandReplyMode: '1',
      commandReplyFilter: 'unknown',
      commandReplyList: 'help',
    })
    const msg = createMessage('telegram')
    await context.replyBoth(msg, 'hello', 'help')
    expect(replyTG).toHaveBeenCalled()
    expect(qqClient.sendMessage).toHaveBeenCalled()
  })
})
