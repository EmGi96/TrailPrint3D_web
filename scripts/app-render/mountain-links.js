// node mountain-links.js <mountains.json> <mountains.js> > mountains-links.json   (the page's own app settings)
const fs=require('fs'),z=require('zlib');let o;
new Function('Places','document',fs.readFileSync(process.argv[3],'utf8'))({el(){},start(x){o=x}},{});
console.log('['+JSON.parse(fs.readFileSync(process.argv[2])).map(r=>{const b=r.box,s=o.app(r);
return JSON.stringify({id:r.id,view:r.view,url:'https://app.trailprint3d.com/#map='+z.deflateRawSync(JSON.stringify({v:1,shape:s.shape,box:b,rotation:0,prefetch:true,view:[(b[0]+b[1])/2,(b[2]+b[3])/2,13],settings:s.settings,advanced:s.advanced,elements:s.elements,colors:s.colors||{}})).toString('base64url')})}).join(',\n')+']')
