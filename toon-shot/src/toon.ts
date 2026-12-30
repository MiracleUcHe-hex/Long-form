// The look: ink-and-paint shading. One "uber" material writes colour + normal/id,
// then a post pass draws ink outlines, sky, glow, and camera motion blur.
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;

export const K = {plain: 0, adobe: 1, stone: 2, ground: 3, wood: 4, trunk: 5, leaf: 6, cloth: 7, face: 8, window: 9, water: 10, stripes: 11, fire: 12, turban: 13, hand: 14, pave: 15, puff: 16, beard: 17};

export const NOISE = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float drape(vec2 p){return .5+.30*sin(p.x*2.3+1.4*sin(p.y*1.9+p.x*.7))+.20*sin(p.x*4.1+p.y*1.3+2.);}
float fbm3(vec3 p){return vn3(p)*.55+vn3(p*2.1+7.)*.3+vn3(p*4.3+3.)*.15;}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
`;

export const shared: Record<string, {value: any}> = {
  uTime: {value: 0},
  uNight: {value: 0},
  uSun: {value: new THREE.Vector3(0.5, 0.7, 0.5)},
  uLampPos: {value: new THREE.Vector3(0, -99, 0)},
  uLampR: {value: 3.7},
  uCam: {value: new THREE.Vector3()},
  uMoon: {value: new THREE.Vector2(-0.42, 0.36)},
  uFlour: {value: new THREE.Vector4(0, 0, 0, 0)}, // xyz centre, w radius of the flour dusting
  uPale: {value: 0}, // 0..1: colour drains out of faces from the top down
};

const vert = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
attribute vec3 aLoc; attribute vec3 aLN; attribute vec3 aCol; attribute vec3 aCol2; attribute vec2 aTag;
varying vec3 vLoc,vLN,vC,vC2,vW,vWN; varying vec2 vU; flat out vec2 vTag;
uniform float uTime; uniform vec3 uSun;
void main(){
 vec3 objectNormal=normal;
 #include <defaultnormal_vertex>
 vec3 transformed=position;
 if(aTag.x==6.){float a=uv.y*uv.y; transformed+=vec3(sin(uTime*1.7+position.x*.6),sin(uTime*2.3+position.z*.8)*.6,cos(uTime*1.4+position.y))*a*.07;}
 vec4 worldPosition=modelMatrix*vec4(transformed,1.);
 vec4 keepW=worldPosition; if(aTag.x==8.||aTag.x==17.)worldPosition.xyz+=normalize(uSun)*.42; // faces ignore the hard shadow of their own nose, hat and hood
 #include <shadowmap_vertex>
 worldPosition=keepW;
 vLoc=aLoc;vLN=aLN;vC=aCol;vC2=aCol2;vTag=aTag;vU=uv;vW=worldPosition.xyz;vWN=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*worldPosition;
}`;

const frag = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${NOISE}
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oNrm;
varying vec3 vLoc,vLN,vC,vC2,vW,vWN; varying vec2 vU; flat in vec2 vTag;
uniform vec4 uFlour; uniform float uPale; uniform float uTime,uNight,uLampR; uniform vec3 uSun,uLampPos,uCam; uniform sampler2D uMap; uniform mat4 modelMatrix;
vec2 wallUV(vec3 p,vec3 n){vec3 a=abs(n);return a.y>.75?p.xz:(a.x>a.z?p.zy:p.xy);}
// returns x: joint line, y: per-brick random
vec2 brick(vec2 u,vec2 s,float w){u+=(vec2(vn(u*3.),vn(u*3.+9.))-.5)*.05;vec2 g=u/s;float r=floor(g.y);g.x+=mod(r,2.)*.5+h21(vec2(r,3.))*.3;
 vec2 f=fract(g);vec2 d=min(f,1.-f)*s;return vec2(1.-smoothstep(w,w*1.7,min(d.x,d.y)),h21(floor(g)));}
