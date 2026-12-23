import {seedStep} from "./seed.mjs";
import {coverSvg,originalFile,pdfDocument,logo} from "./art.mjs";
const DAY=86400000, now=()=>Date.now(), iso=()=>new Date().toISOString();
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
class Err extends Error {constructor(status,message){super(message);this.status=status}}
const fail=(s,m)=>{throw new Err(s,m)};
const stmt=(db,sql,...v)=>db.prepare(sql).bind(...v);
const all=async(db,sql,...v)=>(await stmt(db,sql,...v).all()).results??[];
const one=async(db,sql,...v)=>stmt(db,sql,...v).first();
const run=async(db,sql,...v)=>stmt(db,sql,...v).run();
const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const cookie=(req,name)=>(req.headers.get("cookie")??"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1)??"";
const safeUser=u=>u?{id:u.id,name:u.name,email:u.email,role:u.role}:null;
async function userOf(db,req){let token=cookie(req,"alv_session");if(!/^[a-f0-9]{64}$/.test(token))return null;return one(db,"SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?",await digest(token),now());}
function required(u,roles){if(!u)fail(401,"Entre na sua conta para continuar.");if(roles&&!roles.includes(u.role))fail(403,"Acesso não autorizado.");return u}
const integer=(x,min,max)=>{let n=Number(x);if(!Number.isInteger(n)||n<min||n>max)fail(400,"Valor inválido.");return n};
const str=(x,max=200)=>String(x??"").trim().slice(0,max);
async function audit(db,u,action,detail){await run(db,"INSERT INTO audit(user_id,action,detail,created_at) VALUES(?,?,?,?)",u?.id??null,action,str(detail,500),iso())}
async function logIn(db,u,req){let token=rand();await run(db,"INSERT INTO sessions VALUES(?,?,?)",await digest(token),u.id,now()+7*DAY);return json({user:safeUser(u)},200,{"set-cookie":`alv_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${new URL(req.url).protocol==="https:"?"; Secure":""}`})}
async function passwordHash(password,salt=rand()){let key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);let bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:new TextEncoder().encode(salt),iterations:100000},key,256);return salt+":"+Array.from(new Uint8Array(bits),x=>x.toString(16).padStart(2,"0")).join("")}
async function canAccess(db,u,pid,seen=new Set()){
 if(!u||seen.has(pid))return false;seen.add(pid);
 let p=await one(db,"SELECT * FROM products WHERE id=? AND status='published'",pid);if(!p)return false;
 if(p.access==="free")return true;
 if(await one(db,"SELECT 1 AS ok FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.user_id=? AND o.status='paid' AND i.product_id=? LIMIT 1",u.id,pid))return true;
 let sub=await one(db,"SELECT s.*,p.level FROM subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.user_id=? AND s.status IN ('active','trial','canceling') AND s.end>?",u.id,now());
 if(p.access==="subscription"&&sub&&sub.level>=p.level)return true;
 let bundles=await all(db,"SELECT p.bundle FROM order_items i JOIN orders o ON o.id=i.order_id JOIN products p ON p.id=i.product_id WHERE o.user_id=? AND o.status='paid' AND p.bundle<>'[]'",u.id);
 return bundles.some(b=>{try{return JSON.parse(b.bundle).includes(pid)}catch{return false}});
}
function nextEnd(start,cycle){let d=new Date(start);if(cycle==="annual")d.setUTCFullYear(d.getUTCFullYear()+1);else {let day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);let max=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,max));}return d.getTime()}
function saleEffects(db,idem){
 return [
  stmt(db,`INSERT OR IGNORE INTO notifications(user_id,message,created_at,event_key) SELECT user_id,'Pedido #'||id||' aprovado. Seus acessos estão disponíveis.',?, 'paid-'||id FROM orders WHERE idempotency=? AND status='paid'`,iso(),idem),
  stmt(db,`INSERT OR IGNORE INTO activity(user_id,product_id,kind,created_at,order_id)
    SELECT o.user_id,i.product_id,'recommendation_conversion',?,o.id FROM orders o JOIN order_items i ON i.order_id=o.id
    WHERE o.idempotency=? AND o.status='paid' AND i.product_id IS NOT NULL AND EXISTS(
      SELECT 1 FROM activity a WHERE a.user_id=o.user_id AND a.product_id=i.product_id AND a.kind='recommendation_click' AND a.created_at>=datetime('now','-7 days'))`,iso(),idem)
 ];
}
function ledgerSale(db,idem){
 return [
 stmt(db,`INSERT OR IGNORE INTO ledger(event_key,order_id,author_id,amount,kind,created_at) SELECT 'sale-a-'||i.id,o.id,i.author_id,(i.amount*i.royalty)/100,'royalty',o.created_at FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.idempotency=? AND o.status='paid' AND i.author_id IS NOT NULL`,idem),
 stmt(db,`INSERT OR IGNORE INTO ledger(event_key,order_id,author_id,amount,kind,created_at) SELECT 'sale-p-'||i.id,o.id,NULL,CASE WHEN i.author_id IS NULL THEN i.amount ELSE i.amount-(i.amount*i.royalty)/100 END,'commission',o.created_at FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.idempotency=? AND o.status='paid'`,idem)
 ];
}
async function checkout(db,u,b){
 required(u,["client"]);let key=str(b.key,100);if(!/^[a-zA-Z0-9_-]{8,100}$/.test(key))fail(400,"Identificador de pedido inválido.");let idem="cart:"+u.id+":"+key;
 let existing=await one(db,"SELECT * FROM orders WHERE idempotency=?",idem);if(existing)return {order:existing};
 let ids=[...new Set((Array.isArray(b.ids)?b.ids:[]).map(x=>integer(x,1,1000000)))];if(!ids.length||ids.length>30)fail(400,"Carrinho inválido.");
 let products=[];for(let id of ids){let p=await one(db,"SELECT * FROM products WHERE id=? AND status='published'",id);if(!p||p.access==="subscription")fail(400,"Produto indisponível para compra avulsa.");if(await canAccess(db,u,id)&&p.access!=="free")fail(409,"Você já possui acesso a um dos produtos.");products.push(p);}
 let coupon=null,discount=0;if(b.coupon){coupon=await one(db,"SELECT * FROM coupons WHERE code=? AND active=1",str(b.coupon,30).toUpperCase());if(!coupon)fail(400,"Cupom inválido.");discount=coupon.percent;}
 let amounts=products.map(p=>Math.round(p.price*(100-discount)/100)),total=amounts.reduce((a,b)=>a+b,0);
 let method=["pix","card","boleto"].includes(b.method)?b.method:"pix",status=["paid","pending","declined"].includes(b.status)?b.status:"paid";
 let qs=[stmt(db,"INSERT OR IGNORE INTO orders(user_id,total,status,method,kind,created_at,idempotency,coupon) VALUES(?,?,?,?,?,?,?,?)",u.id,total,status,method,"product",iso(),idem,coupon?.code??null)];
 products.forEach((p,i)=>qs.push(stmt(db,`INSERT INTO order_items(order_id,product_id,title,author_id,amount,royalty) SELECT id,?,?,?,?,? FROM orders o WHERE idempotency=? AND NOT EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.product_id=?)`,p.id,p.title,p.author_id,amounts[i],p.royalty,idem,p.id)));
 qs.push(...ledgerSale(db,idem),...saleEffects(db,idem));qs.push(stmt(db,"INSERT INTO audit(user_id,action,detail,created_at) SELECT ?, 'checkout',?,? WHERE NOT EXISTS(SELECT 1 FROM audit WHERE action='checkout' AND detail=?)",u.id,idem,iso(),idem));
 await db.batch(qs);return {order:await one(db,"SELECT * FROM orders WHERE idempotency=?",idem)};
}
async function settle(db,u,id,status){
 required(u);let o=await one(db,"SELECT * FROM orders WHERE id=?",id);if(!o||u.role!=="admin"&&o.user_id!==u.id)fail(404,"Pedido não encontrado.");
 if(!["paid","declined","refunded","cancelled"].includes(status))fail(400,"Estado inválido.");
 if(status==="refunded"){
  if(o.status==="refunded")return {order:o};if(o.status!=="paid")fail(409,"Somente pedidos pagos podem ser estornados.");
  await db.batch([
   stmt(db,"UPDATE orders SET status='refunded' WHERE id=? AND status='paid'",id),
   stmt(db,`INSERT OR IGNORE INTO ledger(event_key,order_id,author_id,amount,kind,created_at) SELECT 'refund-a-'||i.id,o.id,i.author_id,-((i.amount*i.royalty)/100),'refund',? FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.id=? AND o.status='refunded' AND i.author_id IS NOT NULL`,iso(),id),
   stmt(db,`INSERT OR IGNORE INTO ledger(event_key,order_id,author_id,amount,kind,created_at) SELECT 'refund-p-'||i.id,o.id,NULL,-(CASE WHEN i.author_id IS NULL THEN i.amount ELSE i.amount-(i.amount*i.royalty)/100 END),'refund',? FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.id=? AND o.status='refunded'`,iso(),id),
   stmt(db,"UPDATE subscriptions SET status='suspended' WHERE last_order_id=?",id)
  ]);
 } else {
  if(o.status===status)return {order:o};if(o.status!=="pending")fail(409,"Pedido já encerrado.");
  await db.batch([stmt(db,"UPDATE orders SET status=? WHERE id=? AND status='pending'",status,id),...ledgerSale(db,o.idempotency),...saleEffects(db,o.idempotency)]);
 }
 await audit(db,u,status,"Pedido "+id);return {order:await one(db,"SELECT * FROM orders WHERE id=?",id)};
}
async function subscription(db,u,b){
 required(u,["client"]);let action=str(b.action,30),key=str(b.key,100);if(!/^[a-zA-Z0-9_-]{8,100}$/.test(key))fail(400,"Identificador inválido.");
 let ev="sub:"+u.id+":"+key,old=await one(db,"SELECT * FROM subscriptions WHERE user_id=?",u.id);
 if(await one(db,"SELECT key FROM subscription_events WHERE key=?",ev))return {subscription:old};
 if(action==="cancel"||action==="suspend"){
  if(!old)fail(404,"Assinatura não encontrada.");
  let st=action==="suspend"?"suspended":b.atEnd?"canceling":"cancelled";
  await db.batch([stmt(db,"INSERT OR IGNORE INTO subscription_events(key,applied) VALUES(?,1)",ev),stmt(db,"UPDATE subscriptions SET status=?,cancel_at_end=? WHERE user_id=?",st,st==="canceling"?1:0,u.id)]);
  await audit(db,u,action,"Assinatura");return {subscription:await one(db,"SELECT * FROM subscriptions WHERE user_id=?",u.id)};
 }
 if(!["subscribe","change","renew","reactivate"].includes(action))fail(400,"Ação inválida.");
 let plan=await one(db,"SELECT * FROM plans WHERE id=?",integer(b.planId??old?.plan_id,1,3));if(!plan)fail(400,"Plano inválido.");
 let cycle=b.cycle??old?.cycle??"monthly";if(!["monthly","annual"].includes(cycle))fail(400,"Ciclo inválido.");
 let t=now(),start=t,end=nextEnd(t,cycle),amount=cycle==="annual"?plan.annual:plan.monthly,trial=0;
 if(action==="subscribe"&&old&&["active","trial","canceling"].includes(old.status)&&old.end>t)fail(409,"Já existe uma assinatura ativa.");
 if(b.trial){if(old?.trial_used)fail(409,"O período de experiência já foi utilizado.");trial=1;amount=0;end=t+plan.trial_days*DAY;}
 if(action==="change"){
  if(!old||!["active","trial","canceling"].includes(old.status)||old.end<=t)fail(409,"Assinatura sem período ativo.");
  let prev=await one(db,"SELECT * FROM plans WHERE id=?",old.plan_id);
  if(old.cycle!==cycle)fail(400,"Altere o ciclo na renovação.");
  let remaining=Math.max(0,Math.min(1,(old.end-t)/(old.end-old.start)));
  amount=Math.round(((cycle==="annual"?plan.annual:plan.monthly)-(cycle==="annual"?prev.annual:prev.monthly))*remaining);start=old.start;end=old.end;
 }
 if(action==="renew"||action==="reactivate"){if(!old)fail(404,"Assinatura não encontrada.");start=action==="renew"?Math.max(t,old.end):t;end=nextEnd(start,cycle);}
 let idem="charge:"+ev;
 let qs=[
  stmt(db,"INSERT OR IGNORE INTO subscription_events(key,applied) VALUES(?,0)",ev),
  stmt(db,"INSERT OR IGNORE INTO orders(user_id,total,status,method,kind,created_at,idempotency) SELECT ?,?,'paid','simulado','subscription',?,? WHERE EXISTS(SELECT 1 FROM subscription_events WHERE key=? AND applied=0)",u.id,amount,iso(),idem,ev),
  stmt(db,"INSERT INTO order_items(order_id,product_id,title,author_id,amount,royalty) SELECT id,NULL,?,NULL,?,0 FROM orders WHERE idempotency=? AND NOT EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=orders.id)",plan.name+" · assinatura",amount,idem),
  ...ledgerSale(db,idem),...saleEffects(db,idem),
  stmt(db,`INSERT INTO subscriptions(user_id,plan_id,cycle,status,start,end,cancel_at_end,trial_used,last_order_id)
   SELECT ?,?,?,?,?,?,0,?,(SELECT id FROM orders WHERE idempotency=?) WHERE EXISTS(SELECT 1 FROM subscription_events WHERE key=? AND applied=0)
   ON CONFLICT(user_id) DO UPDATE SET plan_id=excluded.plan_id,cycle=excluded.cycle,status=excluded.status,start=excluded.start,end=excluded.end,cancel_at_end=0,trial_used=MAX(subscriptions.trial_used,excluded.trial_used),last_order_id=excluded.last_order_id`,u.id,plan.id,cycle,trial?"trial":"active",start,end,trial,idem,ev),
  stmt(db,"UPDATE subscription_events SET applied=1 WHERE key=?",ev)
 ];await db.batch(qs);await audit(db,u,"subscription-"+action,plan.name);return {subscription:await one(db,"SELECT * FROM subscriptions WHERE user_id=?",u.id),charge:await one(db,"SELECT * FROM orders WHERE idempotency=?",idem),amount};
}
const productCopy=p=>({...p,cover_key:p.cover_key?true:null,description:p.description?.replace(/^Recurso original de demonstração para /,"Recurso original para ")});
async function state(db,u,url){
 let products=await all(db,`SELECT p.*,c.name category,u.name author,COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.product_id=p.id),0) rating,
  (SELECT COUNT(*) FROM reviews r WHERE r.product_id=p.id) review_count,
  (SELECT COUNT(*) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.product_id=p.id AND o.status='paid') sales,
  (SELECT MAX(version) FROM versions v WHERE v.product_id=p.id) version
  FROM products p JOIN categories c ON c.id=p.category_id JOIN users u ON u.id=p.author_id WHERE p.status='published' ORDER BY p.id`);
 products=products.map(productCopy);
 let categories=await all(db,"SELECT * FROM categories ORDER BY id"),plans=await all(db,"SELECT * FROM plans ORDER BY level");
 let out={user:safeUser(u),products,categories:categories.map(c=>({...c,subcategories:JSON.parse(c.subcategories)})),plans};
 out.demo=false;
 if(!u)return out;
 let sub=await one(db,"SELECT s.*,p.name,p.level,p.monthly,p.annual FROM subscriptions s JOIN plans p ON p.id=s.plan_id WHERE user_id=?",u.id);
 out.subscription=sub;
 out.favorites=(await all(db,"SELECT product_id FROM favorites WHERE user_id=?",u.id)).map(x=>x.product_id);
 out.notifications=await all(db,"SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 30",u.id);
 if(u.role==="client"){
  let ids=await all(db,`SELECT DISTINCT p.id FROM products p WHERE p.status='published' AND
   (p.access='free' OR EXISTS(SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.product_id=p.id AND o.user_id=? AND o.status='paid')
   OR EXISTS(SELECT 1 FROM subscriptions s JOIN plans pl ON pl.id=s.plan_id WHERE s.user_id=? AND s.status IN ('active','trial','canceling') AND s.end>? AND p.access='subscription' AND pl.level>=p.level)
   OR EXISTS(SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id JOIN products bp ON bp.id=i.product_id, json_each(bp.bundle) j WHERE o.user_id=? AND o.status='paid' AND CAST(j.value AS INTEGER)=p.id))`,u.id,u.id,now(),u.id);
  out.library=ids.map(x=>x.id);
  out.orders=await all(db,"SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 100",u.id);
  out.recommendations=await recommendations(db,u,products);
  out.reviews=await all(db,"SELECT * FROM reviews WHERE user_id=?",u.id);
  out.downloads=await all(db,"SELECT product_id,COUNT(*) count FROM downloads WHERE user_id=? GROUP BY product_id",u.id);
 }
 if(u.role==="author"||u.role==="admin"){
  let admin=u.role==="admin",from=url.searchParams.get("from")??"1900-01-01",to=url.searchParams.get("to")??"9999-12-31";
  if(!/^\d{4}-\d\d-\d\d$/.test(from)||!/^\d{4}-\d\d-\d\d$/.test(to))fail(400,"Período inválido.");
  let scope=admin?"":" AND author_id=?",args=admin?[]:[u.id];
  out.managedProducts=(await all(db,"SELECT * FROM products WHERE 1=1"+scope+" ORDER BY id DESC",...args)).map(productCopy);
  out.ledger=await all(db,"SELECT * FROM ledger WHERE substr(created_at,1,10)>=? AND substr(created_at,1,10)<=?"+scope+" ORDER BY id DESC LIMIT 3000",from,to,...args);
  out.payouts=await all(db,"SELECT * FROM payouts WHERE 1=1"+scope+" ORDER BY id DESC LIMIT 100",...args);
  out.balance=admin?null:await one(db,"SELECT COALESCE(SUM(amount),0) total FROM ledger WHERE author_id=?",u.id);
  out.pending=admin?null:await one(db,`SELECT COALESCE(SUM(i.amount*i.royalty/100),0) total FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.author_id=? AND o.status='pending'`,u.id);
  out.paidOut=admin?null:await one(db,"SELECT COALESCE(SUM(amount),0) total FROM payouts WHERE author_id=? AND status='simulated'",u.id);
  out.orders=admin?await all(db,"SELECT o.*,u.name customer FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC LIMIT 500"):await all(db,`SELECT o.id,o.total,o.status,o.created_at,i.title,i.amount,i.royalty FROM orders o JOIN order_items i ON i.order_id=o.id WHERE i.author_id=? ORDER BY o.id DESC LIMIT 500`,u.id);
  out.metrics=await metrics(db,admin?null:u.id,from,to);
  if(admin){
   out.users=await all(db,"SELECT id,name,email,role,created_at FROM users ORDER BY id");
   out.subscriptions=await all(db,"SELECT s.*,u.name customer,p.name plan FROM subscriptions s JOIN users u ON u.id=s.user_id JOIN plans p ON p.id=s.plan_id ORDER BY s.id DESC");
   out.coupons=await all(db,"SELECT * FROM coupons ORDER BY code");
   out.moderation=await all(db,"SELECT r.*,u.name customer,p.title FROM reviews r JOIN users u ON u.id=r.user_id JOIN products p ON p.id=r.product_id ORDER BY r.id DESC LIMIT 200");
   out.audit=await all(db,"SELECT * FROM audit ORDER BY id DESC LIMIT 100");
   out.settings=await all(db,"SELECT * FROM settings WHERE key LIKE 'config:%'");
  }
 }
 return out;
}
async function recommendations(db,u,products){
 let events=await all(db,`SELECT p.category_id,COUNT(*) n FROM activity a JOIN products p ON p.id=a.product_id WHERE a.user_id=? GROUP BY p.category_id`,u.id);
 let bought=await all(db,`SELECT DISTINCT i.product_id,p.category_id FROM order_items i JOIN orders o ON o.id=i.order_id JOIN products p ON p.id=i.product_id WHERE o.user_id=? AND o.status='paid'`,u.id);
 let fav=await all(db,"SELECT p.category_id FROM favorites f JOIN products p ON p.id=f.product_id WHERE f.user_id=?",u.id);
 let score=new Map();for(let e of events)score.set(e.category_id,(score.get(e.category_id)??0)+e.n);
 for(let e of [...bought,...fav])score.set(e.category_id,(score.get(e.category_id)??0)+3);
 let owned=new Set(bought.map(x=>x.product_id));
 return products.filter(p=>!owned.has(p.id)).map(p=>({id:p.id,score:(score.get(p.category_id)??0)*10+p.sales/100})).sort((a,b)=>b.score-a.score).slice(0,8).map(x=>x.id);
}
async function metrics(db,author,from,to){
 let args=[from,to],where="substr(created_at,1,10)>=? AND substr(created_at,1,10)<=?";
 let rows=await all(db,`SELECT substr(created_at,1,7) month,SUM(amount) amount FROM ledger WHERE ${where}${author?" AND author_id=?":""} GROUP BY month ORDER BY month`,...args,...(author?[author]:[]));
 let total=rows.reduce((s,r)=>s+r.amount,0);
 let counts=await one(db,`SELECT COUNT(*) count,COALESCE(SUM(CASE WHEN status='refunded' THEN 1 ELSE 0 END),0) refunds,COALESCE(SUM(CASE WHEN status='paid' THEN total ELSE 0 END),0) gross FROM orders WHERE ${where}${author?" AND id IN (SELECT order_id FROM order_items WHERE author_id=?)":""}`,...args,...(author?[author]:[]));
 let subs=await one(db,`SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN status IN ('active','trial','canceling') AND end>? THEN 1 ELSE 0 END),0) active,COALESCE(SUM(CASE WHEN status IN ('suspended','expired') OR end<=? THEN 1 ELSE 0 END),0) overdue,COALESCE(SUM(CASE WHEN status IN ('cancelled','canceling') THEN 1 ELSE 0 END),0) canceled FROM subscriptions`,now(),now());
 let mrr=await one(db,`SELECT COALESCE(SUM(CASE WHEN s.cycle='annual' THEN p.annual/12.0 ELSE p.monthly END),0) amount FROM subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.status IN ('active','canceling') AND s.end>?`,now());
 let dl=await one(db,`SELECT COUNT(*) n FROM downloads d WHERE d.created_at>=? AND d.created_at<=?${author?" AND d.product_id IN (SELECT id FROM products WHERE author_id=?)":""}`,Date.parse(from),Date.parse(to)+DAY-1,...(author?[author]:[]));
 let views=await one(db,"SELECT COUNT(*) n FROM activity WHERE kind='view' AND substr(created_at,1,10)>=? AND substr(created_at,1,10)<=?",from,to);
 let paid=await one(db,"SELECT COUNT(*) n FROM orders WHERE status='paid' AND kind='product' AND substr(created_at,1,10)>=? AND substr(created_at,1,10)<=?",from,to);
 let byCategory=await all(db,`SELECT c.name,SUM(i.amount) amount FROM order_items i JOIN orders o ON o.id=i.order_id JOIN products p ON p.id=i.product_id JOIN categories c ON c.id=p.category_id WHERE o.status='paid' AND substr(o.created_at,1,10)>=? AND substr(o.created_at,1,10)<=?${author?" AND i.author_id=?":""} GROUP BY c.id ORDER BY amount DESC`,from,to,...(author?[author]:[]));
 let byAuthor=author?[]:await all(db,`SELECT u.name,SUM(l.amount) amount FROM ledger l JOIN users u ON u.id=l.author_id WHERE substr(l.created_at,1,10)>=? AND substr(l.created_at,1,10)<=? GROUP BY u.id ORDER BY amount DESC`,from,to);
 let reco=await one(db,`SELECT COALESCE(SUM(CASE WHEN kind='recommendation_click' THEN 1 ELSE 0 END),0) clicks,COALESCE(SUM(CASE WHEN kind='recommendation_conversion' THEN 1 ELSE 0 END),0) conversions FROM activity WHERE ${where}`,from,to);
 return {total,rows,counts,subs,reco,mrr:Math.round(mrr.amount),arr:Math.round(mrr.amount*12),downloads:dl.n,views:views.n,paid:paid.n,byCategory,byAuthor};
}
async function downloadAllowed(db,u,pid){required(u,["client"]);if(!await canAccess(db,u,pid))fail(403,"Você não possui acesso a este arquivo.");}
async function fileDownload(db,bucket,u,token){
 required(u,["client"]);if(!/^[a-f0-9]{64}$/.test(token))fail(404,"Link inválido.");
 let t=await one(db,"SELECT t.*,v.object_key,v.filename,v.mime,p.title,p.category_id,p.download_limit FROM download_tokens t JOIN versions v ON v.id=t.version_id JOIN products p ON p.id=t.product_id WHERE t.token=? AND t.user_id=? AND t.expires>?",await digest(token),u.id,now());
 if(!t)fail(410,"Link expirado ou indisponível.");await downloadAllowed(db,u,t.product_id);
 let object,filename=t.filename,mime=t.mime;
 if(t.object_key.startsWith("seed:")){
  let f=originalFile(t.product_id,t.title,t.category_id-1);filename=f.filename;mime=f.mime;
  object=await bucket.get(t.object_key);
  if(!object){await bucket.put(t.object_key,f.body,{httpMetadata:{contentType:mime}});object=await bucket.get(t.object_key);}
 } else object=await bucket.get(t.object_key);
 if(!object)fail(404,"Arquivo indisponível.");
 let hashed=await digest(token);
 let result=await db.batch([
  stmt(db,`INSERT INTO downloads(user_id,product_id,version_id,created_at) SELECT user_id,product_id,version_id,? FROM download_tokens WHERE token=? AND user_id=? AND expires>? AND (SELECT COUNT(*) FROM downloads WHERE user_id=? AND product_id=?)<?`,now(),hashed,u.id,now(),u.id,t.product_id,t.download_limit),
  stmt(db,"DELETE FROM download_tokens WHERE token=? AND user_id=?",hashed,u.id)
 ]);
 if(!result[0].meta.changes)fail(403,"Limite de downloads atingido ou link utilizado.");
 return new Response(object.body,{headers:{"content-type":mime,"content-disposition":`attachment; filename="${filename.replace(/[^a-zA-Z0-9._-]/g,"_")}"`,"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
}
async function upload(db,bucket,u,req,id){
 required(u,["admin","author"]);let p=await one(db,"SELECT * FROM products WHERE id=?",id);if(!p||u.role==="author"&&p.author_id!==u.id)fail(404,"Produto não encontrado.");
 if(Number(req.headers.get("content-length")??0)>9*1024*1024)fail(413,"Arquivo muito grande.");
 let form=await req.formData(),file=form.get("file");if(!file||typeof file==="string"||file.size>8*1024*1024)fail(400,"Selecione um arquivo de até 8 MB.");
 let ext=file.name.split(".").pop().toLowerCase(),cover=form.get("kind")==="cover";
 let allowed=cover?["png","jpg","jpeg","webp"]:["pdf","csv","txt","svg","xlsx","docx","pptx","zip","html"];
 if(!allowed.includes(ext))fail(400,"Formato não permitido.");
 let version=str(form.get("version"),20);if(!cover&&!/^\d{1,3}\.\d{1,3}$/.test(version))fail(400,"Informe uma versão como 1.1.");
 let key="uploads/"+id+"/"+rand()+"."+ext,mime=cover?({png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp"}[ext]):"application/octet-stream";
 await bucket.put(key,await file.arrayBuffer(),{httpMetadata:{contentType:mime}});
 try{
  if(cover)await run(db,"UPDATE products SET cover_key=? WHERE id=?",key,id);
  else await run(db,"INSERT INTO versions(product_id,version,object_key,filename,mime,notes,created_at) VALUES(?,?,?,?,?,?,?)",id,version,key,str(file.name,100),mime,str(form.get("notes"),300),iso());
 }catch(e){await bucket.delete(key);throw e}
 await audit(db,u,cover?"cover-upload":"version-upload",String(id));return {ok:true};
}
async function productSave(db,u,b){
 required(u,["admin","author"]);let id=b.id?integer(b.id,1,1000000):null,old=id?await one(db,"SELECT * FROM products WHERE id=?",id):null;
 if(id&&(!old||u.role==="author"&&old.author_id!==u.id))fail(404,"Produto não encontrado.");
 let title=str(b.title,100),desc=str(b.description,1000),cat=integer(b.category_id,1,1000000),price=integer(b.price,0,10000000);
 if(!title||!desc)fail(400,"Informe título e descrição.");
 let access=["free","single","subscription"].includes(b.access)?b.access:"single";if(access==="free")price=0;
 let author=u.role==="author"?u.id:integer(b.author_id??old?.author_id??151,151,1000000);
 if(!await one(db,"SELECT id FROM users WHERE id=? AND role='author'",author))fail(400,"Autor inválido.");
 let royalty=u.role==="admin"?integer(b.royalty??70,0,100):old?.royalty??70,level=integer(b.level??1,1,3);
 let status=["published","draft"].includes(b.status)?b.status:"draft";
 let category=await one(db,"SELECT * FROM categories WHERE id=?",cat);if(!category)fail(400,"Categoria inválida.");let subs=JSON.parse(category.subcategories);let sub=str(b.subcategory,60);if(!subs.includes(sub))sub=subs[0];
 let license=str(b.license,500)||"Uso pessoal e comercial em projetos próprios.";
 let bundle=Array.isArray(b.bundle)?[...new Set(b.bundle.map(x=>integer(x,1,1000000)))].filter(x=>x!==id).slice(0,20):[];
 let limit=integer(b.download_limit??20,1,1000);
 if(id)await run(db,"UPDATE products SET title=?,description=?,category_id=?,subcategory=?,author_id=?,price=?,access=?,level=?,license=?,royalty=?,status=?,bundle=?,download_limit=? WHERE id=?",title,desc,cat,sub,author,price,access,level,license,royalty,status,JSON.stringify(bundle),limit,id);
 else {let r=await run(db,"INSERT INTO products(title,description,category_id,subcategory,author_id,price,access,level,license,royalty,status,created_at,bundle,download_limit,cover) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",title,desc,cat,sub,author,price,access,level,license,royalty,status,iso(),JSON.stringify(bundle),limit,now()%10000);id=r.meta.last_row_id;}
 await audit(db,u,"product-save",String(id));return {id};
}
const csvCell=x=>{let s=String(x??"");if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
async function report(db,u,url){
 required(u,["admin","author"]);let from=url.searchParams.get("from")??"1900-01-01",to=url.searchParams.get("to")??"9999-12-31";
 let rows=await all(db,`SELECT event_key,order_id,author_id,amount,kind,created_at FROM ledger WHERE substr(created_at,1,10)>=? AND substr(created_at,1,10)<=?${u.role==="author"?" AND author_id=?":""} ORDER BY created_at`,from,to,...(u.role==="author"?[u.id]:[]));
 if(url.searchParams.get("format")==="pdf"){let body=pdfDocument(["Alvedrio | Relatorio financeiro",from+" a "+to,"Total: R$ "+(rows.reduce((a,r)=>a+r.amount,0)/100).toFixed(2),"",...rows.map(r=>r.created_at.slice(0,10)+" | #"+r.order_id+" | "+r.kind+" | R$ "+(r.amount/100).toFixed(2))]);return new Response(body,{headers:{"content-type":"application/pdf","content-disposition":'attachment; filename="alvedrio-relatorio.pdf"',"cache-control":"no-store"}})}
 let body="Evento;Pedido;Autor;Centavos;Tipo;Data\r\n"+rows.map(r=>[r.event_key,r.order_id,r.author_id,r.amount,r.kind,r.created_at].map(csvCell).join(";")).join("\r\n");
 return new Response("\ufeff"+body,{headers:{"content-type":"text/csv; charset=utf-8","content-disposition":'attachment; filename="alvedrio-relatorio.csv"',"cache-control":"no-store"}});
}
export async function handle(req,env){
 try{
  let db=env.DB,bucket=env.BUCKET;if(!db||!bucket)return json({error:"Armazenamento indisponível."},503);
  let url=new URL(req.url),path=url.pathname.replace(/^\/api\/?/,"").split("/").filter(Boolean),[action,id]=path;
  if(req.method!=="GET"){
   let origin=req.headers.get("origin");if(!origin||origin!==(env.ALLOWED_ORIGIN??url.origin))fail(403,"Origem não autorizada.");
  }
  if(action==="init"&&req.method==="POST")return json(env.DEMO_MODE==="true"?await seedStep(db):{done:true,progress:100});
  if(!await one(db,"SELECT value FROM settings WHERE key='seed-v1'"))return json({error:"Preparando o acervo."},503);
  let u=await userOf(db,req);
  if(u?.role==="client"){
   let due=await one(db,"SELECT * FROM subscriptions WHERE user_id=? AND end<=? AND status IN ('active','trial','canceling')",u.id,now());
   if(due?.status==="canceling")await run(db,"UPDATE subscriptions SET status='cancelled' WHERE id=? AND status='canceling'",due.id);
   else if(due)await subscription(db,u,{action:"renew",key:"auto_"+due.id+"_"+due.end,planId:due.plan_id,cycle:due.cycle});
  }
  if(action==="cover"&&req.method==="GET"){
   let p=await one(db,"SELECT * FROM products WHERE id=?",integer(id,1,1000000));if(!p||p.status!=="published"&&!(u&&(u.role==="admin"||u.role==="author"&&p.author_id===u.id)))fail(404,"Capa não encontrada.");
   if(p.cover_key){let o=await bucket.get(p.cover_key);if(o)return new Response(o.body,{headers:{"content-type":o.httpMetadata?.contentType??"image/png","cache-control":p.status==="published"?"public,max-age=300":"private,no-store","x-content-type-options":"nosniff"}})}
   return new Response(coverSvg(p.cover||p.id,p.title,p.category_id-1),{headers:{"content-type":"image/svg+xml; charset=utf-8","cache-control":p.status==="published"?"public,max-age=3600":"private,no-store","x-content-type-options":"nosniff"}});
  }
  if(action==="download"&&req.method==="GET")return await fileDownload(db,bucket,u,id??"");
  if(action==="state"&&req.method==="GET")return json(await state(db,u,url));
  if(action==="report"&&req.method==="GET")return await report(db,u,url);
  if(action==="product"&&req.method==="GET"){
   let p=await one(db,"SELECT * FROM products WHERE id=? AND status='published'",integer(id,1,1000000));if(!p)fail(404,"Produto não encontrado.");
   let samples=[
    [["Direção","Conceito visual"],["Composição","Grade e hierarquia"],["Aplicação","Paleta e tipografia"]],
    [["Entrada","Receitas"],["Saída","Despesas"],["Saldo","Resultado calculado"]],
    [["Slide 01","Contexto"],["Slide 02","Objetivo"],["Slide 03","Proposta"]],
    [["Seção 01","Contexto"],["Seção 02","Responsáveis"],["Seção 03","Entregas"]],
    [["Peça 01","Abertura"],["Peça 02","Mensagem"],["Peça 03","Chamada"]],
    [["Estudo 01","Formas"],["Estudo 02","Cores"],["Estudo 03","Composição"]],
    [["Etapa 01","Planejar"],["Etapa 02","Executar"],["Etapa 03","Revisar"]],
    [["Análise","Público"],["Estratégia","Canais"],["Medição","Indicadores"]]
   ];
   return json({product:productCopy(p),sample:samples[(p.category_id-1)%8],access:u?.role==="client"?await canAccess(db,u,p.id):false,reviews:await all(db,"SELECT r.rating,r.body,r.created_at,u.name FROM reviews r JOIN users u ON u.id=r.user_id WHERE product_id=? ORDER BY r.id DESC LIMIT 50",p.id),versions:await all(db,"SELECT id,version,notes,created_at FROM versions WHERE product_id=? ORDER BY id DESC",p.id)});
  }
  if(action==="receipt"&&req.method==="GET"){
   required(u);let o=await one(db,"SELECT * FROM orders WHERE id=?",integer(id,1,10000000));if(!o||u.role!=="admin"&&o.user_id!==u.id)fail(404,"Pedido não encontrado.");
   let lines=await all(db,"SELECT title,amount FROM order_items WHERE order_id=?",o.id);
   return new Response(pdfDocument(["Alvedrio | Comprovante de pedido #"+o.id,"Data: "+o.created_at.slice(0,10),"Estado: "+o.status,"Metodo: "+o.method,"",...lines.map(l=>l.title+" - R$ "+(l.amount/100).toFixed(2)),"","Total: R$ "+(o.total/100).toFixed(2)]),{headers:{"content-type":"application/pdf","content-disposition":'attachment; filename="pedido-'+o.id+'.pdf"',"cache-control":"no-store"}});
  }
  if(req.method!=="POST")fail(405,"Método não permitido.");
  if(action==="upload")return json(await upload(db,bucket,u,req,integer(id,1,1000000)));
  if(Number(req.headers.get("content-length")??0)>100000)fail(413,"Solicitação muito grande.");
  let b=await req.json();
  if(action==="demo-login"){
   if(env.DEMO_MODE!=="true")fail(404,"Ação não encontrada.");
   let ids={client:1,author:151,admin:161},uid=ids[b.role];if(!uid)fail(400,"Perfil inválido.");
   let du=await one(db,"SELECT * FROM users WHERE id=? AND role=?",uid,b.role);if(!du)fail(404,"Perfil indisponível.");
   return logIn(db,du,req);
  }
  if(action==="login"||action==="register"){
   let email=str(b.email,254).toLowerCase(),pw=String(b.password??"");
   let ip=req.headers.get("cf-connecting-ip")??"local",rk=await digest("ip:"+ip),t=now();
   await run(db,"INSERT INTO rate_limits(key,count,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until<? THEN 1 ELSE count+1 END,until=CASE WHEN until<? THEN excluded.until ELSE until END",rk,t+600000,t,t);
   if(Math.random()<0.02)await db.batch([stmt(db,"DELETE FROM rate_limits WHERE until<?",t),stmt(db,"DELETE FROM sessions WHERE expires<?",t),stmt(db,"DELETE FROM download_tokens WHERE expires<?",t)]);
   let rate=await one(db,"SELECT count FROM rate_limits WHERE key=?",rk);if(rate.count>500)fail(429,"Muitas tentativas. Aguarde dez minutos.");
   let ek=await digest("email:"+email);
   await run(db,"INSERT INTO rate_limits(key,count,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until<? THEN 1 ELSE count+1 END,until=CASE WHEN until<? THEN excluded.until ELSE until END",ek,t+600000,t,t);
   if((await one(db,"SELECT count FROM rate_limits WHERE key=?",ek)).count>12)fail(429,"Muitas tentativas. Aguarde dez minutos.");
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||pw.length<8||pw.length>128)fail(400,"Informe e-mail válido e senha de pelo menos 8 caracteres.");
   let account=await one(db,"SELECT * FROM users WHERE email=?",email);
   if(action==="register"){
    if(account)fail(409,"E-mail já cadastrado.");let name=str(b.name,80);if(!name)fail(400,"Informe seu nome.");
    let hash=await passwordHash(pw);await run(db,"INSERT INTO users(name,email,role,password,created_at) VALUES(?,?,'client',?,?)",name,email,hash,iso());account=await one(db,"SELECT * FROM users WHERE email=?",email);
   }else{
    let demo=env.DEMO_MODE==="true"&&account&&[1,151,161].includes(account.id)&&pw==="Alvedrio2026!";
    let valid=account?.password&&(await passwordHash(pw,account.password.split(":")[0]))===account.password;
    if(!demo&&!valid)fail(401,"E-mail ou senha inválidos.");
   }
   await run(db,"DELETE FROM rate_limits WHERE key=?",ek);
   return logIn(db,account,req);
  }
  if(action==="logout"){
   let tok=cookie(req,"alv_session");if(tok)await run(db,"DELETE FROM sessions WHERE token=?",await digest(tok));
   return json({ok:true},200,{"set-cookie":"alv_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure"});
  }
  required(u);
  if(action==="validate-coupon"){let c=await one(db,"SELECT * FROM coupons WHERE code=? AND active=1",str(b.code,30).toUpperCase());if(!c)fail(400,"Cupom inválido.");return json({percent:c.percent});}
  if(action==="checkout")return json(await checkout(db,u,b));
  if(action==="order"){
   return json(await settle(db,u,integer(b.id,1,10000000),str(b.status,20)));
  }
  if(action==="subscription"){
   if(b.action==="delinquent"){
    required(u,["client"]);let s=await one(db,"SELECT * FROM subscriptions WHERE user_id=?",u.id);if(!s)fail(404,"Assinatura não encontrada.");
    let k=str(b.key,100);if(!/^[a-zA-Z0-9_-]{8,100}$/.test(k))fail(400,"Identificador inválido.");
    let p=await one(db,"SELECT * FROM plans WHERE id=?",s.plan_id),idem="late:"+u.id+":"+k;
    await db.batch([stmt(db,"INSERT OR IGNORE INTO orders(user_id,total,status,method,kind,created_at,idempotency) VALUES(?,?,'pending','simulado','subscription',?,?)",u.id,s.cycle==="annual"?p.annual:p.monthly,iso(),idem),stmt(db,"UPDATE subscriptions SET status='suspended' WHERE user_id=?",u.id)]);
    await audit(db,u,"delinquent","Assinatura suspensa por inadimplência");return json({ok:true});
   }
   return json(await subscription(db,u,b));
  }
  if(action==="favorite"){
   required(u,["client"]);let pid=integer(b.id,1,1000000);
   if(!await one(db,"SELECT id FROM products WHERE id=? AND status='published'",pid))fail(404,"Produto não encontrado.");
   if(b.enabled)await run(db,"INSERT OR IGNORE INTO favorites VALUES(?,?)",u.id,pid);else await run(db,"DELETE FROM favorites WHERE user_id=? AND product_id=?",u.id,pid);
   return json({ok:true});
  }
  if(action==="event"){
   let kind=["view","recommendation_click"].includes(b.kind)?b.kind:"view",pid=integer(b.id,1,1000000);
   await run(db,"INSERT INTO activity(user_id,product_id,kind,created_at) SELECT ?,id,?,? FROM products WHERE id=? AND status='published'",u.id,kind,iso(),pid);return json({ok:true});
  }
  if(action==="download-link"){
   required(u,["client"]);let pid=integer(b.id,1,1000000);await downloadAllowed(db,u,pid);
   let ver=b.versionId?await one(db,"SELECT * FROM versions WHERE id=? AND product_id=?",integer(b.versionId,1,10000000),pid):await one(db,"SELECT * FROM versions WHERE product_id=? ORDER BY id DESC LIMIT 1",pid);
   if(!ver)fail(404,"Versão indisponível.");let p=await one(db,"SELECT download_limit FROM products WHERE id=?",pid);
   let count=await one(db,"SELECT COUNT(*) n FROM downloads WHERE user_id=? AND product_id=?",u.id,pid);if(count.n>=p.download_limit)fail(403,"Limite de downloads atingido.");
   let token=rand();await run(db,"INSERT INTO download_tokens VALUES(?,?,?,?,?)",await digest(token),u.id,pid,ver.id,now()+60000);
   return json({url:"/api/download/"+token,expiresIn:60});
  }
  if(action==="review"){
   required(u,["client"]);let pid=integer(b.id,1,1000000);if(!await canAccess(db,u,pid))fail(403,"Adquira acesso antes de avaliar.");
   let rating=integer(b.rating,1,5),body=str(b.body,500);if(!body)fail(400,"Escreva sua avaliação.");
   await run(db,"INSERT INTO reviews(user_id,product_id,rating,body,created_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,product_id) DO UPDATE SET rating=excluded.rating,body=excluded.body,created_at=excluded.created_at",u.id,pid,rating,body,iso());return json({ok:true});
  }
  if(action==="product-save")return json(await productSave(db,u,b));
  if(action==="profile"){
   let name=str(b.name,80);if(!name)fail(400,"Informe seu nome.");
   if(b.password){if(env.SANDBOX&&[1,151,161].includes(u.id))fail(400,"A senha do perfil de demonstração é fixa.");let account=await one(db,"SELECT password FROM users WHERE id=?",u.id);if(!account.password||!b.currentPassword||(await passwordHash(String(b.currentPassword),account.password.split(":")[0]))!==account.password)fail(403,"Senha atual inválida.");if(String(b.password).length<8||String(b.password).length>128)fail(400,"Senha inválida.");await db.batch([stmt(db,"UPDATE users SET name=?,password=? WHERE id=?",name,await passwordHash(String(b.password)),u.id),stmt(db,"DELETE FROM sessions WHERE user_id=?",u.id)]);}
   else await run(db,"UPDATE users SET name=? WHERE id=?",name,u.id);return json({ok:true});
  }
  if(action==="notifications"){
   await run(db,"UPDATE notifications SET read=1 WHERE user_id=?",u.id);return json({ok:true});
  }
  if(action==="payout"){
   required(u,["author"]);let balance=await one(db,"SELECT COALESCE(SUM(amount),0) n FROM ledger WHERE author_id=?",u.id),paid=await one(db,"SELECT COALESCE(SUM(amount),0) n FROM payouts WHERE author_id=? AND status='simulated'",u.id),amount=balance.n-paid.n;
   if(amount<=0)fail(409,"Sem saldo disponível.");
   await run(db,`INSERT INTO payouts(author_id,amount,created_at,status)
    SELECT ?, (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE author_id=?)-(SELECT COALESCE(SUM(amount),0) FROM payouts WHERE author_id=? AND status='simulated'), ?, 'simulated'
    WHERE (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE author_id=?)>(SELECT COALESCE(SUM(amount),0) FROM payouts WHERE author_id=? AND status='simulated')`,u.id,u.id,u.id,iso(),u.id,u.id);
   await audit(db,u,"payout","Repasse registrado");return json({ok:true});
  }
  required(u,["admin"]);
  if(action==="admin-subscription"){
   let sid=integer(b.id,1,10000000),status=str(b.status,20);if(!["suspended","active","cancelled","canceling"].includes(status))fail(400,"Estado inválido.");
   await run(db,"UPDATE subscriptions SET status=?,cancel_at_end=? WHERE id=?",status,status==="canceling"?1:0,sid);await audit(db,u,"subscription-admin",String(sid));return json({ok:true});
  }
  if(action==="admin-user"){
   let uid=integer(b.id,1,1000000);if(env.SANDBOX&&[1,151,161].includes(uid))fail(400,"O perfil de demonstração é fixo.");if(uid===u.id)fail(400,"Não altere seu próprio perfil por esta ação.");
   if(!["client","author","admin"].includes(b.role))fail(400,"Perfil inválido.");
   let target=await one(db,"SELECT password FROM users WHERE id=?",uid);if(!target?.password&&env.DEMO_MODE!=="true")fail(400,"Conta sem acesso interativo.");
   await db.batch([stmt(db,"UPDATE users SET role=? WHERE id=?",b.role,uid),stmt(db,"DELETE FROM sessions WHERE user_id=?",uid)]);await audit(db,u,"role-update",String(uid));return json({ok:true});
  }
  if(action==="coupon"){
   let code=str(b.code,30).toUpperCase();if(!/^[A-Z0-9_-]{3,30}$/.test(code))fail(400,"Código inválido.");
   let pct=integer(b.percent,1,100);await run(db,"INSERT INTO coupons(code,percent,active) VALUES(?,?,?) ON CONFLICT(code) DO UPDATE SET percent=excluded.percent,active=excluded.active",code,pct,b.active===false?0:1);await audit(db,u,"coupon",code);return json({ok:true});
  }
  if(action==="moderate"){
   await run(db,"DELETE FROM reviews WHERE id=?",integer(b.id,1,10000000));await audit(db,u,"review-remove",String(b.id));return json({ok:true});
  }
  if(action==="category"){
   let cid=b.id?integer(b.id,1,1000000):null,name=str(b.name,60),subs=Array.isArray(b.subcategories)?b.subcategories.map(x=>str(x,60)).filter(Boolean).slice(0,12):[];
   if(!name||!subs.length)fail(400,"Informe nome e subcategorias.");if(cid)await run(db,"UPDATE categories SET name=?,subcategories=? WHERE id=?",name,JSON.stringify(subs),cid);else await run(db,"INSERT INTO categories(name,subcategories) VALUES(?,?)",name,JSON.stringify(subs));await audit(db,u,"category",name);return json({ok:true});
  }
  if(action==="config"){
   let key=str(b.key,40);if(!["support","platform_name"].includes(key))fail(400,"Configuração inválida.");
   await run(db,"INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value","config:"+key,str(b.value,200));await audit(db,u,"config",key);return json({ok:true});
  }
  fail(404,"Ação não encontrada.");
 }catch(e){if(e instanceof Err)return json({error:e.message},e.status);console.error("Alvedrio API:",e?.message??"erro");return json({error:"Não foi possível concluir a operação. Tente novamente."},500)}
}
