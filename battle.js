/* Lingo 4.0 词灵远征 · 星火试炼
   战役章节 / 回合制战斗 / 遗物流派 / 词律共鸣 / 可续远征 / 词灵养成 / 星火营地 / 无尽词塔
   纯前端，file:// 可运行；每一题都写回间隔记忆系统。 */
'use strict';

/* ==========================================================================
   1. 配置
   ========================================================================== */
const TUNE = {
  baseHp: 34, hpPerChapter: 3.2, hpPerChapterSq: 0.25, hpPerTier: 0.4,
  baseAtk: 6, atkPerChapter: 0.35, atkPerChapterSq: 0.004, atkPerTier: 0.18,
  baseDmg: 12, dmgPerChapter: 0.8, dmgPerFloor: 0.8, dmgPerSpiritLevel: 0.8,
  blockBase: 5, blockPerCombo: 1, wrongMult: 1.25, wrongFlat: 1,
  playerHp: 100, hpPerUpgrade: 12,
  energyBase: 3, energyPerUpgrade: 1,
  bossHpMult: 1.6, bossHpFlat: 15, bossAtkMult: 1.15,
  eliteHpMult: 1.5, eliteAtkMult: 1.18
};

const DIFFS = [
  { id: 1, name: '普通', icon: '🌤️', tag: 'I', desc: '标准难度' },
  { id: 2, name: '困难', icon: '🌪️', tag: 'II', desc: '敌人更强' },
  { id: 3, name: '噩梦', icon: '☠️', tag: 'III', desc: '满级试炼' }
];

const SPIRITS = [
  { id: 'heal', name: '苹果治疗师', icon: '🍎', passive: '战斗结束回复 8% 最大生命', skill: { name: '甘霖', kind: 'heal', cost: 2, cd: 2 }, skillText: '回复 24 + 等级×4 生命' },
  { id: 'crit', name: '虎之暴击', icon: '🐯', passive: '连击 ≥3 时伤害 +20%', skill: { name: '猛击', kind: 'crit', cost: 2, cd: 2 }, skillText: '本回合伤害 ×2.5' },
  { id: 'shield', name: '盾之守卫', icon: '🛡️', passive: '每场战斗开始获得 8 护盾', skill: { name: '壁垒', kind: 'shield', cost: 2, cd: 2 }, skillText: '获得 18 + 等级×3 护盾' },
  { id: 'owl', name: '智慧猫头鹰', icon: '🦉', passive: '拼写 / 填空伤害 +25%', skill: { name: '洞察', kind: 'owl', cost: 2, cd: 2 }, skillText: '本回合伤害 +18 并回复 1 能量' },
  { id: 'wolf', name: '影狼', icon: '🐺', passive: '生命低于 40% 时伤害 +35%', skill: { name: '嗜血', kind: 'wolf', cost: 1, cd: 2 }, skillText: '失去 8 生命，本回合伤害 ×2.2' },
  { id: 'turtle', name: '时之龟', icon: '🐢', passive: '每场战斗第一次答错免伤', skill: { name: '缓时', kind: 'turtle', cost: 2, cd: 2 }, skillText: '本回合敌人攻击 -60%' }
];
const UNLOCK_COST = { owl: 40, wolf: 90, turtle: 150 };
const XP_LEVELS = [0, 0, 30, 80, 150, 240, 360, 500, 660, 840, 1040];

const RELIC_SCHOOLS = [
  { id: 'blade', name: '破阵', icon: '⚔️', two: '伤害 +8%', four: '连击 ≥4 时再 +20%' },
  { id: 'guard', name: '守誓', icon: '🛡️', two: '每场开战 +8 护盾', four: '每次答对额外 +3 护盾' },
  { id: 'arcane', name: '秘诵', icon: '📘', two: '主动技能耗能 -1', four: '最大能量 +1' },
  { id: 'fortune', name: '星运', icon: '🌟', two: '局内金币 +25%', four: '结算星尘 +25%' }
];

const RELICS = [
  { id: 'blade', name: '锋利词刃', icon: '🗡️', rarity: 1, school: 'blade', desc: '所有伤害 +15%', apply: m => { m.dmgMult *= 1.15; } },
  { id: 'prism', name: '记忆棱镜', icon: '🔮', rarity: 2, school: 'blade', desc: '熟练掌握的词伤害 +30%', apply: m => { m.masteryMult *= 1.3; } },
  { id: 'sprout', name: '新芽护符', icon: '🌱', rarity: 2, school: 'blade', desc: '未学过的词伤害 +50%，最大生命 -10', apply: m => { m.newWordMult *= 1.5; m.maxHp -= 10; } },
  { id: 'dict', name: '词典残页', icon: '📖', rarity: 1, school: 'arcane', desc: '拼写 / 填空伤害 +30%', apply: m => { m.spellMult *= 1.3; } },
  { id: 'shell', name: '回音贝壳', icon: '🐚', rarity: 1, school: 'arcane', desc: '听音题伤害 +30%', apply: m => { m.listenMult *= 1.3; } },
  { id: 'iron', name: '铁壁符', icon: '🧱', rarity: 1, school: 'guard', desc: '每次答对额外获得 4 护盾', apply: m => { m.blockBonus += 4; } },
  { id: 'heart', name: '生命宝石', icon: '❤️', rarity: 1, school: 'guard', desc: '最大生命 +20', apply: m => { m.maxHp += 20; } },
  { id: 'battery', name: '能量电池', icon: '🔋', rarity: 2, school: 'arcane', desc: '最大能量 +1，战斗开始能量 +1', apply: m => { m.energyMax += 1; } },
  { id: 'juicer', name: '榨汁机', icon: '🥤', rarity: 1, school: 'arcane', desc: '治疗效果 +25%', apply: m => { m.healMult *= 1.25; } },
  { id: 'ivy', name: '常青藤', icon: '🌿', rarity: 1, school: 'guard', desc: '每次答对回复 2 生命', apply: m => { m.healPerCorrect += 2; } },
  { id: 'ember', name: '连击火种', icon: '🔥', rarity: 2, school: 'blade', desc: '连击 ≥4 时伤害 +25%', apply: m => { m.highComboMult *= 1.25; } },
  { id: 'dragon', name: '屠龙徽记', icon: '👑', rarity: 2, school: 'blade', desc: '对 Boss 伤害 +30%', apply: m => { m.bossMult *= 1.3; } },
  { id: 'feather', name: '不死羽', icon: '🪶', rarity: 3, school: 'guard', desc: '每局一次：濒死时以 30 生命复活', apply: m => { m.revive = true; } },
  { id: 'fang', name: '吸血獠牙', icon: '🩸', rarity: 2, school: 'blade', desc: '造成伤害的 20% 转化为生命', apply: m => { m.lifesteal += 0.2; } },
  { id: 'thorn', name: '荆棘甲', icon: '🌵', rarity: 1, school: 'guard', desc: '受到攻击时反弹 4 伤害', apply: m => { m.thorns += 4; } },
  { id: 'dice', name: '命运骰子', icon: '🎲', rarity: 2, school: 'fortune', desc: '15% 概率暴击（伤害 ×2）', apply: m => { m.critChance += 0.15; } },
  { id: 'ice', name: '冷静护符', icon: '🧊', rarity: 2, school: 'guard', desc: '每场战斗第一次答错免伤', apply: m => { m.firstWrongFree = true; } },
  { id: 'purse', name: '金币袋', icon: '💰', rarity: 1, school: 'fortune', desc: '战斗获得的金币 +50%', apply: m => { m.coinMult *= 1.5; } },
  { id: 'dust', name: '星尘瓶', icon: '🌟', rarity: 2, school: 'fortune', desc: '结算星尘 +30%', apply: m => { m.stardustMult *= 1.3; } },
  { id: 'card', name: '商店会员卡', icon: '🛒', rarity: 1, school: 'fortune', desc: '商店价格 -30%', apply: m => { m.shopDiscount += 0.3; } },
  { id: 'collector', name: '收藏家手套', icon: '🧤', rarity: 2, school: 'fortune', desc: '遗物奖励多 1 个选项', apply: m => { m.extraChoice += 1; } },
  { id: 'belt', name: '药水腰带', icon: '🧪', rarity: 1, school: 'guard', desc: '每场战斗开始获得 10 护盾', apply: m => { m.startShield += 10; } },
  { id: 'hourglass', name: '沙漏', icon: '🕰️', rarity: 1, school: 'guard', desc: '敌人每次攻击 -2 伤害', apply: m => { m.enemyAtkDown += 2; } },
  { id: 'owlfeather', name: '智慧羽毛', icon: '🪶', rarity: 2, school: 'arcane', desc: '每答对 3 题回复 1 能量', apply: m => { m.energyOnCorrect = true; } },
  { id: 'executor', name: '处决者', icon: '💀', rarity: 3, school: 'blade', desc: '敌人生命低于 15% 时直接处决', apply: m => { m.execute = 0.15; } }
];

const ENEMIES = [
  { id: 'slime', name: '词义史莱姆', icon: '🟢', pattern: ['attack', 'attack', 'heavy'], passive: '', desc: '缓慢但皮糙肉厚' },
  { id: 'ghost', name: '拼写幽灵', icon: '👻', pattern: ['attack', 'curse', 'attack'], passive: 'spellExtra', desc: '拼写题答错会额外受伤' },
  { id: 'bat', name: '听力蝙蝠', icon: '🦇', pattern: ['attack', 'drain', 'attack'], passive: '', desc: '攻击并吸取生命' },
  { id: 'mimic', name: '词库拟态兽', icon: '📦', pattern: ['attack', 'heal', 'heavy'], passive: 'healOnWrong', desc: '你答错时它会回复生命' },
  { id: 'breaker', name: '连击破坏者', icon: '🔨', pattern: ['attack', 'comboBreak', 'heavy'], passive: '', desc: '会打断你的连击' },
  { id: 'armor', name: '铁甲词卫', icon: '🛡️', pattern: ['attack', 'attack', 'heavy'], passive: 'armor', desc: '受到的伤害 -2' },
  { id: 'wisp', name: '遗忘鬼火', icon: '🔵', pattern: ['curse', 'attack', 'drain'], passive: '', desc: '先诅咒，再进攻' },
  { id: 'golem', name: '石像词卫', icon: '🗿', pattern: ['charge', 'heavy', 'attack'], passive: 'armor', desc: '蓄力后重击' }
];
const BOSSES = [
  { id: 'forget', name: '遗忘巨兽', icon: '👹', pattern: ['attack', 'curse', 'heavy', 'attack'], passive: 'enrage', desc: '生命低于 50% 时狂暴' },
  { id: 'hourglass', name: '时间沙漏', icon: '⏳', pattern: ['charge', 'heavy', 'curse', 'attack'], passive: 'enrage', desc: '蓄力后重击，越拖越危险' },
  { id: 'mirror', name: '镜像词灵', icon: '🪞', pattern: ['attack', 'drain', 'heavy', 'curse'], passive: 'mirror', desc: '连击越高，它攻击越强' }
];
const NODE_META = {
  battle: { icon: '⚔️', name: '战斗', desc: '答对输出，答错挨打' },
  elite: { icon: '👹', name: '精英战', desc: '更强敌人，更好遗物' },
  event: { icon: '❓', name: '事件', desc: '未知的抉择' },
  shop: { icon: '🛒', name: '商店', desc: '用本局金币买补给' },
  rest: { icon: '🔥', name: '篝火', desc: '回血或强化词灵' },
  boss: { icon: '👑', name: 'Boss', desc: '章节最终战' }
};
const UPGRADES = [
  { id: 'hp', name: '生命圣坛', icon: '❤️', desc: '最大生命 +12 / 级', max: 3, cost: [20, 50, 90] },
  { id: 'energy', name: '能量核心', icon: '⚡', desc: '初始能量 +1 / 级', max: 2, cost: [40, 90] },
  { id: 'heal', name: '月光泉', icon: '🌙', desc: '治疗效果 +15% / 级', max: 2, cost: [30, 70] },
  { id: 'startRelic', name: '遗物台', icon: '🎁', desc: '开局随机遗物 +1 / 级', max: 1, cost: [80] },
  { id: 'reroll', name: '命运骰', icon: '🎲', desc: '遗物奖励多 1 个选项', max: 1, cost: [60] },
  { id: 'dust', name: '星尘共鸣', icon: '🌟', desc: '星尘获取 +20% / 级', max: 2, cost: [50, 120] }
];

const EVENTS = [
  { id: 'merchant', icon: '🧳', title: '迷雾商队', text: '一个裹着斗篷的商人从雾里探出头：“用金币换点好东西？”', options: [
    { label: '花 20 💰 买随机遗物', effect: r => { if (r.coins >= 20) { r.coins -= 20; const id = randomRelicId(); if (id) acquireRelic(id); else r.coins += 20; } } },
    { label: '收下 15 💰 路费', effect: r => { r.coins += 15; } }
  ] },
  { id: 'spring', icon: '⛲', title: '遗忘之泉', text: '泉水映出你背过的单词，有的清晰，有的已经模糊。', options: [
    { label: '喝一口，回复 30 生命', effect: r => { r.hp = Math.min(r.maxHp, r.hp + Math.round(30 * (r.mods.healMult || 1))); } },
    { label: '投入 10 生命，换 25 💰', effect: r => { r.hp = Math.max(1, r.hp - 10); r.coins += 25; } }
  ] },
  { id: 'stone', icon: '🗿', title: '古老石碑', text: '碑上刻着看不懂的词根。触摸它，似乎能获得力量，但会失去什么。', options: [
    { label: '接受传承：随机遗物，最大生命 -8', effect: r => { const id = randomRelicId(); if (id) acquireRelic(id); r.maxHp = Math.max(40, r.maxHp - 8); r.hp = Math.min(r.hp, r.maxHp); } },
    { label: '抄下碑文：+10 💰', effect: r => { r.coins += 10; } }
  ] },
  { id: 'lost', icon: '🐾', title: '迷路的词灵', text: '一只小小的词灵躲在路边，它似乎很想跟你走。', options: [
    { label: '收留它：随机词灵 +1 灵阶', effect: r => { const id = randomTeamSpirit(); if (id) r.spiritRank[id] = (r.spiritRank[id] || 0) + 1; } },
    { label: '为它指路：回复 20 生命', effect: r => { r.hp = Math.min(r.maxHp, r.hp + 20); } }
  ] },
  { id: 'gamble', icon: '🎲', title: '星尘赌局', text: '一个戴面具的家伙晃着骰子：“押 20，赢了翻倍。”', options: [
    { label: '押 20 💰（50% 变 40）', effect: r => { if (r.coins >= 20) { r.coins -= 20; if (Math.random() < .5) r.coins += 40; } } },
    { label: '不赌，拿 5 💰 走人', effect: r => { r.coins += 5; } }
  ] },
  { id: 'rift', icon: '🌌', title: '星尘裂缝', text: '空气里裂开一道细缝，星尘从里面缓缓飘出。', options: [
    { label: '吸取星尘：结算星尘 +8', effect: r => { r.bonusDust = (r.bonusDust || 0) + 8; } },
    { label: '借助星光：回复 15 生命', effect: r => { r.hp = Math.min(r.maxHp, r.hp + 15); } }
  ] }
];
const RESONANCE_MAX = 100;
const RESONANCE_GAIN = 22;

