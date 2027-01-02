import { randomUUID } from 'node:crypto'
import { EmptyRelations } from 'drizzle-orm'
import { drizzle, MySql2Database, MySql2Transaction } from 'drizzle-orm/mysql2'
import Redis from 'ioredis'
import { getLogger } from 'log4js'
import { createPool, Pool } from 'mysql2/promise'
import { FEDERATION_AUTHENTICATION_TIMEOUT_MS } from 'shared'
import {
  hasNativeMysql,
  NativeCommunityQueries,
  NativeContributionQueries,
  NativeCreationGroupsQueries,
  NativeDatabase,
  NativeProjectBrandingQueries,
  NativeTransactionQueries,
  NativeUserQueries,
} from 'shared-native'
import { DataSource as DBDataSource, FileLogger } from 'typeorm'
import { latestDbVersion } from '.'
import { CONFIG } from './config'
import { LOG4JS_BASE_CATEGORY_NAME } from './config/const'
import { entities } from './entity'
import { dbSelectLatestMigrationFileName } from './queries/migrations'
import {
  CommunityRepository,
  ContributionRepository,
  CreationGroupsRepository,
  NativeCommunityRepository,
  NativeContributionRepository,
  NativeCreationGroupsRepository,
  NativeProjectBrandingRepository,
  NativeTransactionRepository,
  NativeUserRepository,
  ProjectBrandingRepository,
  TransactionRepository,
  UserRepository,
} from './repositories'

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.AppDatabase`)

/** How many connections the Drizzle pool opens at most. */
export const DRIZZLE_CONNECTION_LIMIT = 20

export class AppDatabase {
  private static instance: AppDatabase
  private dataSource: DBDataSource | undefined
  private drizzlePool: Pool | undefined
  // one per pool: drizzle() builds dialect and session anew on every call
  private drizzle: MySql2Database | undefined
  // the queries prepared on the pool, by the source text of the function that builds them;
  // emptied with the pool
  private preparedQueries = new Map<string, PreparedQuery>()
  // set with the drizzle pool: EXPERIMENTAL_NATIVE_DB picks the native ones
  private nativeDatabase: NativeDatabase | undefined
  private repositories:
    | {
        communities: CommunityRepository
        contributions: ContributionRepository
        creationGroups: CreationGroupsRepository
        projectBrandings: ProjectBrandingRepository
        users: UserRepository
        transactions: TransactionRepository
      }
    | undefined
  private redisClient: Redis | undefined
  // A connection which has subscribed to a channel may only send subscribe commands, so
  // pub/sub needs its own. One for all channels, the messages are dispatched per channel.
  private redisSubscriber: Redis | undefined
  private readonly channelHandlers = new Map<string, Set<(message: string) => void>>()
  // Per channel the SUBSCRIBE sent to Redis, resolved once Redis has confirmed it.
  // Removed again if it fails, so the next subscribe() sends a new one.
  private readonly channelSubscriptions = new Map<string, Promise<void>>()
  // Marks the messages this process publishes: they reach its own handlers right away,
  // so the copy coming back from Redis is dropped.
  private readonly pubSubSender = randomUUID()
  // In front of every key and channel in Redis: the name of the database. Processes share
  // locks and messages exactly when they share the database -- and not with another
  // checkout, a test run or another program on the same Redis.
  private readonly redisPrefix = `${CONFIG.DB_DATABASE}:`
  private defaultBatchSize: number = 100

  /**
   * The Singleton's constructor should always be private to prevent direct
   * construction calls with the `new` operator.
   */
  private constructor() {}

  /**
   * The static method that controls the access to the singleton instance.
   *
   * This implementation let you subclass the Singleton class while keeping
   * just one instance of each subclass around.
   */
  public static getInstance(): AppDatabase {
    if (!AppDatabase.instance) {
      AppDatabase.instance = new AppDatabase()
    }
    return AppDatabase.instance
  }

  public isConnected(): boolean {
    return this.dataSource?.isInitialized ?? false
  }

  public getDataSource(): DBDataSource {
    if (!this.dataSource) {
      throw new Error('Connection not initialized')
    }
    return this.dataSource
  }

  public getDrizzleDataSource(): MySql2Database {
    if (!this.drizzlePool) {
      throw new Error('Drizzle connection pool not initialized')
    }
    // The core pool, not the promise pool: drizzle 1.0 reads `client.config`, which the
    // promise pool of mysql2 does not have, and wraps a core pool into a promise pool itself.
    this.drizzle ??= drizzle({ client: this.drizzlePool.pool })
    return this.drizzle
  }

  /**
   * The query `build` makes, built once per pool instead of on every call: Drizzle's builder and
   * the SQL text it renders cost ~60 µs per call, more than the query itself on the server.
   * `build` fills the parameters with `sql.placeholder(name)`, `execute({ name: value })` the
   * values.
   *
   * The key is the source text of `build` (`build.toString()`), so it may be written inline:
   * an inline lambda is a new object on every call, its text stays the same. Measured ~0.01 µs
   * per call with bun, ~0.4 µs with node. Two rules follow:
   * - every value goes in as a placeholder: anything else `build` reads (a variable of the
   *   calling function) is baked in on the first call and kept
   * - two builders with the same text are the same query: the same text naming other tables
   *   (another import under the same name) would get the first one's
   *
   * Inside a transaction the query is built anew: a prepared query keeps the client it
   * was prepared on (the pool), and every transaction has a connection of its own.
   */
  public getPreparedQuery<Q extends Preparable>(
    build: (db: DrizzleTransaction | MySql2Database) => Q,
    tx?: DrizzleTransaction,
  ): ReturnType<Q['prepare']> {
    if (tx) {
      return build(tx).prepare() as ReturnType<Q['prepare']>
    }
    const key = build.toString()
    let query = this.preparedQueries.get(key)
    if (!query) {
      query = build(this.getDrizzleDataSource()).prepare()
      this.preparedQueries.set(key, query)
    }
    return query as ReturnType<Q['prepare']>
  }

  get repros() {
    if (!this.repositories) {
      throw new Error(`AppDatabase isn't initalized`)
    }
    return this.repositories
  }

  public getDefaultBatchSize(): number {
    return this.defaultBatchSize
  }
  public changeDefaultBatchSize(size: number): void {
    this.defaultBatchSize = size
  }

  // create database connection, initialize with automatic retry and check for correct database version
  public async init(typeOrm = true, redis = true): Promise<void> {
    if (this.dataSource?.isInitialized) {
      return
    }
    if (typeOrm) {
      if (!this.dataSource) {
        this.dataSource = new DBDataSource({
          type: 'mysql',
          legacySpatialSupport: false,
          host: CONFIG.DB_HOST,
          port: CONFIG.DB_PORT,
          username: CONFIG.DB_USER,
          password: CONFIG.DB_PASSWORD,
          database: CONFIG.DB_DATABASE,
          entities,
          synchronize: false,
          logging: CONFIG.TYPEORM_LOGGING_ACTIVE,
          logger: CONFIG.TYPEORM_LOGGING_ACTIVE
            ? new FileLogger('all', {
                // workaround to let previous path working, because with esbuild the script root path has changed
                logPath: (CONFIG.PRODUCTION ? '../' : '') + CONFIG.TYPEORM_LOGGING_RELATIVE_PATH,
              })
            : undefined,
          extra: {
            charset: 'utf8mb4_unicode_ci',
          },
        })
      }

      // retry connection on failure some times to allow database to catch up
      for (let attempt = 1; attempt <= CONFIG.DB_CONNECT_RETRY_COUNT; attempt++) {
        try {
          await this.dataSource.initialize()
          if (this.dataSource.isInitialized) {
            logger.info(`Database connection established on attempt ${attempt}`)
            break
          }
        } catch (error) {
          logger.warn(`Attempt ${attempt} failed to connect to DB:`, error)
          await new Promise((resolve) => setTimeout(resolve, CONFIG.DB_CONNECT_RETRY_DELAY_MS))
        }
      }
      if (!this.dataSource?.isInitialized) {
        throw new Error('Could not connect to database')
      }
    }

    if (redis) {
      // keyPrefix covers the keys, also those of redis-semaphore. Not the channels: those
      // get the prefix in redisChannel().
      this.redisClient = new Redis(CONFIG.REDIS_URL, { keyPrefix: this.redisPrefix })
      logger.info('Redis status=', this.redisClient.status)
      this.redisSubscriber = this.redisClient.duplicate()
      this.redisSubscriber.on('message', (redisChannel: string, raw: string) => {
        const { sender, message } = parsePubSubMessage(raw)
        if (sender !== this.pubSubSender) {
          this.deliver(redisChannel.slice(this.redisPrefix.length), message)
        }
      })
    }

    if (!this.drizzlePool) {
      this.drizzlePool = createPool({
        host: CONFIG.DB_HOST,
        user: CONFIG.DB_USER,
        password: CONFIG.DB_PASSWORD,
        database: CONFIG.DB_DATABASE,
        port: CONFIG.DB_PORT,
        waitForConnections: true,
        connectionLimit: DRIZZLE_CONNECTION_LIMIT,
        queueLimit: 100,
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000,
        // ⛔ Both of these, and they are not tuning — without them mysql2 hands every
        // BIGINT column back as a JS NUMBER, which cannot hold every integer above 2^53.
        // The value is not rounded visibly or reported anywhere; it simply comes back as a
        // different number than the one that was stored.
        //
        // Measured on 17.08.2026, and it cost an evening: a thank-you-card PIN is the full
        // 64 bit word `crypto_shorthash` returns, and only 2^53 of the 2^64 possible values
        // are small enough to survive — one in 2048. So it is not a coin flip, it is
        // **99.95% of all PINs**. Written 18446744073709551557, read back
        // 18446744073709551616 — rounded to a clean 2^64. Every payment with such a PIN was
        // refused, the attempts counted down, and the card blocked, while the person at the
        // till typed the right digits.
        //
        // ⚠️ Signing in was never affected: passwords are read through TypeORM, on the
        // other connection. That is exactly why this hid for a day — the same derivation,
        // stored the same way, works in one place and not in the other.
        supportBigNumbers: true,
        bigNumberStrings: true,
      })
      // Strict mode on every connection of this pool, whatever the server was configured with:
      // without it MariaDB stores '' for a value outside an ENUM (users.account_state) and cuts
      // a too long string, with a warning nobody reads. The list is MariaDB's own default since
      // 10.2.4. A command issued here is queued on the connection ahead of its first query.
      // On the core pool: the promise pool passes the event on with the core connection, but
      // its typings claim a promise connection.
      this.drizzlePool.pool.on('connection', (connection) => {
        connection.query(
          "SET SESSION sql_mode = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION'",
          // A callback, or a failure would be an unhandled 'error' event and end the process.
          (error: Error | null) => {
            if (error) {
              logger.error('Setting sql_mode on a new Drizzle connection failed:', error)
            }
          },
        )
      })
      await this.checkDBVersion()
    }

    if (!this.repositories) {
      if (CONFIG.EXPERIMENTAL_NATIVE_DB && !hasNativeMysql) {
        logger.warn('EXPERIMENTAL_NATIVE_DB: the native addon has no MySQL here, drizzle answers')
      }
      this.nativeDatabase =
        CONFIG.EXPERIMENTAL_NATIVE_DB && hasNativeMysql
          ? new NativeDatabase({
              host: CONFIG.DB_HOST,
              port: CONFIG.DB_PORT,
              user: CONFIG.DB_USER,
              password: CONFIG.DB_PASSWORD,
              database: CONFIG.DB_DATABASE,
            })
          : undefined
      this.repositories = this.nativeDatabase
        ? {
            communities: new NativeCommunityRepository(
              new NativeCommunityQueries(this.nativeDatabase, FEDERATION_AUTHENTICATION_TIMEOUT_MS),
            ),
            contributions: new NativeContributionRepository(
              new NativeContributionQueries(this.nativeDatabase),
            ),
            creationGroups: new NativeCreationGroupsRepository(
              new NativeCreationGroupsQueries(this.nativeDatabase),
            ),
            projectBrandings: new NativeProjectBrandingRepository(
              new NativeProjectBrandingQueries(this.nativeDatabase),
            ),
            users: new NativeUserRepository(new NativeUserQueries(this.nativeDatabase)),
            transactions: new NativeTransactionRepository(
              new NativeTransactionQueries(this.nativeDatabase),
            ),
          }
        : {
            communities: new CommunityRepository(),
            contributions: new ContributionRepository(),
            creationGroups: new CreationGroupsRepository(),
            projectBrandings: new ProjectBrandingRepository(),
            users: new UserRepository(),
            transactions: new TransactionRepository(),
          }
    }
  }

  public async destroy(): Promise<void> {
    await Promise.all([this.dataSource?.destroy(), this.drizzlePool?.end()])
    this.dataSource = undefined
    this.drizzlePool = undefined
    this.drizzle = undefined
    this.preparedQueries.clear()
    this.nativeDatabase?.close()
    this.nativeDatabase = undefined
    this.repositories = undefined
    if (this.redisClient) {
      await this.redisClient.quit()
      this.redisClient = undefined
    }
    if (this.redisSubscriber) {
      await this.redisSubscriber.quit()
      this.redisSubscriber = undefined
    }
    this.channelHandlers.clear()
    this.channelSubscriptions.clear()
  }

  public getRedisClient(): Redis {
    if (!this.redisClient) {
      throw new Error('Redis client not initialized')
    }
    return this.redisClient
  }

  /**
   * The name channel has in Redis. For whoever publishes past publish(), e.g. a test playing
   * another process.
   */
  public redisChannel(channel: string): string {
    return this.redisPrefix + channel
  }

  /**
   * Calls handler for every message published on channel, by any process, until destroy().
   * Subscribing the same handler to the same channel again changes nothing.
   *
   * The handler is registered at once, messages published by this process reach it from
   * then on. Messages of other processes only arrive once Redis has confirmed the
   * subscription, which the returned promise reports. It rejects if subscribing failed;
   * the failure is logged here already, and the next call tries again.
   */
  public subscribe(channel: string, handler: (message: string) => void): Promise<void> {
    if (!this.redisSubscriber) {
      throw new Error('Redis subscriber not initialized')
    }
    const handlers = this.channelHandlers.get(channel)
    if (handlers) {
      handlers.add(handler)
    } else {
      this.channelHandlers.set(channel, new Set([handler]))
    }
    const existing = this.channelSubscriptions.get(channel)
    if (existing) {
      return existing
    }
    // while Redis is unreachable this waits, so it may take a while
    const subscriber = this.redisSubscriber
    const subscription = redisReady(subscriber)
      .then(() => subscriber.subscribe(this.redisChannel(channel)))
      .then(() => undefined)
    this.channelSubscriptions.set(channel, subscription)
    subscription.catch((error) => {
      logger.error(`Redis subscribe to channel ${channel} failed:`, error)
      if (this.channelSubscriptions.get(channel) === subscription) {
        this.channelSubscriptions.delete(channel)
      }
    })
    return subscription
  }

  /**
   * Publishes message on channel to every subscribed process, this one included.
   * The handlers of this process are called right away, without Redis; they still are
   * when Redis is unreachable or not initialized.
   * To the other processes best effort: not awaited and a failure is only logged, pub/sub
   * does not guarantee delivery anyway. Whoever relies on it needs a fallback, like the
   * timeout of a cache.
   */
  public publish(channel: string, message: string = ''): void {
    this.deliver(channel, message)
    if (!this.redisClient) {
      return
    }
    this.redisClient
      .publish(this.redisChannel(channel), JSON.stringify({ sender: this.pubSubSender, message }))
      .catch((error) => logger.error(`Redis publish on channel ${channel} failed:`, error))
  }

  // ######################################
  // private methods
  // ######################################

  private deliver(channel: string, message: string): void {
    for (const handler of this.channelHandlers.get(channel) ?? []) {
      handler(message)
    }
  }

  private async checkDBVersion(): Promise<void> {
    const fileName = await dbSelectLatestMigrationFileName()
    if (!fileName) {
      throw new Error('Could not find database version')
    }
    if (!fileName.startsWith(latestDbVersion)) {
      throw new Error(
        `Wrong database version detected - the backend requires '${latestDbVersion}' but found '${fileName}`,
      )
    }
  }
}

