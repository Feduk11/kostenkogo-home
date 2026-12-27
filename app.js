const base='https://jgppbcykdrxztfyzecie.supabase.co',apikey='sb_publishable_4KXKpKtUsqe8CCShivLf4g_jRv5Ptv3';
const el=id=>document.getElementById(id),put=(id,v)=>el(id).textContent=v;
let token='',rows=[],timer;
const fmt=(x,u,n=1)=>Number.isFinite(x)?x.toFixed(n).replace('.',',')+u:'—';
const date=t=>new Date(t).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function chart(){
 const points=rows.filter(r=>r.fresh&&Number.isFinite(r.flow)&&Date.parse(r.ts)>Date.now()-Number(el('period').value)*3600000).reverse();
 const svg=document.querySelector('svg');svg.innerHTML='';
 if(points.length<2)return put('range','Для графика нужны хотя бы два свежих замера.');
 const a=Date.parse(points[0].ts),b=Date.parse(points.at(-1).ts),temps=points.map(r=>r.flow);
 const lo=Math.floor(Math.min(...temps))-1,hi=Math.ceil(Math.max(...temps))+1;
 let line='',prev=0;
 for(const p of points){
 const t=Date.parse(p.ts),x=54+596*(t-a)/(b-a),y=158-140*(p.flow-lo)/(hi-lo);
 line+=(t-prev>660000?'M':'L')+x+' '+y+' ';prev=t;
 }
 svg.innerHTML=[0,.5,1].map(f=>'<text x="0" y="'+(23+140*f)+'" fill="#466962">'+(hi-f*(hi-lo))+'</text><path stroke="#e2ece7" d="M54 '+(18+140*f)+'h596"/>').join('')+'<path fill="none" stroke="#14816f" stroke-width="3" d="'+line+'"/>';
 put('range',date(a)+' — '+date(b)+' · '+points.length+' замеров');
}
function logout(message=''){
 token='';rows=[];clearInterval(timer);el('panel').hidden=el('exit').hidden=true;el('login').hidden=false;put('error',message);
}
async function refresh(){
 const session=token;
 try{
 const res=await fetch(base+'/functions/v1/boiler-sync',{method:'POST',headers:{apikey,Authorization:'Bearer '+session,'Content-Type':'application/json'},body:'{"action":"history"}',signal:AbortSignal.timeout(15000)});
 if(session!==token)return;
 if(res.status===401||res.status===403)return logout('Сеанс истёк или доступ закрыт.');
 if(!res.ok)throw Error();
 const data=await res.json();if(session!==token)return;
 rows=data;const r=rows[0];if(!r)return logout('Данных пока нет.');
 el('panel').hidden=el('exit').hidden=false;el('login').hidden=true;
 const stale=!r.fresh||Date.now()-Date.parse(r.ts)>720000;
 put('note',stale?'Данные устарели. Показан последний замер.':r.status);
 put('flow',fmt(r.flow,'°C'));put('target','Цель '+fmt(r.target,' °C'));
 put('stamp','Опрос '+date(r.ts));put('heat',stale?'Нет свежих данных':r.heating===true?'Идёт нагрев':r.heating===false?'Без нагрева':'—');
 put('pressure',fmt(r.pressure,' бар',2));put('outside',fmt(r.outside,'°C'));put('power',fmt(r.modulation,'%',0));chart();
 }catch{if(session===token){if(el('panel').hidden)logout('Сервис недоступен. Повторите вход позже.');else{put('note','Не удалось обновить данные. Показан прошлый замер.');put('heat','Нет связи')}}}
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
 if(!code&&!params.has('error')&&!location.hash.includes('error='))return;
 history.replaceState(null,'',location.pathname);
 el('google').disabled=true;
 try{
 const verifier=sessionStorage.getItem(storageKey);
 sessionStorage.removeItem(storageKey);
 if(!code||!verifier)return logout('Вход не завершён. Попробуйте ещё раз в этой вкладке.');
 put('error','Проверяем доступ…');
 const res=await fetch(base+'/auth/v1/token?grant_type=pkce',{method:'POST',headers:{apikey,'Content-Type':'application/json'},body:JSON.stringify({auth_code:code,code_verifier:verifier})});
 if(!res.ok)return logout('Не удалось завершить вход. Войдите ещё раз.');
 token=(await res.json()).access_token;
 await refresh();if(token)timer=setInterval(refresh,60000);
 }catch{logout('Ошибка подключения к Supabase.')}
 finally{el('google').disabled=false}
}
completeLogin();
el('period').onchange=chart;el('exit').onclick=()=>logout();el('refresh').onclick=refresh;
