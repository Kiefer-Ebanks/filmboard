// File: EmotionPicker.tsx
// A slider for how a character feels at one event.

// How they feel at an event, from -5 (lowest) to +5 (highest). The arc
// timeline draws a line through these to show their rise and fall.
// "None" leaves it out of the line.
export default function EmotionPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <label className="field">
      <span>Feeling here: {value === null ? "not set" : value > 0 ? `+${value}` : value}</span>
      <div className="emotion-row">
        <input
          type="range"
          min={-5}
          max={5}
          step={1}
          value={value ?? 0}
          onChange={(e) => onChange(Number(e.target.value))}
          className={value === null ? "emotion-unset" : ""}
          aria-label="Feeling, from -5 lowest to +5 highest"
        />
        {value !== null ? (
          <button type="button" className="button small-button" onClick={() => onChange(null)}>
            Clear
          </button>
        ) : null}
      </div>
    </label>
  );
}
