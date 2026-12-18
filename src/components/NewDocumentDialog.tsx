import { useEffect, useRef, useState } from 'react';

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
  const dialog = useRef<HTMLDialogElement>(null);
  const [spec, setSpec] = useState(() => closestSpecification(initialSpec));
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    node.querySelector<HTMLButtonElement>('button')?.focus();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="component-dialog"
      onCancel={onClose}
      aria-labelledby="new-document-heading"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onCreate(spec);
          onClose();
        }}
      >
        <h2 id="new-document-heading">New API</h2>
        <p>This replaces the current API. Undo restores it.</p>
        <label>
          Specification
          <select value={spec} onChange={(e) => setSpec(e.target.value)}>
            {specifications.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="form-actions">
          <button type="button" autoFocus onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit">
            Create
          </button>
        </div>
      </form>
    </dialog>
  );
}
