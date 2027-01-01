import { useEffect, useRef, useState } from 'react';

function mergeRows(previous = [], incoming = []) {
  const ids = new Set(previous.map(row => row?.id ?? row?.publicId).filter(id => id != null));
  return [...previous, ...incoming.filter(row => {const id=row?.id ?? row?.publicId;if(id==null)return true;if(ids.has(id))return false;ids.add(id);return true;})];
}

// Stable query keys isolate search, filter, page-size and refresh generations.
export function useInfiniteList({ api, path, params = {}, errorText, nestedKey = null, rowKeys = ['items'], totalKey = 'total', identityKey = null }) {
  const [pageSize, setSize] = useState(30);
  const [revision, setRevision] = useState(0);
  const [retryCount,setRetryCount] = useState(0);
  const query=JSON.stringify(params);
  const key=JSON.stringify([identityKey,path,query,pageSize,revision,nestedKey,rowKeys,totalKey]);
  const [request,setRequest]=useState({key:null,page:1});
  const [result,setResult]=useState({key:null,page:0,data:null,error:''});
  const targetPage=request.key===key?request.page:1;
  const current=result.key===key?result:null;
  const data=current?.data??null;
  const loading=Boolean(path)&&!current?.data&&!current?.error;
  const loadingMore=Boolean(path)&&!!current?.data&&current.page<targetPage&&!current.error;
  const records=nestedKey?data?.[nestedKey]:data;
  const total=Number(records?.[totalKey]??0);
  const items=records?.[rowKeys[0]]??[];
  const pages=Math.max(1,Math.ceil(total/(Number(records?.pageSize)||pageSize)));
  const hasMore=!!data&&targetPage<pages;
  const options=useRef({api,errorText,nestedKey,rowKeys});
  useEffect(()=>{options.current={api,errorText,nestedKey,rowKeys};},[api,errorText,nestedKey,rowKeys]);
  useEffect(()=>{
    if(!path)return;
    let active=true;
    const controller=new AbortController();
    const {api,errorText,nestedKey,rowKeys}=options.current;
    api.get(path,{params:{...JSON.parse(query),page:targetPage,pageSize},signal:controller.signal}).then(({data:incoming})=>{
      if(!active)return;
      setResult(previous=>{
        if(targetPage===1||previous.key!==key||!previous.data)return {key,page:targetPage,data:incoming,error:''};
        const old=nestedKey?previous.data[nestedKey]:previous.data, next=nestedKey?incoming[nestedKey]:incoming;
        const merged={...next};
        rowKeys.forEach(rowKey=>{if(Array.isArray(next?.[rowKey]))merged[rowKey]=mergeRows(old?.[rowKey],next[rowKey]);});
        return {key,page:targetPage,data:nestedKey?{...incoming,[nestedKey]:merged}:merged,error:''};
      });
    }).catch(error=>{if(active)setResult(previous=>({key,page:previous.key===key?previous.page:0,data:previous.key===key?previous.data:null,error:errorText(error)}));});
    return()=>{active=false;controller.abort();};
  },[path,query,key,targetPage,pageSize,retryCount]);
  const guard=useRef(null);
  const loadMore=(overrideTotal=total)=>{
    const max=Math.ceil(Number(overrideTotal||0)/(Number(records?.pageSize)||pageSize));
    if(loading||loadingMore||current?.error||!data||targetPage>=max)return;
    const nextKey=key+':'+targetPage;if(guard.current===nextKey)return;guard.current=nextKey;
    setRequest({key,page:targetPage+1});
  };
  const reset=()=>{setRevision(x=>x+1);};
  const retry=()=>{setResult(old=>({...old,error:''}));setRetryCount(x=>x+1);};
  return {data,items,total,page:targetPage,pages,pageSize,loading,loadingMore,error:current?.data?'':current?.error??'',moreError:current?.data?current.error:'',hasMore,loadMore,retry,reload:reset,setPage:reset,setPageSize:value=>setSize([30,50,100].includes(Number(value))?Number(value):30)};
}
