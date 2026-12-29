import { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useTutorial } from "@/contexts/tutorial-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

interface ElementRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function TutorialOverlay() {
  const { state, currentStep, nextStep, prevStep, skipTutorial } = useTutorial();
  const [targetRect, setTargetRect] = useState<ElementRect | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const highlightedElementRef = useRef<HTMLElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const retryCountRef = useRef(0);
  const pendingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearPending=()=>{if(pendingRef.current!==null){clearTimeout(pendingRef.current);pendingRef.current=null;}};
  const clearHighlight=()=>{
    if(highlightedElementRef.current){
      highlightedElementRef.current.style.removeProperty('position');
      highlightedElementRef.current.style.removeProperty('z-index');
      highlightedElementRef.current=null;
    }
  };
  
  const updateTargetPosition = useCallback(() => {
    clearPending();
    if (!currentStep) {
      setTargetRect(null);
      retryCountRef.current = 0;
      if (highlightedElementRef.current) {
        highlightedElementRef.current.style.removeProperty('position');
        highlightedElementRef.current.style.removeProperty('z-index');
        highlightedElementRef.current = null;
      }
      return;
    }

    const element = document.querySelector(`[data-testid="${currentStep.targetTestId}"]`);
    if (!element) {
      // Retry a few times to wait for menu/element to appear in DOM
      if (retryCountRef.current < 10) {
        retryCountRef.current++;
        pendingRef.current=setTimeout(() => updateTargetPosition(), 100);
        return;
      }
      setTargetRect(null);
      retryCountRef.current = 0;
      if (highlightedElementRef.current) {
        highlightedElementRef.current.style.removeProperty('position');
        highlightedElementRef.current.style.removeProperty('z-index');
        highlightedElementRef.current = null;
      }
      return;
    }
    
    // Element found, reset retry counter
    retryCountRef.current = 0;

    let parentDetails = element.closest('details');
    if (parentDetails && !parentDetails.open) {
      parentDetails.open = true;
    }

    element.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });

