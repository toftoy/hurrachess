import sys,urllib.request,numpy as np,tifffile
name=sys.argv[1];e,n,half=[int(v) for v in open(name+'_c.txt').read().split()]
url=('https://wcs.geonorge.no/skwms1/wcs.hoyde-dom-nhm-25833?service=WCS&version=1.0.0&request=GetCoverage&coverage=nhm_dom_topo_25833&crs=EPSG:25833'
     f'&bbox={e-half},{n-half},{e+half},{n+half}&width={2*half}&height={2*half}&format=GeoTIFF')
data=urllib.request.urlopen(url,timeout=600).read();open(name+'_dom.tif','wb').write(data)
a=tifffile.imread(name+'_dom.tif').astype(np.float32);np.save(name+'_dom.npy',a);print(name,a.shape,np.nanmin(a),np.nanmax(a))
