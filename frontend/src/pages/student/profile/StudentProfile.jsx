import { useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { UserRound, Mail, Phone, Target, ShieldCheck, CalendarDays, CreditCard, KeyRound, LogOut, Save } from "lucide-react";
import { updateMe, changePassword, logoutStudent } from "../../../services/authServices";

const themes = {
  free: { color:"text-violet-700", soft:"bg-violet-50 border-violet-100 text-violet-700", button:"bg-violet-600 hover:bg-violet-700", avatar:"bg-violet-600" },
  pro: { color:"text-blue-700", soft:"bg-blue-50 border-blue-100 text-blue-700", button:"bg-blue-700 hover:bg-blue-800", avatar:"bg-blue-700" },
  premium: { color:"text-teal-700", soft:"bg-teal-50 border-teal-100 text-teal-700", button:"bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 hover:opacity-90", avatar:"bg-teal-700" },
};
const inputClass = "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-blue-950 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100";
const cardClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const formatDate = value => value ? new Date(value).toLocaleDateString("pt-BR") : "Não informado";
const formatPhone = value => value || "Não informado";

export default function StudentProfile(){
  const {student,setStudent} = useOutletContext();
  const navigate = useNavigate();
  const theme = themes[student.planActive] ?? themes.free;
  const [name,setName] = useState(student.name);
  const [phone,setPhone] = useState(student.phone ?? "");
  const [course,setCourse] = useState(student.targetCourse ?? "");
  const [score,setScore] = useState(student.targetScore ?? "");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState(null);
  const [showPassword,setShowPassword] = useState(false);
  const [passwords,setPasswords] = useState({currentPassword:"",newPassword:"",confirmPassword:""});
  const initials = student.name.split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0].toUpperCase()).join("");
  const save = async (event, fields) => {
    event.preventDefault(); if(busy) return; setBusy(true); setMessage(null);
    try { setStudent(await updateMe(fields)); setMessage({success:true,text:"Alterações salvas."}); }
    catch(e){console.error("Falha ao salvar perfil:", e);setMessage({success:false,text:e.response?.data?.message ?? "Não foi possível salvar as alterações."});}
    finally{setBusy(false)}
  };
  const submitPassword = async event => {
    event.preventDefault(); if(busy) return; setBusy(true);setMessage(null);
    try{await changePassword(passwords);navigate("/login",{replace:true,state:{alert:{type:"success",title:"Senha alterada",message:"Entre novamente com a nova senha."}}});}
    catch(e){setMessage({success:false,text:e.response?.data?.message ?? "Não foi possível alterar a senha."});}
    finally{setBusy(false)}
  };
  const exit = async () => {try{await logoutStudent()}catch{}navigate("/login",{replace:true})};
  return (
    <section className="mx-auto w-full max-w-450 space-y-4 pb-8">
      <header className={cardClass}>
        <div className="flex flex-wrap items-center gap-4">
          <div className={`grid size-16 shrink-0 place-items-center rounded-2xl text-xl font-bold text-white ${theme.avatar}`}>{initials}</div>
          <div className="min-w-0 flex-1"><span className={`text-xs font-bold uppercase tracking-wider ${theme.color}`}>Minha conta</span><h1 className="mt-1 wrap-break-word text-2xl font-bold text-blue-950">{student.name}</h1><p className="mt-1 break-all text-sm text-slate-500">{student.email}</p></div>
          <span className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize ${theme.soft}`}>Plano {student.planActive}</span>
        </div>
      </header>
      {message && <div role="status" className={`rounded-xl border p-3 text-sm font-medium ${message.success?"border-emerald-100 bg-emerald-50 text-emerald-700":"border-rose-100 bg-rose-50 text-rose-700"}`}>{message.text}</div>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
        <form className={cardClass} onSubmit={e=>save(e,{name,phone})}>
          <div className="flex items-center gap-3"><div className={`grid size-10 place-items-center rounded-lg border ${theme.soft}`}><UserRound className="size-5"/></div><div><h2 className="text-lg font-bold text-blue-950">Dados pessoais</h2><p className="text-xs text-slate-500">Edite seus dados de identificação.</p></div></div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Nome completo<input className={inputClass} value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={120}/></label>
            <label className="text-xs font-semibold text-slate-600">Telefone<input className={inputClass} type="tel" value={phone} onChange={e=>setPhone(e.target.value)} maxLength={24} placeholder="Não informado"/></label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">E-mail<input className={inputClass+" bg-slate-50"} readOnly value={student.email} type="email"/></label>
          </div>
          <button type="submit" disabled={busy} className={`mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${theme.button}`}><Save className="size-4"/> Salvar dados</button>
        </form>
        <form className={cardClass} onSubmit={e=>save(e,{targetCourse:course||null,targetScore:score===""?null:Number(score)})}>
          <div className="flex items-center gap-3"><div className={`grid size-10 place-items-center rounded-lg border ${theme.soft}`}><Target className="size-5"/></div><div><h2 className="text-lg font-bold text-blue-950">Meta de aprovação</h2><p className="text-xs text-slate-500">Personalize seu objetivo de estudo.</p></div></div>
          <div className="mt-5 grid gap-4">
            <label className="text-xs font-semibold text-slate-600">Curso desejado<input className={inputClass} value={course} onChange={e=>setCourse(e.target.value)} maxLength={120} placeholder="Ex.: Medicina"/></label>
            <label className="text-xs font-semibold text-slate-600">Nota meta (0 a 1000)<input className={inputClass} value={score} onChange={e=>setScore(e.target.value)} type="number" min="0" max="1000" step="1" placeholder="Ex.: 750"/></label>
          </div>
          <button type="submit" disabled={busy} className={`mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${theme.button}`}><Save className="size-4"/> Salvar meta</button>
        </form>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <article className={cardClass}>
          <h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><ShieldCheck className={`size-5 ${theme.color}`}/> Informações da conta</h2>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            {[["Estado",student.status==="ACTIVE"?"Conta ativa":student.status],["Verificação de e-mail",student.emailVerifiedAt?"Verificado":"Não verificado"],["Tipo de estudante",student.studentType==="INDIVIDUAL"?"Individual":"Institucional"],["Instituição",student.institutionCode||"Sem vínculo"],["Cadastro",formatDate(student.createdAt)],["Último acesso",formatDate(student.lastLoginAt)]].map(([label,val])=><div key={label} className="flex items-center justify-between gap-3 py-3"><dt className="text-slate-500">{label}</dt><dd className="text-right font-semibold text-blue-950">{val}</dd></div>)}
          </dl>
        </article>
        <article className={cardClass}>
          <h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><CreditCard className={`size-5 ${theme.color}`}/> Assinatura</h2>
          <div className={`mt-4 rounded-xl border p-4 ${theme.soft}`}><p className="text-sm font-bold capitalize">Plano {student.planActive}</p><p className="mt-1 text-xs">{student.planActive==="free"?"Duas tentativas mensais, compartilhadas entre os simulados.":"Tentativas ilimitadas nos simulados disponíveis."}</p></div>
          <Link to="/planos" className={`mt-4 inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-white ${theme.button}`}>Ver planos</Link>
          <p className="mt-4 text-xs text-slate-500">O plano é definido na conta e validado no servidor.</p>
        </article>
      </div>
      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="flex items-center gap-2 text-lg font-bold text-blue-950"><KeyRound className={`size-5 ${theme.color}`}/> Segurança e acesso</h2><p className="mt-1 text-sm text-slate-500">Altere a senha ou encerre sua sessão.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>setShowPassword(v=>!v)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-blue-950 hover:bg-slate-50">{showPassword?"Cancelar":"Alterar senha"}</button><button type="button" onClick={exit} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"><LogOut className="size-4"/> Sair</button></div></div>
        {showPassword && <form onSubmit={submitPassword} className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
          {[["currentPassword","Senha atual"],["newPassword","Nova senha"],["confirmPassword","Confirmar nova senha"]].map(([key,label])=><label key={key} className="text-xs font-semibold text-slate-600">{label}<input type="password" required minLength={key==="currentPassword"?1:8} maxLength={72} autoComplete={key==="currentPassword"?"current-password":"new-password"} value={passwords[key]} onChange={e=>setPasswords(p=>({...p,[key]:e.target.value}))} className={inputClass}/></label>)}
          <button type="submit" disabled={busy} className={`justify-self-start rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${theme.button}`}>Atualizar senha</button>
        </form>}
      </section>
    </section>
  );
}
