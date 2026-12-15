const productionOrigin = "https://utils.live";
const configured = new URL(process.env.NEXT_PUBLIC_APP_URL || productionOrigin);

// A Cloudflare deployment URL identifies a build, never a public page.
export const siteOrigin = configured.hostname.endsWith(".pages.dev")
  ? productionOrigin
  : configured.origin;

/** App routes are locale-relative. Cloudflare serves the slashless form. */
export function pageUrl(locale: string, path: string): string {
  const route = path.split(/[?#]/, 1)[0]!.replace(/^\/+|\/+$/g, "");
  return `${siteOrigin}/${locale}${route ? "/" + route : ""}`;
}
