"""Fjernterreng rundt byene (fjellene i horisonten).
horizon.py <navn> <lon> <lat>  henter grov DTM (50 m) ±15 km -> <navn>_hz.npy og <navn>_hz.txt
horizon.py <navn> add [json]   sampler den polart (192 retninger x 36 ringer, log-avstand fra byens kant til 14,5 km)
                               og legger 'hz' {na,nr,r0,r1,h: base64 int16 desimeter} inn i ../../assets/city/<navn>.json"""
import sys,urllib.request,numpy as np,tifffile
from pyproj import Transformer
tr=Transformer.from_crs(4326,25833,always_xy=True)
import json,base64,os
def add(name,out):
    a=np.load(name+'_hz.npy');e,n,hh=map(float,open(name+'_hz.txt').read().split());N=a.shape[0];px=2*hh/N
    J=json.load(open(out));half=J['half'];NA,NR,r0,r1=192,36,half*.98,14500.
    rr=r0*(r1/r0)**(np.arange(NR)/(NR-1));th=np.arange(NA)/NA*2*np.pi
    X=np.cos(th)[:,None]*rr[None,:];Z=np.sin(th)[:,None]*rr[None,:]
    c=(X+hh)/px-.5;r=(Z+hh)/px-.5;c0=np.clip(np.floor(c).astype(int),0,N-2);r0i=np.clip(np.floor(r).astype(int),0,N-2);fx=c-c0;fz=r-r0i
    h=(a[r0i,c0]*(1-fx)+a[r0i,c0+1]*fx)*(1-fz)+(a[r0i+1,c0]*(1-fx)+a[r0i+1,c0+1]*fx)*fz
    q=np.clip(np.round(h*10),-300,15000).astype('<i2')
    J['hz']={'na':NA,'nr':NR,'r0':r0,'r1':r1,'h':base64.b64encode(q.tobytes()).decode()}
    J['credit']=J['credit'].replace('DTM 1 m','DTM 1 m og 50 m')
    json.dump(J,open(out,'w'),separators=(',',':'));print('hz',name,q.max()/10,os.path.getsize(out)//1024,'kB')
if sys.argv[2]=='add':
    add(sys.argv[1],sys.argv[3] if len(sys.argv)>3 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/city/'+sys.argv[1]+'.json'));sys.exit()
name,lon,lat=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]);half=15000;N=600
e,n=tr.transform(lon,lat);e=round(e);n=round(n)
url=('https://wcs.geonorge.no/skwms1/wcs.hoyde-dtm-nhm-25833?service=WCS&version=1.0.0&request=GetCoverage&coverage=nhm_dtm_topo_25833&crs=EPSG:25833'
     f'&bbox={e-half},{n-half},{e+half},{n+half}&width={N}&height={N}&format=GeoTIFF')
data=urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'vr-bymodell'}),timeout=600).read()
open(name+'_hz.tif','wb').write(data);a=tifffile.imread(name+'_hz.tif').astype(np.float32)
a[~np.isfinite(a)]=0;a[a<-50]=0
print(a.shape,a.min(),a.max());np.save(name+'_hz.npy',a);open(name+'_hz.txt','w').write(f'{e} {n} {half}')