/* 长期委托：不是每日打卡，而是跨局的里程碑目标。 */
const QUESTS = [
  { id: 'first', icon: '🏁', name: '初入星火', desc: '通关任意 1 个远征章节', target: 1, reward: 30 },
  { id: 'codex10', icon: '🎁', name: '遗物收藏家', desc: '图鉴收集 10 件遗物', target: 10, reward: 40 },
  { id: 'resonance10', icon: '🎵', name: '共鸣练习', desc: '累计释放 10 次词律共鸣', target: 10, reward: 50 },
  { id: 'fourSet', icon: '🧩', name: '流派成型', desc: '在一局中激活任意 4 件套', target: 1, reward: 60 },
  { id: 'endless5', icon: '🗼', name: '登塔者', desc: '无尽词塔到达第 5 层', target: 5, reward: 50 },
  { id: 'master10', icon: '⭐', name: '词汇熟练', desc: '熟练掌握 10 个单词', target: 10, reward: 40 },
  { id: 'review3', icon: '🌙', name: '记忆回廊', desc: '完成 3 次复习远征', target: 3, reward: 45 },
  { id: 'codex25', icon: '🏆', name: '全图鉴', desc: '图鉴收集全部 25 件遗物', target: 25, reward: 80 }
];

/* ==========================================================================
   2. 状态
   ========================================================================== */
let run = null;
let lastBattleReport = null;   /* 远征报告：结算时自动生成 */
let lastBattleEgg = null;      /* 词灵蛋：本回合掉落提示 */
let selectedChapter = null;
let selectedTier = 1;
let pending = null;
let battleMsg = '';
let campTab = 'upgrade';

function ensureMeta() {
  if (!state.meta) state.meta = defaultMeta();
  else state.meta = upgradeMeta(state.meta);
  return state.meta;
}
function spiritDef(id) { return SPIRITS.find(s => s.id === id) || null; }
function spiritName(id) { const s = spiritDef(id); return s ? s.name : id; }
function spiritLv(id) { return (ensureMeta().spirits[id] && ensureMeta().spirits[id].level) || 1; }
function spiritXp(id) { return (ensureMeta().spirits[id] && ensureMeta().spirits[id].xp) || 0; }
function chapterUnit(id) { return COURSE.find(u => u.id === id) || null; }
function chapterRecord(id) { return ensureMeta().chapters[id] || null; }
function chapterMaxTier(id) { const r = chapterRecord(id); return r && r.tier ? Math.min(3, r.tier) : 1; }
function chapterStars(id) {
  const r = chapterRecord(id);
  if (!r || !r.stars) return 0;
  return Math.max(0, ...Object.keys(r.stars).map(k => r.stars[k] || 0));
}
function chapterUnlocked(id) {
  const unit = chapterUnit(id); if (!unit) return false;
  const list = COURSE.filter(u => u.bank === unit.bank);
  const i = list.indexOf(unit); if (i <= 0) return true;
  const prev = chapterRecord(list[i - 1].id);
  return !!(prev && prev.cleared);
}
function clearedChapters() {
  const m = ensureMeta();
  return Object.keys(m.chapters).filter(id => m.chapters[id] && m.chapters[id].cleared).length;
}
function addStardust(n) { ensureMeta().stardust += Math.max(0, Math.round(n)); save(); }
function questValue(q, m) {
  m = m || ensureMeta();
  if (q.id === 'first') return Object.keys(m.chapters).filter(id => m.chapters[id] && m.chapters[id].cleared).length;
  if (q.id === 'codex10' || q.id === 'codex25') return Object.keys(m.seenRelics || {}).filter(k => m.seenRelics[k]).length;
  if (q.id === 'resonance10') return m.stats.resonances || 0;
  if (q.id === 'fourSet') return m.stats.fourSets || 0;
  if (q.id === 'endless5') return m.endless.best || 0;
  if (q.id === 'master10') return masteredCount();
  if (q.id === 'review3') return m.stats.reviewRuns || 0;
  return 0;
}
function questState(q, m) {
  m = m || ensureMeta();
  const value = Math.min(q.target, questValue(q, m));
  return { q, value, target: q.target, done: value >= q.target,
    claimed: !!(m.quests && m.quests.claimed && m.quests.claimed[q.id]), reward: q.reward };
}
function claimQuest(id) {
  const q = QUESTS.find(x => x.id === id);
  if (!q) return { ok: false, msg: '委托不存在' };
  const m = ensureMeta();
  const st = questState(q, m);
  if (st.claimed) return { ok: false, msg: '该委托奖励已领取' };
  if (!st.done) return { ok: false, msg: '委托尚未完成' };
  m.quests.claimed[id] = 1;
  m.stardust += q.reward;
  m.stats.totalDust = (m.stats.totalDust || 0) + q.reward;
  save();
  return { ok: true, msg: '领取成功：+' + q.reward + ' 星尘' };
}
function schoolDef(id) { return RELIC_SCHOOLS.find(s => s.id === id) || null; }
function schoolCounts(relics) {
  const counts = { blade: 0, guard: 0, arcane: 0, fortune: 0 };
  (relics || []).forEach(id => {
    const r = RELICS.find(x => x.id === id);
    if (r && counts[r.school] !== undefined) counts[r.school]++;
  });
  return counts;
}
function activeRelicSchools(relics) {
  const counts = schoolCounts(relics);
  return RELIC_SCHOOLS.map(s => ({ ...s, count: counts[s.id], two: counts[s.id] >= 2, four: counts[s.id] >= 4 }));
}
function resonanceProfile(team) {
  const ids = Array.isArray(team) ? team : ['heal', 'crit', 'shield'];
  if (ids.includes('crit') && ids.includes('wolf')) {
    return { id: 'hunt', name: '双猎共鸣', icon: '🏹', short: '下一击爆发', desc: '下一击伤害 ×2.2，并追加 12 伤害' };
  }
  if (ids.includes('heal') && ids.includes('shield')) {
    return { id: 'guard', name: '守誓共鸣', icon: '🏰', short: '回血并获得护盾', desc: '回复 24 生命，获得 30 护盾' };
  }
  if (ids.includes('owl') && ids.includes('turtle')) {
    return { id: 'tempo', name: '静时共鸣', icon: '⏳', short: '跳过敌人行动', desc: '取消敌人本回合行动，并回满能量' };
  }
  return { id: 'spark', name: '星火共鸣', icon: '✨', short: '攻守兼备', desc: '下一击伤害 ×1.6，回复 8 生命并获得 16 护盾' };
}
function comboMult(combo) { return combo >= 5 ? 2 : combo >= 3 ? 1.5 : combo >= 1 ? 1.2 : 1; }
function masteryCoeff(word) {
  const r = word ? state.words[word.en] : null;
  if (!r) return .75;
  return r.status === 3 ? 1.2 : r.status === 2 ? 1.2 : r.status === 1 ? 1 : .75;
}
function teamAvgLevel() {
  if (!run || !run.team.length) return 1;
  return run.team.reduce((n, id) => n + spiritLv(id), 0) / run.team.length;
}
function baseDamage() {
  let b = TUNE.baseDmg + run.chapterIdx * TUNE.dmgPerChapter + teamAvgLevel() * TUNE.dmgPerSpiritLevel;
  if (run.endless) b += run.floor * TUNE.dmgPerFloor;
  return b;
}
function enemyStats(nodeType, chapterIdx, tier, floor) {
  const t = tier || 1, ch2 = chapterIdx * chapterIdx;
  let hp = (TUNE.baseHp + chapterIdx * TUNE.hpPerChapter + ch2 * TUNE.hpPerChapterSq) * (1 + (t - 1) * TUNE.hpPerTier);
  let atk = (TUNE.baseAtk + chapterIdx * TUNE.atkPerChapter + ch2 * TUNE.atkPerChapterSq) * (1 + (t - 1) * TUNE.atkPerTier);
  if (nodeType === 'elite') { hp *= TUNE.eliteHpMult; atk *= TUNE.eliteAtkMult; }
  if (nodeType === 'boss') { hp = hp * TUNE.bossHpMult + TUNE.bossHpFlat; atk *= TUNE.bossAtkMult; }
  if (floor) { hp = (26 + floor * 15) * (1 + (floor - 1) * .05); atk = 5 + floor * 1.45; }
  return { hp: Math.round(hp), atk: Math.round(atk) };
}

/* ==========================================================================
   3. 遗物
   ========================================================================== */
