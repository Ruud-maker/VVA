// Veilige lezer voor localStorage: corrupte of geblokkeerde opslag laat de app niet meer crashen.
function readStore(key, fallback){
 try{
  const raw = localStorage.getItem(key);
  if(raw == null) return fallback;
  const v = JSON.parse(raw);
  if(Array.isArray(fallback)) return Array.isArray(v) ? v : fallback;
  if(fallback && typeof fallback === 'object') return (v && typeof v === 'object' && !Array.isArray(v)) ? v : fallback;
  return v;
 }catch(e){ return fallback; }
}
const ids=['plate','vin','make','model','first','km','category','body','color','fuel','power','epower','battery','range','mass','catalogue','apk','co2','emission','nlfirst','seats','doors','cylinders','displacement','massEmpty','maxMass','towBraked','towUnbraked','length','width','height','wheelbase','euroCategory','vehicleType','regDate','ownersPrivate','ownersBusiness','ownersTotal','grossBpmRdw','fuelCombined','fuelCity','fuelOutside','co2Weighted','emissionCode','electricPower','hybridClass','odometerJudgement','odometerYear','importStatus','apkStatus','rdwsource','recallsData','purchase','grossBpm','netBpm','taricCode','goodsDescription','dutyRate','measures','origin','importOrigin','importPrice','freight','importDuty','vatRate','otherCosts','inland','rdwCosts','bpmGross2','depreciation','bpmMethod','taricCodeFull','originCountry','taricDescription','taricRate','proof','taricChecked','additionalCode','taricMeasures','valuationPlate','valuationMileage','valuationConsumerPrice','dayValue','tradeValue','valuationDate','valuationSource','valuationNotes','evPlate','evMileage','evMotorPower','evGrossKwh','evReferenceKwh','evMeasuredKwh','evSoh','evWltp','evRealRange','evConsumption','evAcPower','evDcPower','evTestDate','evTestSource','evNotes','evElectricityPrice','evAnnualKm','evPetrolConsumption','evPetrolPrice','evTestMethod','evTester','evCellMin','evCellMax','evBatteryTemp','evFaultCodes','evReportReference'];
let dossiers=readStore('vva_check_dossiers',[]),currentId=null;
const $=id=>document.getElementById(id),v=id=>($(id)?.value||'').trim(),n=id=>Math.max(0,Number($(id)?.value)||0);

async function ensurePdfJs(){
 if(window.pdfjsLib) return window.pdfjsLib;
 await new Promise((resolve,reject)=>{
  const s=document.createElement('script');
  s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  s.onload=resolve; s.onerror=()=>reject(new Error('PDF-lezer kon niet worden geladen. Controleer je internetverbinding.'));
  document.head.appendChild(s);
 });
 if(!window.pdfjsLib) throw new Error('PDF-lezer is niet beschikbaar.');
 window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
 return window.pdfjsLib;
}
async function importRDWReport(){
 const file=$('rdwReportFile')?.files?.[0];
 const status=$('rdwReportStatus');
 if(!file){status.textContent='Kies eerst het RDW-Voertuigrapport als PDF.';return}
 if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')){status.textContent='Dit bestand is geen PDF.';return}
 status.textContent='PDF wordt gelezen…';
 try{
  const pdfjs=await ensurePdfJs();
  const data=new Uint8Array(await file.arrayBuffer());
  const pdf=await pdfjs.getDocument({data}).promise;
  let pages=[];
  for(let p=1;p<=pdf.numPages;p++){
   const page=await pdf.getPage(p);
   const content=await page.getTextContent();
   pages.push(content.items.map(x=>x.str).join(' '));
  }
  const text=pages.join('\n');
  $('rdwReportText').textContent=text;
  const normalized=text.replace(/\u00a0/g,' ').replace(/[：]/g,':');
  // Common RDW presentation: " 2 / 0".
  let match=normalized.match(/(?:geregistreerde\s+)?eigenaren?\s*(?:priv[eé]\s*\/\s*zakelijk|particulier\s*\/\s*zakelijk)\s*[:\-]?\s*(\d+)\s*\/\s*(\d+)/i);
  if(!match){
   match=normalized.match(/(?:aantal\s+)?(?:eigenaren|houders)\s+priv[eé][^\d]{0,35}(\d+)[\s\S]{0,100}?(?:eigenaren|houders)\s+zakelijk[^\d]{0,35}(\d+)/i);
  }
  if(match){
   $('ownersPrivate').value=match[1];
   $('ownersBusiness').value=match[2];
   const ownerDisplay=$('ownersPrivateBusinessDisplay');
   if(ownerDisplay) ownerDisplay.textContent=match[2];
   updateOwnerTotal();
   status.textContent='Gevonden: '+match[1]+' particuliere en '+match[2]+' zakelijke eigenaren. Controleer dit met het originele RDW-rapport en sla daarna het dossier op.';
  }else{
   status.textContent='De PDF is gelezen, maar de eigenarenaantallen zijn niet automatisch herkend. Bekijk de gelezen tekst hieronder en vul de aantallen handmatig in. Mogelijk is dit rapport een scan zonder selecteerbare tekst.';
  }
 }catch(e){
  status.textContent='Inlezen is niet gelukt: '+(e?.message||e);
 }
}

function updateOwnerTotal(){const a=v('ownersPrivate'),b=v('ownersBusiness');$('ownersTotal').value=(a!==''||b!=='')?(Number(a||0)+Number(b||0)):'';const d=$('ownersPrivateBusinessDisplay');if(d&&(a!==''||b!==''))d.textContent=(b||'0')}
document.addEventListener('input',e=>{if(e.target&&['ownersPrivate','ownersBusiness'].includes(e.target.id))updateOwnerTotal()});
const money=x=>new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(x);
async function openOfficialTariff(){
 const raw=v('taricCode');
 const code=String(raw||'').replace(/\\D/g,'');
 const status=$('taricTransferStatus');
 if(!code || ![6,8,10].includes(code.length)){
  if(status)status.textContent='Vul eerst een geldige code in: 6 cijfers (HS), 8 cijfers (GN) of 10 cijfers (TARIC). De voorloopnullen blijven behouden.';
  $('taricCode')?.focus();
  return;
 }
 let copied=false;
 try{
  if(navigator.clipboard && window.isSecureContext){await navigator.clipboard.writeText(code);copied=true}
  else{
   const helper=document.createElement('textarea');helper.value=code;helper.style.position='fixed';helper.style.opacity='0';document.body.appendChild(helper);helper.select();copied=document.execCommand('copy');helper.remove();
  }
 }catch(e){console.debug('[VVA]',e)}
 const url='https://ec.europa.eu/taxation_customs/dds2/taric/taric_consultation.jsp?Lang=nl';
 const w=window.open(url,'_blank');
 if(status){
  status.textContent=(copied?'Code '+code+' is naar het klembord gekopieerd. ':'')+
   (w?'De officiële EU-TARIC-pagina is geopend. Plak de code in “Goods code”, kies het land van oorsprong en controleer de maatregelen en het recht op de gewenste peildatum.':'Je browser blokkeerde het nieuwe tabblad. Open de officiële EU-TARIC-link hieronder en plak code '+code+'.')+
   ' Neem de gecontroleerde omschrijving, het recht, eventuele aanvullende code en maatregelen daarna over in VVA.';
 }
}
function transferTaricCode(){
 const raw=v('taricCode');
 const code=String(raw||'').replace(/\D/g,'');
 const status=$('taricTransferStatus');
 if(!code || ![6,8,10].includes(code.length)){
  if(status)status.textContent='Controleer de code: gebruik 6 cijfers (HS), 8 cijfers (GN) of 10 cijfers (TARIC).';
  return;
 }
 // Preserve leading zeroes: tariff codes remain strings, never numeric values.
 set('taricCodeFull',code);set('taricChecked',new Date().toISOString().slice(0,10));
 set('taricRate',v('dutyRate'));set('taricDescription',v('goodsDescription'));set('taricMeasures',v('measures'));
 if(v('dutyRate'))set('importDuty',v('dutyRate'));
 if(status)status.textContent='De door jou gecontroleerde tariefgegevens zijn in het VVA-dossier vastgelegd. Controleer of de omschrijving, oorsprong, het recht, de aanvullende codes en maatregelen overeenkomen met de officiële EU-TARIC-raadpleging. De datum van vastlegging is '+new Date().toLocaleDateString('nl-NL')+'.';
}

async function openImport(btn){
 // Eenvoudige wachtwoordpoort voor de statische GitHub Pages-versie.
 let deviceOk=false;try{deviceOk=localStorage.getItem('vvaImportUnlockedDevice')==='yes'}catch(e){deviceOk=false}
 if(sessionStorage.getItem('vvaImportUnlocked')==='yes'||deviceOk){showTab('import',btn);return}
 const entered=window.prompt('Import & BPM is alleen toegankelijk voor de beheerder. Voer het beheerderswachtwoord in:');
 if(entered===null)return;
 try{
  const bytes=new TextEncoder().encode(entered);
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const hash=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
  if(hash==='e57ac1f27fed2fbca1b5dd85737400d3318860f5133526d51658dd5536de984a'){
   sessionStorage.setItem('vvaImportUnlocked','yes');
   try{if(window.confirm('Wachtwoord correct. Dit apparaat onthouden, zodat je het hier niet opnieuw hoeft in te voeren?'))localStorage.setItem('vvaImportUnlockedDevice','yes')}catch(e){console.debug('[VVA]',e)}
   showTab('import',btn);
  }else{alert('Onjuist wachtwoord. Import & BPM blijft afgeschermd.');}
 }catch(e){alert('De wachtwoordcontrole werkt niet in deze browser. Open de website via HTTPS en probeer opnieuw.');}
}
function showTab(id,btn){document.querySelectorAll('.tabpane').forEach(x=>x.classList.remove('active'));document.querySelectorAll('.tab').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-selected','false');x.tabIndex=-1});$(id).classList.add('active');const t=btn||document.querySelector('.tab[aria-controls="'+id+'"]');if(t){t.classList.add('active');t.setAttribute('aria-selected','true');t.tabIndex=0}if(id==='energy'&&!energyPoint&&!energyGpsAttempted){energyGpsAttempted=true;useMyLocation(true)}}
function set(id,value){if(value!==undefined&&value!==null&&value!=='')$(id).value=value}
function dateValue(x){if(!x)return '';let s=String(x);if(/^\d{8}$/.test(s))return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);return ''}
function updateDerivedRdw(){
 const first=v('first'),nl=v('nlfirst'),apk=v('apk');
 if(first&&nl){const a=new Date(first+'T00:00:00'),b=new Date(nl+'T00:00:00');$('importStatus').value=a.getTime()<b.getTime()?'Waarschijnlijk importvoertuig (eerste toelating vóór registratie NL)':'Geen importindicatie op basis van deze datums';}else $('importStatus').value='Niet vast te stellen met beschikbare datums';
 if(apk){const d=new Date(apk+'T23:59:59');$('apkStatus').value=d.getTime()>=Date.now()?'APK geldig t/m '+apk:'APK-vervaldatum verstreken: '+apk;}else $('apkStatus').value='Geen APK-vervaldatum beschikbaar';
}

function cleanPlate(x){return x.toUpperCase().replace(/[^A-Z0-9]/g,'')}
// OCR geeft kentekens vaak terug met spaties of streepjes (bijv. GBD-48-H).
// Zoek daarom in de volledige herkende regel, niet in losse woorden.
function extractDutchPlateCandidates(text){
 const normalized=cleanPlate(text);
 const found=new Set();
 const formats=['LLDDDL','LLLDDL','DDLLLD','DDLLDD','LLDDLL','LLLLDD','DDDDLL','DLLLDD','LDDLLL','LDDDLL'];
 const toLetter={'0':'O','1':'I','2':'Z','5':'S','6':'G','8':'B'};
 const toDigit={'O':'0','Q':'0','D':'0','I':'1','L':'1','Z':'2','S':'5','G':'6','B':'8'};
 for(let i=0;i<=normalized.length-6;i++){
  const raw=normalized.slice(i,i+6);
  if(isDutchPlateCandidate(raw)){found.add(raw);continue;}
  // Corrigeer alleen veelvoorkomende OCR-verwisselingen op basis van
  // de positie in een bestaand Nederlands kentekenpatroon.
  for(const format of formats){
   let candidate='';
   for(let j=0;j<6;j++){
    const ch=raw[j], want=format[j];
    candidate+=want==='L'?(/[A-Z]/.test(ch)?ch:(toLetter[ch]||ch)):(/[0-9]/.test(ch)?ch:(toDigit[ch]||ch));
   }
   if(isDutchPlateCandidate(candidate))found.add(candidate);
  }
 }
 return [...found];
}

// Gratis kentekenherkenning in de browser met Tesseract.js (geen betaalde OCR/API).
let plateOcrWorkerPromise=null;
async function getPlateOcrWorker(){
 if(!window.Tesseract){
  await new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
   script.onload=resolve;script.onerror=()=>reject(new Error('De gratis OCR-bibliotheek kon niet worden geladen. Controleer je internetverbinding.'));
   document.head.appendChild(script);
  });
 }
 if(!plateOcrWorkerPromise)plateOcrWorkerPromise=window.Tesseract.createWorker('eng',1,{logger:m=>{
  const el=$('plateOcrStatus');if(el&&m.status==='recognizing text')el.textContent='Kentekenfoto wordt gelezen… '+Math.round((m.progress||0)*100)+'%';
 }}).then(async worker=>{await worker.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',preserve_interword_spaces:'1'});return worker;});
 return plateOcrWorkerPromise;
}
let plateCropImage=null,plateCropObjectUrl=null;
function cancelPlateCrop(){
 const panel=$('plateCropPanel');if(panel)panel.style.display='none';
 if(plateCropObjectUrl){URL.revokeObjectURL(plateCropObjectUrl);plateCropObjectUrl=null;}
 plateCropImage=null;
}
function applyPlateCropZoom(){
 const canvas=$('plateCropCanvas');if(!canvas)return;
 canvas.style.width=(plateCropZoom*100)+'%';
 const label=$('plateZoomLabel');if(label)label.textContent='Zoom '+Math.round(plateCropZoom*100)+'% · '+(plateCropPanMode?'foto verschuiven':'kader tekenen');
}
function setPlateCropMode(mode){
 plateCropPanMode=mode==='pan';plateCropDrag=null;
 const canvas=$('plateCropCanvas');if(canvas)canvas.style.touchAction=plateCropPanMode?'pan-x pan-y':'none';
 applyPlateCropZoom();
}
function zoomPlateCrop(factor){
 if(!plateCropImage)return;
 plateCropZoom=Math.max(1,Math.min(4,plateCropZoom*factor));
 if(plateCropZoom>1)setPlateCropMode('pan');else setPlateCropMode('draw');
 applyPlateCropZoom();
}
function resetPlateCropZoom(){plateCropZoom=1;setPlateCropMode('draw');applyPlateCropZoom();const view=$('plateCropViewport');if(view){view.scrollLeft=0;view.scrollTop=0;}}
function drawPlateCrop(){
 const canvas=$('plateCropCanvas');if(!canvas||!plateCropImage)return;
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(plateCropImage,0,0,canvas.width,canvas.height);
 if(plateCropRect){const r=plateCropRect;ctx.save();ctx.fillStyle='rgba(0,0,0,.42)';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.clearRect(r.x,r.y,r.w,r.h);ctx.drawImage(plateCropImage,r.x/plateCropScale,r.y/plateCropScale,r.w/plateCropScale,r.h/plateCropScale,r.x,r.y,r.w,r.h);ctx.strokeStyle='#00e5ff';ctx.lineWidth=Math.max(4,canvas.width/250);ctx.strokeRect(r.x,r.y,r.w,r.h);ctx.restore();}
}
function cropPointerPos(e){const c=$('plateCropCanvas'),r=c.getBoundingClientRect();return {x:Math.max(0,Math.min(c.width,(e.clientX-r.left)*c.width/r.width)),y:Math.max(0,Math.min(c.height,(e.clientY-r.top)*c.height/r.height))};}
function initPlateCropCanvas(){
 const c=$('plateCropCanvas');if(!c||c.dataset.bound)return;c.dataset.bound='1';
 // iPhone/Safari: voorkom dat een sleepbeweging op het canvas de hele pagina laat scrollen.
 c.style.touchAction='none';c.style.webkitUserSelect='none';c.style.userSelect='none';
 const panel=$('plateCropPanel');if(panel){panel.style.touchAction='pan-y';panel.style.overscrollBehavior='contain';}
 const begin=e=>{if(!plateCropImage||plateCropPanMode)return;e.preventDefault();plateCropDrag=cropPointerPos(e);plateCropRect={x:plateCropDrag.x,y:plateCropDrag.y,w:1,h:1};try{if(c.setPointerCapture&&e.pointerId!==undefined)c.setPointerCapture(e.pointerId);}catch(_){console.debug('[VVA]',_)}drawPlateCrop();};
 const move=e=>{if(!plateCropDrag||plateCropPanMode)return;e.preventDefault();const q=cropPointerPos(e);plateCropRect={x:Math.min(q.x,plateCropDrag.x),y:Math.min(q.y,plateCropDrag.y),w:Math.abs(q.x-plateCropDrag.x),h:Math.abs(q.y-plateCropDrag.y)};drawPlateCrop();};
 const finish=e=>{if(!plateCropDrag||plateCropPanMode)return;if(e&&e.cancelable)e.preventDefault();if(e&&typeof e.clientX==='number'){const q=cropPointerPos(e);plateCropRect={x:Math.min(q.x,plateCropDrag.x),y:Math.min(q.y,plateCropDrag.y),w:Math.abs(q.x-plateCropDrag.x),h:Math.abs(q.y-plateCropDrag.y)};}plateCropDrag=null;drawPlateCrop();};
 c.addEventListener('pointerdown',begin,{passive:false});c.addEventListener('pointermove',move,{passive:false});
 c.addEventListener('pointerup',finish,{passive:false});c.addEventListener('pointercancel',finish,{passive:false});
 // Fallback voor Safari-versies die touch-scrolling toch aan de pagina doorgeven.
 c.addEventListener('touchstart',e=>{if(!plateCropImage||plateCropPanMode||!e.touches.length)return;e.preventDefault();const t=e.touches[0],q=cropPointerPos(t);plateCropDrag=q;plateCropRect={x:q.x,y:q.y,w:1,h:1};drawPlateCrop();},{passive:false});
 c.addEventListener('touchmove',e=>{if(!plateCropDrag||plateCropPanMode||!e.touches.length)return;e.preventDefault();const q=cropPointerPos(e.touches[0]);plateCropRect={x:Math.min(q.x,plateCropDrag.x),y:Math.min(q.y,plateCropDrag.y),w:Math.abs(q.x-plateCropDrag.x),h:Math.abs(q.y-plateCropDrag.y)};drawPlateCrop();},{passive:false});
 c.addEventListener('touchend',e=>{if(!plateCropDrag||plateCropPanMode)return;if(e.cancelable)e.preventDefault();plateCropDrag=null;drawPlateCrop();},{passive:false});
}

let vehiclePhotoRequest=0;
function clearVehiclePhoto(){
 const panel=$('vehiclePhotoPanel'); if(panel)panel.style.display='none';
 const img=$('vehiclePhoto');
 if(img){img.removeAttribute('src');img.dataset.matchStatus='';img.dataset.sourceTitle='';}
}
function normalizePhotoToken(value){
 return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
async function updateVehiclePhoto(){
 const make=v('make').trim(), model=v('model').trim();
 if(!make||!model){clearVehiclePhoto();saveLastVehicle();return}
 const request=++vehiclePhotoRequest;
 const year=(v('first')||'').slice(0,4);
 const query=[make,model,year].filter(Boolean).join(' ');
 const panel=$('vehiclePhotoPanel'), img=$('vehiclePhoto');
 $('vehiclePhotoTitle').textContent=[make,model,year].filter(Boolean).join(' ');
 $('vehiclePhotoNote').textContent='Foto zoeken op uitsluitend merk, type en bouwjaar…';
 panel.style.display='block';
 img.removeAttribute('src');
 img.dataset.matchStatus='';
 img.dataset.sourceTitle='';
 try{
  const url='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('filetype:bitmap '+query)+'&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url&iiurlwidth=900&format=json&origin=*';
  const response=await fetch(url);
  if(!response.ok)throw new Error('Afbeeldingendatabase niet bereikbaar');
  const data=await response.json();
  if(request!==vehiclePhotoRequest)return;
  const pages=Object.values(data.query?.pages||{});
  const makeTokens=normalizePhotoToken(make).split(' ').filter(t=>t.length>1);
  const modelTokens=normalizePhotoToken(model).split(' ').filter(t=>t.length>1);
  const yearToken=year && Number(year)>=2000 ? year : '';
  const candidates=pages.map(p=>{
    const title=normalizePhotoToken((p.title||'').replace(/^file /,''));
    const hasMake=makeTokens.every(t=>title.includes(t));
    const hasModel=modelTokens.every(t=>title.includes(t));
    const hasYear=!yearToken||title.includes(yearToken);
    const score=(hasMake?5:0)+(hasModel?8:0)+(hasYear?5:0);
    return {page:p,score,hasYear};
  }).filter(x=>x.score>=13&&x.page.imageinfo?.[0]?.thumburl);
  candidates.sort((a,b)=>b.score-a.score);
  const chosen=candidates[0];
  if(!chosen){
    $('vehiclePhotoNote').textContent='Geen passende foto gevonden op basis van merk, type en bouwjaar. Er wordt bewust geen willekeurige auto getoond.';
    img.dataset.matchStatus='not-found';
    saveLastVehicle();
    return;
  }
  img.dataset.matchStatus='model-match';
  img.dataset.sourceTitle=chosen.page.title||'';
  img.src=chosen.page.imageinfo[0].thumburl;
  img.onload=()=>{
    if(request!==vehiclePhotoRequest)return;
    $('vehiclePhotoNote').textContent='Foto gezocht op merk, type en bouwjaar: '+(chosen.page.title||'Wikimedia Commons')+'. Dit is een passende modelafbeelding, geen bewijsfoto van de individuele auto.';
    saveLastVehicle();
  };
  img.onerror=()=>{
    if(request!==vehiclePhotoRequest)return;
    img.dataset.matchStatus='not-found';
    $('vehiclePhotoNote').textContent='De gevonden afbeelding kon niet worden geladen. Er wordt geen andere, mogelijk verkeerde auto getoond.';
    saveLastVehicle();
  };
 }catch(e){
  if(request===vehiclePhotoRequest){
    img.dataset.matchStatus='not-found';
    $('vehiclePhotoNote').textContent='Geen passende foto beschikbaar. De voertuiggegevens zijn wel opgehaald.';
    saveLastVehicle();
  }
 }
}

let rdwLookupSequence=0;
let vvaEvLookupSequence=0;
let vvaEvVehicleKey='';
function clearVehicleEvData(nextPlate=''){
 const idsToClear=['evPlate','evMileage','evMotorPower','evGrossKwh','evReferenceKwh','evMeasuredKwh','evSoh','evWltp','evRealRange','evConsumption','evAcPower','evDcPower','evTestDate','evTestSource','evNotes','evTestMethod','evTester','evCellMin','evCellMax','evBatteryTemp','evFaultCodes','evReportReference','battery','rdwBatteryNet','rdwAcCharge','rdwDcCharge','rdwEvConsumption','rdwEvSpecSource'];
 idsToClear.forEach(id=>{if($(id))$(id).value='';});
 if($('evPlate'))$('evPlate').value=nextPlate;
 if($('evSpecLookupStatus'))$('evSpecLookupStatus').textContent='EV-gegevens worden opnieuw bepaald voor het actuele kenteken. Oude voertuigwaarden zijn gewist.';
 window.vvaEvCandidateRecords=[];window.vvaEvCandidateContext=null;window.vvaSelectedEvVariantLabel='';
 vvaEvVehicleKey=nextPlate;vvaEvLookupSequence++;
}

async function fetchRdwJsonWithFallback(url){
 const parsed=new URL(url);
 const dataset=(parsed.pathname.match(/\/resource\/([a-z0-9-]+)\.json$/i)||[])[1];
 const plate=parsed.searchParams.get('kenteken')||cleanPlate(v('plate'));
 if(!dataset||!plate)throw Error('RDW-opvraag bevat geen geldige dataset of kenteken.');
 const workerUrl='https://vva-ai-kenteken.vangompelruud.workers.dev/rdw?dataset='+encodeURIComponent(dataset)+'&kenteken='+encodeURIComponent(plate);
 let lastError=null;
 // Eerst via de beveiligde VVA Worker: hiermee vermijden we CORS-problemen op iPhone/Safari.
 try{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),20000);
  let response;
  try{
   response=await fetch(workerUrl,{method:'GET',cache:'no-store',credentials:'omit',signal:controller.signal,headers:{'Accept':'application/json'}});
  }finally{clearTimeout(timer);}
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(payload.error||('VVA RDW-koppeling HTTP '+response.status));
  if(!Array.isArray(payload.data))throw Error('VVA RDW-koppeling gaf geen geldige gegevenslijst terug.');
  return {data:payload.data,source:'RDW via beveiligde VVA-koppeling'};
 }catch(err){lastError=err;}
 // Terugval: rechtstreeks naar de officiële openbare RDW-API.
 try{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),20000);
  let response;
  try{
   response=await fetch(url,{method:'GET',cache:'no-store',credentials:'omit',signal:controller.signal,headers:{'Accept':'application/json'}});
  }finally{clearTimeout(timer);}
  if(!response.ok)throw Error('RDW Open Data HTTP '+response.status);
  const data=await response.json();
  if(!Array.isArray(data))throw Error('RDW gaf geen JSON-lijst terug.');
  return {data,source:'RDW Open Data rechtstreeks'};
 }catch(err){lastError=err;}
 throw Error('RDW-opvraging mislukt. Controleer of de VVA Cloudflare Worker is bijgewerkt en probeer opnieuw. Technische melding: '+(lastError?.message||'onbekende fout'));
}

