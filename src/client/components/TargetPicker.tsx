import { TARGETS, TARGET_GROUPS, type TargetId } from "../../shared/targets";
import type { Side } from "../../shared/types";

type Value = { targetId: TargetId; side: Side };

export function TargetPicker({ value, onChange }: { value: Value | null; onChange(v: Value): void }) {
  const sided = value ? TARGETS[value.targetId].sided : false;

  function pickTarget(id: TargetId) {
    if (!TARGETS[id].sided) return onChange({ targetId: id, side: "center" });
    const keep = value && TARGETS[value.targetId].sided ? value.side : "left";
    onChange({ targetId: id, side: keep });
  }

  return (
    <div className="target-picker">
      <select aria-label="Muscle" value={value?.targetId ?? ""} onChange={(e) => pickTarget(e.target.value as TargetId)}>
        <option value="" disabled>
          Choose a muscle…
        </option>
        {TARGET_GROUPS.map((g) => (
          <optgroup key={g.name} label={g.name}>
            {g.ids.map((id) => (
              <option key={id} value={id}>
                {TARGETS[id].label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {value && sided && (
        <select aria-label="Side" value={value.side} onChange={(e) => onChange({ targetId: value.targetId, side: e.target.value as Side })}>
          <option value="left">Left</option>
          <option value="right">Right</option>
          <option value="both">Both</option>
        </select>
      )}
    </div>
  );
}
