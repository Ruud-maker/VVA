/* VVA Check – samenvattingskaart "In één blik" na een kentekenopzoeking.
   Leest alleen de velden die al op de pagina staan; stuurt zelf niets naar buiten.
   Alleen de prijzen en het benzineverbruik worden op dit apparaat bewaard (localStorage). */
(function(){
 'use strict';
 var KEY='vva_prices_v1',DEF={ep:0.33,pp:2.10,pl:6.0};
 var box=document.getElementById('vvaSummary');if(!box)return;
 var lastSig='',lastPlate='',scrolledFor='',evDirty=false,home=null,homeNext=null;
 function restoreStatus(){var st=el('evSpecLookupStatus');if(!st)return;if(!home){home=st.parentNode;homeNext=st.nextSibling}st.style.scrollMarginTop='';if(st.parentNode!==home)home.insertBefore(st,homeNext&&homeNext.parentNode===home?homeNext:null)}
 function el(id){return document.getElementById(id)}
 function val(id){var e=el(id);return e?String(e.value||'').trim():''}
 function num(s){var x=parseFloat(String(s==null?'':s).replace(',','.'));return isFinite(x)?x:0}
 function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
 function nl(x,d){return x.toLocaleString('nl-NL',{minimumFractionDigits:d,maximumFractionDigits:d})}
 function money(x){return x.toLocaleString('nl-NL',{style:'currency',currency:'EUR'}).replace(/\u00a0/g,' ')}
 function load(){try{var o=JSON.parse(localStorage.getItem(KEY)||'{}');return {ep:o.ep>0?o.ep:DEF.ep,pp:o.pp>0?o.pp:DEF.pp,pl:o.pl>0?o.pl:DEF.pl}}catch(e){return {ep:DEF.ep,pp:DEF.pp,pl:DEF.pl}}}
 function save(o){try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}}
 function dateNl(iso){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(iso||'');if(!m)return '';var d=new Date(+m[1],+m[2]-1,+m[3]);return d.toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'})}
 function row(kind,title,sub){
  var icon=kind==='ok'?'✓':kind==='warn'?'!':'•';
  return '<div class="sum-row sum-'+kind+'"><span class="sum-ic" aria-hidden="true">'+icon+'</span><div><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></div></div>';
 }
 function apkRow(){
  var iso=val('apk');if(!iso)return row('info','APK onbekend','Geen APK-datum ontvangen van de RDW');
  var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(iso);if(!m)return row('info','APK onbekend','Datum niet leesbaar');
  var end=new Date(+m[1],+m[2]-1,+m[3]),days=Math.ceil((end-new Date())/864e5);
  if(days<0)return row('warn','APK verlopen','Verliep op '+dateNl(iso));
  if(days<=60)return row('warn','APK loopt binnenkort af','Tot '+dateNl(iso));
  return row('ok','APK geldig','Tot '+dateNl(iso));
 };
 function ageRow(){
  var iso=val('first'),m=/^(\d{4})-(\d{2})-(\d{2})/.exec(iso||'');if(!m)return '';
  var d=new Date(+m[1],+m[2]-1,+m[3]),now=new Date(),tm=(now.getFullYear()-d.getFullYear())*12+now.getMonth()-d.getMonth();if(now.getDate()<d.getDate())tm--;if(tm<0)tm=0;
  var y=Math.floor(tm/12),mo=tm%12,p=[];if(y>0)p.push(y+(y===1?' jaar':' jaar'));if(mo>0)p.push(mo+(mo===1?' maand':' maanden'));
  var age=p.length?p.join(' en ')+' oud':'minder dan 1 maand oud';
  return row('info','Bouwjaar '+m[1],'Eerste toelating '+dateNl(iso)+' · '+age);
 }
 function recallRow(){
  var raw=val('recallsData'),sum=(el('recallSummary')||{}).textContent||'';
  if(/niet gelukt/i.test(sum))return row('info','Terugroepacties niet gecontroleerd','Probeer opnieuw bij de RDW-controle');
  if(!raw)return row('info','Terugroepacties worden gecontroleerd…','Even geduld');
  try{var a=JSON.parse(raw),open=a.filter(function(x){return x&&x.status==='Openstaand'}).length;
   if(open>0)return row('warn',open+' openstaande terugroepactie'+(open>1?'s':''),'Neem contact op met een dealer · zie Terugroepacties');
   return row('ok','Geen openstaande terugroepacties','Gecontroleerd bij de RDW');
  }catch(e){return row('info','Terugroepacties onbekend','')}
 }

 function odoRow(){
  var j=(val('odometerJudgement')||'').trim(),y=val('odometerYear');if(!j)return '';
  var sub=y?'Laatste tellerregistratie in '+y:'Oordeel van de RDW';
  if(/^logisch/i.test(j))return row('ok','Tellerstand logisch',sub);
  if(/onlogisch/i.test(j))return row('warn','Tellerstand onlogisch',sub+' · vraag de verkoper om nadere uitleg');
  return row('info','Tellerstand: '+j,sub);
 }
 function defectRow(){
  var raw=val('defectsData');if(!raw)return '';
  try{var a=JSON.parse(raw);if(!a.length)return row('ok','Geen vastgelegde APK-gebreken','Volgens RDW open data');
   var n=a.reduce(function(t,x){return t+(x.n||1)},0),last=a[0],txt=(last.desc||'').slice(0,70);
   return row(n>3?'warn':'info',n+' APK-gebrek'+(n>1?'en':'')+' vastgelegd','Laatste: '+dateNl(last.date)+(txt?' · '+txt:'')+' · zie APK-gebreken');
  }catch(e){return ''}
 }
 function stat(label,value,unit){return '<div class="sum-stat"><span>'+esc(label)+'</span><b>'+(value?esc(value)+' <small>'+esc(unit)+'</small>':'–')+'</b></div>'}
 function fmtNum(x){var n=num(x);return n>0?nl(n,n%1?1:0):''}
 function isEv(){return /elektr/i.test(val('fuel'))||!!(val('evReferenceKwh')||val('rdwBatteryNet')||val('battery'))}
 function cmpHref(mk,mo,yr,kwh){var q=['make='+encodeURIComponent(mk),'model='+encodeURIComponent(mo)];if(yr)q.push('year='+encodeURIComponent(yr));if(num(kwh)>0)q.push('kwh='+encodeURIComponent(num(kwh)));return 'ev-vergelijken.html?'+q.join('&')}
 function plateText(){return (val('plate')||'').toUpperCase()}
 function costHtml(p,cons){
  var ev=cons>0?cons*p.ep:0,pe=p.pl*p.pp;
  var out='';
  if(cons>0&&p.ep>0&&p.pp>0&&p.pl>0){
   var max=Math.max(ev,pe),w1=Math.max(4,Math.round(ev/max*100)),w2=Math.max(4,Math.round(pe/max*100)),diff=pe-ev;
   out+='<div class="sum-bar"><div class="sum-bl"><span>Elektrisch</span><b>'+money(ev)+'</b></div><div class="sum-track"><i class="sum-fill ev" style="width:'+w1+'%"></i></div><small>'+nl(cons,1)+' kWh × '+money(p.ep)+' per kWh</small></div>';
   out+='<div class="sum-bar"><div class="sum-bl"><span>Benzine</span><b>'+money(pe)+'</b></div><div class="sum-track"><i class="sum-fill pe" style="width:'+w2+'%"></i></div><small>'+nl(p.pl,1)+' liter × '+money(p.pp)+' per liter</small></div>';
   out+='<p class="sum-save '+(diff>=0?'good':'bad')+'">'+(diff>=0?'Je bespaart ongeveer '+money(diff)+' per 100 km.':'Elektrisch is hier ongeveer '+money(-diff)+' duurder per 100 km.')+'</p>';
  }else{out='<p class="hint">Vul hieronder een verbruik en prijzen in om de kosten per 100 km te zien.</p>'}
  return out;
 }
 function render(){
  var make=val('make');
  restoreStatus();
  if(!make){box.hidden=true;box.innerHTML='';lastSig='';document.body.classList.remove('has-sum');scrolledFor='';return}
  var plate=plateText();if(plate!==lastPlate){lastPlate=plate;evDirty=false}
  var ev=isEv(),p=load();
  var title=[make,val('model')].filter(Boolean).join(' '),year=(val('first')||'').slice(0,4);
  var sub=[val('fuel'),year?'bouwjaar '+year:'',val('body')].filter(Boolean).join(' · ');
  var net=val('evReferenceKwh')||val('rdwBatteryNet'),gross=val('battery'),cap=net||gross;
  var range=val('evWltp')||val('range'),ac=val('evAcPower')||val('rdwAcCharge'),dc=val('evDcPower')||val('rdwDcCharge');
  var cons=val('evConsumption')||val('rdwEvConsumption');
  var soh=val('evSoh');
  var h='<div class="sum-head"><div class="sum-brand"><span class="sum-logo" aria-hidden="true">⚡</span>VVA Check</div>'
   +'<div class="sum-plate"><i>NL</i><b>'+esc(plate)+'</b></div><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p></div><div class="sum-slot" id="sumSlot"></div><div class="sum-body">';
  h+='<section class="sum-card"><h3>In één blik</h3>'+apkRow()+recallRow();
  h+=ageRow()+odoRow()+defectRow();
  h+='</section>';
  if(ev){
   h+='<section class="sum-card"><h3>Accu en laden</h3><div class="sum-grid">'
    +stat(net?'Bruikbare accu':'Accu (bruto)',fmtNum(cap),'kWh')+stat('Actieradius (WLTP)',fmtNum(range),'km')
    +stat('Laden thuis (AC)',fmtNum(ac),'kW')+stat('Snelladen (DC)',fmtNum(dc),'kW')+'</div>'
    +'<p class="sum-src">Controleer of de uitvoering klopt.</p></section>';
  }
  h+='<div class="sum-actions"><button type="button" class="sum-btn primary" id="sumAll">Alle gegevens bekijken</button>'
   +'<button type="button" class="sum-btn" id="sumSave">💾 Opslaan in dossier</button>'+'<button type="button" class="sum-btn" id="sumShare">🔗 Deel overzicht</button>'+(/^\d{4}-\d{2}-\d{2}$/.test(val('apk'))?'<button type="button" class="sum-btn" id="sumApk">📅 APK-herinnering</button>':'')+(ev?'<button type="button" class="sum-btn" id="sumCharge">Laadpunten in de buurt</button><a class="sum-btn" href="'+esc(cmpHref(make,val('model'),year,net||gross))+'">EV’s vergelijken</a>':'')+'</div>'
   +'<p class="sum-foot">Indicaties op basis van RDW en modelgegevens, geen garantie. Modelgegevens bijgewerkt op 24 december 2026. Fout gezien? <a href="mailto:vvacheck@home.nl?subject=Fout%20in%20VVA%20Check%20gegevens">Mail ons</a>.</p></div>';
  box.innerHTML=h;box.hidden=false;
  document.body.classList.add('has-sum');
  var slot=el('sumSlot'),stt=el('evSpecLookupStatus');if(slot&&stt)slot.appendChild(stt);
  var hd=box.querySelector('.sum-head');if(stt&&hd)stt.style.scrollMarginTop=(hd.offsetHeight+12)+'px';
  var hold=window.VVA_EVHOLD&&window.VVA_EVHOLD(),hasSel=!!(stt&&stt.querySelector('#vvaEvVariantChoice'));
  if(plate!==scrolledFor&&(hasSel||!hold)){scrolledFor=plate;setTimeout(function(){try{box.scrollIntoView({behavior:'auto',block:'start'});if(hasSel){var sl=el('vvaEvVariantChoice');if(sl)sl.focus({preventScroll:true})}}catch(e){}},250)}
  var sv=el('sumSave');if(sv)sv.onclick=function(){if(typeof saveRecord==='function'){saveRecord();sv.textContent='✓ Opgeslagen'}};
  var shr=el('sumShare');if(shr)shr.onclick=function(){var code=String(plate).replace(/[^A-Za-z0-9]/g,'').toUpperCase(),link='https://vvacheck.nl/?kenteken='+code,t='VVA Check overzicht voor '+plate;
   if(navigator.share){navigator.share({title:t,url:link}).catch(function(){})}
   else if(navigator.clipboard){navigator.clipboard.writeText(link).then(function(){shr.textContent='✓ Link gekopieerd'},function(){window.prompt('Kopieer deze link',link)})}
   else window.prompt('Kopieer deze link',link)};
  var ak=el('sumApk');if(ak)ak.onclick=function(){var d=val('apk').replace(/-/g,''),dt=new Date(val('apk')+'T12:00:00');dt.setDate(dt.getDate()-28);
   var r=dt.toISOString().slice(0,10).replace(/-/g,''),n=new Date(dt.getTime()+86400000).toISOString().slice(0,10).replace(/-/g,'');
   var ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//VVA Check//NL','BEGIN:VEVENT','UID:apk-'+d+'-'+String(plate).replace(/\W/g,'')+'@vvacheck.nl','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART;VALUE=DATE:'+r,'DTEND;VALUE=DATE:'+n,'SUMMARY:APK vernieuwen '+plate+' (verloopt '+val('apk').split('-').reverse().join('-')+')','DESCRIPTION:Plan tijdig een APK-keuring. Gemaakt met vvacheck.nl','END:VEVENT','END:VCALENDAR'].join('\r\n');
   var u=URL.createObjectURL(new Blob([ics],{type:'text/calendar'})),l=document.createElement('a');l.href=u;l.download='apk-herinnering.ics';document.body.appendChild(l);l.click();l.remove();setTimeout(function(){URL.revokeObjectURL(u)},3000)};
  var all=el('sumAll');if(all)all.onclick=function(){var f=document.querySelector('#vehicle details.fold');if(f){f.open=true;f.scrollIntoView({behavior:'smooth',block:'start'})}};
  var ch=el('sumCharge');if(ch)ch.onclick=function(){var t=el('tab-energy');if(t)t.click();var n=document.querySelector('nav.tabs')||el('energy');if(n)n.scrollIntoView({behavior:'smooth',block:'start'})};
  var ins=box.querySelectorAll('.sum-form input');
  for(var i=0;i<ins.length;i++)ins[i].addEventListener('input',onPrice);
 }
 function onPrice(){
  var p={ep:num(val('sumEp')),pp:num(val('sumPp')),pl:num(val('sumPl'))},c=num(val('sumCons'));
  var okp=function(x){return x>0&&x<100};
  var cur=load();
  var np={ep:okp(p.ep)?p.ep:cur.ep,pp:okp(p.pp)?p.pp:cur.pp,pl:okp(p.pl)?p.pl:cur.pl};
  save(np);evDirty=true;lastSig=sigOf()+'|c'+c;
  var out=el('sumCost');if(out)out.innerHTML=costHtml(np,okp(c)?c:0);
 }
 function sigOf(){
  return ['plate','make','model','first','fuel','body','apk','recallsData','defectsData','odometerJudgement','odometerYear','evReferenceKwh','rdwBatteryNet','battery','evWltp','range','evAcPower','rdwAcCharge','evDcPower','rdwDcCharge','evConsumption','rdwEvConsumption','evSoh'].map(val).join('|')+'|'+((el('recallSummary')||{}).textContent||'').slice(0,40)+'|'+((el('evSpecLookupStatus')||{}).textContent||'').length+'|'+(document.querySelector('#evSpecLookupStatus select')?'s':'');
 }
 function tick(){
  if(document.hidden)return;
  var a=document.activeElement;if(a&&box.contains(a)&&(a.tagName==='INPUT'||a.tagName==='SELECT'))return; /* niet tijdens typen herbouwen */
  var s=sigOf();if(s===lastSig)return;lastSig=s;render();
 }
 setInterval(tick,700);tick();
 try{var so=el('evSpecLookupStatus');if(so)new MutationObserver(function(){setTimeout(tick,0)}).observe(so,{childList:true,characterData:true,subtree:true})}catch(e){}
})();