async function lookupRDW(){
 const requestId=++rdwLookupSequence;
 const plate=cleanPlate(v('plate'));
 if(!plate){$('status').textContent='Vul eerst een kenteken in.';return}
 $('plate').value=plate;
 clearVehicleEvData(plate);
 $('status').textContent='RDW-voertuiggegevens en brandstofgegevens worden opgehaald via de beveiligde VVA-koppeling…';clearVehiclePhoto();clearEnergyResults('Voertuig gewijzigd; zoek laadpunten of tankstations opnieuw.');
 const clear=['importStatus','apkStatus','make','model','first','nlfirst','km','category','body','color','fuel','power','epower','battery','range','mass','catalogue','apk','co2','emission','seats','doors','cylinders','displacement','massEmpty','maxMass','towBraked','towUnbraked','length','width','height','wheelbase','euroCategory','vehicleType','regDate','grossBpmRdw','fuelCombined','fuelCity','fuelOutside','co2Weighted','emissionCode','electricPower','hybridClass','odometerJudgement','odometerYear','evDriveType','rdwBatteryNet','rdwAcCharge','rdwDcCharge','rdwEvConsumption','rdwEvSpecSource'];
 clear.forEach(id=>$(id).value='');syncMarketProfile();$('rdwsource').value='Bezig…';
 try{
  const mainUrl='https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken='+encodeURIComponent(plate)+'&$limit=1';
  const mainResult=await fetchRdwJsonWithFallback(mainUrl);
  const rows=mainResult.data;
  if(requestId!==rdwLookupSequence)return;
  if(!rows.length){$('rdwsource').value='Niet gevonden';$('status').textContent='Geen voertuig gevonden voor dit kenteken.';return}
  const d=rows[0],pick=(obj,...keys)=>{for(const k of keys)if(obj&&obj[k]!==undefined&&obj[k]!==null&&obj[k]!=='')return obj[k];return ''};
  const setIf=(id,val)=>{if(val!==''&&val!==null&&val!==undefined)set(id,val)};
  setIf('make',pick(d,'merk'));setIf('model',pick(d,'handelsbenaming'));
  setIf('first',dateValue(pick(d,'datum_eerste_toelating')));
  setIf('nlfirst',dateValue(pick(d,'datum_eerste_tenaamstelling_in_nederland')));
  setIf('category',pick(d,'voertuigsoort'));setIf('body',pick(d,'inrichting'));
  setIf('color',pick(d,'eerste_kleur'));setIf('mass',pick(d,'massa_rijklaar'));
  setIf('massEmpty',pick(d,'massa_ledig_voertuig'));setIf('catalogue',pick(d,'catalogusprijs'));
  setIf('apk',dateValue(pick(d,'vervaldatum_apk')));
  setIf('seats',pick(d,'aantal_zitplaatsen'));setIf('doors',pick(d,'aantal_deuren'));
  setIf('cylinders',pick(d,'aantal_cilinders'));setIf('displacement',pick(d,'cilinderinhoud'));
  setIf('maxMass',pick(d,'toegestane_maximum_massa_voertuig'));
  setIf('towBraked',pick(d,'maximum_trekken_massa_geremd'));
  setIf('towUnbraked',pick(d,'maximum_massa_trekken_ongeremd'));
  setIf('length',pick(d,'lengte'));setIf('width',pick(d,'breedte'));setIf('height',pick(d,'hoogte_voertuig'));
  setIf('wheelbase',pick(d,'wielbasis'));setIf('euroCategory',pick(d,'europese_voertuigcategorie'));
  setIf('vehicleType',[pick(d,'type'),pick(d,'variant'),pick(d,'uitvoering')].filter(Boolean).join(' / '));
  setIf('regDate',dateValue(pick(d,'datum_tenaamstelling')));setIf('grossBpmRdw',pick(d,'bruto_bpm'));
  setIf('odometerJudgement',pick(d,'tellerstandoordeel'));setIf('odometerYear',pick(d,'jaar_laatste_registratie_tellerstand'));
  let fuelNote='Brandstofdataset niet opgehaald';
  try{
   const fuelUrl='https://opendata.rdw.nl/resource/8ys7-d773.json?kenteken='+encodeURIComponent(plate)+'&$limit=10';
   const fuelResult=await fetchRdwJsonWithFallback(fuelUrl);
   const fuelRows=fuelResult.data;
   if(requestId!==rdwLookupSequence)return;
   if(fuelRows.length){
    const pickFuel=(obj,...keys)=>{for(const k of keys)if(obj&&obj[k]!==undefined&&obj[k]!==null&&obj[k]!=='')return obj[k];return ''};
    const fuels=fuelRows.map(f=>String(pickFuel(f,'brandstof_omschrijving')||'').trim()).filter(Boolean);
    const hybridClasses=fuelRows.map(f=>String(pickFuel(f,'klasse_hybride_elektrisch_voertuig')||'').trim()).filter(Boolean);
    const hybridClass=hybridClasses.find(Boolean)||'';
    const isPhev=/^OVC-HEV$/i.test(hybridClass);
    const isFuelCell=/FCHV/i.test(hybridClass);
    const isElectric=fuels.some(x=>/elektriciteit|electric/i.test(x));
    const driveType=isPhev?'PHEV – plug-inhybride':(isFuelCell?'Brandstofcel-elektrisch':(isElectric?'BEV – volledig elektrisch':''));
    const primary=fuelRows.find(f=>/elektriciteit|electric/i.test(String(pickFuel(f,'brandstof_omschrijving'))))||fuelRows[0];
    const combustion=fuelRows.find(f=>!/elektriciteit|electric/i.test(String(pickFuel(f,'brandstof_omschrijving'))))||fuelRows[0];
    if(driveType)setIf('evDriveType',driveType);
    setIf('fuel',fuels.join(' + '));
    // RDW publishes separate fuel rows. Use electric power from the electric row,
    // combustion power/consumption from the corresponding fuel row.
    setIf('power',pickFuel(combustion,'nettomaximumvermogen'));
    const electricPower=pickFuel(primary,'netto_max_vermogen_elektrisch','netto_maximumvermogen_elektrisch');
    setIf('electricPower',electricPower);setIf('epower',electricPower);
    const rdwWltpRange=isPhev
      ?pickFuel(primary,'actie_radius_extern_opladen_wltp','actieradius_extern_opladen_wltp','actieradius_elektrisch_wltp')
      :pickFuel(primary,'actieradius_elektrisch_wltp','elektrische_actieradius_wltp','wltp_actieradius','actieradius_elektrisch');
    setIf('range',rdwWltpRange);
    const rdwWhKm=isPhev
      ?pickFuel(primary,'elektrisch_verbruik_extern_opladen_wltp','elektrisch_verbruik_wltp')
      :pickFuel(primary,'elektriciteitsverbruik_volledig_elektrisch','elektrisch_verbruik_wltp','elektrisch_verbruik');
    if(rdwWhKm&&$('evConsumption')&&!v('evConsumption'))$('evConsumption').value=(Number(String(rdwWhKm).replace(',','.'))/10).toFixed(1);
    setIf('fuelCombined',pickFuel(combustion,'brandstofverbruik_gecombineerd'));
    setIf('fuelCity',pickFuel(combustion,'brandstofverbruik_stad'));setIf('fuelOutside',pickFuel(combustion,'brandstofverbruik_buiten'));
    setIf('co2',pickFuel(combustion,'emissie_co2_gecombineerd_wltp','co2_uitstoot_gecombineerd'));
    setIf('co2Weighted',pickFuel(combustion,'co2_uitstoot_gewogen','elektriciteitsverbruik_gewogen_gecombineerd'));setIf('emission',pickFuel(combustion,'emissiecode_omschrijving'));
    setIf('emissionCode',pickFuel(combustion,'milieuklasse_eg_goedkeuring_licht','milieuklasse_eg_goedkeuring_zwaar'));
    setIf('hybridClass',hybridClass);
    fuelNote='RDW-brandstofgegevens opgehaald'+(driveType?' – '+driveType:'');
   }
  }catch(fuelError){fuelNote='Brandstofdataset niet bereikbaar'}
  if(requestId!==rdwLookupSequence)return;
  $('rdwsource').value='RDW Open Data – basis + brandstof';
  updateDerivedRdw();
  syncMarketProfile();
  autoFillEvFromVehicle('RDW Open Data');
  lookupEvSpecsFromDataset(requestId,plate).then(()=>{if(requestId===rdwLookupSequence&&cleanPlate(v('plate'))===plate)syncEvSpecsToRdw();}).catch(()=>{});
  $('status').textContent='RDW-gegevens opgehaald. '+fuelNote+'. Batterijcapaciteit en laadvermogen worden alleen aangevuld uit een passende technische bron; batterijgezondheid vereist een echte meting.';
  await updateVehiclePhoto();if(requestId!==rdwLookupSequence)return;saveLastVehicle();await lookupRecalls();
 }catch(e){
  if(requestId!==rdwLookupSequence)return;
  let restored=false;
  try{
   const cache=readStore('vva_vehicle_cache',{});
   const saved=cache[plate];
   if(saved&&saved.fields){Object.entries(saved.fields).forEach(([id,value])=>{if($(id))$(id).value=value??'';});restored=true;}if(restored)syncMarketProfile();
  }catch(cacheError){}
  $('rdwsource').value=restored?'Opgeslagen voertuiggegevens':'Ophalen mislukt';
  $('status').textContent=restored
   ?'RDW-verbinding niet beschikbaar. De laatst succesvol opgehaalde gegevens voor dit kenteken zijn teruggezet ('+e.message+'). Controleer de actualiteit zodra RDW weer bereikbaar is.'
   :'Kentekenopvraag mislukt: RDW en de alternatieve verbinding zijn niet bereikbaar. Voor dit kenteken staan nog geen eerder opgehaalde gegevens op dit apparaat ('+e.message+').';
  updateEnergyVehicleHint();
 }
}
async function lookupRecalls(){
 const plate=cleanPlate(v('plate'));
 if(!plate){$('recallSummary').textContent='Vul eerst een kenteken in.';return}
 $('recallSummary').textContent='RDW-terugroepregister wordt geraadpleegd…';$('recallList').innerHTML='';$('recallsData').value='';
 try{
  const statusUrl='https://opendata.rdw.nl/resource/t49b-isb7.json?kenteken='+encodeURIComponent(plate)+'&$limit=100';
  const sr=await fetch(statusUrl);
  if(!sr.ok)throw Error('Statusregister HTTP '+sr.status);
  const statuses=await sr.json();
  if(!statuses.length){$('recallSummary').textContent='Geen terugroepacties gevonden voor dit kenteken in het RDW-statusregister.';$('recallsData').value='[]';return}
  const refs=[...new Set(statuses.map(x=>x.referentiecode_rdw).filter(Boolean))];
  const detailRows=[];
  for(const ref of refs){
   const url='https://opendata.rdw.nl/resource/j9yg-7rg9.json?referentiecode_rdw='+encodeURIComponent(ref)+'&$limit=5';
   const r=await fetch(url);if(r.ok){const a=await r.json();detailRows.push(...a)}
  }
  const riskRows=[];
  for(const ref of refs){
   try{const r=await fetch('https://opendata.rdw.nl/resource/9ihi-jgpf.json?referentiecode_rdw='+encodeURIComponent(ref)+'&$limit=10');if(r.ok)riskRows.push(...await r.json())}catch(_){console.debug('[VVA]',_)}
  }
  const records=statuses.map(st=>{
   const d=detailRows.find(x=>x.referentiecode_rdw===st.referentiecode_rdw)||{};
   const risk=riskRows.filter(x=>x.referentiecode_rdw===st.referentiecode_rdw);
   const code=String(st.code_status||'').toUpperCase(); const statusText=String(st.status||'').toLowerCase(); const open=code==='O'||statusText.includes('openstaand');
   return {reference:st.referentiecode_rdw||'',status:open?'Openstaand':'Herstel gemeld',producerCode:d.referentiecode_producent||'',producer:d.meldende_producent_distributeur||'',defect:d.omschrijving_defect||'Detailomschrijving niet beschikbaar in RDW-open data',category:d.categorie_defect||'',consequences:d.materi_le_gevolgen||d.materiele_gevolgen||'',repair:d.beschrijving_van_het_herstel||'',risk:d.risicobeoordeling_rdw||'',riskDetails:risk.map(x=>x.mogelijk_gevaar||x.code_mogelijk_gevaar||'').filter(Boolean).join('; '),remarks:d.opmerkingen_rdw||'',published:d.publicatiedatum_rdw_dt||'',more:d.meer_informatie_op_internet||'',phone:d.meer_informatie_via_telefoonnummer||''};
  });
  $('recallsData').value=JSON.stringify(records);
  const openCount=records.filter(x=>x.status==='Openstaand').length;
  $('recallSummary').innerHTML='<b>'+openCount+' openstaand(e) van '+records.length+' geregistreerde terugroepactie(s)</b><br>Controle uitgevoerd op '+new Date().toLocaleString('nl-NL')+'.';
  $('recallList').innerHTML=records.map((x,i)=>'<article class="result" style="margin-top:12px;border-left:5px solid '+(x.status==='Openstaand'?'#c58a00':'#27804b')+'"><h3>Terugroepactie '+(i+1)+' – '+esc(x.status)+'</h3><p><b>RDW-referentie:</b> '+esc(x.reference)+'</p><p><b>Referentiecode producent:</b> '+esc(x.producerCode||'Niet beschikbaar')+'</p><p><b>Producent/distributeur:</b> '+esc(x.producer||'Niet beschikbaar')+'</p><p><b>Categorie defect:</b> '+esc(x.category||'Niet beschikbaar')+'</p><p><b>Omschrijving defect:</b> '+esc(x.defect||'Niet beschikbaar')+'</p><p><b>Materiële gevolgen:</b> '+esc(x.consequences||'Niet beschikbaar')+'</p><p><b>Risico RDW:</b> '+esc(x.risk||x.riskDetails||'Niet beschikbaar')+'</p><p><b>Herstel:</b> '+esc(x.repair||'Niet beschikbaar')+'</p>'+(x.remarks?'<p><b>Opmerkingen RDW:</b> '+esc(x.remarks)+'</p>':'')+(x.more?'<p><a href="'+esc(x.more)+'" target="_blank" rel="noopener">Meer informatie fabrikant</a></p>':'')+(x.phone?'<p><b>Telefoon:</b> '+esc(x.phone)+'</p>':'')+'</article>').join('');
 }catch(e){$('recallSummary').textContent='Terugroepacties ophalen is niet gelukt ('+e.message+'). Probeer opnieuw of controleer rechtstreeks via de RDW-kentekencheck.'}
}
async function checkVIN(){
 const vin=String(v('vin')||'').toUpperCase().replace(/[\s-]/g,'');
 $('vin').value=vin;
 const status=$('status');
 if(!vin){status.textContent='Vul eerst het VIN/chassisnummer in.';return}
 if(vin.length!==17){status.textContent='Ongeldig VIN: een standaard VIN bevat precies 17 tekens. Je hebt '+vin.length+' tekens ingevuld.';return}
 if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)){status.textContent='Ongeldig VIN: gebruik alleen letters en cijfers. De letters I, O en Q zijn niet toegestaan.';return}
 if(/^0{3}/.test(vin)){status.textContent='Controleer het VIN: de eerste drie tekens (fabrikantcode/WMI) lijken niet geldig.';return}
 status.textContent='VIN-database wordt geraadpleegd…';clearVehiclePhoto();
 try{
  const response=await fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+encodeURIComponent(vin)+'?format=json');
  if(!response.ok)throw new Error('VIN-database antwoordde met HTTP '+response.status);
  const data=await response.json();
  const x=data.Results&&data.Results[0];
  if(!x)throw new Error('Geen decodeergegevens ontvangen.');
  const has=(value)=>value!==undefined&&value!==null&&String(value).trim()!==''&&String(value).trim()!=='Not Applicable';
  const put=(id,value)=>{if(has(value))set(id,String(value).trim())};
  put('make',x.Make);
  put('model',x.Model);
  put('category',x.VehicleType);
  put('body',x.BodyClass);
  put('fuel',x.FuelTypePrimary);
  put('vehicleType',x.Trim);
  put('cylinders',x.EngineCylinders);
  put('displacement',x.DisplacementCC);
  put('seats',x.NumberOfSeats);
  put('doors',x.Doors);
  put('power',x.EngineKW);
  put('euroCategory',x.VehicleType);
  const year=has(x.ModelYear)?x.ModelYear:'';
  const decoded=!!(has(x.Make)||has(x.Model));
  if(!decoded){
   status.textContent='De VIN-database heeft dit chassisnummer herkend, maar geen merk of model teruggegeven. Dit komt voor bij sommige Europese voertuigen.';
   return;
  }
  autoFillEvFromVehicle('VIN-decoder (NHTSA)');
  status.textContent='VIN-opvraag voltooid. '+[x.Make,x.Model,year].filter(has).join(' ')+' ingevuld waar beschikbaar. Beschikbare EV-gegevens zijn overgenomen; controleer de gegevens. Europese voertuiggegevens en batterijgegevens kunnen beperkt zijn.';updateEnergyVehicleHint();saveLastVehicle();await updateVehiclePhoto();
 }catch(error){
  status.textContent='VIN-opvraag mislukt: '+(error&&error.message?error.message:'verbinding met VIN-database niet beschikbaar')+'. Probeer het later opnieuw of vul de gegevens handmatig in.';
 }
}

// Tankstations en laadpunten: locatie via GPS of handmatige plaats/postcode.

