export const moduleLabels={simulados:"Simulados",provas:"Provas",relatorios:"Relatórios de desempenho",questoes:"Banco de questões",redacao:"Redação sem IA",redacao_ia:"Redação com IA"};
export const sourceIds=["simulados_vestibule","simulados_proprios"];
export const sourceLabels={simulados_vestibule:"Acervo Vestibule",simulados_proprios:"Acervo da instituição"};
export function selectedSources(ids=[]){
 const selected=sourceIds.filter(id=>ids.includes(id));
 return ids.includes("simulados")?(selected.length?selected:[...sourceIds]):[];
}
export function selectModule(ids,id){
 if(id==="simulados"){
  return ids.includes(id)?ids.filter(v=>v!==id&&!sourceIds.includes(v)):[...ids,id,...sourceIds];
 }
 return ids.includes(id)?ids.filter(v=>v!==id):[...ids,id];
}
export function selectSource(ids,id){
 if(!ids.includes("simulados"))return ids;
 const current=selectedSources(ids),next=current.includes(id)?current.filter(v=>v!==id):[...current,id];
 const other=ids.filter(v=>!sourceIds.includes(v));
 return next.length?[...other,...sourceIds.filter(v=>next.includes(v))]:other.filter(v=>v!=="simulados");
}
export function contractedModuleLabels(ids=[]){
 const result=Object.entries(moduleLabels).filter(([id])=>ids.includes(id)).map(([id,label])=>{
  if(id!=="simulados")return label;
  const sources=selectedSources(ids);
  return label+" · "+sources.map(v=>sourceLabels[v]).join(" + ");
 });
 return result;
}
