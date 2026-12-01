import { Status, type Tone } from "@/components/ui/kit";
import type { RunStatus, WorkflowRunStatus } from "@/lib/server/db/runs";

/** Every status is a dot plus a word, so colour is never the only signal. Blue is reserved for "in progress". */
const STYLE: Record<RunStatus | WorkflowRunStatus, { label: string; tone: Tone; pulse?: boolean }> = {
  running: { label: "Running", tone: "accent", pulse: true },
  pending: { label: "Waiting", tone: "neutral" },
  completed: { label: "Finished", tone: "ok" },
  succeeded: { label: "Accepted", tone: "ok" },
  needs_review: { label: "Needs review", tone: "warn" },
  failed: { label: "Failed", tone: "danger" },
  blocked: { label: "Blocked", tone: "danger" },
  skipped: { label: "Skipped", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  interrupted: { label: "Interrupted", tone: "warn" },
};

export const RUN_STATUS_LABEL = Object.fromEntries(Object.entries(STYLE).map(([k, v]) => [k, v.label])) as Record<RunStatus | WorkflowRunStatus, string>;

export function RunStatusPill({ status }: { status: RunStatus | WorkflowRunStatus; size?: "sm" | "md" }) {
  const s = STYLE[status];
  return (
    <span className="shrink-0">
      <Status tone={s.tone} pill pulse={s.pulse}>
        {s.label}
      </Status>
    </span>
  );
}
