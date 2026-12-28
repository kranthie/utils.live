import type { ReactElement } from "react";

// Keep recovery available even when the scripts that hydrate React never arrive.
// Observe only the initial, same-origin Next bundles. Lazy modules have local
// error boundaries and a user's tab must never reload automatically.
const watch = `(() => {
  function failed(event) {
    const file = event.target;
    if (file instanceof HTMLScriptElement && file.hasAttribute("async") &&
      file.src.startsWith(location.origin + "/_next/static/")) {
      document.documentElement.setAttribute("data-load-error", "");
    }
  }
  addEventListener("error", failed, true);
  addEventListener("load", () => removeEventListener("error", failed, true), {once:true});
})();`;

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

export function StartupNotice({
  page,
  open,
}: {
  page: string;
  open: string;
}): ReactElement {
  return (
    <div id="startup-notice" hidden role="status">
      {page}
      <a href="?" target="_blank" rel="noopener noreferrer">
        {open}
      </a>
    </div>
  );
}
