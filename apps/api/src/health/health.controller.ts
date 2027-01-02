import { Controller, Get, Res } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { HealthService } from '@nexoops/backend';
import type { Response } from 'express';
import { Public } from '../auth/auth.decorators.js';
import { DependencyCheckDto, LivenessDto, ReadinessDto } from './health.dto.js';

@ApiTags('health')
@ApiExtraModels(DependencyCheckDto)
@Public(true)
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('live')
  @ApiOperation({ summary: 'Liveness: o processo da API responde' })
  @ApiOkResponse({ type: LivenessDto })
  live(): LivenessDto {
    return this.health.live();
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness: PostgreSQL e Redis estão acessíveis' })
  @ApiOkResponse({ type: ReadinessDto })
  @ApiServiceUnavailableResponse({ type: ReadinessDto })
  async ready(@Res({ passthrough: true }) response: Response): Promise<ReadinessDto> {
    const result = await this.health.ready();
    if (result.status !== 'ok') response.status(503);
    return result;
  }
}
