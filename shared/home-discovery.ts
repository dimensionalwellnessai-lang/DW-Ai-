import { isLearningFormat, learningFormatChoices, type LearningFormat } from "./learning-preferences";

export const discoveryCategories = [
  { id: "creativity", label: "Creativity" },
  { id: "health", label: "Health" },
  { id: "science", label: "Science" },
  { id: "culture", label: "Culture" },
  { id: "lifestyle", label: "Lifestyle" },
] as const;

export const discoveryFocusChoices = [
  { id: "balanced", label: "A little of everything" },
  { id: "creative", label: "Making things" },
  { id: "practical", label: "Everyday skills" },
  { id: "outdoors", label: "The outdoors" },
  { id: "reflective", label: "Quiet reflection" },
] as const;

export const discoveryApproachChoices = learningFormatChoices;

export type DiscoveryCategory = (typeof discoveryCategories)[number]["id"];
export type DiscoveryFocus = (typeof discoveryFocusChoices)[number]["id"];
export type DiscoveryApproach = LearningFormat;
type SelectedInterest = Exclude<DiscoveryFocus, "balanced">;
export type DiscoveryFormat = "Article" | "Video" | "Topic" | "Activity";

interface DiscoverySource {
  title: string;
  publisher: string;
  href: string;
  format: Exclude<DiscoveryFormat, "Topic" | "Activity">;
  published?: string;
}

interface DiscoveryGuide {
  id: string;
  category: DiscoveryCategory;
  title: string;
  description: string;
  interests: readonly SelectedInterest[];
  steps: readonly string[];
  format?: DiscoveryFormat;
  source?: DiscoverySource;
  next?: { href: string; label: string };
}

