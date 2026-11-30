import Link from "next/link";
import { notFound } from "next/navigation";
import { Plug, Wrench } from "lucide-react";
import { RunPanel } from "@/components/run/run-panel";
import { RunStatusPill } from "@/components/run/status";
import { ActiveCategory } from "@/components/shell/app-shell";
import { Card, Dl, Page, PageHeader, SectionTitle, Status } from "@/components/ui/kit";
import { AvailabilityBadge, CategoryBadge } from "@/components/workflow-bits";
import { CAPABILITY_LABELS, capabilityOf } from "@/lib/catalog/capability";
import { findWorkflow } from "@/lib/catalog/catalog";
import { loadAppCatalog } from "@/lib/catalog/load";
import { CATEGORY_LABELS, type Workflow } from "@/lib/catalog/schema";
import { formFields, type FormField } from "@/lib/packages/inputs";
import { PackageError, expandSelection, summarizeRequirements } from "@/lib/packages/resolve";
import { availabilityOf } from "@/lib/server/availability";
import { getModelConfig } from "@/lib/server/config";
import { getDb } from "@/lib/server/db";
import { listPackages } from "@/lib/server/db/packages";
import { activeRunFor, listRuns } from "@/lib/server/db/runs";
import { loadPackageView } from "@/lib/server/package-service";

const METHOD_LABEL = { schema: "Schema", rule: "Rule", model: "Model review" } as const;
const dateTime = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** The saved package a previous run from this page created: same name, same set of workflows. */
async function reusablePackage(workflow: Workflow, memberIds: string[]) {
  const db = getDb();
  const key = [...memberIds].sort().join(",");
  const match = listPackages(db).find((p) => p.name === workflow.name && [...p.workflowIds].sort().join(",") === key);
  if (!match) return null;
  const view = await loadPackageView(db, match.id);
  return view ? { id: match.id, view, activeRunId: activeRunFor(db, match.id) } : null;
}

