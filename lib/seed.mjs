import {categories,titles} from "./art.mjs";
const names=["Marina Costa","Lucas Azevedo","Ana Bezerra","Rafael Nunes","Clara Duarte","Pedro Lima","Beatriz Melo","João Teixeira","Luiza Prado","Miguel Rocha"];
const surnames=["Almeida","Barbosa","Carvalho","Dias","Ferreira","Gomes","Mendes","Oliveira","Pereira","Santos","Vieira","Monteiro","Ribeiro","Silva","Freitas"];
const first=["Camila","Daniel","Isabela","Felipe","Júlia","André","Larissa","Bruno","Renata","Thiago"];
export async function seedStep(db) {
 if(await db.prepare("SELECT value FROM settings WHERE key='seed-v1'").first())return {done:true};
 return seed(db);
}
async function seed(db) {
 const q=[];const add=(sql,...v)=>q.push([sql,v]);
 const now=Date.now(),iso=new Date(now).toISOString(), day=86400000;
 for(let i=1;i<=150;i++){let name=first[(i-1)%10]+" "+surnames[Math.floor((i-1)/10)];add("INSERT OR IGNORE INTO users(id,name,email,role,created_at) VALUES(?,?,?,?,?)",i,name,i===1?"cliente@alvedrio.demo":`cliente${i}@alvedrio.demo`,"client",iso);}
 names.forEach((n,i)=>add("INSERT OR IGNORE INTO users(id,name,email,role,created_at) VALUES(?,?,?,?,?)",151+i,n,i===0?"autor@alvedrio.demo":`autor${i+1}@alvedrio.demo`,"author",iso));
 add("INSERT OR IGNORE INTO users(id,name,email,role,created_at) VALUES(?,?,?,?,?)",161,"Administração Alvedrio","admin@alvedrio.demo","admin",iso);
 categories.forEach(([name,subs],i)=>add("INSERT OR IGNORE INTO categories VALUES(?,?,?)",i+1,name,JSON.stringify(subs)));
 let id=0;
 titles.forEach((list,c)=>list.forEach((title,j)=>{
  id++;let access=id===60?"single":id%9===0?"free":id%3===0?"subscription":"single",price=id===1?10000:access==="free"?0:2900+(id*13%9)*500;
  let created=new Date(now-(id*5%240)*day).toISOString(),author=151+(id-1)%10,level=1+id%3;
  add("INSERT OR IGNORE INTO products(id,title,description,category_id,subcategory,author_id,price,access,level,license,royalty,cover,created_at,bundle) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",id,title,`Recurso original para ${categories[c][0].toLowerCase()}, com estrutura prática para adaptar ao seu trabalho. Inclui arquivo editável e orientações de uso.`,c+1,categories[c][1][j%3],author,price,access,level,"Uso pessoal e comercial em projetos próprios. Redistribuição do arquivo original proibida.",70,id,created,id===60?"[1,2,3]":"[]");
  let f=String(id).padStart(2,"0");add("INSERT OR IGNORE INTO versions(product_id,version,object_key,filename,mime,notes,created_at) VALUES(?,?,?,?,?,?,?)",id,"1.0","seed:"+id,"recurso-"+f,"application/octet-stream","Versão inicial",created);
 }));
 [["Essencial",1,2900,29000,7,"Recursos digitais para começar seu acervo."],["Studio",2,5900,59000,7,"Mais recursos para sua rotina criativa."],["Integral",3,9900,99000,7,"Acesso a todas as coleções por assinatura."]].forEach((p,i)=>add("INSERT OR IGNORE INTO plans VALUES(?,?,?,?,?,?,?)",i+1,...p));
 ["CRIAR10","ACERVO15","ESTUDIO20","NOVO10","DESIGN15","PLANO10","ALVE20","MATERIAIS15","BEMVINDO10","COLECAO20"].forEach((c,i)=>add("INSERT OR IGNORE INTO coupons(code,percent) VALUES(?,?)",c,[10,15,20][i%3]));
 for(let i=1;i<=75;i++){
  let end=now+(i%35-5)*day,start=end-30*day,st=i%13===0?"suspended":end<now?"expired":"active";
  add("INSERT OR IGNORE INTO subscriptions(user_id,plan_id,cycle,status,start,end,trial_used) VALUES(?,?,?,?,?,?,?)",i,1+i%3,"monthly",st,start,end,1);
 }
 for(let i=1;i<=500;i++){
  let u=1+(i*17%150),p=1+(i*7%60),cat=categories.findIndex((_,ci)=>{let before=titles.slice(0,ci).flat().length;return p>before&&p<=before+titles[ci].length}),title=titles.flat()[p-1],author=151+(p-1)%10;
  let amount=p===1?10000:2900+(p*13%9)*500;if(p%9===0)amount=0;
  let status=i%29===0?"refunded":i%31===0?"pending":i%37===0?"declined":"paid";
  let recurring=i%7===0;
  if(recurring)amount=[2900,5900,9900][i%3];
  let date=new Date(now-(500-i)*0.72*day).toISOString();
  add("INSERT OR IGNORE INTO orders(id,user_id,total,status,method,kind,created_at,idempotency) VALUES(?,?,?,?,?,?,?,?)",i,u,amount,status,["pix","card","boleto"][i%3],recurring?"subscription":"product",date,"seed-order-"+i);
  add("INSERT OR IGNORE INTO order_items(id,order_id,product_id,title,author_id,amount,royalty) VALUES(?,?,?,?,?,?,?)",i,i,recurring?null:p,recurring?"Plano "+["Essencial","Studio","Integral"][i%3]:title,recurring?null:author,amount,recurring?0:70);
 }
 for(let i=1;i<=120;i++){
  let p=1+(i*7%60),u=1+(i*17%150);
  add("INSERT OR IGNORE INTO reviews(user_id,product_id,rating,body,created_at) VALUES(?,?,?,?,?)",u,p,4+i%2,["Material bem organizado e fácil de adaptar.","A estrutura ajudou no meu projeto.","Gostei da apresentação e dos exemplos."][i%3],new Date(now-i*day).toISOString());
 }
 for(let i=1;i<=20;i++)add("INSERT OR IGNORE INTO favorites VALUES(?,?)",1,1+i*2);
 add("INSERT OR IGNORE INTO notifications(id,user_id,message,created_at) VALUES(?,?,?,?)",1,1,"Bem-vindo ao seu acervo Alvedrio.",iso);
 const progress=await db.prepare("SELECT value FROM settings WHERE key='seed-progress'").first();
 const offset=Number(progress?.value??0),end=Math.min(offset+35,q.length);
 if(end>offset)await db.batch([...q.slice(offset,end).map(([sql,v])=>db.prepare(sql).bind(...v)),db.prepare("INSERT INTO settings(key,value) VALUES('seed-progress',?) ON CONFLICT(key) DO UPDATE SET value=CAST(MAX(CAST(settings.value AS INTEGER),CAST(excluded.value AS INTEGER)) AS TEXT)").bind(String(end))]);
 if(end<q.length)return {done:false,progress:Math.round(end/q.length*100)};
 await db.batch([
  db.prepare(`INSERT OR IGNORE INTO ledger(event_key,order_id,author_id,amount,kind,created_at) SELECT 'sale-a-'||i.id,o.id,i.author_id,(i.amount*i.royalty)/100,'royalty',o.created_at FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.idempotency LIKE 'seed-order-%' AND o.status IN ('paid','refunded') AND i.author_id IS NOT NULL`),
  db.prepare(`INSERT OR IGNORE INTO ledger(event_key,order_id,author_id,amount,kind,created_at) SELECT 'sale-p-'||i.id,o.id,NULL,CASE WHEN i.author_id IS NULL THEN i.amount ELSE i.amount-(i.amount*i.royalty)/100 END,'commission',o.created_at FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.idempotency LIKE 'seed-order-%' AND o.status IN ('paid','refunded')`),
  db.prepare(`INSERT OR IGNORE INTO ledger(event_key,order_id,author_id,amount,kind,created_at) SELECT 'refund-a-'||i.id,o.id,i.author_id,-((i.amount*i.royalty)/100),'refund',o.created_at FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.idempotency LIKE 'seed-order-%' AND o.status='refunded'`),
  db.prepare(`INSERT OR IGNORE INTO ledger(event_key,order_id,author_id,amount,kind,created_at) SELECT 'refund-p-'||i.id,o.id,NULL,-(CASE WHEN i.author_id IS NULL THEN i.amount ELSE i.amount-(i.amount*i.royalty)/100 END),'refund',o.created_at FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.idempotency LIKE 'seed-order-%' AND o.status='refunded'`),
  db.prepare(`INSERT OR IGNORE INTO activity(id,user_id,product_id,kind,created_at) SELECT id,user_id,(SELECT product_id FROM order_items WHERE order_id=orders.id LIMIT 1),'view',created_at FROM orders WHERE idempotency LIKE 'seed-order-%' AND kind='product'`),
  db.prepare(`INSERT OR IGNORE INTO downloads(id,user_id,product_id,version_id,created_at) SELECT o.id,o.user_id,i.product_id,v.id,CAST(strftime('%s',o.created_at) AS INTEGER)*1000 FROM orders o JOIN order_items i ON i.order_id=o.id JOIN versions v ON v.product_id=i.product_id WHERE o.idempotency LIKE 'seed-order-%' AND o.status='paid' AND o.id%3=0`),
  db.prepare(`INSERT OR IGNORE INTO activity(id,user_id,product_id,kind,created_at) SELECT 1000+o.id,o.user_id,i.product_id,'recommendation_click',o.created_at FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.idempotency LIKE 'seed-order-%' AND o.status='paid' AND i.product_id IS NOT NULL AND o.id%5=0`),
  db.prepare(`INSERT OR IGNORE INTO activity(id,user_id,product_id,kind,created_at,order_id) SELECT 2000+o.id,o.user_id,i.product_id,'recommendation_conversion',o.created_at,o.id FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.idempotency LIKE 'seed-order-%' AND o.status='paid' AND i.product_id IS NOT NULL AND o.id%10=0`),
  db.prepare("INSERT OR IGNORE INTO settings VALUES('seed-v1','complete')")
 ]);
 return {done:true};
}
