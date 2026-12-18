import type { ComponentProps, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

/** Page heading for an editor view. */
export function PageTitle({ className, ...props }: ComponentProps<'h2'>) {
  return (
    <h2
      className={cn('text-lg font-semibold tracking-tight', className)}
      {...props}
    />
  );
}

/** A titled group of fields, separated from its neighbours by a rule. */
export function Section({
  title,
  meta,
  actions,
  className,
  children,
}: {
  title?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        'flex flex-col gap-4 border-t pt-6 first-of-type:border-t-0 first-of-type:pt-0',
        className,
      )}
    >
      {(title || actions) && (
        <div className="flex min-h-8 items-center justify-between gap-3">
          {title && (
            <h3 className="flex items-baseline gap-2 text-sm font-semibold">
              {title}
              {meta !== undefined && (
                <span className="font-normal text-muted-foreground tabular-nums">
                  {meta}
                </span>
              )}
            </h3>
          )}
          {actions && <div className="flex gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Label above control, optional hint or error below. */
export function Field({
  label,
  htmlFor,
  optional,
  hint,
  hintId,
  error,
  errorId,
  className,
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  optional?: boolean;
  hint?: ReactNode;
  hintId?: string;
  error?: ReactNode;
  errorId?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium leading-none">
        {label}
        {optional && (
          <>
            {' '}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </>
        )}
      </label>
      {children}
      {error ? (
        <FieldError id={errorId} role="alert">
          {error}
        </FieldError>
      ) : (
        hint && <Hint id={hintId}>{hint}</Hint>
      )}
    </div>
  );
}

export function Hint({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      className={cn('text-[13px] text-muted-foreground', className)}
      {...props}
    />
  );
}

export function FieldError({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p className={cn('text-[13px] text-destructive', className)} {...props} />
  );
}

/** Two columns on wide screens, one on narrow. */
export function FieldGrid({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('grid gap-4 md:grid-cols-2 md:gap-x-6', className)}
      {...props}
    />
  );
}

/** Right-aligned row of form buttons. */
export function Actions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('flex flex-wrap justify-end gap-2', className)}
      {...props}
    />
  );
}

/**
 * Native disclosure, so closed content stays in the document and keeps
 * find-in-page and form semantics.
 */
export function Disclosure({
  summary,
  meta,
  open,
  className,
  children,
}: {
  summary: ReactNode;
  meta?: ReactNode;
  open?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details
      open={open || undefined}
      className={cn('group/disclosure border-t first:border-t-0', className)}
    >
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 py-2 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 text-muted-foreground transition-transform group-open/disclosure:rotate-90"
          aria-hidden="true"
        />
        {summary}
        {meta !== undefined && (
          <span className="font-normal text-muted-foreground">{meta}</span>
        )}
      </summary>
      <div className="flex flex-col gap-4 pt-2 pb-6 pl-6">{children}</div>
    </details>
  );
}

/** Quiet inline message, e.g. unapplied source. */
export function Notice({
  tone = 'default',
  className,
  ...props
}: ComponentProps<'div'> & { tone?: 'default' | 'warning' | 'error' }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-3 py-2 text-[13px]',
        tone === 'warning' && 'border-warning/30 bg-warning/10 text-foreground',
        tone === 'error' &&
          'border-destructive/30 bg-destructive/10 text-destructive',
        tone === 'default' && 'bg-muted/50',
        className,
      )}
      {...props}
    />
  );
}

/** HTTP method label: text plus colour, never colour alone. */
export function Method({
  method,
  className,
}: {
  method: string;
  className?: string;
}) {
  const tone =
    method === 'get'
      ? 'text-success'
      : method === 'delete'
        ? 'text-destructive'
        : method === 'post' || method === 'put' || method === 'patch'
          ? 'text-warning'
          : 'text-muted-foreground';
  return (
    <span
      className={cn(
        'inline-block w-14 shrink-0 font-mono text-[11px] font-semibold uppercase',
        tone,
        className,
      )}
    >
      {method}
    </span>
  );
}
