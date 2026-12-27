const base='https://jgppbcykdrxztfyzecie.supabase.co',apikey='sb_publishable_4KXKpKtUsqe8CCShivLf4g_jRv5Ptv3';
const el=id=>document.getElementById(id),put=(id,v)=>el(id).textContent=v;
let token='',rows=[],timer;
const fmt=(x,u,n=1)=>Number.isFinite(x)?x.toFixed(n).replace('.',',')+u:'—';
const date=t=>new Date(t).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const readingTime=r=>Date.parse(r.ts);
const prefsKey='kostenkogo.preferences.v1';
let prefs={};
try{const {warm,eco}=JSON.parse(localStorage.getItem(prefsKey)||'{}');prefs={warm,eco}}catch{}
function profiles(){
 for(const [id,key,label] of [['atHome','warm','Дома'],['away','eco','Уехал']]){
 put(id,label+(prefs[key]!=null?' · '+prefs[key]+'°':' +'));
 el(id).onclick=()=>{if(prefs[key]==null){el('settings').open=true;el(key).focus();return}selectGoal(prefs[key])};
 }
}
for(const key of ['warm','eco'])el(key).value=prefs[key]??'';
profiles();
el('prefs').onsubmit=e=>{
 e.preventDefault();
 for(const key of ['warm','eco'])prefs[key]=el(key).value===''?null:Number(el(key).value);
 try{localStorage.setItem(prefsKey,JSON.stringify(prefs));put('feedback','Настройки сохранены. Котёл не изменён.')}catch{put('feedback','Настройки действуют только до закрытия страницы.')}
 el('settings').open=false;profiles();chart();
};
function chart(){
 drawHistory(false);
 drawHistory(true);
}
function drawHistory(pressure){
 const points=rows.filter(r=>readingTime(r)>Date.now()-Number(el(pressure?'pressurePeriod':'period').value)*3600000).reverse();
 const key=pressure?'pressure':el('metric').value,svg=el(pressure?'pressurePlot':'plot'),w=Math.max(235,Math.floor(svg.clientWidth));
 svg.setAttribute('viewBox','0 0 '+w+' 180');svg.innerHTML='';
 const bounds=pressure?'pressureBounds':'extremes',range=pressure?'pressureRange':'range';
 const color=pressure?'#147ca6':'#10846e';
 if(pressure){
 put('pressureNow',fmt(rows[0]?.pressure,' бар',2));
 put('pressurePoint','');
 svg.onpointermove=svg.onpointerdown=svg.onpointerleave=null;
 }
 const get=r=>r[key];
 const valid=points.filter(r=>r.fresh&&Number.isFinite(get(r)));
 put(bounds,'');
 if(valid.length<2){put(range,'Для графика нужны два свежих замера.');return}
 const first=readingTime(valid[0]),last=readingTime(valid.at(-1)),v=valid.map(get);
 const min=Math.min(...v),max=Math.max(...v),pad=Math.max(key==='pressure'?0.02:key==='modulation'?1:0.2,(max-min)*.12);
 const lo=min-pad,hi=max+pad,n=key==='pressure'?2:key==='modulation'?0:1;
 put(bounds,'Мин. '+fmt(min,'',n)+' · Макс. '+fmt(max,'',n));
 const y=x=>153-134*(x-lo)/(hi-lo);
 let path='',prev=0,dots='';const coords=[];
 for(const r of points){
 if(!r.fresh||!Number.isFinite(get(r))){prev=0;continue}
 const t=readingTime(r),x=44+(w-53)*(t-first)/(last-first),level=y(get(r));
 if(pressure)coords.push({x,y:level,t,value:get(r)});
 path+=(t-prev>420000?'M':'L')+x+' '+level+' ';prev=t;
 if(valid.length<70||t===last)dots+='<circle cx="'+x+'" cy="'+level+'" r="3" fill="'+color+'"/>';
 }
 svg.innerHTML=[hi,(hi+lo)/2,lo].map(val=>'<text x="0" y="'+(y(val)+4)+'" fill="#577168" font-size="12">'+fmt(val,'',n)+'</text><path stroke="#dce8df" stroke-dasharray="4 4" d="M44 '+y(val)+'H'+w+'"/>').join('')+'<path d="'+path+'" stroke="'+color+'" stroke-width="2.5" stroke-linejoin="round" fill="none"/>'+dots;
 if(pressure){
 const clock=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
 const label=t=>last-first>86400000?new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'numeric'}):clock(t);
 svg.innerHTML+=[0,.5,1].map(f=>'<text x="'+(44+f*(w-53))+'" y="176" text-anchor="'+(f===0?'start':f===1?'end':'middle')+'" font-size="11" fill="#577168">'+label(first+f*(last-first))+'</text>').join('')+'<circle r="5" stroke="white" stroke-width="2" fill="#116484" visibility="hidden"/>';
 const marker=svg.lastElementChild;
 const point=e=>{
 const rect=svg.getBoundingClientRect(),at=(e.clientX-rect.left)*w/rect.width;
 const p=coords.reduce((best,c)=>Math.abs(at-c.x)<Math.abs(at-best.x)?c:best);
 marker.setAttribute('cx',p.x);marker.setAttribute('cy',p.y);marker.setAttribute('visibility','visible');
 put('pressurePoint',date(p.t)+' · '+fmt(p.value,' бар',2));
 };
 svg.onpointermove=svg.onpointerdown=point;
 svg.onpointerleave=e=>{if(e.pointerType==='mouse'){marker.setAttribute('visibility','hidden');put('pressurePoint','')}};
 }
 put(range,date(first)+' — '+date(last)+' · '+valid.length+' замеров');
}
el('pressurePeriod').onchange=()=>drawHistory(true);
el('metric').onchange=chart;
window.addEventListener('resize',()=>{if(rows.length)chart()});

