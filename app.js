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
const ids=['plate','make','model','first','km','category','body','color','fuel','power','epower','battery','range','mass','catalogue','apk','co2','emission','nlfirst','seats','doors','cylinders','displacement','massEmpty','maxMass','towBraked','towUnbraked','length','width','height','wheelbase','euroCategory','vehicleType','regDate','ownersPrivate','ownersBusiness','ownersTotal','fuelCombined','fuelCity','fuelOutside','co2Weighted','emissionCode','electricPower','hybridClass','odometerJudgement','odometerYear','importStatus','apkStatus','rdwsource','recallsData','valuationPlate','valuationMileage','valuationConsumerPrice','dayValue','tradeValue','valuationDate','valuationSource','valuationNotes','evPlate','evMileage','evMotorPower','evGrossKwh','evReferenceKwh','evMeasuredKwh','evSoh','evWltp','evRealRange','evConsumption','evAcPower','evDcPower','evTestDate','evTestSource','evNotes','evElectricityPrice','evAnnualKm','evPetrolConsumption','evPetrolPrice','evTestMethod','evTester','evCellMin','evCellMax','evBatteryTemp','evFaultCodes','evReportReference'];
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

function showTab(id,btn){document.querySelectorAll('.tabpane').forEach(x=>x.classList.remove('active'));document.querySelectorAll('.tab').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-selected','false');x.tabIndex=-1});$(id).classList.add('active');const t=btn||document.querySelector('.tab[aria-controls="'+id+'"]');if(t){t.classList.add('active');t.setAttribute('aria-selected','true');t.tabIndex=0}}
function set(id,value){const el=$(id);if(el&&value!==undefined&&value!==null&&value!=='')el.value=value}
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

const PHOTO_COLORS={ZWART:['Zwart','#111827',['black','zwart','schwarz']],WIT:['Wit','#f8fafc',['white','wit','weiss','weiß','pearl']],GRIJS:['Grijs','#9ca3af',['grey','gray','grijs','grau','graphite','silver','zilver']],ZILVER:['Zilver','#c7ccd4',['silver','zilver','grey','gray']],BLAUW:['Blauw','#2563eb',['blue','blauw','blau']],ROOD:['Rood','#dc2626',['red','rood','rot']],GROEN:['Groen','#16a34a',['green','groen','grun','grün']],GEEL:['Geel','#facc15',['yellow','geel','gelb']],ORANJE:['Oranje','#f97316',['orange','oranje']],BRUIN:['Bruin','#7c4a21',['brown','bruin','braun']],BEIGE:['Beige','#e7d8b5',['beige','cream','crème']],PAARS:['Paars','#7c3aed',['purple','violet','paars','lila']],ROZE:['Roze','#ec4899',['pink','roze','rosa']],GOUD:['Goud','#d4af37',['gold','goud']]};
function photoColorInfo(){const k=String(v('color')||'').trim().toUpperCase();return PHOTO_COLORS[k]||null}
function renderPhotoColor(matched){
 const el=$('vehiclePhotoColor');if(!el)return;const raw=String(v('color')||'').trim();
 if(!raw){el.hidden=true;el.innerHTML='';return}
 const c=photoColorInfo(),name=c?c[0]:raw.charAt(0)+raw.slice(1).toLowerCase();
 el.innerHTML='<span class="pc-dot" style="background:'+(c?c[1]:'#e5e7eb')+'" aria-hidden="true"></span><span>Kleur volgens RDW: <b>'+esc(name)+'</b>. '+(matched?'De foto is gekozen op basis van deze kleur, maar kan toch afwijken.':'De foto kan een andere kleur hebben.')+'</span>';
 el.hidden=false;
}
async function updateVehiclePhoto(){
 const make=v('make').trim(), model=v('model').trim();
 if(!make||!model){clearVehiclePhoto();saveLastVehicle();return}
 const request=++vehiclePhotoRequest;
 renderPhotoColor(false);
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
  const url='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('filetype:bitmap '+query)+'&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=900&format=json&origin=*';
  const response=await fetch(url);
  if(!response.ok)throw new Error('Afbeeldingendatabase niet bereikbaar');
  const data=await response.json();
  if(request!==vehiclePhotoRequest)return;
  const pages=Object.values(data.query?.pages||{});
  const makeTokens=normalizePhotoToken(make).split(' ').filter(t=>t.length>1);
  const modelTokens=normalizePhotoToken(model).split(' ').filter(Boolean); /* ook losse tekens zoals '3' of 'Y' tellen mee: anders matcht Model 3 ook Model Y */
  const yearToken=year && Number(year)>=2000 ? year : '';
  const rejectContext=/\b(fire|training|firestation|fire station|scrap|scrapyard|wreck|wrecked|salvage|crash|accident|damaged|damage|parts|spare parts|police|ambulance|taxi|rally|race|racing|prototype|scale model|toy|model car|interior|engine|gearbox|wheel|tyre|tire|auction|for sale|abandoned|burnt|burned)\b/i;
  const candidates=pages.map(p=>{
    const info=p.imageinfo?.[0]||{};
    const titleRaw=(p.title||'').replace(/^file:/i,'');
    const title=normalizePhotoToken(titleRaw);
    const description=String(info.extmetadata?.ImageDescription?.value||'').replace(/<[^>]*>/g,' ');
    const context=titleRaw+' '+description;
    const titleTokens=title.split(' ');
    const hasMake=makeTokens.every(t=>titleTokens.includes(t));
    const hasSeq=(()=>{if(!modelTokens.length)return false;for(let i=0;i+modelTokens.length<=titleTokens.length;i++){if(modelTokens.every((t,j)=>titleTokens[i+j]===t))return true}return false})();
    const hasModel=modelTokens.some(t=>t.length<2)?hasSeq:modelTokens.every(t=>titleTokens.includes(t));
    const hasYear=!yearToken||titleTokens.includes(yearToken);
    const rejected=rejectContext.test(context);
    const ci=photoColorInfo();const ctxNorm=normalizePhotoToken(context);const colorMatch=!!(ci&&ci[2].some(w=>(' '+ctxNorm+' ').includes(' '+normalizePhotoToken(w)+' ')));
    const score=(hasMake?7:0)+(hasModel?12:0)+(hasYear?6:0)+(colorMatch?3:0);
    return {page:p,score,hasMake,hasModel,rejected,colorMatch};
  }).filter(x=>x.hasMake&&x.hasModel&&!x.rejected&&x.score>=19&&x.page.imageinfo?.[0]?.thumburl);
  candidates.sort((a,b)=>b.score-a.score);
  const chosen=candidates[0];
  if(!chosen){
    $('vehiclePhotoNote').textContent='Geen passende foto gevonden op basis van merk, type en bouwjaar. Er wordt bewust geen willekeurige auto getoond.';
    img.dataset.matchStatus='not-found';
    saveLastVehicle();
    return;
  }
  img.dataset.matchStatus='model-match';
  img.dataset.colorMatch=chosen.colorMatch?'1':'';renderPhotoColor(!!chosen.colorMatch);
  const info=chosen.page.imageinfo[0];
  const meta=info.extmetadata||{};
  const plain=(x)=>String(x?.value||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'\"').replace(/\s+/g,' ').trim();
  const author=plain(meta.Artist)||plain(meta.Credit)||'';
  const license=plain(meta.LicenseShortName)||'';
  const licenseUrl=plain(meta.LicenseUrl)||'';
  const credit=[author,license].filter(Boolean).join(' · ');
  img.dataset.sourceTitle=chosen.page.title||'';
  img.dataset.attribution=credit;
  img.src=info.thumburl;
  img.onload=()=>{
    if(request!==vehiclePhotoRequest)return;
    const creditText=credit?' Fotocredit: '+credit+'.':'';
    const licenseText=licenseUrl?' Licentie: '+licenseUrl+'.':'';
    $('vehiclePhotoNote').textContent='Voorbeeldfoto van '+[make,model].filter(Boolean).join(' ')+'. Dit is een modelindicatie, geen foto van de individuele auto.'+creditText+licenseText;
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


async function lookupDefects(){
 const plate=cleanPlate(v('plate')),sum=$('defectSummary'),list=$('defectList'),data=$('defectsData');
 if(!sum)return;
 if(!plate){sum.textContent='Vul eerst een kenteken in.';return}
 sum.textContent='Gebreken uit eerdere keuringen worden opgehaald…';list.innerHTML='';data.value='';
 try{
  const r=await fetch('https://opendata.rdw.nl/resource/a34c-vvps.json?kenteken='+encodeURIComponent(plate)+'&$limit=200');
  if(!r.ok)throw Error('HTTP '+r.status);
  const rows=await r.json();
  if(!rows.length){sum.innerHTML='<b>Geen vastgelegde gebreken</b><br>Voor dit kenteken staan geen geconstateerde gebreken in de RDW-open data.';data.value='[]';return}
  const ids=[...new Set(rows.map(x=>x.gebrek_identificatie).filter(Boolean))].filter(x=>/^[A-Za-z0-9]+$/.test(x)).slice(0,60);
  let desc={};
  if(ids.length){
   try{const q="gebrek_identificatie in("+ids.map(x=>"'"+x+"'").join(',')+")";
    const d=await fetch('https://opendata.rdw.nl/resource/hx2c-gt7k.json?$where='+encodeURIComponent(q)+'&$limit=100');
    if(d.ok)(await d.json()).forEach(x=>{desc[x.gebrek_identificatie]=x.gebrek_omschrijving||''});}catch(_){}
  }
  const recs=rows.map(x=>({date:String(x.meld_datum_door_keuringsinstantie_dt||'').slice(0,10),n:Number(x.aantal_gebreken_geconstateerd)||1,id:x.gebrek_identificatie||'',desc:desc[x.gebrek_identificatie]||'',kind:x.soort_erkenning_omschrijving||''}));
  recs.sort((a,b)=>b.date.localeCompare(a.date));
  data.value=JSON.stringify(recs);
  const total=recs.reduce((t,x)=>t+x.n,0),last=recs[0].date;
  sum.innerHTML='<b>'+total+' geconstateerd(e) gebrek(en) in '+new Set(recs.map(x=>x.date)).size+' keuring(en)</b><br>Laatste vastlegging: '+esc(last||'onbekend')+'.';
  list.innerHTML=recs.slice(0,30).map(x=>'<div class="result" style="margin-top:8px;padding:10px"><b>'+esc(x.date||'datum onbekend')+'</b>'+(x.n>1?' · '+x.n+'×':'')+'<br>'+esc(x.desc||('Gebrek '+x.id))+(x.kind?'<br><small class="hint">'+esc(x.kind)+'</small>':'')+'</div>').join('');
 }catch(e){sum.textContent='Gebreken ophalen is niet gelukt ('+e.message+'). Probeer opnieuw.'}
}

async function lookupRDW(){
 const requestId=++rdwLookupSequence;
 const plate=cleanPlate(v('plate'));
 if(!plate){$('status').textContent='Vul eerst een kenteken in.';return}
 $('plate').value=plate;
 clearVehicleEvData(plate);
 $('status').textContent='RDW-voertuiggegevens en brandstofgegevens worden opgehaald via de beveiligde VVA-koppeling…';clearVehiclePhoto();clearEnergyResults('Voertuig gewijzigd; zoek laadpunten opnieuw.');
 const clear=['importStatus','apkStatus','make','model','first','nlfirst','km','category','body','color','fuel','power','epower','battery','range','mass','catalogue','apk','co2','emission','seats','doors','cylinders','displacement','massEmpty','maxMass','towBraked','towUnbraked','length','width','height','wheelbase','euroCategory','vehicleType','regDate','grossBpmRdw','fuelCombined','fuelCity','fuelOutside','co2Weighted','emissionCode','electricPower','hybridClass','odometerJudgement','odometerYear','evDriveType','rdwBatteryNet','rdwAcCharge','rdwDcCharge','rdwEvConsumption','rdwEvSpecSource'];
 clear.forEach(id=>{const el=$(id);if(el)el.value=''});{const dd=$('defectsData');if(dd)dd.value='';const ds=$('defectSummary');if(ds)ds.textContent='Voer eerst een kentekenopvraging uit; de gebreken uit eerdere keuringen verschijnen dan hier.';const dl=$('defectList');if(dl)dl.innerHTML=''}syncMarketProfile();$('rdwsource').value='Bezig…';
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
  await updateVehiclePhoto();if(requestId!==rdwLookupSequence)return;saveLastVehicle();await lookupRecalls();lookupDefects();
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
// Laadpunten: locatie via GPS of handmatige plaats/postcode.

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
 const vehicleFields=['plate','make','model','first','km','category','body','color','fuel','power','epower','battery','range','mass','catalogue','apk','co2','emission','nlfirst','seats','doors','cylinders','displacement','massEmpty','maxMass','towBraked','towUnbraked','length','width','height','wheelbase','euroCategory','vehicleType','regDate','grossBpmRdw','fuelCombined','fuelCity','fuelOutside','co2Weighted','emissionCode','electricPower','hybridClass','odometerJudgement','odometerYear','importStatus','apkStatus','rdwsource','recallsData'];
 const fields={};vehicleFields.forEach(id=>fields[id]=v(id));
 const clean=String(v('plate')||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 const validPlate=isValidDutchHistoryPlate(clean);
 const data={...fields,fields,plate:validPlate?clean:'',make:v('make'),model:v('model'),year:(v('first')||'').slice(0,4),photo:($('vehiclePhoto')?.dataset.matchStatus==='model-match'?$('vehiclePhoto').src:''),photoSource:($('vehiclePhoto')?.dataset.sourceTitle||''),photoMatch:($('vehiclePhoto')?.dataset.matchStatus||'not-found'),savedAt:new Date().toISOString()};
 if(!data.plate)return;
 try{
  localStorage.setItem('vva_last_vehicle',JSON.stringify(data));
  if(validPlate){let cache=readStore('vva_vehicle_cache',{});cache[data.plate]=data;const keys=Object.keys(cache).sort((a,b)=>String(cache[b]?.savedAt||'').localeCompare(String(cache[a]?.savedAt||'')));for(const key of keys.slice(20))delete cache[key];localStorage.setItem('vva_vehicle_cache',JSON.stringify(cache));}
  let history=readStore('vva_plate_history',[]);
  history=history.filter(x=>isValidDutchHistoryPlate(x.plate));
  if(data.plate){
   history=history.filter(x=>String(x.plate).toUpperCase().replace(/[^A-Z0-9]/g,'')!==data.plate);
   history.unshift({plate:data.plate,make:data.make,model:data.model,year:data.year,savedAt:data.savedAt});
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
  a=a.map(x=>({plate:x.plate,make:x.make||'',model:x.model||'',year:x.year||'',savedAt:x.savedAt||''}));
  localStorage.setItem('vva_plate_history',JSON.stringify(a));
  list.innerHTML=a.map(x=>'<div class="history-item" style="display:flex;align-items:center;gap:14px;padding:14px;margin:8px 0;border:1px solid #d7e4f4;border-radius:12px;background:linear-gradient(135deg,#f8fbff,#edf5ff)">'+
   '<div style="flex:1;min-width:0"><b>'+esc([x.make,x.model,x.year].filter(Boolean).join(' ')||'Voertuig')+'</b><small>Kenteken: '+esc(x.plate)+'</small></div><div style="display:flex;flex-direction:column;gap:8px"><button type="button" class="secondary" data-history-plate="'+esc(x.plate)+'">Gegevens opnieuw tonen</button><button type="button" class="secondary" data-history-remove="'+esc(x.plate)+'" aria-label="Verwijder '+esc(x.plate)+' uit de lijst">🗑️ Verwijderen</button></div></div>').join('')+(a.length>1?'<div style="text-align:right;margin-top:6px"><button type="button" class="secondary" data-history-clear="1">Hele lijst wissen</button></div>':'');
 }catch(e){console.debug('[VVA]',e)}
}
function removeHistoryPlate(plate){
 const sel=String(plate||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(!sel)return;
 try{
  const norm=x=>String(x&&x.plate||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  localStorage.setItem('vva_plate_history',JSON.stringify(readStore('vva_plate_history',[]).filter(x=>norm(x)!==sel)));
  const cache=readStore('vva_vehicle_cache',{});if(cache&&cache[sel]){delete cache[sel];localStorage.setItem('vva_vehicle_cache',JSON.stringify(cache));}
  const last=readStore('vva_last_vehicle',null);if(last&&norm(last)===sel)localStorage.removeItem('vva_last_vehicle');
 }catch(e){console.debug('[VVA]',e)}
 renderVehicleHistory();
}
function clearHistoryAll(){
 try{['vva_plate_history','vva_vehicle_cache','vva_last_vehicle'].forEach(k=>localStorage.removeItem(k));}catch(e){console.debug('[VVA]',e)}
 renderVehicleHistory();
}
async function loadHistoryPlate(plate){
 const selected=String(plate||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(!isValidDutchHistoryPlate(selected))return;
 try{
  const history=readStore('vva_plate_history',[]);
  if(!history.some(item=>String(item.plate||'').toUpperCase().replace(/[^A-Z0-9]/g,'')===selected))return;
  $('plate').value=selected;
  clearEnergyResults('Kenteken gewijzigd; zoek laadpunten opnieuw.');
  window.scrollTo({top:0,behavior:'smooth'});
  await lookupRDW();
 }catch(e){$('status').textContent='Het bewaarde kenteken kon niet opnieuw worden opgezocht.';}
}

async function restoreLastVehicle(){
 try{
  const d=readStore('vva_last_vehicle',null);if(!d)return;
  const fields=d.fields||null;
  if(fields){Object.entries(fields).forEach(([id,value])=>{if($(id))$(id).value=value??'';});}
  else {$('plate').value=d.plate||'';$('make').value=d.make||'';$('model').value=d.model||'';}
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
 const removeBtn=event.target.closest('[data-history-remove]');
 if(removeBtn){event.preventDefault();event.stopPropagation();removeHistoryPlate(removeBtn.getAttribute('data-history-remove'));return;}
 if(event.target.closest('[data-history-clear]')){event.preventDefault();event.stopPropagation();clearHistoryAll();return;}
 const historyButton=event.target.closest('[data-history-plate]');
 if(historyButton){event.preventDefault();event.stopPropagation();loadHistoryPlate(historyButton.getAttribute('data-history-plate'));}
});
document.addEventListener('DOMContentLoaded',function(){
 const b=document.getElementById('restoreLastVehicleButton');
 if(b){b.style.minHeight='48px';b.style.touchAction='manipulation';b.style.pointerEvents='auto';}
});
function clearEnergyResults(message){
 const results=$('energyResults'),charging=$('chargingPriceSummary');
 if(results)results.innerHTML='';
 const mapBox=$('energyMap');if(mapBox){mapBox.style.display='none';mapBox.innerHTML='';}
 if(charging){charging.innerHTML='';charging.style.display='none';}
 if(message&&$('energyStatus'))$('energyStatus').textContent=message;
}
let energyPoint=null;
let energyGpsAttempted=false;
/* GPS-helper: eerst een snelle, grove meting (wifi/mobiel, max. 1 minuut oud); lukt dat niet, dan een nauwkeurige. Bij geweigerde toestemming meteen stoppen. */
function vvaGetPosition(ok,fail){
 if(!navigator.geolocation){fail({code:0});return}
 navigator.geolocation.getCurrentPosition(ok,e1=>{
  if(e1&&e1.code===1){fail(e1);return}
  navigator.geolocation.getCurrentPosition(ok,fail,{enableHighAccuracy:true,timeout:20000,maximumAge:0});
 },{enableHighAccuracy:false,timeout:8000,maximumAge:60000});
}
function vvaGpsError(err){
 if(err&&err.code===1)return 'Geen toestemming voor GPS. Op een iPhone: Instellingen → Privacy en beveiliging → Locatievoorzieningen → Safari-websites → “Tijdens gebruik”.';
 if(err&&err.code===3)return 'GPS reageerde niet op tijd. Probeer het buiten of vul een plaats of postcode in.';
 return 'GPS kon de locatie niet bepalen. Vul een plaats of postcode in.';
}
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

function updateEnergyVehicleHint(){const f=(v('fuel')||'').toLowerCase();const electric= f.includes('elektr')||f.includes('electric');$('energyVehicleHint').textContent='Herkend voertuig: '+[v('make'),v('model')].filter(Boolean).join(' ')+' · Brandstof: '+(v('fuel')||'nog niet bekend')+'. '+(electric?'Laadpunten worden getoond.':'Laadpunten worden getoond.');}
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
 vvaGetPosition(pos=>{
  energyPoint={lat:pos.coords.latitude,lon:pos.coords.longitude};
  const li=$('energyLocation');if(li)li.value='';
  st.textContent='Locatie gevonden'+(pos.coords.accuracy?' (ongeveer '+Math.round(pos.coords.accuracy)+' m nauwkeurig)':'')+'. Laadpunten worden gezocht…';
  addGoogleMapsLocationButton();
  searchEnergyNearby();
 },err=>{
  clearEnergyResults();
  st.textContent=vvaGpsError(err);
 });
}
async function searchEnergyByText(){const q0=v('energyLocation').trim();if(!q0&&energyPoint){$('energyStatus').textContent='Opnieuw zoeken rond je huidige locatie…';await searchEnergyNearby();return}clearEnergyResults('Nieuwe locatie wordt opgezocht…');const q=v('energyLocation').trim();try{localStorage.setItem('vva_energy_location',q)}catch(e){console.debug('[VVA]',e)}if(!q){$('energyStatus').textContent='Vul een plaats of postcode in.';return}const pc=q.replace(/\\s/g,'').toUpperCase();if(/^\\d/.test(pc)&&!/^\\d{4}[A-Z]{2}$/.test(pc)){$('energyStatus').textContent='Vul een Nederlandse postcode van 6 tekens in, bijvoorbeeld 4701AB (4 cijfers en 2 letters), of een plaatsnaam.';return}$('energyStatus').textContent='Locatie wordt opgezocht…';try{const url='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=nl&q='+encodeURIComponent(q);const r=await fetch(url,{headers:{'Accept':'application/json'}});if(!r.ok)throw Error('Locatiezoekdienst niet bereikbaar');const a=await r.json();if(!a.length)throw Error('Geen locatie gevonden');energyPoint={lat:Number(a[0].lat),lon:Number(a[0].lon)};$('energyStatus').textContent='Locatie gevonden: '+a[0].display_name;addGoogleMapsLocationButton();await searchEnergyNearby()}catch(e){$('energyStatus').textContent='Locatie zoeken mislukt: '+e.message;}}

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
  window.energyProviderMedians=providers.map(p=>({name:String(p.beheerder||''),perKwh:Number(p.mediaan_per_kwh)}));window.energyMedianCity=city;if(typeof energyItems!=='undefined'&&energyItems.length&&typeof renderEnergyResults==='function')setTimeout(renderEnergyResults,0);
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
  if(!w||!w.ok){let why='';try{if(w){const j=await w.clone().json();why=j&&j.error?': '+String(j.error).slice(0,200):''}}catch(_){}throw Error('niet bereikbaar'+(r?' (HTTP '+r.status+')':'')+(w?', Worker HTTP '+w.status+why:', Worker onbereikbaar'))}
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
 const isElectric=true;
 const radius=energyRadiusKm();
 $('energyStatus').textContent='Laadpunten binnen '+radius+' km worden gezocht…';
 try{
  energySourceNote='OpenStreetMap';
  const items=await getChargingStations();
  if(!items.length)throw new Error('Geen laadpunten gevonden binnen '+radius+' km in OpenStreetMap.');
  energyItems=items;energyIsElectric=isElectric;energyShown=20;energyRadiusUsed=radius;
  renderEnergyResults();
  if(isElectric&&typeof getChargingPriceSummary==='function')getChargingPriceSummary();
 }catch(e){
  $('energyStatus').innerHTML=esc('OpenStreetMap kon de lijst niet laden: '+e.message+' Je kunt de locaties wel rechtstreeks in je kaart-app bekijken.');
  $('energyResults').innerHTML=mapsSearchHtml(isElectric);
 }
}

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
function preparePhotoMarketSearch(silent){
 syncMarketProfile();
 const make=v('make'),model=v('model');
 if(!make||!model){if(silent!==true)alert('Haal eerst de voertuiggegevens op via RDW.');return}
 const year=marketYearFromRDW(v('first'));
 const terms=[make,model,year].filter(Boolean).join(' ');
 const mpTerms=encodeURIComponent(terms).replace(/%20/g,'+');
 const mpUrl='https://www.marktplaats.nl/q/'+mpTerms+'/';
 const slug=x=>String(x||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const asUrl='https://www.autoscout24.nl/lst/'+slug(make)+'/'+slug(model)+(year?'?fregfrom='+year+'&fregto='+year:'');
 const mobileUrl='https://www.mobile.de/nl/auto/search.html?vc=Car&isSearchRequest=true&ms='+encodeURIComponent(make)+'&ref=quickSearch';
 const title=s=>String(s||'').toLowerCase().replace(/(^|[\s-])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
 const auModel=/\d/.test(model)?String(model).toUpperCase():title(model);
 const auUrl='https://www.autouncle.nl/nl-nl/gebruikte-auto/'+encodeURIComponent(title(make))+'/'+encodeURIComponent(auModel)+(year?'/y-'+year:'');
 const bovagUrl='https://www.viabovag.nl/auto/merk-'+slug(make)+'/model-'+slug(model)+'/occasion';
 const awUrl='https://www.autowereld.nl/'+slug(make)+'/'+slug(model)+'/';
 const urls=[['Marktplaats',mpUrl],['AutoScout24',asUrl],['AutoUncle',auUrl],['viaBOVAG',bovagUrl],['Autowereld',awUrl],['mobile.de',mobileUrl]];
 const radius=v('marketRadius');
 if(radius==='de'||radius==='eu')urls.push(['Duitsland – mobile.de','https://www.mobile.de/nl/auto/search.html?vc=Car&isSearchRequest=true&ms='+encodeURIComponent(make)]);
 if(radius==='eu')urls.push(['België – 2dehands','https://www.2dehands.be/l/auto/?query='+mpTerms]);
 $('photoMarketSearchLinks').innerHTML=urls.map(([name,url])=>'<a class="btn secondary" href="'+url+'" target="_blank" rel="noopener">'+esc(name)+' ↗</a>').join(' ');
 $('photoMarketProfile').innerHTML='<b>Zoekopdracht gebaseerd op RDW</b><br>'+[make,model,year].filter(Boolean).map(x=>esc(String(x))).join(' · ')+'<br><small>Dezelfde combinatie van merk, type en bouwjaar wordt op de occasionwebsites gezocht (AutoUncle en Marktplaats met bouwjaar, de andere sites met merk en model).</small>';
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
  },{"make":{"name":"Kia"},"model":{"name":"Niro EV"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":68,"pack_capacity_kwh_net":64.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":94}},"range":{"rated":[{"cycle":"wltp","range_km":460}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"},{"type":"database","title":"EVKX – Kia Niro EV specificaties (netto 64,8 kWh, DC 94 kW)","url":"https://evkx.net/nl/models/kia/niro/niro_ev/specifications/"}]},{"make":{"name":"Kia"},"model":{"name":"Niro EV"},"year":2023,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":68,"pack_capacity_kwh_net":64.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":94}},"range":{"rated":[{"cycle":"wltp","range_km":460}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"},{"type":"database","title":"EVKX – Kia Niro EV specificaties (netto 64,8 kWh, DC 94 kW)","url":"https://evkx.net/nl/models/kia/niro/niro_ev/specifications/"}]},{"make":{"name":"Kia"},"model":{"name":"Niro EV"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":68,"pack_capacity_kwh_net":64.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":94}},"range":{"rated":[{"cycle":"wltp","range_km":460}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"},{"type":"database","title":"EVKX – Kia Niro EV specificaties (netto 64,8 kWh, DC 94 kW)","url":"https://evkx.net/nl/models/kia/niro/niro_ev/specifications/"}]},{"make":{"name":"Kia"},"model":{"name":"Niro EV"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":68,"pack_capacity_kwh_net":64.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":94}},"range":{"rated":[{"cycle":"wltp","range_km":460}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"},{"type":"database","title":"EVKX – Kia Niro EV specificaties (netto 64,8 kWh, DC 94 kW)","url":"https://evkx.net/nl/models/kia/niro/niro_ev/specifications/"}]},{"make":{"name":"Kia"},"model":{"name":"EV3"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"standard-range","name":"Standard Range"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":58.3},"charging":{"dc":{"max_power_kw":128}},"range":{"rated":[{"cycle":"wltp","range_km":436}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"},{"type":"article","title":"e-automarkt – Kia EV3 specificaties (DC tot 128 kW)","url":"https://www.e-automarkt.nl/nieuws/artikel/kia-ev3-prijs-en-specificaties-van-de-compacte-elektrische-gezinsauto-1787376027527"}]},{"make":{"name":"Kia"},"model":{"name":"EV3"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"long-range","name":"Long Range"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":81.4},"charging":{"dc":{"max_power_kw":128}},"range":{"rated":[{"cycle":"wltp","range_km":605}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"},{"type":"article","title":"e-automarkt – Kia EV3 specificaties (DC tot 128 kW)","url":"https://www.e-automarkt.nl/nieuws/artikel/kia-ev3-prijs-en-specificaties-van-de-compacte-elektrische-gezinsauto-1787376027527"}]},{"make":{"name":"Kia"},"model":{"name":"EV3"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"standard-range","name":"Standard Range"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":58.3},"charging":{"dc":{"max_power_kw":128}},"range":{"rated":[{"cycle":"wltp","range_km":436}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"},{"type":"article","title":"e-automarkt – Kia EV3 specificaties (DC tot 128 kW)","url":"https://www.e-automarkt.nl/nieuws/artikel/kia-ev3-prijs-en-specificaties-van-de-compacte-elektrische-gezinsauto-1787376027527"}]},{"make":{"name":"Kia"},"model":{"name":"EV3"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"long-range","name":"Long Range"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":81.4},"charging":{"dc":{"max_power_kw":128}},"range":{"rated":[{"cycle":"wltp","range_km":605}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"},{"type":"article","title":"e-automarkt – Kia EV3 specificaties (DC tot 128 kW)","url":"https://www.e-automarkt.nl/nieuws/artikel/kia-ev3-prijs-en-specificaties-van-de-compacte-elektrische-gezinsauto-1787376027527"}]},{"make":{"name":"Kia"},"model":{"name":"EV6"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"standard-range","name":"Standard Range"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":63},"range":{"rated":[{"cycle":"wltp","range_km":428}]},"powertrain":{"system_power_kw":125},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"}]},{"make":{"name":"Kia"},"model":{"name":"EV6"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"long-range-rwd","name":"Long Range RWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":84},"range":{"rated":[{"cycle":"wltp","range_km":582}]},"powertrain":{"system_power_kw":168},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"}]},{"make":{"name":"Kia"},"model":{"name":"EV6"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"long-range-awd","name":"Long Range AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":84},"range":{"rated":[{"cycle":"wltp","range_km":522}]},"powertrain":{"system_power_kw":239},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"}]},{"make":{"name":"Kia"},"model":{"name":"EV9"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"standard-range","name":"Standard Range"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":76.1},"charging":{"ac":{"max_power_kw":11}},"range":{"rated":[{"cycle":"wltp","range_km":443}]},"powertrain":{"system_power_kw":160},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"}]},{"make":{"name":"Kia"},"model":{"name":"EV9"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"long-range","name":"Long Range"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":99.8},"charging":{"ac":{"max_power_kw":11}},"range":{"rated":[{"cycle":"wltp","range_km":563}]},"powertrain":{"system_power_kw":149},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"}]},{"make":{"name":"Kia"},"model":{"name":"EV9"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"long-range-awd","name":"Long Range AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":99.8},"charging":{"ac":{"max_power_kw":11}},"range":{"rated":[{"cycle":"wltp","range_km":505}]},"powertrain":{"system_power_kw":284},"sources":[{"type":"manufacturer","title":"Kia Nederland – actieradius en batterij per model","url":"https://www.kia.com/nl/elektrisch/actieradius-elektrische-auto/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Niro"},"year":2019,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":67.5,"pack_capacity_kwh_net":64},"charging":{"dc":{"max_power_kw":77}},"range":{"rated":[{"cycle":"wltp","range_km":455}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"database","title":"EVKX – Kia e-Niro 64 kWh","url":"https://evkx.net/nl/models/kia/niro/e-niro_64_kwh/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Niro"},"year":2020,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":67.5,"pack_capacity_kwh_net":64},"charging":{"dc":{"max_power_kw":77}},"range":{"rated":[{"cycle":"wltp","range_km":455}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"database","title":"EVKX – Kia e-Niro 64 kWh","url":"https://evkx.net/nl/models/kia/niro/e-niro_64_kwh/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Niro"},"year":2021,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":67.5,"pack_capacity_kwh_net":64},"charging":{"dc":{"max_power_kw":77}},"range":{"rated":[{"cycle":"wltp","range_km":455}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"database","title":"EVKX – Kia e-Niro 64 kWh","url":"https://evkx.net/nl/models/kia/niro/e-niro_64_kwh/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Niro"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":67.5,"pack_capacity_kwh_net":64},"charging":{"dc":{"max_power_kw":77}},"range":{"rated":[{"cycle":"wltp","range_km":455}]},"powertrain":{"system_power_kw":150},"sources":[{"type":"database","title":"EVKX – Kia e-Niro 64 kWh","url":"https://evkx.net/nl/models/kia/niro/e-niro_64_kwh/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Soul"},"year":2019,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":64},"range":{"rated":[{"cycle":"wltp","range_km":452}]},"sources":[{"type":"manufacturer","title":"Kia Nederland – e-Soul specificaties","url":"https://www.kia.com/nl/modellen/e-soul/prijzen-en-specificaties/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Soul"},"year":2020,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":64},"range":{"rated":[{"cycle":"wltp","range_km":452}]},"sources":[{"type":"manufacturer","title":"Kia Nederland – e-Soul specificaties","url":"https://www.kia.com/nl/modellen/e-soul/prijzen-en-specificaties/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Soul"},"year":2021,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":64},"range":{"rated":[{"cycle":"wltp","range_km":452}]},"sources":[{"type":"manufacturer","title":"Kia Nederland – e-Soul specificaties","url":"https://www.kia.com/nl/modellen/e-soul/prijzen-en-specificaties/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Soul"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"64-kwh","name":"64 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":64},"range":{"rated":[{"cycle":"wltp","range_km":452}]},"sources":[{"type":"manufacturer","title":"Kia Nederland – e-Soul specificaties","url":"https://www.kia.com/nl/modellen/e-soul/prijzen-en-specificaties/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Soul"},"year":2019,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"39-2-kwh","name":"39,2 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":39.2},"range":{"rated":[{"cycle":"wltp","range_km":276}]},"sources":[{"type":"manufacturer","title":"Kia Nederland – e-Soul specificaties","url":"https://www.kia.com/nl/modellen/e-soul/prijzen-en-specificaties/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Soul"},"year":2020,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"39-2-kwh","name":"39,2 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":39.2},"range":{"rated":[{"cycle":"wltp","range_km":276}]},"sources":[{"type":"manufacturer","title":"Kia Nederland – e-Soul specificaties","url":"https://www.kia.com/nl/modellen/e-soul/prijzen-en-specificaties/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Soul"},"year":2021,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"39-2-kwh","name":"39,2 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":39.2},"range":{"rated":[{"cycle":"wltp","range_km":276}]},"sources":[{"type":"manufacturer","title":"Kia Nederland – e-Soul specificaties","url":"https://www.kia.com/nl/modellen/e-soul/prijzen-en-specificaties/"}]},{"make":{"name":"Kia"},"model":{"name":"e-Soul"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"39-2-kwh","name":"39,2 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":39.2},"range":{"rated":[{"cycle":"wltp","range_km":276}]},"sources":[{"type":"manufacturer","title":"Kia Nederland – e-Soul specificaties","url":"https://www.kia.com/nl/modellen/e-soul/prijzen-en-specificaties/"}]},{"make":{"name":"Opel"},"model":{"name":"Corsa-e"},"year":2020,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"50-kwh","name":"50 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":46.3},"charging":{"ac":{"max_power_kw":7},"dc":{"max_power_kw":101}},"range":{"rated":[{"cycle":"wltp","range_km":337}]},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Corsa-e"},"year":2021,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"50-kwh","name":"50 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":46.3},"charging":{"ac":{"max_power_kw":7},"dc":{"max_power_kw":101}},"range":{"rated":[{"cycle":"wltp","range_km":337}]},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Corsa-e"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"50-kwh","name":"50 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":46.3},"charging":{"ac":{"max_power_kw":7},"dc":{"max_power_kw":101}},"range":{"rated":[{"cycle":"wltp","range_km":337}]},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Corsa-e"},"year":2023,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"50-kwh","name":"50 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":46.3},"charging":{"ac":{"max_power_kw":7},"dc":{"max_power_kw":101}},"range":{"rated":[{"cycle":"wltp","range_km":337}]},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Corsa Electric"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"54-kwh","name":"54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":107}},"range":{"rated":[{"cycle":"wltp","range_km":429}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Corsa Electric"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"54-kwh","name":"54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":107}},"range":{"rated":[{"cycle":"wltp","range_km":429}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Mokka-e"},"year":2021,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"50-kwh","name":"50 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":46.3},"range":{"rated":[{"cycle":"wltp","range_km":324}]},"sources":[{"type":"database","title":"EV Database – Opel Mokka-e","url":"https://ev-database.org/nl/auto/1278/Opel-Mokka-e"}]},{"make":{"name":"Opel"},"model":{"name":"Mokka-e"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"50-kwh","name":"50 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":46.3},"range":{"rated":[{"cycle":"wltp","range_km":324}]},"sources":[{"type":"database","title":"EV Database – Opel Mokka-e","url":"https://ev-database.org/nl/auto/1278/Opel-Mokka-e"}]},{"make":{"name":"Opel"},"model":{"name":"Mokka-e"},"year":2023,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"50-kwh","name":"50 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":46.3},"range":{"rated":[{"cycle":"wltp","range_km":324}]},"sources":[{"type":"database","title":"EV Database – Opel Mokka-e","url":"https://ev-database.org/nl/auto/1278/Opel-Mokka-e"}]},{"make":{"name":"Opel"},"model":{"name":"Mokka Electric"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"54-kwh","name":"54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":50.8},"charging":{"dc":{"max_power_kw":107}},"sources":[{"type":"database","title":"EV Database – Opel Mokka Electric","url":"https://ev-database.org/nl/auto/3051/Opel-Mokka-Electric"}]},{"make":{"name":"Opel"},"model":{"name":"Mokka Electric"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"54-kwh","name":"54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":50.8},"charging":{"dc":{"max_power_kw":107}},"sources":[{"type":"database","title":"EV Database – Opel Mokka Electric","url":"https://ev-database.org/nl/auto/3051/Opel-Mokka-Electric"}]},{"make":{"name":"Opel"},"model":{"name":"Mokka Electric"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"54-kwh","name":"54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":50.8},"charging":{"dc":{"max_power_kw":107}},"sources":[{"type":"database","title":"EV Database – Opel Mokka Electric","url":"https://ev-database.org/nl/auto/3051/Opel-Mokka-Electric"}]},{"make":{"name":"Opel"},"model":{"name":"Frontera Electric"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"54-kwh","name":"54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":52.8},"charging":{"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":409}]},"powertrain":{"system_power_kw":83},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Frontera Electric"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"54-kwh","name":"54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":52.8},"charging":{"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":409}]},"powertrain":{"system_power_kw":83},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Frontera Electric"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"44-kwh","name":"44 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":43.8},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Frontera Electric"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"44-kwh","name":"44 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":43.8},"sources":[{"type":"database","title":"EV Update – Opel elektrische modellen","url":"https://www.evupdate.nl/merk/opel"}]},{"make":{"name":"Opel"},"model":{"name":"Grandland Electric"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"97-kwh","name":"97 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":96.9},"sources":[{"type":"database","title":"EV Database – Opel Grandland Electric 97 kWh","url":"https://ev-database.org/nl/auto/3364/Opel-Grandland-Electric-97-kWh"}]},{"make":{"name":"Opel"},"model":{"name":"Grandland Electric"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"97-kwh","name":"97 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":96.9},"sources":[{"type":"database","title":"EV Database – Opel Grandland Electric 97 kWh","url":"https://ev-database.org/nl/auto/3364/Opel-Grandland-Electric-97-kWh"}]},{"make":{"name":"Opel"},"model":{"name":"Astra Electric"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"58-kwh","name":"58 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":55.4},"sources":[{"type":"database","title":"EV Database – Opel Astra Electric 58 kWh","url":"https://ev-database.org/nl/auto/3450/Opel-Astra-Electric-58-kWh"}]},{"make":{"name":"Alfa Romeo"},"model":{"name":"Junior"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"elettrica-54-kwh","name":"Elettrica 54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":410}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"},{"type":"database","title":"EVKX – Jeep Avenger specificaties","url":"https://evkx.net/nl/models/jeep/avenger/avenger/specifications"}]},{"make":{"name":"Alfa Romeo"},"model":{"name":"Junior"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"elettrica-54-kwh","name":"Elettrica 54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":410}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"},{"type":"database","title":"EVKX – Jeep Avenger specificaties","url":"https://evkx.net/nl/models/jeep/avenger/avenger/specifications"}]},{"make":{"name":"Alfa Romeo"},"model":{"name":"Junior"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"elettrica-54-kwh","name":"Elettrica 54 kWh"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":410}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"},{"type":"database","title":"EVKX – Jeep Avenger specificaties","url":"https://evkx.net/nl/models/jeep/avenger/avenger/specifications"}]},{"make":{"name":"Alfa Romeo"},"model":{"name":"Junior"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"elettrica-veloce","name":"Elettrica Veloce"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":347}]},"sources":[{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"}]},{"make":{"name":"Alfa Romeo"},"model":{"name":"Junior"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"elettrica-veloce","name":"Elettrica Veloce"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":347}]},"sources":[{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"}]},{"make":{"name":"Alfa Romeo"},"model":{"name":"Junior"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"elettrica-veloce","name":"Elettrica Veloce"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":347}]},"sources":[{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"}]},{"make":{"name":"Jeep"},"model":{"name":"Avenger"},"year":2023,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"electric","name":"Electric"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":404}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"EVKX – Jeep Avenger specificaties","url":"https://evkx.net/nl/models/jeep/avenger/avenger/specifications"},{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"}]},{"make":{"name":"Jeep"},"model":{"name":"Avenger"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"electric","name":"Electric"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":404}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"EVKX – Jeep Avenger specificaties","url":"https://evkx.net/nl/models/jeep/avenger/avenger/specifications"},{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"}]},{"make":{"name":"Jeep"},"model":{"name":"Avenger"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"electric","name":"Electric"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":404}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"EVKX – Jeep Avenger specificaties","url":"https://evkx.net/nl/models/jeep/avenger/avenger/specifications"},{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"}]},{"make":{"name":"Jeep"},"model":{"name":"Avenger"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"electric","name":"Electric"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":54,"pack_capacity_kwh_net":50.8},"charging":{"ac":{"max_power_kw":11},"dc":{"max_power_kw":100}},"range":{"rated":[{"cycle":"wltp","range_km":404}]},"powertrain":{"system_power_kw":115},"sources":[{"type":"database","title":"EVKX – Jeep Avenger specificaties","url":"https://evkx.net/nl/models/jeep/avenger/avenger/specifications"},{"type":"database","title":"GreenCarsCompare – Alfa Romeo Junior en Jeep Avenger","url":"https://greencarscompare.com/global/compare/cars/alfa-romeo-junior-elettrica-54-kwh-veloce-2024-vs-alfa-romeo-junior-elettrica-54-kwh-2024-vs-jeep-avenger-electric/"}]},{"make":{"name":"Abarth"},"model":{"name":"500e"},"year":2023,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"hatchback","name":"Hatchback"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":37.8},"sources":[{"type":"database","title":"Europese Commissie – Available electric vehicle models","url":"https://alternative-fuels-observatory.ec.europa.eu/consumer-portal/available-electric-vehicle-models"}]},{"make":{"name":"Abarth"},"model":{"name":"500e"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"hatchback","name":"Hatchback"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":37.8},"sources":[{"type":"database","title":"Europese Commissie – Available electric vehicle models","url":"https://alternative-fuels-observatory.ec.europa.eu/consumer-portal/available-electric-vehicle-models"}]},{"make":{"name":"Abarth"},"model":{"name":"500e"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"hatchback","name":"Hatchback"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":37.8},"sources":[{"type":"database","title":"Europese Commissie – Available electric vehicle models","url":"https://alternative-fuels-observatory.ec.europa.eu/consumer-portal/available-electric-vehicle-models"}]},{"make":{"name":"Abarth"},"model":{"name":"600e"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"scorpionissima","name":"Scorpionissima"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":50.8},"sources":[{"type":"database","title":"Europese Commissie – Available electric vehicle models","url":"https://alternative-fuels-observatory.ec.europa.eu/consumer-portal/available-electric-vehicle-models"}]},{"make":{"name":"Abarth"},"model":{"name":"600e"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"scorpionissima","name":"Scorpionissima"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":50.8},"sources":[{"type":"database","title":"Europese Commissie – Available electric vehicle models","url":"https://alternative-fuels-observatory.ec.europa.eu/consumer-portal/available-electric-vehicle-models"}]},{"make":{"name":"Alpine"},"model":{"name":"A290"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"180-pk","name":"180 pk"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":52},"sources":[{"type":"database","title":"EV Database – bruikbare accucapaciteit","url":"https://ev-database.org/uk/cheatsheet/useable-battery-capacity-electric-car"}]},{"make":{"name":"Alpine"},"model":{"name":"A290"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"180-pk","name":"180 pk"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":52},"sources":[{"type":"database","title":"EV Database – bruikbare accucapaciteit","url":"https://ev-database.org/uk/cheatsheet/useable-battery-capacity-electric-car"}]},{"make":{"name":"Alpine"},"model":{"name":"A290"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"220-pk","name":"220 pk"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":52},"sources":[{"type":"database","title":"EV Database – bruikbare accucapaciteit","url":"https://ev-database.org/uk/cheatsheet/useable-battery-capacity-electric-car"}]},{"make":{"name":"Alpine"},"model":{"name":"A290"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"220-pk","name":"220 pk"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":52},"sources":[{"type":"database","title":"EV Database – bruikbare accucapaciteit","url":"https://ev-database.org/uk/cheatsheet/useable-battery-capacity-electric-car"}]},{"make":{"name":"Subaru"},"model":{"name":"Solterra"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"awd","name":"AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":64},"sources":[{"type":"database","title":"EV Database – bruikbare accucapaciteit","url":"https://ev-database.org/uk/cheatsheet/useable-battery-capacity-electric-car"}]},{"make":{"name":"Subaru"},"model":{"name":"Solterra"},"year":2023,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"awd","name":"AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":64},"sources":[{"type":"database","title":"EV Database – bruikbare accucapaciteit","url":"https://ev-database.org/uk/cheatsheet/useable-battery-capacity-electric-car"}]},{"make":{"name":"Subaru"},"model":{"name":"Solterra"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"awd","name":"AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":64},"sources":[{"type":"database","title":"EV Database – bruikbare accucapaciteit","url":"https://ev-database.org/uk/cheatsheet/useable-battery-capacity-electric-car"}]},{"make":{"name":"Subaru"},"model":{"name":"Solterra"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"awd","name":"AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":64},"sources":[{"type":"database","title":"EV Database – bruikbare accucapaciteit","url":"https://ev-database.org/uk/cheatsheet/useable-battery-capacity-electric-car"}]},{"make":{"name":"Volvo"},"model":{"name":"XC40"},"year":2020,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"recharge-p8-awd","name":"Recharge P8 AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":78,"pack_capacity_kwh_net":75},"charging":{"dc":{"max_power_kw":150}},"powertrain":{"system_power_kw":300},"sources":[{"type":"database","title":"EV Database – Volvo XC40 P8 AWD Recharge","url":"https://ev-database.org/nl/auto/1188/Volvo-XC40-P8-AWD-Recharge"}]},{"make":{"name":"Volvo"},"model":{"name":"XC40"},"year":2021,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"recharge-p8-awd","name":"Recharge P8 AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":78,"pack_capacity_kwh_net":75},"charging":{"dc":{"max_power_kw":150}},"powertrain":{"system_power_kw":300},"sources":[{"type":"database","title":"EV Database – Volvo XC40 P8 AWD Recharge","url":"https://ev-database.org/nl/auto/1188/Volvo-XC40-P8-AWD-Recharge"}]},{"make":{"name":"Volvo"},"model":{"name":"XC40"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"recharge-p8-awd","name":"Recharge P8 AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":78,"pack_capacity_kwh_net":75},"charging":{"dc":{"max_power_kw":150}},"powertrain":{"system_power_kw":300},"sources":[{"type":"database","title":"EV Database – Volvo XC40 P8 AWD Recharge","url":"https://ev-database.org/nl/auto/1188/Volvo-XC40-P8-AWD-Recharge"}]},{"make":{"name":"Volvo"},"model":{"name":"XC40"},"year":2023,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"recharge-twin-motor","name":"Recharge Twin Motor"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":82,"pack_capacity_kwh_net":79},"charging":{"dc":{"max_power_kw":200}},"range":{"rated":[{"cycle":"wltp","range_km":535}]},"powertrain":{"system_power_kw":300},"sources":[{"type":"database","title":"EVKX – Volvo XC40 Recharge Twin Motor","url":"https://evkx.net/nl/models/volvo/xc40/xc40_recharge_twin_motor/"}]},{"make":{"name":"Volvo"},"model":{"name":"XC40"},"year":2024,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"recharge-twin-motor","name":"Recharge Twin Motor"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":82,"pack_capacity_kwh_net":79},"charging":{"dc":{"max_power_kw":200}},"range":{"rated":[{"cycle":"wltp","range_km":535}]},"powertrain":{"system_power_kw":300},"sources":[{"type":"database","title":"EVKX – Volvo XC40 Recharge Twin Motor","url":"https://evkx.net/nl/models/volvo/xc40/xc40_recharge_twin_motor/"}]},{"make":{"name":"Volvo"},"model":{"name":"C40"},"year":2022,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"recharge-twin-motor","name":"Recharge Twin Motor"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":78,"pack_capacity_kwh_net":75},"charging":{"dc":{"max_power_kw":150}},"range":{"rated":[{"cycle":"wltp","range_km":478}]},"powertrain":{"system_power_kw":300},"sources":[{"type":"database","title":"EVKX – Volvo C40 Recharge Twin Motor","url":"https://evkx.net/nl/models/volvo/c40/c40_recharge_twin_motor/specifications/"}]},{"make":{"name":"Volvo"},"model":{"name":"C40"},"year":2023,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"recharge-twin-motor","name":"Recharge Twin Motor"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":78,"pack_capacity_kwh_net":75},"charging":{"dc":{"max_power_kw":150}},"range":{"rated":[{"cycle":"wltp","range_km":478}]},"powertrain":{"system_power_kw":300},"sources":[{"type":"database","title":"EVKX – Volvo C40 Recharge Twin Motor","url":"https://evkx.net/nl/models/volvo/c40/c40_recharge_twin_motor/specifications/"}]},{"make":{"name":"Volvo"},"model":{"name":"ES90"},"year":2025,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"twin-motor","name":"Twin Motor"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":102},"charging":{"dc":{"max_power_kw":350}},"range":{"rated":[{"cycle":"wltp","range_km":679}]},"powertrain":{"system_power_kw":335},"sources":[{"type":"database","title":"EVKX – Volvo ES90 Twin Motor","url":"https://evkx.net/nl/models/volvo/es90/es90_twin_motor/specifications/"}]},{"make":{"name":"Volvo"},"model":{"name":"ES90"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"twin-motor","name":"Twin Motor"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_net":102},"charging":{"dc":{"max_power_kw":350}},"range":{"rated":[{"cycle":"wltp","range_km":679}]},"powertrain":{"system_power_kw":335},"sources":[{"type":"database","title":"EVKX – Volvo ES90 Twin Motor","url":"https://evkx.net/nl/models/volvo/es90/es90_twin_motor/specifications/"}]},{"make":{"name":"Volvo"},"model":{"name":"EX60"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"p6","name":"P6"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":83,"pack_capacity_kwh_net":80},"charging":{"ac":{"max_power_kw":22},"dc":{"max_power_kw":320}},"range":{"rated":[{"cycle":"wltp","range_km":620}]},"powertrain":{"system_power_kw":275},"sources":[{"type":"database","title":"EV Database – Volvo EX60 P6","url":"https://ev-database.org/nl/auto/3441/Volvo-EX60-P6"},{"type":"database","title":"EV Update – Volvo EX60 onthuld: specificaties, details en prijzen","url":"https://www.evupdate.nl/elektrische-auto/artikel/volvo-ex60-onthuld-dit-zijn-de-specificaties-details-en-prijzen"}]},{"make":{"name":"Volvo"},"model":{"name":"EX60"},"year":2027,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"p6","name":"P6"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":83,"pack_capacity_kwh_net":80},"charging":{"ac":{"max_power_kw":22},"dc":{"max_power_kw":320}},"range":{"rated":[{"cycle":"wltp","range_km":620}]},"powertrain":{"system_power_kw":275},"sources":[{"type":"database","title":"EV Database – Volvo EX60 P6","url":"https://ev-database.org/nl/auto/3441/Volvo-EX60-P6"},{"type":"database","title":"EV Update – Volvo EX60 onthuld: specificaties, details en prijzen","url":"https://www.evupdate.nl/elektrische-auto/artikel/volvo-ex60-onthuld-dit-zijn-de-specificaties-details-en-prijzen"}]},{"make":{"name":"Volvo"},"model":{"name":"EX60"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"p10-awd","name":"P10 AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":95,"pack_capacity_kwh_net":91},"charging":{"ac":{"max_power_kw":22},"dc":{"max_power_kw":370}},"range":{"rated":[{"cycle":"wltp","range_km":660}]},"powertrain":{"system_power_kw":375},"sources":[{"type":"article","title":"Autovisie – Volvo EX60 (2026): 800 kilometer range","url":"https://auto.headliner.nl/item/volvo-ex60-2026-800-kilometer-range-en-behoorlijk-snel-laden-autovisie-8446"},{"type":"article","title":"EV Actueel – Volvo EX60 getest","url":"https://www.evactueel.nl/articles/volvo-ex60-getest-508-km-actieradius-en-17-minuten-laadtijd"},{"type":"database","title":"EV Update – Volvo EX60 onthuld: specificaties, details en prijzen","url":"https://www.evupdate.nl/elektrische-auto/artikel/volvo-ex60-onthuld-dit-zijn-de-specificaties-details-en-prijzen"}]},{"make":{"name":"Volvo"},"model":{"name":"EX60"},"year":2027,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"p10-awd","name":"P10 AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":95,"pack_capacity_kwh_net":91},"charging":{"ac":{"max_power_kw":22},"dc":{"max_power_kw":370}},"range":{"rated":[{"cycle":"wltp","range_km":660}]},"powertrain":{"system_power_kw":375},"sources":[{"type":"article","title":"Autovisie – Volvo EX60 (2026): 800 kilometer range","url":"https://auto.headliner.nl/item/volvo-ex60-2026-800-kilometer-range-en-behoorlijk-snel-laden-autovisie-8446"},{"type":"article","title":"EV Actueel – Volvo EX60 getest","url":"https://www.evactueel.nl/articles/volvo-ex60-getest-508-km-actieradius-en-17-minuten-laadtijd"},{"type":"database","title":"EV Update – Volvo EX60 onthuld: specificaties, details en prijzen","url":"https://www.evupdate.nl/elektrische-auto/artikel/volvo-ex60-onthuld-dit-zijn-de-specificaties-details-en-prijzen"}]},{"make":{"name":"Volvo"},"model":{"name":"EX60"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"p10-awd-cross-country","name":"P10 AWD Cross Country"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":95,"pack_capacity_kwh_net":91},"charging":{"ac":{"max_power_kw":22},"dc":{"max_power_kw":370}},"range":{"rated":[{"cycle":"wltp","range_km":640}]},"powertrain":{"system_power_kw":375},"sources":[{"type":"article","title":"Autovisie – Volvo EX60 (2026): 800 kilometer range","url":"https://auto.headliner.nl/item/volvo-ex60-2026-800-kilometer-range-en-behoorlijk-snel-laden-autovisie-8446"}]},{"make":{"name":"Volvo"},"model":{"name":"EX60"},"year":2027,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"p10-awd-cross-country","name":"P10 AWD Cross Country"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":95,"pack_capacity_kwh_net":91},"charging":{"ac":{"max_power_kw":22},"dc":{"max_power_kw":370}},"range":{"rated":[{"cycle":"wltp","range_km":640}]},"powertrain":{"system_power_kw":375},"sources":[{"type":"article","title":"Autovisie – Volvo EX60 (2026): 800 kilometer range","url":"https://auto.headliner.nl/item/volvo-ex60-2026-800-kilometer-range-en-behoorlijk-snel-laden-autovisie-8446"}]},{"make":{"name":"Volvo"},"model":{"name":"EX60"},"year":2026,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"p12-awd","name":"P12 AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":117,"pack_capacity_kwh_net":112},"charging":{"ac":{"max_power_kw":22},"dc":{"max_power_kw":370}},"range":{"rated":[{"cycle":"wltp","range_km":810}]},"powertrain":{"system_power_kw":500},"sources":[{"type":"article","title":"Autovisie – Volvo EX60 (2026): 800 kilometer range","url":"https://auto.headliner.nl/item/volvo-ex60-2026-800-kilometer-range-en-behoorlijk-snel-laden-autovisie-8446"},{"type":"database","title":"EV Update – Volvo EX60 onthuld: specificaties, details en prijzen","url":"https://www.evupdate.nl/elektrische-auto/artikel/volvo-ex60-onthuld-dit-zijn-de-specificaties-details-en-prijzen"}]},{"make":{"name":"Volvo"},"model":{"name":"EX60"},"year":2027,"trim":{"slug":"base","name":"Base"},"variant":{"slug":"p12-awd","name":"P12 AWD"},"battery":{"chemistry":"li-ion","pack_capacity_kwh_gross":117,"pack_capacity_kwh_net":112},"charging":{"ac":{"max_power_kw":22},"dc":{"max_power_kw":370}},"range":{"rated":[{"cycle":"wltp","range_km":810}]},"powertrain":{"system_power_kw":500},"sources":[{"type":"article","title":"Autovisie – Volvo EX60 (2026): 800 kilometer range","url":"https://auto.headliner.nl/item/volvo-ex60-2026-800-kilometer-range-en-behoorlijk-snel-laden-autovisie-8446"},{"type":"database","title":"EV Update – Volvo EX60 onthuld: specificaties, details en prijzen","url":"https://www.evupdate.nl/elektrische-auto/artikel/volvo-ex60-onthuld-dit-zijn-de-specificaties-details-en-prijzen"}]}
];
async function loadOpenEvDataset(){
 const cacheKey='vva_open_ev_local_v3',ttl=7*24*60*60*1000;
 try{
  const cached=readStore(cacheKey,null);
  if(cached&&cached.time&&Date.now()-cached.time<ttl&&Array.isArray(cached.records)&&cached.records.length)return [...OPEN_EV_BUILTIN,...cached.records];
 }catch(e){console.debug('[VVA]',e)}
 // Optional: plaats aanvullende OpenEV-records in ./ev-data/open-ev-data.json op GitHub Pages.
 for(const dataUrl of ['./ev-data/open-ev-data.json','./open-ev-data.json']){
 try{
  const response=await fetch(dataUrl,{cache:'no-cache'});
  if(response.ok){
   const data=await response.json();
   const records=Array.isArray(data)?data:(Array.isArray(data.records)?data.records:(Array.isArray(data.vehicles)?data.vehicles:[]));
   if(records.length){try{localStorage.setItem(cacheKey,JSON.stringify({time:Date.now(),records}));}catch(e){console.debug('[VVA]',e)}return [...OPEN_EV_BUILTIN,...records];}
  }
 }catch(e){console.debug('[VVA]',e)}
 }
 return OPEN_EV_BUILTIN.slice();
}
function evMakeKey(x){return evNorm(x).replace(/\b(motors?|automobiles?|automotive|group)\b/g,'').replace(/\s+/g,' ').trim();}
function evModelKey(x){return evNorm(x).replace(/\b(iv|electric|e tech|etech|ev|bev)\b/g,'').replace(/\s+/g,' ').trim();}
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
 const variant=(()=>{const parts=[r.variant?.name,(r.trim?.name&&!/^base$/i.test(r.trim.name))?r.trim.name:''].filter(Boolean);const seen=new Set();const u=parts.filter(p=>{const k=String(p).toLowerCase().replace(/[^a-z0-9]/g,'');if(seen.has(k))return false;seen.add(k);return true});return (u.length?u:[r.variant?.slug,r.trim?.slug].filter(Boolean)).join(' · ')})();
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
  const m=evMakeKey(make),mo=evModelKey(model);
  const candidates=rows.map(r=>{
   const brand=evMakeKey(r.make?.name||r.brand?.name||r.brand||r.make||''),md=evModelKey(r.model?.name||r.model_name||r.model||'');
   const aliases=(Array.isArray(r.aliases)?r.aliases:[]).map(evModelKey),y=Number(r.year||r.model_year||0);
   return brand===m&&(md===mo||aliases.includes(mo))&&y===year?{r}:null;
  }).filter(Boolean);
  let yearNote='';
  if(!candidates.length){
   // Geen exact bouwjaar in de lijst: gebruik hetzelfde model met het dichtstbijzijnde jaar (maximaal 3 jaar verschil), duidelijk gemarkeerd.
   const same=rows.filter(r=>evMakeKey(r.make?.name||r.brand?.name||r.brand||r.make||'')===m&&(()=>{const md=evModelKey(r.model?.name||r.model_name||r.model||'');const al=(Array.isArray(r.aliases)?r.aliases:[]).map(evModelKey);return md===mo||al.includes(mo)})());
   if(same.length){
    const years=[...new Set(same.map(r=>Number(r.year||r.model_year||0)).filter(Boolean))];
    const best=years.sort((a,b)=>Math.abs(a-year)-Math.abs(b-year)||b-a)[0];
    if(best&&Math.abs(best-year)<=3){
     same.filter(r=>Number(r.year||r.model_year||0)===best).forEach(r=>candidates.push({r}));
     yearNote='<br><b>Let op:</b> voor bouwjaar '+year+' staat er geen uitvoering in de lijst. Getoond zijn de uitvoeringen van modeljaar '+best+'. Controleer of die bij jouw auto passen.';
    }
   }
  }
  if(!current())return;
  if(!candidates.length){
   const rg=Number(String(v('range')||'').replace(',','.')),cs=Number(String(v('evConsumption')||'').replace(',','.'));
   let est='';
   if(rg>0&&cs>0){
    // WLTP-verbruik is gemeten bij het stopcontact, inclusief laadverlies (ca. 10-15%): de netto accu is daardoor kleiner.
    const kwh=Math.round(rg*cs/100*0.88);window.vvaEstKwh=kwh;
    est='<br><br><b>Schatting uit RDW-gegevens:</b> ongeveer '+kwh+' kWh bruikbare accu (WLTP-actieradius '+Math.round(rg)+' km × '+cs.toLocaleString('nl-NL',{maximumFractionDigits:1})+' kWh per 100 km, min ca. 12% laadverlies). Dit is een schatting met een marge van ongeveer 10%.<br><button type="button" class="secondary" id="vvaUseEst">Gebruik deze schatting</button>';
   }
   status.innerHTML='Geen modelgegevens gevonden voor '+escapeMarketHtml(make)+' '+escapeMarketHtml(model)+' ('+year+'). Er zijn geen technische modelwaarden ingevuld. Controleer de uitvoering of vul gegevens handmatig in.'+est;
   const eb=$('vvaUseEst');if(eb)eb.addEventListener('click',()=>{const t=$('evReferenceKwh');if(t&&!t.value){t.value=window.vvaEstKwh;const n=$('evNotes');if(n&&!/schatting/i.test(n.value))n.value=(n.value?n.value+'\n':'')+'Bruikbare accucapaciteit geschat uit RDW WLTP-actieradius en -verbruik (ca. '+window.vvaEstKwh+' kWh, marge ca. 10%).';eb.textContent='Schatting overgenomen';eb.disabled=true;}else{eb.textContent='Veld is al ingevuld';eb.disabled=true;}});
   return;}
  window.vvaEvCandidateRecords=candidates.map(x=>x.r);
  window.vvaEvCandidateContext={plate,key:plate,make,model,year,sequence};
  const options=candidates.map((x,i)=>{
   const r=x.r,w=Array.isArray(r.range?.rated)?r.range.rated.find(y=>String(y.cycle||'').toLowerCase()==='wltp'):null;
   const gross=evFirstNumber(r.battery?.pack_capacity_kwh_gross,r.battery?.capacity_gross_kwh),net=evFirstNumber(r.battery?.pack_capacity_kwh_net,r.battery?.capacity_net_kwh,r.battery?.capacity_kwh),range=evFirstNumber(w?.range_km);
   const variant=(()=>{const parts=[r.variant?.name,(r.trim?.name&&!/^base$/i.test(r.trim.name))?r.trim.name:''].filter(Boolean);const seen=new Set();const u=parts.filter(p=>{const k=String(p).toLowerCase().replace(/[^a-z0-9]/g,'');if(seen.has(k))return false;seen.add(k);return true});return (u.length?u:[r.variant?.slug,r.trim?.slug].filter(Boolean)).join(' · ')})();
   return '<option value="'+i+'">'+escapeMarketHtml([variant||'Uitvoering niet gespecificeerd',gross?gross+' kWh bruto':'',net?net+' kWh netto':'',range?range+' km WLTP':''].filter(Boolean).join(' · '))+'</option>';
  }).join('');
  status.innerHTML='<b>'+ (yearNote?'EV-modelmatch met ander bouwjaar':(candidates.length===1?'Exacte EV-modelmatch gevonden':'Meerdere mogelijke EV-uitvoeringen')) +'</b>'+yearNote+'<br>'+escapeMarketHtml(make)+' '+escapeMarketHtml(model)+' ('+year+').<br>Controleer en bevestig de juiste uitvoering. Tot de bevestiging blijven de EV-modelvelden leeg.<br><label for="vvaEvVariantChoice">Uitvoering</label><select id="vvaEvVariantChoice" style="width:100%;padding:12px;border:1px solid #b8d1ef;border-radius:10px;margin:6px 0"><option value="">Kies de juiste uitvoering…</option>'+options+'</select><button type="button" class="secondary" onclick="applyVvaEvVariant()">Bevestig uitvoering en vul EV-specificaties in</button>';
 }catch(error){if(current())status.textContent='EV-specificaties konden niet worden geladen. Er zijn geen oude waarden behouden. '+(error?.message||'Onbekende fout');}
}

function autoFillEvFromVehicle(source='RDW Open Data'){
 // Vul EV-velden automatisch, maar overschrijf nooit eerder handmatig ingevoerde waarden.
 const copyIfBlank=(target,sourceId)=>{const value=v(sourceId);if($(target)&&!v(target)&&value!=='')$(target).value=value};
 if(v('plate'))$('evPlate').value=v('plate');
 copyIfBlank('evMileage','km');copyIfBlank('evWltp','range');
 copyIfBlank('evMotorPower','epower');
 if(!$('evTestSource').value){const option=[...$('evTestSource').options].find(o=>o.value==='RDW Open Data');if(option)$('evTestSource').value='RDW Open Data';}
 const notes='Automatisch overgenomen uit '+source+'. Accucapaciteit (kWh), gemeten resterende capaciteit en SOH zijn niet betrouwbaar beschikbaar via de gebruikte openbare RDW-bronnen; vul deze uitsluitend in op basis van fabrikantdocumentatie of een batterijrapport.';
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
 if(!v('evCostConsumption')&&v('evConsumption'))$('evCostConsumption').value=v('evConsumption');
 const kwh=n('evCostConsumption'),ep=n('evElectricityPrice'),litres=n('evPetrolConsumption'),pp=n('evPetrolPrice'),annual=n('evAnnualKm');
 const missing=[];if(!(kwh>0))missing.push('EV-verbruik');if(!(ep>0))missing.push('laadprijs');if(!(litres>0))missing.push('benzineverbruik');if(!(pp>0))missing.push('benzineprijs');
 if(missing.length){$('evCostResult').innerHTML='Vul nog in (groter dan nul): <b>'+missing.join(', ')+'</b>.';return}
 const ev=kwh*ep,petrol=litres*pp,diff=petrol-ev; /* kosten per 100 km = verbruik per 100 km × prijs */
 const nl1=x=>x.toLocaleString('nl-NL',{maximumFractionDigits:3});
 let html='Elektrisch: <b>'+money(ev)+'</b> per 100 km <small>('+nl1(kwh)+' kWh/100 km × '+money(ep)+')</small><br>Benzine: <b>'+money(petrol)+'</b> per 100 km <small>('+nl1(litres)+' l/100 km × '+money(pp)+')</small><br>Verschil: '+(diff>=0?'elektrisch goedkoper met ':'elektrisch duurder met ')+ '<b>'+money(Math.abs(diff))+'</b> per 100 km';
 if(annual>0)html+='<hr>Indicatief per jaar ('+annual.toLocaleString('nl-NL')+' km):<br>Elektrisch: '+money(ev*annual/100)+'<br>Benzine: '+money(petrol*annual/100)+'<br>Verschil: <b>'+money(Math.abs(diff)*annual/100)+'</b>';
 $('evCostResult').innerHTML=html+'<br><small>Gebaseerd op uitsluitend de ingevulde prijzen en verbruiken; geen rekening gehouden met laadverlies, onderhoud, belasting of vaste kosten.</small>';
}
function clearEvCheck(){['evCostConsumption','evPlate','evMileage','evMotorPower','evGrossKwh','evReferenceKwh','evMeasuredKwh','evSoh','evWltp','evRealRange','evConsumption','evAcPower','evDcPower','evTestDate','evTestSource','evNotes','evElectricityPrice','evAnnualKm','evPetrolConsumption','evPetrolPrice','evTestMethod','evTester','evCellMin','evCellMax','evBatteryTemp','evFaultCodes','evReportReference'].forEach(id=>{if($(id))$(id).value=''});$('evResult').textContent='EV-velden gewist.';$('evCostResult').textContent='Vul verbruik, energieprijzen en eventueel jaarkilometrage in.';$('evProfessionalResult').textContent='Nog geen professionele meetgegevens verwerkt.';$('evRangeResult').textContent='Vul bruikbare capaciteit en verbruik in om een indicatie te berekenen.';}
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
function getData(){let o={};ids.forEach(k=>o[k]=v(k));
 const pl=String(o.plate||'').replace(/[^A-Za-z0-9]/g,'').toUpperCase();
 /* Zelfde kenteken = zelfde dossier bijwerken; ander kenteken = nieuw dossier (nooit een andere auto overschrijven) */
 const ex=pl?dossiers.find(x=>String(x.plate||'').replace(/[^A-Za-z0-9]/g,'').toUpperCase()===pl):null;
 o.id=ex?ex.id:'vva-'+Date.now();o.savedAt=new Date().toISOString();return o}
function saveRecord(){if(!v('plate')){alert('Vul eerst een kenteken in.');return}const d=getData(),i=dossiers.findIndex(x=>x.id===d.id);if(i<0)dossiers.push(d);else dossiers[i]=d;currentId=d.id;localStorage.setItem('vva_check_dossiers',JSON.stringify(dossiers));renderDossiers();renderLastVehicle();$('status').textContent='Dossier lokaal opgeslagen.'}
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderDossiers(){const fd=x=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(x||''));return m?m[3]+'-'+m[2]+'-'+m[1]:esc(x||'')};
 $('records').innerHTML=dossiers.length?dossiers.map((d,i)=>'<div class="dossier"><span><b>'+esc(d.plate||'Onbekend kenteken')+' – '+esc((d.make||'')+' '+(d.model||''))+'</b><br><small>'+(d.apk?'APK tot '+fd(d.apk)+' · ':'')+(d.km?(isNaN(Number(d.km))?esc(d.km):Number(d.km).toLocaleString('nl-NL'))+' km · ':'')+'opgeslagen '+new Date(d.savedAt).toLocaleString('nl-NL')+'</small></span><span><button class="secondary" onclick="loadDossier('+i+')">Open</button> <button class="secondary" onclick="deleteDossier('+i+')">Verwijder</button></span></div>').join(''):'Nog geen dossiers opgeslagen. Zoek een kenteken op en kies “Opslaan in dossier”.'}
function loadDossier(i){const d=dossiers[i];ids.forEach(k=>set(k,d[k]||''));currentId=d.id;showTab('vehicle',document.querySelector('.tab'))}
function deleteDossier(i){if(confirm('Dossier verwijderen uit deze browser?')){dossiers.splice(i,1);localStorage.setItem('vva_check_dossiers',JSON.stringify(dossiers));renderDossiers()}}
function newRecord(){if(!confirm('Nieuw leeg dossier starten?'))return;ids.forEach(k=>{if($(k)&&k!=='rdwsource')$(k).value=''});$('rdwsource').value='Nog niet opgehaald';currentId=null}
function download(name,data,type){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;a.style.display='none';document.body.appendChild(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(u)},60000)}
function exportCSV(){const rows=[ids,...dossiers.map(d=>ids.map(k=>d[k]||''))],csv='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(';')).join('\r\n');download('VVA-Check-dossiers.csv',csv,'text/csv;charset=utf-8')}
function exportJSON(){download('VVA-Check-dossiers.json',JSON.stringify(dossiers,null,2),'application/json')}
renderDossiers();
renderLastVehicle();
renderVehicleHistory();
try{const savedLocation=localStorage.getItem('vva_energy_location');if(savedLocation)$('energyLocation').value=savedLocation;}catch(e){console.debug('[VVA]',e)}
try{if(getGoogleMapsKey())$('energyStatus').textContent='Tik op “Gebruik mijn GPS-locatie” of zoek een plaats of postcode.';}catch(e){console.debug('[VVA]',e)}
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
   if(!last && !typing && !window.VVA_DEMO && !(window.VVA_EVHOLD && window.VVA_EVHOLD())) sum.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start'});
   last = sig;
  }
 }
 document.addEventListener('click', function(e){ var j = e.target && e.target.getAttribute && e.target.getAttribute('data-j'); if(j) jump(j); });
 setInterval(update, 500); update();

 // Groepen sluiten en samenvatting verversen bij elke nieuwe opvraging (kenteken, foto of dossier)
 function collapseGroups(){ Array.prototype.forEach.call(document.querySelectorAll('.vgroup'), function(d, i){ d.open = (i === 0); }); }
 ['lookupRDW'].forEach(function(n){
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
let energyItems=[],energyIsElectric=false,energyShown=20,energyRadiusUsed=2;
function energyRadiusKm(){const e=document.getElementById('energyRadius'),n=Number(e&&e.value);return n>0?n:2}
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
function wazeLink(x){return 'https://waze.com/ul?ll='+x.lat+','+x.lon+'&navigate=yes'}
function routeHtml(x){
 const g='https://www.google.com/maps/dir/?api=1&destination='+x.lat+','+x.lon+'&travelmode=driving',w=' · <a href="'+wazeLink(x)+'" target="_blank" rel="noopener">Waze</a>';
 if(isIosDevice())return '<a href="https://maps.apple.com/?daddr='+x.lat+','+x.lon+'&dirflg=d" target="_blank" rel="noopener">Route in Apple Maps</a> · <a href="'+g+'" target="_blank" rel="noopener">Google Maps</a>'+w;
 return '<a href="'+g+'" target="_blank" rel="noopener">Route in Google Maps</a>'+w;
}
function mapsSearchHtml(isElectric){
 const what='laadstations',p=energyPoint||{lat:0,lon:0};
 const g='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(what+' near '+p.lat+','+p.lon);
 let h='<div style="margin-bottom:6px;display:flex;gap:8px;flex-wrap:wrap">';
 if(isIosDevice())h+='<a class="button secondary" href="https://maps.apple.com/?q='+encodeURIComponent('laadstation')+'&sll='+p.lat+','+p.lon+'" target="_blank" rel="noopener">Bekijk alle '+what+' in Apple Maps</a>';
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

const PASS_KEY='vva_passes_v1';
function loadPasses(){try{const a=JSON.parse(localStorage.getItem(PASS_KEY)||'[]');return Array.isArray(a)?a.filter(x=>x&&x.name&&(x.mode==='paal'||Number(x.perKwh)>0)):[]}catch(e){return []}}
function savePasses(a){try{localStorage.setItem(PASS_KEY,JSON.stringify(a))}catch(e){}}
function normOp(t){return String(t||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function opMatch(a,b){a=normOp(a);b=normOp(b);if(a.length<4||b.length<4)return a===b&&!!a;return a.includes(b)||b.includes(a)}
function eur(n){return '€ '+nlNum(n,2)}
function priceOptions(x){
 const o=[];
 if(x.price&&Number(x.price.amount)>0)o.push({label:'Betalen aan de paal (tarief exploitant)',p:Number(x.price.amount),kind:'paal'});
 else{
  const m=(window.energyProviderMedians||[]).find(q=>opMatch(q.name,x.operator));
  if(m)o.push({label:m.name+' (indicatie, plaatsmediaan)',p:m.perKwh,kind:'ind'});
 }
 const base=(x.price&&Number(x.price.amount)>0)?Number(x.price.amount):((o[0]&&o[0].kind==='ind')?o[0].p:null);
 loadPasses().forEach(ps=>{
  const only=String(ps.operators||'').split(',').map(t=>t.trim()).filter(Boolean);
  if(only.length&&!only.some(t=>opMatch(x.operator,t)||opMatch(x.name,t)))return;
  let p,note='';
  if(ps.mode==='paal'){
   if(base==null)return;
   p=base+(Number(ps.opslag)||0);note=(x.price?'paalprijs':'indicatie')+((Number(ps.opslag)>0)?' + opslag':'');
  }else p=Number(ps.perKwh);
  if(!(p>0))return;
  const own=String(ps.noStartAt||'').split(',').map(t=>t.trim()).filter(Boolean).some(t=>opMatch(x.operator,t)||opMatch(x.name,t));
  o.push({label:ps.name,p:p,start:own?0:(Number(ps.start)||0),kind:'pas',note:note});
 });
 return o.sort((a,b)=>a.p-b.p);
}
function bestPrice(x){const o=priceOptions(x);return o.length?o[0].p:null}
function priceBlockHtml(x){
 const o=priceOptions(x);
 if(!o.length)return '<div class="pricebox" style="margin:8px 0;font-size:14px;color:#64748b">Geen tarief bekend. <a href="#" class="passOpen">Vul je laadpassen in</a> om een vergelijking te zien.</div>';
 const row=(q,i)=>'<div style="display:flex;justify-content:space-between;gap:8px;'+(i===0?'font-weight:800;color:#14532d;font-size:16px':'font-size:14px')+'"><span>'+(i===0?'Goedkoopst: ':(i===1?'Daarna: ':''))+esc(q.label)+(q.note?' <small style="font-weight:400">('+q.note+')</small>':'')+'</span><span>'+eur(q.p)+'/kWh'+(q.start?' + '+eur(q.start)+' start':'')+'</span></div>';
 return '<div class="pricebox" style="margin:8px 0;padding:8px 10px;border-radius:10px;background:rgba(34,211,197,.12)">'+o.slice(0,4).map(row).join('')+(o.length>4?'<small class="hint">+ '+(o.length-4)+' andere opties</small>':'')+'<small class="hint" style="display:block;margin-top:4px">Prijzen van je eigen passen zijn door jou ingevuld. Werkelijk tarief kan afwijken.</small></div>';
}
const PASS_PRESETS=[
 {k:'anwb',name:'ANWB Laadpas (gratis)',mode:'paal',opslag:0,start:0.89},
 {k:'anwb2',name:'ANWB Laadpas (abonnement € 3,99)',mode:'paal',opslag:0,start:0},
 {k:'vf',name:'Vattenfall InCharge',mode:'paal',opslag:0,start:0.35,noStartAt:'Vattenfall'},
 {k:'shell',name:'Shell Recharge (Basic)',mode:'paal',opslag:0,start:0.35},
 {k:'eneco',name:'Eneco eMobility (zonder abonnement)',mode:'paal',opslag:0,start:0.39,noStartAt:'Eneco'},
 {k:'plug',name:'Plugsurfing',mode:'paal',opslag:0,start:0},
 {k:'fastned',name:'Fastned (zonder abonnement)',mode:'vast',perKwh:0.77,opslag:0,start:0,ops:'Fastned'},
 {k:'fastnedgold',name:'Fastned Gold (€ 5,99 per maand)',mode:'vast',perKwh:0.54,opslag:0,start:0,ops:'Fastned'},
 {k:'tesla',name:'Tesla Supercharger (tarief van de paal)',mode:'paal',opslag:0,start:0,ops:'Tesla'},
 {k:'eflux',name:'E-Flux by Road',mode:'paal',opslag:0,start:0},
 {k:'own',name:'',mode:'vast',opslag:0,start:0}
];
function passEditorHtml(){
 const a=loadPasses();
 let h='<details id="passEditor" class="more" style="margin:10px 0"'+(window.passOpen?' open':'')+'><summary><b>Mijn laadpassen en prijzen</b> ('+a.length+')</summary><div style="display:grid;gap:8px;margin-top:8px">';
 h+=a.map((q,i)=>'<div class="result" style="padding:8px;display:grid;gap:4px"><b>'+esc(q.name)+'</b><span>'+(q.mode==='paal'?'Paalprijs'+(Number(q.opslag)?' + '+eur(q.opslag)+'/kWh opslag':' (geen opslag)'):eur(q.perKwh)+'/kWh vast')+(Number(q.start)?' · '+eur(q.start)+' start'+(q.noStartAt?' (niet bij '+esc(q.noStartAt)+')':''):'')+(q.operators?' · alleen bij: '+esc(q.operators):'')+'</span><button type="button" class="secondary passDel" data-i="'+i+'">Verwijderen</button></div>').join('');
 h+='<div class="result" style="padding:8px;display:grid;gap:6px"><label for="passPreset">Kies een laadpas of app</label><select id="passPreset">'+PASS_PRESETS.map(q=>'<option value="'+q.k+'">'+(q.name||'Andere pas (eigen vaste prijs per kWh)')+'</option>').join('')+'</select>'
 +'<label for="passName">Naam</label><input id="passName" maxlength="40"/>'
 +'<label for="passMode">Prijs per kWh</label><select id="passMode"><option value="paal">Tarief van de paal (+ opslag)</option><option value="vast">Vaste prijs</option></select>'
 +'<div id="passFixedWrap"><label for="passPrice">Vaste prijs per kWh (€)</label><input id="passPrice" inputmode="decimal" placeholder="0,33"/></div>'
 +'<label for="passOpslag">Opslag per kWh (€, bij tarief van de paal)</label><input id="passOpslag" inputmode="decimal" placeholder="0"/>'
 +'<label for="passStart">Startkosten per sessie (€)</label><input id="passStart" inputmode="decimal" placeholder="0"/>'
 +'<label for="passOps">Alleen bij exploitant(en), gescheiden door komma (optioneel)</label><input id="passOps" placeholder="Leeg = overal" maxlength="80"/>'
 +'<small class="hint">Voorgevulde bedragen zijn indicaties van de aanbieder-sites en kunnen veranderen. Controleer ze in de app van je pas; opslag staat standaard op 0 omdat die niet overal openbaar is.</small>'
 +'<button type="button" id="passAdd">Pas toevoegen</button></div></div></details>';
 return h;
}
function passFillPreset(){
 const k=$('passPreset').value,q=PASS_PRESETS.find(x=>x.k===k)||PASS_PRESETS[PASS_PRESETS.length-1];
 $('passName').value=q.name;$('passMode').value=q.mode;$('passOpslag').value=q.opslag?String(q.opslag).replace('.',','):'';$('passStart').value=q.start?String(q.start).replace('.',','):'';$('passOps').value=q.ops||'';$('passPrice').value=q.perKwh?String(q.perKwh).replace('.',','):'';
 $('passFixedWrap').style.display=q.mode==='vast'?'':'none';box_noStart=q.noStartAt||'';
}
let box_noStart='';
function renderPassEditor(){
 let box=$('passEditorBox');
 if(!box){const r=$('energyResults');if(!r)return;box=document.createElement('div');box.id='passEditorBox';r.parentNode.insertBefore(box,r);
  box.addEventListener('change',e=>{if(e.target&&e.target.id==='passPreset')passFillPreset();if(e.target&&e.target.id==='passMode')$('passFixedWrap').style.display=e.target.value==='vast'?'':'none'});
  box.addEventListener('toggle',e=>{if(e.target&&e.target.id==='passEditor')window.passOpen=e.target.open},true);
  box.addEventListener('click',e=>{
   const t=e.target;if(!t)return;
   if(t.id==='passAdd'){
    const num=id=>parseFloat(String($(id).value||'').replace(',','.'));
    const name=$('passName').value.trim(),mode=$('passMode').value,pr=num('passPrice'),st=num('passStart')||0,op=num('passOpslag')||0;
    if(!name||(mode==='vast'&&(!(pr>0)||pr>5))||op<0||op>2||st<0||st>10){alert('Vul een naam in, en bij een vaste prijs ook de prijs per kWh (bijv. 0,33).');return}
    const a=loadPasses();a.push({name:name,mode:mode,perKwh:mode==='vast'?pr:0,opslag:mode==='paal'?op:0,start:st,noStartAt:box_noStart,operators:$('passOps').value.trim()});savePasses(a);window.passOpen=true;renderPassEditor();if(energyItems.length)renderEnergyResults();
   }else if(t.classList&&t.classList.contains('passDel')){
    const a=loadPasses();a.splice(Number(t.dataset.i),1);savePasses(a);window.passOpen=true;renderPassEditor();if(energyItems.length)renderEnergyResults();
   }
  });
 }
 box.innerHTML=passEditorHtml();passFillPreset();
}
document.addEventListener('click',e=>{const t=e.target;if(t&&t.classList&&t.classList.contains('passOpen')){e.preventDefault();window.passOpen=true;renderPassEditor();const b=$('passEditorBox');if(b)b.scrollIntoView({behavior:'smooth',block:'center'})}});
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
 return '<div class="energy-card charging-card"><b>'+esc(x.name||'Openbaar laadpunt')+'</b>'+badge+'<div class="addr"'+(addrKnown?'':' data-k="'+key+'"')+'>'+esc(address)+'</div><div>'+esc(detail)+'</div><div><b>'+distance+'</b> · '+esc(x.source||'OpenStreetMap')+'</div>'+mem+(isElectric?priceBlockHtml(x):'')+'<div class="energy-links">'+routeHtml(x)+'</div></div>';
}
function renderEnergyResults(){
 const box=$('energyResults');if(!box)return;
 const el=energyIsElectric,minKw=el?Number(($('energyMinPower')||{}).value)||0:0,sort=($('energySort')||{}).value||'distance';
 let list=energyItems.slice(),hidden=0,hiddenAv=0;
 if(minKw)list=list.filter(x=>{if(x.maxKw==null){hidden++;return false}return x.maxKw>=minKw});
 if(el&&(($('energyFree')||{}).value==='free'))list=list.filter(x=>{if(x.total==null){hiddenAv++;return false}return x.free>0});
 if(el)renderPassEditor();
 if(el&&sort==='price')list.sort((a,b)=>{const pa=bestPrice(a),pb=bestPrice(b);if(pa==null&&pb==null)return a.distance-b.distance;if(pa==null)return 1;if(pb==null)return -1;return pa-pb||a.distance-b.distance});else if(el&&sort==='power')list.sort((a,b)=>(b.maxKw||0)-(a.maxKw||0)||a.distance-b.distance);else list.sort((a,b)=>a.distance-b.distance);
 const label='laadpunten';
 let msg=list.length+' van '+energyItems.length+' '+label+' binnen '+energyRadiusUsed+' km via '+energySourceNote+'. '+((el&&sort==='power')?'Hoogste vermogen staat bovenaan.':(el&&sort==='price')?'Goedkoopste staan bovenaan (laadpunten zonder bekend tarief onderaan).':'Dichtstbijzijnde staan bovenaan.');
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


/* Import & BPM verwijderd: eerder onthouden toegang op dit apparaat opruimen. */
try{sessionStorage.removeItem('vvaImportUnlocked');localStorage.removeItem('vvaImportUnlockedDevice')}catch(e){console.debug('[VVA]',e)}

/* Persoonlijke Volvo-accountkoppeling verwijderd. Verwijder eventueel eerder lokaal opgeslagen koppelcode. */
try { localStorage.removeItem('vvaAdminCode'); } catch (e) { /* opslag kan geblokkeerd zijn */ }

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
  box.innerHTML='🚗 Geparkeerd om <b>'+hm(t)+'</b> ('+pad(t.getDate())+'-'+pad(t.getMonth()+1)+'), '+ago(Date.now()-t.getTime())+(p.note?'<br>Notitie: <b>'+esc(p.note)+'</b>':'')+(p.acc?'<br><small>Nauwkeurigheid ongeveer '+Math.round(p.acc)+' m.</small>':'')+line+'<div style="margin-top:6px">'+walkHtml(p)+'</div>'+(u&&u>new Date()?'<div style="margin-top:6px"><button type="button" class="secondary" id="parkIcs" style="padding:6px 12px">⏰ Herinnering in agenda</button></div>':'')+'<div style="margin-top:6px"><button type="button" class="secondary" id="parkClear" style="padding:6px 12px">Wissen</button></div>';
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
 let point=null,items=[],shown=20,pLabel='',searchSeq=0;
 const typeLabel=t=>({'multi-storey':'Parkeergarage','underground':'Ondergrondse garage','surface':'Parkeerterrein','street_side':'Straatparkeren','lane':'Straatparkeren'}[t]||'Parkeerplaats');
 function feeOf(t){const f=String(t.fee||'').toLowerCase();if(f==='yes'||t.charge)return 'yes';if(f==='no')return 'no';return ''}
 function geomRings(e){
  const ok=p=>p&&p.lat!=null&&p.lon!=null;
  if(Array.isArray(e.geometry)&&e.geometry.length>1)return [e.geometry.filter(ok)];
  if(Array.isArray(e.members))return e.members.filter(m=>m.role!=='inner'&&Array.isArray(m.geometry)&&m.geometry.length>1).map(m=>m.geometry.filter(ok));
  return [];
 }
 function elCenter(e){
  if(e.lat!=null&&e.lon!=null)return {lat:+e.lat,lon:+e.lon};
  if(e.center&&e.center.lat!=null)return {lat:+e.center.lat,lon:+e.center.lon};
  const b=e.bounds;if(b&&b.minlat!=null)return {lat:(b.minlat+b.maxlat)/2,lon:(b.minlon+b.maxlon)/2};
  const pts=[].concat.apply([],geomRings(e));
  if(pts.length){const la=pts.map(p=>p.lat),lo=pts.map(p=>p.lon);return {lat:(Math.min.apply(null,la)+Math.max.apply(null,la))/2,lon:(Math.min.apply(null,lo)+Math.max.apply(null,lo))/2}}
  return null;
 }
 function mapEl(x){
  const cc=elCenter(x);if(!cc)return null;const lat=cc.lat,lon=cc.lon;
  const t=x.tags||{};
  if(/^(private|no)$/i.test(t.access||''))return null;
  if(/^(garage_boxes|carports)$/i.test(t.parking||''))return null;
  const rings=geomRings(x);let area=0;
  if(rings.length){const pts=[].concat.apply([],rings),la=pts.map(p=>p.lat),lo=pts.map(p=>p.lon);area=(Math.max.apply(null,la)-Math.min.apply(null,la))*(Math.max.apply(null,lo)-Math.min.apply(null,lo))}
  return {lat,lon,tags:t,kind:t.parking||'',fee:feeOf(t),distance:haversineKm(point,{lat,lon}),rings,area,
   name:t.name||[typeLabel(t.parking),t['addr:street']].filter(Boolean).join(' ')};
 }
 // ---- Kaarten ----
 const gKey=()=>{try{return getGoogleMapsKey()}catch(e){return ''}};
 function gPlace(x){return 'https://www.google.com/maps/search/?api=1&query='+x.lat+','+x.lon}
 function osmTile(lat,lon,z){const n=Math.pow(2,z),xf=(lon+180)/360*n,r=lat*Math.PI/180,yf=(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n;return {x:Math.floor(xf),y:Math.floor(yf),px:(xf-Math.floor(xf))*256,py:(yf-Math.floor(yf))*256,z:z}}
 function merc(lat,lon){const R=6378137;return {x:R*lon*Math.PI/180,y:R*Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))}}
 function aerialUrl(lat,lon){const m=merc(lat,lon),hf=38/Math.cos(lat*Math.PI/180);return 'https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?service=WMS&version=1.3.0&request=GetMap&layers=Actueel_orthoHR&styles=&crs=EPSG:3857&bbox='+[m.x-hf,m.y-hf,m.x+hf,m.y+hf].map(n=>n.toFixed(1)).join(',')+'&width=184&height=184&format=image/jpeg'}
 function osmSrc(lat,lon){const t=osmTile(lat,lon,17);return 'https://tile.openstreetmap.org/'+t.z+'/'+t.x+'/'+t.y+'.png'}
 /* Bronnen van het fotootje, in volgorde: 0 Street View, 1 Google-kaart, 2 luchtfoto (PDOK), 3 OpenStreetMap-kaart */
 const SRC_LABEL=['Street View','Google-kaart','Luchtfoto · Kadaster','Kaart · © OpenStreetMap'];
 function stepView(lat,lon,step){
  const key=gKey(),ll=lat+','+lon;
  if(step===0)return {src:'https://maps.googleapis.com/maps/api/streetview?size=184x184&location='+ll+'&fov=80&source=outdoor&return_error_codes=true&key='+encodeURIComponent(key),label:SRC_LABEL[0]};
  if(step===1)return {src:'https://maps.googleapis.com/maps/api/staticmap?center='+ll+'&zoom=17&size=184x184&maptype=roadmap&markers=color:red%7C'+ll+'&key='+encodeURIComponent(key),label:SRC_LABEL[1]};
  if(step===2)return {src:aerialUrl(lat,lon),label:SRC_LABEL[2],dot:{left:41,top:41}};
  const t=osmTile(lat,lon,17),clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n)),ox=clamp(t.px-46,0,164),oy=clamp(t.py-46,0,164);
  return {src:osmSrc(lat,lon),label:SRC_LABEL[3],dot:{left:t.px-ox-5,top:t.py-oy-5},pos:'-'+ox+'px -'+oy+'px'};
 }
 function thumbHtml(x){
  const step=gKey()?0:2,v=stepView(x.lat,x.lon,step);
  return '<a class="pk-thumb" href="'+gPlace(x)+'" target="_blank" rel="noopener" aria-label="Bekijk '+esc(x.name)+' in Google Maps"><img loading="lazy" alt="" width="92" height="92" data-lat="'+x.lat+'" data-lon="'+x.lon+'" data-step="'+step+'" src="'+v.src+'"/><span class="pk-dot"'+(v.dot?' style="left:'+v.dot.left+'px;top:'+v.dot.top+'px"':' hidden')+'></span><span class="pk-attr">'+esc(v.label)+'</span></a>';
 }
 function thumbFail(e){
  const img=e.target;if(!img||img.tagName!=='IMG'||!img.dataset||img.dataset.step===undefined)return;
  const box=img.parentNode,lat=+img.dataset.lat,lon=+img.dataset.lon,dot=box.querySelector('.pk-dot'),at=box.querySelector('.pk-attr');
  let step=+img.dataset.step+1;
  if(step<2&&!gKey())step=2;
  if(step>3){img.remove();box.classList.add('empty');if(dot)dot.hidden=true;if(at)at.hidden=true;return}
  const v=stepView(lat,lon,step);
  img.dataset.step=step;img.style.objectFit=v.pos?'none':'';img.style.objectPosition=v.pos||'';
  if(dot){if(v.dot){dot.style.left=v.dot.left+'px';dot.style.top=v.dot.top+'px';dot.hidden=false}else dot.hidden=true}
  if(at)at.textContent=v.label;
  img.src=v.src;
 }
 function chips(x){
  const t=x.tags,c=[];
  if(x.name.indexOf(typeLabel(x.kind))!==0)c.push('<span class="pk-chip">'+esc(typeLabel(x.kind))+'</span>');
  c.push(x.fee==='yes'?'<span class="pk-chip bad">betaald</span>':x.fee==='no'?'<span class="pk-chip ok">gratis</span>':'<span class="pk-chip warn">kosten onbekend</span>');
  if(t.capacity)c.push('<span class="pk-chip">'+esc(t.capacity)+' plaatsen</span>');
  if(/customers/i.test(t.access||''))c.push('<span class="pk-chip warn">alleen klanten</span>');
  if(/permit|residents/i.test(t.access||''))c.push('<span class="pk-chip warn">vergunning</span>');
  if(t.maxstay)c.push('<span class="pk-chip">max. '+esc(t.maxstay)+'</span>');
  return c.join('');
 }
 function card(x){
  const t=x.tags,needAddr=!t.name&&!t['addr:street'];
  const sub=[t.opening_hours?'Open: '+t.opening_hours:'',t.operator].filter(Boolean).join(' · ');
  const dist=x.distance<1?Math.round(x.distance*1000)+' m':x.distance.toFixed(2).replace('.',',')+' km';
  const g='https://www.google.com/maps/dir/?api=1&destination='+x.lat+','+x.lon+'&travelmode=driving';
  const ios=isIosDevice(),route=ios?'https://maps.apple.com/?daddr='+x.lat+','+x.lon+'&dirflg=d':g;
  return '<div class="pk">'+thumbHtml(x)+'<div class="pk-main"><div class="pk-title"><span>'+esc(x.name)+'</span><span class="pk-dist">'+dist+'</span></div>'+
   '<div class="pk-chips">'+chips(x)+'</div>'+(sub?'<div class="pk-sub">'+esc(sub)+'</div>':'')+
   (needAddr?'<div class="pk-sub pk-addr" data-lat="'+x.lat+'" data-lon="'+x.lon+'"></div>':'')+'</div>'+
   evLine(x)+'<div class="pk-actions"><a class="btn secondary" href="'+route+'" target="_blank" rel="noopener">'+(ios?'Route in Apple Maps':'Route in Google Maps')+'</a>'+(ios?'<a class="btn secondary" href="'+g+'" target="_blank" rel="noopener">Route in Google Maps</a>':'')+'<a class="btn secondary" href="'+wazeLink(x)+'" target="_blank" rel="noopener">Route in Waze</a></div></div>';
 }
 const addrCache=new Map();
 async function fillAddrs(){
  const els=Array.prototype.slice.call(document.querySelectorAll('#parkResults .pk-addr[data-lat]'));
  for(let i=0;i<els.length;i+=5){
   await Promise.all(els.slice(i,i+5).map(async el=>{
    const key=el.dataset.lat+','+el.dataset.lon;let a=addrCache.get(key);
    if(a===undefined){a=await pdokAddress(+el.dataset.lat,+el.dataset.lon);addrCache.set(key,a)}
    if(a&&el.isConnected)el.textContent='📍 '+a;
   }));
  }
 }
 function render(){
  const box=$('parkResults'),st=$('parkStatus');if(!box)return;
  const street=$('parkStreet').checked,fee=$('parkFee').value,onlyEv=$('parkEv')&&$('parkEv').checked,sort=$('parkSort')?$('parkSort').value:'distance';
  let hiddenFee=0,hiddenStreet=0,hiddenEv=0;
  let list=items.filter(x=>{if(!street&&/^(street_side|lane)$/i.test(x.kind)){hiddenStreet++;return false}return true});
  if(fee!=='all')list=list.filter(x=>{if(!x.fee){hiddenFee++;return false}return fee==='free'?x.fee==='no':x.fee==='yes'});
  if(onlyEv)list=list.filter(x=>{if(x.ev&&x.ev.points>0)return true;hiddenEv++;return false});
  if(sort==='ev')list=list.slice().sort((a,b)=>((b.ev&&b.ev.points>0)?1:0)-((a.ev&&a.ev.points>0)?1:0)||a.distance-b.distance);
  const notes=[];
  if(hiddenStreet)notes.push(hiddenStreet+(hiddenStreet===1?' straatparkeerplek':' straatparkeerplekken')+' verborgen');
  if(hiddenFee)notes.push(hiddenFee+' zonder bekende kosten verborgen');
  if(hiddenEv)notes.push(hiddenEv+' zonder laadpunt verborgen'+(evPending?' (laadpunten worden nog gecontroleerd)':''));
  if(evNote)notes.push(evNote);
  st.innerHTML='<b>'+list.length+' van '+items.length+' parkeerplekken</b> binnen '+esc($('parkRadius').selectedOptions[0].textContent)+(pLabel?' van '+esc(pLabel):'')+(notes.length?'<br><small>'+esc(notes.join(' · '))+'</small>':'');
  if(!list.length){box.innerHTML='<div class="hint">Geen resultaten. Vergroot de straal of zet de filters uit.</div>';return}
  const part=list.slice(0,shown);
  box.innerHTML=part.map(card).join('')+(list.length>part.length?'<button type="button" class="secondary" id="parkMore">Toon meer ('+(list.length-part.length)+' resterend)</button>':'');
  fillAddrs();
 }
 // ---- Laadpunten bij parkeerplekken ----
 let evPending=false,evNote='',evSeq=0;
 /* Een laadpunt hoort bij een plek als het erin ligt of hooguit EV_NEAR_M m van de rand (zonder omtrek: EV_NODE_M m van het middelpunt). Elk laadpunt telt maar bij één plek. */
 const EV_NEAR_M=20,EV_NODE_M=40,EV_DEDUP_M=60;
 const reachOf=x=>(x.rings&&x.rings.length)?EV_NEAR_M:EV_NODE_M;
 function segM(ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?(-ax*dx-ay*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(ax+t*dx,ay+t*dy)}
 function metersTo(x,c){
  const rings=x.rings;
  if(!rings||!rings.length)return haversineKm(x,c)*1000;
  const k=Math.cos(c.lat*Math.PI/180)*111320,m=110540;let best=Infinity;
  rings.forEach(r=>{
   const P=r.map(p=>[(p.lon-c.lon)*k,(p.lat-c.lat)*m]);
   const closed=P.length>3&&Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])<1;
   if(closed){let inside=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const xi=P[i][0],yi=P[i][1],xj=P[j][0],yj=P[j][1];if(((yi>0)!==(yj>0))&&(0<(xj-xi)*(0-yi)/(yj-yi)+xi))inside=!inside}if(inside){best=0;return}}
   for(let i=1;i<P.length;i++){const d=segM(P[i-1][0],P[i-1][1],P[i][0],P[i][1]);if(d<best)best=d}
  });
  return best;
 }
 function osmKwOf(t){
  let best=null;
  Object.keys(t).forEach(k=>{if(/^charging_station:output$|^socket:[a-z0-9_]+:output$/i.test(k)){const m=/([\d.,]+)\s*(kw|w)?/i.exec(String(t[k]));if(m){let n=parseFloat(m[1].replace(',','.'));if(/^w$/i.test(m[2]||'')||n>1000)n=n/1000;if(Number.isFinite(n)&&n>0&&(best==null||n>best))best=n}}});
  return best;
 }
 const kwTxt=n=>n==null?'':String(n>=10?Math.round(n):+n.toFixed(1)).replace('.',',')+' kW';
 async function fetchNdwAround(pt,radiusM){
  const rKm=Math.min(radiusM/1000+0.15,6),dLat=rKm/111,dLon=rKm/(111*Math.cos(pt.lat*Math.PI/180));
  const bbox=[pt.lon-dLon,pt.lat-dLat,pt.lon+dLon,pt.lat+dLat].map(n=>n.toFixed(6)).join(',');
  let r=null;
  try{r=await withTimeout(fetch('https://dotnl.ndw.nu/api/rest/geojson/dynamic-road-status/charge-point-data/v1/features?bbox='+encodeURIComponent(bbox)),9000)}catch(e){r=null}
  if(!r||!r.ok){
   let w=null;try{w=await withTimeout(fetch('https://vva-ai-kenteken.vangompelruud.workers.dev/ndw?bbox='+encodeURIComponent(bbox)),12000)}catch(e){w=null}
   if(!w||!w.ok){let why='';try{if(w){const j=await w.clone().json();why=j&&j.error?': '+String(j.error).slice(0,200):''}}catch(_){}throw Error('NDW niet bereikbaar'+(w?' (Worker HTTP '+w.status+why+')':''))}
   r=w;
  }
  const data=await r.json();
  return (data.features||[]).map(f=>{
   const props=f.properties||{},c=(f.geometry&&f.geometry.coordinates)||[];
   const lon=Number(c[0]),lat=Number(c[1]);if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
   const av=ndwAvail(props);
   return {lat,lon,operator:String(ndwValue(props,[/^operator$/i,/^operator_name$/i,/^provider$/i,/^cpo$/i,/party.*name/i,/^owner_name$/i])||''),
    kw:ndwDeepKw(props),free:av.free,total:av.total,updated:av.updated};
  }).filter(Boolean);
 }
 function summarize(x,cands){
  const near=(x._near||[]).map(c=>({n:c.n,src:c.src}));
  let points=0,free=0,total=0,maxKw=null,updated='';const ops=[];
  near.forEach(({n,src})=>{
   if(src==='ndw'){points+=n.total||1;if(n.total!=null){total+=n.total;free+=n.free||0;if(n.updated&&n.updated>updated)updated=n.updated}}
   else points+=n.points||1;
   if(n.kw!=null&&(maxKw==null||n.kw>maxKw))maxKw=n.kw;
   if(n.operator&&ops.indexOf(n.operator)<0)ops.push(n.operator);
  });
  const cap=Number(x.tags['capacity:charging'])||0;
  let nearest=null;
  if(!near.length){
   let best=Infinity;
   cands.forEach(c=>{const d=metersTo(x,c.n);if(d<best)best=d});
   if(best<Infinity)nearest=Math.round(best);
  }
  return {points,free,total,maxKw,updated,ops,cap,nearest};
 }
 async function enrichEv(osmCp,seq){
  const pt=point,radius=Number($('parkRadius').value)||1000;
  let ndw=[],note='';
  try{ndw=await fetchNdwAround(pt,radius)}catch(e){note='Live beschikbaarheid (NDW) kon niet worden opgehaald; alleen laadpunten uit OpenStreetMap.'}
  if(seq!==evSeq)return;
  const cands=[];
  ndw.forEach(n=>cands.push({n,src:'ndw'}));
  osmCp.forEach(o=>{if(!ndw.some(n=>haversineKm(n,o)*1000<=EV_DEDUP_M))cands.push({n:o,src:'osm'})});
  items.forEach(x=>{x._near=[]});
  cands.forEach(c=>{let best=null;items.forEach(x=>{const d=metersTo(x,c.n);if(d<=reachOf(x)&&(!best||d<best.d||(d===best.d&&x.area<best.x.area)))best={x:x,d:d}});if(best)best.x._near.push(c)});
  items.forEach(x=>{x.ev=summarize(x,cands)});
  evPending=false;
  const n=items.filter(x=>x.ev.points>0).length;
  evNote=(n?n+' met laadpunt op of direct naast de plek. ':'Geen plekken met een laadpunt op of direct naast de plek. ')+note;
  render();
 }
 function evLine(x){
  const e=x.ev;
  if(e===null||e===undefined)return evPending?'<div class="pk-ev none">⚡ Laadpunten worden gecontroleerd…</div>':'';
  if(!(e.points>0)){
   const msg=(e.cap?'Volgens OpenStreetMap '+e.cap+' laadplaats'+(e.cap===1?'':'en')+', maar zonder gegevens. ':'')+(e.nearest!=null?'Geen laadpunt bij deze plek; dichtstbijzijnde op '+e.nearest+' m.':'Geen laadpunt gevonden bij deze plek.');
   return '<div class="pk-ev none">⚡ '+esc(msg)+'</div>';
  }
  const avail=e.total>0?'<b style="color:'+(e.free>0?'#1b7a3a':'#a33')+'">'+e.free+'/'+e.total+' vrij</b>':'<b>'+e.points+' laadpunt'+(e.points===1?'':'en')+'</b> (beschikbaarheid onbekend)';
  const bits=[];
  if(e.total>0&&e.points>e.total)bits.push(e.points+' laadpunten');
  if(e.maxKw!=null)bits.push('max. '+kwTxt(e.maxKw));
  if(e.ops.length)bits.push(e.ops.slice(0,2).join(', '));
  if(e.updated&&e.total>0){const tm=energyTime(e.updated);if(tm)bits.push('live '+tm)}
  return '<div class="pk-ev">⚡ '+avail+(bits.length?' · '+esc(bits.join(' · ')):'')+'</div>';
 }
 async function search(){
  const st=$('parkStatus');if(!point){st.textContent='Kies eerst een locatie.';return}
  const around='(around:'+Number($('parkRadius').value)+','+point.lat+','+point.lon+')';
  const mySeq=++searchSeq;
  st.textContent='Parkeerplekken worden gezocht…';$('parkResults').innerHTML='';
  try{
   const d=await fetchOverpass('[out:json][timeout:25];(node'+around+'[amenity=parking];way'+around+'[amenity=parking];relation'+around+'[amenity=parking];node'+around+'[amenity=charging_station];way'+around+'[amenity=charging_station];);out geom tags;');
   if(mySeq!==searchSeq)return;
   const els=d.elements||[];
   items=els.filter(e=>(e.tags||{}).amenity!=='charging_station').map(mapEl).filter(Boolean).sort((a,b)=>a.distance-b.distance);shown=20;
   const osmCp=els.filter(e=>(e.tags||{}).amenity==='charging_station').map(e=>{const cc=elCenter(e);return !cc?null:{lat:cc.lat,lon:cc.lon,operator:(e.tags||{}).operator||(e.tags||{}).brand||'',points:Number((e.tags||{}).capacity)||1,kw:osmKwOf(e.tags||{})}}).filter(Boolean);
   if(!items.length){st.textContent='Geen parkeerplekken gevonden binnen deze straal in OpenStreetMap. Probeer een grotere straal.';return}
   items.forEach(x=>{x.ev=null});evPending=true;evNote='';
   render();
   enrichEv(osmCp,++evSeq);
  }catch(e){if(mySeq===searchSeq)st.textContent='OpenStreetMap kon de lijst niet laden: '+e.message}
 }
 function gps(){
  const st=$('parkStatus');if(!navigator.geolocation){st.textContent='GPS wordt niet ondersteund. Vul een plaats of postcode in.';return}
  st.textContent='Locatie wordt bepaald…';
  vvaGetPosition(pos=>{point={lat:pos.coords.latitude,lon:pos.coords.longitude};pLabel='jouw locatie';const pl=$('parkPlace');if(pl)pl.value='';st.textContent='Locatie gevonden'+(pos.coords.accuracy?' (ongeveer '+Math.round(pos.coords.accuracy)+' m nauwkeurig)':'')+'. Parkeerplekken worden gezocht…';search()},
   err=>{st.textContent=vvaGpsError(err)});
 }
 async function place(){
  const q=($('parkPlace').value||'').trim(),st=$('parkStatus');if(!q){if(point){search();return}st.textContent='Vul een plaats of postcode in, of tik op “Gebruik mijn GPS-locatie”.';return}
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
 if($('parkEv'))$('parkEv').addEventListener('change',()=>{if(items.length){shown=20;render()}});
 if($('parkSort'))$('parkSort').addEventListener('change',()=>{if(items.length){shown=20;render()}});
 $('parkResults').addEventListener('error',thumbFail,true);
 $('parkResults').addEventListener('click',e=>{if(e.target&&e.target.id==='parkMore'){shown+=20;render()}});
 renderSaved();setInterval(()=>{const pane=$('parking');if(pane&&pane.classList.contains('active'))renderSaved()},30000);
})();

// GPS wordt alleen gevraagd na een tik op "Gebruik mijn GPS-locatie".


/* Na een kentekenopvraag bij een elektrische auto: stop bij de keuze van de uitvoering, zodat je die direct kunt aanpassen */
(function(){
 var s=document.getElementById('evSpecLookupStatus');if(!s)return;
 var init=s.textContent,settled=true,timer=null,parked=false;
 function g(id){return document.getElementById(id)}
 function mode(){return matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}
 function electric(){var f=String((g('fuel')||{}).value||'').toLowerCase(),hy=String((g('hybridClass')||{}).value||'').toUpperCase()==='OVC-HEV';return !hy&&/elektr|electric/.test(f)}
 window.VVA_EVHOLD=function(){return parked||(!settled&&electric())};
 function toSummary(){var e=document.querySelector('.vsum');if(e&&!e.hidden)e.scrollIntoView({behavior:mode(),block:'start'})}
 function finish(){
  if(settled)return;settled=true;clearTimeout(timer);
  var sel=g('vvaEvVariantChoice');
  if(sel){parked=true;s.hidden=false;s.scrollIntoView({behavior:mode(),block:'start'});try{sel.focus({preventScroll:true})}catch(e){console.debug('[VVA]',e)}}
  else toSummary();
 }
 function check(){
  if(settled)return;
  if(s.querySelector('#vvaEvVariantChoice'))return finish();
  var t=s.textContent||'';
  if(t!==init&&!/wordt gecontroleerd|worden opnieuw bepaald/.test(t))finish();
 }
 try{new MutationObserver(check).observe(s,{childList:true,characterData:true,subtree:true})}catch(e){console.debug('[VVA]',e)}
 var orig=window.lookupRDW;
 if(typeof orig==='function')window.lookupRDW=async function(){
  settled=false;parked=false;clearTimeout(timer);
  timer=setTimeout(function(){if(!settled){settled=true;toSummary()}},15000);
  try{return await orig.apply(this,arguments)}finally{setTimeout(check,50)}
 };
})();


/* Occasionlinks voor het opgevraagde kenteken verschijnen automatisch na de RDW-opvraag */
(function(){
 var orig=window.lookupRDW;if(typeof orig!=='function')return;
 window.lookupRDW=async function(){
  try{return await orig.apply(this,arguments)}
  finally{try{if(document.getElementById('photoMarketSearchLinks'))preparePhotoMarketSearch(true)}catch(e){console.debug('[VVA]',e)}}
 };
})();

;(function(){try{var m=/[?&]kenteken=([A-Za-z0-9-]{4,8})(?:&|$)/.exec(location.search);if(!m)return;var run=function(){var i=document.getElementById('plate');if(!i||typeof lookupRDW!=='function')return;i.value=m[1].toUpperCase();if(typeof formatPlate==='function'){try{i.value=formatPlate(i.value)||i.value}catch(e){}}lookupRDW()};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(run,300)});else setTimeout(run,300)}catch(e){}})();

