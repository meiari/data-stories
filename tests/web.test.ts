// Browser-independent DOM integration checks. These do not replace real browser QA.
// @vitest-environment jsdom
import {beforeAll,afterAll,it,expect,vi} from 'vitest';
import {createCanvas,type Canvas} from '@napi-rs/canvas';
interface AppHook{select(id:string):void;seek(frame:number):void;state():{id:string;frame:number;playing:boolean;year:number;totalFrames:number};play():void}
let hook:AppHook;const canvases=new WeakMap<HTMLCanvasElement,Canvas>();
beforeAll(async()=>{
 document.body.innerHTML='<div id="app"></div>';
 Object.defineProperty(document,'fonts',{value:{ready:Promise.resolve()}});
 Object.defineProperty(window,'matchMedia',{value:()=>({matches:false})});
 Object.defineProperty(window,'innerWidth',{value:1440,writable:true});
 HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement){let c=canvases.get(this);if(!c||c.width!==this.width||c.height!==this.height){c=createCanvas(this.width||300,this.height||150);canvases.set(this,c);}return c.getContext('2d');} as unknown as typeof HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.toDataURL=function(){return canvases.get(this)!.toDataURL('image/png');};
 await import('../src/web/main.ts');hook=(window as unknown as {dataStories:AppHook}).dataStories;
});
afterAll(()=>vi.restoreAllMocks());
it('initializes with accessible navigation and paused playback',()=>{expect(hook.state().id).toBe('population');expect(hook.state().playing).toBe(false);expect(document.querySelectorAll('[role=tab]')).toHaveLength(3);expect(document.querySelector('canvas')!.getAttribute('aria-label')).toContain('1960');});
it('switches all stories repeatedly, resets the playhead, updates sources',()=>{for(const id of ['electricity','prosperity','population','electricity']){(document.querySelector(`[data-story=${id}]`) as HTMLButtonElement).click();expect(hook.state().id).toBe(id);expect(hook.state().frame).toBe(0);expect(document.body.className).toBe('story-'+id);expect(document.querySelectorAll('.source-links a').length).toBeGreaterThan(0);}});
it('scrubs backward, jumps chapters and shows actual observed values',()=>{hook.select('population');hook.seek(1199);expect(hook.state().year).toBe(2023);expect(document.querySelector('.table-title')!.textContent).toContain('2023');const slider=document.querySelector('.scrubber') as HTMLInputElement;slider.value='0';slider.dispatchEvent(new Event('input'));expect(hook.state().year).toBe(1960);(document.querySelector('[data-year="1997"]') as HTMLButtonElement).click();expect(hook.state().year).toBe(1997);expect(hook.state().playing).toBe(false);});
it('play/pause and replay respond without duplicate loops',()=>{(document.querySelector('.play') as HTMLButtonElement).click();expect(hook.state().playing).toBe(true);(document.querySelector('.play') as HTMLButtonElement).click();expect(hook.state().playing).toBe(false);(document.querySelector('.replay') as HTMLButtonElement).click();expect(hook.state().frame).toBe(0);expect(hook.state().playing).toBe(true);hook.seek(0);});
it('resizes to phone layout and keeps the same frame',()=>{hook.select('prosperity');hook.seek(500);Object.assign(window,{innerWidth:390});window.dispatchEvent(new Event('resize'));expect((document.querySelector('canvas') as HTMLCanvasElement).width).toBe(1400);expect(hook.state().frame).toBe(500);expect(document.querySelectorAll('.readout tbody tr')).toHaveLength(12);});