function addGoogleMapsLocationButton(){
 const st=$('energyStatus');
 let b=$('googleMapsLocationButton');
 if(!b){b=document.createElement('button');b.id='googleMapsLocationButton';b.type='button';b.className='secondary';b.style.marginTop='8px';b.textContent='Bekijk locatie in Google Maps';b.onclick=()=>{if(energyPoint)window.open('https://www.google.com/maps/search/?api=1&query='+energyPoint.lat+','+energyPoint.lon,'_blank','noopener')};st.insertAdjacentElement('afterend',b)}
}
function isValidDutchHistoryPlate(value){
 const p=String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 // Nederlandse kentekens hebben zes tekens; korte invoer zoals G, GB of GBD4 is geen kenteken.
 return p.length===6 && /[A-Z]/.test(p) && /[0-9]/.test(p);
}
function saveLastVehicle(){
 const vehicleFields=['plate','vin','make','model','first','km','category','body','color','fuel','power','epower','battery','range','mass','catalogue','apk','co2','emission','nlfirst','seats','doors','cylinders','displacement','massEmpty','maxMass','towBraked','towUnbraked','length','width','height','wheelbase','euroCategory','vehicleType','regDate','grossBpmRdw','fuelCombined','fuelCity','fuelOutside','co2Weighted','emissionCode','electricPower','hybridClass','odometerJudgement','odometerYear','importStatus','apkStatus','rdwsource','recallsData'];
 const fields={};vehicleFields.forEach(id=>fields[id]=v(id));
 const clean=String(v('plate')||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 const validPlate=isValidDutchHistoryPlate(clean);
 const data={...fields,fields,plate:validPlate?clean:'',vin:v('vin'),make:v('make'),model:v('model'),year:(v('first')||'').slice(0,4),photo:($('vehiclePhoto')?.dataset.matchStatus==='model-match'?$('vehiclePhoto').src:''),photoSource:($('vehiclePhoto')?.dataset.sourceTitle||''),photoMatch:($('vehiclePhoto')?.dataset.matchStatus||'not-found'),savedAt:new Date().toISOString()};
 if(!data.plate&&!data.vin)return;
 try{
  localStorage.setItem('vva_last_vehicle',JSON.stringify(data));
  if(validPlate){let cache=readStore('vva_vehicle_cache',{});cache[data.plate]=data;const keys=Object.keys(cache).sort((a,b)=>String(cache[b]?.savedAt||'').localeCompare(String(cache[a]?.savedAt||'')));for(const key of keys.slice(20))delete cache[key];localStorage.setItem('vva_vehicle_cache',JSON.stringify(cache));}
  let history=readStore('vva_plate_history',[]);
  history=history.filter(x=>isValidDutchHistoryPlate(x.plate));
  if(data.plate){
   history=history.filter(x=>String(x.plate).toUpperCase().replace(/[^A-Z0-9]/g,'')!==data.plate);
   history.unshift({plate:data.plate,make:data.make,model:data.model,year:data.year,vin:data.vin,savedAt:data.savedAt});
  }
  localStorage.setItem('vva_plate_history',JSON.stringify(history.slice(0,5)));
 }catch(e){console.debug('[VVA]',e)}
 renderLastVehicle();renderVehicleHistory();
}
function renderLastVehicle(){
 // De aparte kaart met alleen het laatst opgezochte voertuig is bewust verwijderd.
 renderVehicleHistory();
}
function renderVehicleHistory(){
 const panel=$('vehicleHistoryPanel'),list=$('vehicleHistoryList');if(!panel||!list)return;
 try{
  let a=readStore('vva_plate_history',[]);
  a=a.filter(x=>isValidDutchHistoryPlate(x.plate)).slice(0,5);
  localStorage.setItem('vva_plate_history',JSON.stringify(a));
  panel.style.display=a.length?'block':'none';
  // Geschiedenis bevat uitsluitend tekst; voertuigfoto's blijven alleen bij het actuele voertuig zichtbaar.
  a=a.map(x=>({plate:x.plate,make:x.make||'',model:x.model||'',year:x.year||'',vin:x.vin||'',savedAt:x.savedAt||''}));
  localStorage.setItem('vva_plate_history',JSON.stringify(a));
  list.innerHTML=a.map(x=>'<div class="history-item" style="display:flex;align-items:center;gap:14px;padding:14px;margin:8px 0;border:1px solid #d7e4f4;border-radius:12px;background:linear-gradient(135deg,#f8fbff,#edf5ff)">'+
   '<div style="flex:1;min-width:0"><b>'+esc([x.make,x.model,x.year].filter(Boolean).join(' ')||'Voertuig')+'</b><small>Kenteken: '+esc(x.plate)+'</small></div><button type="button" class="secondary" data-history-plate="'+esc(x.plate)+'">Gegevens opnieuw tonen</button></div>').join('');
 }catch(e){console.debug('[VVA]',e)}
}
async function loadHistoryPlate(plate){
 const selected=String(plate||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(!isValidDutchHistoryPlate(selected))return;
 try{
  const history=readStore('vva_plate_history',[]);
  if(!history.some(item=>String(item.plate||'').toUpperCase().replace(/[^A-Z0-9]/g,'')===selected))return;
  $('plate').value=selected;
  $('vin').value='';
  clearEnergyResults('Kenteken gewijzigd; zoek laadpunten of tankstations opnieuw.');
  window.scrollTo({top:0,behavior:'smooth'});
  await lookupRDW();
 }catch(e){$('status').textContent='Het bewaarde kenteken kon niet opnieuw worden opgezocht.';}
}

async function restoreLastVehicle(){
 try{
  const d=readStore('vva_last_vehicle',null);if(!d)return;
  const fields=d.fields||null;
  if(fields){Object.entries(fields).forEach(([id,value])=>{if($(id))$(id).value=value??'';});}
  else {$('plate').value=d.plate||'';$('vin').value=d.vin||'';$('make').value=d.make||'';$('model').value=d.model||'';}
  if(d.photo&&d.photoMatch==='model-match'){$('vehiclePhotoPanel').style.display='block';$('vehiclePhoto').src=d.photo;$('vehiclePhoto').dataset.matchStatus='model-match';$('vehiclePhoto').dataset.sourceTitle=d.photoSource||'';$('vehiclePhotoTitle').textContent=[d.make,d.model,d.year].filter(Boolean).join(' ');$('vehiclePhotoNote').textContent='Opgeslagen passende modelafbeelding. Dit is geen bewijsfoto van de individuele auto.'}
  updateEnergyVehicleHint();
  const hasDetails=fields&&Object.values(fields).some(x=>String(x||'').trim());
  if(!hasDetails&&d.plate){$('status').textContent='Oud opgeslagen kenteken gevonden. De voertuiggegevens worden opnieuw bij RDW opgehaald…';await lookupRDW();}
  else $('status').textContent='Alle bewaarde voertuiggegevens zijn teruggezet. Je kunt direct verder werken.';
 }catch(e){$('status').textContent='De bewaarde voertuiggegevens konden niet worden teruggezet. Zoek het kenteken opnieuw op.';}
}

// Betrouwbare tikbediening op iPhone/iPad voor laatst voertuig en kentekenhistorie.
document.addEventListener('click',function(event){
 const restore=event.target.closest('#restoreLastVehicleButton');
 if(restore){event.preventDefault();restoreLastVehicle();return;}
 const historyButton=event.target.closest('[data-history-plate]');
 if(historyButton){event.preventDefault();event.stopPropagation();loadHistoryPlate(historyButton.getAttribute('data-history-plate'));}
});
document.addEventListener('DOMContentLoaded',function(){
 const b=document.getElementById('restoreLastVehicleButton');
 if(b){b.style.minHeight='48px';b.style.touchAction='manipulation';b.style.pointerEvents='auto';}
});
function clearEnergyResults(message){
 const results=$('energyResults'),charging=$('chargingPriceSummary'),fuelBox=$('fuelPriceSummary');
 if(results)results.innerHTML='';
 const mapBox=$('energyMap');if(mapBox){mapBox.style.display='none';mapBox.innerHTML='';}
 if(charging){charging.innerHTML='';charging.style.display='none';}
 if(fuelBox){fuelBox.innerHTML='';fuelBox.style.display='none';}
 if(message&&$('energyStatus'))$('energyStatus').textContent=message;
}
let energyPoint=null;
let energyGpsAttempted=false;
async function fetchOverpass(query){
 const endpoints=[
  'https://ovp.dresel.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
 ];
 let lastError=null;
 for(const endpoint of endpoints){
  try{
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),45000);
   const response=await fetch(endpoint+'?data='+encodeURIComponent(query),{signal:controller.signal,headers:{'Accept':'application/json'}});
   clearTimeout(timer);
   if(!response.ok)throw new Error('HTTP '+response.status);
   return await response.json();
  }catch(error){lastError=error;}
 }
 throw new Error('Alle OpenStreetMap-servers zijn tijdelijk niet bereikbaar ('+(lastError?.message||'onbekende fout')+'). Probeer het later opnieuw.');
}

function updateEnergyVehicleHint(){const f=(v('fuel')||'').toLowerCase();const electric= f.includes('elektr')||f.includes('electric');$('energyVehicleHint').textContent='Herkend voertuig: '+[v('make'),v('model')].filter(Boolean).join(' ')+' · Brandstof: '+(v('fuel')||'nog niet bekend')+'. '+(electric?'Laadpunten worden getoond.':'Tankstations worden getoond; bij een plug-in hybride kunnen beide relevant zijn.');}
function haversineKm(a,b){const r=6371,dLat=(b.lat-a.lat)*Math.PI/180,dLon=(b.lon-a.lon)*Math.PI/180,x=Math.sin(dLat/2)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dLon/2)**2;return 2*r*Math.asin(Math.sqrt(x));}
// VVA CHECK GOOGLE MAPS: vervang de tekst hieronder door de nieuwe, domein- en API-beperkte browser-API-sleutel.
const VVA_GOOGLE_MAPS_API_KEY='AIzaSyBn-xyzSQVXCqyOTsRZ99XlCtaZK4HwzMg';
let googleMapsLoaderPromise=null;
function getGoogleMapsKey(){return VVA_GOOGLE_MAPS_API_KEY.startsWith('AIza')?VVA_GOOGLE_MAPS_API_KEY:'';}
function loadGoogleMaps(){
 const key=getGoogleMapsKey();if(!key)return Promise.reject(new Error('Google Maps is nog niet geconfigureerd. Vul de beperkte API-sleutel in de VVA_GOOGLE_MAPS_API_KEY-instelling in het index.html-bestand in.'));
 if(window.google?.maps?.importLibrary)return Promise.resolve(window.google.maps);
 if(googleMapsLoaderPromise)return googleMapsLoaderPromise;
 googleMapsLoaderPromise=new Promise((resolve,reject)=>{
  const old=document.querySelector('script[data-vva-google-maps]');if(old)old.remove();
  const script=document.createElement('script');script.dataset.vvaGoogleMaps='1';script.async=true;script.defer=true;
  script.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&v=weekly&loading=async';
  script.onload=()=>window.google?.maps?.importLibrary?resolve(window.google.maps):reject(new Error('Google Maps is geladen, maar de Maps-bibliotheek ontbreekt.'));
  script.onerror=()=>{googleMapsLoaderPromise=null;reject(new Error('Google Maps kon niet laden. Controleer de API-sleutel, websitebeperking en ingeschakelde API’s.'))};
  document.head.appendChild(script);
 });return googleMapsLoaderPromise;
}
async function searchGoogleChargingStations(){
 await loadGoogleMaps();
 const {Map}=await google.maps.importLibrary('maps');
 const {Place}=await google.maps.importLibrary('places');
 const center={lat:energyPoint.lat,lng:energyPoint.lon};
 const request={fields:['displayName','location','formattedAddress','googleMapsURI','id','primaryType'],locationRestriction:{center,radius:10000},includedPrimaryTypes:['electric_vehicle_charging_station'],maxResultCount:20};
 const response=await Place.searchNearby(request);const places=response.places||[];
 const items=places.map(place=>{
  const loc=place.location;if(!loc)return null;
  const lat=typeof loc.lat==='function'?loc.lat():loc.lat,lon=typeof loc.lng==='function'?loc.lng():loc.lng;
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
  return {name:place.displayName?.text||place.displayName||'Laadstation',address:place.formattedAddress||'Adres niet beschikbaar',lat,lon,distance:haversineKm(energyPoint,{lat,lon}),price:null,operator:'',power:'',connectors:'',googleMapsURI:place.googleMapsURI||('https://www.google.com/maps/search/?api=1&query='+lat+','+lon),source:'Google Maps'};
 }).filter(Boolean).sort((a,b)=>a.distance-b.distance);
 if(!items.length)throw new Error('Google Maps heeft geen laadstations binnen 10 km gevonden.');
 const mapBox=$('energyMap');mapBox.style.display='block';
 const map=new Map(mapBox,{center,zoom:13,mapTypeControl:false,streetViewControl:false,fullscreenControl:true});
 const info=new google.maps.InfoWindow();
 items.forEach(item=>{const marker=new google.maps.Marker({map,position:{lat:item.lat,lng:item.lon},title:item.name});marker.addListener('click',()=>{info.setContent('<strong>'+esc(item.name)+'</strong><br>'+esc(item.address));info.open({map,anchor:marker});});});
 return items;
}
function useMyLocation(automatic=false){
 clearEnergyResults('Actuele locatie wordt opgehaald…');
 const st=$('energyStatus');
 if(!navigator.geolocation){st.textContent='GPS wordt niet ondersteund. Vul hieronder een plaats of postcode in.';return}
 st.textContent=automatic?'VVA vraagt toestemming voor je locatie. Sta locatiegebruik toe om automatisch te zoeken…':'Toestemming voor locatie wordt gevraagd…';
 navigator.geolocation.getCurrentPosition(pos=>{
  energyPoint={lat:pos.coords.latitude,lon:pos.coords.longitude};
  st.textContent='Locatie gevonden. Tankstations en laadpunten worden automatisch gezocht…';
  addGoogleMapsLocationButton();
  searchEnergyNearby();
 },err=>{
  st.textContent=(err.code===1?'Geen toestemming voor GPS.':'GPS kon de locatie niet bepalen.')+' Je kunt ook handmatig een plaats of postcode invoeren.';
 },{enableHighAccuracy:true,timeout:15000,maximumAge:300000});
}
async function searchEnergyByText(){clearEnergyResults('Nieuwe locatie wordt opgezocht…');const q=v('energyLocation').trim();try{localStorage.setItem('vva_energy_location',q)}catch(e){console.debug('[VVA]',e)}if(!q){$('energyStatus').textContent='Vul een plaats of postcode in.';return}const pc=q.replace(/\\s/g,'').toUpperCase();if(/^\\d/.test(pc)&&!/^\\d{4}[A-Z]{2}$/.test(pc)){$('energyStatus').textContent='Vul een Nederlandse postcode van 6 tekens in, bijvoorbeeld 4701AB (4 cijfers en 2 letters), of een plaatsnaam.';return}$('energyStatus').textContent='Locatie wordt opgezocht…';try{const url='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=nl&q='+encodeURIComponent(q);const r=await fetch(url,{headers:{'Accept':'application/json'}});if(!r.ok)throw Error('Locatiezoekdienst niet bereikbaar');const a=await r.json();if(!a.length)throw Error('Geen locatie gevonden');energyPoint={lat:Number(a[0].lat),lon:Number(a[0].lon)};$('energyStatus').textContent='Locatie gevonden: '+a[0].display_name;addGoogleMapsLocationButton();await searchEnergyNearby()}catch(e){$('energyStatus').textContent='Locatie zoeken mislukt: '+e.message;}}

async function getChargingPriceSummary(){
 const box=$('chargingPriceSummary');box.style.display='none';box.innerHTML='';
 try{
  const rev=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat='+energyPoint.lat+'&lon='+energyPoint.lon+'&zoom=10');
  if(!rev.ok)throw Error('Plaatsnaam niet beschikbaar');
  const geo=await rev.json(),addr=geo.address||{};
  const city=addr.city||addr.town||addr.municipality||addr.village||addr.city_district;
  if(!city)throw Error('Geen plaatsnaam herkend');
  const slug=city.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const resp=await fetch('https://www.paalprijs.nl/api/v1/stad/'+slug+'.json');
  if(!resp.ok)throw Error('Geen tariefgegevens voor '+city);
  const data=await resp.json();
  const providers=(data.per_beheerder||[]).filter(p=>Number.isFinite(Number(p.mediaan_per_kwh))&&p.mediaan_per_kwh>0);
  providers.sort((a,b)=>a.mediaan_per_kwh-b.mediaan_per_kwh);
  if(!providers.length)throw Error('Geen tarieven per aanbieder gepubliceerd');
  const best=providers[0];
  window.energyChargePrice={perKwh:Number(best.mediaan_per_kwh),provider:String(best.beheerder||''),city:city};
  const priceText='Indicatie '+esc(best.beheerder)+': € '+Number(best.mediaan_per_kwh).toFixed(2).replace('.',',')+' / kWh (laagste aanbieder-mediaan in '+esc(city)+')';
  window.energyPriceText=priceText;
  box.style.display='block';
  box.innerHTML='<b>Laagste aanbieder in '+esc(city)+' (plaatsmediaan)</b><div style="font-size:22px;font-weight:800;margin:5px 0">€ '+Number(best.mediaan_per_kwh).toFixed(2).replace('.',',')+' / kWh</div><div>'+esc(best.beheerder)+' · '+Number(best.laadpunten||0).toLocaleString('nl-NL')+' laadpunten met tarief</div><small>Gepeild: '+esc(data.gepeild||'onbekend')+'. Dit is de laagste mediaan van aanbieders in deze plaats, niet noodzakelijk de goedkoopste individuele laadpaal naast je.</small><div><a href="https://www.paalprijs.nl/" target="_blank" rel="noopener">Bron en lokale laadpaalzoeker: Paalprijs</a></div>';
  if(typeof renderChargeCost==='function')renderChargeCost();
 }catch(e){
  window.energyChargePrice=null;window.energyPriceText='';
  box.style.display='block';
  box.innerHTML='<b>Laadpaalprijzen niet beschikbaar</b><div class="hint">'+esc(e.message)+'. Bekijk de tarieven van aanbieders in de Paalprijs-zoeker.</div><a href="https://www.paalprijs.nl/" target="_blank" rel="noopener">Open Paalprijs</a>';
 }
}

async function getLatestCbsFuelPrices(){
 const url='https://opendata.cbs.nl/ODataApi/OData/80416ned/TypedDataSet?$select=Perioden,A047219,A047220,A047221&$orderby=Perioden%20desc&$top=1&$format=json';
 const response=await fetch(url);if(!response.ok)throw Error('CBS-prijsgegevens niet bereikbaar');
 const payload=await response.json(),row=(payload.value||[])[0];if(!row)throw Error('Geen actuele CBS-prijs gevonden');
 const format=value=>value!==null&&value!==undefined&&Number.isFinite(Number(value))?'€ '+Number(value).toFixed(3).replace('.',',')+' / liter':'';
 return {date:String(row.Perioden||''),diesel:format(row.A047219),euro95:format(row.A047220),lpg:format(row.A047221)};
}

async function getFuelPriceSummary(){
 const box=$('fuelPriceSummary');box.style.display='block';box.innerHTML='CBS-brandstofprijzen worden opgehaald…';
 const fuel=(v('fuel')||'').toLowerCase();
 const type=fuel.includes('diesel')?'diesel':(fuel.includes('lpg')?'lpg':'euro95');
 const label=type==='diesel'?'Diesel':(type==='lpg'?'LPG':'Benzine Euro95');
 try{
  const prices=await getLatestCbsFuelPrices(),value=prices[type];
  if(!value)throw Error('Prijs voor '+label+' ontbreekt in de CBS-tabel');
  document.querySelectorAll('.energy-card.fuel-card').forEach(card=>{
   let price=card.querySelector('.fuel-card-price');
   if(!price){price=document.createElement('div');price.className='fuel-card-price';const links=card.querySelector('.energy-links');if(links)card.insertBefore(price,links);else card.appendChild(price);}
   price.style.cssText='margin:8px 0;font-weight:700;color:#14532d';
   price.textContent='CBS-landelijk gemiddelde '+label+': '+value+' · landelijke indicatie, niet de prijs van dit station';
  });
  box.innerHTML='<b>Landelijk gemiddelde '+label+': '+value+'</b><div class="hint">CBS/Travelcard · meest recente publicatie: '+esc(prices.date||'datum niet beschikbaar')+'. Dit is een landelijk gewogen gemiddelde, geen actuele prijs bij dit afzonderlijke tankstation.</div><a href="https://www.cbs.nl/nl-nl/cijfers/detail/80416ned" target="_blank" rel="noopener">Bron: CBS pompprijzen</a>';
 }catch(e){
  box.innerHTML='<b>Brandstofprijs niet beschikbaar</b><div class="hint">De gratis CBS-prijsfeed kon niet worden opgehaald. De stations blijven zichtbaar, maar er wordt geen prijs geschat.</div><a href="https://www.cbs.nl/nl-nl/cijfers/detail/80416ned" target="_blank" rel="noopener">Bekijk CBS-pompprijzen</a>';
 }
}

