/* Lingo 英语冒险 — 核心逻辑（普通 script，配合 data.js，file:// 可用） */
'use strict';

/* ---------- 状态与存储 ---------- */
const KEY = 'lingo_adv_state_v1';
const TASK_DEFS = [
  {id:'newWords',name:'新学单词',goal:20,reward:10},
  {id:'review',name:'复习单词',goal:30,reward:10},
  {id:'listen',name:'听力挑战',goal:10,reward:10},
  {id:'spell',name:'拼写挑战',goal:10,reward:10},
  {id:'test',name:'综合测试',goal:1,reward:10}
];
const REVIEW_DAYS=[1,3,7,15,30]; // 连续记住 1/2/3/4/5+ 次后的基础间隔天数
function fmtDate(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function todayStr(){return fmtDate(new Date());}
function newDaily(){return {date:todayStr(),xp:0,coins:0,tasks:{newWords:0,review:0,listen:0,spell:0,test:0},taskPaid:{},chest:false};}
function freshWord(){return {level:0,status:1,right:0,wrong:0,due:0,seen:todayStr(),
  streak:0,difficulty:1,interval:0,forgets:0,last:'',lastOk:null};}
/* ---------- 远征元进度（v5）：星尘 / 词灵 / 营地 / 章节 / 无尽塔 / 图鉴 / 委托 / 战绩 / 可续远征 ---------- */
function defaultMeta(){
  return {v:5,stardust:0,
    spirits:{heal:{level:1,xp:0},crit:{level:1,xp:0},shield:{level:1,xp:0}},
    unlocked:['heal','crit','shield'],
    upgrades:{hp:0,energy:0,heal:0,startRelic:0,reroll:0,dust:0},
    chapters:{},endless:{best:0,bestScore:0,runs:0},
    runs:0,wins:0,seenRelics:{},lastTeam:['heal','crit','shield'],activeRun:null,
    seenBosses:{},seenEnemies:{},helpSeen:false,
    quests:{claimed:{}},
    stats:{resonances:0,fourSets:0,reviewRuns:0,totalDust:0},
    history:[]};
}
function upgradeMeta(m){
  const d=defaultMeta();
  if(!m||typeof m!=='object')return d;
  m.v=5;
  m.stardust=typeof m.stardust==='number'&&isFinite(m.stardust)?Math.max(0,Math.floor(m.stardust)):0;
  m.spirits=(m.spirits&&typeof m.spirits==='object')?m.spirits:{};
  Object.keys(d.spirits).forEach(id=>{
    const s=m.spirits[id]||{};
    m.spirits[id]={level:Math.min(10,Math.max(1,Math.floor(s.level||1))),xp:Math.max(0,Math.floor(s.xp||0))};
  });
  const ids=['heal','crit','shield','owl','wolf','turtle'];
  m.unlocked=Array.isArray(m.unlocked)?m.unlocked.filter(x=>ids.includes(x)):d.unlocked.slice();
  if(!m.unlocked.length)m.unlocked=d.unlocked.slice();
  m.upgrades=Object.assign({},d.upgrades,m.upgrades&&typeof m.upgrades==='object'?m.upgrades:{});
  Object.keys(d.upgrades).forEach(k=>{m.upgrades[k]=Math.max(0,Math.floor(m.upgrades[k]||0));});
  m.chapters=(m.chapters&&typeof m.chapters==='object')?m.chapters:{};
  m.endless=Object.assign({},d.endless,m.endless&&typeof m.endless==='object'?m.endless:{});
  m.runs=Math.max(0,Math.floor(m.runs||0));m.wins=Math.max(0,Math.floor(m.wins||0));
  m.seenRelics=(m.seenRelics&&typeof m.seenRelics==='object')?m.seenRelics:{};
  m.lastTeam=Array.isArray(m.lastTeam)?m.lastTeam.filter(x=>m.unlocked.includes(x)).slice(0,3):d.lastTeam.slice();
  if(m.lastTeam.length<3)m.lastTeam=d.lastTeam.slice();
  m.activeRun=(m.activeRun&&typeof m.activeRun==='object'&&!Array.isArray(m.activeRun))?m.activeRun:null;
  m.seenBosses=(m.seenBosses&&typeof m.seenBosses==='object')?m.seenBosses:{};
  m.seenEnemies=(m.seenEnemies&&typeof m.seenEnemies==='object')?m.seenEnemies:{};
  m.helpSeen=!!m.helpSeen;
  m.quests=(m.quests&&typeof m.quests==='object')?m.quests:{};
  m.quests.claimed=(m.quests.claimed&&typeof m.quests.claimed==='object')?m.quests.claimed:{};
  m.stats=Object.assign({},d.stats,m.stats&&typeof m.stats==='object'?m.stats:{});
  Object.keys(d.stats).forEach(k=>{m.stats[k]=Math.max(0,Math.floor(m.stats[k]||0));});
  m.history=Array.isArray(m.history)?m.history.filter(x=>x&&typeof x==='object').slice(0,20):[];
  return m;
}
function defaultState(){return {v:3,xp:0,coins:0,level:1,streak:{count:0,lastDate:''},completed:{},daily:newDaily(),
  words:{},wrongBook:[],badges:[],history:{},blitzRight:0,lastChest:'',sound:true,freezeCards:0,meta:defaultMeta()};}
/* 旧进度补字段，不清空 XP/金币/课程完成度/单词统计 */
function upgradeState(s){
  if(!s||typeof s!=='object')return defaultState();
  // 补齐所有顶层字段：旧档缺 streak/daily 等字段时，renderTop/render 会直接抛错导致白屏
  const base=defaultState();
  s.xp=typeof s.xp==='number'&&isFinite(s.xp)?Math.max(0,s.xp):0;
  s.coins=typeof s.coins==='number'&&isFinite(s.coins)?Math.max(0,s.coins):0;
  s.level=typeof s.level==='number'&&isFinite(s.level)?Math.max(1,s.level):levelOf(s.xp);
  s.streak=(s.streak&&typeof s.streak==='object'&&typeof s.streak.count==='number'&&isFinite(s.streak.count))
    ?{count:Math.max(0,s.streak.count),lastDate:typeof s.streak.lastDate==='string'?s.streak.lastDate:''}
    :{count:0,lastDate:''};
  s.completed=(s.completed&&typeof s.completed==='object'&&!Array.isArray(s.completed))?s.completed:{};
  if(!s.daily||typeof s.daily!=='object'||!s.daily.tasks||typeof s.daily.tasks!=='object')s.daily=newDaily();
  else{
    const d=newDaily();
    s.daily.date=typeof s.daily.date==='string'?s.daily.date:d.date;
    s.daily.tasks=Object.assign(d.tasks,s.daily.tasks);
    s.daily.taskPaid=(s.daily.taskPaid&&typeof s.daily.taskPaid==='object')?s.daily.taskPaid:{};
    s.daily.xp=typeof s.daily.xp==='number'?s.daily.xp:0;
    s.daily.coins=typeof s.daily.coins==='number'?s.daily.coins:0;
    s.daily.chest=!!s.daily.chest;
  }
  s.badges=Array.isArray(s.badges)?s.badges:[];
  s.history=(s.history&&typeof s.history==='object'&&!Array.isArray(s.history))?s.history:{};
  s.blitzRight=typeof s.blitzRight==='number'&&isFinite(s.blitzRight)?s.blitzRight:0;
  s.lastChest=typeof s.lastChest==='string'?s.lastChest:'';
  s.words=s.words&&typeof s.words==='object'&&!Array.isArray(s.words)?s.words:{};
  s.wrongBook=Array.isArray(s.wrongBook)?s.wrongBook:[];
  Object.keys(s.words).forEach(en=>{
    const r=s.words[en]||{},base=freshWord();
    const num=(v,d)=>typeof v==='number'&&isFinite(v)?v:d;
    s.words[en]=Object.assign(base,r,{
      streak:num(r.streak,Math.max(0,num(r.right,0))),
      difficulty:num(r.difficulty,1),
      interval:num(r.interval,0),
      forgets:num(r.forgets,0),
      last:r.last||r.seen||'',
      lastOk:typeof r.lastOk==='boolean'?r.lastOk:null
    });
  });
  s.sound=typeof s.sound==='boolean'?s.sound:true;
  s.freezeCards=typeof s.freezeCards==='number'&&isFinite(s.freezeCards)?Math.max(0,Math.floor(s.freezeCards)):0;
  s.meta=upgradeMeta(s.meta);
  s.v=3;return s;
}
function loadState(){
  try{
    const raw=localStorage.getItem(KEY);
    if(raw){const s=JSON.parse(raw);if(s&&typeof s==='object'&&!Array.isArray(s))return upgradeState(s);}
    const old=JSON.parse(localStorage.getItem('lingo_quest_state_v1')||'null');
    if(old&&old.completed){
      const s=defaultState();s.xp=old.xp||0;s.coins=Math.floor(s.xp/10);
      s.completed=old.completed||{};s.streak=old.streak||{count:0,lastDate:''};
      s.level=levelOf(s.xp);return s;
    }
  }catch(e){}
  return defaultState();
}
let state=loadState();
function save(){
  try{
    /* 战斗脚本加载后，每次状态落盘都同步当前远征，刷新后可继续。 */
    if(typeof captureActiveRun==='function')captureActiveRun();
    localStorage.setItem(KEY,JSON.stringify(state));
  }catch(e){}
}
function ensureDaily(){if(state.daily.date!==todayStr())state.daily=newDaily();}

/* ---------- 通用工具 ---------- */
function shuffle(a, rng){
  const r = rng || Math.random; // 默认回退，兼容所有既有调用方
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
function seeded(n){let x=Math.sin(n*9301+49297)*233280;return x-Math.floor(x);}
/* 整数 LCG：纯整数运算，跨引擎一致，仅用于每日挑战。seeded() 保留但不再使用。 */
function makeRng(seed){
  let s = (seed >>> 0) || 1;
  return function(){
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
/* 种子 = 当天日期数字 + 当前词书 id 哈希；同日同词书恒定 */
function dailySeed(){
  let h = Number(todayStr().replace(/-/g, '')) >>> 0;
  for (let i = 0; i < bank.length; i++)
    h = (Math.imul(h, 31) + bank.charCodeAt(i)) >>> 0;
  return h || 1;
}
function esc(s){return String(s).replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
/* ---------- 进度码：存档 <-> 短字符串（UTF-8 安全的 base64，可粘贴迁移） ---------- */
function b64encode(str){return btoa(unescape(encodeURIComponent(str)));}
function b64decode(str){return decodeURIComponent(escape(atob(String(str).replace(/\s/g,''))));}
/* 远征元进度压缩：进度码里用短数组，避免把整份 meta 原样塞进去 */
function packMeta(m){
  m=upgradeMeta(m);
  return {d:m.stardust,
    s:Object.keys(m.spirits).map(id=>[id,m.spirits[id].level,m.spirits[id].xp]),
    u:m.unlocked,up:Object.keys(m.upgrades).map(k=>m.upgrades[k]),
    c:Object.keys(m.chapters).map(id=>{const r=m.chapters[id];return [id,r.cleared?1:0,r.tier||1,r.bestStars||0,r.clears||0,
      [r.stars&&r.stars[1]||0,r.stars&&r.stars[2]||0,r.stars&&r.stars[3]||0]];}),
    e:[m.endless.best||0,m.endless.bestScore||0],r:m.runs||0,w:m.wins||0,
    sr:Object.keys(m.seenRelics).filter(k=>m.seenRelics[k]),t:m.lastTeam,
    /* activeRun 是本机局内快照，不塞进进度码，避免进度码过长 */
    sb:Object.keys(m.seenBosses).filter(k=>m.seenBosses[k]),
    se:Object.keys(m.seenEnemies).filter(k=>m.seenEnemies[k]),
    st:[m.stats.resonances||0,m.stats.fourSets||0,m.stats.reviewRuns||0,m.stats.totalDust||0],
    qb:Object.keys(m.quests.claimed).filter(k=>m.quests.claimed[k]),
    hs:m.helpSeen?1:0,
    h:(m.history||[]).slice(0,8).map(x=>[x.ts||0,x.mode||'campaign',x.chapterId||null,x.tier||1,x.won?1:0,
      x.stars||0,x.floor||0,x.correct||0,x.wrong||0,x.answered||0,x.resonances||0])};
}
function unpackMeta(pm){
  if(!pm||typeof pm!=='object')return defaultMeta();
  if(!Array.isArray(pm.s))return upgradeMeta(pm);
  const m=defaultMeta();
  m.stardust=Math.max(0,Math.floor(pm.d||0));
  m.spirits={};
  (pm.s||[]).forEach(a=>{if(a&&a[0])m.spirits[a[0]]={level:Math.min(10,Math.max(1,a[1]||1)),xp:Math.max(0,a[2]||0)};});
  m.unlocked=Array.isArray(pm.u)?pm.u:defaultMeta().unlocked;
  const upk=Object.keys(m.upgrades);
  if(Array.isArray(pm.up))pm.up.forEach((v,i)=>{if(upk[i]!==undefined)m.upgrades[upk[i]]=Math.max(0,Math.floor(v||0));});
  m.chapters={};
  (pm.c||[]).forEach(a=>{if(a&&a[0])m.chapters[a[0]]={cleared:!!a[1],tier:a[2]||1,bestStars:a[3]||0,clears:a[4]||0,
    stars:{1:(a[5]&&a[5][0])||0,2:(a[5]&&a[5][1])||0,3:(a[5]&&a[5][2])||0}};});
  m.endless={best:(pm.e&&pm.e[0])||0,bestScore:(pm.e&&pm.e[1])||0,runs:0};
  m.runs=pm.r||0;m.wins=pm.w||0;
  m.seenRelics={};(pm.sr||[]).forEach(k=>{m.seenRelics[k]=1;});
  m.lastTeam=Array.isArray(pm.t)?pm.t:defaultMeta().lastTeam;
  m.seenBosses={};(pm.sb||[]).forEach(k=>{m.seenBosses[k]=1;});
  m.seenEnemies={};(pm.se||[]).forEach(k=>{m.seenEnemies[k]=1;});
  if(Array.isArray(pm.st))m.stats={resonances:pm.st[0]||0,fourSets:pm.st[1]||0,reviewRuns:pm.st[2]||0,totalDust:pm.st[3]||0};
  m.quests={claimed:{}};(pm.qb||[]).forEach(k=>{m.quests.claimed[k]=1;});
  m.helpSeen=!!pm.hs;
  m.history=(pm.h||[]).map(a=>({ts:a[0]||0,mode:a[1]||'campaign',chapterId:a[2]||null,tier:a[3]||1,
    won:!!a[4],stars:a[5]||0,floor:a[6]||0,correct:a[7]||0,wrong:a[8]||0,answered:a[9]||0,resonances:a[10]||0}));
  /* 旧进度码里的 ar 不再恢复：续玩快照只在本机 */
  m.activeRun=null;
  return upgradeMeta(m);
}
/* 压缩存档：只保留迁移必需字段，去掉可重算的 daily 明细 */
function packState(s){
  const slim={v:s.v,xp:s.xp,coins:s.coins,streak:s.streak,completed:s.completed,
    words:s.words,wrongBook:s.wrongBook,badges:s.badges,history:s.history,
    blitzRight:s.blitzRight,lastChest:s.lastChest,sound:s.sound,freezeCards:s.freezeCards,meta:packMeta(s.meta)};
  return 'LINGO1.'+b64encode(JSON.stringify(slim));
}
function parseImport(obj){
  if(!obj||typeof obj!=='object'||typeof obj.words!=='object'||!obj.words)throw new Error('存档结构无效');
  if(typeof obj.xp!=='number'||typeof obj.coins!=='number')throw new Error('存档字段缺失');
  const s=defaultState();
  s.xp=obj.xp;s.coins=obj.coins;s.level=levelOf(obj.xp);
  s.streak=obj.streak&&typeof obj.streak==='object'?obj.streak:s.streak;
  s.completed=obj.completed&&typeof obj.completed==='object'?obj.completed:{};
  s.wrongBook=Array.isArray(obj.wrongBook)?obj.wrongBook:[];
  s.badges=Array.isArray(obj.badges)?obj.badges:[];
  s.history=obj.history&&typeof obj.history==='object'?obj.history:{};
  s.blitzRight=typeof obj.blitzRight==='number'?obj.blitzRight:0;
  s.lastChest=obj.lastChest||'';
  s.words=obj.words;
  if(obj.meta)s.meta=unpackMeta(obj.meta);
  return upgradeState(s);
}
function importProgress(code){
  const raw=String(code||'').trim();if(!raw)throw new Error('内容为空');
  let obj;
  if(raw.startsWith('LINGO1.')){
    obj=JSON.parse(b64decode(raw.slice(7)));
  }else{
    obj=JSON.parse(raw);
  }
  return parseImport(obj);
}
function speak(text){try{if(!('speechSynthesis' in window))return false;window.speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.9;window.speechSynthesis.speak(u);return true;}catch(e){return false;}}
/* ---------- 即时反馈：音效（Web Audio 内联合成，无外部请求）+ 震动 ---------- */
let audioCtx=null, sfxLog=[];
function sfx(kind){
  const played=state.sound===true;
  sfxLog.push({kind,played});
  if(!played)return;
  try{if(typeof navigator!=='undefined'&&navigator.vibrate){
    if(kind==='ok')navigator.vibrate(15);else if(kind==='win')navigator.vibrate([15,30,15]);
  }}catch(e){}
  try{
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    if(!audioCtx)audioCtx=new AC();
    const seq=kind==='ok'?[[660,0,.08]]:kind==='bad'?[[220,0,.14]]:
      [[523,0,.09],[659,.1,.09],[784,.2,.14]];
    seq.forEach(([f,t0,dur])=>{
      const o=audioCtx.createOscillator(),g=audioCtx.createGain();
      o.type='sine';o.frequency.value=f;
      g.gain.setValueAtTime(.0001,audioCtx.currentTime+t0);
      g.gain.exponentialRampToValueAtTime(.12,audioCtx.currentTime+t0+.01);
      g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+t0+dur);
      o.connect(g);g.connect(audioCtx.destination);
      o.start(audioCtx.currentTime+t0);o.stop(audioCtx.currentTime+t0+dur+.02);
    });
  }catch(e){}
}
function findLesson(id){return ALL_LESSONS.find(l=>l.id===id)||null;}
function wordOf(en){return ALL_WORDS.find(w=>w.en===en)||null;}
/* 只从现有课程句子中匹配例句，不编造 */
function sentencesFor(en){
  const re=new RegExp('\\b'+en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i');
  const seen={},out=[];
  ALL_LESSONS.forEach(l=>l.sentences.forEach(s=>{
    if(re.test(s.en)&&!seen[s.en]){seen[s.en]=1;out.push(s);}
  }));
  return out.slice(0,3);
}

/* ---------- 词书（基础 / 高考 / 中考） ---------- */
function bankUnits(id){return COURSE.filter(u=>u.bank===(id||bank));}
function bankWords(id){
  const set=new Set();
  bankUnits(id).forEach(u=>u.lessons.forEach(l=>l.words.forEach(w=>set.add(w.en))));
  return ALL_WORDS.filter(w=>set.has(w.en));
}
function bankLessons(){return ALL_LESSONS.filter(l=>COURSE[l.ui].bank===bank);}
function bankMeta(){return BANKS.find(b=>b.id===bank)||BANKS[0];}

/* ---------- 记忆系统 ---------- */
function statusOf(en){const r=state.words[en];return r?r.status:0;}
function learnedCount(){return Object.keys(state.words).length;}
function masteredCount(){return Object.values(state.words).filter(r=>r.status===3).length;}
function realMastery(){return learnedCount()?Math.round(masteredCount()/learnedCount()*100):0;}
function dueWords(){
  const now=Date.now();
  return Object.keys(state.words).filter(en=>state.words[en].due<=now).map(wordOf).filter(Boolean);
}
/* 复习优先级：逾期越久、错词、遗忘次数越多越靠前；连续记住次数越多越靠后 */
function reviewPriority(en){
  const r=state.words[en];if(!r)return -Infinity;
  const now=Date.now();
  const overdue=r.due&&r.due<=now?(now-r.due)/86400000:0;
  return overdue+(state.wrongBook.includes(en)?5:0)+(r.forgets||0)*2+
    (r.status===1?1:0)-Math.min(2,(r.streak||0)*0.1);
}
function priorityWords(n){
  return Object.keys(state.words).sort((a,b)=>reviewPriority(b)-reviewPriority(a))
    .slice(0,n).map(wordOf).filter(Boolean);
}
function recordAnswer(word,ok,kind){
  ensureDaily();
  const first=!state.words[word.en];
  let r=state.words[word.en];
  if(!r){r=freshWord();state.words[word.en]=r;}
  r.seen=todayStr();r.last=todayStr();r.lastOk=ok;
  if(ok){
    r.right++;r.level=Math.min(5,r.level+1);
    r.streak=(r.streak||0)+1;
    r.difficulty=Math.min(2,Math.max(.5,(r.difficulty||1)+.1));
    r.status=r.level>=4?3:(r.level>=2?2:1);
    const base=REVIEW_DAYS[Math.min(Math.max(0,r.streak-1),REVIEW_DAYS.length-1)];
    r.interval=Math.max(1,Math.round(base*r.difficulty));
    r.due=Date.now()+r.interval*86400000;
    state.wrongBook=state.wrongBook.filter(en=>en!==word.en);
  }else{
    r.wrong++;r.level=0;r.status=1;
    r.streak=0;r.forgets=(r.forgets||0)+1;
    r.difficulty=Math.max(.5,(r.difficulty||1)-.2);
    r.interval=0;r.due=Date.now()+INTERVALS[0];
    if(!state.wrongBook.includes(word.en))state.wrongBook.push(word.en);
  }
  if(first)state.daily.tasks.newWords++;else state.daily.tasks.review++;
  if(kind==='listen')state.daily.tasks.listen++;
  if(kind==='spell')state.daily.tasks.spell++;
  return {first,ok};
}

/* ---------- 奖励与任务 ---------- */
function levelOf(xp){
  let lv=1;
  for(let i=1;i<LEVELS.length;i++)if(xp>=LEVELS[i])lv=i+1;
  if(xp>=LEVELS[LEVELS.length-1])lv=LEVELS.length+Math.floor((xp-LEVELS[LEVELS.length-1])/1200);
  return lv;
}
function addXp(n){ensureDaily();state.xp+=n;state.daily.xp+=n;state.level=levelOf(state.xp);}
function addCoins(n){ensureDaily();state.coins+=n;state.daily.coins+=n;}
let freezeUsedNotice='';
function updateStreak(){
  const t=todayStr();if(state.streak.lastDate===t)return false;
  const y=new Date();y.setDate(y.getDate()-1);
  const yStr=fmtDate(y);
  if(state.streak.lastDate===yStr){
    state.streak.count=state.streak.count+1;
  }else if(state.streak.lastDate&&state.freezeCards>0){
    // 断签：消耗一张冻结卡，连胜续上
    state.freezeCards--;state.streak.count=state.streak.count+1;
    freezeUsedNotice='🛡️ 已用 1 张连胜冻结卡，连胜续上！';
  }else{
    state.streak.count=1;
  }
  state.streak.lastDate=t;
  return true;
}
function buyFreeze(){
  if(state.coins>=50){state.coins-=50;state.freezeCards++;save();return true;}
  return false;
}
function checkBadges(){
  const newly=[];
  const add=id=>{if(!state.badges.includes(id)&&BADGES.some(b=>b.id===id)){state.badges.push(id);newly.push(BADGES.find(b=>b.id===id));}};
  const learned=learnedCount(),mastered=masteredCount(),lv=levelOf(state.xp);
  if(Object.keys(state.completed).length>0)add('first');
  if(learned>=10)add('learn10');
  if(mastered>=10)add('master10');
  if(mastered>=50)add('master50');
  if(mastered>=100)add('master100');
  if(state.streak.count>=3)add('streak3');
  if(state.streak.count>=7)add('streak7');
  if(state.streak.count>=14)add('streak14');
  if(state.streak.count>=30)add('streak30');
  if(state.blitzRight>=20)add('blitz20');
  if(state.lastChest)add('chest1');
  if(state.xp>=500)add('xp500');
  if(state.xp>=2000)add('xp2000');
  if(learned>=20&&state.wrongBook.length===0)add('clean20');
  if(lv>=5)add('lv5');
  const meta=state.meta||{};
  const clears=Object.keys(meta.chapters||{}).filter(id=>meta.chapters[id]&&meta.chapters[id].cleared).length;
  if(clears>=1)add('exp1');
  if(clears>=5)add('exp5');
  if(clears>=12)add('exp12');
  if(Object.values(meta.spirits||{}).some(s=>s&&s.level>=5))add('spirit5');
  if(meta.endless&&meta.endless.best>=10)add('endless10');
  return newly;
}
function settleTasks(){
  ensureDaily();const got=[];
  TASK_DEFS.forEach(t=>{
    if(state.daily.tasks[t.id]>=t.goal&&!state.daily.taskPaid[t.id]){
      state.daily.taskPaid[t.id]=1;addCoins(t.reward);got.push(t);
    }
  });
  return got;
}
function logHistory(ok){
  ensureDaily();const h=state.history[state.daily.date]||{minutes:0,right:0,wrong:0,words:0};
  if(ok)h.right++;else h.wrong++;
  h.words=learnedCount();state.history[state.daily.date]=h;
}

/* ---------- 题目生成 ---------- */
function distractors(word,key,n,rng){
  const pool=shuffle(bankWords().filter(w=>w.en!==word.en&&w[key]!==word[key]),rng);
  const out=[];for(const w of pool){if(out.length>=n)break;if(!out.includes(w[key]))out.push(w[key]);}
  return out;
}
function wordQuestion(type,word,rng){
  if(type==='spell')return {type,word,answer:word.en.toLowerCase()};
  const key=type==='choice-zh'?'zh':'en'; // 图片题看中文+表情，选英文
  return {type,word,options:shuffle([word[key],...distractors(word,key,3,rng)],rng),answer:word[key]};
}
function sentenceQuestion(sent,rng){
  const parts=sent.en.trim().split(/\s+/);let scrambled=shuffle(parts,rng);
  if(scrambled.join(' ')===parts.join(' ')&&parts.length>1){[scrambled[0],scrambled[1]]=[scrambled[1],scrambled[0]];}
  return {type:'unscramble',parts,scrambled,answer:parts.join(' '),zh:sent.zh};
}
/* 例句填空：从课程句子里挖掉目标词，输入该词补全（大小写/标点不敏感） */
function blankQuestion(word,sent){
  const s=sent||sentencesFor(word.en)[0];
  if(!s)return null;
  const re=new RegExp('\\b'+word.en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i');
  if(!re.test(s.en))return null;
  const answer=word.en.toLowerCase();
  return {type:'blank',word,answer,zh:s.zh,blank:s.en.replace(re,'____'),full:s.en};
}
/* 为课程内某个词找到可挖空的例句题；找不到则返回拼写题兜底 */
function blankOrSpell(word,lesson,rng){
  const sents=lesson&&lesson.sentences?lesson.sentences:sentencesFor(word.en);
  for(const s of sents){const q=blankQuestion(word,s);if(q)return q;}
  return wordQuestion('spell',word,rng);
}
function lessonQuestions(lesson){
  const types=['choice-zh','choice-en','blank','spell','unscramble','image'];
  const blanks=[0,2].map(i=>lesson.words[i]).map(w=>blankOrSpell(w,lesson));
  return types.map((t,i)=>{
    if(t==='blank')return blanks.shift();
    return t==='unscramble'?sentenceQuestion(lesson.sentences[i%2]):wordQuestion(t,lesson.words[i%6]);
  });
}
function mixedQuestions(n,rng){
  const types=['choice-zh','choice-en','listen','spell','image','unscramble','blank'];
  const words=bankWords(),lessons=bankLessons();
  const picked=shuffle(words,rng).slice(0,n+2);let wi=0;
  return Array.from({length:n},(_,i)=>{
    const t=types[i%types.length];
    if(t==='unscramble'){const l=lessons[i%lessons.length];return sentenceQuestion(l.sentences[i%2],rng);}
    if(t==='blank'){const w=picked[wi++%picked.length];return blankOrSpell(w,null,rng);}
    return wordQuestion(t,picked[wi++%picked.length],rng);
  });
}

/* 全局 emoji → 3D 图标映射（无映射时返回原 emoji） */
const EMOJI_IMG={
  '☕':'coffee','✈️':'plane','⏰':'clock','⚽':'ball','❄️':'snow','☀️':'sun','☁️':'cloud',
  '❤️':'heart','⭐':'star','⚡':'bolt','💰':'coin','🔥':'fire','⛰️':'mountain',
  '⚓':'anchor','⚔️':'sword','⚖️':'scale','🏔️':'mountain',
  '🛡️':'shield','🛡':'shield','📖':'book','👑':'crown','🧠':'brain',
  '🎁':'gift','🏆':'trophy','📜':'scroll','🌙':'moon','🗼':'tower',
  '🎮':'gamepad','💡':'bulb','👤':'user',
  '🏠':'house','🧭':'compass',
  '🎲':'dice','🔊':'horn','⏳':'hourglass','🔨':'hammer','🩸':'blood',
  '🐾':'paws','💪':'muscle','🧩':'puzzle','🛒':'cart','🧪':'flask',
  '🌱':'sprout','💀':'skull','☠️':'skull','🗿':'statue','🪶':'feather',
  '🎯':'target','📄':'paper','🎉':'party','🔒':'lock','💾':'save',
  '🏛️':'temple','🏛':'temple','🐣':'pets3d/chick'
};
function emojiImg(e, cls){
  const k=String(e||'').trim();
  const img=EMOJI_IMG[k];
  if(!img) return k;
  return `<img class="emoji3d ${cls||''}" src="icons3d/${img}.webp" alt="${k}">`;
}
/* ---------- 运行时 ---------- */
let tab='home';
let bank='base';               // base | gaokao | gre，三套词书独立闯关
/* 首启问卷写入的推荐词库：loadState 阶段读取，给玩家一个起始默认；
 * 老用户 localStorage 没有该 key 时仍保持 'base'，行为完全不变。 */
(function initBankFromOnboarding(){
  try{
    const v=localStorage.getItem('lingo.currentBank');
    if(v==='base'||v==='gaokao'||v==='gre')bank=v;
  }catch(_){}
})();
let overlay=null;              // null | 'quiz' | 'result' | 'wordcard'
let mode=null, modeId=null;    // lesson | game | review | daily | match
let questions=[], qIndex=0, correctCount=0;
let picked=null, typed='', tokenOrder=[], answered=false, feedback=null;
let resultData=null, blitzTimer=null, blitzEnd=0, matchState=null;
let answerLog=[], lastReport=null;   /* 学习报告：本轮答题明细 + 自动生成的报告 */
let lastEggDrop=null;                /* 词灵蛋：上一题掉落提示，翻页后清除 */
let reviewAll=false, wordCardEn=null;
let filterUnit=0, wordQuery='', wordView='all', notice='', wordPage=1;
const WORDS_PER_PAGE = 50;
let newlyBadges=[], newlyTasks=[], modalText='', modalTitle='';
let frozenReturnTab='mine';
/* 词灵小窝界面状态 */
let petTab='pets', petSel=null, petHatching=null, petJustHatched=null, petRenaming=null;

function resetAnswer(){picked=null;typed='';tokenOrder=[];answered=false;feedback=null;lastEggDrop=null;}
function stopBlitz(){if(blitzTimer!==null){clearInterval(blitzTimer);blitzTimer=null;}}
function startLesson(id){
  const l=findLesson(id);if(!l||!isUnlocked(l.ui,l.li))return;
  mode='lesson';modeId=id;questions=lessonQuestions(l);qIndex=0;correctCount=0;answerLog=[];lastReport=null;resetAnswer();
  overlay='quiz';render();
}
function isUnlocked(ui,li){
  const u=COURSE[ui];if(!u||li<0||li>=u.lessons.length)return false;
  if(li>0)return !!state.completed[u.lessons[li-1].id];
  const units=bankUnits(u.bank),idx=units.indexOf(u);
  if(idx<=0)return true;
  return units[idx-1].lessons.every(l=>!!state.completed[l.id]);
}
function startGame(id){
  mode='game';modeId=id;
  if(id==='match'){startMatch();return;}
  const pool=shuffle(bankWords()).slice(0,12);
  if(id==='spell')questions=pool.slice(0,10).map(w=>wordQuestion('spell',w));
  else if(id==='listen')questions=pool.slice(0,10).map(w=>wordQuestion('listen',w));
  else if(id==='blitz')questions=pool.map(w=>wordQuestion('choice-zh',w));
  else if(id==='image')questions=pool.slice(0,10).map(w=>wordQuestion('image',w));
  else questions=mixedQuestions(10);
  qIndex=0;correctCount=0;answerLog=[];lastReport=null;resetAnswer();overlay='quiz';render();
  if(id==='blitz'){blitzEnd=Date.now()+60000;blitzTimer=setInterval(()=>{
    const left=Math.max(0,blitzEnd-Date.now());
    const bar=document.querySelector('.timer i');if(bar)bar.style.width=(left/60000*100)+'%';
    const txt=document.getElementById('timerText');if(txt)txt.textContent=Math.ceil(left/1000)+'s';
    if(left<=0){clearInterval(blitzTimer);blitzTimer=null;finishRun(true);}
  },200);}
}
function startMatch(){
  const ws=shuffle(bankWords()).slice(0,6);
  matchState={pairs:ws,right:shuffle(ws.map(w=>w.zh)),sel:null,done:0,matched:{}};
  mode='match';overlay='quiz';render();
}
function startReview(all){
  reviewAll=!!all;notice='';
  let ws=dueWords();
  if(reviewAll&&ws.length===0)ws=priorityWords(8); // 只从已学单词按复习优先级取
  if(!ws.length){notice=reviewAll?'还没有已学单词，先去课程里学几个吧':'暂时没有到期单词，可用「提前复习」';render();return;}
  ws.sort((a,b)=>reviewPriority(b.en)-reviewPriority(a.en)); // 最薄弱/逾期最久的先复习
  questions=ws.slice(0,10).map((w,i)=>i%3===0?wordQuestion('spell',w):
    i%3===1?wordQuestion('choice-zh',w):wordQuestion('listen',w));
  mode='review';modeId='review';qIndex=0;correctCount=0;answerLog=[];lastReport=null;resetAnswer();overlay='quiz';render();
}
function startWrongReview(){
  notice='';
  const ws=bankWords().filter(w=>state.wrongBook.includes(w.en));
  if(!ws.length){notice='当前词书没有错词，继续保持！';wordView='wrong';tab='words';render();return;}
  questions=ws.slice(0,10).map((w,i)=>i%2===0?wordQuestion('choice-zh',w):wordQuestion('spell',w));
  mode='wrong';modeId='wrong';qIndex=0;correctCount=0;answerLog=[];lastReport=null;resetAnswer();overlay='quiz';render();
}
function startSingle(en){
  const w=wordOf(en);if(!w)return;
  const types=['choice-zh','spell','listen'];
  questions=[wordQuestion(types[Math.floor(Math.random()*types.length)],w)];
  mode='single';modeId='single';wordCardEn=en;
  qIndex=0;correctCount=0;answerLog=[];lastReport=null;resetAnswer();overlay='quiz';render();
}
function startDaily(){
  ensureDaily();if(state.daily.chest)return;
  questions=mixedQuestions(10, makeRng(dailySeed())); // 同日同词书题目完全一致
  mode='daily';modeId='daily';qIndex=0;correctCount=0;answerLog=[];lastReport=null;resetAnswer();overlay='quiz';render();
}
/* ---------- 错因与例句反馈（复用词库数据，不接 AI/网络） ---------- */
/* 7 类题型 → 5 类固定错因标签，互斥且全覆盖 */
const REASON_BY_TYPE = {
  spell:'拼写', 'choice-zh':'词义', 'choice-en':'词义', listen:'听音',
  image:'词义', unscramble:'语序', blank:'例句'
};
function reasonTag(type){ return REASON_BY_TYPE[type] || '词义'; }
/* 例句来源优先级：句子题自身 > 填空完整句 > 词库课程例句；无例句返回 null */
function feedbackExample(q){
  if (q.type === 'unscramble') return q.zh ? {en:q.answer, zh:q.zh} : null;
  if (q.type === 'blank') return {en:q.full, zh:q.zh};
  const w = q.word;
  if (!w) return null;
  const s = sentencesFor(w.en)[0];
  return s ? {en:s.en, zh:s.zh} : null;
}
function currentQ(){return questions[qIndex]||null;}
function correctText(q){
  if(q.type==='unscramble')return q.answer;
  if(q.type==='blank')return q.full+'（填 '+q.answer+'）';
  if(q.type==='spell')return q.word.en+'（'+q.word.zh+'）';
  if(q.type==='image')return q.word.en+' = '+q.word.zh;
  if(q.type==='choice-zh')return q.word.en+' = '+q.answer;
  return q.answer+' = '+q.word.zh;
}
function wordFromQ(q){
  if(q.word)return q.word;
  if(q.type==='unscramble')return null;
  return null;
}
function submitAnswer(){
  if(answered||overlay!=='quiz'||mode==='match')return;
  const q=currentQ();if(!q)return;
  let ok=false;
  if(q.type==='spell'||q.type==='blank')ok=typed.trim().toLowerCase()===q.answer;
  else if(q.type==='unscramble')ok=tokenOrder.map(i=>q.scrambled[i]).join(' ')===q.answer;
  else ok=picked===q.answer;
  answered=true;if(ok)correctCount++;
  sfx(ok?'ok':'bad');
  /* 词灵蛋：答对必掉 1 枚；连对 3 题起有概率掉闪光蛋。第一题先清空上轮未结算计数 */
  lastEggDrop=null;
  if(typeof window.LingoPets==='object'){
    if(qIndex===0)window.LingoPets.clearSession();
    lastEggDrop=window.LingoPets.drop(ok,correctCount,mode||'study');
  }
  /* 记录本轮答题明细，供学习报告使用 */
  const _w=wordFromQ(q), _given=q.type==='spell'||q.type==='blank'?typed:
    q.type==='unscramble'?tokenOrder.map(i=>q.scrambled[i]).join(' '):String(picked==null?'':picked);
  answerLog.push({word:_w||null,label:_w?null:(q.zh||q.sentence||'题目'),type:q.type,
    given:_given,ok:ok,answer:q.answer});
  const w=_w;
  if(w){
    recordAnswer(w,ok,q.type==='blank'?'spell':q.type);
    logHistory(ok);
    if(ok)addXp(10);
    /* blitz 单题不计数，整局结束时在 finishRun 里统一结算 */
  }else if(q.type==='unscramble'&&ok)addXp(10);
  newlyTasks=settleTasks();newlyBadges=checkBadges();save();
  feedback={ok,text:correctText(q),reason:ok?'':reasonTag(q.type),
    example:ok?null:feedbackExample(q)};render();
}
function nextQuestion(){
  if(!answered||overlay!=='quiz')return;
  if(qIndex<questions.length-1){qIndex++;resetAnswer();render();}
  else finishRun(false);
}
/* 依据本轮结果生成学习报告（两类完成场景共用入口） */
function buildStudyReport(kind){
  if(typeof window.LingoReport!=='object'||!window.LingoReport.captureStudy)return null;
  let theme='词汇练习',category='课程学习',short='练习';
  if(kind==='lesson'){
    const l=findLesson(modeId);
    theme=l?((COURSE[l.ui]&&COURSE[l.ui].title||'单元')+' · '+l.title):'课程学习';
    short=l?l.title:'关卡';category='课程学习';
  }else if(kind==='match'){theme='单词配对';short='配对';category='游戏';}
  else if(modeId==='daily'){theme='每日挑战';short='每日挑战';category='每日任务';}
  else if(modeId==='review'||modeId==='wrong'){theme=modeId==='wrong'?'错词复习':'记忆复习';short=theme;category='复习';}
  else{
    const g=GAMES.find(x=>x.id===modeId);theme=g?g.name:'单词游戏';short=theme;category='游戏';
  }
  const bk=BANKS.find(b=>b.id===bank);
  const r=resultData||{};
  return window.LingoReport.captureStudy({
    theme:theme,shortTitle:short,category:category,bankName:bk?bk.name:'基础词库',
    answers:answerLog,correct:r.right!=null?r.right:correctCount,
    total:r.done!=null?r.done:(questions.length||answerLog.length),
    stars:r.stars||0,xp:r.right*10+(r.bonus||0),coins:r.coins||0,
    level:state.level,mastery:realMastery(),streak:state.streak.count
  });
}
function finishRun(timeout){
  stopBlitz();sfx('win');freezeUsedNotice='';
  const done=qIndex+1;
  const ratio=done?correctCount/done:0;
  let stars=0,bonus=0,coins=0,title='再来一次';
  if(mode==='lesson'){
    stars=ratio>=.95?3:ratio>=.8?2:ratio>=.6?1:0;
    if(stars>0){const prev=state.completed[modeId]||0;if(stars>prev)state.completed[modeId]=stars;
      bonus=(prev===0?20:0);addXp(bonus);addCoins(15);}
    title=stars>0?'关卡通过！':'再试一次';
  }else if(modeId==='daily'){
    if(!state.daily.chest){state.daily.chest=true;state.lastChest=todayStr();coins=30;addCoins(30);bonus=20;addXp(20);}
    /* 热梗彩蛋：30% 概率把"每日挑战完成"换成网络梗（不影响奖励结算） */
    if(typeof window.pickMeme==='function'){
      const m=window.pickMeme('daily',0.3);
      title=m?('每日挑战完成 · '+m):'每日挑战完成 🎁';
    }else{
      title='每日挑战完成 🎁';
    }
  }else{
    title=modeId==='blitz'?'闪电战结束':modeId==='review'?'复习完成':
      modeId==='wrong'?'错词复习完成':modeId==='single'?'单词练习完成':'挑战完成';
    addCoins(10);
  }
  if(mode==='lesson')state.daily.tasks.test++;
  if(modeId==='blitz')state.blitzRight++; /* 整局结束才 +1，不是每题 +1 */
  updateStreak();newlyTasks=settleTasks();newlyBadges=checkBadges();save();
  resultData={title,stars,bonus,coins,right:correctCount,done,ratio,newlyBadges:[...newlyBadges],newlyTasks:[...newlyTasks]};
  try{lastReport=buildStudyReport(mode==='lesson'?'lesson':'study');}catch(e){console.warn('报告生成失败',e);lastReport=null;}
  overlay='result';render();
}
function pairClick(side,val){
  const m=matchState;if(!m)return;
  if(side==='zh'){
    if(!m.sel)return;
    const target=m.pairs.find(w=>w.zh===val);
    if(target&&m.sel===target.en){m.done++;m.matched[val]=1;recordAnswer(target,true,'match');logHistory(true);addXp(10);
      answerLog.push({word:target,type:'match',given:m.sel,ok:true,answer:target.en});
      m.sel=null;settleTasks();save();render();if(m.done===m.pairs.length)finishMatch();}
    else{const w=m.pairs.find(x=>x.en===m.sel);if(w){recordAnswer(w,false,'match');logHistory(false);
      answerLog.push({word:w,type:'match',given:m.sel,ok:false,answer:w.en});}
      m.sel=null;render();}
  }else m.sel=val;
  render();
}
function finishMatch(){
  stopBlitz();sfx('win');freezeUsedNotice='';
  addCoins(10);updateStreak();newlyBadges=checkBadges();save();
  resultData={title:'配对完成！',stars:3,bonus:0,coins:10,right:matchState.done,done:matchState.done,ratio:1,
    newlyBadges:[...newlyBadges],newlyTasks:[]};
  /* 配对题的明细在 pairClick 里已逐个写入 answerLog */
  try{lastReport=buildStudyReport('match');}catch(e){console.warn('报告生成失败',e);lastReport=null;}
  overlay='result';render();
}

/* ---------- 渲染：主屏 ---------- */
const screenEl=document.getElementById('screen');
const tabbarEl=document.getElementById('tabbar');
/* 构建标识：用于一眼确认「当前打开的是哪个版本」，避免缓存旧版反复排查 */
const APP_BUILD='v8.0 · 2026-12-02';
try{document.documentElement.setAttribute('data-build',APP_BUILD);}catch(_){}
const TABS=[{id:'home',ico:'🏠',name:'学习'},{id:'games',ico:'🎮',name:'游戏'},
  {id:'words',ico:'📖',name:'词库'},{id:'achieve',ico:'🏆',name:'成就'},{id:'mine',ico:'👤',name:'我的'}];
function renderTop(){
  ensureDaily();
  /* 顶栏用 3D 图标替换 emoji */
  const put=(id,html)=>{const el=document.getElementById(id);if(!el)return;el.innerHTML=html;};
  put('bXp',emojiImg('⚡','top3d')+state.xp);
  put('bCoin',emojiImg('💰','top3d')+state.coins);
  put('bLv','Lv.'+levelOf(state.xp));
  put('bStreak',emojiImg('🔥','top3d')+state.streak.count);
}
function renderTabs(){
  tabbarEl.innerHTML=TABS.map(t=>`<button class="tab ${t.id===tab?'on':''}" data-act="tab" data-tab="${t.id}">
    <span class="t-ico">${emojiImg(t.ico,'top3d')}</span><span class="t-name">${t.name}</span></button>`).join('');
}
/* 首页学习地图默认只展开「当前可学」的单元；不持久化，刷新后自动回到当前进度 */
let homeMapExpanded=false;
function renderHome(){
  const due=dueWords();
  const hm=state.meta||defaultMeta();
  const activeRun=hm.activeRun;
  const activeTip=activeRun?`<div class="card active-run-card"><div class="hero-row"><div class="hero-icon">${emojiImg('📜','hero3d')}</div>
    <div class="hero-text"><b>你有一局远征未完成</b><p>${activeRun.endless?'无尽词塔':activeRun.mode==='review'?'记忆回廊':'远征'} · 第 ${(activeRun.layer||0)+1} 层 · ❤️ ${activeRun.hp}/${activeRun.maxHp}</p></div></div>
    <div class="cta-row"><button class="cta gold" data-act="resume-run">继续这一局</button></div></div>`:'';
  const tasks=TASK_DEFS.map(t=>{const v=Math.min(state.daily.tasks[t.id],t.goal);
    return `<div class="task ${v>=t.goal?'done':''}"><span>${v>=t.goal?'✅':'⬜'} ${t.name}</span>
      <span class="bar"><i style="width:${v/t.goal*100}%"></i></span>
      <small>${v}/${t.goal} · +${t.reward}💰</small></div>`;}).join('');
  const shown=bankUnits();
  /* 只铺开当前可学的那一关，其余收进「展开全部」，避免几十个单元把首页拉得过长 */
  const unlockedAt=i=>i===0||shown[i-1].lessons.every(l=>!!state.completed[l.id]);
  let activeIdx=shown.findIndex((u,i)=>unlockedAt(i)&&u.lessons.some(l=>!state.completed[l.id]));
  if(activeIdx<0)activeIdx=0;
  const visibleIdx=homeMapExpanded?shown.map((_,i)=>i):[activeIdx];
  const units=visibleIdx.map(ui=>{
    const u=shown[ui];
    const unlocked=unlockedAt(ui);
    const gidx=COURSE.indexOf(u);
    return `<section class="card unit ${unlocked?'':'locked'}">
      <div class="unit-head"><span class="unit-icon">${u.icon}</span><div><h2>${u.title}</h2>
        <small>第 ${ui+1} 关 · ${u.lessons.length} 个学习节点</small></div></div>
      <div class="path">${u.lessons.map((l,li)=>{
        const un=unlocked&&isUnlocked(gidx,li),st=state.completed[l.id]||0;
        const next=unlocked&&isUnlocked(gidx,li)&&!st;
        return `<button class="node ${un?(st?'done':(next?'current':'')):'locked'}" data-act="lesson" data-id="${l.id}" ${un?'':'disabled'}>
          <span class="n-ico">${un?(st?'⭐':'📖'):'🔒'}</span><span class="n-name">${l.title}</span>
          <span class="n-star">${un?(st?'★'.repeat(st)+'☆'.repeat(3-st):'未开始'):'未解锁'}</span></button>`;
      }).join('')}</div></section>`;}).join('');
  const mapToggle=shown.length>1?`<div style="margin-top:10px;text-align:center"><button class="cta ghost" data-act="map-toggle">${homeMapExpanded?'收起关卡 ▲':'展开全部 '+shown.length+' 关 ▼'}</button></div>`:'';
  const nestCard=(function(){
    if(typeof window.LingoPets!=='object')return '';
    const P=window.LingoPets,pet=P.partner(),t=pet?P.typeOf(pet.type):null;
    return `<div class="card nest-card" data-act="pet-nest" role="button" tabindex="0">
      <div class="nest-avatar" style="background:${t?t.bg:'#fff0f5'}">${t?`<img src="${P.imgOf(t.id)}" alt="${t.name}">`:'🥚'}</div>
      <div class="nest-info"><b>${pet?esc(pet.name):'你的词灵小窝'}</b>
        <small>🥚 ${P.eggCount()} 枚蛋 · ${P.petCount()} 只词灵 · 点我去看看</small></div>
      <span class="nest-arrow">›</span></div>`;
  })();
  return `<h1>今天也要加油 🦉</h1><p class="sub">记住单词的关键不是刷量，而是按时复习。先清掉到期的词吧。</p>
    ${nestCard}
    ${notice?`<div class="tip" style="color:var(--red-d)">${notice}</div>`:''}
    <div class="bankbar">${BANKS.map(b=>`<button class="bank-chip ${b.id===bank?'on':''}" data-act="bank" data-bank="${b.id}">
      <span>${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></button>`).join('')}</div>
    ${activeTip}
    <div class="card hero-card"><div class="hero-row"><div class="hero-icon">${emojiImg('🧠','hero3d')}</div>
      <div class="hero-text"><b>今日待复习 ${due.length} 词</b><p>${due.length?'按遗忘曲线安排，现在复习效果最好':'暂时没有到期单词，可以提前复习'}</p></div></div>
      <div class="cta-row"><button class="cta" data-act="review" ${due.length?'':'disabled'}>开始复习</button>
      <button class="cta ghost" data-act="review-all">提前复习</button></div></div>
    <div class="card"><h2>📋 每日任务</h2><div class="task-list">${tasks}</div></div>
    <h2 style="margin-top:18px">🗺️ 学习地图${homeMapExpanded?'':' · 当前一关'}</h2>${units}${mapToggle}`;
}
function renderGames(){
  const cards=GAMES.map(g=>`<button class="game-card" data-act="game" data-id="${g.id}">
    <div class="g-ico">${g.icon}</div><div class="g-name">${g.name}</div><div class="g-desc">${g.desc}</div></button>`).join('');
  const meta=state.meta||defaultMeta();
  const cleared=COURSE.filter(u=>meta.chapters[u.id]&&meta.chapters[u.id].cleared).length;
  const best=(meta.endless&&meta.endless.best)||0;
  const active=meta.activeRun;
  const activeChapter=active&&active.chapterId?COURSE.find(u=>u.id===active.chapterId):null;
  const activePhase={map:'正在选路',fight:'正在战斗',reward:'正在挑选遗物',shop:'正在商店',rest:'正在篝火',event:'正在处理事件',defeat:'等待结算'}[active&&active.phase]||'远征中';
  const activeTitle=active?(active.endless?'无尽词塔 · 第 '+(active.floor||1)+' 层'
    :active.mode==='review'?'记忆回廊 · 第 '+((active.layer||0)+1)+' 层'
    :((activeChapter&&activeChapter.title)||'远征')+' · 第 '+((active.layer||0)+1)+' 层'):'';
  const activeCard=active?`<div class="card active-run-card">
      <div class="hero-row"><div class="hero-icon">${emojiImg('📜','hero3d')}</div><div class="hero-text">
        <b>继续上次远征</b><p>${activeTitle} · ${activePhase} · ❤️ ${active.hp}/${active.maxHp}</p></div></div>
      <div class="cta-row"><button class="cta gold" data-act="resume-run">继续这一局</button>
      <button class="cta ghost" data-act="discard-run">放弃旧远征</button></div></div>`:'';
  const dueCount=dueWords().length;
  const reviewWords=dueCount+state.wrongBook.length;
  const codexCount=Object.keys(meta.seenRelics||{}).length;
  const firstTip=meta.helpSeen?'':`<div class="card onboarding-tip">
      <div class="hero-row"><div class="hero-icon">${emojiImg('🧭','hero3d')}</div><div class="hero-text">
        <b>第一次来？先看 3 分钟上手</b><p>学习 → 复习 → 远征 → 营地，四步就能玩明白。</p></div></div>
      <div class="cta-row"><button class="cta ghost" data-act="help">查看玩法说明</button></div></div>`;
  const reviewCard=reviewWords?`<div class="card review-run-card">
      <div class="hero-row"><div class="hero-icon">${emojiImg('🌙','hero3d')}</div><div class="hero-text">
        <b>记忆回廊 · 复习远征</b><p>用 ${dueCount} 个到期词 + ${state.wrongBook.length} 个错词打一场短远征；答过的词会重新排入记忆曲线。</p></div></div>
      <div class="cta-row"><button class="cta blue" data-act="review-expedition">进入记忆回廊</button></div></div>`:'';
  return `<h1>游戏中心 ${emojiImg('🎮','h3d')}</h1><p class="sub">当前词库：${bankMeta().icon} ${bankMeta().name}（${bankWords().length} 词）· 小游戏练手，真正的长期战在「词灵远征」。</p>
    ${firstTip}${activeCard}
    <div class="card exp-hero">
      <div class="exp-hero-glow">⚔️</div>
      <div class="exp-hero-title">词灵远征 · 星火试炼</div>
      <p class="exp-hero-desc">18 章战役 · 6 只可养成词灵 · 25 件遗物组成 4 大流派 · 连续答对触发词律共鸣。答对是输出，答错会挨打；每一局都写回长期记忆。</p>
      <div class="exp-stat-row">
        <div class="exp-stat"><b>${cleared}<small>/${bankUnits().length}</small></b><span>通关章节</span></div>
        <div class="exp-stat"><b>${meta.stardust}</b><span>星尘</span></div>
        <div class="exp-stat"><b>${meta.unlocked.length}<small>/6</small></b><span>词灵</span></div>
      </div>
      <div class="cta-row"><button class="cta" data-act="battle-start">进入远征</button>
        <button class="cta ghost" data-act="camp">星火营地</button>
        <button class="cta ghost" data-act="help">玩法说明</button></div>
      <p class="exp-hero-note">遗物图鉴 ${codexCount}/25 · 章节点亮 ${cleared}/${bankUnits().length}</p>
    </div>
    <div class="card exp-endless">
      <div class="hero-row"><div class="hero-icon">${emojiImg('🗼','hero3d')}</div><div class="hero-text">
        <b>无尽词塔</b><p>${best?'个人最高 '+best+' 层 · 敌人无限变强，检验你的构筑':'一局到底，敌人无限变强；每 2 层三选一遗物'}</p></div></div>
      <div class="cta-row"><button class="cta blue" data-act="endless">挑战无尽塔</button></div></div>
    ${reviewCard}
    <h2 style="margin-top:18px">${emojiImg('🎲','h3d')} 每日小游戏</h2>
    <div class="grid2">${cards}</div>
    <div class="card" style="margin-top:14px;background:linear-gradient(135deg,#fffdf0,#fff6e0)">
      <div class="hero-row"><div class="hero-icon">${emojiImg('🎁','hero3d')}</div><div class="hero-text">
        <b>每日挑战${dailyGoalHint()}</b><p>${state.daily.chest?'今天已完成，明天再来':'完成 10 道混合题，领取宝箱 +30 金币'}</p></div></div>
      <div class="cta-row"><button class="cta gold" data-act="daily" ${state.daily.chest?'disabled':''}>
        ${state.daily.chest?'✅ 已领取':'开启挑战'}</button></div></div>`;
}
/* 首启问卷设定的"今日目标"仅作 UI 提示，不强制、不阻断、无惩罚 */
function dailyGoalHint(){
  try{
    if(typeof window.LingoOnboarding!=='object'||!window.LingoOnboarding)return '';
    const g=window.LingoOnboarding.getDailyGoal();
    if(!g)return '';
    return ` <span style="font-size:11px;color:#a9760b;font-weight:800;background:#fff3cd;border:1px solid #f0e2ae;border-radius:99px;padding:3px 8px;margin-left:6px">🎯 今日目标 ${g} 题</span>`;
  }catch(_){return '';}
}
function renderWords(){
  const shown=bankUnits(),pool=bankWords();
  const source=wordView==='wrong'?pool.filter(w=>state.wrongBook.includes(w.en)):pool;
  const words=source.filter(w=>(wordView==='wrong'||!filterUnit||shown[filterUnit-1].lessons.some(l=>l.words.some(x=>x.en===w.en)))
    &&(!wordQuery||w.en.includes(wordQuery.toLowerCase())||w.zh.includes(wordQuery)));
  /* 分页：每页 50 词 */
  const totalPages=Math.max(1,Math.ceil(words.length/WORDS_PER_PAGE));
  if(wordPage>totalPages)wordPage=totalPages;
  const pageWords=words.slice((wordPage-1)*WORDS_PER_PAGE,wordPage*WORDS_PER_PAGE);
  const chips=['<button class="chip '+(filterUnit===0?'on':'')+'" data-act="filter" data-i="0">全部</button>']
    .concat(shown.map((u,i)=>`<button class="chip ${filterUnit===i+1?'on':''}" data-act="filter" data-i="${i+1}">${u.title}</button>`));
  const SN=['未学习','学习中','基本掌握','熟练掌握'];
  const wrongCount=state.wrongBook.filter(en=>pool.some(w=>w.en===en)).length;
  return `<h1>我的词库 ${emojiImg('📖','h3d')}</h1><p class="sub">当前词书：${bankMeta().name} · ${wordView==='wrong'?'错词本 '+wrongCount+' 词':'共 '+pool.length+' 词'} · 第 ${wordPage}/${totalPages} 页（每页 ${WORDS_PER_PAGE}）</p>
    ${notice?`<div class="tip" style="color:var(--red-d)">${notice}</div>`:''}
    <div class="bankbar">${BANKS.map(b=>`<button class="bank-chip ${b.id===bank?'on':''}" data-act="bank" data-bank="${b.id}">
      <span>${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></button>`).join('')}</div>
    <input class="search" id="wordSearch" data-act="search" placeholder="搜索英文或中文…" value="${esc(wordQuery)}">
    <div class="filters">
      <button class="chip ${wordView==='all'?'on':''}" data-act="wordview" data-v="all">全部单词</button>
      <button class="chip ${wordView==='wrong'?'on':''}" data-act="wordview" data-v="wrong">错词本（${wrongCount}）</button>
    </div>
    ${wordView==='all'?`<div class="filters">${chips.join('')}</div>`:
      `<div class="cta-row"><button class="cta" data-act="review-wrong" ${wrongCount?'':'disabled'}>错词专项复习</button></div>`}
    <div class="card">${pageWords.length?pageWords.map(w=>{const s=statusOf(w.en);
      return `<div class="word-item"><span class="w-emoji">${emojiImg(w.emoji,'w-emoji3d')}</span><div>
        <div class="w-en">${w.en}</div><div class="w-zh">${w.zh} · ${w.en}</div></div>
        <span class="w-status s${s}">${SN[s]}</span>
        <button class="mini" data-act="wordcard" data-en="${w.en}">详情</button></div>`;}).join(''):'<p class="sub">没有匹配的单词</p>'}</div>
    ${totalPages>1?`<div class="cta-row" style="margin-top:10px">
      <button class="cta ghost" data-act="wordpage" data-p="${wordPage-1}" ${wordPage<=1?'disabled':''}>← 上一页</button>
      <button class="cta ghost" data-act="wordpage" data-p="${wordPage+1}" ${wordPage>=totalPages?'disabled':''}>下一页 →</button>
    </div>`:''}`;
}
function renderAchieve(){
  const lv=levelOf(state.xp),cur=LEVELS[Math.min(lv-1,LEVELS.length-1)],next=lv<LEVELS.length?LEVELS[lv]:cur+1200;
  const pct=Math.min(100,Math.max(0,(state.xp-cur)/(next-cur)*100));
  const badges=BADGES.map(b=>{const got=state.badges.includes(b.id);
    return `<div class="badge-card ${got?'got':''}"><div class="b-ico">${b.icon}</div>
      <div class="b-name">${b.name}</div><div class="b-desc">${b.desc}</div></div>`;}).join('');
  return `<h1>成就墙 ${emojiImg('🏆','h3d')}</h1><p class="sub">这里只展示你自己的本地成就；排行榜需账号与后端，本版不虚构他人数据。</p>
    <div class="card level-box"><div style="display:flex;align-items:center;gap:14px">
      <div class="lv-big">Lv.${lv}</div><div style="flex:1"><b>累计 ${state.xp} XP</b>
      <div class="bar" style="height:10px;background:#eee;border-radius:99px;margin-top:6px;overflow:hidden">
        <i style="display:block;height:100%;width:${pct}%;background:var(--purple)"></i></div>
      <small style="color:var(--muted)">距下一级 ${Math.max(0,next-state.xp)} XP</small></div></div></div>
    <div class="card"><h2>勋章（${state.badges.length}/${BADGES.length}）</h2><div class="badges">${badges}</div></div>
    <div class="card"><h2>${emojiImg('🎁','h3d')} 宝箱记录</h2><p class="sub">${state.lastChest?'最近领取：'+state.lastChest:'尚未领取每日宝箱'}</p></div>`;
}
function renderMine(){
  const learned=learnedCount(),mastered=masteredCount();
  const meta=state.meta||defaultMeta();
  const clears=COURSE.filter(u=>meta.chapters[u.id]&&meta.chapters[u.id].cleared).length;
  const right=Object.values(state.words).reduce((n,r)=>n+r.right,0);
  const wrong=Object.values(state.words).reduce((n,r)=>n+r.wrong,0);
  const total=right+wrong;
  const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));
    const k=fmtDate(d);return {k,label:['日','一','二','三','四','五','六'][d.getDay()],v:(state.history[k]||{}).right||0};});
  const max=Math.max(1,...days.map(d=>d.v));
  return `<h1>学习档案 ${emojiImg('👤','h3d')}</h1><p class="sub">真实掌握率按「熟练掌握词数 / 已学词数」计算，不等于刷题量。</p>
    <div class="card"><div class="stat-grid">
      <div class="stat"><b>${learned}</b><span>累计学习词</span></div>
      <div class="stat"><b>${mastered}</b><span>已掌握词</span></div>
      <div class="stat"><b>${realMastery()}%</b><span>真实掌握率</span></div>
      <div class="stat"><b>${total?Math.round(right/total*100):0}%</b><span>累计正确率</span></div>
      <div class="stat"><b>${state.streak.count}</b><span>连续学习天</span></div>
      <div class="stat"><b>${state.wrongBook.length}</b><span>遗忘词数</span></div>
    </div></div>
    <div class="card"><h2>${emojiImg('⚔️','h3d')} 远征档案</h2><div class="stat-grid">
      <div class="stat"><b>${clears}</b><span>通关章节</span></div>
      <div class="stat"><b>${meta.stardust}</b><span>星尘</span></div>
      <div class="stat"><b>${meta.wins}/${meta.runs}</b><span>胜场/总场</span></div>
    </div><p class="sub" style="margin:12px 0 0">遗物图鉴 ${Object.keys(meta.seenRelics||{}).length}/25 · 达成委托 ${Object.keys(meta.quests&&meta.quests.claimed||{}).length} 项。</p>
    <div class="cta-row" style="margin-top:10px"><button class="cta ghost" data-act="camp-codex">打开图鉴</button>
      <button class="cta ghost" data-act="camp-quests">星火委托</button>
      <button class="cta ghost" data-act="camp-history">远征战绩</button></div></div>
    ${(()=>{
      if(typeof window.LingoPets!=='object')return '';
      const P=window.LingoPets,p=P.partner(),t=p?P.typeOf(p.type):null;
      const got=Object.keys(P.codex()).length;
      return `<div class="card"><h2>🥚 词灵小窝</h2>
        <div class="hero-row"><div class="hero-icon" style="background:${t?t.bg:'#fff0f5'}">${t?`<img src="${P.imgOf(t.id)}" alt="${t.name}">`:'🐣'}</div>
          <div class="hero-text"><b>${p?esc(p.name):'还没有词灵伙伴'}</b>
          <p>已收集 ${P.petCount()} 只 · 图鉴 ${got}/${P.types.length} · 待孵化 ${P.eggCount()} 枚蛋。答对题目就会掉蛋！</p></div></div>
        <div class="cta-row" style="margin-top:10px"><button class="cta gold" data-act="pet-nest">进入小窝</button></div></div>`;
    })()}
    <div class="card"><h2>近 7 日答对</h2><div class="chart">${days.map(d=>`<div class="col">
      <i style="height:${d.v/max*72}px"></i><small>${d.label}</small></div>`).join('')}</div></div>
    <div class="card"><h2>错词本</h2><p class="sub">${state.wrongBook.length?state.wrongBook.slice(0,20).map(en=>{
      const w=wordOf(en);return w?w.en+'（'+w.zh+'）':en;}).join(' · '):'暂无错词，继续保持！'}</p></div>
    <div class="card"><h2>${emojiImg('🛡️','h3d')} 连胜保护</h2><div class="hero-row"><div class="hero-icon">${emojiImg('❄️','hero3d')}</div>
      <div class="hero-text"><b>连胜冻结卡 × ${state.freezeCards}</b>
      <p>漏学一天可自动补回连胜，每张 50💰。当前连胜 ${state.streak.count} 天。</p></div></div>
      <div class="cta-row"><button class="cta ghost" data-act="buy-freeze">购买冻结卡（50💰）</button></div></div>
    ${(()=>{
      if(typeof window.LingoReport!=='object')return '';
      const rp=window.LingoReport.list();
      return `<div class="card"><h2>${emojiImg('📄','h3d')} 学习报告 <span style="font-size:12px;color:var(--muted);font-weight:600">已保存 ${rp.length} 份</span></h2>
        ${rp.length?rp.slice(0,8).map(r=>`<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)">
          <span style="flex:1;min-width:0"><b style="font-size:13px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.title||'报告')}</b>
          <small style="color:var(--muted)">${window.LingoReport.fmtTime(r.ts)} · 正确率 ${Math.round((r.score&&r.score.ratio)||0)}%</small></span>
          <button class="mini" data-act="report-open" data-id="${r.id}">查看</button>
          <button class="mini" data-act="report-download" data-id="${r.id}" title="下载 PDF">⬇️</button>
          <button class="mini" data-act="report-del" data-id="${r.id}" title="删除">✕</button></div>`).join(''):
          '<p class="sub" style="margin:4px 0">完成学习或游戏后，点结算页的「保存」即可在此回看，随时下载 PDF。</p>'}
        </div>`;
    })()}
    <div class="card"><h2>数据管理</h2>
      ${notice?`<div class="tip" style="color:var(--red-d);margin-bottom:8px">${notice}</div>`:''}
      <div class="cta-row">
      <button class="cta ghost" data-act="export">导出进度</button>
      <button class="cta ghost" data-act="import">导入进度</button></div>
      <div class="cta-row" style="margin-top:8px">
      <button class="cta ghost" data-act="show-code">生成进度码</button>
      <button class="cta ghost" data-act="paste-code">粘贴进度码</button></div>
      <div class="cta-row" style="margin-top:8px">
      <button class="cta ghost" data-act="toggle-sound">${state.sound?emojiImg('🔊','top3d')+' 音效已关':'🔇 音效已关'}</button>
      <button class="cta ghost" data-act="wipe">重置全部</button></div>
      <p class="sub" style="margin:10px 0 0">进度保存在本机浏览器；可用进度码跨设备迁移，无账号、无云端。</p>
      <p class="sub" style="margin:8px 0 0;text-align:center;opacity:.65;font-size:11px">${APP_BUILD}</p></div>`;
}

/* ---------- 渲染：覆盖层 ---------- */
function renderQuiz(){
  const q=currentQ();if(!q){overlay=null;render();return;}
  const label={ 'choice-zh':'英译中 · 选中文','choice-en':'中译英 · 选英文','listen':'听音辨词 · 点喇叭',
    'spell':'拼写挑战 · 输入英文','blank':'例句填空 · 补全句中单词','image':'图片猜词 · 看表情选英文',
    'unscramble':'连词成句 · 按顺序点','match':'单词配对 · 英中相连'}[q.type];
  let body='';
  if(q.type==='choice-zh'||q.type==='choice-en'||q.type==='listen'||q.type==='image'){
    if(q.type==='image')body+=`<div class="bigemoji">${emojiImg(q.word.emoji,'bigemoji3d')}</div>`;
    if(q.type==='listen'){
      const hint=q.word.en[0].toUpperCase()+'_'.repeat(q.word.en.length-1)+'（'+q.word.en.length+' 字母）';
      body+=`<div style="text-align:center"><button class="speak" data-act="speak">🔊 听发音</button></div>
        <div class="qhint" style="text-align:center">提示：${hint}</div>`;
    }else{
      body+=`<div class="qprompt">${q.type==='image'?(q.word.zh+' 的图片'):(q.type==='choice-zh'?q.word.en:q.word.zh)}</div>
        <div class="qhint">${q.type==='image'?'选出对应的英文单词':'选出正确选项'}</div>`;
    }
    body+=`<div class="opts">${q.options.map(o=>`<button class="opt ${picked===o?'picked':''} ${answered?(o===q.answer?'correct':(picked===o?'wrong':'')):''}"
      data-act="opt" data-value="${esc(o)}">${o}</button>`).join('')}</div>`;
  }else if(q.type==='spell'){
    body=`<div class="qprompt">${q.word.zh}</div><div class="qhint">输入对应英文（不区分大小写）</div>
      <input class="spell-input" id="spellInput" data-act="spell" autocomplete="off" autocapitalize="off"
        spellcheck="false" placeholder="在这里输入…" value="${esc(typed)}">`;
  }else if(q.type==='blank'){
    const sentenceHtml=q.blank.split('____').map((part,i)=>i===0?esc(part):
      `<span class="blank-slot">____</span>${esc(part)}`).join('');
    body=`<div class="qprompt" style="font-size:17px;line-height:1.9">${sentenceHtml}</div>
      <div class="qhint">${esc(q.zh)} · 填入划线处的英文单词（不区分大小写）</div>
      <input class="spell-input" id="spellInput" data-act="spell" autocomplete="off" autocapitalize="off"
        spellcheck="false" placeholder="填入缺失的单词…" value="${esc(typed)}">`;
  }else if(q.type==='unscramble'){
    const used=new Set(tokenOrder);
    body=`<div class="qprompt" style="font-size:18px">${q.zh}</div><div class="qhint">按顺序点击词块组成英文（重复词块按位置区分）</div>
      <div class="token-box">${tokenOrder.map(i=>`<span class="slot">${q.scrambled[i]}</span>`).join('')||'<span class="slot">点下面的词块…</span>'}</div>
      <div class="opts">${q.scrambled.map((w,i)=>`<button class="token ${used.has(i)?'used':''}" data-act="token" data-i="${i}" ${used.has(i)?'disabled':''}>${w}</button>`).join('')}</div>`;
  }
  const fbWhy=feedback&&!feedback.ok?`<div class="fb-why" style="font-size:11px;color:var(--muted);margin-top:4px">${
    '错因：'+esc(feedback.reason)+(feedback.example?' · 例句：'+esc(feedback.example.en)+' '+esc(feedback.example.zh):'')}</div>`:'';
  /* 热梗彩蛋：30% 概率把"太棒了/再想想"替换成一句网络梗（不影响逻辑） */
  let fbHead='';
  if(feedback&&typeof window.pickMeme==='function'){
    if(feedback.ok){
      if(correctCount>=5){const m=window.pickMeme('winStreak',0.4);if(m)fbHead='<b>'+esc(m)+'</b>';}
    }else{
      const wrongInARow=Math.max(0,questions.length-correctCount-(qIndex));
      if(wrongInARow>=2){const m=window.pickMeme('loseStreak',0.35);if(m)fbHead='<b>'+esc(m)+'</b>';}
    }
  }
  const eggTip=(feedback&&feedback.ok&&lastEggDrop)?`<span class="egg-drop">🥚 ${lastEggDrop.shiny?'✨ 闪光蛋！':'词灵蛋 +1'}</span>`:'';
  const fb=feedback?`<div class="feedback ${feedback.ok?'ok':'bad'}">${fbHead||('<b>'+(feedback.ok?'✓ 太棒了！':'✗ 再想想')+'</b>')}${
    feedback.ok?'答对！+10 XP 已计入':'正确答案：'+feedback.text}${eggTip}${fbWhy}</div>`:'';
  const timer=modeId==='blitz'?`<div class="timer" style="height:8px;background:#eee;border-radius:99px;overflow:hidden;margin-bottom:8px">
    <i style="display:block;height:100%;width:100%;background:var(--gold)"></i></div>
    <small id="timerText" style="font-size:11px;color:var(--muted)">60s</small>`:'';
  screenEl.innerHTML=`<div class="overlay"><div class="overlay-top">
      <button class="back" data-act="close" style="border:none;background:none;font-weight:800;color:var(--muted);padding:8px 0;min-height:44px">← 退出</button>
      <div class="pbar"><i style="width:${(qIndex/questions.length)*100}%"></i></div>
      <span style="font-size:12px;color:var(--muted);font-weight:800">${qIndex+1}/${questions.length}</span></div>
    <div class="overlay-body"><div class="qtype">${label}</div>${timer}${body}</div>
    <div class="overlay-foot"><div>${fb}<button class="primary ${feedback&&!feedback.ok?'bad':''}" data-act="${answered?'next':'check'}">
      ${answered?'继续':'检查'}</button></div></div></div>`;
  if((q.type==='spell'||q.type==='blank')&&!answered){const inp=document.getElementById('spellInput');if(inp)inp.focus();}
}
function renderMatch(){
  const m=matchState;
  const left=m.pairs.map(w=>`<button class="match-item ${m.sel===w.en?'sel':''} ${m.matched[w.zh]?'gone':''}" data-act="pair" data-side="en" data-val="${w.en}">${w.en}</button>`).join('');
  const right=m.right.map(zh=>`<button class="match-item ${m.matched[zh]?'gone':''}" data-act="pair" data-side="zh" data-val="${zh}">${zh}</button>`).join('');
  screenEl.innerHTML=`<div class="overlay"><div class="overlay-top">
    <button class="back" data-act="close" style="border:none;background:none;font-weight:800;color:var(--muted);padding:8px 0;min-height:44px">← 退出</button>
    <div class="pbar"><i style="width:${m.done/m.pairs.length*100}%"></i></div>
    <span style="font-size:12px;color:var(--muted);font-weight:800">${m.done}/${m.pairs.length}</span></div>
    <div class="overlay-body"><div class="qtype">单词配对 · 先点英文，再点对应中文</div>
      <div class="match-grid">${left}${right}</div></div></div>`;
}
function renderResult(){
  const r=resultData;
  const eggN=(typeof window.LingoPets==='object')?window.LingoPets.session():0;
  const rewards=[`<span class="reward">+${r.right*10+r.bonus} XP</span>`];
  if(r.coins)rewards.push(`<span class="reward">+${r.coins} 💰</span>`);
  r.newlyTasks.forEach(t=>rewards.push(`<span class="reward">任务达成 ${t.name}</span>`));
  r.newlyBadges.forEach(b=>rewards.push(`<span class="reward">${b.icon} ${b.name}</span>`));
  screenEl.innerHTML=`<div class="overlay"><div class="overlay-top">
    <button class="back" data-act="close" style="border:none;background:none;font-weight:800;color:var(--muted);padding:8px 0;min-height:44px">← 关闭</button>
    <b style="font-size:13px">本轮结算</b></div>
    <div class="overlay-body"><div class="result"><div class="result-icon">${r.stars>0?'🎉':'💪'}</div>
      <h1>${r.title}</h1>${r.stars?`<div class="big-stars">${'⭐'.repeat(r.stars)}${'☆'.repeat(3-r.stars)}</div>`:''}
      <div class="stat-grid"><div class="stat"><b>${r.right}/${r.done}</b><span>答对</span></div>
        <div class="stat"><b>${Math.round(r.ratio*100)}%</b><span>正确率</span></div>
        <div class="stat"><b>${state.streak.count}</b><span>连胜天</span></div></div>
      <div class="reward-row">${rewards.join('')}</div>
      ${eggN?`<div class="egg-haul"><div class="egg-haul-txt"><b>🥚 本轮收获 ${eggN} 枚词灵蛋</b>
        <small>快去小窝，孵出你的专属词灵</small></div>
        <button class="cta gold" data-act="pet-nest">去孵化 →</button></div>`:''}
      ${freezeUsedNotice?`<div class="tip" style="color:var(--purple)">${freezeUsedNotice}</div>`:''}
      ${lastReport?`<div class="cta-row" style="margin-top:12px">
        <button class="cta" data-act="report-preview">${emojiImg('📄','top3d')} 查看报告</button>
        <button class="cta ghost" data-act="report-download">⬇️ 下载 PDF</button>
        <button class="cta ghost" data-act="report-save">${window.LingoReport.get(lastReport.id)?'✓ 已保存':emojiImg('💾','top3d')+' 保存'}</button></div>`:''}
      <button class="primary" data-act="close">继续冒险</button>
      ${mode==='single'?`<div class="cta-row"><button class="cta ghost" data-act="single" data-en="${wordCardEn}">再练一次</button></div>`:''}
      <div class="note">真实掌握率 ${realMastery()}%（${masteredCount()}/${learnedCount()} 词）· 到期复习 ${dueWords().length} 词</div>
    </div></div></div>`;
}
function renderWordCard(){
  const w=wordOf(wordCardEn);if(!w){overlay=null;render();return;}
  const s=statusOf(w.en),SN=['未学习','学习中','基本掌握','熟练掌握'];
  const r=state.words[w.en];
  const mem=r?`等级 ${r.level} · 答对 ${r.right} 次 · 答错 ${r.wrong} 次<br>
    连续记住 ${r.streak||0} 次 · 难度系数 ${(r.difficulty||1).toFixed(2)} · 遗忘 ${r.forgets||0} 次<br>
    上次练习 ${r.last||'—'}（${r.lastOk===true?'答对':r.lastOk===false?'答错':'—'}）· 下次复习 ${r.due?fmtDate(new Date(r.due)):'待安排'}`:
    '尚未学习，去课程或游戏里遇到它吧';
  const sents=sentencesFor(w.en);
  const sentHtml=sents.length?sents.map(x=>`<div style="margin-top:6px">
      <b>${esc(x.en)}</b><br><span style="color:var(--muted)">${esc(x.zh)}</span>
      <button class="mini" data-act="speak-sentence" data-text="${esc(x.en)}" style="margin-left:6px">${emojiImg('🔊','top3d')} 朗读例句</button></div>`).join(''):
    '<div style="margin-top:6px;color:var(--muted)">本课程句子中暂无包含该词的例句。</div>';
  screenEl.innerHTML=`<div class="overlay"><div class="overlay-top">
    <button class="back" data-act="close" style="border:none;background:none;font-weight:800;color:var(--muted);padding:8px 0;min-height:44px">← 返回</button>
    <b style="font-size:13px">单词卡片</b></div>
    <div class="overlay-body"><div class="card" style="text-align:center">
      <div class="wordcard-emoji">${emojiImg(w.emoji,'wordcard3d')}</div><div class="wordcard-en">${w.en}</div>
      <div class="wordcard-zh">${w.zh}</div>
      <button class="speak" data-act="speak-word" data-en="${w.en}">${emojiImg('🔊','top3d')} 听发音</button>
      <div style="margin-top:12px"><span class="tag">${SN[s]}</span></div>
      <div class="tip" style="text-align:left"><b>记忆档案</b><br>${mem}</div>
      <div class="tip" style="text-align:left"><b>课程例句</b>${sentHtml}</div>
      <div class="cta-row"><button class="cta" data-act="single" data-en="${w.en}">立即练习</button>
        ${state.wrongBook.includes(w.en)?`<button class="cta ghost" data-act="unwrong" data-en="${w.en}">移出错词本</button>`:''}</div>
      <div class="tip">内置词库卡片（非 AI）：无音标/词性字段，例句仅从现有课程句子匹配；不调用外部模型。</div>
    </div></div></div>`;
}
function renderPets(){
  if(typeof window.LingoPets!=='object'){overlay=null;render();return;}
  const P=window.LingoPets;
  const eggs=P.eggs(),pets=P.pets(),codex=P.codex();
  const tabs=[['pets','🐾 我的词灵 '+pets.length],['eggs','🥚 词灵蛋 '+eggs.length],
    ['codex',emojiImg('📖','h3d')+' 图鉴 '+Object.keys(codex).length+'/'+P.types.length]];
  const tabHtml=tabs.map(t=>`<button class="pet-tab ${petTab===t[0]?'on':''}" data-act="pet-tab" data-t="${t[0]}">${t[1]}</button>`).join('');
  let body='';

  if(petJustHatched){
    const t=P.typeOf(petJustHatched.type),rar=P.rarity[t.rarity],sk=P.skinOf(petJustHatched.skin);
    body=`<div class="hatch-show"><div class="hatch-rays">✨</div>
      <div class="hatch-avatar" style="background:${t.bg};border-color:${sk.ring}"><img src="${P.imgOf(t.id)}" alt="${t.name}"></div>
      <h2>孵化成功！</h2><div class="hatch-name">${esc(petJustHatched.name)}</div>
      <div class="hatch-rarity" style="color:${rar.color}">${rar.stars} ${rar.name}${petJustHatched.shiny?' · ✨闪光':''}</div>
      <p class="sub">${t.trait}。它已经住进你的小窝啦！</p>
      <button class="cta gold" data-act="pet-hatch-done">收下啦 ${emojiImg('🎉','top3d')}</button></div>`;
  }else if(petHatching){
    const egg=eggs.filter(e=>e.id===petHatching)[0];
    if(!egg){petHatching=null;render();return;}
    body=`<div class="card hatch-box"><div class="hatch-egg ${egg.shiny?'shiny':''}"><img src="${P.eggImg()}" alt="词灵蛋"></div>
      <h2>${egg.shiny?'✨ 闪光蛋要破壳了！':'蛋蛋要破壳了！'}</h2>
      <p class="sub">${egg.shiny?'这只一定是稀有或史诗词灵！':'给它取个名字，从此就是你的伙伴。'}</p>
      <input class="spell-input" id="petNameInput" data-act="pet-name" maxlength="8"
        placeholder="取个名字（最多 8 个字）" value="${esc(modalText||'')}">
      <div class="cta-row"><button class="cta gold" data-act="pet-hatch-confirm">✨ 破壳！</button>
        <button class="cta ghost" data-act="pet-hatch-cancel">再等等</button></div></div>`;
  }else if(petTab==='pets'){
    if(!pets.length){
      body=`<div class="card empty-pet"><div class="empty-ico">${emojiImg('🐣','big3d')}</div><h2>小窝还是空的</h2>
        <p class="sub">去学习或玩游戏，每答对一道题就会掉一枚词灵蛋。攒够了来这里孵化！</p>
        <button class="cta gold" data-act="pet-back">去答题赚蛋 🥚</button></div>`;
    }else{
      body=`<div class="pet-grid">${pets.map(p=>{
        const t=P.typeOf(p.type),sk=P.skinOf(p.skin),rar=P.rarity[t.rarity];
        return `<button class="pet-card ${petSel===p.id?'sel':''}" data-act="pet-select" data-id="${p.id}">
          <div class="pet-art" style="background:${t.bg};border-color:${sk.ring}"><span>${sk.deco}</span><img src="${P.imgOf(t.id)}" alt="${t.name}"></div>
          <b>${esc(p.name)}</b><small style="color:${rar.color}">${rar.stars} ${t.name}</small>
          ${P.partner()&&P.partner().id===p.id?'<i class="partner-flag">搭档</i>':''}</button>`;
      }).join('')}</div>`;
      const sel=petSel?P.find(petSel):null;
      if(sel){
        const t=P.typeOf(sel.type),sk=P.skinOf(sel.skin),rar=P.rarity[t.rarity];
        const isPartner=!!(P.partner()&&P.partner().id===sel.id);
        body+=`<div class="card pet-detail"><div class="pet-detail-head">
          <div class="pet-detail-art" style="background:${t.bg};border-color:${sk.ring}"><span class="deco-badge">${sk.deco}</span><img src="${P.imgOf(t.id)}" alt="${t.name}"></div>
          <div style="flex:1;min-width:0"><h2 style="margin:0">${esc(sel.name)}
            <button class="mini" data-act="pet-rename" data-id="${sel.id}">改名</button></h2>
            <p class="sub" style="margin:2px 0">${t.name} · <span style="color:${rar.color}">${rar.stars} ${rar.name}</span>${sel.shiny?' ✨闪光':''}</p>
            <p class="sub" style="margin:0">${t.trait}</p></div></div>
          ${petRenaming===sel.id?`<div class="cta-row"><input class="spell-input" id="petRenameInput" data-act="pet-rename-input"
              maxlength="8" placeholder="新名字" value="${esc(sel.name)}">
            <button class="cta" data-act="pet-rename-confirm">确定</button></div>`:''}
          <div class="skin-label">🎀 换个装扮</div>
          <div class="skin-row">${P.skins.map(s=>`<button class="skin-chip ${sel.skin===s.id?'on':''}"
            data-act="pet-skin" data-id="${sel.id}" data-s="${s.id}" title="${s.name}">
            <span>${s.deco||'⚪'}</span><small>${s.name}</small></button>`).join('')}</div>
          <button class="cta ${isPartner?'ghost':'blue'}" data-act="pet-partner" data-id="${sel.id}" style="margin-top:12px">
            ${isPartner?'✓ 已经是搭档':'⭐ 设为我的搭档'}</button></div>`;
      }else{
        body+=`<div class="tip" style="margin-top:10px">点上面的词灵，可以给它改名、换装扮、设为搭档。</div>`;
      }
    }
  }else if(petTab==='eggs'){
    if(!eggs.length){
      body=`<div class="card empty-pet"><div class="empty-ico">🥚</div><h2>还没有蛋</h2>
        <p class="sub">每答对一道题就掉一枚蛋，连对 3 题还有机会掉闪光蛋。快去玩一关吧！</p>
        <button class="cta gold" data-act="pet-back">去答题赚蛋 🥚</button></div>`;
    }else{
      body=`<p class="sub">点一枚蛋开始孵化。普通蛋也可能孵出稀有词灵哦！</p>
        <div class="egg-grid">${eggs.map(e=>`<button class="egg-card ${e.shiny?'shiny':''}" data-act="pet-hatch" data-id="${e.id}">
          <div class="egg-emoji"><img src="${P.eggImg()}" alt="词灵蛋"><span class="egg-shine">${e.shiny?'✨':''}</span></div>
          <b>${e.shiny?'闪光蛋':'词灵蛋'}</b><small>${e.shiny?'必出稀有以上':'点我孵化'}</small></button>`).join('')}</div>`;
    }
  }else{
    body=`<p class="sub">已经养出的词灵会点亮图鉴，集齐 12 只就是词灵大师！</p>
      <div class="pet-codex">${P.types.map(t=>{
        const n=codex[t.id]||0,got=n>0,rar=P.rarity[t.rarity];
        return `<div class="codex-pet ${got?'got':'locked'}">
          <div class="codex-ico" style="background:${got?t.bg:'#eef0f2'}">${got?`<img src="${P.imgOf(t.id)}" alt="${t.name}">`:'❔'}</div>
          <b>${got?t.name:'？？？'}</b><small style="color:${got?rar.color:'#aaa'}">${rar.stars} ${rar.name}</small>
          <small>${got?'已收集 '+n+' 只':'未解锁'}</small></div>`;
      }).join('')}</div>`;
  }

  screenEl.innerHTML=`<div class="overlay"><div class="overlay-top">
    <button class="back" data-act="pet-back" style="border:none;background:none;font-weight:800;color:var(--muted);padding:8px 0;min-height:44px">← 返回</button>
    <b style="font-size:13px">🥚 词灵小窝</b></div>
    <div class="overlay-body"><div class="pet-tabs">${tabHtml}</div>${body}</div></div>`;
}
function renderImportModal(){
  const isPaste=overlay==='paste-code';
  screenEl.innerHTML=`<div class="overlay"><div class="overlay-top">
    <button class="back" data-act="close-modal" style="border:none;background:none;font-weight:800;color:var(--muted);padding:8px 0;min-height:44px">← 返回</button>
    <b style="font-size:13px">${isPaste?'粘贴进度码':'导入进度'}</b></div>
    <div class="overlay-body"><div class="card">
      <p class="sub">${isPaste?'把另一台设备生成的进度码粘贴到下面，点「确认导入」。':
        '选择之前导出的 JSON 存档文件；导入会覆盖当前进度，建议先导出备份。'}</p>
      ${isPaste?`<textarea id="codeInput" class="spell-input" data-act="code" style="width:100%;height:120px;font-size:12px" placeholder="LINGO1.... 或完整的 JSON 存档">${esc(modalText)}</textarea>
        <div class="cta-row" style="margin-top:10px"><button class="cta" data-act="confirm-code">确认导入</button></div>`:
        `<input type="file" id="importFile" accept=".json,application/json" style="margin:12px 0">
        <div class="cta-row"><button class="cta" data-act="confirm-file">确认导入文件</button></div>`}
      ${modalText&&!isPaste?`<div class="tip" style="color:var(--red-d)">${esc(modalText)}</div>`:''}
    </div></div></div>`;
}
function renderCodeModal(){
  screenEl.innerHTML=`<div class="overlay"><div class="overlay-top">
    <button class="back" data-act="close-modal" style="border:none;background:none;font-weight:800;color:var(--muted);padding:8px 0;min-height:44px">← 返回</button>
    <b style="font-size:13px">我的进度码</b></div>
    <div class="overlay-body"><div class="card">
      <p class="sub">复制下面整段进度码，在另一台设备「粘贴进度码」即可还原全部学习进度。</p>
      <textarea id="codeOut" class="spell-input" readonly style="width:100%;height:150px;font-size:11px" onclick="this.select()">${esc(modalText)}</textarea>
      <div class="cta-row" style="margin-top:10px"><button class="cta" data-act="copy-code">复制进度码</button></div>
      <p class="sub" style="margin-top:8px">进度码含本机 XP / 单词 / 错词 / 成就 / 连胜，请妥善保管，勿公开发布。</p>
    </div></div></div>`;
}
function renderHelp(){
  screenEl.innerHTML=`<div class="overlay"><div class="overlay-top">
    <button class="back" data-act="help-back">← 返回</button>
    <b style="font-size:13px">玩法说明 · 3 分钟上手</b><span></span></div>
    <div class="overlay-body help-body">
      <div class="help-hero"><div class="help-hero-icon">${emojiImg('🦉','hero3d')}</div><h1>先学，再打，再变强</h1>
        <p class="sub">这不是打卡软件。单词越熟，远征伤害越高；远征越深，越愿意把词记熟。下面四步就是完整循环。</p></div>
      <div class="help-steps">
        <div class="help-step"><b>1</b><span>📖 学习</span><p>在「学习」里按关卡学新词，6 题一课，完成解锁下一课。</p></div>
        <div class="help-step"><b>2</b><span>🧠 复习</span><p>到期的词会进入复习队列；答错进错词本，按遗忘曲线再出现。</p></div>
        <div class="help-step"><b>3</b><span>⚔️ 远征</span><p>选章节和 3 只词灵，走 4 层地图；答对输出、答错挨打，通关拿星尘。</p></div>
        <div class="help-step"><b>4</b><span>🏕️ 营地</span><p>星尘永久强化生命/能量/治疗；词灵升级；图鉴和委托记录长期进度。</p></div>
      </div>
      <div class="card"><h2>${emojiImg('⚔️','h3d')} 战斗规则</h2><ul class="help-list">
        <li><b>答对</b>：造成伤害、获得护盾、连击和词律；连击越高伤害越高。</li>
        <li><b>答错</b>：掉血、连击清零、遗忘侵蚀 +1；侵蚀会让后续答错更疼。</li>
        <li><b>词律共鸣</b>：连续答对攒满 100，可释放一次大招；效果由 3 只词灵的组合决定。</li>
        <li><b>敌人意图</b>：每回合公开下一步动作；看到蓄力就准备防御，看到诅咒就尽量别错。</li>
      </ul></div>
      <div class="card"><h2>${emojiImg('🧩','h3d')} 构筑与长期目标</h2><ul class="help-list">
        <li><b>遗物</b>：25 件分 4 大流派；同派 2 件/4 件有套组效果，奖励会偏向你已有的流派。</li>
        <li><b>章节</b>：18 章 × 3 词境；普通通关解锁困难，困难通关解锁噩梦。</li>
        <li><b>星火委托</b>：长期目标（通关、收集、共鸣、四件套、登塔），在营地里领取星尘。</li>
        <li><b>记忆回廊</b>：用到期词和错词打一场短远征，专门把复习变成战斗。</li>
      </ul></div>
      <div class="card"><h2>${emojiImg('💾','h3d')} 数据与续玩</h2><ul class="help-list">
        <li>进度保存在本机浏览器；远征进行中会自动保存，可在首页/游戏中心继续。</li>
        <li>「我的 → 生成进度码」可跨设备迁移学习与元进度；局内续玩只保留在本机。</li>
        <li>单文件版和开发版都支持离线，不需要账号或网络。</li>
      </ul></div>
      <div class="cta-row"><button class="cta" data-act="battle-start">直接开一局</button>
        <button class="cta ghost" data-act="help-back">回到游戏中心</button></div>
      <p class="note">提示：选项可用键盘 1–4 选择，Enter 检查/继续。</p>
    </div></div>`;
}
function render(){
  renderTop();renderTabs();
  if(overlay==='quiz'){if(mode==='match')renderMatch();else renderQuiz();return;}
  if(overlay==='result'){renderResult();return;}
  if(overlay==='wordcard'){renderWordCard();return;}
  if(overlay==='help'){renderHelp();return;}
  if(overlay==='pets'){renderPets();return;}
  if(overlay==='battle'){renderBattle();return;}
  if(overlay==='expedition'||overlay==='chapter'||overlay==='team'||overlay==='camp'){renderBattleHub();return;}
  if(overlay==='import'||overlay==='paste-code'){renderImportModal();return;}
  if(overlay==='show-code'){renderCodeModal();return;}
  if(tab==='home')screenEl.innerHTML=renderHome();
  else if(tab==='games')screenEl.innerHTML=renderGames();
  else if(tab==='words')screenEl.innerHTML=renderWords();
  else if(tab==='achieve')screenEl.innerHTML=renderAchieve();
  else screenEl.innerHTML=renderMine();
}

/* ---------- 事件 ---------- */
function handleClick(e){
  const el=e.target.closest('[data-act]');if(!el)return;
  const a=el.dataset.act;
  if(a==='map-toggle'){homeMapExpanded=!homeMapExpanded;render();return;}
  /* 词灵小窝 */
  if(a==='pet-nest'||a==='pet-back'){
    if(a==='pet-nest'){overlay='pets';petTab='pets';petHatching=null;petJustHatched=null;petRenaming=null;}
    else{overlay=null;petHatching=null;petJustHatched=null;petRenaming=null;}
    render();return;
  }
  if(a==='pet-tab'){petTab=el.dataset.t;petHatching=null;petJustHatched=null;petRenaming=null;render();return;}
  if(a==='pet-select'){petSel=el.dataset.id;petRenaming=null;render();return;}
  if(a==='pet-hatch'&&typeof window.LingoPets==='object'){
    petHatching=el.dataset.id;modalText='';render();return;
  }
  if(a==='pet-hatch-cancel'){petHatching=null;modalText='';render();return;}
  if(a==='pet-hatch-confirm'&&typeof window.LingoPets==='object'&&petHatching){
    const born=window.LingoPets.hatch(petHatching,modalText);
    petHatching=null;modalText='';
    if(born){petJustHatched=born;petSel=born.id;sfx('win');}
    render();return;
  }
  if(a==='pet-hatch-done'){petJustHatched=null;petTab='pets';render();return;}
  if(a==='pet-skin'&&typeof window.LingoPets==='object'){
    window.LingoPets.setSkin(el.dataset.id,el.dataset.s);render();return;
  }
  if(a==='pet-partner'&&typeof window.LingoPets==='object'){
    window.LingoPets.setPartner(el.dataset.id);notice='已设为搭档，首页能看到它啦！';render();return;
  }
  if(a==='pet-rename'){petRenaming=el.dataset.id;render();return;}
  if(a==='pet-rename-confirm'&&typeof window.LingoPets==='object'&&petRenaming){
    window.LingoPets.rename(petRenaming,modalText);petRenaming=null;modalText='';render();return;
  }
  const savedRp=el.dataset.id&&typeof window.LingoReport==='object'?window.LingoReport.get(el.dataset.id):null;
  const activeReport=savedRp||lastReport||(typeof window.__currentBattleReport==='function'?window.__currentBattleReport():null);
  if(a==='report-preview'&&activeReport&&typeof window.LingoReport==='object'){
    window.LingoReport.preview(activeReport);return;
  }
  if(a==='report-download'&&activeReport&&typeof window.LingoReport==='object'){
    const name=window.LingoReport.download(activeReport);
    notice='已生成 PDF：'+name;render();return;
  }
  if(a==='report-save'&&activeReport&&typeof window.LingoReport==='object'){
    const wasSaved=!!(activeReport.id&&window.LingoReport.get(activeReport.id));
    notice=window.LingoReport.save(activeReport)?(wasSaved?'报告已更新，仍只有一份，可在「我的 → 学习报告」回看。':'报告已保存，可在「我的 → 学习报告」回看。'):'保存失败：本机存储空间不足。';
    render();return;
  }
  if(a==='report-open'&&typeof window.LingoReport==='object'){
    const rp=window.LingoReport.get(el.dataset.id);if(rp)window.LingoReport.preview(rp);return;
  }
  if(a==='report-del'&&typeof window.LingoReport==='object'){
    if(confirm('删除这份报告？')){window.LingoReport.remove(el.dataset.id);render();}return;
  }
  if(a==='help'){if(state.meta)state.meta.helpSeen=true;overlay='help';save();render();return;}
  if(a==='help-back'){overlay=null;tab='games';render();return;}
  if(a==='battle-start'&&typeof openExpedition==='function'){openExpedition();return;}
  if(a==='camp'&&typeof openCamp==='function'){openCamp();return;}
  if(a==='camp-codex'&&typeof openCamp==='function'){openCamp('codex');return;}
  if(a==='camp-quests'&&typeof openCamp==='function'){openCamp('quests');return;}
  if(a==='camp-history'&&typeof openCamp==='function'){openCamp('history');return;}
  if(a==='endless'&&typeof openEndless==='function'){openEndless();return;}
  if(a==='review-expedition'&&typeof openReviewTeam==='function'){openReviewTeam();return;}
  if(a==='resume-run'&&typeof resumeActiveRun==='function'){
    if(!resumeActiveRun())notice='存档中的远征无法恢复，可放弃后重新开始';
    return;
  }
  if(a==='discard-run'){
    if(confirm('确定放弃已保存的远征？本局遗物和局内金币会丢失，星尘与词灵经验不会结算。')){
      if(typeof discardActiveRun==='function')discardActiveRun();
      else if(state.meta)state.meta.activeRun=null;
      save();render();
    }
    return;
  }
  if(overlay&&['battle','expedition','chapter','team','camp'].includes(overlay)
    &&typeof handleBattleClick==='function'&&handleBattleClick(a,el))return;
  if(a==='tab'){stopBlitz();tab=el.dataset.tab;overlay=null;notice='';render();return;}
  if(a==='bank'){if(BANKS.some(b=>b.id===el.dataset.bank)){bank=el.dataset.bank;filterUnit=0;wordQuery='';wordView='all';wordPage=1;}
    stopBlitz();overlay=null;notice='';render();return;}
  if(a==='close'){stopBlitz();if(run)run=null;overlay=null;render();return;}
  if(a==='close-modal'){overlay=null;modalText='';notice='';render();return;}
  if(a==='lesson'){startLesson(el.dataset.id);return;}
  if(a==='game'){startGame(el.dataset.id);return;}
  if(a==='daily'){startDaily();return;}
  if(a==='review'){startReview(false);return;}
  if(a==='review-all'){startReview(true);return;}
  if(a==='review-wrong'){startWrongReview();return;}
  if(a==='filter'){filterUnit=Number(el.dataset.i);wordPage=1;render();return;}
  if(a==='wordview'){wordView=el.dataset.v;wordPage=1;notice='';render();return;}
  if(a==='wordpage'){wordPage=Number(el.dataset.p);render();return;}
  if(a==='wordcard'){wordCardEn=el.dataset.en;overlay='wordcard';render();return;}
  if(a==='single'){startSingle(el.dataset.en);return;}
  if(a==='unwrong'){state.wrongBook=state.wrongBook.filter(en=>en!==el.dataset.en);save();render();return;}
  if(a==='speak'){speak(currentQ()&&currentQ().word?currentQ().word.en:'');return;}
  if(a==='speak-word'){speak(el.dataset.en);return;}
  if(a==='speak-sentence'){speak(el.dataset.text);return;}
  if(a==='opt'&&!answered){picked=el.dataset.value;render();return;}
  if(a==='token'&&!answered){tokenOrder.push(Number(el.dataset.i));render();return;}
  if(a==='check'){submitAnswer();return;}
  if(a==='next'){nextQuestion();return;}
  if(a==='pair'){pairClick(el.dataset.side,el.dataset.val);return;}
  if(a==='export'){
    const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a2=document.createElement('a');
    a2.href=url;a2.download='lingo-progress.json';a2.click();URL.revokeObjectURL(url);return;
  }
  if(a==='import'){modalText='';overlay='import';render();return;}
  if(a==='paste-code'){modalText='';overlay='paste-code';render();return;}
  if(a==='show-code'){modalText=packState(state);overlay='show-code';render();return;}
  if(a==='copy-code'){
    try{const ta=document.getElementById('codeOut');if(ta&&ta.select){ta.select();document.execCommand('copy');}}
    catch(e){}
    notice='已复制进度码，去另一台设备粘贴即可';overlay=null;render();return;
  }
  if(a==='confirm-file'){
    try{
      const f=document.getElementById('importFile');
      if(!f||!f.files||!f.files[0])throw new Error('请先选择 JSON 文件');
      const reader=new FileReader();
      reader.onload=()=>{try{
        const imported=importProgress(String(reader.result));
        state=imported;save();overlay=null;tab='mine';
        notice='✅ 进度导入成功：XP '+state.xp+' · 已学 '+learnedCount()+' 词';render();
      }catch(err){modalText='导入失败：'+err.message;render();}};
      reader.readAsText(f.files[0]);
    }catch(err){modalText='导入失败：'+err.message;render();}
    return;
  }
  if(a==='confirm-code'){
    try{
      const ta=document.getElementById('codeInput');
      const imported=importProgress(ta?ta.value:modalText);
      state=imported;save();overlay=null;tab='mine';
      notice='✅ 进度码导入成功：XP '+state.xp+' · 已学 '+learnedCount()+' 词';render();
    }catch(err){modalText='导入失败：'+err.message;render();}
    return;
  }
  if(a==='toggle-sound'){state.sound=!state.sound;save();render();return;}
  if(a==='buy-freeze'){
    if(buyFreeze())notice='✅ 已购买连胜冻结卡，剩余 '+state.freezeCards+' 张';
    else notice='金币不足，购买冻结卡需要 50💰';
    render();return;
  }
  if(a==='wipe'){
    if(confirm('确定重置全部学习进度？此操作不可撤销。')){stopBlitz();state=defaultState();save();tab='home';wordView='all';notice='';overlay=null;render();}
    return;
  }
}
screenEl.addEventListener('click',handleClick);
tabbarEl.addEventListener('click',handleClick);
/* ---------- 顶栏 BGM 开关（内联 SVG，不依赖 emoji 字体） ---------- */
(function initBgmToggle(){
  const btn=document.getElementById('bgmToggle');
  if(!btn)return;
  const SVG_ON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="15" r="3"/></svg>';
  const SVG_OFF='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="15" r="3"/><line x1="3.5" y1="20.5" x2="20.5" y2="3.5"/></svg>';
  window.__LINGO_BGM_ICONS__={on:SVG_ON,off:SVG_OFF};
  function refresh(){
    const enabled=window.BGM&&window.BGM.isEnabled?window.BGM.isEnabled():true;
    btn.innerHTML=enabled?SVG_ON:SVG_OFF;
    btn.classList.toggle('off',!enabled);
    btn.title=enabled?'背景音乐：开（点击关闭）':'背景音乐：关（点击开启）';
    btn.setAttribute('aria-label',enabled?'背景音乐：开':'背景音乐：关');
  }
  refresh();
  window.__LINGO_BGM_REFRESH__=refresh;
  btn.addEventListener('click',ev=>{
    ev.preventDefault();ev.stopPropagation();
    if(window.BGM&&window.BGM.toggle)window.BGM.toggle();
    refresh();
  });
})();
screenEl.addEventListener('input',e=>{
  if(e.target.dataset.act==='spell')typed=e.target.value;
  if(e.target.dataset.act==='code')modalText=e.target.value;
  if(e.target.dataset.act==='pet-name'||e.target.dataset.act==='pet-rename-input')modalText=e.target.value;
  if(e.target.dataset.act==='bt-spell'&&typeof handleBattleInput==='function')handleBattleInput(e);
  if(e.target.dataset.act==='search'){wordQuery=e.target.value;render();
    const inp=document.getElementById('wordSearch');if(inp){inp.focus();inp.setSelectionRange(inp.value.length,inp.value.length);}}
});
document.addEventListener('keydown',e=>{
  if(overlay!=='quiz'||mode==='match')return;
  if(!answered&&/^[1-4]$/.test(e.key)){
    const q=currentQ();
    if(q&&q.options&&q.options[Number(e.key)-1]!==undefined){
      picked=q.options[Number(e.key)-1];render();e.preventDefault();return;
    }
  }
  if(e.key==='Enter'){e.preventDefault();answered?nextQuestion():submitAnswer();}
});

/* ---------- 测试接口（只读/前置；E2E 仍用真实输入） ---------- */
window.__LINGO_TEST__={
  state:()=>JSON.parse(JSON.stringify(state)),
  setState:s=>{state=s;save();render();},
  reset:()=>{stopBlitz();state=defaultState();save();tab='home';bank='base';filterUnit=0;wordQuery='';wordPage=1;
    wordView='all';notice='';overlay=null;mode=null;render();},
  tab:()=>tab, overlay:()=>overlay, screen:()=>overlay||'tab:'+tab,
  bank:()=>bank, bankWords:()=>bankWords().map(w=>w.en), bankUnits:()=>bankUnits().map(u=>u.id),
  setBank:b=>{if(BANKS.some(x=>x.id===b))bank=b;filterUnit=0;wordQuery='';wordView='all';wordPage=1;render();},
  wordView:()=>wordView, setWordView:v=>{wordView=v==='wrong'?'wrong':'all';notice='';render();},
  goTab:t=>{stopBlitz();tab=t;overlay=null;notice='';render();},
  questions:()=>questions.map(q=>({type:q.type,answer:q.answer,options:q.options||null,
    scrambled:q.scrambled||null,blank:q.blank||null,full:q.full||null,zh:q.zh||null,
    word:q.word?{en:q.word.en,zh:q.word.zh}:null})),
  answer:()=>currentQ()?currentQ().answer:null,
  select:v=>{picked=v;render();},type:v=>{typed=v;render();},
  addToken:v=>{const q=currentQ();if(!q)return;
    if(typeof v==='number'){if(!tokenOrder.includes(v))tokenOrder.push(v);}
    else{const i=q.scrambled.findIndex((w,j)=>w===v&&!tokenOrder.includes(j));if(i>=0)tokenOrder.push(i);}
    render();},
  submit:submitAnswer,next:nextQuestion,
  goto:startLesson,startGame,startReview,startDaily,startSingle,startWrongReview,
  sentenceQuestion,sentencesFor,priorityWords,reviewPriority,upgradeState,
  blankQuestion,blankOrSpell,lessonQuestions,mixedQuestions,
  dailySeed,makeRng,reasonTag,feedbackExample,feedback:()=>feedback,
  packState,parseImport,importProgress,b64encode,b64decode,
  buyFreeze,updateStreak,
  sfxLog:()=>sfxLog.slice(),sfx,
  modalText:()=>modalText,
  notice:()=>notice,
  lastReport:()=>lastReport,
  setQuestions:qs=>{questions=qs;qIndex=0;correctCount=0;answerLog=[];lastReport=null;resetAnswer();mode='single';modeId='single';overlay='quiz';render();},
  timerRunning:()=>blitzTimer!==null,
  removeWrong:en=>{state.wrongBook=state.wrongBook.filter(x=>x!==en);save();render();},
  isUnlocked,dueWords,statusOf,learnedCount,masteredCount,realMastery,levelOf,recordAnswer,
  get current(){return {qIndex,correctCount,answered,picked,typed,tokenOrder:[...tokenOrder],
    tokenWords:tokenOrder.map(i=>currentQ()?currentQ().scrambled[i]:'')};}
};

/* 终极防线：存档字段异常导致首次渲染抛错时，自动重置为干净状态，绝不留白屏 */
try{render();}catch(e){
  console.error('Lingo 渲染失败，已自动重置存档：',e);
  try{localStorage.removeItem(KEY);}catch(_){}
  state=defaultState();notice='检测到旧版存档异常，已自动重置，可以正常学习了。';
  render();
}

/* ---------- 首启问卷：完成后由 onboarding.js 回调应用推荐词库 ---------- */
window.__LINGO_APPLY_ONBOARDING__=function(profile){
  if(profile&&profile.recommendedBank&&BANKS.some(b=>b.id===profile.recommendedBank)){
    bank=profile.recommendedBank;filterUnit=0;wordQuery='';wordView='all';
  }
  render();
};
/* 触发首启问卷：老用户 / 自动化环境下会静默跳过 */
if(typeof window.LingoOnboarding==='object'&&window.LingoOnboarding){
  try{window.LingoOnboarding.maybeShow();}catch(_){}
}