function calcMods() {
  const m = { dmgMult: 1, flatDmg: 0, spellMult: 1, listenMult: 1, bossMult: 1, masteryMult: 1,
    newWordMult: 1, highComboMult: 1, blockBonus: 0, startShield: 0, maxHp: 0, energyMax: 0,
    healPerCorrect: 0, firstWrongFree: false, comboKeep: 0, critChance: 0, thorns: 0, lifesteal: 0,
    revive: false, stardustMult: 1, coinMult: 1, shopDiscount: 0, extraChoice: 0, healMult: 1,
    enemyAtkDown: 0, energyOnCorrect: false, execute: 0, skillDiscount: 0 };
  if (!run) return m;
  run.relics.forEach(id => { const r = RELICS.find(x => x.id === id); if (r) r.apply(m); });
  run.schoolCounts = schoolCounts(run.relics);
  if (run.schoolCounts.blade >= 2) m.dmgMult *= 1.08;
  if (run.schoolCounts.blade >= 4) m.highComboMult *= 1.2;
  if (run.schoolCounts.guard >= 2) m.startShield += 8;
  if (run.schoolCounts.guard >= 4) m.blockBonus += 3;
  if (run.schoolCounts.arcane >= 2) m.skillDiscount = 1;
  if (run.schoolCounts.arcane >= 4) m.energyMax += 1;
  if (run.schoolCounts.fortune >= 2) m.coinMult *= 1.25;
  if (run.schoolCounts.fortune >= 4) m.stardustMult *= 1.25;
  const up = ensureMeta().upgrades;
  m.maxHp += up.hp * TUNE.hpPerUpgrade;
  m.energyMax += up.energy * TUNE.energyPerUpgrade;
  m.extraChoice += up.reroll;
  m.healMult *= 1 + up.heal * .15;
  m.stardustMult *= 1 + up.dust * .2;
  return m;
}
function recalcMods() {
  if (!run) return;
  const oldMax = run.maxHp;
  run.mods = calcMods();
  run.maxHp = Math.round(TUNE.playerHp + run.mods.maxHp);
  run.maxEnergy = Math.round(TUNE.energyBase + run.mods.energyMax);
  const delta = run.maxHp - oldMax;
  if (delta) run.hp = Math.min(run.maxHp, run.hp + delta);
  if (run.hp <= 0) run.hp = 1;
  if (run.energy > run.maxEnergy) run.energy = run.maxEnergy;
}
function acquireRelic(id) {
  if (!run || !id || run.relics.includes(id)) return false;
  if (!RELICS.some(r => r.id === id)) return false;
  run.relics.push(id);
  ensureMeta().seenRelics[id] = 1;
  recalcMods();
  if (activeRelicSchools(run.relics).some(s => s.four)) ensureMeta().stats.fourSets = 1;
  return true;
}
function randomRelicId() {
  if (!run) return null;
  const pool = RELICS.filter(r => !run.relics.includes(r.id));
  return pool.length ? pool[Math.floor(Math.random() * pool.length)].id : null;
}
function randomTeamSpirit() {
  return run && run.team.length ? run.team[Math.floor(Math.random() * run.team.length)] : null;
}
function rollRelics(kind) {
  let pool = RELICS.filter(r => !run.relics.includes(r.id));
  if (!pool.length) return [];
  const weighted = [];
  const held = schoolCounts(run.relics);
  pool.forEach(r => {
    let w = r.rarity === 1 ? 12 : r.rarity === 2 ? 6 : 2;
    /* 已有同流派时适度提高后续出现率，让玩家有机会真正凑出 2 / 4 件套。 */
    w += Math.min(18, (held[r.school] || 0) * 6);
    if (kind === 'elite') w += r.rarity >= 2 ? 4 : 1;
    if (kind === 'boss') w += r.rarity >= 2 ? 8 : 2;
    for (let i = 0; i < w; i++) weighted.push(r.id);
  });
  const n = Math.min(weighted.length, 3 + (run.mods.extraChoice || 0));
  const out = [];
  while (out.length < n && weighted.length) {
    const idx = Math.floor(Math.random() * weighted.length);
    const id = weighted[idx]; weighted.splice(idx, 1);
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/* ==========================================================================
   4. 词灵养成
   ========================================================================== */
function grantSpiritXp(id, amount) {
  const m = ensureMeta();
  const s = m.spirits[id] || { level: 1, xp: 0 };
  const before = s.level;
  s.xp += Math.max(0, Math.round(amount));
  while (s.level < 10 && s.xp >= XP_LEVELS[s.level + 1]) s.level++;
  m.spirits[id] = s;
  return { id, from: before, to: s.level, xp: Math.max(0, Math.round(amount)) };
}
function unlockSpirit(id) {
  const s = spiritDef(id); if (!s) return { ok: false, msg: '词灵不存在' };
  const m = ensureMeta();
  if (m.unlocked.includes(id)) return { ok: false, msg: '已经拥有' };
  const cost = UNLOCK_COST[id] || 999;
  if (m.stardust < cost) return { ok: false, msg: '星尘不足（需要 ' + cost + '）' };
  m.stardust -= cost; m.unlocked.push(id);
  if (!m.spirits[id]) m.spirits[id] = { level: 1, xp: 0 };
  save(); return { ok: true, msg: '解锁 ' + s.name };
}
function buyUpgrade(id) {
  const u = UPGRADES.find(x => x.id === id);
  if (!u) return { ok: false, msg: '升级项不存在' };
  const m = ensureMeta(); const lv = m.upgrades[id] || 0;
  if (lv >= u.max) return { ok: false, msg: '已经满级' };
  const cost = u.cost[lv];
  if (m.stardust < cost) return { ok: false, msg: '星尘不足（需要 ' + cost + '）' };
  m.stardust -= cost; m.upgrades[id] = lv + 1; save();
  return { ok: true, msg: '升级成功：' + u.name };
}
function spiritSkillPower(id) {
  const lv = spiritLv(id), rank = (run && run.spiritRank[id]) || 0;
  if (id === 'heal') return 24 + (lv - 1) * 4 + rank * 7;
  if (id === 'shield') return 18 + (lv - 1) * 3 + rank * 5;
  if (id === 'crit') return 2.5 + (lv - 1) * .08 + rank * .15;
  if (id === 'owl') return 18 + (lv - 1) * 2 + rank * 4;
  if (id === 'wolf') return 2.2 + (lv - 1) * .08 + rank * .12;
  if (id === 'turtle') return Math.min(.75, .4 + (lv - 1) * .02);
  return 0;
}
function spiritSkillCost(id) {
  const s = spiritDef(id);
  if (!s) return 99;
  return Math.max(1, s.skill.cost - ((run && run.mods && run.mods.skillDiscount) || 0));
}
function spiritPassive(id) {
  const lv = spiritLv(id);
  if (id === 'heal') return .08 + (lv - 1) * .005;
  if (id === 'crit') return 1.2 + (lv - 1) * .01;
  if (id === 'shield') return 8 + (lv - 1) * 2;
  if (id === 'owl') return 1.25 + (lv - 1) * .01;
  if (id === 'wolf') return 1.35 + (lv - 1) * .01;
  return 1;
}

/* ==========================================================================
   5. 入口 / 地图
   ========================================================================== */
function openExpedition() {
  run = null; overlay = 'expedition'; battleMsg = ''; selectedChapter = null; selectedTier = 1; render();
}
function openCamp(tab) { run = null; overlay = 'camp'; battleMsg = ''; campTab = tab || 'upgrade'; render(); }
function openReviewTeam() { selectedChapter = null; selectedTier = 1; openTeam('review'); }
function openChapter(id) {
  const unit = chapterUnit(id); if (!unit) return;
  if (!chapterUnlocked(id)) { battleMsg = '先通关上一章才能进入'; render(); return; }
  bank = unit.bank; selectedChapter = id; selectedTier = chapterMaxTier(id); battleMsg = '';
  overlay = 'chapter'; render();
}
function openTeam(mode) {
  const m = ensureMeta();
  const team = (m.lastTeam || []).filter(id => m.unlocked.includes(id)).slice(0, 3);
  m.unlocked.forEach(id => { if (team.length < 3 && !team.includes(id)) team.push(id); });
  pending = { mode: mode || 'campaign', chapterId: selectedChapter, tier: selectedTier, team };
  overlay = 'team'; battleMsg = ''; render();
}
function openEndless() { selectedChapter = null; selectedTier = 1; openTeam('endless'); }
function genMap() {
  return [
    [{ type: 'battle' }, { type: 'event' }],
    [{ type: 'battle' }, { type: 'elite' }],
    [{ type: 'shop' }, { type: 'rest' }],
    [{ type: 'boss' }]
  ].map((layer, li) => layer.map((n, ni) => {
    const meta = NODE_META[n.type];
    return { id: 'L' + li + 'N' + ni, type: n.type, icon: meta.icon, name: meta.name, desc: meta.desc, layer: li, idx: ni };
  }));
}
function genReviewMap() {
  return [
    [{ type: 'battle' }, { type: 'event' }],
    [{ type: 'battle' }, { type: 'rest' }],
    [{ type: 'boss' }]
  ].map((layer, li) => layer.map((n, ni) => {
    const meta = NODE_META[n.type];
    return { id: 'R' + li + 'N' + ni, type: n.type, icon: meta.icon, name: meta.name, desc: meta.desc, layer: li, idx: ni };
  }));
}
function startRun(chapterId, tier, teamIds) {
  const unit = chapterUnit(chapterId) || COURSE[0];
  if (!chapterUnlocked(unit.id)) return false;
  if (typeof tier !== 'number' || tier < 1 || tier > chapterMaxTier(unit.id)) tier = chapterMaxTier(unit.id);
  const m = ensureMeta();
  const team = (teamIds || m.lastTeam || []).filter(id => m.unlocked.includes(id)).slice(0, 3);
  m.unlocked.forEach(id => { if (team.length < 3 && !team.includes(id)) team.push(id); });
  if (team.length < 3) return false;
  m.lastTeam = team.slice(); save();
  bank = unit.bank;
  run = {
    mode: 'campaign', endless: false, chapterId: unit.id, chapter: unit, chapterIdx: COURSE.indexOf(unit),
    bank: unit.bank, tier, floor: 0,
    maxHp: TUNE.playerHp, hp: TUNE.playerHp, shield: 0, maxEnergy: TUNE.energyBase, energy: TUNE.energyBase,
    combo: 0, maxCombo: 0, coins: 0, relics: [], mods: null,
    map: genMap(), layer: 0, node: null,
    team: team.slice(), spiritRank: {}, spiritCd: {},
    phase: 'map', question: null, usedWords: {}, wordPool: shuffle(unit.lessons.flatMap(l => l.words)),
    picked: null, typed: '', tokenOrder: [], answered: false, lastResult: null,
    enemy: null, nextMult: 1, nextFlat: 0, curse: 0, enemyCharge: false, enemyAtkMult: 1,
    firstWrongFreeUsed: false, turtleUsed: false, reviveUsed: false, wounds: 0,
    resonance: 0, resonanceUsed: false, enemySkip: false,
    correctSinceEnergy: 0, turn: 0, skillUsedThisTurn: false,
    stats: { answered: 0, correct: 0, wrong: 0, damage: 0, taken: 0, heals: 0, kills: 0, resonances: 0 },
    log: [], startedAt: Date.now(), won: false, result: null, rewardOptions: null, afterReward: null, shop: null, event: null
  };
  recalcMods(); run.hp = run.maxHp;
  for (let i = 0; i < ensureMeta().upgrades.startRelic; i++) { const id = randomRelicId(); if (id) acquireRelic(id); }
  overlay = 'battle'; save(); render(); return true;
}
function startEndless(teamIds) {
  const m = ensureMeta();
  const team = (teamIds || m.lastTeam || []).filter(id => m.unlocked.includes(id)).slice(0, 3);
  m.unlocked.forEach(id => { if (team.length < 3 && !team.includes(id)) team.push(id); });
  if (team.length < 3) return false;
  m.lastTeam = team.slice(); save();
  run = {
    mode: 'endless', endless: true, chapterId: null, chapter: null, chapterIdx: 3, bank: bank, tier: 1, floor: 1,
    maxHp: TUNE.playerHp, hp: TUNE.playerHp, shield: 0, maxEnergy: TUNE.energyBase, energy: TUNE.energyBase,
    combo: 0, maxCombo: 0, coins: 0, relics: [], mods: null, map: null, layer: 0, node: null,
    team: team.slice(), spiritRank: {}, spiritCd: {},
    phase: 'fight', question: null, usedWords: {}, wordPool: shuffle(bankWords()),
    picked: null, typed: '', tokenOrder: [], answered: false, lastResult: null,
    enemy: null, nextMult: 1, nextFlat: 0, curse: 0, enemyCharge: false, enemyAtkMult: 1,
    firstWrongFreeUsed: false, turtleUsed: false, reviveUsed: false, wounds: 0,
    resonance: 0, resonanceUsed: false, enemySkip: false,
    correctSinceEnergy: 0, turn: 0, skillUsedThisTurn: false,
    stats: { answered: 0, correct: 0, wrong: 0, damage: 0, taken: 0, heals: 0, kills: 0, resonances: 0 },
    log: [], startedAt: Date.now(), won: false, result: null, rewardOptions: null, afterReward: null, shop: null, event: null
  };
  recalcMods(); run.hp = run.maxHp;
  overlay = 'battle'; startEndlessFloor(); save(); return true;
}
function startReviewRun(teamIds) {
  const m = ensureMeta();
  const team = (teamIds || m.lastTeam || []).filter(id => m.unlocked.includes(id)).slice(0, 3);
  m.unlocked.forEach(id => { if (team.length < 3 && !team.includes(id)) team.push(id); });
  if (team.length < 3) return false;
  m.lastTeam = team.slice();
  const ids = [];
  dueWords().forEach(w => ids.push(w.en));
  state.wrongBook.forEach(en => ids.push(en));
  priorityWords(8).forEach(w => ids.push(w.en));
  const seen = {};
  let pool = ids.map(en => wordOf(en)).filter(w => {
    if (!w || seen[w.en]) return false;
    seen[w.en] = 1; return true;
  });
  if (pool.length < 6) {
    shuffle(bankWords()).forEach(w => {
      if (!seen[w.en]) { seen[w.en] = 1; pool.push(w); }
    });
  }
  pool = pool.slice(0, 18);
  run = {
    mode: 'review', endless: false, chapterId: null, chapter: null, chapterIdx: 2,
    bank: bank, tier: 1, floor: 0,
    maxHp: TUNE.playerHp, hp: TUNE.playerHp, shield: 0, maxEnergy: TUNE.energyBase, energy: TUNE.energyBase,
    combo: 0, maxCombo: 0, coins: 0, relics: [], mods: null,
    map: genReviewMap(), layer: 0, node: null,
    team: team.slice(), spiritRank: {}, spiritCd: {},
    phase: 'map', question: null, usedWords: {}, wordPool: shuffle(pool.slice()), baseWordPool: pool.slice(),
    picked: null, typed: '', tokenOrder: [], answered: false, lastResult: null,
    enemy: null, nextMult: 1, nextFlat: 0, curse: 0, enemyCharge: false, enemyAtkMult: 1,
    firstWrongFreeUsed: false, turtleUsed: false, reviveUsed: false, wounds: 0,
    resonance: 0, resonanceUsed: false, enemySkip: false,
    correctSinceEnergy: 0, turn: 0, skillUsedThisTurn: false,
    stats: { answered: 0, correct: 0, wrong: 0, damage: 0, taken: 0, heals: 0, kills: 0, resonances: 0 },
    log: [], startedAt: Date.now(), won: false, result: null, rewardOptions: null, afterReward: null, shop: null, event: null
  };
  recalcMods(); run.hp = run.maxHp;
  for (let i = 0; i < ensureMeta().upgrades.startRelic; i++) { const id = randomRelicId(); if (id) acquireRelic(id); }
  overlay = 'battle'; save(); render(); return true;
}
function currentLayerNodes() { return run && run.map ? run.map[run.layer] || [] : []; }
function startBattle(node) {
  run.node = node; run.enemy = makeEnemy(node.type);
  run.phase = 'fight'; run.turn = 0; run.combo = 0; run.shield = run.mods.startShield || 0;
  /* 切到紧张小调 BGM */
  if (typeof window.BGM !== 'undefined' && window.BGM.setScene) window.BGM.setScene('battle');
  if (run.team.includes('shield')) run.shield += Math.round(spiritPassive('shield'));
  run.energy = run.maxEnergy; run.answered = false; run.lastResult = null;
  run.firstWrongFreeUsed = false; run.turtleUsed = false; run.curse = 0; run.enemyCharge = false;
  run.enemyAtkMult = 1; run.nextMult = 1; run.nextFlat = 0; run.spiritCd = {}; run.skillUsedThisTurn = false;
  run.resonance = 0; run.resonanceUsed = false; run.enemySkip = false;
  run.usedWords = {};
  run.wordPool = shuffle(run.mode === 'review' && run.baseWordPool ? run.baseWordPool.slice()
    : (run.chapter ? run.chapter.lessons.flatMap(l => l.words) : bankWords()));
  nextBattleQuestion();
}
function enterNode(idx) {
  if (!run || run.phase !== 'map') return;
  const node = currentLayerNodes()[idx]; if (!node) return;
  run.node = node; run.answered = false; run.lastResult = null; battleMsg = '';
  if (node.type === 'event') { run.event = EVENTS[Math.floor(Math.random() * EVENTS.length)].id; run.phase = 'event'; save(); render(); return; }
  if (node.type === 'shop') { run.shop = genShop(); run.phase = 'shop'; save(); render(); return; }
  if (node.type === 'rest') { run.trainPick = false; run.phase = 'rest'; save(); render(); return; }
  startBattle(node);
}
function finishNode() {
  if (!run) return;
  run.layer++;
  run.node = null; run.enemy = null; run.question = null; run.usedWords = {}; run.answered = false; run.lastResult = null;
  run.phase = 'map';
  if (run.layer >= run.map.length) { endRun(true); return; }
  save();
  render();
}

/* ==========================================================================
   6. 战斗
   ========================================================================== */
function makeEnemy(nodeType) {
  const idx = run.chapterIdx || 0;
  let base;
  if (nodeType === 'boss') base = BOSSES[idx % BOSSES.length];
  else { const pool = ENEMIES.filter(e => !(e.id === 'golem' && idx < 3)); base = pool[(idx + (nodeType === 'elite' ? 2 : 0)) % pool.length]; }
  const codex = ensureMeta();
  if (nodeType === 'boss') codex.seenBosses[base.id] = 1;
  else codex.seenEnemies[base.id] = 1;
  const st = enemyStats(nodeType, idx, run.tier, run.endless ? run.floor : 0);
  const e = { id: base.id, name: base.name, icon: base.icon, desc: base.desc, passive: base.passive,
    pattern: base.pattern.slice(), turn: 0, maxHp: st.hp, hp: st.hp, atk: st.atk, enraged: false };
  e.intent = intentFor(e);
  return e;
}
function intentFor(e) {
  const t = e.pattern[e.turn % e.pattern.length];
  const table = {
    attack: { type: 'attack', icon: '⚔️', name: '攻击', mult: 1 },
    heavy: { type: 'heavy', icon: '💥', name: '重击', mult: 1.7 },
    drain: { type: 'drain', icon: '🩸', name: '吸取', mult: 1, heal: 6 },
    curse: { type: 'curse', icon: '🌀', name: '诅咒', mult: 0 },
    heal: { type: 'heal', icon: '💚', name: '回复', mult: 0 },
    charge: { type: 'charge', icon: '⏳', name: '蓄力', mult: 0 },
    comboBreak: { type: 'comboBreak', icon: '🔨', name: '打断', mult: 0 }
  };
  return table[t] || table.attack;
}
function intentText(e) {
  if (!e) return '';
  const it = e.intent;
  /* 意图伤害必须与结算公式（resolveEnemyTurn 的 697-703 行）完全一致，
   * 否则玩家看到 13 实际挨 20。蓄力(enemyCharge)时意图类型是 charge 不显示伤害，
   * 因此这里只对齐 mirror / enraged / enemyAtkDown / enemyAtkMult。 */
  let mult = it.mult || 1;
  /* 蓄力后的下一击结算会再 ×1.8，意图也必须算进去，否则显示 13 实际打 24 */
  if (run && run.enemyCharge) mult *= 1.8;
  let raw = e.atk * mult;
  if (e.enraged) raw *= 1.3;
  if (e.passive === 'mirror') raw *= 1 + (run ? run.combo : 0) * .06;
  const down = (run && run.mods && run.mods.enemyAtkDown) || 0;
  raw = Math.max(1, Math.round(raw - down));
  const atkMult = (run && run.enemyAtkMult) || 1;
  raw = Math.max(1, Math.round(raw * atkMult));
  if (it.type === 'attack') return '⚔️ 本回合攻击 ' + raw;
  if (it.type === 'heavy') return '💥 重击 ' + raw + '（高伤害）';
  if (it.type === 'drain') return '🩸 攻击 ' + raw + ' 并回复生命';
  if (it.type === 'curse') return '🌀 诅咒：本题答错额外 +8 伤害';
  if (it.type === 'heal') return '💚 回复自身生命';
  if (it.type === 'charge') return '⏳ 蓄力：下回合重击';
  if (it.type === 'comboBreak') return '🔨 打断你的连击';
  return '';
}
function pickWord() {
  if (!run.wordPool.length) run.wordPool = shuffle(bankWords());
  const fresh = run.wordPool.filter(w => !run.usedWords[w.en]);
  const arr = fresh.length ? fresh : run.wordPool;
  const w = arr[Math.floor(Math.random() * arr.length)];
  run.usedWords[w.en] = 1;
  return w;
}
function makeQuestion() {
  const r = Math.random(); let type;
  if (r < .28) type = 'choice-zh';
  else if (r < .46) type = 'choice-en';
  else if (r < .60) type = 'spell';
  else if (r < .72) type = 'listen';
  else if (r < .82) type = 'image';
  else if (r < .92) type = 'blank';
  else type = 'unscramble';
  if (type === 'unscramble') {
    const lessons = run.chapter ? run.chapter.lessons : [];
    const l = lessons[Math.floor(Math.random() * lessons.length)];
    const sent = l ? l.sentences[Math.floor(Math.random() * l.sentences.length)] : null;
    if (sent) return sentenceQuestion(sent);
    type = 'spell';
  }
  const w = pickWord();
  if (type === 'blank') { const q = blankOrSpell(w); if (q) return q; type = 'spell'; }
  return wordQuestion(type, w);
}
function nextBattleQuestion() {
  if (!run) return;
  run.answered = false; run.picked = null; run.typed = ''; run.tokenOrder = [];
  run.lastResult = null; run.skillUsedThisTurn = false;
  run.question = makeQuestion();
  save();
  render();
}
function checkAnswer(q) {
  if (!q) return false;
  if (q.type === 'spell' || q.type === 'blank') return run.typed.trim().toLowerCase() === q.answer;
  if (q.type === 'unscramble') return run.tokenOrder.map(i => q.scrambled[i]).join(' ') === q.answer;
  return run.picked === q.answer;
}
function correctDamage(q) {
  const w = q.word || null, mods = run.mods;
  let mult = comboMult(run.combo) * masteryCoeff(w) * mods.dmgMult;
  if (q.type === 'spell' || q.type === 'blank') mult *= mods.spellMult;
  if (q.type === 'listen') mult *= mods.listenMult;
  if (run.node && run.node.type === 'boss') mult *= mods.bossMult;
  if (w && state.words[w.en] && state.words[w.en].status === 3) mult *= mods.masteryMult;
  if (w && !state.words[w.en]) mult *= mods.newWordMult;
  if (run.combo >= 4) mult *= mods.highComboMult;
  if (run.team.includes('crit') && run.combo >= 3) mult *= spiritPassive('crit');
  if (run.team.includes('wolf') && run.hp / run.maxHp < .4) mult *= spiritPassive('wolf');
  if (run.team.includes('owl') && (q.type === 'spell' || q.type === 'blank')) mult *= spiritPassive('owl');
  let dmg = Math.round(baseDamage() * mult + mods.flatDmg + (run.nextFlat || 0));
  if (run.nextMult > 1) { dmg = Math.round(dmg * run.nextMult); run.nextMult = 1; }
  run.nextFlat = 0;
  if (Math.random() < mods.critChance) dmg *= 2;
  return Math.max(1, dmg);
}
function applyPlayerDamage(raw) {
  const absorbed = Math.min(run.shield, raw);
  run.shield = Math.max(0, run.shield - raw);
  const taken = Math.max(0, raw - absorbed);
  run.hp -= taken; run.stats.taken += taken;
  return { taken, absorbed };
}
function enemyAct() {
  const e = run.enemy; if (!e) return '';
  if (run.enemySkip) {
    run.enemySkip = false;
    const skipped = e.name + ' 的行动被词律封印了！';
    e.turn++;
    return skipped;
  }
  const it = e.intent; let text = '';
  if (it.type === 'charge') { run.enemyCharge = true; e.turn++; return e.name + ' 正在蓄力…'; }
  if (it.type === 'curse') { run.curse = 8; e.turn++; return e.name + ' 诅咒了你：下次答错额外 +8'; }
  if (it.type === 'heal') { const heal = Math.round(e.maxHp * .10); e.hp = Math.min(e.maxHp, e.hp + heal); e.turn++; return e.name + ' 回复了 ' + heal + ' 生命'; }
  if (it.type === 'comboBreak') { run.combo = 0; e.turn++; return e.name + ' 打断了你的连击！'; }
  let mult = it.mult || 1;
  if (run.enemyCharge) { mult *= 1.8; run.enemyCharge = false; }
  let raw = e.atk * mult;
  if (e.enraged) raw *= 1.3;
  if (e.passive === 'mirror') raw *= 1 + run.combo * .06;
  raw = Math.max(1, Math.round(raw - (run.mods.enemyAtkDown || 0)));
  raw = Math.max(1, Math.round(raw * (run.enemyAtkMult || 1)));
  run.enemyAtkMult = 1;
  const res = applyPlayerDamage(raw);
  if (run.mods.thorns) e.hp = Math.max(0, e.hp - run.mods.thorns);
  text = e.name + ' 攻击 ' + raw + (res.absorbed ? '，护盾吸收 ' + res.absorbed : '');
  text += res.taken ? '，你受到 ' + res.taken + ' 伤害' : '，你毫发无伤';
  if (it.type === 'drain') e.hp = Math.min(e.maxHp, e.hp + 6);
  e.turn++;
  return text;
}
/* 战斗日志行：≤20 字，最新在前；错因文案复用 app.js 的 reasonTag（唯一映射来源） */
function battleLogLine(q, ok, res) {
  const name = q.word ? q.word.en : '连词成句';
  const s = ok ? ('✓ ' + name + ' +' + res.dmg) : ('✗ ' + name + ' ' + reasonTag(q.type));
  return s.length > 20 ? s.slice(0, 20) : s;
}
function submitBattleAnswer(forced) {
  if (!run || run.phase !== 'fight' || run.answered) return;
  const q = run.question; if (!q) return;
  const ok = typeof forced === 'boolean' ? forced : checkAnswer(q);
  /* 词灵蛋：与学习关卡共用收集线，答对必掉，连对 3 题起可能闪光 */
  lastBattleEgg = null;
  if (typeof window.LingoPets === 'object') {
    if (run.stats.answered === 0) window.LingoPets.clearSession();
    lastBattleEgg = window.LingoPets.drop(ok, run.combo, 'battle');
  }
  run.answered = true; run.stats.answered++;
  run.resonanceMsg = '';
  const res = { ok, dmg: 0, taken: 0, text: '', enemyText: '', killed: false,
    correct: '', reason: '', example: null };
  const w = q.word || null;
  if (ok) {
    run.stats.correct++; run.combo++; run.maxCombo = Math.max(run.maxCombo, run.combo);
    run.resonance = Math.min(RESONANCE_MAX, (run.resonance || 0) + RESONANCE_GAIN);
    let dmg = correctDamage(q);
    if (run.enemy.passive === 'armor') dmg = Math.max(1, dmg - 2);
    if (run.mods.execute && run.enemy.hp / run.enemy.maxHp < run.mods.execute) dmg = run.enemy.maxHp;
    run.enemy.hp = Math.max(0, run.enemy.hp - dmg); run.stats.damage += dmg; res.dmg = dmg;
    const block = TUNE.blockBase + Math.min(4, Math.floor(run.combo / 2)) + (run.team.includes('shield') ? 2 : 0) + (run.mods.blockBonus || 0);
    run.shield = Math.min(60, run.shield + block);
    if (run.mods.healPerCorrect) { const heal = Math.round(run.mods.healPerCorrect * run.mods.healMult); run.hp = Math.min(run.maxHp, run.hp + heal); }
    if (run.mods.lifesteal) { const heal = Math.round(dmg * run.mods.lifesteal); run.hp = Math.min(run.maxHp, run.hp + heal); }
    run.correctSinceEnergy++;
    if (run.mods.energyOnCorrect && run.correctSinceEnergy % 3 === 0) run.energy = Math.min(run.maxEnergy, run.energy + 1);
    res.text = '命中！造成 ' + dmg + ' 伤害，获得 ' + block + ' 护盾';
  } else {
    run.stats.wrong++; run.combo = 0;
    run.resonance = Math.max(0, (run.resonance || 0) - 12);
    let raw = Math.round(Math.round(run.enemy.atk * TUNE.wrongMult + TUNE.wrongFlat) * (1 + Math.min(8, run.wounds) * .06));
    if (run.curse) raw += run.curse;
    if (run.enemy.passive === 'spellExtra' && (q.type === 'spell' || q.type === 'blank')) raw += 6;
    if (run.enemy.passive === 'healOnWrong') run.enemy.hp = Math.min(run.enemy.maxHp, run.enemy.hp + 6);
    const free = (run.mods.firstWrongFree && !run.firstWrongFreeUsed) || (run.team.includes('turtle') && !run.turtleUsed);
    if (free) {
      if (run.mods.firstWrongFree && !run.firstWrongFreeUsed) run.firstWrongFreeUsed = true;
      if (run.team.includes('turtle') && !run.turtleUsed) run.turtleUsed = true;
      res.text = '答错了，但护符为你挡下了这次伤害';
    } else {
      const dmg = applyPlayerDamage(raw); res.taken = dmg.taken;
      run.wounds = Math.min(8, run.wounds + 1);
      res.text = '答错了，受到 ' + dmg.taken + ' 伤害（遗忘侵蚀 +1）';
    }
    run.curse = 0;
  }
  // 答错时统一补正确答案/错因/例句（复用 app.js 全局函数，覆盖 7 类题型）
  if (!ok) {
    res.correct = correctText(q);
    res.reason = reasonTag(q.type);
    res.example = feedbackExample(q);
  }
  if (w) { recordAnswer(w, ok, q.type); logHistory(ok); } else logHistory(ok);
  if (ok) addXp(5);
  newlyTasks = settleTasks(); newlyBadges = checkBadges();
  if (run.enemy.hp <= 0) {
    res.killed = true; run.enemy.hp = 0; run.stats.kills++;
    res.enemyText = run.enemy.name + ' 被击败了！';
  } else {
    res.enemyText = enemyAct();
    if (run.enemy.passive === 'enrage' && !run.enemy.enraged && run.enemy.hp / run.enemy.maxHp <= .5) {
      run.enemy.enraged = true; res.enemyText += ' · ' + run.enemy.name + ' 狂暴了！';
    }
  }
  run.energy = Math.min(run.maxEnergy, run.energy + 1);
  Object.keys(run.spiritCd).forEach(k => { run.spiritCd[k] = Math.max(0, (run.spiritCd[k] || 0) - 1); });
  run.skillUsedThisTurn = false; run.turn++;
  if (run.hp <= 0) {
    if (run.mods.revive && !run.reviveUsed) { run.reviveUsed = true; run.hp = 30; res.enemyText += ' · 🪶 不死羽将你拉回（30 HP）'; }
    else { run.hp = 0; run.phase = 'defeat'; }
  }
  if (!Array.isArray(run.log)) run.log = []; // 旧存档缺 log 兜底
  run.log.unshift(battleLogLine(q, ok, res));
  run.log = run.log.slice(0, 3); // 仅保留最近 3 条，最新在前
  /* 完整答题明细（供远征报告使用，不受 3 条 log 限制） */
  if (!Array.isArray(run.answerLog)) run.answerLog = [];
  const _given = q.type === 'spell' || q.type === 'blank' ? run.typed
    : q.type === 'unscramble' ? (Array.isArray(run.tokenOrder) ? run.tokenOrder.map(i => q.scrambled[i]).join(' ') : '')
    : String(run.picked == null ? '' : run.picked);
  run.answerLog.push({ word: q.word || null, label: q.word ? null : (q.zh || '战斗题'), type: q.type, given: _given, ok, answer: q.answer });
  run.lastResult = res; save(); render();
}
function battleNext() {
  if (!run || run.phase !== 'fight' || !run.answered) return;
  if (run.enemy && run.enemy.hp <= 0) { onBattleWin(); return; }
  if (run.hp <= 0) { run.phase = 'defeat'; render(); return; }
  nextBattleQuestion();
}
function useResonance() {
  if (!run || run.phase !== 'fight' || run.answered || run.resonanceUsed || run.resonance < RESONANCE_MAX) return false;
  const p = resonanceProfile(run.team);
  if (p.id === 'hunt') {
    run.nextMult = Math.max(run.nextMult, 2.2);
    run.nextFlat += 12;
  } else if (p.id === 'guard') {
    run.hp = Math.min(run.maxHp, run.hp + 24);
    run.shield = Math.min(60, run.shield + 30);
  } else if (p.id === 'tempo') {
    run.enemySkip = true;
    run.energy = run.maxEnergy;
  } else {
    run.nextMult = Math.max(run.nextMult, 1.6);
    run.hp = Math.min(run.maxHp, run.hp + 8);
    run.shield = Math.min(60, run.shield + 16);
  }
  run.resonance = 0;
  run.resonanceUsed = true;
  run.stats.resonances++;
  ensureMeta().stats.resonances = (ensureMeta().stats.resonances || 0) + 1;
  run.resonanceMsg = p.icon + ' ' + p.name + '！' + p.desc;
  save(); render();
  return true;
}
function useSkill(idx) {
  if (!run || run.phase !== 'fight' || run.answered || run.skillUsedThisTurn) return false;
  const id = run.team[idx]; if (!id) return false;
  const def = spiritDef(id); if (!def) return false;
  const cost = spiritSkillCost(id);
  if ((run.spiritCd[id] || 0) > 0 || run.energy < cost) return false;
  run.energy -= cost; run.skillUsedThisTurn = true;
  const power = spiritSkillPower(id);
  if (def.skill.kind === 'heal') { const heal = Math.round(power * run.mods.healMult); run.hp = Math.min(run.maxHp, run.hp + heal); }
  else if (def.skill.kind === 'crit') run.nextMult = Math.max(run.nextMult, power);
  else if (def.skill.kind === 'shield') run.shield = Math.min(60, run.shield + Math.round(power));
  else if (def.skill.kind === 'owl') { run.nextFlat += Math.round(power); run.energy = Math.min(run.maxEnergy, run.energy + 1); }
  else if (def.skill.kind === 'wolf') { run.hp = Math.max(1, run.hp - 8); run.nextMult = Math.max(run.nextMult, power); }
  else if (def.skill.kind === 'turtle') run.enemyAtkMult = Math.min(run.enemyAtkMult, 1 - power);
  run.spiritCd[id] = def.skill.cd;
  save(); render(); return true;
}

/* ==========================================================================
   7. 节点结算
   ========================================================================== */
function onBattleWin() {
  if (!run) return;
  const node = run.node;
  if (run.endless) {
    run.coins += 6 + run.floor * 2; run.floor++; run.hp = Math.min(run.maxHp, run.hp + 8);
    run.usedWords = {}; run.wordPool = shuffle(bankWords());
    if (run.floor % 2 === 0) { run.rewardOptions = rollRelics('elite'); run.rewardRerolled = false; run.afterReward = 'endless'; run.phase = 'reward'; render(); return; }
    startEndlessFloor(); return;
  }
  const gain = Math.round((6 + run.chapterIdx * 1.2 + run.tier * 3) * (run.mods.coinMult || 1));
  run.coins += gain;
  if (run.team.includes('heal')) run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * spiritPassive('heal') * run.mods.healMult));
  if (node.type === 'boss') { endRun(true); return; }
  const opts = rollRelics(node.type);
  if (!opts.length) { run.coins += 12; finishNode(); return; }
  run.rewardOptions = opts; run.rewardRerolled = false; run.afterReward = 'node'; run.phase = 'reward'; render();
}
function startEndlessFloor() {
  if (!run) return;
  run.chapterIdx = Math.min(17, run.floor + 2);
  run.node = { id: 'E' + run.floor, type: 'battle', icon: '🗼', name: '第 ' + run.floor + ' 层', desc: '无尽词塔', layer: 0, idx: 0 };
  run.enemy = makeEnemy('battle');
  run.phase = 'fight'; run.turn = 0; run.combo = 0; run.shield = run.mods.startShield || 0;
  if (run.team.includes('shield')) run.shield += Math.round(spiritPassive('shield'));
  run.energy = run.maxEnergy; run.question = null; run.answered = false; run.lastResult = null;
  run.firstWrongFreeUsed = false; run.turtleUsed = false; run.curse = 0; run.enemyCharge = false;
  run.spiritCd = {}; run.skillUsedThisTurn = false;
  run.resonance = 0; run.resonanceUsed = false; run.enemySkip = false;
  nextBattleQuestion();
}
function chooseRelic(id) {
  if (!run || run.phase !== 'reward') return;
  if (id && run.rewardOptions && run.rewardOptions.includes(id)) acquireRelic(id);
  const after = run.afterReward; run.rewardOptions = null; run.afterReward = null;
  if (after === 'endless') startEndlessFloor();
  else finishNode();
}
function skipRelic() {
  if (!run || run.phase !== 'reward') return;
  run.coins += 12; const after = run.afterReward; run.rewardOptions = null; run.afterReward = null;
  if (after === 'endless') startEndlessFloor(); else finishNode();
}
function rerollReward() {
  if (!run || run.phase !== 'reward' || run.rewardRerolled || run.coins < 8) return;
  run.coins -= 8;
  run.rewardRerolled = true;
  run.rewardOptions = rollRelics(run.endless ? 'elite' : (run.node && run.node.type === 'boss' ? 'boss' : (run.node && run.node.type) || 'battle'));
  save(); render();
}
function genShop() {
  const d = run.mods.shopDiscount || 0, p = n => Math.max(5, Math.round(n * (1 - d)));
  const pool = [
    { kind: 'heal', icon: '🧪', name: '词灵药水', desc: '回复 30 生命，清除 1 层侵蚀', price: p(18), sold: false },
    { kind: 'relic', icon: '🎁', name: '神秘遗物', desc: '随机获得 1 件遗物', price: p(42), sold: false },
    { kind: 'rank', icon: '💠', name: '灵能结晶', desc: '随机词灵 +1 灵阶', price: p(30), sold: false },
    { kind: 'cleanse', icon: '🕯️', name: '净化蜡烛', desc: '清除全部遗忘侵蚀，回复 10 生命', price: p(14), sold: false },
    { kind: 'dust', icon: '🌟', name: '星尘护符', desc: '本局结算星尘 +5', price: p(16), sold: false }
  ];
  return shuffle(pool).slice(0, 3);
}
function buyShopItem(i) {
  if (!run || run.phase !== 'shop') return;
  const item = run.shop && run.shop[i]; if (!item || item.sold) return;
  if (run.coins < item.price) { battleMsg = '金币不足'; render(); return; }
  battleMsg = '';
  run.coins -= item.price; item.sold = true;
  if (item.kind === 'heal') { run.hp = Math.min(run.maxHp, run.hp + Math.round(30 * run.mods.healMult)); run.wounds = Math.max(0, run.wounds - 1); }
  else if (item.kind === 'relic') { const id = randomRelicId(); if (id) acquireRelic(id); else run.coins += item.price; }
  else if (item.kind === 'rank') { const id = randomTeamSpirit(); if (id) run.spiritRank[id] = (run.spiritRank[id] || 0) + 1; }
  else if (item.kind === 'cleanse') { run.wounds = 0; run.hp = Math.min(run.maxHp, run.hp + Math.round(10 * run.mods.healMult)); }
  else if (item.kind === 'dust') { run.bonusDust = (run.bonusDust || 0) + 5; }
  save(); render();
}
function rerollShop() {
  if (!run || run.phase !== 'shop') return;
  const cost = 8 + (run.shopReroll || 0) * 4;
  if (run.coins < cost) { battleMsg = '刷新需要 ' + cost + ' 金币'; render(); return; }
  run.coins -= cost; run.shopReroll = (run.shopReroll || 0) + 1;
  battleMsg = '';
  run.shop = genShop(); save(); render();
}
function chooseRest(kind) {
  if (!run || run.phase !== 'rest') return;
  if (kind === 'heal') { run.hp = Math.min(run.maxHp, run.hp + Math.round(35 * run.mods.healMult)); run.wounds = Math.max(0, run.wounds - 2); finishNode(); return; }
  if (kind === 'train') { run.trainPick = true; render(); return; }
  finishNode();
}
function trainSpirit(id) {
  if (!run || run.phase !== 'rest' || !run.team.includes(id)) return;
  run.spiritRank[id] = (run.spiritRank[id] || 0) + 1; finishNode();
}
function chooseEvent(i) {
  if (!run || run.phase !== 'event') return;
  const ev = EVENTS.find(e => e.id === run.event);
  if (!ev || !ev.options[i]) return;
  ev.options[i].effect(run); save(); finishNode();
}

