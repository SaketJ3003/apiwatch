import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';

const buttonBase =
  'inline-flex min-h-11 items-center justify-center rounded-button px-5 font-medium transition-opacity hover:opacity-85 disabled:opacity-50';
const buttonKinds = {
  primary: 'bg-primary text-white',
  secondary: 'border border-line bg-card text-ink',
  danger: 'bg-down text-white',
};
type Kind = keyof typeof buttonKinds;

export function Button({
  kind = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Kind }) {
  return <button type="button" className={`${buttonBase} ${buttonKinds[kind]} ${className}`} {...props} />;
}

export function ButtonLink({ kind = 'secondary', className = '', ...props }: LinkProps & { kind?: Kind }) {
  return <Link className={`${buttonBase} ${buttonKinds[kind]} ${className}`} {...props} />;
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <section className={`min-w-0 rounded-card bg-card p-5 sm:p-7 ${className}`}>{children}</section>;
}

export function Field({
  label,
  hint,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-1.5 block min-h-11 w-full rounded-button border border-line bg-card px-3.5"
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-quiet">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Shows an error in words, and reads it out to people who use a screen reader. */
export function ErrorText({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-button bg-down px-4 py-3 text-white">
      {error.message}
    </p>
  );
}

export function Loading({ what }: { what: string }) {
  return (
    <p role="status" className="py-8 text-quiet">
      Loading {what}...
    </p>
  );
}

export function LoadError({ what, error, retry }: { what: string; error: Error; retry: () => void }) {
  return (
    <Card>
      <div role="alert">
        <h2 className="text-lg font-semibold">Couldn't load {what}</h2>
        <p className="mt-1 mb-4 text-quiet">{error.message}</p>
      </div>
      <Button onClick={retry}>Try again</Button>
    </Card>
  );
}

export function PageTitle({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-3 pt-2">
      <div className="min-w-0 flex-[1_1_320px]">
        <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.035em] break-words sm:text-[34px]">{title}</h1>
        {children && <div className="mt-1.5 text-quiet">{children}</div>}
      </div>
      {actions}
    </header>
  );
}
