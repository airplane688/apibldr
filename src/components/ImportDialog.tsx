import { useEffect, useRef, useState } from 'react';
import { Field, FieldError } from './form';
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
export default function ImportDialog({
  busy,
  error,
  onFile,
  onUrl,
  onClose,
}: {
  busy: boolean;
  error: string;
  onFile: (file: File, signal: AbortSignal) => Promise<boolean>;
  onUrl: (url: string, signal: AbortSignal) => Promise<boolean>;
  onClose: () => void;
}) {
  const controller = useRef<AbortController | null>(null);
  const [mode, setMode] = useState('file');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function cancel() {
    controller.current?.abort();
    onClose();
  }
  const segment =
    'flex h-7 cursor-pointer items-center rounded-md px-3 text-[13px] font-medium text-muted-foreground transition-colors has-checked:bg-background has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 dark:has-checked:bg-input/40';
  return (
    <Dialog open onOpenChange={(open) => !open && cancel()}>
      <DialogContent
        showCloseButton={false}
        onDrop={(event) => event.stopPropagation()}
      >
        <form
          className="flex flex-col gap-5"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy || (mode === 'file' && !file)) return;
            controller.current = new AbortController();
            const ok =
              mode === 'file'
                ? await onFile(file!, controller.current.signal)
                : await onUrl(url, controller.current.signal);
            if (ok) onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>Import</DialogTitle>
            <DialogDescription>
              OpenAPI, AsyncAPI, or Swagger 2.0, as JSON or YAML. This replaces
              the current API; Undo restores it.
            </DialogDescription>
          </DialogHeader>
          <fieldset
            className="m-0 flex flex-col gap-1.5 border-0 p-0"
            disabled={busy}
          >
            <legend className="mb-1.5 text-sm font-medium">Import from</legend>
            <div className="inline-flex w-fit rounded-lg bg-muted p-[3px]">
              <label className={segment}>
                <input
                  className="sr-only"
                  type="radio"
                  name="import-mode"
                  checked={mode === 'file'}
                  onChange={() => {
                    setFile(null);
                    setMode('file');
                  }}
                />
                File
              </label>
              <label className={segment}>
                <input
                  className="sr-only"
                  type="radio"
                  name="import-mode"
                  checked={mode === 'url'}
                  onChange={() => setMode('url')}
                />
                URL
              </label>
            </div>
          </fieldset>
          {mode === 'file' ? (
            <Field
              key="file"
              label="API definition file"
              htmlFor="import-file"
              hint="Up to 2 MB. You can also drop a file anywhere on the page."
              hintId="import-file-hint"
            >
              <Input
                id="import-file"
                type="file"
                aria-label="API definition file"
                aria-describedby="import-file-hint"
                disabled={busy}
                aria-required="true"
                className="cursor-pointer pt-1 pl-1"
                accept=".json,.yaml,.yml,application/json,application/yaml,text/yaml"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </Field>
          ) : (
            <Field
              key="url"
              label="Definition URL"
              htmlFor="import-url"
              hint="The server must allow cross-origin requests. Credentials are not sent."
              hintId="import-url-hint"
            >
              <Input
                id="import-url"
                type="url"
                aria-label="Definition URL"
                disabled={busy}
                required
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com/openapi.yaml"
                autoComplete="url"
                aria-describedby="import-url-hint"
              />
            </Field>
          )}
          {error && <FieldError role="alert">{error}</FieldError>}
          {busy && (
            <p role="status" className="sr-only">
              Importing…
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={cancel}>
              {busy ? 'Cancel import' : 'Cancel'}
            </Button>
            <Button type="submit" disabled={busy || (mode === 'file' && !file)}>
              {busy
                ? 'Importing…'
                : mode === 'file'
                  ? 'Import file'
                  : 'Import URL'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
