import { z } from "zod";
import { interactionSchema,defaultInteraction } from "./support-modes";

export const recoveryLanes = ["calendar","knowledge","execution","journey","notifications"] as const;
export type RecoveryLane=typeof recoveryLanes[number];
export type LaneEvidence={state:"checked"|"not_due"|"unavailable"|"failed"|"superseded"|"skipped";detail:string};
export type RecoveryRun={startedAt:string;finishedAt?:string;state:"running"|"completed"|"partial"|"interrupted"|"stopped";lanes:Partial<Record<RecoveryLane,LaneEvidence>>};
export const supportChoices=["save_place","small_step","reset"] as const;
export const supportLabels:Record<typeof supportChoices[number],string>={save_place:"Save my place before switching",small_step:"Start with one small action",reset:"Pause and reset before starting"};
export const supportCues:Record<typeof supportChoices[number],string>={save_place:"Save your place: write one sentence about where to resume, then prepare for the next activity.",small_step:"Choose the smallest useful first action for your next activity; give yourself permission to start small.",reset:"Take a brief reset, put away the current activity, and choose the next useful action."};
export const supportPreferenceSchema=z.object({revision:z.number().int().nonnegative(),cue:z.enum(supportChoices),briefing:z.enum(["standard","compact"]),feedback:z.enum(["helpful","not_helpful","not_tried"]).nullable(),interaction:interactionSchema.optional()}).strict();
export type SupportPreference=z.infer<typeof supportPreferenceSchema>;
export const defaultSupport:SupportPreference={revision:0,cue:"save_place",briefing:"standard",feedback:null,interaction:defaultInteraction};
export type RecoveryIssue={id:string;kind:"headquarters"|"calendar"|"source"|"comparison"|"assignment"|"notification"|"dependency";severity:"attention"|"review"|"automatic";title:string;detail:string;href:string;action?:{kind:"source";id:string;revision:number}|{kind:"calendar";generation:string;revision:number}};
export type RecoveryView={checkedAt:string;currentRun:RecoveryRun|null;history:RecoveryRun[];issues:RecoveryIssue[];totalIssues:number;approvalCount:number;reviewCount:number;settings:SupportPreference;limitations:string};
export const recoveryActionSchema=z.discriminatedUnion("kind",[
  z.object({kind:z.literal("source"),id:z.string().uuid(),revision:z.number().int().positive(),confirmRead:z.literal(true)}).strict(),
  z.object({kind:z.literal("calendar"),generation:z.string().uuid(),revision:z.number().int().positive(),confirmRead:z.literal(true)}).strict()
]);
