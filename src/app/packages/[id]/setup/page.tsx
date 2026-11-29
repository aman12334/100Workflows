import { notFound } from "next/navigation";
import { SetupForm } from "@/components/setup/setup-form";
import { Page, PageHeader } from "@/components/ui/kit";
import { formFields } from "@/lib/packages/inputs";
import { getDb } from "@/lib/server/db";
import { loadPackageView } from "@/lib/server/package-service";

export default async function SetupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const view = await loadPackageView(getDb(), id);
  if (!view) notFound();
  const names = Object.fromEntries(view.steps.map((s) => [s.member.workflow.id, s.member.workflow.name]));

  return (
    <Page>
      <div className="mx-auto max-w-[820px]">
        <PageHeader
          breadcrumb={[{ href: "/packages", label: "Saved workflows" }, { href: `/packages/${id}`, label: view.pkg.name }, { label: "Setup" }]}
          title="Tell the workflows about your business"
          description="Shared answers are asked once and reused by every workflow that needs them. Answers are saved on this computer only, with the package."
        />
        <SetupForm packageId={id} fields={formFields(view.requirements)} initial={view.inputs} names={names} conflicts={view.requirements.conflicts} />
      </div>
    </Page>
  );
}
