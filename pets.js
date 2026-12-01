/* Lingo 词灵小窝 · 收集 / 孵化 / 装扮
   零依赖，localStorage 持久化。答对题目掉落词灵蛋，孵化成可改名、可换装的词灵。
   只做本地数据层，界面渲染在 app.js 的 renderPets()。 */
(function(){
'use strict';
var KEY='lingo.pets';
var VERSION=1;

/* 12 只词灵：低龄友好、可爱向，作为「看得见的收集物」替代抽象 XP 数字 */
var TYPES=[
  {id:'bunny',   name:'棉花兔',   icon:'🐰', rarity:1, bg:'#ffe4ec', trait:'笑起来有酒窝'},
  {id:'kitty',   name:'奶糖猫',   icon:'🐱', rarity:1, bg:'#fff0d6', trait:'最爱撒娇'},
  {id:'puppy',   name:'布丁狗',   icon:'🐶', rarity:1, bg:'#ffeccc', trait:'尾巴摇不停'},
  {id:'chick',   name:'啾啾鸡',   icon:'🐤', rarity:1, bg:'#fff6c4', trait:'元气满满'},
  {id:'frog',    name:'抹茶蛙',   icon:'🐸', rarity:2, bg:'#e0f3d6', trait:'安静陪着你'},
  {id:'fox',     name:'蜜桃狐',   icon:'🦊', rarity:2, bg:'#ffe0cf', trait:'机灵小鬼'},
  {id:'panda',   name:'团子熊',   icon:'🐼', rarity:2, bg:'#e8edf3', trait:'慢吞吞很可爱'},
  {id:'koala',   name:'云朵考拉', icon:'🐨', rarity:2, bg:'#e4ebf5', trait:'喜欢抱抱'},
  {id:'penguin', name:'企鹅布布', icon:'🐧', rarity:2, bg:'#dcf0f7', trait:'走路一摇一摆'},
  {id:'unicorn', name:'彩虹独角兽',icon:'🦄', rarity:3, bg:'#f3e0ff', trait:'闪亮亮的小梦想'},
  {id:'dragon',  name:'星梦小龙', icon:'🐉', rarity:3, bg:'#ffe1ee', trait:'会喷小星星'},
  {id:'owl',     name:'智慧鸮鸮', icon:'🦉', rarity:3, bg:'#efe4d2', trait:'什么都知道'}
];
/* 每只宠物配 3D 盲盒手办图（pets3d/<id>.webp），egg 为闪光蛋形象 */
var IMG_BASE='pets3d/';
/* 5 套装扮：孩子能「打扮」自己的词灵，这是蛋仔/装扮类游戏的核心吸引力 */
var SKINS=[
  {id:'plain', name:'原味',   deco:'',   ring:'#ffffff'},
  {id:'sakura',name:'樱花',   deco:'🌸', ring:'#ff9fbe'},
  {id:'star',  name:'星空',   deco:'✨', ring:'#7c9dff'},
  {id:'gold',  name:'王冠',   deco:'👑', ring:'#ffc800'},
  {id:'candy', name:'糖果',   deco:'🍬', ring:'#ff8fc8'}
];
var RARITY={
  1:{name:'普通', stars:'★☆☆', color:'#8b9399'},
  2:{name:'稀有', stars:'★★☆', color:'#1cb0f6'},
  3:{name:'史诗', stars:'★★★', color:'#a560e8'}
};

function uid(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function fresh(){
  return {v:VERSION,eggs:[],pets:[],codex:{},partner:null,total:0,drops:0,session:0};
}
var db;
try{
  var raw=localStorage.getItem(KEY);
  var parsed=raw?JSON.parse(raw):null;
  db=(parsed&&parsed.v===VERSION&&Array.isArray(parsed.eggs)&&Array.isArray(parsed.pets))?parsed:fresh();
  if(typeof db.session!=='number')db.session=0;
}catch(e){db=fresh();}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}}

function   typeOf(id){for(var i=0;i<TYPES.length;i++)if(TYPES[i].id===id)return TYPES[i];return TYPES[0];}
  function imgOf(id){return IMG_BASE+id+'.webp';}
  function eggImg(){return IMG_BASE+'egg.webp';}
  function skinOf(id){for(var i=0;i<SKINS.length;i++)if(SKINS[i].id===id)return SKINS[i];return SKINS[0];}
function pickRarity(shiny){
  var r=Math.random();
  if(shiny)return r<0.5?2:3;
  return r<0.70?1:(r<0.95?2:3);
}
function pickType(rarity){
  var pool=TYPES.filter(function(t){return t.rarity===rarity;});
  if(!pool.length)pool=TYPES.filter(function(t){return t.rarity===1;});
  return pool[Math.floor(Math.random()*pool.length)];
}

/* 答对一题必掉 1 枚蛋；连对 3 题以上有 35% 概率变闪光蛋（孵化必出稀有以上） */
function drop(ok,combo,source){
  if(!ok)return null;
  var shiny=(typeof combo==='number'&&combo>=3&&Math.random()<0.35);
  var egg={id:uid('e'),shiny:!!shiny,ts:Date.now(),from:source||'study'};
  db.eggs.unshift(egg);
  db.drops++;db.session++;
  if(db.eggs.length>60)db.eggs.length=60;
  persist();
  return egg;
}
/* 孵化：消耗一枚蛋，生成一只词灵；可自定义名字 */
function hatch(eggId,name){
  var idx=-1;
  for(var i=0;i<db.eggs.length;i++)if(db.eggs[i].id===eggId){idx=i;break;}
  if(idx<0)return null;
  var egg=db.eggs[idx];
  var t=pickType(pickRarity(!!egg.shiny));
  var clean=String(name||'').trim().slice(0,8)||t.name;
  var pet={id:uid('p'),type:t.id,name:clean,skin:'plain',ts:Date.now(),from:egg.from,shiny:!!egg.shiny};
  db.eggs.splice(idx,1);
  db.pets.unshift(pet);
  db.codex[t.id]=(db.codex[t.id]||0)+1;
  if(!db.partner)db.partner=pet.id;
  db.total++;
  persist();
  return pet;
}
function findPet(id){for(var i=0;i<db.pets.length;i++)if(db.pets[i].id===id)return db.pets[i];return null;}
function rename(id,name){
  var p=findPet(id);if(!p)return null;
  var v=String(name||'').trim().slice(0,8);
  if(v)p.name=v;
  persist();return p;
}
function setSkin(id,skinId){
  var p=findPet(id);if(!p)return null;
  p.skin=skinOf(skinId).id;persist();return p;
}
function setPartner(id){
  var p=findPet(id);if(!p)return false;
  db.partner=p.id;persist();return true;
}
function partner(){
  var p=findPet(db.partner);
  if(p)return p;
  return db.pets.length?db.pets[0]:null;
}
function clearSession(){db.session=0;persist();}
function reset(){db=fresh();persist();}

window.LingoPets={
  types:TYPES, skins:SKINS, rarity:RARITY,
  drop:drop, hatch:hatch, rename:rename, setSkin:setSkin, setPartner:setPartner,
  partner:partner, clearSession:clearSession, reset:reset,
  eggs:function(){return db.eggs.slice();},
  pets:function(){return db.pets.slice();},
  codex:function(){return Object.assign({},db.codex);},
  eggCount:function(){return db.eggs.length;},
  petCount:function(){return db.pets.length;},
  total:function(){return db.total;},
  drops:function(){return db.drops;},
  session:function(){return db.session;},
  typeOf:typeOf, skinOf:skinOf, imgOf:imgOf, eggImg:eggImg,
  find:function(id){return findPet(id);},
  _db:function(){return JSON.parse(JSON.stringify(db));}
};
})();
