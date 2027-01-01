import { useCallback, useEffect, useState } from "react";
import {
  acceptTalkHandoff, chooseTalkDraft, migrateTalkDraft, readTalkDrafts, restoreTalkDraft, writeActiveDraft,
} from "@/lib/talk-draft-storage";

export function useTalkDrafts(ownerId: string | undefined) {
  const [view, setView] = useState(() => ({ ownerId, drafts: readTalkDrafts(ownerId) }));
  const drafts = view.ownerId === ownerId ? view.drafts : readTalkDrafts(ownerId);
  useEffect(() => { setView({ ownerId, drafts: migrateTalkDraft(ownerId) }); }, [ownerId]);
  const setInput = useCallback((value: string | ((text: string) => string)) => {
    setView({ ownerId, drafts: writeActiveDraft(ownerId, value) });
  }, [ownerId]);
  const chooseDraft = useCallback((text: string) => {
    setView({ ownerId, drafts: chooseTalkDraft(ownerId, text) });
  }, [ownerId]);
  const restoreDraft = useCallback((id: string) => {
    setView({ ownerId, drafts: restoreTalkDraft(ownerId, id) });
  }, [ownerId]);
  const acceptHandoff = useCallback((id: string) => {
    setView({ ownerId, drafts: acceptTalkHandoff(ownerId, id) });
  }, [ownerId]);
  return { ...drafts, input: drafts.active?.text ?? "", setInput, chooseDraft, restoreDraft, acceptHandoff };
}
