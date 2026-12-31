import { describe, expect, it, jest } from '@jest/globals';
import type { RedisService } from '@nexoops/backend';
import { HEARTBEAT_KEY, HEARTBEAT_TTL_MS } from '../src/heartbeat/heartbeat.constants.js';
import { HeartbeatProcessor } from '../src/heartbeat/heartbeat.processor.js';

describe('HeartbeatProcessor', () => {
  it('grava o heartbeat com expiração', async () => {
    const set = jest.fn<(...args: unknown[]) => Promise<string>>().mockResolvedValue('OK');
    const processor = new HeartbeatProcessor({ client: { set } } as unknown as RedisService);
    await processor.process();
    expect(set).toHaveBeenCalledWith(HEARTBEAT_KEY, expect.any(String), 'PX', HEARTBEAT_TTL_MS);
  });
});