export const getDataSource = () => AppDatabase.getInstance().getDataSource()
export const drizzleDb = () => AppDatabase.getInstance().getDrizzleDataSource()
export const prepared: AppDatabase['getPreparedQuery'] = (build, tx) =>
  AppDatabase.getInstance().getPreparedQuery(build, tx)
export type DrizzleTransaction = MySql2Transaction<EmptyRelations>

// Repositories
export const communitiesRepro = () => AppDatabase.getInstance().repros.communities
export const contributionsRepro = () => AppDatabase.getInstance().repros.contributions
export const creationGroupsRepro = () => AppDatabase.getInstance().repros.creationGroups
export const projectBrandingsRepro = () => AppDatabase.getInstance().repros.projectBrandings
export const usersRepro = () => AppDatabase.getInstance().repros.users
export const transactionsRepro = () => AppDatabase.getInstance().repros.transactions

type PreparedQuery = { execute(placeholders?: Record<string, unknown>): Promise<unknown> }
type Preparable = { prepare(): PreparedQuery }

/**
 * What arrives over Redis: normally `{ sender, message }` as publish() sends it. Anything
 * else was published by someone other than an AppDatabase, e.g. by hand with redis-cli,
 * and counts as a message of another process as it is.
 */
function parsePubSubMessage(raw: string): { sender?: string; message: string } {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'sender' in parsed &&
      'message' in parsed &&
      typeof parsed.sender === 'string' &&
      typeof parsed.message === 'string'
    ) {
      return { sender: parsed.sender, message: parsed.message }
    }
  } catch {
    // not JSON, see above
  }
  return { message: raw }
}

/**
 * Resolves once redis is ready, rejects if its connection ends before.
 * ioredis writes a SUBSCRIBE already while it connects (Redis allows it while loading), ahead of
 * its ready check: the INFO of that check then fails in subscriber mode and the connection drops.
 */
function redisReady(redis: Redis): Promise<void> {
  if (redis.status === 'ready') {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    function onReady() {
      redis.off('end', onEnd)
      resolve()
    }
    function onEnd() {
      redis.off('ready', onReady)
      reject(new Error('Redis connection ended before it was ready'))
    }
    redis.once('ready', onReady)
    redis.once('end', onEnd)
  })
}
