import {DurableObject} from "cloudflare:workers";
import schema from "../drizzle/0000_alvedrio.sql";
import {catalogStatements} from "./catalog.mjs";
import {sqliteStore} from "./sql-store.mjs";
import {handle} from "../lib/service.mjs";

const indexes=[
 "CREATE INDEX IF NOT EXISTS products_status_category ON products(status,category_id)",
 "CREATE INDEX IF NOT EXISTS items_product_order ON order_items(product_id,order_id)",
 "CREATE INDEX IF NOT EXISTS items_author_order ON order_items(author_id,order_id)",
 "CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id,expires)",
 "CREATE INDEX IF NOT EXISTS tokens_user ON download_tokens(user_id,expires)",
 "CREATE INDEX IF NOT EXISTS versions_product ON versions(product_id,id)",
 "CREATE INDEX IF NOT EXISTS reviews_product ON reviews(product_id)",
 "CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id,id)",
 "CREATE INDEX IF NOT EXISTS rate_limits_until ON rate_limits(until)"
];

export class AlvedrioDatabase extends DurableObject {
 constructor(ctx,env) {
  super(ctx,env);
  const storage=ctx.storage,sql=storage.sql;
  storage.transactionSync(()=>{
   sql.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)");
   if(!sql.exec("SELECT version FROM schema_migrations WHERE version=1").toArray().length){
    for(const part of schema.split("--> statement-breakpoint"))if(part.trim())sql.exec(part.trim());
    for(const index of indexes)sql.exec(index);
    for(const q of catalogStatements())sql.exec(q.sql,...q.params);
    sql.exec("INSERT INTO settings(key,value) VALUES('seed-v1','complete')");
    if(!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD_HASH)throw Error("Bootstrap administrativo ausente");
    sql.exec("INSERT INTO users(id,name,email,role,password,created_at) VALUES(161,?,?, 'admin',?,?)",
     "Segundo Almeida",env.ADMIN_EMAIL.toLowerCase(),env.ADMIN_PASSWORD_HASH,new Date().toISOString());
    sql.exec("INSERT INTO schema_migrations VALUES(1)");
   }
  });
 }
 async request(input) {
  const db=sqliteStore(this.ctx.storage);
  const req=new Request(input.url,{method:input.method,headers:input.headers,...(input.body?{body:input.body}:{})});
  const response=await handle(req,{DB:db,BUCKET:this.env.BUCKET,ALLOWED_ORIGIN:this.env.ALLOWED_ORIGIN});
  return {status:response.status,headers:[...response.headers],body:await response.arrayBuffer()};
 }
}
function equalKey(a,b) {
 if(!a||!b||a.length!==b.length)return false;
 let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
 return diff===0;
}
export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  if(!url.pathname.startsWith("/api/")||!equalKey(request.headers.get("x-alvedrio-gateway"),env.GATEWAY_KEY))
   return new Response("Acesso negado.",{status:403,headers:{"Cache-Control":"no-store"}});
  const origin=request.headers.get("origin");
  if(!["GET","HEAD"].includes(request.method)&&origin!==env.ALLOWED_ORIGIN)
   return new Response("Origem não autorizada.",{status:403});
  try {
   // Keep requests bounded before transferring them through RPC.
   const limit=url.pathname.startsWith("/api/upload/")?9*1024*1024:128*1024;
   const declared=Number(request.headers.get("content-length")||0);
   if(declared>limit)return new Response("Solicitação muito grande.",{status:413});
   let body;
   if(!["GET","HEAD"].includes(request.method)){
    const reader=request.body?.getReader();let chunks=[],size=0;
    if(reader){for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return new Response("Solicitação muito grande.",{status:413})}chunks.push(value);}}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}body=bytes.buffer;
   }
   const headers=new Headers(request.headers);headers.delete("x-alvedrio-gateway");
   const stub=env.DATABASE.getByName("alvedrio-production");
   const result=await stub.request({url:request.url,method:request.method,headers:[...headers],body});
   return new Response(result.body,{status:result.status,headers:result.headers});
  } catch(error) {
   console.error("Alvedrio gateway",error?.message);
   return Response.json({error:"Serviço temporariamente indisponível."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
 }
};
