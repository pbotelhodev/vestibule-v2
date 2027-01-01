import test from "node:test";
import assert from "node:assert/strict";
import katex from "katex";
import {academicMathContext,academicKatexOptions,canRenderAcademicMath,tokenizeAcademicMath} from "./academicMath.js";

const math=(value,options={})=>tokenizeAcademicMath(value,options).filter(token=>token.kind==="math");
const raw=(value,options={})=>tokenizeAcademicMath(value,options).map(token=>token.raw).join("");

test("inline delimiters preserve adjacent prose and recognize display blocks across lines",()=>{
  const input=String.raw`Resolva \(x^2+\frac{1}{2}\) e $y_1$.
\[
A=\begin{pmatrix}1&2\\3&4\end{pmatrix}
\]
Fim.`;
  const formulas=math(input);
  assert.equal(formulas.length,3);
  assert.equal(formulas[0].tex,String.raw`x^2+\frac{1}{2}`);
  assert.equal(formulas[1].tex,"y_1");
  assert.equal(formulas[2].display,true);
  assert.equal(raw(input),input);
  const html=katex.renderToString(formulas[2].tex,academicKatexOptions(true));
  assert.match(html,/katex-mathml/);
  assert.match(html,/<mtable\b/);
});
test("double-dollar, raw matrix and balanced raw fraction/root parse safely",()=>{
  const input=String.raw`Calcule \frac{1+x}{2}, \sqrt[3]{8} e $$\sum_{k=1}^n k$$.
\begin{bmatrix}1&0\\0&1\end{bmatrix}`;
  const formulas=math(input);
  assert.equal(formulas.length,4);
  assert.deepEqual(formulas.map(x=>x.display),[false,false,true,true]);
  assert.equal(raw(input),input);
  for(const formula of formulas)assert.match(katex.renderToString(formula.tex,academicKatexOptions(formula.display)),/katex-mathml/);
});
test("legacy imported fractions, radicals and powers are displayed without changing source text",()=>{
  assert.equal(math("30/90",{mathContext:true})[0].tex,"\\frac{30}{90}");
  assert.equal(math("√3/2",{mathContext:true})[0].tex,"\\frac{\\sqrt{3}}{2}");
  assert.equal(math("Qual é o valor de √196?")[0].tex,"\\sqrt{196}");
  const input="Dada a igualdade 2^x = 32, qual é o valor de x?";
  assert.equal(math(input)[0].tex,"2^{x}");
  assert.equal(math("g(x) = √(x + 7)")[0].tex,"\\sqrt{x + 7}");
  assert.equal(math("A fração 1/2 do total.",{mathContext:true})[0].tex,"\\frac{1}{2}");
  assert.equal(raw(input),input);
  assert.equal(raw("√3/2",{mathContext:true}),"√3/2");
  assert.equal(academicMathContext({subject:"MATEMATICA"}),true);
  assert.equal(academicMathContext({subject:"HISTORIA",statement:"Em 2003, a lei entrou em vigor."}),false);
});
test("ordinary prices, dates, URLs, source credits, Unicode chemical formulas and prose are unchanged",()=>{
  const texts=[
    "R$ 50,00 a R$ 100,00", "$10 e $20", "A data é 12/05/2025.",
    "Lei n. 10 639/2003. Disponível em: https://exemplo.org/a_1/2015",
    "Fonte: https://exemplo.org/img_2.png",
    "Ag₂S (s) + 2 e⁻ → 2 Ag (s) + S²⁻ (aq)",
    "A potência foi medida em 93 g mol⁻¹.", "12/05"
  ];
  for(const text of texts){assert.equal(raw(text),text);assert.equal(math(text).length,0,text);}
  for(const text of ["12/05/2025","Lei 10 639/2003","https://exemplo.org/a_1","R$ 5"]){assert.equal(math(text,{mathContext:true}).length,0,text);}
});
test("physics notation and fractions render semantic MathML; security limits refuse trusted commands",()=>{
  const formulas=[
    String.raw`\frac{3}{4}`,
    String.raw`F = m a,\quad a=9{,}81\,\mathrm{m/s^2}`,
    String.raw`\sqrt{x^2+y_1^2}`,
    String.raw`\begin{cases}x^2,&x>0\\0,&x\le 0\end{cases}`
  ];
  for(const tex of formulas){assert.equal(canRenderAcademicMath(tex),true);assert.match(katex.renderToString(tex,academicKatexOptions()),/katex-mathml/);}
  for(const malicious of [String.raw`\href{javascript:alert(1)}{x}`,String.raw`\htmlStyle{color:red}{x}`,String.raw`\includegraphics{https://evil.example/x.png}`,String.raw`\def\x{x}\x`]){
    assert.equal(canRenderAcademicMath(malicious),false);
  }
  assert.equal(canRenderAcademicMath("x".repeat(4001)),false);
  assert.equal(academicKatexOptions().trust,false);
  const escaped=katex.renderToString(String.raw`\text{<script>alert(1)</script>}`,academicKatexOptions());
  assert.doesNotMatch(escaped,/<script>/i);
});
test("unclosed, invalid formulas can be preserved literally by the renderer",()=>{
  const text="Texto "+String.raw`\(x+1`;
  assert.equal(raw(text),text);
  assert.equal(math(text).length,0);
  const input=String.raw`\( \frac{1}{ } \unknowncommand \)`;
  const token=math(input)[0];
  assert.equal(token.raw,input);
  assert.throws(()=>katex.renderToString(token.tex,academicKatexOptions()));
});

test("currency delimiters, explicit variables, source lines and ambiguous date-like fragments",()=>{
  const input="R$ 10 e a expressão $R$ explicitada.";
  assert.equal(math(input).length,1);
  assert.equal(math(input)[0].tex,"R");
  assert.equal(math("A data foi (12/05) durante o exercício.",{mathContext:true}).length,0);
  assert.equal(math("Calcule 1/2 + 3/4.",{mathContext:true}).length,2);
  const credit="Fonte: Acervo "+String.raw`\frac{1}{2}`;
  assert.equal(math(credit).length,0);
  const malformed="Texto "+String.raw`\(2^x + \frac{1}{2}`;
  assert.equal(math(malformed).length,0);assert.equal(raw(malformed),malformed);
});
test("terminal sentence punctuation and common slash dates remain faithful",()=>{
 const sentence="Calcule a potência 2^5.";
 assert.equal(math(sentence,{mathContext:true})[0].tex,"2^{5}");
 assert.equal(raw(sentence),sentence);
 assert.equal(math("12/05",{mathContext:true}).length,0);
 assert.equal(math("2/5",{mathContext:true}).length,1);
});