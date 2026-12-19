import os,sys,json,pyarrow.fs as pfs,pyarrow.dataset as ds,pyarrow.compute as pc
from urllib.parse import urlparse
pu=urlparse(os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy'))
fs=pfs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options={'scheme':pu.scheme,'host':pu.hostname,'port':pu.port,**({'username':pu.username,'password':pu.password} if pu.username else {})},tls_ca_file_path='/root/.ccr/ca-bundle.crt' if hasattr(pfs.S3FileSystem,'__init__') else None)
REL='overturemaps-us-west-2/release/2026-12-16.0'
def get(theme,typ,bb,cols=None):
    d=ds.dataset(f'{REL}/theme={theme}/type={typ}/',filesystem=fs,format='parquet')
    F=lambda k:pc.field(('bbox',k))
    f=(F('xmin')<bb[2])&(F('xmax')>bb[0])&(F('ymin')<bb[3])&(F('ymax')>bb[1])
    return d.to_table(filter=f,columns=cols)
if __name__=='__main__':
    t=get('places','place',[5.25,60.36,5.40,60.44],['names','basic_category','geometry'])
    import shapely.wkb as w
    for r in t.to_pylist():
        n=(r['names'] or {}).get('primary') or ''
        if 'ellen' in n or 'rygg' in n: print(n,r['basic_category'],w.loads(r['geometry']).coords[0])
