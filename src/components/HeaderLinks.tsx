import { useState } from 'react';
import { CircleHelp, ExternalLink } from 'lucide-react';
import { openFeedback } from '../integrations/feedback';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

const repository = 'https://github.com/Restcase/apibldr';
export default function HeaderLinks() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function feedback() {
    setError('');
    setLoading(true);
    try {
      await openFeedback();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Feedback could not open. Please try again or use GitHub issues.',
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="GitHub links"
            title="GitHub links"
          >
            <img
              src="/github-mark.png"
              className="size-4 rounded-full dark:invert"
              width="16"
              height="16"
              alt=""
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-label="GitHub resources">
          {[
            ['Repository', repository],
            ['Submit / view issues', `${repository}/issues`],
            ['Release notes', `${repository}/releases`],
          ].map(([label, href]) => (
            <DropdownMenuItem key={href} asChild>
              <a href={href} target="_blank" rel="noopener noreferrer">
                {label}
                <ExternalLink
                  className="ml-auto text-muted-foreground"
                  aria-hidden="true"
                />
              </a>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="relative">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Help and feedback"
          title="Help and feedback"
          disabled={loading}
          aria-busy={loading}
          onClick={feedback}
        >
          <CircleHelp />
        </Button>
        {(loading || error) && (
          <div
            className="absolute top-full right-0 z-50 mt-2 flex w-72 flex-col gap-3 rounded-md border bg-popover p-3 text-sm text-popover-foreground shadow-md"
            role={error ? 'alert' : 'status'}
          >
            {error ? (
              <>
                <p>{error}</p>
                <a
                  className="text-primary underline-offset-4 hover:underline"
                  href={`${repository}/issues`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open GitHub issues
                </a>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setError('')}
                  >
                    Dismiss
                  </Button>
                  <Button variant="outline" size="sm" onClick={feedback}>
                    Retry
                  </Button>
                </div>
              </>
            ) : (
              'Loading feedback…'
            )}
          </div>
        )}
      </div>
    </>
  );
}
