# Synthesised sound effects and pad. Usage: python3 sound.py out.wav
import sys,wave,numpy as np
S=48000;D=20;n=S*D;o=np.zeros(n);r=np.random.default_rng(4)
def add(t,x,g):
    i=int(t*S);x=x[:n-i];o[i:i+len(x)]+=x*g
def T(d):return np.arange(int(d*S))/S
def click():
    t=T(.04);return r.normal(size=len(t))*np.exp(-t*220)
def pop(f=520):
    t=T(.22);return np.sin(2*np.pi*(f*t+30*np.exp(-t*30)))*np.exp(-t*22)
def whoosh(d=.6):
    t=T(d);x=r.normal(size=len(t));y=np.zeros_like(x);a=0
    for i in range(len(x)):
        k=.01+.12*np.sin(np.pi*t[i]/d)**2;a+=k*(x[i]-a);y[i]=a
    return y*np.sin(np.pi*t/d)**2*3
def boom():
    t=T(1.4);return np.sin(2*np.pi*(48*t-6*np.exp(-t*9)))*np.exp(-t*3.2)
for i in range(37):add(.9+1.5*i/37,click(),.07+.03*r.random())
add(2.78,pop(700),.25)
for t in(3.2,7.75,10.8,15.75):add(t,whoosh(),.3)
add(3.45,boom(),.5);add(18.6,boom(),.45)
for t,f in((4.1,620),(5.5,700),(6.6,780),(8.4,440),(8.85,520),(9.3,620),(12.05,520),(16.6,440),(17.15,495),(17.7,554),(18.25,660)):add(t,pop(f),.25)
t=T(D);pad=sum(np.sin(2*np.pi*f*t+p)*(1+.4*np.sin(t*.6+p)) for f,p in((73.4,0),(110,1),(146.8,2),(174.6,3)))
o+=pad*.028*np.minimum(1,t/2)*np.minimum(1,(D-t)/1.2)
o*=.85/np.abs(o).max()
w=wave.open(sys.argv[1],'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(S);w.writeframes((o*32767).astype('<i2').tobytes())
