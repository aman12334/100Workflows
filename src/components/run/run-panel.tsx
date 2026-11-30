"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, Check, Loader2, Play } from "lucide-react";
import { FieldInput, missingFields, toDraft, toValues, type Draft } from "@/components/setup/fields";
import { Status, btn } from "@/components/ui/kit";
import { api } from "@/lib/api-client";
import type { FormField } from "@/lib/packages/inputs";

type Phase = "idle" | "package" | "inputs" | "start";
const PHASES: Array<{ id: Exclude<Phase, "idle">; label: string }> = [
  { id: "package", label: "Prepare the workflow" },
  { id: "inputs", label: "Save your inputs" },
  { id: "start", label: "Start the run" },
];

/**
 * Runs one workflow from its page, using the same package API as everywhere else:
 * the first run creates a saved package for this workflow (with any required upstream
 * workflows), later runs reuse it, so answers are remembered between runs.
 */
export function RunPanel({
  workflowId,
  workflowName,
  fields,
  names,
  packageId: initialPackageId,
  initial,
  blocked,
  activeRunId,
}: {
  workflowId: string;
  workflowName: string;
  fields: FormField[];
  names: Record<string, string>;
  packageId: string | null;
  initial: Record<string, unknown>;
  /** Why it can't run on this computer right now (e.g. no model key). Inputs can still be saved. */
  blocked: string | null;
  activeRunId: string | null;
}) {
  const router = useRouter();
  const [packageId, setPackageId] = useState(initialPackageId);
  const [draft, setDraft] = useState<Draft>(() => toDraft(fields, initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const required = fields.filter((f) => f.required);
  const optional = fields.filter((f) => !f.required);
  const missing = missingFields(fields, draft);
  const busy = phase !== "idle";
  const multi = useMemo(() => new Set(fields.map((f) => f.workflowId).filter(Boolean)).size > 1, [fields]);

  const set = (key: string, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setSaved(false);
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  };

  /** Creates the package if needed and saves the answers. Returns the package id, or null on failure. */
  const persist = async (): Promise<string | null> => {
    let id = packageId;
    if (!id) {
      setPhase("package");
      const res = await api<{ id: string }>("/api/packages", { body: { workflowIds: [workflowId], name: workflowName } });
      if (!res.ok) return fail(res.error.message);
      id = res.data.id;
      setPackageId(id);
    }
    setPhase("inputs");
    const res = await api(`/api/packages/${id}/inputs`, { method: "PUT", body: { values: toValues(fields, draft) } });
    if (!res.ok) {
      setErrors((res.body.fieldErrors as Record<string, string>) ?? {});
      return fail(res.error.message);
    }
    return id;
  };

  const fail = (message: string) => {
    setError(message);
    setPhase("idle");
    return null;
  };

  const run = async () => {
    setError(null);
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((f) => [f.storageKey, "Required to run."])));
      document.getElementById(`field-${missing[0].storageKey}`)?.focus();
      return;
    }
    const id = await persist();
    if (!id) return;
    setPhase("start");
    const res = await api<{ runId: string }>(`/api/packages/${id}/runs`);
    if (!res.ok) return void fail(res.error.message);
    router.push(`/runs/${res.data.runId}`);
  };

  const save = async () => {
    setError(null);
    if (await persist()) {
      setPhase("idle");
      setSaved(true);
      router.refresh();
    }
  };

  const group = (list: FormField[]) =>
    list.map((f) => (
      <div key={f.storageKey}>
        {multi && f.workflowId && <div className="mb-1 text-xs font-medium text-ink-500">For {names[f.workflowId] ?? f.workflowId}</div>}
        <FieldInput f={f} value={draft[f.storageKey] ?? ""} error={errors[f.storageKey] || undefined} onChange={set} names={names} disabled={busy} />
      </div>
    ));

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void run();
      }}
      className="flex flex-col gap-6"
    >
      {activeRunId && (
        <p className="flex flex-wrap items-center gap-3 rounded-[16px] bg-volt-50 px-4 py-3 text-sm text-ink-950">
          <Status tone="accent" pulse>
            Running now
          </Status>
          <Link href={`/runs/${activeRunId}`} className="font-semibold underline underline-offset-2">
            View progress
          </Link>
        </p>
      )}

      {fields.length === 0 ? (
        <p className="text-sm text-ink-700">This workflow doesn&apos;t need any inputs.</p>
      ) : (
        <>
          {required.length > 0 && (
            <fieldset className="flex flex-col gap-5">
              <legend className="mb-3 text-[13px] font-semibold tracking-wide text-ink-700 uppercase">Required inputs</legend>
              {group(required)}
            </fieldset>
          )}
          {optional.length > 0 && (
            <details className="group rounded-[12px]" open={required.length === 0}>
              <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-semibold tracking-wide text-ink-700 uppercase hover:text-ink-950">
                <span aria-hidden className="transition group-open:rotate-90">›</span> Optional inputs ({optional.length})
              </summary>
              <div className="mt-4 flex flex-col gap-5">{group(optional)}</div>
            </details>
          )}
        </>
      )}

      {busy && (
        <ol aria-label="Run progress" className="flex flex-col gap-2 rounded-[12px] bg-raised p-4 text-sm">
          {PHASES.filter((p) => p.id !== "package" || !initialPackageId).map((p) => {
            const order = PHASES.findIndex((x) => x.id === p.id);
            const current = PHASES.findIndex((x) => x.id === phase);
            const state = order < current ? "done" : order === current ? "now" : "todo";
            return (
              <li key={p.id} className={`flex items-center gap-2 ${state === "todo" ? "text-ink-500" : "text-ink-950"}`}>
                {state === "done" ? (
                  <Check aria-hidden className="size-4 text-ok" />
                ) : state === "now" ? (
                  <Loader2 aria-hidden className="size-4 animate-spin text-volt-500" />
                ) : (
                  <span aria-hidden className="mx-1 size-2 rounded-full bg-line-strong" />
                )}
                {p.label}
                <span className="sr-only">{state === "done" ? " (done)" : state === "now" ? " (in progress)" : ""}</span>
              </li>
            );
          })}
        </ol>
      )}

      <div aria-live="polite" className="empty:hidden">
        {error && (
          <p className="flex items-start gap-2 rounded-[12px] bg-danger-tint p-3 text-sm text-coral">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
        )}
        {!error && saved && (
          <p className="flex items-center gap-2 text-sm text-ink-950">
            <Check aria-hidden className="size-4 text-ok" /> Inputs saved.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy || blocked !== null || activeRunId !== null} className={btn.primary}>
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Play aria-hidden className="size-4" />}
          {busy ? "Starting…" : "Run workflow"}
        </button>
        {fields.length > 0 && (
          <button type="button" onClick={() => void save()} disabled={busy} className={btn.onSurface}>
            Save inputs
          </button>
        )}
        {packageId && (
          <Link href={`/packages/${packageId}`} className={btn.ghost}>
            Open saved workflow
          </Link>
        )}
      </div>
      {blocked ? (
        <p className="-mt-3 text-[13px] text-ink-700">
          Can&apos;t run on this computer yet: {blocked}{" "}
          <Link href="/settings" className="font-medium text-ink-950 underline underline-offset-2">
            Open settings
          </Link>
        </p>
      ) : missing.length > 0 ? (
        <p className="-mt-3 text-[13px] text-ink-700">
          {missing.length} required input{missing.length === 1 ? "" : "s"} left.
        </p>
      ) : null}
    </form>
  );
}
