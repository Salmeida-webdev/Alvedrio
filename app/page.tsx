// @ts-nocheck
"use client";
import {useEffect,useMemo,useState,useRef,lazy,Suspense} from "react";
import {Search,ShoppingBag,Heart,UserRound,Menu,X,ArrowRight,ArrowUpRight,LayoutGrid,Sheet,Presentation,FileText,Images,Shapes,CalendarDays,Megaphone,ShieldCheck,Layers3,Download,Sparkles,Star,ChevronDown,ChevronRight,BookOpen,PanelTop,SlidersHorizontal,LogOut,Wallet,Users,Package,ChartNoAxesCombined,ReceiptText,Settings,MessageSquare,Ticket,History,Bell,RefreshCw,Plus,Check,LockKeyhole,FileDown,Clock3,TrendingUp,CreditCard,Mail,Upload,Eye,Trash2,UserRoundCog,Menu as MenuIcon,CheckCircle2,AlertCircle,Compass,Library,RotateCcw,Filter,FileCheck2,ArrowLeft,MoreHorizontal,ChartPie,Percent,FolderOpen,CalendarClock} from "lucide-react";
const Dashboard=lazy(()=>import("../lib/dashboard").then(m=>({default:m.Dashboard})));
const DialogContent=lazy(()=>import("../lib/dialogs").then(m=>({default:m.DialogContent})));
const icons=[Shapes,Sheet,Presentation,FileText,Images,Shapes,CalendarDays,Megaphone];
import {money,date,labels,keygen,api,Logo,Cover,ProductCard} from "../lib/common";
function Hero({go}){return <section className="hero photo-hero">
 <div className="hero-copy"><div className="eyebrow"><span className="spark"><Sparkles size={15}/></span> ACERVO CRIATIVO DIGITAL</div>
 <h1>Escolha o que inspira <em>seu trabalho.</em></h1>
 <p>Templates, planilhas e materiais criativos para construir sua própria biblioteca digital.</p>
 <div className="hero-actions"><button className="primary" onClick={()=>go("catalogo")}>Explorar catálogo <ArrowRight size={18}/></button><button className="secondary" onClick={()=>go("planos")}>Conhecer planos</button></div>
 </div><div className="hero-photo"><img src="/studio-alvedrio.webp" alt="Mesa de estúdio com laptop, tablet e provas impressas de design"/><span className="photo-credit">Estúdio Alvedrio</span></div>
 </section>}
function Header({s,go,open,cartCount,search,setSearch}){let [mobile,setMobile]=useState(false);function nav(x){setMobile(false);go(x)}
 return <header className="site-header"><div className="header-inner"><button className="brand-button" onClick={()=>nav("inicio")}><Logo/></button>
 <nav className={mobile?"main-nav opened":"main-nav"} aria-label="Navegação principal">
 {[["inicio","Início"],["catalogo","Catálogo"],["planos","Planos"]].map(([v,l])=><button key={v} onClick={()=>nav(v)}>{l}</button>)}
 </nav>
 <div className="header-actions"><form className="header-search" onSubmit={e=>{e.preventDefault();nav("catalogo")}}><Search size={19}/><input aria-label="Buscar produtos" placeholder="Buscar recursos..." value={search} onChange={e=>setSearch(e.target.value)}/></form>
 <button className="icon-button header-fav" onClick={()=>s.user?nav("painel/favoritos"):open({type:"login"})} aria-label="Favoritos"><Heart size={21}/></button>
 <button className="icon-button cart-button" onClick={()=>open({type:"cart"})} aria-label="Carrinho"><ShoppingBag size={21}/>{cartCount>0&&<b>{cartCount}</b>}</button>
 <button className="primary account-button" onClick={()=>s.user?nav("painel"):open({type:"login"})}><UserRound size={18}/><span>{s.user?"Meu painel":"Entrar"}</span></button>
 <button className="icon-button mobile-toggle" onClick={()=>setMobile(!mobile)} aria-label="Abrir menu">{mobile?<X/>:<Menu/>}</button></div></div>
 <div className="mobile-search"><Search size={18}/><input placeholder="Buscar recursos..." value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>e.key==="Enter"&&nav("catalogo")}/><button onClick={()=>nav("catalogo")}>Buscar</button></div>
 </header>}
