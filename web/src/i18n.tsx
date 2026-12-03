import {createContext,useContext} from 'react';
import dictionary from './data/translations.json';
export type Language='zh'|'en';
export const LocaleContext=createContext<{lang:Language;setLang:(v:Language)=>void}>({lang:'zh',setLang:()=>{}});
export function useLocale(){const ctx=useContext(LocaleContext);return {...ctx,t:(zh:string,en:string)=>ctx.lang==='zh'?zh:en,tr:(key:string,fallback?:string)=>(dictionary[ctx.lang] as Record<string,string>)[key]||fallback||key};}
