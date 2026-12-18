import { useState } from 'react';
import { Check } from 'lucide-react';
import { FieldError, Hint, Notice, Section } from './form';
import { Button } from './ui/button';
import type { ApiDocument, Diagnostic } from '../domain/document';
export default function SpecificationChecks({
  document,
}: {
  document: ApiDocument;
}) {
  const [checked, setChecked] = useState<ApiDocument | null>(null);
  const [issues, setIssues] = useState<Diagnostic[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run() {
    setBusy(true);
    setError('');
    try {
      const { validateSpecification } = await import('../domain/validation');
      setIssues(await validateSpecification(document));
      setChecked(document);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Validation could not run. Retry.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section
      title="Specification validation"
      meta={checked === document && issues.length ? issues.length : undefined}
      actions={
        <Button variant="outline" size="sm" disabled={busy} onClick={run}>
          {busy ? 'Validating…' : 'Validate'}
        </Button>
      }
    >
      <Hint>
        Validates against the official schema and resolves local references.
        Remote references are listed but not fetched.
      </Hint>
      {checked && checked !== document && (
        <Notice role="status" tone="warning">
          The document changed. Run validation again for current results.
        </Notice>
      )}
      {error && <FieldError role="alert">{error}</FieldError>}
      {checked === document && (
        <>
          {issues.length ? (
            <ul className="divide-y rounded-md border">
              {issues.slice(0, 100).map((issue, i) => (
                <li key={i} className="flex flex-col gap-0.5 px-3 py-2 text-sm">
                  <code className="text-xs text-muted-foreground">
                    {issue.location}
                  </code>
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p
              role="status"
              className="flex items-center gap-2 text-sm text-success"
            >
              <Check className="size-4" aria-hidden="true" /> Schema and local
              references are valid.
            </p>
          )}
          {issues.length > 100 && (
            <Hint>
              Showing the first 100 of {issues.length} issues. Fix these and
              validate again.
            </Hint>
          )}
        </>
      )}
    </Section>
  );
}
