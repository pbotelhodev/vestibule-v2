import {useState} from "react";
import {Check, Eye, EyeOff, LoaderCircle, LockKeyhole, UserRound} from "lucide-react";
import {staffApi as api} from "../../services/staffAuth";
import {formatPhone} from "../../services/formatters";
import ProfileAddressCard from "../../components/ui/ProfileAddressCard";
import ImageUpload from "../../components/ui/ImageUpload";
import MediaImage from "../../components/ui/MediaImage";

const panel="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-900/[.035] sm:p-6";
const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-50 disabled:text-slate-500";
const primary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#06655f] disabled:cursor-not-allowed disabled:opacity-50";
const label="block text-sm font-semibold text-slate-700";
const errorText=e=>e?.response?.data?.message||"Não foi possível salvar suas configurações.";
const roleLabels={ADMIN:"Administrador",SALES:"Comercial",AFFILIATE:"Divulgador",CONTENT:"Conteúdo"};
const initialName=staff=>staff.displayName||staff.student?.name||staff.username||"";
const initials=name=>name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0].toUpperCase()).join("")||"V";

function Notice({type="error",children}){return <div role={type==="success"?"status":"alert"} className={"my-4 rounded-xl border px-4 py-3 text-sm "+(type==="success"?"border-teal-200 bg-teal-50 text-teal-900":"border-rose-200 bg-rose-50 text-rose-800")}>{children}</div>;}
function PasswordInput({id,labelText,value,onChange,autoComplete,required=false,minLength}){
 const [visible,setVisible]=useState(false);
 return <label htmlFor={id} className={label}>{labelText}<span className="relative mt-1.5 block"><input id={id} type={visible?"text":"password"} autoComplete={autoComplete} required={required} minLength={minLength} maxLength={72} value={value} onChange={e=>onChange(e.target.value)} className={field+" pr-12"}/><button type="button" onClick={()=>setVisible(v=>!v)} aria-label={visible?"Ocultar "+labelText:"Mostrar "+labelText} className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-800">{visible?<EyeOff className="size-4"/>:<Eye className="size-4"/>}</button></span></label>;
}

