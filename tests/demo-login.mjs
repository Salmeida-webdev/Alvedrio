import {Miniflare} from "miniflare";
import {pbkdf2Sync} from "node:crypto";
import assert from "node:assert/strict";
import {demoAccounts,demoPassword} from "../lib/demo-accounts.mjs";
const salt="production-test-salt",password="Production-private-password";
const mf=new Miniflare({modules:true,scriptPath:".cloudflare/worker.mjs",compatibilityDate:"2026-05-15",cf:false,
 durableObjects:{DATABASE:{className:"AlvedrioDatabase",useSQLite:true}},r2Buckets:["BUCKET"],
 bindings:{ALLOWED_ORIGIN:"https://alvedriolmx.netlify.app",ADMIN_EMAIL:"owner@example.test",
 ADMIN_PASSWORD_HASH:salt+":"+pbkdf2Sync(password,salt,100000,32,"sha256").toString("hex")}});
let checks=0;function check(v,label){assert.ok(v,label);checks++;console.log("PASS",label)}
function browser(){
 const jar=new Map();
 return {jar,async call(path,body,origin="https://alvedriolmx.netlify.app"){
  const r=await mf.dispatchFetch("https://worker.test/api/"+path,{method:body===undefined?"GET":"POST",
   headers:{...(jar.size?{cookie:[...jar].map(([k,v])=>k+"="+v).join("; ")}:{}),...(body===undefined?{}:{origin,"content-type":"application/json"})},
   ...(body===undefined?{}:{body:JSON.stringify(body)})});
  const cookies=r.headers.getSetCookie?.()??[r.headers.get("set-cookie")].filter(Boolean);
  for(const c of cookies){for(const m of c.matchAll(/(?:^|,\s*)(alv_session|alv_sandbox)=([^;,]*)/g)){if(m[2])jar.set(m[1],m[2]);else jar.delete(m[1]);}}
  return {status:r.status,body:await r.json().catch(()=>null),cookies};
 }};
}
const credentials=role=>({role,email:demoAccounts[role].email,password:demoPassword});
try{
 const a=browser(),b=browser(),real=browser();
 check((await a.call("demo/login",credentials("admin"),"https://evil.test")).status===403,"origem externa bloqueada");
 check((await a.call("demo/login",{...credentials("admin"),password:"wrong"})).status===401,"credenciais inválidas");
 let login=await a.call("demo/login",credentials("admin"));
 check(login.status===200&&login.body.user.role==="admin","administrador demonstrativo");
 check(a.jar.has("alv_session")&&a.jar.has("alv_sandbox"),"dois cookies de sessão preservados");
 check((await a.call("state")).body.users.some(u=>u.email==="admin@alvedrio.demo"),"painel de demonstração isolado");
 check((await b.call("state")).body.user===null,"visitante sem sessão");
 await b.call("demo/login",credentials("client"));
 check(a.jar.get("alv_sandbox")!==b.jar.get("alv_sandbox"),"espaços de demonstração distintos");
 check((await b.call("state")).body.user.role==="client","perfil cliente");
 check((await b.call("admin-user",{id:151,role:"admin"})).status===403,"cliente sem acesso administrativo");
 await a.call("logout",{});
 check((await a.call("demo/login",credentials("author"))).body.user.role==="author","seleção de autor no mesmo espaço");
 check((await a.call("state")).body.managedProducts.every(p=>p.author_id===151),"autor limitado aos próprios produtos");
 check((await real.call("login",{email:"admin@alvedrio.demo",password:demoPassword})).status===401,"senha demonstrativa recusada na produção");
 check((await real.call("login",{email:"owner@example.test",password})).body.user.role==="admin","administrador real preservado");
 check(!(await real.call("state")).body.users.some(u=>u.email==="admin@alvedrio.demo"),"dados reais separados");
 check((await a.call("login",{email:"owner@example.test",password})).status===200&&!a.jar.has("alv_sandbox"),"troca para conta real encerra espaço demonstrativo");
 check((await a.call("state")).body.user.email==="owner@example.test","sessão real após troca");
 console.log("Demo checks:",checks);
}finally{await mf.dispose()}
