import type { UserResponse, UserRole } from '@nexoops/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { describeError } from '../api/client.js';
import { createUser, listUsers, PAGE_SIZE, updateUser } from '../api/users.js';
import { useCurrentUser } from '../auth/session.js';
import {
  Button,
  ErrorMessage,
  Field,
  NewPasswordField,
  readField,
  Select,
} from '../components/form.js';
import { ROLE_LABELS } from '../components/roles.js';

const QUERY_KEY = ['users'];

export function UsersPage() {
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const users = useQuery({
    queryKey: [...QUERY_KEY, page],
    queryFn: () => listUsers(page),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Usuários</h1>
          <p className="mt-1 text-sm text-muted">Quem acessa o NexoOps e com qual papel.</p>
        </div>
        {!creating && (
          <Button variant="primary" onClick={() => setCreating(true)}>
            Novo usuário
          </Button>
        )}
      </header>
      {creating && <CreateUser onClose={() => setCreating(false)} />}
      {users.isError ? (
        <ErrorMessage>{describeError(users.error)}</ErrorMessage>
      ) : users.data ? (
        <>
          <UserTable users={users.data.items} />
          <Pagination page={page} total={users.data.total} onChange={setPage} />
        </>
      ) : (
        <p role="status" className="text-sm text-muted">
          Carregando usuários…
        </p>
      )}
    </>
  );
}

function CreateUser({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const submit = useMutation({
    mutationFn: (form: FormData) =>
      createUser({
        name: readField(form, 'name'),
        email: readField(form, 'email'),
        password: readField(form, 'password'),
        role: readField(form, 'role') as UserRole,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      onClose();
    },
  });
  return (
    <form
      aria-label="Novo usuário"
      className="mb-6 grid gap-4 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate(new FormData(event.currentTarget));
      }}
    >
      <Field label="Nome" name="name" autoComplete="off" maxLength={120} />
      <Field label="E-mail" name="email" type="email" autoComplete="off" maxLength={254} />
      <NewPasswordField label="Senha provisória" name="password" />
      <label className="block text-sm font-medium">
        <span className="mb-1.5 block">Papel</span>
        <RoleSelect name="role" defaultValue="VIEWER" />
      </label>
      {submit.isError && (
        <div className="sm:col-span-2">
          <ErrorMessage>{describeError(submit.error)}</ErrorMessage>
        </div>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" variant="primary" disabled={submit.isPending}>
          {submit.isPending ? 'Salvando…' : 'Cadastrar'}
        </Button>
        <Button onClick={onClose}>Cancelar</Button>
      </div>
    </form>
  );
}

function UserTable({ users }: { users: UserResponse[] }) {
  const currentUser = useCurrentUser();
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: ({ id, ...change }: Pick<UserResponse, 'id'> & Parameters<typeof updateUser>[1]) =>
      updateUser(id, change),
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  return (
    <>
      {update.isError && (
        <div className="mb-4">
          <ErrorMessage>{describeError(update.error)}</ErrorMessage>
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr className="border-b border-line">
              <th className="px-5 py-3 font-medium">Usuário</th>
              <th className="px-5 py-3 font-medium">Papel</th>
              <th className="px-5 py-3 font-medium">Situação</th>
              <th className="px-5 py-3">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => {
              // A própria linha não tem controles, para ninguém se rebaixar por engano.
              const isSelf = user.id === currentUser.id;
              const isActive = user.status === 'ACTIVE';
              return (
                <tr key={user.id}>
                  <td className="px-5 py-3">
                    <div className="font-medium">
                      {user.name}
                      {isSelf && <span className="font-normal text-muted"> (você)</span>}
                    </div>
                    <div className="text-muted">{user.email}</div>
                  </td>
                  <td className="px-5 py-3">
                    {isSelf ? (
                      ROLE_LABELS[user.role]
                    ) : (
                      <RoleSelect
                        aria-label={`Papel de ${user.name}`}
                        className="min-w-36"
                        value={user.role}
                        disabled={update.isPending}
                        onChange={(event) =>
                          update.mutate({ id: user.id, role: event.target.value as UserRole })
                        }
                      />
                    )}
                  </td>
                  <td className={`px-5 py-3 ${isActive ? 'text-up' : 'text-muted'}`}>
                    {isActive ? 'Ativo' : 'Desativado'}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {!isSelf && (
                      <Button
                        aria-label={`${isActive ? 'Desativar' : 'Reativar'} ${user.name}`}
                        disabled={update.isPending}
                        onClick={() =>
                          update.mutate({ id: user.id, status: isActive ? 'DISABLED' : 'ACTIVE' })
                        }
                      >
                        {isActive ? 'Desativar' : 'Reativar'}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function RoleSelect(props: React.ComponentProps<'select'>) {
  return (
    <Select {...props}>
      {Object.entries(ROLE_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </Select>
  );
}

function Pagination(props: { page: number; total: number; onChange: (page: number) => void }) {
  const { page, total, onChange } = props;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1) return null;
  return (
    <nav aria-label="Páginas" className="mt-4 flex items-center justify-end gap-3 text-sm">
      <Button disabled={page === 1} onClick={() => onChange(page - 1)}>
        Anterior
      </Button>
      <span className="text-muted">
        Página {page} de {pages}
      </span>
      <Button disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Próxima
      </Button>
    </nav>
  );
}
