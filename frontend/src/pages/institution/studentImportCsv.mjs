export const MAX_IMPORT_ROWS=500;
export const importTemplate="\uFEFFnome;email;apelido;telefone;turma\r\n";
const headers={nome:"name",email:"email",apelido:"nickname",telefone:"phone",turma:"className"};
function readRecords(text,delimiter){
 const records=[];let row=[],field="",quoted=false,closed=false;
 function pushField(){row.push(field);field="";closed=false;}
 function pushRow(){pushField();records.push(row);row=[];}
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"'){quoted=false;closed=true;}else field+=c;continue;}
  if(c===delimiter){pushField();continue;}
  if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;pushRow();continue;}
  if(closed){if(c===" "||c==="\t")continue;throw Error("Confira as aspas na linha "+(records.length+1)+".");}
  if(c==='"'){if(field.trim())throw Error("Aspas inesperadas na linha "+(records.length+1)+".");field="";quoted=true;continue;}
  field+=c;
 }
 if(quoted)throw Error("As aspas não foram fechadas na última linha.");
 if(field||row.length||closed)pushRow();
 return records;
}
const key=s=>s.trim().normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/[-_\s]/g,"");
const aliases={nomecompleto:"nome",email:"email",nomesocial:"apelido",celular:"telefone"};
export function parseStudentCsv(text){
 const source=String(text).replace(/^\uFEFF/,"");
 const first=source.split(/\r?\n/,1)[0];
 const delimiter=first.includes(";")?";":",";
 const records=readRecords(source,delimiter);
 const header=(records.shift()||[]).map(v=>{const name=key(v);return headers[aliases[name]||name];});
 if(header.some(v=>!v)||new Set(header).size!==header.length||!header.includes("name")||!header.includes("email"))throw Error("Use o modelo CSV: nome e email são obrigatórios; apelido, telefone e turma são opcionais.");
 const rows=[];
 records.forEach((record,index)=>{
  if(!record.some(value=>value.trim()))return;
  if(record.length!==header.length)throw Error("A linha "+(index+2)+" tem quantidade de colunas diferente do cabeçalho.");
  const row={line:index+2};
  header.forEach((name,i)=>{row[name]=record[i].trim();});
  rows.push(row);
 });
 if(!rows.length||rows.length>MAX_IMPORT_ROWS)throw Error("A planilha precisa conter de 1 a "+MAX_IMPORT_ROWS+" estudantes.");
 return rows;
}
export async function readStudentCsv(file){
 if(!file||!file.name.toLowerCase().endsWith(".csv"))throw Error("Salve a planilha como CSV (UTF-8) e selecione o arquivo .csv.");
 if(file.size>1024*1024)throw Error("Arquivo acima do limite de 1 MB.");
 const bytes=await file.arrayBuffer();
 let text;try{text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}catch{text=new TextDecoder("windows-1252").decode(bytes);}
 return parseStudentCsv(text);
}
const escapeCell=value=>{let text=String(value??"");if(/^\s*[=+@-]/.test(text)||/^[\t\r]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
export function credentialsCsv(rows){
 return "\uFEFF"+["nome;email;senha_inicial",...rows.filter(row=>row.status==="created").map(row=>[row.name,row.email,row.initialPassword].map(escapeCell).join(";"))].join("\r\n")+"\r\n";
}
