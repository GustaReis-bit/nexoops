import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsAscii, IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

export const PASSWORD_MIN_LENGTH = 12;
/** O limite evita gastar CPU do Argon2 com entradas gigantes. */
export const PASSWORD_MAX_LENGTH = 128;

const transformString = (change: (value: string) => string) =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? change(value) : value));

/** Normaliza para minúsculas, como a restrição users_email_lowercase exige. */
export const IsEmailAddress = () =>
  applyDecorators(
    transformString((value) => value.trim().toLowerCase()),
    IsEmail({}, { message: 'Informe um e-mail válido.' }),
    IsAscii({ message: 'O e-mail não pode ter acentos.' }),
    MaxLength(254, { message: 'O e-mail deve ter no máximo 254 caracteres.' }),
  );

export const IsPersonName = () =>
  applyDecorators(
    transformString((value) => value.trim()),
    Length(1, 120, { message: 'O nome deve ter de 1 a 120 caracteres.' }),
    Matches(/^\P{Cc}*$/u, { message: 'O nome tem caracteres inválidos.' }),
  );

export const IsNewPassword = () =>
  applyDecorators(
    IsString({ message: 'Informe a senha.' }),
    Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, {
      message: `A senha deve ter de ${PASSWORD_MIN_LENGTH} a ${PASSWORD_MAX_LENGTH} caracteres.`,
    }),
  );