function ndwValue(props,patterns){
 const entries=Object.entries(props||{});
 for(const pattern of patterns){
  const hit=entries.find(([key,val])=>pattern.test(key)&&val!==null&&val!==undefined&&val!=='');
  if(hit)return hit[1];
 }
 return '';
}
function ndwPrice(props){
 let found=[];
 const walk=(value,parentKey='')=>{
  if(!value)return;
  if(Array.isArray(value)){value.forEach(v=>walk(v,parentKey));return;}
  if(typeof value==='object'){
   const type=String(value.type||value.dimension||value.tariff_dimension_type||'').toUpperCase();
   if(type.includes('ENERGY')||type.includes('KWH')){
    const price=value.price||value;
    if(typeof price==='object'){
     const amount=price.incl_vat??price.inclVat??price.excl_vat??price.exclVat??price.amount;
     if(Number.isFinite(Number(amount))&&Number(amount)>0)found.push({amount:Number(amount),vat:price.incl_vat!=null||price.inclVat!=null,currency:price.currency||value.currency||'EUR'});
    }else if(Number.isFinite(Number(price))&&Number(price)>0)found.push({amount:Number(price),vat:false,currency:value.currency||'EUR'});
   }
   Object.entries(value).forEach(([k,v])=>walk(v,k));
  }
 };
 walk(props);
 if(!found.length){
  const key=Object.keys(props||{}).find(k=>/price.*kwh|kwh.*price|price_per_kwh|tariff_kwh/i.test(k));
  if(key&&Number.isFinite(Number(props[key]))&&Number(props[key])>0)found.push({amount:Number(props[key]),vat:false,currency:'EUR'});
 }
 if(!found.length)return null;
 found.sort((a,b)=>a.amount-b.amount);
 return found[0];
}
function formatEnergyPrice(p){
 if(!p)return 'Prijs niet door exploitant aangeleverd';
 return '€ '+p.amount.toFixed(3).replace('.',',')+' / kWh'+(p.vat?' (incl. btw)':' (excl./btw-status onbekend)');
}
async function pdokAddress(lat,lon){
 try{
  const url='https://api.pdok.nl/bzk/locatieserver/search/v3_1/reverse?lat='+lat+'&lon='+lon+'&type=adres&rows=1&fl=weergavenaam,straatnaam,huisnummer,postcode,woonplaatsnaam,afstand';
  const r=await fetch(url);if(!r.ok)return '';
  const d=await r.json(),doc=d.response?.docs?.[0];
  if(doc&&Number.isFinite(Number(doc.afstand))&&Number(doc.afstand)>100)return '';
  return doc?.weergavenaam||doc?.straatnaam&&[doc.straatnaam,doc.huisnummer,doc.postcode,doc.woonplaatsnaam].filter(Boolean).join(', ')||'';
 }catch(e){return ''}
}
async function getNdwChargingStations(limit=12){
 const lat=energyPoint.lat,lon=energyPoint.lon;
 const rKm=Math.min(energyRadiusKm(),15),dLat=rKm/111,dLon=rKm/(111*Math.cos(lat*Math.PI/180)),bbox=[lon-dLon,lat-dLat,lon+dLon,lat+dLat].map(n=>n.toFixed(6)).join(',');
 const url='https://dotnl.ndw.nu/api/rest/geojson/dynamic-road-status/charge-point-data/v1/features?bbox='+encodeURIComponent(bbox);
 let r=null;
 try{r=await fetch(url)}catch(e){r=null}
 if(!r||!r.ok){
  // Rechtstreeks lukt niet (bijvoorbeeld door CORS): probeer de VVA Worker
  let w=null;try{w=await fetch('https://vva-ai-kenteken.vangompelruud.workers.dev/ndw?bbox='+encodeURIComponent(bbox))}catch(e){w=null}
  if(!w||!w.ok)throw Error('niet bereikbaar'+(r?' (HTTP '+r.status+')':'')+(w?', Worker HTTP '+w.status:', Worker onbereikbaar'));
  r=w;
 }
 const data=await r.json();
 const features=(data.features||[]);
 window.ndwDebugSample=JSON.stringify((features[0]||{}).properties||{}).slice(0,1800);
 const items=features.map(feature=>{
  const props=feature.properties||{},coords=feature.geometry?.coordinates||[];
  const x=Number(ndwValue(props,[/^longitude$/i,/^lon$/i,/longitude/i])||coords[0]);
  const y=Number(ndwValue(props,[/^latitude$/i,/^lat$/i,/latitude/i])||coords[1]);
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  const name=ndwValue(props,[/^name$/i,/evse.*name/i,/location.*name/i,/operator.*name/i])||'Openbaar laadpunt';
  const operator=ndwValue(props,[/^operator$/i,/^operator_name$/i,/^provider$/i,/^cpo$/i,/party.*name/i,/^owner_name$/i]);
  const address=ndwValue(props,[/^address$/i,/formatted.*address/i,/^street_address$/i,/^weergavenaam$/i])||
    [ndwValue(props,[/^street$/i,/street_name/i]),ndwValue(props,[/^house_number$/i,/housenumber/i]),ndwValue(props,[/^postal_code$/i,/postcode/i]),ndwValue(props,[/^city$/i,/^town$/i,/municipality/i])].filter(Boolean).join(', ');
  const power=ndwValue(props,[/max.*electric.*power/i,/max.*power/i,/power.*kw/i,/^power$/i]);
  const price=ndwPrice(props);
  const connectors=ndwValue(props,[/connector.*type/i,/plug.*type/i,/standard/i]);
  return {name:String(name),operator:String(operator||''),address:String(address||''),lat:y,lon:x,type:'charging_station',tags:props,power,price,connectors,distance:haversineKm(energyPoint,{lat:y,lon:x})};
 }).filter(x=>x&&x.distance<=energyRadiusKm());
 // Adressen ontbreken soms in de NDW-bron; vul ze gratis aan via PDOK.
 await Promise.all(items.slice(0,12).map(async item=>{if(!item.address)item.address=await pdokAddress(item.lat,item.lon)}));
 return items.sort((a,b)=>a.distance-b.distance).slice(0,limit);
}
async function enrichGoogleChargingPrices(googleItems){
 // Google levert de locaties; NDW kan voor hetzelfde laadpunt een door de exploitant gepubliceerd tarief bevatten.
 try{
  const ndwItems=await getNdwChargingStations(1000);
  return googleItems.map(item=>{
   let nearest=null,nearestDistance=Infinity;
   for(const candidate of ndwItems){
    const d=haversineKm({lat:item.lat,lon:item.lon},{lat:candidate.lat,lon:candidate.lon});
    if(d<nearestDistance){nearest=candidate;nearestDistance=d;}
   }
   if(!nearest||nearestDistance>0.15)return item;
   return {...item,price:nearest.price||null,operator:nearest.operator||item.operator||'',power:nearest.power||item.power||'',connectors:nearest.connectors||item.connectors||'',ndwDistance:nearestDistance,tariffSource:'NDW DOT-NL'};
  });
 }catch(e){return googleItems;}
}
async function getOsmFuelStations(){
 const around='(around:'+(energyRadiusKm()*1000)+','+energyPoint.lat+','+energyPoint.lon+')';
 const query='[out:json][timeout:25];(node'+around+'[amenity=fuel];way'+around+'[amenity=fuel];);out center tags;';
 const d=await fetchOverpass(query);
 return (d.elements||[]).map(x=>{
  const lat=x.lat??x.center?.lat,lon=x.lon??x.center?.lon;if(lat==null||lon==null)return null;
  return {name:x.tags?.name||x.tags?.brand||'Tankstation',type:'fuel',lat,lon,tags:x.tags||{},distance:haversineKm(energyPoint,{lat,lon})};
 }).filter(Boolean).sort((a,b)=>a.distance-b.distance).slice(0,12);
}
async function getOsmChargingStations(){
 const around='(around:'+(energyRadiusKm()*1000)+','+energyPoint.lat+','+energyPoint.lon+')';
 const query='[out:json][timeout:25];(node'+around+'[amenity=charging_station];way'+around+'[amenity=charging_station];relation'+around+'[amenity=charging_station];);out center tags;';
 const data=await fetchOverpass(query);
 return (data.elements||[]).map(x=>{
  const lat=x.lat??x.center?.lat,lon=x.lon??x.center?.lon;
  if(lat==null||lon==null)return null;
  const tags=x.tags||{};
  return {name:tags.name||tags.operator||'Openbaar laadpunt',operator:tags.operator||'',address:[tags['addr:street'],tags['addr:housenumber'],tags['addr:postcode'],tags['addr:city']].filter(Boolean).join(', '),lat:Number(lat),lon:Number(lon),type:'charging_station',tags,power:osmPowerLabel(tags),maxKw:osmMaxKw(tags),points:Number(tags.capacity)||null,connectors:Object.keys(tags).filter(k=>k.startsWith('socket:')).join(', '),price:null,distance:haversineKm(energyPoint,{lat:Number(lat),lon:Number(lon)}),source:'OpenStreetMap'};
 }).filter(x=>x&&x.distance<=energyRadiusKm()).sort((a,b)=>a.distance-b.distance);
}
async function searchEnergyNearby(){
 clearEnergyResults('Nieuwe locaties worden opgehaald…');
 const cc=$('energyChargeCost');if(cc){cc.hidden=true;cc.innerHTML='';cc.dataset.sig='';}
 window.energyChargePrice=null;window.energyPriceText='';
 if(!energyPoint){$('energyStatus').textContent='Geef toestemming voor GPS of zoek handmatig op plaats of postcode.';return}
 updateEnergyVehicleHint();
 const fuel=(v('fuel')||'').toLowerCase(),isElectric=fuel.includes('elektr')||fuel.includes('electric');
 const radius=energyRadiusKm();
 $('energyStatus').textContent=(isElectric?'Laadpunten':'Tankstations')+' binnen '+radius+' km worden gezocht…';
 try{
  energySourceNote='OpenStreetMap';
  const items=isElectric?await getChargingStations():await getOsmFuelStations();
  if(!items.length)throw new Error('Geen '+(isElectric?'laadpunten':'tankstations')+' gevonden binnen '+radius+' km in OpenStreetMap.');
  energyItems=items;energyIsElectric=isElectric;energyShown=20;energyRadiusUsed=radius;
  renderEnergyResults();
  if(isElectric&&typeof getChargingPriceSummary==='function')getChargingPriceSummary();
 }catch(e){
  $('energyStatus').innerHTML=esc('OpenStreetMap kon de lijst niet laden: '+e.message+' Je kunt de locaties wel rechtstreeks in je kaart-app bekijken.');
  $('energyResults').innerHTML=mapsSearchHtml(isElectric);
 }
}
function calcBpm(){return calcBpmFromImport()}
function calcBpmFromImport(){
 const dep=n('depreciation');
 if(v('depreciation')===''||dep<0||dep>100){alert('Vul een afschrijvingspercentage tussen 0 en 100 in.');return}
 let gross=n('grossBpm'),calculationNote='';
 const co2=n('co2'),fuel=(v('fuel')||'').toLowerCase(),firstDate=v('first');
 if(!(gross>0)){
  if(!(co2>=0)){alert('Vul bruto BPM in of haal RDW-gegevens met CO₂-uitstoot op.');return}
  const year=firstDate?Number(firstDate.slice(0,4)):0;
  if(year!==2026){alert(year?'De ingebouwde BPM-tarieven gelden alleen voor een eerste toelating in 2026. Voor '+year+' moet je de gecontroleerde bruto BPM handmatig invullen.':'Vul eerst de datum eerste toelating in bij het tabblad Voertuig, of vul de gecontroleerde bruto BPM handmatig in.');return}
  if(v('co2Weighted')&&Number(v('co2Weighted'))>0){alert('Er is ook een gewogen CO₂-waarde aanwezig. Controleer welke CO₂-meetwaarde voor deze auto en aangifte wettelijk geldt.');return}
  const bands=[{from:0,base:687,rate:2},{from:77,base:841,rate:82},{from:100,base:2727,rate:181},{from:139,base:9786,rate:297},{from:155,base:14538,rate:594}];
  let band=bands[0];for(const b of bands){if(co2>=b.from)band=b;}
  gross=band.base+(co2-band.from)*band.rate;
  let diesel=0;
  if(fuel.includes('diesel')&&co2>69)diesel=(co2-69)*114.83;
  gross+=diesel;
  $('grossBpm').value=gross.toFixed(2);
  calculationNote='Bruto BPM berekend met Belastingdienst-tarieven 2026 op basis van ingevoerde RDW-CO₂-waarde'+(diesel?' inclusief dieseltoeslag '+money(diesel):'')+'.';
 }else calculationNote='Bruto BPM gebruikt uit handmatige invoer.';
 const net=gross*(1-dep/100);$('netBpm').value=money(net);
 $('bpmDetail').innerHTML='<b>Indicatieve resterende BPM: '+money(net)+'</b><br>Bruto BPM: '+money(gross)+'<br>Afschrijving ('+dep+'%): '+money(gross-net)+'<br>Methode: '+esc(v('bpmMethod'))+'<br><small>'+calculationNote+' Afschrijvingspercentage moet afzonderlijk zijn onderbouwd met de toegestane methode. Voor oudere voertuigen, afwijkende CO₂-meetmethoden en bijzondere voertuigcategorieën is een historische tariefcontrole nodig. Geen BPM-aangifte.</small><br><a href="https://www.belastingdienst.nl/wps/wcm/connect/nl/bpm/content/personenauto-bpm-tarief-berekenen" target="_blank" rel="noopener">Controleer officiële BPM-regels ↗</a>';
}
function calcImport(){const price=n('importPrice'),freight=v('importOrigin')==='non-eu'?n('freight'):0,rate=n('importDuty'),vatRate=n('vatRate')/100,origin=v('importOrigin');if(!price){alert('Vul aankoopprijs in.');return}const base=price+freight,duty=origin==='non-eu'?base*rate/100:0,vat=origin==='non-eu'?(base+duty+n('otherCosts'))*vatRate:0,total=price+freight+duty+vat+n('otherCosts')+n('inland')+n('rdwCosts');$('importResult').innerHTML='Aankoopprijs: '+money(price)+'<br>Transport tot EU-grens: '+money(freight)+'<br>Indicatief invoerrecht: '+money(duty)+'<br>Indicatieve btw: '+money(vat)+'<br>Overige kosten: '+money(n('otherCosts')+n('inland')+n('rdwCosts'))+'<hr><span class="total">Totaal vóór BPM: '+money(total)+'</span><small>Vereenvoudigde indicatie; controleer de wettelijke douane- en btw-grondslag.</small>'}

