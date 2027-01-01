export const renewalLabels={DRAFT:"Rascunho",SUBMITTED:"Aguardando aprovação",PROPOSED:"Proposta enviada",AWAITING_PAYMENT:"Aguardando pagamento",PAID_SCHEDULED:"Pago · início programado",ACTIVE:"Ativo",REJECTED:"Recusado",CANCELLED:"Cancelado",EXPIRED:"Encerrado"};
export const renewalSourceLabels={INITIAL:"Primeira contratação",TRIAL:"Teste encerrado",ANNUAL:"Contrato anual"};
export const renewalDocumentLabels={CONTRACT:"Contrato",PAYMENT_INSTRUCTIONS:"Instruções de pagamento",PAYMENT_PROOF:"Comprovante de pagamento",RECEIPT:"Nota fiscal / recibo fornecido"};
export const renewalMoney=value=>Number.isSafeInteger(value)?(value/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}):"—";
export const renewalDate=value=>value&&Number.isFinite(+new Date(value))?new Date(value).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}):"—";
export const renewalError=error=>error?.response?.data?.message||error?.message||"Não foi possível concluir esta operação.";
export const renewalDocMax=3*1024*1024;
export async function readRenewalPdf(file,maxBytes=renewalDocMax){
 if(!file||file.size<5||file.size>maxBytes||file.type!=="application/pdf"&&!file.name.toLowerCase().endsWith(".pdf"))throw Error("Selecione um PDF válido dentro do limite permitido.");
 const bytes=new Uint8Array(await file.slice(0,5).arrayBuffer());
 if(String.fromCharCode(...bytes)!=="%PDF-")throw Error("O arquivo não possui formato PDF válido.");
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error("Não foi possível ler o PDF."));reader.onload=()=>{const raw=String(reader.result||"").split(",")[1];if(!raw)return reject(Error("PDF inválido."));resolve("data:application/pdf;base64,"+raw);};reader.readAsDataURL(file);});
}
export async function downloadRenewalPdf(api,path,kind){
 const {data}=await api.get(path,{responseType:"blob"});
 if(!(data instanceof Blob)||data.type!=="application/pdf")throw Error("O servidor não retornou um PDF válido.");
 const signature=new Uint8Array(await data.slice(0,5).arrayBuffer());
 if(String.fromCharCode(...signature)!=="%PDF-")throw Error("O documento retornado não é um PDF.");
 const url=URL.createObjectURL(data),link=document.createElement("a");link.href=url;link.download=(renewalDocumentLabels[kind]||"documento")+".pdf";document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
