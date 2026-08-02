type Props = {
  value: number | null;
  max: number;
  label: string;
  onChange: (value: number) => void;
};

/**
 * Thumb-sized − / + control. From blank, − commits 0 and + commits 1, so both
 * of the common bids are a single tap.
 */
export function Stepper({ value, max, label, onChange }: Props) {
  const decrement = () => onChange(value === null ? 0 : Math.max(0, value - 1));
  const increment = () => onChange(value === null ? Math.min(1, max) : Math.min(max, value + 1));

  return (
    <div class="stepper" role="group" aria-label={label}>
      <button type="button" onClick={decrement} disabled={value === 0} aria-label={`${label}: minska`}>
        −
      </button>
      <output class={value === null ? 'stepper__value stepper__value--empty' : 'stepper__value'}>
        {value === null ? '–' : value}
      </output>
      <button type="button" onClick={increment} disabled={value !== null && value >= max} aria-label={`${label}: öka`}>
        +
      </button>
    </div>
  );
}
