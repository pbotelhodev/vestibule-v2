import { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Copy, CreditCard, LoaderCircle, LockKeyhole, QrCode, RefreshCw, X } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import { digitsOnly } from "../../services/formatters";
import { money } from "../../services/pricing";
import { sandboxPaymentAllowed, paymentOrderStatus as statusOf, paymentOrderConfirmed as confirmed, paymentOrderEnded as ended, paymentOrderPending as pending, resumeCheckoutOrder } from "../../services/checkout";

const action="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#076961] disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50";
const field="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const providerPath="/checkout/asaas";
const errorText=error=>{const message=error.response?.data?.message;if(typeof message!=="string"||/asaas|sandbox|provedor|fict[ií]ci|homologa|simula[cç]|cart[ãa]o de teste/i.test(message))return "Não foi possível concluir o pagamento. Confira o status e tente novamente.";return message;};
const fmtTaxId=value=>{const d=digitsOnly(value).slice(0,11);return d.replace(/^(\d{3})(\d)/,"$1.$2").replace(/^(\d{3}\.\d{3})(\d)/,"$1.$2").replace(/(\d{3})(\d{1,2})$/,(m,l,r)=>d.length>9?l+"-"+r:m);};
const qrSource=image=>{const value=String(image||"").replace(/^data:image\/png;base64,/,"");return value.length<=300000&&/^[A-Za-z0-9+/=]+$/.test(value)?"data:image/png;base64,"+value:"";};
function currentOrders(result){return Array.isArray(result)?result:Array.isArray(result?.items)?result.items:Array.isArray(result?.orders)?result.orders:[];}

