import Link from "next/link";
import { RunStatusPill } from "@/components/run/status";
import { Card, EmptyState, Page, PageHeader, SectionTitle, btn, field } from "@/components/ui/kit";
import { loadAppCatalog } from "@/lib/catalog/load";
import { getDb } from "@/lib/server/db";
import { getRun, listRuns, workflowStats } from "@/lib/server/db/runs";

const STATUSES = ["running", "completed", "failed", "cancelled", "interrupted"] as const;
const STATUS_LABEL: Record<(typeof STATUSES)[number], string> = {
  running: "Running",
  completed: "Finished",
  failed: "Failed",
  cancelled: "Cancelled",
  interrupted: "Interrupted",
};

const dateTime = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function duration(ms: number | null): string {
  if (ms === null) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

function cost(usd: number | null): string {
  if (usd === null) return "—";
  return usd < 0.01 ? "< $0.01" : `$${usd.toFixed(2)}`;
}

export default async function RunsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; workflow?: string; since?: string }> }) {
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const db = getDb();
  const { workflows } = await loadAppCatalog();
  const names = new Map(workflows.map((w) => [w.id, w.name]));
  const filtered = Boolean(sp.q || status || sp.workflow || sp.since);
  const runs = listRuns(db, { limit: 200, q: sp.q?.slice(0, 100), status, workflowId: sp.workflow?.slice(0, 100), since: sp.since });
  // Duration and cost come from the stored usage; estimates only where a verified price applies.
  const details = new Map(runs.map((r) => [r.id, getRun(db, r.id)?.summary ?? null]));
  const stats = workflowStats(db);
  const workflowOptions = [...new Set(stats.map((s) => s.workflowId))];

  return (
    <Page>
      <PageHeader
        title="Recent runs"
        description="Every run with its outputs, evaluations, retries and the steps the agents took. Stored on this computer."
      />

      <form method="get" role="search" aria-label="Filter runs" className="mb-6 grid gap-3 rounded-[16px] bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_auto] lg:items-end">
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-700">
          Search
          <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Workflow or saved workflow name" className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-700">
          Status
          <select name="status" defaultValue={status ?? ""} className={field}>
            <option value="">Any status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-700">
          Workflow
          <select name="workflow" defaultValue={sp.workflow ?? ""} className={field}>
            <option value="">Any workflow</option>
            {sp.workflow && !workflowOptions.includes(sp.workflow) && <option value={sp.workflow}>{names.get(sp.workflow) ?? sp.workflow}</option>}
            {workflowOptions.map((id) => (
              <option key={id} value={id}>
                {names.get(id) ?? id}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-700">
          Since
          <input type="date" name="since" defaultValue={sp.since ?? ""} className={field} />
        </label>
        <div className="flex gap-2">
          <button className={btn.primary}>Apply</button>
          {filtered && (
            <Link href="/runs" className={btn.ghost}>
              Clear
            </Link>
          )}
        </div>
      </form>

      {runs.length === 0 && filtered ? (
        <EmptyState
          title="No runs match these filters"
          action={
            <Link href="/runs" className={btn.secondary}>
              Clear filters
            </Link>
          }
        />
      ) : runs.length === 0 ? (
        <EmptyState
          title="No runs yet"
          action={
            <Link href="/library" className={btn.primary}>
              Find a workflow to run
            </Link>
          }
        >
          Open a workflow marked Ready, fill in its inputs and choose Run. Each run appears here with its results.
        </EmptyState>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Runs, newest first</caption>
            <thead>
              <tr className="text-[13px] text-ink-700">
                <th scope="col" className="px-4 pt-4 pb-2 font-medium">Workflow</th>
                <th scope="col" className="px-4 pt-4 pb-2 font-medium">Status</th>
                <th scope="col" className="px-4 pt-4 pb-2 font-medium">Results</th>
                <th scope="col" className="px-4 pt-4 pb-2 text-right font-medium">Duration</th>
                <th scope="col" className="px-4 pt-4 pb-2 font-medium">Date</th>
                <th scope="col" className="px-4 pt-4 pb-2 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => {
                const d = details.get(r.id);
                return (
                  <tr key={r.id} className="border-t border-line transition hover:bg-hover">
                    <td className="max-w-[280px] px-4 py-3">
                      <Link href={`/runs/${r.id}`} className="block truncate font-medium text-ink-950 underline-offset-2 hover:underline">
                        {r.packageName}
                      </Link>
                      {r.workflowIds.length > 1 && <div className="text-xs text-ink-500">{r.workflowIds.length} workflows</div>}
                    </td>
                    <td className="px-4 py-3">
                      <RunStatusPill status={r.status} />
                      {r.pendingActions > 0 && <div className="mt-1 text-xs text-warn">{r.pendingActions} awaiting approval</div>}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-ink-700">
                      {Object.entries(r.counts)
                        .map(([s, n]) => `${n} ${s.replace("_", " ")}`)
                        .join(" · ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-right text-ink-950 tabular-nums">{duration(d?.durationMs ?? null)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-700 tabular-nums">{dateTime.format(new Date(r.createdAt))}</td>
                    <td className="px-4 py-3 text-right text-ink-950 tabular-nums" title={d?.costNote}>
                      {cost(d?.costUsd ?? null)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {stats.length > 0 && (
        <section aria-labelledby="outcomes" className="mt-10">
          <SectionTitle id="outcomes">Workflow outcomes</SectionTitle>
          <p className="-mt-1 mb-3 text-sm text-ink-700">Across all stored runs. Quality is the accepted attempt&apos;s score against the workflow&apos;s checks.</p>
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="text-ink-700">
                <tr>
                  {["Workflow", "Runs", "Succeeded", "Needs review", "Failed", "Avg quality", "Avg attempts"].map((h) => (
                    <th key={h} scope="col" className="px-4 pt-4 pb-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {stats.map((w) => (
                  <tr key={w.workflowId} className="border-t border-line">
                    <td className="px-4 py-2.5">
                      <Link href={`/runs?workflow=${encodeURIComponent(w.workflowId)}`} className="font-medium text-ink-950 underline-offset-2 hover:underline">
                        {names.get(w.workflowId) ?? w.workflowId}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">{w.runs}</td>
                    <td className="px-4 py-2.5">{w.succeeded}</td>
                    <td className="px-4 py-2.5">{w.needsReview}</td>
                    <td className="px-4 py-2.5">{w.failed}</td>
                    <td className="px-4 py-2.5">{w.avgQuality === null ? "—" : `${Math.round(w.avgQuality * 100)}%`}</td>
                    <td className="px-4 py-2.5">{w.avgAttempts === null ? "—" : w.avgAttempts.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      )}
    </Page>
  );
}
