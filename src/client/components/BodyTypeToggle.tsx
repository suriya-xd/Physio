import type { BodyType } from "../../shared/types";

const OPTIONS: { value: BodyType; label: string }[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

export function BodyTypeToggle({ value, onChange }: { value: BodyType; onChange(b: BodyType): void }) {
  return (
    <div role="group" aria-label="Body type" className="body-type-toggle" data-value={value}>
      {OPTIONS.map((o) => (
        <button key={o.value} type="button" className="seg" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
