declare const Netlify: { env: { get: (name: string) => string | undefined } };
export default async function gateway(request: Request, context: { ip: string }) {
  const origin = Netlify.env.get("ALVEDRIO_API_ORIGIN");
  const key = Netlify.env.get("ALVEDRIO_GATEWAY_KEY");
  if (!origin || !key) return new Response("API indisponível.", { status: 503 });
  const incoming = new URL(request.url);
  const target = new URL(origin);
  if (target.protocol !== "https:" || target.pathname !== "/") return new Response("Configuração inválida.", {status: 503});
  target.pathname = incoming.pathname;
  target.search = incoming.search;
  const headers = new Headers();
  for (const name of ["content-type", "origin", "accept"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const session = (request.headers.get("cookie") ?? "").split(";").map(v => v.trim()).find(v => /^alv_session=[a-f0-9]{64}$/.test(v));
  if (session) headers.set("cookie", session);
  headers.set("x-alvedrio-gateway", key);
  headers.set("x-alvedrio-client-ip", context.ip || "unknown");
  try {
  const upstream = await fetch(target, {
    method: request.method, headers, redirect: "manual",
    ...(!["GET", "HEAD"].includes(request.method) ? { body: request.body } : {})
  });
  const out = new Headers(upstream.headers);
  out.set("Cache-Control", "private, no-store");
  return new Response(upstream.body, { status: upstream.status, headers: out });
  } catch {
    return Response.json({error: "Serviço temporariamente indisponível."}, {status: 502, headers: {"Cache-Control": "no-store"}});
  }
}
export const config = { path: "/api/*" };
