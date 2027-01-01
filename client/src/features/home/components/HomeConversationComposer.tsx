import { useRef, useState } from "react";
import { ArrowUp, FileText, Image, Plus, SquarePen } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useJourneyNavigation } from "@/lib/journey-navigation";
import { readTalkDrafts, writeHomeDraft } from "@/lib/talk-draft-storage";
import { homeComposerDraftHref } from "../home-chat-intent";

export function HomeConversationComposer({ owner }: { owner?: string }) {
  const [view, setView] = useState(() => ({ owner, drafts: readTalkDrafts(owner) }));
  const drafts = view.owner === owner ? view.drafts : readTalkDrafts(owner);
  const { home: text } = drafts;
  const opening = useRef(false);
  const navigation = useJourneyNavigation();

  function change(value: string) {
    setView({ owner, drafts: writeHomeDraft(owner, value) });
  }

  return (<>
    <form className="lake-composer" onSubmit={event => {
      event.preventDefault();
      if (opening.current) return;
      opening.current = true;
      navigation.open(homeComposerDraftHref(owner));
    }}>
      <label htmlFor="home-ask-dw" className="sr-only">Ask DW</label>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button type="button" className="lake-icon-button" aria-label="Conversation tools"><Plus size={20} aria-hidden="true" /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          <DropdownMenuItem className="min-h-11 gap-2" onSelect={() => navigation.open("/life-system-import")}><FileText aria-hidden="true" /> Import a file</DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 gap-2" onSelect={() => navigation.open("/talk?bodyScan=1")}><Image aria-hidden="true" /> Body Scan photos</DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 gap-2" onSelect={() => navigation.open("/plans")}><SquarePen aria-hidden="true" /> Create a plan</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <textarea
        id="home-ask-dw"
        className="lake-composer-input"
        value={text}
        onChange={event => change(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder="Ask DW…"
        rows={text.length > 94 || text.includes("\n") ? 3 : 1}
        data-testid="home-ask-dw"
      />
      <button type="submit" className="lake-icon-button lake-compose-continue" aria-label="Continue to DW chat" data-testid="home-ask-dw-continue">
        <ArrowUp size={20} aria-hidden="true" />
      </button>
    </form>
    {drafts.volatile && text.trim() && <p role="status" className="text-xs text-muted-foreground">Device storage is unavailable. This draft stays available until you reload.</p>}
  </>);
}
