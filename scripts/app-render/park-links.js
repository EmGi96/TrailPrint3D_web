// The app link of every print spot, exactly as the national parks page makes it, for render-app.mjs:
//   node scripts/app-render/park-links.js <list.json>
const fs=require('fs'),vm=require('vm');const W=require('path').join(__dirname,'../../');
const g={innerWidth:1200,innerHeight:900,TextEncoder,btoa,document:{getElementById:()=>null}};g.window=g;vm.createContext(g);
vm.runInContext(fs.readFileSync(W+'places.js','utf8'),g);
const src=fs.readFileSync(W+'national-parks.js','utf8');const show=vm.runInContext('('+src.match(/function show\(spot\) \{[\s\S]*?\n    \}/)[0]+')',g);
const o=[];for(const r of JSON.parse(fs.readFileSync(W+'national-parks.json')))for(const s of r.spots)o.push({id:s.pic,url:g.Places.appLink({box:s.box,lat:(s.box[0]+s.box[1])/2,lon:(s.box[2]+s.box[3])/2},show(s))});
fs.writeFileSync(process.argv[2],JSON.stringify(o));console.log(o.length,o[0].url.length);
