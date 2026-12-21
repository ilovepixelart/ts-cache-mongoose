import { beforeEach, describe, expect, it, vi } from 'vitest'

const constructorMock = vi.fn()
const getMock = vi.fn()
const setexMock = vi.fn()
const delMock = vi.fn()
const flushdbMock = vi.fn()
const quitMock = vi.fn()

vi.mock('ioredis', () => {
  class FakeRedis {
    constructor(options: unknown) {
      constructorMock(options)
    }

    get = getMock
    setex = setexMock
    del = delMock
    flushdb = flushdbMock
    quit = quitMock
  }
  return { default: FakeRedis }
})

const { Cache } = await import('../src/cache/Cache')
const { RedisCacheEngine } = await import('../src/cache/engine/RedisCacheEngine')

describe('onError callback', () => {
  beforeEach(() => {
    constructorMock.mockReset()
    getMock.mockReset()
    setexMock.mockReset()
    delMock.mockReset()
    flushdbMock.mockReset()
    quitMock.mockReset()
  })

  it('defaults undefined reply mapping without losing explicit retry or queue options', () => {
    const engine = new RedisCacheEngine({ replyMapping: undefined, maxRetriesPerRequest: null, enableOfflineQueue: true }, vi.fn())
    expect(engine).toBeInstanceOf(RedisCacheEngine)
    expect(constructorMock).toHaveBeenCalledWith(expect.objectContaining({ protocol: 2, replyMapping: 'legacy', maxRetriesPerRequest: null, enableOfflineQueue: true }))
  })

  it('uses RESP3 when requested through the reply mapping alone', () => {
    const engine = new RedisCacheEngine({ replyMapping: 'resp3' }, vi.fn())
    expect(engine).toBeInstanceOf(RedisCacheEngine)
    expect(constructorMock).toHaveBeenCalledWith(expect.objectContaining({ protocol: 3, replyMapping: 'resp3' }))
  })

  it('keeps legacy replies when only protocol 3 is requested', () => {
    const engine = new RedisCacheEngine({ protocol: 3 }, vi.fn())
    expect(engine).toBeInstanceOf(RedisCacheEngine)
    expect(constructorMock).toHaveBeenCalledWith(expect.objectContaining({ protocol: 3, replyMapping: 'legacy' }))
  })

  it('preserves explicit RESP3 replies and fail-fast defaults', () => {
    const engine = new RedisCacheEngine({ protocol: 3, replyMapping: 'resp3' }, vi.fn())
    expect(engine).toBeInstanceOf(RedisCacheEngine)
    expect(constructorMock).toHaveBeenCalledWith(expect.objectContaining({ protocol: 3, replyMapping: 'resp3', enableOfflineQueue: false, maxRetriesPerRequest: 0 }))
  })

  it('Cache#onError defaults to console.error', () => {
    const cache = new Cache({ engine: 'memory' })
    expect(cache.onError).toBe(console.error)
  })

  it('Cache#onError returns the user-supplied callback', () => {
    const onError = vi.fn()
    const cache = new Cache({ engine: 'memory', onError })
    expect(cache.onError).toBe(onError)
  })

  it('Cache wires onError into RedisCacheEngine so get() failures are forwarded', async () => {
    const onError = vi.fn()
    const cache = new Cache({
      engine: 'redis',
      engineOptions: { host: '127.0.0.1', port: 6379 },
      onError,
    })
    const boom = new Error('get failed')
    getMock.mockRejectedValueOnce(boom)
    const result = await cache.get('missing')
    expect(result).toBeUndefined()
    expect(onError).toHaveBeenCalledWith(boom)
  })

  it('RedisCacheEngine forwards set() failures to the supplied callback', async () => {
    const onError = vi.fn()
    const engine = new RedisCacheEngine({ host: '127.0.0.1', port: 6379 }, onError)
    const boom = new Error('setex failed')
    setexMock.mockRejectedValueOnce(boom)
    await engine.set('k', { a: 1 }, '1 minute')
    expect(onError).toHaveBeenCalledWith(boom)
  })

  it('RedisCacheEngine.set() skips the write and does not call onError when the value converts to undefined', async () => {
    const onError = vi.fn()
    const engine = new RedisCacheEngine({ host: '127.0.0.1', port: 6379 }, onError)
    await engine.set('k', undefined, '1 minute')
    expect(setexMock).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
  })
})
