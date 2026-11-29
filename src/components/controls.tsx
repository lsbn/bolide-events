/* a group of buttons where exactly one is pressed */
export function Segmented<T extends string | number>(p: {
  id: string;
  label: string;
  title: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="group" aria-label={p.label} id={p.id}>
      <span>{p.title}</span>
      {p.options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === p.value}
          onClick={() => p.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* an on/off switch button */
export function Toggle(p: {
  id: string;
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  hidden?: boolean;
}) {
  return (
    <button
      type="button"
      className="sw"
      id={p.id}
      aria-pressed={p.on}
      hidden={p.hidden}
      onClick={() => p.onChange(!p.on)}
    >
      <i></i>
      {p.label}
    </button>
  );
}
