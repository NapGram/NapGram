import { normalizeAdminRole, type AdminRole } from './authorization.js'
import { and, db, eq, gt, isNull, lt, or, schema } from './shared-runtime.js'

/**
 * Token 管理器
 * 支持两种认证方式：
 * 1. Access Token - 独立于用户存在，用于 API 访问
 * 2. Session Token - 关联用户，用于会话管理
 */
export class TokenManager {
  /**
   * 生成随机 token
   */
  static generateToken(): string {
    return (
      crypto.randomUUID().replaceAll('-', '') +
      crypto.randomUUID().replaceAll('-', '')
    )
  }

  /**
   * 验证 Access Token
   */
  static async verifyAccessToken(
    token: string,
  ): Promise<{ createdBy?: number } | null> {
    const rows = await db
      .select()
      .from(schema.accessToken)
      .where(
        and(
          eq(schema.accessToken.token, token),
          eq(schema.accessToken.isActive, true),
          or(
            isNull(schema.accessToken.expiresAt),
            gt(schema.accessToken.expiresAt, new Date()),
          ),
        ),
      )
      .limit(1)
    const accessToken = rows[0]

    if (accessToken) {
      // 更新最后使用时间
      await db
        .update(schema.accessToken)
        .set({ lastUsedAt: new Date() })
        .where(eq(schema.accessToken.id, accessToken.id))
        .catch(() => {})
      return { createdBy: accessToken.createdBy ?? undefined }
    }

    return null
  }

  /**
   * 验证 Session Token
   */
  static async verifySessionToken(
    token: string,
  ): Promise<{ userId: number; role: AdminRole } | null> {
    const session = await db.query.adminSession.findFirst({
      where: and(
        eq(schema.adminSession.token, token),
        gt(schema.adminSession.expiresAt, new Date()),
      ),
      with: {
        user: true,
      },
    })

    if (session && session.user.isActive) {
      return {
        userId: session.user.id,
        role: normalizeAdminRole(session.user.role),
      }
    }

    return null
  }

  /**
   * 创建 Access Token
   */
  static async createAccessToken(
    description?: string,
    createdBy?: number,
    expiresAt?: Date,
  ): Promise<string> {
    const token = this.generateToken()

    await db.insert(schema.accessToken).values({
      token,
      description,
      createdBy,
      expiresAt,
      isActive: true,
    })

    return token
  }

  /**
   * 创建 Session Token（用户登录后）
   */
  static async createSessionToken(
    userId: number,
    ipAddress?: string,
    userAgent?: string,
    expiresIn: number = 7 * 24 * 60 * 60 * 1000, // 7 days
  ): Promise<string> {
    const token = this.generateToken()
    const expiresAt = new Date(Date.now() + expiresIn)

    await db.insert(schema.adminSession).values({
      token,
      userId,
      expiresAt,
      ipAddress,
      userAgent,
    })

    return token
  }

  /**
   * 撤销 Access Token
   */
  static async revokeAccessToken(token: string): Promise<boolean> {
    const result = await db
      .update(schema.accessToken)
      .set({ isActive: false })
      .where(eq(schema.accessToken.token, token))
      .returning()

    return result.length > 0
  }

  /**
   * 撤销 Session Token（登出）
   */
  static async revokeSessionToken(token: string): Promise<boolean> {
    const result = await db
      .delete(schema.adminSession)
      .where(eq(schema.adminSession.token, token))
      .returning()

    return result.length > 0
  }

  /**
   * 清理过期的 tokens
   */
  static async cleanupExpiredTokens(): Promise<void> {
    await db
      .delete(schema.adminSession)
      .where(lt(schema.adminSession.expiresAt, new Date()))
  }

  /**
   * 从环境变量获取初始 Admin Token
   */
  static getEnvAdminToken(): string | undefined {
    return Bun.env.ADMIN_TOKEN
  }

  /**
   * 验证 token（统一入口，支持 Access Token、Session Token、Env Token）
   */
  static async verifyToken(token: string): Promise<{
    type: 'access' | 'session' | 'env'
    userId?: number
    role: AdminRole
  } | null> {
    // 1. 检查环境变量 token
    const envToken = this.getEnvAdminToken()
    if (envToken && token === envToken) {
      return { type: 'env', role: 'super_admin' }
    }

    // 2. 检查 Access Token
    const accessToken = await this.verifyAccessToken(token)
    if (accessToken) {
      // 未绑定创建者的历史 access token 保持完整管理员能力；绑定创建者的 token 继承其角色。
      if (accessToken.createdBy === undefined) {
        return { type: 'access', role: 'super_admin' }
      }
      const user = await db.query.adminUser.findFirst({
        where: eq(schema.adminUser.id, accessToken.createdBy),
        columns: { id: true, isActive: true, role: true },
      })
      if (user?.isActive) {
        return {
          type: 'access',
          userId: user.id,
          role: normalizeAdminRole(user.role),
        }
      }
      return null
    }

    // 3. 检查 Session Token
    const sessionData = await this.verifySessionToken(token)
    if (sessionData) {
      return {
        type: 'session',
        userId: sessionData.userId,
        role: sessionData.role,
      }
    }

    return null
  }
}

/**
 * 密码工具
 */
export class PasswordUtil {
  /**
   * Hash 密码
   */
  static async hashPassword(password: string): Promise<string> {
    if (password.length === 0) {
      throw new TypeError('Password must not be empty')
    }

    return await Bun.password.hash(password, { algorithm: 'argon2id' })
  }

  /**
   * 验证密码
   */
  static async verifyPassword(
    password: string,
    storedHash: string,
  ): Promise<boolean> {
    if (password.length === 0) {
      return false
    }

    return await Bun.password.verify(password, storedHash)
  }
}
