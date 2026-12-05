import type {StoryDraw,PyramidData,EnergyData,BubbleData} from '../stories/model.ts';
import {fractionalYear,sample,snapshotIndex} from '../stories/model.ts';

let minimumTextSize=11;
function text(c:CanvasRenderingContext2D,s:string,x:number,y:number,size:number,color:string,weight=400,align:CanvasTextAlign='left',serif=false){size=Math.max(size,minimumTextSize);c.font=`${weight} ${size}px ${serif?'"Story Serif", Georgia, "Noto Serif CJK JP", serif':'"Story Sans", "Noto Sans CJK JP", "Hiragino Kaku Gothic ProN", sans-serif'}`;c.fillStyle=color;c.textAlign=align;c.textBaseline='alphabetic';c.fillText(s,x,y);}
function line(c:CanvasRenderingContext2D,x1:number,y1:number,x2:number,y2:number,color:string,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();}
function capsule(c:CanvasRenderingContext2D,s:string,x:number,y:number,color:string,bg:string){c.font='500 13px sans-serif';const w=c.measureText(s).width+24;c.fillStyle=bg;c.beginPath();c.roundRect(x,y,w,28,14);c.fill();text(c,s,x+12,y+19,13,color,500);}
function footer(a:StoryDraw,color:string){const{ctx:c,w,h,data,state,spec}=a;line(c,44,h-57,w-44,h-57,color+'40');text(c,`${data.years[0]}—${data.years.at(-1)}  /  ${data.source[0]!.name}`,44,h-30,w<800?13:12,color);if(w>=800)text(c,'DATA STORIES  /  '+String(spec.design.fps)+' FPS',w-44,h-30,11,color,400,'right');}
function editorial(a:StoryDraw,color:string){const {ctx:c,w,state,spec}=a;let label=state.dwell?.label??(state.phase==='intro'?spec.editorial.hook.text:state.phase==='outro'?spec.editorial.closer.text:'');if(!label)return;c.font='400 '+(w<800?20:14)+'px Story Sans';let size=w<800?20:14;if(c.measureText(label).width>w-88&&w<800){const mid=Math.ceil(label.length/2);text(c,label.slice(0,mid),44,165,size,color);text(c,label.slice(mid),44,191,size,color);}else text(c,label,44,165,size,color);}
function yearLabel(a:StoryDraw,color:string,serif=false){const y=Math.floor(fractionalYear(a.state.dateMs)+1e-7);text(a.ctx,String(y),a.w-44,115,a.w<800?66:84,color,400,'right',serif);text(a.ctx,'年',a.w-45,141,13,color,400,'right');}
function rowSample(years:number[],rows:number[][],year:number):number[]{return rows[0]!.map((_,j)=>sample(years,rows.map(r=>r[j]!),year));}
export const ENERGY_COLORS=['#6f83a5','#ac7b66','#aebad0','#b5a0ff','#58bdd0','#cdf987','#ffd96b','#ed91b2'];
export const COUNTRY_COLORS=['#335cfa','#d6754d','#53a288','#945ab5','#d04778','#cf9f32','#13889c','#706f94','#547745','#b26c33','#39778d','#cc6885'];

