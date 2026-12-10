(()=> {
'use strict';
const $=s=>document.querySelector(s);
const tg=window.Telegram&&window.Telegram.WebApp?window.Telegram.WebApp:null;
const initData=()=>tg?.initData||'';
const API='/api/progress';
const DAILY=[
 {text:'Отправь AI один полезный вопрос и попробуй применить ответ.',reward:30},
 {text:'Разбей одну большую задачу на три маленьких шага.',reward:30},
 {text:'Удели 10 минут навыку, который хочешь развить.',reward:30},
 {text:'Запиши одну идею для проекта или творчества.',reward:30},
 {text:'Наведи порядок в одной небольшой рабочей зоне.',reward:30},
 {text:'Помоги кому-нибудь или сделай доброе дело.',reward:30},
 {text:'Сделай короткую паузу и вернись к важному делу.',reward:30}
];
const REWARDS=[
 {level:1,icon:'✦',title:'Старт VORTEX',description:'Базовый доступ и личный профиль.'},
 {level:2,icon:'⌁',title:'Новый ранг',description:'Открывается ранг «Исследователь».'},
 {level:3,icon:'⚡',title:'Больше запросов',description:'Лимит AI повышается до 40 запросов в минуту.'},
 {level:5,icon:'◈',title:'Продвинутый ранг',description:'Открывается ранг «Создатель» и 60 запросов в минуту.'},
 {level:7,icon:'✧',title:'Экспертный доступ',description:'Лимит AI повышается до 80 запросов в минуту.'},
 {level:10,icon:'◆',title:'Ранг VORTEX Elite',description:'Особый титул и лимит до 110 запросов в минуту.'},
 {level:15,icon:'♛',title:'Легенда VORTEX',description:'Лимит до 120 AI-запросов в минуту.'},
 {level:20,icon:'∞',title:'Мастер системы',description:'Высший стандартный ранг VORTEX.'}
];
const EVENT_LABELS=[
 ['ai_message','Ответ AI',8,'До 5 раз в день'],
 ['translate','Успешный перевод',12,'До 3 раз в день'],
 ['task_done','Выполненная задача',15,'До 5 раз в день'],
 ['daily_quest','Ежедневное задание',30,'1 раз в день'],
 ['habit_done','Отмеченная привычка',10,'До 5 раз в день'],
 ['journal_entry','Заметка в дневнике',8,'1 раз в день'],
 ['focus_session','Завершённая фокус-сессия',20,'До 2 раз в день'],
 ['quiz_correct','Верный ответ в Academy',10,'До 5 раз в день'],
 ['project_created','Новый проект',12,'До 2 раз в день']
];
let state=null,loading=false,pendingAward=false,refreshPromise=null,toastTimer=null;
function dateKey(){const d=new Date();return [d.getUTCFullYear(),String(d.getUTCMonth()+1).padStart(2,'0'),String(d.getUTCDate()).padStart(2,'0')].join('-')}
function dailyQuest(){let hash=0;const key=dateKey();for(let i=0;i<key.length;i++)hash=(hash*31+key.charCodeAt(i))>>>0;return DAILY[hash%DAILY.length]}
function levelTitle(level){if(level>=20)return 'Мастер системы';if(level>=15)return 'Легенда VORTEX';if(level>=10)return 'VORTEX Elite';if(level>=7)return 'Эксперт';if(level>=5)return 'Создатель';if(level>=3)return 'Исследователь';if(level>=2)return 'Новичок+';return 'Новичок'}
function showToast(title,subtitle,icon='✦'){
 let el=$('#levelsToast');if(!el){el=document.createElement('div');el.id='levelsToast';el.className='levels-toast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.innerHTML='<span class="levels-toast-icon"></span><span><b></b><small></small></span>';document.body.append(el)}
 el.querySelector('.levels-toast-icon').textContent=icon;el.querySelector('b').textContent=title;el.querySelector('small').textContent=subtitle;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3600);
}
function makeReward(item){
 const card=document.createElement('article');card.className='levels-reward '+(state?.owner||Number(state?.level||1)>=item.level?'unlocked':'locked');
 const icon=document.createElement('span');icon.className='levels-reward-icon';icon.textContent=item.icon;
 const copy=document.createElement('span');const title=document.createElement('b');title.textContent='Ур. '+item.level+' · '+item.title;const desc=document.createElement('small');desc.textContent=item.description;copy.append(title,desc);card.append(icon,copy);return card;
}
function render(){
 if(!state)return;
 const owner=!!state.owner,level=Number(state.level||1),xp=Number(state.xp||0),into=Number(state.xpIntoLevel||0),next=Number(state.xpToNext||100),pct=Number(state.progressPercent||0);
 const levelEl=$('#levelsLevel'),rank=$('#levelsRank'),total=$('#levelsTotalXP'),fill=$('#levelsProgressFill'),label=$('#levelsProgressText'),today=$('#levelsTodayXP'),streak=$('#levelsStreak'),limit=$('#levelsLimit'),ownerTag=$('#levelsOwnerTag');
 if(levelEl)levelEl.textContent=owner?'∞':String(level);
 if(rank)rank.textContent=owner?'Владелец VORTEX':levelTitle(level);
 if(total)total.textContent=owner?'Без ограничений':xp.toLocaleString('ru-RU')+' XP';
 if(fill)fill.style.width=(owner?100:pct)+'%';
 if(label)label.textContent=owner?'Все уровни и награды доступны':into+' / '+next+' XP до следующего уровня';
 if(today)today.textContent=owner?'∞':String(state.todayXP||0);
 if(streak)streak.textContent=owner?'∞':String(state.streak||0);
 if(limit)limit.textContent=owner?'∞':String(state.rateLimit||20);
 if(ownerTag)ownerTag.hidden=!owner;
 const rewards=$('#levelsRewards');if(rewards){rewards.replaceChildren();REWARDS.forEach(item=>rewards.append(makeReward(item)))}
 const quests=$('#levelsQuestList');if(quests){quests.replaceChildren();EVENT_LABELS.forEach(([key,name,amount,cap])=>{const row=document.createElement('div');row.className='levels-quest';const copy=document.createElement('span');const title=document.createElement('b');title.textContent=name;const sub=document.createElement('small');sub.textContent=cap;copy.append(title,sub);const reward=document.createElement('strong');reward.textContent='+'+amount+' XP';row.append(copy,reward);quests.append(row)})}
 const sidebar=$('#levelsSidebarValue');if(sidebar)sidebar.textContent=owner?'∞':('Ур. '+level);
 const chip=$('#levelsSidebarChip');if(chip)chip.hidden=false;
 renderDaily();
}
function renderDaily(){
 const text=$('#dailyQuestText'),button=$('#dailyQuestComplete');if(!text||!button)return;
 const quest=dailyQuest(),done=!!state?.dailyQuestDone,owner=!!state?.owner;
 text.textContent=quest.text;
 const reward=$('#dailyQuestReward');if(reward)reward.textContent=owner?'✧ Без ограничений':'✧ +'+quest.reward+' XP';
 const progress=$('#dailyQuestProgress');if(progress)progress.textContent=done?'Задание выполнено — награда получена': 'Можно выполнить в своём темпе';
 const level=$('#questLevel');if(level)level.textContent=owner?'∞':String(state?.level||1);
 const xp=$('#questXp');if(xp)xp.textContent=owner?'Владелец VORTEX':(Number(state?.xp||0)+' XP · '+Number(state?.xpIntoLevel||0)+'/'+Number(state?.xpToNext||100)+' до следующего уровня');
 button.disabled=done||loading||pendingAward||owner;button.classList.toggle('completed',done||owner);
 button.innerHTML=owner?'♛ Владелец':done?'✓ Выполнено':'Я сделал(а) это <span>↗</span>';
}
async function refresh(silent=false){
 if(loading)return refreshPromise;
 loading=true;
 refreshPromise=(async()=>{
  try{
   const response=await fetch(API,{headers:{'X-Telegram-Init-Data':initData()},cache:'no-store'});
   const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Не удалось загрузить прогресс');
   state=data;
  }catch(error){if(!silent)showToast('Прогресс недоступен',error.message,'!')}
  finally{loading=false;refreshPromise=null;if(state)render()}
 })();
 return refreshPromise;
}
async function award(event){
 if(!state)await refresh(true);
 if(!state||state.owner||pendingAward)return;
 pendingAward=true;renderDaily();
 try{
  const response=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','X-Telegram-Init-Data':initData()},body:JSON.stringify({event})});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Не удалось начислить XP');
  const previous=Number(state.level||1);state=data;
  if(data.rewarded){if(data.level>previous)showToast('Новый уровень: '+data.level+'!','Открыто новое звание и награды.','♛');else showToast('+'+data.awarded+' XP','Опыт начислен за действие.','✦')}
  render();
 }catch(error){console.warn('[VORTEX LEVELS]',error.message)}
 finally{pendingAward=false;renderDaily()}
}
const initialQuestButton=$('#dailyQuestComplete');if(initialQuestButton)initialQuestButton.disabled=true;
window.VortexLevels={refresh,award,render};
document.addEventListener('click',event=>{
 const nav=event.target.closest('[data-view="levels"]');if(nav){setTimeout(()=>refresh(true),0)}
 const quest=event.target.closest('#dailyQuestComplete');if(!quest)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(state?.dailyQuestDone||state?.owner||loading)return;
 award('daily_quest');
},true);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>refresh(true),{once:true});else refresh(true);
})();
