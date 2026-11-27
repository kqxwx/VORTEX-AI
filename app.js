(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const tg=window.Telegram?.WebApp;
if(tg){tg.ready();tg.expand();try{tg.setHeaderColor('#070914');tg.setBackgroundColor('#070914')}catch(e){}}
const user=tg?.initDataUnsafe?.user;
const savedName=localStorage.getItem('vortex-name')||user?.first_name||'';
const displayName=savedName||'Пользователь VORTEX';
const initial=(displayName[0]||'V').toUpperCase();
['#sideName','#profileName'].forEach(s=>$(s).textContent=displayName);
$('#welcomeName').textContent=savedName?'с возвращением, '+savedName:'в VORTEX AI';
['#sideAvatar','#topAvatar','#profileAvatar'].forEach(s=>$(s).textContent=initial);
$('#nameInput').value=savedName;
$('#platformValue').textContent=tg?'Telegram Mini App':'Web preview';
$('#todayLabel').textContent=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(new Date());
const modelSelector=$('#modelSelector');
const legacyModel=localStorage.getItem('vortex-model')||'gemini:gemini-3.5-flash-lite';
const savedModel=legacyModel.startsWith('gemini:')||legacyModel.startsWith('openai:')?legacyModel:('gemini:'+legacyModel);
if(modelSelector){
  modelSelector.value=[...modelSelector.options].some(o=>o.value===savedModel)?savedModel:'gemini:gemini-3.5-flash-lite';
  modelSelector.addEventListener('change',()=>{
    localStorage.setItem('vortex-model',modelSelector.value);
    const option=modelSelector.selectedOptions[0];
    toast('AI-движок выбран: '+option.textContent.trim());
  });
}
let toastTimer;
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2500)}
const titles={home:'Обзор',assistant:'AI Ассистент',study:'Обучение',planner:'Планировщик',translate:'Переводчик',documents:'Документы',play:'Развлечения',settings:'Настройки'};
function navigate(view){if(!titles[view])return;if(view==='settings'&&typeof showSettingsTab==='function')showSettingsTab('design');$$('.view').forEach(el=>el.classList.toggle('active',el.id==='view-'+view));$('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));$('#crumbCurrent').textContent=titles[view];window.scrollTo({top:0,behavior:'smooth'});if(tg)tg.BackButton[view==='home'?'hide':'show']()}
document.addEventListener('click',e=>{const target=e.target.closest('[data-view]');if(target){e.preventDefault();navigate(target.dataset.view)}});
tg?.BackButton?.onClick(()=>navigate('home'));
$('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{$('#chatInput').value=b.dataset.prompt;$('#chatInput').focus()}));
const chatHistory=[];
let attachedImage=null;
function renderChat(){
 const box=$('#chatMessages');box.innerHTML='';
 if(!chatHistory.length){const welcome=document.createElement('div');welcome.className='chat-welcome';welcome.innerHTML='<div class="empty-orb">✳</div><h2>С чего начнём?</h2><p>Я помогу с вопросами, учёбой, текстами, идеями и файлами.</p>';box.append(welcome);return}
 chatHistory.forEach((m)=>{const row=document.createElement('div');row.className='chat-message '+m.role;const bubble=document.createElement('div');bubble.className='chat-bubble';bubble.textContent=m.text;row.append(bubble);if(m.role==='model'){const speak=document.createElement('button');speak.type='button';speak.className='speak-button';speak.textContent='🔊 Озвучить';speak.addEventListener('click',()=>{if(!('speechSynthesis' in window)){toast('Озвучивание не поддерживается');return}speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(m.text))});row.append(speak)}box.append(row)});
 box.scrollTop=box.scrollHeight;
}
async function sendToAI(textOverride){
 const input=$('#chatInput');const text=(textOverride??input.value).trim();
 if(!text&&!attachedImage){toast('Напиши вопрос или прикрепи фото');return}
 if(text||attachedImage){chatHistory.push({role:'user',text:text||'Проанализируй это изображение.'});input.value=''}
 const image=attachedImage;attachedImage=null;$('#chatAttachmentLabel').hidden=true;$('#chatAttachmentLabel').textContent='';
 renderChat();
 const send=$('#chatForm button[type="submit"]');send.disabled=true;send.textContent='…';
 const pending=document.createElement('div');pending.className='chat-message model';pending.id='aiPending';pending.innerHTML='<div class="chat-bubble typing">VORTEX AI думает…</div>';$('#chatMessages').append(pending);
 try{
  let imagePayload=null;
  if(image){const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(image)});imagePayload={mimeType:image.type,data:String(dataUrl).split(',')[1]}}
  const response=await fetch('https://vortex-ai-production-202dd523.up.railway.app/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:modelSelector?.value||'gemini:gemini-3.5-flash-lite',messages:chatHistory.slice(-20).map((m,i)=>({role:m.role,text:(i===chatHistory.length-1&&m.role==='user'?('Следуй моим настройкам ответа: язык — '+aiPrefs.language+'; стиль — '+aiPrefs.style+'; подробность — '+aiPrefs.detail+'. '+(aiPrefs.instructions?'Дополнительные инструкции: '+aiPrefs.instructions+'. ':'')+'\\n\\n'):'')+m.text})),image:imagePayload})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(payload.error||('Сервер ответил '+response.status));
  const answer=String(payload.text||'Модель вернула пустой ответ').trim();chatHistory.push({role:'model',text:answer});if(aiPrefs.saveHistory)localStorage.setItem('vortex-chat',JSON.stringify(chatHistory.slice(-30)));renderChat();
 }catch(err){
  const msg=err.message.includes('Failed to fetch')?'AI-сервер пока не опубликован. После запуска VORTEX на Railway запросы заработают.':err.message;
  chatHistory.push({role:'model',text:'Не удалось получить ответ: '+msg});renderChat();toast('Ошибка AI-запроса');
 }finally{send.disabled=false;send.textContent='↑';}
}
const aiPrefDefaults={language:'Автоматически',style:'Естественный и дружелюбный',detail:'Сбалансированно',instructions:'',saveHistory:true,notificationPreview:true};
function readAIPrefs(){try{return {...aiPrefDefaults,...JSON.parse(localStorage.getItem('vortex-ai-prefs')||'{}')}}catch(e){return {...aiPrefDefaults}}}
let aiPrefs=readAIPrefs();
try{if(aiPrefs.saveHistory){const stored=JSON.parse(localStorage.getItem('vortex-chat')||'[]');if(Array.isArray(stored))chatHistory.push(...stored.filter(m=>['user','model'].includes(m.role)&&typeof m.text==='string').slice(-30))}}catch(e){}
renderChat();
$('#chatForm').addEventListener('submit',e=>{e.preventDefault();sendToAI()});
$('#attachImageBtn').addEventListener('click',()=>$('#chatImageInput').click());
$('#chatImageInput').addEventListener('change',e=>{attachedImage=e.target.files[0]||null;const label=$('#chatAttachmentLabel');label.hidden=!attachedImage;label.textContent=attachedImage?'Фото прикреплено: '+attachedImage.name:''});
$('#voiceInputBtn').addEventListener('click',()=>{
 const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SpeechRecognition){toast('Голосовой ввод не поддерживается этим браузером');return}
 const recognition=new SpeechRecognition();recognition.lang='ru-RU';recognition.interimResults=false;recognition.maxAlternatives=1;
 recognition.onresult=e=>{$('#chatInput').value=e.results[0][0].transcript;$('#chatInput').focus()};
 recognition.onerror=()=>toast('Не удалось распознать речь');recognition.start();toast('Слушаю… говори');
});
$('#topAvatar').addEventListener('click',()=>navigate('settings'));
const tasks=JSON.parse(localStorage.getItem('vortex-tasks')||'[]');
function renderTasks(){const list=$('#taskList');list.innerHTML='';if(!tasks.length){list.innerHTML='<div class="empty-task">Пока задач нет. Добавь первую ✦</div>';return}tasks.forEach((t,i)=>{const row=document.createElement('label');row.className='task-item'+(t.done?' done':'');const check=document.createElement('input');check.type='checkbox';check.checked=t.done;check.addEventListener('change',()=>{tasks[i].done=check.checked;saveTasks()});const text=document.createElement('span');text.textContent=t.text;const del=document.createElement('button');del.type='button';del.textContent='✕';del.setAttribute('aria-label','Удалить задачу');del.addEventListener('click',()=>{tasks.splice(i,1);saveTasks()});row.append(check,text,del);list.append(row)})}
function saveTasks(){localStorage.setItem('vortex-tasks',JSON.stringify(tasks));renderTasks()}
$('#taskForm').addEventListener('submit',e=>{e.preventDefault();const input=$('#taskInput');const text=input.value.trim();if(!text)return;tasks.unshift({text,done:false});input.value='';saveTasks()});renderTasks();
$('#translateBtn').addEventListener('click',async()=>{
 const source=$('#translateInput').value.trim();if(!source){toast('Введи текст для перевода');return}
 const button=$('#translateBtn');button.disabled=true;button.textContent='Перевожу…';$('#translationOutput').textContent='Выполняется перевод…';
 try{const response=await fetch('https://vortex-ai-production-202dd523.up.railway.app/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:modelSelector?.value||'gemini-3.6-flash',messages:[{role:'user',text:'Переведи следующий текст на '+$('#translateTarget').value+'. Сохрани смысл, стиль и форматирование. Верни только перевод.\\n\\n'+source}]})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Ошибка сервера');$('#translationOutput').textContent=data.text||'Пустой ответ';}
 catch(err){$('#translationOutput').textContent='Не удалось перевести: '+err.message;toast('Ошибка перевода')}
 finally{button.disabled=false;button.textContent='Перевести с AI'}
});
$('#translateCopy').addEventListener('click',async()=>{const text=$('#translationOutput').textContent;if(!text||text==='Здесь появится перевод'){toast('Сначала переведи текст');return}try{await navigator.clipboard.writeText(text);toast('Перевод скопирован')}catch(e){toast('Не удалось скопировать текст')}});
let selectedDocument=null,selectedDocumentText='';
$('#fileInput').addEventListener('change',async e=>{
 selectedDocument=e.target.files[0]||null;selectedDocumentText='';$('#analyzeFileBtn').disabled=!selectedDocument;
 if(!selectedDocument){$('#fileResult').textContent='Файл не выбран';return}
 $('#fileResult').textContent='Читаю '+selectedDocument.name+'…';
 try{if(selectedDocument.size>1024*1024)throw new Error('Файл больше 1 МБ');selectedDocumentText=await selectedDocument.text();$('#fileResult').textContent=selectedDocument.name+' · '+selectedDocumentText.length+' символов · готов к анализу';}
 catch(err){$('#fileResult').textContent=err.message;$('#analyzeFileBtn').disabled=true}
});
$('#analyzeFileBtn').addEventListener('click',()=>{if(!selectedDocumentText){toast('Не удалось прочитать файл');return}navigate('assistant');sendToAI('Проанализируй документ "'+selectedDocument.name+'". Сделай краткое содержание, выдели ключевые пункты и ответь, если есть важные выводы.\\n\\n'+selectedDocumentText.slice(0,18000))});
$('#saveProfile').addEventListener('click',()=>{const name=$('#nameInput').value.trim().slice(0,24);localStorage.setItem('vortex-name',name);const label=name||'Пользователь VORTEX';['#sideName','#profileName'].forEach(s=>$(s).textContent=label);$('#welcomeName').textContent=name?'с возвращением, '+name:'в VORTEX AI';['#sideAvatar','#topAvatar','#profileAvatar'].forEach(s=>$(s).textContent=(name[0]||'V').toUpperCase());toast('Настройки сохранены')});
$('#notificationBtn').addEventListener('click',()=>toast('Новых уведомлений пока нет'));
const ideas=['Попробуй посмотреть на привычную задачу под новым углом.','Запиши одну идею, которую давно откладывал.','Сделай маленький шаг к большому проекту.','Устрой себе 10 минут полного фокуса.','Изучи сегодня что-нибудь совершенно новое.','Преврати одну мысль в конкретный план.'];$('#ideaBtn').addEventListener('click',()=>$('#ideaText').textContent=ideas[Math.floor(Math.random()*ideas.length)]);
let timer=1500,interval=null;function showTimer(){const m=String(Math.floor(timer/60)).padStart(2,'0'),s=String(timer%60).padStart(2,'0');$('#timerText').textContent=m+':'+s+' · '+(interval?'сессия идёт':'время сосредоточиться')}
$('#timerBtn').addEventListener('click',()=>{if(interval){clearInterval(interval);interval=null;$('#timerBtn').textContent='Продолжить';showTimer();return}if(timer===0)timer=1500;interval=setInterval(()=>{timer--;showTimer();if(timer<=0){clearInterval(interval);interval=null;$('#timerBtn').textContent='Начать заново';toast('Фокус-сессия завершена!')}},1000);$('#timerBtn').textContent='Пауза';showTimer()});

const themePresets={vortex:{accent:'#9b7bff',secondary:'#5be3f5',background:'#070914'},ocean:{accent:'#168dff',secondary:'#4df2d2',background:'#06111b'},matrix:{accent:'#52d66b',secondary:'#c1ff55',background:'#07120c'},sunset:{accent:'#ff6eaa',secondary:'#ffb05e',background:'#160b17'},crimson:{accent:'#ff526f',secondary:'#ff9b73',background:'#16090e'},mono:{accent:'#c4c9d8',secondary:'#f4f5ff',background:'#0b0d12'},aurora:{accent:'#45e3b2',secondary:'#8878ff',background:'#07131a'},cyber:{accent:'#00e5ff',secondary:'#ff42d0',background:'#090817'},emerald:{accent:'#00b889',secondary:'#a8ef70',background:'#06140f'},rose:{accent:'#ff7fae',secondary:'#bd8bff',background:'#170d19'},amber:{accent:'#ffad42',secondary:'#ffe18a',background:'#171008'},graphite:{accent:'#8794a8',secondary:'#d6dde8',background:'#0d1118'}};
const themeDefaults={theme:'vortex',accent:'#9b7bff',secondary:'#5be3f5',background:'#090d16',glow:18,glass:10,scale:100,motion:true,round:10,speed:100,bubble:10,surface:'solid',font:'manrope',density:92,contrast:48,ambient:false,highContrast:false,designVersion:4};
function readTheme(){try{const saved=JSON.parse(localStorage.getItem('vortex-theme')||'{}');const migrated={...themeDefaults,...saved};if(!saved.designVersion||saved.designVersion<4){migrated.round=10;migrated.bubble=10;migrated.glass=10;migrated.surface='solid';migrated.density=92;migrated.ambient=false;migrated.background='#090d16';migrated.designVersion=4;localStorage.setItem('vortex-theme',JSON.stringify(migrated))}return migrated}catch(e){return {...themeDefaults}}}
let themeState=readTheme();
function animateSettingValue(el,target,suffix){
 if(!el)return;
 const next=Number(target),previous=Number(el.dataset.numericValue??next);
 el.dataset.numericValue=String(next);
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 if(reduced||!Number.isFinite(previous)||!Number.isFinite(next)){el.textContent=next+suffix;return}
 const start=performance.now(),duration=260;
 const tick=now=>{const t=Math.min(1,(now-start)/duration),eased=1-Math.pow(1-t,3);el.textContent=Math.round(previous+(next-previous)*eased)+suffix;if(t<1)requestAnimationFrame(tick)};
 requestAnimationFrame(tick);
}
function syncRangeFill(id){const input=$('#'+id);if(!input)return;const min=Number(input.min||0),max=Number(input.max||100),value=Number(input.value);input.style.setProperty('--range-progress',((value-min)/(max-min||1)*100)+'%')}
function applyTheme(s){
 const root=document.documentElement,body=document.body;
 root.style.setProperty('--accent',s.accent);root.style.setProperty('--accent-2',s.secondary);root.style.setProperty('--bg',s.background);
 root.style.setProperty('--glow',String(s.glow/100));root.style.setProperty('--glass',String((s.glass??65)/100));
 root.style.setProperty('--ui-scale',String(s.scale/100));root.style.setProperty('--vortex-radius',(s.round??28)+'px');
 root.style.setProperty('--vortex-speed',(100/(s.speed??100))+'s');root.style.setProperty('--vortex-duration',Math.round(420*100/(s.speed??100))+'ms');
 root.style.setProperty('--vortex-bubble',String((s.bubble??70)/100));root.style.setProperty('--vortex-density',String((s.density??100)/100));
 root.style.setProperty('--vortex-border',String((s.contrast??35)/100));
 body.classList.toggle('no-motion',!s.motion);body.classList.toggle('no-ambient',!s.ambient);body.classList.toggle('high-contrast',!!s.highContrast);
 body.dataset.vortexSurface=s.surface||'glass';body.dataset.vortexFont=s.font||'manrope';
 $('#accentColor').value=s.accent;$('#secondaryColor').value=s.secondary;$('#backgroundColor').value=s.background;
 $('#glowRange').value=s.glow;animateSettingValue($('#glowValue'),s.glow,'%');syncRangeFill('glowRange');$('#glassRange').value=s.glass??65;animateSettingValue($('#glassValue'),s.glass??65,'%');syncRangeFill('glassRange');
 $('#scaleRange').value=s.scale;animateSettingValue($('#scaleValue'),s.scale,'%');syncRangeFill('scaleRange');$('#motionToggle').checked=s.motion;
 $('#roundRange').value=s.round??28;animateSettingValue($('#roundValue'),s.round??28,' px');syncRangeFill('roundRange');$('#speedRange').value=s.speed??100;animateSettingValue($('#speedValue'),s.speed??100,'%');syncRangeFill('speedRange');
 $('#bubbleRange').value=s.bubble??38;animateSettingValue($('#bubbleValue'),s.bubble??38,'%');syncRangeFill('bubbleRange');
 $('#surfaceStyle').value=s.surface||'glass';$('#fontStyle').value=s.font||'manrope';
 $('#densityRange').value=s.density??100;animateSettingValue($('#densityValue'),s.density??100,'%');syncRangeFill('densityRange');
 $('#contrastRange').value=s.contrast??35;animateSettingValue($('#contrastValue'),s.contrast??35,'%');syncRangeFill('contrastRange');
 $('#ambientToggle').checked=s.ambient!==false;$('#contrastToggle').checked=!!s.highContrast;
 $$('.theme-preset').forEach(b=>b.classList.toggle('selected',b.dataset.theme===s.theme));
 if(tg){try{tg.setHeaderColor(s.background);tg.setBackgroundColor(s.background);tg.expand()}catch(e){}}
}
function collectTheme(){return {theme:themeState.theme,accent:$('#accentColor').value,secondary:$('#secondaryColor').value,background:$('#backgroundColor').value,glow:Number($('#glowRange').value),glass:Number($('#glassRange').value),scale:Number($('#scaleRange').value),motion:$('#motionToggle').checked,round:Number($('#roundRange').value),speed:Number($('#speedRange').value),bubble:Number($('#bubbleRange').value),surface:$('#surfaceStyle').value,font:$('#fontStyle').value,density:Number($('#densityRange').value),contrast:Number($('#contrastRange').value),ambient:$('#ambientToggle').checked,highContrast:$('#contrastToggle').checked,designVersion:3}}
function previewTheme(){themeState=collectTheme();applyTheme(themeState)}
/* Dedicated settings navigation runs on load, not inside a theme click handler. */
const settingsTabs=$$('.settings-tab'),settingsPanels=$$('[data-settings-panel]');
function showSettingsTab(name){
 settingsTabs.forEach(b=>b.classList.toggle('active',b.dataset.settingsTab===name));
 settingsPanels.forEach(p=>{p.hidden=p.dataset.settingsPanel!==name});
}
settingsTabs.forEach(b=>b.addEventListener('click',()=>showSettingsTab(b.dataset.settingsTab)));
showSettingsTab('design');
/* Theme presets and all design controls share one live-update path. */
$$('.theme-preset').forEach(b=>b.addEventListener('click',()=>{
 const preset=themePresets[b.dataset.theme];
 if(!preset)return;
 themeState={...themeState,...preset,theme:b.dataset.theme};
 applyTheme(themeState);
 localStorage.setItem('vortex-theme',JSON.stringify(themeState));
}));
const designControls=['#accentColor','#secondaryColor','#backgroundColor','#glowRange','#glassRange','#scaleRange','#motionToggle','#roundRange','#speedRange','#bubbleRange','#surfaceStyle','#fontStyle','#densityRange','#contrastRange','#ambientToggle','#contrastToggle'];
designControls.forEach(sel=>{
 const el=$(sel);if(!el)return;
 const update=()=>{
  themeState={...collectTheme(),theme:'custom'};
  applyTheme(themeState);
  localStorage.setItem('vortex-theme',JSON.stringify(themeState));
  $$('.theme-preset').forEach(b=>b.classList.remove('selected'));
 };
 el.addEventListener('input',update);
 el.addEventListener('change',update);
});
$('#saveTheme').addEventListener('click',()=>{themeState={...collectTheme(),theme:'custom'};localStorage.setItem('vortex-theme',JSON.stringify(themeState));toast('Твоя палитра сохранена')});
$('#resetTheme').addEventListener('click',()=>{themeState={...themeDefaults};localStorage.setItem('vortex-theme',JSON.stringify(themeState));applyTheme(themeState);toast('Стандартная тема восстановлена')});
applyTheme(themeState);


/* Personal dashboard layout: reorder and hide cards per device. */
const dashboardGrid=$('.tool-grid');const dashboardCards=dashboardGrid?[...dashboardGrid.querySelectorAll('.tool-card')]:[];
const dashboardDefaults=dashboardCards.map((el,i)=>({id:el.querySelector('.tool-title')?.textContent||String(i),hidden:false}));
function readDashboard(){try{return JSON.parse(localStorage.getItem('vortex-dashboard')||'null')||dashboardDefaults}catch(e){return dashboardDefaults}}
let dashboardState=readDashboard();
function applyDashboard(){if(!dashboardGrid)return;dashboardState.forEach(item=>{const card=dashboardCards.find(el=>(el.querySelector('.tool-title')?.textContent||'')===item.id);if(card)card.hidden=!!item.hidden});dashboardState.forEach(item=>{const card=dashboardCards.find(el=>(el.querySelector('.tool-title')?.textContent||'')===item.id);if(card)dashboardGrid.append(card)})}
function renderDashboardEditor(){const editor=$('#dashboardEditor');if(!editor)return;editor.innerHTML='';dashboardState.forEach((item,index)=>{const row=document.createElement('div');row.className='dashboard-row';const check=document.createElement('input');check.type='checkbox';check.checked=!item.hidden;check.setAttribute('aria-label','Показывать '+item.id);check.addEventListener('change',()=>{item.hidden=!check.checked;saveDashboard()});const name=document.createElement('b');name.textContent=item.id;const up=document.createElement('button');up.textContent='↑';up.disabled=index===0;up.addEventListener('click',()=>{[dashboardState[index-1],dashboardState[index]]=[dashboardState[index],dashboardState[index-1]];saveDashboard()});const down=document.createElement('button');down.textContent='↓';down.disabled=index===dashboardState.length-1;down.addEventListener('click',()=>{[dashboardState[index+1],dashboardState[index]]=[dashboardState[index],dashboardState[index+1]];saveDashboard()});const label=document.createElement('small');label.textContent=item.hidden?'Скрыта':'Видна';row.append(check,name,label,up,down);editor.append(row)})}
function saveDashboard(){localStorage.setItem('vortex-dashboard',JSON.stringify(dashboardState));applyDashboard();renderDashboardEditor()}
applyDashboard();renderDashboardEditor();


/* AI preferences, privacy controls and portable local configuration. */
function syncAIPrefsUI(){
 $('#prefLanguage').value=aiPrefs.language;$('#prefStyle').value=aiPrefs.style;$('#prefDetail').value=aiPrefs.detail;
 $('#customInstructions').value=aiPrefs.instructions;$('#saveChatHistory').checked=aiPrefs.saveHistory;
 $('#notificationPreview').checked=aiPrefs.notificationPreview;
}
syncAIPrefsUI();
$('#saveAIPrefs').addEventListener('click',()=>{
 aiPrefs={...aiPrefs,language:$('#prefLanguage').value,style:$('#prefStyle').value,detail:$('#prefDetail').value,instructions:$('#customInstructions').value.trim().slice(0,1200)};
 localStorage.setItem('vortex-ai-prefs',JSON.stringify(aiPrefs));toast('Настройки поведения ИИ сохранены');
});
$('#saveChatHistory').addEventListener('change',e=>{
 aiPrefs.saveHistory=e.target.checked;localStorage.setItem('vortex-ai-prefs',JSON.stringify(aiPrefs));
 if(!aiPrefs.saveHistory)localStorage.removeItem('vortex-chat');else localStorage.setItem('vortex-chat',JSON.stringify(chatHistory.slice(-30)));
 toast(aiPrefs.saveHistory?'Сохранение истории включено':'История больше не сохраняется');
});
$('#notificationPreview').addEventListener('change',e=>{
 aiPrefs.notificationPreview=e.target.checked;localStorage.setItem('vortex-ai-prefs',JSON.stringify(aiPrefs));toast('Предпочтение уведомлений сохранено');
});
$('#clearChatHistory').addEventListener('click',()=>{
 if(!confirm('Очистить сохранённую историю чатов на этом устройстве?'))return;
 chatHistory.length=0;localStorage.removeItem('vortex-chat');renderChat();toast('История чатов очищена');
});
$('#clearTasks').addEventListener('click',()=>{
 if(!confirm('Удалить все задачи на этом устройстве?'))return;
 tasks.length=0;saveTasks();toast('Список задач очищен');
});
function exportVortexSettings(){
 const data={format:'vortex-settings',version:1,profile:localStorage.getItem('vortex-name')||'',theme:readTheme(),ai:aiPrefs,dashboard:dashboardState};
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download='vortex-settings.json';a.click();URL.revokeObjectURL(url);
}
$('#exportSettings').addEventListener('click',()=>{exportVortexSettings();toast('Файл настроек подготовлен')});
$('#importSettings').addEventListener('click',()=>$('#importSettingsFile').click());
$('#importSettingsFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{
  if(file.size>100000)throw new Error('Файл слишком большой');
  const data=JSON.parse(await file.text());if(data.format!=='vortex-settings'||data.version!==1)throw new Error('Это не файл настроек VORTEX');
  if(data.profile!==undefined)localStorage.setItem('vortex-name',String(data.profile).slice(0,24));
  if(data.theme&&typeof data.theme==='object')localStorage.setItem('vortex-theme',JSON.stringify({...themeDefaults,...data.theme}));
  if(data.ai&&typeof data.ai==='object')localStorage.setItem('vortex-ai-prefs',JSON.stringify({...aiPrefDefaults,...data.ai}));
  if(Array.isArray(data.dashboard))localStorage.setItem('vortex-dashboard',JSON.stringify(data.dashboard.filter(x=>x&&typeof x.id==='string').slice(0,20)));
  toast('Настройки импортированы — обновляю интерфейс');setTimeout(()=>location.reload(),350);
 }catch(err){toast(err.message||'Не удалось импортировать файл')}
 finally{e.target.value=''}
});
$('#resetAllSettings').addEventListener('click',()=>{
 if(!confirm('Сбросить профиль, темы, настройки ИИ, порядок карточек и локальные задачи? История чатов также будет очищена.'))return;
 ['vortex-name','vortex-theme','vortex-ai-prefs','vortex-dashboard','vortex-chat','vortex-tasks','vortex-model'].forEach(k=>localStorage.removeItem(k));
 location.reload();
});

})();