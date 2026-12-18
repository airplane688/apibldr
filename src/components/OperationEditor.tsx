import OperationExtras from './OperationExtras';
import { useId, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  isObject,
  text,
  type JsonObject,
  type ApiDocument,
  type Operation,
} from '../domain/document';
import { responseStatuses } from '../domain/suggestions';
import { Field, FieldError, FieldGrid, Hint, Method, Section } from './form';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

export default function OperationEditor({
  operation,
  document,
  onPatch,
  onDelete,
  suggestedId,
  onOpenSource,
}: {
  operation: Operation;
  document?: ApiDocument;
  onPatch: (patch: JsonObject) => void;
  onDelete: () => void;
  suggestedId?: string;
  onOpenSource: () => void;
}) {
  const id = useId();
  const [responseError, setResponseError] = useState('');
  const [responseStatus, setResponseStatus] = useState('');
  const [responseDescription, setResponseDescription] = useState('');
  const responses = isObject(operation.value.responses)
    ? operation.value.responses
    : {};
  function addResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = responseStatus.trim();
    if (!/^(default|[1-5](\d{2}|XX))$/.test(code))
      return setResponseError(
        'Use a status such as 200, 404, 2XX, or default.',
      );
    if (Object.hasOwn(responses, code))
      return setResponseError(
        `Response ${code} already exists. Edit it above.`,
      );
    onPatch({
      responses: {
        ...responses,
        [code]: { description: responseDescription },
      },
    });
    setResponseError('');
    setResponseStatus('');
    setResponseDescription('');
  }
  const codes = Object.keys(responses).filter((key) => !key.startsWith('x-'));
  return (
    <>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-baseline gap-3 text-lg font-semibold tracking-tight">
          <Method method={operation.method} className="w-auto text-sm" />{' '}
          <code className="min-w-0 font-mono break-all">{operation.path}</code>
        </h2>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 /> Remove operation
        </Button>
      </div>
      <Section title="Details">
        <FieldGrid>
          <Field label="Summary" htmlFor={`${id}-summary`} optional>
            <Input
              id={`${id}-summary`}
              value={text(operation.value.summary)}
              placeholder="A short description of this operation"
              onChange={(e) => onPatch({ summary: e.target.value })}
            />
          </Field>
          <Field label="Operation ID" htmlFor={`${id}-operation-id`} optional>
            <Input
              id={`${id}-operation-id`}
              className="font-mono"
              list="operation-id-suggestions"
              autoComplete="off"
              value={text(operation.value.operationId)}
              placeholder="listResources"
              onChange={(e) => onPatch({ operationId: e.target.value })}
            />
          </Field>
          <datalist id="operation-id-suggestions">
            {suggestedId && <option value={suggestedId} />}
          </datalist>
          <Field
            label="Description"
            htmlFor={`${id}-description`}
            optional
            className="md:col-span-2"
          >
            <Textarea
              id={`${id}-description`}
              rows={3}
              value={text(operation.value.description)}
              placeholder="Explain the behavior, constraints, and expected use."
              onChange={(e) => onPatch({ description: e.target.value })}
            />
          </Field>
        </FieldGrid>
      </Section>
      <Section title="Responses" meta={codes.length}>
        {!codes.length && <Hint>No responses yet.</Hint>}
        {codes.length > 0 && (
          <div className="flex flex-col gap-2">
            {codes.map((code) => {
              const response = responses[code];
              return (
                <div className="flex items-center gap-2" key={code}>
                  <code className="w-20 shrink-0 font-mono text-sm">
                    {code}
                  </code>
                  {isObject(response) && !response.$ref ? (
                    <label className="min-w-0 flex-1">
                      <span className="sr-only">
                        Response {code} description
                      </span>
                      <Input
                        value={text(response.description)}
                        onChange={(e) =>
                          onPatch({
                            responses: {
                              ...responses,
                              [code]: {
                                ...response,
                                description: e.target.value,
                              },
                            },
                          })
                        }
                      />
                    </label>
                  ) : (
                    <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                      {isObject(response) && response.$ref
                        ? `Reference: ${text(response.$ref)}`
                        : 'Edit this response in source.'}
                    </p>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={`Remove response ${code}`}
                    title="Remove response (Undo available)"
                    onClick={() => {
                      const next = { ...responses };
                      delete next[code];
                      onPatch({ responses: next });
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
        <form
          className="flex flex-wrap items-end gap-2 sm:flex-nowrap"
          onSubmit={addResponse}
        >
          <Field
            label="Status"
            htmlFor={`${id}-status`}
            className="w-20 shrink-0"
          >
            <Input
              id={`${id}-status`}
              name="status"
              className="font-mono"
              list="response-status-suggestions"
              autoComplete="off"
              value={responseStatus}
              onChange={(event) => {
                setResponseStatus(event.target.value);
                setResponseError('');
              }}
              aria-invalid={Boolean(responseError) || undefined}
              placeholder="201"
              required
              aria-describedby={responseError ? 'response-error' : undefined}
            />
          </Field>
          <datalist id="response-status-suggestions">
            {Object.entries(responseStatuses)
              .filter(([code]) => !Object.hasOwn(responses, code))
              .map(([code, description]) => (
                <option key={code} value={code}>
                  {description}
                </option>
              ))}
          </datalist>
          <Field
            label="Description"
            htmlFor={`${id}-response-description`}
            className="min-w-0 flex-1"
          >
            <Input
              id={`${id}-response-description`}
              name="description"
              list="response-description-suggestions"
              autoComplete="off"
              value={responseDescription}
              onChange={(event) => setResponseDescription(event.target.value)}
              placeholder="Resource created"
              required
            />
          </Field>
          <datalist id="response-description-suggestions">
            {responseStatuses[responseStatus.trim()] && (
              <option value={responseStatuses[responseStatus.trim()]} />
            )}
          </datalist>
          <Button
            type="submit"
            variant="outline"
            size="icon"
            aria-label="Add response"
            title="Add response"
          >
            <Plus />
          </Button>
        </form>
        {responseError && (
          <FieldError role="alert" id="response-error">
            {responseError}
          </FieldError>
        )}
      </Section>
      <OperationExtras
        value={operation.value}
        document={
          document ?? { openapi: '3.1.0', info: { title: '', version: '' } }
        }
        patch={onPatch}
      />
    </>
  );
}