void main(){
 vec3 N=normalize(vWN); if(!gl_FrontFacing&&int(vTag.x+.5)!=6)N=-N;
 vec3 L=normalize(uSun); int k=int(vTag.x+.5);
 bool face=k==8||k==17; vec3 c=vC; float emit=0.; vec2 u=wallUV(vLoc,vLN);
 float n1=fbm3(vLoc*2.2+vTag.y*31.), n2=fbm3(vLoc*7.+vTag.y*17.);
 float dist=length(vW-uCam), fine=1.-smoothstep(14.,30.,dist);
 float scale=1.;
 if(k==1){ // painted adobe: washes, sparse brick marks, flaked plaster
  c*=mix(.90,1.06,smoothstep(.42,.46,n1)); c=mix(c,c*vec3(1.05,.93,.86),smoothstep(.56,.58,n1)*.8);
  vec2 b=brick(u,vec2(.62,.27),.012); float patchy=smoothstep(.50,.53,fbm(u*1.1+vTag.y*9.));
  float ch=smoothstep(.62,.63,fbm(u*1.5+20.+vTag.y*5.));
  c=mix(c,vC2*mix(.88,1.08,b.y),ch); c=mix(c,c*vec3(.52,.36,.46),b.x*max(patchy*.75,ch)*fine);
  c*=mix(1.,.80,step(.70,n2)*(.4+.6*fine));
 } else if(k==2){ vec2 b=brick(u,vec2(.40,.21),.014); c=mix(vC,vC2,step(.55,b.y)*.8); c*=mix(.93,1.05,step(.5,n2)); c=mix(c,vec3(.24,.11,.20),b.x*.85*fine);
 } else if(k==3){ // ground
  float g=fbm(vW.xz*.42+4.)+.22*smoothstep(3.2,8.5,abs(vW.x+.5))-.20*smoothstep(7.,2.,length(vW.xz-vec2(0.,.5)))+(vn(vW.xz*5.)-.5)*.05+.1*smoothstep(-5.,-9.,vW.z);
  float s=fbm(vW.xz*vec2(.7,1.9)); vec3 sand=mix(vC,vC*vec3(.93,.83,.76),smoothstep(.5,.53,s)); sand=mix(sand,vC*vec3(1.06,1.05,1.0),smoothstep(.62,.64,fbm(vW.xz*vec2(.5,1.6)+30.)));
  float pe=vn(vW.xz*9.); sand*=mix(1.,.80,step(.93,pe)*fine);
  vec3 gr=mix(vC2,vC2*vec3(.74,.84,.74),smoothstep(.48,.5,fbm(vW.xz*1.3+11.))); gr=mix(gr,vC2*vec3(1.28,1.16,.9),smoothstep(.6,.62,fbm(vW.xz*2.1+50.)));
  float fw=max(fwidth(g)*1.2,.0012); g+=(vn(vW.xz*26.)-.5)*.018; float e=smoothstep(.56-fw,.56+fw,g); c=mix(sand,gr,e); c=mix(c,c*.72,smoothstep(.552-fw,.552+fw,g)*(1.-smoothstep(.566-fw,.566+fw,g)));
 } else if(k==4){ float g=vn(vec2(u.x*42.,u.y*2.2)); c*=mix(.80,1.06,smoothstep(.35,.42,g)); c=mix(c,c*.55,step(.86,vn(vec2(u.x*70.,u.y*1.5)))*fine);
 } else if(k==5){ float z=abs(fract(vU.x*9.)-.5)*2.; c*=mix(.72,1.12,smoothstep(.3,.36,vU.y+z*.35-.15));
 } else if(k==6){ c=mix(vC,vC2,smoothstep(.25,.9,vU.y)); c*=mix(.9,1.08,step(.5,vU.x));
 } else if(k==7){ // robe: open front, trim, painted folds
  float ang=atan(vLoc.x,vLoc.z), hgt=vLoc.y;
  if(vU.x>.2&&vU.x<.5){float vd=(hgt-1.255)*.62-abs(vLoc.x)*1.; if(vLoc.z>0.){c=mix(c,vC2,step(0.,vd)); c=mix(c,c*.45,(1.-smoothstep(.003,.007,abs(vd)))*step(1.25,hgt));}}
  if(vU.x>.5){ float wd=mix(.045,.17,smoothstep(1.42,.1,hgt))+.01*sin(hgt*9.); float ax=abs(vLoc.x);
   if(vLoc.z>0.){ float tr=step(ax,wd+.022); c=mix(c,vec3(.98,.80,.38),tr); c=mix(c,vC2,step(ax,wd)); }
   c=mix(c,vec3(.98,.80,.38),step(.13,hgt)*step(hgt,.155)*step(.19,abs(ang)));}
  if(vU.x>.2&&vU.x<.5){float vd=(hgt-1.255)*.62-abs(vLoc.x)*1.; if(vLoc.z>0.){c=mix(c,vC2,step(0.,vd)); c=mix(c,c*.45,(1.-smoothstep(.003,.007,abs(vd)))*step(1.25,hgt));}}
  if(vU.x>.5){ float wd=mix(.045,.17,smoothstep(1.42,.1,hgt))+.01*sin(hgt*9.); float ax=abs(vLoc.x);
   if(vLoc.z>0.){ float tr=step(ax,wd+.022); c=mix(c,vec3(.98,.80,.38),tr); c=mix(c,vC2,step(ax,wd)); }
   c=mix(c,vec3(.98,.80,.38),step(.13,hgt)*step(hgt,.155)*step(.19,abs(ang)));}
  float seed=vTag.y*37., low=smoothstep(1.15,.35,hgt), ca=ang; float fo=drape(vec2(ca*2.+seed,hgt*.9)); c*=mix(1.,mix(.82,1.,smoothstep(.16,.46,fo)),.35+.65*low);
  c*=mix(vec3(1.),vec3(1.07,1.05,1.),smoothstep(.62,.92,drape(vec2(ca*2.+seed+4.,hgt*1.3))));
  float cu=drape(vec2(ca*3.+seed+hgt*1.6,hgt*2.4+seed)); c=mix(c,c*vec3(.52,.42,.50),(1.-smoothstep(.010,.035,abs(cu-.62)))*smoothstep(.70,.80,drape(vec2(ca*2.+3.+seed,hgt*4.)))*.7*(1.-step(.05,vU.x)*step(vU.x,.2)));
  if(vU.x>.2&&vU.x<.5){float vd=(hgt-1.255)*.62-abs(vLoc.x)*1.; if(vLoc.z>0.){c=mix(c,vC2,step(0.,vd)); c=mix(c,c*.45,(1.-smoothstep(.003,.007,abs(vd)))*step(1.25,hgt));}}
  if(vU.x>.5){ float wd=mix(.045,.17,smoothstep(1.42,.1,hgt))+.01*sin(hgt*9.); float ax=abs(vLoc.x);
   if(vLoc.z>0.){ float tr=step(ax,wd+.022); c=mix(c,vec3(.98,.80,.38),tr); c=mix(c,vC2,step(ax,wd)); }
   c=mix(c,vec3(.98,.80,.38),step(.13,hgt)*step(hgt,.155)*step(.19,abs(ang)));}
 } else if(k==8){ float wx=mix(vLoc.x,atan(vLoc.x,max(vLoc.z,.001))*.106,smoothstep(.026,.040,abs(vLoc.x))*smoothstep(-.05,-.02,vLoc.y)); vec3 hv=normalize((uCam-modelMatrix[3].xyz)*mat3(modelMatrix)); // seen from the side the eye is redrawn as a profile eye
  float pe=smoothstep(.74,.95,abs(hv.x))*smoothstep(.022,.032,abs(vLoc.x))*smoothstep(-.03,-.012,vLoc.y)*step(.03,vLoc.z); wx=mix(wx,sign(vLoc.x)*(.035+(.106-vLoc.z)*.95),pe); vec2 q=vec2((wx+.17)/.34,(vLoc.y+.22)/.38); vec4 m=texture(uMap,q); float fr=smoothstep(-.25,.0,vLN.z)*smoothstep(.0,.03,vLoc.z); c=mix(vC,m.rgb,fr*m.a); float hair=step(vLoc.z,-.034+.0025*sin(vLoc.y*120.+vLoc.x*60.))*step(-.095+.006*sin(vLoc.x*240.),vLoc.y); vec3 hc=vC2*mix(.80,1.,smoothstep(.3,.36,vn(vec2(atan(vLoc.x,vLoc.z)*16.,vLoc.y*14.)))); c=mix(c,hc,hair); 
 } else if(k==17){ // beard: soft mass, a few brushed strands that follow its curve, painted mouth
  float a=atan(vLoc.x,vLoc.z+.02), y=vLoc.y+.02*sin(a*3.), s=vn(vec2(a*15.+y*5.,y*5.+3.)), s2=vn(vec2(a*34.+y*9.,y*7.+9.));
  c*=mix(1.10,.86,smoothstep(-.06,-.20,vLoc.y)); c=mix(c,c*.72,smoothstep(.60,.78,s)*.55); c=mix(c,vC2,smoothstep(.76,.86,s2)*smoothstep(-.07,-.12,vLoc.y)*.55);
  vec4 m=texture(uMap,vec2((vLoc.x+.17)/.34,(vLoc.y+.22)/.38)); c=mix(c,m.rgb,m.a*smoothstep(.1,.3,vLN.z));
 } else if(k==9){ emit=uNight*step(.42,h21(vec2(vTag.y*77.,3.))); c=mix(vC,vec3(1.,.76,.30)*mix(.86,1.05,smoothstep(.3,.8,vU.y)),emit);
 } else if(k==10){ c=mix(vC,vC2,smoothstep(.55,.58,vn(vW.xz*vec2(5.,11.)+uTime*.6)));
 } else if(k==11){ c=mix(vC,vC2,step(.5,fract(vU.x*6.))); c*=mix(.94,1.,step(.45,n1));
 } else if(k==12){ emit=1.; c=vC;
 } else if(k==13){ float a=atan(vLoc.x,vLoc.z),t=(vLoc.y-.4*vLoc.z)*30.+a*1.1+sin(a*2.)*.5; float f=fract(t); c=mix(vC,vC2,step(.82,f)*step(.4,fract(floor(t)*.5))); c*=mix(.80,1.,smoothstep(.12,.2,f)); c=mix(c,c*.5,1.-smoothstep(.0,.07,f));
 } else if(k==14){ // hand: paler palm with drawn creases
  float pf=smoothstep(.15,.3,vLN.z); c=mix(c,vC2,pf); float px=vLoc.x,py=vLoc.y; float on=step(abs(px),.034)*step(.5,vLN.z)*step(vLoc.z,.03);
  float cr=min(min(abs(py-.078-px*.25+px*px*4.),abs(py-.062+px*.30+px*px*5.)),abs(length(vec2(px+.040,py-.022))-.036)); c=mix(c,c*vec3(.62,.45,.50),on*(1.-smoothstep(.0009,.0017,cr))*step(.004,py));
 } else if(k==15){ // irregular flagstones
  vec2 q=vW.xz*1.35+(vec2(vn(vW.xz*2.),vn(vW.xz*2.+9.))-.5)*.22, ip=floor(q), fp=fract(q), bi=vec2(0.); float m1=9.,m2=9.; vec2 mr=vec2(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),o=vec2(h21(ip+g),h21(ip+g+37.))*.72+.14,rr=g+o-fp;float dd=dot(rr,rr);if(dd<m1){m1=dd;mr=rr;bi=ip+g;}}
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=vec2(float(i),float(j)),o=vec2(h21(ip+g),h21(ip+g+37.))*.72+.14,rr=g+o-fp;if(dot(mr-rr,mr-rr)>.0001)m2=min(m2,dot(.5*(mr+rr),normalize(rr-mr)));}
  float hh=h21(bi+5.); c=mix(vC,vC2,step(.62,hh)*.75); c*=mix(.90,1.05,fract(hh*7.)); c*=mix(.93,1.03,smoothstep(.46,.5,fbm(vW.xz*2.3+hh*9.))); float fw=fwidth(m2)*.8; float ln=1.-smoothstep(.030-fw,.036+fw,m2); c=mix(c,vC2*vec3(.52,.40,.46),ln*mix(.35,.9,fine)); c*=mix(1.,1.07,(1.-ln)*(1.-smoothstep(.055,.065,m2))*step(.5,hh));
 } else { c*=mix(.90,1.04,smoothstep(.45,.49,n1)); }

 if(uPale>0.&&k==8){float y=1.-smoothstep(uPale-.02,uPale+.02,(.17-vLoc.y)/.42+.015*sin(vLoc.x*60.)); c=mix(c,mix(vec3(dot(c,vec3(.34)))*1.1,vec3(.86,.89,.84),.7),y*.92*smoothstep(.10,.30,dot(c,vec3(.34))));}
 if(uFlour.w>0.){ // dusted with flour: thick on top, patchy lower down, features stay readable
  float cover=1.-smoothstep(uFlour.w*.82,uFlour.w,distance(vW,uFlour.xyz)+(fbm(vW.xz*3.)-.5)*.7); bool body=k==7||face||k==13||k==14||k==0; if(!body)cover=k==15?1.-smoothstep(1.3,1.5,distance(vW.xz,uFlour.xz)+(fbm(vW.xz*2.5)-.5)*1.3)*1.:0.; cover*=step(.01,uFlour.w-.4); vec3 q=body?vLoc:vW;
  float up=clamp(N.y*.5+.5,0.,1.), nz=fbm3(q*(face?13.:8.)+vTag.y*9.), a=smoothstep(.02,.05,nz+up*(body?.30:.62)-(body?.60:.66)+(body?.16*smoothstep(.6,1.7,vW.y):0.)); if(face||k==14){float lm=smoothstep(.16,.36,dot(c,vec3(.34))); a=mix(k==17?.35*smoothstep(-.10,-.17,vLoc.y):0.,max(a*.4,.5),lm);} if(k==13||(k==0&&vW.y>1.2))a=max(a,.45); if(k==7)a=max(a,.16);
  c=mix(c,vec3(.80,.77,.75)*mix(.92,1.,step(.5,nz)),a*cover*.92); }
 // two hard tones with a brushed edge; shadows tint to plum, never grey
 float wob=(fbm3(vW*3.1)-.5)*.34+(vn3(vW*17.)-.5)*.07;
 if(face)wob=0.; if(k==14)wob*=.35;
 float ndl=dot(N,L); float sh=getShadowMask(); vec3 V=normalize(uCam-vW), hN=normalize(mat3(modelMatrix)*normalize(vLoc+vec3(0.,.04,.03))), sN=normalize(mix(N,hN,k==17?.55:.34));
 float lit=smoothstep(.0,.035,ndl-.10+wob)*smoothstep(.46,.54,sh+wob*.35);
 if(k==7)lit=smoothstep(-.06,.14,ndl-.06+wob*.55)*smoothstep(.40,.60,sh+wob*.35);
 if(k==14)lit=smoothstep(-.10,.32,ndl+wob*.5)*smoothstep(.35,.65,sh);
 if(k==6)lit=mix(.22,1.,lit);
 float sl=dot(sN,L); if(face)lit=mix(.16,1.,smoothstep(-.38,.46,sl)*mix(.35,1.,smoothstep(.3,.7,sh))); // skin: one wide, soft turn from light to shade
 vec3 dayL=mix(vec3(.50,.35,.60),vec3(1.03,1.0,.95),lit); if(!face)dayL=mix(dayL,vec3(1.13,1.09,.98),smoothstep(.80,.82,ndl+wob*.5)*lit*.7);
 if(face){dayL=mix(vec3(.60,.43,.56),vec3(1.05,1.01,.95),lit); dayL*=1.+vec3(.10,.01,-.05)*smoothstep(.1,.5,lit)*(1.-smoothstep(.5,.95,lit)); dayL+=vec3(.09,.08,.05)*smoothstep(.55,1.,sl);}
 vec3 nightL=mix(vec3(.23,.22,.47),vec3(.44,.50,.86),lit);
 vec3 light=mix(dayL,nightL,uNight);
 // lantern: banded pool of orange light
 vec3 dl=uLampPos-vW; float r=length(dl)/uLampR; float fl=1.+.04*sin(uTime*13.)+.03*sin(uTime*21.);
 float at=(1.-r/fl)+wob*.35; float fac=smoothstep(-.12,.02,dot(N,normalize(dl))+wob*.4);
 float bands=smoothstep(.10,.13,at)*.22+smoothstep(.36,.39,at)*.30+smoothstep(.62,.65,at)*.38;
 if(face){bands=smoothstep(-.05,.85,1.-r/fl)*.95; fac=smoothstep(-.45,.55,dot(sN,normalize(dl)));}
 light+=vec3(1.18,.66,.30)*bands*fac*uNight;
 if(k==16)light=mix(mix(vec3(.66,.60,.78),vec3(1.02,.97,.92),lit),vec3(1.03,.98,.92),.25);
 if(k==8){ // the nose gets a drawn contour where it turns away from us
  float nm=smoothstep(.112,.124,vLoc.z)*smoothstep(.034,.026,abs(vLoc.x))*smoothstep(-.066,-.056,vLoc.y)*smoothstep(.03,.0,vLoc.y); c=mix(c,vec3(.24,.08,.14),nm*(1.-smoothstep(.10,.26,dot(N,V)))*.85);}
 vec3 o=mix(c*light,c,emit);
 // aerial haze
 float hz=smoothstep(15.,62.,dist); vec3 hc=mix(vec3(.98,.86,.76),vec3(.24,.30,.62),uNight);
 o=mix(o,hc,hz*.62*(1.-emit*.7));
 oCol=vec4(o,1.); oNrm=vec4(normalize(mat3(viewMatrix)*N)*.5+.5,k==7?-vTag.y:vTag.y);
}`;

export function toonMaterial(map?: THREE.Texture) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, lights: true, side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {uMap: {value: null}}]),
  });
  Object.assign(m.uniforms, shared);
  m.uniforms.uMap = {value: map ?? null};
  return m;
}

const quadVert = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

const inkFrag = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC,tN,tD; uniform vec2 uPx,uMoon; uniform mat4 uIPV; uniform vec3 uCam,uLampPos; uniform vec2 uLampS; uniform float uNear,uFar,uNight,uTime,uInk;
${NOISE}
float lin(vec2 u){float z=texture2D(tD,u).x*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
float blob(vec2 p,vec2 c,float r){return length((p-c)*vec2(1.,1.15))-r;}
float cloud(vec2 p){float d=blob(p,vec2(0.,0.),.20);d=min(d,blob(p,vec2(-.24,-.05),.15));d=min(d,blob(p,vec2(.23,-.03),.17));d=min(d,blob(p,vec2(.10,.10),.15));d=min(d,blob(p,vec2(-.42,-.10),.10));d=min(d,blob(p,vec2(.44,-.10),.11));return max(d,-(p.y+.15));}
vec3 sky(vec3 d){
 float el=asin(clamp(d.y,-1.,1.)), az=atan(d.x,-d.z); vec2 p=vec2(az,el);
 float w=(fbm(p*vec2(3.,9.))-.5)*.09;
 float t=el+w; t=mix(t,floor(t*11.)/11.,.55);
 vec3 day=mix(vec3(.99,.88,.76),vec3(.52,.84,.83),smoothstep(-.02,.22,t)); day=mix(day,vec3(.13,.60,.74),smoothstep(.20,.72,t));
 vec3 ngt=mix(vec3(.30,.34,.66),vec3(.10,.13,.40),smoothstep(0.,.35,t)); ngt=mix(ngt,vec3(.05,.06,.22),smoothstep(.3,.9,t));
 float st=smoothstep(.62,.64,fbm(p*vec2(3.5,22.)+3.)); day=mix(day,vec3(.93,.96,.90),st*.35*smoothstep(.15,.3,el));
 vec2 q=(p-vec2(-.03+uTime*.003,.20))*2.3; q+=(vn(q*16.)-.5)*.025; float c1=cloud(q)/2.3; vec2 q2=(p-vec2(-.34,.13))*3.4; float c2=cloud(q2+(vn(q2*16.)-.5)*.025)/3.4; vec2 q3=(p-vec2(.27,.31))*4.6; float c3=cloud(q3+(vn(q3*16.)-.5)*.03)/4.6;
 float c=min(c1,min(c2,c3)); float in1=smoothstep(.004,0.,c);
 float lo=min(cloud(q+vec2(-.03,-.055))/2.3,min(cloud(q2+vec2(-.03,-.055))/3.4,cloud(q3+vec2(-.03,-.055))/4.6)); float litc=smoothstep(.004,0.,lo+(vn(p*40.)-.5)*.012);
 vec3 cd=mix(vec3(.93,.78,.82),vec3(1.,.985,.94),litc); vec3 cn=mix(vec3(.22,.25,.54),vec3(.36,.42,.74),litc);
 day=mix(day,cd,in1);
 vec2 g=p*70.; vec2 id=floor(g); float s=h21(id); float sd=length(fract(g)-.5-(vec2(h21(id+3.),h21(id+8.))-.5)*.6);
 ngt+=step(.90,s)*smoothstep(.12*fract(s*77.)+.05,.0,sd)*(.6+.4*sin(uTime*3.+s*90.))*smoothstep(.02,.3,el);
 vec2 m=(p-uMoon)*vec2(cos(uMoon.y),1.); float md=length(m); ngt+=vec3(.16,.20,.34)*(smoothstep(.62,.60,md+w*.3)*.35+smoothstep(.40,.38,md+w*.3)*.35+smoothstep(.24,.22,md)*.4);
 ngt=mix(ngt,cn,in1*.92); float moon=smoothstep(.112,.108,md); ngt=mix(ngt,vec3(1.,.97,.86)*mix(.93,1.,step(.5,vn(m*28.))),moon);
 return mix(day,ngt,uNight);
}
void main(){
 vec2 uv=vUv; vec2 asp=vec2(uPx.y/uPx.x,1.);
 // hand wobble on the line, redrawn at 8 fps
 float bt=floor(uTime*8.); vec2 jit=(vec2(vn(uv*vec2(56.,100.)+bt*3.1),vn(uv*vec2(56.,100.)+bt*5.7+40.))-.5)*uPx*3.0;
 vec2 e=uv+jit; float d0=texture2D(tD,uv).x; vec3 col;
 float z=lin(e);
 if(d0>=.999999){vec4 a=uIPV*vec4(uv*2.-1.,1.,1.);col=sky(normalize(a.xyz/a.w-uCam));} else col=texture2D(tC,uv).rgb;
 float w=uInk*mix(1.35,.55,smoothstep(2.,24.,z))*(.75+.6*vn(uv*vec2(20.,34.)));
 vec4 n0=texture2D(tN,e); float zmin=z; float eg=0.;
 for(int i=0;i<8;i++){float a=float(i)*.785398; vec2 o=vec2(cos(a),sin(a))*uPx*w; vec4 n=texture2D(tN,e+o); float zz=lin(e+o); zmin=min(zmin,zz);
  float idd=step(.0031,abs(n.a-n0.a)); float dz=abs(zz-z)/min(zz,z); float nn=1.-dot(n.xyz*2.-1.,n0.xyz*2.-1.); nn-=.42*step(n.a,-.001)*step(n0.a,-.001); // cloth flows: no line at every bend
  float ds=smoothstep(.05,.12,dz); eg=max(eg,max(idd*step(.0008,dz+nn*.02),max(ds,smoothstep(.45,.8,nn)*step(z,30.)*.85)));}
 float far=smoothstep(16.,60.,zmin); vec3 ink=mix(vec3(.17,.06,.17),vec3(.05,.03,.14),uNight); ink=mix(ink,mix(vec3(.72,.55,.58),vec3(.12,.15,.40),uNight),far*.8);
 col=mix(col,ink,eg*mix(.95,.45,far));
 // lantern bloom
 float gd=length((uv-uLampS)*asp); float g=uNight*(smoothstep(.42,.0,gd)*.18+smoothstep(.13,.0,gd)*.35+exp(-gd*60.)*.5); col+=vec3(1.,.58,.22)*g*step(0.,uLampS.x+5.);
 gl_FragColor=vec4(col,1.);
}`;