function showExample(){showTab('vehicle');const e=document.getElementById('vvaExample');if(e){e.classList.add('force');setTimeout(()=>e.scrollIntoView({behavior:'auto',block:'start'}),80);if(window.vvaToast)window.vvaToast('Dit is het voorbeeld met verzonnen gegevens.')}}


document.addEventListener('click',function(e){
 if(!(e.target&&e.target.id==='parkIcs'))return;
 try{
  const p=JSON.parse(localStorage.getItem('vvaParkedCar')||'null');if(!p||!p.until)return;
  const m=/^(\d{2}):(\d{2})$/.exec(p.until);if(!m)return;
  const t=new Date(p.time),u=new Date(t);u.setHours(+m[1],+m[2],0,0);if(u<t)u.setDate(u.getDate()+1);
  const f=d=>d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'T'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')+'00';
  const end=new Date(u.getTime()+5*60000);
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//VVA Check//NL','BEGIN:VEVENT','UID:park-'+u.getTime()+'@vvacheck.nl','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART:'+f(u),'DTEND:'+f(end),'SUMMARY:Parkeertijd verloopt'+(p.note?' ('+String(p.note).replace(/[\r\n,;]/g,' ')+')':''),'DESCRIPTION:Je betaalde parkeertijd loopt af. Gemaakt met vvacheck.nl','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Parkeertijd verloopt over 10 minuten','TRIGGER:-PT10M','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
  download('parkeer-herinnering.ics',ics,'text/calendar');
  if(window.vvaToast)window.vvaToast('Herinnering gemaakt. Open het bestand om hem in je agenda te zetten.');
 }catch(err){}
});
