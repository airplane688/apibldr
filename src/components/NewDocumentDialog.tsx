import { useState } from 'react';
import { Field } from './form';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from './ui/native-select';

const specifications = [
  {
    label: 'OpenAPI — HTTP APIs',
    options: [
      ['openapi:3.1.0', 'OpenAPI 3.1'],
      ['openapi:3.0.3', 'OpenAPI 3.0'],
    ],
  },
  {
    label: 'AsyncAPI — event-driven APIs',
    options: [
      ['asyncapi:2.6.0', 'AsyncAPI 2.6 (publish / subscribe)'],
      ['asyncapi:2.0.0', 'AsyncAPI 2.0 (original ApiBldr)'],
      ['asyncapi:3.0.0', 'AsyncAPI 3.0 (send / receive)'],
      ['asyncapi:3.1.0', 'AsyncAPI 3.1 (send / receive)'],
    ],
  },
] as const;

/** Picks the listed specification closest to the current document's. */
function closestSpecification(current: string) {
  const values: string[] = specifications.flatMap((group) =>
    group.options.map(([value]) => value),
  );
  if (values.includes(current)) return current;
  const minor = current.split('.').slice(0, 2).join('.');
  return (
    values.find((value) => value.startsWith(`${minor}.`)) ??
    values.find((value) => value.split(':')[0] === current.split(':')[0]) ??
    values[0]
  );
}

export default function NewDocumentDialog({
  initialSpec = 'openapi:3.1.0',
  onClose,
  onCreate,
}: {
  initialSpec?: string;
  onClose: () => void;
  onCreate: (spec: string) => void;
}) {
  const [spec, setSpec] = useState(() => closestSpecification(initialSpec));
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            onCreate(spec);
            onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>New API</DialogTitle>
            <DialogDescription>
              This replaces the current API. Undo restores it.
            </DialogDescription>
          </DialogHeader>
          <Field label="Specification" htmlFor="new-api-specification">
            <NativeSelect
              id="new-api-specification"
              value={spec}
              onChange={(e) => setSpec(e.target.value)}
            >
              {specifications.map((group) => (
                <NativeSelectOptGroup key={group.label} label={group.label}>
                  {group.options.map(([value, label]) => (
                    <NativeSelectOption key={value} value={value}>
                      {label}
                    </NativeSelectOption>
                  ))}
                </NativeSelectOptGroup>
              ))}
            </NativeSelect>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" autoFocus onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Create</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
