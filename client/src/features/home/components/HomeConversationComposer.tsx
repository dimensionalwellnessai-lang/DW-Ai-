import { useState } from "react";
import { ArrowUp, FileText, Image, Plus, SquarePen } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useJourneyNavigation } from "@/lib/journey-navigation";
import { homeChatIntentHref } from "../home-chat-intent";

const homeDrafts = new Map<string, string>();

export function HomeConversationComposer({ owner }: { owner?: string }) {
  const key = owner ?? "guest";
  const [text, setText] = useState(() => homeDrafts.get(key) ?? "");
  const navigation = useJourneyNavigation();

  function change(value: string) {
    setText(value);
    homeDrafts.delete(key);
    if (value) homeDrafts.set(key, value);
    const oldest = homeDrafts.keys().next().value;
    if (homeDrafts.size > 8 && oldest !== undefined) homeDrafts.delete(oldest);
  }

  return (
    <form className="lake-composer" onSubmit={event => {
      event.preventDefault();
      const message = text.trim();
      navigation.open(message ? homeChatIntentHref(owner, message) : "/talk");
      if (message) change("");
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
  );
}
