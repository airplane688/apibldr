import { isObject, type JsonObject } from '../domain/document';
import {
  TextField,
  Choice,
  Flag,
  SchemaChoice,
  Properties,
} from './ComponentFields';
import { useId } from 'react';
import JsonField from './JsonField';
import { Disclosure, Field } from './form';
import { Input } from './ui/input';
export default function SchemaDetails({
  value,
  schemas,
  patch,
  depth = 0,
}: {
  value: JsonObject;
  schemas: string[];
  patch: (value: JsonObject) => void;
  depth?: number;
}) {
  const id = useId();
  return (
    <Disclosure summary="Schema details & constraints">
      <div className="grid gap-4 md:grid-cols-2 md:gap-x-6">
        <TextField
          label="Schema title"
          value={value.title}
          onChange={(title) => patch({ title })}
        />
        <Choice
          label="Format"
          value={value.format}
          choices={[
            'date',
            'date-time',
            'email',
            'uuid',
            'uri',
            'hostname',
            'ipv4',
            'ipv6',
            'int32',
            'int64',
            'float',
            'double',
            'byte',
            'binary',
            'password',
          ]}
          onChange={(format) => patch({ format: format || undefined })}
        />
      </div>
      <TextField
        label="Pattern"
        value={value.pattern}
        onChange={(pattern) => patch({ pattern: pattern || undefined })}
      />
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {[
          'minimum',
          'maximum',
          'multipleOf',
          'minLength',
          'maxLength',
          'minItems',
          'maxItems',
          'minProperties',
          'maxProperties',
        ].map((key) => (
          <Field
            key={key}
            label={<span className="font-mono text-[13px]">{key}</span>}
            htmlFor={`${id}-${key}`}
          >
            <Input
              id={`${id}-${key}`}
              type="number"
              value={typeof value[key] === 'number' ? String(value[key]) : ''}
              onChange={(e) =>
                patch({
                  [key]:
                    e.target.value === '' ? undefined : e.target.valueAsNumber,
                })
              }
            />
          </Field>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        {['readOnly', 'writeOnly', 'deprecated', 'uniqueItems'].map((key) => (
          <Flag
            key={key}
            label={key}
            checked={value[key] === true}
            onChange={(v) => patch({ [key]: v })}
          />
        ))}
      </div>
      {value.type === 'array' && depth < 8 && (
        <Disclosure summary="Array item schema">
          <SchemaChoice
            schema={value.items}
            schemas={schemas}
            onChange={(items) => patch({ items })}
          />
          {isObject(value.items) && (
            <>
              <TextField
                label="Item description"
                value={value.items.description}
                onChange={(description) =>
                  patch({
                    items: { ...(value.items as JsonObject), description },
                  })
                }
              />
              {value.items.type === 'object' && (
                <Properties
                  value={value.items}
                  schemas={schemas}
                  patch={(fields) =>
                    patch({
                      items: { ...(value.items as JsonObject), ...fields },
                    })
                  }
                  depth={depth + 1}
                />
              )}
              <SchemaDetails
                value={value.items}
                schemas={schemas}
                patch={(fields) =>
                  patch({
                    items: { ...(value.items as JsonObject), ...fields },
                  })
                }
                depth={depth + 1}
              />
            </>
          )}
        </Disclosure>
      )}
      <div>
        {['enum', 'examples', 'allOf', 'anyOf', 'oneOf'].map((key) => (
          <JsonField
            key={key}
            label={key}
            kind="array"
            value={value[key]}
            onChange={(v) => patch({ [key]: v })}
          />
        ))}
        {['default', 'const', 'additionalProperties'].map((key) => (
          <JsonField
            key={key}
            label={key}
            kind="any"
            value={value[key]}
            onChange={(v) => patch({ [key]: v })}
          />
        ))}
        {[
          'patternProperties',
          'propertyNames',
          'not',
          'discriminator',
          'xml',
          'externalDocs',
        ].map((key) => (
          <JsonField
            key={key}
            label={key}
            value={value[key]}
            onChange={(v) => patch({ [key]: v })}
          />
        ))}
      </div>
    </Disclosure>
  );
}
