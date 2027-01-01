import { passiveSupport } from "@shared/support-modes";
import {parseSupportReminder,handleSupportReminder} from "./support-reminder";
import { resolveSupportContext,limitedSupportReply } from "./support-chat";
import {dayAdjustmentReply} from "./day-adjustment-chat";
import {handleExecutionMessage} from "./execution-chat";
import {handleTransitionMessage} from "./transition-chat";
import {handleJourneyMessage} from "./transformation-chat";
import {handleCustomPlanMessage} from "./custom-plan-chat";
import {detectSupport} from "@shared/support-modes";
import {dayCheckFromMessage} from "@shared/day-adjustment";
import {parseExecutionCommand} from "@shared/execution";
import {parseKnowledgeCommand} from "@shared/knowledge";
import {isTransitionHelp} from "@shared/transitions";
import {parseJourneyCommand} from "@shared/transformation";
import {isCustomPlanCommand} from "@shared/journey";
import {budgetApplicationReply} from "./budget-application-chat";
import type {Response} from "express";
export function isLocalChatRequest(message:unknown){
  return typeof message==="string"&&(process.env.DWAI_CHAT_LOCAL_ONLY==="1"||!!(parseExecutionCommand(message)||parseKnowledgeCommand(message)||isTransitionHelp(message)||parseJourneyCommand(message)||isCustomPlanCommand(message)||detectSupport(message).quiet||dayCheckFromMessage(message)||parseSupportReminder(message)));
}
export async function prepareChatSupport(
  message:string, userId:string|undefined, context:unknown, res:Response,
  application?: { preferences: unknown; history: unknown },
){
  const support=await resolveSupportContext(message,userId,context);
  const meta={supportModes:support.decision.modes,supportChanged:support.changed};
  if(support.changed)res.set("X-DW-Support-Changed","1");
  const dayReply=await dayAdjustmentReply(message,userId);
  if(support.reply||dayReply)return {support,meta,local:{response:[support.reply,dayReply].filter(Boolean).join(" "),actionsTaken:[]}};
  const local=await handleSupportReminder(message,userId)??await handleExecutionMessage(message,userId)??await handleTransitionMessage(message,userId)??await handleJourneyMessage(message,userId)??await handleCustomPlanMessage(message,userId);
  if(local)return {support,meta,local};
  if(process.env.DWAI_CHAT_LOCAL_ONLY==="1"){
    const discussion = !passiveSupport(support.decision) && context === "talk-it-out" && application &&
      budgetApplicationReply(message, application.preferences, application.history);
    return {support,meta,local:discussion || {
      response:limitedSupportReply(support)??"Local conversation is limited. I couldn’t work that out here. You can review your saved plan or choose a support mode. I haven’t taken any action.",
      actionsTaken:[],
    }};
  }
  return {support,meta,local:null};
}
