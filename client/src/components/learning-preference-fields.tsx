import { useLearningPreferences } from "@/hooks/use-learning-preferences";
import type { ReactNode } from "react";
import {
  isLearningDepth, isLearningFormat, isLearningPace,
  learningDepthChoices, learningFormatChoices, learningPaceChoices,
} from "@shared/learning-preferences";

export function LearningPreferenceFields({ allowResetOffers = false, children }: { allowResetOffers?: boolean; children?: ReactNode }) {
  const { preferences, ready, error, setPreferences } = useLearningPreferences();
  const select = "min-h-11 max-w-full rounded-md border bg-background px-2";
  return (
    <details className="border-t border-border/70" data-testid="learning-preferences">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Learning preferences</summary>
      <fieldset disabled={!ready} className="grid gap-3 pb-3">
        <legend className="sr-only">Optional preferences for Discovery and DW support</legend>
        {children}
        <label className="grid gap-1 text-sm">
          Format
          <select className={select} value={preferences.format} onChange={event => {
            if (isLearningFormat(event.target.value)) setPreferences({ format: event.target.value });
          }}>
            {learningFormatChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Pace
          <select className={select} value={preferences.pace} onChange={event => {
            if (isLearningPace(event.target.value)) setPreferences({ pace: event.target.value });
          }}>
            {learningPaceChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Depth
          <select className={select} value={preferences.depth} onChange={event => {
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
        <p className="text-xs text-muted-foreground">Your choices apply to Discovery and DW support on this device. You can change them at any time.</p>
      </fieldset>
      {error && <p role="status" className="pb-2 text-sm">{error}</p>}
    </details>
  );
}
