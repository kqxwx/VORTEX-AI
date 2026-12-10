(()=> {
'use strict';
const $=s=>document.querySelector(s);
const tg=window.Telegram&&window.Telegram.WebApp?window.Telegram.WebApp:null;
const initData=()=>tg?.initData||'';
const API='/api/progress';
const DAILY=[
 {text:'Задай AI вопрос по делу и дождись ответа.',event:'ai_message',view:'assistant'},
 {text:'Переведи небольшой текст на другой язык.',event:'translate',view:'translate'},
 {text:'Добавь задачу в планировщик и отметь её выполненной.',event:'task_done',view:'planner'},
 {text:'Заверши фокус-сессию и удели время важному делу.',event:'focus_session',view:'planner'},
 {text:'Ответь правильно хотя бы на один вопрос в Academy.',event:'quiz_correct',view:'study'},
 {text:'Сохрани полезную мысль в личном дневнике.',event:'journal_entry',view:'studio'},
 {text:'Создай проект для своей идеи.',event:'project_created',view:'projects'}
];
const REWARDS=[
 {level:1,icon:'✦',title:'Старт VORTEX',description:'Открыт личный профиль и все основные разделы.'},
 {level:2,icon:'⌁',title:'Познающий',description:'Первое новое звание. Ты начинаешь свой путь в VORTEX.'},
 {level:3,icon:'⚡',title:'Больше свободы',description:'Можно отправлять больше сообщений подряд без ожидания.'},
 {level:5,icon:'◈',title:'Создатель',description:'Новое звание и ещё больше свободы в общении с AI.'},
 {level:7,icon:'✧',title:'Эксперт',description:'Продвинутый ранг для активных пользователей.'},
 {level:10,icon:'◆',title:'VORTEX Elite',description:'Особый статус и расширенные возможности аккаунта.'},
 {level:15,icon:'♛',title:'Легенда VORTEX',description:'Высокий ранг для самых активных участников.'},
 {level:20,icon:'∞',title:'Мастер системы',description:'Высшее стандартное звание VORTEX.'}
];
const MISSIONS=[
 {event:'ai_message',title:'Поговори с AI',description:'Задай ассистенту вопрос и получи ответ.',xp:8,cap:5,view:'assistant'},
 {event:'translate',title:'Переведи текст',description:'Вставь фразу или текст и получи перевод.',xp:12,cap:3,view:'translate'},
 {event:'task_done',title:'Закрой задачу',description:'Добавь дело в планировщик и отметь его выполненным.',xp:15,cap:5,view:'planner'},
 {event:'habit_done',title:'Отметь привычку',description:'Добавь полезную привычку и отметь выполнение.',xp:10,cap:5,view:'studio'},
 {event:'journal_entry',title:'Запиши мысль',description:'Сохрани заметку или идею в личном дневнике.',xp:8,cap:1,view:'studio'},
 {event:'focus_session',title:'Сфокусируйся',description:'Заверши фокус-сессию в планировщике.',xp:20,cap:2,view:'planner'},
 {event:'quiz_correct',title:'Проверь знания',description:'Ответь правильно на вопрос в Academy.',xp:10,cap:5,view:'study'},
 {event:'project_created',title:'Создай проект',description:'Добавь новый проект для своей идеи.',xp:12,cap:2,view:'projects'}
];
let state=null,loading=false,pendingAward=false,refreshPromise=null,toastTimer=null;
function dateKey(){const d=new Date();return [d.getUTCFullYear(),String(d.getUTCMonth()+1).padStart(2,'0'),String(d.getUTCDate()).padStart(2,'0')].join('-')}
function dailyQuest(){let hash=0;const key=dateKey();for(let i=0;i<key.length;i++)hash=(hash*31+key.charCodeAt(i))>>>0;return DAILY[hash%DAILY.length]}
function levelTitle(level){if(level>=20)return 'Мастер системы';if(level>=15)return 'Легенда VORTEX';if(level>=10)return 'VORTEX Elite';if(level>=7)return 'Эксперт';if(level>=5)return 'Создатель';if(level>=3)return 'Исследователь';if(level>=2)return 'Познающий';return 'Новичок'}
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
 if(limit)limit.textContent=owner?'Без лимитов':level>=10?'Максимум':level>=5?'Расширенный':level>=3?'Улучшенный':'Базовый';
 if(ownerTag)ownerTag.hidden=!owner;
 const rewards=$('#levelsRewards');if(rewards){rewards.replaceChildren();REWARDS.forEach(item=>rewards.append(makeReward(item)))}
 const quests=$('#levelsQuestList');if(quests){quests.replaceChildren();MISSIONS.forEach(item=>{const count=Math.max(0,Number(state.dailyActions?.[item.event])||0),done=count>=item.cap;const card=document.createElement('article');card.className='levels-quest'+(done?' is-complete':'');const copy=document.createElement('div');copy.className='levels-quest-copy';const title=document.createElement('b');title.textContent=item.title;const sub=document.createElement('small');sub.textContent=item.description;const meta=document.createElement('span');meta.className='levels-quest-meta';meta.textContent='Сегодня: '+count+' из '+item.cap+' · +'+item.xp+' XP за выполнение';const track=document.createElement('span');track.className='levels-quest-track';const fill=document.createElement('i');fill.style.width=Math.min(100,count/item.cap*100)+'%';track.append(fill);copy.append(title,sub,meta,track);const action=document.createElement('button');action.type='button';action.className='levels-quest-action';action.dataset.missionView=item.view;action.textContent=done?'Выполнено':'Перейти';action.disabled=done;card.append(copy,action);quests.append(card)})}
 const sidebar=$('#levelsSidebarValue');if(sidebar)sidebar.textContent=owner?'∞':('Ур. '+level);
 const chip=$('#levelsSidebarChip');if(chip)chip.hidden=false;
 renderDaily();
}
function renderDaily(){
 const text=$('#dailyQuestText'),button=$('#dailyQuestComplete');if(!text||!button)return;
 const quest=dailyQuest(),done=Number(state?.dailyActions?.[quest.event]||0)>0,owner=!!state?.owner;
 text.textContent=quest.text;
 const reward=$('#dailyQuestReward');if(reward)reward.textContent=owner?'✧ Прогресс владельца':done?'✓ Задание выполнено':'✧ Опыт начислится автоматически';
 const progress=$('#dailyQuestProgress');if(progress)progress.textContent=done?'Отлично! Задание выполнено':'Выполни действие в приложении';
 const level=$('#questLevel');if(level)level.textContent=owner?'∞':String(state?.level||1);
 const xp=$('#questXp');if(xp)xp.textContent=owner?'Владелец VORTEX':(Number(state?.xp||0)+' XP · '+Number(state?.xpIntoLevel||0)+'/'+Number(state?.xpToNext||100)+' до следующего уровня');
 button.disabled=done||loading;button.classList.toggle('completed',done);
 button.innerHTML=done?'✓ Выполнено':'Перейти к заданию <span>↗</span>';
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
 if(!state||pendingAward)return;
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
 const mission=event.target.closest('[data-mission-view]');if(mission){event.preventDefault();document.querySelector('[data-view="'+mission.dataset.missionView+'"]')?.click();return}
 const quest=event.target.closest('#dailyQuestComplete');if(!quest)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(state?.dailyActions?.[dailyQuest().event]||loading)return;
 document.querySelector('[data-view="'+dailyQuest().view+'"]')?.click();
},true);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>refresh(true),{once:true});else refresh(true);
})();
