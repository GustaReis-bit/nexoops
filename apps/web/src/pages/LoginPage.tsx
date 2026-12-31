import type { SetupStatusResponse } from '@nexoops/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, Navigate, useLocation } from 'react-router';
import { describeError, requestPublic } from '../api/client.js';
import { useSession } from '../auth/session.js';
import { AccessPage } from '../components/AccessPage.js';
import { Button, ErrorMessage, Field, readField } from '../components/form.js';

export function LoginPage() {
  const { state, login } = useSession();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const setup = useQuery({
    queryKey: ['setup'],
    queryFn: () => requestPublic<SetupStatusResponse>('GET', '/auth/setup'),
  });
  const submit = useMutation({
    mutationFn: (form: FormData) => login(readField(form, 'email'), readField(form, 'password')),
  });

  if (state.status === 'authenticated') return <Navigate to={from} replace />;
  return (
    <AccessPage title="Entrar">
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit.mutate(new FormData(event.currentTarget));
        }}
      >
        <Field label="E-mail" name="email" type="email" autoComplete="username" />
        <Field label="Senha" name="password" type="password" autoComplete="current-password" />
        {submit.isError && <ErrorMessage>{describeError(submit.error)}</ErrorMessage>}
        <Button type="submit" variant="primary" disabled={submit.isPending}>
          {submit.isPending ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
      {setup.data?.setupRequired && (
        <p className="mt-6 text-sm text-muted">
          Ainda não há nenhum usuário.{' '}
          <Link to="/primeiro-acesso" className="text-accent underline">
            Criar o administrador
          </Link>
        </p>
      )}
    </AccessPage>
  );
}
