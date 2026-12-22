// @ts-nocheck
"use client";
import {Heart,Star,ArrowUpRight} from "lucide-react";
export const money=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format((Number(n)||0)/100);
export const date=s=>s?new Date(typeof s==="number"?s:s).toLocaleDateString("pt-BR"):"—";
export const labels={free:"Gratuito",single:"Avulso",subscription:"Assinantes",paid:"Aprovado",pending:"Pendente",declined:"Recusado",refunded:"Estornado",cancelled:"Cancelado",active:"Ativa",trial:"Experiência",canceling:"Cancelamento agendado",suspended:"Suspensa",expired:"Vencida",published:"Publicado",draft:"Rascunho",client:"Cliente",author:"Autor",admin:"Administrador",pix:"Pix",card:"Cartão",boleto:"Boleto"};
export const keygen=()=>crypto.randomUUID();
export async function api(path,body,options={}){
 let r=await fetch("/api/"+path,{credentials:"same-origin",cache:"no-store",...(body!==undefined?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{}),...options});
 let data=await r.json().catch(()=>({error:"Resposta inválida do servidor."}));
 if(!r.ok)throw new Error(data.error??"Falha na operação.");return data;
}
export function Logo({small=false}){return <span className={"brand "+(small?"small":"")}><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="#713D72" d="M40 8h20l36 82H68L57 66c-5-12 7-19 22-24-22-5-31-16-29-30-2 14-11 25-29 30 15 5 27 12 22 24L32 90H4z"/><path fill="#D9EF83" d="M50 29c2 8 5 11 13 14-8 2-11 6-13 14-2-8-6-12-14-14 8-3 12-6 14-14z"/></svg><span>Alvedrio</span></span>}
export function Cover({p,className=""}){return <img className={"cover "+className} src={p.id<=60&&!p.cover_key?"/covers/"+String(p.id).padStart(3,"0")+".webp":"/api/cover/"+p.id} alt={"Capa de "+p.title} loading="lazy"/>}
export function ProductCard({p,favorite,onFavorite,onOpen}){return <article className="product-card">
 <button className="cover-button" onClick={()=>onOpen(p.id)} aria-label={"Ver "+p.title}><Cover p={p}/></button>
 <button className={"heart "+(favorite?"selected":"")} onClick={()=>onFavorite(p.id)} aria-label={favorite?"Remover dos favoritos":"Adicionar aos favoritos"}><Heart size={19} fill={favorite?"currentColor":"none"}/></button>
 <div className="product-info"><div className="product-meta"><span>{p.category}</span><span className="rating"><Star size={14} fill="currentColor"/> {p.rating?Number(p.rating).toFixed(1).replace(".",","):"Novo"}</span></div>
 <button className="title-button" onClick={()=>onOpen(p.id)}>{p.title}</button><p className="byline">por {p.author}</p>
 <div className="product-bottom"><strong>{p.access==="free"?"Gratuito":p.access==="subscription"?"No plano":money(p.price)}</strong><button className="round-action" onClick={()=>onOpen(p.id)} aria-label={"Detalhes de "+p.title}><ArrowUpRight size={18}/></button></div></div>
 </article>}

export const cleanCopy=s=>String(s??"").replaceAll(" de demonstração","").replaceAll(" simulada","").replaceAll(" simulado","").replaceAll(" Simulado","");
