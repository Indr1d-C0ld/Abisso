import { EN, L } from "@/i18n/lang";
import { useId, useState, type ReactNode } from "react";
import { n } from "@/sim/model";

/** Sezione apribile del report: titolo, il numero che conta, e il resto a richiesta. */
export function Section({ title, value, open: initial = false, children }: { title: string; value?: string; open?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  const id = useId();
  return (
    <section className="sec" data-open={open}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <span>{title}</span>
          {value && <em>{value}</em>}
        </button>
      </h3>
      {/* Il contenuto si monta solo quando serve: i grafici chiusi non costano nulla. */}
      {open && (
        <div className="sec-body" id={id}>
          {children}
        </div>
      )}
    </section>
  );
}

/** Scelta fra poche alternative, in un solo comando. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string; title?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" title={o.title} aria-pressed={value === o.id} data-on={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Cursore con il valore scrivibile: trascinare per esplorare, digitare per la precisione. */
export function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const id = useId();
  const commit = () => {
    if (draft !== null && draft.trim() !== "") {
      const v = Number(draft.replace(",", "."));
      if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
    }
    setDraft(null);
  };
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <span className="slider-value">
        <input
          type="text"
          inputMode="decimal"
          aria-label={L(`${label}, valore in ${unit}`, `${label}, value in ${unit}`)}
          value={draft ?? n(value, step < 1 ? 1 : 0)}
          onFocus={(e) => {
            setDraft(EN ? String(value) : String(value).replace(".", ","));
            const el = e.currentTarget;
            requestAnimationFrame(() => el.select());
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setDraft(null);
              e.currentTarget.blur();
            }
          }}
        />{" "}
        {unit}
      </span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
