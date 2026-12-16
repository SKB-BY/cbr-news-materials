/* © 2026 GREEN-CBR. Все права защищены. t299u: Новостная карта открыта; слой узлов Карты реестра
   подгружается только при сохранённом на устройстве ключе «Аналитики» (cbr-ak), иначе скрыт. */
(function(){
"use strict";
var ALPH="ABCDEFGHJKMNPQRSTUVWXYZ23456789", SK="cbr-ak", enc=new TextEncoder(), started=false;
function norm(s){ s=String(s||"").toUpperCase(); var o=""; for(var i=0;i<s.length;i++){ if(ALPH.indexOf(s[i])>=0) o+=s[i]; } return o; }
function ub(b){ var s=atob(b), u=new Uint8Array(s.length); for(var i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
function stored(){ try{ return sessionStorage.getItem(SK)||localStorage.getItem(SK)||""; }catch(e){ return ""; } }
async function gunzip(u8){ var ds=new DecompressionStream("gzip"); var s=new Blob([u8]).stream().pipeThrough(ds); return new Uint8Array(await new Response(s).arrayBuffer()); }
async function getJSON(u){ var r=await fetch(u+"?t="+Date.now(),{cache:"no-store"}); if(!r.ok) throw new Error("net"); return r.json(); }
async function unwrap(key,v){
  var id=key.slice(0,5), w=null;
  for(var i=0;i<(v.w||[]).length;i++) if(v.w[i].i===id) w=v.w[i];
  if(!w) return null;
  var base=await crypto.subtle.importKey("raw",enc.encode(key),"PBKDF2",false,["deriveKey"]);
  var kek=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:ub(w.s),iterations:v.kdf.it},base,{name:"AES-GCM",length:256},false,["decrypt"]);
  try{ return await crypto.subtle.decrypt({name:"AES-GCM",iv:ub(w.n),additionalData:enc.encode("w1:"+w.i)},kek,ub(w.c)); }catch(e){ return null; }
}
async function layer(key){
  if(key.length!==25 || typeof DecompressionStream==="undefined" || !(window.crypto&&crypto.subtle)) return;
  var v=await getJSON("../map/node_index.vault.json");
  var raw=await unwrap(key,v);
  if(!raw){ var a=await getJSON("../bpla/analytics/vault.json"); raw=await unwrap(key,a); }
  if(!raw) return;
  var dk=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);
  var z=await crypto.subtle.decrypt({name:"AES-GCM",iv:ub(v.d.n),additionalData:enc.encode("d1")},dk,ub(v.d.c));
  var url=URL.createObjectURL(new Blob([await gunzip(new Uint8Array(z))],{type:"text/javascript"}));
  await new Promise(function(ok){ var s=document.createElement("script"); s.src=url; s.onload=ok; s.onerror=ok; document.head.appendChild(s); });
}
function runDeferred(){
  if(started) return; started=true;
  var ds=Array.prototype.slice.call(document.querySelectorAll('script[type="text/cbr-deferred"]'));
  for(var k=0;k<ds.length;k++){ var s=document.createElement("script"); s.textContent=ds[k].textContent; ds[k].parentNode.replaceChild(s,ds[k]); }
}
async function go(){
  var key=norm(stored());
  if(key){ try{ await Promise.race([layer(key), new Promise(function(_,bad){ setTimeout(function(){ bad(new Error("t")); }, 20000); })]); }catch(e){} }
  runDeferred();
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",go); else go();
})();
