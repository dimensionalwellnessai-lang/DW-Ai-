// /life-system/document — the "cherry on top".
//
// A beautifully formatted, scrollable artifact that mirrors the user's
// ChatGPT template (Identity Statement → Foundation Laws → Core pillars
// → Expression pillars → Projects → Weekly Non-Negotiables → Minimum Day
// → Commandments → Final Statement). Looks good even when sparse: missing
// pillar content falls back to the pillar's starter description.
//
// Actions:
//   - Generate / Regenerate (composes from current pillar state)
//   - Print  (browser-native PDF export)
//   - Download as text (.txt)
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useSearch } from "wouter";
import { Loader2, FileText, RefreshCw, Printer, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { useAuth } from "@/hooks/use-auth";
import { useLifeSystemDocument, generateLifeSystemDocument, lifeSystemDocumentKey, LEVEL_META } from "@/lib/life-system";
import { usePageMeta } from "@/hooks/use-page-meta";
import type { LifeSystemDocumentContent, PillarSection, ProjectSection } from "@shared/lifeSystemContent";

export default function LifeSystemDocumentPage() {
  usePageMeta("Life System Document", "Read and export a snapshot of your Life Blueprint.");
  const { user, hasKnownSession, sessionUnavailable, isFetching, refetch } = useAuth();
  const from = new URLSearchParams(useSearch()).get("from");
  const returnContext = from === "library" ? { href: "/my-life?view=library", label: "Library" }
    : from === "identity" ? { href: "/my-life?view=areas&area=identity", label: "My Identity" }
    : { href: "/life-blueprint", label: "Life Blueprint" };
  const returnTo = "/life-system/document" + (from === "library" || from === "identity" ? `?from=${from}` : "");
  const signInHref = "/login?" + new URLSearchParams({ returnTo });

  return (
    <div className="min-h-full" data-testid="page-life-system-document">
      <div className="print:hidden">
        <PageHeader title="Life System Document" backPath={returnContext.href} backLabel={`Back to ${returnContext.label}`} replaceBack />
      </div>
      {user ? <OwnerDocument key={user.id} ownerId={user.id} /> : (
        <div className="mx-auto max-w-2xl px-4 py-6">
          {sessionUnavailable ? (
            <DocumentState title="Connect to check your account" description="DW couldn't verify your session. Reconnect and try again.">
              <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>Try again</Button>
            </DocumentState>
          ) : hasKnownSession ? (
            <DocumentState title="Your Blueprint in one place" description="Sign in to create, view and export your private Life System Document.">
              <Button asChild><Link replace href={signInHref}>Sign in</Link></Button>
            </DocumentState>
          ) : (
            <DocumentState title="Opening your document" description="Checking your account…" busy />
          )}
        </div>
      )}
    </div>
  );
}

function OwnerDocument({ ownerId }: { ownerId: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, isFetching, refetch } = useLifeSystemDocument(ownerId);
  const document = data?.document;
  const queryKey = lifeSystemDocumentKey(ownerId);
  const { mutate: generate, isPending: generating, isError: genFailed } = useMutation({
    mutationFn: generateLifeSystemDocument,
    networkMode: "always",
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (savedDocument) => {
      queryClient.setQueryData(queryKey, { document: savedDocument });
    },
  });

  function onPrint() {
    window.print();
  }

  function onDownloadText() {
    if (!document) return;
    const c = document.content as LifeSystemDocumentContent;
    const lines: string[] = [];
    lines.push(c.title);
    lines.push(c.subtitle);
    lines.push("");
    lines.push("IDENTITY");
    lines.push(c.identityStatement);
    lines.push("");
    lines.push("FOUNDATION LAWS");
    (c.foundationLaws ?? []).forEach((l) => lines.push(`• ${l}`));
    lines.push("");
    lines.push("CORE SYSTEM");
    (c.corePillars ?? []).forEach((p) => {
      lines.push(`\n${p.label}`);
      lines.push(p.description);
      if (p.userVoice) lines.push(`In your words: "${p.userVoice}"`);
    });
    lines.push("");
    lines.push("LIFE EXPRESSION");
    (c.expressionPillars ?? []).forEach((p) => {
      lines.push(`\n${p.label}`);
      lines.push(p.description);
      if (p.userVoice) lines.push(`In your words: "${p.userVoice}"`);
    });
    lines.push("");
    lines.push("CREATION");
    (c.projects ?? []).forEach((p) => {
      lines.push(`\n${p.name}`);
      if (p.description) lines.push(p.description);
    });
    lines.push("");
    lines.push("WEEKLY NON-NEGOTIABLES");
    (c.weeklyNonNegotiables ?? []).forEach((l: string) => lines.push(`• ${l}`));
    lines.push("");
    lines.push("MINIMUM DAY CHECKLIST");
    (c.minimumDayChecklist ?? []).forEach((l: string) => lines.push(`• ${l}`));
    lines.push("");
    lines.push("LIFE COMMANDMENTS");
    (c.commandments ?? []).forEach((l: string) => lines.push(`• ${l}`));
    lines.push("");
    lines.push("FINAL LIFE SYSTEM STATEMENT");
    lines.push(c.finalStatement);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = "life-system.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!document) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6">
        {isLoading ? (
          <DocumentState title="Opening your document" description="Checking for your saved document…" busy />
        ) : isError ? (
          <DocumentState title="Your document couldn’t load" description="Check your connection and try loading your saved document again.">
            <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>Try again</Button>
          </DocumentState>
        ) : (
          <DocumentState title="Create your Life System Document" description="Bring your identity, pillars, projects and weekly commitments together. DW uses starter text where you haven’t filled in a section yet.">
            {genFailed && <p className="text-sm text-destructive" role="alert">DW couldn’t save your document. Check your connection and try again.</p>}
            <Button onClick={() => generate()} disabled={generating} data-testid="button-generate-empty">
              {generating ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" /> : null}
              {generating ? "Generating…" : genFailed ? "Try generating again" : "Generate document"}
            </Button>
          </DocumentState>
        )}
      </div>
    );
  }

  const c = document.content as LifeSystemDocumentContent;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      {/* ── Toolbar (hidden when printing) ─────────────────────────────── */}
      <div className="mb-4 space-y-2 print:hidden">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-11" size="sm" onClick={() => generate()} disabled={generating} data-testid="button-regenerate">
            <RefreshCw className={`mr-1 size-4 ${generating ? "animate-spin" : ""}`} aria-hidden="true" />
            {generating ? "Regenerating…" : "Regenerate"}
          </Button>
          <Button variant="outline" className="min-h-11" size="sm" onClick={onPrint} data-testid="button-print">
            <Printer className="mr-1 size-4" aria-hidden="true" /> Print / PDF
          </Button>
          <Button variant="outline" className="min-h-11" size="sm" onClick={onDownloadText} data-testid="button-download">
            <Download className="mr-1 size-4" aria-hidden="true" /> Download
          </Button>
        </div>
        {genFailed && <p className="text-sm text-destructive" role="alert">DW couldn’t update your document. Your last saved version is shown below.</p>}
      </div>

      {/* ── The document ───────────────────────────────────────────────── */}
      <Card
        className="space-y-8 bg-card p-5 sm:p-8 md:p-12 print:border-0 print:shadow-none"
        data-testid="document-body"
      >
        <header className="text-center space-y-2 border-b border-border pb-6">
          <FileText className="w-8 h-8 mx-auto text-primary" aria-hidden />
          <h2 className="break-words text-3xl font-bold tracking-tight md:text-4xl">{c.title}</h2>
          <p className="text-muted-foreground italic">{c.subtitle}</p>
        </header>

        <DocSection title="Identity">
          <p className="text-lg leading-relaxed">{c.identityStatement}</p>
        </DocSection>

        <DocSection title="Foundation Laws">
          <ul className="space-y-2">
            {(c.foundationLaws ?? []).map((law: string, i: number) => (
              <li key={i} className="flex gap-3"><span className="text-primary">◆</span><span>{law}</span></li>
            ))}
          </ul>
        </DocSection>

        <LayerSection
          title="Core System"
          tagline={LEVEL_META.core.tagline}
          accent={LEVEL_META.core.ringColor}
          pillars={c.corePillars ?? []}
        />

        {(c.expressionPillars ?? []).length > 0 && (
          <LayerSection
            title="Life Expression"
            tagline={LEVEL_META.expression.tagline}
            accent={LEVEL_META.expression.ringColor}
            pillars={c.expressionPillars ?? []}
          />
        )}

        {(c.projects ?? []).length > 0 && (
          <DocSection title="Creation" accent={LEVEL_META.creation.ringColor}>
            <p className="text-sm text-muted-foreground italic mb-4">{LEVEL_META.creation.tagline}</p>
            <div className="space-y-4">
              {(c.projects ?? []).map((p: ProjectSection, i: number) => (
                <div key={i} className="border-l-2 pl-4" style={{ borderColor: LEVEL_META.creation.ringColor }}>
                  <h4 className="font-semibold">{p.name}</h4>
                  {p.description && <p className="text-sm text-muted-foreground">{p.description}</p>}
                  {p.currentFocus && (
                    <p className="text-sm mt-1"><span className="font-medium">Focus:</span> {p.currentFocus}</p>
                  )}
                </div>
              ))}
            </div>
          </DocSection>
        )}

        <DocSection title="Weekly Non-Negotiables">
          <ul className="space-y-1">
            {(c.weeklyNonNegotiables ?? []).map((l: string, i: number) => (
              <li key={i} className="flex gap-2"><span>○</span><span>{l}</span></li>
            ))}
          </ul>
        </DocSection>

        <DocSection title="Minimum Day Checklist">
          <p className="text-sm text-muted-foreground italic mb-2">For hard days. The least I owe my system.</p>
          <ul className="space-y-1">
            {(c.minimumDayChecklist ?? []).map((l: string, i: number) => (
              <li key={i} className="flex gap-2"><span>○</span><span>{l}</span></li>
            ))}
          </ul>
        </DocSection>

        <DocSection title="Life Commandments">
          <ol className="space-y-2 list-decimal list-inside marker:text-primary">
            {(c.commandments ?? []).map((l: string, i: number) => (
              <li key={i}>{l}</li>
            ))}
          </ol>
        </DocSection>

        <DocSection title="Final Life System Statement">
          <p className="text-lg leading-relaxed italic">{c.finalStatement}</p>
        </DocSection>

        <footer className="text-xs text-center text-muted-foreground pt-6 border-t border-border">
          Composed {new Date(c.generatedAt ?? document.generatedAt ?? Date.now()).toLocaleString()}
          <br />
          This is a living document. Regenerate it any time you grow.
        </footer>
      </Card>
    </div>
  );
}

