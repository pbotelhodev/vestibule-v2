// House creatives only; deterministic v4-shaped identifiers reserve a separate demo identity.
const DEMO_IDENTITY=Object.freeze({company:"Vestibule · Demonstração",contactName:"Equipe de demonstração Vestibule",email:"vestibule-demonstracao@example.invalid",phone:"00000000000"});
const DEMO_CAMPAIGNS=Object.freeze([
 Object.freeze({id:"de000001-0000-4000-8000-000000000001",slug:"pro",title:"DEMONSTRAÇÃO · Vestibule Pro",description:"Conheça a opção Pro: simulados distintos sem limite de tentativas mensais e desempenho por matéria.",website:"https://vestibule.com.br/planos"}),
 Object.freeze({id:"de000002-0000-4000-8000-000000000002",slug:"premium",title:"DEMONSTRAÇÃO · Vestibule Premium",description:"Conheça a opção Premium, que permite refazer simulados e acompanhar sua evolução.",website:"https://vestibule.com.br/planos"}),
 Object.freeze({id:"de000003-0000-4000-8000-000000000003",slug:"institucional",title:"DEMONSTRAÇÃO · Vestibule para instituições",description:"Conheça os recursos da Vestibule para escolas e instituições de ensino.",website:"https://vestibule.com.br/enterprise"}),
]);
module.exports={DEMO_IDENTITY,DEMO_CAMPAIGNS};
