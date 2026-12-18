import {
  isObject,
  text,
  type ApiDocument,
  type JsonObject,
} from '../domain/document';
import { getComponents, componentRef } from '../domain/components';
import ComponentFields, { TextField, Choice, Flag } from './ComponentFields';
import JsonField from './JsonField';
import { SecurityRequirements } from './GeneralSettings';
import { Disclosure, Section } from './form';
import { Button } from './ui/button';
import { Trash2 } from 'lucide-react';
export default function OperationExtras({
  value,
  document,
  patch,
}: {
  value: JsonObject;
  document: ApiDocument;
  patch: (fields: JsonObject) => void;
}) {
  const schemas = Object.keys(getComponents(document, 'schemas'));
  const parameters = Array.isArray(value.parameters) ? value.parameters : [];
  const responses = isObject(value.responses) ? value.responses : {};
  return (
    <Section title="Request & schemas" className="gap-0">
      <Disclosure summary="Parameters" meta={parameters.length}>
        <div className="flex flex-wrap gap-2">
          {['query', 'header', 'cookie', 'path'].map((location) => (
            <Button
              key={location}
              variant="outline"
              size="sm"
              onClick={() =>
                patch({
                  parameters: [
                    ...parameters,
                    {
                      name: location === 'path' ? 'id' : 'parameter',
                      in: location,
                      required: location === 'path',
                      schema: { type: 'string' },
                    },
                  ],
                })
              }
            >
              Add {location} parameter
            </Button>
          ))}
        </div>
        <Choice
          label="Add reusable parameter"
          value=""
          choices={Object.keys(getComponents(document, 'parameters'))}
          onChange={(key) => {
            if (key)
              patch({
                parameters: [
                  ...parameters,
                  { $ref: componentRef('parameters', key) },
                ],
              });
          }}
        />
        {parameters.map((raw, i) => {
          const parameter = isObject(raw) ? raw : {};
          return (
            <Disclosure
              key={i}
              open
              variant="item"
              actions={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove parameter ${i + 1}`}
                  title="Remove parameter"
                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={() =>
                    patch({
                      parameters: parameters.filter((_, j) => j !== i),
                    })
                  }
                >
                  <Trash2 />
                </Button>
              }
              summary={
                text(parameter.name) ||
                text(parameter.$ref) ||
                `Parameter ${i + 1}`
              }
            >
              <ComponentFields
                category="parameters"
                value={parameter}
                schemas={schemas}
                patch={(fields) =>
                  patch({
                    parameters: parameters.map((v, j) =>
                      j === i ? { ...parameter, ...fields } : v,
                    ),
                  })
                }
              />
              <JsonField
                label={`Parameter ${i + 1} settings`}
                value={parameter}
                onChange={(v) =>
                  patch({
                    parameters: parameters.map((item, j) =>
                      j === i ? v : item,
                    ),
                  })
                }
              />
            </Disclosure>
          );
        })}
      </Disclosure>
      <Disclosure summary="Request body">
        <Choice
          label="Request body definition"
          value={
            isObject(value.requestBody) && value.requestBody.$ref
              ? text(value.requestBody.$ref)
              : value.requestBody
                ? 'Inline body'
                : 'No body'
          }
          choices={[
            'No body',
            'Inline body',
            ...Object.keys(getComponents(document, 'requestBodies')).map(
              (name) => componentRef('requestBodies', name),
            ),
          ]}
          onChange={(selection) => {
            if (selection)
              patch({
                requestBody:
                  selection === 'No body'
                    ? undefined
                    : selection === 'Inline body'
                      ? {
                          content: {
                            'application/json': {
                              schema: { type: 'object' },
                            },
                          },
                        }
                      : { $ref: selection },
              });
          }}
        />
        {isObject(value.requestBody) && (
          <>
            <ComponentFields
              category="requestBodies"
              value={value.requestBody}
              schemas={schemas}
              patch={(fields) =>
                patch({
                  requestBody: {
                    ...(value.requestBody as JsonObject),
                    ...fields,
                  },
                })
              }
            />
            <JsonField
              label="Request body settings"
              value={value.requestBody}
              onChange={(requestBody) => patch({ requestBody })}
            />
          </>
        )}
      </Disclosure>
      <Disclosure summary="Response content, headers & links">
        {Object.entries(responses)
          .filter(([code]) => !code.startsWith('x-'))
          .map(([code, raw]) => {
            const response = isObject(raw) ? raw : {};
            const update = (fields: JsonObject) =>
              patch({
                responses: {
                  ...responses,
                  [code]: { ...response, ...fields },
                },
              });
            return (
              <Disclosure
                key={code}
                variant="item"
                summary={`Response ${code}`}
              >
                <Choice
                  label={`Response ${code} definition`}
                  value={text(response.$ref) || 'Inline response'}
                  choices={[
                    'Inline response',
                    ...Object.keys(getComponents(document, 'responses')).map(
                      (name) => componentRef('responses', name),
                    ),
                  ]}
                  onChange={(selection) => {
                    if (selection)
                      patch({
                        responses: {
                          ...responses,
                          [code]:
                            selection === 'Inline response'
                              ? { description: 'Response' }
                              : { $ref: selection },
                        },
                      });
                  }}
                />
                <ComponentFields
                  category="responses"
                  value={response}
                  schemas={schemas}
                  patch={update}
                />
                <JsonField
                  label={`Response ${code} headers`}
                  value={response.headers}
                  onChange={(headers) => update({ headers })}
                />
                <JsonField
                  label={`Response ${code} links`}
                  value={response.links}
                  onChange={(links) => update({ links })}
                />
                <JsonField
                  label={`Complete response ${code}`}
                  value={response}
                  onChange={(v) =>
                    patch({ responses: { ...responses, [code]: v } })
                  }
                />
              </Disclosure>
            );
          })}
      </Disclosure>
      <Disclosure summary="Tags, security & advanced settings">
        <TextField
          label="Operation tags"
          value={Array.isArray(value.tags) ? value.tags.join(', ') : ''}
          onChange={(tags) =>
            patch({
              tags: tags
                .split(',')
                .map((v) => v.trim())
                .filter(Boolean),
            })
          }
          hint="Comma-separated tag names."
        />
        <Flag
          label="Deprecated operation"
          checked={value.deprecated === true}
          onChange={(deprecated) => patch({ deprecated })}
        />
        <SecurityRequirements
          document={document}
          value={value.security}
          onChange={(security) => patch({ security })}
        />
        <JsonField
          label="Operation servers"
          kind="array"
          value={value.servers}
          onChange={(servers) => patch({ servers })}
        />
        <JsonField
          label="Operation documentation"
          value={value.externalDocs}
          onChange={(externalDocs) => patch({ externalDocs })}
        />
        <JsonField
          label="Callbacks"
          value={value.callbacks}
          onChange={(callbacks) => patch({ callbacks })}
        />
      </Disclosure>
    </Section>
  );
}
