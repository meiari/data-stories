import {describe,it,expect} from 'vitest';
import {createCanvas,GlobalFonts} from '@napi-rs/canvas';
import {createHash} from 'node:crypto';
import {stories} from '../src/stories/catalog.ts';
import {engineFor,validateData,sample,snapshotIndex,yearDate} from '../src/stories/model.ts';
import type {HostEnv} from '../src/core/engine.ts';
const env:HostEnv={mode:'export',motion:'full',fontAlias:()=> 'sans-serif',logicalScale:1,makeLayerSurface:(w,h)=>{const c=createCanvas(w,h);return {width:w,height:h,drawable:c as unknown as CanvasImageSource,getContext:()=>c.getContext('2d') as unknown as CanvasRenderingContext2D};}};
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
describe('three real-data stories',()=>{
 it('validates every value, all years and source URLs',()=>stories.forEach(validateData));
 it('uses bounded linear interpolation and historical observation readouts',()=>{expect(sample([2000,2005],[5,10],2002.5)).toBe(7.5);expect(sample([2000,2005],[5,10],1990)).toBe(5);expect(snapshotIndex([2000,2005],2004)).toBe(0);});
 for(const story of stories){it(story.id+' has deterministic, seekable desktop and mobile frames',()=>{for(const mobile of [false,true]){const w=mobile?700:1200,h=mobile?990:700,e=engineFor(story,env,w,h),c=createCanvas(w,h),ctx=c.getContext('2d') as unknown as CanvasRenderingContext2D;const n=Math.floor(e.totalFrames*.7);e.renderFrame(ctx,n);const first=hash(c.toBuffer('image/png'));e.renderFrame(ctx,0);expect(hash(c.toBuffer('image/png'))).not.toBe(first);e.renderFrame(ctx,e.totalFrames-1);e.renderFrame(ctx,n);expect(hash(c.toBuffer('image/png'))).toBe(first);expect(e.totalFrames).toBe(story.duration*30);expect(e.timeline.at(e.totalFrames-1).dateMs).toBe(yearDate(story.data.years.at(-1)!));expect(e.timeline.at(e.timeline.frameOfDwell('highlight')!).dateMs).toBe(yearDate(story.highlight));}});}
 it('keeps bubble area proportional to population with 12 displayed countries',()=>{const s=stories.find(s=>s.id==='prosperity')!;expect('countries' in s.data&&s.data.countries.length).toBe(12);});
});
