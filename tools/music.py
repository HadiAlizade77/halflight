# Writes the score (one tune, two arrangements that play in step) and the sound effects.
import numpy as np,soundfile as sf,sys
from scipy.signal import butter,sosfilt,fftconvolve
out=sys.argv[1]+'/godot/audio/'; SR=44100; rng=np.random.default_rng(4); BPM=112; S=60/BPM/4; N=int(round(S*SR)); BARS=16; L=N*16*BARS
f=lambda n:440*2**((n-69)/12)
def filt(x,k,c): return sosfilt(butter(2,c,k,fs=SR,output='sos'),x)
def pluck(n,d=1.6,br=.5,v=1.):
    m=int(d*SR); p=int(SR/f(n)); b=filt(rng.uniform(-1,1,p*4),'low',1500+br*6000)[-p:]; o=np.zeros(m); buf=b.copy(); g=.996-.002*(n>70)
    for i in range(0,m,p): k=min(p,m-i); o[i:i+k]=buf[:k]; buf=g*(.5+.0*br)*(buf+np.roll(buf,1))
    return v*o/(abs(o).max()+1e-9)*np.minimum(1,np.arange(m)/60)*np.linspace(1,0,m)**.5
def drum(fr,d,v,sn=.2): t=np.arange(int(d*SR))/SR; return v*(np.sin(2*np.pi*(fr*t+fr*.9*.06*(1-np.exp(-t/.06))))*np.exp(-t/(d*.24))+sn*filt(rng.normal(size=t.size),'low',900)*np.exp(-t/.03))
def shake(v,d=.06,c=6000): t=np.arange(int(d*SR))/SR; return v*filt(rng.normal(size=t.size),'high',c)*np.exp(-t/(d*.3))
def flute(n,d,v): t=np.arange(int(d*SR))/SR; vib=1+.005*np.sin(2*np.pi*5.1*t)*np.clip(t*3-.4,0,1); ph=2*np.pi*np.cumsum(f(n)*vib)/SR; e=np.minimum(1,t/.09)*np.minimum(1,(d-t)/.16); return v*e*(np.sin(ph)+.28*np.sin(2*ph)+.1*np.sin(3*ph)+.10*filt(rng.normal(size=t.size),'band',[f(n)*.9,f(n)*2.4]))
def pad(n,d,v): t=np.arange(int(d*SR))/SR; o=sum(np.sin(2*np.pi*f(n+dt)*k*t+rng.uniform(0,6))/k**1.7 for dt in(-.07,0,.06) for k in range(1,7)); e=np.minimum(1,t/1.1)*np.minimum(1,(d-t)/1.1); return v*o*e*.3
def bell(n,d,v): t=np.arange(int(d*SR))/SR; return v*sum(a*np.sin(2*np.pi*f(n)*r*t)*np.exp(-t/(d*q)) for r,a,q in((1,1,.3),(2.76,.45,.16),(5.4,.22,.08),(8.9,.1,.04)))
A={k:np.zeros((L,2)) for k in('day','night','drum')}
def put(k,x,step,pan=0.):
    i=int(step*N)%L; x=np.outer(x,[np.sqrt((1-pan)/2),np.sqrt((1+pan)/2)]); j=np.arange(i,i+len(x))%L; np.add.at(A[k],j,x)
CH=[[45,52,57,60,64],[41,48,57,60,65],[43,50,55,59,62],[45,52,57,60,64],[41,48,53,57,60],[43,50,55,59,62],[40,47,52,56,59],[45,52,57,60,64]]
TUNE=[(0,69,3),(3,72,3),(6,76,6),(12,74,2),(14,72,2),(16,69,6),(22,72,2),(24,77,6),(30,76,2),(32,74,6),(38,71,2),(40,74,4),(44,79,4),(48,76,12),(64,81,4),(68,79,2),(70,77,2),(72,76,4),(76,72,4),(80,74,6),(86,76,2),(88,71,8),(96,72,3),(99,71,3),(102,68,6),(108,71,4),(112,69,14)]
for bar in range(BARS):
    c=CH[bar%8]; b=bar*16
    for s,v in((0,1),(6,.55),(10,.75)): put('drum',drum(56,.9,.95*v),b+s)
    for s,v in((4,.45),(12,.5),(14,.25),(15,.3)): put('drum',drum(118,.35,v,.5),b+s,.25 if s%2 else -.2)
    for s in range(16): put('drum',shake(.09 if s%4==2 else .045),b+s,.3)
    for s in(0,3,6,10,12): put('drum',pluck(c[0]-(0 if s!=10 else -7),.9,.1,.5),b+s)
    for s in range(16): put('day',pluck(c[[1,3,2,4,3,2,4,3][s%8]]+12*(s%8>4),1.1,.6,.20 if s%4 else .30),b+s,.45*np.sin(s))
    for n in c[1:]: put('night',pad(n,S*19,.085),b,rng.uniform(-.4,.4))
    for s in(2,7,11,14): put('night',bell(c[1+(s+bar)%4]+24,2.4,.06),b+s,rng.uniform(-.7,.7))
