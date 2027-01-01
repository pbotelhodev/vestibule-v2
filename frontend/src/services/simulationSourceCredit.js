/** Source credit is visible outside text-clamped descriptions. Never infer authorship
 * from an exam title, institution, school, or the origin label. */
const field=/((?:^|[\r\n;]|\.[ \t]+)[ \t]*)(Fonte(?: e autoria)?|Autoria|Autor(?:a|es)?|Cr[eé]ditos?|Licen[cç]a|Prova|Sele[cç][aã]o|Tempo)[ \t]*:[ \t]*/gi;
const creditLabel=/^(?:fonte(?: e autoria)?|autoria|autor(?:a|es)?|cr[eé]ditos?)$/i;
export function simulationDescriptionParts(simulation={}){
 const text=typeof simulation?.description==="string"?simulation.description.trim():"";
 if(!text)return {description:"",credits:[]};
 const marks=[...text.matchAll(field)],credits=[],ranges=[];
 for(let i=0;i<marks.length;i++){
  const m=marks[i];if(!creditLabel.test(m[2]))continue;
  const start=m.index+m[1].length,bodyStart=m.index+m[0].length;
  const next=marks[i+1];const newline=text.indexOf("\n",bodyStart);
  const end=Math.min(next?next.index+(next[1].startsWith(".")?1:0):text.length,newline>=0?newline:text.length);
  const body=text.slice(bodyStart,end).trim();
  if(!body)continue;
  const full=text.slice(start,end).trim();
  if(!credits.some(c=>c.toLocaleLowerCase("pt-BR")===full.toLocaleLowerCase("pt-BR")))credits.push(full);
  ranges.push([start,end]);
 }
 if(!credits.length)return {description:text,credits};
 let description=text;
 for(const [start,end] of ranges.reverse())description=description.slice(0,start)+description.slice(end);
 description=description.replace(/;\s*(?=;|$)/g,"").replace(/^[;\s]+|[;\s]+$/g,"").replace(/[ \t]{2,}/g," ").trim();
 // A generated "Prova: <same title>." adds no information beneath the title.
 const exactTitle=typeof simulation?.title==="string"?"Prova: "+simulation.title.trim()+".":"";
 if(exactTitle&&description.startsWith(exactTitle)&&(!description[exactTitle.length]||/\s/.test(description[exactTitle.length])))description=description.slice(exactTitle.length).trim();
 return {description,credits};
}