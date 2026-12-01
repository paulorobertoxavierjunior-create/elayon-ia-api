/* Elayon: ao tocar num link wa.me, abre a lista de aplicativos do aparelho (WhatsApp, WhatsApp Business, Telegram, e-mail...). Sem lista, cai no link normal. */
(function(){if(window.__elxShare)return;window.__elxShare=1;
window.elxShare=function(texto,urlReserva){if(navigator.share){navigator.share({text:texto}).catch(function(e){if(e&&e.name==='AbortError')return;if(urlReserva)window.open(urlReserva,'_blank')});return true}if(urlReserva)window.open(urlReserva,'_blank');return false};
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href*="wa.me/"]');if(!a||!navigator.share)return;var u;try{u=new URL(a.href)}catch(x){return}var t=u.searchParams.get('text');if(!t)return;e.preventDefault();e.stopPropagation();window.elxShare(t,a.href)},true)})();