/* ==========================================================================
   8. 结束
   ========================================================================== */
function endRun(won) {
  if (!run) return;
  run.won = won;
  const m = ensureMeta();
  const stars = won ? (run.stats.wrong === 0 ? 3 : run.stats.wrong <= 2 ? 2 : 1) : 0;
  let dust = 0, firstClear = false;
  if (run.endless) {
    if (won) { dust = Math.max(2, run.floor * 2); m.endless.best = Math.max(m.endless.best || 0, run.floor); }
    else { dust = Math.max(1, Math.floor((run.floor - 1) * 2)); m.endless.best = Math.max(m.endless.best || 0, run.floor - 1); }
    m.endless.runs = (m.endless.runs || 0) + 1;
  } else if (run.mode === 'review') {
    dust = won ? Math.max(4, 5 + run.stats.correct * 2 + stars * 3) : Math.max(1, Math.floor(run.layer * 2));
    m.stats.reviewRuns = (m.stats.reviewRuns || 0) + 1;
  } else if (won) {
    const cid = run.chapterId;
    const rec = m.chapters[cid] || { cleared: false, tier: 1, stars: {}, clears: 0, bestStars: 0 };
    firstClear = !rec.cleared;
    rec.cleared = true; rec.clears = (rec.clears || 0) + 1; rec.stars = rec.stars || {};
    rec.stars[run.tier] = Math.max(rec.stars[run.tier] || 0, stars);
    rec.bestStars = Math.max(rec.bestStars || 0, stars);
    rec.tier = Math.max(rec.tier || 1, Math.min(3, run.tier + 1));
    m.chapters[cid] = rec;
    dust = (10 + run.tier * 6 + stars * 3 + (firstClear ? 10 : 0)) * run.mods.stardustMult;
  } else dust = Math.max(1, Math.floor(run.layer * 2));
  dust += run.bonusDust || 0;
  dust = Math.max(0, Math.round(dust));
  m.stardust += dust; m.stats.totalDust = (m.stats.totalDust || 0) + dust;
  m.runs = (m.runs || 0) + 1; if (won) m.wins = (m.wins || 0) + 1;
  const xp = 8 + run.stats.correct * 2 + (won ? 15 : 0) + (run.endless ? run.floor * 2 : 0);
  const gains = run.team.map(id => grantSpiritXp(id, xp));
  addCoins(Math.round(run.coins * (won ? 1 : .5)));
  if (won) updateStreak();
  newlyTasks = settleTasks(); newlyBadges = checkBadges();
  run.result = { won, stars, dust, coins: Math.round(run.coins * (won ? 1 : .5)), xp, spiritGains: gains, firstClear,
    correct: run.stats.correct, wrong: run.stats.wrong, answered: run.stats.answered, damage: run.stats.damage,
    taken: run.stats.taken, layers: run.layer, floor: run.endless ? Math.max(1, run.floor - 1) : 0,
    resonances: run.stats.resonances || 0, mode: run.mode || 'campaign', review: run.mode === 'review',
    chapterId: run.chapterId, tier: run.tier, endless: run.endless,
    newlyBadges: [...newlyBadges], newlyTasks: [...newlyTasks] };
  m.history.unshift({ ts: Date.now(), mode: run.mode || 'campaign', chapterId: run.chapterId || null,
    tier: run.tier || 1, won, stars, floor: run.endless ? Math.max(1, run.floor - 1) : 0,
    correct: run.stats.correct, wrong: run.stats.wrong, answered: run.stats.answered,
    resonances: run.stats.resonances || 0 });
  m.history = m.history.slice(0, 20);
  run.phase = 'result';
  m.activeRun = null;
  /* 自动生成远征报告 */
  try {
    if (typeof window.LingoReport === 'object' && window.LingoReport.captureBattle) {
      const rr = run.result;
      let theme = '词灵远征', modeName = '章节远征', short = '远征';
      if (run.endless) { theme = '无尽词塔'; modeName = '无尽词塔'; short = '词塔'; }
      else if (run.mode === 'review') { theme = '记忆回廊'; modeName = '复习远征'; short = '回廊'; }
      else if (run.chapter) { theme = run.chapter.title; modeName = '章节远征 · 第 ' + (run.tier || 1) + ' 难度'; short = run.chapter.title; }
      lastBattleReport = window.LingoReport.captureBattle({
        theme: theme, shortTitle: short, modeName: modeName,
        won: won, stars: stars, dust: rr.dust, xp: xp, coins: rr.coins,
        correct: rr.correct, total: rr.answered, answers: run.answerLog || [],
        layers: rr.layers, floor: rr.floor, damage: rr.damage, taken: rr.taken,
        maxCombo: run.maxCombo || 0,
        mastery: (typeof realMastery === 'function') ? realMastery() : null
      });
    }
  } catch (e) { console.warn('远征报告生成失败', e); lastBattleReport = null; }
  save(); render();
}

