import { useId, useState } from 'react';
import { inferSchema } from '../domain/infer-schema';
import type { JsonObject } from '../domain/document';
import { Field, FieldError } from './form';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

export default function InferSchemaDialog({
  openapi30,
  onClose,
  onAdd,
}: {
  openapi30: boolean;
  onClose: () => void;
  onAdd: (name: string, value: JsonObject) => void;
}) {
  const id = useId();
  const [name, setName] = useState('Model');
  const [source, setSource] = useState('');
  const [schema, setSchema] = useState<JsonObject | null>(null);
  const [error, setError] = useState('');
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create a schema from JSON</DialogTitle>
          <DialogDescription>
            Paste a representative example. Review the inferred types before
            adding the model; required fields and constraints are not inferred.
          </DialogDescription>
        </DialogHeader>
        <Field label="Schema name" htmlFor={`${id}-name`}>
          <Input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="JSON example" htmlFor={`${id}-source`}>
          <Textarea
            id={`${id}-source`}
            rows={8}
            spellCheck={false}
            className="font-mono text-[13px]"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setSchema(null);
            }}
          />
        </Field>
        <div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              try {
                const value: unknown = JSON.parse(source);
                setSchema({ ...inferSchema(value, openapi30), example: value });
                setError('');
              } catch (cause) {
                setError(
                  cause instanceof Error ? cause.message : 'Enter valid JSON.',
                );
              }
            }}
          >
            Preview inferred schema
          </Button>
        </div>
        {schema && (
          <div className="flex min-w-0 flex-col gap-1.5">
            <h3 className="text-sm font-medium">Proposed schema</h3>
            <pre className="max-h-72 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[13px]">
              {JSON.stringify(schema, null, 2)}
            </pre>
          </div>
        )}
        {error && <FieldError role="alert">{error}</FieldError>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!schema || !name.trim()}
            onClick={() => {
              try {
                onAdd(name.trim(), schema!);
                onClose();
              } catch (cause) {
                setError(
                  cause instanceof Error
                    ? cause.message
                    : 'Could not add schema.',
                );
              }
            }}
          >
            Add inferred schema
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
