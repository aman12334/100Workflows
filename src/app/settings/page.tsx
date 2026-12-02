import { ConnectionCheck } from "@/components/connection-check";
import { Card, Dl, Page, PageHeader, SectionTitle, Status } from "@/components/ui/kit";
import { accessToken, tokenTooShort } from "@/lib/auth";
import { actionsLive, connectionStatus } from "@/lib/integrations/registry";
import { PROVIDERS, type ProviderId } from "@/lib/providers";
import { webSearchEnabled } from "@/lib/runtime/executors/market-research";
import { getModelConfig } from "@/lib/server/config";
import { getDb } from "@/lib/server/db";
import { listAudit } from "@/lib/server/db/audit";
import { currentWorkspace } from "@/lib/server/workspace";

const SECTIONS = [
  ["providers", "Model providers"],
  ["api", "API configuration"],
  ["tools", "Tools"],
  ["integrations", "Integrations"],
  ["workspace", "Workspace"],
  ["security", "Security"],
] as const;

/** Settings are read from the server's environment. Only whether a value exists ever reaches the page, never the value. */
export default function SettingsPage() {
  const config = getModelConfig();
  const provider = PROVIDERS[config.provider];

  return (
    <Page>
      <PageHeader
        title="Settings"
        description="Model providers, keys, tools and integrations for this workspace. Values live in .env.local on this computer and are read when the server starts."
      />

      <div className="grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-8 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {SECTIONS.map(([id, label]) => (
              <li key={id} className="shrink-0">
                <a href={`#${id}`} className="block rounded-[10px] px-3 py-2 text-sm text-ink-700 transition hover:bg-hover hover:text-ink-950">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-6">
          <Card as="section" id="providers" aria-labelledby="providers-title" className="scroll-mt-8 sm:p-6">
            <SectionTitle id="providers-title">Model providers</SectionTitle>
            <p className="-mt-1 mb-4 text-sm text-ink-700">
              Workflows call the model with your own key, so usage is billed to your own account. With both keys set, choose with{" "}
              <code className="font-mono text-[13px]">WORKFLOWS_PROVIDER</code>.
            </p>
            <ul className="grid gap-3 md:grid-cols-2">
              {(Object.keys(PROVIDERS) as ProviderId[]).map((id) => {
                const p = PROVIDERS[id];
                const active = id === config.provider;
                const hasKey = Boolean(process.env[p.keyVar]?.trim());
                return (
                  <li key={id} className={`rounded-[12px] bg-raised p-4 ${active ? "shadow-[0_0_0_1px_var(--color-line-strong)]" : ""}`}>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink-950">{p.label}</span>
                      {active && <span className="rounded-full bg-surface px-2 py-0.5 text-xs text-ink-700">In use</span>}
                      <span className="ml-auto">
                        <Status tone={hasKey ? "ok" : "neutral"}>{hasKey ? "Key set" : "No key"}</Status>
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[13px] text-ink-700">{p.keyVar}</p>
                    <p className="mt-1 text-[13px] text-ink-700">Default model: {p.defaultModel}</p>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card as="section" id="api" aria-labelledby="api-title" className="scroll-mt-8 sm:p-6">
            <SectionTitle id="api-title">API configuration</SectionTitle>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <Status tone={config.configured ? "ok" : "warn"} pill>
                {config.configured ? "A key is configured" : "No usable key"}
              </Status>
              {!config.configured && <span className="text-sm text-ink-700">{config.problem}</span>}
            </div>
            <Dl
              rows={[
                ["Provider", provider.label],
                ["Model", <span key="m" className="font-mono text-[13px]">{config.model}</span>],
                ["Key location", <span key="k" className="font-mono text-[13px]">.env.local · {config.keyVar}</span>],
              ]}
            />
            {config.configured && (
              <div className="mt-5 border-t border-line pt-5">
                <ConnectionCheck />
              </div>
            )}
            <details className="mt-5 border-t border-line pt-5">
              <summary className="cursor-pointer text-sm font-semibold text-ink-950">Add or change your key</summary>
              <ol className="mt-3 flex list-decimal flex-col gap-3 pl-5 text-sm text-ink-700">
                <li>
                  Create a key with <span className="font-semibold text-ink-950">Anthropic</span> (console.anthropic.com → Settings → API keys) or{" "}
                  <span className="font-semibold text-ink-950">OpenAI</span> (platform.openai.com → API keys).
                </li>
                <li>
                  For Anthropic, run <Code>npm run setup</Code> and paste the key when asked (input is hidden). For OpenAI, add{" "}
                  <Code>OPENAI_API_KEY=sk-...</Code> to <code className="font-mono text-[13px]">.env.local</code>.
                </li>
                <li>Restart the app: stop npm run dev and start it again. Environment files are read at startup.</li>
              </ol>
              <p className="mt-3 text-[13px] text-ink-700">
                Or copy <code className="font-mono">.env.example</code> to <code className="font-mono">.env.local</code> by hand. To verify from the terminal:{" "}
                <code className="font-mono">npm run check:config</code>.
              </p>
            </details>
            <ul className="mt-5 flex flex-col gap-1.5 border-t border-line pt-5 text-[13px] text-ink-700">
              <li>The browser never receives the key. This page only knows whether one is set.</li>
              <li>.env.local is git-ignored, so the key can&apos;t be committed by accident.</li>
              <li>The server binds to 127.0.0.1. API routes reject requests with a non-local Host or a foreign Origin.</li>
              <li>Server logs redact anything that looks like a key or auth header.</li>
            </ul>
          </Card>

          <Card as="section" id="tools" aria-labelledby="tools-title" className="scroll-mt-8 sm:p-6">
            <SectionTitle id="tools-title">Tools</SectionTitle>
            <p className="-mt-1 mb-4 text-sm text-ink-700">Tools that cost extra are off until you turn them on in .env.local (restart afterwards).</p>
            <ul className="grid gap-3 md:grid-cols-2">
              <ToolRow
                name="Web search"
                on={provider.webSearch && webSearchEnabled(process.env)}
                setting="WORKFLOWS_WEB_SEARCH=on"
                note={
                  provider.webSearch
                    ? `${provider.label}'s built-in web search, used by research workflows to find real sources (up to 5 searches per run). Billed by ${provider.label} on top of tokens.${provider.webSearchPassages ? "" : " Research workflows also need page reading (WORKFLOWS_WEB_FETCH=on): with OpenAI, search returns links and claims are checked against the pages read on this computer. Market Research reads the top results and quotes from the pages."}`
                    : `Not available with ${provider.label}. Web search steps are skipped.`
                }
              />
              <ToolRow
                name="Model review"
                on={process.env.WORKFLOWS_MODEL_REVIEW !== "off"}
                setting="WORKFLOWS_MODEL_REVIEW=off"
                settingLabel="to turn off"
                note="One extra low-effort call per attempt grades the output against a rubric. Rule-based checks run either way."
              />
            </ul>
          </Card>

          <IntegrationsSection />
          <WorkspaceSection />
          <SecuritySection />
        </div>
      </div>
    </Page>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded-md bg-raised px-1.5 py-0.5 font-mono text-[13px] text-ink-950 shadow-[0_0_0_1px_var(--color-line)]">{children}</code>;
}

function ToolRow({ name, on, setting, settingLabel = "to turn on", note }: { name: string; on: boolean; setting: string; settingLabel?: string; note: string }) {
  return (
    <li className="rounded-[12px] bg-raised p-4">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-ink-950">{name}</span>
        <span className="ml-auto">
          <Status tone={on ? "ok" : "neutral"}>{on ? "On" : "Off"}</Status>
        </span>
      </div>
      <p className="mt-2 text-[13px] text-ink-700">{note}</p>
      <p className="mt-2 text-[13px] text-ink-700">
        <code className="font-mono text-ink-950">{setting}</code> {settingLabel}
      </p>
    </li>
  );
}

/** Provider connections. Shows which settings are missing by name; values are never read into the page. */
function IntegrationsSection() {
  const providers = connectionStatus(process.env);
  const live = actionsLive(process.env);
  return (
    <Card as="section" id="integrations" aria-labelledby="integrations-title" className="scroll-mt-8 sm:p-6">
      <SectionTitle id="integrations-title">Integrations</SectionTitle>
      <p className="-mt-1 text-sm text-ink-700">
        Workflows that act on other services read with your own credentials and only propose changes. Every send, post or update waits for your approval of its exact
        payload.
      </p>
      <div className="mt-3">
        {live ? (
          <Status tone="danger" pill>
            Actions are live (WORKFLOWS_ACTIONS=live): approving performs the action
          </Status>
        ) : (
          <Status tone="neutral" pill>
            Dry run: approvals are recorded, nothing is sent
          </Status>
        )}
      </div>
      <p className="mt-3 text-[13px] text-ink-700">&ldquo;Settings present&rdquo; means the values exist, not that the provider accepted them: the first real call proves the credentials.</p>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {providers.map((p) => (
          <li key={p.id} className="rounded-[12px] bg-raised p-4">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink-950">{p.name}</span>
              <span className="ml-auto">
                <Status tone={p.configured ? "ok" : "neutral"}>{p.configured ? "Settings present" : "Not connected"}</Status>
              </span>
            </div>
            {!p.configured && (
              <p className="mt-1 text-[13px] text-ink-700">
                Set <span className="font-mono">{p.missing.join(", ")}</span>
              </p>
            )}
            <p className="mt-2 text-[13px] text-ink-700">{p.setup}</p>
            {p.scopes.length > 0 && <p className="mt-1 text-xs text-ink-500">Permissions: {p.scopes.join(", ")}</p>}
            <ul className="mt-2 space-y-0.5 text-xs text-ink-700">
              {p.actions.map((a) => (
                <li key={a.ref}>
                  <span className="font-mono">{a.ref}</span> · {a.sideEffect.replace(/_/g, " ")}
                  {a.approval ? " · needs approval" : ""}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function WorkspaceSection() {
  return (
    <Card as="section" id="workspace" aria-labelledby="workspace-title" className="scroll-mt-8 sm:p-6">
      <SectionTitle id="workspace-title">Workspace</SectionTitle>
      <Dl
        rows={[
          ["Workspace", currentWorkspace()],
          ["Data", <span key="d" className="font-mono text-[13px]">{process.env.WORKFLOWS_DB_PATH?.trim() ? "WORKFLOWS_DB_PATH" : "data/100-workflows.db"}</span>],
          ["Custom workflows", <span key="c" className="font-mono text-[13px]">data/custom-workflows/</span>],
          ["Approver name in audit log", process.env.WORKFLOWS_OPERATOR?.trim() || "local user"],
        ]}
      />
      <p className="mt-4 text-[13px] text-ink-700">Everything is stored on this computer. Nothing is synced to a server.</p>
    </Card>
  );
}

function SecuritySection() {
  const events = listAudit(getDb(), currentWorkspace(), 20);
  const token = accessToken(process.env);
  const hosts = process.env.WORKFLOWS_ALLOWED_HOSTS?.split(",").map((h) => h.trim()).filter(Boolean) ?? [];
  return (
    <Card as="section" id="security" aria-labelledby="security-title" className="scroll-mt-8 sm:p-6">
      <SectionTitle id="security-title">Security</SectionTitle>
      <p className="-mt-1 mb-4 text-sm text-ink-700">
        Single-user and local by design: there are no user accounts or roles. Keep it on localhost, or set WORKFLOWS_ACCESS_TOKEN before exposing it to anyone else. See
        docs/security.md.
      </p>
      <Dl
        rows={[
          [
            "Sign-in",
            token ? (tokenTooShort(process.env) ? "Misconfigured: token shorter than 24 characters (everything is locked)" : "On (WORKFLOWS_ACCESS_TOKEN)") : "Off: anyone who can reach this server can use it",
          ],
          ["Reachable at", hosts.length ? `localhost and ${hosts.join(", ")}` : "localhost only"],
          ["External actions", actionsLive(process.env) ? "Live after approval" : "Dry run (nothing is sent)"],
        ]}
      />
      <h3 className="mt-5 text-sm font-semibold text-ink-950">Recent security events</h3>
      {events.length === 0 ? (
        <p className="mt-1 text-[13px] text-ink-700">None yet. Sign-ins, uploads, deletions and builder saves appear here; approvals are logged on each action.</p>
      ) : (
        <ul className="mt-2 space-y-1 font-mono text-[11px] text-ink-700">
          {events.map((e, i) => (
            <li key={i}>
              {e.createdAt.replace("T", " ").slice(0, 19)} · {e.event} · {e.actor}
              {e.detail ? ` · ${e.detail}` : ""}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
