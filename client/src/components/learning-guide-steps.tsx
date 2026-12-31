import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLearningPreferences } from "@/hooks/use-learning-preferences";

export function LocalReading({ text }: { text: string }) {
  const message = useRef<SpeechSynthesisUtterance | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (!message.current) return;
    message.current.onend = null;
    message.current.onerror = null;
    window.speechSynthesis.cancel();
    message.current = null;
  }, []);

  function toggle() {
    if (message.current) {
      message.current.onend = null;
      message.current.onerror = null;
      window.speechSynthesis.cancel();
      message.current = null;
      setSpeaking(false);
      return;
    }
    const engine = window.speechSynthesis;
    const voice = engine?.getVoices().find(voice => voice.localService && /^en(?:-|$)/i.test(voice.lang));
    if (!voice || typeof SpeechSynthesisUtterance !== "function") {
      setError("On-device audio isn’t available here. You can read the text on this screen.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    message.current = utterance;
    setError("");
    setSpeaking(true);
    utterance.onend = () => {
      message.current = null;
      setSpeaking(false);
    };
    utterance.onerror = () => {
      message.current = null;
      setSpeaking(false);
      setError("Couldn’t play on-device audio. You can read the text on this screen.");
    };
    engine.speak(utterance);
  }

  return <div className="space-y-2">
    <Button type="button" variant="outline" className="min-h-11" onClick={toggle}>
      {speaking ? "Stop listening" : "Listen on this device"}
    </Button>
    {error && <p role="status" className="text-sm text-muted-foreground">{error}</p>}
  </div>;
}

export function LearningGuideSteps({ steps, detail, watch, onChat }: {
  steps: readonly string[];
  detail?: string;
  watch?: React.ReactNode;
  onChat?: () => void;
}) {
  const { preferences } = useLearningPreferences();
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const oneStep = preferences.pace === "one-step" || (preferences.pace === "flexible" && preferences.format === "try");
  const preview = preferences.depth === "overview" || preferences.pace === "quick";
  const shown = oneStep ? [steps[index]] : preview && !expanded ? steps.slice(0, 1) : steps;

  return <div className="space-y-3" data-testid="learning-guide-steps">
    {preferences.format === "watch" && (
      watch ?? <p className="text-sm text-muted-foreground">This guide has written steps. A video isn’t available for it.</p>
    )}
    {preferences.format === "listen" && <LocalReading key={shown.join("\n")} text={shown.join(" ")} />}
    {preferences.format === "chat" && onChat && (
      <Button type="button" variant="outline" className="min-h-11" onClick={onChat}>Discuss with DW</Button>
    )}
    {oneStep ? (
      <section aria-label="Practice step" className="space-y-2">
        <p role="status" className="text-xs text-muted-foreground">Step {index + 1} of {steps.length}</p>
        <p className="text-sm leading-relaxed">{steps[index]}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" className="min-h-11" disabled={index === 0} onClick={() => setIndex(value => value - 1)}>Previous step</Button>
          <Button type="button" variant="outline" className="min-h-11" disabled={index + 1 === steps.length} onClick={() => setIndex(value => value + 1)}>Next step</Button>
        </div>
      </section>
    ) : (
      <>
        <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed">
          {shown.map(step => <li key={step}>{step}</li>)}
        </ol>
        {preview && steps.length > 1 && <Button type="button" variant="ghost" className="min-h-11" onClick={() => setExpanded(value => !value)}>
          {expanded ? "Show the quick start" : "Show all steps"}
        </Button>}
      </>
    )}
    {detail && preferences.depth === "detailed" && <p className="border-l border-border pl-3 text-sm text-muted-foreground">{detail}</p>}
  </div>;
}
