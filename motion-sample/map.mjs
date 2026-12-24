// Builds map.js (country outlines + route) from world-atlas. Usage: node map.mjs <dir with node_modules>
import {createRequire} from 'module'; import fs from 'fs';
const r=createRequire(process.argv[2]+'/x.js');
const load=n=>r(n);
const g=await load('d3-geo'), t=await load('topojson-client');
const w=r('world-atlas/countries-50m.json'); const fc=t.feature(w,w.objects.countries);
const p=g.geoMercator().center([26,29]).scale(1000).translate([800,450]).clipExtent([[-300,-300],[1900,1200]]);
const path=g.geoPath(p); const c={Lagos:[3.38,6.52],Dubai:[55.27,25.2],London:[-.13,51.5]};
fs.writeFileSync('map.js','window.MAP='+JSON.stringify({land:fc.features.map(f=>({n:f.properties.name,d:path(f)})).filter(x=>x.d),pts:Object.fromEntries(Object.entries(c).map(([k,v])=>[k,p(v)]))}));
