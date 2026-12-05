import {createCanvas,GlobalFonts} from '@napi-rs/canvas';
import {writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {stories} from '../stories/catalog.ts';
import {engineFor,validateData} from '../stories/model.ts';
import type {HostEnv} from '../core/engine.ts';
for(const role of ['sans','serif'])GlobalFonts.registerFromPath(fileURLToPath(new URL(`../../assets/fonts/story-${role}.otf`,import.meta.url)),'Story '+role[0]!.toUpperCase()+role.slice(1));
const env:HostEnv={mode:'export',motion:'full',fontAlias:()=> 'Story Sans',logicalScale:1,makeLayerSurface:(w,h)=>{const canvas=createCanvas(w,h);return {width:w,height:h,drawable:canvas as unknown as CanvasImageSource,getContext:()=>canvas.getContext('2d') as unknown as CanvasRenderingContext2D};}};
const [command='validate',id='population',output,frameArg]=process.argv.slice(2);
if(command==='validate'){for(const s of stories){validateData(s);const e=engineFor(s,env);if(e.totalFrames!==s.duration*30)throw Error('Bad duration');console.log(`PASS ${s.id}: ${s.data.years[0]}–${s.data.years.at(-1)} / ${e.totalFrames} frames`);}}
else if(command==='catalog')console.log(stories.map(s=>`${s.id}\t${s.title}\t${s.duration}s`).join('\n'));
else if(command==='frame'||command==='video'||command==='sheet'){
 const story=stories.find(s=>s.id===id);if(!story)throw Error('Unknown story '+id);validateData(story);
 const mobile=process.argv.includes('--mobile'),w=mobile?700:1200,h=mobile?990:700;const engine=engineFor(story,env,w,h);const canvas=createCanvas(w,h);const ctx=canvas.getContext('2d') as unknown as CanvasRenderingContext2D;mkdirSync('artifacts',{recursive:true});
 if(command==='frame'){const frame=frameArg?Number(frameArg):engine.totalFrames-1;engine.renderFrame(ctx,frame);const path=output??`artifacts/${id}${mobile?'-mobile':''}.png`;writeFileSync(path,canvas.toBuffer('image/png'));console.log(path);}
 else if(command==='sheet'){const sheet=createCanvas(w*3,h),c=sheet.getContext('2d');for(let i=0;i<3;i++){engine.renderFrame(ctx,Math.round((engine.totalFrames-1)*i/2));c.drawImage(canvas,i*w,0);}const path=output??`artifacts/${id}-sheet.png`;writeFileSync(path,sheet.toBuffer('image/png'));console.log(path);}
 else{const path=output??`artifacts/${id}.mp4`;const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${w}x${h}`,'-r','30','-i','-','-an','-c:v','libx264','-preset','fast','-threads','2','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',path],{stdio:['pipe','inherit','inherit']});const done=once(ff,'close');for(let i=0;i<engine.totalFrames;i++){engine.renderFrame(ctx,i);const bytes=Buffer.from(canvas.data());if(!ff.stdin.write(bytes))await once(ff.stdin,'drain');}ff.stdin.end();const [code]=await done;if(code!==0)throw Error('ffmpeg exited '+code);console.log(path);}
}else throw Error('Expected validate | catalog | frame | sheet | video');