export const discoveryGuides: readonly DiscoveryGuide[] = [
  {
    id: "sketch-an-ordinary-object", category: "creativity", title: "Sketch an ordinary object",
    description: "Try three small drawings of one familiar object from different angles.", interests: ["creative", "reflective"],
    steps: ["Pick something nearby and draw its outline without erasing.", "Turn the object and draw only the shapes between its edges.", "Draw it once more from memory, then notice which details you kept."],
  },
  {
    id: "collect-three-colors", category: "creativity", title: "Collect three colors",
    description: "Make a color palette from things you see on a short outing or through a window.", interests: ["outdoors", "creative"],
    source: { title: "Color and Form", publisher: "The Metropolitan Museum of Art", href: "https://www.metmuseum.org/perspectives/color-drawings-and-prints", format: "Article" },
    steps: ["Choose a place to look. A window or doorway works if you want to stay inside.", "Find three colors you would put together. Keep a quick note, sketch or photo for yourself.", "Name the palette and use it for a little drawing, collage or outfit idea."],
  },
  {
    id: "make-a-tiny-collage", category: "creativity", title: "Make a tiny collage",
    description: "Turn a few scraps into one image using materials you already have.", interests: ["practical", "creative"],
    steps: ["Find three clean scraps of paper with different textures or colors.", "Arrange them on a small surface. Move one piece at a time until you like the shape.", "Keep it, give it away or take it apart. The point is making something for a few minutes."],
  },
  {
    id: "take-a-comfortable-movement-break", category: "health", title: "Take a comfortable movement break",
    description: "Choose a short, easy change of position that fits your space and ability.", interests: ["practical", "outdoors"],
    source: { title: "Walking for health", publisher: "NHS", href: "https://www.nhs.uk/live-well/exercise/walking-for-health/", format: "Article" },
    steps: ["Choose an easy option you already know feels comfortable, such as a change of seat or a short walk.", "Give yourself a few minutes without a performance target.", "Stop when you want and choose a comfortable place to settle back in."],
  },
  {
    id: "set-up-a-restful-pause", category: "health", title: "Set up a restful pause",
    description: "Make a small space where you can take a break without filling it with a task.", interests: ["reflective", "creative"],
    steps: ["Pick a comfortable spot and choose one small change, like lowering the light or closing an unused tab.", "Leave a few minutes free from tasks and reminders.", "Keep this setup if it felt inviting. Change it next time if it did not."],
  },
  {
    id: "make-a-drink-break-easy", category: "health", title: "Make a drink break easy",
    description: "Set out a familiar drink at a time when taking a break fits your day.", interests: ["practical"],
    steps: ["Pick a drink that already suits you and put it somewhere easy to reach safely.", "Step away from your current task for a moment if you can.", "Notice whether this timing worked for you before making it a regular routine."],
  },
  {
    id: "track-a-shadow", category: "science", title: "Track a shadow",
    description: "Observe how a shadow moves using a window, a small object and two notes.", interests: ["outdoors", "creative"],
    source: { title: "Changing Shadows", publisher: "NASA", href: "https://sunearthday.nasa.gov/2007/materials/changing_shadows.pdf", format: "Article" },
    steps: ["Place a small object where indirect or direct daylight makes a visible shadow.", "Mark where the shadow falls and note the time. Predict where it will be later.", "Check again when convenient. Compare your prediction with what you measured."],
  },
  {
    id: "compare-two-explanations", category: "science", title: "Compare two explanations",
    description: "Turn one everyday question into a clear check you can repeat.", interests: ["practical", "reflective"],
    source: { title: "Forming Meaningful Questions", publisher: "Library of Congress", href: "https://blogs.loc.gov/teachers/2012/03/primary-source-analysis-tool-forming-good-questions/", format: "Article", published: "2012-03-22" },
    steps: ["Write one specific question about an everyday observation.", "Write two plausible explanations and one thing each would predict.", "Choose a safe observation that could distinguish the predictions. Note what you still do not know."],
    next: { href: "/my-plan?view=learning", label: "Open your learning plan" },
  },
  {
    id: "notice-a-pattern-in-nature", category: "science", title: "Notice a pattern in nature",
    description: "Use simple observations to describe a pattern in leaves, clouds or water.", interests: ["outdoors", "reflective"],
    format: "Topic",
    steps: ["Pick something you can observe safely in person, from a window or in a picture you already have.", "Record one feature that repeats. Look for an exception.", "Describe the pattern in your own words and mark what you observed versus what you inferred."],
  },
  {
    id: "look-closely-at-one-work", category: "culture", title: "Look closely at one work",
    description: "Spend a few unhurried minutes with an artwork, building or object you already have access to.", interests: ["creative", "reflective"],
    source: { title: "Look Closer: The Art of Devotion", publisher: "National Gallery of Art", href: "https://www.nga.gov/stories/videos/look-closer-art-devotion", format: "Video", published: "2025-05-30" },
    steps: ["Choose one work and look at it before reading a label or commentary.", "Note three details you can see and one question you would ask the person who made it.", "If a label is available, read it afterward and see whether anything changed your first impression."],
  },
  {
    id: "read-a-place-through-its-signs", category: "culture", title: "Read a place through its signs",
    description: "Notice the wording, colors and symbols that give a familiar place its character.", interests: ["outdoors", "creative"],
    steps: ["Choose a familiar public place you can visit or picture clearly.", "Look at three signs and note the language, symbols or designs they use.", "Ask what each sign is for and what it might mean to a visitor seeing it for the first time."],
  },
  {
    id: "revisit-a-favorite-story", category: "culture", title: "Revisit a favorite story",
    description: "Return to a story you enjoy and notice a detail you remember differently.", interests: ["reflective", "practical"],
    source: { title: "National Book Festival 2023: Now on Demand", publisher: "Library of Congress", href: "https://blogs.loc.gov/bookmarked/2023/08/25/national-book-festival-2023-now-on-demand/", format: "Article", published: "2023-08-25" },
    steps: ["Choose a story you already have access to, whether written, spoken or filmed.", "Recall one scene before you revisit it.", "Compare what you remembered with what you find. Share your own observation if you feel like it."],
    next: { href: "/feed?tab=saved", label: "Open saved discoveries" },
  },
  {
    id: "make-tomorrow-easier", category: "lifestyle", title: "Make tomorrow a little easier",
    description: "Clear one small obstacle from something you already want to do tomorrow.", interests: ["practical", "reflective"],
    format: "Topic",
    steps: ["Pick one thing you already plan to do and name what usually gets in the way.", "Take one small preparation step, such as setting a needed item by the door.", "Stop there, or choose a time in your Calendar if that would help."],
    next: { href: "/calendar", label: "Open Calendar" },
  },
  {
    id: "send-a-simple-check-in", category: "lifestyle", title: "Send a simple check-in",
    description: "Think of someone you would like to hear from and choose an easy way to reach out yourself.", interests: ["reflective", "practical"],
    steps: ["Choose someone you know and decide what kind of contact would feel natural.", "Draft a short message around a shared memory or a genuine question.", "Read it once and decide for yourself whether to send it now, save it or leave it."],
  },
  {
    id: "plan-an-unhurried-outing", category: "lifestyle", title: "Plan an unhurried outing",
    description: "Pick one nearby place you already know how to get to and leave space to enjoy it.", interests: ["outdoors", "practical"],
    steps: ["Choose a place you can comfortably get to and decide whether you want company.", "Work out the basics you already need, like a comfortable route or what to bring.", "Choose a flexible window and leave the rest of the outing open."],
    next: { href: "/calendar", label: "Open Calendar" },
  },
];

