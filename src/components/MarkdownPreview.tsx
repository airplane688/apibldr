import Markdown from 'react-markdown';
export default function MarkdownPreview({ source }: { source: string }) {
  return (
    <div className="prose-preview border-t bg-muted/30 p-3">
      <Markdown skipHtml>{source || '*Nothing to preview yet.*'}</Markdown>
    </div>
  );
}
