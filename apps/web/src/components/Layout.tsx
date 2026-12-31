import { NavLink, Outlet } from 'react-router';

const NAVIGATION = [{ to: '/', label: 'Sistema' }];

export function Layout() {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[14rem_1fr]">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        Ir para o conteúdo
      </a>
      <aside className="flex items-center gap-6 border-b border-line bg-surface px-4 py-3 md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-3 md:py-5">
        <div className="flex items-center gap-2 px-2 font-semibold tracking-tight">
          <img src="/favicon.svg" alt="" className="size-6" />
          NexoOps
        </div>
        <nav aria-label="Principal">
          <ul className="flex gap-1 md:flex-col">
            {NAVIGATION.map(({ to, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end
                  className="block rounded-md px-3 py-2 text-sm text-muted hover:text-ink aria-[current=page]:bg-canvas aria-[current=page]:text-accent"
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main id="conteudo" className="mx-auto w-full max-w-4xl px-4 py-8 md:px-8">
        <Outlet />
      </main>
    </div>
  );
}
