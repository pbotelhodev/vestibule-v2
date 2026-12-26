export function schoolSimulationCardState(item,history=[]){
 const base="/aluno/simulados/"+encodeURIComponent(item.id);
 if(item.completed){
  const resultId=item.resultId||history.find(row=>row.publicId===item.id)?.id;
  return {kind:"done",label:"Finalizado",button:"Ver resultado",disabled:false,href:resultId?base+"/"+encodeURIComponent(resultId):"/aluno/desempenho"};
 }
 if(item.scheduleStatus==="UPCOMING")return {kind:"upcoming",label:"Agendado",button:"Aguardando abertura",disabled:true,href:null};
 if(item.scheduleStatus==="ENDED")return {kind:"ended",label:"Encerrado",button:"Prazo encerrado",disabled:true,href:null};
 if(item.scheduleStatus==="IN_PROGRESS")return {kind:"progress",label:"Em andamento",button:"Continuar",disabled:false,href:base};
 return {kind:"available",label:"Novo",button:"Começar",disabled:false,href:base};
}
export function schoolSimulationDuration(item){
 const total=item.totalTimeSeconds??(Number(item.questions)*Number(item.timePerQuestionsSecond));
 if(!Number.isFinite(total)||total<0)return "—";
 const seconds=Math.floor(total),h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
 return [h?h+"h":null,m||h?m+"m":null,s||!h&&!m?s+"s":null].filter(Boolean).join(" ");
}
