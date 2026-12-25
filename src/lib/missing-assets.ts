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

/** Files already fetched again in this tab, so a file that is really gone can never cause a reload loop. */
export const ASSET_RETRY_KEY = "puntr:asset-retry";
/** Later than this the member may be typing: the good copy is still saved, but the page is not reloaded. */
export const ASSET_RELOAD_WINDOW_MS = 15_000;
/** Going live takes seconds, so a file that is still missing is tried again this many times, 2 seconds apart. */
const ASSET_RETRIES = 4;

/**
 * Repairs a browser that already kept a bad copy. Runs first in <head>: when a built stylesheet or script fails, it
 * fetches that file again past the browser's saved copy, then reloads the page once when the file is there.
 */
export const ASSET_RECOVERY_SCRIPT = `(function(){try{var s=sessionStorage,k="${ASSET_RETRY_KEY}",b=location.origin+"${ASSET_PATH}",q=[],w;function g(u,n){return fetch(u,{cache:"reload"}).then(function(r){return r.ok},function(){return false}).then(function(o){return o||!n?o:new Promise(function(z){setTimeout(z,2000)}).then(function(){return g(u,n-1)})})}addEventListener("error",function(e){try{var t=e.target,u=t&&(t.tagName==="LINK"?t.href:t.tagName==="SCRIPT"?t.src:"");if(!u||u.indexOf(b)!==0)return;var d=JSON.parse(s.getItem(k)||"[]");if(d.indexOf(u)>-1)return;d.push(u);s.setItem(k,JSON.stringify(d));q.push(g(u,${ASSET_RETRIES}));clearTimeout(w);w=setTimeout(function(){Promise.all(q.splice(0)).then(function(r){if(r.indexOf(true)>-1&&performance.now()<${ASSET_RELOAD_WINDOW_MS})location.reload()})},200)}catch(x){}},true)}catch(x){}})();`;
