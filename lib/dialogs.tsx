// @ts-nocheck
"use client";
import {useEffect,useRef,useState} from "react";
import {X,UserRound,ShieldCheck,PenTool,ShoppingBag,Heart,Download,Star,ArrowRight,LockKeyhole,CheckCircle2,FileText,Upload,Save,AlertCircle,KeyRound,BookOpen} from "lucide-react";
import {api,money,date,labels,keygen,Logo,Cover} from "./common";
import {demoAccounts,demoPassword} from "./demo-accounts.mjs";
function Modal({title,close,children,wide=false}){
 let ref=useRef();useEffect(()=>{let prev=document.activeElement;document.body.style.overflow="hidden";ref.current?.focus();let fn=e=>{if(e.key==="Escape")close();if(e.key==="Tab"){let a=[...ref.current.querySelectorAll("button:not(:disabled),input:not(:disabled),select,textarea,a[href]")];if(!a.length)return;if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus()}}};document.addEventListener("keydown",fn);return()=>{document.body.style.overflow="";document.removeEventListener("keydown",fn);prev?.focus?.()}},[]);
 return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&close()}><section className={"modal "+(wide?"wide":"")} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}><div className="modal-head"><h2>{title}</h2><button className="icon-button" aria-label="Fechar" onClick={close}><X/></button></div>{children}</section></div>
}
function ErrorBox({error}){return error?<p className="form-error" role="alert"><AlertCircle size={18}/>{error}</p>:null}
function Login({s,refresh,setModal,modal,go,notify}){
 let [mode,setMode]=useState("login"),[name,setName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[demoRole,setDemoRole]=useState(null);
 function selectDemo(role){setMode("login");setDemoRole(role);setEmail(demoAccounts[role].email);setPassword(demoPassword);setError("");}
 async function run(path,data){setBusy(true);setError("");try{let r=await api(path,data);await refresh();if(modal.next)setModal(modal.next);else{setModal(null);go("painel")}notify("Sessão iniciada. "+r.user.name)}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <><div className="login-intro"><Logo small/><p>Acesse seu espaço no Alvedrio.</p></div>
 <div className="demo-label">Acesso de demonstração</div><p className="hint">Escolha um perfil para preencher as credenciais de uma área isolada.</p><div className="demo-roles">
 {[["client","Cliente",UserRound],["author","Autor",PenTool],["admin","Administrador",ShieldCheck]].map(([role,label,Icon])=><button type="button" className={"demo-role "+(demoRole===role?"selected":"")} aria-pressed={demoRole===role} key={role} disabled={busy} onClick={()=>selectDemo(role)}><Icon size={22}/><span>{label}</span><ArrowRight size={16}/></button>)}</div>
 <div className="divider"><span>ou use sua conta</span></div>
 <form className="form-stack" onSubmit={e=>{e.preventDefault();run(demoRole&&mode==="login"?"demo/login":mode,{name,email,password,role:demoRole})}}>
 {mode==="register"&&<label>Nome<input required value={name} onChange={e=>setName(e.target.value)}/></label>}
 <label>E-mail<input type="email" required value={email} onChange={e=>{setEmail(e.target.value);setDemoRole(null)}} autoComplete="email"/></label>
 <label>Senha<input type="password" minLength={8} required value={password} onChange={e=>{setPassword(e.target.value);setDemoRole(null)}} autoComplete={mode==="login"?"current-password":"new-password"}/></label>
 <ErrorBox error={error}/><button className="primary" disabled={busy}>{busy?"Aguarde...":mode==="login"?"Entrar":"Criar conta"} <ArrowRight size={17}/></button></form>
 <button className="text-action centered" onClick={()=>{setMode(mode==="login"?"register":"login");setDemoRole(null);setEmail("");setPassword("");setError("")}}>{mode==="login"?"Criar conta de cliente":"Já tenho uma conta"}</button>
</>
}
export async function download(id,versionId){let r=await api("download-link",{id,versionId});let a=document.createElement("a");a.href=r.url;a.download="";document.body.appendChild(a);a.click();a.remove()}
function ProductDetail({id,s,setModal,add,favorite,notify,refresh,openProduct}){
 let [data,setData]=useState(null),[error,setError]=useState(""),[rating,setRating]=useState(5),[body,setBody]=useState(""),[version,setVersion]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{api("product/"+id).then(d=>{setData(d);setVersion(String(d.versions[0]?.id??""))}).catch(e=>setError(e.message))},[id,s.user?.id]);
 if(!data)return <p>{error||"Carregando produto..."}</p>;
 let p=s.products.find(x=>x.id===id)??data.product;
 async function get(){setBusy(true);try{await download(id,+version);await refresh();notify("Download autorizado.")}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function review(e){e.preventDefault();try{await api("review",{id,rating:+rating,body});await refresh();setBody("");setData(await api("product/"+id));notify("Avaliação registrada.")}catch(e){setError(e.message)}}
 return <><div className="detail-layout"><div><Cover p={p} className="detail-cover"/><div className="preview-caption"><BookOpen size={16}/> Prévia do recurso</div></div><div className="detail-copy">
 <div className="kicker">{p.category} · {labels[p.access]}</div><h3>{p.title}</h3><p className="byline">por {p.author}</p><p>{p.description}</p><div className="detail-price">{p.access==="free"?"Gratuito":p.access==="subscription"?"Plano nível "+p.level:money(p.price)}</div>
 {data.access?<><label className="field">Versão<select value={version} onChange={e=>setVersion(e.target.value)}>{data.versions.map(v=><option key={v.id} value={v.id}>{v.version} · {v.notes}</option>)}</select></label><button className="primary" disabled={busy||!version} onClick={get}><Download size={18}/> Baixar arquivo</button></>:
 p.access==="subscription"?<button className="primary" onClick={()=>setModal({type:"plan",id:Math.max(1,p.level)})}>Ver plano compatível</button>:
 <button className="primary" onClick={()=>{add(id);setModal({type:"cart"})}}><ShoppingBag size={18}/> Adicionar ao carrinho</button>}
 <button className="secondary" onClick={()=>favorite(id)}><Heart size={17}/> Favoritar</button>
 <div className="license"><ShieldCheck size={18}/><span>{p.license}</span></div></div></div>
 <details className="sample-preview"><summary>Ver amostra do conteúdo</summary><div className="sample-grid">{(data.sample??[]).map((x,i)=><div key={i}><small>{x[0]}</small><strong>{x[1]}</strong></div>)}</div></details>
 {JSON.parse(p.bundle??"[]").length>0&&<><h3 className="subheading">Incluído no pacote</h3><div className="item-actions">{JSON.parse(p.bundle).map(n=><button className="secondary compact" key={n} onClick={()=>openProduct(n)}>{s.products.find(x=>x.id===n)?.title??"Recurso "+n}</button>)}</div></>}
 <h3 className="subheading">Avaliações</h3><div className="review-list">{data.reviews.length?data.reviews.slice(0,5).map((r,i)=><div className="review-card" key={i}><strong>{r.name}</strong><span className="rating"><Star size={14} fill="currentColor"/> {r.rating}</span><p>{r.body}</p></div>):<p className="hint">Ainda não há avaliações.</p>}</div>
 {data.access&&s.user?.role==="client"&&<form className="form-stack" onSubmit={review}><label>Sua nota<select value={rating} onChange={e=>setRating(+e.target.value)}>{[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label><label>Comentário<textarea required value={body} onChange={e=>setBody(e.target.value)} maxLength={500}/></label><button className="secondary">Publicar avaliação</button></form>}<ErrorBox error={error}/></>
}
function Cart({s,cart,setCart,setModal,refresh,notify,go}){
 let [coupon,setCoupon]=useState(""),[discount,setDiscount]=useState(0),[method,setMethod]=useState("pix"),[status,setStatus]=useState("paid"),[error,setError]=useState(""),[busy,setBusy]=useState(false),[order,setOrder]=useState(null);let key=useRef(keygen());
 let items=cart.map(id=>s.products.find(p=>p.id===id)).filter(Boolean),total=items.reduce((n,p)=>n+Math.round(p.price*(100-discount)/100),0);
 function resetKey(){key.current=keygen()}
 async function apply(){try{if(!s.user){setError("Entre para validar o cupom.");return}let r=await api("validate-coupon",{code:coupon});setDiscount(r.percent);resetKey();setError("")}catch(e){setDiscount(0);setError(e.message)}}
 async function buy(){if(!s.user){setModal({type:"login",next:{type:"cart"}});return}if(s.user.role!=="client"){setError("Entre como cliente para comprar.");return}setBusy(true);setError("");try{let r=await api("checkout",{ids:items.map(p=>p.id),coupon:discount?coupon:"",method,status,key:key.current});setOrder(r.order);setCart([]);await refresh();notify("Pedido registrado.")}catch(e){setError(e.message)}finally{setBusy(false)}}
 if(order)return <div className="success-panel"><CheckCircle2 size={42}/><h3>Pedido #{order.id}</h3><p>{labels[order.status]} · {money(order.total)}</p><a className="secondary" href={"/api/receipt/"+order.id}><FileText size={17}/> Comprovante PDF</a><button className="primary" onClick={()=>{setModal(null);go("painel/compras")}}>Ver minhas compras</button></div>;
 return <><div className="cart-items">{items.map(p=><div className="cart-item" key={p.id}><Cover p={p}/><div><strong>{p.title}</strong><small>{p.category}</small></div><b>{money(p.price)}</b><button className="icon-button" aria-label="Remover" onClick={()=>{setCart(c=>c.filter(i=>i!==p.id));resetKey()}}><X size={17}/></button></div>)}</div>
 {!items.length?<div className="empty">Seu carrinho está vazio.<button className="secondary" onClick={()=>{setModal(null);go("catalogo")}}>Explorar catálogo</button></div>:<>
 <div className="inline-field"><input placeholder="Código do cupom" value={coupon} onChange={e=>{setCoupon(e.target.value.toUpperCase());setDiscount(0);resetKey()}}/><button className="secondary" onClick={apply}>Aplicar</button></div>
 <p className="hint">Este checkout é uma simulação. Nenhum valor será cobrado.</p>
 <div className="form-stack"><label>Forma de pagamento<select value={method} onChange={e=>{setMethod(e.target.value);resetKey()}}>{["pix","card","boleto"].map(m=><option key={m} value={m}>{labels[m]}</option>)}</select></label>
 <label>Resultado do pagamento<select value={status} onChange={e=>{setStatus(e.target.value);resetKey()}}>{["paid","pending","declined"].map(m=><option key={m} value={m}>{labels[m]}</option>)}</select></label></div>
 {discount>0&&<p className="hint">Desconto aplicado de {discount}%.</p>}<div className="total-line"><span>Total</span><strong>{money(total)}</strong></div><ErrorBox error={error}/>
 <button className="primary full" disabled={busy} onClick={buy}>{busy?"Processando...":s.user?"Confirmar pedido":"Entrar para finalizar"} <ArrowRight size={17}/></button></>}</>
}
function Plan({id,s,setModal,refresh,notify,go}){
 let [planId,setPlanId]=useState(id),[cycle,setCycle]=useState(s.subscription?.cycle??"monthly"),[trial,setTrial]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);let key=useRef(keygen()),p=s.plans.find(x=>x.id===planId),sub=s.subscription,active=sub&&["active","trial","canceling"].includes(sub.status)&&sub.end>Date.now();
 let price=cycle==="annual"?p.annual:p.monthly,oldPrice=cycle==="annual"?sub?.annual:sub?.monthly,proportion=active?Math.max(0,Math.min(1,(sub.end-Date.now())/(sub.end-sub.start))):1;
 let due=active?Math.round((price-oldPrice)*proportion):trial?0:price;
 async function confirm(){if(!s.user){setModal({type:"login",next:{type:"plan",id:planId}});return}if(s.user.role!=="client"){setError("Entre como cliente para assinar.");return}setBusy(true);try{await api("subscription",{action:active?"change":"subscribe",planId,cycle:active?sub.cycle:cycle,trial:!active&&trial,key:key.current});await refresh();setModal(null);go("painel/assinatura");notify("Assinatura atualizada.")}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <><div className="form-stack"><label>Plano<select value={planId} onChange={e=>{setPlanId(+e.target.value);key.current=keygen()}}>{s.plans.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>
 <label>Ciclo<select value={active?sub.cycle:cycle} disabled={active} onChange={e=>setCycle(e.target.value)}><option value="monthly">Mensal</option><option value="annual">Anual</option></select></label>
 {!active&&<label className="check-label"><input type="checkbox" checked={trial} onChange={e=>setTrial(e.target.checked)}/> Usar {p.trial_days} dias de experiência</label>}
 <div className="license"><LockKeyhole size={18}/>{p.description} Acesso até nível {p.level}.</div>
 <div className="total-line"><span>{active?"Ajuste proporcional":"Valor do plano"}</span><strong>{money(due)}</strong></div><ErrorBox error={error}/>
 <button className="primary" disabled={busy} onClick={confirm}>{busy?"Processando...":s.user?"Confirmar plano":"Entrar para continuar"}</button></div></>
}
function Manage({modal,s,setModal,refresh,notify}){
 let kind=modal.kind,old=modal.data??{},[form,setForm]=useState({...old,price:old.price!=null?String(old.price/100):"49.00",category_id:old.category_id??1,access:old.access??"single",level:old.level??1,royalty:old.royalty??70,status:old.status??"draft",download_limit:old.download_limit??20,author_id:old.author_id??151,subcategory:old.subcategory??"",license:old.license??"Uso pessoal e comercial em projetos próprios.",percent:old.percent??10,active:old.active??1,subcategories:Array.isArray(old.subcategories)?old.subcategories.join(", "):old.subcategories??""}),[file,setFile]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 let set=(k,v)=>setForm(f=>({...f,[k]:v}));
 const field=(k,l,type="text",required=false)=><label key={k}>{l}<input type={type} required={required} value={form[k]??""} onChange={e=>set(k,e.target.value)} {...(type==="password"?{minLength:8}:{})}/></label>;
 async function save(e){e.preventDefault();setBusy(true);setError("");try{
  let r;
  if(kind==="product")r=await api("product-save",{...form,price:Math.round(Number(String(form.price).replace(",","."))*100),category_id:+form.category_id,level:+form.level,royalty:+form.royalty,author_id:+form.author_id,download_limit:+form.download_limit,bundle:String(form.bundle??"").replace(/^\[|\]$/g,"").split(",").map(x=>+x.trim()).filter(Boolean)});
  else if(kind==="upload"){if(!file)throw Error("Selecione um arquivo.");let fd=new FormData();fd.set("file",file);fd.set("kind",form.kind??"version");fd.set("version",form.version??"1.1");fd.set("notes",form.notes??"");let res=await fetch("/api/upload/"+old.id,{method:"POST",body:fd});r=await res.json();if(!res.ok)throw Error(r.error)}
  else if(kind==="category")r=await api("category",{id:old.id,name:form.name,subcategories:form.subcategories.split(",").map(x=>x.trim())});
  else if(kind==="coupon")r=await api("coupon",{code:form.code,percent:+form.percent,active:!!+form.active});
  else if(kind==="user")r=await api("admin-user",{id:old.id,role:form.role});
  else if(kind==="profile")r=await api("profile",{name:form.name,currentPassword:form.currentPassword,password:form.password});
  else if(kind==="config")r=await api("config",{key:form.key??"support",value:form.value});
  await refresh();notify("Alterações salvas.");setModal(kind==="product"&&!old.id&&r?.id?{type:"manage",kind:"upload",data:{id:r.id}}:null);
 }catch(e){setError(e.message)}finally{setBusy(false)}}
 return <form className="form-stack" onSubmit={save}>
 {kind==="product"&&<>
 {field("title","Título","text",true)}<label>Descrição<textarea required value={form.description??""} onChange={e=>set("description",e.target.value)}/></label>
 <div className="form-grid"><label>Categoria<select value={form.category_id} onChange={e=>{set("category_id",+e.target.value);set("subcategory","")}}>{s.categories.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
 <label>Subcategoria<select value={form.subcategory} onChange={e=>set("subcategory",e.target.value)}><option value="">Automática</option>{s.categories.find(c=>c.id===+form.category_id)?.subcategories.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Acesso<select value={form.access} onChange={e=>set("access",e.target.value)}>{["free","single","subscription"].map(x=><option value={x} key={x}>{labels[x]}</option>)}</select></label>
 {field("price","Preço em R$","number",true)}
 <label>Nível<select value={form.level} onChange={e=>set("level",e.target.value)}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>
 {s.user.role==="admin"&&<label>Autor<select value={form.author_id} onChange={e=>set("author_id",e.target.value)}>{s.users.filter(x=>x.role==="author").map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>}
 {s.user.role==="admin"&&field("royalty","Royalties (%)","number",true)}{field("download_limit","Limite de downloads","number",true)}</div>
 {field("license","Licença","text",true)}{field("bundle","IDs de itens do pacote, separados por vírgula")}
 <label>Estado<select value={form.status} onChange={e=>set("status",e.target.value)}><option value="draft">Rascunho</option><option value="published">Publicado</option></select></label>
 </>}
 {kind==="upload"&&<><label>Tipo<select value={form.kind??"version"} onChange={e=>set("kind",e.target.value)}><option value="version">Arquivo / nova versão</option><option value="cover">Imagem de capa</option></select></label>
 {form.kind!=="cover"&&<><label>Versão<input required pattern="[0-9]{1,3}\\.[0-9]{1,3}" value={form.version??"1.1"} onChange={e=>set("version",e.target.value)}/></label>{field("notes","Notas da atualização")}</>}
 <label>Arquivo de até 8 MB<input type="file" required onChange={e=>setFile(e.target.files?.[0])}/></label></>}
 {kind==="category"&&<>{field("name","Categoria","text",true)}{field("subcategories","Subcategorias separadas por vírgula","text",true)}</>}
 {kind==="coupon"&&<>{field("code","Código","text",true)}{field("percent","Desconto (%)","number",true)}<label>Estado<select value={form.active} onChange={e=>set("active",+e.target.value)}><option value={1}>Ativo</option><option value={0}>Inativo</option></select></label></>}
 {kind==="user"&&<><p>{old.name} · {old.email}</p><label>Perfil<select value={form.role} onChange={e=>set("role",e.target.value)}>{["client","author","admin"].map(x=><option value={x} key={x}>{labels[x]}</option>)}</select></label></>}
 {kind==="profile"&&<>{field("name","Nome","text",true)}<p className="hint">Para alterar sua senha, informe a senha atual.</p>{field("currentPassword","Senha atual","password")}{field("password","Nova senha","password")}</>}
 {kind==="config"&&<><label>Configuração<select value={form.key??"support"} onChange={e=>set("key",e.target.value)}><option value="support">Contato de suporte</option><option value="platform_name">Nome de exibição</option></select></label>{field("value","Valor","text",true)}</>}
 <ErrorBox error={error}/><button className="primary" disabled={busy}><Save size={17}/> {busy?"Salvando...":"Salvar"}</button></form>
}
export function DialogContent(props){
 let {modal,setModal}=props,close=()=>setModal(null),title=modal.type==="login"?"Acessar Alvedrio":modal.type==="product"?"Detalhes do recurso":modal.type==="cart"?"Seu carrinho":modal.type==="plan"?"Escolher assinatura":({product:"Produto",upload:"Enviar arquivo",category:"Categoria",coupon:"Cupom",user:"Permissões",profile:"Minha conta",config:"Configurações"}[modal.kind]??"Gerenciar");
 return <Modal title={title} close={close} wide={modal.type==="product"||modal.type==="manage"&&modal.kind==="product"}>
 {modal.type==="login"&&<Login {...props}/>}
 {modal.type==="product"&&<ProductDetail key={modal.id} id={modal.id} {...props}/>}
 {modal.type==="cart"&&<Cart {...props}/>}
 {modal.type==="plan"&&<Plan key={modal.id} id={modal.id} {...props}/>}
 {modal.type==="manage"&&<Manage key={modal.kind+":"+(modal.data?.id??"new")} {...props}/>}
 </Modal>
}
