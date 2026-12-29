export interface CosmicConsent {
  useAstrologyInGuidance: boolean;
  useNumerologyInGuidance: boolean;
}

export const DEFAULT_COSMIC_CONSENT: CosmicConsent = {
  useAstrologyInGuidance: false,
  useNumerologyInGuidance: false,
};

/** A request may narrow account consent. Guests can only provide their own request-level preference. */
export function resolveCosmicGuidanceConsent(saved: CosmicConsent | undefined, request: unknown): CosmicConsent {
  if (!request || typeof request !== "object") return saved ?? DEFAULT_COSMIC_CONSENT;
  const requested = request as Partial<CosmicConsent>;
  return {
    useAstrologyInGuidance: requested.useAstrologyInGuidance === true && (saved?.useAstrologyInGuidance ?? true),
    useNumerologyInGuidance: requested.useNumerologyInGuidance === true && (saved?.useNumerologyInGuidance ?? true),
  };
}
