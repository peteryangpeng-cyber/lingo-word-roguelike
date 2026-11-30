/* Lingo 英语冒险 · 首启问卷（onboarding）
 * ------------------------------------------------------------------
 * 设计目标：
 *   - 首次打开（localStorage 无 lingo.onboarded=true）时弹出 3 题问卷，
 *     根据答案推荐词库 + 设定每日目标。
 *   - 老用户（已有 lingo.onboarded=true）完全不感知。
 *   - 不修改任何答题逻辑、奖励、记忆曲线；只在完成后写 4 个 key：
 *       lingo.onboarded = "true"
 *       lingo.profile   = JSON{role, goal, timeBank, recommendedBank, dailyGoal}
 *       lingo.currentBank = "gaokao" | "base" | "gre"   （供 app.js 启动时默认选中）
 *       lingo.dailyGoal  = "10" | "20" | "30"           （仅 UI 提示，不强制）
 *   - 自动跳过自动化/无头环境（navigator.webdriver 或 ?e2e=1），避免破坏 e2e。
 * ------------------------------------------------------------------
 * 暴露：
 *   window.LingoOnboarding.maybeShow()  —— 首次启动时调用一次
 *   window.LingoOnboarding.getProfile()  —— 返回已保存的 profile（对象或 null）
 *   window.LingoOnboarding.getDailyGoal()—— 返回数字（0 表示未设置）
 *   window.LingoOnboarding.getBank()      —— 返回推荐词库 id（或 null）
 */
