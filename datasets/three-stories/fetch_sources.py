"""Refresh public source bytes; rerun build_datasets.py afterwards. Saved snapshot is preferred for exact reproduction."""
import json,csv,io,hashlib
from pathlib import Path
from urllib.request import urlopen
root=Path(__file__).resolve().parent; originals=root/'originals'; originals.mkdir(exist_ok=True)
urls=json.loads((root/'fetch_urls_more.json').read_text())
for name,url in urls.items():
 if name=='wb_age_test.json':continue
 data=urlopen(url,timeout=120).read()
 if name=='ember_global.csv':
  reader=csv.DictReader(io.StringIO(data.decode('utf-8-sig')));rows=[r for r in reader if r.get('Area')=='Japan' or r.get('Entity')=='Japan' or r.get('Country or region')=='Japan']
  if not rows:raise ValueError('Ember schema changed; inspect columns before processing')
  with (originals/'ember_japan.csv').open('w') as f:
   writer=csv.DictWriter(f,fieldnames=reader.fieldnames);writer.writeheader();writer.writerows(rows)
 else:(originals/name).write_bytes(data)
 print(name,len(data),hashlib.sha256(data).hexdigest())