for r in range(BARS//8):
    for s,n,d in TUNE: put('day',pluck(n,1.7,.95,.46),r*128+s,-.1); put('day',flute(n,d*S*1.05,.10 if r else .0),r*128+s,.2); put('night',flute(n-(0 if r else 12),d*S*1.3,.15),r*128+s,.1); put('night',bell(n+12,1.6,.035),r*128+s,-.3)
ir=rng.normal(size=(int(2.6*SR),2))*np.exp(-np.arange(int(2.6*SR))/SR/.55)[:,None]; ir=np.stack([filt(ir[:,i],'low',4200) for i in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
def wet(x,m):
    r=np.stack([fftconvolve(x[:,i],ir[:,i]) for i in(0,1)],1); o=r[:len(x)].copy(); t=r[len(x):]; o[:len(t)]+=t; return x+m*o
for k,m,g in(('day',.22,.62),('night',.6,.62),('drum',.12,.62)): x=wet(A[k],m); x=np.tanh(x/np.abs(x).max()*1.5)*g; sf.write(out+k+'.ogg',x,SR,format='OGG',subtype='VORBIS')
t=lambda d:np.arange(int(d*SR))/SR
def sweep(d,a,b,v,q=.4):
    n=int(d*SR); x=rng.normal(size=n); o=np.zeros(n); lo=bp=0.; fr=np.geomspace(a,b,n)
    for i in range(n): F=2*np.sin(np.pi*fr[i]/SR); lo+=F*bp; hi=x[i]-lo-q*bp; bp+=F*hi; o[i]=bp
    return v*o/abs(o).max()*np.sin(np.pi*np.linspace(0,1,n)**.6)
def w(n,x): x=np.asarray(x); sf.write(out+n+'.wav',np.clip(x,-1,1)*np.minimum(1,(len(x)-np.arange(len(x)))/300),SR,subtype='PCM_16')
def mixd(*a): o=np.zeros(max(len(x) for x in a)); [o.__setitem__(slice(0,len(x)),o[:len(x)]+x) for x in a]; return o
late=lambda x,d:np.concatenate([np.zeros(int(d*SR)),x])
w('lane',sweep(.16,900,1800,.28)); w('jump',sweep(.26,400,1500,.45)); w('slide',mixd(sweep(.55,2400,500,.4),filt(rng.normal(size=int(.55*SR)),'band',[200,900])*.25*np.linspace(1,0,int(.55*SR))))
w('land',drum(85,.25,.5,.9)); w('step',filt(rng.normal(size=int(.09*SR)),'band',[180,2200])*np.exp(-t(.09)/.018)[:int(.09*SR)]*.55)
w('to_night',mixd(sweep(.8,3600,220,.6,.25),bell(57,1.6,.3),late(bell(64,1.4,.2),.09))); w('to_day',mixd(sweep(.8,260,4200,.6,.25),pluck(69,1.2,1,.4),late(pluck(76,1.2,1,.35),.08)))
w('glint',mixd(bell(88,.5,.28),bell(95,.35,.12))); w('perfect',mixd(*[late(bell(76+a,1.1,.26),i*.055) for i,a in enumerate((0,4,7,12))]))
w('hit',mixd(drum(48,.7,.9,1.2),filt(rng.normal(size=int(.6*SR)),'low',1800)*np.exp(-t(.6)/.10)[:int(.6*SR)]*.8)); w('orb',mixd(*[late(bell(69+a,1.4,.22),i*.05) for i,a in enumerate((0,7,12,16,19))]))
w('end',mixd(drum(38,2.2,.9,.6),sweep(1.9,900,70,.6,.3),*[late(pad(n,1.8,.2),.0) for n in(33,39,40)])); w('ui',pluck(76,.3,.4,.4))
