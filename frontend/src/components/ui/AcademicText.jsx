import { memo, useLayoutEffect, useMemo, useRef } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import "./AcademicText.css";
import { academicCreditLine, academicMathContext, academicKatexOptions, canRenderAcademicMath, tokenizeAcademicMath } from "../../services/academicMath";

const AcademicFormula=memo(function AcademicFormula({tex,raw,display}){
  const host=useRef(null);
  useLayoutEffect(()=>{
    const element=host.current;
    if(!element)return;
    try{
      if(!canRenderAcademicMath(tex))throw new Error("Unsupported academic math");
      // Only KaTeX creates markup inside this isolated host. User input is
      // never assigned to innerHTML and trusted TeX extensions stay disabled.
      katex.render(tex,element,academicKatexOptions(display));
      element.classList.remove("academic-math-fallback");
    }catch{
      element.textContent=raw;
      element.classList.add("academic-math-fallback");
      element.classList.remove("academic-math-wide");
    }
    // Short inline math must not grow a scrollbar under a radical or fraction.
    // Only a formula exceeding the available width receives a scroll container.
    if(display||element.classList.contains("academic-math-fallback"))return;
    let active=true;
    const checkWidth=()=>{if(active)element.classList.toggle("academic-math-wide",element.scrollWidth>element.clientWidth+3);};
    checkWidth();
    const observer=typeof ResizeObserver==="function"?new ResizeObserver(checkWidth):null;
    observer?.observe(element);
    document.fonts?.ready.then(checkWidth);
    return()=>{active=false;observer?.disconnect();};
  },[tex,raw,display]);
  return <span ref={host} className={"academic-math "+(display?"academic-math-display":"academic-math-inline")}/>;
});

// Preserve academic text and source credits. Mathematics is presentation-only:
// editor text, API contracts, scoring, refs, and original media remain intact.
export default function AcademicText({text,mathContext=false,question}){
  const enabled=mathContext||academicMathContext(question)||academicMathContext(text);
  const tokens=useMemo(()=>tokenizeAcademicMath(text,{mathContext:enabled}),[text,enabled]);
  if(typeof text!=="string")return text??null;
  return tokens.map((token,i)=>token.kind==="math"
    ?<AcademicFormula key={i} tex={token.tex} raw={token.raw} display={token.display}/>
    :<span key={i} className={academicCreditLine.test(token.raw)?"text-xs font-normal italic leading-relaxed text-slate-600 sm:text-sm":undefined}>{token.raw}</span>);
}
