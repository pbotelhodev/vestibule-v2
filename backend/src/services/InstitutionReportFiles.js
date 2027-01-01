const {LABELS}=require("./InstitutionReportsService");
const headers=["Aluno","Turma(s) atual(is)","Matéria","Avaliações","Questões","Acertos","Em branco","Aproveitamento (%)"];
const values=r=>[r.student,r.classNames,LABELS[r.subject]||r.subject,r.attempts,r.questions,r.correct,r.blank,r.accuracy];
const date=s=>String(s).split("-").reverse().join("/");
const description=report=>"Período: "+date(report.period.start)+" a "+date(report.period.end)+" | "+report.scope;
const summary=report=>{const s=report.summary;return "Participantes: "+s.participants+" | Avaliações: "+s.attempts+" | Acertos: "+s.correct+"/"+s.questions+" | Aproveitamento: "+(s.accuracy==null?"Sem respostas":s.accuracy+"%");};
const escapeXml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let bit=0;bit<8;bit++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
const crc32=b=>{let c=0xffffffff;for(const n of b)c=crcTable[(c^n)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
// Uncompressed ZIP (OOXML container); all XML cells are explicit inline strings or numbers,
// so formula-looking names remain text rather than executable spreadsheet formulas.
function zip(files){
 const local=[],central=[];let offset=0;
 for(const [name,content] of Object.entries(files)){
  const path=Buffer.from(name),data=Buffer.from(content,"utf8"),crc=crc32(data);
  const a=Buffer.alloc(30);a.writeUInt32LE(0x04034b50,0);a.writeUInt16LE(20,4);a.writeUInt32LE(crc,14);a.writeUInt32LE(data.length,18);a.writeUInt32LE(data.length,22);a.writeUInt16LE(path.length,26);
  const b=Buffer.alloc(46);b.writeUInt32LE(0x02014b50,0);b.writeUInt16LE(20,4);b.writeUInt16LE(20,6);b.writeUInt32LE(crc,16);b.writeUInt32LE(data.length,20);b.writeUInt32LE(data.length,24);b.writeUInt16LE(path.length,28);b.writeUInt32LE(offset,42);
  local.push(a,path,data);central.push(b,path);offset+=a.length+path.length+data.length;
 }
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(central.reduce((n,b)=>n+b.length,0),12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,...central,end]);
}
function xlsx(report){
 const rows=[[report.institution],["Relatório gerencial de desempenho"],[description(report)],[summary(report)],["Turmas: vínculos ativos atuais, não histórico de matrícula."],headers,...report.rows.map(values)];
 const sheet=rows.map((cells,i)=>'<row r="'+(i+1)+'">'+cells.map((v,j)=>{const ref=String.fromCharCode(65+j)+(i+1);return typeof v==="number"&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+escapeXml(v??"")+'</t></is></c>';}).join("")+'</row>').join("");
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 return zip({
  "[Content_Types].xml":xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  "_rels/.rels":xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  "xl/workbook.xml":xml+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Desempenho" sheetId="1" r:id="rId1"/></sheets></workbook>',
  "xl/_rels/workbook.xml.rels":xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  "xl/worksheets/sheet1.xml":xml+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="6" topLeftCell="A7" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="3" width="30" customWidth="1"/><col min="4" max="8" width="20" customWidth="1"/></cols><sheetData>'+sheet+'</sheetData></worksheet>'
 });
}
const textPdf=value=>Array.from(String(value??"").replace(/[\r\n\t]/g," ")).map(c=>{const n=c.charCodeAt(0);if(n>255)return "?";if(c==="("||c===")"||c==="\\")return "\\"+c;if(n<32||n>=127)return "\\"+n.toString(8).padStart(3,"0");return c;}).join("");
const shorten=(s,n)=>String(s??"").length>n?String(s).slice(0,n-3)+"...":String(s??"");
const line=(s,x,y,n=10,font="F1")=>"BT /"+font+" "+n+" Tf "+x+" "+y+" Td ("+textPdf(s)+") Tj ET\n";
function pdf(report){
 const chunks=report.rows.length?Array.from({length:Math.ceil(report.rows.length/31)},(_,i)=>report.rows.slice(i*31,(i+1)*31)):[[]];
 const objects=[null,"<< /Type /Catalog /Pages 2 0 R >>",null,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
 const pages=[];
 for(const [index,rows] of chunks.entries()){
  let stream="0.03 0.24 0.23 rg\n"+line("Vestibule | Relatório gerencial",32,554,20,"F2")+line(shorten(report.institution,95),32,532,12,"F2");
  stream+="0.22 0.27 0.32 rg\n"+line(shorten(description(report),130),32,512,10)+line(summary(report),32,493,10);
  stream+="0.91 0.96 0.95 rg 30 458 782 22 re f 0.03 0.24 0.23 rg\n";
  const titles=["Aluno","Turma(s) atual(is)","Matéria","Aval.","Quest.","Acertos","Branco","Aprov. %"],xs=[36,211,385,525,573,625,680,738],lens=[29,28,23,9,9,9,9,10];
  titles.forEach((h,i)=>stream+=line(h,xs[i],466,9,"F2"));
  rows.forEach((r,j)=>{const y=444-j*13;if(j%2===0)stream+="0.96 0.98 0.98 rg 30 "+(y-3)+" 782 13 re f\n";stream+="0.16 0.20 0.24 rg\n";values(r).forEach((v,i)=>stream+=line(shorten(v,lens[i]),xs[i],y,8));});
  if(!rows.length)stream+=line("Nenhuma resposta disponível para os filtros selecionados.",36,436,11);
  stream+="0.35 0.40 0.43 rg\n"+line("Turmas: vínculos ativos atuais. Nomes longos abreviados no PDF; versão integral no Excel.",32,23,8)+line("Página "+(index+1)+"/"+chunks.length,745,23,8);
  const contentsId=objects.length;objects.push("<< /Length "+Buffer.byteLength(stream,"ascii")+" >>\nstream\n"+stream+"endstream");
  const pageId=objects.length;objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+contentsId+" 0 R >>");pages.push(pageId);
 }
 objects[2]="<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map(id=>id+" 0 R").join(" ")+"] >>";
 let result="%PDF-1.4\n";const offsets=[0];
 for(let i=1;i<objects.length;i++){offsets[i]=Buffer.byteLength(result,"ascii");result+=i+" 0 obj\n"+objects[i]+"\nendobj\n";}
 const xref=Buffer.byteLength(result,"ascii");result+="xref\n0 "+objects.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return Buffer.from(result,"ascii");
}
// CSV is a single rectangular data table, including a header for an empty
// authorized recorte. UTF-8 BOM, semicolon and decimal comma match pt-BR Excel.
// Quote every text cell; double quotes and CR/LF are preserved by CSV parsing.
// CSV quoting alone does not neutralize spreadsheet formulas.
const csvCell=value=>{
 if(typeof value==="number"&&Number.isFinite(value))return String(value).replace(".",",");
 let text=String(value??"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,"");
 if(/^[\t\r\n]/.test(text)||/^[\s\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]*[=+\-@＝＋－＠]/u.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
};
function csv(report){
 return Buffer.from("\ufeff"+[headers,...report.rows.map(values)].map(row=>row.map(csvCell).join(";")).join("\r\n")+"\r\n","utf8");
}
module.exports={xlsx,pdf,csv};