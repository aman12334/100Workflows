import Link from "next/link";
import { ArrowRight, MessageSquare } from "lucide-react";
import { EmptyState, Page, PageHeader, btn } from "@/components/ui/kit";
import { loadAppCatalog } from "@/lib/catalog/load";
import { getDb } from "@/lib/server/db";
import { listPackages } from "@/lib/server/db/packages";

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

/** Saved workflows: the user's own sets of workflows (packages), pinned to the versions they chose. */
export default async function PackagesPage() {
  const packages = listPackages(getDb());
  const catalog = await loadAppCatalog();
  const byId = new Map(catalog.workflows.map((w) => [w.id, w]));

  return (
    <Page>
      <PageHeader
        title="Saved workflows"
        description="Your own sets of workflows with their answers, pinned to the versions you chose, with dependencies and execution order worked out."
        actions={
          <Link href="/chat" className={btn.primary}>
            <MessageSquare aria-hidden className="size-4" /> Find workflows in chat
          </Link>
        }
      />

      {packages.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          action={
            <Link href="/library" className={btn.primary}>
              Browse workflows
            </Link>
          }
        >
          Run any workflow from its page, or tick recommended workflows in chat and choose Create package. They are saved here with your answers.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {packages.map((p) => (
            <li key={p.id} className="flex">
              <Link href={`/packages/${p.id}`} className="group flex w-full flex-col rounded-[16px] bg-surface p-5 transition hover:bg-hover">
                <h2 className="font-display text-[17px] leading-snug font-semibold text-ink-950">{p.name}</h2>
                {p.goal && <p className="mt-1 line-clamp-2 text-sm text-ink-700">{p.goal}</p>}
                <div className="flex-1" />
                <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Workflows">
                  {p.workflowIds.map((id) => (
                    <li key={id} className="rounded-full bg-raised px-2.5 py-0.5 text-xs text-ink-700">
                      {byId.get(id)?.name ?? id}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex items-center gap-2 text-[13px] text-ink-700 tabular-nums">
                  {p.workflowIds.length} workflow{p.workflowIds.length === 1 ? "" : "s"} · Updated {dateFormat.format(new Date(p.updatedAt))}
                  <ArrowRight aria-hidden className="ml-auto size-4 transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
