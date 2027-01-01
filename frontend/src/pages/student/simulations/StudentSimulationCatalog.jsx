import ContextSupportLink from "../../../components/ui/ContextSupportLink";
import { useOutletContext } from "react-router-dom";
import { useEffect,useState } from "react";

// Keep the student's filters across catalog/exam/result navigation in this tab.
const savedFilters=(studentId)=>{try{const value=JSON.parse(sessionStorage.getItem("vestibule:catalog:"+studentId)||"{}");return value&&typeof value==="object"?value:{};}catch{return {};}};
const choice=(value,allowed,fallback)=>allowed.includes(value)?value:fallback;
import StudentSimulationCatalogContent from "../../../components/student/simulations/StudentSimulationCatalogContent";
import api from "../../../services/api";
import {useInfiniteList} from "../../../services/useInfiniteList";

const StudentSimulationCatalog=()=>{
  const {student}=useOutletContext();
  const studentId=String(student?.id??"anonymous");
  const [initial]=useState(()=>savedFilters(studentId));
  const [query,setQuery]=useState(()=>typeof initial.query==="string"?initial.query.slice(0,120):''),[search,setSearch]=useState(()=>typeof initial.query==="string"?initial.query.trim().slice(0,120):''),[status,setStatus]=useState(()=>choice(initial.status,['all','available','done','locked'],'all'));
  const [subject,setSubject]=useState(()=>typeof initial.subject==='string'&&/^(all|[A-Z_]+)$/.test(initial.subject)?initial.subject:'all'),[sort,setSort]=useState(()=>choice(initial.sort,['mixed','recent'],'mixed')),[planFilter,setPlanFilter]=useState(()=>choice(initial.planFilter,['all','FREE','PRO','PREMIUM'],'all'));
  const [examType,setExamType]=useState(()=>choice(initial.examType,["all","vestibulares","concursos"],"all"));
  useEffect(()=>{const timer=setTimeout(()=>setSearch(query.trim().replace(/\s+/g," ").slice(0,120)),250);return()=>clearTimeout(timer);},[query]);
  useEffect(()=>{try{sessionStorage.setItem("vestibule:catalog:"+studentId,JSON.stringify({query,status,subject,sort,planFilter,examType}));}catch{/* Storage may be disabled. */}},[studentId,query,status,subject,sort,planFilter,examType]);
  const effectiveStatus=student?.planActive?.toLowerCase()==='premium'&&status==='locked'?'all':status;
  const list=useInfiniteList({api,path:'/simulations',identityKey:studentId+':'+String(student?.planActive||''),params:{search,status:effectiveStatus,subject,sort,plan:planFilter,examType},errorText:e=>e.response?.data?.error||'Não foi possível carregar os simulados.'});
  return <><div className="flex justify-end px-4 pt-2"><ContextSupportLink category="SIMULADOS"/></div><StudentSimulationCatalogContent student={student} simulations={list.items||[]} quota={list.data?.quota} counts={list.data?.counts} list={list} query={query} setQuery={setQuery} activeFilter={status} setActiveFilter={setStatus} subject={subject} setSubject={setSubject} sort={sort} setSort={setSort} planFilter={planFilter} setPlanFilter={setPlanFilter} examType={examType} setExamType={setExamType}/></>;
};
export default StudentSimulationCatalog;
