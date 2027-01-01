import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Miniflare } from "miniflare";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import app from "../src/index";
import {
  createSupabaseToken,
  installJwksFetchMock,
  SUPABASE_URL,
  TEST_PUBLISHABLE_KEY
} from "./helpers/supabaseToken";
let mf:Miniflare; let env:Record<string,unknown>;
const tokenCache=new Map<string,string>();
const call=(path:string,init:RequestInit={})=>app.request(path,init,env as never);
const userIds=new Map<string,string>();
async function register(email:string,communityRole:"student"|"advisor"="student"){const id=userIds.get(email)??randomUUID();userIds.set(email,id);const token=tokenCache.get(email)??createSupabaseToken({sub:id,email,user_metadata:{full_name:email.split("@")[0],community_role:communityRole}});tokenCache.set(email,token);return call("/api/v1/auth/me",{headers:{"Authorization":`Bearer ${token}`}});}
async function login(email:string){let token=tokenCache.get(email);if(!token){await register(email);token=tokenCache.get(email);}if(!token)throw new Error(`Local Supabase fixture setup failed for ${email}`);await register(email);return token;}
async function loginAsAdmin(email:string){const token=await login(email);const id=userIds.get(email);if(!id)throw new Error("Missing local user id.");await (env.DB as D1Database).prepare("UPDATE users SET role='admin' WHERE id=?").bind(id).run();return token;}
const auth=(token:string)=>({Authorization:`Bearer ${token}`});
beforeAll(async()=>{installJwksFetchMock();mf=new Miniflare({modules:true,script:"export default { fetch(){ return new Response('ok') } }",d1Databases:["DB"],r2Buckets:["FILES"]});const DB=await mf.getD1Database("DB");for(const name of ["0001_initial.sql","0002_communication.sql","0003_study_and_chat.sql","0004_supabase_auth.sql","0005_community_role_change.sql","0006_community_codes.sql","0007_study_plan_structure.sql","0008_club_rooms.sql","0009_club_experience.sql","0010_study_sessions.sql"]){const migration=await readFile(new URL(`../migrations/${name}`,import.meta.url),"utf8");for(const statement of migration.split(";").map((item)=>item.trim()).filter(Boolean))await DB.exec(`${statement};`);}await DB.exec("DELETE FROM rate_limit_attempts");env={DB,FILES:await mf.getR2Bucket("FILES"),APP_ORIGINS:"http://localhost:5173",MAX_UPLOAD_BYTES:"10485760",MAX_USER_FILES:"50",SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY:TEST_PUBLISHABLE_KEY};});
beforeEach(async()=>{const DB=env?.DB as {exec:(sql:string)=>Promise<unknown>}|undefined;if(DB)await DB.exec("DELETE FROM rate_limit_attempts");});
afterAll(async()=>{vi.unstubAllGlobals();await mf?.dispose();});
describe("INKORA Worker API with local D1/R2",()=>{
 it("health reports database and storage status and protects private routes",async()=>{const health=await call("/api/v1/health");expect(health.status).toBe(200);expect(await health.json()).toEqual({ok:true,service:"inkora-api",version:1,database:{connected:true},storage:{fileAttachments:true}});expect((await call("/api/v1/reports")).status).toBe(401);});
 it("allows authenticated cross-origin cover-image PUT preflight",async()=>{const response=await call("/api/v1/clubs/room-1/image",{method:"OPTIONS",headers:{"Origin":"http://localhost:5173","Access-Control-Request-Method":"PUT","Access-Control-Request-Headers":"authorization,content-type"}});expect(response.status).toBe(204);expect(response.headers.get("Access-Control-Allow-Methods")).toContain("PUT");});
 it("health returns a safe unavailable status when D1 cannot be queried",async()=>{const configuredEnv=env;env={...env,DB:undefined};try{const health=await call("/api/v1/health");expect(health.status).toBe(503);expect(await health.json()).toEqual({ok:false,service:"inkora-api",version:1,database:{connected:false},storage:{fileAttachments:true}});}finally{env=configuredEnv;}});
 it("keeps internal password changes disabled while Supabase sessions remain valid",async()=>{const token=await login("password@example.test");expect((await call("/api/v1/auth/password",{method:"PATCH",headers:{...auth(token),"Content-Type":"application/json"},body:JSON.stringify({currentPassword:"unused-password-value",newPassword:"unused-new-password-value"})})).status).toBe(410);expect((await call("/api/v1/auth/me",{headers:auth(token)})).status).toBe(200);});
 it("synchronizes a Supabase identity with D1",async()=>{expect((await register("student@example.test")).status).toBe(200);const token=await login("student@example.test");expect((await call("/api/v1/auth/me",{headers:auth(token)})).status).toBe(200);});
 it("creates advisor-hosted clubs, moderates speakers, and protects WebRTC signaling",async()=>{
  await register("club-student@example.test");
  const student=await login("club-student@example.test");
  const studentCreate=await call("/api/v1/clubs/create",{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({title:"Student club"})});
  expect(studentCreate.status, await studentCreate.clone().text()).toBe(403);

  await register("club-advisor@example.test","advisor");
  const advisor=await login("club-advisor@example.test");
  const created=await call("/api/v1/clubs/create",{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({title:"Study room",description:"Open audio session"})});
  expect(created.status).toBe(201);
  const createdData=(await created.json() as {data:{room:{id:string};inviteToken:string}}).data;
  expect(createdData.inviteToken).toHaveLength(72);
  expect((await call("/api/v1/clubs/live",{headers:auth(student)})).status).toBe(200);
  const deniedJoin=await call(`/api/v1/clubs/${createdData.room.id}/join`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({inviteToken:"x".repeat(72)})});
  expect(deniedJoin.status).toBe(403);
  const joined=await call(`/api/v1/clubs/${createdData.room.id}/join`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({inviteToken:createdData.inviteToken})});
  expect(joined.status).toBe(201);
  const repeatedJoin=await call(`/api/v1/clubs/${createdData.room.id}/join`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:"{}"});
  expect(repeatedJoin.status).toBe(200);
  expect((await call(`/api/v1/clubs/${createdData.room.id}/speak-request`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({requested:true})})).status).toBe(200);
  expect((await call(`/api/v1/clubs/${createdData.room.id}/participants/${userIds.get("club-student@example.test")}/speaker`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({allowed:true})})).status).toBe(404);
  expect((await call(`/api/v1/clubs/${createdData.room.id}/participants/${userIds.get("club-student@example.test")}/speaker`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({allowed:true})})).status).toBe(200);
  const room=(await (await call(`/api/v1/clubs/${createdData.room.id}`,{headers:auth(student)})).json() as {data:{self:{can_speak:number}}}).data;
  expect(room.self.can_speak).toBe(1);

  const signal=await call(`/api/v1/clubs/${createdData.room.id}/signals`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({toUserId:userIds.get("club-advisor@example.test"),type:"offer",payload:{sdp:"offer-sdp"}})});
  expect(signal.status).toBe(201);
  const inbox=await call(`/api/v1/clubs/${createdData.room.id}/signals?after=0`,{headers:auth(advisor)});
  expect((await inbox.json() as {data:{signals:{type:string;payload:{sdp:string}}[]}}).data.signals).toEqual([
   expect.objectContaining({type:"offer",payload:{sdp:"offer-sdp"}})
  ]);

  await register("club-outsider@example.test");
  const outsider=await login("club-outsider@example.test");
  expect((await call(`/api/v1/clubs/${createdData.room.id}/signals?after=0`,{headers:auth(outsider)})).status).toBe(403);
  expect((await call(`/api/v1/clubs/${createdData.room.id}/participants/${userIds.get("club-student@example.test")}`,{method:"DELETE",headers:auth(advisor)})).status).toBe(200);
  const removedRejoin=await call(`/api/v1/clubs/${createdData.room.id}/join`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:"{}"});
  expect(removedRejoin.status).toBe(403);
  expect((await call(`/api/v1/clubs/${createdData.room.id}/end`,{method:"POST",headers:auth(advisor)})).status).toBe(200);
  expect((await call(`/api/v1/clubs/${createdData.room.id}/join`,{method:"POST",headers:{...auth(outsider),"Content-Type":"application/json"},body:"{}"})).status).toBe(409);
 });
 it("supports member chat, live reactions, consent-based recordings, covers, and archived rooms",async()=>{
  await register("club-experience-advisor@example.test","advisor");
  const advisor=await login("club-experience-advisor@example.test");
  await register("club-experience-student@example.test");
  const student=await login("club-experience-student@example.test");
  const created=await call("/api/v1/clubs/create",{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({title:"Experience room",description:"Session summary"})});
  expect(created.status).toBe(201);
  const roomId=(await created.json() as {data:{room:{id:string}}}).data.room.id;
  expect((await call(`/api/v1/clubs/${roomId}/join`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:"{}"})).status).toBe(201);

  const message=await call(`/api/v1/clubs/${roomId}/chat`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({body:"سلام 👋"})});
  expect(message.status).toBe(201);
  const history=await call(`/api/v1/clubs/${roomId}/chat?after=0`,{headers:auth(advisor)});
  expect((await history.json() as {data:{messages:{body:string;sender_name:string}[]}}).data.messages).toEqual([
   expect.objectContaining({body:"سلام 👋",sender_name:"club-experience-student"})
  ]);
  expect((await call(`/api/v1/clubs/${roomId}/reactions`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({emoji:"🎉"})})).status).toBe(201);
  expect((await call(`/api/v1/clubs/${roomId}/reactions?after=0`,{headers:auth(advisor)})).status).toBe(200);
  expect((await call(`/api/v1/clubs/${roomId}/reactions`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({emoji:"🚀"})})).status).toBe(400);

  const request=await call(`/api/v1/clubs/${roomId}/recordings`,{method:"POST",headers:auth(advisor)});
  expect(request.status).toBe(201);
  const sessionId=(await request.json() as {data:{id:string;status:string}}).data.id;
  expect((await call(`/api/v1/clubs/${roomId}/join`,{method:"POST",headers:{...auth(await login("club-experience-late@example.test")),"Content-Type":"application/json"},body:"{}"})).status).toBe(409);
  const consent=await call(`/api/v1/clubs/${roomId}/recordings/${sessionId}/consent`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({accepted:true})});
  expect((await consent.json() as {data:{status:string}}).data.status).toBe("recording");
  expect((await call(`/api/v1/clubs/${roomId}/recordings`,{headers:auth(advisor)})).status).toBe(200);

  const form=new FormData();
  form.append("file",new File([new Uint8Array([137,80,78,71])],"cover.png",{type:"image/png"}));
  const uploaded=await call(`/api/v1/clubs/${roomId}/image`,{method:"PUT",headers:auth(advisor),body:form});
  expect(uploaded.status).toBe(200);
  expect((await call(`/api/v1/clubs/${roomId}/image`,{headers:auth(student)})).headers.get("Content-Type")).toBe("image/png");
  expect((await call(`/api/v1/clubs/${roomId}/recordings/${sessionId}/end`,{method:"POST",headers:auth(advisor)})).status).toBe(200);
  expect((await call(`/api/v1/clubs/${roomId}/end`,{method:"POST",headers:auth(advisor)})).status).toBe(200);
  const archived=await call("/api/v1/clubs/history",{headers:auth(student)});
  expect((await archived.json() as {data:{id:string;description:string;cover_image_type:string}[]}).data)
   .toEqual(expect.arrayContaining([expect.objectContaining({id:roomId,description:"Session summary",cover_image_type:"image/png"})]));
  expect((await (env.DB as D1Database).prepare("PRAGMA foreign_key_check").all()).results).toEqual([]);
 });
 it("connects a student to an advisor using the persistent mixed-character code",async()=>{
  await register("code-advisor@example.test","advisor");
  const advisor=await login("code-advisor@example.test");
  const advisorId=userIds.get("code-advisor@example.test");
  if(!advisorId)throw new Error("Missing advisor test user id.");
  await (env.DB as D1Database).prepare("UPDATE users SET community_code='1234567890' WHERE id=?").bind(advisorId).run();
  const advisorProfileResponse=await call("/api/v1/auth/me",{headers:auth(advisor)});
  const advisorProfile=(await advisorProfileResponse.json() as {data:{communityCode:string}}).data;
  expect(advisorProfile.communityCode).toMatch(/^[A-Z0-9]{10}$/);
  expect(advisorProfile.communityCode.match(/[A-Z]/g)).toHaveLength(4);
  expect(advisorProfile.communityCode).not.toBe("1234567890");
  const studentProfileResponse=await register("code-student@example.test");
  const studentProfile=(await studentProfileResponse.json() as {data:{communityCode:string}}).data;
  expect(studentProfile.communityCode).toMatch(/^[A-Z0-9]{10}$/);
  expect(studentProfile.communityCode.match(/[A-Z]/g)).toHaveLength(4);
  expect(studentProfile.communityCode).not.toBe(advisorProfile.communityCode);
  const student=await login("code-student@example.test");
  const persianCode=advisorProfile.communityCode.replace(/\d/g,d=>String.fromCharCode("۰".charCodeAt(0)+Number(d)));
  const request=await call("/api/v1/counselor/links",{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({advisorCode:persianCode})});
  expect(request.status).toBe(201);
  const linkId=(await request.json() as {data:{id:string;status:string}}).data.id;
  expect((await call(`/api/v1/counselor/links/${linkId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({decision:"accept"})})).status).toBe(404);
  expect((await call(`/api/v1/counselor/links/${linkId}`,{method:"PATCH",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({decision:"accept"})})).status).toBe(200);
  const links=await call("/api/v1/counselor/links",{headers:auth(student)});
  expect((await links.json() as {data:{status:string;advisor_name:string}[]}).data).toContainEqual(expect.objectContaining({status:"active",advisor_name:"code-advisor"}));
  expect((await call("/api/v1/counselor/links",{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({advisorCode:"1234567890"})})).status).toBe(400);
 });
 it("isolates reports, submits drafts, and reviews as admin",async()=>{await register("owner@example.test");await register("other@example.test");const token=await login("owner@example.test"),other=await login("other@example.test");const created=await call("/api/v1/reports",{method:"POST",headers:{...auth(token),"Content-Type":"application/json"},body:JSON.stringify({title:"Daily report",description:"Tasks"})});const id=(await created.json() as {data:{id:string}}).data.id;expect((await call(`/api/v1/reports/${id}`,{headers:auth(other)})).status).toBe(404);expect((await call(`/api/v1/reports/${id}/submit`,{method:"POST",headers:auth(token)})).status).toBe(200);expect((await call(`/api/v1/reports/${id}`,{method:"PATCH",headers:{...auth(token),"Content-Type":"application/json"},body:JSON.stringify({title:"Changed"})})).status).toBe(404);});
 it("uploads to private R2 and checks ownership",async()=>{const token=await login("owner@example.test");const created=await call("/api/v1/reports",{method:"POST",headers:{...auth(token),"Content-Type":"application/json"},body:JSON.stringify({title:"File test"})});const reportId=(await created.json() as {data:{id:string}}).data.id;const form=new FormData();form.append("file",new Blob(["private pdf content"],{type:"application/pdf"}),"proof.pdf");const uploaded=await call(`/api/v1/reports/${reportId}/attachments`,{method:"POST",headers:auth(token),body:form});expect(uploaded.status).toBe(201);const id=(await uploaded.json() as {data:{id:string}}).data.id;expect(await (await call(`/api/v1/attachments/${id}`,{headers:auth(token)})).text()).toBe("private pdf content");expect((await call(`/api/v1/attachments/${id}`,{headers:auth(await login("other@example.test"))})).status).toBe(404);});
 it("supports advisor-student tasks and reviewed morning reports",async()=>{await register("advisor@example.test","advisor");await register("pupil@example.test");const advisor=await login("advisor@example.test"),student=await login("pupil@example.test");const invite=await call("/api/v1/counselor/links",{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({studentEmail:"pupil@example.test"})});const linkId=(await invite.json() as {data:{id:string}}).data.id;expect((await call(`/api/v1/counselor/links/${linkId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({decision:"accept"})})).status).toBe(200);const task=await call(`/api/v1/counselor/links/${linkId}/tasks`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({title:"Study biology",dueDate:"2026-12-17"})});const taskId=(await task.json() as {data:{id:string}}).data.id;expect((await call(`/api/v1/counselor/tasks/${taskId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({status:"done"})})).status).toBe(200);const report=await call(`/api/v1/counselor/links/${linkId}/reports/morning`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({reportDate:"2026-12-17",payload:{subjects:["biology"],focus:"chapter 2"}})});expect(report.status).toBe(201);const reportId=(await report.json() as {data:{id:string}}).data.id;expect((await call(`/api/v1/counselor/reports/${reportId}/review`,{method:"PATCH",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({decision:"accepted",comment:"Looks good"})})).status).toBe(200);const exam=await call(`/api/v1/counselor/links/${linkId}/exams`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({title:"Biology quiz",durationSeconds:600,payload:{questions:[{id:"q1",prompt:"Cell?",correctAnswer:"A"}]}})});expect(exam.status).toBe(201);const examId=(await exam.json() as {data:{id:string}}).data.id;const studentExam=await call(`/api/v1/counselor/exams/${examId}`,{headers:auth(student)});expect(JSON.stringify(await studentExam.json())).not.toContain("correctAnswer");expect((await call(`/api/v1/counselor/exams/${examId}/start`,{method:"POST",headers:auth(student)})).status).toBe(201);expect((await call(`/api/v1/counselor/exams/${examId}/submit`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({answers:{q1:"A"}})})).status).toBe(200);expect((await call(`/api/v1/counselor/exams/${examId}/grade`,{method:"PATCH",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({score:100,feedback:"Great"})})).status).toBe(200);},15000);
 it("returns counselor tasks grouped for a student weekly table",async()=>{const advisor=await login("advisor@example.test"),student=await login("pupil@example.test");const links=(await (await call("/api/v1/counselor/links",{headers:auth(advisor)})).json() as {data:{id:string}[]});const linkId=links.data[0].id;const weekly=await call(`/api/v1/counselor/links/${linkId}/weekly?weekStart=2026-12-12`,{headers:auth(student)});expect(weekly.status).toBe(200);const body=await weekly.json() as {data:{weekStart:string;weekEnd:string;days:{date:string;tasks:{title:string}[]}[];tasks:{title:string}[]}};expect(body.data.weekStart).toBe("2026-12-12");expect(body.data.weekEnd).toBe("2026-12-18");expect(body.data.days).toHaveLength(7);expect(body.data.tasks.some((task)=>task.title==="Study biology")).toBe(true);expect((await call(`/api/v1/counselor/links/${linkId}/weekly`,{headers:auth(student)})).status).toBe(400);});
 it("supports study-plan cells and student completion",async()=>{const advisor=await login("advisor@example.test"),student=await login("pupil@example.test");const links=(await (await call("/api/v1/counselor/links",{headers:auth(advisor)})).json() as {data:{id:string}[]}).data;const linkId=links[0].id;const planResponse=await call(`/api/v1/counselor/links/${linkId}/study-plan?weekStart=2026-12-12`,{headers:auth(advisor)});expect(planResponse.status).toBe(200);const plan=(await planResponse.json() as {data:{columns:{id:string}[];rows:{id:string}[]}}).data;const locked=await call(`/api/v1/counselor/links/${linkId}/study-plan/cells`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({weekStart:"2026-12-12",columnId:plan.columns[0].id,rowId:plan.rows[0].id,title:"حل تمرین ریاضی",isTask:true,isLocked:true})});expect(locked.status).toBe(201);const lockedId=(await locked.json() as {data:{id:string}}).data.id;expect((await call(`/api/v1/counselor/study-plan/cells/${lockedId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({isCompleted:true})})).status).toBe(403);const open=await call(`/api/v1/counselor/links/${linkId}/study-plan/cells`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({weekStart:"2026-12-12",columnId:plan.columns[1].id,rowId:plan.rows[1].id,title:"خواندن زیست",isTask:true})});const openId=(await open.json() as {data:{id:string}}).data.id;expect((await call(`/api/v1/counselor/study-plan/cells/${openId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({isCompleted:true})})).status).toBe(200);});
 it("records student focus time against an unlocked weekly task",async()=>{
  const advisor=await login("advisor@example.test"),student=await login("pupil@example.test");
  const linkId=(await (await call("/api/v1/counselor/links",{headers:auth(advisor)})).json() as {data:{id:string}[]}).data[0].id;
  const weekStart="2026-12-26";
  const plan=(await (await call(`/api/v1/counselor/links/${linkId}/study-plan?weekStart=${weekStart}`,{headers:auth(student)})).json() as {data:{columns:{id:string}[];rows:{id:string}[]}}).data;
  const cellResponse=await call(`/api/v1/counselor/links/${linkId}/study-plan/cells`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({weekStart,columnId:plan.columns[0].id,rowId:plan.rows[0].id,title:"مطالعهٔ زیست",isTask:true})});
  const cellId=(await cellResponse.json() as {data:{id:string}}).data.id;
  const route=`/api/v1/counselor/links/${linkId}/study-sessions`;
  const started=await call(route,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({weekStart,cellId,mode:"countdown",plannedSeconds:3600})});
  expect(started.status).toBe(201);
  const sessionId=(await started.json() as {data:{id:string}}).data.id;
  expect((await call(route,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({weekStart,cellId,mode:"pomodoro25",plannedSeconds:1500})})).status).toBe(409);
  expect((await call(`/api/v1/counselor/links/${linkId}/study-sessions`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({weekStart,cellId,mode:"countdown",plannedSeconds:3600})})).status).toBe(404);
  const paused=await call(`/api/v1/counselor/study-sessions/${sessionId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({elapsedSeconds:125,status:"paused"})});
  expect(paused.status).toBe(200);
  const resumed=await call(`/api/v1/counselor/study-sessions/${sessionId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({elapsedSeconds:300,status:"active"})});
  expect(resumed.status).toBe(200);
  const recovered=await call(`/api/v1/counselor/links/${linkId}/study-sessions/active`,{headers:auth(student)});
  expect(recovered.status).toBe(200);
  expect((await recovered.json() as {data:{session:{status:string}}}).data.session.status).toBe("paused");
  const stopped=await call(`/api/v1/counselor/study-sessions/${sessionId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({elapsedSeconds:360,status:"completed"})});
  expect(stopped.status).toBe(200);
  const updatedPlan=(await (await call(`/api/v1/counselor/links/${linkId}/study-plan?weekStart=${weekStart}`,{headers:auth(student)})).json() as {data:{cells:{id:string;actual_study_seconds:number}[]}}).data;
  expect(updatedPlan.cells).toContainEqual(expect.objectContaining({id:cellId,actual_study_seconds:360}));
  const retry=await call(`/api/v1/counselor/study-sessions/${sessionId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({elapsedSeconds:400,status:"completed"})});
  expect(retry.status).toBe(200);
  expect((await retry.json() as {data:{elapsed_seconds:number}}).data.elapsed_seconds).toBe(360);
  expect((await call(`/api/v1/counselor/study-sessions/${sessionId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({elapsedSeconds:400,status:"stopped"})})).status).toBe(409);
 });
 it("supports linked two-way chat, files, reactions, pinning and context references",async()=>{const a=await login("advisor@example.test"),s=await login("pupil@example.test");const links=(await (await call("/api/v1/counselor/links",{headers:auth(a)})).json() as {data:{id:string;student_user_id:string}[]}).data;const made=await call("/api/v1/chat/conversations",{method:"POST",headers:{...auth(a),"Content-Type":"application/json"},body:JSON.stringify({type:"direct",participantIds:[links[0].student_user_id]})});expect(made.status).toBe(201);const id=(await made.json() as {data:{id:string}}).data.id;const message=await call(`/api/v1/chat/conversations/${id}/messages`,{method:"POST",headers:{...auth(a),"Content-Type":"application/json"},body:JSON.stringify({body:"پیام با ارجاع گزارش",contextType:"counselor-report",contextId:"report-1"})});expect(message.status).toBe(201);const messageId=(await message.json() as {data:{id:string}}).data.id;const messages=await call(`/api/v1/chat/conversations/${id}/messages`,{headers:auth(s)});expect(messages.status).toBe(200);expect((await messages.json() as {data:{context_id:string}[]}).data[0].context_id).toBe("report-1");expect((await call(`/api/v1/chat/messages/${messageId}/reactions`,{method:"POST",headers:{...auth(s),"Content-Type":"application/json"},body:JSON.stringify({reaction:"like"})})).status).toBe(200);expect((await call(`/api/v1/chat/conversations/${id}/pin`,{method:"PATCH",headers:{...auth(a),"Content-Type":"application/json"},body:JSON.stringify({messageId})})).status).toBe(200); const form=new FormData();form.append("files",new Blob(["chat attachment"],{type:"application/pdf"}),"note.pdf");const uploaded=await call(`/api/v1/chat/conversations/${id}/files`,{method:"POST",headers:auth(a),body:form});expect(uploaded.status).toBe(201);expect(links.length).toBeGreaterThan(0);});
 it("disables Bootstrap and allows only a D1-provisioned administrator",async()=>{const admin=await loginAsAdmin("admin@example.test");expect((await call("/api/v1/admin/bootstrap",{method:"POST",headers:{"Content-Type":"application/json","X-Bootstrap-Key":"unused"},body:"{}"})).status).toBe(410);expect((await call("/api/v1/admin/users",{headers:auth(admin)})).status).toBe(200);});
 it("keeps reports and text chat working without an R2 binding",async()=>{
  const configuredEnv=env;
  env={...env,FILES:undefined};
  try{
   const health=await call("/api/v1/health");
   expect(health.status).toBe(200);
   expect((await health.json() as {ok:boolean;database:{connected:boolean};storage:{fileAttachments:boolean}})).toMatchObject({ok:true,database:{connected:true},storage:{fileAttachments:false}});
   await register("without-r2-owner@example.test","advisor");
   await register("without-r2-student@example.test");
   const owner=await login("without-r2-owner@example.test"),student=await login("without-r2-student@example.test");
   const ownerMe=await call("/api/v1/auth/me",{headers:auth(owner)});
   const ownerId=(await ownerMe.json() as {data:{id:string}}).data.id;
   const created=await call("/api/v1/reports",{method:"POST",headers:{...auth(owner),"Content-Type":"application/json"},body:JSON.stringify({title:"Text-only report",description:"Still available without file storage"})});
   expect(created.status).toBe(201);
   const reportId=(await created.json() as {data:{id:string}}).data.id;
   expect((await call(`/api/v1/reports/${reportId}`,{headers:auth(owner)})).status).toBe(200);
   const upload=await call(`/api/v1/reports/${reportId}/attachments`,{method:"POST",headers:auth(owner)});
   expect(upload.status).toBe(503);
   expect((await upload.json() as {error:{code:string;message:string}}).error).toEqual({code:"FILE_STORAGE_UNAVAILABLE",message:"فضای ذخیره‌سازی آنلاین فایل‌ها هنوز فعال نشده است."});
   const DB=env.DB as D1Database;
   expect((await DB.prepare("SELECT COUNT(*) n FROM report_attachments WHERE report_id=?").bind(reportId).first<{n:number}>())?.n).toBe(0);
   expect((await call("/api/v1/attachments/not-present",{headers:auth(owner)})).status).toBe(503);
   expect((await call("/api/v1/attachments/not-present",{method:"DELETE",headers:auth(owner)})).status).toBe(503);
   expect((await call(`/api/v1/reports/${reportId}/submit`,{method:"POST",headers:auth(owner)})).status).toBe(200);
   const admin=await loginAsAdmin("admin@example.test");
   expect((await call(`/api/v1/reports/${reportId}/review`,{method:"POST",headers:{...auth(admin),"Content-Type":"application/json"},body:JSON.stringify({decision:"rejected",comment:"Please revise"})})).status).toBe(200);
   expect((await call(`/api/v1/reports/${reportId}/resubmit`,{method:"POST",headers:auth(owner)})).status).toBe(200);
   expect((await call(`/api/v1/reports/${reportId}`,{method:"PATCH",headers:{...auth(owner),"Content-Type":"application/json"},body:JSON.stringify({description:"Revised without attachments"})})).status).toBe(200);
   expect((await call(`/api/v1/reports/${reportId}/submit`,{method:"POST",headers:auth(owner)})).status).toBe(200);
   expect((await call(`/api/v1/reports/${reportId}/review`,{method:"POST",headers:{...auth(admin),"Content-Type":"application/json"},body:JSON.stringify({decision:"reviewed",comment:"Approved"})})).status).toBe(200);
   const reviewed=await call(`/api/v1/reports/${reportId}`,{headers:auth(admin)});
   expect((await reviewed.json() as {data:{status:string;comments:{body:string}[]}}).data).toMatchObject({status:"reviewed",comments:[{body:"Please revise"},{body:"Approved"}]});

   const legacyReport=await call("/api/v1/reports",{method:"POST",headers:{...auth(owner),"Content-Type":"application/json"},body:JSON.stringify({title:"Legacy attachment"})});
   const legacyReportId=(await legacyReport.json() as {data:{id:string}}).data.id;
   const legacyAttachmentId="legacy-attachment-without-r2";
   await DB.prepare("INSERT INTO report_attachments(id,report_id,user_id,storage_key,original_filename,mime_type,file_size,checksum) VALUES(?,?,?,?,?,?,?,?)").bind(legacyAttachmentId,legacyReportId,ownerId,"reports/legacy/key","legacy.pdf","application/pdf",1,"checksum").run();
   expect((await call(`/api/v1/reports/${legacyReportId}`,{method:"DELETE",headers:auth(owner)})).status).toBe(503);
   expect((await call(`/api/v1/reports/${legacyReportId}`,{headers:auth(owner)})).status).toBe(200);
   expect((await DB.prepare("SELECT COUNT(*) n FROM report_attachments WHERE id=?").bind(legacyAttachmentId).first<{n:number}>())?.n).toBe(1);

   const invitation=await call("/api/v1/counselor/links",{method:"POST",headers:{...auth(owner),"Content-Type":"application/json"},body:JSON.stringify({studentEmail:"without-r2-student@example.test"})});
   const linkId=(await invitation.json() as {data:{id:string}}).data.id;
   expect((await call(`/api/v1/counselor/links/${linkId}`,{method:"PATCH",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({decision:"accept"})})).status).toBe(200);
   const studentMe=await call("/api/v1/auth/me",{headers:auth(student)});
   const studentId=(await studentMe.json() as {data:{id:string}}).data.id;
   const conversation=await call("/api/v1/chat/conversations",{method:"POST",headers:{...auth(owner),"Content-Type":"application/json"},body:JSON.stringify({type:"direct",participantIds:[studentId]})});
   const conversationId=(await conversation.json() as {data:{id:string}}).data.id;
   const message=await call(`/api/v1/chat/conversations/${conversationId}/messages`,{method:"POST",headers:{...auth(owner),"Content-Type":"application/json"},body:JSON.stringify({body:"Text message remains available"})});
   const messageId=(await message.json() as {data:{id:string}}).data.id;
   expect(message.status).toBe(201);
   const chatUpload=await call(`/api/v1/chat/conversations/${conversationId}/files`,{method:"POST",headers:auth(owner),body:new FormData()});
   expect(chatUpload.status).toBe(503);
   expect((await chatUpload.json() as {error:{code:string}}).error.code).toBe("FILE_STORAGE_UNAVAILABLE");
   expect((await call("/api/v1/chat/files/not-present",{headers:auth(owner)})).status).toBe(503);
   const messages=await call(`/api/v1/chat/conversations/${conversationId}/messages`,{headers:auth(owner)});
   expect((await messages.json() as {data:{id:string;body:string}[]}).data).toContainEqual(expect.objectContaining({id:messageId,body:"Text message remains available"}));
   await DB.prepare("INSERT INTO chat_files(id,message_id,storage_key,filename,mime_type,size) VALUES(?,?,?,?,?,?)").bind("legacy-chat-file",messageId,"chat/legacy/key","legacy.pdf","application/pdf",1).run();
   expect((await call(`/api/v1/chat/messages/${messageId}`,{method:"DELETE",headers:auth(owner)})).status).toBe(503);
   expect((await DB.prepare("SELECT deleted_at FROM chat_messages WHERE id=?").bind(messageId).first<{deleted_at:string|null}>())?.deleted_at).toBeNull();
  }finally{
   env=configuredEnv;
  }
 },15000);
 it("validates D1 role isolation and report resubmission; legacy logout is disabled",async()=>{const owner=await login("owner@example.test"),admin=await loginAsAdmin("admin@example.test"),other=await login("other@example.test");expect((await call("/api/v1/admin/users",{headers:auth(owner)})).status).toBe(403);const created=await call("/api/v1/reports",{method:"POST",headers:{...auth(owner),"Content-Type":"application/json"},body:JSON.stringify({title:"Corrective report"})});const id=(await created.json() as {data:{id:string}}).data.id;expect((await call(`/api/v1/reports/${id}/submit`,{method:"POST",headers:auth(owner)})).status).toBe(200);expect((await call(`/api/v1/reports/${id}/review`,{method:"POST",headers:{...auth(admin),"Content-Type":"application/json"},body:JSON.stringify({decision:"rejected",comment:"Please correct"})})).status).toBe(200);expect((await call(`/api/v1/reports/${id}/resubmit`,{method:"POST",headers:auth(owner)})).status).toBe(200);expect((await call(`/api/v1/reports/${id}`,{method:"PATCH",headers:{...auth(owner),"Content-Type":"application/json"},body:JSON.stringify({description:"Corrected description"})})).status).toBe(200);expect((await call(`/api/v1/reports/${id}/submit`,{method:"POST",headers:auth(owner)})).status).toBe(200);expect((await call(`/api/v1/reports/${id}`,{headers:auth(other)})).status).toBe(404);expect((await call("/api/v1/auth/logout",{method:"POST",headers:auth(owner)})).status).toBe(410);expect((await call("/api/v1/auth/me",{headers:auth(owner)})).status).toBe(200);});
 it("manages study-plan columns, rows, moves and student move requests",async()=>{
  const advisor=await login("advisor@example.test"),student=await login("pupil@example.test");
  const linkId=(await (await call("/api/v1/counselor/links",{headers:auth(advisor)})).json() as {data:{id:string}[]}).data[0].id;
  const weekStart="2026-12-19";
  const column=await call(`/api/v1/counselor/links/${linkId}/study-plan/columns`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({weekStart,title:"مرور هفتگی"})});
  expect(column.status).toBe(201);
  const columnId=(await column.json() as {data:{id:string}}).data.id;
  const row=await call(`/api/v1/counselor/links/${linkId}/study-plan/rows`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({weekStart,title:"۲۰:۰۰ تا ۲۲:۰۰"})});
  expect(row.status).toBe(201);
  const rowId=(await row.json() as {data:{id:string}}).data.id;
  const plan=(await (await call(`/api/v1/counselor/links/${linkId}/study-plan?weekStart=${weekStart}`,{headers:auth(student)})).json() as {data:{columns:{id:string}[];rows:{id:string}[]}}).data;
  expect(plan.columns.some((item)=>item.id===columnId)).toBe(true);
  expect(plan.rows.some((item)=>item.id===rowId)).toBe(true);
  const created=await call(`/api/v1/counselor/links/${linkId}/study-plan/cells`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({weekStart,columnId:plan.columns[0].id,rowId:plan.rows[0].id,title:"تسک قابل جابه‌جایی",isTask:true})});
  const cellId=(await created.json() as {data:{id:string}}).data.id;
  const request=await call(`/api/v1/counselor/links/${linkId}/study-plan/move-requests`,{method:"POST",headers:{...auth(student),"Content-Type":"application/json"},body:JSON.stringify({weekStart,cellId,columnId:plan.columns[1].id,rowId:plan.rows[1].id,note:"اینجا بهتر است"})});
  expect(request.status).toBe(201);
  const requestId=(await request.json() as {data:{id:string}}).data.id;
  const listed=(await (await call(`/api/v1/counselor/links/${linkId}/study-plan/move-requests?weekStart=${weekStart}`,{headers:auth(advisor)})).json() as {data:{id:string;status:string}[]}).data;
  expect(listed).toContainEqual(expect.objectContaining({id:requestId,status:"pending"}));
  expect((await call(`/api/v1/counselor/study-plan/move-requests/${requestId}`,{method:"PATCH",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({decision:"approved",note:"موافقم"})})).status).toBe(200);
  const afterApprove=(await (await call(`/api/v1/counselor/links/${linkId}/study-plan?weekStart=${weekStart}`,{headers:auth(student)})).json() as {data:{cells:{id:string;column_id:string;row_id:string}[]}}).data;
  expect(afterApprove.cells).toContainEqual(expect.objectContaining({id:cellId,column_id:plan.columns[1].id,row_id:plan.rows[1].id}));
  expect((await call(`/api/v1/counselor/study-plan/cells/${cellId}/move`,{method:"POST",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({columnId:plan.columns[2].id,rowId:plan.rows[2].id})})).status).toBe(200);
  expect((await call(`/api/v1/counselor/study-plan/columns/${columnId}`,{method:"PATCH",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({title:"مرور"})})).status).toBe(200);
  expect((await call(`/api/v1/counselor/study-plan/rows/${rowId}`,{method:"PATCH",headers:{...auth(advisor),"Content-Type":"application/json"},body:JSON.stringify({title:"۲۱:۰۰ تا ۲۳:۰۰"})})).status).toBe(200);
  expect((await call(`/api/v1/counselor/study-plan/columns/${columnId}`,{method:"DELETE",headers:auth(advisor)})).status).toBe(200);
  expect((await call(`/api/v1/counselor/study-plan/rows/${rowId}`,{method:"DELETE",headers:auth(advisor)})).status).toBe(200);
 },15000);
 it("rejects all legacy public registration and login calls",async()=>{for(const path of ["/api/v1/auth/register","/api/v1/auth/login"]){const response=await call(path,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});expect(response.status).toBe(410);}});
});
