/* © 2026 GREEN-CBR. Все права защищены. t296u: разделы открываются тем же ключом доступа, что «Аналитика». */
(function(){
"use strict";
var C=window.CBR_KG_CFG||{base:"../",static:[],dyn:[]};
var ALPH="ABCDEFGHJKMNPQRSTUVWXYZ23456789", SK="cbr-ak", enc=new TextEncoder(), URLS={};
function norm(s){ s=String(s||"").toUpperCase(); var o=""; for(var i=0;i<s.length;i++){ if(ALPH.indexOf(s[i])>=0) o+=s[i]; } return o; }
function ub(b){ var s=atob(b), u=new Uint8Array(s.length); for(var i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
function $(id){ return document.getElementById(id); }
var store={ get:function(){ try{ return sessionStorage.getItem(SK)||localStorage.getItem(SK)||""; }catch(e){ return ""; } },
  set:function(k,rem){ try{ sessionStorage.setItem(SK,k); if(rem) localStorage.setItem(SK,k); }catch(e){} },
  clr:function(){ try{ sessionStorage.removeItem(SK); localStorage.removeItem(SK); }catch(e){} } };
window.CBR_KG={ url:function(n){ return URLS[n]||n; } };
async function gunzip(u8){
  if(typeof DecompressionStream==="undefined") throw new Error("old");
  var ds=new DecompressionStream("gzip"); var s=new Blob([u8]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function getJSON(u){ var r=await fetch(u+(u.indexOf("?")<0?"?":"&")+"t="+Date.now(),{cache:"no-store"}); if(!r.ok) throw new Error("net"); return r.json(); }
async function unwrap(key,v){
  var id=key.slice(0,5), w=null;
  for(var i=0;i<(v.w||[]).length;i++) if(v.w[i].i===id) w=v.w[i];
  if(!w) return null;
  var base=await crypto.subtle.importKey("raw",enc.encode(key),"PBKDF2",false,["deriveKey"]);
  var kek=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:ub(w.s),iterations:v.kdf.it},base,{name:"AES-GCM",length:256},false,["decrypt"]);
  try{ return await crypto.subtle.decrypt({name:"AES-GCM",iv:ub(w.n),additionalData:enc.encode("w1:"+w.i)},kek,ub(w.c)); }catch(e){ throw new Error("key"); }
}
async function openAll(key){
  if(key.length!==25) throw new Error("key");
  var names=C.static.concat(C.dyn.map(function(x){ return x[1]; }));
  var vs=await Promise.all(names.map(getJSON));
  var raw=await unwrap(key,vs[0]);
  if(!raw){ /* ключ выдан после этой выгрузки — обёртка есть в хранилище «Аналитики» */
    var a=await getJSON(C.base+"bpla/analytics/vault.json"); raw=await unwrap(key,a); if(!raw) throw new Error("key"); }
  var dk=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);
  var out=[];
  for(var i=0;i<vs.length;i++){
    var z; try{ z=await crypto.subtle.decrypt({name:"AES-GCM",iv:ub(vs[i].d.n),additionalData:enc.encode("d1")},dk,ub(vs[i].d.c)); }catch(e){ throw new Error("key"); }
    out.push(URL.createObjectURL(new Blob([await gunzip(new Uint8Array(z))],{type:"text/javascript"})));
  }
  return out;
}
function addScript(src){ return new Promise(function(ok,bad){ var s=document.createElement("script"); s.src=src; s.onload=ok; s.onerror=function(){ bad(new Error("net")); }; document.body.appendChild(s); }); }
var opened=false;
async function run(urls){
  for(var i=0;i<C.static.length;i++) await addScript(urls[i]);
  C.dyn.forEach(function(x,j){ URLS[x[0]]=urls[C.static.length+j]; });
  document.body.classList.remove("cbr-locked");
  var bar=document.querySelector("header"); if(bar && !$("kgout")){ var b=document.createElement("button"); b.type="button"; b.id="kgout"; b.textContent="Закрыть раздел на этом устройстве";
    b.addEventListener("click",function(){ store.clr(); location.reload(); }); bar.appendChild(b); }
  var ds=Array.prototype.slice.call(document.querySelectorAll('script[type="text/cbr-deferred"]'));
  for(var k=0;k<ds.length;k++){ var s=document.createElement("script"); s.textContent=ds[k].textContent; ds[k].parentNode.replaceChild(s,ds[k]); }
}
async function tryKey(k,rem,silent){
  if(opened) return;
  var key=norm(k); $("kgerr").textContent=silent?"":"Проверка…"; $("kggo").disabled=true;
  try{ var urls=await openAll(key); store.set(key,rem); $("kgerr").textContent=""; opened=true; await run(urls); }
  catch(e){ if(!silent) $("kgerr").textContent= e.message==="old"? "Браузер устарел: обновите его, чтобы открыть раздел." :
      e.message==="net"? "Не удалось загрузить раздел. Повторите позже." : "Ключ не подошёл или больше не действует."; }
  finally{ $("kggo").disabled=false; }
}
function init(){
  $("kgate").addEventListener("submit",function(ev){ ev.preventDefault(); tryKey($("kgk").value,$("kgrm").checked,false); });
  $("kgsh").addEventListener("change",function(){ $("kgk").classList.toggle("show",this.checked); });
  if(!(window.crypto&&crypto.subtle)){ $("kgerr").textContent="Нужен современный браузер (WebCrypto)."; return; }
  var s=store.get(); if(s) tryKey(s,false,true);
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
})();