function DocumentState({ title, description, busy, children }: {
  title: string;
  description: string;
  busy?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Card className="space-y-3 p-5" aria-busy={busy || undefined}>
      {busy ? <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" /> : <FileText className="size-5 text-primary" aria-hidden="true" />}
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground" role={busy ? "status" : undefined}>{description}</p>
      {children}
    </Card>
  );
}

function DocSection({
  title,
  children,
  accent,
}: { title: string; children: React.ReactNode; accent?: string }) {
  return (
    <section className="space-y-3">
      <h3
        className="text-2xl font-semibold tracking-tight"
        style={accent ? { color: accent } : undefined}
      >
        {title}
      </h3>
      {children}
    </section>
  );
}

function LayerSection({
  title,
  tagline,
  accent,
  pillars,
}: { title: string; tagline: string; accent: string; pillars: PillarSection[] }) {
  return (
    <DocSection title={title} accent={accent}>
      <p className="text-sm text-muted-foreground italic mb-4">{tagline}</p>
      <div className="space-y-5">
        {pillars.map((p) => (
          <div key={p.id} className="border-l-2 pl-4" style={{ borderColor: accent }}>
            <h4 className="font-semibold">{p.label}</h4>
            <p className="text-sm leading-relaxed">{p.description}</p>
            {p.userVoice && (
              <p className="text-sm mt-1 italic text-muted-foreground">
                In your words: "{p.userVoice}"
              </p>
            )}
            {Array.isArray(p.laws) && p.laws.length > 0 && (
              <ul className="text-sm mt-2 space-y-1">
                {p.laws.map((l: string, i: number) => (
                  <li key={i} className="flex gap-2"><span className="text-primary">◆</span><span>{l}</span></li>
                ))}
              </ul>
            )}
            {p.weeklyRhythm && (
              <p className="text-xs mt-2 text-muted-foreground">
                <span className="font-medium">Rhythm:</span> {p.weeklyRhythm}
              </p>
            )}
          </div>
        ))}
      </div>
    </DocSection>
  );
}
