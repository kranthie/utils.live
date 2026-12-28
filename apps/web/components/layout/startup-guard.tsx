import type { ReactElement } from "react";

// This runs independently of React. A fresh navigation may receive old HTML
// just as an edge switches to new files. Check the *same document* only on
// startup failure. Never replace an active session or follow a redirect.
// The browser marks the next navigation as "reload", limiting this to one try.
const watch = `(() => {
  const root = document.documentElement;
  const url = location.href;
  const build = root.dataset.pageBuild;
  const controller = new AbortController();
  const signal = controller.signal;
  const stop = () => controller.abort();
  let missing;
  function failed(event) {
    const file = event.target;
    if (file instanceof HTMLScriptElement && file.hasAttribute("async") &&
      file.src.startsWith(location.origin + "/_next/static/")) {
      root.setAttribute("data-load-error", "");
      missing = new URL(file.src).pathname;
    }
  }
  function untouched() {
    return !signal.aborted && location.href === url &&
      document.visibilityState === "visible" && document.activeElement === document.body &&
      !!document.querySelector("#startup-notice:not([data-ready])");
  }
  async function check() {
    removeEventListener("error", failed, true);
    try {
      if (!missing || !untouched() || location.search || location.hash || window !== top ||
        !/^[a-f0-9]{64}$/.test(build) ||
        performance.getEntriesByType("navigation")[0]?.type !== "navigate") return;
      setTimeout(stop, 4000);
      const res = await fetch(url, {signal, cache:"no-store", redirect:"error",
        mode:"same-origin", referrerPolicy:"no-referrer"});
      if (!res.ok || !res.headers.get("content-type")?.startsWith("text/html")) return;
      const html = await res.text();
      const next = html.match(/<html [^>]*data-page-build="([a-f0-9]{64})"/)?.[1];
      if (next && next !== build && !html.includes(missing) && untouched()) location.reload();
    } catch {} finally { stop(); }
  }
  for (const type of ["pointerdown","click","input","keydown","focusin","scroll","pagehide","touchstart","wheel","visibilitychange"])
    addEventListener(type, stop, {capture:true, passive:true, signal});
  addEventListener("error", failed, true);
  addEventListener("load", check, {once:true});
})();`.replace(/\n\s*/g, "");

export function StartupGuard(): ReactElement {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: watch }} />
      <style>{`
        [data-load-error] #startup-notice {
          display:flex !important; align-items:center; justify-content:center; flex-wrap:wrap;
          gap:0 1rem; padding:.25rem 1rem;
          background:var(--color-muted,#edf5f2); color:var(--color-foreground,#102d27)
        }
        #startup-notice a { display:inline-flex; align-items:center; min-height:44px; color:inherit; text-decoration:underline }
      `}</style>
    </>
  );
}
