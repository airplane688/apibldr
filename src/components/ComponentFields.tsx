import SchemaExampleMerge from './SchemaExampleMerge';
import MarkdownInput from './MarkdownInput';
import SchemaDetails from './SchemaDetails';
import { useId, useState } from 'react';
import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { isObject, text, type JsonObject } from '../domain/document';
import { componentRef, type ComponentCategory } from '../domain/components';
import { Field, FieldError, Hint, Section } from './form';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

export function TextField({
  label,
  value,
  onChange,
  multiline = false,
  hint,
}: {
  label: string;
  value: unknown;
  onChange: (value: string) => void;
  multiline?: boolean;
  hint?: string;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint} hintId={`${id}-hint`}>
      {multiline ? (
        <MarkdownInput
          id={id}
          describedBy={hint ? `${id}-hint` : undefined}
          value={text(value)}
          onChange={onChange}
        />
      ) : (
        <Input
          id={id}
          aria-describedby={hint ? `${id}-hint` : undefined}
          value={text(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}
export function Choice({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: unknown;
  choices: string[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  const current = text(value);
  return (
    <Field label={label} htmlFor={id}>
      <NativeSelect
        id={id}
        value={current}
        onChange={(event) => onChange(event.target.value)}
      >
        <NativeSelectOption value="">Not specified</NativeSelectOption>
        {[...new Set([...choices, ...(current ? [current] : [])])].map(
          (choice) => (
            <NativeSelectOption key={choice} value={choice}>
              {choice}
            </NativeSelectOption>
          ),
        )}
      </NativeSelect>
    </Field>
  );
}
export function Flag({
  label,
  checked,
  disabled,
  invalid,
  describedBy,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex min-h-8 items-center gap-2 text-sm has-disabled:opacity-50">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
const types = ['string', 'integer', 'number', 'boolean', 'object', 'array'];
export function SchemaChoice({
  schema,
  schemas,
  onChange,
  label = 'Schema type',
  compact = false,
}: {
  schema: unknown;
  schemas: string[];
  onChange: (value: JsonObject) => void;
  label?: string;
  /** Render the select alone, labelled for assistive technology only. */
  compact?: boolean;
}) {
  const value = isObject(schema) ? schema : {};
  const current = text(value.$ref) || text(value.type);
  const choices = [
    ...types,
    ...schemas.map((name) => componentRef('schemas', name)),
  ];
  function change(choice: string) {
    const next = { ...value };
    if (choice.startsWith('#')) {
      next.$ref = choice;
    } else {
      delete next.$ref;
      if (choice) next.type = choice;
      else delete next.type;
      if (choice === 'array' && next.items === undefined)
        next.items = { type: 'string' };
    }
    onChange(next);
  }
  if (compact)
    return (
      <NativeSelect
        aria-label={label}
        value={current}
        onChange={(event) => change(event.target.value)}
      >
        <NativeSelectOption value="">Not specified</NativeSelectOption>
        {[...new Set([...choices, ...(current ? [current] : [])])].map(
          (choice) => (
            <NativeSelectOption key={choice} value={choice}>
              {choice}
            </NativeSelectOption>
          ),
        )}
      </NativeSelect>
    );
  return (
    <Choice label={label} value={current} choices={choices} onChange={change} />
  );
}
export function Properties({
  value,
  patch,
  schemas,
  depth = 0,
}: {
  depth?: number;
  value: JsonObject;
  patch: (patch: JsonObject) => void;
  schemas: string[];
}) {
  const id = useId();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const properties = isObject(value.properties) ? value.properties : {};
  const required = Array.isArray(value.required) ? value.required : [];
  const keys = Object.keys(properties);
  return (
    <Section title="Properties" meta={keys.length || undefined}>
      {keys.length ? (
        <ul className="divide-y overflow-hidden rounded-md border">
          {Object.entries(properties).map(([key, property]) => (
            <li key={key} className="relative">
              {isObject(property) && depth < 8 ? (
                <details className="group/property">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 pr-[18rem] pl-3 outline-none select-none hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:pr-[20rem] [&::-webkit-details-marker]:hidden">
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-open/property:rotate-90"
                      aria-hidden="true"
                    />
                    <code className="min-w-0 truncate font-mono text-[13px]">
                      {key}
                    </code>
                    <span className="sr-only">details</span>
                  </summary>
                  <div className="flex flex-col gap-4 border-t px-3 py-4 pl-9">
                    <TextField
                      label={`${key} description`}
                      value={property.description}
                      onChange={(description) =>
                        patch({
                          properties: {
                            ...properties,
                            [key]: { ...property, description },
                          },
                        })
                      }
                    />
                    {property.type === 'object' && (
                      <Properties
                        value={property}
                        schemas={schemas}
                        depth={depth + 1}
                        patch={(fields) =>
                          patch({
                            properties: {
                              ...properties,
                              [key]: { ...property, ...fields },
                            },
                          })
                        }
                      />
                    )}
                    <SchemaDetails
                      value={property}
                      schemas={schemas}
                      depth={depth + 1}
                      patch={(fields) =>
                        patch({
                          properties: {
                            ...properties,
                            [key]: { ...property, ...fields },
                          },
                        })
                      }
                    />
                  </div>
                </details>
              ) : (
                <div className="flex min-h-11 items-center pr-[18rem] pl-9 sm:pr-[20rem]">
                  <code className="min-w-0 truncate font-mono text-[13px]">
                    {key}
                  </code>
                </div>
              )}
              <div className="absolute top-1.5 right-3 flex items-center gap-3">
                <div className="w-36 shrink-0 sm:w-44">
                  <SchemaChoice
                    compact
                    label={`${key} type`}
                    schema={property}
                    schemas={schemas}
                    onChange={(schema) =>
                      patch({ properties: { ...properties, [key]: schema } })
                    }
                  />
                </div>
                <label className="flex shrink-0 items-center gap-1.5 text-[13px] text-muted-foreground">
                  <input
                    type="checkbox"
                    aria-label={`${key} required`}
                    checked={required.includes(key)}
                    onChange={(event) =>
                      patch({
                        required: event.target.checked
                          ? [...new Set([...required, key])]
                          : required.filter((item) => item !== key),
                      })
                    }
                  />
                  Required
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Remove property ${key}`}
                  title="Remove property (Undo available)"
                  onClick={() => {
                    const next = { ...properties };
                    delete next[key];
                    patch({
                      properties: next,
                      required: required.filter((item) => item !== key),
                    });
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Hint>No properties yet. Add a field such as id or name.</Hint>
      )}
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          const key = name.trim();
          if (!key) return setError('Enter a property name.');
          if (Object.hasOwn(properties, key))
            return setError(
              'That property already exists. Choose another name.',
            );
          patch({ properties: { ...properties, [key]: { type: 'string' } } });
          setName('');
          setError('');
        }}
      >
        <label htmlFor={id} className="text-sm leading-none font-medium">
          Property name
        </label>
        <div className="flex gap-2">
          <Input
            id={id}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="name"
            required
            aria-invalid={Boolean(error) || undefined}
          />
          <Button type="submit" variant="outline">
            <Plus />
            Add property
          </Button>
        </div>
        {error && <FieldError role="alert">{error}</FieldError>}
      </form>
    </Section>
  );
}
export function ContentFields({
  value,
  patch,
  schemas,
}: {
  value: JsonObject;
  patch: (patch: JsonObject) => void;
  schemas: string[];
}) {
  const id = useId();
  const content = isObject(value.content) ? value.content : {};
  const [chosen, setChosen] = useState('');
  const [newMedia, setNewMedia] = useState('application/json');
  const [error, setError] = useState('');
  const current = Object.hasOwn(content, chosen)
    ? chosen
    : (Object.keys(content)[0] ?? '');
  const media = isObject(content[current]) ? content[current] : {};
  return (
    <Section title="Content">
      {current ? (
        <div className="grid gap-4 md:grid-cols-2 md:gap-x-6">
          <Choice
            label="Media type"
            value={current}
            choices={Object.keys(content)}
            onChange={setChosen}
          />
          <SchemaChoice
            schema={media.schema}
            schemas={schemas}
            onChange={(schema) =>
              patch({
                content: { ...content, [current]: { ...media, schema } },
              })
            }
          />
        </div>
      ) : (
        <Hint>
          No response body is defined. Add a media type when a body is expected.
        </Hint>
      )}
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!/^[^\s/]+\/[^\s/]+$/.test(newMedia))
            return setError('Enter a media type such as application/json.');
          if (Object.hasOwn(content, newMedia))
            return setError('That media type already exists. Select it above.');
          patch({
            content: { ...content, [newMedia]: { schema: { type: 'object' } } },
          });
          setChosen(newMedia);
          setError('');
        }}
      >
        <label htmlFor={id} className="text-sm leading-none font-medium">
          New media type
        </label>
        <div className="flex gap-2">
          <Input
            id={id}
            value={newMedia}
            onChange={(event) => setNewMedia(event.target.value)}
            list="component-media-types"
            aria-invalid={Boolean(error) || undefined}
          />
          <Button type="submit" variant="outline">
            Add media type
          </Button>
        </div>
        {error && <FieldError role="alert">{error}</FieldError>}
      </form>
      <datalist id="component-media-types">
        {[
          'application/json',
          'application/xml',
          'text/plain',
          'multipart/form-data',
        ].map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
    </Section>
  );
}
export function OAuthFields({
  value,
  patch,
  scopeKey = 'scopes',
}: {
  scopeKey?: string;
  value: JsonObject;
  patch: (patch: JsonObject) => void;
}) {
  const id = useId();
  const flows = isObject(value.flows) ? value.flows : {};
  const [selected, setSelected] = useState('authorizationCode');
  const [scopeName, setScopeName] = useState('');
  const [scopeDescription, setScopeDescription] = useState('');
  const [error, setError] = useState('');
  const kind = Object.hasOwn(flows, selected)
    ? selected
    : (Object.keys(flows)[0] ?? selected);
  const flow = isObject(flows[kind]) ? flows[kind] : {};
  const scopes = isObject(flow[scopeKey]) ? flow[scopeKey] : {};
  const update = (fields: JsonObject) =>
    patch({ flows: { ...flows, [kind]: { ...flow, ...fields } } });
  return (
    <>
      <Section title="OAuth flow">
        <Choice
          label="Flow type"
          value={kind}
          choices={[
            'authorizationCode',
            'implicit',
            'password',
            'clientCredentials',
          ]}
          onChange={(next) => {
            setSelected(next);
            if (next && !Object.hasOwn(flows, next))
              patch({
                flows: {
                  ...flows,
                  [next]: {
                    ...(['authorizationCode', 'implicit'].includes(next)
                      ? {
                          authorizationUrl:
                            'https://example.com/oauth/authorize',
                        }
                      : {}),
                    ...(next !== 'implicit'
                      ? { tokenUrl: 'https://example.com/oauth/token' }
                      : {}),
                    [scopeKey]: {},
                  },
                },
              });
          }}
        />
        {['authorizationCode', 'implicit'].includes(kind) && (
          <TextField
            label="Authorization URL"
            value={flow.authorizationUrl}
            onChange={(authorizationUrl) => update({ authorizationUrl })}
          />
        )}
        {kind !== 'implicit' && (
          <TextField
            label="Token URL"
            value={flow.tokenUrl}
            onChange={(tokenUrl) => update({ tokenUrl })}
          />
        )}
        <TextField
          label="Refresh URL (optional)"
          value={flow.refreshUrl}
          onChange={(refreshUrl) => update({ refreshUrl })}
        />
      </Section>
      <Section title="Scopes" meta={Object.keys(scopes).length || undefined}>
        {Object.entries(scopes).length > 0 && (
          <div className="flex flex-col gap-2">
            {Object.entries(scopes).map(([name, description]) => (
              <div
                className="grid grid-cols-[10rem_minmax(0,1fr)_2rem] items-center gap-2"
                key={name}
              >
                <code className="truncate font-mono text-[13px]" title={name}>
                  {name}
                </code>
                <Input
                  aria-label={`${name} description`}
                  value={text(description)}
                  onChange={(event) =>
                    update({
                      [scopeKey]: { ...scopes, [name]: event.target.value },
                    })
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="justify-self-end text-muted-foreground hover:text-destructive"
                  aria-label={`Remove scope ${name}`}
                  title="Remove scope"
                  onClick={() => {
                    const next = { ...scopes };
                    delete next[name];
                    update({ [scopeKey]: next });
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
        )}
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const name = scopeName.trim();
            if (!name || Object.hasOwn(scopes, name))
              return setError('Enter a new, unique scope name.');
            update({ [scopeKey]: { ...scopes, [name]: scopeDescription } });
            setScopeName('');
            setScopeDescription('');
            setError('');
          }}
        >
          <div className="grid grid-cols-[10rem_minmax(0,1fr)_2rem] items-end gap-2">
            <Field label="Scope name" htmlFor={`${id}-name`}>
              <Input
                id={`${id}-name`}
                className="font-mono"
                value={scopeName}
                onChange={(event) => setScopeName(event.target.value)}
                required
                placeholder="read:orders"
              />
            </Field>
            <Field label="Scope description" htmlFor={`${id}-description`}>
              <Input
                id={`${id}-description`}
                value={scopeDescription}
                onChange={(event) => setScopeDescription(event.target.value)}
              />
            </Field>
            <Button
              type="submit"
              variant="outline"
              size="icon"
              aria-label="Add scope"
              title="Add scope"
            >
              <Plus />
            </Button>
          </div>
          {error && <FieldError role="alert">{error}</FieldError>}
        </form>
      </Section>
    </>
  );
}
const httpMethods = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'options',
  'head',
  'trace',
];
export default function ComponentFields({
  category,
  value,
  patch,
  schemas,
}: {
  category: ComponentCategory;
  value: JsonObject;
  patch: (patch: JsonObject) => void;
  schemas: string[];
}) {
  const requiredHintId = useId();
  const invalidPathParameter =
    category === 'parameters' && value.in === 'path' && value.required !== true;
  if (value.$ref)
    return (
      <div className="flex flex-col gap-1.5 rounded-md border bg-muted/40 px-3 py-2.5 text-sm">
        <strong className="font-medium">Referenced definition</strong>
        <code className="font-mono text-[13px]">{text(value.$ref)}</code>
        <p className="text-[13px] text-muted-foreground">
          This definition points to another component. Use Advanced JSON to
          change the reference or add supported fields.
        </p>
      </div>
    );
  return (
    <div data-slot="component-fields" className="flex flex-col gap-6">
      {category !== 'callbacks' && category !== 'securitySchemes' && (
        <TextField
          label={
            category === 'responses'
              ? 'Response description'
              : 'Description (optional)'
          }
          hint={
            category === 'responses'
              ? 'Required. Explain what this response means.'
              : undefined
          }
          value={value.description}
          multiline
          onChange={(description) => patch({ description })}
        />
      )}
      {category === 'securitySchemes' && (
        <>
          <div className="grid gap-4 md:grid-cols-2 md:gap-x-6">
            <Choice
              label="Authentication type"
              value={value.type}
              choices={['http', 'apiKey', 'oauth2', 'openIdConnect']}
              onChange={(type) => patch({ type })}
            />
            {value.type === 'http' && (
              <Choice
                label="HTTP scheme"
                value={value.scheme}
                choices={['basic', 'bearer', 'digest']}
                onChange={(scheme) => patch({ scheme })}
              />
            )}
            {value.type === 'http' && value.scheme === 'bearer' && (
              <TextField
                label="Bearer format (optional)"
                value={value.bearerFormat}
                onChange={(bearerFormat) => patch({ bearerFormat })}
              />
            )}
            {value.type === 'apiKey' && (
              <>
                <TextField
                  label="API key name"
                  value={value.name}
                  onChange={(name) => patch({ name })}
                  hint="The header, query, or cookie name. Do not enter the secret key."
                />
                <Choice
                  label="API key location"
                  value={value.in}
                  choices={['header', 'query', 'cookie']}
                  onChange={(location) => patch({ in: location })}
                />
              </>
            )}
            {value.type === 'openIdConnect' && (
              <TextField
                label="OpenID discovery URL"
                value={value.openIdConnectUrl}
                onChange={(openIdConnectUrl) => patch({ openIdConnectUrl })}
              />
            )}
          </div>
          {value.type === 'oauth2' && (
            <OAuthFields value={value} patch={patch} />
          )}
          <TextField
            label="Description (optional)"
            value={value.description}
            multiline
            onChange={(description) => patch({ description })}
          />
        </>
      )}
      {category === 'schemas' && (
        <>
          <div className="grid gap-4 md:grid-cols-2 md:gap-x-6">
            <SchemaChoice
              label="Model type"
              schema={value}
              schemas={schemas}
              onChange={(next) => patch(next)}
            />
            {value.type === 'array' && (
              <SchemaChoice
                label="Array item type"
                schema={value.items}
                schemas={schemas}
                onChange={(items) => patch({ items })}
              />
            )}
          </div>
          {(value.type === 'object' || isObject(value.properties)) && (
            <Properties value={value} patch={patch} schemas={schemas} />
          )}
          <div>
            {value.type === 'object' && (
              <SchemaExampleMerge value={value} patch={patch} />
            )}
            <SchemaDetails value={value} schemas={schemas} patch={patch} />
          </div>
        </>
      )}
      {category === 'parameters' && (
        <>
          <div className="grid gap-4 md:grid-cols-2 md:gap-x-6">
            <TextField
              label="Parameter name"
              value={value.name}
              onChange={(name) => patch({ name })}
            />
            <Choice
              label="Parameter location"
              value={value.in}
              choices={['query', 'path', 'header', 'cookie']}
              onChange={(location) =>
                patch({
                  in: location,
                  ...(location === 'path' ? { required: true } : {}),
                })
              }
            />
          </div>
          <div className="flex flex-col gap-1">
            <Flag
              label="Required parameter"
              checked={value.required === true}
              disabled={value.in === 'path' && value.required === true}
              invalid={invalidPathParameter}
              describedBy={value.in === 'path' ? requiredHintId : undefined}
              onChange={(required) => patch({ required })}
            />
            {value.in === 'path' &&
              (invalidPathParameter ? (
                <FieldError id={requiredHintId}>
                  This path parameter must be required. Select Required
                  parameter to fix the definition.
                </FieldError>
              ) : (
                <Hint id={requiredHintId}>
                  Path parameters are always required.
                </Hint>
              ))}
          </div>
        </>
      )}
      {['parameters', 'headers'].includes(category) && (
        <SchemaChoice
          schema={value.schema}
          schemas={schemas}
          onChange={(schema) => patch({ schema })}
        />
      )}
      {category === 'requestBodies' && (
        <Flag
          label="Required request body"
          checked={value.required === true}
          onChange={(required) => patch({ required })}
        />
      )}
      {['responses', 'requestBodies'].includes(category) && (
        <ContentFields value={value} patch={patch} schemas={schemas} />
      )}
      {category === 'examples' && (
        <>
          <TextField
            label="Example summary"
            value={value.summary}
            onChange={(summary) => patch({ summary })}
          />
          {value.externalValue !== undefined ? (
            <TextField
              label="External example URL"
              value={value.externalValue}
              onChange={(externalValue) => patch({ externalValue })}
            />
          ) : (
            <Section title="Example value">
              <pre className="max-h-80 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[13px]">
                {JSON.stringify(value.value, null, 2)}
              </pre>
              <Hint>Use Advanced JSON to edit the sample value.</Hint>
            </Section>
          )}
        </>
      )}
      {category === 'links' && (
        <TextField
          label={
            value.operationRef !== undefined
              ? 'Target operation reference'
              : 'Target operation ID'
          }
          value={value.operationRef ?? value.operationId}
          onChange={(target) =>
            patch(
              value.operationRef !== undefined
                ? { operationRef: target }
                : { operationId: target },
            )
          }
        />
      )}
      {category === 'callbacks' && (
        <Section title="Callback expressions">
          <ul className="divide-y rounded-md border">
            {Object.entries(value)
              .filter(([key]) => !key.startsWith('x-'))
              .map(([expression, path]) => (
                <li
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2"
                  key={expression}
                >
                  <code className="min-w-0 font-mono text-[13px] break-all">
                    {expression}
                  </code>
                  <span className="text-[13px] text-muted-foreground">
                    {isObject(path)
                      ? Object.keys(path)
                          .filter((key) => httpMethods.includes(key))
                          .map((key) => key.toUpperCase())
                          .join(', ')
                      : 'Path item'}
                  </span>
                </li>
              ))}
          </ul>
          <Hint>
            Edit callback expressions, outgoing operations, and payloads using
            Advanced JSON.
          </Hint>
        </Section>
      )}
    </div>
  );
}