function captureActiveRun() {
  if (!run) return;
  const m = ensureMeta();
  if (run.phase === 'result') { m.activeRun = null; return; }
  try {
    const saved = JSON.parse(JSON.stringify(run));
    delete saved.chapter;
    /* 精简快照：剔除大字段，resume 时重建，避免把 localStorage 塞满 */
    delete saved.wordPool;
    delete saved.baseWordPool;
    if (Array.isArray(saved.log)) saved.log = saved.log.slice(0, 10);
    saved.savedAt = Date.now();
    saved.version = 5;
    m.activeRun = saved;
  } catch (e) {}
}
function resumeActiveRun() {
  const m = ensureMeta();
  if (!m.activeRun || typeof m.activeRun !== 'object') return false;
  try {
    const saved = JSON.parse(JSON.stringify(m.activeRun));
    const chapter = saved.chapterId ? chapterUnit(saved.chapterId) : null;
    if (saved.chapterId && !chapter) return false;
    saved.chapter = chapter;
    saved.bank = chapter ? chapter.bank : saved.bank;
    saved.stats = saved.stats && typeof saved.stats === 'object' ? saved.stats : {};
    saved.stats.resonances = Math.max(0, Math.floor(saved.stats.resonances || 0));
    saved.resonance = Math.max(0, Math.min(RESONANCE_MAX, Number(saved.resonance) || 0));
    saved.resonanceUsed = !!saved.resonanceUsed;
    saved.enemySkip = !!saved.enemySkip;
    /* 快照精简后重建 wordPool */
    if (!Array.isArray(saved.wordPool) || !saved.wordPool.length) {
      if (saved.mode === 'review' && Array.isArray(saved.baseWordPool) && saved.baseWordPool.length) {
        saved.wordPool = shuffle(saved.baseWordPool.slice());
      } else if (chapter) {
        saved.wordPool = shuffle(chapter.lessons.flatMap(l => l.words));
      } else {
        saved.wordPool = shuffle(bankWords());
      }
    }
    if (!Array.isArray(saved.log)) saved.log = [];
    run = saved;
    selectedChapter = saved.chapterId || null;
    selectedTier = saved.tier || 1;
    if (chapter) bank = chapter.bank;
    recalcMods();
    overlay = 'battle';
    if (run.phase === 'fight' && !run.question) nextBattleQuestion();
    else render();
    return true;
  } catch (e) {
    return false;
  }
}
function discardActiveRun() {
  const m = ensureMeta();
  m.activeRun = null;
  if (run && run.phase !== 'result') run = null;
  overlay = null;
  tab = 'games';
  save();
  render();
}

/* ==========================================================================
   9. 渲染：大厅
   ========================================================================== */
