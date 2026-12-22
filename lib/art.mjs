export const categories = [
 ["Design gráfico",["Identidade visual","Cartazes","Editorial"]],
 ["Planilhas",["Financeiro","Operações","Análise de dados"]],
 ["Apresentações",["Pitch","Aulas","Relatórios"]],
 ["Documentos",["Modelos","Planejamento","Recursos humanos"]],
 ["Redes sociais",["Stories","Feed","Campanhas"]],
 ["Ilustração",["Botânica","Geométrico","Editorial"]],
 ["Produtividade",["Agenda","Projetos","Rotinas"]],
 ["Marketing",["Estratégia","Conteúdo","Métricas"]]
];
export const titles = [
 ["Atlas de Identidade","Cartaz Formas Livres","Revista Margem","Marca em Camadas","Kit Tipográfico","Estúdio Monograma","Guia de Composição","Sistema Cromático"],
 ["Fluxo de Caixa Claro","Orçamento Anual","Painel de Vendas","Controle de Estoque","Mapa de Custos","Projeção Financeira","Indicadores em Dia","Gestão de Projetos"],
 ["Pitch Horizonte","Aula em Slides","Relatório Executivo","Apresentação Aurora","Proposta Comercial","Deck de Portfólio","Resultados Trimestrais"],
 ["Contrato de Serviços","Plano de Trabalho","Briefing Criativo","Manual de Processos","Ficha de Projeto","Roteiro de Entrevista","Relatório de Entrega"],
 ["Stories de Estúdio","Feed Editorial","Campanha de Lançamento","Carrossel Informativo","Agenda de Conteúdo","Kit de Reels","Coleção Sazonal"],
 ["Herbário Contemporâneo","Formas em Série","Linha Botânica","Recortes Urbanos","Texturas Vetoriais","Estudo de Superfícies","Paisagens Abstratas"],
 ["Agenda Semanal","Mapa de Prioridades","Quadro de Rotinas","Planejador de Metas","Calendário de Equipe","Caderno de Projetos","Ciclo de Hábitos"],
 ["Estratégia de Marca","Mapa de Campanha","Plano de Conteúdo","Métricas de Aquisição","Jornada do Cliente","Calendário Editorial","Guia de Posicionamento","Análise de Público","Plano de Distribuição"]
];
export {coverSvg} from "./covers.mjs";
import {coverSvg} from "./covers.mjs";
export const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true"><path fill="#713D72" d="M40 8h20l36 82H68L57 66c-5-12 7-19 22-24-22-5-31-16-29-30-2 14-11 25-29 30 15 5 27 12 22 24L32 90H4z"/><path fill="#D9EF83" d="M50 29c2 8 5 11 13 14-8 2-11 6-13 14-2-8-6-12-14-14 8-3 12-6 14-14z"/></svg>`;
export function pdfDocument(lines) {
 const clean=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\x20-\x7E]/g," ").slice(0,95).replace(/[\\()]/g,"\\$&");
 let pages=[];for(let i=0;i<Math.max(1,lines.length);i+=42)pages.push(lines.slice(i,i+42));
 let objs=["<< /Type /Catalog /Pages 2 0 R >>","", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
 let pageIds=[];
 for(let page of pages){
  let pageId=objs.length+1,streamId=pageId+1;pageIds.push(pageId);
  let stream="BT /F1 11 Tf 45 792 Td 17 TL "+page.map((l,i)=>(i?"T* ":"")+"("+clean(l)+") Tj").join("\n")+" ET BT /F1 8 Tf 45 24 Td (Ambiente de demonstracao) Tj ET";
  objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
 }
 objs[1]=`<< /Type /Pages /Kids [${pageIds.map(i=>i+" 0 R").join(" ")}] /Count ${pages.length} >>`;
 let out="%PDF-1.4\n",offsets=[0];objs.forEach((o,i)=>{offsets.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
 let start=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;return out;
}
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export function originalFile(id,title,cat) {
 const name=String(title).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9]+/g,"-").toLowerCase();
 if(cat===1||cat===6||cat===7){
  let headers=cat===1?["Descrição","Categoria","Entrada","Saída","Saldo"]:cat===6?["Tarefa","Responsável","Prazo","Prioridade","Estado"]:["Ação","Canal","Objetivo","Investimento","Resultado"];
  let examples=cat===1?[["Projeto A","Receita","2500","0","=C2-D2"],["Ferramentas","Despesa","0","180","=C3-D3"],["Projeto B","Receita","1400","0","=C4-D4"]]:cat===6?[["Planejar entrega","Equipe","2026-01-05","Alta","Em andamento"],["Revisar projeto","Equipe","2026-01-09","Média","Pendente"],["Finalizar","Equipe","2026-01-12","Baixa","Concluído"]]:[["Campanha inicial","Social","Reconhecimento","500","120"],["Boletim","E-mail","Relacionamento","120","45"],["Pesquisa","Orgânico","Conversão","80","18"]];
  return {filename:name+".csv",mime:"text/csv; charset=utf-8",body:"\ufeff"+[headers,...examples].map(row=>row.join(";")).join("\r\n")+"\r\n"};
 }
 if(cat===0||cat===4||cat===5){
  let palette=[["#713D72","#D9EF83","#38213F"],["#346874","#A7D2D0","#213B47"],["#A34B35","#EFB089","#512B2A"]][id%3];
  let body=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"><title>${esc(title)}</title><rect width="1080" height="1080" fill="${palette[2]}"/><circle cx="775" cy="360" r="245" fill="${palette[0]}"/><path d="M0 790L470 210 1080 850V1080H0Z" fill="${palette[1]}"/><g font-family="Georgia,serif" fill="${palette[2]}"><text x="72" y="850" font-size="48">COLEÇÃO AUTORAL</text><text x="72" y="940" font-size="62">${esc(title)}</text></g></svg>`;
  return {filename:name+".svg",mime:"image/svg+xml",body};
 }
 if(cat===2){
  let slides=[["Contexto","Apresente o cenário e a oportunidade."],["Objetivo","Descreva o resultado esperado."],["Proposta","Liste as entregas e seus benefícios."],["Próximos passos","Defina responsáveis e prazos."]];
  let body=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:20px system-ui;background:#38213f;color:white;margin:0}section{padding:8vw;min-height:65vh}h1{font:48px Georgia}button{padding:12px 22px;border:0;border-radius:8px;margin:8px;cursor:pointer}@media print{section[hidden]{display:block;page-break-before:always}button{display:none}}</style>${slides.map(([h,t],i)=>`<section ${i?"hidden":""}><small>Alvedrio · ${i+1}/4</small><h1>${esc(i?h:title)}</h1><p contenteditable="true">${esc(t)}</p></section>`).join("")}<button onclick="move(-1)">Anterior</button><button onclick="move(1)">Próximo</button><button onclick="print()">Imprimir</button><script>let i=0;function move(n){let s=[...document.querySelectorAll('section')];s[i].hidden=true;i=Math.max(0,Math.min(s.length-1,i+n));s[i].hidden=false}document.addEventListener('keydown',e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)})</script></html>`;
  return {filename:name+".html",mime:"text/html; charset=utf-8",body};
 }
 return {filename:name+".pdf",mime:"application/pdf",body:pdfDocument([title,"Alvedrio | Modelo original","", "Responsavel: __________________________________________","Data: _________________________________________________","","1. Contexto e necessidades","_______________________________________________________","_______________________________________________________","","2. Objetivo e entregas","_______________________________________________________","_______________________________________________________","","3. Prazos e proximos passos","_______________________________________________________","_______________________________________________________","","4. Revisao e aprovacao","_______________________________________________________"])};
}
