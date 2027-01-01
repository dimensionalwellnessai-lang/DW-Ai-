import { useLearningPreferences } from "@/hooks/use-learning-preferences";
import type { ReactNode } from "react";
import {
  isLearningDepth, isLearningFormat, isLearningPace,
  learningDepthChoices, learningFormatChoices, learningPaceChoices,
} from "@shared/learning-preferences";

export function LearningPreferenceFields({ allowResetOffers = false, children }: { allowResetOffers?: boolean; children?: ReactNode }) {
  const { preferences, ready, error, setPreferences, sync } = useLearningPreferences();
  const select = "min-h-11 max-w-full rounded-md border bg-background px-2";
  return (
    <details className="border-t border-border/70" data-testid="learning-preferences">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Learning preferences</summary>
      <fieldset disabled={!ready} className="grid gap-3 pb-3">
        <legend className="sr-only">Optional preferences for Discovery and DW support</legend>
        {children}
        <label className="grid gap-1 text-sm">
          Format
          <select className={select} value={preferences.format} disabled={sync.pending || sync.checking} onChange={event => {
            if (isLearningFormat(event.target.value)) setPreferences({ format: event.target.value });
          }}>
            {learningFormatChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Pace
          <select className={select} value={preferences.pace} disabled={sync.pending || sync.checking} onChange={event => {
            if (isLearningPace(event.target.value)) setPreferences({ pace: event.target.value });
          }}>
            {learningPaceChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Depth
          <select className={select} value={preferences.depth} disabled={sync.pending || sync.checking} onChange={event => {
            if (isLearningDepth(event.target.value)) setPreferences({ depth: event.target.value });
          }}>
            {learningDepthChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
        {allowResetOffers && (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" checked={preferences.resetOffers} onChange={event => setPreferences({ resetOffers: event.target.checked })} />
            Offer a brief reset when I open DW support
          </label>
        )}
        <p className="text-xs text-muted-foreground">
          {sync.enabled ? "Format, pace and depth sync across your signed-in devices." : "Your choices apply to Discovery and DW support on this device."}
        </p>
        {sync.available && <div className="space-y-1 text-sm">
          {!sync.enabled && <p className="text-xs text-muted-foreground">Turn on account sync to share format, pace and depth across your signed-in devices.</p>}
          <button type="button" className="min-h-11 text-left text-primary underline disabled:opacity-50" disabled={!sync.ready || sync.pending}
            onClick={sync.enabled ? sync.disable : sync.enable}>{sync.enabled ? "Turn off account sync" : "Turn on account sync"}</button>
          {sync.checking && <p role="status">Checking account sync…</p>}
          {sync.pending && <p role="status">Saving learning choices…</p>}
          {sync.error && <p role="status">{sync.error} <button type="button" className="min-h-11 text-primary underline" onClick={sync.recheck}>Check again</button></p>}
        </div>}
      </fieldset>
      {error && <p role="status" className="pb-2 text-sm">{error}</p>}
    </details>
  );
}
