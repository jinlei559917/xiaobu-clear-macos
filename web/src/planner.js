'use strict';
// Pure local date, scheduling and Chinese text parsing. Dates roll by calendar day.
const dayAdd=(key,n)=>{
  const [y,m,d]=key.split('-').map(Number);
  return dayKey(new Date(y,m-1,d+n,12));
};
const tomorrow=()=>dayAdd(today(),1);
const atDate=(date,minute)=>{
  const [y,m,d]=date.split('-').map(Number);
  return new Date(y,m-1,d,0,minute,0,0).getTime();
};
const hm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const toMin=v=>Number(v.slice(0,2))*60+Number(v.slice(3,5));
const scheduleNames={home:'家务',mug:'照顾自己',pen:'创作',work:'工作学习',people:'联系与约定',leaf:'日常事务'};
const windowsCN={
 '凌晨':300,'清早':420,'一早':420,'清晨':420,'早餐前':420,'起床后':480,'早起':450,'早上':480,'早晨':480,'早餐后':510,'早饭后':510,'上午':540,'午前':660,'午饭前':690,'午餐前':690,'中午':720,'正午':720,'午后':810,'午饭后':780,'午餐后':780,'下午':840,'傍晚':1050,'下班后':1110,'晚上':1140,'晚饭后':1170,'晚餐后':1170,'夜里':1260,'夜晚':1260,'睡前':1290,'半夜':0
};
const numCN='[0-9零〇一二两三四五六七八九十]+';
const slotCN='(?:'+Object.keys(windowsCN).join('|')+')';
const clockCN='(?:'+numCN+'(?:点|时)(?:钟|整(?!理)|半|一刻|三刻|'+numCN+'(?:分(?!钟))?)?|[0-9]{1,2}:[0-9]{1,2}(?:[AaPp][Mm])?)';
const clockFull='(?:'+slotCN+'?'+clockCN+'|'+slotCN+')';
const findTime=new RegExp('(?:'+slotCN+'?'+numCN+'(?=(?:到|至|[-~—])'+clockCN+')|'+clockFull+')(?:左右|钟)?(?:(?:到|至|[-~—])'+clockFull+')?','g');
function readNum(s){
  if(!s)return 0;
  if(/^\d+$/.test(s))return +s;
  const nums=s.replace(/两/g,'二').replace(/〇/g,'零').replace(/[零一二三四五六七八九]/g,c=>'零一二三四五六七八九'.indexOf(c));
  if(!nums.includes('十'))return +nums;
  const [a,b]=nums.split('十');
  return (+a||1)*10+(+b||0);
}
function readClock(token,carry){
  const hint=token.match(new RegExp('^'+slotCN))?.[0]||'';
  let band=hint||carry||'';
  let v=token.slice(hint.length).replace(/左右|钟|整/g,'');
  if(!v)return {minute:windowsCN[band],band,loose:true};
  if(/pm$/i.test(v))band='下午';if(/am$/i.test(v))band='早上';
  const [h,m]=v.replace(/(am|pm|分)/gi,'').split(/[点时:]/);
  let hour=readNum(h),minute=m==='半'?30:m==='一刻'?15:m==='三刻'?45:readNum(m);
  if(!Number.isInteger(hour)||hour>23||!Number.isInteger(minute)||minute>=60)return null;
  const start=windowsCN[band]??0;
  if(band&&start>=720&&hour>0&&hour<12&&!(start===720&&hour>5))hour+=12;
  if(hour===12&&/^(凌晨|半夜|早上|夜里|晚上)$/.test(band))hour=0;
  return {minute:hour*60+minute,band,loose:false};
}
function timeToken(t,carry){
  const [a,b]=t.split(/到|至|[-~—]/);
  const start=readClock(a,carry);
  if(!start)return null;
  if(b){
    const end=readClock(b,start.band||((start.minute>=720)?'下午':''));
    if(!end||end.minute<=start.minute)return {...start,invalidEnd:true};
    start.end=end.minute;
  }
  return start;
}
const durationRx=new RegExp('(?:('+numCN+')个半小时|半(?:个)?小时|('+numCN+')个?小时(?:('+numCN+')分钟)?|('+numCN+')分钟|一刻钟)(?:左右)?');
function actionText(text){
  return text.replace(/^(?:那就|那我|我(?:还)?(?:希望|打算|想要|想|计划|需要|要|得|会|可以)?|想让我|想要|想|叫我|希望|需要|明天|明日|今天|请|麻烦|帮我(?:安排|计划|排一下|提醒)?|给我(?:安排|提醒)|记得|提醒我|安排一下|计划|打算|还有|接着|然后|接下来|再去|再|还要|要|先去|先|就|做一下|做个|在|的|去(?=洗|收|打扫|剪|写|做|看书)|大概|差不多|大约|左右|之前|的时候|开始|吧|[，,、：:\s])+/, '').replace(/(?:吧|呢|好了|即可|就行|一下子|[，,、：:\s])+$/,'').trim();
}
const durations={room:20,desk:10,water:5,walk:20,make:45,after:10,dishes:15,rubbish:10,laundry:15,hang:10,fold:10,bed:10,floor:20,food:25,wash:10,shower:20,sleep:15,edit:45,write:30,reply:10,learn:30,buy:40,bathroom:20,sort:15,plants:10,parcel:15,sheet:15,cook:40,phone:10,work:30};
function planDetails(name){
  const simplified=name.replace(/看(?:一?会儿?|几页|本)书/,'看书').replace(/视频剪|剪素材|剪一段片|剪个片/,'剪辑').replace(/发个?信息|发个?短信|回个?微信/,'回消息').replace(/打扫(?:一下)?(卧室|屋子|客厅|房间)/,'收拾房间');
  let t=suggest(simplified);t.name=name;
  let kind=catalog.find(k=>k.steps[0].name===t.steps[0].name)?.id||'';
  let category=['work','learn'].includes(kind)?'work':['phone','reply'].includes(kind)?'people':t.group;
  let duration=durations[kind]||20;
  const set=(cat,pic,minutes,...steps)=>{
    category=cat;duration=minutes;
    t={name,pic,group:cat==='people'||cat==='work'?'leaf':cat,steps:steps.map((s,i)=>step(s,i===0?'先做这一步。准备好再继续。':'',i===0?'看一眼要用的东西':'',i===0?30:60))};
  };
  if(/起床|起身|起来了/.test(name)){
    set('mug','bed',10,'先把眼睛睁开一会儿','慢慢坐起来，双脚放稳','拉开窗帘或打开灯');
   }else if(/打扫卫生$|搞卫生|大扫除/.test(name)){
    set('home','desk',25,'挑一块最想清理的地方','把这一小块的杂物移开','用抹布或扫帚清理这一块','把用过的工具放好');
  }else if(/收集素材|搜.*素材|整理.*素材|找素材|选素材/.test(name)){
    set('pen','art',25,'打开素材文件夹或素材库','按用途建一个文件夹','先挑一份能用的素材','标记或保存选好的素材');
  }else if(/上班|下班|接孩子|接小孩|接人|接.*放学|送.*上学/.test(name)){
    set('work','walk',30,'确认要去的地方和路线','拿好手机、钥匙和随身物品','穿鞋，准备出发');
  }else if(/看电影|听歌|听音乐|追剧|玩游戏|看剧|看电视/.test(name)){
    set('mug','rest',40,'选一个舒服的地方','打开喜欢的内容','给自己一点不需要产出的时间');
  }else if(/会议|开会|例会|面试|培训|上课/.test(name)){
    set('work','paper',45,'打开日程或通知，确认地点','把要用的材料放到手边','到场或进入线上会议','记下一件接下来要做的事');
  }else if(/聚餐|约会|见面|见朋友|朋友.*吃饭|探望|拜访|看望/.test(name)){
    set('people','walk',60,'确认见面的时间和地点','看一眼路线或联系对方','带好手机和钥匙，准备出发');
  }else if(/购物|超市|采购|买菜|买点|买[\u4e00-\u9fa5]{1,10}$/.test(name)){
    set('leaf','bag',35,'写下最要紧的一样东西','看看还缺什么','带好购物袋或打开购物清单','买好需要的东西，核对一遍');
  }else if(/跑步|运动|健身|瑜伽|跳绳|训练|骑车|游泳|拉伸|健步/.test(name)){
    set('mug','walk',30,'拿出要穿的衣服或鞋子','准备好水，活动一下身体','按舒服的节奏先动一分钟','按自己的状态继续，结束后休息');
  }else if(/拍摄|拍视频|拍照|拍片|拍个视频/.test(name)){
    set('pen','art',40,'想一个要拍的画面','拿出设备，确认电量和空间','先拍一小段试试','看一遍，保留想用的素材');
  }else if(/发作品|发视频|发布|上传|投稿/.test(name)&&!/(发布后|数据|流量)/.test(name)){
    set('pen','art',20,'打开准备发布的文件','检查画面和声音','写下标题，再核对发布范围','确认后自行发布或保存草稿');
  }else if(/汇报|报告|总结|报表|合同|交稿|作业|方案|文档|PPT|课件|简历|客户|上交|项目|报销|工作|考试|复习|英语/i.test(name)){
    set('work','paper',40,'打开要用的文件或资料','找出最先能做的一小项','专心处理这一小项','检查并保存，记下下一项');
  }else if(/预约|办证|办事|银行|医院|复诊|看病|看医生|挂号|牙医|领证|理发|剪个?头发|寄快递/.test(name)){
    set('leaf','bag',45,'确认办理时间和地点','把需要的凭证或材料放好','看一眼路线或打开办理页面','办完记下需要留意的下一件事');
  }else if(/遛狗|遛弯儿|喂猫|喂狗|铲屎/.test(name)){
    set('leaf','walk',15,'拿起需要的宠物用品','先做好眼前这一件事','把用过的东西放回原处');
  }else if(!kind){
    const subject=name.slice(0,26);
    set('leaf','paper',20,'为「'+subject+'」准备一样东西','把需要的东西放到手边','先用一分钟试着做「'+subject+'」','看一眼进度，决定继续还是停下');
  }
  return {...t,category,duration};
}
const defaultSlot=name=>/起床|早饭|早餐|刷牙|洗漱|晨跑/.test(name)?480:/午饭|午餐/.test(name)?720:/晚餐|晚饭/.test(name)?1080:/洗澡|睡觉|睡前|准备休息/.test(name)?1290:0;
function splitActions(text){
  const verb='(?:去|打扫|洗|收拾|整理|买|拿|寄|取|回|打|倒|读|剪|写|开会|做|准备|看|跑|运动|散步|健身|吃|喝|拖|扫|复习|学习|拍|清理|换|联系|给|叠|晾|晒|擦|睡|出门|浇|刷牙|画|逛|完成|处理|发|修改|打理|修|遛|做饭|约|去|背|上课|打印)';
  return text.split(new RegExp('(?:然后再?|之后再?|接着|接下来|再去|还要|还得|另外|并且|顺便|最后|同时|再(?='+verb+')|(?:和|以及|还有|并)(?='+verb+')|[、，,。！？!；;\\n]+)')).map(actionText).filter(s=>s&&!/^(?:嗯|呃|好的|啊|好|一下|有几件事|这些|如下|还有|做这些事|有些事|定在|安排在|从|到|大约|要做的事情|要做的事)$/.test(s));
}
function parsePlans(raw,date,occupied=[]){
  let text=raw.normalize('NFKC').replace(/明早/g,'明天早上').replace(/明晚/g,'明天晚上').replace(/今晚/g,'今天晚上')
    .replace(/(\d)\s*[:：]\s*(\d)/g,'$1:$2').replace(/([0-9])\s+(am|pm)/gi,'$1$2')
    .replace(/(?:洗漱|刷牙|洗脸|买菜|起床|洗碗|晨跑)(?=吃早饭|吃早餐|刷牙|喝水|做饭|洗漱|倒垃圾|跑步)/g,'$&，')
    .replace(/([一-龥])\s+(?=洗衣服|打扫|整理|倒垃圾|洗碗|开会|健身|写作|收拾|跑步|散步|买菜|剪视频|写文案|扫地|做饭)/g,'$1，')
    .replace(/[\t ]+/g,'').replace(/明天|明日|今天/g,'').replace(/星期[一二三四五六日天]/g,'')
    .replace(/(\d{1,2}):(\d{2}):00/g,'$1:$2').replace(/(早上|上午|下午|晚上|中午|傍晚)(\d{1,2})(?![0-9:点时分个])/g,'$1$2点')
    .replace(/第[0-9一二三四五六七八九十]+件(?:事)?(?:情)?(?:是)?[:，,]?/g,'，')
    .replace(/(?:我(?:要|想|打算)?|需要)?(?:做|有|安排)?(?:以下这些|以下几件|这些|这几件|以下|[0-9一二三四五六七八九十几]+件)(?:事情|事)(?:要做)?[:，,。]?/g,'，')
    .replace(/(做|喝|吃|买|看|学|读|弄|干|带)一点/g,'$1一些')
    .replace(/小时/g,'小時');
  // Normalize a time that follows its action before splitting runs without punctuation.
  text=text.split(/([，,。；;\n、])/).map(chunk=>{
    const marks=[...chunk.matchAll(findTime)];
    if(marks.length!==1||marks[0].index===0)return chunk;
    const m=marks[0],tail=chunk.slice(m.index+m[0].length);
    const before=chunk.slice(0,m.index).replace(/(?:安排在|放在|定在|时间是|放到|安排到|定到|从|到|在|于|大概|大约|差不多)$/,'');
    if(actionText(before)&&/^(?:左右|开始|做|去|再做|吧|前|后)?$/.test(tail))return m[0]+before;
    return chunk;
  }).join('');
  const tokens=[...text.matchAll(findTime)],items=[],warnings=[];
  let activeBand='';
  const addChunk=(chunk,slot)=>{
    chunk=chunk.replace(/時/g,'时').replace(/(?:安排在|放在|定在|时间是|放到|安排到|定到|从|到|在|于|大概|大约|差不多)$/,'');
    const original=slot,deadline=slot&&/^(?:之前|以前|前(?!往))/.test(chunk);
    if(deadline)chunk=chunk.replace(/^(?:之前|以前|前)/,'');
    const beginIndex=items.length;
    const actions=splitActions(chunk);
    for(const action of actions){
      if(/^(?:不要|不用|别|不想|取消|不需要|不去|不做|暂时不|先不|不再|别再)/.test(action)){warnings.push('已略过“'+action+'”，请核对一下。');continue}
      const len=action.match(durationRx);
      const minutes=len?(len[1]?readNum(len[1])*60+30:len[2]?readNum(len[2])*60+readNum(len[3]):len[4]?readNum(len[4]):len[0].includes('刻')?15:30):0;
      let name=actionText(action.replace(durationRx,'').replace(/^(?:花|用|留出|留|用时|持续|大概|预计|花费)(?=来|去|做|整理|收拾|洗|跑|剪|写|看|学|拍|打扫)/,'').replace(/^(来|进行)/,'').replace(/(?:大概|预计|用时|持续|花费|需要|大约|左右)$/,''));
      if(!name){if(minutes&&items.length)items[items.length-1].duration=minutes;continue}
      if(name.length>60){warnings.push('有一段话超过 60 字，请用逗号分开再试。');continue}
      const detail=planDetails(name);
      const entry={...detail,slot:slot&&{...slot},duration:minutes||detail.duration,stated:!!minutes};
      items.push(entry);
      if(slot)slot={minute:slot.minute,loose:true,follow:true,band:slot.band};
    }
    const batch=items.slice(beginIndex);
    if(!batch.length||!original)return;
    if(deadline&&original.end==null){
      const needed=batch.reduce((n,v)=>n+v.duration,0);
      original.end=original.minute;
      original.minute=Math.max(0,original.end-needed);
    }
    if(original.end!=null){
      const total=original.end-original.minute;
      if(total<batch.length){
        warnings.push('指定的时段不够放下所有事情，请调整。');return;
      }
      // When one range covers several actions, split that range rather than running past it.
      const weight=batch.reduce((n,v)=>n+v.duration,0);
      let pos=original.minute,used=0;
      for(let k=0;k<batch.length;k++){
        const v=batch[k];used+=v.duration;
        const end=k===batch.length-1?original.end:Math.min(original.end-(batch.length-k-1),Math.max(pos+1,original.minute+Math.round(total*used/weight)));
        v.slot={minute:pos,loose:false,division:batch.length>1||deadline,exactRange:true};
        v.duration=end-pos;pos=end;
      }
    }
  };
  const first=tokens.length?text.slice(0,tokens[0].index):text;
  if(first)addChunk(first,null);
  for(let i=0;i<tokens.length;i++){
    const token=tokens[i],slot=timeToken(token[0],activeBand);
    if(slot&&!slot.loose&&slot.minute<360&&/^(上午|早上|早晨)$/.test(activeBand)&&!new RegExp('^'+slotCN).test(token[0])&&!/am/i.test(token[0])){
      slot.minute+=720;if(slot.end)slot.end+=720;slot.band='下午';
    }
    if(slot?.invalidEnd||!slot)warnings.push('“'+token[0]+'”的时间需要你确认，已给出可修改的建议。');
    if(slot)activeBand=slot.band||'';
    const rawPart=text.slice(token.index+token[0].length,tokens[i+1]?.index);
    if(!actionText(rawPart).replace(/[\n,，。；;]/g,'')&&i<tokens.length-1)continue;
    addChunk(rawPart,slot);
  }
  const reserved=occupied.map(v=>[v.start,v.end]);
  for(const i of items)if(i.slot&&!i.slot.loose)reserved.push([i.slot.minute,i.slot.minute+i.duration]);
  let cursor=540;
  for(const item of items){
    const s=item.slot,exact=s&&!s.loose;
    let m=exact?s.minute:s?.follow?cursor:s?.minute||defaultSlot(item.name)||cursor;
    let length=Math.min(1439,Math.max(1,item.duration));
    if(!exact){
      if(date===today())m=Math.max(m,Math.ceil((Date.now()-atDate(date,0)+120000)/300000)*5);
      for(let i=0;i<=reserved.length;i++){
        const conflict=reserved.find(([a,b])=>m<b&&m+length>a);
        if(!conflict)break;
        m=conflict[1]+10;
      }
    }
    if(m+length>=1440){
      warnings.push('有时段接近午夜，请检查结束时间。');
      if(m>=1439)m=1410;
      length=1439-m;
    }
    item.start=m;item.end=m+length;
    item.kind=s?.division?'分配':exact?'指定':s?.band?'按时段':'建议';
    reserved.push([m,m+length]);cursor=Math.ceil((m+length+10)/5)*5;
    delete item.duration;delete item.slot;delete item.stated;
  }
  if(items.length>40)warnings.push('这次先排了前 40 件，剩余的可以再添加。');
  return {items:items.slice(0,40).sort((a,b)=>a.start-b.start),warnings:[...new Set(warnings)]};
}
function cleanPlan(p){
  if(!p)return null;
  if(!/^\d{4}-\d\d-\d\d$/.test(p.date)||dayAdd(p.date,0)!==p.date||
     !Number.isInteger(p.start)||!Number.isInteger(p.end)||p.start<0||p.end>1439||p.end<=p.start||
     !['pending','started','skipped'].includes(p.status)||typeof p.category!=='string'||!Object.hasOwn(scheduleNames,p.category))
    throw new Error('日程格式有误');
  return {date:p.date,start:p.start,end:p.end,category:p.category,status:p.status};
}
