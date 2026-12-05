from pathlib import Path
import json,csv,hashlib
R=Path(__file__).resolve().parent;O=R/'originals'
def load(n):return json.loads((O/n).read_text())
def write(n,obj):
 (R/n).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
 print(n,(R/n).stat().st_size,flush=True)
base={'retrieved':'2026-10-04','license':'CC BY 4.0','licenseUrl':'https://creativecommons.org/licenses/by/4.0/','animationNote':'アニメーションの年の間は表示上の補間です。追加の観測値ではありません。'}
# The array orientation is [year index][age index].
ages=[f'{a:02d}{a+4:02d}' for a in range(0,80,5)]+['80UP'];years=list(range(1960,2024))
w=load('wb_pyramid.json');ix={(int(r['date']),r['indicator']['id']):r['value'] for r in w[1]}
t=load('wb_pyramid_total.json');tx={(int(r['date']),r['indicator']['id']):r['value'] for r in t[1]}
pyramid={**base,'id':'pyramid','title':'日本の人口ピラミッド','years':years,'ages':[f'{a}–{a+4}' for a in range(0,80,5)]+['80+'],'ageLowerBounds':list(range(0,81,5)),'unit':'persons','unitJa':'人','source':'World Bank, Health Nutrition and Population Statistics; UN World Population Prospects','sourceUrl':'https://databank.worldbank.org/source/health-nutrition-and-population-statistics','sourceUpdated':w[0]['lastupdated'],'sourceCatalogUrl':'https://datacatalog.worldbank.org/search/dataset/0037652/health-nutrition-and-population-statistics','notes':['日本・男女別、0–4歳から75–79歳までの5歳階級と80歳以上。80+だけは上限のない階級です。','国連の年齢・性別分布と総人口に基づく世界銀行の推計値です。日本の国勢調査の直接集計とは異なります。','1960–2023年の過去推計のみを収録し、将来シナリオは含みません。','人数の丸めにより階級の合計と公表総人口は最大4人ずれます。信頼区間は取得したAPIにはありません。'],'total':[tx[y,'SP.POP.TOTL'] for y in years]}
for sex,k in [('MA','male'),('FE','female')]:pyramid[k]=[[ix[y,f'SP.POP.{a}.{sex}'] for a in ages] for y in years]
pyramid['under15Share']=[sum(pyramid['male'][i][:3]+pyramid['female'][i][:3])/pyramid['total'][i]*100 for i in range(len(years))]
pyramid['over65Share']=[sum(pyramid['male'][i][13:]+pyramid['female'][i][13:])/pyramid['total'][i]*100 for i in range(len(years))]
assert all(v is not None for k in ['male','female'] for row in pyramid[k] for v in row)
pyrerr=max(abs(sum(pyramid['male'][i]+pyramid['female'][i])-pyramid['total'][i]) for i in range(len(years)));assert pyrerr<=4
write('pyramid.json',pyramid)
# Electricity columns are disjoint reported source categories only; no Demand or Net imports.
rows=list(csv.DictReader((O/'ember_japan.csv').open()));years=list(range(2000,2026))
lookup={(int(r['Year']),r['Electricity source']):r for r in rows}
series=[('coal','石炭','Coal'),('gas','ガス','Gas'),('other_fossil','その他化石','Other fossil'),('nuclear','原子力','Nuclear'),('hydro','水力','Hydro'),('bioenergy','バイオエネルギー','Bioenergy'),('wind','風力','Wind'),('solar','太陽光','Solar')]
energy={**base,'id':'energy','title':'日本の電源構成','years':years,'series':[{'id':i,'label':ja,'sourceLabel':s} for i,ja,s in series],'values':[[float(lookup[y,s]['Generation (TWh)']) for _,_,s in series] for y in years],'total':[float(lookup[y,'Total generation']['Generation (TWh)']) for y in years],'unit':'TWh','unitJa':'TWh（1兆Wh）','source':'Ember, Yearly Electricity Data','sourceUrl':'https://ember-energy.org/data/yearly-electricity-data/','downloadUrl':'https://files.ember-energy.org/public-downloads/generation/outputs/release_generation_yearly_global.csv','methodologyUrl':'https://files.ember-energy.org/public-downloads/ember_electricity_data_methodology.pdf','notes':['暦年の発電量。消費量・設備容量ではありません。構成比は各年の発電量合計を分母とします。','日本の年次データは主にEnergy Instituteを原資料としてEmberが統合。直近年には月次データなどに基づく推計を含み、改訂される場合があります。','公表CSVに個別年の推計フラグや信頼区間はありません。2025年も確定値とは断定していません。','取得した日本のCSVの8電源をそのまま使用。Other renewablesの独立行はなく、地熱などの発電がゼロであるという意味ではありません。','原表のTotal generation・Clean・Fossil・Renewables等を重複加算していません。']}
err=max(abs(sum(v)-t) for v,t in zip(energy['values'],energy['total']));assert err<=.041
energy['shares']=[[v/sum(row)*100 for v in row] for row in energy['values']]
write('energy.json',energy)
# International comparison. Region grouping is an editorial broad geographical grouping,
# while worldBankRegion retains the source's current region name.
w=load('wb_bubbles.json');years=list(range(1990,2024));ix={(r['countryiso3code'],int(r['date']),r['indicator']['id']):r['value'] for r in w[1]};cm={r['id']:r for r in load('wb_countries.json')[1]}
countries=[('JPN','日本','アジア'),('CHN','中国','アジア'),('IND','インド','アジア'),('KOR','韓国','アジア'),('IDN','インドネシア','アジア'),('VNM','ベトナム','アジア'),('BGD','バングラデシュ','アジア'),('USA','米国','南北アメリカ'),('MEX','メキシコ','南北アメリカ'),('BRA','ブラジル','南北アメリカ'),('GBR','英国','ヨーロッパ'),('DEU','ドイツ','ヨーロッパ'),('FRA','フランス','ヨーロッパ'),('RUS','ロシア','欧州・中央アジア'),('TUR','トルコ','欧州・中央アジア'),('ZAF','南アフリカ','アフリカ'),('NGA','ナイジェリア','アフリカ'),('ETH','エチオピア','アフリカ'),('EGY','エジプト','アフリカ'),('AUS','オーストラリア','オセアニア')]
bubbles={**base,'id':'bubbles','title':'豊かさと寿命の軌跡','years':years,'countries':[],'units':{'gdp':'constant 2021 international dollars (PPP) per person','life':'years at birth','population':'persons'},'source':'World Bank, World Development Indicators','sourceUrl':'https://databank.worldbank.org/source/world-development-indicators','sourceUpdated':w[0]['lastupdated'],'indicatorUrls':{'gdp':'https://data.worldbank.org/indicator/NY.GDP.PCAP.PP.KD','life':'https://data.worldbank.org/indicator/SP.DYN.LE00.IN','population':'https://data.worldbank.org/indicator/SP.POP.TOTL'},'notes':['比較用に選んだ20か国であり、世界全体や全国家を代表する標本ではありません。','横軸は1人当たりGDP（購買力平価・2021年基準の国際ドル）。家計の所得・賃金ではありません。横軸を対数にすると同じ距離が同じ倍率を表します。','縦軸は出生時平均余命。円の面積を人口に比例させます。','1990–2023年の共通する全データがある期間を使用。将来シナリオは含みませんが、統計的推計を含みます。','相関から因果関係は読み取れません。国平均では国内格差は見えません。','欠損値は0に置き換えていません。本データ選択の範囲には欠損値がありません。APIに信頼区間はありません。']}
for code,name,region in countries:
 c={'id':code,'name':name,'nameEn':cm[code]['name'],'region':region,'worldBankRegion':cm[code]['region']['value']}
 for key,indicator in [('gdp','NY.GDP.PCAP.PP.KD'),('life','SP.DYN.LE00.IN'),('population','SP.POP.TOTL')]:c[key]=[ix[code,y,indicator] for y in years]
 assert all(v is not None and v>0 for k in ['gdp','life','population'] for v in c[k]);bubbles['countries'].append(c)
