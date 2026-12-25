import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { UserRound, Target, ShieldCheck, CreditCard, KeyRound, LogOut, Save, Check, TrendingUp, School } from "lucide-react";
import { updateMe, changePassword, logoutStudent, joinInstitution, cancelInstitutionRequest } from "../../../services/authServices";

import { formatPhone, digitsOnly } from "../../../services/formatters";
import { getStudentResults } from "../../../services/dashboard/callDashboard";
import { userPlansData } from "../../../services/userPlans";

import { getPlanExpiry } from "../../../services/planExpiry";
import StudentSupportPanel from "./StudentSupportPanel";
import EmailChangeButton from "../../../components/ui/EmailChangeButton";
import ProfileAddressCard from "../../../components/ui/ProfileAddressCard";
import api from "../../../services/api";
import ImageUpload from "../../../components/ui/ImageUpload";
import MediaImage from "../../../components/ui/MediaImage";

const themes = {
  free: { color:"text-violet-700", soft:"bg-violet-50 border-violet-100 text-violet-700", button:"bg-violet-600 hover:bg-violet-700", avatar:"bg-violet-600", focus:"focus:border-violet-400 focus:ring-violet-100", bar:"bg-violet-600" },
  pro: { color:"text-blue-700", soft:"bg-blue-50 border-blue-100 text-blue-700", button:"bg-[#2563EB] hover:bg-blue-700", avatar:"bg-[#2563EB]", focus:"focus:border-blue-400 focus:ring-blue-100", bar:"bg-[#2563EB]" },
  premium: { color:"text-teal-700", soft:"bg-teal-50 border-teal-100 text-teal-700", button:"bg-linear-to-r from-[#087E76] to-[#087985] hover:brightness-95", avatar:"bg-teal-700", focus:"focus:border-teal-400 focus:ring-teal-100", bar:"bg-[#14B8A6]" },
};
const baseInputClass = "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-blue-950 outline-none focus:ring-2";
const cardClass = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
const formatDate = value => value ? new Date(value).toLocaleDateString("pt-BR") : "Não informado";

