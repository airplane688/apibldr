import { useState } from 'react';
import { examples, type ExampleId } from '../domain/examples';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

export default function ExamplesDialog({
  onClose,
  onLoad,
}: {
  onClose: () => void;
  onLoad: (id: ExampleId) => void;
}) {
  const [selected, setSelected] = useState<ExampleId>('petstore');
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            onLoad(selected);
            onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>Examples</DialogTitle>
            <DialogDescription>
              Loading an example replaces the current API and any unapplied
              source changes. Undo restores them.
            </DialogDescription>
          </DialogHeader>
          <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
            <legend className="sr-only">Choose an example</legend>
            {examples.map((example) => (
              <label
                key={example.id}
                className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50 has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
              >
                <input
                  type="radio"
                  name="example"
                  className="mt-0.5 shrink-0"
                  checked={selected === example.id}
                  onChange={() => setSelected(example.id)}
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <strong className="text-sm font-medium">
                      {example.title}
                    </strong>
                    <span className="font-mono text-xs text-muted-foreground">
                      {example.specification}
                    </span>
                  </span>
                  <span className="text-[13px] text-muted-foreground">
                    {example.description}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" autoFocus onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Load example</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
