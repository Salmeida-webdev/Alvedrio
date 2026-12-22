// @ts-nocheck
"use client";
import {useMemo,useState} from "react";
import {LayoutGrid,Library,Heart,ShoppingBag,Layers3,Wallet,Bell,Settings,LogOut,Package,Users,Ticket,MessageSquare,History,ChartNoAxesCombined,FileDown,Plus,Upload,PenTool,CalendarDays,Download,ArrowUpRight,RefreshCw,ShieldCheck,Clock3,Percent,TrendingUp,FileText,CheckCircle2,SlidersHorizontal,ChevronDown,Search,ReceiptText,LockKeyhole,UserRound,ChartPie,Eye} from "lucide-react";
import {api,money,date,labels,keygen,Logo,Cover,cleanCopy} from "./common";
const navClient=[["","Visão geral",LayoutGrid],["biblioteca","Biblioteca",Library],["favoritos","Favoritos",Heart],["compras","Compras",ShoppingBag],["assinatura","Assinatura",Layers3],["pagamentos","Pagamentos",Wallet],["notificacoes","Notificações",Bell],["conta","Minha conta",Settings]];
const navAuthor=[["","Visão geral",LayoutGrid],["produtos","Meus produtos",Package],["vendas","Vendas",ShoppingBag],["royalties","Royalties",Wallet],["relatorios","Relatórios",ChartNoAxesCombined],["conta","Minha conta",Settings]];
const navAdmin=[["","Visão geral",LayoutGrid],["produtos","Produtos",Package],["categorias","Categorias",Layers3],["usuarios","Usuários e autores",Users],["pedidos","Pedidos e pagamentos",ShoppingBag],["assinaturas","Assinaturas",CalendarDays],["cupons","Cupons",Ticket],["avaliacoes","Avaliações",MessageSquare],["financeiro","Financeiro",Wallet],["relatorios","Relatórios",ChartNoAxesCombined],["atividade","Atividade",History],["config","Configurações",Settings]];
function Stat({icon:Icon,label,value,sub,onClick,tone=0}){return <button className={"stat-card tone-"+tone} onClick={onClick}><span className="stat-icon"><Icon size={21}/></span><ArrowUpRight className="stat-arrow" size={17}/><span className="stat-label">{label}</span><strong>{value}</strong><small>{sub}</small></button>}
function RevenueChart({rows,onMonth}){
 let [selected,setSelected]=useState(null);let max=Math.max(1,...rows.map(r=>Math.abs(r.amount))),w=600,h=160,step=w/Math.max(1,rows.length);
 return <div className="chart-panel"><div className="panel-heading"><div><div className="kicker">EVOLUÇÃO</div><h3>Receita por mês</h3></div><span className="chart-key"><i/> Receita líquida de estornos</span></div>
 {rows.length?<><div className="chart-plot"><svg viewBox="0 0 640 205" role="img" aria-label="Receita mensal"><g transform="translate(30 12)">
 {[0,1,2,3].map(i=><line key={i} x1="0" x2="600" y1={i*53} y2={i*53} stroke="#DCCFE0" strokeDasharray="4 5"/>)}
 {rows.map((r,i)=><g key={r.month} role="button" tabIndex={0} aria-label={r.month+" "+money(r.amount)} onMouseEnter={()=>setSelected(i)} onFocus={()=>setSelected(i)} onClick={()=>onMonth(r.month)} onKeyDown={e=>e.key==="Enter"&&onMonth(r.month)}>
 <rect x={i*step+step*.18} y={159-Math.max(2,Math.max(0,r.amount)/max*159)} width={step*.64} height={Math.max(2,Math.max(0,r.amount)/max*159)} rx="5" fill={selected===i?"#713D72":"#A86DA7"}/>
 <text x={i*step+step/2} y="181" textAnchor="middle" fontSize="11" fill="#594D60">{new Date(r.month+"-15T12:00:00Z").toLocaleDateString("pt-BR",{month:"short"}).replace(".","")}</text></g>)}</g></svg></div>
 <div className="chart-caption">{selected!==null&&rows[selected]?rows[selected].month+" · "+money(rows[selected].amount):"Selecione um mês para filtrar."}</div></>:<div className="empty">Sem receitas no período.</div>}</div>
}
function Donut({rows}){
 let total=rows.reduce((a,r)=>a+Math.max(0,r.amount),0),colors=["#713D72","#A86DA7","#D9EF83","#594D60","#CDAAD1","#38213F","#A1B95E","#E8D8ED"];let pos=0;
 let stops=rows.map((r,i)=>{let start=pos;pos+=total?Math.max(0,r.amount)/total*100:0;return colors[i%8]+" "+start+"% "+pos+"%"}).join(",");
 return <div className="chart-panel"><div className="panel-heading"><div><div className="kicker">DISTRIBUIÇÃO</div><h3>Receita por categoria</h3></div></div>
 <div className="donut" style={{background:total?"conic-gradient("+stops+")":"#DCCFE0"}}><div><small>Total</small><strong>{money(total)}</strong></div></div>
 <div className="donut-legend">{rows.slice(0,8).map((r,i)=><div key={r.name}><i style={{background:colors[i]}}/><span>{r.name}</span><b>{total?Math.round(r.amount/total*100):0}%</b></div>)}</div></div>
}
function Period({period,change}){function preset(months){let end=new Date(),start=new Date();start.setMonth(start.getMonth()-months+1,1);change({from:start.toISOString().slice(0,10),to:end.toISOString().slice(0,10)})}
 return <div className="period-control"><CalendarDays size={17}/><label>De <input type="date" value={period.from} onChange={e=>change({...period,from:e.target.value})}/></label><label>Até <input type="date" value={period.to} onChange={e=>change({...period,to:e.target.value})}/></label><button className="secondary compact" onClick={()=>preset(12)}>12 meses</button><button className="secondary compact" onClick={()=>preset(3)}>3 meses</button><button className="text-action" onClick={()=>change({from:"",to:""})}>Tudo</button></div>
}
function ItemCard({title,sub,icon:Icon=FileText,children,status}){return <article className="item-card"><div className="item-top"><span className="item-icon"><Icon size={20}/></span>{status&&<span className={"status "+status}>{labels[status]??status}</span>}</div><h3>{title}</h3><p>{sub}</p>{children&&<div className="item-actions">{children}</div>}</article>}
export function Dashboard({s,view,go,open,openProduct,mutate,notify,logout,period,changePeriod,card}){
 let role=s.user.role,tab=view.split("/")[1]??"",nav=role==="client"?navClient:role==="author"?navAuthor:navAdmin;
 let [query,setQuery]=useState(""),[limit,setLimit]=useState(24);
 function goto(t){setQuery("");setLimit(24);go("painel"+(t?"/"+t:""))}
 async function act(path,body,msg){try{await mutate(path,body,msg)}catch(e){notify(e.message)}}
 async function sub(action,extra={}){if(["cancel","delinquent","suspend"].includes(action)&&!confirm("Confirmar esta alteração?"))return;await act("subscription",{action,key:keygen(),...extra},"Assinatura atualizada.")}
 function manage(kind,data){open({type:"manage",kind,data})}
 let match=x=>!query||JSON.stringify(x).toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"));
 let cards=(ids,recommended=false)=>(ids??[]).map(id=>s.products.find(p=>p.id===id)).filter(Boolean).map(p=>card(p,recommended));
 let m=s.metrics,subscr=s.subscription,active=subscr&&["active","trial","canceling"].includes(subscr.status)&&subscr.end>Date.now();
 let list=[],content=null;
 if(role==="client"){
  if(!tab)content=<><div className="dashboard-stats">
   <Stat icon={Library} label="Biblioteca" value={s.library?.length??0} sub="Recursos disponíveis" onClick={()=>goto("biblioteca")}/>
   <Stat icon={Heart} label="Favoritos" value={s.favorites?.length??0} sub="Sua seleção" tone={1} onClick={()=>goto("favoritos")}/>
   <Stat icon={ShoppingBag} label="Compras" value={s.orders?.length??0} sub="Histórico de pedidos" tone={2} onClick={()=>goto("compras")}/>
   <Stat icon={Layers3} label="Assinatura" value={active?subscr.name:"Sem plano"} sub={active?"Acesso até "+date(subscr.end):"Conhecer planos"} tone={3} onClick={()=>goto("assinatura")}/>
  </div><div className="panel-heading"><h3>Recomendados para você</h3></div><div className="product-grid">{cards(s.recommendations?.slice(0,8),true)}</div>
  <div className="panel-heading"><h3>Seu acervo</h3><button className="text-action" onClick={()=>goto("biblioteca")}>Ver biblioteca <ArrowUpRight size={16}/></button></div><div className="product-grid">{cards(s.library?.slice(0,4))}</div></>;
  if(tab==="biblioteca"||tab==="favoritos")content=<><div className="product-grid">{cards(tab==="biblioteca"?s.library:s.favorites)}</div>{!(tab==="biblioteca"?s.library:s.favorites)?.length&&<div className="empty">Ainda não há recursos aqui.</div>}</>;
  if(tab==="assinatura")content=<><div className="subscription-card"><span className="plan-icon"><Layers3/></span><div><div className="kicker">PLANO ATUAL</div><h3>{subscr?.name??"Sem assinatura"}</h3><p>{subscr?labels[subscr.status]+" · Até "+date(subscr.end):"Escolha um plano para acessar conteúdos exclusivos."}</p></div></div>
   <div className="action-grid"><button className="action-tile" onClick={()=>go("planos")}><Layers3/> Ver planos</button>
   {subscr&&<><button className="action-tile" onClick={()=>open({type:"plan",id:subscr.plan_id})}><SlidersHorizontal/> Alterar plano</button>
   <button className="action-tile" onClick={()=>sub("renew")}><RefreshCw/> Renovar assinatura</button>
   <button className="action-tile" onClick={()=>sub("delinquent")}><Clock3/> Registrar inadimplência</button>
   {!active&&<button className="action-tile" onClick={()=>sub("reactivate")}><ShieldCheck/> Reativar</button>}
   {active&&<><button className="action-tile" onClick={()=>sub("cancel",{atEnd:true})}><CalendarDays/> Cancelar ao fim do período</button><button className="action-tile" onClick={()=>sub("cancel",{atEnd:false})}><LockKeyhole/> Cancelar agora</button></>}</>}
   </div></>;
  if(["compras","pagamentos"].includes(tab))list=(s.orders??[]).filter(o=>tab==="compras"||o.kind==="subscription"||o.status==="pending");
  if(tab==="notificacoes")content=<><button className="secondary" onClick={()=>act("notifications",{},"Notificações marcadas como lidas.")}>Marcar como lidas</button><div className="item-grid">{s.notifications.map(n=><ItemCard key={n.id} title={n.message} sub={date(n.created_at)} icon={Bell} status={n.read?"Lida":"Nova"}/>)}</div></>;
  if(tab==="conta")content=<div className="action-grid"><button className="action-tile" onClick={()=>manage("profile",s.user)}><UserRound/> Editar perfil</button></div>;
 }
 if(role!=="client"){
  if(!tab&&m)content=<>
   <div className="dashboard-stats"><Stat icon={Wallet} label={role==="admin"?"Receita líquida":"Royalties acumulados"} value={money(m.total)} sub="No período" onClick={()=>goto(role==="admin"?"financeiro":"royalties")}/>
   <Stat icon={TrendingUp} label={role==="admin"?"MRR":"Saldo disponível"} value={money(role==="admin"?m.mrr:(s.balance?.total??0)-(s.paidOut?.total??0))} sub={role==="admin"?"Receita mensal recorrente":"Após repasses"} tone={1} onClick={()=>goto(role==="admin"?"assinaturas":"royalties")}/>
   <Stat icon={ShoppingBag} label="Pedidos" value={m.counts.count} sub="No período" tone={2} onClick={()=>goto(role==="admin"?"pedidos":"vendas")}/>
   <Stat icon={Download} label="Downloads" value={m.downloads} sub="No período" tone={3} onClick={()=>goto("produtos")}/></div>
   <Period period={period} change={changePeriod}/>
   <div className="chart-grid"><RevenueChart rows={m.rows} onMonth={month=>{let d=new Date(month+"-01T12:00:00Z"),end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0));changePeriod({from:month+"-01",to:end.toISOString().slice(0,10)})}}/><Donut rows={m.byCategory}/></div>
   {role==="admin"&&<div className="dashboard-stats">
    <Stat icon={Layers3} label="ARR" value={money(m.arr)} sub="Receita anual recorrente" onClick={()=>goto("assinaturas")}/>
    <Stat icon={Users} label="Assinantes ativos" value={m.subs.active} sub="Inclui experiência" tone={1} onClick={()=>goto("assinaturas")}/>
    <Stat icon={Percent} label="Reembolsos" value={(m.counts.count?100*m.counts.refunds/m.counts.count:0).toFixed(1)+"%"} sub="Pedidos estornados" tone={2} onClick={()=>goto("pedidos")}/>
    <Stat icon={ReceiptText} label="Ticket médio" value={money(m.counts.count?m.counts.gross/Math.max(1,m.counts.count):0)} sub="Receita por pedido" tone={3} onClick={()=>goto("pedidos")}/>
    <Stat icon={History} label="Cancelamento" value={(m.subs.total?100*m.subs.canceled/m.subs.total:0).toFixed(1)+"%"} sub="Base de assinaturas" onClick={()=>goto("assinaturas")}/>
    <Stat icon={Eye} label="Conversão" value={(m.views?100*m.paid/m.views:0).toFixed(1)+"%"} sub="Pedidos avulsos / visualizações" tone={1} onClick={()=>goto("relatorios")}/>
    <Stat icon={Clock3} label="Vencidas ou suspensas" value={m.subs.overdue} sub="Base atual" tone={2} onClick={()=>goto("assinaturas")}/></div>}
   {role==="admin"&&<div className="dashboard-stats">
    <Stat icon={Eye} label="Cliques em recomendações" value={m.reco?.clicks??0} sub="No período" onClick={()=>goto("relatorios")}/>
    <Stat icon={TrendingUp} label="Conversões recomendadas" value={m.reco?.conversions??0} sub={m.reco?.clicks?Math.round(m.reco.conversions/m.reco.clicks*100)+"% dos cliques":"Sem cliques no período"} tone={1} onClick={()=>goto("relatorios")}/>
   </div>}
   <div className="panel-heading"><h3>Produtos com melhor desempenho</h3><button className="text-action" onClick={()=>goto("produtos")}>Gerenciar <ArrowUpRight size={16}/></button></div>
   <div className="product-grid">{[...s.products].filter(p=>role==="admin"||p.author_id===s.user.id).sort((a,b)=>b.sales-a.sales).slice(0,4).map(card)}</div></>;
  if(tab==="produtos")content=<><button className="primary" onClick={()=>manage("product",{})}><Plus size={18}/> Novo produto</button><div className="item-grid">{s.managedProducts.filter(match).slice(0,limit).map(p=><article className="manage-product" key={p.id}><Cover p={p}/><div><span className={"status "+p.status}>{labels[p.status]}</span><h3>{p.title}</h3><p>{money(p.price)} · {labels[p.access]}</p><div className="item-actions"><button className="secondary compact" onClick={()=>manage("product",p)}><PenTool size={15}/> Editar</button><button className="secondary compact" onClick={()=>manage("upload",p)}><Upload size={15}/> Arquivos</button></div></div></article>)}</div></>;
  if(tab==="vendas"||tab==="pedidos")list=s.orders??[];
  if(tab==="royalties"||tab==="financeiro")content=<><Period period={period} change={changePeriod}/><div className="dashboard-stats"><Stat icon={Wallet} label={role==="author"?"Saldo disponível":"Saldo registrado"} value={money(role==="author"?(s.balance?.total??0)-(s.paidOut?.total??0):m.total)} sub="Valor líquido" onClick={()=>goto("relatorios")}/>
   {role==="author"&&<Stat icon={Clock3} label="Royalties pendentes" value={money(s.pending?.total)} sub="Pedidos aguardando" onClick={()=>goto("vendas")}/>}</div>
   {role==="author"&&<button className="primary" onClick={()=>act("payout",{},"Repasse registrado.")}><Wallet size={17}/> Solicitar repasse do saldo</button>}
   <h3 className="subheading">Transações</h3><div className="item-grid">{s.ledger.filter(match).slice(0,limit).map(r=><ItemCard key={r.id} title={money(r.amount)} sub={r.kind+" · Pedido #"+r.order_id+" · "+date(r.created_at)} icon={Wallet}/>)}</div>
   {role==="author"&&<><h3 className="subheading">Repasses</h3><div className="item-grid">{s.payouts.map(r=><ItemCard key={r.id} title={money(r.amount)} sub={date(r.created_at)} icon={Wallet} status="Registrado"/>)}</div></>}</>;
  if(tab==="relatorios")content=<><Period period={period} change={changePeriod}/><div className="action-grid">{["csv","pdf"].map(fmt=><a className="action-tile" key={fmt} href={"/api/report?"+new URLSearchParams({format:fmt,...(period.from?{from:period.from}:{}),...(period.to?{to:period.to}:{})})}><FileDown/> Exportar {fmt.toUpperCase()}</a>)}</div>{m&&<><RevenueChart rows={m.rows} onMonth={()=>notify("Use os filtros de período acima.")}/>
    {role==="admin"&&<><h3 className="subheading">Receita por autor</h3><div className="item-grid">{m.byAuthor.map(r=><ItemCard key={r.name} title={r.name} sub={money(r.amount)} icon={Wallet}/>)}</div>
    <h3 className="subheading">Desempenho das recomendações</h3><div className="item-grid"><ItemCard title={String(m.reco?.clicks??0)+" cliques"} sub="Interações com sugestões" icon={Eye}/><ItemCard title={String(m.reco?.conversions??0)+" conversões"} sub="Compras atribuídas em até 7 dias" icon={TrendingUp}/></div></>}</>}</>;
  if(tab==="categorias")content=<><button className="primary" onClick={()=>manage("category",{})}><Plus size={17}/> Nova categoria</button><div className="item-grid">{s.categories.filter(match).map(c=><ItemCard key={c.id} title={c.name} sub={c.subcategories.join(" · ")} icon={Layers3}><button className="secondary compact" onClick={()=>manage("category",c)}>Editar</button></ItemCard>)}</div></>;
  if(tab==="usuarios")content=<div className="item-grid">{s.users.filter(match).slice(0,limit).map(u=><ItemCard key={u.id} title={u.name} sub={u.email} icon={UserRoundIcon} status={u.role}><button className="secondary compact" onClick={()=>manage("user",u)}>Permissões</button></ItemCard>)}</div>;
  if(tab==="assinaturas")content=<div className="item-grid">{s.subscriptions.filter(match).slice(0,limit).map(x=><ItemCard key={x.id} title={x.customer} sub={x.plan+" · "+date(x.end)} icon={Layers3} status={x.status}><button className="secondary compact" onClick={()=>act("admin-subscription",{id:x.id,status:x.status==="suspended"?"active":"suspended"},"Assinatura atualizada.")}>{x.status==="suspended"?"Reativar":"Suspender"}</button></ItemCard>)}</div>;
  if(tab==="cupons")content=<><button className="primary" onClick={()=>manage("coupon",{})}><Plus size={17}/> Novo cupom</button><div className="item-grid">{s.coupons.filter(match).map(c=><ItemCard key={c.code} title={c.code} sub={c.percent+"% de desconto"} icon={Ticket} status={c.active?"Ativo":"Inativo"}><button className="secondary compact" onClick={()=>manage("coupon",c)}>Editar</button></ItemCard>)}</div></>;
  if(tab==="avaliacoes")content=<div className="item-grid">{s.moderation.filter(match).slice(0,limit).map(r=><ItemCard key={r.id} title={r.title} sub={r.name+" · "+r.rating+"/5 · "+r.body} icon={MessageSquare}><button className="secondary compact" onClick={()=>confirm("Remover esta avaliação?")&&act("moderate",{id:r.id},"Avaliação removida.")}>Remover</button></ItemCard>)}</div>;
  if(tab==="atividade")content=<div className="item-grid">{s.audit.filter(match).slice(0,limit).map(r=><ItemCard key={r.id} title={r.action} sub={cleanCopy(r.detail)+" · "+date(r.created_at)} icon={History}/>)}</div>;
  if(tab==="config")content=<div className="action-grid"><button className="action-tile" onClick={()=>manage("config",{})}><Settings/> Editar configurações</button><button className="action-tile" onClick={()=>manage("profile",s.user)}><UserRoundIcon/> Minha conta</button></div>;
 }
 if(list.length)content=<div className="item-grid">{list.filter(match).slice(0,limit).map((o,i)=><ItemCard key={o.id+":"+i} title={"Pedido #"+o.id} sub={(o.customer??o.title??labels[o.method]??"") + " · "+date(o.created_at)+" · "+money(role==="author"?Math.floor(o.amount*o.royalty/100):o.total)} icon={ReceiptText} status={o.status}>
  {role!=="author"&&<a className="secondary compact" href={"/api/receipt/"+o.id}><FileDown size={15}/> PDF</a>}
  {role!=="author"&&o.status==="pending"&&<button className="secondary compact" onClick={()=>act("order",{id:o.id,status:"paid"},"Pagamento aprovado.")}>Aprovar</button>}
  {role!=="author"&&o.status==="paid"&&<button className="secondary compact" onClick={()=>confirm("Estornar este pedido?")&&act("order",{id:o.id,status:"refunded"},"Estorno registrado.")}>Estornar</button>}</ItemCard>)}</div>;
 if(list.length===0&&["compras","pagamentos","pedidos","vendas"].includes(tab))content=<div className="empty">Nenhum pedido encontrado.</div>;
 let title=nav.find(n=>n[0]===tab)?.[1]??"Visão geral",searchable=["produtos","categorias","usuarios","pedidos","vendas","compras","pagamentos","assinaturas","avaliacoes","atividade","cupons","financeiro","royalties"].includes(tab);
 return <main className="dashboard"><aside className="dash-sidebar"><div className="dash-user"><span className="avatar">{s.user.name[0]}</span><div><strong>{s.user.name}</strong><small>{labels[role]}</small></div></div>
 <nav aria-label="Navegação do painel">{nav.map(([t,l,Icon])=><button className={tab===t?"active":""} key={t} onClick={()=>goto(t)}><Icon size={19}/>{l}</button>)}</nav>
 <button className="logout" onClick={logout}><LogOut size={18}/> Sair da conta</button></aside>
 <section className="dash-main"><div className="dash-title"><div><div className="kicker">ESPAÇO {labels[role]?.toUpperCase()}</div><h1>{title}</h1></div></div>
 {searchable&&<label className="filter-search dash-search"><Search size={17}/><input value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}} placeholder="Buscar nesta seção"/></label>}
 {content??<div className="empty">Nenhum dado disponível nesta seção.</div>}
 {searchable&&<button className="secondary load-more" onClick={()=>setLimit(n=>n+24)}>Mostrar mais</button>}
 </section></main>
}
const UserRoundIcon=UserRound;