let online=false,pending=null,draft=null,sending=false;
function ready(){
 const r=rows[0],goal=el('goal').valueAsNumber;
 return online&&!sending&&!pending&&r?.fresh&&Date.now()-readingTime(r)<180000&&Number.isFinite(r.target)&&Number.isInteger(goal)&&goal>=10&&goal<=85&&goal!==r.target;
}
function buttons(){el('apply').disabled=!ready()}
function selectGoal(v){el('goal').value=v;buttons()}
el('goal').oninput=buttons;
for(const [id,d] of [['plus',1],['minus',-1]]){
 el(id).onclick=()=>selectGoal(Math.max(10,Math.min(85,Math.round(Number(el('goal').value||rows[0].target)+d))));
}
el('apply').onclick=()=>{
 if(!ready())return;
 draft={action:'confirmTarget',goal:el('goal').valueAsNumber,expected:rows[0].target};
 put('change',fmt(draft.expected,'°')+' → '+draft.goal+' °C');el('confirm').showModal();el('cancel').focus()
};
el('cancel').onclick=()=>el('confirm').close();
el('send').onclick=async()=>{
 el('confirm').close();
 if(!ready()||draft.expected!==rows[0].target||draft.goal!==el('goal').valueAsNumber)return put('feedback','Данные изменились. Проверьте цель ещё раз.');
 sending=true;buttons();put('feedback','Отправляем команду…');
 try{
 const session=await accessToken();
 if(!session)return;
 const res=await fetch(base+'/functions/v1/boiler-control',{method:'POST',headers:{apikey,Authorization:'Bearer '+session,'Content-Type':'application/json'},body:JSON.stringify(draft),signal:AbortSignal.timeout(22000)});
 if(session!==token)return;
 if(res.status===401||res.status===403)return logout('Войдите заново для управления.');
 if(res.status===409)return put('feedback','Нет свежих данных, цель изменилась или прошла менее минуты с прошлой команды. Проверьте ЭВАН.');
 if(res.status===422||res.status===400)return put('feedback','Команда отклонена. Проверьте настройки в ЭВАН.');
 if(!res.ok||(await res.json()).result!=='accepted')throw Error();
 pending={goal:draft.goal,time:Date.now()};
 put('feedback','Команда принята. Ждём подтверждения при очередном опросе.');
 }catch{put('feedback','Результат неизвестен. Проверьте цель в ЭВАН перед повторной отправкой.')}
 finally{sending=false;buttons()}
};
function renderTarget(r,stale){
 const first=!online;online=!stale;
 el('note').parentElement.classList.toggle('stale',stale);
 el('arc').style.strokeDasharray=(Number.isFinite(r.flow)?Math.min(100,Math.max(0,r.flow/85*100)):0)+' 100';
 if(first||r.target!==Number(el('goal').dataset.last))selectGoal(r.target??'');
 el('goal').dataset.last=r.target;
 if(pending&&!stale&&r.target===pending.goal){put('feedback','Котёл подтвердил цель '+r.target+' °C.');pending=null}
 if(pending&&Date.now()-pending.time>720000){put('feedback','Нет подтверждения. Проверьте цель в ЭВАН.');pending=null}
 buttons()
}
const sessionKey='kostenkogo.home.auth.v1';
let auth=null,renewal=null;
function saveSession(data){
 if(!data.access_token||!data.refresh_token)throw Error('Missing session');
 auth={access_token:data.access_token,refresh_token:data.refresh_token,
 expires_at:data.expires_at||Math.floor(Date.now()/1000)+(Number(data.expires_in)||3600)};
 token=auth.access_token;
 try{sessionStorage.setItem(sessionKey,JSON.stringify(auth))}catch{}
}
async function accessToken(){
 if(!auth)return '';
 if(auth.expires_at>Date.now()/1000+90)return token;
 if(renewal)return renewal;
 const previous=auth;
 renewal=(async()=>{
 const res=await fetch(base+'/auth/v1/token?grant_type=refresh_token',{
 method:'POST',headers:{apikey,'Content-Type':'application/json'},
 body:JSON.stringify({refresh_token:previous.refresh_token}),signal:AbortSignal.timeout(12000)});
 if(previous!==auth)return '';
 if([400,401,403].includes(res.status)){logout('Сеанс истёк. Войдите снова.');return ''}
 if(!res.ok)throw Error('Session temporarily unavailable');
 const data=await res.json();
 if(previous!==auth)return '';
 saveSession(data);return token;
 })().finally(()=>{renewal=null});
 return renewal;
}
function logout(message=''){
 auth=null;
 try{sessionStorage.removeItem(sessionKey)}catch{}
 online=false;pending=null;el('confirm').close();token='';rows=[];clearInterval(timer);el('panel').hidden=el('exit').hidden=true;el('login').hidden=false;put('error',message);
}
function mergeHistory(previous,updates){
 const cutoff=Date.now()-7*86400000;
 const byTime=new Map(previous.map(r=>[r.ts,r]));
 for(const r of updates)byTime.set(r.ts,r);
 return Array.from(byTime.values()).filter(r=>readingTime(r)>cutoff).sort((a,b)=>readingTime(b)-readingTime(a));
}
async function refresh(){
 let session=token;
 try{
 session=await accessToken();
 if(!session)return;
 const res=await fetch(base+'/functions/v1/boiler-sync',{method:'POST',headers:{apikey,Authorization:'Bearer '+session,'Content-Type':'application/json'},body:JSON.stringify({action:'history',since:rows[0]?.ts}),signal:AbortSignal.timeout(15000)});
 if(session!==token)return;
 if(res.status===401||res.status===403)return logout('Сеанс истёк или доступ закрыт.');
 if(!res.ok)throw Error();
 const data=await res.json();if(session!==token)return;
 rows=mergeHistory(rows,data);const r=rows[0];if(!r)throw Error('No data');
 el('panel').hidden=el('exit').hidden=false;el('login').hidden=true;
 const stale=!r.fresh||Date.now()-Date.parse(r.ts)>=180000;renderTarget(r,stale);
 put('note',stale?'Данные устарели. Показан последний замер.':r.status);
 put('flow',fmt(r.flow,'°C'));put('target','Цель '+fmt(r.target,' °C'));
 put('stamp','Последний опрос '+date(r.ts));put('heat',stale?'Нет свежих данных':r.heating===true?'Нагрев при опросе':r.heating===false?'Без нагрева при опросе':'—');
 put('pressure',fmt(r.pressure,' бар',2));put('outside',fmt(r.outside,'°C'));put('power',stale?'—':fmt(r.modulation,'%',0));chart();
 }catch{if(session===token){if(el('panel').hidden)put('error','Сервис недоступен. Повторим запрос через минуту.');else{put('note','Не удалось обновить данные. Показан прошлый замер.');put('heat','Нет связи');put('power','—');online=false;buttons()}}}
}
const redirect='https://feduk11.github.io/kostenkogo-home/';
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const storageKey='kostenkogo.pkce';
el('login').onsubmit=async e=>{
 e.preventDefault();
 try{
 const verifier=encode(crypto.getRandomValues(new Uint8Array(48)));
 const challenge=encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
 sessionStorage.setItem(storageKey,verifier);
 const params=new URLSearchParams({provider:'google',redirect_to:redirect,code_challenge:challenge,code_challenge_method:'s256',prompt:'select_account'});
 location.assign(base+'/auth/v1/authorize?'+params);
 }catch{logout('Разрешите хранение данных сайта в браузере для входа.')}
};
async function completeLogin(){
 const params=new URLSearchParams(location.search);
 const code=params.get('code');
 if(!code&&!params.has('error')&&!location.hash.includes('error=')){
 try{
 const saved=JSON.parse(sessionStorage.getItem(sessionKey)||'null');
 if(!saved)return;
 saveSession(saved);
 el('google').disabled=true;
 put('error','Восстанавливаем сеанс…');
 await refresh();if(token)timer=setInterval(refresh,60000);
 }catch{logout('Войдите снова.')}
 finally{el('google').disabled=false}
 return;
 }
 history.replaceState(null,'',location.pathname);
 el('google').disabled=true;
 try{
 const verifier=sessionStorage.getItem(storageKey);
 sessionStorage.removeItem(storageKey);
 if(!code||!verifier)return logout('Вход не завершён. Попробуйте ещё раз в этой вкладке.');
 put('error','Проверяем доступ…');
 const res=await fetch(base+'/auth/v1/token?grant_type=pkce',{method:'POST',headers:{apikey,'Content-Type':'application/json'},body:JSON.stringify({auth_code:code,code_verifier:verifier})});
 if(!res.ok)return logout('Не удалось завершить вход. Войдите ещё раз.');
 saveSession(await res.json());
 await refresh();if(token)timer=setInterval(refresh,60000);
 }catch{logout('Ошибка подключения к Supabase.')}
 finally{el('google').disabled=false}
}
completeLogin();
el('period').onchange=chart;el('refresh').onclick=refresh;
el('exit').onclick=()=>{
 const current=token;
 logout();
 if(current)fetch(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey,Authorization:'Bearer '+current},keepalive:true}).catch(()=>{});
};

