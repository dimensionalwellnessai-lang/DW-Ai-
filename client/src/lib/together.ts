import { intent, type Launch } from "@shared/together";
export const togetherEvent = "dw:start-together";
export function openTogether(detail: Launch = {}) {
  const event = new CustomEvent(togetherEvent, { detail, cancelable: true });
  return !window.dispatchEvent(event);
}
export function interceptTogether(text: string) {
  const launch = intent(text);
  return launch !== null && openTogether(launch);
}