    pendingRef.current=setTimeout(() => {
      if (!element.isConnected) return;
      const rect = element.getBoundingClientRect();
      const padding = 8;
    
      setTargetRect({
        top: rect.top - padding,
        left: rect.left - padding,
        width: rect.width + padding * 2,
        height: rect.height + padding * 2
      });
      
      if (highlightedElementRef.current && highlightedElementRef.current !== element) {
        highlightedElementRef.current.style.removeProperty('position');
        highlightedElementRef.current.style.removeProperty('z-index');
      }
      highlightedElementRef.current = element as HTMLElement;
      const htmlElement = element as HTMLElement;
      const computedStyle = window.getComputedStyle(htmlElement);
      if (computedStyle.position === 'static') {
        htmlElement.style.position = 'relative';
      }
      htmlElement.style.zIndex = '10003';

      const isMobile = window.innerWidth < 768;
      const tooltipWidth = isMobile ? window.innerWidth - 32 : 300;
      const tooltipHeight = 180;
      const spacing = 16;

      let tooltipTop = 0;
      let tooltipLeft = 0;

      if (isMobile) {
        // On mobile, position tooltip based on where the element is
        const elementCenterY = rect.top + rect.height / 2;
        const screenMidpoint = window.innerHeight / 2;
        
        // Calculate actual tooltip height (estimate or measure)
        const actualTooltipHeight = tooltipRef.current?.offsetHeight || tooltipHeight;
        const safeBottomMargin = 100; // Account for bottom nav and safe area
        // Account for iOS safe area at top (notch) - use 120px minimum to clear header + safe area
        const safeTopMargin = 120;
        
        if (elementCenterY > screenMidpoint) {
          // Element is in bottom half - show tooltip at top, respecting safe area
          tooltipTop = safeTopMargin;
        } else {
          // Element is in top half - show tooltip above bottom nav
          tooltipTop = Math.min(
            window.innerHeight - actualTooltipHeight - safeBottomMargin,
            window.innerHeight * 0.5 // Never go below middle of screen
          );
        }
        tooltipLeft = 16;
      } else {
        const placement = currentStep.placement || "bottom";

        switch (placement) {
          case "top":
            tooltipTop = rect.top - tooltipHeight - spacing;
            tooltipLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
            break;
          case "bottom":
            tooltipTop = rect.bottom + spacing;
            tooltipLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
            break;
          case "left":
            tooltipTop = rect.top + rect.height / 2 - tooltipHeight / 2;
            tooltipLeft = rect.left - tooltipWidth - spacing;
            break;
          case "right":
            tooltipTop = rect.top + rect.height / 2 - tooltipHeight / 2;
            tooltipLeft = rect.right + spacing;
            break;
        }

        tooltipLeft = Math.max(16, Math.min(tooltipLeft, window.innerWidth - tooltipWidth - 16));
        tooltipTop = Math.max(16, Math.min(tooltipTop, window.innerHeight - tooltipHeight - 16));
      }

      setTooltipPosition({ top: tooltipTop, left: tooltipLeft });
      
      if (tooltipRef.current) {
        tooltipRef.current.focus();
      }
    }, 100);
  }, [currentStep]);

  useEffect(() => {
    if (!state.isActive) return;

    updateTargetPosition();

    const handleResize = () => updateTargetPosition();
    const handleScroll = () => updateTargetPosition();

    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleScroll, true);

    const resizeObserver = new ResizeObserver(updateTargetPosition);
    resizeObserver.observe(document.body);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll, true);
      resizeObserver.disconnect();
      clearPending();
      clearHighlight();
      retryCountRef.current=0;
    };
  }, [state.isActive, updateTargetPosition]);

  // Cleanup z-index when tutorial ends
  useEffect(() => {
    if (!state.isActive && highlightedElementRef.current) {
      highlightedElementRef.current.style.removeProperty('position');
      highlightedElementRef.current.style.removeProperty('z-index');
      highlightedElementRef.current = null;
    }
  }, [state.isActive]);

  useEffect(() => {
    if (!state.isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        skipTutorial();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        nextStep();
      } else if (e.key === "ArrowLeft") {
        prevStep();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [state.isActive, nextStep, prevStep, skipTutorial]);

  if (!state.isActive || !currentStep) {
    return null;
  }

  const isNavTutorial = state.isNavigationTutorial;
  const totalSteps = isNavTutorial 
    ? state.navigationSteps.length 
    : (state.tutorial?.steps.length || 0);
  const currentStepNum = state.currentStepIndex + 1;
  const isFirstStep = state.currentStepIndex === 0;
  const isLastStep = state.currentStepIndex === totalSteps - 1;
  
  const stepRequiresAction = currentStep.requiresAction === true;
  const actionHint = stepRequiresAction 
    ? currentStep.actionType === "open-menu" 
      ? "Tap the highlighted element to continue"
      : "Complete the action to continue"
    : null;

  const overlayContent = (
    <div 
      className="fixed inset-0 z-[10002]"
      data-testid="tutorial-overlay"
      style={{ pointerEvents: "none" }}
    >
      {/* Invisible blocker divs that capture clicks outside spotlight, but leave bottom nav accessible */}
      {/* Top section - blocks everything except bottom nav (h-14 = 56px as defined in bottom-nav.tsx) */}
      <div 
        className="absolute top-0 left-0 right-0"
        style={{ 
          height: 'calc(100% - 56px)', // Leave space for bottom nav (h-14 = 56px)
          pointerEvents: "auto" 
        }}
        onClick={(e) => {
          // Block all clicks outside the spotlight area to keep focus on tutorial
          e.preventDefault();
          e.stopPropagation();
        }}
      />
      
      <svg
        className="absolute inset-0 w-full h-full"
        style={{ pointerEvents: "none" }}
      >
        <defs>
          <mask id="spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx="8"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(0, 0, 0, 0.75)"
          mask="url(#spotlight-mask)"
          style={{ pointerEvents: "none" }}
        />
      </svg>

      {targetRect && (
        <div
          className="absolute rounded-lg ring-2 ring-primary ring-offset-2 ring-offset-transparent animate-pulse pointer-events-none"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      )}

      {/* Clickable area over the highlighted element */}
      {targetRect && (
        <div
          className="absolute cursor-pointer"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            pointerEvents: "auto",
            zIndex: 10004,
          }}
          onClick={() => {
            // Find and click the actual element
            const element = document.querySelector(`[data-testid="${currentStep?.targetTestId}"]`) as HTMLElement;
            if (element) {
              element.click();
            }
            // Advance to next step after a small delay to let element action complete
            setTimeout(() => {
              nextStep();
            }, 150);
          }}
          data-testid="tutorial-spotlight-click-area"
        />
      )}

      <Card
        ref={tooltipRef}
        tabIndex={-1}
        className="fixed shadow-xl border-primary/20 outline-none pointer-events-auto w-[calc(100%-32px)] md:w-[300px]"
        style={{
          top: tooltipPosition.top,
          left: tooltipPosition.left,
          zIndex: 10005
        }}
        data-testid="tutorial-tooltip"
        role="dialog"
        aria-modal="true"
        aria-label={`Tutorial step ${state.currentStepIndex + 1}: ${currentStep.title}`}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-2 mb-3">
            <h3 className="font-semibold text-base">{currentStep.title}</h3>
            <Button
              variant="ghost"
              size="icon"
              className="flex-shrink-0 -mt-1 -mr-2"
              onClick={skipTutorial}
              data-testid="button-skip-tutorial"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <p className="text-sm text-muted-foreground mb-3">
            {currentStep.description}
          </p>
          
          {actionHint && (
            <p className="text-xs text-primary font-medium mb-3 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              {actionHint}
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {currentStepNum} of {totalSteps}
            </span>

            <div className="flex items-center gap-1">
              {!isFirstStep && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={prevStep}
                  data-testid="button-prev-step"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>
              )}
              <Button
                size="sm"
                onClick={nextStep}
                disabled={stepRequiresAction}
                data-testid="button-next-step"
              >
                {isLastStep ? "Done" : "Next"}
                {!isLastStep && <ChevronRight className="w-4 h-4 ml-1" />}
              </Button>
            </div>
          </div>

          <div className="flex justify-center gap-1 mt-3">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <div
                key={i}
                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                  i === state.currentStepIndex
                    ? "bg-primary"
                    : "bg-muted-foreground/30"
                }`}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return createPortal(overlayContent, document.body);
}
