import { Fragment, type ComponentProps, type ReactNode } from 'react';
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

/** Page title with the page's primary actions on the right. */
export function PageHeader({
  title,
  actions,
}: {
  title: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-h-8 flex-wrap items-center justify-between gap-3">
      <PageTitle>{title}</PageTitle>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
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
  hideLabel,
  className,
  children,
}: {
  label: ReactNode;
  /** Keep the label for assistive technology when context already names it. */
  hideLabel?: boolean;
  htmlFor?: string;
  optional?: boolean;
  hint?: ReactNode;
  hintId?: string;
  error?: ReactNode;
  errorId?: string;
  className?: string;
  children: ReactNode;
}) {
  if (typeof label === 'string' && label.endsWith(' (optional)')) {
    label = label.slice(0, -' (optional)'.length);
    optional = true;
  }
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className={cn(
          'text-sm leading-none font-medium',
          hideLabel && 'sr-only',
        )}
      >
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
 * find-in-page and form semantics. `section` rows share the content edge;
 * `item` cards hold one entry of a list, with optional header actions.
 */
export function Disclosure({
  summary,
  meta,
  open,
  actions,
  variant = 'section',
  className,
  children,
}: {
  summary: ReactNode;
  meta?: ReactNode;
  open?: boolean;
  actions?: ReactNode;
  variant?: 'section' | 'item';
  className?: string;
  children: ReactNode;
}) {
  const item = variant === 'item';
  const details = (
    <details
      open={open || undefined}
      className={cn(
        'group/disclosure',
        item
          ? 'rounded-lg border'
          : 'border-t first:border-t-0 [&:last-child>div]:pb-0',
        !actions && className,
      )}
    >
      <summary
        className={cn(
          'flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-[inherit] py-2 text-sm font-medium outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden',
          item && 'px-3 hover:bg-muted/40',
          actions && 'pr-12',
        )}
      >
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open/disclosure:rotate-90"
          aria-hidden="true"
        />
        {summary}
        {meta !== undefined && (
          <span className="font-normal text-muted-foreground tabular-nums">
            {meta}
          </span>
        )}
      </summary>
      <div
        className={cn(
          'flex flex-col gap-4',
          item ? 'border-t px-3 pt-4 pb-4' : 'pt-2 pb-5',
        )}
      >
        {children}
      </div>
    </details>
  );
  if (!actions) return details;
  return (
    <div className={cn('relative', className)}>
      {details}
      <div className="absolute top-1 right-1 flex items-center gap-1">
        {actions}
      </div>
    </div>
  );
}

/** Stack of `item` disclosures. */
export function ItemList({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-2', className)} {...props} />;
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

/** Lets long dotted or slashed names wrap at their separators. */
export function BreakableName({ name }: { name: string }) {
  return name.split(/(?<=[./])/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}
