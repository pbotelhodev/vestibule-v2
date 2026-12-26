const {rolesOf,hasStaffRole}=require("./staffRoles");
const AREAS=["SALES","AFFILIATE","CONTENT"];
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const metric=(key,label,value,unit)=>({key,label,value,...(unit?{unit}:{})});
const idValue=value=>{
  if(typeof value!=="string"||! /^[A-Za-z0-9_-]{1,128}$/.test(value))throw fail("Identificador inválido.");
  return value;
};
const byRecent=[{createdAt:"desc"},{id:"desc"}];
const recentLimit=15;
const money=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const auditWhere=(studentId,targetType,actions,extra={})=>({actorStudentId:studentId,targetType,action:{in:actions},...extra});
const distinctTargets=async(db,where)=>(await db.staffAudit.groupBy({by:["targetId"],where})).length;
const selectRecent={id:true,action:true,targetType:true,targetId:true,createdAt:true};
const mapAudit=(row,titles,descriptions)=>({id:row.id,title:titles[row.action]??"Atividade registrada",
  ...(descriptions.get(row.targetId)?{description:descriptions.get(row.targetId)}:{}),date:row.createdAt});

async function commercialMetrics(db,id){
  const institutionsCreated=auditWhere(id,"INSTITUTION",["CREATE_INSTITUTION"]);
  const institutionsUpdated=auditWhere(id,"INSTITUTION",["UPDATE_INSTITUTION","UPDATE_INSTITUTION_PROFILE"]);
  const leadUpdated=auditWhere(id,"ENTERPRISE_LEAD",["UPDATE_LEAD"]);
  const leadContacted={...leadUpdated,details:{path:["after"],equals:"CONTACTED"}};
  const leadConverted=auditWhere(id,"ENTERPRISE_LEAD",["CONVERT_LEAD"]);
  const recentWhere={actorStudentId:id,OR:[
    {targetType:"SUPPORT_TICKET",action:{in:["CREATE_SUPPORT_TICKET","UPDATE_SUPPORT_TICKET"]}},
    {targetType:"INSTITUTION",action:{in:["CREATE_INSTITUTION","UPDATE_INSTITUTION","UPDATE_INSTITUTION_PROFILE","ASSIGN_INSTITUTION_SIMULATION","UNASSIGN_INSTITUTION_SIMULATION"]}},
    {targetType:"INSTITUTION_TEAM_MEMBER",action:{in:["CREATE_INSTITUTION_TEAM_MEMBER","UPDATE_INSTITUTION_TEAM_MEMBER"]}},
    {targetType:"ENTERPRISE_LEAD",action:{in:["UPDATE_LEAD","CONVERT_LEAD","ARCHIVE_LEAD"]}}
  ]};
  const [ticketsCreated,ticketsResolved,created,updated,contacted,leads,converted,approvalGroups,events]=await Promise.all([
    db.supportTicket.count({where:{createdBy:id}}),
    db.supportTicket.count({where:{updatedBy:id,status:"RESOLVED"}}),
    distinctTargets(db,institutionsCreated),distinctTargets(db,institutionsUpdated),
    distinctTargets(db,leadContacted),distinctTargets(db,leadUpdated),distinctTargets(db,leadConverted),
    db.institutionChangeRequest.groupBy({by:["status"],where:{requestedBy:id},_count:{_all:true}}),
    db.staffAudit.findMany({where:recentWhere,select:selectRecent,orderBy:byRecent,take:recentLimit})
  ]);
  const instIds=[...new Set(events.filter(e=>e.targetType==="INSTITUTION").map(e=>e.targetId))];
  const leadIds=[...new Set(events.filter(e=>e.targetType==="ENTERPRISE_LEAD").map(e=>e.targetId))];
  // Show only organization names, not support descriptions or any raw audit JSON.
  const [instNames,leadNames]=await Promise.all([
    instIds.length?db.student.findMany({where:{id:{in:instIds},role:"INSTITUTION"},select:{id:true,name:true}}):[],
    leadIds.length?db.enterpriseLead.findMany({where:{id:{in:leadIds}},select:{id:true,institutionName:true}}):[]
  ]);
  const descriptions=new Map([...instNames.map(v=>[v.id,v.name]),...leadNames.map(v=>[v.id,v.institutionName])]);
  const titles={
    CREATE_SUPPORT_TICKET:"Chamado criado",UPDATE_SUPPORT_TICKET:"Chamado atualizado",CREATE_INSTITUTION:"Instituição cadastrada",
    UPDATE_INSTITUTION:"Instituição atualizada",UPDATE_INSTITUTION_PROFILE:"Perfil institucional atualizado",
    ASSIGN_INSTITUTION_SIMULATION:"Simulado associado à instituição",UNASSIGN_INSTITUTION_SIMULATION:"Associação de simulado removida",
    CREATE_INSTITUTION_TEAM_MEMBER:"Contato institucional cadastrado",UPDATE_INSTITUTION_TEAM_MEMBER:"Contato institucional atualizado",
    UPDATE_LEAD:"Lead comercial atualizado",CONVERT_LEAD:"Solicitação comercial convertida",ARCHIVE_LEAD:"Solicitação comercial arquivada"
  };
  return {metrics:[
    metric("ticketsCreated","Chamados criados",ticketsCreated),
    metric("ticketsResolved","Chamados resolvidos com última atualização do colaborador",ticketsResolved),
    metric("institutionsCreated","Instituições cadastradas",created),
    metric("institutionsUpdated","Instituições distintas atualizadas",updated),
    metric("leadsContacted","Leads com contato registrado",contacted),
    metric("leadsUpdated","Leads distintos atualizados",leads),
    metric("leadsConverted","Solicitações comerciais convertidas",converted),
    ...[["PENDING","Solicitações institucionais pendentes"],["APPROVED","Solicitações institucionais aprovadas"],["REJECTED","Solicitações institucionais rejeitadas"]].map(([status,label])=>metric("institutionRequests"+status,label,approvalGroups.find(group=>group.status===status)?._count._all??0))
  ],recent:events.map(row=>mapAudit(row,titles,descriptions))};
}

