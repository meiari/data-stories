import { z } from 'zod';
import { defineVideo, type VideoSpec } from '../core/spec.ts';
import { inkSlate, paperSlate } from '../core/theme.ts';
import type { HostEnv, Engine, Template, DrawArgs } from '../core/engine.ts';
import { createEngine } from '../core/engine.ts';

export interface Source { name: string; url: string; license: string }
export interface Meta { title: string; years: number[]; source: Source[]; note: string; retrieved: string }
export interface PyramidData extends Meta { ages: string[]; male: number[][]; female: number[][]; unit: string }
export interface EnergyData extends Meta { series: { id: string; label: string; color?: string }[]; values: number[][]; unit: string }
export interface BubbleData extends Meta { countries: {id: string; name: string; region: string; gdp: number[]; life: number[]; population: number[]}[]; unit: string }
export type StoryData = PyramidData | EnergyData | BubbleData;
export type StoryId = 'population' | 'electricity' | 'prosperity';
export interface Story { id: StoryId; number: string; title: string; subtitle: string; eyebrow: string; description: string; duration: number; highlight: number; highlightLabel: string; hook: string; closer: string; data: StoryData; draw: (args: StoryDraw) => void; chapters: {year:number;label:string}[] }
export type StoryDraw = DrawArgs<Record<string, never>, StoryData>;
export const yearDate = (y: number) => Date.UTC(y, 0, 1);
export function fractionalYear(ms: number): number {
 const y = new Date(ms).getUTCFullYear();
 return y + (ms-yearDate(y))/(yearDate(y+1)-yearDate(y));
}
export function sample(years:number[], values:number[], year:number):number {
 if (years.length !== values.length || years.length === 0) throw new Error('Invalid series length');
 if(year<=years[0]!) return values[0]!;
 if(year>=years.at(-1)!) return values.at(-1)!;
 let i=1;while(years[i]!<year)i++;
 const a=values[i-1]!,b=values[i]!;
 return a+(b-a)*(year-years[i-1]!)/(years[i]!-years[i-1]!);
}
export function snapshotIndex(years:number[], year:number):number {
 let i=0;while(i<years.length-1&&years[i+1]!<=year+1e-7)i++;return i;
}
export function specFor(story:Story,w=1200,h=700):VideoSpec {
 return defineVideo({id:story.id,title:story.title,design:{w,h,fps:30},durationSec:story.duration,template:story.id,dataset:story.id,theme:story.id==='electricity'?inkSlate:paperSlate,pacing:{introSec:2,outroSec:3},templateOptions:{},editorial:{hook:{text:story.hook,inSec:0,holdSec:2},highlight:{at:String(story.highlight),label:story.highlightLabel,holdSec:2.8},closer:{text:story.closer},sources:story.data.source.map((_,i)=>'source-'+i)},interactive:{autoplayInView:false,loop:false,seriesToggles:false,hoverInspect:false,chapters:'dwells'}});
}
export function engineFor(story:Story,env:HostEnv,w=1200,h=700):Engine {
 const template:Template<Record<string,never>,StoryData,StoryData>={name:story.id,optionsSchema:z.object({}),bind:d=>d,timeline:(data,_,spec)=>({domainFromMs:yearDate(data.years[0]!),domainToMs:yearDate(data.years.at(-1)!),dwells:[{id:'highlight',atMs:yearDate(story.highlight),seconds:spec.editorial.highlight.holdSec,label:story.highlightLabel}]}),series:()=>[],draw:story.draw,inspect:()=>null,readoutAt:({state})=>({dateLabel:String(Math.floor(fractionalYear(state.dateMs)+1e-7)),eraLabel:null,rows:[]}),chapters:(_,__,t)=>story.chapters.map(c=>({id:String(c.year),label:c.label,frame:t.frameOfDate(yearDate(c.year)),kind:'dwell'}))};
 return createEngine({spec:specFor(story,w,h),dataset:story.data,template,env});
}
export function validateData(story:Story):void {
 const d=story.data;
 if(d.years.length<2||!d.years.every((y,i)=>Number.isInteger(y)&&(i===0||y>d.years[i-1]!)))throw new Error(story.id+': invalid years');
 if(d.source.length===0||d.source.some(s=>!s.url.startsWith('https://')))throw new Error(story.id+': missing source');
 const good=(a:number[])=>a.length===d.years.length&&a.every(v=>Number.isFinite(v)&&v>=0);
 if('ages' in d){if(d.male.length!==d.years.length||d.female.length!==d.years.length||[...d.male,...d.female].some(a=>a.length!==d.ages.length||a.some(v=>!Number.isFinite(v)||v<0)))throw new Error('Invalid pyramid data');}
 else if('series' in d){if(d.values.length!==d.years.length||d.values.some(a=>a.length!==d.series.length||a.some(v=>!Number.isFinite(v)||v<0)||a.reduce((s,v)=>s+v,0)<=0))throw new Error('Invalid energy data');}
 else if(d.countries.some(c=>!good(c.gdp)||!good(c.life)||!good(c.population)||c.gdp.some(v=>v<=0)))throw new Error('Invalid bubble data');
 if(story.highlight<d.years[0]!||story.highlight>d.years.at(-1)!)throw new Error('Highlight outside dataset');
}
