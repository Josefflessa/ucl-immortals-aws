// UCL Immortals — the game's own dropdown. Replaces the browser's native <select>, which draws its list with the
// system's look (white highlight, wrong font, no theme). Built on Radix Select, so keyboard, typeahead, screen
// readers and the stacking over a dialog come from the library; the look comes from the `.ui-select*` tokens.
import type { ReactNode } from 'react';
import * as RadixSelect from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../lib/utils';

export interface SelectOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface SelectGroup {
  label: string;
  options: SelectOption[];
}

// Radix does not accept '' as an item value (it means "nothing chosen"), but a "none" option is a real choice here.
const EMPTY = '\u0000empty';
const toRadix = (value: string) => (value === '' ? EMPTY : value);
const fromRadix = (value: string) => (value === EMPTY ? '' : value);

function Item({ option }: { option: SelectOption }) {
  return (
    <RadixSelect.Item value={toRadix(option.value)} disabled={option.disabled} className="ui-select__item">
      <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
      <RadixSelect.ItemIndicator className="ui-select__check"><Check size={18} aria-hidden="true" /></RadixSelect.ItemIndicator>
    </RadixSelect.Item>
  );
}

export function Select({ value, onValueChange, options, groups, id, disabled, className, 'aria-label': ariaLabel, 'aria-describedby': describedBy }: {
  value: string;
  onValueChange: (value: string) => void;
  /** Flat list, or `groups` for a list with headings. */
  options?: SelectOption[];
  groups?: SelectGroup[];
  id?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}) {
  return (
    <RadixSelect.Root value={toRadix(value)} onValueChange={next => onValueChange(fromRadix(next))} disabled={disabled}>
      <RadixSelect.Trigger id={id} aria-label={ariaLabel} aria-describedby={describedBy} className={cn('ui-select', className)}>
        <span className="min-w-0 flex-1 truncate text-left"><RadixSelect.Value /></span>
        <RadixSelect.Icon className="ui-select__chevron"><ChevronDown size={16} aria-hidden="true" /></RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content position="popper" sideOffset={6} collisionPadding={12} className="ui-select__content">
          <RadixSelect.Viewport className="ui-select__viewport">
            {options?.map(option => <Item key={option.value} option={option} />)}
            {groups?.map(group => (
              <RadixSelect.Group key={group.label}>
                <RadixSelect.Label className="ui-select__label">{group.label}</RadixSelect.Label>
                {group.options.map(option => <Item key={option.value} option={option} />)}
              </RadixSelect.Group>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
