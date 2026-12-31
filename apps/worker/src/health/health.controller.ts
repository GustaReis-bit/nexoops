import { Controller, Get, Header, Res } from '@nestjs/common';
import { HealthService } from '@nexoops/backend';
import type { LivenessResponse, ReadinessResponse } from '@nexoops/shared';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('live')
  @Header('Cache-Control', 'no-store')
  live(): LivenessResponse {
    return this.health.live();
  }

  @Get('ready')
  @Header('Cache-Control', 'no-store')
  async ready(
    @Res({ passthrough: true }) response: { status(code: number): unknown },
  ): Promise<ReadinessResponse> {
    const result = await this.health.ready();
    if (result.status !== 'ok') response.status(503);
    return result;
  }
}
