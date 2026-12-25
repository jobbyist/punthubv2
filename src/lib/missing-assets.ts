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
 * failures happen before this can hear them. It therefore waits for the page to load, and if anything failed it checks
 * every built file the page names, fetches the bad ones past the browser's saved copy, and reloads once. A failure
 * later in the visit is repaired without a reload, because the member may be typing.
 */
export const ASSET_RECOVERY_SCRIPT = `(function(){try{var s=sessionStorage,k="${ASSET_RETRY_KEY}",b=location.origin+"${ASSET_PATH}",bad=false,busy=false;function ours(u){return !!u&&u.indexOf(b)===0}function get(u,o){return fetch(u,o).then(function(r){return r.ok},function(){return false})}function fix(u,n){return get(u,{cache:"reload"}).then(function(ok){return ok||!n?ok:new Promise(function(z){setTimeout(z,2000)}).then(function(){return fix(u,n-1)})})}function heal(reload){var n=+s.getItem(k)||0,l={};if(busy||n>=${MAX_RELOADS})return;busy=true;document.querySelectorAll("link[href],script[src]").forEach(function(e){var u=e.href||e.src;if(ours(u))l[u]=1});Promise.all(Object.keys(l).map(function(u){return get(u).then(function(ok){return ok?false:fix(u,${ASSET_RETRIES})})})).then(function(r){busy=false;if(reload&&r.indexOf(true)>-1){s.setItem(k,String(n+1));location.reload()}})}addEventListener("error",function(e){var t=e.target;if(!t||!ours(t.tagName==="LINK"?t.href:t.tagName==="SCRIPT"?t.src:""))return;bad=true;if(document.readyState==="complete")setTimeout(function(){heal(false)},200)},true);addEventListener("load",function(){document.querySelectorAll('link[rel="stylesheet"]').forEach(function(e){if(ours(e.href)&&!e.sheet)bad=true});if(bad)heal(true);else s.removeItem(k)})}catch(x){}})();`;
