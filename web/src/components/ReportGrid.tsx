import {useEffect,useRef} from 'react';
import type {ReactNode} from 'react';
import {GridStack} from 'gridstack';
import 'gridstack/dist/gridstack.min.css';
export default function ReportGrid({name,editable,revision=0,items,cellHeight=42}:{name:string;editable:boolean;revision?:number;cellHeight?:number;items:{id:string;x?:number;y?:number;w:number;h:number;content:ReactNode}[]}){
 const ref=useRef<HTMLDivElement>(null);const instance=useRef<GridStack>();const initial=useRef(items);
 useEffect(()=>{if(!ref.current)return;const grid=GridStack.init({column:12,cellHeight,margin:7,staticGrid:!editable,handle:'.grid-card-heading',animate:true},ref.current);instance.current=grid;
 try{const saved=localStorage.getItem('finctra:layout:'+name);if(saved)grid.load(JSON.parse(saved),false);}catch{/* Ignore invalid local layout data. */}
 grid.on('change',()=>{const layout=grid.save(false,false);localStorage.setItem('finctra:layout:'+name,JSON.stringify(layout));});
 return()=>{grid.destroy(false);instance.current=undefined;};},[name,revision]);
 useEffect(()=>{instance.current?.setStatic(!editable);},[editable]);
 return <div ref={ref} className={'grid-stack report-grid '+(editable?'editing':'')}>{items.map((item,index)=><div key={item.id} className="grid-stack-item" {...{'gs-id':item.id,'gs-x':item.x,'gs-y':item.y,'gs-w':initial.current[index]?.w||item.w,'gs-h':initial.current[index]?.h||item.h}}><div className="grid-stack-item-content">{item.content}</div></div>)}</div>;
}
