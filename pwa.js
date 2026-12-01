// PWA: service worker, installatieknop, update- en offline-melding.
(function(){
 'use strict';
 var toast;
 function showToast(text, actionLabel, action){
  if(!toast){ toast = document.createElement('div'); toast.className = 'pwa-toast'; toast.setAttribute('role','status'); document.body.appendChild(toast); }
  toast.textContent = '';
  var s = document.createElement('span'); s.textContent = text; toast.appendChild(s);
  if(actionLabel){ var b = document.createElement('button'); b.type = 'button'; b.textContent = actionLabel; b.addEventListener('click', action); toast.appendChild(b); }
  toast.hidden = false;
 }
 function hideToast(){ if(toast) toast.hidden = true; }

 // Service worker + updates

 var hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
 if('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')){
  window.addEventListener('load', function(){
   navigator.serviceWorker.register('sw.js').then(function(reg){
    function offerUpdate(w){
     showToast('Er is een nieuwe versie van VVA Check.', 'Vernieuwen', function(){ w.postMessage('SKIP_WAITING'); });
    }
    if(reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', function(){
     var w = reg.installing; if(!w) return;
     w.addEventListener('statechange', function(){ if(w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w); });
    });
   }).catch(function(e){ console.debug('[VVA] service worker', e); });
   // Alleen herladen bij een update, niet bij de allereerste installatie.
   var reloaded = false;
   navigator.serviceWorker.addEventListener('controllerchange', function(){ if(reloaded || !hadController) return; reloaded = true; location.reload(); });
  });
 }

 // Offline-melding (opzoekingen hebben internet nodig)
 function net(){ if(navigator.onLine === false) showToast('Je bent offline. Opgeslagen dossiers blijven beschikbaar; opzoekingen werken pas weer met internet.'); else hideToast(); }
 window.addEventListener('offline', net); window.addEventListener('online', net); net();

 // Installatieknop (Chrome/Edge/Android) en uitleg voor iPhone/iPad
 var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
 var btn = document.getElementById('installApp'), hint = document.getElementById('iosInstallHint'), deferred = null;
 if(standalone) return;
 window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); deferred = e; if(btn) btn.hidden = false; });
 if(btn) btn.addEventListener('click', function(){ if(!deferred) return; deferred.prompt(); deferred.userChoice.finally(function(){ deferred = null; btn.hidden = true; }); });
 window.addEventListener('appinstalled', function(){ if(btn) btn.hidden = true; if(hint) hint.hidden = true; });
 var ua = navigator.userAgent, ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
 if(ios && hint) hint.hidden = false;
})();