let periodChoice='day',chosen={day:null,night:null},actual=null,waiting=false;
function renderLimits(){
 for(const p of ['day','night']){
 el(p).setAttribute('aria-pressed',String(periodChoice===p));
 put(p+'Value',actual?.online&&actual[p]!=null?actual[p]+' кВт':'—');
 }
 const kw=chosen[periodChoice];
 for(const button of document.querySelectorAll('[data-kw]'))button.setAttribute('aria-pressed',String(Number(button.dataset.kw)===kw));
 const title=periodChoice==='day'?'День':'Ночь';
 put('selection',kw?title+' · выбрано '+kw+' кВт':title+' · выбери лимит');
 const connected=actual?.online&&actual?.ready;
 el('setLimit').disabled=!connected||waiting||!kw||actual[periodChoice]===kw;
 el('schedule').hidden=!connected;
 el('schedule').disabled=waiting;
 put('bridgeState',!actual?.online?'Нет связи по Modbus':connected?'Связь установлена':'Управление недоступно');
 if(!actual?.online)put('limitInfo','Только предварительный выбор. Лимиты и часы котла не проверены. Для записи нужна связь по Modbus.');
 else if(!connected)put('limitInfo','Проверьте активацию Modbus и состояние котла.');
}
for(const p of ['day','night'])el(p).onclick=()=>{periodChoice=p;renderLimits()};
for(const b of document.querySelectorAll('[data-kw]'))b.onclick=()=>{chosen[periodChoice]=Number(b.dataset.kw);renderLimits()};
renderLimits();
