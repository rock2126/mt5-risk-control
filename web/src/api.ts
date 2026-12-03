import {useCallback,useEffect,useState} from 'react';
export class ApiError extends Error { constructor(message:string,public status:number){super(message);} }
export async function api<T=any>(path:string,options:RequestInit={}):Promise<T>{
 const res=await fetch(path,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json',...options.headers}});
 const data=await res.json();
 if(!res.ok)throw new ApiError(data.errors?.join('\n')||data.message||data.error||`HTTP ${res.status}`,res.status);
 return data;
}
export const send=<T=any>(path:string,method:string,data?:unknown)=>api<T>(path,{method,body:data===undefined?undefined:JSON.stringify(data)});
export function useApi<T=any>(path:string|null){
 const [data,setData]=useState<T>();const [error,setError]=useState<Error>();const [loading,setLoading]=useState(false);const [revision,setRevision]=useState(0);
 const reload=useCallback(()=>setRevision(n=>n+1),[]);
 useEffect(()=>{if(!path)return;const controller=new AbortController();setLoading(true);setError(undefined);api<T>(path,{signal:controller.signal}).then(setData).catch(e=>{if(e.name!=='AbortError')setError(e);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[path,revision]);
 return {data,error,loading,reload};
}
export function exportCsv(name:string,columns:{key:string;label:string}[],rows:Record<string,any>[]){
 const quote=(v:unknown)=>{let text=v==null?'':typeof v==='object'?JSON.stringify(v):String(v);if(/^[=+@]/.test(text)||/^-[^\d.]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
 const content='\ufeff'+[columns.map(c=>quote(c.label)).join(','),...rows.map(r=>columns.map(c=>quote(r[c.key])).join(','))].join('\r\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