function PaymentReceipt({order,actionClass}){
 const plan=order.plan==="premium"?"Premium":"Pro";
 const billing=order.billing==="annual"?"Anual":"Mensal";
 const method=order.paymentMethod==="card"?"Cartão de crédito":order.paymentMethod==="pix_automatic"?"Pix Automático":"Pix";
 const issued=order.createdAt?new Date(order.createdAt).toLocaleDateString("pt-BR"):"—";
 return <div className="space-y-4">
  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
   <div className="bg-gradient-to-b from-teal-50 to-white px-5 pb-5 pt-6 text-center">
    <div className="mx-auto grid size-14 place-items-center rounded-full bg-teal-100 text-teal-700 ring-4 ring-white"><CheckCircle2 size={29}/></div>
    <h3 className="mt-4 text-xl font-bold tracking-tight text-slate-900">Pagamento confirmado!</h3>
    <p className="mt-1 text-sm text-slate-500">Tudo certo com sua assinatura.</p>
    <p className="mt-4 text-3xl font-extrabold tracking-tight text-teal-800">{money(order.amountCents/100)}</p>
    <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Valor confirmado</p>
   </div>
   <div className="relative border-t border-dashed border-slate-300 px-5 py-4">
    <span aria-hidden="true" className="absolute -left-3 -top-3 size-6 rounded-full border border-slate-200 bg-slate-50"/><span aria-hidden="true" className="absolute -right-3 -top-3 size-6 rounded-full border border-slate-200 bg-slate-50"/>
    <dl className="space-y-3 text-sm">
     {[["Plano","Vestibule "+plan],["Periodicidade",billing],["Pagamento",method],...(order.installmentCount>1?[["Parcelamento",order.installmentCount+"x de "+money(Math.floor(order.amountCents/order.installmentCount)/100)+(order.amountCents%order.installmentCount?" (última ajustada)":"")]]:[]),["Pedido emitido em",issued]].map(([label,value])=><div key={label} className="flex justify-between gap-3"><dt className="text-slate-500">{label}</dt><dd className="text-right font-semibold text-slate-800">{value}</dd></div>)}
     <div className="border-t border-dashed border-slate-200 pt-3"><dt className="text-xs text-slate-500">Protocolo do pedido</dt><dd className="mt-1 break-all font-mono text-xs font-semibold text-slate-700">{order.id}</dd></div>
    </dl>
   </div>
   <div className="border-t border-slate-100 bg-slate-50 px-5 py-3 text-center text-xs leading-5 text-slate-500">Vestibule · Comprovante de assinatura</div>
  </div>
  <Link to="/portal" className={actionClass}>Acessar plataforma <ArrowRight size={16}/></Link>
 </div>;
}
export default function AsaasPaymentModal({open,onClose,plan,method,pricing,mode,upgradeQuote,requestedCoupon,returnOrderId,payerNameDefault=""}){
 const dialog=useRef(null),inflight=useRef(false),key=useRef(null);
 const [savedDocument,setSavedDocument]=useState(null),[useSavedCpf,setUseSavedCpf]=useState(false),[saveBillingCpf,setSaveBillingCpf]=useState(false),[cardNumber,setCardNumber]=useState(""),[expiryMonth,setExpiryMonth]=useState(""),[expiryYear,setExpiryYear]=useState(""),[ccv,setCcv]=useState(""),[installmentCount,setInstallmentCount]=useState(1),[autoPix,setAutoPix]=useState(false),[config,setConfig]=useState(null),[ordersReady,setOrdersReady]=useState(false),[configError,setConfigError]=useState(""),[order,setOrder]=useState(null),[previousRecurrence,setPreviousRecurrence]=useState(null),[payerName,setPayerName]=useState(payerNameDefault),[taxId,setTaxId]=useState(""),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[copied,setCopied]=useState(false),[revision,setRevision]=useState(0);
 const [savedCardInfo,setSavedCardInfo]=useState(null),[useSavedCard,setUseSavedCard]=useState(false),[saveCard,setSaveCard]=useState(false),[verification,setVerification]=useState(""),[codeSent,setCodeSent]=useState(false),[cardActionBusy,setCardActionBusy]=useState(false);
 const selectedCard=useSavedCard?savedCardInfo?.card:null;
 const [replacePremium,setReplacePremium]=useState(false);
 const billing=pricing.annual?"annual":"monthly",paymentMethod=method==="card"?"card":billing==="monthly"&&autoPix&&config?.pixAutomatic?"pix_automatic":"pix",recurring=billing==="monthly"&&paymentMethod!=="pix",annualUpgrade=mode==="upgrade"&&pricing.annual;
 const estimate=annualUpgrade?upgradeQuote?.totalDue:null;
 const document=digitsOnly(taxId),matchedMethod=sandboxPaymentAllowed(config,paymentMethod);
 const validCard=["4539656048392220","5263837253278275","4444444444444444","5184019740373151","4916561358240741"].includes(digitsOnly(cardNumber))&&/^(0[1-9]|1[0-2])$/.test(expiryMonth)&&/^20\d{2}$/.test(expiryYear)&&/^\d{3}$/.test(ccv)&&(document.length===11&&!/^([0-9])\1+$/.test(document)||useSavedCpf&&savedDocument?.saved);
 const verificationReady=!selectedCard||(savedCardInfo.verification==="password"?verification.length>0:savedCardInfo.verification==="email"&&/^\d{6}$/.test(verification));
 const createAllowed=ordersReady&&!configError&&matchedMethod&&(!annualUpgrade||upgradeQuote?.confirmed&&upgradeQuote.totalDue>0);
 const orderAmount=Number.isSafeInteger(order?.amountCents)?order.amountCents/100:null;
 const displayTotal=orderAmount??(annualUpgrade?estimate:pricing.total);
 const qr=qrSource(order?.qr?.encodedImage),payload=typeof order?.qr?.payload==="string"?order.qr.payload:"";
 const orderId=order?.id,orderPending=pending(order),effectiveMethod=order?.paymentMethod||paymentMethod,effectiveRecurring=order?.recurring??recurring;
 useEffect(()=>{if(!open)return;let active=true;api.get("/student/billing-document").then(({data})=>{if(active){setSavedDocument(data);setUseSavedCpf(Boolean(data?.saved));setSaveBillingCpf(false);}}).catch(()=>{if(active){setSavedDocument(null);setUseSavedCpf(false);}});return()=>{active=false;};},[open]);
 useEffect(()=>{if(!open||method!=="card")return;let active=true;api.get(providerPath+"/saved-card").then(({data})=>{if(active){setSavedCardInfo(data);setUseSavedCard(Boolean(data.card&&data.verification));setSaveCard(false);setVerification("");setCodeSent(false);}}).catch(()=>{if(active){setSavedCardInfo(null);setUseSavedCard(false);}});return()=>{active=false;};},[open,method,revision]);
 async function requestCardCode(){if(cardActionBusy||!selectedCard)return;setCardActionBusy(true);setError("");try{await api.post(providerPath+"/saved-card/code",{cardId:selectedCard.id});setCodeSent(true);}catch(e){setError(errorText(e));}finally{setCardActionBusy(false);}}
 async function forgetCard(){if(cardActionBusy||!window.confirm("Remover o cartão salvo? As assinaturas já contratadas não serão canceladas."))return;setCardActionBusy(true);setError("");try{const {data}=await api.delete(providerPath+"/saved-card");setSavedCardInfo(data);setUseSavedCard(false);setVerification("");key.current=null;}catch(e){setError(errorText(e));}finally{setCardActionBusy(false);}}
 useEffect(()=>{const node=dialog.current;if(!node)return;if(open&&!node.open)node.showModal();else if(!open&&node.open)node.close();},[open]);
 useEffect(()=>{
  if(!open)return;let active=true;setOrdersReady(false);setConfigError("");
  api.get(providerPath+"/config").then(async({data})=>{
   if(!active)return;setConfig(data);
   if(returnOrderId){
    try{const {data:returned}=await api.get(providerPath+"/orders/"+encodeURIComponent(returnOrderId));if(!active)return;if(returned?.id!==returnOrderId||returned?.plan!==plan.toLowerCase()||!["annual","monthly"].includes(returned.billing)||!["pix","pix_automatic","card"].includes(returned.paymentMethod)){setConfigError("Este pedido não corresponde ao plano ou à forma de pagamento selecionada. Volte à assinatura para conferir os dados.");return;}setOrder(returned);setOrdersReady(true);}catch(error){if(active)setConfigError(errorText(error));}
    return;
   }
   if(data?.enabled){try{const {data:existing}=await api.get(providerPath+"/orders");if(!active)return;const list=currentOrders(existing);const found=resumeCheckoutOrder(list,plan,billing,paymentMethod);const previous=list.find(item=>confirmed(item)&&item.recurring&&["PENDING","ACTIVE"].includes(item.recurrenceStatus));setPreviousRecurrence(previous||null);setOrder(found);setOrdersReady(true);}catch{if(active)setConfigError("Não foi possível conferir os pedidos anteriores. Tente novamente antes de criar uma cobrança.");}}
   else setOrdersReady(true);
  }).catch(()=>{if(active){setConfig(null);setConfigError("Não foi possível verificar a disponibilidade do pagamento.");}});
  return()=>{active=false;};
 },[open,revision,plan,billing,paymentMethod,returnOrderId]);
 useEffect(()=>{
  if(!open||!orderId||!orderPending)return;
  let active=true,checking=false;
  async function check(){if(checking)return;checking=true;try{const {data}=await api.get(providerPath+"/orders/"+encodeURIComponent(orderId));if(active&&data?.id===orderId)setOrder(data);}catch{/* Do not assume success or failure if the network is unavailable. */}finally{checking=false;}}
  const timer=window.setInterval(check,5000);window.addEventListener("focus",check);return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",check);};
 },[open,orderId,orderPending]);
 async function create(event){
  event.preventDefault();if(inflight.current||!createAllowed||orderPending||confirmed(order))return;
  if(payerName.trim().length<3){setError("Informe o nome completo do pagador.");return;}
  if(!(useSavedCpf&&savedDocument?.saved||document.length===11&&!/^([0-9])\1+$/.test(document))){setError("Informe um CPF válido.");return;}
  if(paymentMethod==="card"&&!selectedCard&&!validCard){setError("Confira o número do cartão, a validade e o CVV. Cartão não aceito.");return;}
  if(paymentMethod==="card"&&!verificationReady){setError("Confirme sua identidade para usar o cartão salvo.");return;}
  if(mode==="downgrade"&&!replacePremium){setError("Confirme a substituição do Premium antes de pagar.");return;}
  if(recurring&&!consent){setError("Confirme a autorização de renovação mensal.");return;}
  if(previousRecurrence&&!window.confirm("Para substituir a assinatura, a renovação automática anterior será cancelada antes de gerar o novo pedido. O acesso atual permanece até a confirmação do novo pagamento. Continuar?"))return;
  inflight.current=true;setBusy(true);setError("");
  if(!key.current)key.current=crypto.randomUUID();
  try{
   if(previousRecurrence){const {data:closed}=await api.post(providerPath+"/orders/"+encodeURIComponent(previousRecurrence.id)+"/cancel");if(closed?.id!==previousRecurrence.id||closed.recurrenceStatus!=="CANCELED")throw Error("Não foi possível encerrar a renovação anterior.");setPreviousRecurrence(null);}
   const {data}=await api.post(providerPath+"/orders",{plan:plan.toLowerCase(),billing,paymentMethod,installmentCount:billing==="annual"&&paymentMethod==="card"?installmentCount:1,expectedAmountCents:Math.round(displayTotal*100),code:pricing.couponCode||requestedCoupon||undefined,idempotencyKey:key.current,payerName:payerName.trim(),...(useSavedCpf?{useSavedCpf:true}:{cpfCnpj:document,...(saveBillingCpf?{saveBillingCpf:true}:{})}),...(paymentMethod==="card"?(selectedCard?{savedCardId:selectedCard.id,savedCardVerification:verification}:{sandboxCard:{number:digitsOnly(cardNumber),expiryMonth,expiryYear,ccv},...(saveCard?{saveCard:true}:{})}):{}),...(recurring?{consentRecurring:consent}:{}),...(mode==="downgrade"?{replacePremium}: {})});
   if(!data?.id)throw Error("Resposta de pagamento inválida.");
   setOrder(data);setCopied(false);setCardNumber("");setExpiryMonth("");setExpiryYear("");setCcv("");setVerification("");
  }catch(error){setError(errorText(error));}
  finally{inflight.current=false;setBusy(false);}
 }
 async function refresh(){if(!orderId||inflight.current)return;inflight.current=true;setBusy(true);setError("");try{const {data}=await api.get(providerPath+"/orders/"+encodeURIComponent(orderId));if(data?.id===orderId)setOrder(data);}catch(error){setError(errorText(error));}finally{inflight.current=false;setBusy(false);}}
 async function reconcile(){if(!orderId||inflight.current)return;inflight.current=true;setBusy(true);setError("");try{const {data}=await api.post(providerPath+"/orders/"+encodeURIComponent(orderId)+"/reconcile");if(data?.id===orderId)setOrder(data);else setError("Não foi possível confirmar a resposta. Verifique novamente em instantes.");}catch(error){setError(errorText(error));}finally{inflight.current=false;setBusy(false);}}
 async function cancel(){if(!orderId||busy||!window.confirm(confirmed(order)&&order.recurring?"Cancelar a renovação automática? O período já pago será preservado.":"Cancelar este pedido de pagamento?"))return;setBusy(true);setError("");try{const {data}=await api.post(providerPath+"/orders/"+encodeURIComponent(orderId)+"/cancel");if(data?.id===orderId)setOrder(data);else await refresh();}catch(error){setError(errorText(error));}finally{setBusy(false);}}
 async function copy(){try{await navigator.clipboard.writeText(payload);setCopied(true);}catch{setError("Selecione o código Pix e copie manualmente.");}}
 function newOrder(){setOrder(null);key.current=null;setError("");setCopied(false);}
 function closeCurrent(){dialog.current?.close();}
 function handleClose(){setReplacePremium(false);const settled=confirmed(order);if(settled||ended(order))newOrder();else if(order?.id)key.current=null;onClose(settled);}
 return <dialog ref={dialog} onClose={handleClose} aria-labelledby="payment-modal-title" className="m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/55">
  <header className="flex items-start justify-between gap-3 bg-[#073D3B] p-5 text-white">
   <div className="min-w-0"><p className="text-xs font-semibold text-[#9DEBDD]">Vestibule {order?.plan?order.plan[0].toUpperCase()+order.plan.slice(1):plan} · {(order?.billing||billing)==="annual"?"Anual":"Mensal"}</p><h2 id="payment-modal-title" className="mt-1.5 text-xl font-bold">{confirmed(order)?"Comprovante":effectiveMethod==="card"?"Pagar com cartão":effectiveMethod==="pix_automatic"?"Autorizar Pix Automático":"Pagar com Pix"}</h2>
    {!confirmed(order)&&annualUpgrade&&upgradeQuote&&upgradeQuote.totalDue<pricing.total+(pricing.couponDiscount||0)&&<p className="mt-2 text-sm text-teal-100/75">Preço anual <del className="ml-1">{money(pricing.total+(pricing.couponDiscount||0))}</del></p>}
    {!confirmed(order)&&<p className="mt-2 text-3xl font-extrabold tracking-tight">{displayTotal==null?"Total a confirmar":money(displayTotal)} {displayTotal!=null&&<span className="text-sm font-normal text-teal-100/75">{(order?.billing||billing)==="annual"?"/ano":"/mês"}</span>}</p>}
   </div><button type="button" aria-label="Fechar pagamento" onClick={closeCurrent} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-white hover:bg-white/10"><X size={21}/></button>
  </header>
  <div className="space-y-4 p-5">
   {pricing.couponDiscount>0&&<p className="text-sm font-semibold text-teal-800">Cupom {pricing.couponCode}: desconto de {money(pricing.couponDiscount)} incluído.</p>}
   {annualUpgrade&&!upgradeQuote?.confirmed&&<p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">O crédito depende do histórico de pagamentos. Se o saldo não for validado, por exemplo após renovações antecipadas, procure o suporte antes de gerar uma cobrança.</p>}
   {mode==="renew"&&billing==="annual"&&<p className="text-xs leading-5 text-slate-600">A renovação anual acrescenta 12 meses ao fim do período já pago.</p>}

   {annualUpgrade&&upgradeQuote?.confirmed&&upgradeQuote.totalDue===0&&<p className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-xs leading-5 text-teal-900">Seu saldo cobre o upgrade. Entre em contato com o suporte para validá-lo, sem gerar outra cobrança.</p>}
   {configError?<><p role="alert" className="text-sm text-rose-700">{configError}</p><button className={secondary} type="button" onClick={()=>setRevision(n=>n+1)}>Tentar novamente</button></>:(!config||!ordersReady)?<p role="status" className="text-sm text-slate-600">Verificando pagamento…</p>:!matchedMethod&&!order?<p role="status" className="flex gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-600"><LockKeyhole className="mt-0.5 size-4 shrink-0 text-teal-700"/>Esta forma de pagamento não está disponível para esta conta no momento. Nenhuma cobrança foi realizada.</p>:confirmed(order)?<PaymentReceipt order={order} actionClass={action}/>:ended(order)?<div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="font-bold">Pedido encerrado</p><p className="mt-2 text-sm leading-6 text-slate-600">Este pedido não confirma uma nova assinatura.</p><button type="button" className={secondary+" mt-3"} onClick={newOrder}>Gerar novo pedido</button></div>:orderPending?<div className="space-y-3">
    <div role="status" className="flex items-center gap-3 rounded-xl border border-teal-100 bg-teal-50 p-4 text-teal-900"><LoaderCircle aria-hidden="true" className="size-7 shrink-0 motion-safe:animate-spin"/><div><p className="text-sm font-bold">{statusOf(order)==="REVIEW"?"Verificando pagamento":"Aguardando confirmação"}</p><p className="mt-1 text-xs leading-5">Seu pedido está em processamento. Não é necessário pagar novamente.</p></div></div>
    {effectiveMethod==="card"?<><p className="text-sm leading-6 text-slate-600">Estamos processando seu pagamento. Você pode acompanhar a confirmação nesta tela.</p>{order.legacyHosted?<p role="alert" className="rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">Este pedido utiliza um fluxo de cartão anterior. Se ainda não pagou, cancele o pedido e gere outro. Se já pagou, atualize seu status antes de continuar.</p>:<p className="text-sm text-slate-600">A confirmação chegará automaticamente.</p>}</>:<>
     <p className="text-sm leading-6 text-slate-600">{effectiveMethod==="pix_automatic"&&effectiveRecurring?"Use o QR Code para autorizar a cobrança mensal.":"Leia o QR Code ou copie e cole o código Pix."}</p>
     {qr?<img src={qr} alt="QR Code do pedido Pix" className="mx-auto aspect-square w-44 rounded-xl border border-slate-200 bg-white p-2"/>:<div className="grid mx-auto aspect-square w-36 place-items-center rounded-xl border border-dashed border-teal-200 bg-teal-50 text-teal-800"><QrCode size={42}/></div>}
     {payload&&<><input aria-label="Código Pix Copia e Cola" readOnly value={payload} onFocus={e=>e.target.select()} className={field}/><button type="button" className={secondary} onClick={copy}><Copy size={16}/>{copied?"Código copiado":"Copiar código Pix"}</button></>}
    </>}
    <button type="button" className={secondary} disabled={busy} onClick={reconcile}><RefreshCw size={16}/>{effectiveMethod==="card"?"Atualizar status":"Já fiz o pagamento"}</button>
    <button type="button" className="w-full cursor-pointer text-xs font-semibold text-slate-500 hover:text-rose-700" disabled={busy} onClick={cancel}>Cancelar pedido</button>
   </div>:<form onSubmit={create} className="space-y-3">{previousRecurrence&&<p className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-xs leading-5 text-teal-900">Ao contratar este plano, a renovação automática anterior será encerrada. Você mantém o período já pago até a confirmação da nova assinatura.</p>}{billing==="monthly"&&method!=="card"&&config?.pixAutomatic&&<label className="flex items-center gap-2 rounded-xl border border-teal-100 bg-teal-50 p-3 text-xs text-teal-900"><input type="checkbox" checked={autoPix} onChange={e=>{setAutoPix(e.target.checked);setConsent(false);key.current=null;}} className="size-4 accent-teal-700"/>Ativar renovação automática via Pix</label>}{billing==="monthly"&&paymentMethod==="pix"&&<p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">Pagamento referente a um mês. Não haverá débito automático; renove quando desejar continuar.</p>}
    <p className="text-sm leading-6 text-slate-600">{paymentMethod==="card"?"Preencha os dados do titular do cartão.":"Informe os dados do responsável pelo pagamento."}</p>
    <><label className="block text-xs font-semibold text-slate-700">Nome do pagador<input required autoComplete="off" value={payerName} onChange={e=>setPayerName(e.target.value)} minLength={2} maxLength={120} className={field}/></label>
    <label className="block text-xs font-semibold text-slate-700">CPF do pagador<input required={!useSavedCpf} disabled={useSavedCpf} autoComplete="off" inputMode="numeric" value={useSavedCpf?savedDocument?.maskedCpf||"":fmtTaxId(taxId)} onChange={e=>setTaxId(digitsOnly(e.target.value).slice(0,11))} maxLength={14} className={field} placeholder="000.000.000-00"/></label>
    {savedDocument?.saved&&<label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" className="size-4 accent-teal-700" checked={useSavedCpf} onChange={e=>{setUseSavedCpf(e.target.checked);setSaveBillingCpf(false);}}/>Usar CPF salvo ({savedDocument.maskedCpf})</label>}
    {!useSavedCpf&&savedDocument?.available&&document.length===11&&<label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" className="size-4 accent-teal-700" checked={saveBillingCpf} onChange={e=>setSaveBillingCpf(e.target.checked)}/>Salvar este CPF para próximas compras</label>}</>
    {paymentMethod==="card"&&savedCardInfo?.card&&<div className="rounded-xl border border-slate-200 p-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{savedCardInfo.card.brand} <span className="text-slate-500">•••• {savedCardInfo.card.last4}</span></p><button type="button" onClick={forgetCard} disabled={busy||cardActionBusy} className="cursor-pointer text-xs font-medium text-slate-500 underline">Remover</button></div><label className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={useSavedCard} disabled={!savedCardInfo.verification||busy} onChange={e=>{setUseSavedCard(e.target.checked);setVerification("");setCodeSent(false);key.current=null;}} className="size-4 accent-teal-700"/>Usar cartão salvo</label>{!savedCardInfo.verification&&<p className="mt-2 text-xs text-slate-500">Confirme seu e-mail ou use outro cartão.</p>}{selectedCard&&<div className="mt-3 space-y-2">{savedCardInfo.verification==="password"?<label className="block text-xs font-semibold text-slate-700">Confirme a senha da sua conta<input type="password" autoComplete="current-password" value={verification} maxLength={72} onChange={e=>setVerification(e.target.value)} className={field} required/></label>:<><button type="button" disabled={cardActionBusy||busy} onClick={requestCardCode} className={secondary}>{cardActionBusy?"Enviando…":codeSent?"Reenviar código":"Enviar código ao meu e-mail"}</button>{codeSent&&<label className="block text-xs font-semibold text-slate-700">Código de confirmação<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={verification} onChange={e=>setVerification(digitsOnly(e.target.value).slice(0,6))} className={field} required/></label>}</>}<p className="text-xs text-slate-500">Confirme sua identidade para autorizar esta compra.</p></div>}</div>}
    {paymentMethod==="card"&&!selectedCard&&<div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3"><label className="col-span-3 block text-xs font-semibold text-slate-700">Número do cartão<input autoComplete="off" inputMode="numeric" required maxLength={19} placeholder="0000 0000 0000 0000" value={digitsOnly(cardNumber).replace(/(.{4})(?=.)/g,"$1 ")} onChange={e=>setCardNumber(digitsOnly(e.target.value).slice(0,16))} className={field}/></label><label className="block text-xs font-semibold text-slate-700">Mês<input inputMode="numeric" autoComplete="off" required maxLength={2} placeholder="MM" value={expiryMonth} onChange={e=>setExpiryMonth(digitsOnly(e.target.value).slice(0,2))} className={field}/></label><label className="block text-xs font-semibold text-slate-700">Ano<input inputMode="numeric" autoComplete="off" required maxLength={4} placeholder="AAAA" value={expiryYear} onChange={e=>setExpiryYear(digitsOnly(e.target.value).slice(0,4))} className={field}/></label><label className="block text-xs font-semibold text-slate-700">CVV<input autoComplete="off" inputMode="numeric" required maxLength={3} placeholder="123" value={ccv} onChange={e=>setCcv(digitsOnly(e.target.value).slice(0,3))} className={field}/></label></div>}
    {paymentMethod==="card"&&!selectedCard&&savedCardInfo?.available&&<label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={saveCard} onChange={e=>{setSaveCard(e.target.checked);key.current=null;}} disabled={busy} className="size-4 accent-teal-700"/>Salvar cartão para próximas compras</label>}
    {billing==="annual"&&paymentMethod==="card"&&Number.isFinite(displayTotal)&&<div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><label className="block text-xs font-bold text-slate-700">Parcelamento<select value={installmentCount} onChange={e=>{setInstallmentCount(Number(e.target.value));key.current=null;}} className={field}>{Array.from({length:10},(_,i)=>i+1).map(n=><option key={n} value={n}>{n===1?"À vista · "+money(displayTotal):n+"x de "+money(Math.floor(Math.round(displayTotal*100)/n)/100)}</option>)}</select></label><p className="mt-2 text-xs leading-5 text-slate-600">Total anual {money(displayTotal)} · {installmentCount===1?"pagamento único":installmentCount+" parcelas no cartão, sem acréscimo"}{installmentCount>1&&Math.round(displayTotal*100)%installmentCount!==0?" (última parcela ajustada em centavos).":"."}</p></div>}
    {mode==="downgrade"&&<label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><input type="checkbox" checked={replacePremium} onChange={e=>{setReplacePremium(e.target.checked);key.current=null;}} required className="mt-0.5 size-4 shrink-0 accent-teal-700"/><span>Entendo que, após o pagamento, o Premium será cancelado e o Pro entrará em vigor. O período restante do Premium não será convertido em crédito nem reembolsado automaticamente.</span></label>}
    {recurring&&<label className="flex items-start gap-2 rounded-xl border border-teal-100 bg-teal-50 p-3 text-xs leading-5 text-teal-900"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required className="mt-0.5 size-4 shrink-0 accent-teal-700"/><span>Autorizo a cobrança mensal recorrente de {money(pricing.total)} pelo método selecionado. Poderei cancelar a renovação futura.</span></label>}
    {busy&&<div role="status" className="flex items-center gap-3 rounded-xl bg-teal-50 p-3 text-teal-900"><LoaderCircle aria-hidden="true" className="size-6 shrink-0 motion-safe:animate-spin"/><div><p className="text-sm font-bold">Processando pagamento</p><p className="mt-1 text-xs">Aguarde, estamos confirmando sua solicitação.</p></div></div>}
    <button type="submit" className={action} disabled={!createAllowed||busy||cardActionBusy||!open||mode==="downgrade"&&!replacePremium||paymentMethod==="card"&&!verificationReady}>{busy?"Processando…":paymentMethod==="card"?"Confirmar pagamento":recurring?"Gerar autorização Pix":"Gerar Pix"}{paymentMethod==="card"?<CreditCard size={16}/>:<QrCode size={16}/>}</button>
   </form>}
   {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
   <p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><LockKeyhole className="mt-0.5 size-4 shrink-0 text-teal-700"/>{confirmed(order)?"Sua assinatura foi confirmada.":"Seu acesso será liberado após a confirmação do pagamento."}</p>
   {!confirmed(order)&&<button type="button" onClick={closeCurrent} className="min-h-10 w-full cursor-pointer rounded-xl px-4 text-sm font-bold text-teal-800 hover:bg-teal-50">Voltar à assinatura</button>}
  </div>
 </dialog>;
}
