import { afterEach,describe,expect,it,vi } from "vitest";
import { createHash } from "node:crypto";
import { readSelectedSource,sealKnowledgeCredential,unsealKnowledgeCredential,knowledgeProviderAvailable,hashText } from "../lib/knowledge-provider";
import { sourceSelector } from "@shared/knowledge";
const user="test-user",now=Date.parse("2027-01-01T08:00:00Z");
function enable(){vi.stubEnv("DW_KNOWLEDGE_ENABLED","true");vi.stubEnv("DW_KNOWLEDGE_ZERO_COST","true");vi.stubEnv("DW_KNOWLEDGE_KEY","ab".repeat(32));vi.stubEnv("DW_GOOGLE_CLIENT_ID","synthetic-client");vi.stubEnv("DW_GOOGLE_CLIENT_SECRET","synthetic-secret");vi.stubEnv("DW_PUBLIC_ORIGIN","https://example.test");}
const token=(scope:string)=>Response.json({access_token:"synthetic-access",scope});
afterEach(()=>vi.unstubAllEnvs());
describe("private selected-record provider adapters",()=>{
  it("requires explicit zero-cost configuration and encrypts credentials to owner and provider",async()=>{
    vi.stubEnv("DW_KNOWLEDGE_ENABLED","false");expect(knowledgeProviderAvailable("github")).toBe(false);
    const fn=vi.fn<typeof fetch>();await expect(readSelectedSource(user,{provider:"github",owner:"o",repo:"r",kind:"issue",number:1},"invalid",now,fn)).rejects.toThrow();expect(fn).not.toHaveBeenCalled();
    enable();const c=sealKnowledgeCredential(user,"github","synthetic-token");expect(c).not.toContain("synthetic-token");expect(unsealKnowledgeCredential(user,"github",c)).toBe("synthetic-token");
    expect(()=>unsealKnowledgeCredential("other","github",c)).toThrow();expect(()=>unsealKnowledgeCredential(user,"gmail",c)).toThrow();
    expect(sourceSelector.safeParse({provider:"github",owner:"o",repo:"r",kind:"file",path:"../x",ref:"main"}).success).toBe(false);
  });
  it("reads only the exact authorized Drive document with a stable version and no write endpoints",async()=>{
    enable();const meta={id:"selectedFile",name:"Master plan",mimeType:"application/vnd.google-apps.document",version:"7",modifiedTime:"2027-01-01T00:00:00Z"};
    const fn=vi.fn<typeof fetch>().mockImplementation(async(url,init)=>{const u=new URL(String(url));if(u.hostname==="oauth2.googleapis.com"){expect(init?.method).toBe("POST");return token("https://www.googleapis.com/auth/drive.readonly");}expect(u.hostname).toBe("www.googleapis.com");expect(u.pathname).toMatch(/^\/drive\/v3\/files\/selectedFile(?:\/export)?$/);expect(init?.method).toBe("GET");return u.pathname.endsWith("/export")?new Response("Study plan instructions"):Response.json(meta);});
    const sealed=sealKnowledgeCredential(user,"google_drive","refresh");
    const result=await readSelectedSource(user,{provider:"google_drive",fileId:"selectedFile"},sealed,now,fn);
    expect(result.text).toBe("Study plan instructions");expect(result.sourceVersion).toBe("7");expect(fn).toHaveBeenCalledTimes(4);expect(result.sha256).toBe(hashText(JSON.stringify([result.title,result.text])));
    const changed=vi.fn<typeof fetch>().mockResolvedValueOnce(token("https://www.googleapis.com/auth/drive.readonly")).mockResolvedValueOnce(Response.json(meta)).mockResolvedValueOnce(new Response("text")).mockResolvedValueOnce(Response.json({...meta,version:"8"}));
    await expect(readSelectedSource(user,{provider:"google_drive",fileId:"selectedFile"},sealed,now,changed)).rejects.toThrow("changed");
    const forbidden=vi.fn<typeof fetch>().mockResolvedValueOnce(token("https://www.googleapis.com/auth/gmail.readonly"));
    await expect(readSelectedSource(user,{provider:"google_drive",fileId:"selectedFile"},sealed,now,forbidden)).rejects.toThrow("permission");expect(forbidden).toHaveBeenCalledTimes(1);
  });
  it("reads one selected Gmail thread, includes inline plain text, never fetches attachments or HTML",async()=>{
    enable();const body=Buffer.from("Actual deadline on Friday").toString("base64url");
    const fn=vi.fn<typeof fetch>().mockImplementation(async(url,init)=>{
      const u=new URL(String(url));if(u.hostname==="oauth2.googleapis.com")return token("https://www.googleapis.com/auth/gmail.readonly");
      expect(u.hostname).toBe("gmail.googleapis.com");expect(u.pathname).toBe("/gmail/v1/users/me/threads/selectedThread");expect(init?.method).toBe("GET");
      return Response.json({id:"selectedThread",historyId:"9",messages:[{id:"m",threadId:"selectedThread",payload:{headers:[{name:"Subject",value:"Deadline"}],mimeType:"multipart/mixed",parts:[{mimeType:"text/plain",body:{data:body}},{mimeType:"text/html",body:{data:Buffer.from("<script>do not run</script>").toString("base64url")}},{mimeType:"text/plain",filename:"private.txt",body:{attachmentId:"private",data:Buffer.from("secret attachment").toString("base64url")}}]}}]});
    });
    const result=await readSelectedSource(user,{provider:"gmail",threadId:"selectedThread"},sealKnowledgeCredential(user,"gmail","refresh"),now,fn);
    expect(result.text).toContain("Actual deadline on Friday");expect(result.text).not.toContain("secret attachment");expect(result.text).not.toContain("<script>");expect(fn).toHaveBeenCalledTimes(2);
  });
  it("reads selected GitHub issue and verifies file bytes against git blob SHA, rejects bad identities",async()=>{
    enable();const sealed=sealKnowledgeCredential(user,"github","synthetic-token");
    const fn=vi.fn<typeof fetch>().mockImplementation(async(url,init)=>{expect(String(url)).toBe("https://api.github.com/repos/org/repo/issues/42");expect(init?.method).toBe("GET");expect(init?.redirect).toBe("error");return Response.json({number:42,title:"Fix gap",body:"Known test fails",state:"open",updated_at:"2027-01-01T00:00:00Z"});});
    const result=await readSelectedSource(user,{provider:"github",owner:"org",repo:"repo",kind:"issue",number:42},sealed,now,fn);expect(result.text).toContain("Known test fails");
    const bytes=Buffer.from("test data"),sha=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
    const file=vi.fn<typeof fetch>().mockImplementation(async(url,init)=>{expect(String(url)).toBe("https://api.github.com/repos/org/repo/contents/src/test.ts?ref=main");expect(init?.method).toBe("GET");return Response.json({type:"file",path:"src/test.ts",encoding:"base64",content:bytes.toString("base64"),sha,size:bytes.length});});
    expect((await readSelectedSource(user,{provider:"github",owner:"org",repo:"repo",kind:"file",path:"src/test.ts",ref:"main"},sealed,now,file)).text).toBe("test data");
    const bad=vi.fn<typeof fetch>().mockResolvedValue(Response.json({type:"file",path:"src/test.ts",encoding:"base64",content:bytes.toString("base64"),sha:"0".repeat(40),size:bytes.length}));
    await expect(readSelectedSource(user,{provider:"github",owner:"org",repo:"repo",kind:"file",path:"src/test.ts",ref:"main"},sealed,now,bad)).rejects.toThrow();
  });
});