export const discoveryInteractionType = "home-discovery";
export const discoveryResearchPath = "/feed?tab=research";
export const discoveryGuidePath = (id: string) => discoveryResearchPath + "&guide=" + encodeURIComponent(id);

export interface HomeDiscoveryItem {
  id: string;
  category: DiscoveryCategory;
  title: string;
  description: string;
  format: DiscoveryFormat;
  source: string;
  sourceDate: string | null;
  href: string;
  actionLabel: string;
  reason: string;
}

export function isDiscoveryFocus(value: unknown): value is DiscoveryFocus {
  return discoveryFocusChoices.some(choice => choice.id === value);
}

export function isDiscoveryApproach(value: unknown): value is DiscoveryApproach {
  return isLearningFormat(value);
}

export function getDiscoveryGuide(id: string | null) {
  return discoveryGuides.find(guide => guide.id === id);
}

export function recommendHomeDiscovery(focus: DiscoveryFocus, dismissed: readonly string[], approach: DiscoveryApproach = "anything"): HomeDiscoveryItem[] {
  const hiddenIds = new Set(dismissed);
  const interest = discoveryFocusChoices.find(choice => choice.id === focus);
  const preferredFormat = { anything: null, read: "Article", watch: "Video", listen: null, chat: null, try: "Activity" }[approach];
  return discoveryCategories.flatMap(category => {
    const [recommendation] = discoveryGuides
      .filter(guide => guide.category === category.id && !hiddenIds.has(guide.id))
      .map(guide => {
        const format = guide.source?.format ?? guide.format ?? "Activity";
        const topicMatch = focus !== "balanced" && guide.interests.includes(focus);
        const formatMatch = format === preferredFormat;
        return { guide, format, topicMatch, formatMatch, relevance: Number(topicMatch) * 2 + Number(formatMatch) };
      }).sort((a, b) => b.relevance - a.relevance);
    if (!recommendation) return [];
    const { guide, format, topicMatch, formatMatch } = recommendation;
    const reason = topicMatch && interest ? `You chose ${interest.label.toLowerCase()}.`
      : formatMatch ? `Matches your preferred format: ${format.toLowerCase()}.` : "From the built-in discovery guides.";
    return [{
      id: guide.id, category: category.id, title: guide.title, description: guide.description,
      format, source: guide.source?.publisher ?? "DWAI local guide",
      sourceDate: guide.source?.published ?? null, href: discoveryGuidePath(guide.id), actionLabel: "Open guide",
      reason,
    }];
  });
}

export function searchDiscoveryGuides(query: string, category?: DiscoveryCategory) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return discoveryGuides.filter(guide => {
    if (category && guide.category !== category) return false;
    const label = discoveryCategories.find(choice => choice.id === guide.category)?.label;
    const text = [guide.title, guide.description, label, ...guide.steps].join(" ").toLowerCase();
    return terms.every(term => text.includes(term));
  });
}
