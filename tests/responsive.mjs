import {Miniflare} from "miniflare";
import {createServer} from "node:http";
import {readFile,writeFile,mkdtemp,rm} from "node:fs/promises";
import {join,extname,resolve} from "node:path";
import {tmpdir} from "node:os";
import {spawn} from "node:child_process";
import {pbkdf2Sync,randomBytes} from "node:crypto";
import assert from "node:assert/strict";
const salt=randomBytes(32).toString("hex"),password="Local-test-password-2026";
const origin="http://127.0.0.1:4173",key="a".repeat(64);
const mf=new Miniflare({modules:true,scriptPath:".cloudflare/worker.mjs",compatibilityDate:"2026-05-15",cf:false,
 durableObjects:{DATABASE:{className:"AlvedrioDatabase",useSQLite:true}},r2Buckets:["BUCKET"],
 bindings:{ALLOWED_ORIGIN:origin,ADMIN_EMAIL:"admin@local.test",ADMIN_PASSWORD_HASH:salt+":"+pbkdf2Sync(password,salt,100000,32,"sha256").toString("hex")}});
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".woff2":"font/woff2"};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);
  if(url.pathname.startsWith("/api/")){
   let chunks=[];for await(const chunk of req)chunks.push(chunk);
   let response=await mf.dispatchFetch(url.href,{method:req.method,headers:{...req.headers},...(!["GET","HEAD"].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
   const responseHeaders=Object.fromEntries(response.headers);const cookies=response.headers.getSetCookie?.()??[];if(cookies.length)responseHeaders["set-cookie"]=cookies;res.writeHead(response.status,responseHeaders);res.end(Buffer.from(await response.arrayBuffer()));return;
  }
  const base=resolve("dist"),path=resolve(base,"."+ (url.pathname==="/"?"/index.html":url.pathname));
  if(!path.startsWith(base+"/"))throw Error("path");
  const data=await readFile(path);res.writeHead(200,{"content-type":mime[extname(path)]??"application/octet-stream"});res.end(data);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(4173,"127.0.0.1",r));
const profile=await mkdtemp(join(tmpdir(),"alvedrio-chrome-"));
const chrome=spawn(process.env.CHROMIUM || "/usr/bin/chromium",["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--remote-debugging-port=9229","--user-data-dir="+profile,"about:blank"],{stdio:"ignore"});
let ws;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let tabs;for(let i=0;i<100;i++){try{tabs=await (await fetch("http://127.0.0.1:9229/json/list")).json();break}catch{await sleep(100)}}
 if(!tabs?.[0])throw Error("Chromium indisponível");
 ws=new WebSocket(tabs[0].webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let seq=0,pending=new Map(),errors=[];
 ws.onmessage=event=>{let m=JSON.parse(event.data);if(m.id){let p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}else if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.text)};
 function cdp(method,params={}){return new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})}
 async function evaluate(expression){let r=await cdp("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value}
 async function waitFor(expression){for(let i=0;i<100;i++){if(await evaluate("Boolean("+expression+")"))return;await sleep(100)}throw Error("Timeout: "+expression)}
 await cdp("Runtime.enable");await cdp("Page.enable");await cdp("Page.navigate",{url:origin});
 await waitFor("document.querySelector('.photo-hero h1') && document.querySelectorAll('.product-card').length>0");
 for(const width of [360,390,768,1024,1440]){
  await cdp("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false});
  await sleep(200);
  let result=await evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth,hero:Math.round(document.querySelector('.photo-hero').getBoundingClientRect().width),cards:document.querySelectorAll('.product-card').length})");
  assert.ok(result.scroll<=width,JSON.stringify(result));console.log("PASS viewport",JSON.stringify(result));
  if([390,1440].includes(width)){let image=await cdp("Page.captureScreenshot",{format:"png"});await writeFile("/tmp/alvedrio-"+width+".png",Buffer.from(image.data,"base64"));}
 }
 await evaluate("document.querySelector('.account-button').click()");await waitFor("document.querySelector('[role=dialog] input[type=email]')");
 for(const [label,email] of [["Cliente","cliente@alvedrio.demo"],["Autor","autor@alvedrio.demo"],["Administrador","admin@alvedrio.demo"]]){
  await evaluate(`[...document.querySelectorAll('.demo-role')].find(x=>x.textContent.trim()===${JSON.stringify(label)}).click()`);
  await waitFor(`document.querySelector('input[type=email]').value===${JSON.stringify(email)}`);
  assert.equal(await evaluate("document.querySelector('input[type=password]').value"),"Alvedrio2026!");
  console.log("PASS preenchimento",label);
 }
 await evaluate("document.querySelector('[role=dialog] form').requestSubmit()");
 await waitFor("document.querySelector('.dashboard')");
 await cdp("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});await sleep(200);
 let dash=await evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth,sidebar:!!document.querySelector('.dash-sidebar')})");
 assert.ok(dash.scroll<=390,JSON.stringify(dash));console.log("PASS painel móvel",JSON.stringify(dash));
 assert.deepEqual(errors,[]);console.log("PASS sem exceções JavaScript");
} finally {ws?.close();chrome.kill();server.close();await mf.dispose();await rm(profile,{recursive:true,force:true}).catch(()=>{});}