(function(){
  'use strict';

  /* ---------- localStorage 键 ---------- */
  const KEY_ONBOARDED = 'lingo.onboarded';
  const KEY_PROFILE   = 'lingo.profile';
  const KEY_BANK      = 'lingo.currentBank';
  const KEY_GOAL      = 'lingo.dailyGoal';

  function lsGet(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } }
  function lsSet(k,v){ try{ localStorage.setItem(k, String(v)); }catch(_){} }

  /* ---------- 自动化/无头环境自动跳过（保护 e2e-lingo.js） ---------- */
  function isAutomation(){
    try{
      if (typeof navigator !== 'undefined'){
        if (navigator.webdriver === true) return true;
        const ua = navigator.userAgent || '';
        /* Chrome headless=new 的 UA 仍叫 "Chrome"（不含 HeadlessChrome）；
         * 必须靠 e2e 显式打标记，否则首启问卷会在 e2e 里挡住主页 */
        if (/HeadlessChrome|PhantomJS|jsdom/i.test(ua)) return true;
      }
      if (typeof window !== 'undefined'){
        if (window.__LINGO_E2E__) return true;
      }
      const u = (typeof location !== 'undefined' && location.search) || '';
      if (/[?&](e2e|qa|test|ci)=1\b/.test(u)) return true;
    }catch(_){}
    return false;
  }

  /* ---------- 题库（3 题；Q1 4 个选项，其余 3 选项） ---------- */
  const QUESTIONS = [
    {
      key:'role', title:'你是谁？', icon:'🧑',
      options:[
        {v:'pupil',   label:'小学生',         sub:'3-6 年级'},
        {v:'student', label:'中学生',         sub:'初 / 高中'},
        {v:'worker',  label:'大学生 / 上班族', sub:'大学 / 通勤'},
        {v:'other',   label:'其他',           sub:'随便玩玩'}
      ]
    },
    {
      key:'goal', title:'为什么背单词？', icon:'🎯',
      options:[
        {v:'exam',    label:'考试',       sub:'中考 / 高考 / 四六级'},
        {v:'travel',  label:'出国旅游',    sub:'日常交流够用就好'},
        {v:'casual',  label:'随便学学',    sub:'装逼 / 兴趣'}
      ]
    },
    {
      key:'timeBank', title:'每天能学几分钟？', icon:'⏰',
      options:[
        {v:'5',  label:'5 分钟',  sub:'佛系，积少成多'},
        {v:'15', label:'15 分钟', sub:'标准节奏'},
        {v:'30', label:'30 分钟', sub:'硬核冲刺'}
      ]
    }
  ];

  /* ---------- 个性化映射 ---------- */
  function goalOf(timeBank){
    if (timeBank === '5')  return 10;
    if (timeBank === '30') return 30;
    return 20;
  }

  /* 小学生每日目标：比其他人群少一半（5/10/15），不卷、不伤兴趣 */
  function goalOfPupil(timeBank){
    if (timeBank === '5')  return 5;
    if (timeBank === '30') return 15;
    return 10;
  }

  /* 小学生专属可爱话术池；随机挑一句，避免每次都一样 */
  const PUPIL_MSGS = [
    '小朋友，每天 10 个单词就够啦！',
    '慢慢来，一天一小步，一年一大步～',
    '先把基础词玩熟，长大再挑战难词！',
    '认真背完今天的，奖励自己看 5 分钟动画吧～'
  ];
  function pickPupilMsg(){
    try{
      return PUPIL_MSGS[Math.floor(Math.random() * PUPIL_MSGS.length)];
    }catch(_){
      return PUPIL_MSGS[0];
    }
  }

  function recommend(role, goal, timeBank){
    /* 小学生：永远推 base 词库，忽略 Q2（无考试/旅游区分），目标减半 */
    if (role === 'pupil'){
      return { bank: 'base', goal: goalOfPupil(timeBank), msg: pickPupilMsg() };
    }
    let bank = 'base';
    let msg  = '随便玩玩，开心就好';
    if (role === 'other'){
      bank = 'base'; msg = '随便玩玩，开心就好';
    } else if (role === 'student' && goal === 'exam'){
      if (timeBank === '5'){  bank = 'base';   msg = '每天 10 题，积少成多'; }
      else if (timeBank === '15'){ bank = 'gaokao'; msg = '高考核心词，每天推进一点'; }
      else { bank = 'gaokao'; msg = '高考冲刺，每天 30 题'; }
    } else if (role === 'student' && goal === 'travel'){
      bank = 'base'; msg = '旅行高频词，先打基础';
    } else if (role === 'student' && goal === 'casual'){
      bank = 'base'; msg = '轻松背，不卷';
    } else if (role === 'worker' && goal === 'exam'){
      bank = 'gaokao'; msg = '通勤碎片时间，坚持就有回报';
    } else if (role === 'worker' && goal === 'travel'){
      bank = 'base'; msg = '旅游够用就行';
    } else if (role === 'worker' && goal === 'casual'){
      bank = 'base'; msg = '随便玩玩，开心就好';
    }
    return { bank: bank, goal: goalOf(timeBank), msg: msg };
  }

  /* ---------- CSS 注入（只注入一次） ---------- */
  const CSS = `
.onb-root{position:fixed;inset:0;z-index:99998;background:linear-gradient(160deg,#f7fbff 0%,#eef8ff 60%,#fbf6ff 100%);
  display:flex;align-items:center;justify-content:center;padding:20px;
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
  color:#2f3336;-webkit-tap-highlight-color:transparent}
.onb-card{position:relative;width:100%;max-width:420px;background:#fff;border-radius:22px;border:1px solid #e6e8ea;
  box-shadow:0 12px 40px rgba(23,36,40,.12);padding:24px 20px 22px;animation:onbPop .35s ease-out}
.onb-bgm{position:absolute;top:14px;right:14px;z-index:2;width:34px;height:34px;border-radius:50%;
  border:1px solid #e2e6e8;background:#fff;color:#5b6b73;display:flex;align-items:center;justify-content:center;
  cursor:pointer;box-shadow:0 2px 8px rgba(23,36,40,.06);transition:transform .12s,color .12s;
  -webkit-tap-highlight-color:transparent}
.onb-bgm:active{transform:scale(.9)}
.onb-bgm.off{color:#b6bcc0}
.onb-bgm svg{display:block;pointer-events:none}
@keyframes onbPop{0%{transform:scale(.92);opacity:0}100%{transform:scale(1);opacity:1}}
.onb-progress{display:flex;gap:6px;margin-bottom:18px;padding-right:40px}
.onb-progress i{flex:1;height:6px;background:#e9ecee;border-radius:99px;overflow:hidden}
.onb-progress i b{display:block;height:100%;width:0;background:linear-gradient(90deg,#58cc02,#1cb0f6);
  border-radius:99px;transition:width .3s}
.onb-ico{font-size:44px;text-align:center;line-height:1.1;margin-bottom:6px}
.onb-title{font-size:21px;font-weight:900;text-align:center;letter-spacing:-.4px;margin:4px 0 18px;line-height:1.35}
.onb-qidx{font-size:11px;color:#8b9399;text-align:center;font-weight:800;letter-spacing:.6px;margin-bottom:6px}
.onb-opts{display:flex;flex-direction:column;gap:10px}
.onb-opts.onb-opts-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.onb-opt{width:100%;text-align:left;background:#fff;border:1px solid #d5d9dc;border-radius:14px;
  padding:16px 14px;min-height:72px;font-weight:800;font-size:16px;color:#2f3336;
  box-shadow:0 3px 0 #e6e8ea;cursor:pointer;transition:transform .08s,box-shadow .08s,border-color .15s;
  touch-action:manipulation;-webkit-user-select:none;user-select:none}
.onb-opt:active{transform:translateY(2px);box-shadow:0 1px 0 #e6e8ea}
.onb-opt:hover{border-color:#1cb0f6}
.onb-opt b{display:block;font-size:16px;line-height:1.3}
.onb-opt small{display:block;font-size:12px;color:#8b9399;margin-top:4px;font-weight:600;line-height:1.35}
.onb-result{text-align:center}
.onb-result .onb-bank{font-size:17px;font-weight:900;color:#5b2e9e;margin:6px 0 4px}
.onb-result .onb-goal{font-size:32px;font-weight:900;color:#46a302;letter-spacing:-.5px;margin:10px 0 2px}
.onb-result .onb-goal small{font-size:12px;color:#8b9399;font-weight:700;letter-spacing:0;display:block;margin-top:2px}
.onb-result .onb-msg{font-size:13px;color:#4a5054;line-height:1.6;margin:12px auto 18px;max-width:280px;
  background:#fbf8ff;border:1px solid #e2d3f5;border-radius:12px;padding:10px 12px}
.onb-cta{width:100%;border:none;border-radius:14px;padding:15px;font-size:16px;font-weight:900;color:#fff;
  background:linear-gradient(180deg,#71d42b,#58cc02);box-shadow:0 5px 0 #46a302,0 8px 18px rgba(88,204,2,.2);
  min-height:52px;cursor:pointer;letter-spacing:.3px}
.onb-cta:active{transform:translateY(2px);box-shadow:0 3px 0 #46a302}
.onb-welcome{font-size:13px;color:#8b9399;text-align:center;margin-bottom:14px;line-height:1.6}
`;
  let cssInjected = false;
  function injectCss(){
    if (cssInjected) return;
    try{
      const s = document.createElement('style');
      s.textContent = CSS;
      document.head.appendChild(s);
      cssInjected = true;
    }catch(_){}
  }

  /* ---------- UI 状态 ---------- */
  let rootEl = null;
  let step = 0;                    // 0..2 题目；3 = 结果页
  const answers = { role:null, goal:null, timeBank:null };

  function destroy(){
    if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    rootEl = null;
  }

  function pickAnswer(k, v){
    /* 调试：暴露内部状态 */
    window.__onbDebug = { k, v, step, answers: {...answers}, hasProp: Object.prototype.hasOwnProperty.call(answers, k) };
    if (Object.prototype.hasOwnProperty.call(answers, k)){
      answers[k] = v;
      step = Math.min(step + 1, QUESTIONS.length);
      window.__onbDebug.afterStep = step;
      renderCard();
      window.__onbDebug.rendered = true;
    }
  }

  /* 暴露给内联 onclick 用（WebView 老兼容方案） */
  window.__onbPick = pickAnswer;
  window.__onbFinish = function(){ finish(); };

  /* ---------- 问卷页内的 BGM 开关（内联 SVG，不依赖 emoji 字体） ---------- */
  const SVG_ON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="15" r="3"/></svg>';
  const SVG_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="15" r="3"/><line x1="3.5" y1="20.5" x2="20.5" y2="3.5"/></svg>';
  function bgmOn(){
    try{ return (window.BGM && window.BGM.isEnabled) ? window.BGM.isEnabled() : true; }catch(_){ return true; }
  }
  function bgmBtnHTML(){
    const en = bgmOn();
    return `<button class="onb-bgm${en ? '' : ' off'}" type="button" onclick="__onbBgm()" title="背景音乐：${en ? '开' : '关'}" aria-label="背景音乐开关">${en ? SVG_ON : SVG_OFF}</button>`;
  }
  window.__onbBgm = function(){
    try{ if (window.BGM && window.BGM.toggle) window.BGM.toggle(); }catch(_){}
    const en = bgmOn();
    Array.prototype.forEach.call(document.querySelectorAll('.onb-bgm'), function(b){
      b.innerHTML = en ? SVG_ON : SVG_OFF;
      if (en) b.classList.remove('off'); else b.classList.add('off');
      b.title = '背景音乐：' + (en ? '开' : '关');
    });
  };

  function renderCard(){
    if (!rootEl) return;
    if (step < QUESTIONS.length){
      const q = QUESTIONS[step];
      const pct = Math.round((step / QUESTIONS.length) * 100);
      rootEl.querySelector('.onb-card').innerHTML = `
        ${bgmBtnHTML()}
        <div class="onb-progress"><i><b style="width:${pct}%"></b></i><i><b style="width:${pct}%"></b></i><i><b style="width:${pct}%"></b></i></div>
        <div class="onb-qidx">第 ${step+1} / ${QUESTIONS.length} 题</div>
        <div class="onb-ico">${q.icon}</div>
        <div class="onb-title">${q.title}</div>
        <div class="onb-opts${q.options.length >= 4 ? ' onb-opts-grid' : ''}">
          ${q.options.map((o,i)=>`
            <button class="onb-opt" type="button" onclick="__onbPick('${q.key}','${o.v}')">
              <b>${o.label}</b><small>${o.sub}</small>
            </button>`).join('')}
        </div>`;
    } else {
      const r = recommend(answers.role, answers.goal, answers.timeBank);
      const bankName = ({base:'基础词汇 🌱', gaokao:'高考核心 🎓', gre:'中考词汇 📝'})[r.bank] || r.bank;
      rootEl.querySelector('.onb-card').innerHTML = `
        ${bgmBtnHTML()}
        <div class="onb-progress"><i><b style="width:100%"></b></i><i><b style="width:100%"></b></i><i><b style="width:100%"></b></i></div>
        <div class="onb-ico">🎉</div>
        <div class="onb-qidx">推荐结果</div>
        <div class="onb-title">为你定制好了</div>
        <div class="onb-result">
          <div class="onb-bank">推荐词库：${bankName}</div>
          <div class="onb-goal">${r.goal}<small>今日目标题数</small></div>
          <div class="onb-msg">${r.msg}</div>
          <button class="onb-cta" type="button" onclick="__onbFinish()">开始学习 🚀</button>
        </div>`;
    }
  }

  function handleClick(e){
    /* 保留给外部调试用；实际按钮已用 onclick/ontouchstart 直绑 */
    return;
  }

  function finish(){
    const r = recommend(answers.role, answers.goal, answers.timeBank);
    const profile = {
      role: answers.role,
      goal: answers.goal,
      timeBank: answers.timeBank,
      recommendedBank: r.bank,
      dailyGoal: r.goal
    };
    lsSet(KEY_ONBOARDED, 'true');
    lsSet(KEY_PROFILE, JSON.stringify(profile));
    lsSet(KEY_BANK, r.bank);
    lsSet(KEY_GOAL, r.goal);
    destroy();
    /* 通知 app.js 应用推荐词库 + 刷新 UI */
    try{
      if (typeof window !== 'undefined' && typeof window.__LINGO_APPLY_ONBOARDING__ === 'function'){
        window.__LINGO_APPLY_ONBOARDING__(profile);
      }
    }catch(_){}
  }

  /* ---------- 入口 ---------- */
  function maybeShow(){
    if (isAutomation()){
      /* 无头/e2e 环境：静默标记为已完成，避免污染 UI */
      lsSet(KEY_ONBOARDED, 'true');
      return false;
    }
    if (lsGet(KEY_ONBOARDED) === 'true') return false;
    injectCss();
    rootEl = document.createElement('div');
    rootEl.className = 'onb-root';
    rootEl.innerHTML = '<div class="onb-card"></div>';
    /* 按钮用内联 onclick，不需要 rootEl 事件绑定 */
    document.body.appendChild(rootEl);
    step = 0;
    answers.role = null; answers.goal = null; answers.timeBank = null;
    renderCard();
    return true;
  }

  function getProfile(){
    const raw = lsGet(KEY_PROFILE);
    if (!raw) return null;
    try{ const o = JSON.parse(raw); return (o && typeof o === 'object') ? o : null; }
    catch(_){ return null; }
  }
  function getDailyGoal(){
    const v = parseInt(lsGet(KEY_GOAL) || '0', 10);
    return isFinite(v) && v > 0 ? v : 0;
  }
  function getBank(){
    const v = lsGet(KEY_BANK);
    return (v === 'base' || v === 'gaokao' || v === 'gre') ? v : null;
  }

  window.LingoOnboarding = {
    maybeShow: maybeShow,
    getProfile: getProfile,
    getDailyGoal: getDailyGoal,
    getBank: getBank,
    /* 暴露给测试/调试 */
    _recommend: recommend,
    _goalOf: goalOf,
    _goalOfPupil: goalOfPupil,
    _QUESTIONS: QUESTIONS
  };
})();
