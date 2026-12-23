/* Actuele EV-koppen via de VVA-proxy (titel, link, bron, datum). Valt de proxy uit, dan blijft de vaste lijst staan. */
(function(){
 var URL_='https://vva-ai-kenteken.vangompelruud.workers.dev/ev-nieuws',KEY='vva_ev_nieuws_v1',TTL=30*60*1000;
 function maand(iso){try{return new Date(iso).toLocaleDateString('nl-NL',{day:'numeric',month:'long'})}catch(e){return ''}}
 function veilig(u){return /^https:\/\//i.test(u)}
 function haal(){
  try{var c=JSON.parse(sessionStorage.getItem(KEY)||'null');if(c&&Date.now()-c.t<TTL&&c.items&&c.items.length)return Promise.resolve(c.items)}catch(e){}
  var ctl=('AbortController' in window)?new AbortController():null,timer=ctl?setTimeout(function(){ctl.abort()},6000):null;
  return fetch(URL_,{signal:ctl?ctl.signal:undefined}).then(function(r){if(timer)clearTimeout(timer);if(!r.ok)throw 0;return r.json()}).then(function(d){
   var a=(d&&Array.isArray(d.items)?d.items:[]).filter(function(x){return x&&x.t&&veilig(x.u)}).slice(0,6);
   if(a.length){try{sessionStorage.setItem(KEY,JSON.stringify({t:Date.now(),items:a}))}catch(e){}}
   return a});
 }
 function li(x){var l=document.createElement('li'),a=document.createElement('a');a.href=x.u;a.rel='noopener nofollow';a.target='_blank';a.textContent=x.t;l.appendChild(a);
  var s=document.createElement('small');s.textContent=' ('+x.s+(x.d?', '+maand(x.d):'')+')';l.appendChild(s);return l}
 function start(){
  var lijst=document.getElementById('evNieuwsLijst'),main=document.querySelector('main');
  if(!lijst&&!(main&&/ev-nieuws/.test(location.pathname)))return;
  haal().then(function(items){
   if(!items.length)return;
   if(lijst){var vast=lijst.querySelector('li:last-child'),nieuw=document.createDocumentFragment();items.slice(0,4).forEach(function(x){nieuw.appendChild(li(x))});
    lijst.innerHTML='';lijst.appendChild(nieuw);if(vast)lijst.appendChild(vast)}
   else{var sec=document.createElement('section');sec.id='evLive';var h=document.createElement('h2');h.textContent='Actuele koppen (automatisch)';sec.appendChild(h);
    var p=document.createElement('p');p.textContent='Deze koppen worden automatisch opgehaald bij Nederlandse nieuwssites (zoals Autoblog, NU.nl en AD) en linken naar de bron. De samenvattingen hieronder zijn met de hand gemaakt.';sec.appendChild(p);
    var ul=document.createElement('ul');items.forEach(function(x){ul.appendChild(li(x))});sec.appendChild(ul);
    var h1=main.querySelector('h1'),p1=h1&&h1.nextElementSibling;(p1||h1||main.firstChild).insertAdjacentElement?(p1||h1).insertAdjacentElement('afterend',sec):main.appendChild(sec)}
  }).catch(function(){});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