export function drawPopulation(a:StoryDraw){
 const {ctx:c,w,h,state}=a;const d=a.data as PyramidData;const mobile=w<800;minimumTextSize=mobile?20:11;const year=fractionalYear(state.dateMs);const m=rowSample(d.years,d.male,year),f=rowSample(d.years,d.female,year);const unitScale=d.unit==='thousands'?1000:1;
 c.fillStyle='#f4f0e6';c.fillRect(0,0,w,h);c.fillStyle='#e4ded0';c.fillRect(0,0,10,h);
 text(c,'01  /  DEMOGRAPHIC ATLAS',44,39,12,'#7d7568',600);
 text(c,'人口の、かたち。',44,92,mobile?34:44,'#292b29',500,'left',true);
 text(c,'日本の年齢構成をたどる',44,125,15,'#7d7568');yearLabel(a,'#ca503e',true);editorial(a,'#a65a4d');
 const plotX=mobile?58:355,plotR=w-60,center=(plotX+plotR)/2,half=(plotR-plotX)/2-34;
 const top=mobile?260:208,bottom=mobile?h-290:h-135;const rh=(bottom-top)/d.ages.length;
 const max=Math.max(...d.male.flat(),...d.female.flat())*1.09;
 const blue='#54756d',red='#ce6a54';
 text(c,'男性',center-half/2-23,top-26,13,blue,600,'center');text(c,'女性',center+half/2+23,top-26,13,red,600,'center');text(c,'歳',center,top-26,11,'#8f8474',500,'center');
 for(let k=0;k<=3;k++){let v=max*k/3;let dx=half*k/3;line(c,center-34-dx,top-10,center-34-dx,bottom+8,'#dcd5c6');line(c,center+34+dx,top-10,center+34+dx,bottom+8,'#dcd5c6');if(k>0){const lab=(v*unitScale/1e6).toFixed(1);text(c,lab,center-34-dx,bottom+29,11,'#8f8474',400,'center');text(c,lab,center+34+dx,bottom+29,11,'#8f8474',400,'center');}}
 for(let j=0;j<d.ages.length;j++){const y=bottom-(j+1)*rh;const high=Number.parseInt(d.ages[j]!)>=65;c.fillStyle=high?'#294e49':blue;c.fillRect(center-34-half*m[j]!/max,y,half*m[j]!/max,rh-3);c.fillStyle=high?'#b44337':red;c.fillRect(center+34,y,half*f[j]!/max,rh-3);text(c,d.ages[j]!.replace(' years',''),center,y+rh*.69,Math.min(12,rh*.56),'#7d7568',500,'center');}
 text(c,'各性・各年齢階級の人口（百万人）',center,bottom+52,12,'#7d7568',400,'center');
 // Numerical readout uses the latest available observation, never interpolated counts.
 const idx=snapshotIndex(d.years,year);const obs=d.male[idx]!.map((v,j)=>v+d.female[idx]![j]!);const total=obs.reduce((s,v)=>s+v,0);const old=obs.reduce((s,v,j)=>s+(Number.parseInt(d.ages[j]!)>=65?v:0),0);const younger=obs.reduce((s,v,j)=>s+(Number.parseInt(d.ages[j]!)<15?v:0),0);
 const sx=44,sy=mobile?h-194:228;
 text(c,'65歳以上',sx,sy,13,'#7d7568',500);text(c,(old/total*100).toFixed(1),sx,sy+60,mobile?44:56,'#b44337',400,'left',true);text(c,'%',sx+mobileOffset(mobile,100,124),sy+60,19,'#b44337');
 const sx2=mobile?w/2:44,sy2=mobile?sy:sy+138;text(c,'15歳未満',sx2,sy2,13,'#7d7568',500);text(c,(younger/total*100).toFixed(1)+'%',sx2,sy2+44,mobile?32:35,'#54756d',400,'left',true);
 if(!mobile){line(c,44,462,285,462,'#d5cdbc');text(c,`${d.years[idx]}年の公表値`,44,493,12,'#7d7568');text(c,'山は、時間とともに',44,538,17,'#48483f',500);text(c,'年齢の階段を上がる。',44,566,17,'#48483f',500);}
 else text(c,`${d.years[idx]}年の公表値 / 棒の間は補間`,44,h-96,12,'#7d7568');
 if(!mobile)text(c,'80+は上限のない階級 / 年齢別人口は推計値',center,h-70,12,'#7d7568',400,'center');
 footer(a,'#7d7568');
}
function mobileOffset(mobile:boolean,a:number,b:number){return mobile?a:b;}

