import { useMutation } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { describeError } from '../api/client.js';
import { useSession } from '../auth/session.js';
import { AccessPage } from '../components/AccessPage.js';
import { Button, ErrorMessage, Field, NewPasswordField, readField } from '../components/form.js';

export function SetupPage() {
  const { state, register } = useSession();
  const submit = useMutation({
    mutationFn: (form: FormData) =>
      register({
        setupToken: readField(form, 'setupToken'),
        name: readField(form, 'name'),
        email: readField(form, 'email'),
        password: readField(form, 'password'),
      }),
  });

  if (state.status === 'authenticated') return <Navigate to="/" replace />;
  return (
    <AccessPage title="Criar o administrador">
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit.mutate(new FormData(event.currentTarget));
        }}
      >
        <Field
          label="Código de instalação"
          name="setupToken"
          type="password"
          autoComplete="off"
          hint="O valor de SETUP_TOKEN no arquivo .env do servidor."
        />
        <Field label="Nome" name="name" autoComplete="name" maxLength={120} />
        <Field label="E-mail" name="email" type="email" autoComplete="username" maxLength={254} />
        <NewPasswordField label="Senha" name="password" />
        {submit.isError && <ErrorMessage>{describeError(submit.error)}</ErrorMessage>}
        <Button type="submit" variant="primary" disabled={submit.isPending}>
          {submit.isPending ? 'Criando…' : 'Criar e entrar'}
        </Button>
      </form>
      <Link to="/entrar" className="mt-6 text-sm text-accent underline">
        Voltar para o login
      </Link>
    </AccessPage>
  );
}
