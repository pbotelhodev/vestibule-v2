/** Normalize official INEP ITENS_PROVA CSVs only. No candidate microdata. */
const fs=require("fs"),path=require("path"),crypto=require("crypto");
const target=process.argv[3]||path.join(__dirname,"../src/data/enem"),input=process.argv[2];
if(!input)throw Error("Usage: node scripts/importEnemParameters.cjs <directory with ITENS_PROVA_YYYY.csv>");
fs.mkdirSync(target,{recursive:true});
const manifest={source:"https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/enem",format:1,years:[]};
for(let year=2009;year<=2025;year++){
 const file=[path.join(input,"ITENS_PROVA_"+year+".csv"),path.join(input,"vestibule-itens-"+year+".csv")].find(f=>fs.existsSync(f));if(!file)continue;
 const raw=fs.readFileSync(file),lines=raw.toString("latin1").trim().split(/\r?\n/),head=lines.shift().split(";");
 if(!["NU_PARAM_A","NU_PARAM_B","NU_PARAM_C"].every(k=>head.includes(k)))continue;
 const get=(r,k)=>r[head.indexOf(k)],proofs={},rows=new Map(),ambiguous=new Set();let excluded=0;
 for(const line of lines){
  const r=line.split(";"),proof=get(r,"CO_PROVA"),pos=Number(get(r,"CO_POSICAO")),area=get(r,"SG_AREA"),item=get(r,"CO_ITEM"),g=get(r,"TX_GABARITO"),lang=get(r,"TP_LINGUA")||"",color=get(r,"TX_COR");
  const rawParams=["NU_PARAM_A","NU_PARAM_B","NU_PARAM_C"].map(k=>get(r,k)),[a,b,c]=rawParams.map(v=>Number(v?.replace(",",".")));
  if(!/^\d+$/.test(proof)||!Number.isInteger(pos)||pos<1||pos>180||!["LC","CH","CN","MT"].includes(area)||!/^\d+$/.test(item)||!["","0","1"].includes(lang)||get(r,"IN_ITEM_ABAN")!=="0"||!/[ABCDE]/.test(g)||g.length!==1||rawParams.some(v=>!v||!v.trim())||![a,b,c].every(Number.isFinite)||a<=0||c<0||c>=1){excluded++;continue;}
  const key=proof+":"+pos+":"+lang,entry=[pos,lang,item,g,a,b,c],row={proof,area,color,adapted:get(r,"IN_ITEM_ADAPTADO")==="1",digital:get(r,"TP_VERSAO_DIGITAL")==="1",entry};
  if(ambiguous.has(key)){excluded++;continue;}
  if(rows.has(key)){if(JSON.stringify(rows.get(key))!==JSON.stringify(row)){rows.delete(key);ambiguous.add(key);excluded+=2;}else excluded++;continue;}
  rows.set(key,row);
 }
 for(const {proof,area,color,adapted,digital,entry} of rows.values()){
  if(!proofs[proof])proofs[proof]={area,color,adapted,digital,items:[]};
  if(proofs[proof].area!==area||proofs[proof].color!==color)throw Error("proof mismatch "+year+" "+proof);
  proofs[proof].items.push(entry);
 }
 for(const proof of Object.values(proofs))proof.items.sort((a,b)=>a[0]-b[0]||a[1].localeCompare(b[1]));
 fs.writeFileSync(path.join(target,year+".json"),JSON.stringify(proofs));
 manifest.years.push({year,source:"https://download.inep.gov.br/microdados/microdados_enem_"+year+".zip",entry:"ITENS_PROVA_"+year+".csv",sha256:crypto.createHash("sha256").update(raw).digest("hex"),valid:rows.size,excluded,ambiguous:ambiguous.size,proofs:Object.keys(proofs).length});
}
fs.writeFileSync(path.join(target,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");
console.log(manifest.years.map(({year,valid,excluded,ambiguous,proofs})=>({year,valid,excluded,ambiguous,proofs})));
