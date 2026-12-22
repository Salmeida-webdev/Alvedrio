const palettes=[
 [["#643E74","#E4C7ED","#F2E5C6","#30233E"],["#A94A37","#F0AB83","#F8E0C6","#512C36"],["#285B62","#9CC7BE","#EBE9CF","#183940"]],
 [["#235E5C","#A7D6C6","#EBF0DC","#163D40"],["#374C78","#A9BCE9","#E7EDFA","#202E4E"],["#596D36","#C9D791","#F2EBD6","#303A23"]],
 [["#4A3871","#C3ACEC","#F1E8F5","#2E2349"],["#965034","#F2C18D","#FAE7D8","#4A2D2A"],["#276271","#A8D5D0","#E7F1E9","#173741"]],
 [["#7B4938","#DAB188","#F3E6D4","#452E2A"],["#435C80","#BDCCE8","#EDF1F5","#25354C"],["#72516F","#D3B7CF","#F4E6EC","#402E45"]],
 [["#943F64","#EFABC4","#F6DFE6","#4B233D"],["#346473","#9CCED4","#E1F0E5","#213C49"],["#955B32","#EBC88C","#F5E9D0","#4A3027"]],
 [["#536B3D","#B9CE85","#ECEACD","#32412D"],["#583D78","#BDAFE3","#F0E2F4","#30254A"],["#9B4E3D","#EAA784","#F7E4D3","#542F35"]],
 [["#346874","#A7D2D0","#E5F0E9","#213B47"],["#70437A","#CEAAD7","#F2E8F2","#3A2748"],["#736230","#DED18B","#F3EBD1","#403822"]],
 [["#A34B35","#EFB089","#F7E1CE","#512B2A"],["#425A8B","#B3C7E7","#E8EFF4","#293755"],["#6D4777","#D7B0D9","#F1E3EC","#402744"]]
];
const names=["DESIGN GRÁFICO","PLANILHAS","APRESENTAÇÕES","DOCUMENTOS","REDES SOCIAIS","ILUSTRAÇÃO","PRODUTIVIDADE","MARKETING"];
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export function coverSvg(id,title,category=0){
 let c=category%8,[a,b,p,d]=palettes[c][Math.floor((id-1)/2)%3],v=(id-1)%7,art="";
 let rect=(x,y,w,h,fill,r=0,extra="")=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
 let circle=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
 let line=(x,y,X,Y,col,sw=2)=>`<path d="M${x} ${y}L${X} ${Y}" stroke="${col}" stroke-width="${sw}" fill="none"/>`;
 let txt=(x,y,t,sz,col,font="Arial",weight=700)=>`<text x="${x}" y="${y}" fill="${col}" font-family="${font}" font-weight="${weight}" font-size="${sz}">${esc(t)}</text>`;
 if(c===0){
  art+=`<g transform="translate(75 23) rotate(${v%2?5:-5} 145 110)">`+rect(0,0,285,228,p,4);
  if(v%3===0){art+=txt(20,131,["Aa","Aa","Aa"][v%3],92,d,"Georgia")+rect(22,151,239,4,a)+rect(22,165,153,4,a)+rect(22,179,190,4,a);}
  if(v%3===1){for(let i=0;i<6;i++)art+=rect(18+i%3*82,18+Math.floor(i/3)*84,72,74,[a,b,d][(i+v)%3],i%2?36:2);}
  if(v%3===2){art+=circle(142,100,68,a)+rect(100,45,82,110,b,40)+`<path d="M53 154L230 48" stroke="${d}" stroke-width="12"/>`;art+=txt(19,205,"ESTUDO "+String(id).padStart(2,"0"),13,d);}
  art+="</g>";for(let i=0;i<3;i++)art+=rect(350,52+i*49,50,41,[b,p,d][i],4);
 }else if(c===1){
  art+=rect(47,28,386,216,p,8)+rect(47,28,386,28,d,8)+txt(62,47,"PAINEL / "+String(id).padStart(2,"0"),12,p);
  for(let j=0;j<5;j++)for(let i=0;i<5;i++){let x=61+i*41,y=72+j*29;art+=rect(x,y,37,24,j===0?a:(i+j+v)%3===0?b:"#ffffff",2);if(j>0)art+=rect(x+5,y+9,10+(i*j+v)%14,3,d,2);}
  for(let i=0;i<5;i++){let h=22+(v*13+i*19)%76;art+=rect(281+i*27,212-h,18,h,[a,b,d][i%3],3);}art+=line(276,216,421,216,d);
 }else if(c===2){
  art+=`<g transform="translate(54 34) rotate(${v%2?5:-4} 185 100)">`+rect(12,10,365,202,b,6)+rect(0,0,365,202,p,6);
  if(v%2===0){art+=rect(15,15,151,172,a,3)+circle(86,84,47,b)+`<path d="M15 166L90 88 166 160V187H15z" fill="${d}"/>`;for(let j=0;j<5;j++)art+=rect(185,40+j*25,145-j*13,j===0?9:5,j===0?a:d,2);}
  else{art+=rect(14,14,337,78,a,3)+circle(294,53,26,b);for(let j=0;j<3;j++)art+=rect(18+j*111,110,99,69,[b,a,d][j],4);}
  art+="</g>";
 }else if(c===3){
  for(let k=2;k>=0;k--){let x=120+k*13,y=19+k*8;art+=rect(x,y,180,222,[p,b,d][k],4);}
  art+=rect(117,19,180,222,p,4)+rect(135,41,78,7,a,2);
  for(let j=0;j<9;j++){let y=64+j*17;art+=rect(135,y,140-(j%3)*18,3,j%4===0?a:d,2);}
  art+=circle(311,192,30,b)+txt(300,198,"✓",21,d);
 }else if(c===4){
  art+=`<g transform="translate(68 31) rotate(-7 110 100)">`+rect(0,0,204,206,p,7)+rect(12,12,180,135,a,3);
  art+=circle(136,55,29,b)+`<path d="M12 136L75 64 142 130 192 94V147H12Z" fill="${d}"/>`;
  art+=rect(14,159,111,5,a,2)+rect(14,172,151,4,d,2)+rect(14,184,90,4,d,2)+"</g>";
  art+=`<g transform="translate(263 52) rotate(9 65 90)">`+rect(0,0,128,177,d,14)+rect(7,12,114,149,b,8)+circle(65,73,34,a)+txt(25,138,"STORY",14,d)+"</g>";
 }else if(c===5){
  if(v%2===0){
   for(let s=0;s<3;s++){let x=126+s*106,y=246-(s%2)*30;
    art+=`<path d="M${x} ${y} Q${x-20} 138 ${x+15} 32" stroke="${d}" stroke-width="4" fill="none"/>`;
    for(let j=0;j<5;j++){let yy=65+j*31,xx=x+Math.sin(j)*8;art+=`<ellipse cx="${xx-15}" cy="${yy}" rx="10" ry="24" transform="rotate(-44 ${xx-15} ${yy})" fill="${[a,b][(s+j)%2]}"/><ellipse cx="${xx+17}" cy="${yy+10}" rx="10" ry="24" transform="rotate(42 ${xx+17} ${yy+10})" fill="${[b,a][(s+j)%2]}"/>`;}
   }
  }else{for(let k=0;k<9;k++){let x=83+(k%3)*110,y=37+Math.floor(k/3)*69;art+=`<path d="M${x} ${y+58}Q${x-8} ${y} ${x+51} ${y}Q${x+95} ${y+5} ${x+86} ${y+58}Z" fill="${[a,b,d][(k+v)%3]}"/>`;}}
 }else if(c===6){
  art+=rect(57,25,365,216,p,9)+rect(57,25,365,37,d,9)+txt(75,49,"SEMANA / "+String(id).padStart(2,"0"),12,p);
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){let x=72+i*57,y=76+j*38;art+=rect(x,y,49,31,(i+j+v)%4===0?a:(i*j+v)%3===0?b:"#ffffff",5);if((i+j+v)%4===0)art+=line(x+8,y+15,x+17,y+21,p,3)+line(x+17,y+21,x+33,y+8,p,3);}
 }else{
  art+=rect(54,30,373,210,p,8);
  for(let j=0;j<4;j++){let w=235-j*39;art+=rect(85+(235-w)/2,48+j*43,w,33,[a,b,d,a][j],7);}
  art+=circle(365,87,27,b)+txt(348,92,"%",19,d)+line(348,135,400,135,a,4)+line(348,151,390,151,d,3);
 }
 let words=String(title).split(" "),lines=[""];for(let w of words){let i=lines.length-1;if((lines[i]+" "+w).trim().length>25&&lines.length<2)lines.push(w);else lines[i]=(lines[i]+" "+w).trim();}
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 350" role="img" aria-label="${esc(title)}"><rect width="480" height="350" fill="${a}"/><g opacity=".24" fill="none" stroke="${b}"><circle cx="448" cy="15" r="45"/><circle cx="448" cy="15" r="60"/><circle cx="448" cy="15" r="75"/></g>${art}<rect y="270" width="480" height="80" fill="${d}"/>${txt(21,288,names[c],10,b)}${lines.map((l,i)=>txt(21,316+i*19,l,lines.length>1?19:24,p,"Georgia")).join("")}<text x="456" y="337" font-family="Arial" font-size="10" text-anchor="end" fill="${b}">A / ${String(id).padStart(2,"0")}</text></svg>`;
}
