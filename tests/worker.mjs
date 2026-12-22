import {Miniflare} from "miniflare";
import {pbkdf2Sync,randomBytes} from "node:crypto";
import assert from "node:assert/strict";
const salt=randomBytes(32).toString("hex"),password="Local-test-password-2026";
const mf=new Miniflare({modules:true,scriptPath:".cloudflare/worker.mjs",compatibilityDate:"2026-05-15",cf:false,
 durableObjects:{DATABASE:{className:"AlvedrioDatabase",useSQLite:true}},r2Buckets:["BUCKET"],
 bindings:{ALLOWED_ORIGIN:"https://alvedriolmx.netlify.app",ADMIN_EMAIL:"admin@local.test",
 ADMIN_PASSWORD_HASH:salt+":"+pbkdf2Sync(password,salt,100000,32,"sha256").toString("hex")}});
let checks=0;
function check(test,name){assert.ok(test,name);checks++;console.log("PASS",name)}
function session(){
 let cookie="";
 return async(path,body,extra={})=>{
  const headers={...(cookie?{cookie}:{}),...(body!==undefined?{"content-type":"application/json",origin:"https://alvedriolmx.netlify.app"}:{}),...extra};
  const r=await mf.dispatchFetch("https://worker.test/api/"+path,{method:body===undefined?"GET":"POST",headers,...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const c=r.headers.get("set-cookie");if(c)cookie=c.split(";")[0];
  return {status:r.status,headers:r.headers,body:r.headers.get("content-type")?.includes("json")?await r.json():await r.arrayBuffer()};
 };
}
try {
 const anon=session(),admin=session(),client=session(),other=session(),author=session();
 check((await mf.dispatchFetch("https://worker.test/api/state")).status===200,"catálogo público sem chave");
 check((await mf.dispatchFetch("https://worker.test/api/state",{headers:{"sec-fetch-site":"cross-site"}})).status===403,"leitura cross-site bloqueada");
 check((await anon("demo-login",{role:"admin"})).status===404,"login demonstrativo bloqueado");
 check((await anon("register",{name:"X",email:"x@example.test",password},{origin:"https://evil.test"})).status===403,"origem externa bloqueada");
 check((await admin("login",{email:"admin@local.test",password})).status===200,"login administrativo");
 check((await client("register",{name:"Cliente",email:"cliente@example.test",password})).status===200,"cadastro de cliente");
 check((await other("register",{name:"Outro",email:"outro@example.test",password})).status===200,"segundo cliente");
 let ar=await author("register",{name:"Autor",email:"autor@example.test",password});
 check(ar.status===200,"cadastro de futuro autor");
 check((await admin("admin-user",{id:ar.body.user.id,role:"author"})).status===200,"promoção autorizada");
 check((await author("login",{email:"autor@example.test",password})).status===200,"sessão do autor");
 check((await client("admin-user",{id:ar.body.user.id,role:"admin"})).status===403,"cliente sem privilégios administrativos");
 let st=(await client("state")).body;
 check(st.products.length===60&&!st.users&&!st.ledger&&st.library.length>0,"catálogo e dados privados");
 check((await author("product-save",{id:1,title:"Ataque",description:"Teste",category_id:1,price:100})).status===404,"autor não edita produto alheio");
 check((await client("download-link",{id:1})).status===403,"download sem compra bloqueado");
 let order=await client("checkout",{ids:[1],method:"pix",status:"paid",key:crypto.randomUUID()});
 check(order.status===200,"compra simulada");
 let link=await client("download-link",{id:1});
 check(link.status===200,"link de download emitido");
 check((await other(link.body.url.replace("/api/",""))).status===410,"link isolado por cliente");
 let file=await client(link.body.url.replace("/api/",""));
 check(file.status===200&&file.body.byteLength>100,"arquivo servido pelo R2");
 check((await client(link.body.url.replace("/api/",""))).status===410,"link de uso único");
 check((await other("order",{id:order.body.order.id,status:"refunded"})).status===404,"pedido isolado");
 check((await client("order",{id:order.body.order.id,status:"refunded"})).status===200,"estorno simulado");
 check((await client("download-link",{id:1})).status===403,"estorno revoga acesso");
 check((await client("subscription",{action:"subscribe",planId:1,cycle:"monthly",key:crypto.randomUUID()})).status===200,"assinatura simulada");
 check((await client("download-link",{id:3})).status===200,"acesso por plano");
 check((await author("report?format=csv")).status===200,"relatório de autor");
 check((await client("report?format=csv")).status===403,"relatório restrito");
 check((await admin("state")).body.users.length>0,"painel administrativo");
 console.log("Worker checks:",checks);
} finally {await mf.dispose();}
