import { cn } from 'polpo/helpers';

type Props<T extends string> = {
  label: string;
  options: Array<[T, string]>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

/** Two or three options side by side (Figma "Selector marca"): ink track, raised active option. */
export const Segmented = <T extends string>({ label, options, value, onChange, disabled }: Props<T>) => (
  <div role='radiogroup' aria-label={label} className='flex gap-0.5 rounded-md border border-border bg-ink p-0.5'>
    {options.map(([option, text]) => (
      <button
        key={option}
        type='button'
        role='radio'
        aria-checked={option === value}
        disabled={disabled}
        onClick={() => option !== value && onChange(option)}
        className={cn(
          'rounded px-2 py-[0.1875rem] t-small font-medium transition-colors disabled:opacity-60',
          option === value ? 'bg-raised text-foreground' : 'text-smoke hover:text-ash',
        )}
      >
        {text}
      </button>
    ))}
  </div>
);
