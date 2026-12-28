import { knowledgeSummaryText,type KnowledgeSummary } from "./knowledge";
import { supportCues,type SupportPreference } from "./recovery";
import { executionSummaryText,type ExecutionSummary } from "./execution";
import { collectOccurrences, isTerminal, type TransitionStatus } from "./transitions";
import { journeyView, type JourneyStatus, type JourneyView } from "./transformation";
import { agendaFor, buildOperatingCycle, dayBounds, isTaskClosed, type CycleInput } from "./operating-cycle";

export type ReviewKind = "transition" | "morning" | "attention" | "evening";
export interface ProactiveReview {
  /** Based only on last recorded app activity, not real-world behavior. */
  away?: boolean;
  execution?: ExecutionSummary;
  knowledge?: KnowledgeSummary;
  support?:Pick<SupportPreference,"cue"|"briefing">;
  recoveryAttention?:boolean;
  journey?: {position:number;total:number;away:boolean;slot?:string;problem?:string;booked?:boolean};
  transformation?: {status:JourneyStatus;completedDays:number;nextDay:number|null;title:string|null};
  calendarSource?: {capturedAt:string;verified:boolean;live:boolean};
  nextActivity?: {title:string;start:string};
  reviewedAt: string;
  dateKey: string;
  timezone: string;
  agendaCount: number;
  remainingAgendaCount: number;
  scheduledTasksToday: number;
  scheduledTasksCompleted: number;
  activeGoals: number;
  activeProjects: number;
  openTasks: number;
  overdueTasks: { id: string; title: string }[];
  overdueCount: number;
  unscheduledCount: number;
  dailyHabits: number;
  dailyHabitsLoggedToday: number;
  followupPending: boolean;
  scheduleWarnings: number;
  tomorrowAgendaCount: number;
  suggestedNext: string | null;
  /** An absence of records is not proof of missed activity. */
  hasSavedWork: boolean;
}
export interface ReviewTiming {
  accountabilityEnabled?: boolean | null;
  morningBriefingEnabled?: boolean | null;
  eveningSummaryEnabled?: boolean | null;
  morningBriefingTime?: string | null;
  eveningSummaryTime?: string | null;
  quietHoursEnabled?: boolean | null;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}
