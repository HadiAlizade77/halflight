# Fetches CC0 scans from Poly Haven and cuts the models down to a phone triangle budget.
# python3 -I tools/assets.py <project-root>
import json,sys,os,subprocess,urllib.request,shutil,concurrent.futures as cf
root=sys.argv[1]; raw=root+'/raw'; out=root+'/godot'
MODELS={'fern_02':6000,'anthurium_botany_01':4000,'calathea_orbifolia_01':9000,'rock_moss_set_01':7000,'rock_moss_set_02':7000,'boulder_01':3500,'namaqualand_cliff_01':7000,'rock_face_01':5000,'rock_face_02':5000,'mountainside':7000,'concrete_cat_statue':5000,'bull_head':5000,'wooden_lantern_01':3000,'stone_fire_pit':2500,'dead_tree_trunk_02':3500,'jacaranda_tree':45000,'nettle_plant':9000}
TEX={'japanese_stone_wall':'2k','rock_pitted_mossy':'2k','mossy_rock':'2k','old_planks_02':'1k','rock_face_03':'1k'}
SKY=['misty_pines','kloppenheim_06_puresky','belfast_sunset_puresky','qwantani_dusk_2_puresky','rogland_clear_night','qwantani_night_puresky','rainforest_trail']
def get(u,p=None):
    if p and os.path.exists(p) and os.path.getsize(p): return
    b=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-downloader/1.0'}),timeout=180).read()
    if p is None: return b
    os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(b)
files=lambda i: json.loads(get('https://api.polyhaven.com/files/'+i))
def tris(p):
    j=json.load(open(p)); return sum(j['accessors'][q['indices']]['count']//3 for m in j['meshes'] for q in m['primitives'])
def model(i):
    f=files(i)['gltf']['1k']['gltf']; d=f'{raw}/{i}'; get(f['url'],f'{d}/{i}.gltf')
    for k,v in f['include'].items():
        q=os.path.normpath(f'{d}/{k}'); assert q.startswith(d); get(v['url'],q)
    n=tris(f'{d}/{i}.gltf'); r=min(1,MODELS[i]/n); o=f'{out}/models/{i}'; os.makedirs(o,exist_ok=True)
    c=subprocess.run([root+'/node_modules/.bin/gltfpack','-i',f'{d}/{i}.gltf','-o',f'{o}/{i}.gltf','-noq','-kn','-km','-si',str(r)]+(['-sa'] if r<.2 else []),capture_output=True,text=True)
    if c.returncode: return f'{i} FAILED {c.stderr[-300:]}{c.stdout[-300:]}'
    for im in json.load(open(f'{o}/{i}.gltf')).get('images',[]):
        if 'uri' in im:
            s=os.path.normpath(os.path.join(o,im['uri'])); 
            if not os.path.exists(s) and os.path.exists(f"{d}/{im['uri']}"): os.makedirs(os.path.dirname(s),exist_ok=True); shutil.copy(f"{d}/{im['uri']}",s)
    j=json.load(open(f'{o}/{i}.gltf')); return f"{i}: {n} -> {tris(f'{o}/{i}.gltf')} tris, nodes {[x.get('name') for x in j['nodes']][:14]}, mats {[m['name'] for m in j['materials']]}, img {[x.get('uri') for x in j.get('images',[])]}"
def tex(i):
    f=files(i); r=TEX[i]
    for k,n in (('Diffuse','d'),('nor_gl','n'),('arm','a')): get(f[k][r]['jpg']['url'],f'{out}/tex/{i}_{n}.jpg')
    return i+' ok'
def sky(i): get(files(i)['hdri']['2k']['hdr']['url'],f'{raw}/sky/{i}.hdr'); return i+' ok'
def safe(t):
    try: return t[0](t[1])
    except Exception as e: return f'{t[1]} ERROR {e!r}'
with cf.ThreadPoolExecutor(10) as ex:
    for r in ex.map(safe,[(model,i) for i in MODELS]+[(tex,i) for i in TEX]+[(sky,i) for i in SKY]): print(r)
