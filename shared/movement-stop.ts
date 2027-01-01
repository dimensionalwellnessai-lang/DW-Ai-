/** Only interpret these phrases inside an active, explicitly selected practice. */
export function isMovementStop(raw: string) {
  const text = raw.toLowerCase().replace(/’/g, "'").trim();
  if (
    /\b(?:doesn't|does not|don't|do not|no longer|not|no)\s+(?:feel\s+|have\s+|any\s+)?(?:pain|hurt|dizzy|bother)/.test(
      text
    )
  )
    return false;
  return /\b(?:i(?: am|'m| feel| get| have) (?:feeling |a |some |really |very |getting |in )*(?:sharp |sudden )?(?:pain|dizzy|lightheaded|faint)|(?:this|that|it|my [a-z]+(?: [a-z]+)?) (?:is |really |still |starting to )*(?:hurt(?:s|ing)?|bother(?:s|ing)?|painful)|stop,? (?:pain|dizzy)|pain in my|my chest feels tight|i can'?t breathe)\b/.test(
    text
  );
}
export function movementStopAdvice(raw: string) {
  return /chest|can'?t breathe/i.test(raw)
    ? "Stop the activity and seek emergency help now."
    : "Stop the activity. Rest somewhere safe. Don’t push through pain or dizziness. Seek medical help for severe or persistent symptoms.";
}
