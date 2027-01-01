import { useState, useRef, useEffect, type ReactNode } from "react";
import { ArrowLeft, AudioLines, Menu, Plus, Pause } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";
import { HomeSearch } from "../home/components/HomeSearch";
import { homeDaypart, useHomeClock } from "../home/home-daypart";
import { homeChatIntentHref } from "../home/home-chat-intent";
import { Brand } from "./Brand";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function Toolbar({
  menu,
  fallback = "/dimensions",
  children,
}: {
  menu?: () => void;
  fallback?: string;
  children?: ReactNode;
}) {
  const journey = useJourneyNavigation();
  return (
    <header className="dw-bar">
      <button
        data-testid={menu ? "home-menu" : undefined}
        aria-label={menu ? "Open menu" : "Back"}
        onClick={menu ?? (() => journey.back(fallback))}
      >
        {menu ? <Menu /> : <ArrowLeft />}
      </button>
      <JourneyLink href="/command-center" aria-label="Return home">
        <Brand />
      </JourneyLink>
      {children ?? <HomeSearch />}
    </header>
  );
}

export function Ask({ context }: { context?: string }) {
  const [adding, setAdding] = useState(false);
  const nav = useJourneyNavigation();
  const { user } = useAuth();
  return (
    <div className="dw-dock">
      <div className="dw-pill">
        <button aria-label="Add to conversation" onClick={() => setAdding(true)}>
          <Plus />
        </button>
        <button className="dw-ask" data-testid="home-ask-dw" onClick={() => nav.open("/talk")}>
          Ask DW…
        </button>
        <button aria-label="Speak with DW" onClick={() => nav.open("/talk?voice=1")}>
          <AudioLines size={28} />
        </button>
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-sm">
          <DialogTitle>Ask DW</DialogTitle>
          <DialogDescription>Start a conversation or pick up where you left off.</DialogDescription>
          {context && (
            <button
              className="text-left py-3"
              onClick={() =>
                nav.open(homeChatIntentHref(user?.id, "Help me with " + context + ". "))
              }
            >
              Discuss {context}
            </button>
          )}
          {[
            ["Chats", "/talk?chats=1"],
            ["Photo or file", "/talk?attach=1"],
            ["Body scan", "/talk?bodyScan=1"],
            ["Import a plan", "/life-system-import"],
            ["All tools & check-ins", "/home/tools"],
          ].map(([label, href]) => (
            <JourneyLink key={href} className="py-2 border-t" href={href}>
              {label}
            </JourneyLink>
          ))}
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function Scene({
  children,
  title,
  caption,
  fallback,
  context,
}: {
  children: ReactNode;
  title: string;
  caption?: string;
  fallback?: string;
  context?: string;
}) {
  const { user } = useAuth();
  const nav = useJourneyNavigation();
  const ref = useRef<HTMLDivElement>(null);
  useJourneyScroll("lake:" + (user?.id ?? "guest") + nav.address, ref);
  return (
    <div className="dw-scene" data-daypart={homeDaypart(useHomeClock())}>
      <div className="dw-scroll" ref={ref}>
        <div className="dw-wrap">
          <Toolbar fallback={fallback} />
          <div className="dw-hero">
            <h1>{title}</h1>
            {caption && <p>{caption}</p>}
          </div>
          <div className="dw-body">{children}</div>
        </div>
      </div>
      <Ask context={context ?? title} />
    </div>
  );
}

export function ReadAloud({ text, label = "Listen" }: { text: string; label?: string }) {
  const [playing, set] = useState(false);
  const [error, warn] = useState(false);
  const speaking = useRef<SpeechSynthesisUtterance>();
  useEffect(()=>{
    function stop(){
      if(!speaking.current)return;
      speaking.current.onend=speaking.current.onerror=null;
      speaking.current=undefined;
      window.speechSynthesis?.cancel();
      set(false);
    }
    const hide=()=>{if(document.hidden)stop()};
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("pagehide",stop);
    window.addEventListener("dwai:interrupt-media",stop);
    return ()=>{stop();document.removeEventListener("visibilitychange",hide);window.removeEventListener("pagehide",stop);window.removeEventListener("dwai:interrupt-media",stop)};
  },[text]);
  function read() {
    if (playing) {
      window.speechSynthesis.cancel();
      set(false);
      return;
    }
    try {
      const voice = new SpeechSynthesisUtterance(text);
      speaking.current = voice;
      voice.rate = 0.96;
      voice.onend = () => {
        set(false);
        speaking.current = undefined;
      };
      voice.onerror = (e) => {
        if (e.error !== "canceled" && e.error !== "interrupted") warn(true);
        set(false);
      };
      voice.voice =
        window.speechSynthesis
          .getVoices()
          .find(
            (v) =>
              v.localService && v.lang.startsWith("en") && /natural|premium|samantha/i.test(v.name)
          ) ?? window.speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith("en")) ?? null;
      if(!voice.voice)throw Error("Local voice unavailable");
      warn(false);
      set(true);
      window.speechSynthesis.speak(voice);
    } catch {
      warn(true);
      set(false);
    }
  }
  return (
    <>
      <button className="dw-read" onClick={read}>
        {playing ? <Pause size={19} /> : <AudioLines size={22} />}{" "}
        {playing ? "Stop reading" : label}
      </button>
      {error && <small role="status">Voice unavailable. You can read along here.</small>}
    </>
  );
}

export function Tool({
  href,
  title,
  note,
  icon,
  action,
}: {
  href?: string;
  title: string;
  note?: string;
  icon?: ReactNode;
  action?: () => void;
}) {
  const body = (
    <>
      {icon}
      <span>
        <b>{title}</b>
        {note && <small>{note}</small>}
      </span>
    </>
  );
  return href ? (
    <JourneyLink className="dw-tool" href={href}>
      {body}
    </JourneyLink>
  ) : (
    <button className="dw-tool" onClick={action}>
      {body}
    </button>
  );
}
