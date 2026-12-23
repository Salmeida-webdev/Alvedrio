import {DurableObject} from "cloudflare:workers";
import schema from "../drizzle/0000_alvedrio.sql";
import {catalogStatements} from "./catalog.mjs";
import {sqliteStore} from "./sql-store.mjs";
import {handle} from "../lib/service.mjs";
import {demoAccounts,demoPassword} from "../lib/demo-accounts.mjs";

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

const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,"0")).join("");
const cookieValue=(headers,name)=>(headers.get("cookie")??"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1)??"";
async function demoHash(){
 const salt="alvedrio-public-sandbox-v1",enc=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",enc.encode(demoPassword),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode(salt),iterations:100000},key,256);
 return salt+":"+Array.from(new Uint8Array(bits),x=>x.toString(16).padStart(2,"0")).join("");
}
export class AlvedrioDatabase extends DurableObject {
 permitDemo(){
  const sql=this.ctx.storage.sql;
  return this.ctx.storage.transactionSync(()=>{
   sql.exec("CREATE TABLE IF NOT EXISTS demo_guard (id INTEGER PRIMARY KEY, minute INTEGER, count INTEGER)");
   const minute=Math.floor(Date.now()/60000);
   sql.exec("INSERT INTO demo_guard VALUES(1,?,1) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN minute=excluded.minute THEN count+1 ELSE 1 END, minute=excluded.minute",minute);
   return sql.exec("SELECT count FROM demo_guard WHERE id=1").one().count<=120;
  });
 }
 async request(input) {
  const storage=this.ctx.storage,sql=storage.sql;
  const exists=()=>sql.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'").toArray().length>0;
  if(!exists()){
   if(input.sandbox&&!input.create)return {status:404,headers:[],body:new ArrayBuffer(0)};
   const hash=input.sandbox?await demoHash():null;
   storage.transactionSync(()=>{
    if(exists())return;
    sql.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)");
    for(const part of schema.split("--> statement-breakpoint"))if(part.trim())sql.exec(part.trim());
    for(const index of indexes)sql.exec(index);
    for(const q of catalogStatements())sql.exec(q.sql,...q.params);
    sql.exec("INSERT INTO settings(key,value) VALUES('seed-v1','complete')");
    if(input.sandbox){
     const date=new Date().toISOString();
     sql.exec("INSERT INTO users(id,name,email,role,password,created_at) VALUES(1,?,?, 'client',?,?)","Cliente demonstração",demoAccounts.client.email,hash,date);
     sql.exec("UPDATE users SET email=?,password=? WHERE id=151",demoAccounts.author.email,hash);
     sql.exec("INSERT INTO users(id,name,email,role,password,created_at) VALUES(161,?,?, 'admin',?,?)","Administrador demonstração",demoAccounts.admin.email,hash,date);
     sql.exec("INSERT INTO favorites VALUES(1,2)");
     sql.exec("INSERT INTO orders(id,user_id,total,status,method,kind,created_at,idempotency) VALUES(1,1,3400,'paid','pix','product',?,'sandbox-seed-order')",date);
     sql.exec("INSERT INTO order_items(order_id,product_id,title,author_id,amount,royalty) SELECT 1,id,title,author_id,3400,70 FROM products WHERE id=1");
     sql.exec("INSERT INTO ledger(event_key,order_id,author_id,amount,kind,created_at) VALUES('sandbox-royalty',1,151,2380,'royalty',?),('sandbox-commission',1,NULL,1020,'commission',?)",date,date);
    }else{
     if(!this.env.ADMIN_EMAIL||!this.env.ADMIN_PASSWORD_HASH)throw Error("Bootstrap administrativo ausente");
     sql.exec("INSERT INTO users(id,name,email,role,password,created_at) VALUES(161,?,?, 'admin',?,?)",
      "Segundo Almeida",this.env.ADMIN_EMAIL.toLowerCase(),this.env.ADMIN_PASSWORD_HASH,new Date().toISOString());
    }
    sql.exec("INSERT INTO schema_migrations VALUES(1)");
   });
   if(input.sandbox){
    await storage.put("sandbox-id",input.sandboxId);
    await storage.setAlarm(Date.now()+24*60*60*1000);
   }
  }
  const db=sqliteStore(storage);
  let bucket=this.env.BUCKET;
  if(input.sandbox){
   const prefix="sandbox/"+input.sandboxId+"/";
   const original=bucket;
   bucket={
    get:key=>original.get(prefix+key),
    delete:key=>original.delete(prefix+key),
    put:async(key,value,options)=>{
     if(key.startsWith("uploads/")){
      const used=sql.exec("SELECT value FROM settings WHERE key='sandbox-uploads'").toArray();
      const count=Number(used[0]?.value??0);
      if(count>=20)throw Error("Limite de arquivos da demonstração atingido.");
      sql.exec("INSERT INTO settings(key,value) VALUES('sandbox-uploads',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",String(count+1));
     }
     return original.put(prefix+key,value,options);
    }
   };
  }
  const req=new Request(input.url,{method:input.method,headers:input.headers,...(input.body?{body:input.body}:{})});
  const response=await handle(req,{DB:db,BUCKET:bucket,ALLOWED_ORIGIN:this.env.ALLOWED_ORIGIN,SANDBOX:!!input.sandbox});
  return {status:response.status,headers:[...response.headers],body:await response.arrayBuffer()};
 }
 async alarm(){
  const storage=this.ctx.storage,id=await storage.get("sandbox-id");
  if(!id)return;
  const prefix="sandbox/"+id+"/";
  let cursor;
  do{
   const page=await this.env.BUCKET.list({prefix,...(cursor?{cursor}:{})});
   if(page.objects.length)await this.env.BUCKET.delete(page.objects.map(o=>o.key));
   cursor=page.truncated?page.cursor:undefined;
  }while(cursor);
  await storage.deleteAll();
 }
}
export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  if(!url.pathname.startsWith("/api/")||request.headers.get("sec-fetch-site")==="cross-site")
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
   const sandboxLogin=url.pathname==="/api/demo/login"&&request.method==="POST";
   const productionLogin=["/api/login","/api/register"].includes(url.pathname)&&request.method==="POST";
   let sandboxId=cookieValue(headers,"alv_sandbox");
   if(!/^[a-f0-9]{64}$/.test(sandboxId))sandboxId="";
   if(sandboxLogin){
    let credentials;
    try{credentials=JSON.parse(new TextDecoder().decode(body));}catch{return Response.json({error:"Solicitação inválida."},{status:400});}
    const account=demoAccounts[credentials.role];
    if(!account||credentials.email!==account.email||credentials.password!==demoPassword)
     return Response.json({error:"Credenciais de demonstração inválidas."},{status:401});
    url.pathname="/api/login";
   }
   if(productionLogin){sandboxId="";headers.delete("cookie");}
   const secure=url.protocol==="https:"?"; Secure":"";
   let created=false;
   async function dispatch(id,create){
    const stub=env.DATABASE.getByName(id?"alvedrio-sandbox:"+id:"alvedrio-production");
    return stub.request({url:url.toString(),method:request.method,headers:[...headers],body,sandbox:!!id,sandboxId:id,create});
   }
   if(sandboxLogin&&!sandboxId){
    const guard=env.DATABASE.getByName("alvedrio-demo-guard");
    if(!await guard.permitDemo())return Response.json({error:"Limite de demonstrações atingido. Tente novamente em um minuto."},{status:429});
    sandboxId=randomId();created=true;
   }
   let result=await dispatch(sandboxId,created);
   if(sandboxLogin&&result.status===404&&!created){
    const guard=env.DATABASE.getByName("alvedrio-demo-guard");
    if(!await guard.permitDemo())return Response.json({error:"Limite de demonstrações atingido. Tente novamente em um minuto."},{status:429});
    sandboxId=randomId();created=true;result=await dispatch(sandboxId,true);
   }
   const out=new Headers(result.headers);
   if(result.status===200&&sandboxLogin&&created)
    out.append("set-cookie","alv_sandbox="+sandboxId+"; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400"+secure);
   if(result.status===200&&productionLogin)
    out.append("set-cookie","alv_sandbox=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"+secure);
   return new Response(result.body,{status:result.status,headers:out});
  } catch(error) {
   console.error("Alvedrio gateway",error?.message);
   return Response.json({error:"Serviço temporariamente indisponível."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
 }
};
