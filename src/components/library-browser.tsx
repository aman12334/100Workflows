"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { EmptyState, btn } from "@/components/ui/kit";
import { WorkflowCard } from "@/components/workflow-bits";
import { AVAILABILITY_LABELS, type Availability, type AvailabilityInfo } from "@/lib/catalog/availability";
import { CAPABILITY_LABELS, capabilityOf, type Capability } from "@/lib/catalog/capability";
import { CATEGORY_LABELS, type Category, type Workflow } from "@/lib/catalog/schema";
import { searchCatalog } from "@/lib/catalog/search";

const select =
  "min-h-10 rounded-full border-0 bg-surface py-2 pr-9 pl-4 text-sm text-ink-950 shadow-none transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt-500";

/**
 * Search and filters for a library view. The category or execution type comes from the URL
 * (the sidebar links), so it is fixed here; everything else is local state.
 */
export function LibraryBrowser({
  workflows,
  availability,
  category,
  type,
  initialQuery,
}: {
  workflows: Workflow[];
  availability: Record<string, AvailabilityInfo>;
  category: Category | null;
  type: Capability | null;
  initialQuery: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [avail, setAvail] = useState<Availability | "all">("all");
  const [capability, setCapability] = useState<Capability | "all">("all");
  const [cat, setCat] = useState<Category | "all">("all");
  const [tag, setTag] = useState("");

  /** The view's own scope: everything the sidebar link selected. */
  const scope = useMemo(
    () => workflows.filter((w) => (!category || w.category === category) && (!type || capabilityOf(w) === type)),
    [workflows, category, type],
  );

  const count = <K,>(key: (w: Workflow) => K) => {
    const m = new Map<K, number>();
    for (const w of scope) m.set(key(w), (m.get(key(w)) ?? 0) + 1);
    return m;
  };
  const availCounts = useMemo(() => count((w) => availability[w.id]?.state ?? "definition"), [scope, availability]);
  const capCounts = useMemo(() => count(capabilityOf), [scope]);
  const catCounts = useMemo(() => count((w) => w.category), [scope]);
  const tags = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of scope) for (const t of w.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [scope]);

  const results = useMemo(() => {
    const pool = scope.filter(
      (w) =>
        (avail === "all" || availability[w.id]?.state === avail) &&
        (capability === "all" || capabilityOf(w) === capability) &&
        (cat === "all" || w.category === cat) &&
        (!tag || w.tags.includes(tag)),
    );
    if (!query.trim()) return pool;
    return searchCatalog(pool, query, { category: null, limit: pool.length }).map((h) => h.workflow);
  }, [scope, query, avail, capability, cat, tag, availability]);

  const filtered = Boolean(query.trim()) || avail !== "all" || capability !== "all" || cat !== "all" || tag !== "";
  const clear = () => {
    setQuery("");
    setAvail("all");
    setCapability("all");
    setCat("all");
    setTag("");
  };

  return (
    <section aria-label="Workflows">
      <div className="flex flex-col gap-3">
        <div role="search" className="relative">
          <label htmlFor="library-search" className="sr-only">
            Search workflows
          </label>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-ink-500" />
          <input
            id="library-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by problem or capability, e.g. pricing, interviews, cold email"
            className="min-h-12 w-full rounded-full border-0 bg-surface py-3 pr-12 pl-11 text-[15px] text-ink-950 transition placeholder:text-ink-500 hover:bg-hover focus:bg-raised focus:shadow-[0_0_0_1px_var(--color-line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt-500 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ink-500 hover:bg-hover hover:text-ink-950"
            >
              <X aria-hidden className="size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Availability" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1">
            {(["all", "ready", "setup", "definition"] as const).map((value) => {
              const n = value === "all" ? scope.length : (availCounts.get(value) ?? 0);
              const on = avail === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setAvail(value)}
                  className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] whitespace-nowrap transition ${on ? "bg-raised font-semibold text-ink-950 shadow-[0_0_0_1px_var(--color-line)]" : "text-ink-700 hover:text-ink-950"}`}
                >
                  {value === "all" ? "All" : AVAILABILITY_LABELS[value]}
                  <span className="text-ink-500 tabular-nums">{n}</span>
                </button>
              );
            })}
          </div>

          {!type && (
            <label className="relative">
              <span className="sr-only">Execution type</span>
              <select value={capability} onChange={(e) => setCapability(e.target.value as Capability | "all")} className={select}>
                <option value="all">Any execution type</option>
                {(Object.keys(CAPABILITY_LABELS) as Capability[]).map((c) => (
                  <option key={c} value={c} disabled={!capCounts.get(c)}>
                    {CAPABILITY_LABELS[c]} ({capCounts.get(c) ?? 0})
                  </option>
                ))}
              </select>
            </label>
          )}
          {!category && (
            <label>
              <span className="sr-only">Category</span>
              <select value={cat} onChange={(e) => setCat(e.target.value as Category | "all")} className={select}>
                <option value="all">Any category</option>
                {(Object.keys(CATEGORY_LABELS) as Category[])
                  .filter((c) => catCounts.get(c))
                  .map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]} ({catCounts.get(c)})
                    </option>
                  ))}
              </select>
            </label>
          )}
          {tags.length > 0 && (
            <label>
              <span className="sr-only">Tag</span>
              <select value={tag} onChange={(e) => setTag(e.target.value)} className={`${select} max-w-56`}>
                <option value="">Any tag</option>
                {tags.map(([t, n]) => (
                  <option key={t} value={t}>
                    {t} ({n})
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex-1" />
          <p aria-live="polite" className="text-[13px] text-ink-700 tabular-nums">
            {results.length === scope.length ? `${scope.length} workflows` : `${results.length} of ${scope.length} workflows`}
          </p>
          {filtered && (
            <button type="button" onClick={clear} className={btn.ghost}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      {results.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No workflows match"
            action={
              <button type="button" onClick={clear} className={btn.primary}>
                Clear filters
              </button>
            }
          >
            Try another keyword or fewer filters. Missing something? Build your own workflow, or add a definition as described in docs/adding-workflows.md.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {results.map((w) => (
            <li key={w.id} className="flex">
              <div className="flex w-full flex-col [&>article]:flex-1">
                <WorkflowCard workflow={w} availability={availability[w.id]?.state ?? "definition"} reason={availability[w.id]?.reason} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