export function drawElectricity(a:StoryDraw){
 const {ctx:c,w,h,state}=a;const d=a.data as EnergyData;const mobile=w<800;minimumTextSize=mobile?20:11;const year=fractionalYear(state.dateMs);const ys=d.years;const idx=snapshotIndex(ys,year);const vals=rowSample(ys,d.values,year);const total=vals.reduce((s,v)=>s+v,0);const obs=d.values[idx]!;const obsTotal=obs.reduce((s,v)=>s+v,0);
 c.fillStyle='#0b1926';c.fillRect(0,0,w,h);const glow=c.createRadialGradient(w*.8,h*.35,0,w*.8,h*.35,w*.7);glow.addColorStop(0,'#153445');glow.addColorStop(1,'#0b1926');c.fillStyle=glow;c.fillRect(0,0,w,h);
 text(c,'02  /  POWER TRANSITION',44,39,12,'#92a8b7',600);
 text(c,mobile?'電気のつくり方。':'電気のつくり方が、変わる。',44,91,mobile?33:40,'#f1f6f4',600);text(c,'日本の発電量と、電源の入れ替わり',44,125,14,'#9ab0bf');yearLabel(a,'#cdf987');editorial(a,'#c1d89d');
 const left=mobile?65:80,right=w-62,top=mobile?260:224,bottom=mobile?h-330:h-215;const pw=right-left,ph=bottom-top;const yMax=Math.ceil(Math.max(...d.values.map(r=>r.reduce((s,v)=>s+v,0)))/200)*200;
 text(c,'発電量 / TWh',left,top-27,12,'#9ab0bf');
 for(let n=0;n<=4;n++){const v=yMax*n/4,y=bottom-ph*n/4;line(c,left,y,right,y,'#ffffff13');text(c,v.toLocaleString(),left-12,y+4,12,'#88a0b1',400,'right');}
 const x=(yr:number)=>left+(yr-ys[0]!)/(ys.at(-1)!-ys[0]!)*pw;const y=(v:number)=>bottom-v/yMax*ph;
 const points=ys.filter(y=>y<year);points.push(Math.min(year,ys.at(-1)!));
 d.series.forEach((s,j)=>{c.beginPath();points.forEach((yr,k)=>{const row=rowSample(ys,d.values,yr),sum=row.slice(0,j+1).reduce((s,v)=>s+v,0);if(k===0)c.moveTo(x(yr),y(sum));else c.lineTo(x(yr),y(sum));});[...points].reverse().forEach(yr=>{const row=rowSample(ys,d.values,yr),sum=row.slice(0,j).reduce((s,v)=>s+v,0);c.lineTo(x(yr),y(sum));});c.closePath();c.fillStyle=s.color??ENERGY_COLORS[j%ENERGY_COLORS.length]!;c.globalAlpha=.88;c.fill();c.globalAlpha=1;});
 const nowX=x(Math.min(year,ys.at(-1)!));line(c,nowX,top-3,nowX,bottom,'#f6ffd9',1.5);c.fillStyle='#cdf987';c.beginPath();c.arc(nowX,y(total),4,0,Math.PI*2);c.fill();
 for(let yr=Math.ceil(ys[0]!/5)*5;yr<=ys.at(-1)!;yr+=5){text(c,String(yr),x(yr),bottom+26,12,'#829aa9',400,'center');}
 if(2011>=ys[0]!&&2011<=ys.at(-1)!){c.setLineDash([4,5]);line(c,x(2011),top,x(2011),bottom,'#ffffff35');c.setLineDash([]);text(c,'2011',x(2011),top-10,11,'#aac0cc',400,'center');}
 const cols=mobile?4:d.series.length;const gap=(w-88)/cols;const legendY=bottom+61;
 d.series.forEach((s,j)=>{const col=j%cols,row=Math.floor(j/cols),xx=44+col*gap,yy=legendY+row*65;c.fillStyle=s.color??ENERGY_COLORS[j%ENERGY_COLORS.length]!;c.fillRect(xx,yy-9,5,33);text(c,s.label,xx+13,yy,12,'#a5bdca');text(c,(obs[j]!/obsTotal*100).toFixed(1)+'%',xx+13,yy+23,18,'#f0f5ed',500);});
 text(c,`${ys[idx]}年の電源構成比 / 年次実績`,44,mobile?h-104:h-93,12,'#9ab0bf');
 footer(a,'#9ab0bf');
}

