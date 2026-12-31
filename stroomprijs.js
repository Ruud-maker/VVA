/* Goedkoopste uren om thuis te laden: marktprijzen (day-ahead, NL) via Energy-Charts, gratis en zonder sleutel. */
(function(){
 var box=document.getElementById('stroomPrijs');if(!box)return;
 var hours=3,data=null,loading=false;
 function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
 function ymd(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
 function nl(n){return n.toLocaleString('nl-NL',{minimumFractionDigits:1,maximumFractionDigits:1})}
 function hh(ts){return new Date(ts*1000).toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Amsterdam'})}
 function dayName(ts){var d=new Date(ts*1000),t=new Date();var a=d.toLocaleDateString('nl-NL',{timeZone:'Europe/Amsterdam'}),b=t.toLocaleDateString('nl-NL',{timeZone:'Europe/Amsterdam'});return a===b?'vandaag':'morgen'}
 function hourly(sec,pr){ /* gemiddelde per klokuur */
  var m={},o=[];
  for(var i=0;i<sec.length;i++){if(pr[i]==null)continue;var h=Math.floor(sec[i]/3600)*3600;(m[h]=m[h]||[]).push(pr[i])}
  Object.keys(m).sort(function(a,b){return a-b}).forEach(function(k){var a=m[k];o.push({t:+k,p:a.reduce(function(x,y){return x+y},0)/a.length/10})}); /* EUR/MWh -> ct/kWh */
  return o;
 }
 async function load(){
  if(loading)return;loading=true;
  box.querySelector('.sp-body').innerHTML='<p class="hint">Marktprijzen worden opgehaald…</p>';
  try{
   var t=new Date(),e=new Date(t.getTime()+864e5);
   var j=null,why='';
   try{var r1=await fetch('https://vva-ai-kenteken.vangompelruud.workers.dev/stroomprijs',{cache:'no-store',credentials:'omit'});
    if(r1.ok)j=await r1.json();else why='koppeling HTTP '+r1.status;}catch(e1){why='koppeling niet bereikbaar'}
   if(!j||!j.unix_seconds){
    try{var r=await fetch('https://api.energy-charts.info/price?bzn=NL&start='+ymd(t)+'&end='+ymd(e),{cache:'no-store',credentials:'omit'});
     if(!r.ok)throw Error('HTTP '+r.status);j=await r.json();}catch(e2){throw Error(why||'Load failed')}
   }
   if(!j.unix_seconds||!j.price)throw Error('onverwacht antwoord');
   var now=Date.now()/1000-3600;
   data=hourly(j.unix_seconds,j.price).filter(function(x){return x.t>=now});
   if(!data.length)throw Error('geen prijzen beschikbaar');
   draw();
  }catch(err){box.querySelector('.sp-body').innerHTML='<p class="hint">De marktprijzen konden niet worden opgehaald ('+esc(err.message)+'). <a href="#" id="spRetry">Opnieuw proberen</a></p>';var a=document.getElementById('spRetry');if(a)a.onclick=function(ev){ev.preventDefault();loading=false;load()}}
  loading=false;
 }
 function draw(){
  var best=null;
  for(var i=0;i+hours<=data.length;i++){
   var ok=true;for(var k=1;k<hours;k++)if(data[i+k].t-data[i+k-1].t!==3600){ok=false;break}
   if(!ok)continue;
   var s=0;for(var k2=0;k2<hours;k2++)s+=data[i+k2].p;
   if(!best||s<best.s)best={s:s,i:i,avg:s/hours};
  }
  var max=Math.max.apply(null,data.map(function(x){return Math.abs(x.p)}))||1;
  var h='<label for="spHours">Hoe lang laad je?</label><select id="spHours">';
  for(var n=1;n<=8;n++)h+='<option value="'+n+'"'+(n===hours?' selected':'')+'>'+n+' uur</option>';
  h+='</select>';
  if(best){var a=data[best.i],b=data[best.i+hours-1];
   h+='<div class="sp-best"><b>Goedkoopste moment: '+dayName(a.t)+' '+hh(a.t)+' – '+hh(b.t+3600)+'</b><small>Gemiddeld '+nl(best.avg)+' ct/kWh marktprijs</small></div>';
  }else h+='<p class="hint">Voor deze duur zijn nog geen aaneengesloten uren beschikbaar.</p>';
  h+='<div class="sp-bars" role="list">';
  data.slice(0,30).forEach(function(x,idx){
   var inBest=best&&idx>=best.i&&idx<best.i+hours,w=Math.max(3,Math.round(Math.abs(x.p)/max*100));
   h+='<div class="sp-row'+(inBest?' best':'')+'" role="listitem"><span>'+dayName(x.t)+' '+hh(x.t)+'</span><i style="width:'+w+'%"></i><b>'+nl(x.p)+'</b></div>';
  });
  h+='</div><p class="hint">Bedragen in cent per kWh. Dit is de groothandelsprijs (day-ahead) en dus zonder btw, energiebelasting en opslag van je leverancier. Gebruik het om de goedkoopste uren te vinden, niet als je eindprijs. Alleen nuttig met een dynamisch contract.</p>';
  box.querySelector('.sp-body').innerHTML=h;
  var sel=document.getElementById('spHours');if(sel)sel.onchange=function(){hours=+sel.value;draw()};
 }
 var det=box.querySelector('details');
 if(det)det.addEventListener('toggle',function(){if(det.open&&!data)load()});
})();
