import BrandLoading from "../../components/ui/Loading";
import {useEffect,useState} from "react";
import {UserMinus,Clock3,RefreshCw} from "lucide-react";
import api from "../../services/api";
import {Actions,Badge,Dialog,Field,Notice,field,panel,secondary,danger} from "./InstitutionUI";
const path="/school-student/unlink-requests";
const errorText=e=>e.response?.data?.message||e.message||"Não foi possível consultar a solicitação.";
export default function SchoolStudentUnlinkRequest({school,refresh}){
 const [state,setState]=useState({key:null,item:null,error:""}),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[reason,setReason]=useState(""),[error,setError]=useState(""),[revision,setRevision]=useState(0);
 const key=JSON.stringify([school?.id,revision]);
 useEffect(()=>{if(!school?.id)return;let alive=true;api.get(path).then(({data})=>{if(alive)setState({key,item:data.item,error:""});}).catch(e=>{if(alive)setState({key,item:null,error:errorText(e)});});return()=>{alive=false};},[key,school?.id]);
 if(!school?.id)return null;
 const loading=state.key!==key,item=loading?null:state.item;
 async function submit(e){e.preventDefault();if(busy)return;setBusy(true);setError("");try{const {data}=await api.post(path,{confirmation:"SOLICITAR",...(reason.trim()?{reason:reason.trim()}:{})});setState({key,item:data.item,error:""});setOpen(false);setReason("");refresh?.();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
 return <section className={panel+" space-y-4"}><header className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-bold text-[#102b3b]">Vínculo com a instituição</h2><p className="mt-1 text-sm text-slate-600">{school.name}</p></div><button type="button" className={secondary} disabled={loading} onClick={()=>setRevision(n=>n+1)}><RefreshCw size={15}/>Atualizar</button></header>
 <p className="text-sm leading-6 text-slate-600">Se desejar retornar à conta individual do Vestibule, solicite a desvinculação. A gestão da escola precisa aprovar o pedido. Sua conta e notas não serão excluídas, porém o acesso ao ambiente da instituição será encerrado.</p>
 {loading?<BrandLoading inline compact label="Consultando solicitação..." />:state.error?<Notice>{state.error}</Notice>:item?.status==="PENDING"?<div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"><Clock3 size={17}/>Solicitação de desvínculo aguardando a escola.</div>:item?.status==="APPROVED"?<Notice success>Solicitação aprovada. Entre pelo portal individual do Vestibule.</Notice>:<>{item?.status==="REJECTED"&&<div className="space-y-2"><Badge value="REJECTED" label="Solicitação recusada"/><p className="text-sm text-slate-600">{item.reviewReason||"A escola recusou o pedido anterior. Você pode solicitar novamente."}</p></div>}<button type="button" className={danger} onClick={()=>{setError("");setReason("");setOpen(true);}}><UserMinus size={16}/>Solicitar desvinculação</button></>}
 {open&&<Dialog title="Solicitar desvinculação" subtitle={school.name} busy={busy} onClose={()=>setOpen(false)}><form onSubmit={submit} className="space-y-4 p-5 sm:p-6"><p className="text-sm leading-6 text-slate-600">A solicitação será encaminhada somente à gestão da sua instituição. Nada mudará até que ela aprove.</p><Field label="Motivo (opcional)"><textarea className={field+" resize-y"} rows={3} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Se desejar, informe por que deseja sair da instituição."/></Field>{error&&<Notice>{error}</Notice>}<Actions onClose={()=>setOpen(false)} busy={busy} label="Enviar solicitação"><UserMinus size={15}/></Actions></form></Dialog>}
 </section>;
}
