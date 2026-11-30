import Link from "next/link";
import { ArrowRight, ArrowUpRight, Play } from "lucide-react";
import { Status, type Tone } from "@/components/ui/kit";
import { AVAILABILITY_LABELS, type Availability } from "@/lib/catalog/availability";
import { CAPABILITY_LABELS, capabilityOf } from "@/lib/catalog/capability";
import { CATEGORY_STYLES } from "@/lib/catalog/category-style";
import { CATEGORY_LABELS, type Category, type Workflow } from "@/lib/catalog/schema";
import type { WorkflowRef } from "@/lib/chat-types";

/** Quiet text chip: categories are neutral in the redesign, the icon carries the difference. */
export function CategoryBadge({ category, size = "sm" }: { category: Category; size?: "sm" | "md" }) {
  const Icon = CATEGORY_STYLES[category].icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-raised font-medium text-ink-700 shadow-[0_0_0_1px_var(--color-line)] ${size === "md" ? "px-3 py-1 text-[13px]" : "px-2.5 py-0.5 text-xs"}`}>
      <Icon aria-hidden className={size === "md" ? "size-3.5" : "size-3"} strokeWidth={2} />
      {CATEGORY_LABELS[category]}
    </span>
  );
}

export function StatusBadge({ status }: { status: Workflow["status"] }) {
  return status === "available" ? (
    <Status tone="accent">Executable</Status>
  ) : (
    <span title="A workflow definition. It can be discovered and recommended, but not run yet.">
      <Status tone="neutral">Definition only</Status>
    </span>
  );
}

const AVAILABILITY_TONE: Record<Availability, Tone> = { ready: "ok", setup: "warn", definition: "neutral" };

export function AvailabilityBadge({ state, reason }: { state: Availability; reason?: string | null }) {
  return (
    <span title={reason ?? undefined}>
      <Status tone={AVAILABILITY_TONE[state]}>{AVAILABILITY_LABELS[state]}</Status>
    </span>
  );
}

export function WorkflowCard({ workflow, availability, reason }: { workflow: Workflow; availability: Availability; reason?: string | null }) {
  const Icon = CATEGORY_STYLES[workflow.category].icon;
  const headingId = `wf-${workflow.id}`;
  return (
    <article aria-labelledby={headingId} className="group relative flex flex-col rounded-[16px] bg-surface p-5 transition hover:bg-hover">
      <div className="flex items-start justify-between gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-raised text-ink-700">
          <Icon className="size-4.5" strokeWidth={2} />
        </span>
        <AvailabilityBadge state={availability} reason={reason} />
      </div>
      <h3 id={headingId} className="mt-4 font-display text-[17px] leading-snug font-semibold text-ink-950">
        {/* The whole card is clickable through this link's overlay; the Run button sits above it. */}
        <Link href={`/library/${workflow.id}`} className="after:absolute after:inset-0 after:rounded-[16px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-volt-500">
          {workflow.name}
        </Link>
      </h3>
      <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-ink-700">{workflow.summary}</p>
      <div className="flex-1" />
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-700">
        <span>{CATEGORY_LABELS[workflow.category]}</span>
        <span aria-hidden className="text-ink-300">·</span>
        <span>{CAPABILITY_LABELS[capabilityOf(workflow)]}</span>
      </div>
      <div className="relative z-10 mt-4 flex items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-950">
          Open <ArrowRight aria-hidden className="size-3.5 transition group-hover:translate-x-0.5" />
        </span>
        <div className="flex-1" />
        {availability !== "definition" && (
          <Link
            href={`/library/${workflow.id}#run`}
            aria-label={`Run ${workflow.name}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-action px-3.5 text-[13px] font-semibold text-white transition hover:bg-action-hover"
          >
            <Play aria-hidden className="size-3.5" /> Run
          </Link>
        )}
      </div>
    </article>
  );
}

/** Compact card used under chat replies. Only rendered for IDs verified against the catalog. */
export function WorkflowMiniCard({ workflow }: { workflow: WorkflowRef }) {
  const Icon = CATEGORY_STYLES[workflow.category].icon;
  return (
    <Link href={`/library/${workflow.id}`} className="group flex gap-3 rounded-[16px] bg-surface p-3.5 transition hover:bg-hover">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-raised text-ink-700">
        <Icon className="size-4.5" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-display text-[15px] font-semibold text-ink-950">{workflow.name}</span>
          <ArrowUpRight aria-hidden className="ml-auto size-4 shrink-0 text-ink-500 transition group-hover:text-ink-950" />
        </div>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-ink-700">{workflow.summary}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CategoryBadge category={workflow.category} />
          <StatusBadge status={workflow.status} />
        </div>
      </div>
    </Link>
  );
}
