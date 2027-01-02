import { type ComponentProps, type ReactNode, useId } from 'react';
import { Link } from 'react-router';

const CONTROL =
  'w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink disabled:opacity-60';

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & ComponentProps<'input'>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        required
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={CONTROL}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextArea({ label, ...textarea }: { label: string } & ComponentProps<'textarea'>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <textarea id={id} rows={2} className={CONTROL} {...textarea} />
    </div>
  );
}

/** Campo de senha nova, com as mesmas regras da API. */
export function NewPasswordField(props: { label: string; name: string }) {
  return (
    <Field
      type="password"
      autoComplete="new-password"
      minLength={12}
      maxLength={128}
      hint="De 12 a 128 caracteres."
      {...props}
    />
  );
}

export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select className={`${CONTROL} ${className}`} {...props} />;
}

type ButtonVariant = 'primary' | 'secondary';

const buttonClass = (variant: ButtonVariant) =>
  `rounded-md border px-3 py-2 text-sm disabled:opacity-60 ${
    variant === 'primary'
      ? 'border-accent bg-accent font-medium text-canvas hover:brightness-110'
      : 'border-line hover:border-accent'
  }`;

export function Button({
  variant = 'secondary',
  ...props
}: { variant?: ButtonVariant } & ComponentProps<'button'>) {
  return <button type="button" className={buttonClass(variant)} {...props} />;
}

/** Link com a aparência de um botão. */
export function ButtonLink({
  variant = 'secondary',
  ...props
}: { variant?: ButtonVariant } & ComponentProps<typeof Link>) {
  return <Link className={buttonClass(variant)} {...props} />;
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md border border-down/40 px-3 py-2 text-sm text-down">
      {children}
    </p>
  );
}

/** Lê um campo de texto do formulário. */
export function readField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}
