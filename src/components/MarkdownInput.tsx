import { lazy, Suspense, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
const Preview = lazy(() => import('./MarkdownPreview'));
export default function MarkdownInput({
  id,
  label,
  value,
  onChange,
  describedBy,
  placeholder,
}: {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
  placeholder?: string;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  function insert(before: string, after = '', fallback = 'text') {
    const node = input.current;
    if (!node) return;
    const start = node.selectionStart,
      end = node.selectionEnd;
    const selected = value.slice(start, end) || fallback;
    onChange(
      value.slice(0, start) + before + selected + after + value.slice(end),
    );
    requestAnimationFrame(() => {
      node.focus();
      node.setSelectionRange(
        start + before.length,
        start + before.length + selected.length,
      );
    });
  }
  return (
    <div className="overflow-hidden rounded-md border border-input focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
      <div
        className="flex items-center gap-0.5 overflow-x-auto border-b bg-muted/40 p-1"
        role="toolbar"
        aria-label="Markdown formatting"
      >
        {[
          ['Bold', '**', '**'],
          ['Italic', '_', '_'],
          ['Heading', '## ', ''],
          ['Code', '`', '`'],
          ['Quote', '> ', ''],
          ['List', '- ', ''],
          ['Link', '[', '](https://example.com)'],
          ['Image', '![', '](https://example.com/image.png)'],
        ].map(([name, before, after]) => (
          <Button
            key={name}
            type="button"
            variant="ghost"
            size="xs"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => insert(before, after)}
          >
            {name}
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="ml-auto text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
          aria-pressed={preview}
          onClick={() => setPreview(!preview)}
        >
          {preview ? 'Hide preview' : 'Preview'}
        </Button>
      </div>
      <Textarea
        ref={input}
        id={id}
        aria-label={label}
        aria-describedby={describedBy}
        rows={4}
        className="min-h-24 rounded-none border-0 bg-transparent focus-visible:ring-0 dark:bg-transparent"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      {preview && (
        <Suspense
          fallback={
            <p className="border-t p-3 text-sm text-muted-foreground">
              Loading preview…
            </p>
          }
        >
          <Preview source={value} />
        </Suspense>
      )}
    </div>
  );
}
