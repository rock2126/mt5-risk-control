import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import ReactECharts from 'echarts-for-react';
export default function Chart({option,style}:{option:any;style?:CSSProperties;theme?:string}){
 const host=useRef<HTMLDivElement>(null);const chart=useRef<ReactECharts>(null);const [dark,setDark]=useState(document.documentElement.dataset.theme==='dark');
 useEffect(()=>{let frame=0;const resize=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>chart.current?.getEchartsInstance().resize());};const observer=new ResizeObserver(resize);if(host.current)observer.observe(host.current);resize();return()=>{observer.disconnect();cancelAnimationFrame(frame);};},[]);
 useEffect(()=>{const observer=new MutationObserver(()=>setDark(document.documentElement.dataset.theme==='dark'));observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});return()=>observer.disconnect();},[]);
 return <div ref={host} style={{width:'100%',height:style?.height||300,...style}}><ReactECharts ref={chart} option={option} theme={dark?'dark':undefined} notMerge style={{width:'100%',height:'100%'}}/></div>;
}
