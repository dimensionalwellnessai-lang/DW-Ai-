// Realtime streams short part names ("audio"), but response.done uses
// "output_audio". Keep the older gateway form behind the same checks.
type AudioResponse = {
  id?: unknown;
  status?: unknown;
  output_modalities?: unknown;
  output?: unknown;
};

export function completedAudioMessage(
  response: AudioResponse | null | undefined,
  responseId: string,
  itemId?: string
): { id: string; transcript: string } | undefined {
  if (
    !responseId.trim() ||
    !response ||
    response.id !== responseId ||
    response.status !== "completed" ||
    !Array.isArray(response.output) ||
    response.output.length !== 1
  )
    return;
  const modes = response.output_modalities;
  if (
    modes !== undefined &&
    (!Array.isArray(modes) || modes.length !== 1 || modes[0] !== "audio")
  )
    return;
  const item = response.output[0];
  if (
    typeof item?.id !== "string" ||
    !item.id.trim() ||
    (itemId !== undefined && item.id !== itemId) ||
    item.type !== "message" ||
    item.role !== "assistant" ||
    (item.status !== undefined && item.status !== "completed") ||
    !Array.isArray(item.content) ||
    item.content.length !== 1
  )
    return;
  const part = item.content[0];
  if (
    (part?.type !== "output_audio" && part?.type !== "audio") ||
    typeof part.transcript !== "string" ||
    !part.transcript.trim()
  )
    return;
  return { id: item.id, transcript: part.transcript.trim() };
}
