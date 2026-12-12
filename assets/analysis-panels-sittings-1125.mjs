import './analysis-practice-actions-1125.js';
const truth = Number.isFinite;
const fmt = v => truth(v) ? (Math.round(v*10)/10).toString() : '—';
const levels = {A2:'ket',B1:'pet',B2:'fce',Starters:'starters',Movers:'movers',Flyers:'flyers'};
const examLevels=['Starters','Movers','Flyers','A2','B1','B2'];
const yle = x => ['Starters','Movers','Flyers'].includes(x);
const areas = {reading:'阅读', readingWriting:'读写', listening:'听力', useOfEnglish:'语言运用', writing:'写作', speaking:'口语'};
const kinds = {official:'正式',practice:'练习',classroom:'课堂'};
const listening = {
 Starters:['图中人物配对','信息听写','图片选择','颜色与位置指令'],
 Movers:['图中人物配对','信息听写','人与图配对','图片选择','涂色与书写指令'],
 Flyers:['图中人物配对','信息听写','人与图配对','图片选择','涂色与书写指令'],
 A2:['图片选择','信息听写','长对话选择','短对话主旨','信息匹配'],
 B1:['图片选择','短独白或对话理解','信息听写','访谈理解'],
 B2:['短音频理解','句子补全','多项匹配','访谈理解']
};
export function summarize(rows, metric, threshold) {
 const counts=new Map();
 for(const row of rows) counts.set(row.studentId,(counts.get(row.studentId)||0)+1);
 let denominator=0, n=0, low=0, total=0, conflicts=0, absent=0;
 for(const row of rows){
   if(counts.get(row.studentId)!==1)continue;
   if(row.status==='absent'){absent++;continue}
   denominator++;
   const v=metric(row);
   if(truth(v)){n++;total+=v;if(v<threshold)low++}
 }
 for(const num of counts.values())if(num>1)conflicts++;
 return {n,denominator,low,mean:n?total/n:null,conflicts,absent};
}
// A missing score has no scoring structure; match it by sitting, not score shape.
export function comparisonSessions(rows, examKey, structure) {
 const sittings=new Map(), sessions=new Map(), unassigned=new Map();
 for(const row of rows){
   const key=examKey(row);
   if(!sittings.has(key))sittings.set(key,{scored:new Map(),absent:[]});
   const sitting=sittings.get(key);
   if(row.status==='absent'){sitting.absent.push(row);continue;}
   const sig=structure(row);
   if(!sitting.scored.has(sig))sitting.scored.set(sig,[]);
   sitting.scored.get(sig).push(row);
 }
 for(const [key,{scored,absent}] of sittings){
   if(scored.size===0){sessions.set(JSON.stringify([key,null]),absent);continue;}
   const ambiguous=new Set(absent.map(row=>row.studentId)).size;
   for(const [sig,recorded] of scored){
     const id=JSON.stringify([key,sig]);
     sessions.set(id,scored.size===1?[...recorded,...absent]:recorded);
     if(scored.size>1&&ambiguous)unassigned.set(id,ambiguous);
   }
 }
 return {sessions,unassigned};
}
// Migration-only IDs are per-attempt placeholders, not proof of a shared sitting.
export const noKnownSitting = row => typeof row.examId==='string' && row.examId.startsWith('legacy-attempt:');
export function compactSittingLabel(row){
 let meta=row.recordMeta;
 if(!meta&&typeof row.template==='string'&&row.template.startsWith('cambridge-record-meta:v1:')){
   try{meta=JSON.parse(row.template.slice('cambridge-record-meta:v1:'.length)).recordMeta;}catch{}
 }
 const known={baseline:'Baseline',midterm:'期中考试',final:'期末考试',mock:'模拟考试',official:'正式考试'};
 const spec=typeof row.source==='string'&&!/\.(?:xlsx?|xlsm|csv|json)(?:\s|$)/i.test(row.source)?row.source:'';
 const tag=String(meta?.examLabel||spec);
 const fromTag=/\bbaseline\b|起点测评|摸底/.test(tag.toLowerCase())?'Baseline':/期中|\bmid[ -]?term\b/i.test(tag)?'期中考试':
   /期末|\bfinal exam\b/i.test(tag)?'期末考试':/模拟|模考|\bmock\b/i.test(tag)?'模拟考试':null;
 const kind={official:'正式考试',practice:'练习',classroom:'课堂练习'}[row.kind]||'考试';
 const type=(Object.hasOwn(known,meta?.category)?known[meta.category]:null)||fromTag||kind;
 const match=/^(20\d{2})[–-](\d{2})$/.exec(meta?.academicYear||'');
 const term=meta?.term==='1'?'上':meta?.term==='2'?'下':'';
 const period=match&&term?match[1].slice(2)+'–'+match[2]+term:null;
 const date=row.date&&/^\d{4}-\d{2}-\d{2}$/.test(row.date)?row.date:null;
 return [period,type,date||'日期未填'].filter(Boolean).join(' · ');
}
function distinguish(entries, label){
 const qs=entries.map(([id,row])=>[id,label(row)]), counts=new Map(), found=new Map();
 for(const [,name] of qs)counts.set(name,(counts.get(name)||0)+1);
 return qs.map(([id,name])=>{const n=(found.get(name)||0)+1;found.set(name,n);return [id,counts.get(name)>1?name+'（'+n+'）':name];});
}
export function createAnalysis(React, d) {
 const h=React.createElement;
 const options = (items, val, set, name) => h('label', {className:'cp-field'},name,h('select',{value:val,onChange:e=>set(e.target.value)},items.map(([k,t])=>h('option',{key:k,value:k},t))));
 const pill = (text,on,click) => h('button',{type:'button',key:text,className:'cp-tab','aria-pressed':on,onClick:click},text);
 const attemptOrder=(a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id));
 const levelOptions=examLevels.filter(id=>d.defs[id]).map(id=>[id,d.defs[id].label]);
 const detailLabel=a=>d.eventLabel?d.eventLabel(a):compactSittingLabel(a);
 const grade=a=>a.status==='absent'?null: d.grade(a);
 function layout(row){
   if(row.kind!=='practice')return [];
   const core=d.sections(row).map(g=>({...g,label:areas[g.id]||g.label}));
   const fields=yle(row.exam)?d.profile(row)==='parts2024'?d.yleParts(row.exam,'listening'):d.profile(row)==='items2024'?d.yleItems(row.exam,'listening'):[]:d.defs[row.exam]?.skills.find(x=>x.id==='listening')?.fields||[];
   const map=new Map();
   for(const field of fields){const num=Number(field.id.match(/_p(\d+)/)?.[1]);if(num)map.set(num,[...(map.get(num)||[]),field]);}
   if(map.size)core.push({id:'listening',label:'听力',parts:[...map].sort(([a],[b])=>a-b).map(([part,fields])=>({id:'listening:p'+part,part,label:'Part '+part+' · '+(listening[row.exam]?.[part-1]||'听力'),max:fields.reduce((acc,f)=>acc+f.max*(f.weight??1),0),fields}))});
   return core;
 }
 const percent=(row,def)=>{
   if(row.status==='absent')return null;
   const sum=def.fields.reduce((total,field)=>{
     const v=row.scores[field.id], step=field.step??1;
     if(!truth(total)||!truth(v)||v<0||v>field.max||Math.abs(v/step-Math.round(v/step))>1e-8)return NaN;
     return total+v*(field.weight??1);
   },0);
   return truth(sum)&&def.max>0 ? 100*sum/def.max : null;
 };
 function bar(title,v,end,detail,color){
   return h('div',{key:title,className:'cp-bar'},h('div',{className:'cp-bar-label'},h('span',null,title),h('strong',null,detail)),h('div',{className:'cp-track','aria-hidden':true},truth(v)&&h('span',{style:{width:Math.min(100,100*v/end)+'%',background:color}})));
 }
 const palette=['#207c6e','#345b8c','#86511b','#89496c','#574399','#356784'];
 const practiceOrder=(rows,threshold)=>rows.filter(x=>truth(x.value)&&x.value<threshold).sort((a,b)=>a.value-b.value||a.part-b.part);
 const weakRate=(v,threshold)=> (v<threshold&&Number(fmt(v))>=threshold ? (Math.floor(v*10)/10).toFixed(1) : fmt(v))+'%';
 function route(x){
   if(x.n<5||x.n<.6*x.denominator)return '先核对原卷或补录';
   return x.low>=x.denominator*2/3?'全班先做一道新题':'低于筛查线的学生先练';
 }
 function checklist(level,area,rows,threshold,group){
   const selected=practiceOrder(rows,threshold);
   const valid=rows.filter(x=>truth(x.value));
   if(!valid.length)return h('p',{role:'status'},'暂无已录 Part 成绩。');
   const best=[...valid].sort((a,b)=>b.value-a.value||a.part-b.part)[0];
   const lit=(term,value)=>h('div',null,h('dt',null,term),h('dd',null,value));
   const incomplete=rows.filter(x=>group?x.n<x.denominator:!truth(x.value));
   return h('section',{className:'cp-queue','aria-label':group?'优先复查':'下一步练习'},
     h('header',{className:'cp-brief-head'},h('div',null,h('h4',null,group?'优先复查':'下一步练习'),h('p',null,selected.length?selected.length+' 个 Part 低于 '+threshold+'%，从低到高排列。':'已录分项均未低于 '+threshold+'%。')),
       !group&&valid.length>1&&h('div',{className:'cp-strength'},h('span',null,'本场最高项'),h('strong',null,'Part '+best.part+' · '+fmt(best.value)+'%'))),
     selected.length>0&&h('ol',{className:'cp-priorities'},selected.map((x,i)=>{
       const action=(area==='listening'?globalThis.LISTENING_ACTIONS:globalThis.PART_ACTIONS)?.[levels[level]]?.[x.part];
       const data=group?'平均 '+fmt(x.value*x.max/100)+' / '+x.max+' 分 · '+x.low+'/'+x.n+' 人低于线'+(x.n<x.denominator?' · 已录 '+x.n+'/'+x.denominator:''):
         fmt(x.value*x.max/100)+' / '+x.max+' 分';
       return h('li',{key:x.id},h('div',{className:'cp-priority-head'},h('span',{className:'cp-rank','aria-hidden':true},i+1),
         h('div',{className:'cp-priority-name'},h('strong',null,x.label),h('small',null,data)),h('strong',{className:'cp-priority-value'},weakRate(x.value,threshold))),
         group&&h('div',{className:'cp-route'},route(x)),
         h('dl',{className:'cp-actions'},lit('怎么练',action?.practice||'选一道同题型新题，让学生说明作答依据。'),lit('怎么复查',action?.check||'换一道同题型题，不给提示，检查能否独立完成。')));
     })),
     incomplete.length>0&&h('p',{className:'cp-missing'},'未录齐：'+incomplete.map(x=>'Part '+x.part).join('、')+'。未录不算 0 分。'));
 }
 const fold=(name, ...content)=>h('details',{className:'cp-picks cp-evidence'},h('summary',null,name),...content);
 function toggleGroups(names, selected, set, legend, initiallyOpen=false, shortLabel=false){
   return h('details',{className:'cp-picks',open:initiallyOpen||undefined},h('summary',null,shortLabel?(selected.length===names.length?legend+'：全部':selected.length===0?legend:selected.length<=2?legend+'：'+selected.join('、'):legend+'：已选 '+selected.length+' 个'):legend+'（已选 '+selected.length+' / '+names.length+'）'),
      h('div',{className:'cp-tabs'},h('button',{type:'button',className:'cp-tab',onClick:()=>set(names.map(([k])=>k))},'全选'),h('button',{type:'button',className:'cp-tab',onClick:()=>set([])},'清空')),
      h('div',{className:'cp-checks'},names.map(([key,text])=>h('label',{key},h('input',{type:'checkbox',checked:selected.includes(key),onChange:()=>set(selected.includes(key)?selected.filter(e=>e!==key):[...selected,key])}),text))));
 }
 const line=(value,set)=>options([40,50,60,70,80].map(n=>[n,n+'%']),value,v=>set(+v),'低分提醒线');
 function metrics(row){
   const info=grade(row);
   return (info?.skills||d.defs[row.exam]?.skills||[]).map(s=>{
     const isY=yle(row.exam), official=row.kind==='official', unit=official?(isY?' 盾牌':' Scale'):'%';
     return {id:s.id,label:areas[s.id]||s.label,unit,end:official?(isY?5:d.ranges[row.exam].max):100,
       value:official?(isY?s.shields:s.scale):s.percent};
   });
 }
 function PartRadar({parts}){
   const points=parts.filter(x=>truth(x.value));
   if(!points.length)return null;
   const at=(index,r)=>[170+86*r*Math.sin(index*2*Math.PI/parts.length),122-86*r*Math.cos(index*2*Math.PI/parts.length)];
   const coord=(index,r)=>at(index,r).join(',');
   const ring=r=>parts.map((_,i)=>coord(i,r)).join(' ');
   return h('figure',{className:'cp-part-radar','aria-label':'Part 雷达图'},
      h('figcaption',null,'Part 雷达图（0–100%）'),
      h('svg',{viewBox:'0 0 340 251',role:'img','aria-label':parts.map(x=>'Part '+x.part+' '+(truth(x.value)?fmt(x.value)+'%':'未记录')).join('；')},
        ...[.25,.5,.75,1].map(r=>h('polygon',{key:r,points:ring(r),fill:'none',stroke:'#dfe5ef'})),
        ...parts.map((x,i)=>{const [x1,y1]=at(i,1),[x2,y2]=at(i,1.25);return h('g',{key:x.id},h('line',{x1:170,y1:122,x2:x1,y2:y1,stroke:'#dfe5ef'}),h('text',{x:x2,y:y2,textAnchor:'middle',fontSize:11},'Part '+x.part),h('text',{x:x2,y:y2+12,textAnchor:'middle',fontSize:10},truth(x.value)?fmt(x.value)+'%':'未记录'));}),
        points.length===parts.length&&h('polygon',{points:parts.map((x,i)=>coord(i,x.value/100)).join(' '),fill:'#dbe4f7',stroke:'#233c7b',strokeWidth:2}),
        ...parts.map((x,i)=>{if(!truth(x.value))return null;const [cx,cy]=at(i,x.value/100);return h('circle',{key:x.id,cx,cy,r:4,fill:'#233c7b'});})));
 }
 function PartHistory({parts,entries,groupNames,groupName,heading='Part 趋势'}){
   const [part,setPart]=React.useState(''), [which,setWhich]=React.useState('');
   const p=parts.find(x=>x.id===part)||parts[0];
   const isClass=!!groupNames;
   const group=groupNames?.includes(which)?which:groupNames?.[0];
   if(!p||entries.length<2||isClass&&!group)return null;
   const series=entries.map(([key,all])=>{
     const matches=isClass?all.filter(a=>groupName(a)===group):all;
     const counts=new Map();
     for(const a of all)counts.set(a.studentId,(counts.get(a.studentId)||0)+1);
     const values=new Map(matches.filter(a=>counts.get(a.studentId)===1).flatMap(a=>{const v=percent(a,p);return truth(v)?[[a.studentId,v]]:[]}));
     return {key,rows:matches,values,date:all[0].date,source:all[0].source};
   }).filter(x=>x.rows.length).sort((a,b)=>a.date.localeCompare(b.date));
   if(!series.length)return null;
   const dated=new Map();for(const x of series)dated.set(x.date,(dated.get(x.date)||0)+1);
   const validSeries=series.filter(x=>x.date&&dated.get(x.date)===1&&x.values.size);
   const paired=validSeries.length?[...validSeries[0].values.keys()].filter(k=>validSeries.every(x=>x.values.has(k))):[];
   const points=series.map(x=>({...x,value:!x.date||dated.get(x.date)!==1||!x.values.size||!paired.length?null:paired.reduce((total,k)=>total+x.values.get(k),0)/paired.length}));
   const good=points.filter(x=>truth(x.value));
   const width=Math.max(400,points.length*92+80), xx=i=>50+i*(width-95)/Math.max(points.length-1,1), yy=v=>145-v*1.15;
   return h('details',{className:'cp-picks cp-part-history'},h('summary',null,heading),
     h('div',{className:'cp-controls'},isClass&&options(groupNames.map(n=>[n,n]),group,setWhich,'选择组别'),options(parts.map(x=>[x.id,x.label]),p.id,setPart,'Part')),
     good.length<2?h('p',{role:'status'},'不足两个可比时间点，暂不画趋势。'):h(React.Fragment,null,
       h('div',{className:'cp-chart-scroll'},h('svg',{viewBox:'0 0 '+width+' 181',style:{minWidth:Math.min(width,360)+'px'},role:'img','aria-label':'各日期 Part 得分率，数字列于下表。'},
        ...[0,25,50,75,100].map(v=>h('g',{key:v},h('line',{x1:45,x2:width-24,y1:yy(v),y2:yy(v),stroke:'#dfe5ef'}),h('text',{x:40,y:yy(v)+4,textAnchor:'end',fontSize:10},v+'%'))),
        ...points.map((x,i)=>h('g',{key:x.key},
          i>0&&truth(x.value)&&truth(points[i-1].value)&&h('line',{x1:xx(i-1),x2:xx(i),y1:yy(points[i-1].value),y2:yy(x.value),stroke:'#233c7b',strokeDasharray:'5 4',strokeWidth:2}),
          truth(x.value)&&h('circle',{cx:xx(i),cy:yy(x.value),r:4,fill:'#233c7b'}),
          h('text',{x:xx(i),y:166,textAnchor:'middle',fontSize:10},x.date?.slice(5)||'日期缺失'))))),
       h('p',{className:'cp-muted'},isClass?'同一 Part 按 '+paired.length+' 名各次都有有效成绩的学生比较；不同试卷难度可能不同。':'同级同计分口径。试卷可能不等难，缺考、缺项和同日多场不连线。')),
     h('table',{className:'cp-evidence-table'},h('thead',null,h('tr',null,h('th',null,'日期 / 试卷'),h('th',null,'得分率'))),
      h('tbody',null,...points.map(x=>h('tr',{key:x.key},h('td',null,[x.date,x.source].filter(Boolean).join(' · ')||'未填写'),h('td',null,truth(x.value)?fmt(x.value)+'%':'—'))))));
 }
 function Distribution({parts,groups,readRows,threshold}){
   const [part,setPart]=React.useState(''), [who,setWho]=React.useState('');
   const p=parts.find(x=>x.id===part)||parts[0], group=groups.includes(who)?who:groups[0];
   if(!p||!group)return null;
   const rows=readRows(group), floor=Math.min(40,threshold), counts=[0,0,0,0];
   let absent=0;const marks=new Map();
   for(const a of rows){
     if(a.status==='absent'){absent++;continue;}
     const v=percent(a,p);
     if(!truth(v)){counts[3]++;continue;}
     counts[v<floor?0:v<threshold?1:2]++;
     const key=fmt(v*p.max/100)+' / '+p.max;
     marks.set(key,(marks.get(key)||0)+1);
   }
   const [deep,near,above,missing]=counts, valid=deep+near+above, below=deep+near, total=valid+missing;
   const verdict=valid<5||valid<.6*total?'先补核成绩；样本不足，不安排全班重讲。':below>=total*2/3?'多数学生低于提醒线：全班先独立做一道新题，再决定是否重讲。':below?'先让低于提醒线的小组复查，不必全班重讲。':'不单独加讲；用一道新题抽查。';
   const keys=['低于 '+floor+'%',floor===threshold?'提醒线以下的中间段':floor+'% 至不足 '+threshold+'%', '达到 '+threshold+'%','未录齐'];
   return h('details',{className:'cp-picks cp-dist'},h('summary',null,'Part 成绩分布'),
     h('div',{className:'cp-controls'},options(groups.map(n=>[n,n]),group,setWho,'选择组别'),options(parts.map(x=>[x.id,x.label]),p.id,setPart,'Part')),
     h('div',{className:'cp-dist-stack',role:'img','aria-label':keys.map((k,i)=>k+' '+counts[i]+' 人').join('；')},...counts.map((n,i)=>n>0&&h('span',{key:i,style:{width:100*n/total+'%',background:['#8c4b30','#d5a66e','#385c91','#dfe5ef'][i]}}))),
     h('p',{className:'cp-muted'},keys.map((k,i)=>i===1&&floor===threshold?null:k+'：'+counts[i]+' 人').filter(Boolean).join(' · ')+(absent?' · 缺考：'+absent+' 人':'')),
     marks.size>0&&h('p',{className:'cp-muted'},'原始分：'+[...marks].sort((a,b)=>parseFloat(a[0])-parseFloat(b[0])).map(([k,n])=>k+'（'+n+'人）').join(' · ')),
     h('p',null,h('strong',null,'下一步：'),verdict));
 }
 function printReport(student,row,progress,curriculum){
   // Build an isolated print sheet using only the selected student's data.
   const page=document.createElement('article');
   page.id='desk-print';
   const put=(tag,text)=>{const item=document.createElement(tag);item.textContent=text;page.append(item)};
   put('small','Cambridge Progress Studio　|　学习报告');
   put('h1',student.name);
   put('p',[d.defs[row.exam].label,detailLabel(row),row.setAtExam].filter(Boolean).join(' · '));
   if(row.status==='absent') put('h2','本场缺考');
   else {
     put('h2',row.kind==='official'?'正式考试成绩':'本次练习得分率');
     for(const m of progress){
       const hasParts=curriculum.find(section=>section.id===m.id)?.parts.some(part=>truth(percent(row,part)));
       put('p',m.label+'　'+(truth(m.value)?fmt(m.value)+m.unit:hasParts?'已录部分分项，暂无总分':'暂无总分'));
     }
     for(const section of curriculum){
       const available=section.parts.map(x=>({...x,value:percent(row,x)})).filter(x=>truth(x.value)).sort((x,y)=>x.value-y.value);
       if(!available.length)continue;
       put('h3',section.label+'分项');
       put('p',available.map(x=>'Part '+x.part+'　'+fmt(x.value)+'%').join('　 /　 '));
       const first=available[0];
       const action=(section.id==='listening'?globalThis.LISTENING_ACTIONS:globalThis.PART_ACTIONS)?.[levels[row.exam]]?.[first.part];
       if(action?.practice&&first.value<100)put('p','可以一起练习 '+first.label+'。'+action.practice);
     }
     if(row.kind!=='official')put('small','得分率按原始得分除以满分计算。未录入的分项不计为零分。');
   }
   document.getElementById('desk-print')?.remove();
   document.body.append(page);
   window.addEventListener('afterprint',()=>page.remove(),{once:true});
   window.print();
 }
 function shieldMeter(value){
   return h('span',{className:'desk-shields','aria-label':value+' / 5 盾牌',role:'img'},
     ...Array.from({length:5},(_,i)=>h('svg',{key:i,viewBox:'0 0 20 23','aria-hidden':true},
       h('path',{d:'M10 1.4 18.4 4v6.3c0 5.3-3.7 9.2-8.4 11.3C5.3 19.5 1.6 15.6 1.6 10.3V4Z',
         fill:i<value?'#207c6e':'#f2f5f4',stroke:i<value?'#176659':'#b6c8c3',strokeWidth:1.3}))),
     h('strong',null,value+' / 5'));
 }
 function scoreSummary(row,scored){
   if(row.status==='absent')return h('div',{className:'cp-summary'},'本场缺考');
   const young=yle(row.exam),official=row.kind==='official',skills=scored?.skills||[];
   const title=young
     ?official?'正式成绩 · 盾牌':skills.some(s=>truth(s.estimatedShields))?'原始分与估算盾牌':'原始分'
     :skills.some(s=>truth(s.scale))?(official?'正式成绩':'估算分')+' · Cambridge English Scale':'原始分';
   return h('div',{className:'cp-summary desk-scores'},
     h('div',{className:'desk-score-title'},title),
     !young&&truth(scored?.overall)&&h('div',{className:'cp-score desk-overall'},
       h('span',null,'综合分'),h('strong',null,fmt(scored.overall))),
     ...skills.map(s=>{
       const shields=official?s.shields:s.estimatedShields;
       const raw=truth(s.raw)&&s.max>0?fmt(s.raw)+' / '+fmt(s.max):'';
       const meter=young&&truth(shields);
       const scale=!young&&truth(s.scale);
       return h('div',{className:'cp-score',key:s.id},
         h('span',null,areas[s.id]||s.label,
           meter&&raw&&h('small',null,raw)),
         meter?shieldMeter(shields):h('strong',null,
           scale?fmt(s.scale):raw?(young||skills.some(v=>truth(v.scale))?'原始分 ':'')+raw:'—'));
     }));
 }
 function Student({initialRow,student,attempts,allAttempts,students,Radar,Trend,onDetail}){
   const sorted=[...attempts].sort(attemptOrder);
   const [key,setKey]=React.useState(initialRow?.id||''), [lvl,setLevel]=React.useState(initialRow?.exam||''), [area,setArea]=React.useState(''), [threshold,setThreshold]=React.useState(60);
   const [show,setShow]=React.useState(false), [selected,setSelected]=React.useState([]);
   const exam=lvl||sorted[0]?.exam||levelOptions[0][0];
   const sittings=sorted.filter(a=>a.exam===exam);
   const row=sittings.find(a=>a.id===key)||sittings[0];
   const filter=options(levelOptions,exam,v=>{setLevel(v);setKey('');setArea('');setSelected([]);},'考试级别');
   if(!row)return h(React.Fragment,null,h('section',{className:'cp-panel cp-student','aria-label':'学生数据分析'},
     h('header',{className:'cp-head'},h('h3',null,'学生数据分析')),
     h('div',{className:'cp-controls'},filter),h('p',{role:'status'},'该学生暂无 '+d.defs[exam].label+' 成绩。')),h(Trend,{attempts}));

   const scored=grade(row), curriculum=layout(row);
   const section=curriculum.find(x=>x.id===area)||curriculum[0];
   const parts=section?.parts.map(x=>({...x,value:percent(row,x)}))||[];
   const progress=metrics(row);
   const partEntries=[...comparisonSessions(sittings.filter(a=>a.kind===row.kind&&(a.status==='absent'||d.structure(a)===d.structure(row))),d.examKey,d.structure).sessions];
   const classmates=show?allAttempts.filter(x=>(d.comparableKey||d.examKey)(x)===(d.comparableKey||d.examKey)(row)&&d.structure(x)===d.structure(row)&&x.status!=='absent'&&x.studentId!==row.studentId):[];
   const buckets=new Map(); for(const a of classmates)buckets.set(a.studentId,[...(buckets.get(a.studentId)||[]),a]);
   const labels=new Map(students.map(x=>[x.id,x.name+(x.className?' · '+x.className:'')]));
   const choices=[...buckets].filter(([k,a])=>a.length===1&&labels.has(k)).map(([k])=>[k,labels.get(k)]).sort((a,b)=>a[1].localeCompare(b[1]));
   const picked=choices.filter(([id])=>selected.includes(id)).map(([id,name])=>[name,buckets.get(id)[0],id]);
   return h(React.Fragment,null,
    h('section',{className:'cp-panel cp-student','aria-label':'学生数据分析'},
     h('header',{className:'cp-head'},h('h3',null,'学生数据分析'),
       h('button',{className:'secondary',type:'button',onClick:()=>printReport(student,row,progress,curriculum)},'打印家长报告 / PDF')),
     h('div',{className:'cp-controls'},filter,options(distinguish(sittings.map(a=>[a.id,a]),detailLabel),row.id,v=>{setKey(v);setSelected([]);},'考试场次')),
     h('div',{className:'cp-scorecard'},scoreSummary(row,scored),
     h(Radar,{attempts:[row],hidePicker:true})),
     curriculum.length>0?h('div',{className:'cp-block'},h('header',{className:'cp-head'},h('h4',null,'本场分项'),line(threshold,setThreshold)),
       h('div',{className:'cp-tabs','aria-label':'个人科目'},curriculum.map(x=>pill(x.label,x.id===section.id,()=>setArea(x.id)))),
       parts.map(p=>bar(p.label,p.value,100,truth(p.value)?fmt(p.value)+'%':'未记录',p.value!==null&&p.value<threshold?'#a14f38':undefined)),
       checklist(row.exam,section.id,parts,threshold,false),
       fold('查看 Part 雷达图',h(PartRadar,{parts})),
       h(PartHistory,{parts:section.parts,entries:partEntries})):h('p',{className:'cp-muted'},'本场只录了科目成绩，无 Part 明细。'),
     h('div',{className:'cp-tabs'},pill('同场学生对比',show,()=>setShow(!show)),h('button',{type:'button',className:'cp-tab',onClick:()=>onDetail(row)},'查看本场录分')),
     show&&h('section',{className:'cp-block','aria-label':'学生比较'},h('h4',null,'同场学生对比'),h('p',{className:'cp-muted'},'只比较同一场考试、同一计分口径。缺项不补零。'),
       choices.length?toggleGroups(choices,selected,setSelected,'选择学生'):h('p',null,'没有可比较的同场学生记录。'),
       picked.length>0&&h(React.Fragment,null,(parts.length?parts:progress).map(m=>h('div',{key:m.id,className:'cp-compare-part'},h('strong',null,m.label),
         ...[[student.name,row,row.studentId],...picked].map(([name,a,id],i)=>{const value=parts.length?percent(a,m):metrics(a).find(k=>k.id===m.id)?.value;return h('div',{key:id},bar(name,value,m.end||100,truth(value)?fmt(value)+(m.unit||'%'):'未记录',palette[i%palette.length]));})))))),
    h(Trend,{attempts}));
 }
 function Class({focus={},initialRow,onFocus,students,attempts,Native,onDetail,metadataAttempts}){
   const [mode,setMode]=React.useState('compare'),[group,setGroup]=React.useState(focus.group||'set'),
     [lvl,setLevel]=React.useState(initialRow?.exam||''),[which,setWhich]=React.useState(focus.session||''),
     [area,setArea]=React.useState(''),[selected,setSelected]=React.useState(focus.groups??(focus.set?[focus.set==='未记录'?'归属未记录':focus.set]:null)),[threshold,setThreshold]=React.useState(60);
   const studentNames=new Map(students.map(s=>[s.id,s.name])),labels=new Set(studentNames.keys());
   const relevant=mode==='compare'?[...attempts].sort(attemptOrder).filter(a=>labels.has(a.studentId)&&d.defs[a.exam]):[];
   const metadataById=new Map((metadataAttempts||[]).filter(a=>a.recordMeta).map(a=>[a.id,a.recordMeta]));
   const exactRows=relevant.filter(a=>!noKnownSitting(a)).map(a=>!a.recordMeta&&metadataById.has(a.id)?{...a,recordMeta:metadataById.get(a.id)}:a);
   const {sessions,unassigned}=comparisonSessions(exactRows,d.comparableKey||d.examKey,d.structure);
   const groupName=a=>(group==='set'?a.setAtExam:a.classAtExam)||'归属未记录';
   const selectedRows=selected===null?relevant:relevant.filter(a=>selected.includes(groupName(a)));
   const exam=lvl||selectedRows.find(a=>!noKnownSitting(a))?.exam||selectedRows[0]?.exam||relevant[0]?.exam||levelOptions[0][0];
   const hasHistorical=selectedRows.some(a=>a.exam===exam&&noKnownSitting(a));
   const possible=[...sessions].filter(([,a])=>a[0].exam===exam);
   const same=!which.startsWith('recent:');
   const matches=selected===null?possible:possible.filter(([,a])=>a.some(x=>selected.includes(groupName(x))));
   const requested=matches.find(([k])=>k===which);
   const anchor=matches.find(([,rows])=>rows.some(a=>a.id===initialRow?.id))||matches[0];
   const sameEvent=([,rows])=>d.eventKey?d.eventKey(rows[0])===d.eventKey(anchor[1][0]):detailLabel(rows[0])===detailLabel(anchor[1][0]);
   const size=entry=>entry[1].filter(a=>selected===null||selected.includes(groupName(a))).length;
   const session=requested||matches.filter(sameEvent).sort((a,b)=>size(b)-size(a))[0];
   const scored=possible.filter(([,a])=>a.some(x=>x.status!=='absent'));
   const schemes=[...new Set(scored.map(([k])=>JSON.parse(k)[1]))];
   const coverage=new Map(schemes.map(id=>[id,new Set()]));
   for(const [key,rows] of scored)for(const a of rows){
     const name=groupName(a);
     if(a.status!=='absent'&&(selected===null||selected.includes(name)))coverage.get(JSON.parse(key)[1]).add(name);
   }
   const defaultScheme=[...schemes].sort((a,b)=>coverage.get(b).size-coverage.get(a).size)[0];
   const chosenScheme=same?'':which.slice('recent:'.length);
   const sig=schemes.includes(chosenScheme)?chosenScheme:defaultScheme||'';
   const compatible=scored.filter(([k])=>JSON.parse(k)[1]===sig);
   const seedRows=(same?session:compatible[0])?.[1]||[];
   const seed=seedRows.find(a=>a.status!=='absent')||seedRows[0];

   const groupNames=[...new Set([...exactRows.map(groupName)])].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
   const groupEntries=new Map(groupNames.map(n=>[n,same?(session?.[1].some(a=>groupName(a)===n)?session:null):compatible.find(([,a])=>a.some(x=>groupName(x)===n&&x.status!=='absent'))]));
   const groups=selected===null?groupNames:groupNames.filter(n=>selected.includes(n));
   const groupsWithData=groups.filter(n=>groupEntries.get(n));
   const curriculum=seed?layout(seed):[];
   const section=area==='whole'?null:curriculum.find(x=>x.id===area)||curriculum[0];
   const records=section?.parts||[];
   const whole=seed?metrics(seed):[];
   const cleanCache=new Map();
   function recordsFor(entry){
     if(!entry)return {rows:[],duplicates:0};
     if(cleanCache.has(entry[0]))return cleanCache.get(entry[0]);
     const count=new Map();
     for(const row of entry[1])count.set(row.studentId,(count.get(row.studentId)||0)+1);
     const info={rows:entry[1].filter(row=>count.get(row.studentId)===1),duplicates:[...count.values()].filter(n=>n>1).length};
     cleanCache.set(entry[0],info); return info;
   }
   const groupRows=new Map(groups.map(n=>{
     const entry=groupEntries.get(n), cleaned=recordsFor(entry);
     return [n,{...cleaned,rows:cleaned.rows.filter(row=>groupName(row)===n)}];
   }));
   const measures=records.length?records:whole;
   const measure=(a,m)=>records.length?percent(a,m):metrics(a).find(x=>x.id===m.id)?.value;
   const byMetric=new Map(measures.map(m=>[m.id,new Map(groupsWithData.map(n=>[n,summarize(groupRows.get(n).rows,a=>measure(a,m),records.length?threshold:-Infinity)]))]));
   function schemeLabel(id){
     const [,kind,profile,custom]=JSON.parse(id);
     const label={parts2024:'按 Part',items2024:'逐题录入',legacyV7:'旧版',totals:'科目总分',criteria:'评分维度',tasks:'写作任务总分','combined-reading-writing':'读写合并','legacy-separate-reading-writing':'读写分列'}[profile];
     return [kinds[kind],label,custom?.length?'自定义满分 '+custom.map(([k,v])=>k.replace(/_max$/,'')+' '+v).join(' / '):null].filter(Boolean).join(' · ');
   }
   const levelsControl=options(levelOptions,exam,v=>{setLevel(v);setWhich('');setArea('');},'考试级别');
   const eventKey=a=>d.eventKey?d.eventKey(a):JSON.stringify([a.date,a.kind,detailLabel(a)]);
   const eventBuckets=new Map();
   for(const entry of matches){const row=entry[1][0],key=eventKey(row);if(!eventBuckets.has(key))eventBuckets.set(key,{label:detailLabel(row),entries:[]});eventBuckets.get(key).entries.push(entry);}
   const selectedEvent=session?eventKey(session[1][0]):'', eventEntries=eventBuckets.get(selectedEvent)?.entries||[];
   const visible = row=>selected===null||selected.includes(groupName(row));
   const peers=exactRows.filter(a=>a.exam===exam && eventKey(a)===selectedEvent && visible(a));
   const people=rows=>new Set(rows.map(a=>a.studentId)).size;
   const within=groupsWithData.flatMap(n=>groupRows.get(n).rows);
   const count=people(within.filter(a=>a.status!=='absent'));
   const single=group==='set'&&selected?.length===1?selected[0]:'';
   const currentKey=same&&session&&mode==='compare'?d.assessmentKey(session[1][0]):'';
   const sessionId=currentKey?session[0]:'';
   const subset=!!currentKey&&(eventEntries.length>1||group==='class'&&selected!==null||selected?.length>1);
   const ids=subset?session[1].filter(visible).map(a=>a.id):null;
   const selectionToken=JSON.stringify([group,selected,ids]);
   React.useEffect(()=>{
     if(mode!=='compare'||!onFocus)return;
     const set=single==='归属未记录'?'未记录':single;
     if(focus.set!==set||focus.key!==currentKey||(focus.session||'')!==sessionId||focus.selectionToken!==selectionToken)
       onFocus({set,key:currentKey,session:sessionId,group,groups:selected,ids:ids&&new Set(ids),selectionToken});
   },[currentKey,sessionId,single,mode,selectionToken]);
   const eventOptions=[...eventBuckets].map(([key,v])=>[key,v.label]);
   const recentOptions=groups.length>1?schemes.filter(id=>coverage.get(id).size>1).map(id=>['recent:'+id,schemeLabel(id)]):[];
   const paperLabel=(all)=>{const id=eventEntries.find(pair=>pair[1]===all)[0],rows=all.filter(visible);const sample=rows.find(a=>a.status!=='absent')||rows[0],source=String(sample.source||'').trim(),safeSource=/\.(?:xlsx?|xlsm|csv|json)(?:\s|$)/i.test(source)?'':source;return [schemeLabel(JSON.parse(id)[1]||JSON.stringify([sample.exam,sample.kind,'totals',[]])),[...new Set(rows.map(groupName))].join(' / '),safeSource||'试卷未注明',people(rows)+' 人'].filter(Boolean).join(' · ')};
   const paperOptions=distinguish(eventEntries,paperLabel);
   const sittingControl=h(React.Fragment,null,options(eventOptions.length?eventOptions:[['','暂无可选考试']],selectedEvent,v=>{setWhich(eventBuckets.get(v)?.entries[0][0]||'');setArea('');},'考试日期与类型'),eventEntries.length>1&&same?options(paperOptions,session?.[0]||'',v=>{setWhich(v);setArea('');},'试卷 / 录分方式'):null);
   const recentControl=recentOptions.length?fold('各组最近成绩对比',h('div',{className:'cp-controls'},options([['','请选择'],...recentOptions],same?'':which,v=>{setWhich(v);setArea('');},'选择成绩类型'))):null;
   const selectedStatus=groups.length===0?'请选择至少一个班级或 SET。':groupsWithData.length===0?'所选班级或 SET 暂无可比的 '+d.defs[exam].label+' 成绩。':null;
   return h(React.Fragment,null,
     h('div',{className:'cp-tabs cp-navigation','aria-label':'班级视图'},pill('本场分析',mode==='compare',()=>setMode('compare')),pill('班级总览',mode==='home',()=>setMode('home'))),
     h('div',{hidden:mode!=='home'},h(Native,{students,attempts,onDetail})),
     mode==='compare'&&h('section',{className:'cp-panel','aria-label':'班级分析'},
       h('div',{className:'cp-mode','role':'group','aria-label':'按 SET 或按行政班查看'},
        ...[['set','按 SET 看'],['class','按行政班看']].map(([v,title])=>pill(title,group===v,()=>{if(group!==v){setGroup(v);setSelected(null);setWhich('');}}))),
       h('div',{className:'cp-class-controls'},
        h('div',{className:'cp-scope'},h('span',null,group==='set'?'考试时 SET':'考试时行政班'),
          groupNames.length>0?toggleGroups(groupNames.map(n=>[n,n]),groups,v=>{setSelected(v.length===groupNames.length?null:v);if(which.startsWith('recent:'))setWhich('');},group==='set'?'选 SET':'选行政班',false,true):h('p',{className:'cp-muted'},group==='set'?'没有可选 SET':'没有可选行政班')),
        levelsControl,sittingControl),
       !same&&h('button',{className:'cp-tab',type:'button',onClick:()=>{setWhich('');setArea('');}},'返回单场分析'),
       !seed&&hasHistorical?h('div',null,h('p',{role:'status'},'这些旧成绩没有场次，仍可在历史记录查看。'),
          h('button',{className:'cp-tab',type:'button',onClick:()=>setMode('home')},'看班级总览')):!seed?h('p',{role:'status'},same&&possible.length?(selectedStatus||'所选班级或 SET 暂无可比场次。'):'暂无 '+d.defs[exam].label+' 成绩。'):h(React.Fragment,null,
       !same&&h('p',{className:'cp-muted'},'各组试卷可能不等难，分差不能直接视为水平差。'),
       same&&recordsFor(session).duplicates>0&&h('p',{className:'cp-muted'},'同场有重复成绩 '+recordsFor(session).duplicates+' 人，暂不纳入比较。'),
       same&&unassigned.has(session[0])&&h('p',{className:'cp-muted'},'本场有多种计分口径，'+unassigned.get(session[0])+' 人的缺考记录不分配到单个记录组。'),
       !same&&groupsWithData.length>0&&h('p',{className:'cp-muted'},groupsWithData.map(n=>{
         const groupRecords=groupEntries.get(n)[1],first=groupRecords.find(a=>a.status!=='absent');
         return n+'：'+detailLabel(first);
       }).join('；')),
       curriculum.length>0&&h('div',{className:'cp-head'},h('div',{className:'cp-tabs','aria-label':'班级科目'},...curriculum.map(x=>pill(x.label,x.id===section?.id,()=>setArea(x.id))),pill('各科得分',!section,()=>setArea('whole'))),records.length>0&&line(threshold,setThreshold)),
       selectedStatus?h('p',{role:'status'},selectedStatus):h(React.Fragment,null,
         h('div',{className:'desk-summary',role:'status'},
           h('strong',null,(same?'本场 '+people(peers)+' 人 · ':'')+'当前统计 '+count+' 人'),
           h('span',null,groupsWithData.join('、')+(within.length>count?' · 缺考 '+(within.length-count)+' 人':'')),
           same&&eventEntries.length>1&&h('span',null,'试卷或计分方式未确认一致，已分开统计。可在上方切换。')),
         !curriculum.length&&h('p',{className:'cp-muted'},'仅显示已录入的科目成绩，不推算 Part。'),
         h('section',{className:'cp-block cp-bars','aria-label':'各组得分对比'},h('h4',null,records.length?'Part 得分对比':'各科得分对比'),
           ...measures.map(m=>h('section',{key:m.id,className:'cp-compare-part'},h('h3',null,m.label),
             groupsWithData.map((g,i)=>{const z=byMetric.get(m.id).get(g);return h('div',{key:g},bar(g,z.mean,m.end||100,(truth(z.mean)?fmt(z.mean)+(m.unit||'%'):'未记录')+' · '+z.n+'/'+z.denominator+' 人',palette[i%palette.length]),
               z.absent>0&&h('small',{className:'cp-muted'},'缺考 '+z.absent+' 人'));})))),
         measures.length>0&&fold('学生成绩明细 · '+within.length+' 人',
           h('div',{className:'desk-matrix'},h('table',null,
             h('thead',null,h('tr',null,h('th',null,'学生'),...measures.map(m=>h('th',{key:m.id},records.length?'Part '+m.part:m.label)))),
             h('tbody',null,within.map(row=>h('tr',{key:row.id},
               h('th',{scope:'row'},h('button',{type:'button',className:'text-button',onClick:()=>onDetail(row)},studentNames.get(row.studentId))),
               ...measures.map(m=>{const v=row.status==='absent'?null:measure(row,m);
                 return h('td',{key:m.id,className:records.length&&truth(v)&&v<threshold?'desk-low':''},
                   row.status==='absent'?'缺考':truth(v)?fmt(v)+(m.unit||'%'):'—')}))))))),
         records.length>0&&fold('教学建议与复查练习',(groupsWithData.length===1
           ? checklist(exam,section.id,records.map(m=>{const z=byMetric.get(m.id).get(groupsWithData[0]);return {...m,...z,value:z.mean};}),threshold,true)
           : h('section',{className:'cp-group-brief','aria-label':'各组优先复查'},h('h4',null,'各组优先复查'),
               ...groupsWithData.map(g=>{
                 const evidence=records.map(m=>{const z=byMetric.get(m.id).get(g);return {...m,...z,value:z.mean};});
                 const priorities=practiceOrder(evidence,threshold);
                 const status=priorities.length?'Part '+priorities[0].part+' '+weakRate(priorities[0].value,threshold)+(priorities.length>1?' · 共 '+priorities.length+' 项':''):
                   evidence.some(x=>truth(x.value))?'无低于线分项':'暂无有效分项';
                 return h('details',{key:g,className:'cp-group-evidence'},h('summary',null,h('strong',null,g),h('span',null,status)),checklist(exam,section.id,evidence,threshold,true));
               })))),
         records.length>0&&h(Distribution,{parts:records,groups:groupsWithData,readRows:n=>groupRows.get(n).rows,threshold}),
         records.length>0&&h(PartHistory,{parts:records,entries:same?scored.filter(([key])=>JSON.parse(key)[1]===d.structure(seed)):compatible,groupNames:groupsWithData,groupName}),
         same&&recentControl,
         fold('统计口径',h('p',{className:'cp-muted'},'按考试时归属统计。均分只计已录，缺考不计入分母。筛查线用于安排复查，不是剑桥达标线。'))))));

 }
 return {Student,Class};
}
