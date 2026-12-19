(()=>{
'use strict';
const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const on=(selector,event,handler)=>{const element=$(selector);if(element)element.addEventListener(event,handler);else console.warn('[VORTEX] Не найден элемент для обработчика:',selector)};
const tg=window.Telegram&&window.Telegram.WebApp?window.Telegram.WebApp:null;
let vortexInputFocused=false;
const syncAppViewport=()=>{
 const viewportHeight=window.visualViewport?.height||window.innerHeight;
 document.documentElement.style.setProperty('--vortex-viewport-height',Math.round(viewportHeight)+'px');
 const viewportShrunk=!!(window.visualViewport&&window.innerHeight-window.visualViewport.height>100);
 document.documentElement.classList.toggle('vortex-keyboard-open',vortexInputFocused||viewportShrunk);
};
syncAppViewport();
window.addEventListener('resize',syncAppViewport,{passive:true});
window.visualViewport?.addEventListener('resize',syncAppViewport,{passive:true});
window.visualViewport?.addEventListener('scroll',syncAppViewport,{passive:true});
document.addEventListener('focusin',event=>{if(event.target.matches('input,textarea,[contenteditable="true"]')){vortexInputFocused=true;setTimeout(syncAppViewport,80)}});
document.addEventListener('focusout',()=>{vortexInputFocused=false;setTimeout(syncAppViewport,180)});
const API={chat:'/api/chat',health:'/api/health',analytics:'/api/analytics/open',admin:'/api/admin/stats',adminControl:'/api/admin/control',adminMaintenance:'/api/admin/maintenance',adminBroadcast:'/api/admin/broadcast',adminMenu:'/api/admin/menu-button'};
const KEYS={appearance:'vortex-appearance',name:'vortex-name',bio:'vortex-profile-bio',status:'vortex-profile-status',goal:'vortex-profile-goal',model:'vortex-model',prefs:'vortex-ai-prefs',history:'vortex-conversations',tasks:'vortex-tasks',projects:'vortex-projects',layout:'vortex-dashboard',save:'vortex-save-history'};
const defaults={language:'Автоматически',style:'Естественный и дружелюбный',detail:'Сбалансированно',instructions:'',temperature:0.7,saveHistory:true};
const cardDefaults=[{id:'hero',label:'Главный баннер',hidden:false},{id:'assistant',label:'AI-ассистент',hidden:false},{id:'study',label:'Обучение',hidden:false},{id:'planner',label:'Планировщик',hidden:false},{id:'translate',label:'Переводчик',hidden:false},{id:'secretary',label:'AI-секретарь',hidden:false},{id:'play',label:'Перезагрузка',hidden:false},{id:'tasks',label:'Задачи на сегодня',hidden:false},{id:'projects',label:'Проекты',hidden:false}];
const modelDefault='gemini:gemini-3.5-flash-lite';
function read(key,fallback){try{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)}catch{return fallback}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch(error){toast('Не удалось сохранить данные на устройстве');return false}}
function getText(key,fallback){try{return localStorage.getItem(key)||fallback}catch{return fallback}}
function setText(key,value){try{localStorage.setItem(key,value)}catch{}}
function remove(key){try{localStorage.removeItem(key)}catch{}}
const appearanceDefaults={theme:'galaxy',snow:false,snowStyle:'flakes',snowCount:34,snowSpeed:1.15,snowSize:1,device:'auto',font:'normal',reduceMotion:false,accentColor:'',ambientGlow:false};
const savedAppearance=read(KEYS.appearance,{});
let appearance={...appearanceDefaults,...(savedAppearance&&typeof savedAppearance==='object'?savedAppearance:{})};
// Set Galaxy Ice as the first-run appearance without overriding existing user choices.
if(!read('vortex-release-visual-v1',false)){
 appearance.theme='galaxy';appearance.snow=false;appearance.snowCount=24;appearance.snowSpeed=1;appearance.snowSize=1;appearance.accentColor='';appearance.ambientGlow=false;
 write(KEYS.appearance,appearance);write('vortex-release-visual-v1',true);
}
if(!['galaxy','aurora','winter','midnight','light','classic'].includes(appearance.theme))appearance.theme='winter';
if(!['auto','compact','comfortable'].includes(appearance.device))appearance.device='auto';
if(!['small','normal','large'].includes(appearance.font))appearance.font='normal';
appearance.snow=!!appearance.snow;if(appearance.theme==='classic')appearance.snow=false;appearance.reduceMotion=!!appearance.reduceMotion;appearance.ambientGlow=appearance.ambientGlow!==false;appearance.accentColor=/^#[0-9a-f]{6}$/i.test(appearance.accentColor||'')?appearance.accentColor:'';appearance.snowCount=Math.max(8,Math.min(140,Number(appearance.snowCount)||48));appearance.snowSpeed=Math.max(.5,Math.min(3,Number(appearance.snowSpeed)||1.4));appearance.snowSize=Math.max(.5,Math.min(2,Number(appearance.snowSize)||1));if(appearance.snowSize>1.5)appearance.snowSize=Number((appearance.snowSize/2).toFixed(2));appearance.snowStyle='flakes';
function buildSnowfall(){
 const layer=$('#snowfall');if(!layer)return;layer.replaceChildren();if(!appearance.snow||appearance.theme==='classic'){layer.hidden=true;layer.setAttribute('aria-hidden','true');return}layer.hidden=false;layer.setAttribute('aria-hidden','false');
 const count=Math.max(8,Math.min(140,Number(appearance.snowCount)||48));
 const speed=Math.max(.5,Math.min(3,Number(appearance.snowSpeed)||1.4));
 const size=Math.max(.5,Math.min(2,Number(appearance.snowSize)||1));
 const symbols=['❄','❅','❆','❄','❅'];
 for(let i=0;i<count;i++){
  const flake=document.createElement('span');flake.className='snowflake';flake.textContent=symbols[i%symbols.length];
  flake.style.setProperty('--flake-left',(Math.random()*100).toFixed(2)+'%');
  flake.style.setProperty('--flake-duration',((16+Math.random()*18)/speed).toFixed(2)+'s');
  flake.style.setProperty('--flake-delay',(-Math.random()*30).toFixed(2)+'s');
  flake.style.setProperty('--flake-size',((9+Math.random()*9)*size).toFixed(1)+'px');
  flake.style.setProperty('--flake-drift',((Math.random()-.5)*100).toFixed(1)+'px');
  flake.style.setProperty('--flake-opacity',(0.55+Math.random()*.4).toFixed(2));
  layer.append(flake);
 }
}
function applyAppearance(){
 document.body.dataset.theme=appearance.theme;
 if(appearance.accentColor){document.body.style.setProperty('--purple',appearance.accentColor);document.body.style.setProperty('--purple-2','color-mix(in srgb, '+appearance.accentColor+' 72%, #161326)')}else{document.body.style.removeProperty('--purple');document.body.style.removeProperty('--purple-2')}
 document.body.classList.toggle('no-ambient',!appearance.ambientGlow);
 document.body.dataset.snowStyle=appearance.snowStyle||'flakes';
 document.body.dataset.device=appearance.device;
 document.body.dataset.font=appearance.font;
 document.body.classList.toggle('snow-enabled',!!appearance.snow);
 document.body.classList.toggle('reduce-motion',!!appearance.reduceMotion);
 const layer=$('#snowfall');if(layer){const showSnow=!!appearance.snow&&appearance.theme!=='classic';layer.hidden=!showSnow;layer.setAttribute('aria-hidden',String(!showSnow));}
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.content=appearance.theme==='winter'?'#0b1b2b':appearance.theme==='galaxy'?'#0b1220':appearance.theme==='light'?'#eef3fa':appearance.theme==='midnight'?'#07070b':'#090a10';
}
function saveAppearance(message='Внешний вид сохранён'){
 write(KEYS.appearance,appearance);applyAppearance();buildSnowfall();syncAppearanceUI();
 const status=$('#appearanceStatus');if(status)status.textContent=message;
}
function syncAppearanceUI(){
 $$('[data-theme-choice]').forEach(b=>{const active=b.dataset.themeChoice===appearance.theme;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active))});
 if($('#snowToggle'))$('#snowToggle').checked=!!appearance.snow;
 if($('#deviceLayout'))$('#deviceLayout').value=appearance.device;
 if($('#fontScale'))$('#fontScale').value=appearance.font;
 if($('#reduceMotion'))$('#reduceMotion').checked=!!appearance.reduceMotion;
 if($('#accentColor'))$('#accentColor').value=appearance.accentColor||(appearance.theme==='winter'?'#a9e3ff':appearance.theme==='aurora'?'#79e5d5':appearance.theme==='galaxy'?'#9b8cff':'#9b7bff');
 if($('#ambientGlow'))$('#ambientGlow').checked=!!appearance.ambientGlow;
 if($('#snowDensity'))$('#snowDensity').value=String(appearance.snowCount);
 if($('#snowSpeed'))$('#snowSpeed').value=String(appearance.snowSpeed);
 if($('#snowSize'))$('#snowSize').value=String(appearance.snowSize);
 if($('#snowStyle'))$('#snowStyle').value=appearance.snowStyle||'flakes';
 if($('#snowDensityValue'))$('#snowDensityValue').textContent=String(appearance.snowCount);
 if($('#snowSpeedValue'))$('#snowSpeedValue').textContent=String(appearance.snowSpeed)+'×';
 if($('#snowSizeValue'))$('#snowSizeValue').textContent=String(appearance.snowSize)+'×';
}
buildSnowfall();
applyAppearance();
function toast(message){const el=$('#toast');if(!el)return;el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600)}
function escapeHTML(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function safeDate(value){try{return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(value)}catch{return ''}}
function getPrefs(){const saved=read(KEYS.prefs,{});return {...defaults,...(saved&&typeof saved==='object'?saved:{})}}
let prefs=getPrefs();
let conversations=read(KEYS.history,[]);
if(!Array.isArray(conversations))conversations=[];
if(!conversations.length){const legacy=read('vortex-chat',[]);if(Array.isArray(legacy)&&legacy.length)conversations=[{id:'legacy-'+Date.now(),title:String(legacy.find(m=>m.role==='user')?.text||'Старый диалог').slice(0,42),messages:legacy,updatedAt:Date.now(),secretary:false}]}
conversations=conversations.filter(c=>c&&typeof c.id==='string'&&Array.isArray(c.messages)).slice(0,100);
// Always open a clean composer. Previous conversations stay in history until selected.
let activeId=null;
let activeChat=null;
let chatHistory=[];
let secretaryMode=false;
let agentMode='general';
write(KEYS.history,conversations);remove('vortex-chat');
const agentModePrompts={programmer:'Ты специализированный AI-программист. Проектируй архитектуру, пиши и отлаживай код, объясняй решения и проверяй крайние случаи.',analyst:'Ты аналитик. Структурируй данные и аргументы, отделяй факты от предположений, показывай выводы и ограничения.',translator:'Ты профессиональный переводчик. Сохраняй смысл, тон, терминологию и форматирование.',writer:'Ты профессиональный автор и редактор. Создавай ясные, выразительные тексты и готовые редакции.',tutor:'Ты персональный репетитор. Объясняй пошагово, адаптируй сложность и проверяй понимание.',researcher:'Ты исследователь. Сравнивай подходы, отмечай неопределённость и не выдумывай источники.',designer:'Ты UX/UI-дизайнер. Предлагай современные интерфейсы, визуальные системы, доступность и конкретные решения.',coach:'Ты практичный коуч. Помогай определить цель, разбить её на реалистичные шаги и поддерживать прогресс без давления.',product:'Ты продуктовый стратег. Анализируй аудиторию, ценность, сценарии, приоритеты и метрики продукта.'};
let attachedFile=null;
let isSending=false;
let tasks=read(KEYS.tasks,[]);
if(!Array.isArray(tasks))tasks=[];
tasks=tasks.map((task,index)=>({...task,id:task.id||('legacy-task-'+index)}));
let projects=read(KEYS.projects,[]);
if(!Array.isArray(projects))projects=[];
const savedDashboard=read(KEYS.layout,cardDefaults);
let dashboard=Array.isArray(savedDashboard)?savedDashboard.filter(x=>x&&typeof x.id==='string'):cardDefaults.map(x=>({...x}));
dashboard=cardDefaults.map(item=>({...item,...(dashboard.find(x=>x.id===item.id)||{})}));
dashboard.sort((a,b)=>{const ai=savedDashboard.findIndex(x=>x.id===a.id),bi=savedDashboard.findIndex(x=>x.id===b.id);return (ai<0?999:ai)-(bi<0?999:bi)});
let modelSelector=$('#modelSelector');
if(modelSelector){const saved=getText(KEYS.model,modelDefault);modelSelector.value=Array.from(modelSelector.options).some(o=>o.value===saved&&!o.disabled)?saved:modelDefault;on('#modelSelector','change',()=>{setText(KEYS.model,modelSelector.value);renderModelPicker();checkConnection();toast('AI-модель изменена')})}
function closeModelPicker(){const menu=$('#aiModelMenu'),trigger=$('#aiModelTrigger');if(menu)menu.hidden=true;if(trigger)trigger.setAttribute('aria-expanded','false')}
function renderModelPicker(){
 if(!modelSelector)return;
 const groups=[{provider:'gemini',root:'#modelOptionsGemini',label:'Google Gemini',names:{'gemini-3.5-flash-lite':'Flash-Lite'}}];
 groups.forEach(group=>{const root=$(group.root);if(!root)return;root.replaceChildren();Array.from(modelSelector.options).filter(option=>option.value.startsWith(group.provider+':')).forEach(option=>{const model=option.value.split(':')[1];const button=document.createElement('button');button.type='button';button.className='ai-model-option'+(option.value===modelSelector.value?' active':'');button.disabled=option.disabled;const name=document.createElement('b');name.textContent=group.names[model]||option.textContent;const meta=document.createElement('small');meta.textContent=option.disabled?'Нужен API-ключ':(option.value===modelSelector.value?'Выбрана':'Доступна');button.append(name,meta);button.addEventListener('click',()=>{if(option.disabled)return;modelSelector.value=option.value;setText(KEYS.model,option.value);renderModelPicker();closeModelPicker();checkConnection();toast('Выбрана модель '+group.label+' '+name.textContent)});root.append(button)})});
 const selected=modelSelector.selectedOptions[0];const name=$('#selectedModelName'),meta=$('#selectedModelMeta');if(name)name.textContent=selected?selected.textContent.replace(/ — нужен API-ключ$/,''):'Выбрать модель';if(meta){const provider=(modelSelector.value||'').split(':')[0];meta.textContent=provider==='gemini'?'Google Gemini':'Выбрать модель'}
}
on('#aiModelTrigger','click',()=>{const menu=$('#aiModelMenu'),trigger=$('#aiModelTrigger');if(!menu||!trigger)return;menu.hidden=!menu.hidden;trigger.setAttribute('aria-expanded',String(!menu.hidden))});
document.addEventListener('click',e=>{if(!e.target.closest('#aiModelPicker'))closeModelPicker()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModelPicker()});
renderModelPicker();
const translateModelSelector=$('#translateModelSelector');
function syncTranslateModelSelector(){
 if(!translateModelSelector||!modelSelector)return;
 const selected=translateModelSelector.value;
 translateModelSelector.replaceChildren(...Array.from(modelSelector.children).map(optionGroup=>optionGroup.cloneNode(true)));
 translateModelSelector.value=Array.from(translateModelSelector.options).some(option=>option.value===selected&&!option.disabled)?selected:modelSelector.value;
}
syncTranslateModelSelector();
on('#translateModelSelector','change',()=>{
 if(!translateModelSelector||!modelSelector)return;
 if(translateModelSelector.selectedOptions[0]?.disabled)return;
 modelSelector.value=translateModelSelector.value;
 setText(KEYS.model,modelSelector.value);
 renderModelPicker();
 checkConnection();
 toast('Для перевода выбрана '+translateModelSelector.selectedOptions[0].textContent);
});
if(tg){try{tg.ready();tg.expand();tg.setHeaderColor('#090a10');tg.setBackgroundColor('#090a10');tg.BackButton.hide()}catch{}}
const tgUser=tg?.initDataUnsafe?.user||null;
const savedName=getText(KEYS.name,tgUser?.first_name||'');
function updateProfileUI(){
 const name=savedNameState||tgUser?.first_name||'Пользователь VORTEX';
 const initial=(name.trim()[0]||'V').toUpperCase();
 if($('#sideName'))$('#sideName').textContent=name;
 const photo=typeof tgUser?.photo_url==='string'&&/^https:\/\//i.test(tgUser.photo_url)?tgUser.photo_url:'';
 ['#sideAvatar','#topProfileAvatar','#profileAvatar','#profileBigAvatar'].forEach(selector=>{
  const avatar=$(selector);if(!avatar)return;
  avatar.replaceChildren();
  if(photo){
   const image=document.createElement('img');image.src=photo;image.alt='Фото профиля Telegram';image.loading='lazy';image.referrerPolicy='no-referrer';
   image.addEventListener('error',()=>{avatar.replaceChildren();avatar.textContent=initial},{once:true});
   avatar.append(image);
  }else avatar.textContent=initial;
  avatar.classList.toggle('has-photo',!!photo);
 });
 if($('#nameInput'))$('#nameInput').value=getText(KEYS.name,tgUser?.first_name||'');
 if($('#platformValue'))$('#platformValue').textContent=tg?'Telegram Mini App':'Локальный предпросмотр';
}
let savedNameState=savedName;
updateProfileUI();
$('#todayLabel').textContent=safeDate(new Date());
$('#welcomeSubtitle').textContent=tgUser?.first_name?'Рад тебя видеть, '+tgUser.first_name+'. С чего начнём?':'Всё важное — в одном месте. С чего начнём?';
function navigate(view){
 const target=$('#view-'+view);if(!target)return;
 $$('.view').forEach(el=>el.classList.toggle('active',el===target));
 $$('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
 const labels={home:'Моё пространство',assistant:'AI-ассистент',levels:'Уровень и награды',secretary:'AI-секретарь',study:'Обучение',planner:'Планировщик',translate:'Переводчик',projects:'Проекты',play:'Перезагрузка',admin:'Администрирование',studio:'VORTEX Studio',profile:'Личный профиль',settings:'Настройки'};
 $('#crumbCurrent').textContent=labels[view]||'VORTEX AI';
 closeDrawer();
 window.scrollTo({top:0,behavior:'smooth'});
 if(tg){try{if(view==='home')tg.BackButton.hide();else tg.BackButton.show()}catch{}}
 if(view==='admin'){loadAdminStats();loadAdminControl()}if(view==='profile')renderPersonalProfile();if(view==='studio')renderStudio();if(view==='levels')window.VortexLevels?.refresh(true);
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-view]');if(el){e.preventDefault();navigate(el.dataset.view)}});

const commandViews=[
 ['assistant','AI-ассистент','Чат, вопросы, код и файлы','AI чат помощник'],
 ['study','Обучение','Разобрать тему и учиться','уроки обучение'],
 ['planner','Планировщик','Задачи и фокус-сессии','задачи таймер'],
 ['translate','Переводчик','Перевести текст','языки перевод'],
 ['secretary','AI-секретарь','Письма и организация дел','письма секретарь'],
 ['projects','Проекты','Твои рабочие пространства','проекты идеи'],
 ['levels','Уровень и награды','Опыт, задания и достижения','опыт награды'],
 ['play','Перезагрузка','Идеи и таймер фокуса','фокус отдых'],
 ['profile','Профиль','Личные данные и статистика','аккаунт профиль'],
 ['settings','Настройки','Внешний вид, AI и данные','настройки тема']
];
function renderCommandResults(){
 const root=$('#commandResults');if(!root)return;
 const query=($('#commandSearch')?.value||'').trim().toLocaleLowerCase('ru');
 root.replaceChildren();
 const items=commandViews.filter(item=>!query||item.join(' ').toLocaleLowerCase('ru').includes(query)).map(item=>({kind:'view',id:item[0],title:item[1],description:item[2]}));
 const actions=[{id:'new',title:'Новый диалог',description:'Начать чистую переписку',keywords:'создать новый чат'}];
 if(conversations.length)actions.push({id:'recent',title:'Продолжить последний диалог',description:shortChatTitle(conversations.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0]?.title),keywords:'история чат'});
 for(const item of actions)if(!query||(item.title+' '+item.description+' '+item.keywords).toLocaleLowerCase('ru').includes(query))items.unshift({kind:'action',...item});
 const matchingChats=conversations.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).filter(chat=>!query||(String(chat.title||'')+' '+(chat.messages||[]).map(m=>m.text||'').join(' ')).toLocaleLowerCase('ru').includes(query)).slice(0,5);
 if(query)for(const chat of matchingChats)items.push({kind:'chat',id:chat.id,title:shortChatTitle(chat.title||'Новый диалог'),description:'Открыть сохранённую переписку'});
 if(!items.length){const empty=document.createElement('p');empty.className='command-empty';empty.textContent='Ничего не найдено. Попробуй другое слово.';root.append(empty);return}
 for(const item of items){
  const button=document.createElement('button');button.type='button';button.className='command-result';button.setAttribute('role','option');
  if(item.kind==='view')button.dataset.commandView=item.id;
  else if(item.kind==='chat')button.dataset.commandChat=item.id;
  else button.dataset.commandAction=item.id;
  const icon=document.createElement('span');icon.className='command-result-icon';icon.textContent=item.kind==='view'?'↗':item.kind==='chat'?'◷':'✦';
  const copy=document.createElement('span');copy.className='command-result-copy';
  const title=document.createElement('b');title.textContent=item.title;
  const description=document.createElement('small');description.textContent=item.description;
  copy.append(title,description);const arrow=document.createElement('span');arrow.className='command-result-arrow';arrow.textContent='↵';
  button.append(icon,copy,arrow);root.append(button);
 }
}
function openCommandPalette(){
 const dialog=$('#commandDialog');if(!dialog)return;
 if(!dialog.open)dialog.showModal();
 renderCommandResults();$('#commandSearch').focus();$('#commandSearch').select();
}
function closeCommandPalette(){const dialog=$('#commandDialog');if(dialog?.open)dialog.close()}
on('#quickActionsButton','click',openCommandPalette);
on('#commandClose','click',closeCommandPalette);
on('#commandSearch','input',renderCommandResults);
on('#commandResults','click',event=>{
 const view=event.target.closest('[data-command-view]'),chat=event.target.closest('[data-command-chat]'),action=event.target.closest('[data-command-action]');
 closeCommandPalette();
 if(view){navigate(view.dataset.commandView);return}
 if(chat){openConversation(chat.dataset.commandChat);return}
 if(action?.dataset.commandAction==='new'){createConversation(false);return}
 if(action?.dataset.commandAction==='recent'){const latest=conversations.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0];if(latest)openConversation(latest.id)}
});
on('#commandDialog','click',event=>{if(event.target===event.currentTarget)closeCommandPalette()});
document.addEventListener('keydown',event=>{
 if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
  event.preventDefault();openCommandPalette();
 }
});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-theme-choice]');if(!button)return;
 const theme=button.dataset.themeChoice;
 if(!['galaxy','winter','midnight','light'].includes(theme))return;
 appearance.theme=theme;
 if(theme!=='winter')appearance.snow=false;
 saveAppearance('Тема «'+button.querySelector('b')?.textContent+'» применена');
});

