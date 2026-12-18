import InferSchemaDialog from './InferSchemaDialog';
import { useId, useState, type FormEvent } from 'react';
import { Code2, Copy, Plus, Search, Trash2, X } from 'lucide-react';
import {
  isObject,
  parseApi,
  type ApiDocument,
  type JsonObject,
} from '../domain/document';
import {
  catalogFor,
  componentRef,
  getComponents,
  removeComponent,
  renameComponent,
  setComponent,
  uniqueComponentName,
  type ComponentCategory,
} from '../domain/components';
import ComponentFields from './ComponentFields';
import AsyncFields from './AsyncFields';
import { FieldError, Hint, Notice, PageTitle } from './form';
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
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

function AdvancedDialog({
  value,
  name,
  category,
  onClose,
  onApply,
}: {
  value: unknown;
  name: string;
  category: ComponentCategory;
  onClose: () => void;
  onApply: (value: unknown) => void;
}) {
  const id = useId();
  const [source, setSource] = useState(JSON.stringify(value, null, 2));
  const [error, setError] = useState('');
  function apply(event: FormEvent) {
    event.preventDefault();
    try {
      const parsed: unknown = JSON.parse(source);
      if (
        !isObject(parsed) &&
        !(category === 'schemas' && typeof parsed === 'boolean')
      )
        throw new Error('Enter a JSON object for this component.');
      onApply(parsed);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not apply this JSON. Correct it and try again.',
      );
    }
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl"
        showCloseButton={false}
      >
        <form onSubmit={apply} className="flex flex-col gap-4">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-3 right-3 text-muted-foreground"
            aria-label="Close component editor"
            onClick={onClose}
          >
            <X />
          </Button>
          <DialogHeader>
            <DialogTitle>Edit {name}</DialogTitle>
            <DialogDescription>
              Changes apply to this definition only. Undo restores the previous
              version.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-source`}>Component JSON</Label>
            <Textarea
              id={`${id}-source`}
              autoFocus
              spellCheck={false}
              rows={16}
              className="font-mono text-[13px]"
              value={source}
              onChange={(event) => setSource(event.target.value)}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            {error && (
              <FieldError id={`${id}-error`} role="alert">
                {error}
              </FieldError>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Apply component</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function ComponentName({
  name,
  onRename,
}: {
  name: string;
  onRename: (name: string) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(name);
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        onRename(draft.trim());
      }}
    >
      <Label htmlFor={id}>Component name</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          className="font-mono"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          required
          pattern="[a-zA-Z0-9._-]+"
          aria-describedby={`${id}-hint`}
        />
        <Button type="submit" variant="outline" disabled={draft === name}>
          Rename
        </Button>
      </div>
      <Hint id={`${id}-hint`}>Local references update when you rename.</Hint>
    </form>
  );
}
export default function ComponentWorkspace({
  category,
  document,
  onChange,
  initialSelected = '',
}: {
  category: ComponentCategory;
  document: ApiDocument;
  initialSelected?: string;
  onChange: (document: ApiDocument, message?: string) => void;
}) {
  const catalog = catalogFor(document, category);
  const entries = getComponents(document, category);
  const names = Object.keys(entries);
  const [selected, setSelected] = useState(initialSelected);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [inferring, setInferring] = useState(false);
  const active = Object.hasOwn(entries, selected) ? selected : (names[0] ?? '');
  const value = entries[active];
  const filtered = names.filter((name) =>
    name.toLowerCase().includes(query.toLowerCase()),
  );
  const schemas = Object.keys(getComponents(document, 'schemas'));
  function save(next: ApiDocument, notice: string) {
    // Apply the same size, JSON safety, and document checks as source editing.
    const checked = parseApi(JSON.stringify(next));
    onChange(checked, notice);
    setError('');
    setMessage(notice);
  }
  function add(preset = catalog.presets[0]) {
    try {
      const name = uniqueComponentName(document, category, preset.name);
      save(
        setComponent(document, category, name, structuredClone(preset.value)),
        `Added ${name}. Edit its fields below.`,
      );
      setSelected(name);
      setQuery('');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not add this definition. Try again.',
      );
    }
  }
  function replace(next: unknown) {
    if (
      category === 'schemas' &&
      typeof next === 'boolean' &&
      document.openapi?.startsWith('3.0')
    )
      throw new Error(
        'Boolean schemas need OpenAPI 3.1. Use a schema object for OpenAPI 3.0.',
      );
    save(setComponent(document, category, active, next), `Updated ${active}.`);
  }
  function patch(fields: JsonObject) {
    try {
      const current = isObject(value) ? { ...value } : {};
      if (
        category === 'securitySchemes' &&
        fields.type &&
        fields.type !== current.type
      ) {
        for (const key of [
          'scheme',
          'bearerFormat',
          'in',
          'name',
          'flows',
          'openIdConnectUrl',
        ])
          delete current[key];
        const preset = catalog.presets.find(
          (item) => item.value.type === fields.type,
        );
        Object.assign(current, structuredClone(preset?.value ?? {}));
      }
      replace({ ...current, ...fields });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not save this edit. Try again.',
      );
    }
  }
  return (
    <div className="flex flex-col gap-6">
      {inferring && (
        <InferSchemaDialog
          openapi30={document.openapi?.startsWith('3.0') === true}
          onClose={() => setInferring(false)}
          onAdd={(name, value) => {
            if (!/^[a-zA-Z0-9._-]+$/.test(name))
              throw new Error(
                'Use letters, digits, dots, underscores or hyphens.',
              );
            if (Object.hasOwn(entries, name))
              throw new Error('A schema with this name already exists.');
            save(
              setComponent(document, 'schemas', name, value),
              'Inferred schema added. Review the model before using it.',
            );
            setSelected(name);
          }}
        />
      )}
      <div className="flex items-center justify-between gap-4">
        <PageTitle>{catalog.title}</PageTitle>
        <Button type="button" onClick={() => add()}>
          <Plus />
          Add {catalog.singular}
        </Button>
      </div>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {names.length ? (
            <>
              <div className="flex flex-col gap-3">
                <div className="relative max-w-xs">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    aria-label="Find a component"
                    className="pl-8"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={`Find ${catalog.title.toLowerCase()}…`}
                  />
                </div>
                <nav
                  className="flex flex-wrap gap-1.5"
                  aria-label={`${catalog.title} definitions`}
                >
                  {filtered.map((name) => (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      key={name}
                      className="font-mono text-[13px] aria-[current=page]:border-primary aria-[current=page]:bg-primary/5 aria-[current=page]:text-primary"
                      aria-current={name === active ? 'page' : undefined}
                      onClick={() => {
                        setSelected(name);
                        setError('');
                      }}
                    >
                      {name}
                    </Button>
                  ))}
                </nav>
                {!filtered.length && (
                  <p className="text-sm text-muted-foreground">
                    No matching definitions.{' '}
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0"
                      onClick={() => setQuery('')}
                    >
                      Clear component search
                    </Button>
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-6 border-t pt-6" key={active}>
                <div className="flex flex-col gap-2">
                  <ComponentName
                    name={active}
                    onRename={(name) => {
                      try {
                        save(
                          renameComponent(document, category, active, name),
                          `Renamed ${active} to ${name}. Local references updated.`,
                        );
                        setSelected(name);
                      } catch (cause) {
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : 'Could not rename this definition. Try another name.',
                        );
                      }
                    }}
                  />
                  <p className="flex min-w-0 items-baseline gap-2 text-[13px] text-muted-foreground">
                    Reference
                    <code className="truncate font-mono text-foreground">
                      {componentRef(category, active)}
                    </code>
                  </p>
                </div>
                {isObject(value) ? (
                  document.asyncapi ? (
                    <AsyncFields
                      category={category}
                      value={value}
                      patch={patch}
                      document={document}
                      replace={replace}
                    />
                  ) : (
                    <ComponentFields
                      category={category}
                      value={value}
                      patch={patch}
                      schemas={schemas}
                    />
                  )
                ) : (
                  <Notice>
                    This definition uses{' '}
                    {typeof value === 'boolean'
                      ? 'a boolean schema'
                      : 'a shape without visual controls'}
                    . Edit it using Advanced JSON.
                  </Notice>
                )}
                <div className="flex flex-wrap items-center gap-2 border-t pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAdvanced(true)}
                  >
                    <Code2 />
                    Advanced JSON
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const name = uniqueComponentName(
                        document,
                        category,
                        `${active}Copy`,
                      );
                      try {
                        save(
                          setComponent(
                            document,
                            category,
                            name,
                            structuredClone(value),
                          ),
                          `Duplicated ${active} as ${name}.`,
                        );
                        setSelected(name);
                        setQuery('');
                      } catch (cause) {
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : 'Could not duplicate this definition.',
                        );
                      }
                    }}
                  >
                    <Copy />
                    Duplicate
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="ml-auto text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      try {
                        save(
                          removeComponent(document, category, active),
                          `Removed ${active}. Use Undo to restore it.`,
                        );
                        setSelected('');
                      } catch (cause) {
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : 'Could not remove this definition.',
                        );
                      }
                    }}
                  >
                    <Trash2 />
                    Remove {catalog.singular}
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-start gap-1 rounded-lg border border-dashed px-6 py-10">
              <h3 className="text-sm font-semibold">
                No {catalog.title.toLowerCase()} yet
              </h3>
              <p className="max-w-prose text-sm text-muted-foreground">
                {catalog.description}
              </p>
            </div>
          )}
          {error && (
            <FieldError role="alert" className="text-sm">
              {error}
            </FieldError>
          )}
          {message && (
            <p className="text-[13px] text-muted-foreground" role="status">
              {message}
            </p>
          )}
        </div>
        <aside
          className="flex flex-col gap-3 xl:border-l xl:pl-6"
          aria-label="Component guidance"
        >
          <h3 className="text-sm font-semibold">Templates</h3>
          <ul className="-mx-2 flex flex-wrap gap-0.5 xl:flex-col">
            {category === 'schemas' && (
              <li>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start font-normal"
                  onClick={() => setInferring(true)}
                >
                  <Plus className="text-muted-foreground" />
                  Infer from JSON
                </Button>
              </li>
            )}
            {catalog.presets.map((preset) => (
              <li key={preset.name}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start font-normal"
                  onClick={() => add(preset)}
                >
                  <Plus className="text-muted-foreground" />
                  {preset.label}
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-muted-foreground">{catalog.usage}</p>
        </aside>
      </div>
      {advanced && (
        <AdvancedDialog
          value={value}
          name={active}
          category={category}
          onClose={() => setAdvanced(false)}
          onApply={replace}
        />
      )}
    </div>
  );
}
