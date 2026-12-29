# Turns the sky photos into: a visible sky, a soft diffuse light map and a blurred reflection map, one set per world.
# The sun and the moon are put at the same spot, so shadows fall the same way in both worlds.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,zoom
root=sys.argv[1]; SUN_AZ,W,H=.545,2048,1024   # .5 is straight ahead down the bridge
lum=lambda a:a.mean(-1)
def rows(h): return 90-180*(np.arange(h)+.5)/h
el=rows(H)[:,None,None]
day=np.load(f'{root}/raw/sky/kloppenheim_06_puresky.npy'); day=np.roll(day,int((SUN_AZ-.61)*W),1)
g=day/np.median(lum(day))*.42; warm=np.exp(-np.clip(el,0,90)/14.)
day=g*(np.array([1.04,1.,.93])*(1-warm)+np.array([1.45,1.06,.72])*warm)
r=np.load(f'{root}/raw/sky/rogland_clear_night.npy'); r=np.roll(r,int(.12*W),1); s=lum(r); base=gaussian_filter(s,(14,14),mode=('nearest','wrap')); stars=np.clip(s/base-1.18,0,4); milky=np.clip(gaussian_filter(s,3,mode=('nearest','wrap'))/np.median(base[:380])-.95,0,1.5)
e=el[...,0]; up=np.clip((e-14)/22,0,1); up=up*up*(3-2*up); t=np.clip(e/70,0,1)[...,None]**.6
night=np.array([.060,.118,.165])*(1-t)+np.array([.010,.022,.052])*t
night=night+(milky*up)[...,None]*np.array([.050,.062,.090])+(stars*up)[...,None]*np.array([.55,.62,.75])*.55
x=(np.arange(W)+.5)/W; az=(x[None]-SUN_AZ)*360; ang=np.hypot(az*np.cos(np.radians(e)),e-21); night=night+(np.exp(-ang/9)*.16+np.exp(-ang/30)*.05)[...,None]*np.array([.72,.88,1.])
def save(a,n,k): Image.fromarray((np.sqrt(np.clip(a/k,0,1))*255+.5).astype(np.uint8)).save(f'{root}/godot/sky/{n}.png')
def small(a,h): f=a.shape[0]//h; return a.reshape(h,f,h*2,f,3).mean((1,3))
def dirs(h): p=np.radians(rows(h))[:,None]; l=((np.arange(2*h)+.5)/(2*h)-.5)*2*np.pi; return np.stack([np.cos(p)*np.sin(l),np.sin(p)*np.ones_like(l),-np.cos(p)*np.cos(l)],-1)
for n,a,cap,ground in (('day',day,3.,np.array([.20,.19,.15])),('night',night,1.,np.array([.012,.022,.026]))):
    save(a,'sky_'+n,4. if n=='day' else 1.)
    b=small(np.minimum(a,cap),64); d=dirs(64); b[d[...,1]<-.02]=ground; w=np.cos(np.radians(rows(64)))[:,None]
    def conv(h,p):
        o=dirs(h).reshape(-1,3); c=np.clip(o@d.reshape(-1,3).T,0,1)**p*w.repeat(128,1).reshape(-1); return ((c@b.reshape(-1,3))/c.sum(1,keepdims=True)).reshape(h,2*h,3)
    save(conv(16,1),'irr_'+n,2. if n=='day' else .25); save(conv(32,24),'ref_'+n,2. if n=='day' else .25)
    print(n,'irradiance up',conv(16,1)[1].mean(0).round(3),'side',conv(16,1)[8].mean(0).round(3))