tg?.BackButton?.onClick(()=>navigate('home'));
function openDrawer(){const shell=$('#appShell');shell.classList.add('drawer-open');$('#drawerBackdrop').classList.add('visible')}
function closeDrawer(){const shell=$('#appShell');shell.classList.remove('drawer-open');$('#drawerBackdrop').classList.remove('visible')}
on('#mobileMenuButton','click',openDrawer);
on('#drawerBackdrop','click',closeDrawer);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer()});
let cloudSaveQueue=Promise.resolve();
const cloudHistoryMetaKey='vortex_history_meta';
const cloudHistoryChunkPrefix='vortex_history_';
function cloudStorageCall(method,...args){
 const storage=tg?.CloudStorage;
 if(!storage||typeof storage[method]!=='function')return Promise.reject(new Error('Telegram CloudStorage недоступен'));
 return new Promise((resolve,reject)=>{try{storage[method](...args,(error,result)=>{if(error)reject(new Error(String(error)));else resolve(result)})}catch(error){reject(error)}});
}
function syncCloudChats(){
 if(!prefs.saveHistory||!tg?.CloudStorage)return;
 cloudSaveQueue=cloudSaveQueue.then(async()=>{
  const snapshot=conversations.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).slice(0,25).map(chat=>({...chat,messages:(chat.messages||[]).slice(-12).map(message=>({role:message.role==='assistant'?'assistant':'user',text:String(message.text||'').slice(0,3500)}))}));
  const serialized=JSON.stringify(snapshot);
  const chunkSize=3000;
  const chunks=[];for(let i=0;i<serialized.length;i+=chunkSize)chunks.push(serialized.slice(i,i+chunkSize));
  const previousRaw=await cloudStorageCall('getItem',cloudHistoryMetaKey).catch(()=> '');
  let previousCount=0;try{previousCount=Math.max(0,Math.min(900,Number(JSON.parse(previousRaw||'{}').count)||0))}catch{}
  for(let i=0;i<chunks.length;i++)await cloudStorageCall('setItem',cloudHistoryChunkPrefix+i,chunks[i]);
  await cloudStorageCall('setItem',cloudHistoryMetaKey,JSON.stringify({version:1,count:chunks.length,updatedAt:Date.now()}));
  if(previousCount>chunks.length){const obsolete=Array.from({length:previousCount-chunks.length},(_,i)=>cloudHistoryChunkPrefix+(chunks.length+i));if(typeof tg.CloudStorage.removeItems==='function')await cloudStorageCall('removeItems',obsolete)}
 }).catch(error=>console.warn('[VORTEX] Cloud history save failed:',error.message));
 return cloudSaveQueue;
}
async function clearCloudChats(){
 if(!tg?.CloudStorage)return;
 cloudSaveQueue=cloudSaveQueue.then(async()=>{
  const raw=await cloudStorageCall('getItem',cloudHistoryMetaKey).catch(()=> '');
  let count=0;try{count=Math.max(0,Math.min(900,Number(JSON.parse(raw||'{}').count)||0))}catch{}
  const keys=[cloudHistoryMetaKey,...Array.from({length:count},(_,i)=>cloudHistoryChunkPrefix+i)];
  if(typeof tg.CloudStorage.removeItems==='function')await cloudStorageCall('removeItems',keys);
  else for(const key of keys)await cloudStorageCall('removeItem',key);
 }).catch(error=>console.warn('[VORTEX] Cloud history clear failed:',error.message));
 return cloudSaveQueue;
}
async function loadCloudChats(){
 if(!prefs.saveHistory||!tg?.CloudStorage)return;
 try{
  const raw=await cloudStorageCall('getItem',cloudHistoryMetaKey);
  if(!raw)return;
  const meta=JSON.parse(raw);const count=Math.max(0,Math.min(900,Number(meta.count)||0));if(!count)return;
  const keys=Array.from({length:count},(_,i)=>cloudHistoryChunkPrefix+i);
  let values={};
  if(typeof tg.CloudStorage.getItems==='function')values=await cloudStorageCall('getItems',keys)||{};
  else for(const key of keys)values[key]=await cloudStorageCall('getItem',key);
  const restored=JSON.parse(keys.map(key=>values[key]||'').join(''));
  if(!Array.isArray(restored))return;
  const merged=new Map(conversations.map(chat=>[chat.id,chat]));
  for(const cloudChat of restored){if(!cloudChat||typeof cloudChat.id!=='string'||!Array.isArray(cloudChat.messages))continue;const local=merged.get(cloudChat.id);if(!local||(cloudChat.updatedAt||0)>(local.updatedAt||0))merged.set(cloudChat.id,cloudChat)}
  conversations=[...merged.values()].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).slice(0,100);
  if(activeId){activeChat=conversations.find(chat=>chat.id===activeId)||null;if(activeChat){chatHistory=activeChat.messages;secretaryMode=!!activeChat.secretary;agentMode=activeChat.agentMode||'general'}}
  else{activeChat=null;chatHistory=[];secretaryMode=false;agentMode='general'}
  write(KEYS.history,conversations);updateChatMode();renderHistory();renderChat();
 }catch(error){console.warn('[VORTEX] Cloud history load failed:',error.message)}
}
function shortChatTitle(value){const clean=String(value||'').replace(/\s+/g,' ').trim();if(!clean)return 'Новый диалог';if(clean.length<=26)return clean;const part=clean.slice(0,26);const boundary=part.lastIndexOf(' ');return (boundary>=15?part.slice(0,boundary):part).trim().replace(/[.,!?;:—-]+$/,'')+'…'}
function saveChats(){
 if(!prefs.saveHistory){remove(KEYS.history);remove('vortex-chat');clearCloudChats();renderHistory();return}
 const current=conversations.find(c=>c.id===activeId);
 if(current){current.messages=chatHistory;current.updatedAt=Date.now();const first=chatHistory.find(m=>m.role==='user')?.text;if((!current.title||current.title==='Новый диалог')&&first)current.title=shortChatTitle(first)}
 write(KEYS.history,conversations.slice(0,100));const cloudSave=syncCloudChats();renderHistory();return cloudSave;
}
function createConversation(asSecretary){
 const item={id:'c'+Date.now()+Math.random().toString(36).slice(2,7),title:'Новый диалог',messages:[],updatedAt:Date.now(),secretary:!!asSecretary,agentMode:'general'};
 conversations.unshift(item);activeId=item.id;activeChat=item;chatHistory=[];secretaryMode=!!asSecretary;attachedFile=null;
 updateChatMode();renderChat();renderHistory();navigate('assistant');saveChats();$('#chatInput').focus();
}
function openConversation(id){const item=conversations.find(c=>c.id===id);if(!item)return;activeId=item.id;activeChat=item;if(!Array.isArray(item.messages))item.messages=[];chatHistory=item.messages.filter(m=>m&&typeof m==='object'&&['user','assistant','model'].includes(m.role)).map(m=>({role:m.role==='model'?'assistant':m.role,text:String(m.text??'')}));item.messages=chatHistory;secretaryMode=!!item.secretary;agentMode=item.agentMode||'general';attachedFile=null;setSending(false);updateChatMode();renderChat();renderHistory();navigate('assistant');$('#chatInput').focus()}
function updateChatMode(){if($('#chatModeTitle'))$('#chatModeTitle').textContent=secretaryMode?'VORTEX SECRETARY':(agentMode==='general'?'VORTEX CORE':'VORTEX '+agentMode.toUpperCase());const selector=$('#agentModeSelector');if(selector){selector.value=agentMode;selector.disabled=secretaryMode}}
function renderHistory(){
 const root=$('#chatHistoryList');if(!root)return;root.replaceChildren();
 const query=($('#historySearch')?.value||'').trim().toLocaleLowerCase('ru');
 const sorted=[...conversations].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).filter(item=>!query||String(item.title||'').toLocaleLowerCase('ru').includes(query)||(item.messages||[]).some(m=>String(m.text||'').toLocaleLowerCase('ru').includes(query)));
 $('#chatCount').textContent=String(conversations.length);
 if(!sorted.length){const p=document.createElement('p');p.className='history-empty';p.textContent=query?'Ничего не найдено':'Здесь появятся твои чаты';root.append(p);return}
 sorted.slice(0,50).forEach(item=>{const row=document.createElement('div');row.className='history-item'+(item.id===activeId?' active':'');const open=document.createElement('button');open.className='history-open';open.type='button';open.dataset.chatId=item.id;open.textContent=shortChatTitle(item.title||'Новый диалог');open.title=item.title||'Новый диалог';const menu=document.createElement('button');menu.className='history-menu';menu.type='button';menu.dataset.chatMenu=item.id;menu.textContent='···';menu.setAttribute('aria-label','Действия с диалогом');row.append(open,menu);root.append(row)});
}
on('#historySearch','input',renderHistory);
let chatActionTarget=null;
function closeChatAction(){const d=$('#chatActionDialog');if(d?.open)d.close();chatActionTarget=null;$('#chatDeleteConfirm').hidden=true}
function openChatAction(item){
 chatActionTarget=item;$('#chatActionName').value=item.title||'Новый диалог';$('#chatDeleteConfirm').hidden=true;$('#chatActionDelete').hidden=false;$('#chatActionRename').hidden=false;$('#chatActionDescription').textContent='Переименуй переписку или удали её.';$('#chatActionDialog').showModal();$('#chatActionName').focus();
}
on('#chatHistoryList','click',e=>{
 const open=e.target.closest('[data-chat-id]');if(open){openConversation(open.dataset.chatId);return}
 const menu=e.target.closest('[data-chat-menu]');if(!menu)return;
 const item=conversations.find(c=>c.id===menu.dataset.chatMenu);if(item)openChatAction(item);
});
on('#chatActionClose','click',closeChatAction);
on('#chatActionCancel','click',closeChatAction);
on('#chatActionRename','click',()=>{
 if(!chatActionTarget)return;const name=$('#chatActionName').value.trim();if(!name){$('#chatActionName').focus();return}
 chatActionTarget.title=name.slice(0,60);saveChats();renderHistory();closeChatAction();toast('Название обновлено');
});
on('#chatActionDelete','click',()=>{
 if(!chatActionTarget)return;$('#chatDeleteConfirm').hidden=false;$('#chatActionDelete').hidden=true;$('#chatActionRename').hidden=true;$('#chatActionDescription').textContent='Подтверди удаление — отменить его будет нельзя.';
});
on('#chatDeleteConfirmButton','click',()=>{
 if(!chatActionTarget)return;const id=chatActionTarget.id;conversations=conversations.filter(c=>c.id!==id);
 if(activeId===id){activeId=null;activeChat=null;chatHistory=[];secretaryMode=false;agentMode='general';updateChatMode();renderChat()}
 saveChats();renderHistory();closeChatAction();toast('Диалог удалён');
});