export default async function WorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const catalog = await loadAppCatalog();
  const workflow = findWorkflow(catalog, id);
  if (!workflow) notFound();

  const db = getDb();
  const availability = availabilityOf(workflow);
  const config = getModelConfig();
  const dependents = catalog.workflows.filter((w) => w.dependencies.some((d) => d.workflowId === workflow.id));
  const agents = workflow.steps.filter((s) => s.kind === "agent").length;
  const recent = listRuns(db, { workflowId: workflow.id, limit: 5 });

  // Inputs for the run panel: from the saved package when there is one (its pinned definitions), else from the catalog.
  let fields: FormField[] = [];
  let names: Record<string, string> = { [workflow.id]: workflow.name };
  let saved: Awaited<ReturnType<typeof reusablePackage>> = null;
  let planProblem: string | null = null;
  if (availability.state !== "definition") {
    try {
      const members = expandSelection(catalog.workflows, [workflow.id]);
      saved = await reusablePackage(workflow, members.map((m) => m.workflow.id));
      fields = formFields(saved ? saved.view.requirements : summarizeRequirements(members, catalog.workflows));
      names = Object.fromEntries(members.map((m) => [m.workflow.id, m.workflow.name]));
    } catch (err) {
      if (!(err instanceof PackageError)) throw err;
      planProblem = err.message;
    }
  }
  const upstream = workflow.dependencies.filter((d) => d.required);

  return (
    <Page>
      <ActiveCategory category={workflow.category} />
      <PageHeader
        breadcrumb={[
          { href: "/library", label: "All workflows" },
          { href: `/library?category=${workflow.category}`, label: CATEGORY_LABELS[workflow.category] },
          { label: workflow.name },
        ]}
        eyebrow={
          <>
            <CategoryBadge category={workflow.category} />
            <AvailabilityBadge state={availability.state} reason={availability.reason} />
            <span className="font-mono text-xs text-ink-500">
              {workflow.id}@{workflow.version}
            </span>
          </>
        }
        title={workflow.name}
        description={workflow.summary}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card as="section" id="run" aria-labelledby="run-title" className="scroll-mt-24 sm:p-6">
            <SectionTitle id="run-title">Run this workflow</SectionTitle>
            {availability.state === "definition" ? (
              <p className="text-sm text-ink-700">
                This is a definition only. It can be discovered and recommended, but it can&apos;t run until its runtime ships.
              </p>
            ) : planProblem ? (
              <p className="text-sm text-coral">{planProblem}</p>
            ) : (
              <>
                {upstream.length > 0 && (
                  <p className="-mt-1 mb-5 text-[13px] text-ink-700">
                    Runs after {upstream.map((d) => findWorkflow(catalog, d.workflowId)?.name ?? d.workflowId).join(", ")}, which{" "}
                    {upstream.length === 1 ? "is" : "are"} included automatically. Their inputs are asked here too.
                  </p>
                )}
                <RunPanel
                  workflowId={workflow.id}
                  workflowName={workflow.name}
                  fields={fields}
                  names={names}
                  packageId={saved?.id ?? null}
                  initial={saved?.view.inputs ?? {}}
                  blocked={availability.state === "ready" ? null : availability.reason}
                  activeRunId={saved?.activeRunId ?? null}
                />
              </>
            )}
          </Card>

          <Card as="section" aria-labelledby="about-title" className="sm:p-6">
            <SectionTitle id="about-title">About</SectionTitle>
            <p className="text-[15px] leading-relaxed text-ink-700">{workflow.description}</p>
            {workflow.problems.length > 0 && (
              <>
                <h3 className="mt-5 mb-2 text-[13px] font-semibold tracking-wide text-ink-700 uppercase">Problems it solves</h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {workflow.problems.map((p) => (
                    <li key={p} className="rounded-[12px] bg-raised px-3.5 py-2.5 text-sm text-ink-950">
                      {p}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card as="section" aria-labelledby="steps-title" className="sm:p-6">
            <SectionTitle id="steps-title">How it works</SectionTitle>
            <ol className="flex flex-col gap-2">
              {workflow.steps.map((step, i) => (
                <li key={step.id} className="flex gap-3 rounded-[12px] bg-raised p-3.5">
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-surface text-[13px] font-semibold text-ink-950 tabular-nums">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-ink-950">{step.name}</span>
                      <span className="text-xs text-ink-500">{step.kind === "agent" ? "Agent" : "Deterministic check"}</span>
                      {step.tools.map((t) => (
                        <span key={t} className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] text-ink-700">
                          <Wrench aria-hidden className="size-3" /> {t}
                        </span>
                      ))}
                    </div>
                    <p className="mt-1 text-sm text-ink-700">{step.responsibility}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card as="section" aria-labelledby="outputs-title" className="sm:p-6">
            <SectionTitle id="outputs-title">Outputs</SectionTitle>
            <ul className="grid gap-2 sm:grid-cols-2">
              {workflow.outputs.map((o) => (
                <li key={o.key} className="rounded-[12px] bg-raised p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink-950">{o.label}</span>
                    <span className="font-mono text-[11px] text-ink-500 uppercase">{o.format}</span>
                  </div>
                  <p className="mt-1 text-sm text-ink-700">{o.description}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="flex min-w-0 flex-col gap-6" aria-label="Workflow details">
          <Card as="section" aria-labelledby="settings-title">
            <SectionTitle id="settings-title">Execution settings</SectionTitle>
            <Dl
              rows={[
                [
                  "Model",
                  config.configured ? (
                    <span>
                      {config.providerLabel} · <span className="font-mono text-[13px]">{config.model}</span>
                    </span>
                  ) : (
                    <Link href="/settings" className="underline underline-offset-2">
                      Not configured
                    </Link>
                  ),
                ],
                ["Execution type", CAPABILITY_LABELS[capabilityOf(workflow)]],
                ["Steps", `${agents} agent${agents === 1 ? "" : "s"}, ${workflow.steps.length - agents} check${workflow.steps.length - agents === 1 ? "" : "s"}`],
                ["Retries", workflow.limits.maxRetries],
                ["Model calls (max)", workflow.limits.maxModelCalls],
                ["Timeout", `${Math.round(workflow.limits.timeoutSeconds / 60) || 1} min`],
              ]}
            />
          </Card>

          <Card as="section" aria-labelledby="tools-title">
            <SectionTitle id="tools-title">Tools and integrations</SectionTitle>
            {workflow.tools.length === 0 && workflow.integrations.length === 0 ? (
              <p className="text-sm text-ink-700">None. This workflow only uses the model and built-in checks.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {workflow.tools.map((t) => {
                  const def = catalog.registry?.tools.find((x) => x.id === t.id);
                  return (
                    <li key={t.id} className="rounded-[12px] bg-raised p-3">
                      <div className="flex items-center gap-2">
                        <Wrench aria-hidden className="size-4 text-ink-700" />
                        <span className="text-sm font-semibold text-ink-950">{def?.name ?? t.id}</span>
                        <span className="ml-auto text-xs text-ink-500">{t.required ? "Required" : "Optional"}</span>
                      </div>
                      <p className="mt-1 text-[13px] text-ink-700">{t.purpose}</p>
                      {def && (
                        <div className="mt-1.5">
                          <Status tone={def.available ? "ok" : "neutral"}>{def.available ? "Provided by the runtime" : "Not provided yet"}</Status>
                        </div>
                      )}
                    </li>
                  );
                })}
                {workflow.integrations.map((i) => (
                  <li key={i.id} className="rounded-[12px] bg-raised p-3">
                    <div className="flex items-center gap-2">
                      <Plug aria-hidden className="size-4 text-ink-700" />
                      <span className="text-sm font-semibold text-ink-950">{i.name}</span>
                      <span className="ml-auto text-xs text-ink-500">{i.required ? "Required" : "Optional"}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-ink-700">{i.purpose}</p>
                    <p className="mt-1 text-xs text-ink-500">Every external change waits for your approval.</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card as="section" aria-labelledby="eval-title">
            <SectionTitle id="eval-title">Evaluation</SectionTitle>
            <p className="mb-3 text-sm text-ink-700">
              Outputs must score at least <span className="font-semibold text-ink-950">{Math.round(workflow.evaluation.threshold * 100)}%</span>. A failed critical
              check rejects the output regardless of score.
            </p>
            <ul className="flex flex-col gap-2">
              {workflow.evaluation.criteria.map((c) => (
                <li key={c.id} className="rounded-[12px] bg-raised p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-ink-700">{METHOD_LABEL[c.method]}</span>
                    {c.critical && <Status tone="danger">Critical</Status>}
                  </div>
                  <p className="mt-1 text-sm text-ink-950">{c.description}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card as="section" aria-labelledby="deps-title">
            <SectionTitle id="deps-title">Dependencies</SectionTitle>
            {workflow.dependencies.length === 0 ? (
              <p className="text-sm text-ink-700">Standalone. It doesn&apos;t need another workflow first.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {workflow.dependencies.map((d) => (
                  <li key={d.workflowId}>
                    <Link href={`/library/${d.workflowId}`} className="block rounded-[12px] bg-raised p-3 transition hover:bg-hover">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-ink-950">{findWorkflow(catalog, d.workflowId)?.name ?? d.workflowId}</span>
                        <span className="ml-auto text-xs text-ink-500">{d.required ? "Runs first" : "Optional"}</span>
                      </div>
                      <p className="mt-1 text-[13px] text-ink-700">{d.reason}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {dependents.length > 0 && (
              <div className="mt-4">
                <h3 className="text-xs font-semibold tracking-wide text-ink-700 uppercase">Used by</h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {dependents.map((w) => (
                    <li key={w.id}>
                      <Link href={`/library/${w.id}`} className="inline-block rounded-full bg-raised px-2.5 py-1 text-[13px] text-ink-950 hover:bg-hover">
                        {w.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card as="section" aria-labelledby="recent-title">
            <SectionTitle
              id="recent-title"
              action={
                recent.length > 0 ? (
                  <Link href={`/runs?workflow=${encodeURIComponent(workflow.id)}`} className="text-[13px] font-medium text-ink-700 underline-offset-2 hover:text-ink-950 hover:underline">
                    All
                  </Link>
                ) : undefined
              }
            >
              Recent runs
            </SectionTitle>
            {recent.length === 0 ? (
              <p className="text-sm text-ink-700">No runs yet. Results, evaluations and retries will appear here.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/runs/${r.id}`} className="flex items-center gap-2 rounded-[10px] px-2 py-2 text-sm hover:bg-hover">
                      <RunStatusPill status={r.status} />
                      <span className="ml-auto text-[13px] text-ink-700 tabular-nums">{dateTime.format(new Date(r.createdAt))}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <p className="px-1 font-mono text-[11px] break-words text-ink-500">
            Source:{" "}
            {catalog.sources[workflow.id]?.startsWith("custom/")
              ? `data/custom-workflows/${catalog.sources[workflow.id].slice(7)} (made with the builder, local to this computer)`
              : `catalog/workflows/${catalog.sources[workflow.id]}`}
          </p>
        </aside>
      </div>
    </Page>
  );
}
