import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePreference } from '../hooks/useTheme';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';

export default function ThemePicker({
  value,
  onChange,
}: {
  value: ThemePreference;
  onChange: (value: ThemePreference) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={value}
      aria-label="Color theme"
      onValueChange={(next) => next && onChange(next as ThemePreference)}
    >
      {(
        [
          { value: 'light', label: 'Light', Icon: Sun },
          { value: 'dark', label: 'Dark', Icon: Moon },
          { value: 'system', label: 'System', Icon: Monitor },
        ] as const
      ).map(({ value: option, label, Icon }) => (
        <ToggleGroupItem
          key={option}
          value={option}
          aria-label={label}
          title={`${label} theme`}
          className="text-muted-foreground data-[state=on]:text-foreground"
        >
          <Icon aria-hidden="true" />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
