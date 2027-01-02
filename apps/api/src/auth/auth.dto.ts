import { ApiProperty } from '@nestjs/swagger';
import type { AuthResponse, SetupStatusResponse } from '@nexoops/shared';
import { IsString, MaxLength } from 'class-validator';
import {
  IsEmailAddress,
  IsNewPassword,
  IsDisplayName,
  PASSWORD_MAX_LENGTH,
} from '../common/validators.js';
import { UserDto } from '../users/users.dto.js';

export class LoginDto {
  @ApiProperty({ type: String, format: 'email' })
  @IsEmailAddress()
  email!: string;

  @ApiProperty({ type: String, format: 'password' })
  @IsString({ message: 'Informe a senha.' })
  @MaxLength(PASSWORD_MAX_LENGTH, { message: 'A senha é longa demais.' })
  password!: string;
}

export class RegisterDto {
  @ApiProperty({ type: String, description: 'Valor de SETUP_TOKEN no servidor' })
  @IsString({ message: 'Informe o código de instalação.' })
  setupToken!: string;

  @ApiProperty({ type: String, maxLength: 120 })
  @IsDisplayName()
  name!: string;

  @ApiProperty({ type: String, format: 'email' })
  @IsEmailAddress()
  email!: string;

  @ApiProperty({ type: String, format: 'password', minLength: 12, maxLength: 128 })
  @IsNewPassword()
  password!: string;
}

export class AuthDto implements AuthResponse {
  @ApiProperty({ type: String, description: 'Enviar em Authorization: Bearer <token>' })
  accessToken!: string;

  @ApiProperty({ type: 'integer', example: 900, description: 'Validade em segundos' })
  expiresIn!: number;

  @ApiProperty({ type: UserDto })
  user!: UserDto;
}

export class SetupStatusDto implements SetupStatusResponse {
  @ApiProperty({ type: Boolean, description: 'Verdadeiro enquanto não existe nenhum usuário' })
  setupRequired!: boolean;
}
