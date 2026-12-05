import pyramid from '../../datasets/three-stories/pyramid.json';
import energy from '../../datasets/three-stories/energy.json';
import bubbles from '../../datasets/three-stories/bubbles.json';
import { drawPopulation,drawElectricity,drawProsperity } from '../templates/story-draw.ts';
import type {Story,PyramidData,EnergyData,BubbleData} from './model.ts';
const p:PyramidData={...pyramid,source:[{name:'World Bank / UN',url:pyramid.sourceUrl,license:pyramid.license}],note:pyramid.notes.join(' ')+' CC BY 4.0。'};
const e:EnergyData={...energy,series:energy.series.map(s=>({...s,label:s.id==='bioenergy'?'バイオ':s.label})),source:[{name:'Ember',url:energy.sourceUrl,license:energy.license},{name:'集計方法',url:energy.methodologyUrl,license:energy.license}],note:energy.notes.join(' ')+' CC BY 4.0。'};
const selected=['JPN','CHN','IND','USA','BRA','DEU','IDN','VNM','NGA','ETH','ZAF','GBR'];
const b:BubbleData={...bubbles,unit:'PPP2021',countries:selected.map(id=>bubbles.countries.find(c=>c.id===id)!),source:[{name:'World Bank / WDI',url:bubbles.sourceUrl,license:bubbles.license},{name:'GDP（PPP）',url:bubbles.indicatorUrls.gdp,license:bubbles.license},{name:'平均寿命',url:bubbles.indicatorUrls.life,license:bubbles.license},{name:'人口',url:bubbles.indicatorUrls.population,license:bubbles.license}],note:bubbles.notes.filter(n=>!n.includes('20か国')).join(' ')+' 元データ20か国のうち12か国を表示。CC BY 4.0。'};
export const stories:Story[]=[
 {id:'population',number:'01',title:'人口のかたち',subtitle:'日本の人口ピラミッド',eyebrow:'DEMOGRAPHIC ATLAS',description:'ひとつの世代が、年齢の階段を上がっていく。色の濃い部分は65歳以上。',duration:40,highlight:1997,highlightLabel:'1997年、この推計系列で65歳以上が15歳未満を上回る',hook:'三角形だった人口は、どんなかたちになった？',closer:'65歳以上は5.7%から29.6%へ。日本の人口構成は、大きく変わった。',data:p,draw:drawPopulation,chapters:[{year:1960,label:'始まり'},{year:1980,label:'世代の山'},{year:1997,label:'交差'},{year:2023,label:'現在地'}]},
 {id:'electricity',number:'02',title:'電気のつくり方',subtitle:'日本の電源構成',eyebrow:'POWER TRANSITION',description:'帯の厚さは発電量。原子力の縮小と、太陽光の拡大をたどる。',duration:34,highlight:2014,highlightLabel:'2014年、原子力の年間発電量は0 TWhに',hook:'毎日の電気。そのつくり方は、同じままではない。',closer:'太陽光は2010年の0.34%から2025年の9.81%へ。電源構成は、いまも変化している。',data:e,draw:drawElectricity,chapters:[{year:2000,label:'始まり'},{year:2011,label:'転機'},{year:2014,label:'原子力ゼロ'},{year:2025,label:'最新収録'}]},
 {id:'prosperity',number:'03',title:'豊かさと寿命',subtitle:'12か国のGDPと平均寿命',eyebrow:'A WORLD IN MOTION',description:'右へ進むほど1人あたりGDPが高く、上へ進むほど平均寿命が長い。円の面積は人口。',duration:36,highlight:2020,highlightLabel:'2020年、コロナ禍に入った世界。軌跡の変化を比べる',hook:'豊かになると、人は長く生きられる？ 12か国の軌跡を見てみよう。',closer:'多くの国が右上へ。でも道のりは同じではない。国平均の背後にある違いにも目を向けよう。',data:b,draw:drawProsperity,chapters:[{year:1990,label:'始まり'},{year:2005,label:'変化'},{year:2020,label:'コロナ禍'},{year:2023,label:'最新収録'}]},
];