const outFrag = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC,tD,tN; uniform vec3 uMove; uniform mat4 uIPV,uPrev; uniform vec2 uPx; uniform float uTime,uNight,uBlur;
${NOISE}
void main(){
 float d=texture2D(tD,vUv).x; vec4 w=uIPV*vec4(vec3(vUv,d)*2.-1.,1.); vec4 p=uPrev*vec4(w.xyz/w.w-uMove*step(1.,abs(texture2D(tN,vUv).a))*step(d,.99999),1.);
 vec2 v=(vUv-(p.xy/p.w*.5+.5))*uBlur; float l=length(v); v*=min(1.,.30/max(l,1e-5));
 vec3 c=vec3(0.); if(l<.0025)c=texture2D(tC,vUv).rgb; else {float s=0.; float j=h21(vUv*917.); for(int i=0;i<28;i++){float t=(float(i)+j)/28.-.5; c+=texture2D(tC,clamp(vUv+v*t,.001,.999)).rgb;s+=1.;} c/=s;}
 // grade: warmth, gentle contrast, paper tooth, vignette
 c=mix(c,c*c*(3.-2.*c),.22); float lum=dot(c,vec3(.3,.59,.11)); c=mix(vec3(lum),c,1.10);
 c*=1.+(vn(vUv*vec2(540.,960.))-.5)*.035+(fbm(vUv*vec2(26.,46.))-.5)*.05;
 float vg=length((vUv-.5)*vec2(.9,1.)); c*=1.-smoothstep(.40,.85,vg)*mix(.22,.55,uNight);
 gl_FragColor=vec4(c,1.);
}`;

export class ToonPipeline {
  renderer: THREE.WebGLRenderer; rt: THREE.WebGLRenderTarget; ink: THREE.WebGLRenderTarget;
  mInk: THREE.ShaderMaterial; mOut: THREE.ShaderMaterial; quad: THREE.Mesh; qs = new THREE.Scene(); qc = new THREE.Camera();
  constructor(canvas: HTMLCanvasElement, public w: number, public h: number, ss: number) {
    const r = (this.renderer = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true}));
    r.debug.checkShaderErrors = true;
    r.setPixelRatio(1); r.setSize(w, h, false); r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const W = Math.round(w * ss), H = Math.round(h * ss);
    this.rt = new THREE.WebGLRenderTarget(W, H, {count: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
    this.rt.textures[1].type = THREE.HalfFloatType; this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = THREE.NearestFilter;
    this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType);
    this.ink = new THREE.WebGLRenderTarget(W, H, {depthBuffer: false});
    const px = new THREE.Vector2(1 / W, 1 / H), u = (o: any) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, {value: v}]));
    this.mInk = new THREE.ShaderMaterial({vertexShader: quadVert, fragmentShader: inkFrag, depthTest: false, uniforms: {...u({tC: this.rt.textures[0], tN: this.rt.textures[1], tD: this.rt.depthTexture, uPx: px, uIPV: new THREE.Matrix4(), uLampS: new THREE.Vector2(-9, 0), uNear: .1, uFar: 200, uInk: 2.1 * ss}), uCam: shared.uCam, uMoon: shared.uMoon, uNight: shared.uNight, uTime: shared.uTime, uLampPos: shared.uLampPos}});
    this.mOut = new THREE.ShaderMaterial({vertexShader: quadVert, fragmentShader: outFrag, depthTest: false, uniforms: {...u({tC: this.ink.texture, tN: this.rt.textures[1], uMove: new THREE.Vector3(), tD: this.rt.depthTexture, uPx: px, uIPV: new THREE.Matrix4(), uPrev: new THREE.Matrix4(), uBlur: .8}), uNight: shared.uNight, uTime: shared.uTime}});
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mInk); this.quad.frustumCulled = false; this.qs.add(this.quad);
  }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, prevPV: THREE.Matrix4, lamp: THREE.Vector3 | null, move?: THREE.Vector3) {
    this.mOut.uniforms.uMove.value.copy(move ?? new THREE.Vector3());
    const r = this.renderer; cam.updateMatrixWorld();
    const pv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), ipv = pv.clone().invert();
    shared.uCam.value.copy(cam.position); shared.uLampPos.value.copy(lamp ?? new THREE.Vector3(0, -99, 0));
    this.mInk.uniforms.uNear.value = cam.near; this.mInk.uniforms.uFar.value = cam.far;
    this.mInk.uniforms.uIPV.value = ipv; this.mOut.uniforms.uIPV.value = ipv; this.mOut.uniforms.uPrev.value = prevPV;
    if (lamp) {const s = lamp.clone().project(cam); this.mInk.uniforms.uLampS.value.set(s.x * .5 + .5, s.y * .5 + .5);} else this.mInk.uniforms.uLampS.value.set(-9, 0);
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    this.quad.material = this.mInk; r.setRenderTarget(this.ink); r.render(this.qs, this.qc);
    this.quad.material = this.mOut; r.setRenderTarget(null); r.render(this.qs, this.qc);
    r.getContext().finish();
  }
}