function SectionHead({kicker,title,desc,action}){return <div className="section-head"><div>{kicker&&<div className="kicker">{kicker}</div>}<h2>{title}</h2>{desc&&<p>{desc}</p>}</div>{action}</div>}
function Categories({s,select}){return <section className="section"><SectionHead kicker="EXPLORE POR TEMA" title="Categorias"/><div className="category-grid">{s.categories.map((c,i)=>{let Icon=icons[i%8],p=s.products.find(p=>p.category_id===c.id);return <button className="category-card" key={c.id} onClick={()=>select(c.id)}><span className={"category-thumb cat-"+i}>{c.id<=8?<img className="cover" src={"/categories/"+c.id+".webp"} alt="" loading="lazy"/>:<Icon size={23}/>}</span><span><strong>{c.name}</strong><small>{s.products.filter(p=>p.category_id===c.id).length} recursos</small></span><ChevronRight className="cat-chevron" size={17}/></button>})}</div></section>}
function Plans({s,choose}){return <section className="section plans-section"><SectionHead kicker="ASSINATURAS" title="Um plano para cada ritmo" desc="Escolha seu nível de acesso ao acervo de assinantes."/><div className="plans-grid">{s.plans.map((p,i)=><article className={"plan-card plan-"+i} key={p.id}>{i===1&&<span className="plan-pop">Mais escolhido</span>}<span className="plan-icon"><Layers3/></span><h3>{p.name}</h3><p>{p.description}</p><div className="plan-price">{money(p.monthly)} <small>/ mês</small></div><p className="plan-annual">{money(p.annual)} no plano anual</p><ul><li><Check size={16}/> Conteúdos até nível {p.level}</li><li><Check size={16}/> {p.trial_days} dias de experiência</li><li><Check size={16}/> Biblioteca e downloads</li></ul><button className={i===1?"primary":"secondary"} onClick={()=>choose(p.id)}>Selecionar plano <ArrowRight size={16}/></button></article>)}</div></section>}
function FAQ(){let qs=[["Como acesso os arquivos?","Após a aprovação do pagamento, seus produtos ficam disponíveis na biblioteca. Os links são temporários e validados na sua conta."],["Posso comprar sem assinar?","Sim. Produtos avulsos e gratuitos podem ser adicionados à sua biblioteca. Os exclusivos exigem um plano compatível."],["Como funciona o cancelamento?","Você pode cancelar imediatamente ou manter o acesso até o fim do período contratado, pelo painel da assinatura."]];return <section className="section faq"><SectionHead kicker="AJUDA" title="Perguntas frequentes"/>{qs.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</section>}
function Footer(){return <footer className="footer"><div><Logo small/><span>Acervo de recursos digitais</span></div><div><small>Pagamentos e repasses simulados</small><strong>Desenvolvido por LMX Soluções Digitais/Segundo Almeida</strong></div></footer>}
let initPromise;
async function initialize(onProgress){if(!initPromise)initPromise=(async()=>{for(let i=0;i<100;i++){let r=await api("init",{});onProgress(r.progress??100);if(r.done)return;}throw Error("Não foi possível preparar o acervo.");})().catch(e=>{initPromise=null;throw e});return initPromise}
export default function App(){
 let [s,setS]=useState({products:[],categories:[],plans:[],user:null}),[loading,setLoading]=useState(true),[progress,setProgress]=useState(0),[error,setError]=useState(""),[view,setView]=useState("inicio"),[modal,setModal]=useState(null),[cart,setCart]=useState([]),[search,setSearch]=useState(""),[category,setCategory]=useState(0),[subcat,setSubcat]=useState(""),[access,setAccess]=useState("all"),[sort,setSort]=useState("featured"),[toast,setToast]=useState(""),[period,setPeriod]=useState({from:"",to:""}),[ready,setReady]=useState(false);
 let timer=useRef();function notify(m){setToast(m);clearTimeout(timer.current);timer.current=setTimeout(()=>setToast(""),4000)}
 function go(v){if(typeof window!=="undefined"){window.location.hash=v==="inicio"?"inicio":v;setView(v);window.scrollTo({top:0,behavior:"instant"})}}
 async function refresh(p=period){let q=new URLSearchParams();if(p.from)q.set("from",p.from);if(p.to)q.set("to",p.to);let n=await api("state?"+q);setS(n);return n}
 useEffect(()=>{let onHash=()=>setView(decodeURIComponent(location.hash.slice(1))||"inicio");onHash();window.addEventListener("hashchange",onHash);try{setCart(JSON.parse(localStorage.getItem("alv-cart")||"[]"))}catch{}setReady(true);
 initialize(setProgress).then(()=>refresh()).catch(e=>setError(e.message)).finally(()=>setLoading(false));return()=>window.removeEventListener("hashchange",onHash)},[]);
 useEffect(()=>{if(ready)localStorage.setItem("alv-cart",JSON.stringify(cart))},[cart,ready]);
 async function mutate(path,b,msg){let r=await api(path,b);await refresh();if(msg)notify(msg);return r}
 function open(m){setModal(m)}
 function openProduct(id,recommended=false){if(s.user)api("event",{id,kind:recommended?"recommendation_click":"view"}).catch(()=>{});setModal({type:"product",id})}
 async function favorite(id){if(!s.user){open({type:"login"});return}if(s.user.role!=="client"){notify("Entre como cliente para favoritar.");return}try{let enabled=!(s.favorites??[]).includes(id);await mutate("favorite",{id,enabled},enabled?"Adicionado aos favoritos.":"Removido dos favoritos.")}catch(e){notify(e.message)}}
 function add(id){setCart(c=>c.includes(id)?c:[...c,id]);notify("Produto adicionado ao carrinho.")}
 function selectCat(id){setCategory(id);setSubcat("");setSearch("");go("catalogo")}
 function pickPlan(id){setModal({type:"plan",id})}
 async function logout(){try{await api("logout",{});await refresh();setModal(null);go("inicio");notify("Sessão encerrada.")}catch(e){notify(e.message)}}
 async function changePeriod(p){setPeriod(p);try{await refresh(p)}catch(e){notify(e.message)}}
 let filtered=useMemo(()=>{let q=search.toLocaleLowerCase("pt-BR");let list=s.products.filter(p=>(!category||p.category_id===category)&&(!subcat||p.subcategory===subcat)&&(access==="all"||p.access===access)&&(!q||(p.title+" "+p.category+" "+p.author+" "+p.description).toLocaleLowerCase("pt-BR").includes(q)));if(sort==="price")list.sort((a,b)=>a.price-b.price);else if(sort==="new")list.sort((a,b)=>b.created_at.localeCompare(a.created_at));else if(sort==="sales")list.sort((a,b)=>b.sales-a.sales);return list},[s.products,search,category,subcat,access,sort]);
 let card=(p,recommended=false)=><ProductCard key={p.id} p={p} favorite={(s.favorites??[]).includes(p.id)} onFavorite={favorite} onOpen={id=>openProduct(id,recommended===true)}/>;
 let featured=[0,9,17,24,31,38,45,52].map(i=>s.products[i]).filter(Boolean);
 let used=new Set(featured.map(p=>p.id));
 let best=[...s.products].filter(p=>!used.has(p.id)).sort((a,b)=>b.sales-a.sales||b.rating-a.rating).slice(0,4);
 best.forEach(p=>used.add(p.id));
 let latest=[...s.products].filter(p=>!used.has(p.id)).sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,4);
 let panel=view.startsWith("painel");
 return <><Header s={s} go={go} open={open} cartCount={cart.length} search={search} setSearch={v=>{setSearch(v);if(view!=="catalogo")go("catalogo")}}/>
 {loading?<main className="loading"><Logo/><h2>Preparando seu acervo</h2><div className="progress"><i style={{width:progress+"%"}}/></div><p>{progress}%</p></main>:error?<main className="loading"><AlertCircle/><h2>Não foi possível carregar</h2><p>{error}</p><button className="primary" onClick={()=>location.reload()}>Tentar novamente</button></main>:
 panel?(s.user?<Suspense fallback={<main className="loading">Carregando painel…</main>}><Dashboard s={s} view={view} go={go} open={open} openProduct={openProduct} mutate={mutate} notify={notify} logout={logout} period={period} changePeriod={changePeriod} card={card}/></Suspense>:<main className="loading"><LockKeyhole/><h2>Entre para acessar seu painel</h2><button className="primary" onClick={()=>open({type:"login"})}>Entrar</button></main>):
 <main className="public-main">
 {view==="inicio"&&<><Hero products={s.products} go={go}/><div className="trust-strip"><span><Layers3/> {s.products.length} recursos digitais</span><span><Sparkles/> 3 planos flexíveis</span><span><ShieldCheck/> Downloads protegidos</span></div>
 <Categories s={s} select={selectCat}/><section className="section"><SectionHead kicker="CURADORIA ALVEDRIO" title="Destaques do acervo" desc="Recursos selecionados para dar forma às suas ideias." action={<button className="text-action" onClick={()=>{setCategory(0);setSubcat("");setSearch("");go("catalogo")}}>Ver catálogo <ArrowRight size={17}/></button>}/><div className="product-grid">{featured.map(p=>card(p))}</div></section>
 <section className="section"><SectionHead kicker="MAIS PROCURADOS" title="Os mais vendidos"/><div className="product-grid">{best.map(p=>card(p))}</div></section>
 <section className="section"><SectionHead kicker="NOVIDADES" title="Lançamentos"/><div className="product-grid">{latest.map(p=>card(p))}</div></section>
 <Plans s={s} choose={pickPlan}/><FAQ/></>}
 {view==="catalogo"&&<><section className="page-intro"><div className="kicker">BIBLIOTECA PÚBLICA</div><h1>Catálogo digital</h1><p>Encontre recursos por tema, formato e tipo de acesso.</p></section>
 <div className="filter-bar"><label className="filter-search"><Search size={18}/><input placeholder="Pesquisar no catálogo" value={search} onChange={e=>setSearch(e.target.value)}/></label>
 <select value={category} onChange={e=>{setCategory(+e.target.value);setSubcat("")}}><option value={0}>Todas as categorias</option>{s.categories.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select>
 {category>0&&<select value={subcat} onChange={e=>setSubcat(e.target.value)}><option value="">Todas as subcategorias</option>{s.categories.find(c=>c.id===category)?.subcategories.map(v=><option key={v}>{v}</option>)}</select>}
 <select value={access} onChange={e=>setAccess(e.target.value)}><option value="all">Todos os acessos</option><option value="free">Gratuitos</option><option value="single">Avulsos</option><option value="subscription">Assinantes</option></select>
 <select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Destaques</option><option value="sales">Mais vendidos</option><option value="new">Lançamentos</option><option value="price">Menor preço</option></select></div>
 <p className="result-count">{filtered.length} recursos encontrados</p><div className="product-grid">{filtered.map(card)}</div>{!filtered.length&&<div className="empty">Nenhum recurso encontrado. <button className="secondary" onClick={()=>{setCategory(0);setSubcat("");setSearch("");setAccess("all")}}>Limpar filtros</button></div>}</>}
 {view==="planos"&&<><Plans s={s} choose={pickPlan}/><FAQ/></>}
 </main>}
 <Footer/>
 {modal&&<Suspense fallback={<div className="toast" role="status">Carregando…</div>}><DialogContent modal={modal} setModal={setModal} s={s} refresh={refresh} mutate={mutate} notify={notify} cart={cart} setCart={setCart} add={add} favorite={favorite} openProduct={openProduct} go={go} pickPlan={pickPlan} card={card}/></Suspense>}
 {toast&&<div className="toast" role="status"><CheckCircle2 size={19}/>{toast}</div>}</>
}
