export { palettes, themeVariables } from "../../services/institutionBrandPalette.js";
export const subjectLabels = Object.freeze({GERAL:"Geral",MATEMATICA:"Matemática",PORTUGUES:"Português",FISICA:"Física",QUIMICA:"Química",BIOLOGIA:"Biologia",FILOSOFIA:"Filosofia",SOCIOLOGIA:"Sociologia",TECNOLOGIA:"Tecnologia",INGLES:"Inglês",ESPANHOL:"Espanhol",HISTORIA:"História",GEOGRAFIA:"Geografia"});
export const roleLabels = Object.freeze({ADMIN:"Administrador institucional",MANAGER:"Gestor",TEACHER:"Professor"});
export const jobTitleLabels=Object.freeze({DIRECTOR:"Diretor",COORDINATOR:"Coordenador",SUPERVISOR:"Supervisor",TEACHER:"Professor"});
export const institutionMemberLabel=member=>member?.isMaster?"Conta master":jobTitleLabels[member?.jobTitle]||roleLabels[member?.role]||"Integrante";
export function institutionMemberDisplayName(member) {
 if(member?.isMaster)return "Master";
 const name=String(member?.name||"").trim();
 const prefix={DIRECTOR:"Dir.",COORDINATOR:"Coord.",SUPERVISOR:"Sup.",TEACHER:"Prof."}[member?.jobTitle]||(member?.role==="TEACHER"?"Prof.":"");
 if(!prefix||!name)return name||"Integrante";
 const unprefixed=name.replace(/^(?:Sup|Coord|Dir|Prof)\.\s+/i,"");
 return prefix+" "+unprefixed;
}
export const moduleLabels = Object.freeze({simulados:"Simulados",simulados_vestibule:"Acervo Vestibule",simulados_proprios:"Simulados próprios",provas:"Provas",relatorios:"Relatórios",questoes:"Banco de questões",redacao:"Redação sem IA",redacao_ia:"Redação com IA"});
export const statusLabels = Object.freeze({ACTIVE:"Ativo",NOT_CONFIGURED:"Não configurado",PROPOSED:"Proposta",PENDING:"Pendente",APPROVED:"Aprovado",REJECTED:"Rejeitado",CANCELED:"Cancelado",SUSPENDED:"Suspenso",ENDED:"Encerrado",DRAFT:"Rascunho",TRASH:"Arquivado",DELETED:"Excluído"});
export const dateLabel = value => { if(!value)return "—"; const d=new Date(value); return Number.isNaN(+d) ? "—" : new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeZone:"America/Sao_Paulo"}).format(d); };
export const countLabel = value => Number.isFinite(Number(value)) && value!=null ? Number(value).toLocaleString("pt-BR") : "—";
export const moneyLabel = cents => Number.isFinite(Number(cents)) && cents!=null ? new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(cents)/100) : "—";
export const initials = name => String(name||"").trim().split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0].toUpperCase()).join("") || "V";