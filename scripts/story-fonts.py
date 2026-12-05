from pathlib import Path
import os
from fontTools import subset
from fontTools.ttLib import TTFont
root=Path(__file__).resolve().parents[1]
text=''.join(p.read_text() for folder in ['src','datasets/three-stories'] for p in (root/folder).rglob('*') if p.suffix in ['.ts','.json','.css'])+''.join(chr(i) for i in range(32,127))+'▶Ⅱ↺⛶↓↗＋−歳年人万人% / 2026 0123456789'
for role,src in [('sans','NotoSansCJK-Regular.ttc'),('serif','NotoSerifCJK-Regular.ttc')]:
 font=TTFont(Path(os.environ.get('NOTO_CJK_DIR','/usr/share/fonts/opentype/noto'))/src,fontNumber=0)
 options=subset.Options();options.layout_features=['*'];sub=subset.Subsetter(options=options);sub.populate(text=text);sub.subset(font)
 # Explicitly rename modified subsets; no Reserved Font Name retained.
 for rec in font['name'].names:
  if rec.nameID in (1,2,3,4,6,16,17):
   val=('Regular' if rec.nameID in (2,17) else 'Story '+role.title() if rec.nameID !=6 else 'Story'+role.title())
   rec.string=val.encode(rec.getEncoding(),errors='replace')
 if 'CFF ' in font:
  cff=font['CFF '].cff
  cff.fontNames=['Story'+role.title()]
  cff.topDictIndex[0].FullName='Story '+role.title()
  cff.topDictIndex[0].FamilyName='Story '+role.title()
 font.save(root/'assets/fonts'/('story-'+role+'.otf'));font.flavor='woff';font.save(root/'assets/fonts'/('story-'+role+'.woff'))
 print(role,len(font.getBestCmap()))
