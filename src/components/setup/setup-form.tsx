"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Card, EmptyState, SectionTitle, btn } from "@/components/ui/kit";
import { api } from "@/lib/api-client";
import type { FormField } from "@/lib/packages/inputs";
import { FieldInput, missingFields, toDraft, toValues, type Draft } from "./fields";

export function SetupForm({
  packageId,
  fields,
  initial,
  names,
  conflicts,
}: {
  packageId: string;
  fields: FormField[];
  initial: Record<string, unknown>;
  names: Record<string, string>;
  conflicts: string[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => toDraft(fields, initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const shared = fields.filter((f) => f.workflowId === null);
  const groups = useMemo(() => {
    const m = new Map<string, FormField[]>();
    for (const f of fields) if (f.workflowId) m.set(f.workflowId, [...(m.get(f.workflowId) ?? []), f]);
    return [...m.entries()];
  }, [fields]);
  const missing = missingFields(fields, draft).length;

  const save = async () => {
    setStatus("saving");
    setMessage(null);
    const res = await api<{ saved: number }>(`/api/packages/${packageId}/inputs`, { method: "PUT", body: { values: toValues(fields, draft) } });
    if (res.ok) {
      setErrors({});
      setStatus("saved");
      router.refresh();
      return;
    }
    setErrors((res.body.fieldErrors as Record<string, string>) ?? {});
    setMessage(res.error.message);
    setStatus("error");
  };

  const set = (key: string, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (status === "saved") setStatus("idle");
  };

  if (fields.length === 0) return <EmptyState title="No inputs needed">This package doesn&apos;t need any inputs. Go back and run it.</EmptyState>;

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {conflicts.length > 0 && (
        <p role="note" className="rounded-[16px] bg-warn-tint p-4 text-sm text-ink-950">
          Some workflows use the same field with different types, so they are asked separately: {conflicts.join(" ")}
        </p>
      )}

      {shared.length > 0 && (
        <Card as="section" aria-labelledby="shared-context" className="sm:p-6">
          <SectionTitle id="shared-context">Shared business context</SectionTitle>
          <p className="-mt-2 mb-5 text-[13px] text-ink-700">Asked once and reused by every workflow that needs it.</p>
          <div className="grid gap-5">
            {shared.map((f) => (
              <FieldInput key={f.storageKey} f={f} value={draft[f.storageKey] ?? ""} error={errors[f.storageKey]} onChange={set} names={names} />
            ))}
          </div>
        </Card>
      )}

      {groups.map(([workflowId, list]) => (
        <Card as="section" key={workflowId} aria-labelledby={`group-${workflowId}`} className="sm:p-6">
          <SectionTitle id={`group-${workflowId}`}>{names[workflowId] ?? workflowId}</SectionTitle>
          <div className="grid gap-5">
            {list.map((f) => (
              <FieldInput key={f.storageKey} f={f} value={draft[f.storageKey] ?? ""} error={errors[f.storageKey]} onChange={set} names={names} />
            ))}
          </div>
        </Card>
      ))}

      <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-[16px] bg-raised p-4 shadow-[0_0_0_1px_var(--color-line),0_8px_24px_rgb(20_19_20/0.08)] sm:flex-row sm:items-center">
        <div className="flex-1 text-sm" aria-live="polite">
          {status === "saved" ? (
            <span className="inline-flex flex-wrap items-center gap-2 text-ink-950">
              <CheckCircle2 aria-hidden className="size-4 text-ok" /> Saved.
              <Link href={`/packages/${packageId}`} className="font-semibold underline underline-offset-2">
                Back to the package to run it
              </Link>
            </span>
          ) : status === "error" ? (
            <span className="inline-flex items-center gap-2 text-coral">
              <AlertTriangle aria-hidden className="size-4" /> {message}
            </span>
          ) : missing ? (
            <span className="text-ink-700">
              {missing} required field{missing === 1 ? "" : "s"} still empty. You can save now and finish later.
            </span>
          ) : (
            <span className="text-ink-700">All required fields are filled in.</span>
          )}
        </div>
        <button type="submit" disabled={status === "saving"} className={btn.primary}>
          {status === "saving" && <Loader2 aria-hidden className="size-4 animate-spin" />} Save answers
        </button>
      </div>
    </form>
  );
}
