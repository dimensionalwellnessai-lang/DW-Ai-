import { useEffect, useState } from "react";

export function homeDaypart(date: Date) {
  const hour = date.getHours();
  if (hour < 5 || hour >= 22) return "night";
  if (hour < 12) return "morning";
  if (hour < 17) return "midday";
  return "evening";
}

export function useHomeClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const clock = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(clock);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return now;
}
