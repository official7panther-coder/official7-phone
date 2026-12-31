const DRIVE="https://www.googleapis.com/drive/v3/files/";
let accessToken="";
self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("message",e=>{ if(e.data?.type==="drive-token"){ accessToken=String(e.data.token||""); e.ports?.[0]?.postMessage({type:"drive-token-ready",ok:!!accessToken}); } });
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(!u.pathname.includes("/__drive/")) return;
  const id=decodeURIComponent(u.pathname.split("/__drive/")[1]||"");
  if(!accessToken||!/^[\w-]{10,200}$/.test(id)){ e.respondWith(new Response("Drive authorization expired",{status:401})); return; }
  const headers=new Headers();
  const range=e.request.headers.get("range"); if(range) headers.set("Range",range);
  headers.set("Authorization","Bearer "+accessToken);
  e.respondWith(fetch(DRIVE+encodeURIComponent(id)+"?alt=media&supportsAllDrives=true",{headers}).then(r=>{
    const out=new Headers(r.headers); out.set("Access-Control-Allow-Origin",location.origin); out.set("Accept-Ranges","bytes");
    return new Response(r.body,{status:r.status,statusText:r.statusText,headers:out});
  }).catch(err=>new Response("Drive stream failed: "+err.message,{status:502,headers:{"Content-Type":"text/plain"}})));
});
