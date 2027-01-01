import { z } from "zod";

export const supportModes = ["execute","together","teach","think","remind","accountable","listen","company","space"] as const;
export type SupportMode = typeof supportModes[number];
export const supportModeLabels: Record<SupportMode,string> = {
  execute:"Do it for me", together:"Do it with me", teach:"Teach me how to do it",
  think:"Help me figure it out", remind:"Remind me to do it", accountable:"Hold me accountable",
  listen:"Listen to me", company:"Keep me company", space:"Give me space",
};
export const supportDomains = ["general","fitness","nutrition","mental","spiritual","financial","learning","career","household","relationships","recreation","development","business","creative","schedule","transportation","grooming","community"] as const;
export type SupportDomain = typeof supportDomains[number];
const modesSchema = z.array(z.enum(supportModes)).max(9).refine(v=>new Set(v).size===v.length);
export const interactionSchema = z.object({
  active: modesSchema,
  defaults: z.record(z.enum(supportDomains),modesSchema),
  accountability: z.enum(["gentle","direct","structured"]),
  quiet: z.object({enabled:z.boolean(),until:z.string().datetime().nullable(),keepScheduleReminders:z.boolean(),keepCustomReminders:z.boolean()}).strict(),
}).strict();
export type Interaction = z.infer<typeof interactionSchema>;
export const defaultInteraction: Interaction = {active:[],defaults:{},accountability:"gentle",quiet:{enabled:false,until:null,keepScheduleReminders:false,keepCustomReminders:false}};
export function quietActive(state:Interaction|undefined,now=Date.now()){const q=state?.quiet;return !!q?.enabled&&(q.until===null||Date.parse(q.until)>now);}
export function quietAllows(state:Interaction|undefined,kind:string,now=Date.now()){
  if(!quietActive(state,now))return true;
  if(kind==="pre_task"||kind==="post_task"||kind==="transition")return state!.quiet.keepScheduleReminders;
  if(kind==="custom")return state!.quiet.keepCustomReminders;
  return false;
}
const requests: [SupportMode,RegExp][] = [
  ["space", /\b(?:give me (?:some )?space|leave me alone|(?:i (?:want|need) to|let me) (?:be (?:by myself|alone|to myself)|figure (?:it|this) out (?:by )?myself)|i need (?:a break|some (?:quiet|space)|time alone)|i (?:don't|do not) want to talk(?: about it)?|(?:don't|do not|stop) remind(?:ing)? me|quiet (?:mode|time))\b/i],
  ["listen",/\b(?:just listen|listen to me|(?:i (?:just )?(?:want|need) to|let me) vent|(?:no|without) (?:advice|solutions)|hear me out|hold space|i just (?:want|need) someone to listen)\b/i],
  ["company",/\b(?:keep me company|hang out with me|(?:let'?s|can we) (?:chat|hang out|just talk|have fun)|(?:just|casually) (?:chat|talk)|i (?:just )?want (?:some )?company|talk to me while)\b/i],
  ["teach",/\b(?:teach me|show me how|help me learn|explain (?:how|why|this|that|it)|walk me through (?:how|why)|help me practice)\b/i],
  ["together",/\b(?:do (?:this|it|that) with me|(?:cook|clean|study|work out|exercise|shop|pray|meditate|budget|create|organize|practice)(?: [^.!?;,]{1,60})? with me|(?:do it|work) together|(?:guide|walk) me through (?:this|the|my) (?:activity|session|workout|recipe)|resume (?:my|our) session)\b/i],
  ["think",/\b(?:help me (?:figure|think|work) (?:it |this |that )?(?:out|through)|brainstorm|(?:help me|let'?s) (?:compare|decide|explore|think through|evaluate)|weigh (?:the )?(?:options|tradeoffs))\b/i],
  ["remind",/\b(?:remind me|set (?:me )?a reminder|give me a heads[ -]up|notify me|don't let me forget)\b/i],
  ["accountable",/\b(?:hold me accountable|keep me (?:accountable|on track)|check (?:in|up) (?:on|with) me|help me (?:follow through|stay consistent)|review my progress)\b/i],
  ["execute",/\b(?:do (?:it|this|that) for me|take care of (?:this|that|it) for me|(?:research|organize|draft|prepare|compare|handle|complete|manage|create|schedule|find) [^.!?;,]{1,100} for me|(?:can you|please|could you) (?:research|draft|prepare|organize|handle|complete|manage|create|schedule))\b/i],
];
export type ModeDecision={modes:SupportMode[];source:"explicit"|"saved"|"default"|"unclear";quiet:"until_ready"|"today"|"resume"|null;ambiguous:boolean};
function normal(text:string){return text.toLowerCase().replace(/[‘’]/g,"'").trim().replace(/^(?:dw[, ]+|hey dw[, ]+)/,"");}
export function detectSupport(message:string, state:Interaction=defaultInteraction,domain:SupportDomain="general",now=Date.now()):ModeDecision {
  const text=normal(message);
  const active=state.active.filter(m=>m!=="space"||!state.quiet.enabled||quietActive(state,now));
  const result=(modes:SupportMode[],source:ModeDecision["source"],quiet:ModeDecision["quiet"]=null,ambiguous=false):ModeDecision=>({modes,source,quiet,ambiguous});
  if(/^(?:(?:actually|okay|ok)[, ]+)?(?:i'm ready (?:to talk|to resume|now)|resume (?:support|reminders|notifications)|turn (?:quiet mode|quiet time) off|(?:stop|end) quiet mode|back to normal)(?:[.!])?$/.test(text))
    return result([],"explicit","resume");
  // Quoted commands and hypothetical examples must not become actions.
  if(/^["']/.test(text)||/^(?:what if|suppose|imagine|for example|if i|how (?:would|should|does)|what does|when i say|he said|she said|they said|someone said)\b/.test(text))
    return result(active,"saved");
  const correction=text.split(/\b(?:actually|but instead|instead:)\b/).at(-1)!.trim();
  const hits=requests.filter(([,rx])=>rx.test(correction)).map(([mode])=>mode);
  if(hits.includes("space")){
    // A negated reminder is not a request to create one.
    const duration=/\b(?:today|until tomorrow|rest of (?:the |this )?(?:day|evening|night)|tonight)\b/.test(correction)?"today":"until_ready";
    return result(["space"],"explicit",duration);
  }
  const material=correction.replace(/\b(?:don't|do not|never|no need to)\s+(?:want you to\s+)?(?:teach me|help me|remind me|do it|give me advice|hold me accountable)\b/g,"");
  let positive=hits.filter(mode=>requests.find(([k])=>k===mode)![1].test(material));
  if(positive.includes("listen")&&/\b(?:just listen|no advice|without advice|without solutions)\b/.test(correction)&&! /\b(?:then|and then)\b/.test(correction))positive=["listen"];
  if(positive.length)return result(positive,"explicit");
  if(/\b(?:overwhelmed|too much to do|don't know where to start)\b/.test(text)&&!active.length)
    return result([],"unclear",null,true);
  if(active.length)return result(active,"saved");
  const modes=state.defaults[domain]??state.defaults.general??[];
  return result(modes,modes.length?"default":"unclear");
}
export function domainForContext(value:unknown):SupportDomain{
  if(typeof value!=="string")return "general";
  const aliases:Record<string,SupportDomain>={physical:"fitness",workout:"fitness",food:"nutrition",cooking:"nutrition",meal:"nutrition",finance:"financial",finances:"financial",education:"learning",school:"learning",study:"learning",work:"career",clean:"household",cleaning:"household",journal:"mental",spirit:"spiritual",projects:"creative",calendar:"schedule",routines:"schedule",fun:"recreation",identity:"development"};
  const k=value.toLowerCase().replace(/^\//,"");
  return (supportDomains as readonly string[]).includes(k)?k as SupportDomain:aliases[k]??"general";
}
const guidance:Record<SupportMode,string>={
  execute:"Clarify the outcome. Reuse the existing assignment/approval register; do not claim work was done without a receipt. Do not expand authority.",
  together:"Use the actual saved activity and current step. Offer guided steps; ask before replacing a saved session. A timer is not proof of completion.",
  teach:"Assess starting knowledge, teach one concept at the appropriate level, offer example and practice, check teach-back, distinguish exposure from mastery, and reduce guidance as competence grows.",
  think:"Collaborate, separate observed facts, assumptions, uncertainty and preferences, compare feasible alternatives, and leave decisions with the user.",
  remind:"Clarify what, when, timezone and resources. Use existing reminder controls and ask before creating uncertain or duplicate reminders.",
  accountable:"Honor chosen intensity; distinguish rest, changed priorities, barriers and avoidance. Review actual commitments, never shame, coerce or invent outcomes.",
  listen:"Listen and reflect feelings without diagnosing, advice, task extraction, coaching or unsolicited next steps. Ask permission before problem-solving.",
  company:"Be a transparent AI companion. Offer enjoyable casual conversation, games or silence without productivity pressure, exclusivity or dependency.",
  space:"Respect silence and independence. No guilt, prompting or unnecessary follow-up. Previously authorized background work is not changed.",
};
export function supportPrompt(decision:ModeDecision,state:Interaction){
  return ["Support preference is independent of subject-matter role. Explicit choices override inferred/default ones.",
    ...decision.modes.map(m=>supportModeLabels[m]+": "+guidance[m]),
    "Accountability style: "+state.accountability+". Never use shame. Conversation does not authorize writes or disclosure. Respect quiet availability while answering user-initiated requests.",
    decision.ambiguous?"Ask one brief question: listen, think it through, work together, or rest?":""
  ].filter(Boolean).join("\n");
}
export function passiveSupport(decision:ModeDecision){
  return decision.modes.some(m=>m==="listen"||m==="company"||m==="space")&&!decision.modes.some(m=>["execute","remind","accountable"].includes(m));
}
// Model proposals must never be treated as authorization. These narrow signals
// gate the existing legacy write tools, not approval-protected external actions.
export function permitsTool(message:string, name:string, decision:ModeDecision):boolean{
  const t=normal(message);
  if(name==="navigate_to") return /^(?:please |can you |could you )?(?:open|show me|take me to|go to)\b/.test(t)&&!passiveSupport(decision);
  if(passiveSupport(decision)||decision.ambiguous||/\b(?:don't|do not|never|without)\s+(?:save|log|record|create|add|schedule|remind|mark|update)\b/.test(t)||/^(?:what if|imagine|if |suppose|how (?:would|should|do)|teach|explain|why|help me (?:think|decide|figure|learn))\b/.test(t))return false;
  // Require a direct request, never a narrative containing an action verb.
  if(!/^(?:(?:please|can you|could you|would you)\s+)*(?:schedule|add|put|book|remind|set|notify|log|record|save|create|write|mark|update|build|prepare|generate|make)\b/.test(t))return false;
  if(name==="create_reminder")return false; // Exact reminders are handled before the model.
  const rules:Record<string,RegExp>={
    create_schedule_block:/\b(?:schedule|add|put|book)\b.+\b(?:calendar|schedule|block|appointment)\b|^(?:please |can you )?schedule\b/,
    log_mood:/\b(?:log|record|save)\b.+\b(?:mood|energy|check.in)\b/,
    create_goal:/\b(?:create|add|save|set)\b.+\bgoal\b/,
    create_habit:/\b(?:create|add|save|set)\b.+\bhabit\b/,
    create_routine:/\b(?:create|add|save|set)\b.+\broutine\b/,
    create_journal_entry:/\b(?:create|save|record|add|write)\b.+\b(?:journal|diary|reflection)\b/,
    log_habit_completion:/\b(?:log|mark|record)\b.+\b(?:habit|complete|done)\b/,
    update_goal_progress:/\b(?:update|record|log|set)\b.+\b(?:progress|goal)\b/,
    create_workout_plan:/\b(?:create|build|prepare|generate|make)\b.+\bworkout\b/,
  };
  return !!rules[name]?.test(t);
}

export function supportDomain(message:string,context:unknown):SupportDomain {
  const domain=domainForContext(context);if(domain!=="general")return domain;
  const matches: [SupportDomain,RegExp][]=[["nutrition",/\b(cook|recipe|meal|ingredients|pantry|grocery)\b/i],["fitness",/\b(workout|exercise|reps|movement)\b/i],["household",/\b(clean|cleaning|laundry|dishes|household)\b/i],["learning",/\b(study|class|lesson|homework|skill)\b/i],["financial",/\b(budget|bills|debt|finances|money)\b/i],["spiritual",/\b(pray|prayer|spiritual|meditate)\b/i],["schedule",/\b(calendar|schedule|appointment|routine)\b/i],["relationships",/\b(partner|friend|relationship|family)\b/i],["creative",/\b(content|video|art|write)\b/i]];
  const hits=matches.filter(([,p])=>p.test(message));
  return hits.length===1?hits[0][0]:"general";
}