export function drawProsperity(a:StoryDraw){
 const {ctx:c,w,h,state}=a;const d=a.data as BubbleData;const mobile=w<800;minimumTextSize=mobile?20:11;const year=fractionalYear(state.dateMs),idx=snapshotIndex(d.years,year);
 c.fillStyle='#eeedf7';c.fillRect(0,0,w,h);const glow=c.createRadialGradient(w*.72,h*.5,0,w*.72,h*.5,w*.6);glow.addColorStop(0,'#f8f8fc');glow.addColorStop(1,'#eeedf7');c.fillStyle=glow;c.fillRect(0,0,w,h);
 text(c,'03  /  A WORLD IN MOTION',44,39,12,'#7a7790',600);text(c,'豊かさと、長い人生。',44,92,mobile?33:44,'#36324b',500,'left',true);text(c,'国ごとに違う、30年あまりの軌跡',44,126,14,'#7a7790');yearLabel(a,'#7260a1',true);editorial(a,'#7260a1');
 const left=mobile?78:95,right=w-(mobile?40:105),top=mobile?265:218,bottom=mobile?h-298:h-225,pw=right-left,ph=bottom-top;
 const gMin=500,gMax=150000,lMin=40,lMax=90;const x=(g:number)=>left+Math.log(g/gMin)/Math.log(gMax/gMin)*pw;const y=(l:number)=>bottom-(l-lMin)/(lMax-lMin)*ph;const rr=(p:number)=>Math.sqrt(p/1e9)*(mobile?42:54);
 text(c,'平均寿命 / 歳',left,top-31,12,'#7a7790');
 for(let life=40;life<=90;life+=10){line(c,left,y(life),right,y(life),'#cfcbdc');text(c,String(life),left-15,y(life)+4,12,'#8c879d',400,'right');}
 for(const g of [1000,5000,10000,50000,100000]){line(c,x(g),top,x(g),bottom,'#ddd9e5');text(c,g>=1000?g/1000+'k':String(g),x(g),bottom+25,11,'#8c879d',400,'center');}
 text(c,'1人あたりGDP / 2021年PPP国際ドル（対数軸）',right,bottom+49,mobile?11:12,'#7a7790',400,'right');
 const ordered=d.countries.map((v,i)=>({v,i})).sort((a,b)=>sample(d.years,b.v.population,year)-sample(d.years,a.v.population,year));
 for(const{v:co,i}of ordered){const col=COUNTRY_COLORS[i%COUNTRY_COLORS.length]!;const xx=x(sample(d.years,co.gdp,year)),yy=y(sample(d.years,co.life,year)),r=rr(sample(d.years,co.population,year));
 c.beginPath();d.years.forEach((yr,k)=>{if(yr>year)return;const px=x(co.gdp[k]!),py=y(co.life[k]!);if(k===0)c.moveTo(px,py);else c.lineTo(px,py);});c.lineTo(xx,yy);c.strokeStyle=col+'55';c.lineWidth=2;c.stroke();
 c.fillStyle=col+'3a';c.strokeStyle=col;c.lineWidth=1.8;c.beginPath();c.arc(xx,yy,r,0,Math.PI*2);c.fill();c.stroke();
 if(['JPN','CHN','IND','USA','NGA'].includes(co.id)){text(c,co.name,xx,yy-r-9,mobile?13:14,col,600,'center');}
 }
 const legendY=bottom+81;const cols=mobile?3:6;const gap=(w-88)/cols;
 d.countries.forEach((co,i)=>{const xx=44+(i%cols)*gap,yy=legendY+Math.floor(i/cols)*26;c.fillStyle=COUNTRY_COLORS[i%COUNTRY_COLORS.length]!;c.beginPath();c.arc(xx+4,yy-4,4,0,Math.PI*2);c.fill();text(c,co.name,xx+15,yy,12,'#6a647f');});
 text(c,`円の面積＝人口 / 軌跡＝過去の年次値 / 再生中の位置は補間`,44,h-88,mobile?11:12,'#7a7790');
 footer(a,'#7a7790');
}