// Foto-naar-marktvergelijking: foto blijft lokaal op het apparaat; advertenties worden bewust handmatig gecontroleerd.
let marketAds=[];
function marketYearFromRDW(value){
 const raw=String(value||'').trim();
 if(!raw)return '';
 const iso=raw.match(/(?:^|\D)(19\d{2}|20\d{2})(?=\D|$)/);
 if(iso)return iso[1];
 const digits=raw.match(/(19\d{2}|20\d{2})/);
 return digits?digits[1]:'';
}
function syncMarketProfile(){
 const make=v('make'),model=v('model'),first=v('first');
 const year=marketYearFromRDW(first);
 const el=$('photoMarketProfile');
 if(!el)return;
 if(!make&&!model){el.textContent='Voer eerst een kenteken in en haal de RDW-gegevens op. Het voertuigprofiel verschijnt hier automatisch.';return}
 const parts=[make,model,year].filter(Boolean);
 el.innerHTML='<b>Voertuig uit RDW</b><br>'+parts.map(x=>esc(String(x))).join(' · ')+'<br><small>Deze gegevens worden gebruikt voor de zoekopdracht naar vergelijkbare auto’s.</small>';
}
function preparePhotoMarketSearch(){
 syncMarketProfile();
 const make=v('make'),model=v('model');
 if(!make||!model){alert('Haal eerst de voertuiggegevens op via RDW.');return}
 const year=marketYearFromRDW(v('first'));
 const terms=[make,model,year].filter(Boolean).join(' ');
 const mpTerms=encodeURIComponent(terms).replace(/%20/g,'+');
 const mpUrl='https://www.marktplaats.nl/q/'+mpTerms+'/';
 const slug=x=>String(x||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const asUrl='https://www.autoscout24.nl/lst/'+slug(make)+'/'+slug(model)+(year?'?fregfrom='+year+'&fregto='+year:'');
 const mobileUrl='https://www.mobile.de/nl/auto/search.html?vc=Car&isSearchRequest=true&ms='+encodeURIComponent(make)+'&ref=quickSearch';
 const urls=[['Marktplaats',mpUrl],['AutoScout24',asUrl],['mobile.de',mobileUrl]];
 const radius=v('marketRadius');
 if(radius==='de'||radius==='eu')urls.push(['Duitsland – mobile.de','https://www.mobile.de/nl/auto/search.html?vc=Car&isSearchRequest=true&ms='+encodeURIComponent(make)]);
 if(radius==='eu')urls.push(['België – 2dehands','https://www.2dehands.be/l/auto/?query='+mpTerms]);
 $('photoMarketSearchLinks').innerHTML=urls.map(([name,url])=>'<a class="btn secondary" href="'+url+'" target="_blank" rel="noopener">'+esc(name)+' ↗</a>').join(' ');
 $('photoMarketProfile').innerHTML='<b>Zoekopdracht gebaseerd op RDW</b><br>'+[make,model,year].filter(Boolean).map(x=>esc(String(x))).join(' · ')+'<br><small>Dezelfde combinatie van merk, type en bouwjaar wordt op de occasionwebsites gezocht.</small>';
}
function addMarketAd(){
 const price=Number(v('marketAdPrice')),year=Number(v('marketAdYear')),km=Number(v('marketAdKm')),url=v('marketAdUrl').trim();
 if(!(price>0)){alert('Vul een geldige vraagprijs in.');return}
 if(year&& (year<1950||year>new Date().getFullYear()+1)){alert('Controleer het bouwjaar.');return}
 if(km<0){alert('De kilometerstand kan niet negatief zijn.');return}
 if(url&&!/^https?:\/\//i.test(url)){alert('Gebruik een volledige advertentielink die begint met https:// of http://.');return}
 marketAds.push({platform:v('marketAdPlatform'),price,year:year||null,km:km||null,url,notes:v('marketAdNotes').trim()});
 ['marketAdPrice','marketAdYear','marketAdKm','marketAdUrl','marketAdNotes'].forEach(id=>$(id).value='');renderMarketAds();
}
function clearMarketAds(){if(!confirm('Alle vastgelegde vergelijkingsadvertenties wissen?'))return;marketAds=[];renderMarketAds();}
function renderMarketAds(){
 const el=$('marketComparisonResults');if(!el)return;
 if(!marketAds.length){el.innerHTML='<p class="hint">Nog geen advertenties vastgelegd.</p>';return}
 const prices=marketAds.map(a=>a.price).filter(n=>Number.isFinite(n)&&n>0).sort((a,b)=>a-b);
 if(!prices.length){el.innerHTML='<p class="hint">Er zijn nog geen geldige vraagprijzen.</p>';return}
 const avg=prices.reduce((a,b)=>a+b,0)/prices.length;
 const median=prices.length%2?prices[(prices.length-1)/2]:(prices[prices.length/2-1]+prices[prices.length/2])/2;
 const money=n=>n.toLocaleString('nl-NL',{style:'currency',currency:'EUR',maximumFractionDigits:0});
 const escText=x=>escapeMarketHtml(String(x??''));
 el.innerHTML='<div class="result"><b>'+prices.length+' vergelijkingsadvertenties</b><br>Laagste vraagprijs: '+money(prices[0])+'<br>Gemiddelde vraagprijs: '+money(avg)+'<br><b>Mediaan (minder gevoelig voor uitschieters): '+money(median)+'</b><br>Hoogste vraagprijs: '+money(prices[prices.length-1])+'</div>'+
 '<div style="overflow-x:auto;-webkit-overflow-scrolling:touch"><table style="width:100%;border-collapse:collapse;margin-top:8px;min-width:510px"><thead><tr><th>Platform</th><th>Prijs</th><th>Bouwjaar</th><th>Km</th><th>Advertentie</th><th></th></tr></thead><tbody>'+marketAds.map((a,i)=>'<tr><td>'+escapeMarketHtml(a.platform)+'</td><td>'+money(a.price)+'</td><td>'+(a.year||'–')+'</td><td>'+(a.km?a.km.toLocaleString('nl-NL'):'–')+'</td><td>'+(a.url?'<a target="_blank" rel="noopener" href="'+escapeMarketHtml(a.url)+'">Open ↗</a>':'–')+'</td><td><button class="secondary" type="button" onclick="removeMarketAd('+i+')">×</button></td></tr>').join('')+'</tbody></table></div>'+
 '<p class="hint">Gebruik de mediaan als robuuste indicatie bij uiteenlopende vraagprijzen. Dit blijft een vergelijking van vraagprijzen, geen gerealiseerde verkoopwaarde.</p>';
}
function removeMarketAd(i){marketAds.splice(i,1);renderMarketAds();}
function escapeMarketHtml(x){return String(x||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function market(site){const q=[v('make'),v('model'),(v('first')||'').slice(0,4),'occasion'].filter(Boolean).join(' ');if(!q){alert('Vul eerst merk en model in of haal RDW-gegevens op.');return}window.open('https://www.google.com/search?q='+encodeURIComponent(q+' site:'+site),'_blank','noopener')}
// EV-specificaties: ingebouwde OpenEV Data record + optionele lokale dataset.
// Geen browser-call naar een externe API (voorkomt CORS-problemen op iPhone/Safari).
const OPEN_EV_BUILTIN = [
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EC40"
    },
    "aliases": [
      "C40 Recharge"
    ],
    "year": 2023,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "fwd",
      "system_power_kw": 175
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 420
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EC40"
    },
    "aliases": [
      "C40 Recharge"
    ],
    "year": 2023,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "twin-motor",
      "name": "Twin Motor"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 300
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 413
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EC40"
    },
    "aliases": [
      "C40 Recharge"
    ],
    "year": 2024,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "fwd",
      "system_power_kw": 175
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 420
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EC40"
    },
    "aliases": [
      "C40 Recharge"
    ],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "fwd",
      "system_power_kw": 175
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 420
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EC40"
    },
    "aliases": [
      "C40 Recharge"
    ],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "twin-motor",
      "name": "Twin Motor"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 300
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 413
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2023,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "rwd",
      "system_power_kw": 200
    },
    "battery": {
      "chemistry": "lfp",
      "pack_capacity_kwh_gross": 51,
      "pack_capacity_kwh_net": 49
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 344
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2023,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor-extended-range",
      "name": "Single Motor Extended Range"
    },
    "powertrain": {
      "drivetrain": "rwd",
      "system_power_kw": 200
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 69,
      "pack_capacity_kwh_net": 66
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 480
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2024,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "rwd",
      "system_power_kw": 200
    },
    "battery": {
      "chemistry": "lfp",
      "pack_capacity_kwh_gross": 51,
      "pack_capacity_kwh_net": 49
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 344
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2024,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor-extended-range",
      "name": "Single Motor Extended Range"
    },
    "powertrain": {
      "drivetrain": "rwd",
      "system_power_kw": 200
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 69,
      "pack_capacity_kwh_net": 66
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 480
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2024,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "twin-motor",
      "name": "Twin Motor"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 315
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 69,
      "pack_capacity_kwh_net": 66
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 460
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2024,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "twin-motor-performance",
      "name": "Twin Motor Performance"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 315
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 69,
      "pack_capacity_kwh_net": 66
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 460
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "rwd",
      "system_power_kw": 200
    },
    "battery": {
      "chemistry": "lfp",
      "pack_capacity_kwh_gross": 51,
      "pack_capacity_kwh_net": 49
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 344
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor-extended-range",
      "name": "Single Motor Extended Range"
    },
    "powertrain": {
      "drivetrain": "rwd",
      "system_power_kw": 200
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 69,
      "pack_capacity_kwh_net": 66
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 480
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "twin-motor",
      "name": "Twin Motor"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 315
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 69,
      "pack_capacity_kwh_net": 66
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 460
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX30"
    },
    "aliases": [],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "twin-motor-performance",
      "name": "Twin Motor Performance"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 315
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 69,
      "pack_capacity_kwh_net": 66
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 153
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 460
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX40"
    },
    "aliases": [
      "XC40 Recharge"
    ],
    "year": 2023,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "fwd",
      "system_power_kw": 175
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 425
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX40"
    },
    "aliases": [
      "XC40 Recharge"
    ],
    "year": 2023,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "twin-motor",
      "name": "Twin Motor"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 300
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 418
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX40"
    },
    "aliases": [
      "XC40 Recharge"
    ],
    "year": 2024,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "fwd",
      "system_power_kw": 175
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 425
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX40"
    },
    "aliases": [
      "XC40 Recharge"
    ],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "single-motor",
      "name": "Single Motor"
    },
    "powertrain": {
      "drivetrain": "fwd",
      "system_power_kw": 175
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 425
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX40"
    },
    "aliases": [
      "XC40 Recharge"
    ],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "twin-motor",
      "name": "Twin Motor"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 300
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 78,
      "pack_capacity_kwh_net": 69
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 150
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 418
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX90"
    },
    "aliases": [],
    "year": 2024,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "base-awd",
      "name": "Base AWD"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 380
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 111,
      "pack_capacity_kwh_net": 107
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 250
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 600
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Volvo"
    },
    "model": {
      "name": "EX90"
    },
    "aliases": [],
    "year": 2025,
    "trim": {
      "slug": "base",
      "name": "Base"
    },
    "variant": {
      "slug": "base-awd",
      "name": "Base AWD"
    },
    "powertrain": {
      "drivetrain": "awd",
      "system_power_kw": 380
    },
    "battery": {
      "chemistry": "nmc",
      "pack_capacity_kwh_gross": 111,
      "pack_capacity_kwh_net": 107
    },
    "charging": {
      "ac": {
        "max_power_kw": 11
      },
      "dc": {
        "max_power_kw": 250
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 600
        }
      ]
    },
    "sources": [
      {
        "type": "database",
        "title": "OpenEV Data Volvo dataset 2023–2025",
        "url": "https://github.com/open-ev-data/open-ev-data-dataset"
      }
    ]
  },
  {
    "make": {
      "name": "Tesla"
    },
    "model": {
      "name": "Model 3"
    },
    "year": 2025,
    "trim": {
      "slug": "rwd-highland",
      "name": "RWD Highland"
    },
    "variant": {
      "slug": "h6mr",
      "name": "H6MR · CATL 6M"
    },
    "powertrain": {
      "drivetrain": "rwd",
      "system_power_kw": 208,
      "system_torque_nm": 420
    },
    "battery": {
      "chemistry": "LFP",
      "pack_capacity_kwh_gross": 64.0,
      "pack_capacity_kwh_net": 60.0,
      "thermal_management": "liquid"
    },
    "charging": {
      "ac": {
        "max_power_kw": 11.0,
        "phases": 3
      },
      "dc": {
        "max_power_kw": 175,
        "architecture_voltage_class": "400v"
      }
    },
    "range": {
      "rated": [
        {
          "cycle": "wltp",
          "range_km": 520
        }
      ]
    },
    "efficiency": {
      "wltp": {
        "kwh_per_100km": 13.8
      }
    },
    "performance": {
      "acceleration_0_100_kmh_s": 6.1,
      "top_speed_kmh": 201
    },
    "sources": [
      {
        "type": "database",
        "title": "EV Database – Tesla Model 3 RWD Highland CATL 6M (May–December 2025)",
        "url": "https://ev-database.org/nl/auto/3186/Tesla-Model-3-RWD"
      }
    ]
  }
];
async function loadOpenEvDataset(){
 const cacheKey='vva_open_ev_local_v2',ttl=7*24*60*60*1000;
 try{
  const cached=readStore(cacheKey,null);
  if(cached&&cached.time&&Date.now()-cached.time<ttl&&Array.isArray(cached.records)&&cached.records.length)return [...OPEN_EV_BUILTIN,...cached.records];
 }catch(e){console.debug('[VVA]',e)}
 // Optional: plaats aanvullende OpenEV-records in ./ev-data/open-ev-data.json op GitHub Pages.
 try{
  const response=await fetch('./ev-data/open-ev-data.json',{cache:'no-cache'});
  if(response.ok){
   const data=await response.json();
   const records=Array.isArray(data)?data:(Array.isArray(data.records)?data.records:(Array.isArray(data.vehicles)?data.vehicles:[]));
   if(records.length){try{localStorage.setItem(cacheKey,JSON.stringify({time:Date.now(),records}));}catch(e){console.debug('[VVA]',e)}return [...OPEN_EV_BUILTIN,...records];}
  }
 }catch(e){console.debug('[VVA]',e)}
 return OPEN_EV_BUILTIN.slice();
}
function evNorm(x){return String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
function evFirstNumber(...values){for(const x of values){if(x===undefined||x===null||x==='')continue;const n=Number(String(x).replace(',','.'));if(Number.isFinite(n)&&n>0)return n;}return '';}
function applyVvaEvVariant(){
 const select=$('vvaEvVariantChoice'),records=window.vvaEvCandidateRecords||[],ctx=window.vvaEvCandidateContext;
 if(!select||select.value===''){alert('Kies eerst de juiste voertuiguitvoering.');return;}
 if(!ctx||ctx.plate!==cleanPlate(v('plate'))||ctx.key!==vvaEvVehicleKey){alert('De kentekenopvraag is inmiddels gewijzigd. Zoek het actuele kenteken opnieuw op.');return;}
 const r=records[Number(select.value)];if(!r)return;
 const w=Array.isArray(r.range?.rated)?r.range.rated.find(x=>String(x.cycle||'').toLowerCase()==='wltp'):null;
 const gross=evFirstNumber(r.battery?.pack_capacity_kwh_gross,r.battery?.capacity_gross_kwh);
 const net=evFirstNumber(r.battery?.pack_capacity_kwh_net,r.battery?.capacity_net_kwh,r.battery?.capacity_kwh);
 const range=evFirstNumber(w?.range_km),ac=evFirstNumber(r.charging?.ac?.max_power_kw),dc=evFirstNumber(r.charging?.dc?.max_power_kw);
 const power=evFirstNumber(r.powertrain?.system_power_kw),eff=evFirstNumber(r.efficiency?.wltp?.kwh_per_100km,r.consumption?.wltp_kwh_100km);
 [['evGrossKwh',gross],['evReferenceKwh',net||gross],['evWltp',range],['evAcPower',ac],['evDcPower',dc],['evMotorPower',power],['evConsumption',eff]].forEach(([id,val])=>{if($(id))$(id).value=val||'';});
 syncEvSpecsToRdw();
 const variant=[r.variant?.name,r.variant?.slug,r.trim?.name,r.trim?.slug].filter(Boolean).join(' · ');
 window.vvaSelectedEvVariantLabel=variant;
 const chem=r.battery?.chemistry?String(r.battery.chemistry).toUpperCase():'niet gespecificeerd';
 if($('evSpecLookupStatus'))$('evSpecLookupStatus').innerHTML='<b>EV-uitvoering bevestigd</b><br>'+escapeMarketHtml(v('make')+' '+v('model'))+(variant?' · '+escapeMarketHtml(variant):'')+' ('+ctx.year+')<br>Bruto: '+(gross||'niet beschikbaar')+' kWh · Netto: '+(net||'niet beschikbaar')+' kWh · WLTP: '+(range||'niet beschikbaar')+' km · AC: '+(ac||'niet beschikbaar')+' kW · DC: '+(dc||'niet beschikbaar')+' kW.<br><small>Bron: OpenEV Data. Fabrieks-/modelwaarden, geen actuele batterijmeting.</small>';
 if($('evTestSource'))$('evTestSource').value='OpenEV Data – modelspecificaties';
 if($('evNotes'))$('evNotes').value='OpenEV Data modelwaarden voor '+(variant||'bevestigde uitvoering')+'. Accutype: '+chem+'. Geen actuele batterijmeting.';
}

async function lookupEvSpecsFromDataset(rdwRequestId,requestedPlate){
 const status=$('evSpecLookupStatus');if(!status)return;
 const plate=cleanPlate(requestedPlate||v('plate')),sequence=++vvaEvLookupSequence;
 const current=()=>rdwRequestId===rdwLookupSequence&&sequence===vvaEvLookupSequence&&plate===cleanPlate(v('plate'))&&plate===vvaEvVehicleKey;
 const make=v('make'),model=v('model'),year=Number(String(v('first')||'').slice(0,4)),fuel=evNorm(v('fuel'));
 const hybridClass=String(v('hybridClass')||'').toUpperCase();
 const isPhev=hybridClass==='OVC-HEV'||/^PHEV/i.test(v('evDriveType'));
 const isBev=!isPhev&&(/elektr|electric|battery|accu/.test(fuel)||/^BEV/i.test(v('evDriveType')));
 if(!make||!model||!year){status.textContent='Geen EV-modelgegevens ingevuld: RDW leverde onvoldoende merk-, model- of datumgegevens.';return;}
 if(!isBev&&!isPhev){status.textContent='RDW-profiel bevestigt geen BEV of plug-inhybride. Er zijn geen EV-modelwaarden ingevuld.';return;}
 if(isPhev){status.textContent='PHEV herkend via RDW. Er worden geen BEV-accu- of laadwaarden overgenomen.';return;}
 status.textContent='BEV herkend via RDW. Exacte merk-, model- en jaargelijkheid wordt gecontroleerd…';
 try{
  const rows=await loadOpenEvDataset();if(!current())return;
  const m=evNorm(make),mo=evNorm(model);
  const candidates=rows.map(r=>{
   const brand=evNorm(r.make?.name||r.brand?.name||r.brand||r.make||''),md=evNorm(r.model?.name||r.model_name||r.model||'');
   const aliases=(Array.isArray(r.aliases)?r.aliases:[]).map(evNorm),y=Number(r.year||r.model_year||0);
   return brand===m&&(md===mo||aliases.includes(mo))&&y===year?{r}:null;
  }).filter(Boolean);
  if(!current())return;
  if(!candidates.length){status.textContent='Geen exacte EV-modelmatch voor '+make+' '+model+' ('+year+'). Er zijn geen technische modelwaarden ingevuld. Controleer de uitvoering of vul gegevens handmatig in.';return;}
  window.vvaEvCandidateRecords=candidates.map(x=>x.r);
  window.vvaEvCandidateContext={plate,key:plate,make,model,year,sequence};
  const options=candidates.map((x,i)=>{
   const r=x.r,w=Array.isArray(r.range?.rated)?r.range.rated.find(y=>String(y.cycle||'').toLowerCase()==='wltp'):null;
   const gross=evFirstNumber(r.battery?.pack_capacity_kwh_gross,r.battery?.capacity_gross_kwh),net=evFirstNumber(r.battery?.pack_capacity_kwh_net,r.battery?.capacity_net_kwh,r.battery?.capacity_kwh),range=evFirstNumber(w?.range_km);
   const variant=[r.variant?.name,r.variant?.slug,r.trim?.name,r.trim?.slug].filter(Boolean).join(' · ');
   return '<option value="'+i+'">'+escapeMarketHtml([variant||'Uitvoering niet gespecificeerd',gross?gross+' kWh bruto':'',net?net+' kWh netto':'',range?range+' km WLTP':''].filter(Boolean).join(' · '))+'</option>';
  }).join('');
  status.innerHTML='<b>'+ (candidates.length===1?'Exacte EV-modelmatch gevonden':'Meerdere mogelijke EV-uitvoeringen') +'</b><br>'+escapeMarketHtml(make)+' '+escapeMarketHtml(model)+' ('+year+').<br>Controleer en bevestig de juiste uitvoering. Tot de bevestiging blijven de EV-modelvelden leeg.<br><label for="vvaEvVariantChoice">Uitvoering</label><select id="vvaEvVariantChoice" style="width:100%;padding:12px;border:1px solid #b8d1ef;border-radius:10px;margin:6px 0"><option value="">Kies de juiste uitvoering…</option>'+options+'</select><button type="button" class="secondary" onclick="applyVvaEvVariant()">Bevestig uitvoering en vul EV-specificaties in</button>';
 }catch(error){if(current())status.textContent='EV-specificaties konden niet worden geladen. Er zijn geen oude waarden behouden. '+(error?.message||'Onbekende fout');}
}

function autoFillEvFromVehicle(source='RDW Open Data'){
 // Vul EV-velden automatisch, maar overschrijf nooit eerder handmatig ingevoerde waarden.
 const copyIfBlank=(target,sourceId)=>{const value=v(sourceId);if($(target)&&!v(target)&&value!=='')$(target).value=value};
 if(v('plate'))$('evPlate').value=v('plate');
 copyIfBlank('evMileage','km');copyIfBlank('evWltp','range');
 copyIfBlank('evMotorPower','epower');
 if(!$('evTestSource').value){const option=[...$('evTestSource').options].find(o=>o.value==='RDW Open Data');if(option)$('evTestSource').value='RDW Open Data';}
 const notes='Automatisch overgenomen uit '+source+'. Accucapaciteit (kWh), gemeten resterende capaciteit en SOH zijn niet betrouwbaar beschikbaar via de gebruikte openbare RDW/VIN-bronnen; vul deze uitsluitend in op basis van fabrikantdocumentatie of een batterijrapport.';
 if(!$('evNotes').value)$('evNotes').value=notes;
}
function syncEvSpecsToRdw(){
 // Toon EV-specificaties ook in het RDW-voertuigoverzicht, met expliciete bronvermelding.
 const pairs=[
  ['battery','evGrossKwh'],['rdwBatteryNet','evReferenceKwh'],
  ['range','evWltp'],['rdwAcCharge','evAcPower'],
  ['rdwDcCharge','evDcPower'],['rdwEvConsumption','evConsumption']
 ];
 let copied=0;
 for(const [target,source] of pairs){
  const value=v(source);
  if($(target) && value!=='' && value!==null && value!==undefined){
   $(target).value=value; copied++;
  }
 }
 if($('rdwEvSpecSource')){
  const src=v('evTestSource');
  $('rdwEvSpecSource').value=src || (copied?'EV Check / handmatige invoer':'Nog niet beschikbaar');
 }
}
function copyVehicleToEv(){
 autoFillEvFromVehicle('voertuiggegevens in VVA');
 syncEvSpecsToRdw();
 $('evResult').textContent='Beschikbare voertuiggegevens overgenomen. Bestaande handmatige EV-invoer is behouden. Vul accucapaciteit en batterijmetingen aan met fabrikantdocumentatie of een batterijrapport.';
}
function calculateEvCheck(){
 const soh=v('evSoh')===''?null:Number(v('evSoh')), ref=n('evReferenceKwh'), measured=n('evMeasuredKwh');
 if(soh!==null&&(!Number.isFinite(soh)||soh<0||soh>100)){alert('SOH moet tussen 0 en 100 procent liggen.');return}
 if(ref>0&&measured>0&&measured>ref*1.2){alert('Controleer de capaciteit: de gemeten waarde is meer dan 120% van de referentiecapaciteit. Controleer of beide waarden dezelfde definitie gebruiken.');return}
 const out=[];
 const derivedSoh=(ref>0&&measured>0)?(measured/ref*100):null;
 if(soh!==null)out.push('Ingevoerde SOH: <b>'+soh.toLocaleString('nl-NL')+'%</b>');
 if(ref>0)out.push('Referentie bruikbare capaciteit: '+ref.toLocaleString('nl-NL')+' kWh');
 if(measured>0)out.push('Gemeten resterende capaciteit: <b>'+measured.toLocaleString('nl-NL')+' kWh</b>');
 if(derivedSoh!==null)out.push('Berekende SOH op basis van capaciteit: <b>'+derivedSoh.toLocaleString('nl-NL',{maximumFractionDigits:1})+'%</b> (rekenkundige indicatie, geen onafhankelijke batterijtest)');
 if(derivedSoh!==null&&derivedSoh>100)out.push('<b>Controlepunt:</b> berekende SOH is hoger dan 100%. Controleer of referentie- en meetcapaciteit dezelfde definitie en meetmethode gebruiken.')
 if(soh!==null&&ref>0)out.push('Capaciteit op basis van referentie × ingevoerde SOH: '+(ref*soh/100).toLocaleString('nl-NL',{maximumFractionDigits:1})+' kWh (rekenkundige afleiding, geen meting)');
 if(soh!==null&&derivedSoh!==null&&Math.abs(soh-derivedSoh)>=5)out.push('<b>Controlepunt:</b> ingevoerde SOH en uit capaciteit berekende SOH verschillen minimaal 5 procentpunt. Controleer meetmethode en referentiecapaciteit.');
 if(v('evMotorPower'))out.push('Elektrisch motorvermogen: '+n('evMotorPower')+' kW');
 if(v('evWltp'))out.push('WLTP-actieradius: '+n('evWltp')+' km'); if(v('evRealRange'))out.push('Praktische actieradius: '+n('evRealRange')+' km');
 if(v('evConsumption'))out.push('Ingevoerd verbruik: '+n('evConsumption')+' kWh/100 km');
 if(!out.length){$('evResult').textContent='Vul minimaal één batterij- of actieradiusgegeven in.';return}
 $('evResult').innerHTML=out.join('<br>')+'<hr><small>Bron: '+(v('evTestSource')?esc(v('evTestSource')):'niet opgegeven')+(v('evTestDate')?' · controledatum '+esc(v('evTestDate')):'')+'. VVA heeft de batterij niet zelfstandig getest; resultaten zijn gebaseerd op jouw invoer.</small>';
}
function calculateEvProfessional(){
 const min=n('evCellMin'),max=n('evCellMax');
 if(v('evCellMin')!==''&&v('evCellMax')!==''&&max<min){alert('De hoogste celspanning kan niet lager zijn dan de laagste celspanning.');return}
 const items=[];
 if(v('evTestMethod'))items.push('Testmethode: <b>'+esc(v('evTestMethod'))+'</b>');
 if(v('evTester'))items.push('Uitvoerder: '+esc(v('evTester')));
 if(v('evTestDate'))items.push('Meetdatum: '+esc(v('evTestDate')));
 if(v('evTestSource'))items.push('Bron: '+esc(v('evTestSource')));
 if(v('evSoh'))items.push('Gerapporteerde SoH: <b>'+n('evSoh').toLocaleString('nl-NL')+'%</b>');
 if(v('evCellMin')!==''&&v('evCellMax')!=='')items.push('Verschil hoogste/laagste celspanning: '+(max-min).toLocaleString('nl-NL',{maximumFractionDigits:3})+' V (registratie; beoordeling volgens voertuigspecifieke testnorm)');
 if(v('evBatteryTemp'))items.push('Batterijtemperatuur tijdens test: '+n('evBatteryTemp').toLocaleString('nl-NL')+' °C');
 if(v('evFaultCodes'))items.push('Foutcodes / opmerkingen: '+esc(v('evFaultCodes')));
 if(v('evReportReference'))items.push('Rapportreferentie: '+esc(v('evReportReference')));
 if(!items.length){$('evProfessionalResult').textContent='Vul eerst gegevens uit een daadwerkelijk diagnoserapport in.';return}
 $('evProfessionalResult').innerHTML=items.join('<br>')+'<hr><small>Deze gegevens zijn door de gebruiker vastgelegd. VVA heeft geen voertuigdiagnose uitgevoerd en trekt zonder voertuigspecifieke grenswaarden geen conclusie over celbalans of veiligheid.</small>';
}
function calculateEvRange(){
 const consumption=n('evConsumption');let capacity=n('evMeasuredKwh');
 if(!(capacity>0)){capacity=n('evReferenceKwh');if(capacity>0&&v('evSoh')!=='')capacity=capacity*n('evSoh')/100;}
 if(!(capacity>0&&consumption>0)){ $('evRangeResult').textContent='Vul bruikbare capaciteit (of referentiecapaciteit plus SoH) en verbruik groter dan nul in.';return; }
 const range=capacity/consumption*100;
 $('evRangeResult').innerHTML='Berekende actieradius: <b>'+Math.round(range).toLocaleString('nl-NL')+' km</b><br>Gebruikte capaciteit: '+capacity.toLocaleString('nl-NL',{maximumFractionDigits:1})+' kWh · Verbruik: '+consumption.toLocaleString('nl-NL')+' kWh/100 km<hr><small>Rekenkundige indicatie op basis van ingevoerde waarden; geen WLTP-waarde of garantie voor de praktijk.</small>';
}
function calculateEvCosts(){
 const kwh=n('evConsumption'),ep=n('evElectricityPrice'),litres=n('evPetrolConsumption'),pp=n('evPetrolPrice'),annual=n('evAnnualKm');
 if(!(kwh>0&&ep>0&&litres>0&&pp>0)){alert('Vul EV-verbruik, laadprijs, benzineverbruik en benzineprijs groter dan nul in.');return}
 const ev=kwh/100*ep,petrol=litres/100*pp,diff=petrol-ev;
 let html='Elektrisch: <b>'+money(ev)+'</b> per 100 km<br>Benzine: <b>'+money(petrol)+'</b> per 100 km<br>Verschil: '+(diff>=0?'elektrisch goedkoper met ':'elektrisch duurder met ')+ '<b>'+money(Math.abs(diff))+'</b> per 100 km';
 if(annual>0)html+='<hr>Indicatief per jaar ('+annual.toLocaleString('nl-NL')+' km):<br>Elektrisch: '+money(ev*annual/100)+'<br>Benzine: '+money(petrol*annual/100)+'<br>Verschil: <b>'+money(Math.abs(diff)*annual/100)+'</b>';
 $('evCostResult').innerHTML=html+'<br><small>Gebaseerd op uitsluitend de ingevulde prijzen en verbruiken; geen rekening gehouden met laadverlies, onderhoud, belasting of vaste kosten.</small>';
}
function clearEvCheck(){['evPlate','evMileage','evMotorPower','evGrossKwh','evReferenceKwh','evMeasuredKwh','evSoh','evWltp','evRealRange','evConsumption','evAcPower','evDcPower','evTestDate','evTestSource','evNotes','evElectricityPrice','evAnnualKm','evPetrolConsumption','evPetrolPrice','evTestMethod','evTester','evCellMin','evCellMax','evBatteryTemp','evFaultCodes','evReportReference'].forEach(id=>{if($(id))$(id).value=''});$('evResult').textContent='EV-velden gewist.';$('evCostResult').textContent='Vul verbruik, energieprijzen en eventueel jaarkilometrage in.';$('evProfessionalResult').textContent='Nog geen professionele meetgegevens verwerkt.';$('evRangeResult').textContent='Vul bruikbare capaciteit en verbruik in om een indicatie te berekenen.';}
function copyVehicleToValuation(){
 $('valuationPlate').value=v('plate');
 if(v('km'))$('valuationMileage').value=v('km');
 if(v('catalogue'))$('valuationConsumerPrice').value=v('catalogue');
 if(!$('valuationDate').value)$('valuationDate').value=new Date().toISOString().slice(0,10);
 $('valuationResult').textContent='Kenteken en beschikbare voertuiggegevens overgenomen. Open de ANWB Koerslijst en vul daarna de waardes hier in.';
}
function saveValuation(){
 if(!v('valuationPlate')&&!v('plate')){alert('Vul eerst een kenteken in of neem de voertuiggegevens over.');return}
 if(!v('dayValue')&&!v('tradeValue')){alert('Vul minimaal de dagwaarde of inruilwaarde in.');return}
 if(!v('valuationPlate'))$('valuationPlate').value=v('plate');
 if(!$('valuationDate').value)$('valuationDate').value=new Date().toISOString().slice(0,10);
 const d=getData(),i=dossiers.findIndex(x=>x.id===d.id);
 if(i<0)dossiers.push(d);else dossiers[i]=d;
 currentId=d.id;localStorage.setItem('vva_check_dossiers',JSON.stringify(dossiers));renderDossiers();
 const day=n('dayValue'),trade=n('tradeValue');
 $('valuationResult').innerHTML='<b>Waardering opgeslagen in dossier.</b>'+(day&&trade?'<br>Verschil dagwaarde en inruilwaarde: '+money(day-trade):'');
}
function clearValuation(){['valuationPlate','valuationMileage','valuationConsumerPrice','dayValue','tradeValue','valuationDate','valuationNotes'].forEach(id=>$(id).value='');$('valuationResult').textContent='Waarderingsvelden gewist. De al opgeslagen dossiergegevens blijven bewaard.';}
function getData(){let o={};ids.forEach(k=>o[k]=v(k));o.id=currentId||'vva-'+Date.now();o.savedAt=new Date().toISOString();return o}
function saveRecord(){if(!v('plate')&&!v('vin')){alert('Vul eerst kenteken of VIN in.');return}const d=getData(),i=dossiers.findIndex(x=>x.id===d.id);if(i<0)dossiers.push(d);else dossiers[i]=d;currentId=d.id;localStorage.setItem('vva_check_dossiers',JSON.stringify(dossiers));renderDossiers();renderLastVehicle();$('status').textContent='Dossier lokaal opgeslagen.'}
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderDossiers(){$('records').innerHTML=dossiers.length?dossiers.map((d,i)=>'<div class="dossier"><span><b>'+esc(d.plate||d.vin)+' – '+esc((d.make||'')+' '+(d.model||''))+'</b><br><small>'+new Date(d.savedAt).toLocaleString('nl-NL')+'</small></span><span><button class="secondary" onclick="loadDossier('+i+')">Open</button> <button class="secondary" onclick="deleteDossier('+i+')">Verwijder</button></span></div>').join(''):'Nog geen dossiers opgeslagen.'}
function loadDossier(i){const d=dossiers[i];ids.forEach(k=>set(k,d[k]||''));currentId=d.id;showTab('vehicle',document.querySelector('.tab'))}
function deleteDossier(i){if(confirm('Dossier verwijderen uit deze browser?')){dossiers.splice(i,1);localStorage.setItem('vva_check_dossiers',JSON.stringify(dossiers));renderDossiers()}}
function newRecord(){if(!confirm('Nieuw leeg dossier starten?'))return;ids.forEach(k=>{if($(k)&&k!=='rdwsource')$(k).value=''});$('rdwsource').value='Nog niet opgehaald';currentId=null}
function download(name,data,type){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
function exportCSV(){const rows=[ids,...dossiers.map(d=>ids.map(k=>d[k]||''))],csv='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(';')).join('\r\n');download('VVA-Check-dossiers.csv',csv,'text/csv;charset=utf-8')}
function exportJSON(){download('VVA-Check-dossiers.json',JSON.stringify(dossiers,null,2),'application/json')}
renderDossiers();
renderLastVehicle();
renderVehicleHistory();
try{const savedLocation=localStorage.getItem('vva_energy_location');if(savedLocation)$('energyLocation').value=savedLocation;}catch(e){console.debug('[VVA]',e)}
try{if(getGoogleMapsKey())$('energyStatus').textContent='Google Maps-sleutel is op dit apparaat ingesteld. Zoek een plaats of postcode en laad de locaties.';}catch(e){console.debug('[VVA]',e)}
// Locatie wordt uitsluitend handmatig via plaats of postcode opgezocht; geen GPS-aanvraag.

document.addEventListener('DOMContentLoaded',function(){
 const plateInput=document.getElementById('plate');
 if(plateInput) plateInput.addEventListener('input',function(){
   const start=this.selectionStart, end=this.selectionEnd;
   this.value=this.value.toUpperCase();
   try{this.setSelectionRange(start,end)}catch(e){console.debug('[VVA]',e)}
 });
});

// Kentekenfotoherkenning via de bestaande beveiligde Cloudflare Worker.
// De foto wordt pas naar OpenAI verstuurd nadat de gebruiker zelf een foto maakt/k kiest.
let platePhotoObjectUrl = null, platePhotoImage = null, plateAiBusy = false;

// Accepteer alleen bekende Nederlandse kentekenpatronen; willekeurige woorden
// zoals AURORE mogen nooit automatisch in het kentekenveld terechtkomen.
function isDutchPlateCandidate(value){
 const p=cleanPlate(String(value||''));
 return [
  /^[A-Z]{2}[0-9]{3}[A-Z]$/, /^[0-9]{2}[A-Z]{3}[0-9]$/,
  /^[0-9]{2}[A-Z]{2}[0-9]{2}$/, /^[A-Z]{2}[0-9]{2}[A-Z]{2}$/, /^[A-Z]{2}[A-Z]{2}[0-9]{2}$/,
  /^[0-9]{2}[0-9]{2}[A-Z]{2}$/, /^[0-9][A-Z]{3}[0-9]{2}$/, /^[A-Z][0-9]{2}[A-Z]{3}$/,
  /^[A-Z][0-9]{3}[A-Z]{2}$/, /^[A-Z]{3}[0-9]{2}[A-Z]$/, /^[0-9]{2}[A-Z]{3}[A-Z]$/
 ].some(re=>re.test(p));
}
function formatDutchPlate(value){
 const p=cleanPlate(String(value||''));
 const formats=[
  /^([A-Z]{2})([0-9]{2})([0-9]{2})$/,/^([0-9]{2})([0-9]{2})([A-Z]{2})$/,
  /^([0-9]{2})([A-Z]{2})([0-9]{2})$/,/^([A-Z]{2})([0-9]{2})([A-Z]{2})$/,
  /^([A-Z]{2})([A-Z]{2})([0-9]{2})$/,/^([0-9]{2})([A-Z]{2})([A-Z]{2})$/,
  /^([0-9]{2})([0-9]{3})([A-Z])$/,/^([A-Z]{2})([0-9]{3})([A-Z])$/,
  /^([A-Z])([0-9]{3})([A-Z]{2})$/,/^([0-9])([A-Z]{3})([0-9]{2})$/,
  /^([A-Z])([0-9]{2})([A-Z]{3})$/
 ];
 for(const re of formats){const m=p.match(re);if(m)return m.slice(1).join('-');}
 return p;
}
function closePlatePhotoPanel(){
 const panel=$('plateCropPanel'); if(panel)panel.style.display='none';
 if(platePhotoObjectUrl){URL.revokeObjectURL(platePhotoObjectUrl);platePhotoObjectUrl=null;}
 platePhotoImage=null;
}
function plateCanvasData(image, rect, maxWidth=1800, quality=.9, enhance=false){
 const sx=Math.max(0,Math.floor(rect?.x||0)), sy=Math.max(0,Math.floor(rect?.y||0));
 const sw=Math.min(image.naturalWidth-sx,Math.floor(rect?.w||image.naturalWidth));
 const sh=Math.min(image.naturalHeight-sy,Math.floor(rect?.h||image.naturalHeight));
 const scale=Math.min(2.5,maxWidth/Math.max(1,sw));
 const c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(sw*scale)); c.height=Math.max(1,Math.round(sh*scale));
 const x=c.getContext('2d',{willReadFrequently:true});
 x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
 x.drawImage(image,sx,sy,sw,sh,0,0,c.width,c.height);
 if(enhance){
  try{
   const frame=x.getImageData(0,0,c.width,c.height),d=frame.data;
   // Mild contrast + grayscale; preserves the glyph shapes without aggressive thresholding.
   for(let i=0;i<d.length;i+=4){
    const gray=.299*d[i]+.587*d[i+1]+.114*d[i+2];
    const v=Math.max(0,Math.min(255,(gray-128)*1.28+128));
    d[i]=d[i+1]=d[i+2]=v;
   }
   x.putImageData(frame,0,0);
  }catch(_){console.debug('[VVA]',_)}
 }
 return c.toDataURL('image/jpeg',quality);
}
async function readPlatePhoto(input){
 const file=input?.files?.[0]; if(input)input.value=''; if(!file)return;
 const status=$('plateOcrStatus');
 if(!file.type||!file.type.startsWith('image/')){status.textContent='Kies een foto in JPG-, PNG- of HEIC-formaat.';return;}
 if(file.size>15*1024*1024){status.textContent='De foto is groter dan 15 MB. Kies een kleinere foto.';return;}
 closePlatePhotoPanel();status.textContent='Foto wordt geopend…';
 try{
  platePhotoObjectUrl=URL.createObjectURL(file);
  const img=new Image();
  img.onload=async()=>{
   platePhotoImage=img;
   const preview=$('plateAutoPreview');if(preview)preview.src=platePhotoObjectUrl;
   const panel=$('plateCropPanel');if(panel)panel.style.display='block';
   await recognizeSelectedPlate();
  };
  img.onerror=()=>{status.textContent='De foto kon niet worden geopend. Kies een JPG- of PNG-foto.';closePlatePhotoPanel();};
  img.src=platePhotoObjectUrl;
 }catch(err){status.textContent='Foto openen mislukt: '+(err.message||'onbekende fout');closePlatePhotoPanel();}
}
async function recognizeSelectedPlate(){
 if(plateAiBusy)return;
 const status=$('plateOcrStatus');
 if(!platePhotoImage){status.textContent='Maak eerst een foto van het kenteken.';return;}
 plateAiBusy=true;
 try{
  status.textContent='Foto analyseren: volledige foto, vergrote uitsneden en contrastverbeterde versie…';
  const w=platePhotoImage.naturalWidth||platePhotoImage.width;
  const h=platePhotoImage.naturalHeight||platePhotoImage.height;
  const full=plateCanvasData(platePhotoImage,{x:0,y:0,w,h},1600,.86,false);
  const lower=plateCanvasData(platePhotoImage,{x:0,y:Math.round(h*.38),w,h:Math.round(h*.62)},1800,.92,false);
  const midLower=plateCanvasData(platePhotoImage,{x:0,y:Math.round(h*.52),w,h:Math.round(h*.43)},1800,.92,true);
  const imageCrops=[lower,midLower];
  const response=await fetch('https://vva-ai-kenteken.vangompelruud.workers.dev/recognize',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({image:full,imageCrop:lower,imageCrops})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||('AI-koppeling gaf HTTP '+response.status));
  const candidates=[...(result.candidates||[]),result.plate||''].map(x=>cleanPlate(String(x))).filter(isDutchPlateCandidate);
  const unique=[...new Set(candidates)];
  if(unique.length!==1){
   status.textContent=unique.length>1
    ?'De foto levert meerdere mogelijke kentekens op. Maak een scherpere foto recht van voren; er wordt geen gok ingevuld.'
    :(result.reason||'Kenteken niet betrouwbaar gelezen. Houd de camera recht voor de plaat en zorg voor meer licht.');
   return;
  }
  const plate=unique[0];
  $('plate').value=formatDutchPlate(plate);
  status.textContent='Kenteken '+formatDutchPlate(plate)+' herkend. RDW controleert nu of dit kenteken bestaat…';
  closePlatePhotoPanel();
  await lookupRDW();
 }catch(err){
  status.textContent='Fotoherkenning niet gelukt: '+(err.message||'onbekende fout')+'. Je kunt opnieuw proberen of het kenteken handmatig invoeren.';
 }finally{plateAiBusy=false;}
}

// Toetsenbordbediening voor de tabs (pijltjes, Home, End).
(function(){
 const bar = document.querySelector('.tabs'); if(!bar) return;
 bar.addEventListener('keydown', e => {
  const tabs = [...bar.querySelectorAll('[role="tab"]')], i = tabs.indexOf(document.activeElement);
  if(i < 0) return;
  let j = null;
  if(e.key === 'ArrowRight') j = (i + 1) % tabs.length;
  else if(e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
  else if(e.key === 'Home') j = 0;
  else if(e.key === 'End') j = tabs.length - 1;
  if(j === null) return;
  e.preventDefault(); tabs[j].focus(); if(!tabs[j].hasAttribute('data-gated')) tabs[j].click();
 });
})();



/* VVA layout v2: velden groeperen, samenvatting, korte toelichtingen */
(function(){
 'use strict';
 var $ = function(id){ return document.getElementById(id); };
 // 1. Voertuigvelden in uitklapbare groepen
 try{
  var make = $('make'), grid = make && make.closest('.vehiclegrid');
  if(grid){
   var pairs = [], cur = null;
   Array.prototype.slice.call(grid.children).forEach(function(el){
    if(el.tagName === 'LABEL'){ cur = {label: el, nodes: [el]}; pairs.push(cur); }
    else if(cur){ cur.nodes.push(el); } else { pairs.push({label: null, nodes: [el]}); }
   });
   var BASIS = ['make','model','first','km','fuel','color','apk','power','category','body'];
   var G = [['basis','Basisgegevens',null],['bat','Batterij en laden',/accu|actieradius|laad|EV-|elektrisch|hybride|modelbron/i],['env','Verbruik en milieu',/verbruik|CO|emissie/i],['mass','Gewicht en trekgewicht',/massa|trek|gewicht/i],['dim','Afmetingen',/lengte|breedte|hoogte|wielbasis/i],['reg','Registratie en keuring',/datum|tenaam|import|APK|teller|registr|categorie/i],['other','Overige techniek',null]];
   var buckets = {}; G.forEach(function(g){ buckets[g[0]] = []; });
   pairs.forEach(function(p){
    var id = '', t = '';
    p.nodes.forEach(function(n){ if(!id && n.id) id = n.id; });
    if(p.label){ id = id || p.label.getAttribute('for') || ''; t = p.label.textContent; }
    var k = null;
    if(BASIS.indexOf(id) >= 0) k = 'basis';
    else G.forEach(function(g){ if(!k && g[2] && g[2].test(t)) k = g[0]; });
    buckets[k || 'other'].push(p);
   });
   var wrap = document.createElement('div');
   G.forEach(function(g, i){
    var b = buckets[g[0]]; if(!b.length) return;
    var d = document.createElement('details'); d.className = 'vgroup'; if(g[0] === 'basis') d.open = true;
    var s = document.createElement('summary'); s.textContent = g[1] + ' (' + b.length + ')'; d.appendChild(s);
    var gg = document.createElement('div'); gg.className = 'vehiclegrid';
    b.forEach(function(p){ p.nodes.forEach(function(n){ gg.appendChild(n); }); });
    d.appendChild(gg); wrap.appendChild(d);
   });
   grid.parentNode.replaceChild(wrap, grid);
  }
 }catch(e){ console.debug('[VVA]', e); }

 // 2. Samenvattingskaart bovenaan het resultaat
 var sum = null, last = '';
 function val(id){ var e = $(id); return e ? (e.value || '').trim() : ''; }
 function fmt(d){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d); return m ? m[3] + '-' + m[2] + '-' + m[1] : d; }
 function jump(txt){ var h = Array.prototype.find.call(document.querySelectorAll('.cardhead'), function(x){ return x.textContent.indexOf(txt) >= 0; }); if(h) h.scrollIntoView({behavior:'smooth', block:'start'}); }
 function build(){
  var cols = $('make') && $('make').closest('.columns'); if(!cols || sum) return;
  sum = document.createElement('section'); sum.className = 'vsum'; sum.hidden = true; sum.setAttribute('aria-live', 'polite');
  cols.parentNode.insertBefore(sum, cols);
 }
 function update(){
  build(); if(!sum) return;
  var mk = val('make'), md = val('model'), sig = mk + '|' + md + '|' + val('first');
  if(!mk && !md){ sum.hidden = true; last = ''; return; }
  var chips = [], apk = val('apk'), today = new Date().toISOString().slice(0, 10);
  if(val('first')) chips.push('<span>Eerste toelating ' + fmt(val('first')) + '</span>');
  if(val('fuel')) chips.push('<span>' + val('fuel') + '</span>');
  if(val('power')) chips.push('<span>' + val('power') + ' kW</span>');
  if(val('km')) chips.push('<span>' + val('km') + ' km</span>');
  if(apk) chips.push('<span class="' + (apk >= today ? 'ok' : 'bad') + '">APK ' + (apk >= today ? 'geldig tot ' : 'verlopen op ') + fmt(apk) + '</span>');
  var esc = function(s){ return s.replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  sum.innerHTML = '<div class="t">🚘 ' + esc((mk + ' ' + md).trim()) + '</div><div class="c">' + chips.join('') + '</div>' +
   '<div class="a"><button type="button" class="secondary" data-j="Terugroepacties">⚠️ Terugroepacties</button><button type="button" class="secondary" data-j="Vergelijkbare">📊 Occasions</button><button type="button" class="secondary" data-j="Voertuiggegevens">📋 Alle gegevens</button></div>';
  sum.hidden = false;
  if(sig !== last){
   var typing = document.activeElement && /^(make|model)$/.test(document.activeElement.id);
   if(!last && !typing && !window.VVA_DEMO) sum.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start'});
   last = sig;
  }
 }
 document.addEventListener('click', function(e){ var j = e.target && e.target.getAttribute && e.target.getAttribute('data-j'); if(j) jump(j); });
 setInterval(update, 500); update();

 // Groepen sluiten en samenvatting verversen bij elke nieuwe opvraging (kenteken, foto, dossier of VIN)
 function collapseGroups(){ Array.prototype.forEach.call(document.querySelectorAll('.vgroup'), function(d, i){ d.open = (i === 0); }); }
 ['lookupRDW','checkVIN'].forEach(function(n){
  var orig = window[n]; if(typeof orig !== 'function') return;
  window[n] = async function(){
   collapseGroups();
   try{ return await orig.apply(this, arguments); }
   finally{ last = ''; update(); }
  };
 });

 // 3. Lange statische toelichtingen inklappen
 try{
  Array.prototype.slice.call(document.querySelectorAll('.hint')).forEach(function(el){
   if(el.id || el.closest('details, footer, nav, .privacy')) return;
   if((el.textContent || '').length < 220) return;
   var d = document.createElement('details'); d.className = 'more';
   var s = document.createElement('summary'); s.textContent = 'Meer uitleg';
   el.parentNode.replaceChild(d, el); d.appendChild(s); d.appendChild(el);
  });
 }catch(e){ console.debug('[VVA]', e); }
})();


/* EV-uitvoeringskeuze staat onder de voertuigfoto: alleen tonen zodra er een melding of keuze is */
(function(){
 var s = document.getElementById('evSpecLookupStatus'); if(!s) return;
 var init = s.textContent;
 function sync(){ s.hidden = (s.textContent === init); }
 try{ new MutationObserver(sync).observe(s, {childList:true, characterData:true, subtree:true}); }catch(e){ console.debug('[VVA]', e); }
 sync();
})();


/* VVA energy v2: Apple Maps-routes, filters, juist laadvermogen en laadkosten */
let energyItems=[],energyIsElectric=false,energyShown=20,energyRadiusUsed=10;
function energyRadiusKm(){const e=document.getElementById('energyRadius'),n=Number(e&&e.value);return n>0?n:10}
function isIosDevice(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function osmMaxKw(tags){
 let max=null;
 Object.keys(tags||{}).forEach(k=>{
  if(!/(^|:)(output|maxpower)$/i.test(k))return;
  String(tags[k]).split(';').forEach(part=>{
   const m=/(\d+(?:[.,]\d+)?)\s*(kw|mw|w)?/i.exec(part);if(!m)return;
   let val=parseFloat(m[1].replace(',','.'));const u=(m[2]||'kw').toLowerCase();
   if(u==='w')val/=1000;else if(u==='mw')val*=1000;
   if(Number.isFinite(val)&&val>0&&(max==null||val>max))max=val;
  });
 });
 return max;
}
function osmPowerLabel(tags){const kw=osmMaxKw(tags);return kw==null?'':(Number.isInteger(kw)?String(kw):kw.toFixed(1).replace('.',','))+' kW'}
function osmConnectorLabel(tags){
 const map={type2_combo:'CCS',type2:'Type 2',chademo:'CHAdeMO',tesla_supercharger:'Tesla',type1:'Type 1'},out=[];
 Object.keys(map).forEach(k=>{const val=(tags||{})['socket:'+k];if(val&&val!=='no')out.push(map[k])});
 return out.join(', ');
}
function routeHtml(x){
 const g='https://www.google.com/maps/dir/?api=1&destination='+x.lat+','+x.lon+'&travelmode=driving';
 if(isIosDevice())return '<a href="https://maps.apple.com/?daddr='+x.lat+','+x.lon+'&dirflg=d" target="_blank" rel="noopener">Route in Apple Maps</a> · <a href="'+g+'" target="_blank" rel="noopener">Google Maps</a>';
 return '<a href="'+g+'" target="_blank" rel="noopener">Route / kaart</a>';
}
function mapsSearchHtml(isElectric){
 const what=isElectric?'laadstations':'tankstations',p=energyPoint||{lat:0,lon:0};
 const g='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(what+' near '+p.lat+','+p.lon);
 let h='<div style="margin-bottom:6px;display:flex;gap:8px;flex-wrap:wrap">';
 if(isIosDevice())h+='<a class="button secondary" href="https://maps.apple.com/?q='+encodeURIComponent(isElectric?'laadstation':'tankstation')+'&sll='+p.lat+','+p.lon+'" target="_blank" rel="noopener">Bekijk alle '+what+' in Apple Maps</a>';
 return h+'<a class="button secondary" href="'+g+'" target="_blank" rel="noopener">'+(isIosDevice()?'Google Maps':'Bekijk alle '+what+' in Google Maps')+'</a></div>';
}
function applyEnergyPriceText(){
 if(!window.energyPriceText)return;
 document.querySelectorAll('.energy-card.charging-card').forEach(card=>{
  let price=card.querySelector('.charging-card-price');
  if(!price){price=document.createElement('div');price.className='charging-card-price';const links=card.querySelector('.energy-links');if(links)card.insertBefore(price,links);else card.appendChild(price);}
  price.style.cssText='margin:8px 0;font-weight:700;color:#14532d';price.textContent=window.energyPriceText;
 });
}
function energyCardHtml(x,isElectric){
 const tags=x.tags||{};
 const key=Number(x.lat).toFixed(5)+','+Number(x.lon).toFixed(5);
 let address=x.address||[tags['addr:street'],tags['addr:housenumber'],tags['addr:postcode'],tags['addr:city']].filter(Boolean).join(', ');
 if(!address&&energyAddrCache.get(key))address=energyAddrCache.get(key);
 const addrKnown=!!address;if(!address)address='Adres wordt opgezocht…';
 let detail,badge='';
 if(isElectric){
  const parts=[x.maxKw!=null?'max. '+x.power:'vermogen niet vermeld',(x.connLabel||osmConnectorLabel(tags)),x.points?x.points+(x.points===1?' laadpunt':' laadpunten')+((x.members&&x.members.length>1)?' op '+x.members.length+' plekken':''):'',x.operator,(x.total>0&&x.updated?'live '+energyTime(x.updated):'')].filter(Boolean);
  detail=parts.join(' · ');
  if(x.maxKw>=150)badge='<span class="pw ultra">ultrasnel</span>';else if(x.maxKw>=50)badge='<span class="pw fast">snellader</span>';
  if(x.total>0&&x.free!=null)badge+='<span class="pw '+(x.free>0?'fast':'bad')+'">'+x.free+'/'+x.total+' vrij</span>';
 }else detail=[tags.brand||tags.operator,tags.opening_hours].filter(Boolean).join(' · ');
 const distance=Number(x.distance).toFixed(2).replace('.',',')+' km';
 const mem=(x.members&&x.members.length>1)?'<details class="more"><summary>Adressen en beschikbaarheid</summary>'+x.members.map(m=>'<div>'+esc(m.address||'Adres onbekend')+(m.total>0&&m.free!=null?' · '+m.free+'/'+m.total+' vrij':'')+(m.maxKw!=null?' · '+m.power:'')+'</div>').join('')+'</details>':'';
 return '<div class="energy-card charging-card"><b>'+esc(x.name||(isElectric?'Openbaar laadpunt':'Tankstation'))+'</b>'+badge+'<div class="addr"'+(addrKnown?'':' data-k="'+key+'"')+'>'+esc(address)+'</div><div>'+esc(detail)+'</div><div><b>'+distance+'</b> · '+esc(x.source||'OpenStreetMap')+'</div>'+mem+'<div class="energy-links">'+routeHtml(x)+'</div></div>';
}
function renderEnergyResults(){
 const box=$('energyResults');if(!box)return;
 const el=energyIsElectric,minKw=el?Number(($('energyMinPower')||{}).value)||0:0,sort=($('energySort')||{}).value||'distance';
 let list=energyItems.slice(),hidden=0,hiddenAv=0;
 if(minKw)list=list.filter(x=>{if(x.maxKw==null){hidden++;return false}return x.maxKw>=minKw});
 if(el&&(($('energyFree')||{}).value==='free'))list=list.filter(x=>{if(x.total==null){hiddenAv++;return false}return x.free>0});
 if(el&&sort==='power')list.sort((a,b)=>(b.maxKw||0)-(a.maxKw||0)||a.distance-b.distance);else list.sort((a,b)=>a.distance-b.distance);
 const label=el?'laadpunten':'tankstations';
 let msg=list.length+' van '+energyItems.length+' '+label+' binnen '+energyRadiusUsed+' km via '+energySourceNote+'. '+((el&&sort==='power')?'Hoogste vermogen staat bovenaan.':'Dichtstbijzijnde staan bovenaan.');
 if(hidden)msg+=' '+hidden+' zonder bekend vermogen '+(hidden===1?'is':'zijn')+' verborgen.';
 if(hiddenAv)msg+=' '+hiddenAv+' zonder live beschikbaarheid '+(hiddenAv===1?'is':'zijn')+' verborgen.';
 $('energyStatus').textContent=msg;
 if(!list.length){box.innerHTML=mapsSearchHtml(el)+'<div class="hint">Geen resultaten met deze filters. Zet het minimale vermogen lager of vergroot de straal.</div>';return}
 const shown=list.slice(0,energyShown);
 box.innerHTML=mapsSearchHtml(el)+shown.map(x=>energyCardHtml(x,el)).join('')+(list.length>shown.length?'<button type="button" class="secondary" id="energyMore">Toon meer ('+(list.length-shown.length)+' resterend)</button>':'');
 const more=$('energyMore');if(more)more.addEventListener('click',()=>{energyShown+=20;renderEnergyResults()});
 if(/[?&]debug=1/.test(location.search)&&window.ndwDebugSample)box.insertAdjacentHTML('afterbegin','<details class="more" open><summary>Technische info (NDW)</summary><pre style="white-space:pre-wrap;word-break:break-all;font-size:11px">'+esc(window.ndwDebugSample)+'</pre>'+(window.ndwGroupDebug?'<pre style="white-space:pre-wrap;word-break:break-all;font-size:11px">'+esc(JSON.stringify(window.ndwGroupDebug))+'</pre>':'')+'</details>');
 fillEnergyAddresses();
}
function chargeNum(id){const e=$(id);if(!e)return 0;const n=parseFloat(String(e.value||'').replace(',','.'));return Number.isFinite(n)?n:0}
function nlNum(n,d){return Number(n).toLocaleString('nl-NL',{minimumFractionDigits:d,maximumFractionDigits:d})}
function renderChargeCost(force){
 let box=$('energyChargeCost');
 if(!box){box=document.createElement('div');box.id='energyChargeCost';box.className='result';box.style.cssText='margin:10px 0;padding:12px';box.hidden=true;const r=$('energyResults');if(!r)return;r.parentNode.insertBefore(box,r);
  box.addEventListener('change',e=>{if(e.target&&(e.target.id==='chargeFrom'||e.target.id==='chargeTo')){box.dataset.from=$('chargeFrom').value;box.dataset.to=$('chargeTo').value;renderChargeCost(true)}});}
 const p=window.energyChargePrice;
 if(!energyIsElectric||!p||!energyItems.length){box.hidden=true;return}
 const net=chargeNum('rdwBatteryNet'),gross=chargeNum('battery'),cap=net>0?net:gross,range=chargeNum('range'),cons=chargeNum('rdwEvConsumption');
 const from=Number(box.dataset.from||20),to=Number(box.dataset.to||80);
 const sig=[cap,range,cons,p.perKwh,from,to,v('make'),v('model')].join('|');
 if(!force&&box.dataset.sig===sig&&!box.hidden)return;
 box.dataset.sig=sig;box.hidden=false;
 const car=[v('make'),v('model')].filter(Boolean).join(' ')||'jouw auto';
 const opt=(a,b,sel)=>{let s='';for(let i=a;i<=b;i+=10)s+='<option value="'+i+'"'+(i===sel?' selected':'')+'>'+i+'%</option>';return s};
 let h='<b>Laadkosten voor '+esc(car)+'</b>';
 if(!(cap>0)){
  h+='<div class="hint" style="margin-top:6px">Vul de accucapaciteit in bij het tabblad Voertuig, onder “Batterij en laden”, om de laadkosten uit te rekenen. Het indicatieve tarief is € '+nlNum(p.perKwh,2)+' per kWh.</div>';
 }else{
  h+='<div style="margin:6px 0">Accu: '+nlNum(cap,1)+' kWh '+(net>0?'netto':'bruto (netto is lager)')+'</div>';
  h+='<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label for="chargeFrom">Van</label><select id="chargeFrom" style="width:auto">'+opt(0,90,from)+'</select><label for="chargeTo">tot</label><select id="chargeTo" style="width:auto">'+opt(10,100,to)+'</select></div>';
  if(to<=from)h+='<div class="hint" style="margin-top:6px">Kies een eindpercentage dat hoger is dan het beginpercentage.</div>';
  else{
   const inBat=cap*(to-from)/100,grid=inBat*1.10,cost=grid*p.perKwh;
   h+='<div style="margin-top:8px">Energie in de accu: <b>'+nlNum(inBat,1)+' kWh</b><br>Af te nemen van het net (ca. 10% laadverlies): <b>'+nlNum(grid,1)+' kWh</b></div>';
   h+='<div style="font-size:22px;font-weight:800;margin:6px 0">≈ € '+nlNum(cost,2)+'</div>';
   if(range>0)h+='<div>Extra actieradius: ca. '+nlNum(range*(to-from)/100,0)+' km (WLTP; in de praktijk lager)</div>';
   if(cons>0)h+='<div>Kosten per 100 km: ca. € '+nlNum(cons*p.perKwh,2)+' (bij '+nlNum(cons,1)+' kWh/100 km)</div>';
  }
 }
 h+='<small class="hint" style="display:block;margin-top:6px">Indicatie op basis van € '+nlNum(p.perKwh,2)+' per kWh (laagste aanbieder-mediaan in '+esc(p.city)+', '+esc(p.provider)+'). Het laadverlies is een aanname. Werkelijke tarieven en laadsnelheid verschillen per paal en laadpas.</small>';
 box.innerHTML=h;
}
(function(){
 const r=$('energyRadius'),s=$('energySort'),m=$('energyMinPower');
 if(r)r.addEventListener('change',()=>{if(energyPoint)searchEnergyNearby()});
 const again=()=>{if(energyItems.length){energyShown=20;renderEnergyResults()}};
 if(s)s.addEventListener('change',again);if(m)m.addEventListener('change',again);
 setInterval(()=>{const b=$('energyChargeCost');if(b&&!b.hidden)renderChargeCost()},1500);
})();


/* VVA ndw merge: laadpunten uit OpenStreetMap en NDW DOT-NL samenvoegen */
let energySourceNote='OpenStreetMap';
function ndwKw(v){const n=parseFloat(String(v==null?'':v).replace(',','.'));if(!Number.isFinite(n)||n<=0)return null;return n>1000?n/1000:n}
function withTimeout(p,ms){return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error('time-out')),ms))])}
async function getNdwChargingStationsMerged(){
 const raw=await withTimeout(getNdwChargingStations(1000),9000);
 const out=[];
 raw.slice().sort((a,b)=>a.distance-b.distance).forEach(x=>{
  const kw=ndwKw(x.power)??ndwDeepKw(x.tags),av=ndwAvail(x.tags);
  const xo=String(x.operator||'').trim().toLowerCase();
  const c=out.find(o=>String(o.operator||'').trim().toLowerCase()===xo&&haversineKm({lat:o.lat,lon:o.lon},{lat:x.lat,lon:x.lon})<0.03);
  if(c){c.points=(c.points||1)+1;if(av.total!=null){c.free=(c.free||0)+av.free;c.total=(c.total||0)+av.total;c.points=c.total}if(av.updated&&(!c.updated||av.updated>c.updated))c.updated=av.updated;if(kw&&(c.maxKw==null||kw>c.maxKw)){c.maxKw=kw}if(!c.address&&x.address)c.address=x.address;else if(x.address&&c.address&&c.address.indexOf(x.address)<0&&c.address.split(' / ').length<3)c.address+=' / '+x.address;if(!c.operator&&x.operator)c.operator=x.operator;return}
  const generic=!x.name||x.name==='Openbaar laadpunt';
  out.push({name:generic&&x.operator?x.operator:x.name,operator:x.operator||'',address:x.address||'',lat:x.lat,lon:x.lon,type:'charging_station',tags:{},connLabel:ndwConnectorLabel(x.tags),maxKw:kw,points:av.total||1,free:av.free,total:av.total,updated:av.updated,distance:x.distance,source:'NDW DOT-NL'});
 });
 out.forEach(o=>{o.power=o.maxKw!=null?String(o.maxKw>=10?Math.round(o.maxKw):+o.maxKw.toFixed(1)).replace('.',',')+' kW':''});
 return ndwGroupLocations(out);
}
async function getChargingStations(){
 const [osmR,ndwR]=await Promise.allSettled([getOsmChargingStations(),getNdwChargingStationsMerged()]);
 if(osmR.status==='rejected'&&ndwR.status==='rejected')throw osmR.reason;
 const osm=osmR.status==='fulfilled'?osmR.value:[],ndw=ndwR.status==='fulfilled'?ndwR.value:[];
 const merged=osm.slice();let extra=0;
 ndw.forEach(x=>{
  let near=null,nd=Infinity;
  osm.forEach(o=>{const d=haversineKm({lat:o.lat,lon:o.lon},{lat:x.lat,lon:x.lon});if(d<nd){nd=d;near=o}});
  if(near&&nd<0.06){
   if(near.maxKw==null&&x.maxKw!=null){near.maxKw=x.maxKw;near.power=x.power;near.source='OpenStreetMap + NDW'}
   if(x.total!=null){near.free=x.free;near.total=x.total;near.updated=x.updated;near.source='OpenStreetMap + NDW'}
   if(!near.operator&&x.operator)near.operator=x.operator;
   if(!near.connLabel&&x.connLabel&&!osmConnectorLabel(near.tags))near.connLabel=x.connLabel;
   if(!near.address&&x.address)near.address=x.address;
  }else{merged.push(x);extra++}
 });
 if(osmR.status==='rejected')energySourceNote='NDW DOT-NL (OpenStreetMap niet beschikbaar)';
 else if(ndwR.status==='fulfilled')energySourceNote='OpenStreetMap en NDW'+(extra?' ('+extra+' extra via NDW)':'');
 else energySourceNote='OpenStreetMap (NDW niet beschikbaar: '+String((ndwR.reason&&ndwR.reason.message)||'onbekend').slice(0,70)+')';
 return merged.sort((a,b)=>a.distance-b.distance);
}


