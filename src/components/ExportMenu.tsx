import { ChevronDown, Download } from 'lucide-react';
import type { Format } from '../domain/document';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export default function ExportMenu({
  disabled,
  primary,
  onExport,
}: {
  disabled: boolean;
  primary: boolean;
  onExport: (format: Format) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button size="sm" variant={primary ? 'default' : 'outline'}>
          <Download /> <span className="sr-only sm:not-sr-only">Export</span>
          <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Export format">
        {(['yaml', 'json'] as const).map((format) => (
          <DropdownMenuItem key={format} onSelect={() => onExport(format)}>
            Export {format.toUpperCase()}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
