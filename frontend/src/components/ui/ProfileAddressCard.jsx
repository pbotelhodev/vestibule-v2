import ActionSpinner from "./ActionSpinner";
import DataSkeleton from "./DataSkeleton";
import {useEffect,useRef,useState} from "react";
import {Search} from "lucide-react";
const areas="AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const fields=[["zipCode","CEP",9,"postal-code"],["street","Logradouro",160,"address-line1"],["number","Número",20,"off"],["complement","Complemento",120,"address-line2"],["neighborhood","Bairro",100,"address-level3"],["city","Cidade",100,"address-level2"],["state","UF",2,"address-level1"]];
const blank=()=>Object.fromEntries(fields.map(([key])=>[key,""]));
const normalize=value=>({...blank(),...(value||{})});
const digits=value=>String(value??"").replace(/\D/g,"").slice(0,8);
const cep=value=>digits(value).replace(/^(\d{5})(\d)/,"$1-$2");
const defaultPanel="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const defaultButton="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#087E76] px-4 py-2 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-50";
const defaultInput="mt-1 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
export function AddressDetails({address}){
 if(!address||!Object.values(address).some(Boolean))return <p className="text-sm text-slate-500">Endereço não informado.</p>;
 return <dl className="grid gap-3 sm:grid-cols-2">{fields.filter(([key])=>address[key]).map(([key,label])=><div key={key} className="min-w-0"><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-800">{key==="zipCode"?cep(address[key]):address[key]}</dd></div>)}</dl>;
}
export default function ProfileAddressCard({api,endpoint,panelClass=defaultPanel,buttonClass=defaultButton,inputClass=defaultInput}){
 const [form,setForm]=useState(blank),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[loadFailed,setLoadFailed]=useState(false),[revision,setRevision]=useState(0),[lookup,setLookup]=useState({status:"idle",text:""});
 const controller=useRef(null);
 useEffect(()=>{
  let active=true;setLoading(true);setLoadFailed(false);setError("");setLookup({status:"idle",text:""});
  api.get(endpoint).then(({data})=>{if(active)setForm(normalize(data.address));}).catch(()=>{if(active){setError("Não foi possível carregar o endereço.");setLoadFailed(true);}}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;controller.current?.abort();controller.current=null;};
 },[api,endpoint,revision]);
 function stopLookup(){controller.current?.abort();controller.current=null;setLookup({status:"idle",text:""});}
 async function consult(value,snapshot=form){
  const zip=digits(value);if(zip.length!==8)return;
  controller.current?.abort();const request=new AbortController();controller.current=request;
  setLookup({status:"loading",text:"Buscando endereço…"});
  try{
   const {data}=await api.get(endpoint+"/cep/"+zip,{signal:request.signal});
   if(controller.current!==request||request.signal.aborted)return;
   const a=data.address;
   // A response must never overwrite a newer CEP or fields edited by hand during lookup.
   setForm(current=>{
    if(digits(current.zipCode)!==zip)return current;
    const next={...current};
    for(const key of ["street","neighborhood","city","state"])if(current[key]===snapshot[key])next[key]=a[key]||"";
    return next;
   });
   setLookup({status:"success",text:a.street&&a.neighborhood?"Endereço localizado. Confira e informe o número.":"CEP localizado. Complete os campos que estiverem em branco."});
  }catch(e){
   if(controller.current!==request||request.signal.aborted)return;
   setLookup({status:"error",text:e.response?.data?.message||"Não foi possível consultar o CEP. Preencha os campos manualmente."});
  }finally{if(controller.current===request)controller.current=null;}
 }
 function changeZip(value){
  const masked=cep(value);if(digits(masked)===digits(form.zipCode))return;
  stopLookup();setNotice("");const snapshot={...form,zipCode:masked};setForm(snapshot);
  if(digits(masked).length===8)void consult(masked,snapshot);
 }
 async function save(e){
  e.preventDefault();if(busy||loading||loadFailed||lookup.status==="loading")return;
  setBusy(true);setError("");setNotice("");
  try{const {data}=await api.patch(endpoint,form);setForm(normalize(data.address));setNotice("Endereço atualizado.");}
  catch(e){setError(e.response?.data?.message||"Não foi possível salvar o endereço.");}finally{setBusy(false);}
 }
 return <section className={panelClass}><h2 className="text-lg font-bold text-slate-900">Endereço</h2><p className="mt-1 text-sm text-slate-500">Cadastro opcional. Digite seu CEP para localizar cidade, estado, rua e bairro automaticamente.</p>
 {loading?<DataSkeleton compact label="Carregando…" />:loadFailed?<div className="mt-4 flex flex-wrap items-center gap-3"><p role="alert" className="text-sm text-rose-700">{error}</p><button type="button" className={buttonClass} onClick={()=>setRevision(v=>v+1)}>Tentar novamente</button></div>:<form onSubmit={save} className="mt-4 space-y-4">
  <div className="grid items-start gap-3 sm:grid-cols-6 xl:grid-cols-12">
   <div className="min-w-0 sm:col-span-3 xl:col-span-4">
    <label className="block text-xs font-semibold text-slate-600" htmlFor={endpoint.replace(/\W/g,"")+"-cep"}>CEP</label>
    <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap"><input id={endpoint.replace(/\W/g,"")+"-cep"} className={inputClass+" min-w-0 flex-1"} value={cep(form.zipCode)} maxLength={9} autoComplete="postal-code" inputMode="numeric" placeholder="00000-000" onChange={e=>changeZip(e.target.value)} disabled={busy}/><button type="button" onClick={()=>consult(form.zipCode)} disabled={busy||lookup.status==="loading"||digits(form.zipCode).length!==8} className="mt-1 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Search size={16}/> Consultar CEP</button></div>
    {lookup.status==="loading"?<DataSkeleton compact count={1} label="Consultando CEP"/>:lookup.text&&<p role={lookup.status==="error"?"alert":"status"} className={"mt-2 text-xs "+(lookup.status==="error"?"text-amber-700":lookup.status==="success"?"text-emerald-700":"text-slate-500")}>{lookup.text}</p>}

   </div>
   {fields.filter(([key])=>key!=="zipCode").map(([key,label,max,autocomplete])=><label key={key} className={"block min-w-0 text-xs font-semibold text-slate-600 "+({street:"sm:col-span-3 xl:col-span-6",number:"sm:col-span-2 xl:col-span-2",complement:"sm:col-span-4 xl:col-span-3",neighborhood:"sm:col-span-3 xl:col-span-3",city:"sm:col-span-2 xl:col-span-4",state:"sm:col-span-1 xl:col-span-2"}[key]||"")}>{label}{key==="state"?<select className={inputClass} value={form[key]} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))} autoComplete={autocomplete} disabled={busy}><option value="">Selecione</option>{areas.map(uf=><option key={uf} value={uf}>{uf}</option>)}</select>:<input className={inputClass} value={form[key]} maxLength={max} autoComplete={autocomplete} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))} disabled={busy}/>}</label>)}
  </div>
  {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}{notice&&<p role="status" className="text-sm text-emerald-700">{notice}</p>}
  <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} onClick={()=>{stopLookup();setForm(blank());setNotice("");setError("");}} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">Limpar campos</button><button type="submit" disabled={busy||lookup.status==="loading"} className={buttonClass}>{busy?"Salvando…":"Salvar endereço"}{busy&&<ActionSpinner label="Enviando solicitação"/>}</button></div>
 </form>}</section>;
}
