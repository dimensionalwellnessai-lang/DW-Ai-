export function requestsBodyScan(message: string): boolean {
  const command = message.trim().toLowerCase().replace(/[?.!]+$/, "").replace(/\s+/g, " ");
  return /^(?:dw[, ]+)?(?:(?:please|can (?:we|you|i)|could (?:we|you|i)|i (?:want|need) to) )?(?:(?:start|do|open|run|take|try) )?(?:(?:the|a|my) )?body[ -]scan(?: (?:with dw|with me|please))?$/.test(command);
}
