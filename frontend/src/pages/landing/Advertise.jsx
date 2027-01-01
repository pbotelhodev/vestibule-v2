import ActionSpinner from "../../components/ui/ActionSpinner";
import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {ArrowLeft,ArrowRight,Building2,CheckCircle2,Clipboard,MonitorPlay,ShieldCheck,UploadCloud} from "lucide-react";
import Logo from "../../components/ui/Logo";
import Footer from "../../components/ui/Footer";
import {usePageTitle} from "../../components/hooks/usePageTitle";
import api from "../../services/api";
import {formatPhone} from "../../services/formatters";
import {adFileTypes,adMaxBytes,isAdRatio16by9,adDimensions,safeAdvertisingDestination} from "../../services/advertisingMedia";

const field="mt-1.5 w-full min-h-11 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15";
const primary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087E76] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-800 transition hover:bg-teal-50 disabled:opacity-50";
const blank={company:"",contactName:"",email:"",phone:"",website:"",title:"",description:"",consent:false,honey:""};
const labels={PENDING:"Em análise",APPROVED:"Aprovada",PAUSED:"Pausada",REJECTED:"Recusada"};
const errorText=e=>e?.response?.data?.message||"Não foi possível concluir a operação. Tente novamente.";
const fileTypes=adFileTypes;
const fileData=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("Não foi possível ler o arquivo."));reader.readAsDataURL(file);});
const dateText=value=>value?new Date(value).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}):"—";

