// Read-only views over the workspace's own grade and sitting calculations.
const finite = Number.isFinite;
const byName = (a,b) => a.localeCompare(b,'zh-CN',{numeric:true});
const english = {reading:'Reading',readingWriting:'Reading & Writing',writing:'Writing',speaking:'Speaking',listening:'Listening',useOfEnglish:'Use of English'};
const eventsEN = {'起点测评':'Baseline','期中考试':'Midterm','期末考试':'Final','模拟考试':'Mock exam','正式考试':'Official exam','课堂练习':'Classwork','练习':'Practice','日期未填':'No date'};
const norm = value => String(value??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const shades = ['#30619b','#93bce2','#dcebf8','#f6f3ef','#f9d8cc','#f39f88','#b83d29'];
export function colour(value,min,max){
  if(!finite(value)||!(max>min))return {};
  const i=Math.round(Math.max(0,Math.min(1,(value-min)/(max-min)))*6);
  return {backgroundColor:shades[i],color:i===0||i===6?'#fff':'#18273c'};
}
export function createReports(React,{d,layout,grade,percent,areas,fmt,yle,comparisonSessions,detailLabel,examLevels,noKnownSitting}){
 const {createElement:h,useState,useMemo}=React;
 const div=(className,...children)=>{
   if(className!=='mr-scorehead')return h('div',{className},...children);
   const cells=children.filter(x=>x!==false&&x!=null);
   return h('div',{className,style:{gridTemplateColumns:'1.45fr repeat('+(cells.length-1)+',1fr)'}},...cells.map(x=>h('span',null,x)));
 };
 const button=(text,click,props={})=>h('button',{type:'button',onClick:click,...props},text);
 const choose=(label,items,v,set)=>h('label',{className:'mr-field'},label,h('select',{value:v,onChange:e=>set(e.target.value)},items.map(([id,name])=>h('option',{key:id,value:id},name))));
 const meta=a=>[a.setAtExam,a.classAtExam].filter(Boolean).join(' · ')||'—';
 const title=(a,en)=>en?detailLabel(a).replace(/起点测评|期中考试|期末考试|模拟考试|正式考试|课堂练习|练习|日期未填/g,k=>eventsEN[k]):detailLabel(a);
 const skillValue=(a,s)=>a.kind==='official'?(yle(a.exam)?s.shields:s.scale):s.percent;
 function Sheet({item,en,note}){
   const {a,s,g}=item, t=(cn,eng)=>en?eng:cn;
   const official=a.kind==='official',young=yle(a.exam),absent=a.status==='absent';
   const unit=young?t('盾牌','Shields'):'Scale';
   const skills=g?.skills||[], total=young?(skills.length===3&&skills.every(x=>finite(x.shields))?skills.reduce((sum,x)=>sum+x.shields,0)+' / 15':null):g?.overall;
   const sections=!absent&&g?layout(a).map(x=>({...x,points:x.parts.map(m=>[m.part,percent(a,m)])})).filter(x=>x.points.some(([,n])=>finite(n))):[];
   return h('article',{className:'mr-sheet',lang:en?'en':'zh-CN'},
     div('mr-kicker','CAMBRIDGE PROGRESS',h('span',null,t('个人成绩报告','Student report'))),
     div('mr-top',div('',h('h2',null,s.name),h('p',null,meta(a))),
       finite(total)||typeof total==='string'?div('mr-total',h('small',null,official?unit:t('预估 Scale','Estimated Scale')),h('strong',null,total)):null),
     div('mr-sub',h('strong',null,d.defs[a.exam].label),title(a,en)),
     absent||!g?h('p',{role:'status'},absent?t('本场缺考','Absent'):t('暂时无法计算，请核对原始记录。','Please check the source record.')):
     h(React.Fragment,null,
       div('mr-scorehead',t('科目','Skill'),official?unit:t('原始分','Raw score'),!official&&t('得分率','Score'),!official&&a.kind==='practice'?t('预估 ','Est. ')+unit:null),
       skills.map(skill=>{
         const n=skillValue(a,skill),raw=finite(skill.raw)&&skill.max>0?fmt(skill.raw)+' / '+skill.max:'—';
         const estimate=young?skill.estimatedShields:skill.scale;
         const lo=official?d.ranges[a.exam].min:0,hi=official?d.ranges[a.exam].max:100;
         return h('section',{key:skill.id,className:'mr-skill'},
           div('mr-scorehead',h('b',null,(en?english:areas)[skill.id]||skill.label),
             official?fmt(n)+(young&&finite(n)?' / 5':''):raw,
             !official&&(finite(n)?fmt(n)+'%':'—'),
             !official&&a.kind==='practice'?(finite(estimate)?'≈ '+fmt(estimate)+(young?' / 5':''):'—'):null),
           finite(n)&&(young&&official?h('div',{className:'mr-shields','aria-hidden':true},[1,2,3,4,5].map(i=>h('i',{key:i,className:i<=n?'filled':''}))):
             div('mr-meter',h('i',{style:{width:Math.min(100,Math.max(0,(n-lo)/(hi-lo)*100))+'%'}}))));
       }),
       official&&!young&&h('small',null,'Scale  '+d.ranges[a.exam].min+' – '+d.ranges[a.exam].max),
       sections.map(x=>h('section',{className:'mr-parts',key:x.id},h('b',null,(en?english:areas)[x.id]),x.points.map(([i,n])=>h('span',{key:i},'P'+i+' ',h('strong',null,finite(n)?fmt(n)+'%':'—'))))),
       h('p',{className:'mr-note'},t('— 表示未录入或无法换算。','— Missing or unavailable.')+(a.kind==='practice'?t(' ≈ 为校内估算。',' ≈ School estimate.'):''))
     ),
     note&&h('section',{className:'mr-comment'},h('b',null,t('教师评语','Teacher comments')),h('p',null,note)),
     h('footer',null,t('校内教学报告，仅供学习参考。','For school use. This is not an official Cambridge certificate.'))
   );
 }
 function Explorer({rows,mode,setMode,onDetail,en,setEn}){
   const [query,search]=useState(''),[picked,pick]=useState(''),[area,selectArea]=useState(''),[weak,filter]=useState(''),[cut,setCut]=useState(60),[notes,setNotes]=useState({});
   const sample=(rows.find(x=>x.g)||rows[0]).a, official=sample.kind==='official',young=yle(sample.exam);
   const sections=layout(sample), section=sections.find(x=>x.id===area);
   const cols=section?section.parts.map(m=>({id:m.id,label:'P'+m.part,hint:m.label,get:x=>percent(x.a,m)})):
     (rows.find(x=>x.g)?.g.skills||[]).map(s=>({id:s.id,label:areas[s.id]||s.label,get:x=>{const v=x.g?.skills.find(y=>y.id===s.id);return v?skillValue(x.a,v):null}}));
   const active=cols.find(c=>c.id===weak);
   const shown=rows.filter(x=>x.index.includes(norm(query))&&(!active||(finite(active.get(x))&&active.get(x)<cut)));
   const item=shown.find(x=>x.a.id===picked)||shown[0];
   const range=official?d.ranges[sample.exam]:{min:0,max:100};
   const unit=official?(young?'盾牌':'Scale'):'%';
   const heat=mode==='heat';
   const back=()=>{filter('');search('')};
   const tag=(text,label)=>h('span',{title:label},text);
   return div('mr-body',
    div('mr-tools',
      h('label',{className:'mr-field mr-search'},'查找学生',h('input',{type:'search',placeholder:'姓名、常用名、学号或班级',value:query,onChange:e=>search(e.target.value)})),
      heat&&sections.length>0&&choose('查看内容',[['','各科得分'],...sections.map(x=>[x.id,x.label+' Part'])],area,v=>{selectArea(v);filter('')}),
      heat&&!official&&cols.length>0&&choose('练习名单',[['','全部学生'],...cols.map(c=>[c.id,c.label+' 低于提醒线'])],weak,filter),
      heat&&!official&&active&&choose('提醒线',[40,50,60,70,80,90].map(n=>[n,n+'%']),cut,v=>setCut(+v)),
      !heat&&button(en?'中文报告':'English',()=>setEn(!en)),
      !heat&&button('打印 / 存为 PDF',()=>window.print(),{className:'mr-primary',disabled:!item})),
    div('mr-count',h('span',{role:'status'},'显示 '+shown.length+' / '+rows.length+' 人'),
      active&&h('strong',null,(section?section.label+' ':'')+active.label+' < '+cut+'%'),
      (query||active)&&button('清除筛选',back)),
    !item?h('p',{role:'status'},'没有符合条件的学生。'):
    heat?div('mr-heat',
      div('mr-key',range.min+unit,h('i'),range.max+unit,h('span',null,'蓝色较低，红色较高。— 表示无可用分数。点击姓名看报告。')),
      div('mr-scroll',h('table',{'aria-label':'学生成绩热力图'},
        h('thead',null,h('tr',null,h('th',null,'学生'),h('th',null,'SET · 班级'),...cols.map(c=>h('th',{key:c.id},tag(c.label,c.hint))))),
        h('tbody',null,shown.map(x=>h('tr',{key:x.a.id},h('th',{scope:'row'},button(x.s.name,()=>{pick(x.a.id);setMode('report')}),x.s.externalStudentId&&h('small',null,' · '+x.s.externalStudentId)),h('td',null,meta(x.a)),
           !x.g?h('td',{colSpan:Math.max(1,cols.length)},x.a.status==='absent'?'缺考':'请核对'):
           cols.map(c=>{const n=c.get(x);return h('td',{key:c.id,style:colour(n,range.min,range.max)},finite(n)?fmt(n)+(official?'':'%'):'—')}))))))):
    div('mr-split',
      div('mr-roster',...shown.map(x=>button(div('',h('strong',null,x.s.name),h('small',null,[meta(x.a),x.s.externalStudentId,x.a.status==='absent'?'缺考':''].filter(Boolean).join(' · '))),()=>pick(x.a.id),{key:x.a.id,'aria-pressed':item===x}))),
      div('mr-preview',h(Sheet,{item,en,note:notes[item.a.id]}),
        div('mr-actions',button('查看成绩明细',()=>onDetail(item.a)),button('上一位',()=>pick(shown[shown.indexOf(item)-1].a.id),{disabled:item===shown[0]}),button('下一位',()=>pick(shown[shown.indexOf(item)+1].a.id),{disabled:item===shown.at(-1)})),
        h('label',{className:'mr-field'},'教师评语（可选，仅本次预览，更换考试、分组或离开页面会清空）',h('textarea',{rows:2,maxLength:400,value:notes[item.a.id]||'',onChange:e=>setNotes({...notes,[item.a.id]:e.target.value})}))))
   );
 }
 return function Reports({students,attempts,mode,setMode,onDetail,initial}){
   const [event,setEvent]=useState(initial?.event||''),[exam,setExam]=useState(initial?.exam||''),[paper,setPaper]=useState(initial?.paper||''),[group,setGroup]=useState(initial?.group||''),[en,setEn]=useState(false);
   const roster=useMemo(()=>new Map(students.map(s=>[s.id,s])),[students]);
   const events=useMemo(()=>{
     const map=new Map();
     for(const a of attempts.filter(a=>roster.has(a.studentId)&&d.defs[a.exam]).sort((a,b)=>String(b.date).localeCompare(String(a.date)))){
       const id=d.eventKey(a);
       if(!map.has(id))map.set(id,[]);
       map.get(id).push(a);
     }
     return map;
   },[attempts,roster]);
   const key=events.has(event)?event:events.keys().next().value;
   const all=events.get(key)||[],levels=examLevels.filter(k=>all.some(a=>a.exam===k));
   const level=levels.includes(exam)?exam:levels[0];
   const {sessions,unassigned}=useMemo(()=>comparisonSessions(all.filter(a=>a.exam===level),a=>noKnownSitting(a)?'legacy:'+a.id:d.comparableKey(a),d.structure),[all,level]);
   const id=sessions.has(paper)?paper:sessions.keys().next().value;
   const entries=sessions.get(id)||[];
   const groups=[...new Set(entries.flatMap(a=>['s'+(a.setAtExam||''),'c'+(a.classAtExam||'')]))].sort(byName);
   const scope=groups.includes(group)?group:'';
   const rows=useMemo(()=>entries.filter(a=>!scope||scope===(scope[0]==='s'?'s'+(a.setAtExam||''):'c'+(a.classAtExam||''))).map(a=>{
     const s=roster.get(a.studentId);
     return {a,s,g:grade(a),index:[s.name,s.preferredName,s.externalStudentId,a.classAtExam,a.setAtExam].map(norm).join('|')};
   }).sort((x,y)=>byName(meta(x.a),meta(y.a))||byName(x.s.name,y.s.name)),[entries,scope,roster]);
   const duplicate=new Set(rows.map(x=>x.a.studentId)).size!==rows.length;
   const paperLabel=(list,i)=>{
     const a=list[0],profile=JSON.parse(d.structure(a))[2];
     const label={parts2024:'按 Part',items2024:'逐题',legacyV7:'旧版',totals:'科目总分',criteria:'评分维度',tasks:'写作总分','combined-reading-writing':'读写合并','legacy-separate-reading-writing':'读写分列'}[profile];
     const source=String(a.source||'').trim();
     return [i+1,label,/\.(?:xlsx?|xlsm|csv|json)(?:\s|$)/i.test(source)?'':source,[...new Set(list.map(x=>x.setAtExam).filter(Boolean))].join(' / '),list.length+' 人'].filter(Boolean).join(' · ');
   };
   return h('section',{className:'mr', 'aria-label':'报告中心'},
     div('mr-tabs',button('个人报告',()=>setMode('report'),{'aria-pressed':mode==='report'}),button('成绩热力图',()=>setMode('heat'),{'aria-pressed':mode==='heat'})),
     !all.length?h('p',{role:'status'},'暂无成绩。录入并保存一次考试后，即可查看学生报告。'):
     h(React.Fragment,null,
       div('mr-controls',
        choose('考试日期与类型',[...events].map(([k,v])=>[k,detailLabel(v[0])]),key,v=>{setEvent(v);setPaper('');setGroup('')}),
        choose('考试级别',levels.map(x=>[x,d.defs[x].label]),level,v=>{setExam(v);setPaper('');setGroup('')}),
        sessions.size>1&&choose('试卷 / 录分方式',[...sessions].map(([k,v],i)=>[k,paperLabel(v,i)]),id,v=>{setPaper(v);setGroup('')}),
        choose('考试时 SET / 行政班',[['','全部'],...groups.map(g=>[g,(g[0]==='s'?'SET ':'行政班 ')+(g.slice(1)||'未记录')])],scope,setGroup)),
       unassigned.has(id)&&h('p',{role:'status'},'有 '+unassigned.get(id)+' 人缺考，无法确认试卷，未列入本表。'),
       duplicate&&h('p',{role:'status'},'同一学生有多条成绩，已分别列出，请在成绩明细核对。'),
       h(Explorer,{key:JSON.stringify([key,level,id,scope]),rows,mode,setMode,onDetail,en,setEn})));
 };
}
