export const boletoStatusLabels={CREATING:"Geração em andamento",UNCERTAIN:"Situação a conferir",PENDING:"Aguardando pagamento",PAID:"Pagamento confirmado",REVIEW:"Em revisão"};
export const safeSandboxBoletoUrl=value=>{
 if(typeof value!=="string")return null;
 try{const url=new URL(value);return url.protocol==="https:"&&["sandbox.asaas.com","www.sandbox.asaas.com"].includes(url.hostname)&&!url.username&&!url.password&&!url.port&&url.pathname.startsWith("/b/")?url.href:null;}catch{return null;}
};
export const boletoLine=value=>typeof value==="string"&&/^\d{47}$/.test(value)?value:null;
export const validBoletoProjection=value=>Boolean(value&&typeof value.available==="boolean"&&(value.boleto===null||value.boleto&&Object.hasOwn(boletoStatusLabels,value.boleto.status)&&Number.isSafeInteger(value.boleto.amountCents)&&value.boleto.amountCents>=0));
export function brasiliaDay(offset=0){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const part=type=>parts.find(p=>p.type===type).value;
 const date=new Date(Date.UTC(Number(part("year")),Number(part("month"))-1,Number(part("day"))+offset));
 return date.toISOString().slice(0,10);
}
