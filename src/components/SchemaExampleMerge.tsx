import { useId, useState } from 'react';
import { inferSchema } from '../domain/infer-schema';
import { isObject, type JsonObject } from '../domain/document';
import { Actions, Disclosure, Field, FieldError, Hint } from './form';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';

const preview =
  'max-h-72 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[13px]';

export default function SchemaExampleMerge({
  value,
  patch,
}: {
  value: JsonObject;
  patch: (value: JsonObject) => void;
}) {
  const id = useId();
  const [source, setSource] = useState('');
  const [proposal, setProposal] = useState<JsonObject | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  return (
    <Disclosure summary="Infer properties from JSON">
      <Hint>
        Compare inferred properties with the current model before applying.
        Existing properties absent from the example are preserved.
      </Hint>
      <Field label="Object example" htmlFor={id}>
        <Textarea
          id={id}
          rows={5}
          spellCheck={false}
          className="font-mono text-[13px]"
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setProposal(null);
            setNotice('');
          }}
        />
      </Field>
      <div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            try {
              const example: unknown = JSON.parse(source);
              if (!isObject(example))
                throw new Error('Enter a JSON object to infer properties.');
              const inferred = inferSchema(example);
              const old = isObject(value.properties) ? value.properties : {};
              const properties = isObject(inferred.properties)
                ? inferred.properties
                : {};
              setProposal(
                Object.fromEntries(
                  [
                    ...new Set([
                      ...Object.keys(old),
                      ...Object.keys(properties),
                    ]),
                  ].map((key) => [
                    key,
                    {
                      ...(isObject(old[key]) ? old[key] : {}),
                      ...(isObject(properties[key]) ? properties[key] : {}),
                    },
                  ]),
                ),
              );
              setError('');
            } catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : 'Correct the example JSON.',
              );
            }
          }}
        >
          Compare properties
        </Button>
      </div>
      {proposal && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <h4 className="text-[13px] font-medium">Current properties</h4>
              <pre className={preview}>
                {JSON.stringify(value.properties ?? {}, null, 2)}
              </pre>
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <h4 className="text-[13px] font-medium">Proposed properties</h4>
              <pre className={preview}>{JSON.stringify(proposal, null, 2)}</pre>
            </div>
          </div>
          <Actions>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setProposal(null)}
            >
              Cancel inference
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                patch({ properties: proposal });
                setProposal(null);
                setNotice(
                  'Properties updated. Undo restores the previous model.',
                );
              }}
            >
              Apply inferred properties
            </Button>
          </Actions>
        </>
      )}
      {error && <FieldError role="alert">{error}</FieldError>}
      {notice && (
        <p role="status" className="text-[13px] text-muted-foreground">
          {notice}
        </p>
      )}
    </Disclosure>
  );
}
