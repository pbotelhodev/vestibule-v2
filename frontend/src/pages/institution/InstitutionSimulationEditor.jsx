import { useState } from "react";
import { BookOpen, Check, Eye, LoaderCircle, Plus, Send, ShieldCheck, Trash2, ArchiveRestore, X } from "lucide-react";
import { institutionApi, institutionError } from "./institutionAuth";
import { Actions, Badge, Dialog, Empty, Field, Notice, PageTitle, SectionTitle, danger, field, panel, primary, secondary, useResource } from "./InstitutionUI";
import { allowedSubjects, clean, copyBankQuestions, examPayload, formOf, isArchived, newQuestion, newReference, reviewLabel, validateExam } from "./institutionSimulationForm";
import QuestionBankDialog from "./InstitutionQuestionBankDialog";
import { QuestionEditor, QuestionPreview, ReferenceEditor, ReferencePreview, SubjectSelect } from "./InstitutionQuestionEditor";

export default function InstitutionSimulationEditor({initial,member,permissions,onClose,onSaved}){
 const allowed=allowedSubjects(member),isTeacher=member.role==="TEACHER";
 const [form,setForm]=useState(()=>formOf(initial,allowed[0]||"GERAL"));
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[preview,setPreview]=useState(false),[dirty,setDirty]=useState(false),[action,setAction]=useState(null),[reason,setReason]=useState(""),[uploading,setUploading]=useState(0);
 const [bankOpen,setBankOpen]=useState(false);
 const classes=useResource("/institution/classes");
 const uploadBusy=uploading>0;const mediaWorking=value=>setUploading(n=>Math.max(0,n+(value?1:-1)));
 const review=form.reviewStatus||"DRAFT",archived=isArchived(form),lockContent=(form._count?.attempts||0)>0||(form._count?.scheduledRuns||0)>0;
 const canEdit=permissions.canManageSimulations&&!archived&&allowed.length>0&&(isTeacher?["DRAFT","REJECTED"].includes(review):review!=="PENDING");
 const canPublish=permissions.canPublishSimulations;
 const canContent=canEdit&&!lockContent,readonly=!canEdit||preview;
 function update(key,value){setForm(old=>({...old,[key]:typeof value==="function"?value(old[key]):value}));setDirty(true);setError("");setMessage("");}

 function importQuestions(items){
  const count=form.questions.length;
  const {questions,references}=copyBankQuestions(items,count);
  if(count+questions.length>180||form.references.length+references.length>40){setError("O simulado admite até 180 questões e 40 notas. Selecione menos itens.");return;}
  setForm(old=>({...old,questions:[...old.questions,...questions],references:[...old.references,...references]}));setDirty(true);setError("");setMessage(questions.length+" questão(ões) adicionada(s) do banco.");setBankOpen(false);
 }
 function requestClose(){if(busy||uploadBusy){setError("Aguarde a operação em andamento.");return;}if(dirty&&!window.confirm("Descartar alterações ainda não salvas?"))return;onClose();}
 const changeQuestion=(index,q)=>update("questions",items=>items.map((v,n)=>n===index?(typeof q==="function"?q(v):q):v));
 function changeOrder(next){
  setForm(old=>({...old,questions:next,references:old.references.flatMap(note=>{if(!note.bankQuestionKey)return [note];const index=next.findIndex(q=>q.key===note.bankQuestionKey);return index<0?[]:[{...note,from:index+1,to:index+1}];})}));setDirty(true);setError("");setMessage("");
 }
 const moveQuestion=(index,delta)=>{const next=[...form.questions];[next[index],next[index+delta]]=[next[index+delta],next[index]];changeOrder(next);};
 const removeQuestion=index=>{if(window.confirm("Remover esta questão?"))changeOrder(form.questions.filter((_,i)=>i!==index));};
 async function save(mode){
  if(busy||uploadBusy)return;
  const requireQuestions=mode==="submit"||mode==="publish",issue=lockContent?(!clean(form.title)?"Informe o título.":""):validateExam(form,requireQuestions,allowed);
  if(issue){setError(issue);return;}setBusy(true);setError("");setMessage("");
  try{
   const publication=mode==="publish"?true:mode==="unpublish"?false:form.published?true:undefined;
   const body=examPayload(form,publication,lockContent);
   let saved=form.id?(await institutionApi.patch("/institution/simulations/"+encodeURIComponent(form.id),body)).data.simulation:(await institutionApi.post("/institution/simulations",body)).data.simulation;
   if(!saved?.id)throw new Error("O servidor não retornou o simulado salvo.");
   setForm(formOf(saved,allowed[0]));setDirty(false);
   if(mode==="submit"){saved=(await institutionApi.post("/institution/simulations/"+encodeURIComponent(saved.id)+"/submit",{})).data.simulation;if(saved)setForm(formOf(saved,allowed[0]));setPreview(true);}
   setMessage(mode==="publish"?"Simulado publicado para os estudantes vinculados.":mode==="submit"?"Simulado enviado para análise.":mode==="unpublish"?"Simulado retirado de publicação.":"Simulado salvo com sucesso.");onSaved();
  }catch(e){setError(institutionError(e));}finally{setBusy(false);}
 }
 async function decide(e){
  e.preventDefault();if(busy||uploadBusy||!action||!form.id)return;setBusy(true);setError("");
  try{
   const data=(await institutionApi.post("/institution/simulations/"+encodeURIComponent(form.id)+"/"+action,action==="reject"?{reason:clean(reason)}:{})).data;
   setMessage(action==="approve"?"Simulado aprovado e publicado.":action==="reject"?"Simulado devolvido para ajustes.":action==="restore"?"Simulado restaurado como rascunho.":"Simulado arquivado.");
   setAction(null);setReason("");setDirty(false);if(data.simulation)setForm(formOf(data.simulation,allowed[0]));else onClose();onSaved();
  }catch(e){setError(institutionError(e));}finally{setBusy(false);}
 }
 return <div className="space-y-5"><PageTitle title={form.id?"Detalhes do simulado":"Novo simulado"} description="Monte uma avaliação para o acervo privado da sua instituição." back={requestClose} action={<div className="flex items-center gap-2"><Badge value={reviewLabel(form)} label={form.published?"Publicado":undefined}/>{canEdit&&<button type="button" className={secondary} disabled={busy||uploadBusy} onClick={()=>setPreview(v=>!v)}><Eye size={16}/>{preview?"Editar":"Prévia"}</button>}</div>}/>
 {error&&<Notice>{error}</Notice>}{message&&<Notice success>{message}</Notice>}{form.rejectionReason&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">Motivo da devolução: {form.rejectionReason}</div>}
 {!permissions.canManageSimulations&&<p className="rounded-xl border border-amber-100 bg-amber-50 p-3.5 text-sm text-amber-800">Este simulado está somente para consulta porque o contrato não está vigente ou não inclui simulados próprios.</p>}
 {lockContent&&<p className="rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-700">Já existem tentativas. O conteúdo da prova está bloqueado para preservar seus resultados.</p>}
 {allowed.length===0&&<Notice>Seu perfil não tem matérias atribuídas. Peça ao gestor que regularize seu acesso.</Notice>}
 <section className={panel}><SectionTitle title="Informações da prova" subtitle="Configure título, matéria e duração da avaliação."/><div className="grid gap-4 sm:grid-cols-2"><Field label="Título" span><input className={field} maxLength={200} value={form.title} disabled={readonly||busy} onChange={e=>update("title",e.target.value)} placeholder="Ex.: Simulado de Matemática – 1º bimestre"/></Field><Field label="Descrição" span><textarea className={field+" resize-y"} rows={2} maxLength={10000} value={form.description} disabled={readonly||busy} onChange={e=>update("description",e.target.value)} placeholder="Orientações da avaliação…"/></Field><Field label="Matéria principal"><SubjectSelect value={form.subject} allowed={allowed.length?allowed:[form.subject]} disabled={readonly||!canContent||busy} onChange={v=>update("subject",v)}/></Field><Field label="Tipo de duração"><select className={field} value={form.timingMode} disabled={readonly||!canContent||busy} onChange={e=>update("timingMode",e.target.value)}><option value="QUESTION">Tempo por questão</option><option value="TOTAL">Tempo máximo de prova</option></select></Field>{form.timingMode==="TOTAL"?<Field label="Tempo máximo de prova (minutos)"><input className={field} type="number" min={1} max={1440} value={form.totalMinutes} disabled={readonly||!canContent||busy} onChange={e=>update("totalMinutes",e.target.value)}/><p className="mt-1 text-xs text-slate-500">Duração fixa, independentemente da quantidade de questões.</p></Field>:<Field label="Tempo médio por questão (segundos)"><input className={field} type="number" min={1} max={3600} value={form.timePerQuestionsSecond} disabled={readonly||!canContent||busy} onChange={e=>update("timePerQuestionsSecond",e.target.value)}/><p className="mt-1 text-xs text-slate-500">O tempo total será calculado pela quantidade de questões.</p></Field>}</div>
 <div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="rounded-lg bg-[var(--inst-light)] px-3 py-2 font-semibold text-[var(--inst-muted)]">{form.questions.length} questões</span><span className="rounded-lg bg-slate-100 px-3 py-2 font-semibold text-slate-600">{form.timingMode==="TOTAL"?Number(form.totalMinutes)||0:Math.round(form.questions.length*(Number(form.timePerQuestionsSecond)||0)/60)} min de prova</span><span className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-600">Privado · instituição</span></div></section>
 <section className={panel}><SectionTitle title="Disponibilidade e público" subtitle="Agende a abertura e o encerramento, ou deixe as datas vazias para disponibilizar sem prazo."/><div className="grid gap-4 sm:grid-cols-2">
 <Field label="Abertura"><input type="datetime-local" className={field+" min-w-0"} value={form.opensAt||""} disabled={readonly||!canContent||busy} onChange={e=>update("opensAt",e.target.value)}/></Field>
 <Field label="Encerramento"><input type="datetime-local" className={field+" min-w-0"} value={form.closesAt||""} disabled={readonly||!canContent||busy} onChange={e=>update("closesAt",e.target.value)}/></Field>
 <Field label="Público" span><select className={field} value={form.audienceClassId||""} disabled={readonly||!canContent||busy||classes.loading||!!classes.error} onChange={e=>update("audienceClassId",e.target.value)}><option value="">Todos os estudantes da instituição</option>{(classes.items||[]).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}{form.audienceClassId&&!(classes.items||[]).some(c=>c.id===form.audienceClassId)&&<option value={form.audienceClassId}>Turma vinculada</option>}</select></Field>
 </div>{classes.error&&<p className="mt-2 text-sm text-rose-700">Não foi possível carregar as turmas.</p>}<p className="mt-3 text-xs leading-5 text-slate-500">Horário local do seu dispositivo. O aluno tem o tempo configurado, limitado ao encerramento. Após o início de uma tentativa, o prazo e o conteúdo ficam protegidos.</p></section>
 {!readonly&&canContent&&<section className={panel}><SectionTitle title="Notas de referência" subtitle="Texto, imagem ou ambos, associados a um intervalo de questões." action={<button type="button" className={secondary} disabled={busy||uploadBusy||!form.questions.length||form.references.length>=40} onClick={()=>update("references",[...form.references,newReference(form.references.length?Math.min(form.questions.length,(form.references.at(-1).to??(form.questions.length-1))+1):1)])}><Plus size={15}/>Adicionar nota</button>}/>
 {form.references.length?<div className="space-y-3">{form.references.map((n,i)=><ReferenceEditor onBusyChange={mediaWorking} simulationId={n.sourceSimulationId||form.id} key={n.key} reference={n} index={i} count={form.questions.length} disabled={busy||uploadBusy} change={next=>update("references",items=>items.map((v,j)=>j===i?(typeof next==="function"?next(v):next):v))} remove={()=>update("references",form.references.filter((_,j)=>j!==i))}/>)}</div>:<p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">As notas aparecem antes das questões nas posições escolhidas; elas não contam como questões.</p>}</section>}
 <section className={panel}><SectionTitle title="Questões" subtitle={form.questions.length+" questão(ões) configurada(s)."} action={!readonly&&canContent?<div className="flex flex-wrap items-center gap-2">{permissions.canUseQuestionBank&&<button type="button" className={secondary} disabled={busy||uploadBusy||form.questions.length>=180} onClick={()=>setBankOpen(true)}><BookOpen size={16}/>Adicionar do banco</button>}<button type="button" className={primary} disabled={busy||uploadBusy||form.questions.length>=180} onClick={()=>update("questions",[...form.questions,newQuestion(allowed.includes(form.subject)?form.subject:allowed[0])])}><Plus size={16}/>Adicionar questão</button></div>:null}/>
 {form.questions.length?<div className="space-y-3">{form.questions.map((q,i)=>readonly||!canContent?<div className="space-y-2" key={q.key}>{form.references.filter(n=>Number(n.from)===i+1).map(note=><ReferencePreview simulationId={note.sourceSimulationId||form.id} key={note.key} note={note}/>)}<QuestionPreview simulationId={q.sourceSimulationId||form.id} q={q} index={i}/></div>:<QuestionEditor onBusyChange={mediaWorking} simulationId={q.sourceSimulationId||form.id} key={q.key} q={q} index={i} count={form.questions.length} allowed={allowed} disabled={busy||uploadBusy} change={next=>changeQuestion(i,next)} remove={()=>removeQuestion(i)} move={delta=>moveQuestion(i,delta)}/>)}</div>:<Empty icon={BookOpen} title="Sua avaliação ainda não tem questões" subtitle="Adicione questões, alternativas e notas de referência."/>}</section>
 {bankOpen&&<QuestionBankDialog allowed={allowed} defaultSubject={form.subject} excludeSimulationId={form.id} remaining={180-form.questions.length} remainingNotes={40-form.references.length} onClose={()=>setBankOpen(false)} onImport={importQuestions}/>}
 <footer className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg sm:p-4"><button type="button" disabled={busy||uploadBusy} onClick={requestClose} className={secondary}>Voltar</button><div className="flex flex-wrap gap-2">
 {canEdit&&!preview&&<button type="button" disabled={busy||uploadBusy} className={secondary} onClick={()=>save("draft")}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<Check size={16}/>}Salvar alterações</button>}
 {canEdit&&!preview&&!form.published&&["DRAFT","REJECTED"].includes(review)&&<button type="button" disabled={busy||uploadBusy||!form.questions.length} className={primary} onClick={()=>save("submit")}><Send size={16}/>Enviar para análise</button>}
 {canPublish&&canEdit&&!preview&&!form.published&&["DRAFT","REJECTED","APPROVED"].includes(review)&&<button type="button" disabled={busy||uploadBusy||!form.questions.length} className={primary} onClick={()=>save("publish")}><ShieldCheck size={16}/>Publicar</button>}
 {canPublish&&canEdit&&form.published&&<button type="button" disabled={busy||uploadBusy||dirty} className={secondary} onClick={()=>save("unpublish")}>Retirar publicação</button>}
 {canPublish&&!archived&&review==="PENDING"&&<><button type="button" disabled={busy||uploadBusy} className={danger} onClick={()=>setAction("reject")}><X size={16}/>Devolver</button><button type="button" disabled={busy||uploadBusy} className={primary} onClick={()=>setAction("approve")}><ShieldCheck size={16}/>Aprovar e publicar</button></>}
 {canPublish&&form.id&&!archived&&<button type="button" disabled={busy||uploadBusy||dirty} className={danger} onClick={()=>setAction("archive")}><Trash2 size={16}/>Arquivar</button>}
 {canPublish&&archived&&<button type="button" disabled={busy||uploadBusy} className={primary} onClick={()=>setAction("restore")}><ArchiveRestore size={16}/>Restaurar</button>}
 </div></footer>
 {action&&<Dialog title={action==="approve"?"Aprovar e publicar":action==="reject"?"Devolver para ajustes":action==="restore"?"Restaurar simulado":"Arquivar simulado"} onClose={()=>{setAction(null);setReason("");}} busy={busy}><form onSubmit={decide} className="space-y-4 p-5 sm:p-6">{action==="reject"?<Field label="Motivo da devolução"><textarea className={field+" resize-y"} rows={3} maxLength={500} required minLength={3} value={reason} onChange={e=>setReason(e.target.value)}/></Field>:<p className="text-sm leading-6 text-slate-700">{action==="approve"?"O simulado ficará disponível para estudantes autorizados da sua instituição.":action==="restore"?"O simulado voltará ao acervo como rascunho.":"O simulado deixa de aparecer no acervo, preservando histórico e tentativas."}</p>}{error&&<Notice>{error}</Notice>}<Actions onClose={()=>setAction(null)} busy={busy} label={action==="approve"?"Publicar simulado":action==="reject"?"Devolver":action==="restore"?"Restaurar":"Arquivar"}><Check size={15}/></Actions></form></Dialog>}
 </div>;
}