/* VVA addr v1: ontbrekende adressen aanvullen via PDOK */
const energyAddrCache=new Map();
async function fillEnergyAddresses(){
 const els=Array.prototype.slice.call(document.querySelectorAll('#energyResults .addr[data-k]'));
 let i=0;
 async function run(){
  while(i<els.length){
   const el=els[i++],k=el.dataset.k;
   let a=energyAddrCache.get(k);
   if(a===undefined){const p=k.split(',');a=await pdokAddress(p[0],p[1]);energyAddrCache.set(k,a)}
   if(el.isConnected){el.textContent=a||'Adres niet beschikbaar';el.removeAttribute('data-k')}
  }
 }
 await Promise.all([run(),run(),run(),run()]);
}


/* VVA ndw deep v1: vermogen en stekkertype ook uit geneste NDW-gegevens halen */
function ndwDeepKw(props){
 /* VVA ndw deep v2: zoekt op het hele pad van de sleutel (bijv. power.max of nominal_power_kw) */
 let best=null;
 (function walk(v,path){
  if(v==null)return;
  if(Array.isArray(v)){v.forEach(x=>walk(x,path));return}
  if(typeof v==='object'){Object.keys(v).forEach(kk=>walk(v[kk],path+'.'+kk));return}
  if(/type|phase|voltage|amperage|current|status|(^|[._-])min($|[._-])|(^|[._-])id$/i.test(path))return;
  if(!/(power|vermogen|watt|(^|[._-])kw($|[._-])|kw$)/i.test(path))return;
  const n=ndwKw(v);if(n!=null&&(best==null||n>best))best=n;
 })(props,'');
 return best;
}
function ndwConnectorLabel(props){
 const found=[];
 (function walk(v,k){
  if(v==null)return;
  if(Array.isArray(v)){v.forEach(x=>walk(x,k));return}
  if(typeof v==='object'){Object.keys(v).forEach(kk=>walk(v[kk],kk));return}
  if(!/standard|connector.*(type|format)|plug|socket/i.test(k)||typeof v!=='string')return;
  const s=v.toUpperCase();let l='';
  if(/COMBO|CCS/.test(s))l='CCS';else if(/CHADEMO/.test(s))l='CHAdeMO';else if(/TESLA/.test(s))l='Tesla';
  else if(/T2|TYPE.?2/.test(s))l='Type 2';else if(/T1|TYPE.?1/.test(s))l='Type 1';else if(/DOMESTIC|SCHUKO/.test(s))l='Stopcontact';
  if(l&&found.indexOf(l)<0)found.push(l);
 })(props,'');
 return found.join(', ');
}


