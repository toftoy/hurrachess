import sys,urllib.request,ssl,numpy as np,tifffile
from pyproj import Transformer
tr=Transformer.from_crs(4326,25833,always_xy=True)
def fetch(name,lon,lat,half):
    e,n=tr.transform(lon,lat);e=round(e);n=round(n)
    url=('https://wcs.geonorge.no/skwms1/wcs.hoyde-dtm-nhm-25833?service=WCS&version=1.0.0&request=GetCoverage&coverage=nhm_dtm_topo_25833&crs=EPSG:25833'
         f'&bbox={e-half},{n-half},{e+half},{n+half}&width={2*half}&height={2*half}&format=GeoTIFF')
    print(url)
    data=urllib.request.urlopen(url,timeout=300).read()
    open(name+'.tif','wb').write(data)
    a=tifffile.imread(name+'.tif');print(name,a.shape,a.dtype,np.nanmin(a),np.nanmax(a),'center',e,n)
    np.save(name+'_dtm.npy',a.astype(np.float32));open(name+'_c.txt','w').write(f'{e} {n} {half}')
fetch(sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]))
