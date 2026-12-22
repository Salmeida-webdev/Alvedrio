export default async function security(_request: Request, context: { next: () => Promise<Response> }) {
  const response = await context.next();
  if (!response.headers.get("content-type")?.includes("text/html")) return response;
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const nonce = btoa(String.fromCharCode(...bytes));
  const html = (await response.text()).replace(
    /<script\b([^>]*\bsrc="\/assets\/[^"]+"[^>]*)>/g,
    (_tag, attrs) => `<script nonce="${nonce}"${attrs}>`
  );
  const headers = new Headers(response.headers);
  headers.set("Content-Security-Policy", `default-src 'self'; script-src 'nonce-${nonce}' 'strict-dynamic'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`);
  headers.set("Cache-Control", "no-store");
  headers.delete("content-length");
  headers.delete("etag");
  return new Response(html, {status: response.status, headers});
}
export const config = { path: ["/", "/index.html"] };
