import BindingFields from './BindingFields';
import { useId, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  isObject,
  isAsync,
  text,
  type ApiDocument,
  type JsonObject,
} from '../domain/document';
import { asyncProtocols, asyncV3 } from '../domain/asyncapi';
import { getComponents, rewriteReferences } from '../domain/components';
import { TextField, Choice } from './ComponentFields';
import JsonField from './JsonField';
import {
  Disclosure,
  Field,
  FieldError,
  FieldGrid,
  Hint,
  ItemList,
  PageHeader,
  PageTitle,
  Section,
} from './form';
import { Button } from './ui/button';
import { Input } from './ui/input';
export type GeneralSection =
  'details' | 'documentation' | 'servers' | 'tags' | 'security';
export function SecurityRequirements({
  value,
  document,
  onChange,
}: {
  value: unknown;
  document: ApiDocument;
  onChange: (value: unknown) => void;
}) {
  const schemes = getComponents(document, 'securitySchemes');
  const requirements = Array.isArray(value) ? value : [];
  const [scheme, setScheme] = useState('');
  const [scopes, setScopes] = useState('');
  return (
    <Section title="Security requirements">
      <Hint>
        Rows are alternatives (OR); every scheme in a row is required (AND). An
        empty row allows anonymous access.
      </Hint>
      {requirements.length ? (
        <ul className="divide-y rounded-md border">
          {requirements.map((req, index) => (
            <li className="flex items-center gap-2 py-1 pr-1 pl-3" key={index}>
              <code className="min-w-0 flex-1 font-mono text-sm break-all">
                {JSON.stringify(req)}
              </code>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-destructive"
                aria-label={`Remove requirement ${index + 1}`}
                onClick={() =>
                  onChange(requirements.filter((_, i) => i !== index))
                }
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <Hint>No security requirements at this level.</Hint>
      )}
      {!Object.keys(schemes).length ? (
        <Hint>Create an authentication scheme in Components first.</Hint>
      ) : (
        <div className="flex flex-col gap-4">
          <FieldGrid>
            <Choice
              label="Security scheme"
              value={scheme}
              choices={Object.keys(schemes)}
              onChange={setScheme}
            />
            {!asyncV3(document) && (
              <TextField
                label="OAuth scopes"
                value={scopes}
                onChange={setScopes}
                hint="Comma-separated scopes, only for OAuth2 or OpenID Connect."
              />
            )}
          </FieldGrid>
          <Button
            variant="outline"
            className="self-start"
            disabled={!scheme}
            onClick={() => {
              onChange([
                ...requirements,
                ...(asyncV3(document)
                  ? [{ $ref: `#/components/securitySchemes/${scheme}` }]
                  : [
                      {
                        [scheme]: ['oauth2', 'openIdConnect'].includes(
                          String((schemes[scheme] as JsonObject)?.type),
                        )
                          ? scopes
                              .split(',')
                              .map((v) => v.trim())
                              .filter(Boolean)
                          : [],
                      },
                    ]),
              ]);
              setScopes('');
            }}
          >
            Add security requirement
          </Button>
        </div>
      )}
      <JsonField
        label="Combined security requirements"
        value={requirements}
        kind="array"
        onChange={onChange}
      />
    </Section>
  );
}
export default function GeneralSettings({
  section,
  onNavigate,
  document,
  onChange,
}: {
  section: GeneralSection;
  onNavigate?: (section: GeneralSection) => void;
  document: ApiDocument;
  onChange: (doc: ApiDocument, message?: string) => void;
}) {
  const id = useId();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const patch = (fields: JsonObject) => onChange({ ...document, ...fields });
  const info = (fields: JsonObject) =>
    patch({ info: { ...document.info, ...fields } });
  const async = isAsync(document);
  if (section === 'documentation') {
    const contact = isObject(document.info.contact)
      ? document.info.contact
      : {};
    const license = isObject(document.info.license)
      ? document.info.license
      : {};
    const docs = asyncV3(document)
      ? document.info.externalDocs
      : document.externalDocs;
    const external = isObject(docs) ? docs : {};
    const setDocs = (fields: JsonObject) =>
      asyncV3(document)
        ? info({ externalDocs: { ...external, ...fields } })
        : patch({ externalDocs: { ...external, ...fields } });
    return (
      <>
        <PageTitle>Documentation</PageTitle>
        <div className="flex flex-col gap-6">
          <Section title="Contact">
            <FieldGrid>
              {['name', 'email', 'url'].map((key) => (
                <TextField
                  key={key}
                  label={`Contact ${key === 'url' ? 'URL' : key}`}
                  value={contact[key]}
                  onChange={(v) => info({ contact: { ...contact, [key]: v } })}
                />
              ))}
            </FieldGrid>
          </Section>
          <Section title="License">
            <div className="flex flex-wrap gap-2">
              {[
                ['MIT', 'https://opensource.org/license/mit'],
                ['Apache 2.0', 'https://www.apache.org/licenses/LICENSE-2.0'],
                ['BSD 3-Clause', 'https://opensource.org/license/bsd-3-clause'],
              ].map(([name, url]) => (
                <Button
                  key={name}
                  variant="outline"
                  size="sm"
                  onClick={() => info({ license: { ...license, name, url } })}
                >
                  {name}
                </Button>
              ))}
            </div>
            <FieldGrid>
              <TextField
                label="License name"
                value={license.name}
                onChange={(name) => info({ license: { ...license, name } })}
              />
              <TextField
                label="License URL"
                value={license.url}
                onChange={(url) => info({ license: { ...license, url } })}
              />
            </FieldGrid>
          </Section>
          <Section title="External documentation">
            <TextField
              label="Documentation URL"
              value={external.url}
              onChange={(url) => setDocs({ url })}
            />
            <TextField
              label="Documentation description"
              multiline
              value={external.description}
              onChange={(description) => setDocs({ description })}
            />
          </Section>
        </div>
      </>
    );
  }
  if (section === 'security')
    return (
      <>
        <PageTitle>Security</PageTitle>
        {async ? (
          <div className="flex flex-col items-start gap-3">
            <Hint>AsyncAPI sets security per server.</Hint>
            <Button variant="outline" onClick={() => onNavigate?.('servers')}>
              Configure server security
            </Button>
          </div>
        ) : (
          <SecurityRequirements
            value={document.security}
            document={document}
            onChange={(security) => patch({ security })}
          />
        )}
      </>
    );
  if (section === 'tags') {
    const rawTags = asyncV3(document) ? document.info.tags : document.tags;
    const tags = Array.isArray(rawTags) ? rawTags : [];
    const saveTags = (tags: unknown[]) =>
      asyncV3(document) ? info({ tags }) : patch({ tags });
    return (
      <>
        <PageTitle>Tags</PageTitle>
        <div className="flex flex-col gap-4">
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = name.trim();
              if (!n) return;
              if (tags.some((tag) => isObject(tag) && tag.name === n)) {
                setError('A tag with this name already exists.');
                return;
              }
              saveTags([...tags, { name: n }]);
              setName('');
              setError('');
            }}
          >
            <Field label="Tag name" htmlFor={id} className="flex-1">
              <Input
                id={id}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Button type="submit">
              <Plus /> Add tag
            </Button>
          </form>
          {error && <FieldError role="alert">{error}</FieldError>}
          {!tags.length && <Hint>No tags yet.</Hint>}
        </div>
        {tags.length > 0 && (
          <ItemList>
            {tags.map(
              (tag, i) =>
                isObject(tag) && (
                  <Disclosure
                    summary={text(tag.name)}
                    key={i}
                    open
                    variant="item"
                    actions={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove tag"
                        title="Remove tag"
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => saveTags(tags.filter((_, j) => i !== j))}
                      >
                        <Trash2 />
                      </Button>
                    }
                  >
                    <TextField
                      label={`${text(tag.name)} description`}
                      multiline
                      value={tag.description}
                      onChange={(description) =>
                        saveTags(
                          tags.map((t, j) =>
                            j === i ? { ...tag, description } : t,
                          ),
                        )
                      }
                    />
                    <JsonField
                      label={`${text(tag.name)} documentation`}
                      value={tag.externalDocs}
                      onChange={(externalDocs) =>
                        saveTags(
                          tags.map((t, j) =>
                            j === i ? { ...tag, externalDocs } : t,
                          ),
                        )
                      }
                    />
                  </Disclosure>
                ),
            )}
          </ItemList>
        )}
      </>
    );
  }
  const servers: [string, unknown][] = async
    ? Object.entries(isObject(document.servers) ? document.servers : {})
    : (Array.isArray(document.servers) ? document.servers : []).map((s, i) => [
        String(i),
        s,
      ]);
  const setServer = (key: string, value: unknown) =>
    patch({
      servers: async
        ? { ...(document.servers as JsonObject), [key]: value }
        : servers.map(([k, s]) => (k === key ? value : s)),
    });
  const addServer = (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const key = name.trim();
        if (
          async &&
          (!/^[a-zA-Z0-9._-]+$/.test(key) || servers.some(([k]) => k === key))
        ) {
          setError(
            'Enter a unique server key using letters, digits, dots, underscores or hyphens.',
          );
          return;
        }
        const server = async
          ? {
              [asyncV3(document) ? 'host' : 'url']: 'localhost:9092',
              protocol: 'kafka',
            }
          : { url: 'https://api.example.com' };
        patch({
          servers: async
            ? {
                ...(isObject(document.servers) ? document.servers : {}),
                [key]: server,
              }
            : [...servers.map(([, s]) => s), server],
        });
        setName('');
        setError('');
      }}
    >
      {async && (
        <Field label="Server key" htmlFor={id} className="flex-1">
          <Input
            id={id}
            required
            className="font-mono"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="production"
          />
        </Field>
      )}
      <Button type="submit">
        <Plus /> Add server
      </Button>
    </form>
  );
  return (
    <>
      {async ? (
        <>
          <PageTitle>Servers</PageTitle>
          {addServer}
        </>
      ) : (
        <PageHeader title="Servers" actions={addServer} />
      )}
      {(error || !servers.length) && (
        <div className="flex flex-col gap-2">
          {error && <FieldError role="alert">{error}</FieldError>}
          {!servers.length && <Hint>No servers yet.</Hint>}
        </div>
      )}
      {servers.length > 0 && (
        <ItemList>
          {servers.map(([key, raw]) => {
            const value = isObject(raw) ? raw : {};
            const update = (fields: JsonObject) =>
              setServer(key, { ...value, ...fields });
            const field = async && asyncV3(document) ? 'host' : 'url';
            return (
              <Disclosure
                key={key}
                open
                variant="item"
                actions={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove server"
                    title="Remove server"
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={remove}
                  >
                    <Trash2 />
                  </Button>
                }
                summary={
                  <span className="font-mono">
                    {async ? key : text(value.url) || 'Server'}
                  </span>
                }
              >
                {value.$ref ? (
                  <TextField
                    label="Server reference"
                    value={value.$ref}
                    onChange={($ref) => update({ $ref })}
                  />
                ) : (
                  <>
                    <TextField
                      label={field === 'host' ? 'Server host' : 'Server URL'}
                      value={value[field]}
                      onChange={(v) => update({ [field]: v })}
                    />
                    {async && (
                      <>
                        <Choice
                          label="Protocol"
                          value={value.protocol}
                          choices={asyncProtocols}
                          onChange={(protocol) => update({ protocol })}
                        />
                        <TextField
                          label="Protocol version"
                          value={value.protocolVersion}
                          onChange={(protocolVersion) =>
                            update({ protocolVersion })
                          }
                        />
                        {asyncV3(document) && (
                          <TextField
                            label="Pathname"
                            value={value.pathname}
                            onChange={(pathname) => update({ pathname })}
                          />
                        )}
                      </>
                    )}
                    <TextField
                      label="Server description"
                      value={value.description}
                      multiline
                      onChange={(description) => update({ description })}
                    />
                    <JsonField
                      label="Server variables"
                      value={value.variables}
                      onChange={(variables) => update({ variables })}
                      hint={
                        'Use {variable} placeholders in the address. Define each variable’s default, description and optional enum.'
                      }
                    />
                    {async && (
                      <>
                        <SecurityRequirements
                          document={document}
                          value={value.security}
                          onChange={(security) => update({ security })}
                        />
                        <Disclosure
                          summary="Server bindings"
                          className="border-t"
                        >
                          <BindingFields
                            scope="server"
                            value={
                              isObject(value.bindings) ? value.bindings : {}
                            }
                            onChange={(bindings) => update({ bindings })}
                          />
                        </Disclosure>
                      </>
                    )}
                  </>
                )}
                <JsonField
                  label="Complete server definition"
                  value={value}
                  onChange={(v) => setServer(key, v)}
                />
              </Disclosure>
            );
            function remove() {
              if (async) {
                const ref = `#/servers/${encodeURIComponent(key.replace(/~/g, '~0').replace(/\//g, '~1'))}`;
                const hasRef =
                  JSON.stringify(
                    rewriteReferences(document, ref, '#removed-server'),
                  ) !== JSON.stringify(document);
                const named = Object.values(document.channels ?? {}).some(
                  (channel) =>
                    Array.isArray(channel.servers) &&
                    channel.servers.includes(key),
                );
                if (hasRef || named) {
                  setError(
                    'This server is used by a channel. Remove its references before deleting it.',
                  );
                  return;
                }
                const next = { ...(document.servers as JsonObject) };
                delete next[key];
                onChange(
                  { ...document, servers: next },
                  'Server removed. Undo restores it.',
                );
              } else
                onChange(
                  {
                    ...document,
                    servers: servers
                      .filter(([k]) => k !== key)
                      .map(([, v]) => v),
                  },
                  'Server removed. Undo restores it.',
                );
            }
          })}
        </ItemList>
      )}
    </>
  );
}
