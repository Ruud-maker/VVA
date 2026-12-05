// Cookie-toestemming: Google AdSense wordt pas geladen nadat de bezoeker akkoord geeft.
(function(){
 'use strict';
 var KEY = 'vva_ads_consent';
 var ADS = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8699350008843793';
 // Zet op true zodra het Europese toestemmingsbericht in AdSense (Privacy en berichten) is gepubliceerd.
 // Dan laadt de AdSense-code direct en toont Google zelf het toestemmingsbericht; de eigen banner is dan uit.
 var USE_GOOGLE_CMP = false;

 function get(){ try{ return localStorage.getItem(KEY); }catch(e){ return null; } }
 function set(v){ try{ localStorage.setItem(KEY, v); }catch(e){} }
 function loadAds(){
  if(document.getElementById('adsbygoogle-js')) return;
  var s = document.createElement('script');
  s.id = 'adsbygoogle-js'; s.async = true; s.crossOrigin = 'anonymous'; s.src = ADS;
  document.head.appendChild(s);
 }
 function closeBanner(){ var b = document.getElementById('consentBanner'); if(b) b.remove(); }
 function choose(v){
  set(v); closeBanner();
  if(v === 'granted') loadAds();
  else if(document.getElementById('adsbygoogle-js')) location.reload(); // al geladen: pagina herladen zonder advertenties
 }
 function showBanner(){
  if(document.getElementById('consentBanner')) return;
  var d = document.createElement('div');
  d.className = 'consent'; d.id = 'consentBanner'; d.setAttribute('role', 'dialog');
  d.setAttribute('aria-label', 'Cookie-toestemming');
  d.innerHTML = '<p>VVA Check toont advertenties via Google AdSense. Daarvoor kan Google cookies of vergelijkbare technieken gebruiken. Dat gebeurt alleen als je toestemming geeft. Zonder toestemming werkt de app gewoon.</p>' +
   '<div class="actions"><button type="button" class="secondary" data-c="denied">Weigeren</button><button type="button" class="secondary" data-c="granted">Accepteren</button></div>';
  d.addEventListener('click', function(e){ var c = e.target && e.target.getAttribute && e.target.getAttribute('data-c'); if(c) choose(c); });
  document.body.appendChild(d);
  var first = d.querySelector('button'); if(first) first.focus();
 }

 if(USE_GOOGLE_CMP){
  loadAds();
 }else{
  var c = get();
  if(c === 'granted') loadAds();
  else if(c !== 'denied') showBanner();
 }

 var link = document.getElementById('cookieSettings');
 if(link) link.addEventListener('click', function(){
  if(USE_GOOGLE_CMP){
   // Officiële functie van Google om het toestemmingsbericht opnieuw te tonen
   if(window.googlefc && googlefc.callbackQueue && googlefc.showRevocationMessage) googlefc.callbackQueue.push(googlefc.showRevocationMessage);
  }else showBanner();
 });
})();