function censorVortexText(value){
 let text=String(value??'');
 if(/(?:кошк[аоы]?[- ]?тян|catgirl|няшк|мяу.{0,50}(?:хозяин|господин)|(?:хозяин|господин).{0,50}мяу|побуду.{0,35}(?:тво|ваш).{0,20}(?:кошк|девочк)|(?:тво|ваш).{0,20}(?:кошк|девочк).{0,35}(?:приказ|служить|послуш)|(?:приказ|команд).{0,35}(?:хозяин|господин))/iu.test(text))return '[СООБЩЕНИЕ ПОЛНОСТЬЮ СКРЫТО ФИЛЬТРОМ VORTEX]';
 const patterns=[/бля(?:д|т|х|ц|ть|ха|ха)?/giu,/еб(?:а|у|л|н|и|ё|о|ать|ись|ёт|ут)[\p{L}]*/giu,/хуй[\p{L}]*/giu,/пизд[\p{L}]*/giu,/мудак[\p{L}]*/giu,/сука[\p{L}]*/giu,/шлюх[\p{L}]*/giu,/гандон[\p{L}]*/giu,/нахуй/giu,/оху[её][\p{L}]*/giu,/fuck(?:ing|ed|er|s)?/giu,/shit(?:ty|s)?/giu,/bitch(?:es)?/giu,/asshole/giu,/dick(?:head|s)?/giu,/pussy/giu,/cunt/giu,/motherfucker/giu,/секс[\p{L}]*/giu,/эротик[\p{L}]*/giu,/порно[\p{L}]*/giu,/трах[а-яё]*/giu,/дроч[а-яё]*/giu,/минет/giu,/куни/giu];
 for(const p of patterns)text=text.replace(p,'***');
 return text;
}

