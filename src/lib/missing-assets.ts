/**
 * Built files under /assets/ have a new name whenever their content changes, so browsers may keep them for a year.
 * While a new version goes live, one can be asked for a moment before it exists. That "not found" answer must never be
 * kept: on 25 December 2026 a browser kept one for the stylesheet and every page came up without its design.
 */
export const ASSET_PATH = "/assets/";

/** Stops browsers and the CDN from keeping an error for a built file. A Function's own header wins on Vercel. */
export function neverKeepMissingAsset(request: Request, response: Response): Response {
  if (response.status < 400 || !new URL(request.url).pathname.startsWith(ASSET_PATH))
    return response;
  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/** How many times this tab has reloaded to repair itself. Cleared by a page that loads well, so it can never loop. */
export const ASSET_RETRY_KEY = "puntr:asset-retry";
const MAX_RELOADS = 3;
/** Going live takes seconds, so a file that is still missing is tried again this many times, 2 seconds apart. */
const ASSET_RETRIES = 4;

/**
 * Repairs a browser that already kept a bad copy. React puts file links ahead of every script in <head>, so some
 * failures happen before this can hear them, and a browser can report a missing stylesheet as an empty one. So once the
 * page is read (not fully loaded: one slow picture would hold that up) it looks for failed scripts and empty
 * stylesheets. If there are any, it checks every built file the page names, fetches the bad ones past the browser's
 * saved copy, and reloads. A failure later in the visit is repaired without a reload, because the member may be typing.
 * Some networks keep a bad answer themselves and hand it back whatever the browser asks. A new address gets past them,
 * so a stylesheet that still fails is loaded from one, in place and without a reload (`null` from `swap`).
 */
export const ASSET_RECOVERY_SCRIPT = `(function(){try{var s=sessionStorage,k="${ASSET_RETRY_KEY}",b=location.origin+"${ASSET_PATH}",d=document,bad=false,busy=false,ready=false,next=null,swapped=false;function ours(u){return !!u&&u.indexOf(b)===0}function get(u,o){return fetch(u,o).then(function(r){return r.ok},function(){return false})}function fix(u,n){return get(u,{cache:"reload"}).then(function(ok){return ok||swap(u)}).then(function(ok){return ok===true||ok===null||!n?ok===true:new Promise(function(z){setTimeout(z,2000)}).then(function(){return fix(u,n-1)})})}function swap(u){var e=[].filter.call(d.querySelectorAll('link[rel="stylesheet"]'),function(x){return x.href===u}),v=u+"?v="+Date.now();return e.length?get(v).then(function(ok){if(!ok)return false;e.forEach(function(x){x.href=v});swapped=true;return null}):false}function empty(e){try{return !e.sheet||!e.sheet.cssRules.length}catch(x){return true}}function heal(reload){var n=+s.getItem(k)||0,l={};if(busy){next=next||reload;return}if(n>=${MAX_RELOADS})return;busy=true;swapped=false;d.querySelectorAll("link[href],script[src]").forEach(function(e){var u=e.href||e.src;if(ours(u))l[u]=1});Promise.all(Object.keys(l).map(function(u){return get(u).then(function(ok){return ok?false:fix(u,${ASSET_RETRIES})})})).then(function(r){busy=false;if(reload&&r.indexOf(true)>-1){s.setItem(k,String(n+1));location.reload();return}if(swapped)s.removeItem(k);if(next!==null){var again=next;next=null;heal(again)}})}addEventListener("error",function(e){var t=e.target;if(!t||!ours(t.tagName==="LINK"?t.href:t.tagName==="SCRIPT"?t.src:""))return;bad=true;if(ready)setTimeout(function(){heal(d.readyState!=="complete")},200)},true);d.addEventListener("DOMContentLoaded",function(){ready=true;d.querySelectorAll('link[rel="stylesheet"]').forEach(function(e){if(ours(e.href)&&empty(e))bad=true});if(bad)heal(true)});addEventListener("load",function(){if(!bad)s.removeItem(k)})}catch(x){}})();`;
