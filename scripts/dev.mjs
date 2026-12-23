import {existsSync,readFileSync,writeFileSync} from "node:fs";
import {randomBytes,pbkdf2Sync} from "node:crypto";
import {Miniflare} from "miniflare";
import {createServer} from "vite";
import "./build-worker.mjs";
const file=".local-bootstrap.json";
let secrets;
if(existsSync(file))secrets=JSON.parse(readFileSync(file,"utf8"));
else {
 const password=randomBytes(24).toString("base64url"),salt=randomBytes(32).toString("hex");
 secrets={password,key:randomBytes(32).toString("hex"),hash:salt+":"+pbkdf2Sync(password,salt,100000,32,"sha256").toString("hex")};
 writeFileSync(file,JSON.stringify(secrets),{mode:0o600});
 console.log("Administrador local: admin@alvedrio.local | Senha:",password);
}
const origin="http://127.0.0.1:5173";
const mf=new Miniflare({modules:true,scriptPath:".cloudflare/worker.mjs",compatibilityDate:"2026-05-15",cf:false,
 durableObjects:{DATABASE:{className:"AlvedrioDatabase",useSQLite:true}},r2Buckets:["BUCKET"],
 durableObjectsPersist:".wrangler/local-db",r2Persist:".wrangler/local-r2",
 bindings:{ALLOWED_ORIGIN:origin,ADMIN_EMAIL:"admin@alvedrio.local",ADMIN_PASSWORD_HASH:secrets.hash}});
const server=await createServer({server:{host:"127.0.0.1",port:5173,strictPort:true},plugins:[{
 name:"local-api",configureServer(vite){vite.middlewares.use(async(req,res,next)=>{
  if(!req.url?.startsWith("/api/"))return next();
  try{
   let chunks=[];for await(const chunk of req)chunks.push(chunk);
   const response=await mf.dispatchFetch(origin+req.url,{method:req.method,headers:{...req.headers},...(!["GET","HEAD"].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
   const responseHeaders=Object.fromEntries(response.headers);const cookies=response.headers.getSetCookie?.()??[];if(cookies.length)responseHeaders["set-cookie"]=cookies;res.writeHead(response.status,responseHeaders);res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(502);res.end("API local indisponível.");}
 });}
}]});
await server.listen();server.printUrls();
for(const signal of ["SIGINT","SIGTERM"])process.on(signal,async()=>{await server.close();await mf.dispose();process.exit(0)});
