"use client";

import { InsertPicker } from "@/components/context/insert-picker";
import { field as fieldClass } from "@/components/ui/kit";
import type { FormField } from "@/lib/packages/inputs";

export type Draft = Record<string, string>;

/** Lists are edited as one item per line; everything else as text. */
export function toDraft(fields: FormField[], initial: Record<string, unknown>): Draft {
  const d: Draft = {};
  for (const f of fields) {
    const v = initial[f.storageKey];
    d[f.storageKey] = Array.isArray(v) ? v.join("\n") : v === undefined || v === null ? "" : String(v);
  }
  return d;
}

export function toValues(fields: FormField[], draft: Draft): Record<string, unknown> {
  return Object.fromEntries(
    fields.map((f) => {
      const raw = draft[f.storageKey] ?? "";
      if (f.field.type === "list") return [f.storageKey, raw.split("\n").map((s) => s.trim()).filter(Boolean)];
      if (f.field.type === "number") return [f.storageKey, raw.trim() === "" ? "" : raw.trim()];
      return [f.storageKey, raw];
    }),
  );
}

export function missingFields(fields: FormField[], draft: Draft): FormField[] {
  return fields.filter((f) => f.required && !(draft[f.storageKey] ?? "").trim());
}

/** One labelled input with its description, example and error, wired for screen readers. */
export function FieldInput({
  f,
  value,
  error,
  onChange,
  names,
  disabled,
}: {
  f: FormField;
  value: string;
  error?: string;
  onChange: (key: string, value: string) => void;
  names: Record<string, string>;
  disabled?: boolean;
}) {
  const id = `field-${f.storageKey}`;
  const descId = `${id}-desc`;
  const errId = `${id}-err`;
  const placeholder = f.field.example ? `e.g. ${f.field.example}` : undefined;
  const common = {
    id,
    disabled,
    "aria-invalid": error ? true : undefined,
    "aria-required": f.required || undefined,
    "aria-describedby": [descId, error ? errId : ""].filter(Boolean).join(" "),
    className: fieldClass,
  } as const;
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <label htmlFor={id} className="text-sm font-semibold text-ink-950">
          {f.field.label}
          {f.required ? (
            <span className="ml-1 font-normal text-ink-700">(required)</span>
          ) : (
            <span className="ml-1 font-normal text-ink-500">(optional)</span>
          )}
        </label>
        {f.workflowId === null && f.usedBy.length > 1 && (
          <span className="text-xs text-ink-700">Shared by {f.usedBy.map((u) => names[u] ?? u).join(", ")}</span>
        )}
      </div>
      <p id={descId} className="mt-0.5 text-[13px] text-ink-700">
        {f.field.description}
        {f.field.type === "list" && " One item per line."}
      </p>
      <div className="mt-2">
        {f.field.type === "select" ? (
          <select {...common} value={value} onChange={(e) => onChange(f.storageKey, e.target.value)}>
            <option value="">Choose…</option>
            {f.field.options?.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : f.field.type === "long_text" || f.field.type === "list" ? (
          <>
            <textarea {...common} rows={f.field.type === "list" ? 3 : 4} value={value} placeholder={placeholder} onChange={(e) => onChange(f.storageKey, e.target.value)} />
            {f.field.type === "long_text" && !disabled && (
              <div className="mt-1">
                <InsertPicker onInsert={(text) => onChange(f.storageKey, value ? `${value}\n\n${text}` : text)} />
              </div>
            )}
          </>
        ) : (
          <input
            {...common}
            type={f.field.type === "number" ? "number" : f.field.type === "url" ? "url" : "text"}
            inputMode={f.field.type === "number" ? "decimal" : undefined}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(f.storageKey, e.target.value)}
          />
        )}
      </div>
      {error && (
        <p id={errId} className="mt-1.5 text-[13px] font-medium text-coral">
          {error}
        </p>
      )}
    </div>
  );
}
