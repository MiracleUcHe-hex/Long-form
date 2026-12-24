// Usage: node render.js <framesDir> [t1,t2,... for stills]
const {chromium}=require('playwright');const [,,dir,st]=process.argv;const FPS=30,N=20*FPS,W=4;
(async()=>{const b=await chromium.launch();const jobs=st?[st.split(',').map(t=>[+t,`s_${t}`])]:Array.from({length:W},(_,w)=>Array.from({length:N},(_,i)=>i).filter(i=>i%W==w).map(i=>[i/FPS,String(i).padStart(4,'0')]));
await Promise.all(jobs.map(async j=>{const p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>console.log(e.message));await p.goto('file://'+__dirname+'/index.html');await p.evaluate(()=>document.fonts.load('800 40px M'));for(const [t,n] of j){await p.evaluate(t=>render(t),t);await p.screenshot({path:`${dir}/${n}.jpg`,quality:93,type:'jpeg'})}}));await b.close()})();