async function contentMetrics(db,id){
  const created=auditWhere(id,"Simulation",["SIMULATION_CREATE"]);
  const updated=auditWhere(id,"Simulation",["SIMULATION_UPDATE"]);
  // Existing audit records represent publication actions or saves that explicitly included
  // published=true, not necessarily a state transition. Count distinct targets historically,
  // never claim these are all still published today.
  const published={actorStudentId:id,targetType:"Simulation",OR:[
    {action:"SIMULATION_CREATE",details:{path:["published"],equals:true}},
    {action:"SIMULATION_UPDATE",AND:[
      {details:{path:["fields"],array_contains:["published"]}},
      {details:{path:["published"],equals:true}}
    ]}
  ]};
  const [createdCount,updatedCount,publishedCount,submissions,pending,approved,rejected,events]=await Promise.all([
    distinctTargets(db,created),distinctTargets(db,updated),distinctTargets(db,published),
    db.staffAudit.count({where:auditWhere(id,"Simulation",["SIMULATION_SUBMIT"])}),
    db.simulation.count({where:{submittedBy:id,reviewStatus:"PENDING",deletedAt:null,ownerInstitutionId:null}}),
    db.simulation.count({where:{submittedBy:id,reviewStatus:"APPROVED",deletedAt:null,ownerInstitutionId:null}}),
    db.simulation.count({where:{submittedBy:id,reviewStatus:"REJECTED",deletedAt:null,ownerInstitutionId:null}}),
    db.staffAudit.findMany({where:auditWhere(id,"Simulation",["SIMULATION_CREATE","SIMULATION_UPDATE","SIMULATION_SUBMIT"]),select:selectRecent,orderBy:byRecent,take:recentLimit})
  ]);
  const ids=[...new Set(events.map(e=>e.targetId))];
  const simulations=ids.length?await db.simulation.findMany({where:{id:{in:ids}},select:{id:true,title:true}}):[];
  const descriptions=new Map(simulations.map(s=>[s.id,s.title]));
  return {metrics:[
    metric("simulationsCreated","Simulados criados",createdCount),
    metric("simulationsUpdated","Simulados distintos atualizados",updatedCount),
    metric("publications","Simulados com publicação registrada anteriormente (histórico)",publishedCount),
    metric("submissions","Envios para aprovação (histórico)",submissions),
    metric("submissionsPending","Envios pendentes (estado atual)",pending),
    metric("submissionsApproved","Envios aprovados (estado atual)",approved),
    metric("submissionsRejected","Envios devolvidos (estado atual)",rejected)
  ],recent:events.map(row=>mapAudit(row,{SIMULATION_CREATE:"Simulado criado",SIMULATION_UPDATE:"Simulado atualizado",SIMULATION_SUBMIT:"Simulado enviado para aprovação"},descriptions))};
}

