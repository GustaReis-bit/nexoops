import type { ReactNode } from 'react';

/** Moldura das telas usadas antes do login. */
export function AccessPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-8 flex items-center gap-2 font-semibold tracking-tight">
        <img src="/favicon.svg" alt="" className="size-7" />
        NexoOps
      </div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}
