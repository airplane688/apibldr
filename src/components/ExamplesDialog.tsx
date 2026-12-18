import { useEffect, useRef, useState } from 'react';
import { examples, type ExampleId } from '../domain/examples';

export default function ExamplesDialog({
  onClose,
  onLoad,
}: {
  onClose: () => void;
  onLoad: (id: ExampleId) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<ExampleId>('petstore');
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="component-dialog examples-dialog"
      aria-labelledby="examples-title"
      onCancel={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onLoad(selected);
          onClose();
        }}
      >
        <h2 id="examples-title">Examples</h2>
        <p>
          Loading an example replaces the current API and any unapplied source
          changes. Undo restores them.
        </p>
        <fieldset className="example-options">
          <legend>Choose an example</legend>
          {examples.map((example) => (
            <label key={example.id} className="example-option">
              <input
                type="radio"
                name="example"
                checked={selected === example.id}
                onChange={() => setSelected(example.id)}
              />
              <span>
                <strong>{example.title}</strong>
                <span className="muted">{example.specification}</span>
                <span>{example.description}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="form-actions">
          <button type="button" autoFocus onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit">
            Load example
          </button>
        </div>
      </form>
    </dialog>
  );
}
