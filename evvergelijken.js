/* VVA Check – twee elektrische auto's vergelijken. Alleen lokale gegevensbestanden; er wordt niets verzonden.
   De stroomprijs wordt op dit apparaat bewaard (zelfde sleutel als de samenvattingskaart). */
(function(){
 'use strict';
 var KEY='vva_prices_v1',recs=[];
 function $(i){return document.getElementById(i)}
 function num(s){var x=parseFloat(String(s==null?'':s).replace(',','.'));return isFinite(x)?x:0}
 function nl(x,d){return x.toLocaleString('nl-NL',{minimumFractionDigits:d,maximumFractionDigits:d})}
 function money(x){return x.toLocaleString('nl-NL',{style:'currency',currency:'EUR'}).replace(/\u00a0/g,' ')}
 function prices(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){return {}}}
 function setEp(v){try{var o=prices();o.ep=v;localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}}
 function get(r,f){return f(r)}
 function wltp(r){var a=r&&r.range&&r.range.rated;if(!Array.isArray(a))return 0;var w=a.find(function(y){return String(y.cycle||'').toLowerCase()==='wltp'});return num(w&&w.range_km)}
 function netKwh(r){var b=r.battery||{};return num(b.pack_capacity_kwh_net)||num(b.capacity_net_kwh)||num(b.capacity_kwh)}
 function grossKwh(r){var b=r.battery||{};return num(b.pack_capacity_kwh_gross)||num(b.capacity_gross_kwh)}
 function ac(r){return num(r.charging&&r.charging.ac&&r.charging.ac.max_power_kw)}
 function dc(r){return num(r.charging&&r.charging.dc&&r.charging.dc.max_power_kw)}
 function pw(r){return num(r.powertrain&&r.powertrain.system_power_kw)}
 function cons(r){var n=netKwh(r),w=wltp(r);return n>0&&w>0?n/(w*0.88)*100:0}
 function label(r){var p=[r.year,r.trim&&r.trim.name!=='Base'?r.trim.name:'',r.variant&&r.variant.name].filter(Boolean);var s=p.join(' · ');var n=netKwh(r),g=grossKwh(r);return s+(n?' · '+nl(n,n%1?1:0)+' kWh':g?' · '+nl(g,g%1?1:0)+' kWh bruto':'')}
 function uniq(a){return a.filter(function(x,i){return x&&a.indexOf(x)===i}).sort(function(a,b){return a.localeCompare(b,'nl')})}
 function fill(sel,items,keep){var cur=keep&&sel.value;sel.textContent='';items.forEach(function(it){var o=document.createElement('option');o.value=it.v;o.textContent=it.t;sel.appendChild(o)});if(cur&&items.some(function(i){return i.v===cur}))sel.value=cur}
 function makes(){return uniq(recs.map(function(r){return r.make&&r.make.name}))}
 function models(m){return uniq(recs.filter(function(r){return r.make&&r.make.name===m}).map(function(r){return r.model&&r.model.name}))}
 function variants(m,mo){return recs.map(function(r,i){return {r:r,i:i}}).filter(function(x){return x.r.make&&x.r.make.name===m&&x.r.model&&x.r.model.name===mo}).sort(function(a,b){return (b.r.year||0)-(a.r.year||0)})}
 function key(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
 function mine(){
  var q=new URLSearchParams(location.search),mk=key(q.get('make')),mo=key(q.get('model')),yr=num(q.get('year')),kw=num(q.get('kwh'));if(!mk||!mo)return null;
  var best=null,sc=1e9;
  recs.forEach(function(r,i){var m=key(r.make.name),o=key(r.model.name);if(!(m===mk||m.indexOf(mk)===0||mk.indexOf(m)===0))return;if(!(o===mo||o.indexOf(mo)>-1||mo.indexOf(o)>-1))return;
   var s=(o===mo?0:50)+(yr&&r.year?Math.abs(r.year-yr)*10:0)+(kw?Math.abs((netKwh(r)||grossKwh(r))-kw):0);if(s<sc){sc=s;best={i:i,r:r}}});
  return best}
 function wire(p,defMake,defModel,defIdx){
  var mk=$(p+'Make'),mo=$(p+'Model'),va=$(p+'Var');
  fill(mk,makes().map(function(x){return {v:x,t:x}}));
  if(defMake&&makes().indexOf(defMake)>-1)mk.value=defMake;
  function m2(){var l=models(mk.value);fill(mo,l.map(function(x){return {v:x,t:x}}));if(defModel&&l.indexOf(defModel)>-1&&!mo.dataset.done){mo.value=defModel}mo.dataset.done='1';v2()}
  function v2(){fill(va,variants(mk.value,mo.value).map(function(x){return {v:String(x.i),t:label(x.r)}}));if(defIdx!=null&&!va.dataset.done){var s=String(defIdx);if([].some.call(va.options,function(o){return o.value===s}))va.value=s}va.dataset.done='1';draw()}
  mk.addEventListener('change',function(){mo.dataset.done='1';defModel='';m2()});mo.addEventListener('change',v2);va.addEventListener('change',draw);m2();
 }
 function sel(p){var v=$(p+'Var').value;return v===''?null:recs[+v]}
 function draw(){
  var a=sel('a'),b=sel('b'),t=$('vgTab');if(!a||!b)return;
  var ep=num($('vgEp').value);
  var rows=[
   ['Accu, bruikbaar (kWh)',netKwh,1,function(x){return x?nl(x,x%1?1:0):'–'}],
   ['Accu, bruto (kWh)',grossKwh,1,function(x){return x?nl(x,x%1?1:0):'–'}],
   ['Actieradius WLTP (km)',wltp,1,function(x){return x?nl(x,0):'–'}],
   ['Vermogen (kW)',pw,1,function(x){return x?nl(x,0):'–'}],
   ['Laden thuis AC (kW)',ac,1,function(x){return x?nl(x,x%1?1:0):'–'}],
   ['Snelladen DC (kW)',dc,1,function(x){return x?nl(x,0):'–'}],
   ['Verbruik, schatting (kWh per 100 km)',cons,-1,function(x){return x?nl(x,1):'–'}]
  ];
  if(ep>0)rows.push(['Kosten per 100 km',function(r){return cons(r)*ep},-1,function(x){return x?money(x):'–'}]);
  t.textContent='';
  var th=document.createElement('thead'),hr=document.createElement('tr');
  ['',a,b].forEach(function(r,i){var c=document.createElement('th');if(i){c.scope='col';c.className='vgtitle';c.textContent=(i===1?'A: ':'B: ')+r.make.name+' '+r.model.name}hr.appendChild(c)});
  th.appendChild(hr);t.appendChild(th);
  var tb=document.createElement('tbody');
  rows.forEach(function(rw){
   var va=rw[1](a),vb=rw[1](b),tr=document.createElement('tr'),h=document.createElement('th');h.scope='row';h.textContent=rw[0];tr.appendChild(h);
   [va,vb].forEach(function(v,i){var c=document.createElement('td');c.textContent=rw[3](v);var o=i?va:vb;if(v&&o&&v!==o&&(rw[2]>0?v>o:v<o))c.className='best';tr.appendChild(c)});
   tb.appendChild(tr);
  });
  var tr=document.createElement('tr'),c=document.createElement('td');c.colSpan=3;c.textContent=ep>0?'':'Vul een stroomprijs in om de kosten per 100 km te zien.';if(c.textContent){tr.appendChild(c);tb.appendChild(tr)}
  t.appendChild(tb);
 }
 function ready(list){
  recs=list.filter(function(r){return r&&r.make&&r.model&&(netKwh(r)||grossKwh(r))});
  var ep=num(prices().ep)||0.33;$('vgEp').value=String(ep).replace('.',',');
  $('vgEp').addEventListener('input',function(){var v=num(this.value);if(v>0&&v<100)setEp(v);draw()});
  var m=mine();
  if(m){wire('a',m.r.make.name,m.r.model.name,m.i);var n=document.querySelector('#vgPick fieldset legend');if(n)n.textContent='Auto A (jouw auto)'}else wire('a','Volvo','EX30');
  wire('b','Tesla','Model Y');
 }
 function j(u){return fetch(u).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){return d.records||[]}).catch(function(){return []})}
 Promise.all([j('ev-data/builtin-ev.json'),j('ev-data/open-ev-data.json')]).then(function(x){
  var all=x[0].concat(x[1]);
  if(!all.length){$('vgTab').textContent='De EV-gegevens konden niet worden geladen. Probeer het later opnieuw.';return}
  ready(all);
 });
})();
