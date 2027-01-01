import test from "node:test";
import assert from "node:assert/strict";
import {simulationDescriptionParts as parts} from "./simulationSourceCredit.js";
test("full CEFOR credit stays outside clamped description without duplicate title",()=>{
 const title="Câmara dos Deputados 1998 — Assessor de Orçamento e Fiscalização Financeira — Etapa I";
 assert.deepEqual(parts({title,description:"Prova: "+title+". Certo/errado, sem desconto por erro. Edição histórica. Fonte: Câmara dos Deputados / CEFOR."}),{description:"Certo/errado, sem desconto por erro. Edição histórica.",credits:["Fonte: Câmara dos Deputados / CEFOR."]});
});
test("no unsupported attribution inferred from title, organization or school",()=>{
 assert.deepEqual(parts({title:"Câmara dos Deputados",originCode:"CEFOR",description:"Prova de direito."}),{description:"Prova de direito.",credits:[]});
 assert.deepEqual(parts({title:"X"}),{description:"",credits:[]});
});
test("preserve different stage, license metadata, original author and source",()=>{
 const actual=parts({title:"Prova 1998",description:"Prova: Prova 1998 — Etapa 2. Fonte: Órgão / Autor. Licença: CC BY 4.0.\nAutoria: Nome da pessoa."});
 assert.equal(actual.description,"Prova: Prova 1998 — Etapa 2. Licença: CC BY 4.0.");
 assert.deepEqual(actual.credits,["Fonte: Órgão / Autor.","Autoria: Nome da pessoa."]);
});
test("source link kept exactly, duplicates removed and source inside narrative not inferred",()=>{
 assert.deepEqual(parts({description:"Fonte: https://example.org/prova.pdf\nFonte: https://example.org/prova.pdf"}),{description:"",credits:["Fonte: https://example.org/prova.pdf"]});
 assert.deepEqual(parts({description:"Qual fonte: a textual ou a visual?"}),{description:"Qual fonte: a textual ou a visual?",credits:[]});
});