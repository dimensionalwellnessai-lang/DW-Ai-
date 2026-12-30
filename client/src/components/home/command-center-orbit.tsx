import { JourneyLink, useJourneyNavigation } from "@/lib/journey-navigation";
import type { ReactNode } from "react";
import { DWOrb } from "@/components/dw-orb";
import { cn } from "@/lib/utils";
import { ORBIT_MODULES as MODULES } from "@/config/navigation";

interface CommandCenterOrbitProps {
  size?: number;
  className?: string;
  shortcuts?: ReactNode;
}

/** Responsive, keyboard-accessible life navigation around DW. */
export function CommandCenterOrbit({ size = 344, className, shortcuts }: CommandCenterOrbitProps) {
  const { open: navigate } = useJourneyNavigation();
  return (
    <section className={cn("flex flex-col items-center", className)} aria-label="Your life orbit" data-testid="command-center-orbit">
      <div className="relative w-full aspect-square" style={{ maxWidth: size, background: "radial-gradient(circle, hsl(var(--primary) / .13), transparent 68%)" }}>
        <div className="absolute rounded-full border border-primary/20 inset-[13%]" aria-hidden="true" />
        <div className="absolute rounded-full border border-border/40 inset-[25%]" aria-hidden="true" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 pointer-events-none">
          <DWOrb size={116} state="idle" onTap={() => navigate("/talk")} label="Talk to D W" className="pointer-events-auto" />
          <span className="text-xs font-medium tracking-widest text-foreground" aria-hidden="true">D W</span>
        </div>
        {MODULES.map((mod, i) => {
          const angle = (i * 2 * Math.PI) / MODULES.length - Math.PI / 2;
          const Icon = mod.icon;
          return (
            <JourneyLink
              key={mod.id}
              href={mod.href}
              className="absolute flex flex-col items-center justify-center gap-1 w-[78px] min-h-12 -translate-x-1/2 -translate-y-1/2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:bg-muted/40"
              style={{ left: `${50 + 37 * Math.cos(angle)}%`, top: `${50 + 37 * Math.sin(angle)}%` }}
              data-testid={`orbit-module-${mod.id}`}
            >
              <span className={cn("flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card shadow-sm", mod.bg)}>
                <Icon className={cn("h-4 w-4", mod.color)} aria-hidden="true" />
              </span>
              <span className="text-[10px] font-medium leading-none text-foreground whitespace-nowrap">{mod.label}</span>
            </JourneyLink>
          );
        })}
      </div>
      <nav className="flex w-full max-w-sm flex-wrap items-center justify-center gap-x-2" aria-label="Shortcuts from the orbit">
        <JourneyLink href="/my-life" className="flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-primary focus-visible:ring-2 focus-visible:ring-primary" data-testid="orbit-master-plan">
          Master Life Plan
        </JourneyLink>
        {shortcuts}
      </nav>
    </section>
  );
}