export default function StaffProfile({staff,onSaved}){
 const [tab,setTab]=useState("profile"),[displayName,setDisplayName]=useState(()=>initialName(staff)),[contactEmail,setContactEmail]=useState(staff.contactEmail||""),[contactPhone,setContactPhone]=useState(()=>formatPhone(staff.contactPhone||""));
 const [username,setUsername]=useState(staff.username||""),[currentPassword,setCurrentPassword]=useState(""),[newPassword,setNewPassword]=useState(""),[confirmPassword,setConfirmPassword]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const normalizedUsername=username.trim().toLowerCase(),securityChanged=normalizedUsername!==staff.username||!!newPassword,validUsername=/^[a-z0-9_.-]{3,64}$/.test(normalizedUsername),matches=newPassword===confirmPassword;
 const display=initialName(staff);
 const roles=Array.isArray(staff.roles)?staff.roles:[staff.role];
 function changeTab(next){if(busy)return;setTab(next);setError("");setNotice("");setCurrentPassword("");setNewPassword("");setConfirmPassword("");}
 async function saveProfile(e){e.preventDefault();if(busy)return;setBusy(true);setError("");setNotice("");try{
  const {data}=await api.patch("/staff/me/profile",{displayName:displayName.trim(),contactEmail:contactEmail.trim(),contactPhone});
  if(!data?.staff)throw new Error("Perfil não confirmado.");onSaved(data.staff);setNotice("Dados pessoais atualizados.");setDisplayName(initialName(data.staff));setContactEmail(data.staff.contactEmail||"");setContactPhone(formatPhone(data.staff.contactPhone||""));
 }catch(e){setError(errorText(e));}finally{setBusy(false);}}
 async function saveSecurity(e){e.preventDefault();if(busy||!securityChanged)return;setError("");setNotice("");
  if(!matches){setError("As novas senhas não coincidem.");return;}
  setBusy(true);try{
   const payload={currentPassword,...(normalizedUsername!==staff.username?{username:normalizedUsername}:{}),...(newPassword?{newPassword}:{})};
   const {data}=await api.patch("/staff/me/security",payload);
   if(!data?.staff)throw new Error("Configurações não confirmadas.");onSaved(data.staff);setUsername(data.staff.username);setCurrentPassword("");setNewPassword("");setConfirmPassword("");setNotice("Dados de acesso atualizados. As outras sessões foram encerradas.");
  }catch(e){setError(errorText(e));}finally{setBusy(false);}
 }
 return <>
  <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="min-w-0"><h1 className="text-[clamp(1.65rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-.04em] text-[#17332f]">Meu perfil</h1><p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">Gerencie seus dados e a segurança do seu acesso à equipe.</p></div></header>
  <section className={panel+" mb-5 flex flex-wrap items-center justify-between gap-4"}><div className="flex min-w-0 items-center gap-4"><MediaImage src={staff.avatarUrl} context="staff" api={api} alt="Foto de perfil" loading="eager" className="grid size-14 shrink-0 place-items-center rounded-full border border-teal-200 bg-teal-50 object-cover text-xl font-semibold text-teal-800" fallback={initials(display)}/><div className="min-w-0"><h2 className="break-words text-lg font-semibold text-[#17332f]">{display}</h2><p className="mt-1 text-sm text-slate-500">@{staff.username}</p></div></div><div className="flex flex-wrap gap-2">{roles.map(role=><span key={role} className="rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">{roleLabels[role]||role}</span>)}</div></section>
  <nav aria-label="Configurações do perfil" className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">{[["profile","Dados pessoais"],["security","Segurança e acesso"]].map(([id,title])=><button type="button" key={id} aria-pressed={tab===id} disabled={busy} onClick={()=>changeTab(id)} className={"cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold transition "+(tab===id?"bg-white text-teal-800 shadow-sm":"text-slate-600 hover:text-teal-800")}>{title}</button>)}</nav>
  <section className={panel}>
   <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-[#17332f]">{tab==="profile"?"Informações pessoais":"Dados de login"}</h2><p className="mt-1 text-xs leading-relaxed text-slate-500">{tab==="profile"?"Esses dados pertencem ao seu perfil interno, não ao seu cadastro de aluno.":"Use sua senha atual para confirmar alterações no acesso interno."}</p></div>{tab==="profile"?<UserRound className="size-5 text-teal-700"/>:<LockKeyhole className="size-5 text-teal-700"/>}</div>
   {tab==="profile"?<form onSubmit={saveProfile}><div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3"><p className="mb-2 text-xs font-semibold text-slate-600">Foto de perfil</p><ImageUpload api={api} endpoint="/staff/media/avatar" context="staff" value={staff.avatarUrl||""} onChange={url=>onSaved({...staff,avatarUrl:url||null})} disabled={busy}/></div><div className="grid gap-4 sm:grid-cols-2">
    <label className={label+" sm:col-span-2"}>Nome de exibição<input required minLength={2} maxLength={100} value={displayName} onChange={e=>setDisplayName(e.target.value)} className={field+" mt-1.5"} placeholder="Seu nome"/></label>
    <label className={label}>E-mail de contato<input type="email" maxLength={254} value={contactEmail} onChange={e=>setContactEmail(e.target.value)} className={field+" mt-1.5"} placeholder="seu@email.com"/></label>
    <label className={label}>Telefone<input type="tel" value={contactPhone} onChange={e=>setContactPhone(formatPhone(e.target.value))} className={field+" mt-1.5"} placeholder="(00) 00000-0000"/></label>
   </div>{error&&<Notice>{error}</Notice>}{notice&&<Notice type="success">{notice}</Notice>}<footer className="mt-6 flex justify-end border-t border-slate-100 pt-4"><button type="submit" className={primary} disabled={busy}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<Check className="size-4"/>}Salvar alterações</button></footer></form>:
   <form onSubmit={saveSecurity}><div className="grid gap-4 sm:grid-cols-2">
    <label className={label}>Nome de usuário<input autoComplete="username" required minLength={3} maxLength={64} className={field+" mt-1.5"} value={username} onChange={e=>setUsername(e.target.value)}/><span className="mt-1 block text-xs font-normal text-slate-500">Usado somente para o login da equipe.</span></label>
    <PasswordInput id="staff-current-password" labelText="Senha atual" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" required/>
    <PasswordInput id="staff-new-password" labelText="Nova senha (opcional)" value={newPassword} onChange={setNewPassword} autoComplete="new-password" minLength={8}/>
    <PasswordInput id="staff-confirm-password" labelText="Confirmar nova senha" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" required={!!newPassword} minLength={newPassword?8:undefined}/>
   </div><p className="mt-4 text-xs text-slate-500">Ao mudar o usuário ou a senha, as demais sessões internas serão encerradas. Sua conta de aluno permanecerá inalterada.</p>{!matches&&<p className="mt-2 text-xs text-rose-700">As novas senhas ainda não coincidem.</p>}{error&&<Notice>{error}</Notice>}{notice&&<Notice type="success">{notice}</Notice>}<footer className="mt-6 flex justify-end border-t border-slate-100 pt-4"><button type="submit" className={primary} disabled={busy||!securityChanged||!currentPassword||!matches||!validUsername}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<LockKeyhole className="size-4"/>}Atualizar acesso</button></footer></form>}
  </section>
  {tab==="profile"&&<div className="mt-5"><ProfileAddressCard api={api} endpoint="/staff/me/address" panelClass={panel} buttonClass={primary} inputClass={field}/></div>}
 </>;
}