async function affiliateMetrics(db,id,collaborator){
  const where={sellerId:id,status:"CONFIRMED"};
  const [aggregate,buyers,events]=await Promise.all([
    db.couponRedemption.aggregate({where,_count:{_all:true},_sum:{paidCents:true,commissionCents:true}}),
    db.couponRedemption.groupBy({by:["buyerId"],where}),
    db.couponRedemption.findMany({where,select:{id:true,promoCode:true,plan:true,billing:true,paidCents:true,commissionCents:true,createdAt:true},orderBy:byRecent,take:recentLimit})
  ]);
  const code=collaborator.promoCode??null;
  return {metrics:[
    metric("confirmedSales","Vendas confirmadas",aggregate._count._all),
    metric("uniqueBuyers","Clientes distintos confirmados",buyers.length),
    metric("paidCents","Total pago pelos clientes",aggregate._sum.paidCents??0,"BRL_CENTS"),
    metric("commissionCents","Comissão confirmada",aggregate._sum.commissionCents??0,"BRL_CENTS")
  ],coupon:{code,commissionBps:collaborator.commissionBps??0},recent:events.map(row=>({id:row.id,title:"Venda confirmada",
    description:`${row.plan==="PREMIUM"?"Premium":"Pro"} ${row.billing==="annual"?"anual":"mensal"} · cupom ${row.promoCode} · comissão ${money.format(row.commissionCents/100)}`,
    date:row.createdAt}))};
}

async function getCollaboratorMetrics(db,actor,studentId,area){
  if(!actor?.studentId||!actor.active||actor.removedAt||!hasStaffRole(actor,"ADMIN"))throw fail("Acesso não autorizado.",403);
  idValue(studentId);
  if(!AREAS.includes(area))throw fail("Área inválida. Escolha comercial, divulgação ou conteúdo.");
  return db.$transaction(async tx=>{
    const target=await tx.staffAccess.findUnique({where:{studentId},select:{studentId:true,role:true,roles:true,active:true,removedAt:true,username:true,promoCode:true,commissionBps:true,student:{select:{name:true,status:true}}}});
    if(!target||target.removedAt||!hasStaffRole(target,area))throw fail("Colaborador não encontrado nesta área.",404);
    const collaborator={studentId:target.studentId,name:target.student?.name??null,username:target.username??null,roles:rolesOf(target),active:target.active&&target.student?.status==="ACTIVE"};
    const result=area==="SALES"?await commercialMetrics(tx,studentId):area==="CONTENT"?await contentMetrics(tx,studentId):await affiliateMetrics(tx,studentId,target);
    return {collaborator,area,period:"ALL_TIME",...result};
  },{isolationLevel:"RepeatableRead"});
}
module.exports={getCollaboratorMetrics};
