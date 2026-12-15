/* Importar pedidos — leitura da tabela de necessidades de transporte (Excel ou texto do Copilot).
   Funções puras (sem acesso à app), expostas em window.IPD e testáveis em Node.
   Colunas esperadas: ID | Data | Hora | Nº Obra | Obra/Local | Tipo | Origem | Destino | Material/Equipamento |
   Quantidade | Unidade | Viatura pedida | Classificação | Grupo de frete | Pedido a alterar | Requisitante |
   Contacto receção | Ref. e-mail | Observações */
(function(root){
  "use strict";
  const norm=s=>String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/ /g," ").toLowerCase().replace(/\s+/g," ").trim();
  const txt=v=>v==null?"":String(v).replace(/ /g," ").replace(/\s+/g," ").trim();
  const pad=n=>String(n).padStart(2,"0");

  /* cabeçalho → campo */
  const CAMPOS=[
    ["id",["id"]],["data",["data"]],["hora",["hora"]],["obraNum",["n obra","no obra","nº obra","n.º obra","numero obra","obra n"]],
    ["obra",["obra/local","obra / local","obra","local"]],["tipo",["tipo"]],["origem",["origem"]],["destino",["destino"]],
    ["material",["material/equipamento","material / equipamento","material","equipamento"]],["qtd",["quantidade","qtd"]],["un",["unidade","un"]],
    ["viatura",["viatura pedida","viatura"]],["classif",["classificacao"]],["grupo",["grupo de frete","grupo"]],["alterar",["pedido a alterar"]],
    ["requisitante",["requisitante"]],["contacto",["contacto rececao","contacto recepcao","contacto"]],["ref",["ref. e-mail","ref e-mail","ref. email","referencia","ref"]],
    ["obs",["observacoes","obs"]]];
  const hNorm=h=>norm(h).replace(/[º°]/g,"").replace(/\.\s*/g,". ").replace(/\s+/g," ").trim();
  function mapaCab(row){const m={};const hs=(row||[]).map(hNorm);
    for(const [k,al] of CAMPOS){const alN=al.map(hNorm);let j=hs.findIndex((h,i)=>alN.includes(h)&&!Object.values(m).includes(i));if(j>=0)m[k]=j;}
    return m;}

  /* encontra a linha de cabeçalho (tem Tipo, Destino e Data) e devolve as linhas como objetos */
  function lerLinhas(rows){rows=rows||[];
    const hi=rows.findIndex(r=>{const m=mapaCab(r);return m.tipo!=null&&m.destino!=null&&m.data!=null;});
    if(hi<0)return null;const m=mapaCab(rows[hi]);const out=[];
    for(let i=hi+1;i<rows.length;i++){const r=rows[i]||[];if(!r.some(v=>txt(v)))continue;const o={_linha:i+1};
      for(const k of Object.keys(m))o[k]=r[m[k]];
      if(!txt(o.tipo)&&!txt(o.material)&&!txt(o.destino))continue;out.push(o);}
    return out;}

  /* texto colado (tabulações) → matriz */
  function lerTexto(t){return String(t||"").replace(/\r/g,"").split("\n").map(l=>l.split("\t"));}

  /* Tipo do Copilot → tipo da app */
  const TIPOS={"atribuir viatura":"viatura","viatura":"viatura","armazem":"armazem","fornecedor":"fornecedor","recolha":"recolha",
    "maquina":"maquina","maquinas":"maquina","cisterna":"cisterna","massas/fresagem":"massas","massas / fresagem":"massas","massas":"massas","fresagem":"massas",
    "agregados":"fornecedor","residuos":"recolha"};
  function tipoApp(t){return TIPOS[norm(t)]||null;}

  /* datas: "15/12/2026", Date do Excel, número de série do Excel → "AAAA-MM-DD" */
  function dataKey(v){if(v==null||v==="")return null;
    if(v instanceof Date&&!isNaN(v)){const x=new Date(v.getTime()+12*3600e3);return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}`;}
    if(typeof v==="number"&&v>20000&&v<80000){const x=new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5);return x.toISOString().slice(0,10);}
    const s=txt(v);let m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
    if(m){let y=+m[3];if(y<100)y+=2000;return `${y}-${pad(+m[2])}-${pad(+m[1])}`;}
    m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return `${m[1]}-${m[2]}-${m[3]}`;return null;}
  /* hora: "08:00", "8h30", "até 12:00", fração do Excel → {h:"HH:MM", ate:bool} */
  function horaDe(v){if(v==null||v==="")return null;
    if(typeof v==="number"&&v>=0&&v<1){const mi=Math.round(v*1440);return {h:`${pad(Math.floor(mi/60))}:${pad(mi%60)}`,ate:false};}
    if(v instanceof Date&&!isNaN(v))return {h:`${pad(v.getHours())}:${pad(v.getMinutes())}`,ate:false};
    const s=norm(v);const m=s.match(/(\d{1,2})\s*[:h]\s*(\d{2})?/);if(!m)return null;const hh=+m[1],mm=+(m[2]||0);if(hh>23||mm>59)return null;
    return {h:`${pad(hh)}:${pad(mm)}`,ate:/\bate\b|antes/.test(s)};}
  /* quantidade: 30 · "1-2" · "1 a 2" · "28" → {v:número (o maior), txt} */
  function qtdDe(v){if(v==null||v==="")return null;if(typeof v==="number")return {v,txt:String(v)};
    const s=txt(v).replace(",",".");const ns=(s.match(/\d+(?:\.\d+)?/g)||[]).map(Number);if(!ns.length)return null;return {v:Math.max(...ns),txt:s};}
  const numObra=v=>{const m=txt(v).match(/\d{3,5}/);return m?m[0]:"";};

  /* normaliza uma linha */
  function linha(o){const h=horaDe(o.hora);const q=qtdDe(o.qtd);
    return {linha:o._linha,idx:txt(o.id),data:dataKey(o.data),hora:h?h.h:"",horaAte:!!(h&&h.ate),obraNum:numObra(o.obraNum),obra:txt(o.obra),
      tipoTxt:txt(o.tipo),tipo:tipoApp(o.tipo),origem:txt(o.origem),destino:txt(o.destino),material:txt(o.material),
      qtd:q?q.v:null,qtdTxt:q?q.txt:"",un:txt(o.un),viatura:txt(o.viatura),classif:txt(o.classif),grupo:txt(o.grupo),alterar:txt(o.alterar),
      requisitante:txt(o.requisitante),contacto:txt(o.contacto),ref:txt(o.ref),obs:txt(o.obs)};}

  /* Linhas do mesmo grupo de frete, dia, tipo e percurso juntam-se num só pedido (vários materiais) */
  const JUNTA=["armazem","fornecedor","recolha"];
  function agrupar(ls){const out=[];const by={};
    for(const l of ls){const k=l.grupo&&JUNTA.includes(l.tipo)?[norm(l.grupo),l.data||"",l.tipo,norm(l.origem),norm(l.destino)].join("|"):null;
      if(k&&by[k]){by[k].linhas.push(l);continue;}const it={linhas:[l]};out.push(it);if(k)by[k]=it;}
    const ALT=x=>["alteracao","acrescimo"].includes(norm(x.classif));
    return out.map(it=>{const a=it.linhas[0];const alt=it.linhas.find(ALT);return {...a,classif:alt?alt.classif:a.classif,alterar:it.linhas.map(l=>l.alterar).find(Boolean)||"",linhas:it.linhas,materiais:it.linhas.map(l=>({material:l.material,qtd:l.qtd,qtdTxt:l.qtdTxt,un:l.un,obs:l.obs}))};});}

  /* chave estável (não reimporta a mesma linha) */
  function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h.toString(36);}
  function chave(it){return "i"+hash([it.ref,it.data,it.hora,it.tipoTxt,it.obraNum,it.obra,it.origem,it.destino,...it.linhas.map(l=>l.material+"·"+l.qtdTxt+"·"+l.un)].map(norm).join("|"));}

  /* Classificação: "alteracao" (Alteração/Acréscimo), "pendente" (falta informação), "pronto".
     ctx.obra(it) → obra encontrada (ou null); ctx.cliente(it) → cliente (cisternas) */
  function avaliar(it,ctx){ctx=ctx||{};const falta=[];const t=it.tipo;const c=norm(it.classif);
    if(!t)falta.push("tipo desconhecido ("+(it.tipoTxt||"vazio")+")");
    if(!it.data)falta.push("data");
    if(t&&t!=="cisterna"&&t!=="maquina"){if(!(ctx.obra&&ctx.obra(it)))falta.push(it.obraNum||it.obra?"obra não encontrada na plataforma":"obra");}
    if(t==="cisterna"&&!(ctx.cliente&&ctx.cliente(it))&&!it.obra)falta.push("cliente");
    if(t&&t!=="viatura"&&!it.origem)falta.push("origem");
    if(!it.destino)falta.push("destino");
    if(it.origem&&it.destino&&norm(it.origem)===norm(it.destino)&&t!=="viatura")falta.push("destino (igual à origem)");
    if(!it.materiais.some(m=>m.material))falta.push("material");
    if(t!=="viatura"&&it.materiais.some(m=>m.qtd==null))falta.push(it.materiais.length>1?"quantidade (de algum material)":"quantidade");
    if(c==="condicional")falta.push("confirmação (pedido condicional)");
    const lista=(c==="alteracao"||c==="acrescimo")?"alteracao":falta.length?"pendente":"pronto";
    return {lista,falta};}

  /* tudo de uma vez: matriz (Excel ou texto) → itens */
  function importar(rows){const ls=lerLinhas(rows);if(!ls)return null;const vistas={};
    return agrupar(ls.map(linha)).map(it=>{let k=chave(it);vistas[k]=(vistas[k]||0)+1;if(vistas[k]>1)k+="-"+vistas[k];return {...it,chave:k};});}

  const API={norm,lerLinhas,lerTexto,tipoApp,dataKey,horaDe,qtdDe,linha,agrupar,chave,avaliar,importar};
  if(typeof module!=="undefined"&&module.exports)module.exports=API;else root.IPD=API;
})(typeof window!=="undefined"?window:globalThis);
