import type { AppLogger } from '@napgram/logger-kit'
import { db, eq, schema } from '@napgram/db-kit'
import { env } from '@napgram/env-kit'
import { getLogger } from '@napgram/logger-kit'

export default class TelegramSession {
  private log: AppLogger
  private _sessionString?: string

  constructor(private _dbId?: number) {
    this.log = getLogger(`TelegramSession - ${_dbId || 'new'}`)
  }

  public get dbId() {
    return this._dbId
  }

  public get sessionString() {
    return this._sessionString
  }

  async load() {
    this.log.trace('load')

    if (!this._dbId) {
      this.log.debug('Session ID not provided, creating new session entry')
      const entries = await db
        .insert(schema.session)
        .values({
          dcId: env.TG_INITIAL_DCID || 2,
          serverAddress: env.TG_INITIAL_SERVER || '149.154.167.50',
        })
        .returning({ id: schema.session.id })
      const newDbEntry = entries[0]
      this._dbId = newDbEntry?.id
      this.log = getLogger(`TelegramSession - ${this._dbId}`)
      return
    }

    const dbEntry = await db.query.session.findFirst({
      where: eq(schema.session.id, this._dbId),
    })

    if (dbEntry && dbEntry.authKey) {
      // Try to interpret authKey as session string
      const str = new TextDecoder().decode(dbEntry.authKey)
      // Basic validation for mtcute session string (starts with digit or '1'/'2' usually, or base64)
      // mtcute session strings usually start with a DC ID and some alphanumeric chars.
      // GramJS authKey is raw bytes.
      // We'll assume if it looks like a string, it is. Otherwise ignore (force re-login).
      // Allow base64/base64url chars or colon-delimited strings
      if (/^[\w+/=-]+$/.test(str) || str.includes(':')) {
        this._sessionString = str
      } else {
        this.log.warn(
          'Existing authKey does not look like a valid session string. Ignoring.',
        )
      }
    }
  }

  async save(session: string) {
    this.log.trace('save session string')
    this._sessionString = session
    if (this._dbId) {
      await db
        .insert(schema.session)
        .values({
          id: this._dbId,
          dcId: env.TG_INITIAL_DCID || 2,
          serverAddress: env.TG_INITIAL_SERVER || '149.154.167.50',
          authKey: new TextEncoder().encode(session),
        })
        .onConflictDoUpdate({
          target: schema.session.id,
          set: { authKey: new TextEncoder().encode(session) },
        })
    }
  }
}
