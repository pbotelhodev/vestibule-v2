import { useEffect, useRef } from 'react';
import { LoaderCircle } from 'lucide-react';

export function InfinitePageSize({list}) {return <label className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-500">Mostrar <select aria-label="Registros por carregamento" className="min-h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-slate-700" value={list.pageSize} onChange={e=>list.setPageSize(e.target.value)}>{[30,50,100].map(size=><option key={size}>{size}</option>)}</select></label>;}

export default function InfiniteListFooter({ list, total = list.total, loaded = list.items?.length ?? 0, buttonClass = '', showPageSize = true }) {
  const sentinel=useRef(null);
  const more=useRef(null);
  const hasMore=loaded < Number(total||0) && list.page < Math.ceil(Number(total||0)/(Number(list.data?.pageSize)||list.pageSize));
  const enabled=hasMore&&!list.loading&&!list.loadingMore&&!list.moreError;
  useEffect(()=>{more.current=()=>list.loadMore(total);},[list,total]);
  useEffect(()=>{
    if(!enabled||!sentinel.current||typeof IntersectionObserver==='undefined')return;
    const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))more.current?.();},{rootMargin:'160px 0px'});
    observer.observe(sentinel.current);return()=>observer.disconnect();
  },[enabled,list.page,list.pageSize]);
  return <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span role="status" aria-live="polite">{loaded} de {Number(total||0)} registros</span>
      <div className="flex flex-wrap items-center gap-2">{showPageSize&&<InfinitePageSize list={list}/>}
      {(hasMore||list.loadingMore||list.moreError)&&<button type="button" className={buttonClass||'rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 disabled:opacity-50'} disabled={list.loading||list.loadingMore} onClick={()=>list.moreError?list.retry():list.loadMore(total)}>{list.loadingMore?<span className="inline-flex items-center gap-2"><LoaderCircle className="size-4 animate-spin"/>Carregando...</span>:list.moreError?'Tentar novamente':'Carregar mais'}</button>}</div>
    </div>
    {list.moreError&&<p role="alert" className="text-rose-700">{list.moreError}</p>}
    <div ref={sentinel} aria-hidden="true" className="h-px"/>
  </div>;
}
