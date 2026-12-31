// Streams Drive video to the page. The sign-in is saved because iOS stops idle workers.
const DRIVE="https://www.googleapis.com/drive/v3/files/", KEY="./__o7token", sizes=new Map();
let accessToken="";
const saveToken=async t=>{ accessToken=t; await (await caches.open("o7-drive")).put(KEY,new Response(t)); };
const readToken=async()=>accessToken || (accessToken=await (await (await caches.open("o7-drive")).match(KEY))?.text() || "");
self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("message",e=>{ if(e.data?.type!=="drive-token") return; const t=String(e.data.token||"");
  e.waitUntil(saveToken(t).catch(()=>{}).then(()=>e.ports?.[0]?.postMessage({type:"drive-token-ready",ok:!!t}))); });
const fail=(status,text)=>new Response(text,{status,headers:{"Content-Type":"text/plain"}});
async function stream(request,id){
  const token=await readToken();
  if(!token||!/^[\w-]{10,200}$/.test(id)) return fail(401,"Drive sign-in expired");
  const auth={Authorization:"Bearer "+token};
  let info=sizes.get(id);
  if(!info){ const r=await fetch(DRIVE+id+"?fields=size,mimeType&supportsAllDrives=true",{headers:auth}); if(!r.ok) return fail(r.status,"Drive error "+r.status); info=await r.json(); sizes.set(id,info); }
  const size=Number(info.size), m=/^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range")||"");
  let start=0, end=size-1;
  if(m){ if(m[1]){ start=Number(m[1]); if(m[2]) end=Math.min(Number(m[2]),end); } else start=Math.max(0,size-Number(m[2])); }
  const r=await fetch(DRIVE+id+"?alt=media&supportsAllDrives=true",{headers:{...auth,Range:`bytes=${start}-${end}`}});
  if(!r.ok) return fail(r.status,"Drive error "+r.status);
  const partial=m && r.status===206;
  const headers={"Content-Type":info.mimeType||"video/mp4","Accept-Ranges":"bytes","Content-Length":String(partial?end-start+1:size)};
  if(partial) headers["Content-Range"]=`bytes ${start}-${end}/${size}`;
  return new Response(r.body,{status:partial?206:200,headers});
}
self.addEventListener("fetch",e=>{
  const path=new URL(e.request.url).pathname;
  if(!path.includes("/__drive/")) return;
  e.respondWith(stream(e.request,decodeURIComponent(path.split("/__drive/")[1]||"")).catch(err=>fail(502,"Drive stream failed: "+err.message)));
});
