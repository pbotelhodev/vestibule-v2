import {useEffect,useState} from "react";
import {renewalError} from "./institutionRenewal";
import {validBoletoProjection} from "./institutionRenewalBoleto";
export default function useRenewalBoleto({api,path,enabled,stage}){
 const [result,setResult]=useState({key:null,data:null,error:""}),[revision,setRevision]=useState(0),[busy,setBusy]=useState("");
 const key=enabled?JSON.stringify([path,stage,revision]):null;
 const current=result.key===key?result:null;
 const loading=enabled&&!current;
 useEffect(()=>{
  if(!key)return;
  const controller=new AbortController();
  api.get(path,{signal:controller.signal}).then(({data})=>{if(!validBoletoProjection(data))throw Error("O servidor não confirmou a situação do boleto.");if(!controller.signal.aborted)setResult({key,data,error:""});}).catch(e=>{if(!controller.signal.aborted)setResult({key,data:null,error:renewalError(e)});});
  return()=>controller.abort();
 },[api,path,key]);
 function reload(){setRevision(n=>n+1);}
 async function mutate(action,payload){
  if(busy||loading||current?.error)throw Error("Aguarde a consulta da cobrança.");
  setBusy(action);
  try{const {data}=await api.post(path+(action==="reconcile"?"/reconcile":""),payload);if(!validBoletoProjection(data))throw Error("Operação sem confirmação do servidor. Não gere novo boleto.");setResult({key,data,error:""});return data;}
  catch(e){reload();throw e;}
  finally{setBusy("");}
 }
 return {loading,error:current?.error||"",available:current?.data?.available===true,boleto:current?.data?.boleto||null,busy,manualAllowed:enabled&&!loading&&!busy&&!current?.error&&current?.data?.boleto===null,reload,mutate};
}
