import { useMutation } from '@tanstack/react-query';
import { describeError } from '../api/client.js';
import { changePassword } from '../api/users.js';
import { useCurrentUser } from '../auth/session.js';
import { Button, ErrorMessage, Field, NewPasswordField, readField } from '../components/form.js';
import { ROLE_LABELS } from '../components/roles.js';

export function ProfilePage() {
  const user = useCurrentUser();
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Perfil</h1>
      <dl className="mt-6 grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
        <dt className="text-muted">Nome</dt>
        <dd>{user.name}</dd>
        <dt className="text-muted">E-mail</dt>
        <dd className="break-all">{user.email}</dd>
        <dt className="text-muted">Papel</dt>
        <dd>{ROLE_LABELS[user.role]}</dd>
      </dl>
      <ChangePassword />
    </>
  );
}

function ChangePassword() {
  const submit = useMutation({
    mutationFn: (form: FormData) =>
      changePassword(readField(form, 'currentPassword'), readField(form, 'newPassword')),
  });
  return (
    <section className="mt-10 max-w-sm">
      <h2 className="font-medium">Alterar senha</h2>
      <p className="mt-1 text-sm text-muted">As suas outras sessões serão encerradas.</p>
      <form
        className="mt-5 grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          submit.mutate(new FormData(form), { onSuccess: () => form.reset() });
        }}
      >
        <Field
          label="Senha atual"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
        />
        <NewPasswordField label="Nova senha" name="newPassword" />
        {submit.isError && <ErrorMessage>{describeError(submit.error)}</ErrorMessage>}
        {submit.isSuccess && (
          <p role="status" className="text-sm text-up">
            Senha alterada.
          </p>
        )}
        <Button type="submit" variant="primary" disabled={submit.isPending}>
          {submit.isPending ? 'Salvando…' : 'Alterar senha'}
        </Button>
      </form>
    </section>
  );
}
