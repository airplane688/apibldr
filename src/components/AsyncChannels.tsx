import BindingFields from './BindingFields';
import { useId, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  isObject,
  text,
  type ApiDocument,
  type JsonObject,
} from '../domain/document';
import {
  addChannel,
  addAsyncOperation,
  asyncV3,
  channelOperations,
  patchAsyncOperation,
  removeChannel,
} from '../domain/asyncapi';
import { getComponents, componentRef } from '../domain/components';
import { TextField, Choice } from './ComponentFields';
import AsyncFields from './AsyncFields';
import JsonField from './JsonField';
import {
  BreakableName,
  Disclosure,
  Field,
  FieldError,
  Hint,
  PageTitle,
  Section,
} from './form';
import { Button } from './ui/button';
import { Input } from './ui/input';
export default function AsyncChannels({
  document,
  onChange,
  selectedChannel,
  onSelectChannel,
  listInSidebar = false,
}: {
  document: ApiDocument;
  /** The app sidebar lists channels, so the page skips its own list. */
  listInSidebar?: boolean;
  selectedChannel?: string;
  onSelectChannel?: (name: string) => void;
  onChange: (doc: ApiDocument, message?: string) => void;
}) {
  const [localSelected, setLocalSelected] = useState('');
  const selected = selectedChannel ?? localSelected;
  const setSelected = (name: string) => {
    setLocalSelected(name);
    onSelectChannel?.(name);
  };
  const id = useId();
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const channels = document.channels ?? {};
  const active = Object.hasOwn(channels, selected)
    ? selected
    : Object.keys(channels)[0];
  const channel = channels[active];
  const v3 = asyncV3(document);
  const messages = getComponents(document, 'messages');
  const save = (doc: ApiDocument, notice = '') => {
    onChange(doc, notice);
    setError('');
  };
  const patch = (fields: JsonObject) =>
    save({
      ...document,
      channels: { ...channels, [active]: { ...channel, ...fields } },
    });
  const attempt = (work: () => void) => {
    try {
      work();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not update this channel.',
      );
    }
  };
  return (
    <>
      <PageTitle>Channels</PageTitle>
      <div className="flex flex-col gap-4">
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            attempt(() => {
              save(addChannel(document, name.trim()), 'Channel added.');
              setSelected(name.trim());
              setName('');
            });
          }}
        >
          <Field label="New channel" htmlFor={id} className="flex-1">
            <Input
              id={id}
              required
              className="font-mono"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="orders.created"
              autoComplete="off"
            />
          </Field>
          <Button type="submit">
            <Plus /> Add channel
          </Button>
        </form>
        {error && <FieldError role="alert">{error}</FieldError>}
        {!Object.keys(channels).length ? (
          <div className="flex flex-col gap-1 rounded-md border border-dashed px-4 py-8 text-center">
            <h3 className="text-sm font-medium">No channels yet</h3>
            <Hint>
              A channel is a topic, queue, routing key, or event address.
            </Hint>
          </div>
        ) : listInSidebar ? null : (
          <>
            <TextField
              label="Find a channel"
              value={query}
              onChange={setQuery}
            />
            <nav className="flex flex-wrap gap-1" aria-label="Channels">
              {Object.keys(channels)
                .filter((key) =>
                  key.toLowerCase().includes(query.toLowerCase()),
                )
                .map((key) => (
                  <Button
                    key={key}
                    variant={key === active ? 'secondary' : 'ghost'}
                    size="sm"
                    className="font-mono"
                    aria-pressed={key === active}
                    onClick={() => setSelected(key)}
                  >
                    {key}
                  </Button>
                ))}
            </nav>
            {Object.keys(channels).every(
              (key) => !key.toLowerCase().includes(query.toLowerCase()),
            ) && (
              <div className="flex items-center gap-2">
                <Hint>No matching channels.</Hint>
                <Button variant="ghost" size="sm" onClick={() => setQuery('')}>
                  Clear search
                </Button>
              </div>
            )}
          </>
        )}
      </div>
      {Object.keys(channels).length > 0 && (
        <div className="flex flex-col gap-6 border-t pt-6">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 pt-1 font-mono text-base font-semibold [overflow-wrap:anywhere]">
              <BreakableName name={active} />
            </h3>
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() =>
                attempt(() =>
                  save(
                    removeChannel(document, active),
                    'Channel removed. Undo restores it.',
                  ),
                )
              }
            >
              <Trash2 /> Remove channel
            </Button>
          </div>
          {channel.$ref ? (
            <TextField
              label="Channel reference"
              value={channel.$ref}
              onChange={($ref) => patch({ $ref })}
            />
          ) : (
            <>
              {v3 && (
                <TextField
                  label="Channel address"
                  value={channel.address}
                  onChange={(address) => patch({ address })}
                />
              )}
              <TextField
                label="Channel description"
                value={channel.description}
                multiline
                onChange={(description) => patch({ description })}
              />
              {v3 && (
                <Section title="Channel messages" className="gap-0">
                  <div className="pb-4">
                    <Choice
                      label="Add reusable message"
                      value=""
                      choices={Object.keys(messages)}
                      onChange={(key) => {
                        if (key)
                          patch({
                            messages: {
                              ...(isObject(channel.messages)
                                ? channel.messages
                                : {}),
                              [key]: { $ref: componentRef('messages', key) },
                            },
                          });
                      }}
                    />
                  </div>
                  {Object.entries(
                    isObject(channel.messages) ? channel.messages : {},
                  ).map(([key, message]) => (
                    <Disclosure
                      key={key}
                      variant="item"
                      summary={<span className="font-mono">{key}</span>}
                      actions={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Remove message"
                          title="Remove message"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => {
                            const next = {
                              ...(channel.messages as JsonObject),
                            };
                            delete next[key];
                            patch({ messages: next });
                          }}
                        >
                          <Trash2 />
                        </Button>
                      }
                    >
                      <AsyncFields
                        category="messages"
                        value={isObject(message) ? message : {}}
                        document={document}
                        patch={(fields) =>
                          patch({
                            messages: {
                              ...(channel.messages as JsonObject),
                              [key]: {
                                ...(isObject(message) ? message : {}),
                                ...fields,
                              },
                            },
                          })
                        }
                      />
                    </Disclosure>
                  ))}
                  <div className="border-t pt-4">
                    <JsonField
                      label="Channel message definitions"
                      value={channel.messages}
                      onChange={(messages) => patch({ messages })}
                    />
                  </div>
                </Section>
              )}
              <Section title="Operations" className="gap-0">
                <Hint>
                  {v3
                    ? 'Send and receive describe what this application does. Operations reference this channel.'
                    : 'Publish means this application receives messages published to the channel. Subscribe means this application sends messages to subscribers (AsyncAPI 2.x terminology).'}
                </Hint>
                <div className="flex flex-wrap gap-2 pt-3 pb-4">
                  {(v3 ? ['send', 'receive'] : ['publish', 'subscribe']).map(
                    (action) => (
                      <Button
                        key={action}
                        variant="outline"
                        size="sm"
                        disabled={!v3 && !!channel[action]}
                        onClick={() =>
                          attempt(() =>
                            save(
                              addAsyncOperation(document, active, action),
                              'Operation added.',
                            ),
                          )
                        }
                      >
                        Add {action}
                      </Button>
                    ),
                  )}
                </div>
                {channelOperations(document, active).map(([key, operation]) => {
                  const update = (fields: JsonObject) =>
                    save(
                      patchAsyncOperation(document, active, key, {
                        ...operation,
                        ...fields,
                      }),
                    );
                  const message = isObject(operation.message)
                    ? operation.message
                    : {};
                  return (
                    <Disclosure
                      key={key}
                      open
                      variant="item"
                      summary={<span className="font-mono">{key}</span>}
                      actions={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Remove operation"
                          title="Remove operation"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() =>
                            save(
                              patchAsyncOperation(document, active, key, null),
                              'Operation removed. Undo restores it.',
                            )
                          }
                        >
                          <Trash2 />
                        </Button>
                      }
                    >
                      <TextField
                        label={`${key} summary`}
                        value={operation.summary}
                        onChange={(summary) => update({ summary })}
                      />
                      <TextField
                        label={`${key} description`}
                        value={operation.description}
                        multiline
                        onChange={(description) => update({ description })}
                      />
                      {!v3 && (
                        <TextField
                          label={`${key} operation ID`}
                          value={operation.operationId}
                          onChange={(operationId) => update({ operationId })}
                        />
                      )}
                      {!v3 ? (
                        <>
                          <Choice
                            label={`${key} message`}
                            value={text(message.$ref) || 'Inline message'}
                            choices={[
                              'Inline message',
                              ...Object.keys(messages).map((name) =>
                                componentRef('messages', name),
                              ),
                            ]}
                            onChange={(ref) => {
                              if (ref)
                                update({
                                  message:
                                    ref === 'Inline message'
                                      ? {
                                          payload: {
                                            type: 'object',
                                            properties: {},
                                          },
                                        }
                                      : { $ref: ref },
                                });
                            }}
                          />
                          {!message.$ref && (
                            <AsyncFields
                              category="messages"
                              value={message}
                              document={document}
                              patch={(fields) =>
                                update({
                                  message: { ...message, ...fields },
                                })
                              }
                            />
                          )}
                          <JsonField
                            label={`${key} message alternatives`}
                            value={operation.message}
                            onChange={(message) => update({ message })}
                            hint="Use oneOf to describe alternative messages."
                          />
                        </>
                      ) : (
                        <JsonField
                          label={`${key} message references`}
                          kind="array"
                          value={operation.messages}
                          onChange={(messages) => update({ messages })}
                          hint="Reference messages under this channel, for example #/channels/orders/messages/OrderCreated."
                        />
                      )}
                      <JsonField
                        label={`${key} traits`}
                        kind="array"
                        value={operation.traits}
                        onChange={(traits) => update({ traits })}
                      />
                      <Disclosure summary={`${key} bindings`}>
                        <BindingFields
                          scope="operation"
                          value={
                            isObject(operation.bindings)
                              ? operation.bindings
                              : {}
                          }
                          onChange={(bindings) => update({ bindings })}
                        />
                      </Disclosure>
                      <JsonField
                        label={`${key} advanced fields`}
                        value={operation}
                        onChange={(value) =>
                          save(
                            patchAsyncOperation(
                              document,
                              active,
                              key,
                              value as JsonObject,
                            ),
                          )
                        }
                      />
                    </Disclosure>
                  );
                })}
              </Section>
              <Section title="Advanced">
                <JsonField
                  label="Channel parameters"
                  value={channel.parameters}
                  onChange={(parameters) => patch({ parameters })}
                />
                <Disclosure summary="Channel bindings" className="border-y">
                  <BindingFields
                    scope="channel"
                    value={isObject(channel.bindings) ? channel.bindings : {}}
                    onChange={(bindings) => patch({ bindings })}
                  />
                </Disclosure>
                <JsonField
                  label="Channel servers"
                  kind="array"
                  value={channel.servers}
                  onChange={(servers) => patch({ servers })}
                />
              </Section>
            </>
          )}
          <JsonField
            label="Complete channel definition"
            value={channel}
            onChange={(value) =>
              save({
                ...document,
                channels: { ...channels, [active]: value as JsonObject },
              })
            }
          />
        </div>
      )}
    </>
  );
}
