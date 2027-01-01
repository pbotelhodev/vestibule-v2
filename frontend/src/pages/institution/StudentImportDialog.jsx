import {useEffect,useState} from "react";
import {Download,FileSpreadsheet,LoaderCircle,Upload} from "lucide-react";
import {institutionApi,institutionError} from "./institutionAuth";
import {Dialog,Field,Loading,Notice,Table,Row,field,primary,secondary,td} from "./InstitutionUI";
import {readStudentCsv,importTemplate,credentialsCsv} from "./studentImportCsv.mjs";

function download(name,contents){
 const url=URL.createObjectURL(new Blob([contents],{type:"text/csv;charset=utf-8"}));
 const link=document.createElement("a");link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function StudentImportDialog({onClose,onSaved}){
 const [rows,setRows]=useState([]),[classes,setClasses]=useState([]),[loading,setLoading]=useState(true),[classError,setClassError]=useState("");
 const [defaultClass,setDefaultClass]=useState(""),[preview,setPreview]=useState(null),[results,setResults]=useState([]),[busy,setBusy]=useState(""),[error,setError]=useState(""),[finished,setFinished]=useState(false),[confirmClose,setConfirmClose]=useState(false),[progress,setProgress]=useState(0);
 useEffect(()=>{let live=true;institutionApi.get("/institution/classes").then(({data})=>{if(live)setClasses(data.items||[]);}).catch(e=>{if(live)setClassError(institutionError(e));}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[]);
 const prepared=rows.map(row=>({...row,className:row.className||defaultClass||""}));
 const created=results.filter(row=>row.status==="created"),failed=results.filter(row=>row.status!=="created"),pending=(preview?.invalid||0)+failed.length+Math.max(0,(preview?.valid||0)-results.length);
 const previewRows=new Map((preview?.rows||[]).map(row=>[row.line,row])),resultRows=new Map(results.map(row=>[row.line,row]));
 async function selectFile(e){
  const file=e.target.files?.[0];setRows([]);setPreview(null);setError("");
  if(!file)return;
  setBusy("Lendo planilha…");
  try{setRows(await readStudentCsv(file));}catch(e){setError(e.message);}finally{setBusy("");}
 }
 async function check(){
  setError("");setBusy("Validando…");setPreview(null);
  try{const {data}=await institutionApi.post("/institution/students/import/preview",{rows:prepared});setPreview(data);}catch(e){setError(institutionError(e));}finally{setBusy("");}
 }
 async function submit(){
  if(busy||!preview?.valid)return;
  setError("");setBusy("Importando…");setConfirmClose(false);
  const valid=prepared.filter(row=>previewRows.get(row.line)?.valid),batchSize=Math.min(10,preview.maxBatchSize||10);let saved=0;
  for(let i=0;i<valid.length;i+=batchSize){
   const batch=valid.slice(i,i+batchSize);
   try{
    const {data}=await institutionApi.post("/institution/students/import",{rows:batch});const list=data.results||[];
    setResults(prev=>[...prev,...list]);saved+=list.filter(row=>row.status==="created").length;setProgress(i+batch.length);
   }catch{
    setResults(prev=>[...prev,...batch.map(row=>({line:row.line,status:"unconfirmed",error:"Resposta não confirmada. Confira a lista de estudantes."}))]);
    setError("A importação foi interrompida. Os lotes anteriores foram preservados; confira a lista de estudantes antes de reenviar as linhas restantes.");break;
   }
  }
  setFinished(true);setBusy("");if(saved===0)setConfirmClose(false);
 }
 function close(){
  if(busy)return;
  if(created.length){setConfirmClose(true);return;}
  if(finished)onSaved("Importação concluída. Confira os resultados e possíveis pendências.");else onClose();
 }
 function finish(){onSaved(created.length+" estudante(s) cadastrados. "+(pending?pending+" linha(s) precisam de conferência.":"Importação concluída."));}
 return <Dialog title="Importar estudantes" subtitle="Cadastre uma turma ou várias de uma vez, a partir de uma planilha." onClose={close} busy={!!busy} wide>
  <div className="space-y-4 p-5 sm:p-6">
   {!finished&&<>
    <p className="text-sm leading-6 text-slate-600">Baixe o modelo e preencha nome e e-mail. Apelido, telefone e turma são opcionais. Salve no Excel ou Google Planilhas como CSV (UTF-8), até 500 estudantes. Não inclua senhas na planilha.</p>
    <button type="button" className={secondary} onClick={()=>download("modelo-estudantes.csv",importTemplate)} disabled={!!busy}><Download size={16}/>Baixar modelo CSV</button>
    <Field label="Planilha CSV"><input className={field} type="file" accept=".csv,text/csv" onChange={selectFile} disabled={!!busy}/></Field>
    {loading?<Loading/>:<Field label="Turma padrão (opcional)" hint="Usada apenas para linhas sem turma. As turmas precisam existir na instituição."><select className={field} value={defaultClass} disabled={!!busy||!!classError} onChange={e=>{setDefaultClass(e.target.value);setPreview(null);}}><option value="">Sem turma</option>{classes.map(c=><option key={c.id} value={c.name}>{c.name}</option>)}</select></Field>}
    {classError&&<Notice>{classError} Você ainda pode validar nomes de turmas informados na planilha.</Notice>}
    {rows.length>0&&!preview&&<button type="button" className={primary} onClick={check} disabled={!!busy}>{busy?<LoaderCircle size={16} className="animate-spin"/>:<FileSpreadsheet size={16}/>}Validar {rows.length} estudantes</button>}
   </>}
   {preview&&<div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
    <strong>{preview.valid} válida(s), {preview.invalid} com problema(s).</strong>
    <p>Alunos ativos vinculados: {preview.billableStudents} → {preview.projectedStudents} após importar linhas válidas.</p>
    {preview.forecastStudents!=null&&<p>Previsão contratual: {preview.forecastStudents} estudantes (não é um limite). {preview.projectedStudents>preview.forecastStudents?"O total projetado ultrapassa a previsão de cobrança.":""}</p>}
    {busy==="Importando…"&&<p role="status"><LoaderCircle size={15} className="mr-2 inline animate-spin"/>{progress} de {preview.valid} processados</p>}
   </div>}
   {rows.length>0&&<div className="max-h-[45vh] overflow-auto"><Table columns={["Linha","Estudante","Turma","Situação"]}>{prepared.map(row=>{const p=previewRows.get(row.line),r=resultRows.get(row.line);return <Row key={row.line}><td className={td}>{row.line}</td><td className={td}><p className="font-medium break-words">{row.name}</p><p className="text-xs break-all text-slate-500">{row.email}</p></td><td className={td}>{p?.className||row.className||"Sem turma"}</td><td className={td}>{r?.status==="created"?<span className="text-emerald-700">Cadastrado</span>:r?.error?<span className="text-amber-800">{r.error}</span>:finished&&p?.valid?<span>Aguardando nova importação</span>:p?.valid?<span className="text-emerald-700">Válida</span>:p?<span className="text-rose-700">{p.error}</span>:"A validar"}</td></Row>;})}</Table></div>}
   {error&&<Notice>{error}</Notice>}
   {preview&&!finished&&<div className="space-y-2 border-t border-slate-100 pt-4">
    <p className="text-xs leading-5 text-slate-600">Somente as linhas válidas serão cadastradas. Cada estudante receberá uma senha inicial aleatória exclusiva, disponível uma única vez nesta janela. Nenhum e-mail será enviado.</p>
    <div className="flex flex-wrap justify-end gap-2"><button type="button" className={secondary} disabled={!!busy} onClick={close}>Cancelar</button><button type="button" className={primary} disabled={!!busy||!preview.valid} onClick={submit}>{busy?<LoaderCircle size={16} className="animate-spin"/>:<Upload size={16}/>}Importar {preview.valid} estudante(s)</button></div>
   </div>}
   {finished&&<div className="space-y-3 border-t border-slate-100 pt-4">
    <Notice success>{created.length} estudante(s) cadastrado(s).</Notice>
    {created.length>0&&<><p className="text-sm leading-6 text-slate-700">Baixe as credenciais agora. Entregue cada senha apenas ao respectivo estudante por meio seguro, oriente a alterá-la no perfil e descarte a planilha após distribuir. Esta será a única exibição das senhas iniciais. Não envie a planilha inteira a alunos.</p>
    <button type="button" className={primary} onClick={()=>download("credenciais-iniciais-estudantes.csv",credentialsCsv(results))}><Download size={16}/>Baixar credenciais iniciais</button></>}
    {confirmClose&&<Notice>Ao concluir, as credenciais iniciais serão apagadas desta janela. Confira se já salvou o arquivo.</Notice>}
    <div className="flex flex-wrap justify-end gap-2">{confirmClose&&<button type="button" className={secondary} onClick={()=>setConfirmClose(false)}>Voltar</button>}<button type="button" className={secondary} onClick={confirmClose||!created.length?finish:()=>setConfirmClose(true)}>{confirmClose?"Confirmar e limpar credenciais":"Concluir"}</button></div>
   </div>}
  </div>
 </Dialog>;
}
