import { defaultInteraction, detectSupport, supportDomain, supportPrompt, quietActive, type Interaction, type ModeDecision } from "@shared/support-modes";
import { dayBounds } from "@shared/operating-cycle";
import { readSupport, updateInteraction } from "./recovery-cycle";
import { executionTimezone } from "./execution-store";
export type SupportContext={decision:ModeDecision;state:Interaction;prompt:string;reply?:string;changed:boolean;available:boolean};
export async function resolveSupportContext(message:string,userId?:string,context?:unknown,now=Date.now()):Promise<SupportContext>{
  let state=defaultInteraction,available=true;
  try{if(userId)state=(await readSupport(userId)).interaction??defaultInteraction;}catch{available=false;}
  const decision=detectSupport(message,state,supportDomain(message,context),now);
  let changed=false,reply:string|undefined;
  if(decision.source==="explicit"&&userId&&available){
    try{
      const zone=decision.quiet==="today"?await executionTimezone(userId):null;
      const next=await updateInteraction(userId,old=>{
        const quiet=decision.quiet==="resume"?{...old.quiet,enabled:false,until:null}:
          decision.quiet?{...old.quiet,enabled:true,until:zone?new Date(dayBounds(now,zone)[1]).toISOString():null}:old.quiet;
        return {...old,active:decision.modes,quiet};
      });
      state=next.interaction??state;changed=true;
    }catch{available=false;}
  }
  if(decision.quiet==="resume")reply=userId&&available?"Quiet time ended. You can choose how much support you want; existing reminder preferences still apply.":"I can talk now. I could not verify a change to saved quiet settings.";
  else if(decision.quiet)reply=userId&&available?
    "Of course. Quiet time is on"+(state.quiet.until?" until tomorrow in your saved time zone":" until you turn it off")+". I’ll respect your notification choices. Your existing commitments and previously authorized background work are unchanged.":
    "Of course. I’ll give you space. I could not verify saved quiet settings; use Support preferences to check notification controls.";
  else if(decision.ambiguous)reply="That sounds like a lot. Would you rather I listen, help you figure it out, work through one small step with you, or give you space?";
  return {decision,state,prompt:supportPrompt(decision,state),reply,changed,available};
}
export function limitedSupportReply(ctx:SupportContext,detail?:string){
  if(ctx.reply)return ctx.reply;
  const m=ctx.decision.modes;
  const at=detail?" We're at "+detail+".":"";
  if(m.includes("listen"))return "I'm here to listen."+at+" You don't need to solve anything right now. What would you like me to hear?";
  if(m.includes("company"))return "We can keep it simple and just spend a moment together."+at+" What would you enjoy talking about? I'm an AI, and open-ended conversation is limited while the conversation service is unavailable.";
  if(m.includes("teach"))return "We can go one step at a time."+at+" What do you already understand, and what part would you like explained? An unrestricted explanation needs the conversation service.";
  if(m.includes("think"))return "Let's separate what you know from what you're assuming."+at+" What is the main choice you want to work through?";
  if(m.includes("together"))return "Open Do it with DW to choose or resume your saved activity."+at+" I won't replace a saved plan without your choice.";
  if(m.includes("remind"))return "I can help prepare a reminder. What should it say, and when should it happen? No reminder has been created.";
  if(m.includes("accountable"))return "Let's choose one realistic commitment and how you want to check in. What would count as genuine progress? Rest and changing priorities are valid.";
  if(m.includes("execute"))return "Tell me the exact outcome you want. Existing DW assignments support approved local work; a proposal is not execution. No task has been completed.";
  if(quietActive(ctx.state))return "Quiet time remains active. You can talk here whenever you choose.";
  return null;
}
