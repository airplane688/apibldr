import { useId, useState } from 'react';
import { Actions, Disclosure, Field, FieldError, Hint } from './form';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
/** Scoped advanced editing: drafts stay local until Apply and never replace the whole document. */
export default function JsonField({
  label,
  value,
  onChange,
  hint,
  kind = 'object',
}: {
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
  hint?: string;
  kind?: 'object' | 'array' | 'any';
}) {
  const id = useId();
  const current = JSON.stringify(
    value ?? (kind === 'array' ? [] : {}),
    null,
    2,
  );
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  function apply() {
    try {
      const parsed: unknown = JSON.parse(draft ?? current);
      if (kind === 'array' && !Array.isArray(parsed))
        throw new Error('Enter a JSON array.');
      if (
        kind === 'object' &&
        (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed))
      )
        throw new Error('Enter a JSON object.');
      onChange(parsed);
      setDraft(null);
      setError('');
      setNotice(`${label} applied.`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Correct the JSON and retry.',
      );
    }
  }
  return (
    <Disclosure summary={label}>
      {hint && <Hint>{hint}</Hint>}
      <Field label={`${label} JSON`} htmlFor={id} hideLabel>
        <Textarea
          id={id}
          rows={7}
          className="font-mono text-xs"
          spellCheck={false}
          value={draft ?? current}
          onChange={(e) => {
            setDraft(e.target.value);
            setNotice('');
          }}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      </Field>
      {draft !== null && (
        <Hint role="status">
          Unapplied changes. Apply this edit before switching sections.
        </Hint>
      )}
      {error && (
        <FieldError id={`${id}-error`} role="alert">
          {error}
        </FieldError>
      )}
      <Actions>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={draft === null}
          onClick={() => {
            setDraft(null);
            setError('');
          }}
        >
          Discard edit
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={draft === null}
          onClick={apply}
        >
          Apply {label.toLowerCase()}
        </Button>
      </Actions>
      {notice && <Hint role="status">{notice}</Hint>}
    </Disclosure>
  );
}