export default function StudentProfile(){
  const {student,setStudent} = useOutletContext();
  const navigate = useNavigate();
  const theme = themes[student.planActive] ?? themes.free;
  const inputClass = baseInputClass + " " + theme.focus;
  const [results,setResults] = useState(null);
  const [resultsStatus,setResultsStatus] = useState("loading");
  useEffect(()=>{ let active=true; getStudentResults().then(data=>{ if(active){setResults(data);setResultsStatus("ready")} }).catch(()=>{ if(active)setResultsStatus("error") }); return ()=>{active=false}; },[]);
  const expiry = getPlanExpiry(student);
  const activePlan = userPlansData.find(plan=>plan.name.toLowerCase()===student.planActive) || userPlansData[0];
  const estimatedScore = Number(results?.completedAttempts)>0 && Number.isFinite(Number(results?.averageHitRate)) ? Math.round(Math.min(100,Math.max(0,Number(results.averageHitRate)))*10) : null;
  const savedGoal = student.targetScore == null ? null : Number(student.targetScore);
  const [name,setName] = useState(student.name);
  const [nickname,setNickname] = useState(student.nickname ?? "");
  const [phone,setPhone] = useState(formatPhone(student.phone));
  const [course,setCourse] = useState(student.targetCourse ?? "");
  const [score,setScore] = useState(student.targetScore ?? "");
  const [institutionCode,setInstitutionCode] = useState("");
  const [institutionBusy,setInstitutionBusy] = useState(false);
  const [institutionMessage,setInstitutionMessage] = useState(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState(null);
  const [showPassword,setShowPassword] = useState(false);
  const [passwords,setPasswords] = useState({currentPassword:"",newPassword:"",confirmPassword:""});
  const displayName = student.nickname?.trim() || student.name;
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0].toUpperCase()).join("");
  const save = async (event, fields) => {
    event.preventDefault(); if(busy) return; setBusy(true); setMessage(null);
    try { const updated = await updateMe(fields); setStudent(updated); if (Object.hasOwn(fields,"name")) {setName(updated.name);setNickname(updated.nickname ?? "");setPhone(formatPhone(updated.phone))} if (Object.hasOwn(fields,"targetCourse")) {setCourse(updated.targetCourse ?? "");setScore(updated.targetScore ?? "")} setMessage({success:true,text:"Alterações salvas."}); }
    catch(e){console.error("Falha ao salvar perfil:", e);setMessage({success:false,text:e.response?.data?.message ?? "Não foi possível salvar as alterações."});}
    finally{setBusy(false)}
  };
  const submitInstitution = async event => {
    event.preventDefault();
    if (institutionBusy || student.institutionCode || student.institutionMembership?.status==="PENDING") return;
    setInstitutionBusy(true); setInstitutionMessage(null);
    try {
      const updated = await joinInstitution(institutionCode.trim());
      setStudent(updated); setInstitutionCode("");
      setInstitutionMessage({success:true,text:"Solicitação enviada à instituição. Aguarde a aprovação."});
    } catch (error) {
      setInstitutionMessage({success:false,text:error.response?.data?.message || "Não foi possível vincular a instituição."});
    } finally { setInstitutionBusy(false); }
  };
  const cancelMembership=async()=>{if(institutionBusy||!student.institutionMembership?.id)return;setInstitutionBusy(true);setInstitutionMessage(null);try{setStudent(await cancelInstitutionRequest(student.institutionMembership.id));setInstitutionMessage({success:true,text:"Solicitação cancelada."});}catch(e){setInstitutionMessage({success:false,text:e?.response?.data?.message||"Não foi possível cancelar."});}finally{setInstitutionBusy(false);}};
  const submitPassword = async event => {
    event.preventDefault(); if(busy) return; if(passwords.newPassword!==passwords.confirmPassword){setMessage({success:false,text:"As senhas não coincidem."});return} setBusy(true);setMessage(null);
    try{await changePassword(passwords);navigate("/login",{replace:true,state:{alert:{type:"success",title:"Senha alterada",message:"Entre novamente com a nova senha."}}});}
    catch(e){setMessage({success:false,text:e.response?.data?.message ?? "Não foi possível alterar a senha."});}
    finally{setBusy(false)}
  };
  const exit = async () => {try{await logoutStudent()}catch(error){console.warn("Não foi possível encerrar a sessão no servidor.",error)}navigate("/login",{replace:true})};

  return (
    <section className="mx-auto w-full max-w-450 space-y-3 pb-5">
      <header className="student-editorial-header min-w-0 rounded-2xl border p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <MediaImage src={student.avatarUrl} api={api} alt="Foto de perfil" loading="eager" className={`grid size-16 shrink-0 place-items-center rounded-2xl object-cover text-xl font-bold text-white ${theme.avatar}`} fallback={initials}/>
          <div className="min-w-0 flex-1"><span className="text-xs font-semibold student-editorial-accent">Meu perfil</span><h1 className="mt-1 wrap-break-word text-2xl font-bold student-editorial-title">{displayName}</h1>{student.nickname && student.nickname !== student.name && <p className="mt-1 text-sm student-editorial-copy">{student.name}</p>}<p className="mt-1 break-all text-sm student-editorial-muted">{student.email}</p></div>
          <span className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize ${theme.soft}`}>Plano {student.planActive}</span>
        </div>
      </header>
      {message && <div role="status" className={`rounded-xl border p-3 text-sm font-medium ${message.success?"border-emerald-100 bg-emerald-50 text-emerald-700":"border-rose-100 bg-rose-50 text-rose-700"}`}>{message.text}</div>}
      <div className="grid items-stretch gap-3 xl:grid-cols-2">
        <form className={cardClass+ " flex flex-col justify-between"} onSubmit={e=>save(e,{name:name.trim(),nickname:nickname.trim() || null,phone:digitsOnly(phone)})}>
          <div className="flex items-center gap-3"><UserRound className={`size-5 shrink-0 ${theme.color}`} aria-hidden="true"/><div><h2 className="text-lg font-bold text-blue-950">Dados pessoais</h2><p className="text-xs text-slate-500">Edite seus dados de identificação.</p></div></div>
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3"><p className="mb-2 text-xs font-semibold text-slate-600">Foto de perfil</p><ImageUpload api={api} endpoint="/student/media/avatar" value={student.avatarUrl||""} onChange={url=>setStudent(prev=>({...prev,avatarUrl:url||null}))} disabled={busy}/></div>
          <div className="mt-4 grid flex-1 content-center gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Nome completo<input className={inputClass} value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={120}/></label>
            <label className="text-xs font-semibold text-slate-600">Como quer ser chamado<input className={inputClass} value={nickname} onChange={e=>setNickname(e.target.value)} maxLength={60} autoComplete="nickname" placeholder="Ex.: Juninho"/><span className="mt-1 block font-normal text-slate-500">Seu apelido aparecerá no painel e no ranking.</span></label>
            <label className="text-xs font-semibold text-slate-600">Telefone<input className={inputClass} type="tel" value={phone} onChange={e=>setPhone(formatPhone(e.target.value))} autoComplete="tel" inputMode="tel" maxLength={24} placeholder="Não informado"/></label>
            <div><label className="block text-xs font-semibold text-slate-600">E-mail<input className={inputClass+" bg-slate-50"} readOnly value={student.email} type="email"/></label><EmailChangeButton api={api} endpoint="/student/email-change"/></div>
          </div>
          <button type="submit" disabled={busy} className={`mt-4 inline-flex w-fit items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${theme.button}`}><Save className="size-4"/> Salvar dados</button>
        </form>
        <article className={cardClass+" flex flex-col"}>
          <h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><ShieldCheck className={`size-5 ${theme.color}`}/> Informações da conta</h2>
          <dl className="mt-3 flex flex-1 flex-col justify-center divide-y divide-slate-100 text-sm">
            {[["Estado",student.status==="ACTIVE"?"Conta ativa":student.status],["Verificação de e-mail",student.emailVerifiedAt?"Verificado":"Não verificado"],["Tipo de estudante",student.studentType==="INDIVIDUAL"?"Individual":"Institucional"],["Cadastro",formatDate(student.createdAt)],["Último acesso",formatDate(student.lastLoginAt)]].map(([label,val])=><div key={label} className="flex items-center justify-between gap-3 py-2.5"><dt className="text-slate-500">{label}</dt><dd className="text-right font-semibold text-blue-950">{val}</dd></div>)}
          </dl>
        </article>
        <article className={cardClass+" xl:col-span-2"}>
          <h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><School className={`size-5 ${theme.color}`}/> Vínculo institucional</h2>
          {student.institutionCode ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-emerald-700"><Check className="size-4" /> Você está vinculado a {student.institutionMembership?.institution?.name||"sua instituição"}.{student.institutionMembership?.institutionAvailable===false&&<span className="text-amber-800"> A instituição está indisponível no momento.</span>}</p>
          ) : student.institutionMembership?.status==="PENDING"?(
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-semibold">Aguardando aprovação</p><p className="mt-1">Sua solicitação para {student.institutionMembership.institution?.name||"a instituição"} está pendente.</p><button type="button" disabled={institutionBusy} onClick={cancelMembership} className="mt-3 cursor-pointer text-xs font-semibold underline disabled:opacity-50">Cancelar solicitação</button></div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
              <p className="mt-2 text-xs leading-5 text-slate-500">Estuda em uma escola ou cursinho parceiro? Insira o código fornecido pela instituição.</p>
              <form onSubmit={submitInstitution} className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                <label className="min-w-0 flex-1 text-xs font-semibold text-slate-600">Código da instituição
                  <input className={inputClass} value={institutionCode} onChange={e=>setInstitutionCode(e.target.value)} required minLength={3} maxLength={64} autoComplete="off" autoCapitalize="none" placeholder="Ex.: colegiofoco"/>
                </label>
                <button type="submit" disabled={institutionBusy || institutionCode.trim().length < 3} className={`min-h-10 shrink-0 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${theme.button}`}>{institutionBusy?"Enviando...":"Solicitar vínculo"}</button>
              </form>
            </div>
          )}
          {student.institutionMembership?.status==="REJECTED"&&!student.institutionCode&&!institutionMessage&&<p className="mt-2 text-xs font-medium text-rose-700">Solicitação anterior não aprovada.{student.institutionMembership.reason?" "+student.institutionMembership.reason:""}</p>}
          {institutionMessage && <p role="status" className={`mt-2 text-xs font-medium ${institutionMessage.success?"text-emerald-700":"text-rose-700"}`}>{institutionMessage.text}</p>}
        </article>
        <form className={cardClass+" flex flex-col"} onSubmit={e=>save(e,{targetCourse:course.trim()||null,targetScore:score===""?null:Number(score)})}>
          <div className="flex items-center gap-3"><Target className={`size-5 shrink-0 ${theme.color}`} aria-hidden="true"/><div><h2 className="text-lg font-bold text-blue-950">Meta de aprovação</h2><p className="text-xs text-slate-500">Personalize seu objetivo de estudo.</p></div></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,.7fr)]">
            <label className="text-xs font-semibold text-slate-600">Curso desejado<input className={inputClass} value={course} onChange={e=>setCourse(e.target.value)} maxLength={120} placeholder="Ex.: Medicina"/></label>
            <label className="text-xs font-semibold text-slate-600">Nota meta (0 a 1000)<input className={inputClass} value={score} onChange={e=>setScore(e.target.value)} type="number" min="0" max="1000" step="1" placeholder="Ex.: 750"/></label>
          </div>
          <button type="submit" disabled={busy} className={`mt-4 inline-flex w-fit items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${theme.button}`}><Save className="size-4"/> Salvar meta</button>
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="flex items-center gap-2"><TrendingUp className={`size-4 ${theme.color}`}/><h3 className="text-sm font-bold text-blue-950">Acompanhamento da meta</h3></div><p className="mt-2 text-xs text-slate-500">{student.targetCourse || "Curso ainda não definido"}</p>{resultsStatus==="loading" ? <p className="mt-3 text-xs text-slate-500">Consultando seus resultados...</p> : resultsStatus==="error" ? <p className="mt-3 text-xs text-slate-500">Não foi possível consultar o desempenho agora.</p> : estimatedScore===null ? <p className="mt-3 text-xs text-slate-500">Conclua seu primeiro simulado para acompanhar a evolução.</p> : <><div className="mt-3 flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs text-slate-500">Pontuação estimada</p><p className="text-xl font-bold text-blue-950">{estimatedScore}<span className="text-xs text-slate-500"> / 1000</span></p></div><div className="text-right"><p className="text-xs text-slate-500">Meta cadastrada</p><p className="font-bold text-blue-950">{savedGoal ?? "—"}</p></div></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Pontuação estimada" aria-valuemin={0} aria-valuemax={1000} aria-valuenow={estimatedScore}><div className={`h-full rounded-full ${theme.bar}`} style={{width:`${estimatedScore/10}%`}} /></div>{savedGoal!==null && <p className="mt-2 text-xs font-semibold text-slate-700">{estimatedScore>=savedGoal ? "Estimativa acima da meta" : `Faltam ${savedGoal-estimatedScore} pontos estimados para a meta.`}</p>}<p className="mt-2 text-[11px] leading-relaxed text-slate-500">Estimativa simples baseada no percentual médio de acertos. Não é nota TRI nem previsão de aprovação.</p></>}</div>
        </form>
        <article className={cardClass+" flex flex-col"}>
          <h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><CreditCard className={`size-5 ${theme.color}`}/> Assinatura</h2>
          <div className={`mt-3 rounded-xl border p-3 ${theme.soft}`}><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold">Plano {activePlan.name}{expiry?.billing ? " · " + (expiry.billing === "annual" ? "Anual" : "Mensal") : ""}</p><span className="rounded-full bg-white/70 px-2.5 py-1 text-xs font-bold">Atual</span></div><p className="mt-1 text-xs">{activePlan.description}</p>{expiry && <p className="mt-2 border-t border-current/15 pt-2 text-xs font-semibold">Vigência até {expiry.date}{expiry.days!==null && expiry.days>=0 ? ` · ${expiry.days} ${expiry.days===1?"dia restante":"dias restantes"}` : ""}</p>}</div><ul className="mt-3 flex flex-1 flex-col justify-evenly gap-2.5">{activePlan.features.map(feature=><li key={feature} className="flex items-center gap-2 text-sm text-slate-600"><Check className={`size-4 shrink-0 ${theme.color}`}/>{feature}</li>)}</ul><div className="mt-4 flex flex-wrap gap-2">{student.planActive === "pro" ? <><Link to="/checkout/pro?billing=annual&method=pix" className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Renovar por um ano</Link><Link to="/checkout/premium?billing=annual&method=pix" className="inline-flex items-center justify-center rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-100">Migrar para Premium</Link></> : student.planActive === "premium" ? <><Link to="/checkout/premium?billing=annual&method=pix" className="inline-flex items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">Renovar por um ano</Link><Link to="/checkout/pro?billing=annual&method=pix" className="inline-flex items-center justify-center rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-100">Contratar Pro</Link></> : <Link to="/planos" className={`inline-flex w-fit items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-white ${theme.button}`}>Comparar planos</Link>}</div>
          {student.planActive === "premium" && <p className="mt-2 text-xs leading-5 text-slate-500">Se contratar o Pro, o novo plano começa após o término do Premium já pago.</p>}
        </article>
      </div>
      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><KeyRound className={`size-5 ${theme.color}`}/> Segurança e acesso</h2><p className="mt-1 text-sm text-slate-500">Altere a senha ou encerre sua sessão.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>setShowPassword(v=>!v)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-blue-950 hover:bg-slate-50">{showPassword?"Cancelar":"Alterar senha"}</button><button type="button" onClick={exit} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"><LogOut className="size-4"/> Sair</button></div></div>
        {showPassword && <form onSubmit={submitPassword} className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
          {[["currentPassword","Senha atual"],["newPassword","Nova senha"],["confirmPassword","Confirmar nova senha"]].map(([key,label])=><label key={key} className="text-xs font-semibold text-slate-600">{label}<input type="password" required minLength={key==="currentPassword"?1:8} maxLength={72} autoComplete={key==="currentPassword"?"current-password":"new-password"} value={passwords[key]} onChange={e=>setPasswords(p=>({...p,[key]:e.target.value}))} className={inputClass}/></label>)}
          <button type="submit" disabled={busy} className={`justify-self-start rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${theme.button}`}>Atualizar senha</button>
        </form>}
      </section>
      <ProfileAddressCard api={api} endpoint="/student/address" panelClass={cardClass} buttonClass={"rounded-lg px-4 py-2.5 text-sm font-semibold text-white "+theme.button} inputClass={inputClass}/>
      <StudentSupportPanel theme={theme} cardClass={cardClass}/>
    </section>
  );
}
