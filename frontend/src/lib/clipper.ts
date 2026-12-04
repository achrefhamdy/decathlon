/* Decathlon clipper — a bookmarklet that runs in the user's own tab on a Decathlon product page.
   Decathlon's sites sit behind a bot challenge, so our server never scrapes them. The user's browser
   has already passed it, so the bookmarklet just reads what is on screen:
     • the schema.org Product JSON-LD (name, price, brand, colour, rating, gallery)
     • og:* meta and the large <img> elements of the gallery
   Facts + photo URLs travel in the /clip tab's URL hash (opened synchronously, so it stays tied to the click and
   works even if the page's COOP header severs window.opener). Then, when allowed (same origin or CORS-enabled
   CDN), the photo bytes are fetched inside the page and sent over postMessage as an upgrade.
   Kept as a plain-JS string so the bundler never rewrites it. */

export interface ClipImage { url: string; label: string; data?: string }
export interface ClipPayload {
  page: string; host: string; title: string; description: string; price: number | null; currency: string
  brand: string; color: string; rating: number | null; ratingCount: number | null; sku: string; images: ClipImage[]
}

const SRC = String.raw`(function(APP){
var d=document,ov=d.createElement('div');
ov.setAttribute('style','position:fixed;z-index:2147483647;right:20px;bottom:20px;padding:14px 18px;border-radius:16px;background:#0b0d10;color:#fff;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.4);display:flex;gap:10px;align-items:center;max-width:340px');
var dot=d.createElement('span'),txt=d.createElement('span');dot.setAttribute('style','flex:none;width:10px;height:10px;border-radius:50%;background:#C6FF3D;box-shadow:0 0 12px #C6FF3D');ov.appendChild(dot);ov.appendChild(txt);
var say=function(t){txt.textContent=t};
say('Caméléon · reading this page…');d.body.appendChild(ov);
var abs=function(u){try{return new URL(u,location.href).href}catch(e){return null}};
var meta=function(n){var m=d.querySelector('meta[property="'+n+'"],meta[name="'+n+'"],meta[itemprop="'+n+'"]');return m?m.getAttribute('content'):null};
var prod=null;
var walk=function(o){if(!o||prod)return;if(Array.isArray(o)){o.forEach(walk);return}if(typeof o!=='object')return;var t=o['@type'];if(t==='Product'||t==='ProductGroup'||(Array.isArray(t)&&(t.indexOf('Product')>=0))){prod=o;return}walk(o['@graph'])};
d.querySelectorAll('script[type="application/ld+json"]').forEach(function(s){try{walk(JSON.parse(s.textContent))}catch(e){}});
var pv=prod&&prod.hasVariant?[].concat(prod.hasVariant)[0]:null;
var offers=[].concat((prod&&(prod.offers||(pv&&pv.offers)))||[]);var of=offers[0]||{};if(of.offers)of=[].concat(of.offers)[0]||of;
var num=function(v){var n=parseFloat(String(v==null?'':v).replace(/\s/g,'').replace(',','.'));return isFinite(n)?n:null};
var brand=prod&&prod.brand?(prod.brand.name||prod.brand):'';
var ar=(prod&&prod.aggregateRating)||{};
var info={page:location.href,host:location.hostname,
 title:(prod&&prod.name)||meta('og:title')||d.title,
 description:(prod&&prod.description)||meta('og:description')||meta('description')||'',
 price:num(of.price!=null?of.price:(of.lowPrice!=null?of.lowPrice:meta('product:price:amount'))),
 currency:of.priceCurrency||meta('product:price:currency')||'EUR',
 brand:typeof brand==='string'?brand:'',color:(prod&&prod.color)||(pv&&pv.color)||'',
 rating:num(ar.ratingValue),ratingCount:num(ar.reviewCount||ar.ratingCount),sku:(prod&&(prod.sku||prod.productID))||'',images:[]};
var seen={},list=[];
var push=function(u,label){u=abs(u);if(!u||/^data:|\.svg(\?|$)/i.test(u))return;var k=u.split('?')[0];if(seen[k])return;seen[k]=1;list.push({url:u,label:(label||'').trim().slice(0,60)})};
var big=function(im){var s=im.getAttribute('srcset')||im.getAttribute('data-srcset');if(!s)return im.currentSrc||im.src||im.getAttribute('data-src');var best=null,bw=0;s.split(',').forEach(function(p){var a=p.trim().split(/\s+/),w=parseFloat(a[1])||1;if(w>=bw){bw=w;best=a[0]}});return best};
[].concat((prod&&prod.image)||[]).concat(pv&&pv.image?[].concat(pv.image):[]).forEach(function(im){push(typeof im==='string'?im:(im&&(im.contentUrl||im.url)))});
d.querySelectorAll('img').forEach(function(im){var r=im.getBoundingClientRect(),w=im.naturalWidth||r.width,h=im.naturalHeight||r.height;if(w<300||h<250||w/h>2.6||h/w>2.6)return;if(/logo|icon|sprite|avatar|banner|payment/i.test((im.src||'')+' '+(im.alt||'')+' '+(im.className||'')))return;push(big(im),im.alt)});
push(meta('og:image'));
list=list.slice(0,16);info.images=list.map(function(x){return{url:x.url,label:x.label}});
info.description=String(info.description).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,1500);
var w=window.open(APP+'/clip#c='+encodeURIComponent(JSON.stringify(info)),'cameleon-clip');
if(!w){say('Caméléon · allow pop-ups for this site, then click again');setTimeout(function(){ov.remove()},6000);return}
say('Caméléon · '+list.length+' photos found, sending…');
var toData=function(b){return new Promise(function(res){var r=new FileReader();r.onload=function(){res(r.result)};r.onerror=function(){res(null)};r.readAsDataURL(b)})};
var grab=function(it){var ctl=new AbortController();setTimeout(function(){ctl.abort()},12000);
 var same=new URL(it.url).origin===location.origin;
 return fetch(it.url,{credentials:same?'include':'omit',mode:'cors',signal:ctl.signal}).then(function(r){if(!r.ok)throw 0;return r.blob()}).then(function(b){if(!/^image\//.test(b.type)||b.size>8e6)throw 0;return toData(b)}).then(function(data){if(data)it.data=data;return it}).catch(function(){return it})};
var ready=false,payload=null,sent=false;
var send=function(){if(sent||!ready||!payload)return;sent=true;try{w.postMessage({type:'cameleon-clip-data',images:payload},APP)}catch(e){}say('Caméléon · sent '+payload.filter(function(x){return x.data}).length+'/'+payload.length+' photos from this tab ✓');setTimeout(function(){ov.remove()},2500)};
window.addEventListener('message',function(e){if(e.origin===APP&&e.data&&e.data.type==='cameleon-ready'){ready=true;send()}});
Promise.all(list.map(grab)).then(function(items){payload=items.filter(function(x){return x.data});if(!payload.length){say('Caméléon · opened ✓ (photos will be fetched from the CDN)');setTimeout(function(){ov.remove()},2500);sent=true;return}send()});
setTimeout(function(){if(!sent){say('Caméléon · opened ✓');setTimeout(function(){ov.remove()},2000)}},10000);
})`

/** href for the draggable bookmark — bound to this app's origin (dev :5173 or prod :8000). */
export function bookmarklet(origin = window.location.origin): string {
  return 'javascript:' + encodeURIComponent(`${SRC}(${JSON.stringify(origin)});void 0`)
}

/** Raw script, for tests (inject into a page with the app origin). */
export const clipperSource = (origin: string) => `${SRC}(${JSON.stringify(origin)})`

/** Read the payload the bookmarklet put in the URL hash (#c=…). */
export function readClipHash(hash = window.location.hash): ClipPayload | null {
  const m = hash.match(/^#c=(.+)$/)
  if (!m) return null
  try {
    const p = JSON.parse(decodeURIComponent(m[1]))
    return isClipPayload(p) ? p : null
  } catch { return null }
}

export function isClipPayload(x: unknown): x is ClipPayload {
  const p = x as ClipPayload
  return !!p && typeof p === 'object' && typeof p.title === 'string' && typeof p.page === 'string' && Array.isArray(p.images)
}
