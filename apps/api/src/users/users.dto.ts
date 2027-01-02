import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { type Prisma, UserRole, UserStatus } from '@nexoops/backend';
import type { PaginatedResponse, UserResponse } from '@nexoops/shared';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import {
  IsEmailAddress,
  IsNewPassword,
  IsPersonName,
  PASSWORD_MAX_LENGTH,
} from '../common/validators.js';

const ROLE_MESSAGE = { message: 'O papel deve ser ADMINISTRATOR, OPERATOR ou VIEWER.' };
const STATUS_MESSAGE = { message: 'A situação deve ser ACTIVE ou DISABLED.' };

export class UserDto implements UserResponse {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String, format: 'email' })
  email!: string;

  @ApiProperty({ enum: UserRole })
  role!: UserRole;

  @ApiProperty({ enum: UserStatus })
  status!: UserStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}

/** Campo a campo, para que um campo novo na tabela nunca vaze sozinho na resposta. */
export function toUserDto(user: Prisma.UserGetPayload<object>): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt.toISOString(),
  };
}

export class UserPageDto implements PaginatedResponse<UserDto> {
  @ApiProperty({ type: [UserDto] })
  items!: UserDto[];

  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer' })
  page!: number;

  @ApiProperty({ type: 'integer' })
  pageSize!: number;
}

export class ListUsersQueryDto {
  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 10_000, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page = 1;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 100, default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}

export class CreateUserDto {
  @ApiProperty({ type: String, maxLength: 120 })
  @IsPersonName()
  name!: string;

  @ApiProperty({ type: String, format: 'email' })
  @IsEmailAddress()
  email!: string;

  @ApiProperty({ type: String, format: 'password', minLength: 12, maxLength: 128 })
  @IsNewPassword()
  password!: string;

  @ApiProperty({ enum: UserRole })
  @IsEnum(UserRole, ROLE_MESSAGE)
  role!: UserRole;
}

/** Só undefined conta como ausente: null é rejeitado, porque as colunas são obrigatórias. */
const IsPresent = () => ValidateIf((_, value: unknown) => value !== undefined);

export class UpdateUserDto {
  @ApiPropertyOptional({ enum: UserRole })
  @IsPresent()
  @IsEnum(UserRole, ROLE_MESSAGE)
  role?: UserRole;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsPresent()
  @IsEnum(UserStatus, STATUS_MESSAGE)
  status?: UserStatus;
}

export class ChangePasswordDto {
  @ApiProperty({ type: String, format: 'password' })
  @IsString({ message: 'Informe a senha atual.' })
  @MaxLength(PASSWORD_MAX_LENGTH, { message: 'A senha atual é longa demais.' })
  currentPassword!: string;

  @ApiProperty({ type: String, format: 'password', minLength: 12, maxLength: 128 })
  @IsNewPassword()
  newPassword!: string;
}
