/* VVA Check – winterbereik-indicatie en koopchecklist voor een gebruikte EV */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var v=function(id){var e=$(id);return e?String(e.value||'').trim():''};

/* ---------- Winterbereik ---------- */
/* Verlies t.o.v. WLTP in procentpunten, gebaseerd op openbare winterproeven (grove schatting). */
var PTS=[[-30,40],[-20,38],[-10,30],[0,20],[10,12],[20,7],[25,7]];
function baseLoss(t){
  if(t<=PTS[0][0])return PTS[0][1];
  for(var i=1;i<PTS.length;i++){
    if(t<=PTS[i][0]){var a=PTS[i-1],b=PTS[i];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}
  }
  return PTS[PTS.length-1][1];
}
function wintRender(){
  var out=$('wtResult');if(!out)return;
  var t=Number(v('wtTemp')),w=Number(v('wtWltp'));
  var lbl=$('wtTempLbl');if(lbl)lbl.textContent=t+' °C';
  if(!(w>=50)){out.textContent='Vul de WLTP-actieradius in.';return}
  var loss=baseLoss(t);
  if(v('wtSpeed')==='hw')loss+=6;
  var heat=v('wtHeat');
  if(heat==='no'&&t<=10)loss+=5;
  if(heat==='yes'&&t<=10)loss-=2;
  var lo=Math.max(0,loss-5),hi=Math.min(70,loss+5);
  var mid=Math.round(w*(1-loss/100)),kmHi=Math.round(w*(1-lo/100)),kmLo=Math.round(w*(1-hi/100));
  var safe=Math.round(kmLo*0.8);
  var f=function(n){return n.toLocaleString('nl-NL')};
  out.innerHTML='Verwacht bereik: <b>ongeveer '+f(mid)+' km</b> <small>(tussen '+f(kmLo)+' en '+f(kmHi)+' km)</small><br>'
   +'Verlies t.o.v. WLTP: circa '+Math.round(lo)+' tot '+Math.round(hi)+'%<br>'
   +'<small>Plan lange ritten op ongeveer '+f(safe)+' km tussen laadstops, zodat je niet met een lege accu aankomt.</small>';
}
function prefillWltp(){
  var i=$('wtWltp');if(!i||i.dataset.touched)return;
  var x=v('evWltp')||v('range');var n=parseInt(String(x).replace(/[^\d]/g,''),10);
  if(n>=50&&n<=1200&&String(i.value)!==String(n)){i.value=n;wintRender()}
}

/* ---------- Checklist ---------- */
var KEY='vva_checklist_v1';
var GROUPS=[
 ['Controleer in VVA Check',[
  'APK is geldig en de vervaldatum klopt met de advertentie',
  'Geen openstaande terugroepacties',
  'Tellerstand is logisch volgens de RDW',
  'Aantal eigenaren past bij het verhaal van de verkoper',
  'Geen vastgelegde APK-gebreken die nog spelen']],
 ['Vraag aan de verkoper',[
  'Rapport van de accugezondheid (SoH), liefst van een merkdealer of gespecialiseerd bedrijf',
  'Voorwaarden van de accugarantie: wat geldt er nog en tot welke datum of kilometerstand',
  'Onderhoudshistorie en eventuele schade of ongevallen',
  'Laadkabels en eventuele laadpas zijn meegeleverd',
  'Alle sleutels en de kentekencard zijn aanwezig',
  'Software is bijgewerkt en er zijn geen foutmeldingen']],
 ['Tijdens de proefrit',[
  'Laden met een gewone laadpaal werkt (wissel tussen laadpunten)',
  'Snelladen werkt en de laadsnelheid lijkt normaal',
  'Verbruik en verwachte actieradius zijn realistisch voor de temperatuur',
  'Remmen, banden en geluid zijn in orde',
  'Airco en verwarming werken']]
];
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){return{}}}
function save(o){try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}}
function ckRender(){
  var box=$('ckList');if(!box)return;var st=load(),h='',n=0;
  GROUPS.forEach(function(g){
    h+='<h4 style="margin:12px 0 4px">'+g[0]+'</h4>';
    g[1].forEach(function(t){
      var id='ck'+n++;
      h+='<label class="ck-item" for="'+id+'" style="display:flex;gap:10px;align-items:flex-start;padding:6px 0"><input type="checkbox" id="'+id+'" data-i="'+(n-1)+'"'+(st[n-1]?' checked':'')+' style="margin-top:3px;width:20px;height:20px;flex:none"/><span style="font-weight:400">'+t+'</span></label>';
    });
  });
  box.innerHTML=h;
}
function ckAuto(){
  var a=$('ckAuto');if(!a)return;
  var pl=v('plate');if(!pl){a.textContent='Zoek eerst een kenteken op om hier de gegevens uit de RDW te zien.';return}
  var rows=[['Kenteken',pl],['APK tot',fmtDate(v('apk'))],['Tellerstand-oordeel',v('odometerJudgement')],['Eigenaren',v('ownersTotal')],['Eerste toelating',fmtDate(v('first'))]].filter(function(r){return r[1]});
  a.innerHTML='<b>Uit de RDW voor deze auto</b><br>'+rows.map(function(r){return r[0]+': '+esc2(r[1])}).join('<br>');
}
function fmtDate(x){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(x||''));return m?m[3]+'-'+m[2]+'-'+m[1]:String(x||'')}
function esc2(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function ckText(){
  var st=load(),n=0,out=['Checklist gebruikte elektrische auto'+(v('plate')?' – '+v('plate'):'')];
  GROUPS.forEach(function(g){out.push('','# '+g[0]);g[1].forEach(function(t){out.push((st[n++]?'[x] ':'[ ] ')+t)})});
  out.push('','Gemaakt met vvacheck.nl');return out.join('\n');
}
function msg(t){var m=$('ckMsg');if(m)m.textContent=t}

document.addEventListener('change',function(e){
  var t=e.target;if(!t)return;
  if(t.id==='wtTemp'||t.id==='wtSpeed'||t.id==='wtHeat')wintRender();
  if(t.matches&&t.matches('#ckList input[type=checkbox]')){var s=load();s[t.getAttribute('data-i')]=t.checked?1:0;save(s)}
});
document.addEventListener('input',function(e){
  var t=e.target;if(!t)return;
  if(t.id==='wtWltp'){t.dataset.touched='1';wintRender()}
  if(t.id==='wtTemp')wintRender();
});
document.addEventListener('click',function(e){
  var t=e.target;if(!t)return;
  if(t.id==='ckReset'){if(confirm('Alle vinkjes wissen?')){save({});ckRender();msg('Gewist.')}}
  if(t.id==='ckCopy'){
    var txt=ckText();
    if(navigator.share){navigator.share({title:'Checklist gebruikte EV',text:txt}).catch(function(){})}
    else if(navigator.clipboard){navigator.clipboard.writeText(txt).then(function(){msg('Checklist gekopieerd.')},function(){msg('Kopiëren lukt niet op dit apparaat.')})}
    else msg('Kopiëren wordt niet ondersteund op dit apparaat.');
  }
});
function tick(){prefillWltp();ckAuto()}
ckRender();wintRender();tick();setInterval(tick,1500);
})();
