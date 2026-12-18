import { Component, type ReactNode } from 'react';
import { Notice } from './form';
import { Textarea } from './ui/textarea';

export default class EditorBoundary extends Component<
  {
    source: string;
    onChange: (value: string) => void;
    readOnly: boolean;
    children: ReactNode;
  },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex h-full min-h-[400px] flex-col gap-3 p-4">
        <Notice tone="error" role="alert">
          The code editor could not load. You can still edit and export using
          the plain text editor below.
        </Notice>
        <label className="sr-only" htmlFor="fallback-source">
          API source
        </label>
        <Textarea
          id="fallback-source"
          className="flex-1 resize-none font-mono text-xs [field-sizing:fixed]"
          value={this.props.source}
          readOnly={this.props.readOnly}
          onChange={(event) => this.props.onChange(event.target.value)}
          spellCheck={false}
        />
      </div>
    );
  }
}
