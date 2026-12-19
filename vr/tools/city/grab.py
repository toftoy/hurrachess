import sys;sys.path.insert(0,'/tmp/claude-0/s/349319354773/scratchpad/city')
from ov import get
import pickle
from pyproj import Transformer
tr=Transformer.from_crs(25833,4326,always_xy=True)
name=sys.argv[1];e,n,half=map(float,open(name+'_c.txt').read().split())
lo0,la0=tr.transform(e-half-50,n-half-50);lo1,la1=tr.transform(e+half+50,n+half+50)
lo2,la2=tr.transform(e-half-50,n+half+50);lo3,la3=tr.transform(e+half+50,n-half-50)
bb=[min(lo0,lo2),min(la0,la3),max(lo1,lo3),max(la1,la2)]
out={}
for th,ty,cols in [('buildings','building',None),('buildings','building_part',None),('transportation','segment',['geometry','class','subtype','names','road_flags']),
                   ('base','water',None),('base','land_use',None),('base','land_cover',None),('base','infrastructure',None),('base','land',None)]:
    try:t=get(th,ty,bb,cols);out[ty]=t.to_pylist();print(ty,len(out[ty]))
    except Exception as ex:print(ty,'ERR',str(ex)[:300])
pickle.dump(out,open(name+'_ov.pkl','wb'))
