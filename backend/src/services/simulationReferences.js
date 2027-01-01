const {PERSONAL_MAX_QUESTIONS}=require("./simulationLimits");
const {formatReferenceText}=require("./formatReferenceText");
const fail=message=>Object.assign(new Error(message),{statusCode:400});
const maxImage=600*1024,maxTotal=3*1024*1024;
function rasterDataUrl(value,label){
 if(typeof value!=="string"||!value.startsWith("data:"))return null;
 const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
 if(!match||match[2].length>Math.ceil(maxImage/3)*4)throw fail(label+": imagem inválida ou acima de 600 KB.");
 const bytes=Buffer.from(match[2],"base64");
 if(bytes.length>maxImage||bytes.toString("base64")!==match[2])throw fail(label+": imagem inválida ou acima de 600 KB.");
 const valid=match[1]==="png"?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):match[1]==="jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.subarray(0,4).toString()==="RIFF"&&bytes.subarray(8,12).toString()==="WEBP";
 if(!valid)throw fail(label+": use uma imagem PNG, JPEG ou WebP válida.");
 return {url:value,size:bytes.length};
}
const textValue=(v,label,max)=>{
 if(v==null||v==="")return null;
 if(typeof v!=="string"||v.trim().length>max||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(v))throw fail(label+" inválido.");
 return v.trim()||null;
};
function normalizeReferences(value,questionCount,imageUrl,maxQuestions=PERSONAL_MAX_QUESTIONS){
 const maxNotes=maxQuestions===PERSONAL_MAX_QUESTIONS?60:40;
 if(!Array.isArray(value)||value.length>maxNotes)throw fail("Informe até "+maxNotes+" notas de referência.");
 let total=0;
 const refs=value.map((note,i)=>{
  const label="Nota "+(i+1);
  if(!note||typeof note!=="object"||Array.isArray(note)||Object.keys(note).some(k=>!["title","text","imageUrl","imageAlt","from","to"].includes(k)))throw fail(label+" inválida.");
  const {from,to}=note;
  if(!Number.isInteger(from)||from<1||from>maxQuestions||to!==null&&(!Number.isInteger(to)||to<from||to>maxQuestions))throw fail(label+": selecione um intervalo válido.");
  if(questionCount!=null&&(from>questionCount||(to!==null&&to>questionCount)))throw fail(label+": o intervalo ultrapassa as questões cadastradas.");
  const title=textValue(note.title,label+": título",120),text=textValue(note.text,label+": texto",30000),alt=textValue(note.imageAlt,label+": descrição da imagem",500);
  const raw=typeof note.imageUrl==="string"?note.imageUrl.trim():note.imageUrl;
  const uploaded=rasterDataUrl(raw,label);
  if(uploaded)total+=uploaded.size;
  const url=uploaded?.url||imageUrl(raw,label+": imagem");
  if(!text&&!url)throw fail(label+": inclua texto ou imagem.");
  const formatted=formatReferenceText(title,text);
  return {from,to,title,text:formatted?.length>30000?text:formatted,imageUrl:url,imageAlt:alt};
 });
 if(total>maxTotal)throw fail("As imagens de referência somadas não podem ultrapassar 3 MB.");
 return refs.sort((a,b)=>a.from-b.from||(a.to??(maxQuestions+1))-(b.to??(maxQuestions+1)));
}
module.exports={normalizeReferences,rasterDataUrl};