write('bubbles.json',bubbles)
# Independent, reproducible validation output.
val={'retrieved':'2026-10-04','pyramid':{'years':len(pyramid['years']),'ageGroups':17,'sexes':2,'numericValues':2176,'missingValues':0,'maxAbsoluteDifferenceFromPublishedTotalPersons':pyrerr},'energy':{'years':len(energy['years']),'disjointSources':8,'numericValues':len(energy['years'])*8,'missingValues':0,'maxAbsoluteDifferenceFromPublishedTotalTWh':round(err,8),'firstYearTotalTWh':energy['total'][0],'lastYearTotalTWh':energy['total'][-1]},'bubbles':{'countries':20,'years':34,'indicators':3,'numericValues':2040,'missingValues':0}}
write('validation.json',val)
urls={}
for f in ['fetch_urls.json','fetch_urls_more.json']:
 if (R/f).exists():urls.update(json.loads((R/f).read_text()))
sources=[{'file':'originals/'+n,'url':u,'bytes':(O/n).stat().st_size,'sha256':hashlib.sha256((O/n).read_bytes()).hexdigest()} for n,u in urls.items() if (O/n).exists()]
japan=O/'ember_japan.csv'
sources.append({'file':'originals/ember_japan.csv','url':urls['ember_global.csv'],'transformation':'Japan rows extracted from the global source CSV; the hash describes the included extract, not the original global download.','bytes':japan.stat().st_size,'sha256':hashlib.sha256(japan.read_bytes()).hexdigest()})
write('source_manifest.json',{'retrieved':'2026-10-04','sources':sources})
print('Validation',json.dumps(val,ensure_ascii=False))
print('Pyramid shares',[{'year':pyramid['years'][i],'under15':pyramid['under15Share'][i],'over65':pyramid['over65Share'][i]} for i in [0,20,40,63]])
print('Bubbles endpoints',[(c['name'],round(c['gdp'][0]),round(c['gdp'][-1]),round(c['life'][0],1),round(c['life'][-1],1)) for c in bubbles['countries'] if c['id'] in ['JPN','CHN','IND','USA','ETH']])
