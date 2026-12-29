# Puts each plant's separate transparency map into its colour texture, and bleeds leaf colour outwards so edges stay clean.
import json,sys,io,os,urllib.request,numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter
root=sys.argv[1]
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-downloader/1.0'}),timeout=90).read()
for i,k,n in (('fern_02','Alpha','fern_02_diff_1k'),('anthurium_botany_01','Alpha','anthurium_botany_01_diff_1k'),('calathea_orbifolia_01','Alpha','calathea_orbifolia_01_diff_1k'),('nettle_plant','Alpha','nettle_plant_diff_1k'),('jacaranda_tree','leaves_alpha','jacaranda_tree_leaves_diff_1k')):
    f=json.loads(get('https://api.polyhaven.com/files/'+i))[k]['1k']; a=Image.open(io.BytesIO(get((f.get('png') or f['jpg'])['url']))).convert('L')
    d=Image.open(f'{root}/raw/{i}/textures/{n}.jpg').convert('RGB').resize(a.size); m=np.asarray(a)[...,None]/255.; c=np.asarray(d)/1.; out=np.where(m>.5,c,0); done=(m>.5)*1.
    for r in (2,6,18,60):
        bl=lambda x:uniform_filter(x,(2*r+1,2*r+1,1))
        cc,ww=bl(c*m),bl(m); fill=cc/np.maximum(ww,1e-4); t=(1-done)*(ww>1e-3); out=out+t*fill; done=np.maximum(done,t)
    Image.fromarray(np.dstack([np.clip(out,0,255),m*255]).astype(np.uint8)).save(f'{root}/godot/models/{i}/{n}.png'); g=f'{root}/godot/models/{i}/{i}.gltf'; s=open(g).read().replace(n+'.jpg',n+'.png').replace('"mimeType":"image/jpeg"','"mimeType":"image/png"') ; open(g,'w').write(s)
    j=f'{root}/godot/models/{i}/{n}.jpg'; os.path.exists(j) and os.remove(j); print(i,a.size,'opaque share %.2f'%m.mean())
