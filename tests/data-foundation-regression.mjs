import {readFileSync} from "node:fs";
import {createAssessmentFoundation} from "../assets/assessment-foundation-20261212.mjs";
// Executes the actual shipped score/merge/import functions against synthetic data.
// No DOM, student data, network, or browser localStorage is used.
async function runRegression(bundle,createAssessmentFoundation){
 let blocked="";
 const store=new Map(),locks=[],window={localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},navigator:{locks:{request:async(k,o,fn)=>{locks.push(k);return fn(k===blocked?null:{name:k,mode:o.mode})}}}};
 let counter=0;const crypto={randomUUID:()=>`generated-${++counter}`};
 const a=new Function("createAnalysis","createAssessmentFoundation","structuredClone","window","crypto",bundle.replace(/^import[^\n]*\n/gm,"").replace('$D(document);MD(document.getElementById("root"));','')+"\nreturn {assessmentFoundation,Re,workspaceDateMergePlan,workspaceAssessmentKey,workspaceAssessmentIndex,workspaceCommitDateMerge,workspaceResumeIndexed,resumeProfile,resumeFields,ld,_f,ZE,M5,Ei,Ds,workspaceComparableKey,S5,workspaceDraftTouches,Gx,hi,Sr,xA};")(()=>({}),createAssessmentFoundation,x=>JSON.parse(JSON.stringify(x)),window,crypto);
 const students=["a","b","c","d"].map(id=>({id,name:id,grade:"Y4",className:"401",setName:id==="d"?"B1":"A2"}));
 const exam=(id,date,kind="practice")=>({id,date,exam:"Flyers",kind,source:""});
 const e1=exam("e1","2026-12-07"),e2=exam("e2","2026-11-04"),e3=exam("e3",e2.date),e4=exam("e4",e1.date);
 const p={yle_paper_parts_2024:1,y24_readingWriting_p1:8},q={yle_paper_parts_2024:1,y24_listening_p1:4},items={yle_paper_2024:1,y24_readingWriting_p1_q1:1};
 const row=(id,e,sid,scores,extra={})=>({id,examId:e.id,studentId:sid,date:e.date,exam:e.exam,kind:e.kind,source:"",scores,status:"recorded",setAtExam:"A2",gradeAtExam:"Y4",classAtExam:"401",recordMeta:{category:"midterm"},...extra});
 const make=(es,rs)=>a.Re({schemaVersion:1,workspaceId:"audit",revision:1,students,exams:es,attempts:rs});
 const results=[],check=(v,m)=>{if(!v)throw Error(m)},reject=(fn,match)=>{let err="";try{fn()}catch(e){err=e.message}check(err&&(!match||err.includes(match)),"Expected rejection: "+match+" got "+err)},run=async(name,fn)=>{try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:e.message})}};
 const normal=make([e1,e2],[row("r1",e1,"a",p),row("r2",e2,"b",q)]),key=d=>a.workspaceAssessmentKey(d.attempts[0]),merge=(d,date=e2.date)=>a.workspaceDateMergePlan(d,key(d),"A2",date),imp=(db,rows,choices={})=>{const m=a.M5(db,{action:"importAttempts",snapshotCurrent:true,rows});return a.Ei(db,m.preview,{...m.choices,...choices})};
 await run("date merge preserves scores",()=>{const m=merge(normal);check(m.database.exams.length===1&&m.database.attempts.length===2&&m.database.attempts.find(x=>x.id==="r1").scores.y24_readingWriting_p1===8&&normal.attempts[0].date===e1.date,"merge")});
 await run("cross SET duplicate rejected",()=>reject(()=>merge(make([e1,e2,e3],[row("r1",e1,"a",p),row("r2",e2,"b",q),row("r3",e3,"a",q,{setAtExam:"B1"})])),"其他 SET"));
 await run("unaffected SET preserved",()=>{const d=make([e1,e2],[row("r1",e1,"a",p),row("r2",e2,"b",q),row("r3",e1,"d",q,{setAtExam:"B1"})]);check(JSON.stringify(merge(d).database.attempts.find(x=>x.id==="r3"))===JSON.stringify(d.attempts[2]),"other SET")});
 await run("same day cleanup",()=>{const m=merge(make([e2,e3],[row("r1",e2,"a",p),row("r2",e3,"b",q)]));check(m.sameDate&&m.database.exams.length===1,"cleanup")});
 await run("complementary duplicate and timestamps",()=>{const m=merge(make([e2,e3],[row("r1",e2,"a",p,{createdAt:"2026-11-04T12:00:00Z"}),row("r2",e3,"a",q,{createdAt:"2026-11-05T12:00:00Z"})]));check(m.duplicates===1&&m.database.attempts.length===1&&m.database.attempts[0].scores.y24_readingWriting_p1===8&&m.database.attempts[0].scores.y24_listening_p1===4,"complementary")});
 await run("date-only source duplicates",()=>{const m=merge(make([e1,e4],[row("r1",e1,"a",p),row("r2",e4,"a",q)]));check(m.database.attempts.length===1&&m.database.exams.length===1,"source duplicates")});
 await run("conflicting scores blocked",()=>reject(()=>merge(make([e1,e2],[row("r1",e1,"a",p),row("r2",e2,"a",{...p,y24_readingWriting_p1:7})])),"不同分数"));
 await run("different known paper merge blocked",()=>reject(()=>merge(make([e1,e2],[row("r1",e1,"a",p,{source:"Paper A"}),row("r2",e2,"b",q,{source:"Paper B"})])),"试卷来源不同"));
 await run("mixed score mode import separated",()=>{const d=make([e2],[row("r1",e2,"a",p)]),z=imp(d,[row("r2",{...e2,id:"incoming"},"b",items)]);check(z.database?.exams.length===2&&a.workspaceAssessmentIndex(z.database.attempts).length===1,JSON.stringify(z.errors))});
 await run("unknown different filename no auto merge",()=>{const d=make([e2],[row("r1",e2,"a",p,{source:"A.xlsx"})]),z=imp(d,[row("r2",{...e2,id:"incoming"},"b",q,{source:"B.xlsx"})]);check(z.database?.exams.length===2,JSON.stringify(z.errors))});
 await run("same paper same mode reuse",()=>{const d=make([e2],[row("r1",e2,"a",p,{source:"Paper A"})]),z=imp(d,[row("r2",{...e2,id:"incoming"},"b",q,{source:"Paper A"})]);check(z.database?.exams.length===1,JSON.stringify(z.errors))});
 await run("unknown paper cross SET no auto reuse",()=>{const d=make([e2],[row("r1",e2,"a",p)]),z=imp(d,[row("r2",{...e2,id:"incoming"},"d",q,{setAtExam:"B1"})]);check(z.database?.exams.length===2,JSON.stringify(z.errors))});
 await run("different known paper overwrite blocked",()=>{const d=make([e2],[row("r1",e2,"a",p,{source:"Paper A"})]),z=imp(d,[row("r2",{...e2,id:"incoming"},"a",q,{source:"Paper B"})],{1:{action:"overwrite",studentId:"a",attemptId:"r1"}});check(!z.database&&z.errors.some(x=>x.includes("试卷不同")),JSON.stringify(z.errors))});
 await run("explicit distinct paper append allowed",()=>{const d=make([e2],[row("r1",e2,"a",p,{source:"Paper A"})]),z=imp(d,[row("r2",{...e2,id:"incoming"},"a",q,{source:"Paper B"})],{1:{action:"append",studentId:"a"}});check(z.database?.exams.length===2,JSON.stringify(z.errors))});
 await run("same paper duplicate append blocked",()=>{const d=make([e2],[row("r1",e2,"a",p)]),z=imp(d,[row("r2",{...e2,id:"incoming"},"a",q)],{1:{action:"append",studentId:"a"}});check(!z.database&&z.errors.some(x=>x.includes("重复学生")),JSON.stringify(z.errors))});
 await run("historic conflict readable",()=>{const d=make([e2,e3],[row("r1",e2,"a",p),row("r2",e3,"a",q)]),n=JSON.parse(JSON.stringify(d));n.attempts[0].scores.y24_readingWriting_p1=9;check(a.assessmentFoundation.assertTransition(d,a.Re(n)),"historic")});
 await run("central commit blocks new mixed structure",()=>{const d=make([e2],[row("r1",e2,"a",p)]),n=a.Re({...d,attempts:[...d.attempts,row("r2",e2,"b",items)]});reject(()=>a.Gx(d,a.hi(d,n,"import"),{storage:window.localStorage}),"混用")});
 await run("central commit blocks new logical duplicate",()=>{const d=make([e2],[row("r1",e2,"a",p)]),n=a.Re({...d,exams:[e2,e3],attempts:[...d.attempts,row("r2",e3,"a",q)]});reject(()=>a.Gx(d,a.hi(d,n,"import"),{storage:window.localStorage}),"重复学生")});
 await run("zero and blank preservation",()=>{const d=make([e2],[row("r1",e2,"a",p)]),deps={validate:a.Re,fields:a.resumeFields,profile:a.resumeProfile,scoreErrors:a.ld,hasScore:a._f,newId:()=>crypto.randomUUID(),encodeTemplate:a.ZE},n=a.workspaceResumeIndexed(d,d.attempts,d.attempts[0],{a:{y24_listening_p1:0,y24_readingWriting_p1:""}},deps).database;check(n.attempts[0].scores.y24_readingWriting_p1===8&&n.attempts[0].scores.y24_listening_p1===0,"zero")});
 await run("unrelated draft permits merge and backup",async()=>{store.clear();store.set("cambridge-local-v1",JSON.stringify(normal));store.set(a.Ds("audit"),JSON.stringify({version:1,workspaceId:"audit",examId:"unrelated",form:{participants:["c"],batchScores:{c:p},batchAbsent:{},batchDate:"2026-08-01",batchExam:"Flyers",batchKind:"practice",batchMeta:{category:"mock"},batchSet:"A2"},receipts:{}}));const n=await a.workspaceCommitDateMerge(normal,merge(normal));check(n.revision===2&&store.has("cambridge-assessment-merge-backup-v1:audit")&&store.has(a.Ds("audit")),"save")});
 await run("related draft blocks merge",async()=>{store.clear();store.set("cambridge-local-v1",JSON.stringify(normal));store.set(a.Ds("audit"),JSON.stringify({version:1,workspaceId:"audit",examId:"e1",form:{participants:["a"],batchScores:{a:p},batchAbsent:{}},receipts:{}}));let error="";try{await a.workspaceCommitDateMerge(normal,merge(normal))}catch(e){error=e.message}check(error.includes("本场考试"),error)});
 await run("stale data rejected",async()=>{store.clear();store.set("cambridge-local-v1",JSON.stringify({...normal,revision:2}));let error="";try{await a.workspaceCommitDateMerge(normal,merge(normal))}catch(e){error=e.message}check(error.includes("数据已变化"),error)});
 await run("legacy official source metadata date updated",()=>{const e=exam("legacy","2026-12-07","official"),meta={category:"official",sourceSpec:{version:1,type:"official"}},r=row("r1",e,"a",{listening:4},{source:a.Sr(meta.sourceSpec,e.exam,e.date),recordMeta:undefined,template:a.ZE(null,"recorded",meta)});e.source=r.source;const d=make([e],[r]),n=merge(d);check(n.database.attempts[0].recordMeta.category==="official"&&n.database.attempts[0].source.includes(e2.date),"legacy metadata")});
 await run("conflict choices safe",()=>{const old=row("r1",e2,"a",p,{source:"Paper A"}),choices=incoming=>a.xA({incoming:{attempt:incoming,manualStudentId:"a"},candidates:[{student:students[0],canOverwrite:true,existingAttempts:[old]}]});const diff=choices({...old,source:"Paper B"}),same=choices(old);check(diff.find(x=>x.value.action==="overwrite").disabled&&!diff.find(x=>x.value.action==="append").disabled&&same.find(x=>x.value.action==="append").disabled&&!same.find(x=>x.value.action==="overwrite").disabled,"options")});
 for(const key of ["cambridge-batch-progress:audit","cambridge-local-v1:write"]){
  await run("busy lock preserves existing data: "+key,async()=>{
   store.clear();const before=JSON.stringify(normal);store.set("cambridge-local-v1",before);blocked=key;
   let message="";
   try {await a.workspaceCommitDateMerge(normal,merge(normal))}catch(error){message=error.message}finally{blocked=""}
   check(message.includes("正在保存")&&store.get("cambridge-local-v1")===before&&store.size===1,"busy lock");
  });
 }
 return results;
}
const results=await runRegression(readFileSync(new URL("../assets/workspace-analysis-roster-20261125.js",import.meta.url),"utf8"),createAssessmentFoundation);
for(const r of results)console.log((r.pass?"PASS ":"FAIL ")+r.name+(r.error?": "+r.error:""));
console.log(results.filter(r=>r.pass).length+"/"+results.length+" passed");
if(results.some(r=>!r.pass))process.exitCode=1;
