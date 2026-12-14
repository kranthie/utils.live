import { defaultLocale } from "../i18n/config";

export const onRequest: PagesFunction = (ctx) => {
  const url = new URL(ctx.request.url);
  if (url.pathname !== "/") return ctx.next();

  url.pathname = `/${defaultLocale}`;
  return Response.redirect(url.toString(), 302);
};