/* VVA ndw avail v1: live beschikbaarheid uit NDW (availabilities) */
function ndwAvail(props){
 const out={free:null,total:null,updated:''};
 try{
  const av=props&&props.availabilities;if(!Array.isArray(av)||!av.length)return out;
  let free=0,total=0,any=false;
  av.forEach(a=>{
   if(!a||typeof a!=='object')return;
   const f=Number(a.available);if(a.available!=null&&Number.isFinite(f)){free+=f;any=true}
   /* VVA ndw total v1: het veld total is het aantal palen; tariff_ids telt tarieven en mag niet meetellen */
   const t=Number(a.total);let n=0;
   if(a.total!=null&&Number.isFinite(t)&&t>0)n=t;
   else Object.keys(a).forEach(k=>{if(/(evse|uid)/i.test(k)&&!/tariff/i.test(k)&&Array.isArray(a[k])&&a[k].length&&a[k].every(s=>typeof s==='string'))n=Math.max(n,a[k].length)});
   total+=n;
  });
  if(any&&total>0){out.total=total;out.free=Math.min(free,total)}
  out.updated=String(props.last_updated||'');
 }catch(e){console.debug('[VVA]',e)}
 return out;
}
function energyTime(iso){const d=new Date(iso);return isNaN(d)?'':d.toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'})}
(function(){
 const f=document.getElementById('energyFree');
 if(f)f.addEventListener('change',()=>{if(energyItems.length){energyShown=20;renderEnergyResults()}});
})();


/* VVA ndw group v1: palen van dezelfde exploitant binnen 100 m samenvoegen tot een locatie (zoals Google Maps) */
function ndwGroupMeters(){const e=document.getElementById('energyGroup'),n=e?Number(e.value):100;return Number.isFinite(n)?n:100}
function ndwGroupLocations(list){
 const groups=[],lim=ndwGroupMeters();
 list.slice().sort((a,b)=>a.distance-b.distance).forEach(o=>{
  const op=String(o.operator||'').trim().toLowerCase();
  const g=(op&&lim>0)?groups.find(x=>x.opKey===op&&haversineKm({lat:x.lat,lon:x.lon},{lat:o.lat,lon:o.lon})*1000<=lim):null;
  if(!g){o.opKey=op;o.members=[o];groups.push(o);return}
  g.members.push(o);
 });
 groups.forEach(g=>{
  if(g.members.length<2)return;
  const m=g.members;
  const points=m.reduce((n,x)=>n+(x.points||1),0);
  const withAv=m.filter(x=>x.total!=null&&x.free!=null);
  const total=withAv.reduce((n,x)=>n+x.total,0),free=withAv.reduce((n,x)=>n+x.free,0);
  const top=m.filter(x=>x.maxKw!=null).sort((a,b)=>b.maxKw-a.maxKw)[0];
  const conns=[];m.forEach(x=>String(x.connLabel||'').split(', ').forEach(c=>{if(c&&conns.indexOf(c)<0)conns.push(c)}));
  const upd=m.map(x=>x.updated||'').sort().pop();
  g.points=points;
  if(withAv.length){g.total=total;g.free=free}
  if(top){g.maxKw=top.maxKw;g.power=top.power}
  g.connLabel=conns.join(', ');
  if(upd)g.updated=upd;
 });
 const sorted=groups.sort((a,b)=>a.distance-b.distance);
 window.ndwGroupDebug=sorted.slice(0,8).map(g=>({naam:g.name,palen:g.points,afstand_tot_eerste_m:Math.round(haversineKm({lat:sorted[0].lat,lon:sorted[0].lon},{lat:g.lat,lon:g.lon})*1000),adressen:g.members.map(x=>(x.address||'?')+' ('+Math.round(haversineKm({lat:g.lat,lon:g.lon},{lat:x.lat,lon:x.lon})*1000)+' m)')}));
 return sorted;
}


/* VVA ndw group v2: samenvoegafstand instelbaar */
(function(){
 const g=document.getElementById('energyGroup');
 if(g)g.addEventListener('change',()=>{if(energyPoint)searchEnergyNearby()});
})();


/* Import & BPM: wachtwoord onthouden op dit apparaat, met een knop om weer te vergrendelen */
(function(){
 const b=document.getElementById('importLock');if(!b)return;
 b.addEventListener('click',()=>{
  try{sessionStorage.removeItem('vvaImportUnlocked');localStorage.removeItem('vvaImportUnlockedDevice')}catch(e){console.debug('[VVA]',e)}
  showTab('vehicle',document.getElementById('tab-vehicle'));
 });
})();


/* VVA import v2: velden verbergen bij EU, voertuiggegevens overnemen, totaalbedrag, uitkomsten als tekst */
(function(){
 const $=id=>document.getElementById(id);
 function nonEuTargets(){
  const t=['freight','importDuty','vatRate'].map(id=>$(id)&&$(id).closest('div')).filter(Boolean);
  const card=$('taricCode')&&$('taricCode').closest('section');
  if(card)t.push(card);
  return t;
 }
 function applyOrigin(){
  const non=$('importOrigin')&&$('importOrigin').value==='non-eu';
  nonEuTargets().forEach(e=>{e.hidden=!non});
  renderTotal();
 }
 function importCalc(){
  const price=n('importPrice');if(!(price>0))return null;
  const non=v('importOrigin')==='non-eu',freight=non?n('freight'):0,base=price+freight;
  const duty=non?base*n('importDuty')/100:0,vat=non?(base+duty+n('otherCosts'))*(n('vatRate')/100):0;
  const other=n('otherCosts')+n('inland')+n('rdwCosts');
  return {price,freight,duty,vat,other,total:price+freight+duty+vat+other};
 }
 function renderTotal(){
  const box=$('importTotal');if(!box)return;
  const c=importCalc();
  if(!c){box.textContent='Vul de aankoopprijs in bij stap 1.';return}
  const gross=n('grossBpm'),depOk=v('depreciation')!=='',hasBpm=gross>0&&depOk;
  const bpm=hasBpm?gross*(1-n('depreciation')/100):0;
  let html='Aankoop en importkosten (stap 1): <b>'+money(c.total)+'</b><br>Resterende BPM (stap 2): <b>'+(hasBpm?money(bpm):'nog niet ingevuld')+'</b><hr><span class="total">Totaal ≈ '+money(c.total+bpm)+'</span>';
  if(!hasBpm)html+='<small>Dit is exclusief BPM. Vul stap 2 in voor het volledige bedrag.</small>';
  box.innerHTML=html;
 }
 function fmtDate(d){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d);return m?m[3]+'-'+m[2]+'-'+m[1]:d}
 let lastCar='';
 function renderCar(){
  const box=$('importCar'),pane=$('import');
  if(!box||!pane||!pane.classList.contains('active'))return;
  const g=id=>($(id)||{}).value||'';
  const name=[g('make'),g('model')].filter(Boolean).join(' ');
  const miss='<span style="color:#a33">ontbreekt</span>';
  const item=(label,val,unit)=>label+': '+(val?'<b>'+esc(val)+(unit||'')+'</b>':miss);
  const html='<b>Voertuig uit je voertuigcheck</b><br>'+(name?esc(name):'<span style="color:#a33">Nog geen voertuig opgehaald</span>')+'<br>'+[item('Brandstof',g('fuel')),item('Eerste toelating',g('first')?fmtDate(g('first')):''),item('CO₂',g('co2'),' g/km')].join(' · ')+'<br><button type="button" class="secondary" id="importCarEdit" style="margin-top:6px;padding:6px 12px">Gegevens aanpassen op het tabblad Voertuig</button>';
  if(html!==lastCar){box.innerHTML=html;lastCar=html}
 }
 const box=$('importCar');
 if(box)box.addEventListener('click',e=>{if(e.target&&e.target.id==='importCarEdit')showTab('vehicle',$('tab-vehicle'))});
 const o=$('importOrigin');if(o)o.addEventListener('change',applyOrigin);
 const pane=$('import');if(pane)pane.addEventListener('input',renderTotal);
 ['calcImport','calcBpmFromImport'].forEach(name=>{
  const f=window[name];
  if(typeof f==='function')window[name]=function(){const r=f.apply(this,arguments);renderTotal();return r};
 });
 applyOrigin();renderCar();setInterval(renderCar,700);
})();


