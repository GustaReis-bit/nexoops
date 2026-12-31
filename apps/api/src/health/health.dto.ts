import { ApiProperty, getSchemaPath } from '@nestjs/swagger';
import type { DependencyCheck, LivenessResponse, ReadinessResponse } from '@nexoops/shared';

export class DependencyCheckDto implements DependencyCheck {
  @ApiProperty({ enum: ['up', 'down'] })
  status!: DependencyCheck['status'];

  @ApiProperty({ type: 'integer', example: 3, description: 'Duração da checagem em ms' })
  latencyMs!: number;
}

export class LivenessDto implements LivenessResponse {
  @ApiProperty({ enum: ['ok'] })
  status!: 'ok';

  @ApiProperty({ type: String, example: 'nexoops-api' })
  service!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  timestamp!: string;
}

export class ReadinessDto implements ReadinessResponse {
  @ApiProperty({ enum: ['ok', 'unavailable'] })
  status!: ReadinessResponse['status'];

  @ApiProperty({ type: String, example: 'nexoops-api' })
  service!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  timestamp!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { $ref: getSchemaPath(DependencyCheckDto) },
    example: { database: { status: 'up', latencyMs: 3 }, redis: { status: 'up', latencyMs: 1 } },
  })
  checks!: Record<string, DependencyCheckDto>;
}