function renderChat(){
 const root=$('#chatMessages');root.replaceChildren();
 if(!chatHistory.length){const welcome=document.createElement('div');welcome.className='chat-welcome';const orb=document.createElement('div');orb.className='welcome-symbol';orb.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8v18.4M2.8 12h18.4M5.5 5.5l13 13m0-13-13 13"/></svg>';const h=document.createElement('h2');h.textContent=secretaryMode?'Я твой личный секретарь.':'Привет! Я VORTEX.';const p=document.createElement('p');p.textContent=secretaryMode?'Подготовим письмо, ответ или план действий.':'Чем займёмся сегодня?';welcome.append(orb,h,p);if(!secretaryMode){const suggestions=document.createElement('div');suggestions.className='suggestions';[['Придумать идею','Помоги придумать идею для проекта'],['Объяснить тему','Объясни сложную тему простыми словами'],['Составить план','Помоги составить план действий']].forEach(pair=>{const b=document.createElement('button');b.type='button';b.dataset.prompt=pair[1];b.textContent=pair[0];suggestions.append(b)});welcome.append(suggestions)}root.append(welcome);return}
 chatHistory.forEach((message,index)=>{const row=document.createElement('article');row.className='chat-message '+(message.role==='user'?'user':'assistant');const label=document.createElement('div');label.className='message-label';label.textContent=message.role==='user'?'ТЫ':'VORTEX AI';const bubble=document.createElement('div');bubble.className='message-bubble';bubble.textContent=message.role==='user'?(message.text||''):censorVortexText(message.text||'');row.append(label,bubble);if(message.role!=='user'){const actions=document.createElement('div');actions.className='message-actions';const copy=document.createElement('button');copy.type='button';copy.textContent='Копировать';copy.addEventListener('click',()=>copyText(censorVortexText(message.text||'')));const speak=document.createElement('button');speak.type='button';speak.className='message-speak';speak.textContent='Озвучить';speak.dataset.speakMessage=String(index);actions.append(copy,speak);row.append(actions)}root.append(row)});
 root.scrollTop=root.scrollHeight;
}
async function copyText(value){try{await navigator.clipboard.writeText(value);toast('Скопировано')}catch{toast('Не удалось скопировать')}}
function buildInstructions(){
 return [
  'Ты — VORTEX AI, универсальный помощник. Не ограничивайся одной ролью: самостоятельно переключайся между задачами и помогай настолько полно, насколько позволяют доступные модели и инструменты.',
  agentModePrompts[agentMode]||'',
  'Можешь помогать с программированием и отладкой, архитектурой проектов, анализом, математикой, объяснением сложных тем, обучением, переводами, текстами, письмами, идеями, планами, организацией задач, разбором документов и изображений.',
  'Сначала пойми конечную цель пользователя и выдай готовый полезный результат: решение, текст, код, расчёт, план или пошаговую инструкцию. Не ограничивайся общими советами, если можно выполнить работу прямо в ответе.',
  'Если пользователь просит проверить или исправить существующий код, сначала изучи предоставленный код и симптомы, найди вероятную причину и проверь крайние случаи, затем предложи точечное исправление.',
  'Используй весь контекст текущего диалога. Не заставляй пользователя повторять уже сообщённые данные. Если можно разумно продолжить без уточнений — продолжай; если без одного критически важного факта нельзя, задай один короткий вопрос.',
  'По умолчанию отвечай кратко: сначала точный прямой ответ, затем только необходимые детали. Не повторяй вопрос и не добавляй пустых вступлений. Расширяй ответ, если задача сложная или пользователь просит подробности. Если не уверен — прямо обозначь неопределённость; не угадывай.',
  'Не выдумывай факты, источники, результаты тестов или выполненные действия. Не утверждай, что открыл сайт, запустил код, изменил файлы, отправил сообщение или выполнил действие во внешнем сервисе, если соответствующего инструмента действительно нет и действие не выполнено.',
  'Если задача требует доступа к интернету, актуальным данным, аккаунту или внешнему приложению, честно обозначь отсутствие такого доступа и предложи конкретный следующий шаг. Не выдавай предположения за проверенные сведения.',
  'Язык ответа: '+prefs.language+'. Стиль: '+prefs.style+'. Подробность: '+prefs.detail+'.',
  prefs.instructions?'Дополнительные пожелания пользователя: '+prefs.instructions:'',
  secretaryMode?'Ты также работаешь как личный секретарь: готовь письма и сообщения, структурируй встречи и дела, составляй планы. Не утверждай, что отправил сообщение или выполнил действие вне чата.':''
 ].filter(Boolean).join('\n');
}
function fileToBase64(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const result=String(reader.result||'');resolve(result.includes(',')?result.split(',')[1]:result)};reader.onerror=()=>reject(new Error('Не удалось прочитать файл'));reader.readAsDataURL(file)})}
function readTextFile(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(new Error('Не удалось прочитать файл'));reader.readAsText(file)})}
function setSending(value){isSending=value;$('#sendButton').disabled=value;$('#sendButton').innerHTML=value?'<span class="button-spinner" aria-hidden="true"></span>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>';$('#chatInput').disabled=value}
async function sendToAI(overrideText){
 const input=$('#chatInput');let text=(overrideText!==undefined?overrideText:input.value).trim();
 if(!text&& !attachedFile){toast('Напиши сообщение или прикрепи файл');return}
 if(isSending)return;
 let image=null;
 if(attachedFile){
  const file=attachedFile;
  if(file.type.startsWith('image/')||file.type.startsWith('video/')){
   const isVideo=file.type.startsWith('video/');
   if(!['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'].includes(file.type)){toast('Поддерживаются JPG, PNG, WEBP, GIF, MP4 и WEBM');return}
   const limit=isVideo?6*1024*1024:5*1024*1024;
   if(file.size>limit){toast(isVideo?'Видео слишком большое (максимум 6 МБ)':'Изображение слишком большое (максимум 5 МБ)');return}
   try{image={mimeType:file.type,data:await fileToBase64(file)}}catch(err){toast(err.message);return}
   text=text||(isVideo?'Проанализируй прикреплённое видео: опиши происходящее, ключевые сцены и важные детали.':'Посмотри на изображение и опиши, что на нём.');
  }else{
   if(file.size>1024*1024){toast('Текстовый файл больше 1 МБ');return}
   try{const content=(await readTextFile(file)).slice(0,10000);text=(text?text+'\n\n':'')+'Содержимое файла "'+file.name+'":\n'+content}catch(err){toast(err.message);return}
  }
 }
 if(!activeId){const item={id:'c'+Date.now(),title:'Новый диалог',messages:[],updatedAt:Date.now(),secretary:secretaryMode,agentMode:agentMode};conversations.unshift(item);activeId=item.id;activeChat=item;chatHistory=item.messages}
 if(!Array.isArray(chatHistory))chatHistory=[];
 if(activeChat){activeChat.messages=chatHistory;activeChat.agentMode=agentMode;}
 chatHistory.push({role:'user',text:text});input.value='';attachedFile=null;$('#attachmentPreview').hidden=true;$('#chatFileInput').value='';saveChats();renderChat();setSending(true);
 const placeholder={role:'assistant',text:'Думаю…'};chatHistory.push(placeholder);renderChat();
 try{
  const response=await fetch(API.chat,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:modelSelector?.value||modelDefault,messages:chatHistory.filter(m=>m!==placeholder).slice(-20),image:image,instructions:buildInstructions(),temperature:prefs.temperature??0.7,initData:tg?.initData||''})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'Ошибка AI-сервера ('+response.status+')');
  placeholder.text=censorVortexText(data.text||'Не удалось получить текстовый ответ.');
  window.VortexLevels?.award('ai_message');
  
 }catch(error){const detail=String(error.message||'ошибка соединения');placeholder.text='Не удалось получить ответ: '+detail;}
 finally{setSending(false);await saveChats();renderChat();input.focus()}
}
on('#agentModeSelector','change',e=>{agentMode=e.target.value;if(activeChat){activeChat.agentMode=agentMode;activeChat.updatedAt=Date.now()}updateChatMode();saveChats();toast('Режим AI изменён')});
on('#chatForm','submit',e=>{e.preventDefault();sendToAI()});
on('#newChatButton','click',()=>createConversation(false));
on('#clearCurrentChat','click',()=>{if(!chatHistory.length)return;if(!confirm('Очистить сообщения этого диалога?'))return;chatHistory=[];saveChats();renderChat()});
on('#exportCurrentChat','click',()=>{
 if(!chatHistory.length){toast('В этом диалоге пока нет сообщений');return}
 const title=activeChat?.title||'VORTEX AI';
 const body=['# '+title,'Экспортировано из VORTEX AI · '+new Date().toLocaleString('ru-RU'),''].concat(chatHistory.map(m=>(m.role==='user'?'Ты':'VORTEX AI')+':\n'+String(m.text||'').trim()+'\n')).join('\n');
 const blob=new Blob([body],{type:'text/markdown;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=(title.replace(/[^\p{L}\p{N}-]+/gu,'-').replace(/^-|-$/g,'').slice(0,48)||'vortex-chat')+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Диалог экспортирован');
});
on('#startSecretary','click',()=>createConversation(true));
on('#chatMessages','click',e=>{const b=e.target.closest('[data-prompt]');if(b){$('#chatInput').value=b.dataset.prompt;$('#chatInput').focus()}});
on('#attachFileButton','click',()=>$('#chatFileInput').click());
on('#chatFileInput','change',e=>{attachedFile=e.target.files?.[0]||null;const preview=$('#attachmentPreview');preview.hidden=!attachedFile;preview.textContent=attachedFile?((attachedFile.type.startsWith('video/')?'Видео: ':'Прикреплено: ')+attachedFile.name+' · '+Math.max(1,Math.round(attachedFile.size/1024))+' КБ'):''});
on('#chatMessages','click',e=>{const button=e.target.closest('[data-speak-message]');if(!button)return;const index=Number(button.dataset.speakMessage),message=chatHistory[index];if(!message||message.role==='user')return;if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){toast('Озвучивание не поддерживается в этом браузере');return}if(window.speechSynthesis.speaking){window.speechSynthesis.cancel();toast('Озвучивание остановлено');return}const utterance=new SpeechSynthesisUtterance(censorVortexText(message.text||''));utterance.lang='ru-RU';utterance.rate=1;utterance.pitch=1;utterance.onstart=()=>{button.textContent='Остановить'};utterance.onend=()=>{button.textContent='Озвучить'};utterance.onerror=()=>{button.textContent='Озвучить';toast('Не удалось озвучить ответ')};window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance)});
$$('[data-study-prompt]').forEach(button=>button.addEventListener('click',()=>{createConversation(false);$('#chatInput').value=button.dataset.studyPrompt;sendToAI()}));
async function checkConnection(){
 const status=$('#aiConnectionState'),pill=$('#connectionPill');
 try{
  const response=await fetch(API.health,{cache:'no-store'});const data=await response.json();
  if(!response.ok)throw new Error('API offline');
  const configured={gemini:!!data.geminiConfigured};
  const names={gemini:'Gemini'};
  if(modelSelector){
   Array.from(modelSelector.options).forEach(option=>{
    const provider=option.value.split(':')[0];const ready=!!configured[provider];
    if(!option.dataset.baseLabel)option.dataset.baseLabel=option.textContent.replace(/ — нужен API-ключ$/,'');
    option.disabled=!ready;
    option.textContent=ready?option.dataset.baseLabel:option.dataset.baseLabel+' — нужен API-ключ';
   });
   const current=modelSelector.selectedOptions[0];
   if(current?.disabled){
    const first=Array.from(modelSelector.options).find(option=>!option.disabled);
    if(first){modelSelector.value=first.value;setText(KEYS.model,first.value)}
   }
  }
  const provider=(modelSelector?.value||modelDefault).split(':')[0];
  const ready=!!configured[provider];
  const label=ready?'Подключено · '+(names[provider]||provider):'Gemini не подключён · проверь GEMINI_API_KEY в Railway';
  if(status)status.textContent=label;
  if(pill){pill.classList.toggle('ready',ready);const pillText=pill.querySelector('span');if(pillText)pillText.textContent=ready?names[provider]+' подключён':'AI не настроен'}
  renderModelPicker();
  syncTranslateModelSelector();
 }catch{
  if(status)status.textContent='Нет связи с AI-сервером';
  if(pill){pill.classList.remove('ready');const pillText=pill.querySelector('span');if(pillText)pillText.textContent='Нет связи'}
  renderModelPicker();
 }
}
checkConnection();
async function sendPanelPing(){
 if(!tg?.initData)return;
 try{await fetch(API.analytics,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'panel_ping',initData:tg.initData})})}catch{}
}
let adminAccessConfirmed=false;
let adminCheckAttempts=0;
async function registerOpen(){
 if(!tg?.initData){return}
 try{
  const response=await fetch(API.analytics,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'panel_open',initData:tg.initData}),cache:'no-store'});
  if(!response.ok)throw new Error('Admin access check failed');
  const data=await response.json();
  if(data.admin){
   adminAccessConfirmed=true;
   const adminItem=$('#adminNavItem');
   if(adminItem)adminItem.hidden=false;
   const ownerTag=$('#levelsOwnerTag');
   if(ownerTag)ownerTag.hidden=false;
   return;
  }
  adminAccessConfirmed=true;
 }catch(error){
  adminCheckAttempts++;
  if(adminCheckAttempts<12)setTimeout(registerOpen,Math.min(15000,1000*adminCheckAttempts));
 }
 sendPanelPing();
}
registerOpen();
setInterval(sendPanelPing,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){sendPanelPing();if(!adminAccessConfirmed)registerOpen()}});
window.addEventListener('pageshow',()=>{if(!adminAccessConfirmed)registerOpen()});
async function loadAdminStats(){
 const root=$('#adminStatsContent');if(!root)return;root.textContent='Загружаем статистику…';
 try{
  const response=await fetch(API.admin,{headers:{'X-Telegram-Init-Data':tg?.initData||''},cache:'no-store'});const data=await response.json();if(!response.ok)throw new Error(data.error||'Нет доступа');
  root.replaceChildren();const grid=document.createElement('div');grid.className='admin-stat-grid';
  [['Сейчас онлайн',data.onlineNow],['Всего уникальных пользователей',data.totalPeople],['Всего пользователей бота',data.botUsers],['Всего пользователей Mini App',data.panelUsers],['Всего запусков бота',data.botStarts],['Всего открытий Mini App',data.panelOpens],['Запуски бота сегодня',data.todayBotStarts],['Открытия Mini App сегодня',data.todayPanelOpens]].forEach(pair=>{const card=document.createElement('article');card.className='admin-stat-card';const label=document.createElement('span');label.textContent=pair[0];const value=document.createElement('strong');value.textContent=Number(pair[1]||0).toLocaleString('ru-RU');card.append(label,value);grid.append(card)});
  const note=document.createElement('p');note.className='settings-note';note.textContent='Онлайн обновляется автоматически. Счётчики запусков и пользователей ведутся с момента последнего запуска сервера.';
  const chart=document.createElement('section');chart.className='surface-card';const title=document.createElement('h3');title.textContent='Активность за 14 дней';chart.append(title);const bars=document.createElement('div');bars.className='admin-chart';const max=Math.max(1,...(data.days||[]).map(d=>Math.max(d.botStarts,d.panelOpens)));
  (data.days||[]).forEach(day=>{const item=document.createElement('div');item.className='admin-chart-day';item.title=day.date+' · бот: '+day.botStarts+' · панель: '+day.panelOpens;const columns=document.createElement('div');columns.className='admin-chart-bars';const a=document.createElement('i');a.style.height=Math.max(3,day.botStarts/max*100)+'%';const b=document.createElement('b');b.style.height=Math.max(3,day.panelOpens/max*100)+'%';const label=document.createElement('small');label.textContent=day.date.slice(5);columns.append(a,b);item.append(columns,label);bars.append(item)});
  chart.append(bars);root.append(grid,note,chart);
 }catch(error){root.textContent=error.message||'Не удалось загрузить статистику'}
}
async function adminApi(path,method='GET',payload=null){const headers={'X-Telegram-Init-Data':tg?.initData||''};if(payload)headers['Content-Type']='application/json';const response=await fetch(path,{method,headers,body:payload?JSON.stringify(payload):undefined,cache:'no-store'});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Ошибка управления ботом');return data}
async function loadAdminControl(){const root=$('#adminSystemStatus');if(!root)return;try{const data=await adminApi(API.adminControl);$('#adminMaintenanceToggle').checked=!!data.maintenance;$('#adminMaintenanceMessage').value=data.maintenanceMessage||'';root.replaceChildren();const rows=[['Telegram API',data.botConfigured?'Подключён':'Нет токена'],['Webhook',data.webhookConfigured?'Активен':'Не подключён'],['Кнопка «Открыть»',data.menuButtonConfigured?'Настроена':'Не настроена'],['Пользователи',Number(data.knownUsers||0).toLocaleString('ru-RU')],['Хранение памяти',data.memoryStore||'Локально'],['Gemini',data.providers?.gemini?'Подключён':'Нет ключа']];rows.forEach(([label,value])=>{const row=document.createElement('div');row.className='admin-status-row';const a=document.createElement('span');a.textContent=label;const b=document.createElement('b');b.textContent=value;row.append(a,b);root.append(row)})}catch(error){root.textContent=error.message||'Не удалось проверить сервисы'}}
on('#adminSetMenuButton','click',async()=>{const b=$('#adminSetMenuButton');b.disabled=true;try{const d=await adminApi(API.adminMenu,'POST',{});toast('Кнопка «Открыть» настроена');if(d.url)$('#adminBroadcastResult').textContent='Mini App: '+d.url;await loadAdminControl()}catch(e){toast(e.message)}finally{b.disabled=false}});
on('#adminSaveMaintenance','click',async()=>{const b=$('#adminSaveMaintenance');b.disabled=true;try{const d=await adminApi(API.adminMaintenance,'POST',{enabled:$('#adminMaintenanceToggle').checked,message:$('#adminMaintenanceMessage').value.trim()});toast(d.maintenance?'Технический режим включён':'Бот открыт');await loadAdminControl()}catch(e){toast(e.message)}finally{b.disabled=false}});
on('#adminBroadcastButton','click',async()=>{const text=$('#adminBroadcastText').value.trim();if(!text){toast('Напиши текст рассылки');return}if(!confirm('Отправить это сообщение всем известным пользователям бота?'))return;const b=$('#adminBroadcastButton');b.disabled=true;try{const d=await adminApi(API.adminBroadcast,'POST',{text});$('#adminBroadcastResult').textContent='Отправлено: '+d.sent+' · ошибок: '+d.failed+' · всего: '+d.total;$('#adminBroadcastText').value='';toast('Рассылка завершена')}catch(e){toast(e.message)}finally{b.disabled=false}});
on('#adminRefresh','click',()=>{loadAdminStats();loadAdminControl()});
setInterval(()=>{if($('#view-admin')?.classList.contains('active'))loadAdminStats()},30000);
function readTasks(){tasks=read(KEYS.tasks,[]);if(!Array.isArray(tasks))tasks=[]}
function saveTasks(){write(KEYS.tasks,tasks);renderTasks()}
function renderTasks(){
 const list=$('#taskList');list.replaceChildren();const done=tasks.filter(t=>t.done).length;$('#taskCount').textContent=tasks.length+' задач';$('#miniTaskSummary').textContent=tasks.length?done+' из '+tasks.length+' выполнено · '+(tasks.length-done)+' осталось':'Пока нет задач. Добавь первую.';
 if(!tasks.length){const p=document.createElement('p');p.className='empty-state';p.textContent='Пока задач нет. Добавь первую.';list.append(p);return}
 tasks.forEach(item=>{const row=document.createElement('label');row.className='task-item'+(item.done?' done':'');const check=document.createElement('input');check.type='checkbox';check.checked=!!item.done;check.addEventListener('change',()=>{item.done=check.checked;saveTasks();if(item.done)window.VortexLevels?.award('task_done')});const text=document.createElement('span');text.textContent=item.text;const del=document.createElement('button');del.type='button';del.className='task-delete';del.textContent='×';del.setAttribute('aria-label','Удалить задачу');del.addEventListener('click',e=>{e.preventDefault();tasks=tasks.filter(t=>t.id!==item.id);saveTasks()});row.append(check,text,del);list.append(row)});
}
on('#taskForm','submit',e=>{e.preventDefault();const input=$('#taskInput');const text=input.value.trim();if(!text)return;tasks.unshift({id:'t'+Date.now()+Math.random().toString(36).slice(2,5),text:text,done:false});input.value='';saveTasks()});
renderTasks();
let timerSeconds=1500,timerId=null;
function updateTimer(){const m=String(Math.floor(timerSeconds/60)).padStart(2,'0'),s=String(timerSeconds%60).padStart(2,'0');$('#timerText').textContent=m+':'+s;$('#timerStatus').textContent=timerId?'Фокус-сессия идёт. Ты справишься.':'Один спокойный шаг за раз.'}
on('#timerToggle','click',()=>{if(timerId){clearInterval(timerId);timerId=null;$('#timerToggle').textContent='Продолжить'}else{if(timerSeconds<=0)timerSeconds=1500;timerId=setInterval(()=>{timerSeconds--;updateTimer();if(timerSeconds<=0){clearInterval(timerId);timerId=null;$('#timerToggle').textContent='Начать заново';toast('Фокус-сессия завершена!');window.VortexLevels?.award('focus_session')}},1000);$('#timerToggle').textContent='Пауза'}updateTimer()});
on('#timerReset','click',()=>{if(timerId)clearInterval(timerId);timerId=null;timerSeconds=1500;$('#timerToggle').textContent='Начать';updateTimer()});
const ideas=['Запиши идею, которую давно откладывал.','Посмотри на привычную задачу под новым углом.','Выдели 10 минут на то, что давно хотел изучить.','Преврати одну мысль в конкретный следующий шаг.','Сделай паузу и выбери одну главную цель на сегодня.','Начни с маленького действия — не жди идеального момента.'];
on('#newIdeaButton','click',()=>{$('#ideaText').textContent=ideas[Math.floor(Math.random()*ideas.length)]});
on('#resetMindButton','click',()=>toast('Сделай глубокий вдох. Ты можешь продолжить в своём темпе.'));
async function translateText(){
 const source=$('#translateInput').value.trim();if(!source){toast('Введи текст для перевода');return}
 const button=$('#translateButton');button.disabled=true;button.textContent='Перевожу…';$('#translationOutput').textContent='Выполняется перевод…';
 try{const response=await fetch(API.chat,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:translateModelSelector?.value||modelSelector?.value||modelDefault,messages:[{role:'user',text:'Переведи следующий текст на '+$('#translateTarget').value+'. Сохрани смысл, стиль и форматирование. Верни только перевод.\n\n'+source}],instructions:'Ты профессиональный переводчик. Не добавляй комментарии, только перевод.',initData:tg?.initData||''})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Ошибка сервера');$('#translationOutput').textContent=censorVortexText(data.text||'Пустой ответ');window.VortexLevels?.award('translate')}catch(error){$('#translationOutput').textContent='Не удалось перевести: '+error.message+(/balance|quota|кредит|баланс/i.test(error.message)?'\\n\\nВыбери другую AI-модель в поле «AI-модель» выше.':'')}finally{button.disabled=false;button.textContent='Перевести ↗'}
}
on('#translateButton','click',translateText);
on('#copyTranslation','click',()=>copyText($('#translationOutput').textContent));
function renderProjects(){
 const root=$('#projectsGrid');root.replaceChildren();$('#homeProjectList').replaceChildren();
 if(!projects.length){const p=document.createElement('p');p.textContent='Создай отдельное пространство для своей идеи.';$('#homeProjectList').append(p);const empty=document.createElement('p');empty.className='empty-state';empty.textContent='Пока проектов нет. Создай первый.';root.append(empty);return}
 projects.forEach(project=>{const card=document.createElement('article');card.className='project-card';const h=document.createElement('h3');h.textContent=project.name;const p=document.createElement('p');p.textContent=project.description||'Личное рабочее пространство';const del=document.createElement('button');del.className='danger-button';del.type='button';del.textContent='Удалить';del.addEventListener('click',()=>{if(!confirm('Удалить проект «'+project.name+'»?'))return;projects=projects.filter(x=>x.id!==project.id);write(KEYS.projects,projects);renderProjects()});card.append(h,p,del);root.append(card)});
 const first=document.createElement('p');first.textContent=projects.length+' '+(projects.length===1?'проект':projects.length<5?'проекта':'проектов')+' в твоём пространстве.';$('#homeProjectList').append(first);
}
on('#createProjectButton','click',()=>{const name=prompt('Название проекта');if(!name?.trim())return;projects.unshift({id:'p'+Date.now(),name:name.trim().slice(0,50),description:'Личное рабочее пространство'});write(KEYS.projects,projects);renderProjects();toast('Проект создан');window.VortexLevels?.award('project_created')});
renderProjects();
function applyDashboard(){
 const grid=$('#toolGrid');dashboard.forEach(item=>{const el=$('[data-dashboard-card="'+item.id+'"]');if(el)el.hidden=!!item.hidden});
 const hero=$('[data-dashboard-card="hero"]');const bottom=$('.dashboard-bottom');const ordered=dashboard.map(x=>x.id);
 if(grid){dashboard.filter(x=>['assistant','study','planner','translate','secretary','play'].includes(x.id)).forEach(item=>{const el=$('[data-dashboard-card="'+item.id+'"]');if(el)grid.append(el)})}
 if(bottom){['tasks','projects'].forEach(id=>{const el=$('[data-dashboard-card="'+id+'"]');if(el)bottom.append(el)})}
 if(hero)hero.hidden=!!dashboard.find(x=>x.id==='hero')?.hidden;
}
applyDashboard();
syncAppearanceUI();
on('#deviceLayout','change',e=>{appearance.device=e.target.value;saveAppearance('Плотность интерфейса обновлена')});
on('#fontScale','change',e=>{appearance.font=e.target.value;saveAppearance('Размер текста обновлён')});
on('#reduceMotion','change',e=>{appearance.reduceMotion=e.target.checked;saveAppearance(e.target.checked?'Анимация уменьшена':'Анимация включена')});

function activateSettingsTab(tab){
 const allowed=['design','ai','data'];
 if(!allowed.includes(tab))return;
 document.querySelectorAll('[data-settings-tab]').forEach(item=>{
  const active=item.dataset.settingsTab===tab;
  item.classList.toggle('active',active);
  item.setAttribute('aria-selected',String(active));
  item.setAttribute('tabindex',active?'0':'-1');
 });
 document.querySelectorAll('[data-settings-panel]').forEach(panel=>{
  const active=panel.dataset.settingsPanel===tab;
  panel.classList.toggle('active',active);
  panel.hidden=!active;
 });
}
document.addEventListener('click',event=>{
 const button=event.target instanceof Element?event.target.closest('[data-settings-tab]'):null;
 if(!button)return;
 event.preventDefault();
 activateSettingsTab(button.dataset.settingsTab);
});
document.addEventListener('keydown',event=>{
 const button=event.target instanceof Element?event.target.closest('[data-settings-tab]'):null;
 if(!button||!['ArrowLeft','ArrowRight'].includes(event.key))return;
 event.preventDefault();
 const tabs=Array.from(document.querySelectorAll('[data-settings-tab]'));
 const index=tabs.indexOf(button);
 const next=tabs[(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
 activateSettingsTab(next.dataset.settingsTab);
 next.focus();
});
activateSettingsTab(document.querySelector('.settings-tab.active')?.dataset.settingsTab||'design');
function syncPrefsUI(){$('#prefLanguage').value=prefs.language;$('#prefStyle').value=prefs.style;$('#prefDetail').value=prefs.detail;$('#customInstructions').value=prefs.instructions;$('#aiTemperature').value=String(prefs.temperature??0.7);$('#aiTemperatureValue').textContent=Number(prefs.temperature??0.7).toFixed(1);$('#saveChatHistory').checked=prefs.saveHistory}
syncPrefsUI();
on('#aiTemperature','input',e=>{$('#aiTemperatureValue').textContent=Number(e.target.value).toFixed(1)});
on('#saveAIPrefs','click',()=>{prefs={...prefs,language:$('#prefLanguage').value,style:$('#prefStyle').value,detail:$('#prefDetail').value,instructions:$('#customInstructions').value.trim().slice(0,1200),temperature:Math.max(0,Math.min(1.5,Number($('#aiTemperature').value)||0))};write(KEYS.prefs,prefs);toast('Настройки AI сохранены')});
on('#saveChatHistory','change',e=>{prefs.saveHistory=e.target.checked;write(KEYS.prefs,prefs);if(!prefs.saveHistory){remove(KEYS.history);remove('vortex-chat');clearCloudChats()}else saveChats();toast(prefs.saveHistory?'История будет сохраняться':'История больше не сохраняется')});
function renderPersonalProfile(){
 const name=savedNameState||tgUser?.first_name||'Пользователь VORTEX';
 $('#profileNameEdit').value=name;
 $('#profileDisplayName').textContent=name;
 $('#profileTelegramName').textContent=tgUser?.username?'@'+tgUser.username:(tg?'Telegram Mini App':'Локальный профиль');
 $('#profilePlatform').textContent=tg?'Telegram Mini App':'Локальный предпросмотр';
 $('#profileUsername').textContent=tgUser?.username?'@'+tgUser.username:'Не указан';
 $('#profileChatStat').textContent=String(conversations.length);
 $('#profileTaskStat').textContent=String(tasks.length);
 $('#profileProjectStat').textContent=String(projects.length);
}
on('#savePersonalProfile','click',()=>{
 const name=$('#profileNameEdit').value.trim().slice(0,24)||'Пользователь VORTEX';
 savedNameState=name;setText(KEYS.name,name);
 updateProfileUI();renderPersonalProfile();toast('Личный профиль сохранён');
});
on('#copyPersonalProfile','click',async()=>{
 const name=savedNameState||tgUser?.first_name||'Пользователь VORTEX';
 const card=['VORTEX AI — ЛИЧНЫЙ ПРОФИЛЬ','Имя: '+name].join('\n');
 try{await navigator.clipboard.writeText(card);toast('Карточка профиля скопирована')}catch{toast('Не удалось скопировать карточку')}
});

function exportSettings(){
 const data={format:'vortex-settings',version:3,profile:getText(KEYS.name,''),bio:getText(KEYS.bio,''),status:getText(KEYS.status,''),goal:getText(KEYS.goal,''),prefs:prefs,dashboard:dashboard,tasks:tasks,projects:projects,conversations:prefs.saveHistory?conversations:[],theme:'dark-premium',exportedAt:new Date().toISOString()};
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='vortex-ai-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
on('#exportSettings','click',()=>{exportSettings();toast('Экспорт настроек подготовлен')});
on('#importSettings','click',()=>$('#importSettingsFile').click());
on('#importSettingsFile','change',async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>8*1024*1024)throw new Error('Резервная копия больше 8 МБ');const data=JSON.parse(await file.text());if(data.format!=='vortex-settings'||![1,2,3].includes(data.version))throw new Error('Неверный формат файла');if(typeof data.profile==='string')setText(KEYS.name,data.profile.slice(0,24));if(typeof data.bio==='string')setText(KEYS.bio,data.bio.slice(0,240));if(typeof data.status==='string')setText(KEYS.status,data.status.slice(0,60));if(typeof data.goal==='string')setText(KEYS.goal,data.goal.slice(0,120));if(data.prefs&&typeof data.prefs==='object')write(KEYS.prefs,{...defaults,...data.prefs});if(Array.isArray(data.dashboard))write(KEYS.layout,cardDefaults.map(x=>({...x,...(data.dashboard.find(y=>y.id===x.id)||{})})));if(Array.isArray(data.tasks))write(KEYS.tasks,data.tasks.slice(0,500));if(Array.isArray(data.projects))write(KEYS.projects,data.projects.slice(0,200));if(Array.isArray(data.conversations)&&data.prefs?.saveHistory!==false)write(KEYS.history,data.conversations.filter(c=>c&&typeof c.id==='string'&&Array.isArray(c.messages)).slice(0,100));toast('Резервная копия импортирована. Обновляю…');setTimeout(()=>location.reload(),350)}catch(error){toast(error.message||'Не удалось импортировать настройки')}finally{e.target.value=''}});
on('#clearChatHistory','click',()=>{if(!confirm('Удалить все сохранённые диалоги на этом устройстве?'))return;conversations=[];activeId=null;activeChat=null;chatHistory=[];remove(KEYS.history);remove('vortex-chat');clearCloudChats();renderHistory();renderChat();toast('История очищена')});
on('#resetAllSettings','click',()=>{if(!confirm('Сбросить профиль, настройки и локальные данные VORTEX?'))return;Object.values(KEYS).forEach(remove);remove('vortex-chat');remove('vortex-theme');remove('vortex-dashboard');clearCloudChats().finally(()=>location.reload())});
const legalDocuments={
 faq:{title:'Частые вопросы',html:`
  <h3>Что такое VORTEX AI?</h3><p>VORTEX AI — AI-ассистент для вопросов, идей, текстов, программирования, анализа и повседневных задач.</p>
  <h3>Как начать общение?</h3><p>Открой чат, выбери доступную AI-модель, напиши запрос и отправь сообщение. Чем яснее цель и исходные данные, тем полезнее будет ответ.</p>
  <h3>Почему модели отвечают по-разному?</h3><p>У разных моделей отличаются возможности, стиль и ограничения. Ответ также зависит от формулировки запроса и контекста диалога.</p>
  <h3>Может ли AI ошибаться?</h3><p>Да. AI может неверно понять запрос, допустить фактическую или техническую ошибку либо выдать устаревшую информацию. Проверяй важные сведения и тестируй предложенный код перед использованием.</p>
  <h3>Можно ли отправлять файлы или изображения?</h3><p>Если в чате доступна кнопка прикрепления, можно отправить поддерживаемый файл или изображение. Возможность обработки зависит от выбранной модели.</p>
  <h3>Где хранится история?</h3><p>В обычном браузере история сохраняется в локальном хранилище устройства. Если открыть приложение внутри Telegram и включено сохранение истории, диалоги также могут синхронизироваться через Telegram CloudStorage. Историю можно очистить в настройках; облачные данные Telegram удаляются отдельным запросом из приложения.</p>
  <h3>Почему AI иногда недоступен?</h3><p>Возможны временные сбои сервиса, ограничения выбранной модели, отсутствие доступной квоты или проблемы с подключением. Попробуй повторить запрос позже или выбрать другую доступную модель.</p>
  <h3>VORTEX AI бесплатный?</h3><p>Доступность функций зависит от текущей конфигурации сервиса и подключённых AI-провайдеров. Условия и лимиты могут меняться; если перед запросом показывается цена или лимит, ориентируйся на эту информацию.</p>
  <h3>Куда сообщить об ошибке?</h3><p>Сохрани текст ошибки и опиши, что делал перед её появлением. Не прикладывай пароли, API-ключи, коды входа и другие секретные данные.</p>`},
 terms:{title:'Пользовательское соглашение',html:`
  <p><strong>Информационная редакция VORTEX AI. Дата публикации: 29 ноября 2026 года.</strong></p>
  <p>Используя VORTEX AI, вы подтверждаете, что ознакомились с этими условиями. Если вы не согласны с ними, пожалуйста, не используйте сервис.</p>
  <h3>1. Назначение сервиса</h3><p>VORTEX AI предоставляет интерфейс для взаимодействия с моделями искусственного интеллекта и вспомогательные функции. Доступность функций, моделей и лимитов может изменяться, ограничиваться или временно приостанавливаться.</p>
  <h3>2. Использование AI</h3><p>Ответы генерируются автоматическими системами и могут содержать ошибки, неточности, неполные или устаревшие сведения. Ответы не являются гарантией результата и не заменяют профессиональную юридическую, медицинскую, финансовую или иную специализированную консультацию. Самостоятельно проверяйте важные решения и факты.</p>
  <h3>3. Правила пользователя</h3><p>Запрещено использовать сервис для нарушения закона, причинения вреда, обмана, нарушения прав других лиц, распространения вредоносного кода или попыток получить несанкционированный доступ к системам и данным. Не отправляйте через чат пароли, платёжные данные, секретные ключи и другую информацию, раскрытие которой может причинить вам вред.</p>
  <h3>4. Контент и результаты</h3><p>Вы отвечаете за содержание отправляемых запросов и за то, как используете полученные результаты. Перед публикацией или коммерческим использованием результата проверьте его точность, права третьих лиц и применимые ограничения выбранного AI-провайдера.</p>
  <h3>5. Доступность и ограничения</h3><p>Сервис предоставляется в текущем виде. Мы не обещаем непрерывную работу, отсутствие ошибок или совместимость со всеми устройствами и моделями. Доступ может быть ограничен для защиты сервиса, пользователей или инфраструктуры.</p>
  <h3>6. Ответственность</h3><p>В пределах, допускаемых применимым законодательством, сервис не гарантирует пригодность AI-ответов для конкретной цели. Ничто в этом документе не ограничивает права потребителей или иные права, которые нельзя ограничить по закону.</p>
  <h3>7. Изменения условий</h3><p>Условия могут обновляться вместе с развитием сервиса. Актуальная версия публикуется в этом разделе. Продолжая пользоваться сервисом после публикации изменений, вы принимаете обновлённые условия в той мере, в какой это допускается законом.</p>
  <p class="legal-note">Для полной юридической версии владельцу необходимо добавить юридическое наименование и адрес оператора, контакт для обращений, применимое право, порядок разрешения споров и другие обязательные сведения. Это базовый проект условий, а не индивидуальная юридическая консультация.</p>`},
 privacy:{title:'Политика конфиденциальности',html:`
  <p><strong>Информационная редакция VORTEX AI. Дата публикации: 29 ноября 2026 года.</strong></p>
  <p>Эта политика объясняет, какие данные могут обрабатываться при использовании VORTEX AI и как с ними обращаться. Политика описывает основные потоки данных сервиса; владелец должен обновлять её при изменении поставщиков, настроек и сроков хранения.</p>
  <h3>1. Какие данные обрабатываются</h3><ul><li>Текст запросов, ответы AI, история диалогов и файлы или изображения, которые вы сами отправляете.</li><li>Настройки интерфейса, выбранная модель и другие параметры, которые сохраняются в браузере.</li><li>Технические данные, необходимые для работы, защиты и диагностики сервиса, например сведения о запросах и событиях открытия приложения.</li><li>Если сервис используется внутри Telegram — технические данные Telegram Mini App, необходимые для проверки сессии.</li></ul>
  <h3>2. Как используются данные</h3><p>Сообщения передаются с сервера VORTEX выбранному AI-провайдеру для формирования ответа. Поэтому запросы могут обрабатываться этим провайдером согласно его собственным условиям и политике конфиденциальности. Не отправляйте данные, которые не хотите передавать стороннему AI-провайдеру.</p>
  <h3>3. Где хранится история</h3><p>В обычном браузере история чатов и настройки сохраняются в локальном хранилище на вашем устройстве. Если вы открываете VORTEX AI внутри Telegram и включено сохранение истории, диалоги могут дополнительно сохраняться в Telegram CloudStorage и быть связаны с вашим аккаунтом Telegram. Данные Telegram CloudStorage обрабатываются Telegram по его правилам. Вы можете очистить историю через настройки приложения; очистка данных браузера может удалить локальную копию.</p>
  <h3>4. Передача третьим лицам</h3><p>Для генерации ответов содержание запросов передаётся выбранному AI-провайдеру. Telegram обрабатывает данные в рамках своей платформы, если вы открываете приложение через Telegram. Инфраструктура приложения размещается на Railway; для сохранения истории Telegram-бота может использоваться Supabase. Эти поставщики обрабатывают данные в соответствии со своими условиями и политиками. Не отправляйте чужие персональные данные без законного основания.</p>
  <h3>5. Сроки хранения и безопасность</h3><p>Локальная история хранится до её удаления пользователем или очистки хранилища браузера. История в Telegram CloudStorage хранится по правилам Telegram до её удаления. История личного Telegram-бота может храниться в Supabase (до 50 последних сообщений контекста на чат); срок хранения зависит от конфигурации базы и должен быть установлен владельцем. Технические журналы и данные AI-провайдеров могут иметь собственные сроки хранения по правилам поставщиков. Мы применяем разумные технические меры защиты, но передача данных через интернет не может быть гарантированно безопасной на 100%.</p>
  <h3>6. Ваши возможности</h3><p>Вы можете не отправлять персональные или конфиденциальные сведения, отключить сохранение истории (если такая настройка доступна), удалить локальные диалоги и настройки через приложение. Запросы о доступе, исправлении или удалении данных, которые могут находиться у оператора или поставщиков, следует направлять оператору сервиса после публикации его контактных данных.</p>
  <h3>7. Дети</h3><p>Сервис не предназначен для самостоятельного использования детьми младше возраста, разрешённого применимым законодательством. Не отправляйте через сервис персональные данные детей без надлежащего разрешения.</p>
  <h3>8. Контакты и обновления</h3><p>Контакт оператора по вопросам конфиденциальности должен быть добавлен владельцем сервиса до публичного запуска. Политика может обновляться; актуальная редакция размещается в этом разделе.</p>
  <p class="legal-note">Важно: этот текст не является подтверждением соответствия GDPR или другим законам. Владельцу необходимо указать оператора и его контакты, правовые основания и сроки обработки, порядок реализации прав пользователей, сведения о международной передаче данных и контакты надзорного органа. Перед запуском для пользователей из ЕС владелец должен заполнить сведения об операторе, правовые основания обработки, сроки хранения, порядок реализации прав и контакты надзорного органа, а также проверить договоры с AI-провайдерами.</p>`}
};
const legalDialog=$('#legalDialog');
const legalTitle=$('#legalTitle');
const legalBody=$('#legalBody');
Array.from(document.querySelectorAll('[data-legal]')).forEach(button=>button.addEventListener('click',()=>{
 const doc=legalDocuments[button.dataset.legal];if(!doc||!legalDialog||!legalBody)return;
 legalTitle.textContent=doc.title;legalBody.innerHTML=doc.html;
 if(typeof legalDialog.showModal==='function')legalDialog.showModal();
}));
on('#legalClose','click',()=>legalDialog?.close());
on('#legalDialog','click',event=>{if(event.target===legalDialog)legalDialog.close()});


// VORTEX Studio: local-first personal tools and AI-assisted creative prompts.
const STUDIO_KEYS={habits:'vortex-studio-habits',journal:'vortex-studio-journal',budget:'vortex-studio-budget',avatar:'vortex-studio-avatar'};
let studioHabits=read(STUDIO_KEYS.habits,[]);if(!Array.isArray(studioHabits))studioHabits=[];
let studioJournal=read(STUDIO_KEYS.journal,[]);if(!Array.isArray(studioJournal))studioJournal=[];
let studioBudget=read(STUDIO_KEYS.budget,[]);if(!Array.isArray(studioBudget))studioBudget=[];
const quizBank=[
 {q:'Какой язык чаще всего используют для интерактивности в браузере?',a:['Python','JavaScript','SQL'],correct:1,why:'JavaScript работает прямо в браузере и управляет интерактивностью страниц.'},
 {q:'Что помогает надёжнее запоминать материал?',a:['Повторение с интервалами','Читать один раз всю ночь','Не проверять себя'],correct:0,why:'Интервальное повторение помогает закреплять знания надолго.'},
 {q:'Что лучше сделать с большой задачей?',a:['Откладывать её','Разбить на небольшие шаги','Делать всё одновременно'],correct:1,why:'Небольшие конкретные шаги упрощают старт и помогают видеть прогресс.'},
 {q:'Что такое HTML?',a:['Язык разметки веб-страниц','База данных','Графический редактор'],correct:0,why:'HTML задаёт структуру содержимого веб-страницы.'}
];let quizIndex=0;
function renderQuiz(){const q=quizBank[quizIndex%quizBank.length];$('#academyQuestion').textContent=q.q;const root=$('#academyOptions');root.replaceChildren();q.a.forEach((answer,i)=>{const b=document.createElement('button');b.type='button';b.dataset.quizAnswer=String(i);b.textContent=answer;root.append(b)});$('#academyFeedback').textContent='Выбери ответ — здесь нет штрафов за ошибки.'}
function renderHabits(){const root=$('#habitList');if(!root)return;root.replaceChildren();if(!studioHabits.length){const p=document.createElement('p');p.className='studio-empty';p.textContent='Добавь привычку, которую хочешь попробовать.';root.append(p);return}studioHabits.forEach(item=>{const row=document.createElement('label');row.className='studio-habit-row';const check=document.createElement('input');check.type='checkbox';check.checked=!!item.done;check.addEventListener('change',()=>{item.done=check.checked;write(STUDIO_KEYS.habits,studioHabits);renderHabits();if(item.done)window.VortexLevels?.award('habit_done')});const span=document.createElement('span');span.textContent=item.name;span.className=item.done?'is-done':'';const del=document.createElement('button');del.type='button';del.textContent='×';del.setAttribute('aria-label','Удалить привычку');del.addEventListener('click',()=>{studioHabits=studioHabits.filter(x=>x.id!==item.id);write(STUDIO_KEYS.habits,studioHabits);renderHabits()});row.append(check,span,del);root.append(row)})}
function renderJournal(){const root=$('#journalEntries');if(!root)return;root.replaceChildren();studioJournal.slice(0,4).forEach(entry=>{const item=document.createElement('article');item.className='journal-entry';const date=document.createElement('small');date.textContent=new Date(entry.at).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'});const p=document.createElement('p');p.textContent=entry.text;item.append(date,p);root.append(item)})}
function renderBudget(){const balance=studioBudget.reduce((sum,x)=>sum+(x.type==='plus'?1:-1)*x.amount,0);$('#budgetBalance').textContent=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(balance);const root=$('#budgetEntries');root.replaceChildren();studioBudget.slice(0,6).forEach(entry=>{const row=document.createElement('div');row.className='budget-entry';const label=document.createElement('span');label.textContent=entry.label;const amount=document.createElement('b');amount.textContent=(entry.type==='plus'?'+':'−')+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(entry.amount);amount.className=entry.type==='plus'?'income':'expense';row.append(label,amount);root.append(row)})}
function renderStudioAvatar(){const avatar=read(STUDIO_KEYS.avatar,'🌌');$$('[data-avatar]').forEach(b=>b.classList.toggle('selected',b.dataset.avatar===avatar));$('#avatarStatus').textContent='Текущий образ: '+avatar}
function renderStudio(){renderQuiz();renderHabits();renderJournal();renderBudget();renderStudioAvatar();const journal=$('#journalInput');if(journal)journal.value=''}
on('#habitForm','submit',e=>{e.preventDefault();const input=$('#habitInput'),name=input.value.trim();if(!name)return;if(studioHabits.length>=30){toast('Можно добавить до 30 привычек');return}studioHabits.unshift({id:'h'+Date.now(),name,done:false});write(STUDIO_KEYS.habits,studioHabits);input.value='';renderHabits()});
on('#saveJournal','click',()=>{const input=$('#journalInput'),value=input.value.trim();if(!value){toast('Сначала напиши заметку');return}studioJournal.unshift({id:'j'+Date.now(),text:value.slice(0,5000),at:Date.now()});studioJournal=studioJournal.slice(0,100);write(STUDIO_KEYS.journal,studioJournal);input.value='';$('#journalStatus').textContent='Сохранено локально';renderJournal();toast('Заметка сохранена на устройстве');window.VortexLevels?.award('journal_entry')});
on('#budgetForm','submit',e=>{e.preventDefault();const label=$('#budgetLabel').value.trim(),amount=Number($('#budgetAmount').value),type=$('#budgetType').value;if(!label||!Number.isFinite(amount)||amount<=0||amount>10000000){toast('Проверь название и сумму');return}studioBudget.unshift({id:'b'+Date.now(),label,amount,type,at:Date.now()});studioBudget=studioBudget.slice(0,200);write(STUDIO_KEYS.budget,studioBudget);$('#budgetLabel').value='';$('#budgetAmount').value='';renderBudget()});
on('#academyNext','click',()=>{quizIndex=(quizIndex+1)%quizBank.length;renderQuiz()});
on('#academyOptions','click',e=>{const b=e.target.closest('[data-quiz-answer]');if(!b)return;const q=quizBank[quizIndex%quizBank.length],correct=Number(b.dataset.quizAnswer)===q.correct;$('#academyFeedback').textContent=(correct?'Верно! ':'Почти! ')+q.why;$('[data-quiz-answer]').forEach(x=>{x.disabled=true;if(Number(x.dataset.quizAnswer)===q.correct)x.classList.add('correct')});if(correct)window.VortexLevels?.award('quiz_correct')});
on('#avatarChoices','click',e=>{const b=e.target.closest('[data-avatar]');if(!b)return;write(STUDIO_KEYS.avatar,b.dataset.avatar);renderStudioAvatar();toast('Аватар обновлён')});
on('#studioSearch','input',e=>{const q=e.target.value.trim().toLocaleLowerCase('ru');$$('[data-studio-key]').forEach(card=>{card.hidden=!card.textContent.toLocaleLowerCase('ru').includes(q)})});
on('#studioGrid','click',e=>{const b=e.target.closest('[data-studio-prompt]');if(!b)return;const type=b.dataset.studioPrompt;const fields={mindmap:['mindmapTopic','Составь подробную карту мыслей по теме: '],creative:['creativeTopic','Предложи креативные идеи по теме: '],code:['codeTopic','Помоги создать учебный мини-проект и объясни код пошагово. Тема: ']};const [id,prefix]=fields[type];const topic=$('#'+id).value.trim();if(!topic){toast('Сначала напиши тему');$('#'+id).focus();return}navigate('assistant');sendToAI(prefix+topic+(type==='mindmap'?'. Дай центральную тему, ветви, подпункты и связи в понятной иерархии.':type==='creative'?'. Предложи несколько оригинальных вариантов и помоги выбрать лучший.':'. Начни с плана, затем дай код и объясни его простыми словами.'))});
on('#view-studio','click',e=>{const nav=e.target.closest('[data-view]');if(nav&&nav.dataset.view==='studio')renderStudio()});

const originalNavigate=navigate;

renderHistory();renderChat();updateChatMode();
loadCloudChats();
})();