/* VVA mrb v1: wegenbelasting (motorrijtuigenbelasting) als invoer, met uitleg en link naar de officiële rekenhulp */
(function(){
 const $=id=>document.getElementById(id);
 let last='';
 function render(){
  const pane=$('import');if(!pane||!pane.classList.contains('active'))return;
  const hint=$('mrbHint'),year=$('mrbYear');if(!hint||!year)return;
  const fuel=String(($('fuel')||{}).value||'').toLowerCase(),co2=String(($('co2')||{}).value||'').trim();
  const hybrid=String(($('hybridClass')||{}).value||'').toUpperCase()==='OVC-HEV';
  const mass=Number(($('mass')||{}).value);
  const q=n('mrbQuarter');
  let lines=[];
  if(hybrid)lines.push('Plug-in hybride: sinds 2026 geldt het volledige tarief.');
  else if(fuel.includes('elektr')||co2==='0')lines.push('Volledig elektrische personenauto: van 2026 tot en met 2028 betaal je 70% van het tarief van een vergelijkbare benzineauto.');
  lines.push(mass>0?'Massa rijklaar: '+mass+' kg. Sinds 1 juli 2026 telt de massa rijklaar mee in de berekening.':'Massa rijklaar ontbreekt; je hebt die nodig in de rekenhulp.');
  lines.push('Het tarief verschilt per provincie en wordt elk jaar op 1 januari aangepast.');
  const hHtml=lines.map(esc).join(' ');
  const yHtml=q>0?'Wegenbelasting: ca. <b>'+money(q*4)+' per jaar</b> ('+money(q)+' per kwartaal). Dit staat los van het totaal hierboven, want het is een terugkerende kost.':'';
  const sig=hHtml+'|'+yHtml;
  if(sig!==last){hint.innerHTML=hHtml;year.innerHTML=yHtml;last=sig}
 }
 const f=$('mrbQuarter');if(f)f.addEventListener('input',render);
 setInterval(render,700);
})();


/* VVA volvo v1: koppeling met de eigen Volvo (alleen beheerder, via de Worker) */
(function(){
 const BASE='https://vva-ai-kenteken.vangompelruud.workers.dev/volvo/',KEY='vvaAdminCode';
 const $=id=>document.getElementById(id);
 const getCode=()=>{try{return localStorage.getItem(KEY)||''}catch(e){return ''}};
 let linked=null,loaded=false,busy=false;
 const setStatus=h=>{const s=$('volvoStatus');if(s)s.innerHTML=h};
 async function call(path){
  const c=getCode();
  if(!c)return {status:0,data:{error:'Vul eerst de koppelcode in en tik op Opslaan.'}};
  try{
   const r=await fetch(BASE+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:c})});
   return {status:r.status,data:await r.json().catch(()=>({}))};
  }catch(e){return {status:0,data:{error:'De Worker is niet bereikbaar.'}}}
 }
 function explain(r){
  if(r.status===401)return 'Onjuiste koppelcode. Voer hem opnieuw in.';
  if(r.data&&r.data.relink)return 'Niet (meer) gekoppeld. Tik op “Koppel met Volvo”.';
  return (r.data&&r.data.error)||'Er ging iets mis (HTTP '+r.status+').';
 }
 function pick(obj,re){
  if(!obj||typeof obj!=='object')return null;
  const k=Object.keys(obj).find(x=>re.test(x));if(!k)return null;
  const v=obj[k];
  if(v&&typeof v==='object'&&'value' in v)return {value:v.value,unit:v.unit||'',time:v.updatedAt||v.timestamp||''};
  return {value:v,unit:'',time:''};
 }
 const T={IDLE:'Niet aan het laden',CHARGING:'Aan het laden',SCHEDULED:'Gepland',DONE:'Klaar met laden',ERROR:'Laadfout',DISCHARGING:'Ontladen',CONNECTED:'Aangesloten',DISCONNECTED:'Niet aangesloten',FAULT:'Storing'};
 const tr=v=>T[String(v).toUpperCase()]||String(v);
 const hhmm=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'})};
 function render(resp){
  let root=resp.data||{};
  if(root.data&&typeof root.data==='object'&&!/batteryChargeLevel/i.test(Object.keys(root).join(' ')))root=root.data;
  const bat=pick(root,/^batteryChargeLevel$/i),tgt=pick(root,/targetBatteryChargeLevel/i),st=pick(root,/^chargingStatus$/i),
        con=pick(root,/chargingConnectionStatus|^connectionStatus$/i),rng=pick(root,/electricRange|distanceToEmpty/i),
        eta=pick(root,/estimatedCharging(Time|Duration)/i),pow=pick(root,/^chargingPower$|chargerPowerStatus/i);
  const out=[];
  if(bat&&bat.value!=null)out.push('<div style="font-size:30px;font-weight:800">🔋 '+esc(String(bat.value))+'%</div>');
  else out.push('<div class="hint">Geen accupercentage in het antwoord van Volvo.</div>');
  const rows=[];
  if(tgt&&tgt.value!=null)rows.push('Streefpercentage: <b>'+esc(String(tgt.value))+'%</b>');
  if(st&&st.value!=null)rows.push('Laadstatus: <b>'+esc(tr(st.value))+'</b>');
  if(con&&con.value!=null)rows.push('Kabel: <b>'+esc(tr(con.value))+'</b>');
  if(pow&&pow.value!=null&&typeof pow.value==='number')rows.push('Laadvermogen: <b>'+esc(String(pow.value>100?Math.round(pow.value/100)/10:pow.value))+' kW</b>');
  if(eta&&eta.value!=null)rows.push('Nog te laden: <b>ca. '+esc(String(eta.value))+' min</b>');
  if(rng&&rng.value!=null)rows.push('Actieradius: <b>'+esc(String(rng.value))+' '+esc(rng.unit||'km')+'</b>');
  if(rows.length)out.push('<div style="line-height:1.7">'+rows.join('<br>')+'</div>');
  // laadkosten tot het streefpercentage, met de accucapaciteit en het tarief uit de app
  const cap=n('rdwBatteryNet')||n('battery'),price=window.energyChargePrice&&window.energyChargePrice.perKwh;
  const soc=bat?Number(bat.value):NaN,goal=tgt&&Number(tgt.value)>0?Number(tgt.value):80;
  if(cap>0&&price>0&&Number.isFinite(soc)&&goal>soc){
   const need=cap*(goal-soc)/100,grid=need*1.1;
   out.push('<div class="result" style="margin-top:8px">Laden van '+soc+'% naar '+goal+'%: <b>'+nlNum(need,1)+' kWh</b> in de accu, ongeveer <b>'+money(grid*price)+'</b> bij € '+nlNum(price,2)+' per kWh (10% laadverlies aangenomen).</div>');
  }else if(Number.isFinite(soc)&&goal>soc)out.push('<div class="hint" style="margin-top:8px">Voor de laadkosten heb ik de accucapaciteit (tabblad Voertuig) en een tarief nodig. Zoek eerst laadpunten bij Tankstations &amp; laadpunten.</div>');
  out.push('<div style="margin-top:8px"><button type="button" class="secondary" id="volvoChargers">⛽ Laadpunten in de buurt</button></div>');
  const upd=bat&&bat.time?hhmm(bat.time):hhmm(resp.fetchedAt);
  out.push('<small class="hint" style="display:block;margin-top:6px">Bijgewerkt om '+esc(upd)+'. Gegevens komen van Volvo en kunnen enkele minuten achterlopen.</small>');
  out.push('<details class="more"><summary>Technische info (Volvo)</summary><pre style="white-space:pre-wrap;word-break:break-all;font-size:11px">'+esc(JSON.stringify(root).slice(0,1800))+'</pre></details>');
  $('volvoData').innerHTML=out.join('');
 }
 async function refresh(){
  if(busy)return;busy=true;
  try{
   const st=await call('status');
   if(st.status!==200){linked=null;setStatus(esc(explain(st)));$('volvoData').innerHTML='';return}
   linked=!!st.data.linked;
   if(!linked){setStatus('Nog niet gekoppeld. Tik op “Koppel met Volvo”.');$('volvoData').innerHTML='';return}
   const r=await call('state');
   if(r.status!==200){setStatus(esc(explain(r)));$('volvoData').innerHTML='';if(r.data&&r.data.relink)linked=false;return}
   setStatus('Gekoppeld.');render(r.data);
  }finally{busy=false}
 }
 const det=$('volvoDetails');if(!det)return;
 $('volvoSaveCode').addEventListener('click',()=>{
  const v=($('volvoCode').value||'').trim();if(!v){setStatus('Vul de koppelcode in.');return}
  try{localStorage.setItem(KEY,v)}catch(e){setStatus('Opslaan op dit apparaat lukt niet.');return}
  $('volvoCode').value='';setStatus('Koppelcode opgeslagen op dit apparaat.');refresh();
 });
 $('volvoForget').addEventListener('click',()=>{try{localStorage.removeItem(KEY)}catch(e){console.debug('[VVA]',e)}linked=null;$('volvoData').innerHTML='';setStatus('Koppelcode van dit apparaat gewist.')});
 $('volvoRefresh').addEventListener('click',refresh);
 $('volvoLink').addEventListener('click',async()=>{
  const r=await call('auth-url');
  if(r.status===200&&r.data.url){setStatus('Je gaat naar Volvo om in te loggen. Vink “Onthoud mij” aan als dat wordt gevraagd.');location.href=r.data.url}
  else setStatus(esc(explain(r)));
 });
 $('volvoUnlink').addEventListener('click',async()=>{
  if(!window.confirm('Koppeling met Volvo verwijderen?'))return;
  const r=await call('unlink');
  if(r.status===200){linked=false;$('volvoData').innerHTML='';setStatus('Ontkoppeld.')}else setStatus(esc(explain(r)));
 });
 document.addEventListener('click',e=>{if(e.target&&e.target.id==='volvoChargers')showTab('energy',$('tab-energy'))});
 // terugkeer van Volvo
 try{
  const p=new URLSearchParams(location.search).get('volvo');
  if(p){
   const msg={gekoppeld:'Gekoppeld met Volvo.',fout:'De koppeling is mislukt. Probeer het opnieuw.','niet-ingesteld':'De Volvo-koppeling is nog niet volledig ingesteld op de Worker.'}[p];
   if(msg){showTab('evcheck',$('tab-evcheck'));det.open=true;setStatus(esc(msg));loaded=true;if(p==='gekoppeld')refresh()}
   history.replaceState(null,'',location.pathname);
  }
 }catch(e){console.debug('[VVA]',e)}
 setInterval(()=>{
  const pane=$('evcheck');if(!pane||!pane.classList.contains('active')||!getCode())return;
  if(!loaded){loaded=true;refresh();return}
  if(linked&&det.open&&document.visibilityState==='visible'){tick=(typeof tick==='number'?tick:0)+1;if(tick%40===0)refresh()}
 },1500);
 let tick=0;
})();


/* VVA parking v1: parkeerplekken in de buurt en "mijn auto geparkeerd" (alleen op dit apparaat) */
(function(){
 const $=id=>document.getElementById(id),KEY='vvaParkedCar';
 const pad=x=>String(x).padStart(2,'0'),hm=d=>pad(d.getHours())+':'+pad(d.getMinutes());
 function walkHtml(p){
  const g='https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lon+'&travelmode=walking';
  if(isIosDevice())return '<a href="https://maps.apple.com/?daddr='+p.lat+','+p.lon+'&dirflg=w" target="_blank" rel="noopener">Looproute in Apple Maps</a> · <a href="'+g+'" target="_blank" rel="noopener">Google Maps</a>';
  return '<a href="'+g+'" target="_blank" rel="noopener">Looproute naar mijn auto</a>';
 }
 // ---- Mijn auto geparkeerd ----
 function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}}
 function untilDate(p){
  if(!p||!p.until)return null;const m=/^(\d{2}):(\d{2})$/.exec(p.until);if(!m)return null;
  const t=new Date(p.time),u=new Date(t);u.setHours(+m[1],+m[2],0,0);if(u<t)u.setDate(u.getDate()+1);return u;
 }
 function ago(ms){const m=Math.max(0,Math.round(ms/60000));if(m<1)return 'zojuist';if(m<60)return m+' min geleden';const h=Math.floor(m/60);return h+' uur'+(m%60?' en '+(m%60)+' min':'')+' geleden'}
 function renderSaved(){
  const box=$('parkSaved');if(!box)return;const p=load();
  if(!p){box.textContent='Nog geen locatie bewaard.';return}
  const t=new Date(p.time),u=untilDate(p);let line='';
  if(u){const left=Math.round((u-Date.now())/60000);line='<br>Betaald tot <b>'+hm(u)+'</b>: '+(left>0?'nog <b'+(left<=10?' style="color:#a33"':'')+'>'+left+' min</b>':'<b style="color:#a33">verlopen</b>')}
  box.innerHTML='🚗 Geparkeerd om <b>'+hm(t)+'</b> ('+pad(t.getDate())+'-'+pad(t.getMonth()+1)+'), '+ago(Date.now()-t.getTime())+(p.note?'<br>Notitie: <b>'+esc(p.note)+'</b>':'')+(p.acc?'<br><small>Nauwkeurigheid ongeveer '+Math.round(p.acc)+' m.</small>':'')+line+'<div style="margin-top:6px">'+walkHtml(p)+'</div><div style="margin-top:6px"><button type="button" class="secondary" id="parkClear" style="padding:6px 12px">Wissen</button></div>';
 }
 function save(){
  const st=$('parkSaved');
  if(!navigator.geolocation){st.textContent='GPS wordt niet ondersteund op dit apparaat.';return}
  st.textContent='Locatie wordt bepaald…';
  navigator.geolocation.getCurrentPosition(pos=>{
   const p={lat:pos.coords.latitude,lon:pos.coords.longitude,acc:pos.coords.accuracy,time:new Date().toISOString(),note:($('parkNote').value||'').trim(),until:$('parkUntil').value||''};
   try{localStorage.setItem(KEY,JSON.stringify(p))}catch(e){st.textContent='Opslaan op dit apparaat lukt niet.';return}
   $('parkNote').value='';$('parkUntil').value='';renderSaved();
  },err=>{st.textContent=err.code===1?'Geen toestemming voor GPS. Sta locatie toe in de instellingen van je browser.':'GPS kon de locatie niet bepalen. Probeer het buiten of nogmaals.'},{enableHighAccuracy:true,timeout:20000,maximumAge:0});
 }
 // ---- Parkeerplekken zoeken ----
 let point=null,items=[],shown=20,pLabel='';
 const typeLabel=t=>({'multi-storey':'Parkeergarage','underground':'Ondergrondse garage','surface':'Parkeerterrein','street_side':'Straatparkeren','lane':'Straatparkeren'}[t]||'Parkeerplaats');
 function feeOf(t){const f=String(t.fee||'').toLowerCase();if(f==='yes'||t.charge)return 'yes';if(f==='no')return 'no';return ''}
 function mapEl(x){
  const lat=x.lat??(x.center&&x.center.lat),lon=x.lon??(x.center&&x.center.lon);if(lat==null||lon==null)return null;
  const t=x.tags||{};
  if(/^(private|no)$/i.test(t.access||''))return null;
  if(/^(garage_boxes|carports)$/i.test(t.parking||''))return null;
  return {lat,lon,tags:t,kind:t.parking||'',fee:feeOf(t),distance:haversineKm(point,{lat,lon}),
   name:t.name||[typeLabel(t.parking),t['addr:street']].filter(Boolean).join(' ')};
 }
 function card(x){
  const t=x.tags,bits=[typeLabel(x.kind)];
  bits.push(x.fee==='yes'?'betaald':x.fee==='no'?'gratis':'kosten onbekend');
  if(t.capacity)bits.push(t.capacity+' plaatsen');
  if(/customers/i.test(t.access||''))bits.push('alleen voor klanten');
  if(/permit|residents/i.test(t.access||''))bits.push('alleen met vergunning');
  if(t.maxstay)bits.push('max. '+t.maxstay);
  const extra=[t.opening_hours?'Open: '+t.opening_hours:'',t.operator].filter(Boolean).join(' · ');
  return '<div class="energy-card"><b>'+esc(x.name)+'</b><div>'+esc(bits.join(' · '))+'</div>'+(extra?'<div>'+esc(extra)+'</div>':'')+'<div><b>'+(x.distance<1?Math.round(x.distance*1000)+' m':x.distance.toFixed(2).replace('.',',')+' km')+'</b> · OpenStreetMap</div><div class="energy-links">'+routeHtml(x)+'</div></div>';
 }
 function render(){
  const box=$('parkResults'),st=$('parkStatus');if(!box)return;
  const street=$('parkStreet').checked,fee=$('parkFee').value;let hiddenFee=0,hiddenStreet=0;
  let list=items.filter(x=>{if(!street&&/^(street_side|lane)$/i.test(x.kind)){hiddenStreet++;return false}return true});
  if(fee!=='all')list=list.filter(x=>{if(!x.fee){hiddenFee++;return false}return fee==='free'?x.fee==='no':x.fee==='yes'});
  let msg=list.length+' van '+items.length+' parkeerplekken binnen '+($('parkRadius').selectedOptions[0].textContent)+(pLabel?' van '+pLabel:'')+' via OpenStreetMap.';
  if(hiddenStreet)msg+=' '+hiddenStreet+(hiddenStreet===1?' straatparkeerplek is':' straatparkeerplekken zijn')+' verborgen.';
  if(hiddenFee)msg+=' '+hiddenFee+' zonder bekende kosten '+(hiddenFee===1?'is':'zijn')+' verborgen.';
  st.textContent=msg;
  if(!list.length){box.innerHTML='<div class="hint">Geen resultaten. Vergroot de straal of zet de filters uit.</div>';return}
  const part=list.slice(0,shown);
  box.innerHTML=part.map(card).join('')+(list.length>part.length?'<button type="button" class="secondary" id="parkMore">Toon meer ('+(list.length-part.length)+' resterend)</button>':'');
 }
 async function search(){
  const st=$('parkStatus');if(!point){st.textContent='Kies eerst een locatie.';return}
  const around='(around:'+Number($('parkRadius').value)+','+point.lat+','+point.lon+')';
  st.textContent='Parkeerplekken worden gezocht…';$('parkResults').innerHTML='';
  try{
   const d=await fetchOverpass('[out:json][timeout:25];(node'+around+'[amenity=parking];way'+around+'[amenity=parking];relation'+around+'[amenity=parking];);out center tags;');
   items=(d.elements||[]).map(mapEl).filter(Boolean).sort((a,b)=>a.distance-b.distance);shown=20;
   if(!items.length){st.textContent='Geen parkeerplekken gevonden binnen deze straal in OpenStreetMap. Probeer een grotere straal.';return}
   render();
  }catch(e){st.textContent='OpenStreetMap kon de lijst niet laden: '+e.message}
 }
 function gps(){
  const st=$('parkStatus');if(!navigator.geolocation){st.textContent='GPS wordt niet ondersteund. Vul een plaats of postcode in.';return}
  st.textContent='Locatie wordt bepaald…';
  navigator.geolocation.getCurrentPosition(pos=>{point={lat:pos.coords.latitude,lon:pos.coords.longitude};pLabel='jouw locatie';search()},
   err=>{st.textContent=(err.code===1?'Geen toestemming voor GPS.':'GPS kon de locatie niet bepalen.')+' Je kunt ook een plaats of postcode invullen.'},{enableHighAccuracy:true,timeout:15000,maximumAge:300000});
 }
 async function place(){
  const q=($('parkPlace').value||'').trim(),st=$('parkStatus');if(!q){st.textContent='Vul een plaats of postcode in.';return}
  st.textContent='Locatie wordt opgezocht…';
  try{
   const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=nl&q='+encodeURIComponent(q));
   if(!r.ok)throw Error('HTTP '+r.status);const a=await r.json();
   if(!a.length){st.textContent='Die plaats of postcode is niet gevonden.';return}
   point={lat:Number(a[0].lat),lon:Number(a[0].lon)};pLabel=q;search();
  }catch(e){st.textContent='Zoeken van de locatie lukte niet: '+e.message}
 }
 if(!$('parkSave'))return;
 $('parkSave').addEventListener('click',save);
 $('parkSaved').addEventListener('click',e=>{if(e.target&&e.target.id==='parkClear'){try{localStorage.removeItem(KEY)}catch(x){console.debug('[VVA]',x)}renderSaved()}});
 $('parkGps').addEventListener('click',gps);$('parkPlaceGo').addEventListener('click',place);
 $('parkPlace').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();place()}});
 $('parkRadius').addEventListener('change',()=>{if(point)search()});
 $('parkFee').addEventListener('change',()=>{if(items.length){shown=20;render()}});
 $('parkStreet').addEventListener('change',()=>{if(items.length){shown=20;render()}});
 $('parkResults').addEventListener('click',e=>{if(e.target&&e.target.id==='parkMore'){shown+=20;render()}});
 renderSaved();setInterval(()=>{const pane=$('parking');if(pane&&pane.classList.contains('active'))renderSaved()},30000);
})();
