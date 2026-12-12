/**
 * Assessment data foundation. Logical identity is independent of import files,
 * SET and scoring shape. Physical score groups retain paper/shape safeguards.
 * Historic conflicts remain readable; mutations may not create new conflicts.
 */
export function createAssessmentFoundation({category, signature, formatSource, getMeta}) {
  const normalize = v => String(v??"").normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
  const absent = a => a.status==="absent";
  const meta = a => getMeta(a)||{};
  const eventKey = a => JSON.stringify([a.date||"",a.kind,category(a)]);
  const assessmentKey = a => JSON.stringify([eventKey(a),a.exam]);
  function sameAssessment(a,b) {
    return a.exam===b.exam&&a.kind===b.kind&&a.date===b.date&&
      (category(a)===category(b)||a.kind==="practice"&&(!meta(a).category||!meta(b).category));
  }
  function paperIdentity(a) {
    if(a.kind==="official")return {kind:"official",key:"official"};
    const spec=meta(a).sourceSpec;
    const raw=normalize(spec&&spec.type!=="note"?formatSource(spec,a.exam,a.date):spec?.note??a.source);
    if(!raw||/^(未记录|未知|试卷来源未记录|无|unknown|n\/a|[-—]+)$/.test(raw))return {kind:"unknown",key:""};
    // A filename is import provenance, not evidence of the actual paper.
    if(/\.(?:xlsx?|xlsm|csv|json)(?:\s|$)/i.test(raw))return {kind:"file",key:raw};
    return {kind:"paper",key:raw};
  }
  const paperKey = a => {const p=paperIdentity(a);return p.kind==="paper"?p.key:""};
  const provenanceKey = a => {const p=paperIdentity(a);return JSON.stringify([p.kind,p.key])};
  const paperConflict = (a,b) => {const x=paperIdentity(a),y=paperIdentity(b);return x.kind==="paper"&&y.kind==="paper"&&x.key!==y.key};
  function shape(a) {
    const [exam,kind,mode,custom=[]]=JSON.parse(signature(a));
    return {exam,kind,mode,custom:custom.filter(([,v])=>typeof v==="number")};
  }
  const shapeKey = a => absent(a)?"absent":JSON.stringify(shape(a));
  function scoringCompatible(a,b) {
    if(absent(a)||absent(b))return true;
    const x=shape(a),y=shape(b);
    if(x.exam!==y.exam||x.kind!==y.kind||x.mode!==y.mode)return false;
    const values=new Map(x.custom);
    return y.custom.every(([k,v])=>!values.has(k)||values.get(k)===v);
  }
  const importKey = a => JSON.stringify([assessmentKey(a),provenanceKey(a),shapeKey(a)]);
  function mergeValues(old,incoming,{overwrite=false}={}) {
    const result={...old};
    for(const [key,value] of Object.entries(incoming||{})){
      if(value==null||value==="")continue;
      if(!overwrite&&result[key]!=null&&result[key]!==value)throw Error("同一分项存在不同分数，请先更正原记录。");
      result[key]=value;
    }
    return result;
  }
  function reusableExam(db,a) {
    const rowsById=new Map();
    for(const row of db.attempts){if(!rowsById.has(row.examId))rowsById.set(row.examId,[]);rowsById.get(row.examId).push(row)}
    const candidates=db.exams.map(e=>({e,rows:rowsById.get(e.id)||[]})).filter(({e,rows})=>
      e.exam===a.exam&&e.kind===a.kind&&e.date===a.date&&rows.length&&
      rows.every(x=>assessmentKey(x)===assessmentKey(a)&&!paperConflict(x,a)&&scoringCompatible(x,a))&&
      new Set(rows.filter(x=>!absent(x)).map(shapeKey)).size<=1&&
      new Set(rows.map(paperKey).filter(Boolean)).size<=1);
    const selected=candidates.find(x=>x.e.id===a.examId);
    if(selected)return selected.e.id;
    const matching=candidates.filter(x=>x.rows.every(r=>provenanceKey(r)===provenanceKey(a)));
    const sameSet=matching.filter(x=>x.rows.some(r=>r.setAtExam&&r.setAtExam===a.setAtExam));
    // Without a known paper, do not automatically infer that another SET sat the same test.
    const eligible=sameSet.length?sameSet:paperKey(a)||a.kind==="official"?matching:matching.filter(x=>x.rows.every(r=>!r.setAtExam&&!a.setAtExam));
    if(eligible.length===1)return eligible[0].e.id;
    if(!eligible.length)return null;
    if(absent(a)&&new Set(eligible.flatMap(x=>x.rows.filter(r=>!absent(r)).map(shapeKey))).size>1)return null;
    const people=eligible.flatMap(x=>x.rows.map(r=>r.studentId));
    if(new Set(people).size!==people.length||(!paperKey(a)&&a.kind!=="official"))return null;
    return eligible.slice().sort((x,y)=>x.e.id.localeCompare(y.e.id))[0].e.id;
  }
  const conflictPair=(a,b)=>sameAssessment(a,b)&&!paperConflict(a,b);
  function conflicts(db) {
    const byStudent=new Map(),byExam=new Map(),issues=new Map();
    const add=(map,k,a)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(a)};
    for(const a of db.attempts){
      add(byStudent,JSON.stringify([a.studentId,a.date,a.exam,a.kind]),a);
      add(byExam,a.examId,a);
    }
    for(const group of byStudent.values())for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
      if(conflictPair(group[i],group[j])){
        const ids=[group[i].id,group[j].id].sort();
        issues.set(JSON.stringify(["student",...ids]),1);
      }
    }
    // Compare signatures, not every pair of students. Existing mixed groups
    // remain readable; a mutation cannot increase the incompatible pair count.
    for(const [id,rows] of byExam){
      const signatures=new Map();
      for(const a of rows){
        const key=JSON.stringify([assessmentKey(a),paperKey(a),shapeKey(a)]);
        const entry=signatures.get(key);if(entry)entry.n++;else signatures.set(key,{row:a,n:1});
      }
      const entries=[...signatures].sort(([a],[b])=>a.localeCompare(b));
      for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
        const [x,a]=entries[i],[y,b]=entries[j];
        if(assessmentKey(a.row)!==assessmentKey(b.row)||paperConflict(a.row,b.row)||!scoringCompatible(a.row,b.row))
          issues.set(JSON.stringify(["exam",id,x,y]),a.n*b.n);
      }
    }
    return issues;
  }
  function assertTransition(before,after) {
    const previous=conflicts(before),next=conflicts(after);
    for(const [key,n] of next)if(n>(previous.get(key)||0)){
      const [kind]=JSON.parse(key);
      throw Error(kind==="student"?"此操作会新增同场重复学生成绩，请先整理原考试或明确不同试卷。":"此操作会混用不同考试类型、试卷或计分结构，未保存。");
    }
    return after;
  }
  return {eventKey,assessmentKey,sameAssessment,paperIdentity,paperKey,provenanceKey,paperConflict,shapeKey,scoringCompatible,importKey,mergeValues,reusableExam,conflicts,assertTransition};
}
