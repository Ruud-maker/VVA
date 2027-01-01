/* VVA Check – Excel-export (.xlsx), CSV met nette kopjes en back-up terugzetten.
   Alles gebeurt in de browser; er wordt niets verstuurd. */
(function(){
'use strict';
var NAVY='0B1B3A';

/* ---------- kleine ZIP-schrijver (zonder compressie) ---------- */
var CRC=(function(){var t=[],c,n,k;for(n=0;n<256;n++){c=n;for(k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){
  var enc=new TextEncoder(),parts=[],central=[],offset=0;
  function u16(n){return[n&255,(n>>>8)&255]}function u32(n){return[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]}
  files.forEach(function(f){
    var name=enc.encode(f.name),data=enc.encode(f.data),crc=crc32(data);
    var head=[].concat(u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0x21),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0));
    parts.push(new Uint8Array(head),name,data);
    central.push({name:name,crc:crc,size:data.length,off:offset});
    offset+=head.length+name.length+data.length;
  });
  var cstart=offset,csize=0;
  central.forEach(function(c){
    var h=[].concat(u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0x21),u32(c.crc),u32(c.size),u32(c.size),u16(c.name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(c.off));
    parts.push(new Uint8Array(h),c.name);csize+=h.length+c.name.length;
  });
  parts.push(new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(central.length),u16(central.length),u32(csize),u32(cstart),u16(0))));
  return new Blob(parts,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

/* ---------- waarden herkennen ---------- */
function xe(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')}
function colName(i){var s='';i++;while(i>0){var m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
function parseNum(x){
  if(x===null||x===undefined)return null;var s=String(x).replace(/[€\s\u00a0]/g,'').replace(/(km|kwh|kw|kg|g\/km)$/i,'');
  if(!s)return null;
  if(/^-?\d{1,3}(\.\d{3})+$/.test(s))return Number(s.replace(/\./g,''));
  if(/^-?\d+$/.test(s)||/^-?\d+\.\d+$/.test(s))return Number(s);
  if(/^-?\d+,\d+$/.test(s))return Number(s.replace(',','.'));
  if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s))return Number(s.replace(/\./g,'').replace(',','.'));
  return null;
}
function parseDate(x){
  var s=String(x||'').trim(),m;
  if((m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s))||(m=/^(\d{4})(\d{2})(\d{2})$/.exec(s)))return serial(+m[1],+m[2],+m[3]);
  if((m=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s)))return serial(+m[3],+m[2],+m[1]);
  return null;
}
function serial(y,mo,d){if(mo<1||mo>12||d<1||d>31)return null;return Math.round((Date.UTC(y,mo-1,d)-Date.UTC(1899,11,30))/86400000)}

/* ---------- kopjes ---------- */
var LABELS={plate:'Kenteken',make:'Merk',model:'Model',first:'Eerste toelating',km:'Tellerstand (km)',category:'Voertuigcategorie',body:'Carrosserie',color:'Kleur',fuel:'Brandstof',power:'Vermogen (kW)',epower:'Elektrisch vermogen (kW)',battery:'Accu bruto (kWh)',range:'Actieradius WLTP (km)',mass:'Massa rijklaar (kg)',catalogue:'Catalogusprijs (€)',apk:'APK vervaldatum',apkStatus:'APK-status',co2:'CO₂ (g/km)',emission:'Emissieklasse',nlfirst:'Eerste toelating NL',seats:'Zitplaatsen',doors:'Deuren',recallsData:'Terugroepacties',rdwsource:'Bron RDW',odometerJudgement:'Tellerstandoordeel',odometerYear:'Laatste tellerregistratie (jaar)',importStatus:'Importstatus',regDate:'Laatste tenaamstelling',ownersTotal:'Eigenaren totaal',
 valuationPlate:'Waardering kenteken',valuationMileage:'Waardering km-stand',valuationConsumerPrice:'Waardering consumentenprijs (€)',dayValue:'Dagwaarde (€)',tradeValue:'Inruilwaarde (€)',valuationDate:'Waarderingsdatum',valuationSource:'Waarderingsbron',valuationNotes:'Opmerkingen waardering',
 evReferenceKwh:'Accu bruikbaar (kWh)',evSoh:'Accugezondheid SoH (%)',evWltp:'EV actieradius WLTP (km)',evConsumption:'EV verbruik (kWh/100 km)',evAcPower:'Laden AC (kW)',evDcPower:'Snelladen DC (kW)',evNotes:'EV opmerkingen',savedAt:'Opgeslagen op'};
function label(k){
  if(LABELS[k])return LABELS[k];
  try{var l=document.querySelector('label[for="'+k+'"]');if(l){var t=l.textContent.replace(/\s+/g,' ').trim();if(t)return t}}catch(e){}
  return k;
}

/* ---------- gegevens verzamelen ---------- */
function normPlate(p){return String(p||'').replace(/[^A-Za-z0-9]/g,'').toUpperCase()}
function records(){
  var list=(typeof dossiers!=='undefined'&&Array.isArray(dossiers)?dossiers:[]).slice();
  try{
    var cur=(typeof getData==='function'&&document.getElementById('plate')&&document.getElementById('plate').value)?getData():null;
    if(cur&&cur.plate){var p=normPlate(cur.plate);var i=list.findIndex(function(d){return normPlate(d.plate)===p});if(i<0)list.push(cur);else list[i]=cur}
  }catch(e){}
  return list;
}

var MAIN=[
 ['plate','Kenteken','t',13],['make','Merk','t',14],['model','Model','t',16],['first','Eerste toelating','d',15],['fuel','Brandstof','t',14],
 ['km','Tellerstand (km)','n',15],['catalogue','Catalogusprijs (€)','e',17],['apk','APK vervaldatum','d',16],['apkStatus','APK-status','t',18],
 ['battery','Accu bruto (kWh)','f',15],['evReferenceKwh','Accu bruikbaar (kWh)','f',17],['range','Actieradius WLTP (km)','n',19],['evAcPower','Laden AC (kW)','f',13],['evDcPower','Snelladen DC (kW)','f',16],
 ['mass','Massa rijklaar (kg)','n',16],['dayValue','Dagwaarde (€)','e',14],['tradeValue','Inruilwaarde (€)','e',16],['valuationDate','Waarderingsdatum','d',17],['valuationNotes','Opmerkingen','t',32],['savedAt','Opgeslagen op','dt',18]
];
var STYLE={t:4,n:5,e:7,f:8,d:6,dt:11};

function cellStr(ref,text,style){return'<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xe(text)+'</t></is></c>'}
function cellNum(ref,num,style){return'<c r="'+ref+'" s="'+style+'"><v>'+num+'</v></c>'}
function cellFor(ref,val,type){
  var raw=val===undefined||val===null?'':String(val);
  if(raw==='')return'<c r="'+ref+'" s="'+(STYLE[type]||4)+'"/>';
  if(type==='dt'){var dd=new Date(raw);if(!isNaN(dd)){var sv=(dd.getTime()-dd.getTimezoneOffset()*60000)/86400000+25569;return cellNum(ref,sv.toFixed(5),11)}return cellStr(ref,raw,4)}
  if(type==='d'){var s=parseDate(raw);return s!==null?cellNum(ref,s,6):cellStr(ref,raw,4)}
  if(type==='n'||type==='e'||type==='f'){var n=parseNum(raw);return n!==null?cellNum(ref,n,STYLE[type]):cellStr(ref,raw,4)}
  return cellStr(ref,raw.slice(0,32000),4);
}

function sheetOverview(list){
  var rows=[],cols=MAIN.length,today=new Date().toLocaleDateString('nl-NL');
  rows.push('<row r="1" ht="24" customHeight="1">'+cellStr('A1','VVA Check – dossieroverzicht',2)+'</row>');
  rows.push('<row r="2">'+cellStr('A2','Gemaakt op '+today+' met vvacheck.nl · '+list.length+' '+(list.length===1?'auto':'auto’s')+' · indicaties op basis van RDW en modelgegevens, geen garantie.',3)+'</row>');
  var h='<row r="4" ht="34" customHeight="1">';
  MAIN.forEach(function(c,i){h+=cellStr(colName(i)+'4',c[1],1)});
  h+=cellStr(colName(cols)+'4','Dagen tot APK',1)+cellStr(colName(cols+1)+'4','Verschil dag-/inruilwaarde (€)',1)+'</row>';
  rows.push(h);
  var idx={};MAIN.forEach(function(c,i){idx[c[0]]=i});
  list.forEach(function(d,r){
    var rn=5+r,x='<row r="'+rn+'">';
    MAIN.forEach(function(c,i){x+=cellFor(colName(i)+rn,d[c[0]],c[2])});
    var a=colName(idx.apk)+rn,dv=colName(idx.dayValue)+rn,tv=colName(idx.tradeValue)+rn;
    x+='<c r="'+colName(cols)+rn+'" s="10"><f>IF(ISNUMBER('+a+'),'+a+'-TODAY(),"")</f></c>';
    x+='<c r="'+colName(cols+1)+rn+'" s="7"><f>IF(AND(ISNUMBER('+dv+'),ISNUMBER('+tv+')),'+dv+'-'+tv+',"")</f></c></row>';
    rows.push(x);
  });
  var last=colName(cols+1),lastRow=Math.max(5,4+list.length);
  var widths='<cols>'+MAIN.map(function(c,i){return'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+c[3]+'" customWidth="1"/>'}).join('')
   +'<col min="'+(cols+1)+'" max="'+(cols+1)+'" width="14" customWidth="1"/><col min="'+(cols+2)+'" max="'+(cols+2)+'" width="22" customWidth="1"/></cols>';
  return'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><tabColor rgb="FF22D3C5"/><pageSetUpPr fitToPage="1"/></sheetPr>'
   +'<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="1" ySplit="4" topLeftCell="B5" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'
   +'<sheetFormatPr defaultRowHeight="18"/>'+widths+'<sheetData>'+rows.join('')+'</sheetData>'
   +'<autoFilter ref="A4:'+last+lastRow+'"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
}

function sheetAll(list){
  var keys=(typeof ids!=='undefined'?ids:Object.keys(list[0]||{})).filter(function(k){
    return list.some(function(d){return d[k]!==undefined&&d[k]!==null&&String(d[k])!==''});
  });
  var rows=[],h='<row r="1" ht="30" customHeight="1">'+cellStr('A1','Gegeven',1);
  list.forEach(function(d,i){h+=cellStr(colName(i+1)+'1',d.plate||('Auto '+(i+1)),1)});
  rows.push(h+'</row>');
  keys.forEach(function(k,r){
    var rn=2+r,x='<row r="'+rn+'">'+cellStr('A'+rn,label(k),9);
    list.forEach(function(d,i){
      var raw=d[k],ref=colName(i+1)+rn,t='t';
      if(raw===undefined||raw===null||raw==='')x+='<c r="'+ref+'" s="4"/>';
      else{var s=String(raw);
        if(/^\d{4}-\d{2}-\d{2}$/.test(s)){x+=cellFor(ref,s,'d')}
        else{var n=/^[\d.,\s€-]+$/.test(s)?parseNum(s):null;x+=(n!==null&&!/^0\d/.test(s))?cellNum(ref,n,12):cellStr(ref,s.slice(0,32000),4)}}
    });
    rows.push(x+'</row>');
  });
  var widths='<cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="'+(list.length+1)+'" width="22" customWidth="1"/></cols>';
  return'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><tabColor rgb="FF0B1B3A"/></sheetPr>'
   +'<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'
   +'<sheetFormatPr defaultRowHeight="18"/>'+widths+'<sheetData>'+rows.join('')+'</sheetData><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/></worksheet>';
}

var STYLES='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
 +'<numFmts count="4"><numFmt numFmtId="164" formatCode="dd\\-mm\\-yyyy"/><numFmt numFmtId="165" formatCode="&quot;€ &quot;#,##0"/><numFmt numFmtId="166" formatCode="#,##0.0"/><numFmt numFmtId="167" formatCode="dd\\-mm\\-yyyy\\ hh:mm"/></numFmts>'
 +'<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF'+NAVY+'"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF5B6475"/><name val="Calibri"/></font></fonts>'
 +'<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF'+NAVY+'"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6FAF8"/></patternFill></fill></fills>'
 +'<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD5DBE5"/></left><right style="thin"><color rgb="FFD5DBE5"/></right><top style="thin"><color rgb="FFD5DBE5"/></top><bottom style="thin"><color rgb="FFD5DBE5"/></bottom><diagonal/></border></borders>'
 +'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
 +'<cellXfs count="13">'
 +'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'                                                                                                            /*0*/
 +'<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'  /*1 kop*/
 +'<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'                                                                                               /*2 titel*/
 +'<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>'                                                                                               /*3 notitie*/
 +'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>'                              /*4 tekst*/
 +'<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>'                    /*5 geheel*/
 +'<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>' /*6 datum*/
 +'<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>'                    /*7 euro*/
 +'<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>'                    /*8 decimaal*/
 +'<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>'   /*9 label*/
 +'<xf numFmtId="1" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>'         /*10 formule dagen*/
 +'<xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>' /*11 datumtijd*/
 +'<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>'                    /*12 getal 2 dec*/
 +'</cellXfs></styleSheet>';

function buildXlsx(list){
  var files=[
   {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'},
   {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
   {name:'xl/workbook.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Overzicht" sheetId="1" r:id="rId1"/><sheet name="Alle gegevens" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Overzicht!$A$4:$'+colName(MAIN.length+1)+'$'+Math.max(5,4+list.length)+'</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'},
   {name:'xl/_rels/workbook.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
   {name:'xl/styles.xml',data:STYLES},
   {name:'xl/worksheets/sheet1.xml',data:sheetOverview(list)},
   {name:'xl/worksheets/sheet2.xml',data:sheetAll(list)}
  ];
  return zip(files);
}

function today(){return new Date().toISOString().slice(0,10)}
function msg(t){
  var s=document.getElementById('dossierMsg');if(s)s.textContent=t;
  var b=document.getElementById('vvaToast');
  if(!b){b=document.createElement('div');b.id='vvaToast';b.setAttribute('role','status');b.setAttribute('aria-live','polite');
    b.style.cssText='position:fixed;left:50%;bottom:92px;transform:translateX(-50%);max-width:88vw;background:#0B1B3A;color:#fff;padding:12px 16px;border-radius:12px;font-size:15px;z-index:99999;box-shadow:0 6px 24px rgba(0,0,0,.3);display:none;text-align:center';
    document.body.appendChild(b)}
  b.textContent=t;b.style.display='block';clearTimeout(b._t);b._t=setTimeout(function(){b.style.display='none'},5000);
}
window.vvaToast=msg;
function saveBlob(blob,name){
  var u=URL.createObjectURL(blob),l=document.createElement('a');
  l.href=u;l.download=name;l.rel='noopener';l.style.display='none';document.body.appendChild(l);l.click();
  setTimeout(function(){l.remove();URL.revokeObjectURL(u)},60000);
}

window.exportXLSX=function(){
  var list=records();
  if(!list.length){msg('Zoek eerst een kenteken op of sla een dossier op. Dan is er iets om te exporteren.');return}
  saveBlob(buildXlsx(list),'VVA-Check-dossiers-'+today()+'.xlsx');
  msg('Excel-bestand gemaakt met '+list.length+' '+(list.length===1?'auto':'auto’s')+'.');
};

window.exportCSV=function(){
  var list=records();
  if(!list.length){msg('Zoek eerst een kenteken op of sla een dossier op. Dan is er iets om te exporteren.');return}
  var keys=(typeof ids!=='undefined'?ids:Object.keys(list[0])).filter(function(k){return list.some(function(d){return d[k]!==undefined&&String(d[k])!==''})});
  var q=function(x){return'"'+String(x===undefined||x===null?'':x).replace(/"/g,'""')+'"'};
  var csv='\ufeffsep=;\r\n'+[keys.map(function(k){return q(label(k))}).join(';')].concat(list.map(function(d){return keys.map(function(k){return q(d[k])}).join(';')})).join('\r\n');
  download('VVA-Check-dossiers-'+today()+'.csv',csv,'text/csv;charset=utf-8');
};

window.exportJSON=function(){
  var list=records();
  if(!list.length){msg('Er is nog niets om te bewaren.');return}
  download('VVA-Check-back-up-'+today()+'.json',JSON.stringify(list,null,2),'application/json');
};

window.importJSON=function(input){
  var f=input&&input.files&&input.files[0];if(!f)return;
  var r=new FileReader();
  r.onload=function(){
    try{
      var arr=JSON.parse(r.result);if(!Array.isArray(arr))throw 0;var add=0,upd=0;
      arr.forEach(function(d){
        if(!d||typeof d!=='object'||!d.plate)return;
        var o={};(typeof ids!=='undefined'?ids:Object.keys(d)).forEach(function(k){if(d[k]!==undefined)o[k]=String(d[k]).slice(0,20000)});
        o.id=String(d.id||('vva-'+Date.now()+'-'+add)).slice(0,60);o.savedAt=d.savedAt||new Date().toISOString();
        var i=dossiers.findIndex(function(x){return normPlate(x.plate)===normPlate(o.plate)});
        if(i<0){dossiers.push(o);add++}else{dossiers[i]=o;upd++}
      });
      localStorage.setItem('vva_check_dossiers',JSON.stringify(dossiers));
      if(typeof renderDossiers==='function')renderDossiers();
      msg('Back-up teruggezet: '+add+' nieuw, '+upd+' bijgewerkt.');
    }catch(e){msg('Dit bestand is geen geldige VVA Check-back-up.')}
    input.value='';
  };
  r.readAsText(f);
};

/* test-hulp */
window.__vvaBuildXlsx=buildXlsx;
})();
