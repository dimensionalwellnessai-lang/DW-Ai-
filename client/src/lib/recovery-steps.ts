const stretch = [
  "Settle in a supported seat. Relax your shoulders and breathe comfortably.",
  "Slowly circle your shoulders three times in each direction. Keep the motion small.",
  "Straighten one leg gently, heel down. Pause for two easy breaths. Switch sides.",
  "Return to a comfortable position. Stop if anything hurts or feels unsteady.",
];
const rest = [
  "Sit or lie down somewhere comfortable.",
  "Release your jaw and let your shoulders soften.",
  "Breathe at your usual pace. Take a quiet minute without holding your breath.",
  "Notice what feels different. Return to movement when ready.",
];
const roll = [
  "Choose a comfortable seat and relax your shoulders.",
  "Use your palm to apply light pressure to your forearm. Avoid joints and tender spots.",
  "Try the other side if comfortable. Stop for pain, numbness or tingling.",
  "Rest your hands and check how you feel.",
];
const plans: Record<string, string[]> = {
  "Active Recovery Stretch": stretch,
  "Gentle Rest & Reset": rest,
  "Evening Wind-Down": ["Dim the lights if comfortable. Put distractions aside.", ...rest],
  "Restorative Breathwork": rest,
  "Recovery Breathwork": rest,
  "Mobility Flow": stretch,
  "Active Stretching Session": stretch,
  "Hydration & Rest Check": [
    "Take a seat. Notice thirst, fatigue and comfort.",
    "If thirsty, sip some water within any fluid guidance you follow.",
    "Rest a moment. Decide whether to pause longer.",
  ],
  "Grounding Practice": [
    "Find a comfortable position.",
    "Notice three things you can see or hear.",
    "Feel two points of contact with your seat or the floor.",
    "Choose whether to continue resting.",
  ],
  "Deep Tissue Self-Massage": roll,
  "Legs Up the Wall": [
    "Rest on your back if comfortable.",
    "Support your lower legs on a chair or cushions. Skip elevation if uncomfortable.",
    "Breathe easily. Lower your legs and roll to one side before sitting up.",
  ],
  "Cold Exposure Prep": [
    "Review any medical restrictions before considering cold exposure.",
    "Check that someone can help you and that a warm, dry space is ready.",
    "Keep this a preparation session. Skip cold exposure if you are unsure.",
  ],
  "Full Body Foam Rolling": [
    "Sit with a soft roller under one calf, away from joints.",
    "Roll gently through a small comfortable range. Avoid any painful, injured or swollen areas.",
    "Switch legs if comfortable, then rest. Stop with any discomfort.",
  ],
};
export function recoverySteps(title: string) {
  return [...(Object.prototype.hasOwnProperty.call(plans, title) ? plans[title] : [])];
}
