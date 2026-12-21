import type { RedisOptions } from 'ioredis'
import type { Duration } from './ms'

export type { Duration } from './ms'

export type CacheData = Record<string, unknown> | Record<string, unknown>[] | unknown[] | number | undefined

// Different ioredis 5 installations have distinct private connector fields.
// Compare the public connector contract so shared RedisOptions remain assignable.
type Connector = InstanceType<NonNullable<RedisOptions['Connector']>>
type RedisEngineOptions = Omit<RedisOptions, 'Connector'> & {
  Connector?: (new (options: unknown) => Pick<Connector, keyof Connector>) | undefined
}

export type CacheOptions = {
  engine: 'memory' | 'redis'
  engineOptions?: RedisEngineOptions
  defaultTTL?: Duration
  debug?: boolean
  onError?: (error: Error) => void
  maxEntries?: number
  maxBytes?: number
  sizeCalculation?: (value: CacheData) => number
  coalesce?: boolean
}

export interface CacheEngine {
  get: (key: string) => Promise<CacheData> | CacheData
  set: (key: string, value: CacheData, ttl?: Duration) => Promise<void> | void
  del: (key: string) => Promise<void> | void
  clear: () => Promise<void> | void
  close: () => Promise<void> | void
}