export interface ProactiveStatus {
  enabled: boolean;
  attentionEnabled: boolean;
  timezone: string | null;
  lastReviewedAt: string | null;
  lastReview: ProactiveReview | null;
  lastError: string | null;
  timing: ReviewTiming;
}
function localClock(now:number, timezone:string) {
  const fields=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now).map(p=>[p.type,p.value]));
  return {dateKey:`${fields.year}-${fields.month}-${fields.day}`,minute:Number(fields.hour)*60+Number(fields.minute)};
}
function minuteOf(time:string|null|undefined, fallback:string) {
  const input=time&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time)?time:fallback;
  const [h,m]=input.split(":").map(Number);return h*60+m;
}
export function buildProactiveReview(input:CycleInput, now:number, timezone:string, states: ReadonlyMap<string,TransitionStatus> = new Map()):ProactiveReview {
  const snapshot=buildOperatingCycle(input,now,timezone);
  const {dateKey}=localClock(now,timezone);
  const [,tomorrowStart]=dayBounds(now,timezone);
  const [,tomorrowEnd]=dayBounds(tomorrowStart+1,timezone);
  const tomorrow=agendaFor(input,tomorrowStart,tomorrowEnd,timezone);
  // An explicitly reported rest/partial/skip/completion resolves this old
  // time slot, not the underlying task or a real deadline.
  const resolvedSlots = new Set(collectOccurrences(input.tasks,input.events).items
    .filter(item => states.has(item.key) && isTerminal(states.get(item.key)!))
    .flatMap(item => item.reminderTaskId ? [item.reminderTaskId] : item.kind === "task" ? [item.sourceId] : []));
  const overdue=input.tasks.filter(task=>{
    if (isTaskClosed(task)) return false;
    const end=task.scheduledEnd ? Date.parse(task.scheduledEnd) : NaN;
    const due=task.dueDate;
    // Date-only due dates are due through the end of the user's local day.
    const pastDue=due&&/^\d{4}-\d{2}-\d{2}$/.test(due) ? due<dateKey : !!due&&Number.isFinite(Date.parse(due))&&Date.parse(due)<now;
    return (Number.isFinite(end)&&end<now&&!resolvedSlots.has(task.id))||pastDue;
  });
  const todayTasks=new Map(snapshot.agenda.filter(item=>item.taskId).map(item=>[item.taskId!,item]));
  const daily=snapshot.maintenance.filter(h=>h.frequency.toLowerCase()==="daily");
  const activeGoals=snapshot.sources.filter(source=>source.kind==="goal").length;
  const activeProjects=snapshot.sources.filter(source=>source.kind==="project"||source.kind==="life_project").length;
  const externalVerified=!input.externalCalendar?.stale&&(!input.externalCalendar||now>=Date.parse(input.externalCalendar.coverageStart)&&now<Date.parse(input.externalCalendar.coverageEnd));
  const nextActivity=snapshot.agenda.filter(i=>!i.allDay&&i.completed!==true&&Date.parse(i.start)>now&&(!i.external||externalVerified)).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))[0];
  return {
    ...(input.externalCalendar?{calendarSource:{capturedAt:input.externalCalendar.capturedAt,verified:externalVerified,live:!!input.externalCalendar.live}}:{}),
    ...(nextActivity?{nextActivity:{title:nextActivity.title,start:nextActivity.start}}:{}),
    reviewedAt:new Date(now).toISOString(),dateKey,timezone,
    agendaCount:snapshot.agenda.length,remainingAgendaCount:snapshot.agenda.filter(item=>Date.parse(item.end)>now&&item.completed!==true).length,
    scheduledTasksToday:todayTasks.size,scheduledTasksCompleted:Array.from(todayTasks.values()).filter(item=>item.completed===true).length,
    activeGoals,activeProjects,openTasks:snapshot.openTaskCount,overdueCount:overdue.length,
    overdueTasks:overdue.slice(0,5).map(task=>({id:task.id,title:task.title})),
    unscheduledCount:snapshot.unscheduledTasks.length,dailyHabits:daily.length,dailyHabitsLoggedToday:daily.filter(h=>h.loggedToday).length,
    followupPending:!!snapshot.followup,scheduleWarnings:snapshot.scheduleWarnings.length+tomorrow.uncertain.length,
    tomorrowAgendaCount:tomorrow.items.length,suggestedNext:snapshot.next?.proposal??null,
    hasSavedWork:!!(snapshot.agenda.length||tomorrow.items.length||snapshot.sources.length||snapshot.maintenance.length||snapshot.openTaskCount||snapshot.followup||snapshot.direction)
  };
}
/** Guided progress is read-only here; time and task completion never advance it. */
export function attachTransformation(review: ProactiveReview, record: {status:JourneyStatus;completedDays:number;view?:JourneyView}) {
  const view = record.view??journeyView(record.status, record.completedDays);
  review.transformation = {status:view.status,completedDays:view.completedDays,nextDay:view.lesson?.day??null,title:view.lesson?.title??null};
  if (view.status === "active") review.hasSavedWork = true;
}
export function dueReviewKinds(review:ProactiveReview, now:number, timing:ReviewTiming, attentionEnabled:boolean):ReviewKind[] {
  if (timing.accountabilityEnabled===false||!review.hasSavedWork) return [];
  const {minute}=localClock(now,review.timezone);
  if(timing.quietHoursEnabled) {
    const start=minuteOf(timing.quietHoursStart,"22:00"),end=minuteOf(timing.quietHoursEnd,"08:00");
    if(start!==end&&(start<end?minute>=start&&minute<end:minute>=start||minute<end)) return [];
  }
  const plan=review.journey;

  const lead=plan?.slot?Date.parse(plan.slot)-now:0;
  if(attentionEnabled&&!review.away&&!plan?.away&&!plan?.booked&&lead>0&&lead<=25*60000)return ["transition"];
  const morning=minuteOf(timing.morningBriefingTime,"08:00");
  const evening=minuteOf(timing.eveningSummaryTime,"21:00");
  // Catch up within a bounded same-day window. Never send yesterday's news.
  if(review.away||plan?.away)return timing.morningBriefingEnabled!==false&&minute>=morning&&minute<Math.min(morning+360,evening)?["morning"]:[];
  if(timing.eveningSummaryEnabled!==false&&minute>=evening&&minute<Math.min(1440,evening+240)) return ["evening"];
  if(timing.morningBriefingEnabled!==false&&minute>=morning&&minute<Math.min(morning+360,evening)) return ["morning"];
  if(attentionEnabled&&review.overdueCount>0&&minute>=morning+120&&minute<evening) return ["attention"];
  return [];
}
export function reviewMessage(kind:ReviewKind, review:ProactiveReview) {
  const recovery=review.recoveryAttention?" Some saved evidence needs attention; open System health.":"";
  const cue=review.support?supportCues[review.support.cue]:"Save your place and prepare before it starts.";
  const knowledge=review.knowledge?" "+knowledgeSummaryText(review.knowledge):"";
  const execution=review.execution?" "+executionSummaryText(review.execution):"";
  const prep=review.nextActivity?" Next saved activity: "+review.nextActivity.title+" at "+new Intl.DateTimeFormat("en-US",{timeZone:review.timezone,hour:"numeric",minute:"2-digit"}).format(new Date(review.nextActivity.start))+". "+cue:"";
  const calendar=review.calendarSource&&!review.calendarSource.verified?" Calendar needs refresh; the saved schedule is not verified.":"";
  const guided = review.transformation?.status === "active" ? " Becoming Me: Day "+review.transformation.nextDay+" is ready in Talk to DW; progress advances only when you record completion." : "";
  if(kind==="transition")return {title:"Time to wrap up",body:review.support?cue+" Your 15-minute practice is coming up in My Plan.":"Save your place. Your 15-minute practice is coming up in My Plan."};
  if(kind==="morning"&&(review.away||review.journey?.away)) return {title:"Resume when ready",body:"Whenever you are ready, open your life headquarters to review what is saved. No personal activity has been marked complete merely because time passed."+calendar+guided+execution+knowledge+recovery};
  if(kind==="morning"&&review.support?.briefing==="compact")return {title:"Your day is ready",body:(review.nextActivity?prep.trim():review.suggestedNext??"Choose one useful next action.")+calendar+guided+execution+knowledge+recovery};
  if(kind==="morning"&&review.journey)return {title:review.journey.away?"Resume when ready":"Your day is ready",body:review.agendaCount+" agenda items. "+review.journey.position+" of "+review.journey.total+" steps recorded complete. "+(review.journey.problem??"Open My Plan for the next custom practice.")+prep+calendar+guided+execution+knowledge+recovery};
  if(kind==="morning") return { title:"Your day is ready", body:`${review.agendaCount} saved agenda items, ${review.openTasks} open tasks, and ${review.dailyHabits} daily habits to maintain.${review.overdueCount?` ${review.overdueCount} tasks have passed their saved time or due date.`:""} Open your life headquarters to choose your next step.${prep}${calendar}${guided}${execution}${knowledge}${recovery}` };
  if(kind==="attention") return {title:"A gentle check-in from DW",body:`${review.overdueCount} tasks have passed their saved time or due date without recorded completion. Review, adjust, or leave them for later — no judgment.`};
  return {title:"Your evening review is ready",body:`${review.scheduledTasksCompleted} of ${review.scheduledTasksToday} tasks scheduled today are marked done. ${review.dailyHabitsLoggedToday} of ${review.dailyHabits} daily habits have a log today. ${review.tomorrowAgendaCount} items are on tomorrow's saved schedule. Review what to carry forward.${calendar}${execution}${knowledge}${recovery}`};
}
