import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import Loading from "./Loading";
import {currentTenantCode} from "../../services/institutionHost";
import {hasInstitutionLink} from "../../services/studentSpace";
import { getMe } from "../../services/authServices";
import { getSessionToken, clearSessionToken } from "../../services/authSession";
import {hasGoogleCallback,googleSchoolEntry} from "../../services/googleFlow";
import { checkoutReturnFrom, postAuthDestination } from "../../services/checkout";

// Never trust token presence alone: verify the current session with the server
// before redirecting away from the sign-in or registration screen.
export default function GuestOnly() {
  const location = useLocation();
  const handoff=Boolean(currentTenantCode()&&/^#conta:[a-f0-9]{64}$/.test(location.hash));
  const googleRedirect=Boolean(!currentTenantCode()&&location.pathname==="/login"&&(hasGoogleCallback(location.search)||googleSchoolEntry(location.search)));
  const [status, setStatus] = useState(() => (handoff||googleRedirect)?"guest":getSessionToken() ? "checking" : "guest");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    if(handoff||googleRedirect)return;
    if (!getSessionToken()) {
      queueMicrotask(()=>{if(active)setStatus("guest");});
      return()=>{active=false;};
    }
    queueMicrotask(()=>{if(active)setStatus("checking");});
    getMe().then(student => {
      if(active&&!currentTenantCode()&&hasInstitutionLink(student)){clearSessionToken();setStatus("guest");return;}
      if (active) setStatus(getSessionToken() ? "verified" : "guest");
    }).catch(error => {
      if (!active) return;
      if (error.response?.status === 401 || !getSessionToken()) {
        clearSessionToken();
        setStatus("guest");
      } else setStatus("error");
    });
    return () => { active = false; };
  }, [retry, location.key, handoff, googleRedirect]);

  if(googleRedirect)return <Outlet/>;
  if (status === "checking") return <Loading/>;
  if (status === "verified") return <Navigate replace to={currentTenantCode()?"/aluno":postAuthDestination(checkoutReturnFrom(location) || location.state?.from)}/>;
  if (status === "error") return <main className="grid min-h-dvh place-items-center bg-[#f7faf9] p-5"><div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm"><h1 className="text-lg font-bold text-[#102b3b]">Não foi possível verificar sua sessão</h1><p className="mt-2 text-sm text-slate-600">Confira a conexão e tente novamente. Sua sessão não foi encerrada.</p><button type="button" onClick={()=>setRetry(value=>value+1)} className="mt-5 rounded-xl bg-[#087E76] px-4 py-3 text-sm font-bold text-white hover:bg-teal-800">Tentar novamente</button></div></main>;
  return <Outlet/>;
}