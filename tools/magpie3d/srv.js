const http=require('http'),fs=require('fs'),path=require('path');
module.exports=(port,root)=>http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f;
 if(u==='/three.module.min.js') f=path.join(__dirname,'node_modules/three/build/three.module.min.js');
 else if(u==='/bird.js'||u==='/page.html'||u==='/scene.js') f=path.join(__dirname,u);
 else {f=path.join(root,u); if(f.endsWith('/')) f+='index.html';}
 const t={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.mp3':'audio/mpeg','.png':'image/png','.woff2':'font/woff2'};
 fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':t[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(port);
