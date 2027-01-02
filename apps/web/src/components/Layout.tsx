import { useMutation } from '@tanstack/react-query';
import { NavLink, Outlet } from 'react-router';
import { describeError } from '../api/client.js';
import { useCurrentUser, useSession } from '../auth/session.js';
import { Button, ErrorMessage } from './form.js';
import { ROLE_LABELS } from './roles.js';

const NAVIGATION = [
  { to: '/', label: 'Sistema', adminOnly: false },
  { to: '/monitores', label: 'Monitores', adminOnly: false },
  { to: '/usuarios', label: 'Usuários', adminOnly: true },
  { to: '/perfil', label: 'Perfil', adminOnly: false },
];

export function Layout() {
  const user = useCurrentUser();
  const { logout } = useSession();
  const signOut = useMutation({ mutationFn: logout });
  const items = NAVIGATION.filter(({ adminOnly }) => !adminOnly || user.role === 'ADMINISTRATOR');

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[14rem_1fr]">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        Ir para o conteúdo
      </a>
      <aside className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-surface px-4 py-3 md:flex-col md:flex-nowrap md:items-stretch md:border-b-0 md:border-r md:px-3 md:py-5">
        <div className="flex items-center gap-2 px-2 font-semibold tracking-tight">
          <img src="/favicon.svg" alt="" className="size-6" />
          NexoOps
        </div>
        <nav aria-label="Principal" className="max-w-full overflow-x-auto">
          <ul className="flex gap-1 md:flex-col">
            {items.map(({ to, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className="block rounded-md px-3 py-2 text-sm text-muted hover:text-ink aria-[current=page]:bg-canvas aria-[current=page]:text-accent"
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-3 md:ml-0 md:mt-auto md:flex-col md:items-stretch md:px-2">
          <div className="hidden min-w-0 text-sm md:block">
            <div className="truncate font-medium">{user.name}</div>
            <div className="text-muted">{ROLE_LABELS[user.role]}</div>
          </div>
          <Button disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            Sair
          </Button>
          {signOut.isError && <ErrorMessage>{describeError(signOut.error)}</ErrorMessage>}
        </div>
      </aside>
      <main id="conteudo" className="mx-auto w-full max-w-4xl px-4 py-8 md:px-8">
        <Outlet />
      </main>
    </div>
  );
}
