import {and,eq} from "drizzle-orm";
import {reminders} from "@shared/schema";
import {db} from "../db";
import {lockLifeSettings} from "./life-timezone";
export function parseSupportReminder(message:string,now=Date.now()){
  const m=message.trim().replace(/^dw[,!]?\s+/i,"").replace(/^(?:please |can you |could you )+/i,"");
  const relative=/^remind me to (.{1,180}?) in (\d{1,4}) (minutes?|hours?)[.!?]?$/i.exec(m);
  const exact=/^remind me to (.{1,180}?) at (\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?(?:Z|[+-]\d\d:\d\d))[.!?]?$/i.exec(m);
  const title=(relative?.[1]??exact?.[1])?.trim();
  const when=relative?now+Number(relative[2])*(relative[3].toLowerCase().startsWith("hour")?3600000:60000):exact?Date.parse(exact[2]):NaN;
  if(!title||!Number.isFinite(when)||when<=now||when-now>365*86400000)return null;
  return {title,when:new Date(Math.ceil(when/60000)*60000)};
}
export async function handleSupportReminder(message:string,userId?:string,now=Date.now()){
  const parsed=parseSupportReminder(message,now);if(!parsed)return null;
  if(!userId)return {response:"Sign in to save that reminder to your Life OS. Nothing has been scheduled.",actionsTaken:[]};
  try{
    const result=await db.transaction(async tx=>{
      await lockLifeSettings(tx,userId);
      const saved=await tx.select().from(reminders).where(and(eq(reminders.userId,userId),eq(reminders.title,parsed.title),eq(reminders.status,"scheduled")));
      const same=saved.find(r=>Math.abs(r.scheduledAt.getTime()-parsed.when.getTime())<=60000);
      if(same)return {record:same,existing:true};
      const [record]=await tx.insert(reminders).values({userId,type:"custom",title:parsed.title,scheduledAt:parsed.when,status:"scheduled",body:"User-requested reminder"}).returning();
      return {record,existing:false};
    });
    return {response:(result.existing?"Already saved":"Saved")+" your custom reminder “"+result.record.title+"” for "+result.record.scheduledAt.toISOString()+". Review it in your reminder list. Delivery depends on your device, notification and quiet settings; no notification receipt is asserted.",actionsTaken:result.existing?[]:["Saved custom reminder"],reminder:{id:result.record.id,scheduledAt:result.record.scheduledAt}};
  }catch{return {response:"I could not verify that reminder was saved. Review reminders before retrying; no delivery is claimed.",actionsTaken:[]};}
}
