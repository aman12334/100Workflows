import Link from "next/link";
import { LibraryBrowser } from "@/components/library-browser";
import { Page, PageHeader, btn } from "@/components/ui/kit";
import { CAPABILITY_LABELS, type Capability } from "@/lib/catalog/capability";
import { loadAppCatalog } from "@/lib/catalog/load";
import { CATEGORY_LABELS, CategorySchema } from "@/lib/catalog/schema";
import { availabilityMap } from "@/lib/server/availability";

const TYPES = Object.keys(CAPABILITY_LABELS) as Capability[];

/** Matches the sidebar's names for the execution types. */
const TYPE_TITLE: Record<Capability, string> = { model: "Model only", research: "Research", calculation: "Calculations", integration: "Integrations" };

const TYPE_COPY: Record<Capability, string> = {
  model: "Workflows that only need the model and built-in checks.",
  research: "Workflows that gather sources from the web before they write.",
  calculation: "Workflows whose numbers come from deterministic calculations, not the model.",
  integration: "Workflows that connect to your apps. Every external change waits for your approval.",
};

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ category?: string; type?: string; q?: string }> }) {
  const params = await searchParams;
  const catalog = await loadAppCatalog();
  const parsed = CategorySchema.safeParse(params.category);
  const category = parsed.success ? parsed.data : null;
  const type = TYPES.find((t) => t === params.type) ?? null;
  const availability = availabilityMap(catalog.workflows);

  const title = category ? CATEGORY_LABELS[category] : type ? TYPE_TITLE[type] : "All workflows";
  const description = category
    ? `Workflows for ${CATEGORY_LABELS[category].toLowerCase()}. Open one to see what it needs, or run it.`
    : type
      ? TYPE_COPY[type]
      : "Every workflow in the catalog. Each is a versioned definition you can open, configure and run.";

  return (
    <Page>
      <PageHeader
        breadcrumb={category || type ? [{ href: "/library", label: "All workflows" }, { label: title }] : undefined}
        title={title}
        description={description}
        actions={
          <Link href="/builder" className={btn.secondary}>
            Build a workflow
          </Link>
        }
      />

      {catalog.errors.length > 0 && (
        <details className="mb-6 rounded-[16px] bg-warn-tint p-4 text-sm text-ink-950">
          <summary className="cursor-pointer font-medium">
            {catalog.errors.length} catalog problem{catalog.errors.length === 1 ? "" : "s"}. Some definitions were skipped.
          </summary>
          <ul className="mt-2 space-y-1 font-mono text-xs">
            {catalog.errors.map((e, i) => (
              <li key={i}>
                {e.file}: {e.message}
              </li>
            ))}
          </ul>
        </details>
      )}

      <LibraryBrowser
        key={`${category ?? ""}|${type ?? ""}`}
        workflows={catalog.workflows}
        availability={availability}
        category={category}
        type={type}
        initialQuery={params.q ?? ""}
      />
    </Page>
  );
}