function Label({name,children}){return <label className="block min-w-0 text-sm font-semibold text-slate-700">{name}{children}</label>;}
function Preview({file,onMetadata,onFileError}){
  const mediaRef=useRef(null);
  useEffect(()=>{const media=mediaRef.current;if(!file||!media)return;const src=URL.createObjectURL(file);media.src=src;return()=>{media.removeAttribute("src");URL.revokeObjectURL(src);};},[file]);
  return file?(file.type.startsWith("video/")
    ?<video ref={mediaRef} controls playsInline muted preload="metadata" aria-label="Prévia do vídeo enviado" onLoadedMetadata={e=>onMetadata(adDimensions(e))} onError={onFileError} className="size-full object-contain bg-black"/>
    :<img ref={mediaRef} className="size-full object-contain bg-slate-100" alt="Prévia do criativo enviado" onLoad={e=>onMetadata(adDimensions(e))} onError={onFileError}/>):null;
}
function StatusCard({item}){
  const [now]=useState(Date.now);
  const expired=item.status==="APPROVED"&&Date.parse(item.expiresAt)<=now;
  const scheduled=item.status==="APPROVED"&&Date.parse(item.startsAt)>now;
  return <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-teal-950">{item.title}</h3><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-teal-800">{expired?"Encerrada":scheduled?"Programada":item.status==="APPROVED"?"Em exibição":labels[item.status]||item.status}</span></div>
    <p className="mt-2 text-xs text-slate-600">Protocolo: <span className="break-all font-mono">{item.id}</span></p>
    {item.startsAt&&<p className="mt-2 text-sm text-slate-600">Período: {dateText(item.startsAt)} a {dateText(item.expiresAt)}</p>}
    {item.reviewNote&&<p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{item.reviewNote}</p>}
  </div>;
}
export default function Advertise(){
  usePageTitle("Anuncie no Vestibule");
  const [form,setForm]=useState(blank),[file,setFile]=useState(null),[dimensions,setDimensions]=useState(null),[mediaError,setMediaError]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false),[receipt,setReceipt]=useState(null),[copied,setCopied]=useState(false);
  const [lookup,setLookup]=useState({id:"",secret:""}),[result,setResult]=useState(null),[statusError,setStatusError]=useState(""),[statusBusy,setStatusBusy]=useState(false);
  const change=(key,value)=>setForm(prev=>({...prev,[key]:value}));
  const choose=e=>{
    setError("");setDimensions(null);setMediaError(false);const selected=e.target.files?.[0]||null;
    if(selected&&(!fileTypes.includes(selected.type)||selected.size>adMaxBytes(selected.type))){setFile(null);e.target.value="";setError("Escolha PNG, JPEG ou WebP até 5 MB, ou MP4/WebM até 12 MB.");return;}
    setFile(selected);
  };
  async function submit(e){
    e.preventDefault();if(busy)return;setError("");
    if(!file){setError("Selecione o arquivo da campanha.");return;}
    if(mediaError||!dimensions?.width||!dimensions?.height){setError("Aguarde a prévia do material carregar ou escolha um arquivo que possa ser reproduzido.");return;}
    if(form.website.trim()&&!safeAdvertisingDestination(form.website)){setError("Informe um endereço público HTTPS válido ou deixe o site em branco.");return;}
    setBusy(true);
    try{
      const dataUrl=await fileData(file);
      const {data}=await api.post("/advertising",{...form,dataUrl});
      setReceipt(data);setLookup({id:data.id,secret:data.secret});setResult(null);setForm(blank);setFile(null);setDimensions(null);setMediaError(false);setCopied(false);
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  async function consult(e){
    e.preventDefault();setStatusError("");setResult(null);setStatusBusy(true);
    try{const {data}=await api.post("/advertising/consulta",{id:lookup.id.trim(),secret:lookup.secret.trim()});setResult(data.item);}
    catch(e){setStatusError(errorText(e));}finally{setStatusBusy(false);}
  }
  async function copyReceipt(){
    try{await navigator.clipboard.writeText("Protocolo: "+receipt.id+"\nChave de consulta: "+receipt.secret);setCopied(true);}catch{setCopied(false);}
  }
  return <div className="min-h-dvh bg-[#f7faf9]">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8"><Link to="/" aria-label="Vestibule, página inicial"><Logo variant="teal"/></Link><div className="flex flex-wrap items-center gap-2"><Link to="/contato" className="px-2 py-2 text-sm font-semibold text-slate-600 hover:text-teal-800">Contato</Link><Link to="/" className={secondary}><ArrowLeft className="size-4"/>Início</Link></div></div></header>
    <main>
      <section className="relative overflow-hidden bg-[#073D3B] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-56 size-[600px] rounded-full border-[70px] border-white/5"/>
        <div className="relative mx-auto grid max-w-6xl items-center gap-9 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_0.85fr] lg:py-16">
          <div><p className="text-sm font-semibold text-teal-200">Publicidade no ambiente de estudo</p><h1 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">Sua marca presente na rotina de estudos.</h1><p className="mt-5 max-w-xl text-base leading-7 text-teal-50/90">Apresente sua empresa em um espaço dedicado no plano gratuito do Vestibule. Envie sua proposta e nossa equipe avaliará a campanha antes de qualquer exibição.</p><a href="#campanha" className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-teal-900 hover:bg-teal-50">Cadastrar campanha <ArrowRight className="size-4"/></a></div>
          <div aria-label="Exemplo de posicionamento do anúncio" className="rounded-3xl border border-white/20 bg-white/[.06] p-3 backdrop-blur sm:p-5"><div className="rounded-2xl bg-slate-100 p-3 text-slate-900"><div className="mb-3 flex items-center gap-2"><span className="size-2 rounded-full bg-teal-600"/><span className="text-xs font-bold">Painel do estudante</span><span className="ml-auto rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-violet-700">Free</span></div><div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl bg-linear-to-br from-teal-950 via-teal-800 to-cyan-700 px-4 text-center text-white"><span className="absolute right-2 top-2 rounded bg-black/50 px-2 py-1 text-[10px]">Publicidade</span><div><MonitorPlay className="mx-auto mb-3 size-9 text-teal-200"/><p className="text-xl font-bold">O espaço da sua marca</p><p className="mt-1 text-xs text-teal-100">Vídeo ou imagem horizontal</p></div></div><div className="mt-3 grid grid-cols-2 gap-2"><span className="h-8 rounded-lg bg-white"/><span className="h-8 rounded-lg bg-white"/></div></div></div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-3 px-5 pt-7 sm:grid-cols-3 sm:px-8">
        {[["Envie sua proposta","Conte-nos sobre a empresa e inclua o material."],["Aprovação da diretoria","A equipe revisa cada peça e define o período."],["Campanha ativa","O conteúdo aprovado é exibido no painel Free."]].map(([title,description],i)=><article key={title} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><span className="text-sm font-bold text-teal-700">0{i+1}</span><h2 className="mt-1 font-bold text-slate-900">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{description}</p></article>)}
      </section>
      <section id="campanha" className="mx-auto grid max-w-6xl scroll-mt-6 gap-5 px-5 py-9 sm:px-8 lg:grid-cols-[1.25fr_.75fr]">
        <article className="min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-3"><Building2 className="mt-1 size-6 shrink-0 text-teal-700"/><div><h2 className="text-2xl font-bold tracking-tight text-slate-950">Cadastrar campanha</h2><p className="mt-1 text-sm leading-6 text-slate-500">Cadastro gratuito da proposta. Nenhuma cobrança ou publicação ocorre por este formulário.</p></div></div>
          {receipt?<div className="mt-5 space-y-3"><div className="flex items-center gap-2 rounded-xl bg-teal-50 p-3 font-bold text-teal-900"><CheckCircle2 className="size-5"/>Campanha recebida para análise.</div><StatusCard item={receipt}/><p className="text-sm text-slate-600">Guarde a sua chave privada para acompanhar a aprovação. Ela é exibida somente agora.</p><code className="block select-all break-all rounded-lg bg-slate-100 p-3 text-sm text-slate-700">{receipt.secret}</code><div className="flex flex-wrap gap-2"><button type="button" onClick={copyReceipt} className={secondary}><Clipboard className="size-4"/>{copied?"Copiado":"Copiar protocolo e chave"}</button><button type="button" onClick={()=>{setReceipt(null);setCopied(false);}} className={primary}>Nova campanha</button></div></div>:<form onSubmit={submit} className="mt-6 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Label name="Nome da empresa"><input className={field} value={form.company} onChange={e=>change("company",e.target.value)} required minLength={2} maxLength={120}/></Label>
              <Label name="Responsável"><input className={field} value={form.contactName} onChange={e=>change("contactName",e.target.value)} required minLength={2} maxLength={120}/></Label>
              <Label name="E-mail comercial"><input type="email" autoComplete="email" className={field} value={form.email} onChange={e=>change("email",e.target.value)} required maxLength={254}/></Label>
              <Label name="Telefone"><input type="tel" autoComplete="tel" className={field} value={form.phone} onChange={e=>change("phone",formatPhone(e.target.value))} required/></Label>
            </div>
            <Label name="Site da empresa (opcional)"><input type="url" className={field} placeholder="https://empresa.com.br" value={form.website} onChange={e=>change("website",e.target.value)} maxLength={300}/></Label>
            <Label name="Título da campanha"><input className={field} value={form.title} onChange={e=>change("title",e.target.value)} required minLength={3} maxLength={120}/></Label>
            <Label name="Sobre a campanha"><textarea rows={4} className={field+" resize-y"} value={form.description} onChange={e=>change("description",e.target.value)} required minLength={10} maxLength={1500} placeholder="Produto ou serviço, objetivo e público geral da campanha."/></Label>
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4"><label className="flex cursor-pointer flex-wrap items-center gap-3"><UploadCloud className="size-7 shrink-0 text-teal-700"/><span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">Material publicitário</strong><span className="block text-xs text-slate-500">16:9 recomendado · imagem até 5 MB ou vídeo até 12 MB</span></span><input type="file" required accept={fileTypes.join(",")} onChange={choose} className="w-full min-w-0 text-xs text-slate-600 file:mr-2 file:cursor-pointer file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold file:text-teal-800"/></label>{file&&<div className="mt-3 aspect-video overflow-hidden rounded-xl"><Preview key={file?.name+"-"+file?.lastModified} file={file} onMetadata={setDimensions} onFileError={()=>{setMediaError(true);setDimensions(null);}}/></div>}</div>
            {file&&<div aria-live="polite" className={"rounded-xl p-3 text-xs leading-5 "+(mediaError?"bg-rose-50 text-rose-800":dimensions&&!isAdRatio16by9(dimensions.width,dimensions.height)?"bg-amber-50 text-amber-900":"bg-teal-50 text-teal-900")}>{mediaError?"Não foi possível visualizar este arquivo. Escolha outro criativo.":dimensions?dimensions.width+" × "+dimensions.height+" px · "+(isAdRatio16by9(dimensions.width,dimensions.height)?"Formato recomendado 16:9.":"Fora de 16:9: será exibido sem esticar ou cortar, com possível espaço nas bordas."):"Preparando a prévia do material…"}</div>}
            <label className="absolute left-[-10000px]" aria-hidden="true">Não preencher<input tabIndex={-1} autoComplete="off" value={form.honey} onChange={e=>change("honey",e.target.value)}/></label>
            <label className="flex items-start gap-3 text-xs leading-5 text-slate-600"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-teal-700" required checked={form.consent} onChange={e=>change("consent",e.target.checked)}/><span>Confirmo os direitos de uso do material, sua adequação ao público a partir de 13 anos e autorizo a análise e possível publicação da peça. Li os <Link to="/termos-e-privacidade" className="font-bold text-teal-800 underline">termos e a política de privacidade</Link>.</span></label>
            {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-800">{error}</p>}
            <button className={primary} disabled={busy||Boolean(file&&(!dimensions||mediaError))}>{busy?"Enviando campanha...":"Enviar para aprovação"} <ArrowRight className="size-4"/>{busy&&<ActionSpinner label="Enviando solicitação"/>}</button>
          </form>}
        </article>
        <aside className="min-w-0 space-y-4">
          <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-lg font-bold text-slate-900">Acompanhar uma campanha</h2><p className="mt-1 text-xs leading-6 text-slate-500">Consulte com o protocolo e a chave recebidos no cadastro.</p><form onSubmit={consult} className="mt-4 grid gap-3"><Label name="Protocolo"><input className={field} required value={lookup.id} onChange={e=>setLookup(old=>({...old,id:e.target.value}))}/></Label><Label name="Chave privada"><input className={field} type="password" autoComplete="off" required value={lookup.secret} onChange={e=>setLookup(old=>({...old,secret:e.target.value}))}/></Label><button disabled={statusBusy} className={secondary}>{statusBusy?"Consultando...":"Consultar situação"}</button></form>{statusError&&<p role="alert" className="mt-3 text-sm text-rose-700">{statusError}</p>}{result&&<div className="mt-3"><StatusCard item={result}/></div>}</article>
          <article className="rounded-3xl border border-teal-100 bg-teal-50/70 p-5 sm:p-6"><ShieldCheck className="size-6 text-teal-700"/><h2 className="mt-3 font-bold text-teal-950">Publicidade responsável</h2><p className="mt-2 text-sm leading-6 text-slate-600">As campanhas são identificadas como publicidade e passam por avaliação manual. Não compartilhamos dados de estudantes nem oferecemos segmentação por seus perfis. Peças inadequadas ao ambiente educacional não serão aceitas.</p></article>
        </aside>
      </section>
    </main><Footer/>
  </div>;
}
