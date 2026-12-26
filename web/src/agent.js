'use strict';
// One day per scheduled item. A project links those items without owning a second copy of progress.
function requirePlan(ok,message,code='invalid'){
  if(!ok)throw Object.assign(new Error(message),{code});
}
function onlyFields(o,allowed,where){
  requirePlan(o&&typeof o==='object'&&!Array.isArray(o),where+' 需要一个对象');
  for(const k of Object.keys(o))requirePlan(allowed.includes(k),where+' 有未知字段 '+k);
}
function agentText(v,max,field){
  requirePlan(typeof v==='string'&&v.trim()&&v.trim().length<=max&&!/[\u0000-\u001f\u007f\ud800-\udfff]/u.test(v),field+' 需要 1–'+max+' 个字符，不能含控制字符');
  return v.trim();
}
function agentKey(v){
  requirePlan(typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(v),'id 需为 1–64 位英文字母、数字、点、短横或下划线，以字母或数字开头');
  return v;
}
function agentDate(d){
  if(d==='today')return today();
  if(d==='tomorrow')return tomorrow();
  requirePlan(typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&dayAdd(d,0)===d,'日期需为 YYYY-MM-DD、today 或 tomorrow');
  return d;
}
function agentClock(t){
  requirePlan(typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t),'时间请用本地 24 小时制 HH:mm');
  return toMin(t);
}
function readAgentMeta(m){
  if(m==null)return null;
  const data={id:agentKey(m.id)};
  if(m.projectId!=null){
    data.projectId=agentKey(m.projectId);
    data.projectTitle=agentText(m.projectTitle,60,'项目名');
    requirePlan(Number.isInteger(m.day)&&m.day>0&&m.day<=9999,'无效的项目天数');
    data.day=m.day;
  }
  return data;
}
const publicKey=t=>t.agent?.id||t.id;
const scheduled=()=>state.mine.filter(t=>t.plan).sort((a,b)=>dueAt(a)-dueAt(b));
function taskStatus(t){
  return completed(t)?'done':t.plan.status==='skipped'?'skipped':t.plan.date<today()?'missed':t.plan.status;
}
function taskInfo(t,details=true){
  const p=state.progress[t.id]||initial(),plan=t.plan;
  if(!plan)return {id:'@'+t.id,title:t.name,date:today(),myDay:true,start:null,end:null,status:p.finished?'done':'pending',step:p.finished?null:p.at+1,total:t.steps.length,next:p.finished?null:nextAction(t),starred:starred(t),steps:t.steps.map(s=>s.name),completed:p.done.map(n=>n+1)};
  return {id:publicKey(t),title:t.name,starred:starred(t),myDay:inDay(t),date:plan.date,start:hm(plan.start),end:hm(plan.end),category:plan.category,
    projectId:t.agent?.projectId,projectTitle:t.agent?.projectTitle,day:t.agent?.day,
    status:taskStatus(t),step:p.finished?null:p.at+1,total:t.steps.length,next:p.finished?null:nextAction(t),
    ...(details?{steps:t.steps.map(s=>s.name),completed:p.done.map(n=>n+1)}:{})};
}
function projectGroups(){
  const map=new Map();
  for(const t of scheduled()){
    const id=t.agent?.projectId;if(!id)continue;
    if(!map.has(id))map.set(id,{id,title:t.agent.projectTitle,items:[],done:0});
    const group=map.get(id);group.items.push(t);if(completed(t))group.done++;
  }
  return [...map.values()].sort((a,b)=>Number(a.done===a.items.length)-Number(b.done===b.items.length));
}
function orderedWork(){
  const items=scheduled().filter(t=>['pending','started'].includes(taskStatus(t)));
  const now=Date.now(),date=today();
  const rank=t=>{
    if(t.plan.date!==date)return 5;
    if(t.plan.status==='started'&&t.id===state.active)return 0;
    if(dueAt(t)<=now&&atDate(date,t.plan.end)>now)return 1;
    if(t.plan.status==='started')return 2;
    return dueAt(t)<=now?3:4;
  };
  return items.sort((a,b)=>rank(a)-rank(b)||dueAt(a)-dueAt(b));
}
function agentSteps(list,fallback){
  if(list===undefined)return fallback;
  requirePlan(Array.isArray(list)&&list.length>=1&&list.length<=50,'每件任务需要 1–50 个步骤');
  return list.map((s,i)=>{
    if(typeof s==='string')return step(agentText(s,80,'第 '+(i+1)+' 步'));
    onlyFields(s,['name','hint','tiny','seconds'],'步骤');
    requirePlan(s.seconds===undefined||timeOptions.includes(s.seconds),'计时可选 0、15、30、60、120、300 或 600 秒');
    return step(agentText(s.name,80,'步骤'),s.hint===undefined?'':agentText(s.hint,180,'提示'),s.tiny===undefined?'':agentText(s.tiny,100,'更小的动作'),s.seconds??30);
  });
}
function expandAgentPlan(payload){
  onlyFields(payload,['tasks','projects'],'计划');
  const result=[],keys=new Set(),groups=new Set();
  const fields=['id','title','date','start','end','duration','steps','category'];
  function add(o,meta,date,defaults={}){
    const key=agentKey(meta.id);
    requirePlan(!keys.has(key),'同一批计划中有重复 id '+key,'duplicate');
    keys.add(key);
    requirePlan(result.length<500,'一次最多安排 500 件任务');
    const title=agentText(o.title,60,'任务名'),info=planDetails(title);
    const start=agentClock(o.start??defaults.start);
    requirePlan(!(o.end!==undefined&&o.duration!==undefined),key+' 的 end 和 duration 只需给一个');
    const span=o.duration??defaults.duration??20;
    requirePlan(Number.isInteger(span)&&span>0&&span<=1439,key+' 的 duration 应为正整数分钟');
    const end=o.end===undefined?start+span:agentClock(o.end);
    requirePlan(start<end&&end<=1439,key+' 的结束时间应晚于开始时间且不跨天');
    const category=o.category??defaults.category??(meta.projectId?'work':info.category);
    requirePlan(typeof category==='string'&&Object.hasOwn(scheduleNames,category),key+' 的分类无效');
    const item=makeSaved({...info,name:title,category,start,end,steps:agentSteps(o.steps,info.steps)},agentDate(date));
    item.agent=readAgentMeta(meta);result.push(item);
  }
  const tasks=payload.tasks===undefined?[]:payload.tasks,projects=payload.projects===undefined?[]:payload.projects;
  requirePlan(Array.isArray(tasks)&&Array.isArray(projects),'tasks 和 projects 都需要数组');
  for(const t of tasks){
    onlyFields(t,[...fields,'repeat'],'短期任务');
    const id=agentKey(t.id),first=agentDate(t.date),count=t.repeat===undefined?1:t.repeat;
    requirePlan(Number.isInteger(count)&&count>=1&&count<=365,'repeat 为 1–365 个自然日');
    for(let i=0;i<count;i++)add(t,{id:count===1?id:id+'.'+(i+1)},dayAdd(first,i));
  }
  for(const project of projects){
    onlyFields(project,['id','title','startDate','startDay','start','duration','category','days'],'项目');
    const projectId=agentKey(project.id),projectTitle=agentText(project.title,60,'项目名称');
    requirePlan(!groups.has(projectId),'重复的项目 id '+projectId,'duplicate');groups.add(projectId);
    const first=agentDate(project.startDate);
    const offset=project.startDay===undefined?1:project.startDay;
    requirePlan(Number.isInteger(offset)&&offset>=1&&offset<=9999,'startDay 从第 1 天开始');
    if(project.start!==undefined)agentClock(project.start);
    requirePlan(Array.isArray(project.days)&&project.days.length>=1&&project.days.length<=365,projectId+' 需要 1–365 天的安排');
    let prev='';
    project.days.forEach((day,i)=>{
      onlyFields(day,fields,'项目第 '+(i+1)+' 天');
      const date=day.date===undefined?(i?dayAdd(prev,1):first):agentDate(day.date);
      requirePlan(date>=first&&date>prev,'项目中的日期需依次递增，一天的多个动作放入 steps');
      prev=date;
      add(day,{id:day.id===undefined?projectId+'.'+(offset+i):agentKey(day.id),projectId,projectTitle,day:offset+i},date,project);
    });
  }
  requirePlan(result.length,'没有待安排的任务');
  return result;
}
function mergeAgentPlan(payload,opts={}){
  const items=expandAgentPlan(payload),incoming=new Map(),all=new Map(scheduled().map(t=>[publicKey(t),t]));
  const changed=[],created=[],unchanged=[],conflicts=[];
  const matches=t=>JSON.stringify([t.name,t.plan.date,t.plan.start,t.plan.end,t.plan.category,t.steps,t.agent]);
  for(const t of items){
    const id=t.agent.id,old=all.get(id);
    if(old){
      requirePlan(old.agent&&old.agent.projectId===t.agent.projectId,'id 与其他任务冲突 '+id,'conflict');
      if(matches(old)===matches(t)){unchanged.push(id);continue}
      requirePlan(opts.update,id+' 已存在。请先查询，确认要修改后使用 --update','conflict');
      const progress=state.progress[old.id];
      requirePlan(old.plan.status==='pending'&&!completed(old)&&!progress?.timer&&!progress?.done?.length&&!progress?.level,
        id+' 已开始、完成或跳过，已保护原有进度','protected');
      t.id=old.id;changed.push(id);
    }else created.push(id);
    requirePlan(t.plan.date>=today(),id+' 的日期早于今天');
    incoming.set(id,t);
  }
  const slots=scheduled().filter(t=>!incoming.has(publicKey(t)));
  for(const [id,t] of incoming){
    for(const q of slots){
      if(t.agent.projectId&&t.agent.projectId===q.agent?.projectId){
        requirePlan(q.agent.projectTitle===t.agent.projectTitle&&q.agent.day!==t.agent.day,'同项目名称须一致，项目日序号不得重复','conflict');
        requirePlan(t.agent.day>q.agent.day?t.plan.date>q.plan.date:t.plan.date<q.plan.date,'项目不同天的日期应按先后排列','conflict');
      }
      if(q.plan.date!==t.plan.date||completed(q)||q.plan.status==='skipped')continue;
      if(t.plan.start<q.plan.end&&q.plan.start<t.plan.end&&conflicts.length<25)
        conflicts.push({id,with:publicKey(q),date:t.plan.date});
    }
    slots.push(t);
  }
  if(conflicts.length&&!opts.allowOverlap)throw Object.assign(new Error('时段重叠，请调整时间或明确允许重叠'),{code:'overlap',conflicts});
  for(const t of incoming.values())if(all.has(t.agent.id)){
    if(all.get(t.agent.id).plan.date!==t.plan.date&&state.marks[t.id]){
      delete state.marks[t.id].day;delete state.marks[t.id].out;
    }
    delete state.progress[t.id];
  }
  state.mine=[...incoming.values(),...state.mine.filter(t=>!t.plan||!incoming.has(publicKey(t)))];
  return {created,updated:changed,unchanged,conflicts,tasks:items.map(t=>taskInfo(incoming.get(t.agent.id)||all.get(t.agent.id),false))};
}
function completeScheduled(t,expected){
  requirePlan(t&&(t.plan||inDay(t)),'找不到这件任务','not_found');
  const p=progress(t.id);
  requirePlan(Number.isInteger(expected)&&expected>=1&&expected<=t.steps.length,'需要当前步骤序号，从 1 开始');
  if(p.done.includes(expected-1)||p.finished)return {unchanged:true,task:taskInfo(t,false)};
  requirePlan(t.plan?.status!=='skipped'&&p.at===expected-1,'任务进度有变化，请重新查询','conflict');
  requirePlan(!p.level,'这件事正在做更小的动作，请在主窗口继续','protected');
  advance(t.id);
  return {task:taskInfo(t,false)};
}
function runAgent(request){
  const {command,options={}}=request;
  const args=request.args||[];
  const find=()=>scheduled().find(t=>publicKey(t)===args[0]);
  if(command==='list'){
    const d=args[0]==='all'?null:agentDate(args[0]||'today');
    const picks=(!d||d===today())&&!options.project?dayItems().filter(t=>!t.plan):[];
    const selected=t=>!d||t.plan.date===d||d===today()&&inDay(t);
    return {tasks:scheduled().filter(t=>selected(t)&&(!options.project||t.agent?.projectId===options.project)).concat(picks).map(t=>taskInfo(t))};
  }
  if(command==='projects')return {projects:projectGroups().map(g=>({id:g.id,title:g.title,done:g.done,total:g.items.length,days:g.items.map(t=>taskInfo(t,false))}))};
  if(command==='next'){const next=noteTasks()[0];return {task:next?taskInfo(next):null}}
  if(command==='apply'||command==='check'){
    const result=mergeAgentPlan(request.plan,options);
    if(state.prefs.note==null)state.prefs.note=true;
    return {...result,dryRun:command==='check',note:state.prefs.note};
  }
  if(command==='done')return completeScheduled(args[0]?.startsWith('@')?dayItems().find(t=>!t.plan&&'@'+t.id===args[0]):find(),Number(args[1]));
  if(command==='move'){
    const t=find();requirePlan(t,'没有该任务','not_found');
    const date=agentDate(args[1]),start=agentClock(args[2]),p=t.plan;
    const end=args[3]===undefined?start+(p.end-p.start):agentClock(args[3]);
    requirePlan(date>=today()&&start<end&&end<=1439,'新时段应在今天或之后，不跨天');
    if(date===p.date&&start===p.start&&end===p.end&&p.status!=='skipped')return {unchanged:true,task:taskInfo(t,false)};
    requirePlan(!completed(t)&&p.status!=='started'&&!state.progress[t.id]?.timer,'进行中或已完成的任务不能改期','protected');
    const conflicts=planned(date).filter(q=>q!==t&&!completed(q)&&q.plan.status!=='skipped'&&q.plan.start<end&&q.plan.end>start).map(publicKey);
    if(conflicts.length&&!options.allowOverlap)throw Object.assign(new Error('新时段与已有任务冲突'),{code:'overlap',conflicts});
    Object.assign(p,{date,start,end,status:'pending'});
    if(state.marks[t.id]){delete state.marks[t.id].day;delete state.marks[t.id].out}
    return {task:taskInfo(t,false),conflicts};
  }
  if(command==='skip'){
    const t=find();requirePlan(t,'没有该任务','not_found');
    requirePlan(!completed(t)&&t.plan.status!=='started','进行中或已完成的任务不能跳过','protected');
    if(state.marks[t.id])delete state.marks[t.id].day;
    t.plan.status='skipped';return {task:taskInfo(t,false)};
  }
  if(command==='note'){
    requirePlan(['show','hide','status'].includes(args[0]),'note 需要 show、hide 或 status');
    if(args[0]!=='status')state.prefs.note=args[0]==='show';
    return {visible:!!state.prefs.note};
  }
  if(command==='open')return {opening:true};
  throw Object.assign(new Error('未知命令'),{code:'invalid'});
}
