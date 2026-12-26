import { useState } from "react";
import { Building2, LockKeyhole, Monitor } from "lucide-react";
import { palettes } from "../../services/institutionBrandPalette";

const assets = import.meta.glob("../../assets/institution-demo/*.webp", { eager: true, query: "?url", import: "default" });
const preview = (device, role) => assets[`../../assets/institution-demo/${device}-${role}.webp`];
const roles = {
  gestao: "Painel da direção e coordenação",
  "gestao-desempenho": "Desempenho da instituição",
  docencia: "Painel do professor",
  estudo: "Painel do estudante",
};

function BrowserFrame({ role = "gestao", hero = false }) {
  return <div className={"min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_25px_65px_-36px_#073D3B65] "+(hero?"ring-4 ring-white/70":"")}>
    <div className="flex h-9 items-center gap-2 border-b border-slate-200 bg-white px-3 sm:h-10 sm:px-4">
      <div aria-hidden="true" className="flex gap-1.5"><span className="size-2 rounded-full bg-slate-300"/><span className="size-2 rounded-full bg-slate-300"/><span className="size-2 rounded-full bg-slate-300"/></div>
      <span className="mx-auto flex min-w-0 items-center gap-1.5 truncate text-[10px] font-semibold text-slate-500"><LockKeyhole className="size-3 shrink-0 text-teal-700"/> Ambiente institucional</span>
      <Monitor className="size-3.5 shrink-0 text-slate-400" aria-hidden="true"/>
    </div>
    <div className={"overflow-hidden bg-[#f5f8f7] "+(hero?"aspect-video":"aspect-[9/20] sm:aspect-[3/4] lg:aspect-video")}>
      <picture className="block h-full w-full">
        {!hero&&<><source media="(max-width: 639px)" srcSet={preview("mobile",role)}/><source media="(max-width: 1023px)" srcSet={preview("tablet",role)}/></>}
        <img src={preview("desktop",role)} alt={roles[role]+" do Vestibule, com dados fictícios"} width="3200" height="1800" loading={hero?"eager":"lazy"} decoding="async" className="block h-full w-full object-contain"/>
      </picture>
    </div>
  </div>;
}

export function EnterpriseHeroVisual(){
  return <figure className="relative isolate mx-auto min-w-0 w-full max-w-[740px]">
    <div aria-hidden="true" className="absolute inset-x-3 inset-y-3 -z-10 rounded-[30px] border border-teal-100 bg-[#ccebe5]/50 sm:inset-x-7 sm:inset-y-6"/>
    <div className="relative pb-[10%] pr-[9%] pt-2 sm:pt-4">
      <BrowserFrame hero role="gestao-desempenho"/>
      <div className="absolute right-0 bottom-0 w-[23%] max-w-[156px] overflow-hidden rounded-[19px] border-[3px] border-[#0d3334] bg-[#0d3334] p-[2px] shadow-[0_20px_35px_-15px_#073D3B90] sm:rounded-[23px] sm:border-[4px]">
        <div className="overflow-hidden rounded-[13px] bg-white sm:rounded-[16px]">
          <img src={preview("mobile","estudo")} alt="Portal institucional do aluno no celular" width="864" height="1920" decoding="async" className="block h-auto w-full"/>
        </div>
      </div>
    </div>
    <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500"><span>Veja como a sua instituição pode trabalhar com o Vestibule.</span><span className="text-[10px] text-slate-500">Interface real · dados demonstrativos</span></figcaption>
  </figure>;
}

export function EnterpriseRoleVisual({role}){
  return <figure className="mx-auto min-w-0 w-full max-w-[290px] sm:max-w-[420px] lg:max-w-none">
    <BrowserFrame role={role}/>
    <figcaption className="mt-3 text-center text-xs leading-5 text-slate-500">Interface real do Vestibule · dados demonstrativos. Módulos e identidade variam conforme a instituição.</figcaption>
  </figure>;
}

export function EnterpriseBrandPreview(){
  const [color,setColor]=useState("teal");
  const selected=palettes[color];
  return <div className="relative overflow-hidden rounded-[26px] border p-4 transition-colors duration-300 sm:p-9" style={{backgroundColor:selected.light,borderColor:selected.border}}>
    <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -right-20 size-72 rounded-full border transition-colors" style={{borderColor:selected.border}}/>
    <div className="relative mx-auto max-w-[430px] overflow-hidden rounded-2xl border border-white bg-white p-5 shadow-xl shadow-slate-900/10 sm:p-7">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500"><span className="flex items-center gap-1.5"><LockKeyhole className="size-3.5"/> Portal da instituição</span><Monitor className="size-4"/></div>
      <div className="mt-5 flex flex-col items-center rounded-xl border px-4 py-6 text-center transition-colors duration-300 sm:px-5 sm:py-7" style={{borderColor:selected.border,backgroundColor:selected.light}}>
        <span className="grid size-16 place-items-center rounded-2xl text-white transition-colors duration-300" style={{backgroundColor:selected.accent??selected.primary,color:selected.accentFg??"#FFFFFF"}}><Building2 className="size-8" aria-hidden="true"/></span>
        <p className="mt-3 text-lg font-bold transition-colors" style={{color:selected.dark}}>Sua escola</p>
        <p className="mt-1 max-w-full break-all text-xs text-slate-500">suaescola.vestibule.com.br</p>
        <div className="mt-5 w-full rounded-lg p-3 text-center text-xs font-semibold text-white transition-colors duration-300" style={{backgroundColor:selected.accent??selected.primary,color:selected.accentFg??"#FFFFFF"}}>Acessos institucionais</div>
      </div>
      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><p className="text-xs font-bold text-slate-700">Experimente as cores</p><p aria-live="polite" className="text-xs font-semibold" style={{color:selected.muted}}>{selected.label}</p></div>
        <div className="mt-3 flex flex-wrap justify-center gap-2" aria-label="Cores de personalização" role="group">
          {Object.entries(palettes).map(([key,p])=><button key={key} type="button" aria-label={p.label} aria-pressed={key===color} title={p.label} onClick={()=>setColor(key)} className="relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-white outline-1 outline-offset-1 transition hover:scale-110 focus-visible:outline-2 motion-reduce:transition-none" style={{backgroundColor:p.accent??p.primary,outlineColor:key===color?p.dark:"transparent"}}>{key===color&&<span aria-hidden="true" className="size-2 rounded-full" style={{backgroundColor:p.accentFg??"#FFFFFF"}}/>}</button>)}
        </div>
      </div>
      <p className="mt-4 text-center text-[10px] leading-4 text-slate-500">Prévia de personalização. Nenhuma alteração é salva.</p>
    </div>
  </div>;
}
