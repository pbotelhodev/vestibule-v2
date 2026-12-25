import { useOutletContext } from "react-router-dom";
import { useEffect,useState } from "react";
import StudentSimulationCatalogContent from "../../../components/student/simulations/StudentSimulationCatalogContent";
import api from "../../../services/api";
import {useInfiniteList} from "../../../services/useInfiniteList";

const StudentSimulationCatalog=()=>{
  const {student}=useOutletContext();
  const [query,setQuery]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState('all');
  useEffect(()=>{const timer=setTimeout(()=>setSearch(query.trim()),250);return()=>clearTimeout(timer);},[query]);
  const list=useInfiniteList({api,path:'/simulations',params:{search,status},errorText:e=>e.response?.data?.error||'Não foi possível carregar os simulados.'});
  return <StudentSimulationCatalogContent student={student} simulations={list.items||[]} quota={list.data?.quota} counts={list.data?.counts} list={list} query={query} setQuery={setQuery} activeFilter={status} setActiveFilter={setStatus}/>;
};
export default StudentSimulationCatalog;
