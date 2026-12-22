import {categories,titles} from "../lib/art.mjs";
export function catalogStatements() {
 const q=[],add=(sql,...params)=>q.push({sql,params});
 const date="2026-01-01T00:00:00.000Z";
 const names=["Marina Costa","Lucas Azevedo","Ana Bezerra","Rafael Nunes","Clara Duarte","Pedro Lima","Beatriz Melo","João Teixeira","Luiza Prado","Miguel Rocha"];
 names.forEach((name,i)=>add("INSERT OR IGNORE INTO users(id,name,email,role,created_at) VALUES(?,?,?,'author',?)",151+i,name,"catalogo-autor-"+(i+1)+"@alvedrio.invalid",date));
 categories.forEach(([name,subs],i)=>add("INSERT OR IGNORE INTO categories VALUES(?,?,?)",i+1,name,JSON.stringify(subs)));
 let id=0;
 titles.forEach((list,c)=>list.forEach((title,j)=>{
  id++;let access=id%9===0?"free":id%3===0?"subscription":"single",price=access==="free"?0:2900+(id*13%9)*500;
  add("INSERT OR IGNORE INTO products(id,title,description,category_id,subcategory,author_id,price,access,level,license,royalty,cover,created_at,bundle) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
   id,title,"Recurso original para "+categories[c][0].toLowerCase()+", com estrutura prática e orientações de uso.",c+1,categories[c][1][j%3],151+(id-1)%10,price,access,1+id%3,"Uso pessoal e comercial em projetos próprios. Redistribuição proibida.",70,id,date,id===60?"[1,2,3]":"[]");
  add("INSERT OR IGNORE INTO versions(product_id,version,object_key,filename,mime,notes,created_at) VALUES(?,?,?,?,?,?,?)",id,"1.0","seed:"+id,"recurso-"+id,"application/octet-stream","Versão inicial",date);
 }));
 [["Essencial",1,2900,29000,7,"Recursos digitais para começar seu acervo."],["Studio",2,5900,59000,7,"Mais recursos para sua rotina criativa."],["Integral",3,9900,99000,7,"Acesso a todas as coleções por assinatura."]].forEach((p,i)=>add("INSERT OR IGNORE INTO plans VALUES(?,?,?,?,?,?,?)",i+1,...p));
 return q;
}