function hubTop(title, backAct, backLabel) {
  return `<div class="overlay"><div class="overlay-top">
    <button class="back" data-act="${backAct}">${backLabel || '← 返回'}</button>
    <b style="font-size:13px">${title}</b>
    <span class="dust-badge">🌟 ${ensureMeta().stardust}</span>
  </div><div class="overlay-body">`;
}
function renderExpedition() {
  const units = bankUnits();
  const cards = units.map(u => {
    const unlocked = chapterUnlocked(u.id), rec = chapterRecord(u.id), stars = chapterStars(u.id), tier = chapterMaxTier(u.id);
    return `<button class="chapter-card ${unlocked ? '' : 'locked'}" data-act="bt-chapter" data-id="${u.id}" ${unlocked ? '' : 'disabled'}>
      <div class="chapter-icon">${unlocked ? emojiImg(u.icon,'top3d') : '🔒'}</div><div class="chapter-name">${u.title}</div>
      <div class="chapter-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <div class="chapter-meta">${unlocked ? ('词境 ' + DIFFS[tier - 1].tag + ' · ' + (rec && rec.clears ? rec.clears + ' 次通关' : '未通关')) : '通关上一章解锁'}</div>
    </button>`;
  }).join('');
  screenEl.innerHTML = hubTop('词灵远征 · 战役', 'bt-close') +
    `<p class="sub">每章 4 层：战斗 / 事件 / 精英 / 商店 / 篝火 / Boss。词灵与遗物是真正的构筑，星尘永久保留。</p>
    <div class="bankbar">${BANKS.map(b => `<button class="bank-chip ${b.id === bank ? 'on' : ''}" data-act="bt-bank" data-bank="${b.id}"><span>${emojiImg(b.icon,'top3d')}</span><b>${b.name}</b><small>${b.desc}</small></button>`).join('')}</div>
    ${battleMsg ? `<div class="tip" style="color:var(--red-d)">${battleMsg}</div>` : ''}
    <div class="chapter-grid">${cards}</div>
    <div class="card exp-tip"><b>怎么变强</b><p class="sub" style="margin:6px 0 0">① 通关章节 → 星尘 + 解锁下一章；② 星尘 → 星火营地永久强化；③ 词灵活跃 → 升级技能；④ 遗物每局三选一，决定这局打法。</p></div>
    </div></div>`;
}
function renderChapter() {
  const unit = chapterUnit(selectedChapter);
  if (!unit) { overlay = 'expedition'; renderExpedition(); return; }
  const rec = chapterRecord(unit.id), maxTier = chapterMaxTier(unit.id), boss = BOSSES[chapterIndex(unit.id) % BOSSES.length];
  const diffBtns = DIFFS.map(d => {
    const locked = d.id > maxTier;
    return `<button class="diff-btn ${selectedTier === d.id ? 'on' : ''} ${locked ? 'locked' : ''}" data-act="bt-diff" data-tier="${d.id}" ${locked ? 'disabled' : ''}>
      <b>${emojiImg(d.icon,'top3d')} ${d.name}</b><small>${locked ? '通关前一词境解锁' : d.desc}</small></button>`;
  }).join('');
  const team = ensureMeta().lastTeam;
  screenEl.innerHTML = hubTop('章节 · ' + unit.title, 'bt-exp-back') +
    `<div class="card exp-chapter-hero"><div class="exp-chapter-head"><div class="exp-chapter-icon">${emojiImg(unit.icon,'top3d')}</div>
      <div><h1 style="margin:0">${unit.title}</h1><p class="sub" style="margin:4px 0 0">第 ${chapterIndex(unit.id) + 1} 章 · ${unit.lessons.length} 课 / ${unit.lessons.reduce((n, l) => n + l.words.length, 0)} 词</p></div></div>
      <div class="exp-chapter-stats"><div><b>${chapterStars(unit.id)}★</b><span>最佳星级</span></div><div><b>${rec ? rec.clears || 0 : 0}</b><span>通关次数</span></div><div><b>${maxTier}</b><span>最高词境</span></div></div></div>
    <div class="card"><h2>选择词境</h2><div class="diff-row">${diffBtns}</div><p class="sub" style="margin:10px 0 0">词境越高，敌人生命与攻击越强；通关后解锁下一词境。</p></div>
    <div class="card"><h2>本章 Boss</h2><div class="enemy-preview"><span class="enemy-preview-icon">${emojiImg(boss.icon,'top3d')}</span><div><b>${boss.name}</b><p class="sub" style="margin:3px 0 0">${boss.desc}</p></div></div></div>
    <div class="card"><h2>出战词灵</h2><div class="team-preview">${team.map(id => { const s = spiritDef(id); return s ? `<span class="team-chip">${emojiImg(s.icon,'top3d')} ${s.name} Lv.${spiritLv(id)}</span>` : ''; }).join('')}</div>
      <div class="cta-row" style="margin-top:12px"><button class="cta" data-act="bt-team-open">调整编队并出发</button></div></div>
    ${battleMsg ? `<div class="tip" style="color:var(--red-d)">${battleMsg}</div>` : ''}
    </div></div>`;
}
function chapterIndex(id) { return COURSE.findIndex(u => u.id === id); }
function renderTeam() {
  if (!pending) { overlay = 'expedition'; renderExpedition(); return; }
  const m = ensureMeta();
  const title = pending.mode === 'endless' ? '无尽词塔 · 编队'
    : pending.mode === 'review' ? '记忆回廊 · 编队'
    : '编队 · ' + ((chapterUnit(pending.chapterId) || {}).title || '');
  const cards = SPIRITS.map(s => {
    const owned = m.unlocked.includes(s.id), sel = pending.team.includes(s.id), cost = UNLOCK_COST[s.id];
    return `<div class="spirit-pick ${sel ? 'sel' : ''} ${owned ? '' : 'locked'}" data-act="bt-pick" data-id="${s.id}">
      <div class="sp-ico">${emojiImg(s.icon,'top3d')}</div><div class="sp-name">${s.name}</div>
      <div class="sp-lv">${owned ? 'Lv.' + spiritLv(s.id) : '未解锁'}</div>
      <div class="sp-passive">${s.passive}</div><div class="sp-skill">${s.skill.name} · ${s.skill.cost}⚡ 冷却${s.skill.cd}</div>
      ${owned ? '' : `<button class="mini" data-act="bt-unlock" data-id="${s.id}" ${m.stardust < cost ? 'disabled' : ''}>🌟${cost} 解锁</button>`}
    </div>`;
  }).join('');
  screenEl.innerHTML = hubTop(title, 'bt-team-back') +
    `<p class="sub">选 3 只词灵。被动全程生效，主动技能消耗能量、每回合限用 1 次。</p>
    <div class="team-slots">${[0, 1, 2].map(i => { const id = pending.team[i], s = id && spiritDef(id); return `<div class="team-slot ${s ? 'full' : ''}">${s ? s.icon + ' ' + s.name : '空位'}</div>`; }).join('')}</div>
    <div class="card resonance-preview">${(() => { const p = resonanceProfile(pending.team); return `<div class="resonance-preview-head"><span>${emojiImg(p.icon,'top3d')}</span><div><b>${p.name}</b><small>连续答对填满词律条后可释放，每场一次</small></div></div><p>${p.desc}</p>`; })()}</div>
    <div class="spirit-grid">${cards}</div>
    ${battleMsg ? `<div class="tip" style="color:var(--red-d)">${battleMsg}</div>` : ''}
    <div class="overlay-foot"><div><button class="primary" data-act="bt-start" ${pending.team.length === 3 ? '' : 'disabled'}>${pending.team.length === 3 ? (pending.mode === 'review' ? '进入记忆回廊' : '出发远征') : '再选 ' + (3 - pending.team.length) + ' 只词灵'}</button></div></div>
    </div></div>`;
}
function codexRelicCard(r, seen) {
  return `<div class="codex-card ${seen ? '' : 'locked'} r${r.rarity}" title="${seen ? esc(r.name + '：' + r.desc) : '继续远征以发现'}">
    <div class="codex-ico">${seen ? emojiImg(r.icon,'top3d') : '❓'}</div>
    <b>${seen ? r.name : '未发现'}</b>
    <small>${seen ? r.desc : '继续远征以发现'}</small>
    <span class="codex-tag">${['普通', '稀有', '史诗'][r.rarity - 1]}</span></div>`;
}
function renderCodexPanel(m) {
  const seenCount = Object.keys(m.seenRelics || {}).filter(k => m.seenRelics[k]).length;
  const bossCount = Object.keys(m.seenBosses || {}).filter(k => m.seenBosses[k]).length;
  const enemyCount = Object.keys(m.seenEnemies || {}).filter(k => m.seenEnemies[k]).length;
  const schools = RELIC_SCHOOLS.map(s => {
    const list = RELICS.filter(r => r.school === s.id);
    const got = list.filter(r => m.seenRelics[r.id]).length;
    return `<div class="codex-school"><div class="codex-school-head"><span>${emojiImg(s.icon,'top3d')}</span><b>${s.name}</b>
      <small>${got}/${list.length} · 2件：${s.two} · 4件：${s.four}</small></div>
      <div class="codex-grid">${list.map(r => codexRelicCard(r, !!m.seenRelics[r.id])).join('')}</div></div>`;
  }).join('');
  const bosses = BOSSES.map(b => `<div class="codex-card ${m.seenBosses[b.id] ? '' : 'locked'} boss">
    <div class="codex-ico">${m.seenBosses[b.id] ? emojiImg(b.icon,'top3d') : '❓'}</div><b>${m.seenBosses[b.id] ? b.name : '未遭遇'}</b>
    <small>${m.seenBosses[b.id] ? b.desc : '在章节尽头等待'}</small><span class="codex-tag">Boss</span></div>`).join('');
  const enemies = ENEMIES.map(e => `<div class="codex-card ${m.seenEnemies[e.id] ? '' : 'locked'}">
    <div class="codex-ico">${m.seenEnemies[e.id] ? emojiImg(e.icon,'top3d') : '❓'}</div><b>${m.seenEnemies[e.id] ? e.name : '未遭遇'}</b>
    <small>${m.seenEnemies[e.id] ? e.desc : '继续远征以发现'}</small></div>`).join('');
  return `<div class="codex-progress"><div><b>${seenCount}/25</b><span>遗物</span></div>
    <div><b>${bossCount}/3</b><span>Boss</span></div><div><b>${enemyCount}/8</b><span>敌人</span></div>
    <div><b>${m.unlocked.length}/6</b><span>词灵</span></div></div>
    <p class="sub">图鉴是永久记录：获得过的遗物、遭遇过的敌人和 Boss 都会保留。未发现的条目会显示为未知。</p>
    ${schools}
    <h2>${emojiImg('👑','h3d')} Boss 图鉴</h2><div class="codex-grid">${bosses}</div>
    <h2>👾 敌人图鉴</h2><div class="codex-grid codex-grid-3">${enemies}</div>`;
}
function renderQuestPanel(m) {
  const list = QUESTS.map(q => {
    const st = questState(q, m);
    const pct = Math.min(100, st.value / st.target * 100);
    const btn = st.claimed ? '<span class="quest-done">✅ 已领取</span>'
      : st.done ? `<button class="mini gold" data-act="bt-claim" data-id="${q.id}">领取 🌟${q.reward}</button>`
      : `<span class="quest-wait">${st.value}/${st.target}</span>`;
    return `<div class="quest-card ${st.done ? 'done' : ''} ${st.claimed ? 'claimed' : ''}">
      <div class="quest-ico">${emojiImg(q.icon,'top3d')}</div>
      <div class="quest-main"><div class="quest-title"><b>${q.name}</b><small>🌟 ${q.reward}</small></div>
        <p>${q.desc}</p><div class="quest-bar"><i style="width:${pct}%"></i></div>
        <div class="quest-meta">${st.value}/${st.target}</div></div>
      <div class="quest-action">${btn}</div></div>`;
  }).join('');
  const doneCount = QUESTS.filter(q => m.quests.claimed[q.id]).length;
  return `<p class="sub">星火委托是跨局里程碑，不是每日打卡。完成后在营地里手动领取星尘；进度会从你的真实记录自动计算。</p>
    <div class="camp-stats"><div><b>${doneCount}/${QUESTS.length}</b><span>已领取</span></div>
      <div><b>${m.stats.resonances || 0}</b><span>累计共鸣</span></div><div><b>${m.stats.reviewRuns || 0}</b><span>复习远征</span></div></div>
    <div class="quest-list">${list}</div>`;
}
function renderHistoryPanel(m) {
  const rate = m.runs ? Math.round((m.wins || 0) / m.runs * 100) : 0;
  const rows = (m.history || []).slice(0, 12).map(h => {
    const cu = h.chapterId ? chapterUnit(h.chapterId) : null;
    const label = h.mode === 'review' ? '记忆回廊' : h.mode === 'endless' ? '无尽塔 · ' + (h.floor || 0) + ' 层'
      : (cu ? cu.title : '战役') + (h.tier ? ' · ' + DIFFS[Math.min(2, Math.max(0, h.tier - 1))].tag : '');
    const d = h.ts ? new Date(h.ts) : null;
    const when = d && !isNaN(d.getTime()) ? (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '—';
    return `<div class="history-row ${h.won ? 'win' : 'lose'}"><span class="history-when">${when}</span>
      <b>${label}</b><span class="history-result">${h.won ? '胜' : '负'}</span>
      <span class="history-stars">${h.stars ? '★'.repeat(h.stars) : '—'}</span>
      <small>${h.correct}/${h.answered}${h.resonances ? ' · 共鸣' + h.resonances : ''}</small></div>`;
  }).join('');
  return `<div class="camp-stats"><div><b>${m.runs || 0}</b><span>总场次</span></div>
    <div><b>${rate}%</b><span>胜率</span></div><div><b>${m.endless.best || 0}</b><span>无尽最高层</span></div></div>
    <div class="camp-stats"><div><b>${m.stats.totalDust || 0}</b><span>累计星尘</span></div>
      <div><b>${m.stats.fourSets ? '✓' : '—'}</b><span>四件套</span></div><div><b>${m.stats.reviewRuns || 0}</b><span>复习远征</span></div></div>
    <h2>最近远征</h2>${rows ? `<div class="history-list">${rows}</div>` : '<p class="sub">还没有远征记录，去开一局吧。</p>'}`;
}
function renderCamp() {
  const m = ensureMeta();
  const tab = campTab || 'upgrade';
  const tabs = [['upgrade', '🏛️', '强化'], ['codex', '📚', '图鉴'], ['quests', '📜', '委托'], ['history', '📊', '战绩']]
    .map(t => `<button class="camp-tab ${tab === t[0] ? 'on' : ''}" data-act="bt-camp-tab" data-tab="${t[0]}">${t[1]} ${t[2]}</button>`).join('');
  const ups = UPGRADES.map(u => {
    const lv = m.upgrades[u.id] || 0, max = lv >= u.max, cost = max ? 0 : u.cost[lv];
    return `<div class="upgrade-card"><div class="up-head"><span>${emojiImg(u.icon,'top3d')}</span><b>${u.name}</b><small>Lv.${lv}/${u.max}</small></div>
      <p class="sub" style="margin:4px 0 8px">${u.desc}</p><div class="up-bar"><i style="width:${lv / u.max * 100}%"></i></div>
      <button class="mini" data-act="bt-upgrade" data-id="${u.id}" ${max || m.stardust < cost ? 'disabled' : ''}>${max ? '已满级' : '🌟 ' + cost}</button></div>`;
  }).join('');
  const spirits = SPIRITS.map(s => {
    const owned = m.unlocked.includes(s.id), lv = spiritLv(s.id), xp = spiritXp(s.id);
    const need = lv >= 10 ? 0 : XP_LEVELS[lv + 1], pct = lv >= 10 ? 100 : Math.min(100, need ? xp / need * 100 : 0);
    return `<div class="spirit-card ${owned ? '' : 'locked'}"><div class="sp-ico">${emojiImg(s.icon,'top3d')}</div>
      <div style="flex:1;min-width:0"><div class="spirit-card-head"><b>${s.name}</b><span>${owned ? 'Lv.' + lv : '未解锁'}</span></div>
        <div class="sp-passive">${s.passive}</div><div class="xp-bar"><i style="width:${pct}%"></i></div>
        <div class="sp-skill">${s.skill.name}：${s.skillText} · ${s.skill.cost}⚡</div>
        ${owned ? '' : `<button class="mini" data-act="bt-unlock" data-id="${s.id}" ${m.stardust < (UNLOCK_COST[s.id] || 0) ? 'disabled' : ''}>🌟${UNLOCK_COST[s.id]} 解锁</button>`}
      </div></div>`;
  }).join('');
  let panel = '';
  if (tab === 'codex') panel = renderCodexPanel(m);
  else if (tab === 'quests') panel = renderQuestPanel(m);
  else if (tab === 'history') panel = renderHistoryPanel(m);
  else panel = `<p class="sub">星尘是永久货币。营地强化对所有远征生效；词灵等级来自远征中的活跃表现。</p>
    <div class="camp-stats"><div><b>🌟 ${m.stardust}</b><span>星尘</span></div><div><b>${clearedChapters()}/${bankUnits().length}</b><span>通关章节</span></div><div><b>${m.runs}</b><span>远征次数</span></div></div>
    <h2>${emojiImg('🏛️','h3d')} 永久强化</h2><div class="upgrade-grid">${ups}</div>
    <h2>${emojiImg('🐾','h3d')} 词灵养成</h2><div class="spirit-list">${spirits}</div>`;
  screenEl.innerHTML = hubTop('星火营地', 'bt-camp-back') +
    `<div class="camp-tabs">${tabs}</div>${panel}
    ${battleMsg ? `<div class="tip" style="color:var(--red-d)">${battleMsg}</div>` : ''}
    <div class="cta-row" style="margin-top:14px"><button class="cta ghost" data-act="help">玩法说明</button></div>
    </div></div>`;
}
function renderBattleHub() {
  if (overlay === 'expedition') renderExpedition();
  else if (overlay === 'chapter') renderChapter();
  else if (overlay === 'team') renderTeam();
  else if (overlay === 'camp') renderCamp();
}

/* ==========================================================================
   10. 渲染：战斗
   ========================================================================== */
function hudBar() {
  const pct = Math.max(0, run.hp / run.maxHp * 100);
  const pips = Array.from({ length: run.maxEnergy }, (_, i) => i < run.energy ? '⚡' : '○').join('');
  const rp = resonanceProfile(run.team);
  const resonance = Math.max(0, Math.min(RESONANCE_MAX, run.resonance || 0));
  const resonanceLabel = run.resonanceUsed ? '本场已共鸣' : resonance >= RESONANCE_MAX ? '共鸣就绪' : '答对蓄能 ' + resonance + '%';
  return `<div class="bt-hud"><div class="bt-hp"><div class="bt-hp-label"><span>❤️ ${Math.max(0, run.hp)}/${run.maxHp}</span>${run.shield ? `<span class="shield">🛡️ ${run.shield}</span>` : ''}</div>
    <div class="hp-track"><i style="width:${pct}%"></i></div></div>
    <div class="bt-hud-right"><span class="energy-pips">${pips}</span><span class="combo ${run.combo >= 3 ? 'hot' : ''}">🔥 x${run.combo}</span>${run.wounds ? `<span class="wound" title="遗忘侵蚀：每次答错伤害提高 10%">☠️${run.wounds}</span>` : ''}<span>💰${run.coins}</span></div></div>
    <div class="resonance-hud" title="${esc(rp.desc)}"><div class="resonance-label"><span>${emojiImg(rp.icon,'top3d')} ${rp.name}</span><b>${resonanceLabel}</b></div><div class="resonance-track"><i style="width:${resonance}%"></i></div></div>`;
}
function relicBar() {
  if (!run.relics.length) return '<div class="relic-bar"><span class="relic-empty">还没有遗物</span></div>';
  return `<div class="relic-bar">${run.relics.map(id => { const r = RELICS.find(x => x.id === id); return r ? `<span class="relic-chip r${r.rarity}" title="${esc(r.name)}：${esc(r.desc)}">${emojiImg(r.icon,'top3d')}</span>` : ''; }).join('')}</div>`;
}
function schoolBar() {
  if (!run || !run.relics || !run.relics.length) return '';
  const schools = activeRelicSchools(run.relics).filter(s => s.count);
  if (!schools.length) return '';
  return `<div class="school-strip">${schools.map(s => `<span class="school-chip ${s.four ? 'four' : s.two ? 'two' : ''}" title="${s.name} · 2件：${s.two ? '已激活 ' : ''}${s.two ? '' : ''}${s.id === 'blade' ? '伤害 +8%' : s.id === 'guard' ? '开战 +8 护盾' : s.id === 'arcane' ? '技能耗能 -1' : '金币 +25%'}；4件：${s.id === 'blade' ? '连击伤害再 +20%' : s.id === 'guard' ? '答对额外 +3 护盾' : s.id === 'arcane' ? '最大能量 +1' : '星尘 +25%'}">${emojiImg(s.icon,'top3d')}${s.name} ${s.count}/4</span>`).join('')}</div>`;
}
function questionBody(q) {
  const label = { 'choice-zh': '英译中', 'choice-en': '中译英', listen: '听音辨词', spell: '拼写', blank: '例句填空', image: '图片猜词', unscramble: '连词成句' }[q.type] || '';
  let body = '';
  if (q.type === 'choice-zh' || q.type === 'choice-en' || q.type === 'listen' || q.type === 'image') {
    if (q.type === 'image') body += `<div class="bigemoji">${q.word.emoji}</div>`;
    if (q.type === 'listen') body += `<div style="text-align:center"><button class="speak" data-act="bt-speak">🔊 听发音</button><div class="qhint" style="text-align:center">提示：${q.word.en[0].toUpperCase() + '_'.repeat(q.word.en.length - 1)}（${q.word.en.length} 字母）</div></div>`;
    else body += `<div class="qprompt">${q.type === 'image' ? q.word.zh + ' 的图片' : q.type === 'choice-zh' ? q.word.en : q.word.zh}</div><div class="qhint">${q.type === 'image' ? '选出对应的英文单词' : '选出正确选项'}</div>`;
    body += `<div class="opts">${q.options.map(o => { const cls = run.answered ? (o === q.answer ? 'correct' : run.picked === o ? 'wrong' : '') : run.picked === o ? 'picked' : ''; return `<button class="opt ${cls}" data-act="bt-opt" data-v="${esc(o)}" ${run.answered ? 'disabled' : ''}>${o}</button>`; }).join('')}</div>`;
  } else if (q.type === 'spell' || q.type === 'blank') {
    if (q.type === 'spell') body = `<div class="qprompt">${q.word.zh}</div><div class="qhint">输入对应英文（不区分大小写）</div>`;
    else { const parts = q.blank.split('____'); body = `<div class="qprompt" style="font-size:17px;line-height:1.9">${esc(parts[0])}<span class="blank-slot">____</span>${esc(parts.slice(1).join(''))}</div><div class="qhint">${esc(q.zh)} · 填入划线处的英文单词</div>`; }
    body += `<input class="spell-input" id="btSpell" data-act="bt-spell" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="在这里输入…" value="${esc(run.typed)}" ${run.answered ? 'disabled' : ''}>`;
  } else if (q.type === 'unscramble') {
    const used = new Set(run.tokenOrder);
    body = `<div class="qprompt" style="font-size:18px">${q.zh}</div><div class="qhint">按顺序点击词块组成英文</div>
      <div class="token-box">${run.tokenOrder.map(i => `<span class="slot">${q.scrambled[i]}</span>`).join('') || '<span class="slot">点下面的词块…</span>'}</div>
      <div class="opts">${q.scrambled.map((w, i) => `<button class="token ${used.has(i) ? 'used' : ''}" data-act="bt-token" data-i="${i}" ${used.has(i) || run.answered ? 'disabled' : ''}>${w}</button>`).join('')}</div>`;
  }
  return `<div class="qtype">${label}</div>${body}`;
}
function skillRow() {
  return `<div class="skill-row">${run.team.map((id, i) => {
    const s = spiritDef(id); if (!s) return '';
    const cd = run.spiritCd[id] || 0;
    const cost = spiritSkillCost(id);
    const dis = cd > 0 || run.energy < cost || run.answered || run.skillUsedThisTurn;
    return `<button class="skill-btn ${dis ? 'off' : ''}" data-act="bt-skill" data-i="${i}" ${dis ? 'disabled' : ''} title="${esc(s.skillText)}"><span class="skill-ico">${emojiImg(s.icon,'top3d')}</span><b>${s.skill.name}</b><small>${cost}⚡${cd ? ' · 冷却' + cd : ''}${cost < s.skill.cost ? ' · 秘诵' : ''}</small></button>`;
  }).join('')}</div>`;
}
function resonanceRow() {
  const p = resonanceProfile(run.team);
  const ready = (run.resonance || 0) >= RESONANCE_MAX && !run.resonanceUsed;
  const dis = !ready || run.answered;
  const label = run.resonanceUsed ? '本场共鸣已释放' : ready ? p.name + ' · 可以释放' : p.name + ' · 连对蓄能';
  return `<button class="resonance-btn ${ready ? 'ready' : ''}" data-act="bt-resonance" ${dis ? 'disabled' : ''} title="${esc(p.desc)}">
    <span class="resonance-icon">${emojiImg(p.icon,'top3d')}</span><span><b>${label}</b><small>${p.desc}</small></span><span class="resonance-status">${ready ? '释放' : (run.resonance || 0) + '%'}</span></button>${run.resonanceMsg ? `<div class="resonance-msg">${esc(run.resonanceMsg)}</div>` : ''}`;
}
function enemyCard() {
  const e = run.enemy; if (!e) return '';
  const pct = Math.max(0, e.hp / e.maxHp * 100);
  return `<div class="enemy-card ${run.lastResult && run.lastResult.dmg > 0 ? 'hit' : ''}">
    <div class="enemy-head"><span class="enemy-sprite">${emojiImg(e.icon,'top3d')}</span><div style="flex:1;min-width:0"><div class="enemy-name">${e.name}${e.enraged ? ' <span class="enraged">狂暴</span>' : ''}</div><div class="enemy-desc">${e.desc || ''}</div></div></div>
    <div class="hp-track enemy-hp"><i style="width:${pct}%"></i></div><div class="enemy-hp-text">${Math.max(0, e.hp)} / ${e.maxHp} HP</div><div class="intent">${intentText(e)}</div></div>`;
}
function renderFight() {
  const q = run.question; if (!q) { nextBattleQuestion(); return; }
  let footer;
  if (run.answered && run.lastResult) {
    const r = run.lastResult;
    const why = !r.ok && r.correct ? `<div class="bt-why" style="font-size:11px;color:var(--muted);margin-top:4px">${
      '正确答案：' + esc(r.correct) + ' · 错因：' + esc(r.reason) +
      (r.example ? '<br>例句：' + esc(r.example.en) + ' ' + esc(r.example.zh) : '')}</div>` : '';
    const eggTip = (r.ok && lastBattleEgg) ? `<span class="egg-drop">🥚 ${lastBattleEgg.shiny ? '✨ 闪光蛋！' : '词灵蛋 +1'}</span>` : '';
    footer = `<div class="bt-result ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? '✓ 命中' : '✗ 受创'}</b><span>${esc(r.text)}</span>${why}${r.enemyText ? `<small>${esc(r.enemyText)}</small>` : ''}</div>${eggTip}<button class="primary ${r.ok ? '' : 'bad'}" data-act="bt-next">继续</button>`;
  } else footer = `<button class="primary" data-act="bt-check">检查</button>`;
  screenEl.innerHTML = `<div class="overlay battle-overlay"><div class="overlay-top">
    <button class="back" data-act="bt-quit">← 撤退</button>
    <b style="font-size:13px">${run.endless ? '无尽词塔 第 ' + run.floor + ' 层' : (run.mode === 'review' ? '记忆回廊' : (run.chapter ? run.chapter.title : '远征')) + ' · 第 ' + (run.layer + 1) + ' 层'}</b>
    <span style="font-size:12px;color:var(--muted)">回合 ${run.turn + 1}</span></div>
    <div class="overlay-body battle-body">${hudBar()}${enemyCard()}${relicBar()}${schoolBar()}<div class="q-card">${questionBody(q)}</div>${skillRow()}${resonanceRow()}
      <div class="bt-log">${(run.log || []).slice(0, 3).map(x => `<div>${esc(x)}</div>`).join('')}</div></div>
    <div class="overlay-foot"><div>${footer}</div></div></div>`;
  if ((q.type === 'spell' || q.type === 'blank') && !run.answered) { const inp = document.getElementById('btSpell'); if (inp) inp.focus(); }
}
function renderMap() {
  const layers = run.map.map((nodes, li) => {
    const state = li < run.layer ? 'done' : li === run.layer ? 'current' : 'future';
    return `<div class="map-layer ${state}"><div class="map-layer-label">第 ${li + 1} 层${li === run.map.length - 1 ? ' · Boss' : ''}</div>
      <div class="map-node-row">${nodes.map((n, ni) => `<button class="map-node ${n.type} ${li !== run.layer ? 'off' : ''}" data-act="bt-node" data-i="${ni}" ${li !== run.layer ? 'disabled' : ''}><span class="map-node-ico">${emojiImg(n.icon,'top3d')}</span><b>${n.name}</b><small>${n.desc}</small>${li < run.layer ? '<span class="map-done">✓</span>' : ''}</button>`).join('')}</div></div>`;
  }).join('');
  screenEl.innerHTML = hubTop(run.mode === 'review' ? '记忆回廊' : (run.chapter ? run.chapter.title : '远征'), 'bt-abandon') +
    `${hudBar()}${relicBar()}${schoolBar()}<div class="map-wrap">${layers}</div>
    <div class="card exp-tip"><b>当前构筑</b><p class="sub" style="margin:6px 0 0">${run.relics.length} 件遗物 · 同流派 2 件激活，4 件质变 · 连续答对攒满词律后可释放一次共鸣。</p></div>
    </div></div>`;
}
function renderReward() {
  if (!run.rewardOptions || !run.rewardOptions.length) { finishNode(); return; }
  /* 热梗彩蛋：30% 概率把"选择 1 件遗物"换成一句网络梗（不影响奖励逻辑） */
  let lootTitle = '选择 1 件遗物';
  let lootHead  = '🎁';
  if (typeof window.pickMeme === 'function') {
    const m = window.pickMeme('loot', 0.3);
    if (m) { lootTitle = m; }
  }
  const cards = run.rewardOptions.map(id => {
    const r = RELICS.find(x => x.id === id); if (!r) return '';
    const school = schoolDef(r.school);
    return `<button class="reward-card r${r.rarity}" data-act="bt-relic" data-id="${id}"><div class="reward-ico">${emojiImg(r.icon,'top3d')}</div><div class="reward-name">${r.name}</div><div class="reward-rarity">${school ? school.icon + ' ' + school.name + ' · ' : ''}${['普通', '稀有', '史诗'][r.rarity - 1]}</div><div class="reward-desc">${r.desc}</div></button>`;
  }).join('');
  screenEl.innerHTML = hubTop('战利品 · 三选一', 'bt-skip', '← 放弃') +
    `<div class="reward-head"><div class="result-icon">${emojiImg(lootHead,'big3d')}</div><h1>${lootTitle}</h1><p class="sub">同流派达到 2 件激活套组，4 件进一步质变。遗物只在本局生效，但会永久记录进图鉴。</p></div>
    <div class="reward-cards">${cards}</div><div class="cta-row">
      <button class="cta ghost" data-act="bt-reward-reroll" ${run.rewardRerolled || run.coins < 8 ? 'disabled' : ''}>${run.rewardRerolled ? '已刷新本组' : '刷新这组（8💰）'}</button>
      <button class="cta ghost" data-act="bt-skip">放弃，换 12💰</button></div></div></div>`;
}
function renderShop() {
  const items = (run.shop || []).map((it, i) => `<div class="shop-item ${it.sold ? 'sold' : ''}"><div class="shop-ico">${emojiImg(it.icon,'top3d')}</div><div style="flex:1;min-width:0"><b>${it.name}</b><p class="sub" style="margin:2px 0 0">${it.desc}</p></div><button class="mini" data-act="bt-buy" data-i="${i}" ${it.sold || run.coins < it.price ? 'disabled' : ''}>${it.sold ? '已售出' : '💰' + it.price}</button></div>`).join('');
  const rerollCost = 8 + (run.shopReroll || 0) * 4;
  screenEl.innerHTML = hubTop('商店', 'bt-quit') + `${hudBar()}<p class="sub">本局金币：💰${run.coins}。商品每次进入商店随机，刷新会越来越贵。</p><div class="card">${items}</div>
    <div class="cta-row"><button class="cta ghost" data-act="bt-shop-reroll" ${run.coins < rerollCost ? 'disabled' : ''}>刷新商品（💰${rerollCost}）</button></div>
    ${battleMsg ? `<div class="tip" style="color:var(--red-d)">${battleMsg}</div>` : ''}<div class="overlay-foot"><div><button class="primary" data-act="bt-leave-shop">继续前进 →</button></div></div></div></div>`;
}
function renderRest() {
  const train = run.trainPick ? `<div class="card"><h2>选择强化的词灵</h2><div class="cta-row">${run.team.map(id => { const s = spiritDef(id); return s ? `<button class="cta ghost" data-act="bt-train" data-id="${id}">${emojiImg(s.icon,'top3d')} ${s.name} → 灵阶+1</button>` : ''; }).join('')}</div></div>` : '';
  screenEl.innerHTML = hubTop('篝火', 'bt-quit') + `${hudBar()}<div class="card rest-card"><div class="result-icon">🔥</div><h1>短暂的休整</h1><p class="sub">火焰噼啪作响。你可以恢复生命，也可以让一只词灵变得更强。</p>
    <div class="cta-row"><button class="cta" data-act="bt-rest-heal">休息：回复 35 生命</button></div><div class="cta-row" style="margin-top:8px"><button class="cta ghost" data-act="bt-rest-train" ${run.trainPick ? 'disabled' : ''}>修行：词灵灵阶 +1</button></div></div>${train}
    <div class="overlay-foot"><div><button class="primary" data-act="bt-leave-rest">离开篝火</button></div></div></div></div>`;
}
function renderEvent() {
  const ev = EVENTS.find(e => e.id === run.event) || EVENTS[0];
  screenEl.innerHTML = hubTop('事件', 'bt-quit') + `${hudBar()}<div class="card event-card"><div class="result-icon">${emojiImg(ev.icon,'top3d')}</div><h1>${ev.title}</h1><p class="sub" style="font-size:14px">${ev.text}</p><div class="cta-col">${ev.options.map((o, i) => `<button class="cta ghost" data-act="bt-event" data-i="${i}">${o.label}</button>`).join('')}</div></div></div></div>`;
}
function renderRunResult() {
  const r = run.result; if (!r) { overlay = 'expedition'; renderExpedition(); return; }
  const stars = r.won ? r.stars : 0;
  /* 热梗彩蛋：30% 概率把主标题换成一句网络梗（首胜/章节通关时） */
  let runHeadline;
  if (r.won && typeof window.pickMeme === 'function') {
    const m = window.pickMeme('firstWin', 0.3);
    if (m) runHeadline = m;
  }
  const spiritText = r.spiritGains.map(g => { const s = spiritDef(g.id); return `${s ? s.icon : ''} ${s ? s.name : g.id} +${g.xp} XP${g.to > g.from ? ' → Lv.' + g.to : ''}`; }).join(' · ');
  const rewards = [`<span class="reward">🌟 +${r.dust} 星尘</span>`, `<span class="reward">💰 +${r.coins}</span>`];
  if (r.resonances) rewards.push(`<span class="reward">✨ 共鸣 ×${r.resonances}</span>`);
  r.newlyTasks.forEach(t => rewards.push(`<span class="reward">任务 ${t.name}</span>`));
  r.newlyBadges.forEach(b => rewards.push(`<span class="reward">${emojiImg(b.icon,'top3d')} ${b.name}</span>`));
  const schools = run ? activeRelicSchools(run.relics).filter(s => s.count >= 2) : [];
  const schoolText = schools.length ? schools.map(s => `${emojiImg(s.icon,'top3d')}${s.name} ${s.count}/4`).join(' · ') : '本局未形成流派套组';
  const defaultHeadline = r.endless ? (r.won ? '登塔结束' : '止步第 ' + r.floor + ' 层') : r.review ? (r.won ? '记忆回廊完成！' : '记忆回廊中断') : (r.won ? '章节通关！' : '远征失败');
  screenEl.innerHTML = `<div class="overlay"><div class="overlay-top"><b style="font-size:13px">${r.endless ? '无尽词塔结算' : r.review ? '记忆回廊结算' : '远征结算'}</b><span></span></div>
    <div class="overlay-body"><div class="result"><div class="result-icon">${r.won ? '🎉' : '💪'}</div><h1>${runHeadline || defaultHeadline}</h1>
      ${stars ? `<div class="big-stars">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>` : ''}
      <div class="stat-grid"><div class="stat"><b>${r.correct}/${r.answered}</b><span>答对</span></div><div class="stat"><b>${r.answered ? Math.round(r.correct / r.answered * 100) : 0}%</b><span>正确率</span></div><div class="stat"><b>${r.endless ? r.floor : r.layers}</b><span>层数</span></div></div>
      ${r.firstClear ? `<div class="tip" style="color:var(--green-d);font-weight:800">🏁 新章节已解锁！回到章节选择继续推进。</div>` : ''}
      <div class="reward-row">${rewards.join('')}</div>
      ${(typeof window.LingoPets === 'object' && window.LingoPets.session() > 0) ? `<div class="egg-haul"><div class="egg-haul-txt"><b>🥚 本局收获 ${window.LingoPets.session()} 枚词灵蛋</b><small>去小窝孵出新的词灵伙伴</small></div><button class="cta gold" data-act="pet-nest">去孵化 →</button></div>` : ''}
      <div class="tip" style="text-align:left"><b>词灵成长</b><br>${spiritText}</div>
      <div class="tip" style="text-align:left"><b>遗物流派</b><br>${schoolText}</div>
      <div class="tip" style="text-align:left"><b>学习回报</b><br>本局造成 ${r.damage} 伤害、承受 ${r.taken} 伤害，释放 ${r.resonances || 0} 次词律共鸣；答过的词已写回间隔记忆系统，错词进入错词本。</div>
      ${lastBattleReport?`<div class="cta-row" style="margin-top:12px">
        <button class="cta" data-act="report-preview">📄 查看报告</button>
        <button class="cta ghost" data-act="report-download">⬇️ 下载 PDF</button>
        <button class="cta ghost" data-act="report-save">${(typeof window.LingoReport==='object'&&window.LingoReport.get(lastBattleReport.id))?'✓ 已保存':'💾 保存'}</button></div>`:''}
      <div class="cta-row"><button class="cta" data-act="bt-again">再来一次</button><button class="cta ghost" data-act="bt-return">${r.review || r.endless ? '返回游戏中心' : '返回章节'}</button></div>
      <p class="note">星尘可用于永久强化：游戏 → 星火营地。真实掌握率 ${realMastery()}%（${masteredCount()}/${learnedCount()} 词）。</p></div></div></div>`;
}
function renderDefeat() {
  screenEl.innerHTML = `<div class="overlay"><div class="overlay-top"><b style="font-size:13px">${run && run.quit ? '撤退' : '远征失败'}</b><span></span></div>
    <div class="overlay-body"><div class="result"><div class="result-icon">${run && run.quit ? '🚪' : '💀'}</div><h1>${run && run.quit ? '你撤退了' : run && run.mode === 'review' ? '记忆回廊中断' : '倒在了半路'}</h1>
      <p class="sub">${run && run.endless ? '到达第 ' + Math.max(1, run.floor - 1) + ' 层' : '已通过 ' + run.layer + ' 层'}。本局金币保留 50%，星尘按进度结算。</p>
      <div class="stat-grid"><div class="stat"><b>${run.stats.correct}/${run.stats.answered}</b><span>答对</span></div><div class="stat"><b>${run.stats.damage}</b><span>总伤害</span></div><div class="stat"><b>${run.relics.length}</b><span>遗物</span></div></div>
      <div class="cta-row"><button class="cta" data-act="bt-settle">结算并返回</button></div></div></div></div>`;
}
function renderBattle() {
  if (!run) { overlay = 'expedition'; renderExpedition(); return; }
  if (run.phase === 'map') renderMap();
  else if (run.phase === 'fight') renderFight();
  else if (run.phase === 'reward') renderReward();
  else if (run.phase === 'shop') renderShop();
  else if (run.phase === 'rest') renderRest();
  else if (run.phase === 'event') renderEvent();
  else if (run.phase === 'result') renderRunResult();
  else if (run.phase === 'defeat') renderDefeat();
  else renderMap();
}

/* ==========================================================================
   11. 事件分发
   ========================================================================== */
function handleBattleClick(a, el) {
  if (a === 'bt-close') { run = null; overlay = null; tab = 'games'; render(); return true; }
  if (a === 'bt-exp-back') { overlay = 'expedition'; render(); return true; }
  if (a === 'bt-chapter') { openChapter(el.dataset.id); return true; }
  if (a === 'bt-bank') { const b = el.dataset.bank; if (BANKS.some(x => x.id === b)) { bank = b; battleMsg = ''; render(); } return true; }
  if (a === 'bt-diff') { const t = Number(el.dataset.tier); if (t >= 1 && t <= chapterMaxTier(selectedChapter)) { selectedTier = t; render(); } return true; }
  if (a === 'bt-team-open') { openTeam('campaign'); return true; }
  if (a === 'bt-team-back') {
    if (pending && (pending.mode === 'endless' || pending.mode === 'review')) { overlay = null; tab = 'games'; run = null; }
    else overlay = selectedChapter ? 'chapter' : 'expedition';
    render(); return true;
  }
  if (a === 'bt-pick') {
    if (!pending) return true;
    const id = el.dataset.id, m = ensureMeta();
    if (!m.unlocked.includes(id)) { battleMsg = '该词灵尚未解锁'; render(); return true; }
    const i = pending.team.indexOf(id);
    if (i >= 0) pending.team.splice(i, 1);
    else if (pending.team.length < 3) pending.team.push(id);
    else battleMsg = '最多 3 只词灵';
    render(); return true;
  }
  if (a === 'bt-unlock') {
    const res = unlockSpirit(el.dataset.id); battleMsg = res.msg;
    if (res.ok && pending && pending.team.length < 3 && !pending.team.includes(el.dataset.id)) pending.team.push(el.dataset.id);
    render(); return true;
  }
  if (a === 'bt-start') {
    if (!pending || pending.team.length !== 3) return true;
    if (pending.mode === 'endless') startEndless(pending.team);
    else if (pending.mode === 'review') startReviewRun(pending.team);
    else startRun(pending.chapterId, pending.tier, pending.team);
    return true;
  }
  if (a === 'bt-camp-back') { overlay = null; tab = 'games'; render(); return true; }
  if (a === 'bt-camp-tab') { campTab = el.dataset.tab || 'upgrade'; battleMsg = ''; render(); return true; }
  if (a === 'bt-claim') { const res = claimQuest(el.dataset.id); battleMsg = res.msg; render(); return true; }
  if (a === 'bt-upgrade') { const res = buyUpgrade(el.dataset.id); battleMsg = res.msg; render(); return true; }
  if (a === 'bt-abandon') { if (run) { run.phase = 'defeat'; run.quit = true; render(); } return true; }
  if (a === 'bt-quit') { if (run && confirm('确定撤退？本局进度将丢失。')) { run.phase = 'defeat'; run.quit = true; render(); } return true; }
  if (a === 'bt-node') { enterNode(Number(el.dataset.i)); return true; }
  if (a === 'bt-opt' && run && !run.answered) { run.picked = el.dataset.v; render(); return true; }
  if (a === 'bt-token' && run && !run.answered) { run.tokenOrder.push(Number(el.dataset.i)); render(); return true; }
  if (a === 'bt-spell') return true;
  if (a === 'bt-speak') { if (run && run.question && run.question.word) speak(run.question.word.en); return true; }
  if (a === 'bt-check') { submitBattleAnswer(); return true; }
  if (a === 'bt-next') { battleNext(); return true; }
  if (a === 'bt-skill') { useSkill(Number(el.dataset.i)); return true; }
  if (a === 'bt-resonance') { useResonance(); return true; }
  if (a === 'bt-relic') { chooseRelic(el.dataset.id); return true; }
  if (a === 'bt-reward-reroll') { rerollReward(); return true; }
  if (a === 'bt-skip') { skipRelic(); return true; }
  if (a === 'bt-buy') { buyShopItem(Number(el.dataset.i)); return true; }
  if (a === 'bt-shop-reroll') { rerollShop(); return true; }
  if (a === 'bt-leave-shop') { finishNode(); return true; }
  if (a === 'bt-rest-heal') { chooseRest('heal'); return true; }
  if (a === 'bt-rest-train') { chooseRest('train'); return true; }
  if (a === 'bt-train') { trainSpirit(el.dataset.id); return true; }
  if (a === 'bt-leave-rest') { finishNode(); return true; }
  if (a === 'bt-event') { chooseEvent(Number(el.dataset.i)); return true; }
  if (a === 'bt-again') {
    const old = run; run = null;
    if (old && old.endless) openEndless();
    else if (old && old.mode === 'review') startReviewRun(old.team);
    else if (old && old.chapterId) startRun(old.chapterId, old.tier, old.team);
    return true;
  }
  if (a === 'bt-return') {
    const old = run; run = null;
    if (old && (old.mode === 'review' || old.endless)) { overlay = null; tab = 'games'; }
    else overlay = selectedChapter ? 'chapter' : 'expedition';
    render(); return true;
  }
  if (a === 'bt-settle') { endRun(false); return true; }
  return false;
}
function handleBattleInput(e) { if (run && e.target.dataset.act === 'bt-spell') run.typed = e.target.value; }
document.addEventListener('keydown', e => {
  if (overlay !== 'battle' || !run || run.phase !== 'fight') return;
  if (!run.answered && run.question && run.question.options && /^[1-4]$/.test(e.key)) {
    const idx = Number(e.key) - 1;
    if (run.question.options[idx] !== undefined) { run.picked = run.question.options[idx]; render(); e.preventDefault(); }
    return;
  }
  if (e.key !== 'Enter') return;
  if (run.answered) battleNext(); else submitBattleAnswer();
});

/* ==========================================================================
   12. 测试接口
   ========================================================================== */
window.__currentBattleReport = function(){ return lastBattleReport; };
window.__BATTLE_TEST__ = {
  version: '5.0', openExpedition, openChapter, openTeam, openCamp, openEndless, openReviewTeam,
  startChapter: (cid, tier, team) => startRun(cid, tier || chapterMaxTier(cid), team),
  startRun: (a, b, c) => typeof a === 'number' ? startRun(COURSE[a].id, 1, null) : startRun(a, b, c),
  startEndless, startReviewRun,
  state: () => { if (!run) return null; const s = JSON.parse(JSON.stringify(run)); s.layers = s.map || []; return s; },
  meta: () => JSON.parse(JSON.stringify(ensureMeta())),
  ui: () => ({ overlay, selectedChapter, selectedTier, pending: pending ? JSON.parse(JSON.stringify(pending)) : null }),
  answer: ok => submitBattleAnswer(ok), next: battleNext,
  enterNode, chooseRelic, skipRelic, useSkill, useResonance, buyShopItem, rerollShop, rerollReward, chooseRest, trainSpirit, chooseEvent,
  claimQuest, quests: () => QUESTS.map(q => questState(q, ensureMeta())).map(s => ({ id: s.q.id, name: s.q.name, value: s.value, target: s.target, done: s.done, claimed: s.claimed, reward: s.reward })),
  leaveShop: finishNode, finishNode,
  quit: () => { run = null; overlay = 'expedition'; render(); },
  formula: { comboMult, masteryCoeff, enemyStats, baseDamage, TUNE, DIFFS },
  battleLogLine,
  chapterList: () => COURSE.map(u => ({ id: u.id, title: u.title, bank: u.bank, unlocked: chapterUnlocked(u.id), tier: chapterMaxTier(u.id), stars: chapterStars(u.id) })),
  chapterUnlocked, chapterMaxTier, chapterStars, clearedChapters,
  grantSpiritXp, unlockSpirit, addStardust, buyUpgrade, acquireRelic, settle: endRun,
  relicSchools: () => RELIC_SCHOOLS.map(s => ({ ...s })), activeRelicSchools,
  resonanceProfile, spiritSkillCost,
  chargeResonance: () => { if (run && run.phase === 'fight') { run.resonance = RESONANCE_MAX; render(); } },
  saveRun: () => { captureActiveRun(); save(); },
  resume: resumeActiveRun,
  discard: discardActiveRun,
  activeRun: () => ensureMeta().activeRun ? JSON.parse(JSON.stringify(ensureMeta().activeRun)) : null,
  addRelic: id => { if (run) { recalcMods(); return acquireRelic(id); } return false; },
  jumpToLayer: n => { if (run) { run.layer = Math.max(0, Math.min(run.map.length - 1, n)); run.phase = 'map'; run.node = null; run.enemy = null; render(); } },
  jumpToBoss: () => { if (run) { run.layer = run.map.length - 1; run.phase = 'map'; run.node = null; run.enemy = null; render(); } },
  heal: () => { if (run) { run.hp = run.maxHp; render(); } },
  grantCoins: n => { if (run) { run.coins += n; render(); } },
  render: () => render()
};
