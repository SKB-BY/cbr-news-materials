/* КОНТУР - I-OSINT BY — шапка (последнее обновление, актуально, СБОР ДАННЫХ, До следующего среза ЧЧ:ММ),
   справка по окрасу, субъективности и ОИ 5×5, честный таймер среза (t149u), разъяснение текущего значения при наведении (t72u, t83u, t113u, 14.11.2026);
   t136u-1 (16.11.2026): значки окраса и субъективности из разметки отчёта;
   t246u (04.12.2026): боковая выезжающая панель — меню переходов и кнопки управления, одна на все страницы. */
(function(){
"use strict";
var TZ="Europe/Minsk";
var BASE=(function(){ var s=document.currentScript; return s? s.src.replace(/news-map\/explain\.js.*$/,"") : "/cbr-news-materials/"; })();
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
// ---------- время Europe/Minsk ----------
var FMT=new Intl.DateTimeFormat("ru-RU",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false});
function nowMinsk(){ var p={}; FMT.formatToParts(new Date()).forEach(function(x){p[x.type]=x.value;}); return p.day+"."+p.month+"."+p.year+" "+(p.hour==="24"?"00":p.hour)+":"+p.minute; }
// ---------- шапка ----------
function pad2(n){ return (n<10?"0":"")+n; }
function fmtHM(ms){ if(ms<0) ms=0; var s=Math.floor(ms/1000); return pad2(Math.floor(s/3600))+":"+pad2(Math.floor((s%3600)/60)); }
function parseIso(s){ if(!s) return null; var d=new Date(s); return isNaN(d.getTime())?null:d; }
function parseAsof(s){
  var m=/^(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(s||"");
  if(!m) return parseIso(s);
  return new Date(Date.UTC(+m[3],+m[2]-1,+m[1],(+m[4]||0)-3,+m[5]||0,0));
}
function nextEvenExport(from){
  var d=from?new Date(from):new Date();
  var parts=new Intl.DateTimeFormat("en-GB",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).formatToParts(d);
  var p={}; parts.forEach(function(x){p[x.type]=x.value;});
  var y=+p.year, mo=+p.month, da=+p.day, h=+(p.hour==="24"?"0":p.hour), mi=+p.minute, se=+p.second;
  function mk(Y,M,D,H,Min){ return new Date(Date.UTC(Y,M-1,D,H-3,Min,0)); }
  var slots=[];
  for(var add=0; add<=1; add++){
    var dt=new Date(Date.UTC(y,mo-1,da+add,0,0,0));
    var Y=dt.getUTCFullYear(), M=dt.getUTCMonth()+1, D=dt.getUTCDate();
    for(var hh=0; hh<24; hh+=2){
      var mm=0; if(hh===20) mm=50; /* слот 20:00 ждёт конца окна 19:40–20:50 */
      slots.push(mk(Y,M,D,hh,mm));
    }
  }
  var now=mk(y,mo,da,h,mi); now.setUTCSeconds(se);
  for(var i=0;i<slots.length;i++){ if(slots[i].getTime()>now.getTime()) return slots[i]; }
  return slots[slots.length-1];
}
function fmtMinsk(dt){
  var parts=new Intl.DateTimeFormat("ru-RU",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(dt);
  var p={}; parts.forEach(function(x){p[x.type]=x.value;});
  return p.day+"."+p.month+"."+p.year+" "+(p.hour==="24"?"00":p.hour)+":"+p.minute;
}
function hmMinsk(dt){ return fmtMinsk(dt).slice(11); }
function nextTip(dt){
  var a=window.CBR_ASOF||{}, st=parseIso(a.next_cycle_at);
  return "Следующий срез — выход порции ожидается ~"+fmtMinsk(dt)+" "+TZ+
    (st? " (старт цикла "+hmMinsk(st)+" + типичная длительность "+(a.typical_cycle_min||"—")+" мин)" : "")+
    ". Время ориентировочное: порция выходит, когда цикл закончит сбор, ОИ 5×5 и проверки.";
}
// t149u: честный таймер. Цель — expected_export_at из asof.js (старт цикла + типичная длительность).
// После нуля: «СБОР ДАННЫХ — идёт цикл, выгрузка ожидается ~ЧЧ:ММ» (позже — «задерживается»),
// раз в 60 с перечитывается assets/asof.js; при новом срезе страница перезагружается. Отрицательного и «00:00» нет.
var ASOF_URL=(function(){ var s=document.querySelector('script[src*="assets/asof.js"]'); return s? s.src.split("?")[0] : BASE+"assets/asof.js"; })();
var lastPoll=0, polling=false;
function resolveNext(){
  var a=window.CBR_ASOF||{};
  return parseIso(a.expected_export_at)||parseIso(a.next_export)||nextEvenExport();
}
function pollAsof(){
  if(polling || Date.now()-lastPoll<60000) return;
  polling=true; lastPoll=Date.now();
  fetch(ASOF_URL+"?cb="+Date.now(),{cache:"no-store",credentials:"omit"}).then(function(r){ return r.ok? r.text() : ""; }).then(function(t){
    var m=/window\.CBR_ASOF\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(t||""); if(!m) return;
    var j=JSON.parse(m[1]); var cur=window.CBR_ASOF||{};
    if(j.as_of && j.as_of!==cur.as_of){ location.reload(); return; }
    window.CBR_ASOF=j;
  }).catch(function(){}).then(function(){ polling=false; });
}
function tickNext(){
  var el=document.getElementById("cbr-next-val");
  var box=document.getElementById("cbr-next");
  if(!el||!box) return;
  var nxt=resolveNext();
  var left=nxt.getTime()-Date.now();
  var lbl=box.firstChild;
  if(left>=60000){
    if(lbl && lbl.nodeType===3) lbl.nodeValue="До следующего среза ";
    el.textContent=fmtHM(left);
    box.classList.remove("cbr-next-wait");
    box.setAttribute("data-tipc", nextTip(nxt));
    return;
  }
  // время вышло (или осталось меньше минуты): цикл идёт, ждём новый срез
  if(lbl && lbl.nodeType===3) lbl.nodeValue="СБОР ДАННЫХ — идёт цикл, выгрузка ";
  el.textContent=(left>-15*60000? "ожидается ~" : "задерживается, ожидалась ~")+hmMinsk(nxt);
  box.classList.add("cbr-next-wait");
  box.setAttribute("data-tipc","Цикл сбора идёт: сбор, анализ, ОИ 5×5, перевод, проверки. Порция выйдет после проверок; страница проверяет новый срез раз в минуту и обновится сама. Ориентир: ~"+fmtMinsk(nxt)+" "+TZ+".");
  pollAsof();
}
function visits(){
  var mark=document.querySelector(".cbr-mark"); if(!mark) return;
  var logo=mark.querySelector("b"); if(!logo) return;
  logo.classList.add("cbr-logo");
  logo.setAttribute("tabindex","0");
  var pop=document.getElementById("cbr-visits-pop");
  if(!pop){ pop=document.createElement("div"); pop.id="cbr-visits-pop"; pop.className="cbr-visits-pop"; pop.hidden=true; pop.setAttribute("role","tooltip"); document.body.appendChild(pop); }
  logo.setAttribute("aria-describedby","cbr-visits-pop");
  var text="счётчик недоступен";
  pop.textContent=text;
  function place(){ var r=logo.getBoundingClientRect(); pop.style.left=Math.max(8,Math.round(r.left))+"px"; pop.style.top=Math.round(r.bottom+6)+"px"; }
  function show(){ pop.textContent=text; pop.hidden=false; place(); }
  function hide(){ pop.hidden=true; }
  logo.addEventListener("mouseenter",show);
  logo.addEventListener("mouseleave",function(e){ if(pop.contains(e.relatedTarget)) return; hide(); });
  logo.addEventListener("focus",show);
  logo.addEventListener("blur",hide);
  window.addEventListener("scroll",function(){ if(!pop.hidden) place(); },true);
  window.addEventListener("resize",function(){ if(!pop.hidden) place(); });
  // Один ключ на весь ресурс; +1 за каждую загрузку страницы. В подсказке только число, без IP.
  var url="https://countapi.mileshilliard.com/api/v1/hit/skb-by-github-io-cbr-news-materials-visits";
  fetch(url,{method:"GET",mode:"cors",credentials:"omit",cache:"no-store"}).then(function(r){
    if(!r.ok) throw new Error("http");
    return r.json();
  }).then(function(j){
    var n=j && j.value;
    if(n==null || isNaN(+n)) throw new Error("bad");
    text="Посещений: "+(+n).toLocaleString("ru-RU")+" (с 13.11.2026)";
    if(!pop.hidden) pop.textContent=text;
    sideVisits(text);   /* t246u: то же число в боковой панели (на телефоне нет наведения) */
  }).catch(function(){ text="счётчик недоступен"; if(!pop.hidden) pop.textContent=text; sideVisits("счётчик недоступен"); });
}
function chrome(){
  var el=document.getElementById("cbr-asof")||document.querySelector(".cbr-asof"); if(!el) return;
  var a=window.CBR_ASOF||{}; var last=a.as_of||el.getAttribute("data-asof")||"";
  var nxt=resolveNext();
  el.classList.add("cbr-asof");
  el.removeAttribute("title");
  el.innerHTML=
    '<span class="cbr-st" tabindex="0" data-tipc="Статус: идёт сбор данных к очередной порции новостей. Когда порция выйдет, «последнее обновление» сменится на время её выхода, и статус снова будет «СБОР ДАННЫХ» — сбор к следующей порции."><i class="dot-warn"></i>СБОР ДАННЫХ</span>'+
    '<span class="cbr-last" tabindex="0" data-tipc="Последнее обновление — дата и время выхода последней порции: выгрузки актуального отчёта и данных на страницы. Сведения на страницах — на это время.">последнее обновление <b>'+esc(last)+' '+TZ+'</b></span>'+
    '<span class="cbr-now" tabindex="0" data-tipc="Актуально — текущие дата и время Europe/Minsk по часам вашего устройства; обновляются на странице каждую секунду. Это не время сведений."><i class="dot-live"></i>актуально <b id="cbr-now">'+nowMinsk()+' '+TZ+'</b></span>'+
    '<span class="cbr-next" id="cbr-next" tabindex="0" data-tipc="'+esc(nextTip(nxt))+'">До следующего среза <b id="cbr-next-val">—</b></span>'+
    '<button type="button" class="cbr-help-btn" aria-expanded="false" aria-controls="cbr-help-pop">СПРАВКА</button>';
  var n=document.getElementById("cbr-now");
  tickNext();
  setInterval(function(){ n.textContent=nowMinsk()+" "+TZ; tickNext(); },1000);
  visits();
  var pop=document.createElement("div"); pop.id="cbr-help-pop"; pop.className="cbr-help-pop"; pop.hidden=true;
  pop.innerHTML='<div class="cbr-help-h">Справка: окрас, субъективность, ОИ 5×5 <button type="button" class="cbr-help-x" aria-label="закрыть">×</button></div>'+legendHtml();
  document.body.appendChild(pop);
  var btn=el.querySelector(".cbr-help-btn");
  function tog(v){ pop.hidden=!v; btn.setAttribute("aria-expanded",v?"true":"false"); }
  btn.addEventListener("click",function(e){ e.stopPropagation(); tog(pop.hidden); });
  pop.querySelector(".cbr-help-x").addEventListener("click",function(){ tog(false); });
  document.addEventListener("keydown",function(e){ if(e.key==="Escape") tog(false); });
  document.addEventListener("click",function(e){ if(!pop.hidden && !pop.contains(e.target)) tog(false); });
}
// ---------- шкалы ----------
var OKR=[[-2,"резко негативный","−1.0…−0.6","красный","var(--s-m2)"],[-1,"умеренно негативный","−0.5…−0.2","оранжевый","var(--s-m1)"],
         [0,"нейтральный","−0.1…+0.1","серый","var(--s-0)"],[1,"умеренно позитивный","+0.2…+0.5","светло-зелёный","var(--s-p1)"],
         [2,"резко позитивный","+0.6…+1.0","ярко-зелёный","var(--s-p2)"]];
function okrOf(k){ for(var i=0;i<OKR.length;i++) if(OKR[i][0]===+k) return OKR[i]; return null; }
function sgn(v){ v=+v; return (v>0?"+":v<0?"−":"")+Math.abs(v); }
function sgn1(v){ v=+v; return (v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(1); }
var SRC={"А":"официальный первоисточник","Б":"обычно надёжен","В":"иногда надёжен","Г":"обычно ненадёжен","Д":"оценить нельзя"};
var INF={"1":"точность не вызывает сомнений","2":"сведения от первоисточника, одной цепочки","3":"не от первоисточника, но согласуется с уже учтёнными материалами","4":"оценить нельзя","5":"сомнительно или противоречит уже подтверждённому"};
function status(c){ if(!c||c.length!==2) return ""; if(c[1]==="1") return "новость"; if(c[1]==="2"&&"АБВ".indexOf(c[0])>=0) return "утверждение"; return "слух"; }
function legendHtml(){
  var h='<div class="cbr-legend">';
  h+='<h4>Окрас</h4>';
  h+='<p>Окрас — тональность материала, упоминания или связи. Контур ставит Окрас по правилам на тексте материала (версия расчёта t60u-contour-1). Это не оценка человека.</p>';
  h+='<p>Шкала гибридная: категория, целое число −2…+2 и Sentiment Score −1.0…+1.0 с шагом 0.1. Края Sentiment Score: −1.0 — наиболее негативный, +1.0 — наиболее позитивный.</p>';
  h+='<table><tr><th></th><th>окрас</th><th>число</th><th>Sentiment Score</th><th>цвет</th></tr>';
  OKR.forEach(function(o){ h+='<tr><td><span class="cbr-sw" style="background:'+o[4]+'"></span></td><td>'+o[1]+'</td><td class="mono">'+sgn(o[0])+'</td><td class="mono">'+o[2]+'</td><td>'+o[3]+'</td></tr>'; });
  h+='</table>';
  h+='<p><b>Как считается.</b> Контур ищет в тексте признаки по словарю и считает Sentiment Score.</p>';
  h+='<ol>';
  h+='<li>Сумма весов = 2·сильные позитивные + позитивные + 2·сильные негативные + негативные.</li>';
  h+='<li>Если признаков нет, Sentiment Score = 0.</li>';
  h+='<li>Иначе Sentiment Score = (2·сильные позитивные + позитивные − 2·сильные негативные − негативные) / (сумма весов + 2).</li>';
  h+='<li>Без сильных признаков значение не дальше ±0.5: категория не выше «умеренно» (±1). Категории ±2 бывают только при сильных признаках.</li>';
  h+='<li>Значение ограничивается краями −1.0…+1.0 и округляется до одного знака. По нему ставится категория (таблица выше).</li>';
  h+='</ol>';
  h+='<p>Окрас материала — по заголовку и тексту материала. Окрас упоминания — по предложениям, где сущность названа (предложения соединяются и считается один Sentiment Score). Окрас связи — по предложению, где связь названа; на карте — среднее Sentiment Score по предложениям-основаниям этой связи. Для типа связи «санкции» значение не выше −0.6 (резко негативный); для типа «судебный спор» — не выше −0.2 (умеренно негативный).</p>';
  h+='<p class="ex"><b>Пример.</b> «В материале отмечен прорыв в разработке и проблема с комплектующими.» Признаки: 1 сильный позитивный («прорыв») и 1 негативный («проблема»). Сумма весов = 2·1 + 1 = 3. Sentiment Score = (2 − 1) / (3 + 2) = 0.2. Категория: умеренно позитивный (+1).</p>';
  h+='<p class="ex"><b>Пример.</b> «Компания получила контракт и сообщила об успешных испытаниях.» Признаки: 3 позитивных, сильных нет. Сумма весов = 3. Sentiment Score = 3 / (3 + 2) = 0.6, без сильных признаков ограничивается до +0.5. Категория: умеренно позитивный (+1), не резко позитивный.</p>';
  h+='<p class="ex"><b>Пример.</b> «Министерство опубликовало график учений на следующий месяц.» Признаков нет. Sentiment Score = 0. Категория: нейтральный (0).</p>';
  h+='<p>Как читать число: Sentiment Score — положение на шкале −1.0…+1.0; целое число −2…+2 и подпись — категория из таблицы.</p>';
  h+='<p class="m">Ограничения. Окрас ставит контур по правилам и словарю признаков, не человек. Слова вне словаря на расчёт не влияют. Окрас упоминания и связи считается не по всему материалу, а по предложению (предложениям), где они названы.</p>';
  h+='<h4>Субъективность / манипулятивность</h4>';
  h+='<p>Субъективность / манипулятивность — положение материала на шкале оценочной, восклицательной или перволичной подачи и заглавных слов в заголовке. Показывается число.</p>';
  h+='<p>Шкала 0…+1 с шагом 0.1. 0 — нижний край шкалы: субъективность / манипулятивность наименьшая. 1 — верхний край шкалы: субъективность / манипулятивность наибольшая. Промежуточное значение — положение материала между этими краями. Контур начинает с 0.1, поэтому у текста без признаков значение 0.1, а не 0.</p>';
  h+='<p><b>Как считается.</b> Контур считает значение по правилам на тексте материала (заголовок входит в текст; «!!!» и заглавные слова проверяются по заголовку):</p>';
  h+='<ol>';
  h+='<li>Начальное значение 0.1.</li>';
  h+='<li>+0.15 за каждое оценочное слово из словаря признаков (не более 4, то есть не более +0.60).</li>';
  h+='<li>+0.1, если в тексте два и более «!» или в заголовке есть «!!!».</li>';
  h+='<li>+0.15 за речь от первого лица по словарю признаков: «я считаю», «по моему мнению», «на мой взгляд», «мы считаем», «на мою думку», «I think», «in my view», «I believe», «we believe».</li>';
  h+='<li>+0.05, если в тексте два и более «?».</li>';
  h+='<li>+0.1, если в заголовке два и более слова из пяти и более заглавных букв.</li>';
  h+='<li>Не выше 1.0; результат округляется до одного знака.</li>';
  h+='</ol>';
  h+='<p class="ex"><b>Пример.</b> «Министерство опубликовало график учений на следующий месяц.» Признаков нет. Значение = 0.1.</p>';
  h+='<p class="ex"><b>Пример.</b> «Я считаю, что это блестящий триумф!!» Оценочные слова «блестящий» и «триумф» — +0.30; два «!» — +0.1; речь от первого лица «Я считаю» — +0.15. 0.1 + 0.30 + 0.1 + 0.15 = 0.65, после округления до одного знака — 0.7.</p>';
  h+='<p class="ex"><b>Пример.</b> Заголовок «СРОЧНО ВАЖНО», текст «Я считаю, это чудовищный позор и ужасный провал!! Что дальше? Кто ответит?» Четыре оценочных слова — +0.60; два «!» — +0.1; речь от первого лица — +0.15; два «?» — +0.05; два заглавных слова из пяти и более букв в заголовке — +0.1. 0.1 + 0.60 + 0.1 + 0.15 + 0.05 + 0.1 = 1.10, ограничивается до 1.0.</p>';
  h+='<p>Как читать число: показывается с одним знаком после запятой. Это положение на шкале 0…+1; отдельных категорий контур не ставит.</p>';
  h+='<p class="m">Ограничения. Субъективность / манипулятивность считает контур по правилам и словарю признаков, не человек. Оценочные слова и речь от первого лица учитываются только из словаря. Значение считается для материала в целом, не для отдельного упоминания или связи. Какие признаки сработали в конкретном материале, в контуре не записано.</p>';
  h+='<h4>ОИ 5×5</h4><p>Буква — надёжность источника: А — официальный первоисточник, Б — обычно надёжен, В — иногда надёжен, Г — обычно ненадёжен, Д — оценить нельзя. Цифра — достоверность сведений: 1 — точность не вызывает сомнений, 2 — сведения от первоисточника, одной цепочки, 3 — не от первоисточника, но согласуется с уже учтёнными материалами, 4 — оценить нельзя, 5 — сомнительно или противоречит уже подтверждённому.</p>';
  h+='<p><b>Первоначальная ОИ</b> — код на дату публикации. <b>ОИ со временем</b> — код после независимого подтверждения более поздними материалами. Статус: сведения 1 — «новость»; А2, Б2, В2 — «утверждение»; остальное — «слух».</p>';
  h+='<p class="m">Наведите курсор на значок ОИ, окраса или субъективности у материала — появится разъяснение его текущего значения и записанное основание. <a href="'+BASE+'OI_5x5.html">ОИ 5×5 — правила</a> · <a href="'+BASE+'oi-5x5/">цветная матрица</a></p></div>';
  return h;
}
// ---------- данные оснований ----------
var DATA=null, waiting=[];
function loadData(cb){ if(DATA){ cb(DATA); return; } waiting.push(cb); if(waiting.length>1) return;
  var s=document.createElement("script"); s.src=BASE+"news-map/explain_data.js?v=t72";
  s.onload=function(){ DATA=window.CBR_EXPLAIN_DATA||{S:[],H:{},U:{},X:{}}; waiting.splice(0).forEach(function(f){f(DATA);}); };
  s.onerror=function(){ DATA={S:[],H:{},U:{},X:{},err:1}; waiting.splice(0).forEach(function(f){f(DATA);}); };
  document.head.appendChild(s); }
function fnv(str){ var h=0x811c9dc5, b=new TextEncoder().encode(str); for(var i=0;i<b.length;i++){ h^=b[i]; h=Math.imul(h,0x01000193)>>>0; } return ("0000000"+h.toString(16)).slice(-8); }
function hashOf(el, D){ var h=el.getAttribute("data-h"); if(h) return h.slice(0,16); var u=el.getAttribute("data-u"); return u&&D.U[fnv(u)]||""; }
function S(D,i){ return i>=0? D.S[i] : ""; }
function q(s){ return "«"+esc(s)+"»"; }
function tipOI(el,D){
  var c=el.getAttribute("data-c"), k=el.getAttribute("data-k")||"0", h=hashOf(el,D), r=h&&D.H[h];
  var t='<b>'+(k==="1"?"ОИ со временем":"Первоначальная ОИ")+': '+esc(c)+'</b> — '+esc(status(c))+
        '<div>Буква '+esc(c[0])+' — надёжность источника: '+esc(SRC[c[0]]||"")+'.</div><div>Цифра '+esc(c[1])+' — достоверность сведений: '+esc(INF[c[1]]||"")+'.</div>';
  if(r && (k==="1"? r[3]===c : r[0]===c)){
    if(k==="1"){ var b=S(D,r[4]); t+='<div class="b"><u>Основание (evolved_basis)</u>: '+(b?q(b):"основание в таблице не записано")+'</div>'; }
    else { var bs=S(D,r[1]), bi=S(D,r[2]);
      t+='<div class="b"><u>Основание по источнику (initial_basis_source)</u>: '+(bs?q(bs):"основание в таблице не записано")+'</div>'+
         '<div class="b"><u>Основание по сведениям (initial_basis_info)</u>: '+(bi?q(bi):"основание в таблице не записано")+'</div>'; }
  } else t+='<div class="b">Основание к этому коду в таблице не записано.</div>';
  return t+'<div class="m">Основания — из таблицы ОИ (проход '+esc(fmtIso(D.oi_basis_as_of))+' Europe/Minsk).</div>';
}
function fmtIso(s){ if(!s) return ""; var m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s); return m? m[3]+"."+m[2]+"."+m[1]+" "+m[4]+":"+m[5] : s; }
function tipOkr(el,D){
  var k=el.getAttribute("data-s2"), s1=el.getAttribute("data-s1"), lvl=el.getAttribute("data-lvl")||"doc", ev=el.getAttribute("data-q")||"";
  var o=okrOf(k); if(!o) return "";
  var what={doc:"материала",rel:"связи",ment:"упоминания"}[lvl]||"материала";
  var t='<b>Окрас '+what+': '+o[1]+' ('+sgn(o[0])+')</b>'+(s1!=null&&s1!==""?' · Sentiment Score <b>'+sgn1(s1)+'</b>':"")+
        '<div>Категория «'+o[1]+'»: число '+sgn(o[0])+', Sentiment Score '+o[2]+', цвет — '+o[3]+'.</div>'+
        '<div>Окрас ставит контур по словарю признаков на тексте (версия t60u-contour-1). Для упоминания и связи — по предложению, где они названы. Пример: 1 сильный позитивный и 1 негативный признак дают Sentiment Score (2 − 1) / (3 + 2) = 0.2, категория «умеренно позитивный». Полное описание с примерами — кнопка «СПРАВКА».</div>';
  var nn=+(el.getAttribute("data-n")||0);
  if(ev) t+='<div class="b"><u>'+(lvl==="rel"&&nn>1?'Предложение-основание (одно из '+nn+', окрас связи — среднее по ним)':'Предложение-основание')+'</u>: '+q(ev)+'</div>';
  else if(lvl==="doc"){ var h=hashOf(el,D), x=h&&D.X[h];
    t+='<div class="b">Окрас материала вычислен контуром по правилам на тексте материала (t60u-contour-1); отдельная цитата-основание для окраса материала в контуре не записана.'+(x&&x[3]&&x[3].length?' Маркеры рисков в тексте: '+esc(x[3].join(", "))+'.':"")+'</div>'; }
  else t+='<div class="b">Окрас вычислен контуром по правилам на тексте; цитата-основание не записана.</div>';
  return t;
}
function tipSubj(el){
  var v=+el.getAttribute("data-v"); if(isNaN(v)) return "";
  var end = v<0.5? "ближе к нижнему краю шкалы (0 — субъективность / манипулятивность наименьшая)" : v>0.5? "ближе к верхнему краю шкалы (1 — субъективность / манипулятивность наибольшая)" : "середина шкалы между нижним краем 0 и верхним краем 1";
  return '<b>Субъективность / манипулятивность: '+v.toFixed(1)+'</b> (шкала 0…+1)<div>Значение '+v.toFixed(1)+' — '+end+'.</div>'+
         '<div>Контур считает значение по правилам на тексте материала: начало 0.1, надбавки за оценочные слова, «!», речь от первого лица, «?» и заглавные слова в заголовке; не выше 1.0, округление до одного знака. Пример: «Я считаю, что это блестящий триумф!!» — 0.1 + 0.30 + 0.1 + 0.15 = 0.65, после округления 0.7.</div>'+
         '<div class="b">Какие признаки сработали в этом материале, в контуре не записано. Полное описание с примерами — кнопка «СПРАВКА».</div>';
}
// ---------- подсказка ----------
var tip=null, cur=null;
function showTip(el){
  cur=el; var x=el.getAttribute("data-x");
  function render(D){ if(cur!==el) return;
    var h = el.hasAttribute("data-tipc") ? esc(el.getAttribute("data-tipc")) : x==="oi"? tipOI(el,D) : x==="okr"? tipOkr(el,D) : x==="subj"? tipSubj(el) : "";
    if(!h) return;
    if(!tip){ tip=document.createElement("div"); tip.className="cbr-tip"; tip.setAttribute("role","tooltip"); document.body.appendChild(tip); }
    tip.innerHTML=h; tip.style.display="block";
    var r=el.getBoundingClientRect(), w=tip.offsetWidth, hh=tip.offsetHeight, vw=document.documentElement.clientWidth, vh=document.documentElement.clientHeight;
    var left=Math.min(Math.max(6,r.left), vw-w-6), top=r.bottom+6; if(top+hh>vh-6) top=Math.max(6,r.top-hh-6);
    tip.style.left=left+"px"; tip.style.top=top+"px"; }
  if(x==="oi"||x==="okr") loadData(render); else render(DATA||{});
}
function hideTip(el){ if(cur===el){ cur=null; if(tip) tip.style.display="none"; } }
function target(e){ return e.target&&e.target.closest? e.target.closest("[data-x],[data-tipc]") : null; }
document.addEventListener("mouseover",function(e){ var t=target(e); if(t&&t!==cur) showTip(t); });
document.addEventListener("mouseout",function(e){ var t=target(e); if(t&&!(e.relatedTarget&&t.contains(e.relatedTarget))) hideTip(t); });
document.addEventListener("focusin",function(e){ var t=target(e); if(t) showTip(t); });
document.addEventListener("focusout",function(e){ var t=target(e); if(t) hideTip(t); });
window.addEventListener("scroll",function(){ if(cur) hideTip(cur); },true);
// ---------- значки для страниц ----------
var SC={"-2":"var(--s-m2)","-1":"var(--s-m1)","0":"var(--s-0)","1":"var(--s-p1)","2":"var(--s-p2)"};
var API={
  legendHtml:legendHtml, status:status, loadData:loadData,
  okrBadge:function(s2,s1,o){ o=o||{}; if(s2==null||s2==="") return ""; var c=okrOf(s2); if(!c) return "";
    return '<span class="cbr-b cbr-okr" tabindex="0" data-x="okr" data-s2="'+s2+'"'+(s1!=null?' data-s1="'+s1+'"':"")+(o.h?' data-h="'+esc(o.h)+'"':"")+(o.u?' data-u="'+esc(o.u)+'"':"")+(o.lvl?' data-lvl="'+o.lvl+'"':"")+(o.q?' data-q="'+esc(o.q)+'"':"")+' style="background:'+SC[String(s2)]+'">окрас '+sgn(s2)+(s1!=null?' ('+sgn1(s1)+')':"")+'</span>'; },
  subjBadge:function(v,o){ o=o||{}; if(v==null||v==="") return ""; return '<span class="cbr-b cbr-subj" tabindex="0" data-x="subj" data-v="'+v+'"'+(o.h?' data-h="'+esc(o.h)+'"':"")+'>субъективность '+(+v).toFixed(1)+'</span>'; },
  oiAttrs:function(code,k,h,u){ return ' tabindex="0" data-x="oi" data-c="'+esc(code)+'" data-k="'+(k?1:0)+'"'+(h?' data-h="'+esc(h)+'"':"")+(u?' data-u="'+esc(u)+'"':""); }
};
window.CBRX=API;
// ---------- актуальный отчёт: значки ОИ из выгрузки, окрас и субъективность ----------
function enhanceReport(){
  if(!/%D0%9E%D0%A2%D0%A7|ОТЧЁТ/.test(location.pathname+decodeURIComponent(location.pathname))) return;
  var main=document.querySelector(".cbr-doc"); if(!main) return;
  var d=document.createElement("details"); d.className="cbr-help-inline"; d.innerHTML='<summary>Справка: окрас, субъективность, ОИ 5×5</summary>'+legendHtml();
  var h1=main.querySelector("p"); if(h1&&h1.nextSibling) main.insertBefore(d,h1.nextSibling); else main.prepend(d);
  loadData(function(D){
    main.querySelectorAll("li").forEach(function(li){
      var a=li.querySelector("a[href^='http']"); if(!a) return; var u=a.getAttribute("href");
      var sp=[].slice.call(li.querySelectorAll("span[title^='ОИ 5×5:']")); if(!sp.length) return;
      sp.forEach(function(s,i){ var c=s.textContent.trim(); s.removeAttribute("title"); s.setAttribute("tabindex","0"); s.setAttribute("data-x","oi"); s.setAttribute("data-c",c);
        s.setAttribute("data-k", /ОИ со временем\s*$/.test((s.previousSibling&&s.previousSibling.textContent)||"")?"1":"0"); s.setAttribute("data-u",u); s.classList.add("cbr-oi"); });
      /* t136u-1: значки окраса и субъективности уже в разметке отчёта (public_export.okr_badge/subj_badge) — не дублируем */
      li.querySelectorAll("[data-x=okr],[data-x=subj]").forEach(function(b){ b.removeAttribute("title"); });
      if(li.querySelector("[data-x=okr]")) return;
      var h=D.U[fnv(u)], x=h&&D.X[h]; if(!x) return;
      var last=sp[sp.length-1], w=document.createElement("span"); w.innerHTML=" · "+API.okrBadge(x[1],x[0],{h:h})+" "+API.subjBadge(x[2],{h:h});
      last.parentNode.insertBefore(w,last.nextSibling);
    });
  });
}
// ---------- t246u (GREEN, 04.12.2026): боковая выезжающая панель — меню переходов и кнопки управления ----------
// Единый список разделов для всех страниц (группы раскрыты, сворачиваются по нажатию). Без JavaScript остаётся прежнее меню в шапке.
var SIDE_MENU=[
  {t:"Главная",i:"home",u:""},
  {g:"Отчёты и прогноз",i:"doc",items:[["Актуальный отчёт","%D0%90%D0%9A%D0%A2%D0%A3%D0%90%D0%9B%D0%AC%D0%9D%D0%AB%D0%99_%D0%9E%D0%A2%D0%A7%D0%81%D0%A2.html"],
    ["ИИД-100","iid/"],["Таймлайн сюжетов","iid/timeline/"],["Прогноз 15 суток","forecast/"],
    ["Почему: триггеры","forecast/WHY.html"],["Разборы прогноза","forecast/CASES.html"]]},
  {g:"Карты и связи",i:"map",items:[["Карта напряжённости","tension/"],["Новостная карта","news-map/"],["Карта реестра","map/"],["Граф связей","graph/"]]},
  {g:"ВПО",i:"key",items:[["ВПО (мир)","vpo/"]]},   /* t340u: закрытый раздел (по ключу доступа) */
  {g:"ТЭиТИ",i:"key",items:[["ТЭиТИ","teiti/"]]},   /* t385u: закрытый раздел (по ключу доступа) */
  {g:"БПЛА",i:"key",items:[["Аналитика","bpla/analytics/"]]},   /* t251u: закрытый раздел (по ключу доступа) */
  {g:"Реестр",i:"db",items:[["Программы DARPA","darpa-programs/"],["Разрыв упоминаний","data/mention_gap.html"]]},
  {g:"ОИ 5×5 и методика",i:"grid",items:[["ОИ 5×5","OI_5x5.html"],["Цветная матрица ОИ 5×5","oi-5x5/"],["Данные ОИ 5×5","data/oi5x5/"],
    ["Методика ИИД-100","iid/IID_METHOD.html"],["Формулы прогноза","forecast/FORMULAS.html"],["Аудит и ограничения","AUDIT.html"]]},
  {g:"Источники",i:"src",items:[["Источники сбора","SOURCES.html"],["Журнал подключений","INGEST_LOG.html"]]},
  {t:"Поиск",i:"search",u:"search.html"},
  {t:"Обратная связь",i:"chat",u:"https://github.com/SKB-BY/cbr-news-materials/issues/new/choose"}   /* t248u: GitHub Issues, без контактов */
];
var SIDE_ALT={"news-map/":["news-map/text.html","Текстовая версия"],   /* t313u/t319u: map/text.html, graph/text.html, iid/timeline/text.html не публикуются (шифрование) */
  "news-map/text.html":["news-map/","Интерактивная версия"]};
var ICO={home:"M3 11l9-7 9 7v9H15v-6H9v6H3z",doc:"M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7",map:"M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  db:"M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  grid:"M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",src:"M5 18.5h.01M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16",
  search:"M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4.2-4.2",menu:"M4 6h16M4 12h16M4 18h16",x:"M6 6l12 12M18 6L6 18",
  help:"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.9M12 17.2h.01",text:"M4 6h16M4 10h16M4 14h10M4 18h13",
  up:"M12 19V5M5 12l7-7 7 7",key:"M8 15a4 4 0 1 1 3.87-5H21v3h-2v3h-3v-3h-4.13A4 4 0 0 1 8 15z",chat:"M4 5h16v11H9l-5 4z",arr:"M6 9l6 6 6-6",item:"M9 6l6 6-6 6"};
function ico(n){ return '<svg class="cbr-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+ICO[n]+'"/></svg>'; }
function sideRel(){
  var p=location.pathname, b;
  try{ b=new URL(BASE,location.href).pathname; }catch(e){ b="/cbr-news-materials/"; }
  try{ p=decodeURIComponent(p); b=decodeURIComponent(b); }catch(e){}
  if(p.indexOf(b)===0) p=p.slice(b.length); else p=p.replace(/^\//,"");
  return p.replace(/(^|\/)index\.html$/,"$1").replace(/(^|\/)README\.html$/,"$1");
}
function sideUrl(u){ return /^https?:/.test(u)? u : BASE+u; }
function sideCur(u,rel){ var d=u; try{ d=decodeURIComponent(u); }catch(e){} return d===rel; }
function side(){
  if(document.getElementById("cbr-side")) return;
  var bar=document.querySelector(".cbr-bar"); if(!bar) return;
  var rel=sideRel(), root=document.documentElement, uid=0;
  function link(t,u,i,sub){ var on=sideCur(u,rel);
    return '<li><a class="cbr-side-it'+(on?' on':'')+'" href="'+esc(sideUrl(u))+'"'+(/^https?:/.test(u)?' target="_blank" rel="noopener"':'')+(on?' aria-current="page"':'')+(sub?'':' title="'+esc(t)+'"')+'>'+ico(i)+'<span class="cbr-side-lbl">'+esc(t)+'</span></a></li>'; }
  var h='<div class="cbr-side-head"><button type="button" class="cbr-side-tg" aria-controls="cbr-side" aria-expanded="false" aria-label="Развернуть меню" title="Развернуть меню">'+ico("menu")+'</button>'+
    '<a class="cbr-side-mark" href="'+esc(BASE)+'"><b>CBR</b><span>КОНТУР - I-OSINT BY</span></a>'+
    '<button type="button" class="cbr-side-tg cbr-side-x" aria-controls="cbr-side" aria-label="Закрыть меню" title="Закрыть меню">'+ico("x")+'</button></div>'+
    '<div class="cbr-side-body"><nav class="cbr-side-sec" aria-label="Разделы"><p class="cbr-side-h">Разделы</p><ul>';
  SIDE_MENU.forEach(function(m){
    if(!m.g){ h+=link(m.t,m.u,m.i); return; }
    var id="cbr-side-g"+(++uid), has=m.items.some(function(x){ return sideCur(x[1],rel); });
    h+='<li><button type="button" class="cbr-side-g'+(has?' has-on':'')+'" aria-expanded="true" aria-controls="'+id+'" title="'+esc(m.g)+'">'+ico(m.i)+
       '<span class="cbr-side-lbl">'+esc(m.g)+'</span><svg class="cbr-ico cbr-side-arr" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+ICO.arr+'"/></svg></button>'+
       '<ul class="cbr-side-sub open" id="'+id+'">';   /* все разделы раскрыты: каждая кнопка перехода видна сразу */
    m.items.forEach(function(x){ h+=link(x[0],x[1],"item",1); });
    h+='</ul></li>';
  });
  h+='</ul></nav><section class="cbr-side-sec cbr-side-ctl" aria-label="Управление"><p class="cbr-side-h">Управление</p><ul>';
  var alt=SIDE_ALT[rel];
  if(alt) h+=link(alt[1],alt[0],"text");
  h+='<li class="cbr-side-help"></li><li><button type="button" class="cbr-side-it cbr-side-up" title="Наверх страницы">'+ico("up")+'<span class="cbr-side-lbl">Наверх страницы</span></button></li></ul>'+
     '<form class="cbr-side-q" role="search" method="get" action="'+esc(sideUrl("search.html"))+'"><input type="search" name="q" placeholder="Поиск по сайту" aria-label="Поиск по сайту"><button type="submit">НАЙТИ</button></form></section>'+
     '<section class="cbr-side-sec cbr-side-st" aria-label="Состояние"><p class="cbr-side-h" style="margin-left:0">Состояние</p><div class="cbr-side-vis">Посещений: <b id="cbr-side-visits">—</b></div></section>'+
     '</div><div class="cbr-side-foot">© 2026 GREEN-CBR. Все права защищены.</div>';
  var aside=document.createElement("aside"); aside.id="cbr-side"; aside.className="cbr-side"; aside.setAttribute("aria-label","Меню КОНТУР"); aside.innerHTML=h;
  var bg=document.createElement("div"); bg.className="cbr-side-bg";
  var burger=document.createElement("button"); burger.type="button"; burger.className="cbr-burger"; burger.setAttribute("aria-controls","cbr-side");
  burger.setAttribute("aria-expanded","false"); burger.setAttribute("aria-label","Открыть меню"); burger.title="Меню"; burger.innerHTML=ico("menu");
  bar.insertBefore(burger,bar.firstChild);
  document.body.appendChild(bg); document.body.appendChild(aside);
  /* t248u: ссылка «Обратная связь» в подвале страниц, где её нет в шаблоне */
  try{ var FB="https://github.com/SKB-BY/cbr-news-materials/issues/new/choose";
    [].forEach.call(document.querySelectorAll("footer"),function(f){ if(f.querySelector('a[href*="/issues"]')) return;
      var a=document.createElement("a"); a.href=FB; a.target="_blank"; a.rel="noopener"; a.textContent="обратная связь";
      f.appendChild(document.createTextNode(" · ")); f.appendChild(a); }); }catch(e){}
  root.classList.add("cbr-side-on");
  // кнопки управления из шапки — в панель (обработчики сохраняются)
  var help=document.querySelector(".cbr-bar .cbr-help-btn"), slot=aside.querySelector(".cbr-side-help");
  if(help){ help.innerHTML=ico("help")+'<span class="cbr-side-lbl">Справка: окрас, ОИ 5×5</span>'; help.title="Справка: окрас, субъективность, ОИ 5×5"; slot.appendChild(help); }
  else slot.parentNode.removeChild(slot);
  // строка состояния (обновление, «актуально», таймер среза): на узком экране шапка её скрывает — переносим в панель
  var st=aside.querySelector(".cbr-side-st"), vis=aside.querySelector(".cbr-side-vis"), asof=document.getElementById("cbr-asof"), mark=document.createComment("cbr-asof");
  var mqN=window.matchMedia("(max-width:900px)"), mqR=window.matchMedia("(min-width:1024px)");
  if(asof){ asof.parentNode.insertBefore(mark,asof); }
  function placeAsof(){ if(!asof) return; if(mqN.matches){ if(asof.parentNode!==st) st.insertBefore(asof,vis); } else if(asof.parentNode!==mark.parentNode) mark.parentNode.insertBefore(asof,mark.nextSibling); }
  placeAsof();
  var tgs=[burger].concat([].slice.call(aside.querySelectorAll(".cbr-side-tg"))), isOpen=false, lastFocus=null;
  function setOpen(v,focusBack){
    isOpen=!!v; aside.classList.toggle("open",isOpen); bg.classList.toggle("on",isOpen);
    tgs.forEach(function(b){ if(!b.classList.contains("cbr-side-x")){ b.setAttribute("aria-expanded",isOpen?"true":"false"); b.setAttribute("aria-label",isOpen?"Закрыть меню":(b===burger?"Открыть меню":"Развернуть меню")); } });
    if(isOpen){ aside.setAttribute("role","dialog"); aside.setAttribute("aria-modal","true"); root.classList.toggle("cbr-side-lock",!mqR.matches);
      lastFocus=document.activeElement; var f=aside.querySelector(".cbr-side-it.on")||aside.querySelector(".cbr-side-x"); setTimeout(function(){ try{ f.focus({preventScroll:true}); }catch(e){} },30); }
    else { aside.removeAttribute("role"); aside.removeAttribute("aria-modal"); root.classList.remove("cbr-side-lock");
      if(focusBack!==false){ var b=mqR.matches? aside.querySelector(".cbr-side-tg") : burger; if(lastFocus&&lastFocus!==document.body&&document.contains(lastFocus)&&!aside.contains(lastFocus)) b=lastFocus; try{ b.focus({preventScroll:true}); }catch(e){} } }
  }
  tgs.forEach(function(b){ b.addEventListener("click",function(e){ e.stopPropagation(); setOpen(b.classList.contains("cbr-side-x")? false : !isOpen); }); });
  bg.addEventListener("click",function(){ setOpen(false); });
  document.addEventListener("keydown",function(e){
    if(!isOpen) return;
    if(e.key==="Escape"){ setOpen(false); return; }
    if(e.key==="Tab"){ var f=[].slice.call(aside.querySelectorAll("a[href],button,input")).filter(function(x){ return x.offsetParent!==null; }); if(!f.length) return;
      var a=f[0], z=f[f.length-1];
      if(e.shiftKey&&(document.activeElement===a||!aside.contains(document.activeElement))){ e.preventDefault(); z.focus(); }
      else if(!e.shiftKey&&(document.activeElement===z||!aside.contains(document.activeElement))){ e.preventDefault(); a.focus(); } }
  });
  [].slice.call(aside.querySelectorAll(".cbr-side-g")).forEach(function(g){ g.addEventListener("click",function(){
    var sub=document.getElementById(g.getAttribute("aria-controls"));
    if(mqR.matches&&!isOpen){ setOpen(true); g.setAttribute("aria-expanded","true"); sub.classList.add("open"); setTimeout(function(){ g.focus({preventScroll:true}); },40); return; }
    var v=g.getAttribute("aria-expanded")!=="true"; g.setAttribute("aria-expanded",v?"true":"false"); sub.classList.toggle("open",v); }); });
  aside.querySelector(".cbr-side-up").addEventListener("click",function(){ setOpen(false,false); window.scrollTo({top:0,behavior:"smooth"}); });
  if(help) help.addEventListener("click",function(){ if(isOpen) setOpen(false,false); });
  aside.addEventListener("click",function(e){ var a=e.target.closest&&e.target.closest("a[href]"); if(a&&isOpen&&a.getAttribute("href").indexOf("#")<0) setOpen(false,false); });
  function onMq(){ placeAsof(); if(isOpen) root.classList.toggle("cbr-side-lock",!mqR.matches); }
  [mqN,mqR].forEach(function(m){ if(m.addEventListener) m.addEventListener("change",onMq); else if(m.addListener) m.addListener(onMq); });
  sideVisits(window.__cbrVisitsText);
}
function sideVisits(t){ window.__cbrVisitsText=t; var e=document.getElementById("cbr-side-visits"); if(e&&t) e.textContent=String(t).replace(/^Посещений:\s*/,""); }
function init(){ chrome(); try{ side(); }catch(err){ if(window.console) console.warn("cbr-side",err); } enhanceReport(); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
})();

// ---------- t319u/t322u (GREEN, 18.12.2026): размытие экстремистских источников (как «Наша Нива») и защита ссылок на картах ----------
(function(){
  if(window.CBR_EXT) return;
  var _n1=atob("bmFzaGFuaXZhLmNvbQ=="), _n2=atob("bm4uYnk=");
  var HOSTS=[_n1,_n2,"unian.net","euronews.com","bbc.com","bbc.co.uk","dw.com"];
  var TGS={"operativnozsu":1,"escadrone":1,"nexta_tv":1,"zerkalo_io":1,"belsat":1,"euroradio":1,"radiosvaboda":1,"reformby":1,"mediazona_by":1,"viasna96":1,"flagshtok":1,"dw_belarus":1,"uniannet":1,"belamova":1,"belzhd_live":1};
  var IDS={"unian.net":1,"euronews-drones":1,"bbc-world":1,"dw.com-bpla":1,"tg:operativnozsu":1,"tg:escadrone":1,"tg:nexta_tv":1,"tg:zerkalo_io":1,"tg:belsat":1,"tg:euroradio":1,"tg:radiosvaboda":1,"tg:reformby":1,"tg:mediazona_by":1,"tg:viasna96":1,"tg:flagshtok":1,"tg:dw_belarus":1,"tg:uniannet":1,"tg:belamova":1,"tg:belzhd_live":1}; IDS[_n1]=1;
  function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
  function isExt(src,url){
    var s=String(src||"").trim().toLowerCase();
    if(s){
      if(IDS[s]) return true;
      if(s.indexOf("tg:")===0 && TGS[s.slice(3)]) return true;
      for(var i=0;i<HOSTS.length;i++){ if(s===HOSTS[i] || s.endsWith("."+HOSTS[i])) return true; }
    }
    var u=String(url||"").trim().toLowerCase();
    if(u){
      var m=u.match(/^https?:\/\/([^\/?#]+)/);
      var h=m?m[1].replace(/^www\./,""):"";
      if(h==="t.me"||h==="telegram.me"){
        var pm=u.match(/^https?:\/\/[^\/]+\/(?:s\/)?([a-z0-9_]+)/);
        if(pm && TGS[pm[1]]) return true;
      }else if(h){
        for(var j=0;j<HOSTS.length;j++){ if(h===HOSTS[j] || h.endsWith("."+HOSTS[j])) return true; }
      }
    }
    return false;
  }
  function blur(label){
    return '<span class="io-sp" role="button" tabindex="0" aria-pressed="false" aria-label="Источник скрыт — нажмите, чтобы показать" title="Нажмите, чтобы показать / скрыть">'+esc(label||"источник")+'</span>';
  }
  function gateUrl(base){ return (base||"../")+"iid/"; }
  if(typeof document!=="undefined"){
    if(!document.getElementById("t319u-ext-css")){
      var st=document.createElement("style"); st.id="t319u-ext-css";
      st.textContent=".io-sp{filter:blur(5px);background:rgba(140,150,160,.35);border-radius:3px;padding:0 .25em;cursor:pointer;user-select:none;-webkit-user-select:none;transition:filter .18s ease,background .18s ease}.io-sp:hover{background:rgba(140,150,160,.5)}.io-sp:focus-visible{outline:2px solid var(--accent,#3d8bfd);outline-offset:2px}.io-sp.on,.io-sp.io-sp-open{filter:none;background:rgba(140,150,160,.18);user-select:text;-webkit-user-select:text;cursor:pointer}";
      (document.head||document.documentElement).appendChild(st);
    }
    if(!window.__CBR_IO_TOGGLE_BOUND){
      window.__CBR_IO_TOGGLE_BOUND=true;
      function toggle(e){
        var t=e.target&&e.target.closest&&e.target.closest(".io-sp");
        if(!t) return;
        if(e.type==="keydown"&&e.key!=="Enter"&&e.key!==" ") return;
        e.preventDefault();
        e.stopPropagation();
        var on=!(t.classList.contains("on")||t.classList.contains("io-sp-open"));
        t.classList.toggle("on",on);
        t.classList.toggle("io-sp-open",on);
        t.setAttribute("aria-pressed",on?"true":"false");
        t.setAttribute("aria-label",on?"Источник показан — нажмите, чтобы скрыть":"Источник скрыт — нажмите, чтобы показать");
      }
      document.addEventListener("click",toggle);
      document.addEventListener("keydown",toggle);
    }
  }
  window.CBR_EXT={isExt:isExt,blur:blur,gateUrl:gateUrl};
})();

/* t332u (GREEN 19.12.2026, правило о понятных терминах): узкие термины на страницах КОНТУР - I-OSINT BY
   получают пояснение простым языком — пунктирное подчёркивание, всплывающее пояснение по наведению, фокусу и
   нажатию (в том числе на телефоне) — и сворачиваемый «Словарь терминов простым языком» внизу страницы.
   Разметка исходного HTML не меняется: термины отмечаются в браузере, поэтому проверки среза не затрагиваются.
   Определения взяты из кода и методики проекта (FORMULAS.md, IID_METHOD.md, страница ОИ 5×5). */
(function(){
"use strict";
try{
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
var W="A-Za-zА-Яа-яЁёІіЎў0-9_";
// [ключ, название в словаре, регулярное выражение (без границ), пояснение, группа]
var T=[
["brier","Brier (оценка Брайера)","Brier(?!\\s+Skill)","Среднее значение квадрата разности между предсказанной вероятностью события (от 0 до 1) и фактическим исходом (1 — событие произошло, 0 — не произошло). Диапазон от 0 (безошибочный прогноз) до 1 (максимальная ошибка); при постоянном прогнозе 0,5 значение равно 0,25. Чем меньше значение, тем выше точность прогноза.","Прогноз"],
["bssbest","BSS_best","BSS_best","Выигрыш модели по ошибке Brier относительно сильнейшей из трёх простых баз: климатологии, константы и инерции. Больше нуля — модель точнее лучшей простой базы.","Прогноз"],
["bss","BSS (индекс качества Брайера)","BSS","BSS — индекс качества Брайера: относительное уменьшение оценки Брайера модели по сравнению с базовым (климатологическим) прогнозом; положительное значение означает, что модель точнее базового прогноза, 0 — на уровне базового, отрицательное — хуже.","Прогноз"],
["dbrier","ΔBrier","Δ\\s?Brier","Разница ошибок: Brier простой базы минус Brier модели. Плюс означает, что модель ошибается меньше базы.","Прогноз"],
["auc","AUC (различимость сигналов)","AUC","Показывает, насколько хорошо модель отличает случаи, когда всплеск был, от случаев, когда его не было. 0,5 — как случайное угадывание, 1 — идеальное разделение.","Прогноз"],
["wf","walk-forward (проверка на истории)","walk-forward","Проверка на истории «шаг за шагом»: каждый месяц модель обучается заново только на данных, известных к началу этого месяца, и прогнозирует этот месяц. Так проверяется, как модель работала бы в прошлом, не зная будущего.","Прогноз"],
["clim","климатология","[Кк]лиматологи(?:я|и|ю|ей)|климат\\.","Простой прогноз для сравнения: частота события для этой темы за прошлые 365 суток («как бывало обычно за прошлый год»).","Прогноз"],
["const","константа (простая база)","константа","Простая база для сравнения: прогноз всегда одной и той же вероятностью, равной общей частоте события.","Прогноз"],
["pers","инерция (простая база)","инерция","Простая база для сравнения: частота события при том же недавнем состоянии — было ли событие за последние 7 суток.","Прогноз"],
["p50","p≥50 % (доля сбывшихся сигналов)","[pр]\\s?≥\\s?50\\s?%","Доля сбывшихся среди прогнозов с вероятностью 50 % и выше. Знаменатель — число именно таких прогнозов, а не всех проверок.","Прогноз"],
["ci","ДИ (доверительный интервал)","ДИ","Доверительный интервал — диапазон, в котором с заданной уверенностью (здесь 95 %) находится истинное значение с учётом случайного разброса данных.","Прогноз"],
["wilson","интервал Уилсона","Уилсона","Способ рассчитать доверительный интервал для доли (процента); надёжен и при небольшом числе наблюдений.","Прогноз"],
["boot","блочный бутстрэп","бутстрэп[а-я]*","Способ оценить разброс результата: много раз пересчитывают его на выборках из кусков (блоков) истории по 15 суток подряд и смотрят, в каких пределах меняется ответ.","Прогноз"],
["recall","полнота","[Пп]олнота","Доля всех случившихся всплесков, которые прогноз заранее отметил вероятностью 50 % и выше.","Прогноз"],
["calib","калибровка","[Кк]алибровк[а-я]*","Проверка, совпадает ли обещанная вероятность с фактической частотой: если прогнозы «30 %» сбывались примерно в 30 % случаев, модель откалибрована.","Прогноз"],
["bin","бин (интервал вероятностей)","[Бб]ин(?:ы|ов|е|а|ам|ами)?(?![а-яё])","Бин — интервал вероятностей (например, от 0,5 до 0,6). По каждому бину сравнивают обещанную вероятность и фактическую частоту; при n < 50 бин скрыт, потому что данных мало.","Прогноз"],
["platt","калибровка Платта","Платт[а-я]*","Поправка, которая подгоняет вероятности модели так, чтобы они лучше совпадали с фактической частотой событий.","Прогноз"],
["w1","W1 (окно 1–3 суток)","W1","Окно прогноза: от 1 до 3 суток после дня расчёта.","Прогноз"],
["w2","W2 (окно 4–7 суток)","W2","Окно прогноза: от 4 до 7 суток после дня расчёта.","Прогноз"],
["w3","W3 (окно 8–15 суток)","W3","Окно прогноза: от 8 до 15 суток после дня расчёта. Для GDELT и рынков это окно не публикуется.","Прогноз"],
["dm2","Д-N (через N суток)","Д-\\d+","Через сколько суток от дня расчёта наступает указанная дата: «Д-2» — через 2 суток, «сегодня» — в день расчёта, «завтра» — на следующий день.","Прогноз"],
["lift","lift (во сколько раз выше обычного)","[Ll]ift","Во сколько раз вероятность прогноза выше обычной частоты события для этой темы. ×1,5 — в полтора раза выше обычного; меньше 1 — ниже обычного.","Прогноз"],
["robust","робастный (устойчивый)","[Рр]обастн[а-я]*","Устойчивый к малым числам: при расчёте знаменатель немного сглаживается, чтобы редкие случаи не давали чрезмерно большого роста.","Прогноз"],
["ewma","EWMA (скользящее среднее с упором на свежее)","EWMA(?:-\\d+)?","Экспоненциально взвешенное скользящее среднее: недавние сутки учитываются сильнее давних. EWMA-60 — такое сглаживание с характерным сроком около 60 суток, показывает недавний уровень.","Прогноз"],
["pct","перцентиль","перцентил[а-я]*","90-й перцентиль — уровень, выше которого были только 10 % прошлых значений. Если показатель выше него, это необычно высокий уровень.","Прогноз"],
["q90","Q90 (90-й перцентиль)","Q90","90-й перцентиль: уровень, выше которого были только 10 % прошлых значений.","Прогноз"],
["impulse","импульс доли","импульс","Изменение доли негативных материалов за последние 7 суток по сравнению с 90 сутками: минус — доля снизилась, плюс — выросла.","Прогноз"],
["logit","логит","логит[а-я]*","Математическое преобразование вероятности, удобное для расчёта модели; читателю важен итог — сама вероятность.","Прогноз"],
["proxy","прокси (косвенный показатель)","прокси","Косвенный показатель, который заменяет нужную величину: «прокси ИИД-100» — доля негативных материалов среди всех материалов за 7 суток.","Прогноз"],
["gdelt","GDELT","GDELT","Открытая мировая база событий, автоматически извлечённых из новостей. Здесь используются конфликтные события.","Источники данных"],
["cameo","CAMEO (кодировка событий)","CAMEO","Международная кодировка типов событий; коды 14–20 обозначают конфликтные действия (протесты, угрозы, применение силы и т. п.).","Источники данных"],
["goldstein","шкала Голдстейна","Goldstein","Шкала Голдстейна — оценка события от −10 (самые конфликтные) до +10 (самые сотрудничающие).","Источники данных"],
["hapi","HDX HAPI","HDX HAPI|(?<![A-Za-z])HAPI(?![A-Za-z])","Гуманитарная платформа данных Управления ООН по координации гуманитарных вопросов. Здесь собирается только как фон и в модель не входит.","Источники данных"],
["acled","ACLED","ACLED","Открытая база данных о вооружённых конфликтах и протестах. Прямой доступ не используется; фон берётся через HDX HAPI.","Источники данных"],
["fred","FRED","FRED","Открытая база экономических данных Федерального резервного банка Сент-Луиса (США): нефть Brent, S&P 500, VIX.","Источники данных"],
["ecb","ECB (ЕЦБ)","ECB","Европейский центральный банк; из его открытого портала данных берётся курс EUR/USD.","Источники данных"],
["nbrb","НБРБ","НБРБ","Национальный банк Республики Беларусь; источник официальных курсов USD, EUR и RUB к белорусскому рублю.","Источники данных"],
["cbrf","ЦБ РФ","ЦБ РФ","Банк России; источник официального курса USD/RUB.","Источники данных"],
["vix","VIX (индекс волатильности)","VIX(?:CLS)?","Индекс ожидаемых колебаний американского фондового рынка; его часто называют «индексом страха».","Источники данных"],
["sp","S&P 500","S&P 500","Фондовый индекс 500 крупнейших компаний США.","Источники данных"],
["brent","Brent","Brent","Марка нефти, служащая мировым ориентиром цены.","Источники данных"],
["asof","as_of (данные на дату)","as_of","Дата, на которую есть последние данные этого ряда или этой таблицы.","Источники данных"],
["sla","SLA (норматив свежести)","SLA","Здесь — ориентир свежести данных: до 3 суток — актуально, 4–10 суток — умеренный лаг, больше 10 суток — повышенный лаг.","Источники данных"],
["lag","лаг (отставание данных)","лаг(?:а|у|ом|е)?(?![а-яё])","На сколько суток последние данные ряда отстают от даты расчёта.","Источники данных"],
["api","API","API","Программный интерфейс: способ, которым программа автоматически получает данные с сайта источника.","Источники данных"],
["iid","ИИД (Индекс информационного давления)","ИИД(?:-100)?","Индекс информационного давления на Республику Беларусь: насколько неблагоприятная повестка складывается в собранных открытых источниках. Шкала 0–100, где 100 — максимальное давление.","Индекс ИИД-100"],
["m30","M30","M30","Число материалов о Беларуси за 30 суток перед расчётными; из него считается обычный суточный объём B = M30 / 30.","Индекс ИИД-100"],
["kv","kV (объём)","kV","Составляющая «Объём»: насколько число материалов о Беларуси за сутки выше обычного суточного объёма.","Индекс ИИД-100"],
["ko","kO (окрас)","kO","Составляющая «Окрас»: средняя степень негативности материалов о Беларуси за сутки.","Индекс ИИД-100"],
["ks","kS (субъективность)","kS","Составляющая «Субъективность»: средняя субъективность (оценочность) негативных материалов о Беларуси.","Индекс ИИД-100"],
["kr","kR (вес по ОИ)","kR","Составляющая «Вес по ОИ»: средний вес негативных материалов с учётом надёжности источника, достоверности сведений, охвата и категории источника.","Индекс ИИД-100"],
["kc","kC (согласованность)","kC","Составляющая «Согласованность»: доля негативных материалов, сюжет которых за 24 часа освещали не менее 3 разных издательских семей.","Индекс ИИД-100"],
["shingle","шинглы","шингл[а-я]*","Короткие цепочки из нескольких соседних слов текста; по совпадению таких цепочек материалы объединяются в сюжеты.","Индекс ИИД-100"],
["tfidf","TF-IDF","TF-IDF","Способ сравнить тексты по словам: редкие слова получают больший вес, чем частые.","Индекс ИИД-100"],
["hash","хэш (цифровой отпечаток)","[Хх]эш[а-я]*","Короткий цифровой отпечаток данных: если данные изменились, отпечаток тоже меняется. По нему проверяют, что расчёт сделан на тех же данных.","Индекс ИИД-100"],
["corr","корреляция","[Кк]орреляци[а-я]*","Совпадение по времени или совместное изменение двух величин. Корреляция не доказывает, что одно вызвало другое.","Индекс ИИД-100"],
["oi","ОИ 5×5","ОИ(?=\\s?5×5)","Буквенно-цифровой код оценки: буква А–Д — надёжность источника, цифра 1–5 — достоверность сведений. Это две независимые шкалы.","Оценка материалов"],
["okr","окрас","[Оо]крас[а-я]*","Оценка тона материала от −2 (резко негативный) до +2 (резко позитивный); 0 — нейтральный. Ставится по словарю признаков в тексте.","Оценка материалов"],
["subj","субъективность","[Сс]убъективност[а-я]*","Оценка оценочности и манипулятивности текста по шкале от 0 до 1: чем выше, тем больше оценочных слов и эмоциональных признаков.","Оценка материалов"],
["osint","OSINT","(?<!I-)OSINT","Open Source Intelligence — поиск и анализ сведений из открытых источников: новостей, официальных сайтов, публикаций.","Общие термины"],
["dedup","дедубликация","дедубликац[а-я]*","Удаление повторов: одна и та же новость, опубликованная несколько раз, учитывается один раз.","Общие термины"],
["alias","алиас (другое имя)","алиас[а-я]*","Другое имя, сокращение или написание той же организации, лица или места.","Общие термины"],
["crawl","Crawl-delay","Crawl-delay","Пауза между запросами к сайту, которую сайт просит соблюдать в файле robots.txt.","Общие термины"],
["darpa","DARPA","DARPA","Агентство перспективных оборонных исследований Министерства обороны США.","Общие термины"],
["force","силовая раскладка","силов(?:ая|ой)(?= \\(|<|$| )","Расположение узлов графа, при котором связанные узлы притягиваются, а остальные отталкиваются, пока картина не уравновесится.","Граф связей"],
["d3","d3-force-3d","d3-force-3d","Программа расчёта силовой раскладки графа, в том числе в объёме (3D).","Граф связей"],
["btw","betweenness (посредничество)","betweenness","Посредничество: через сколько кратчайших путей между другими узлами проходит этот узел. Чем больше, тем чаще узел «связывает» разные части графа.","Граф связей"],
["pr","PageRank (влияние узла)","PageRank","Оценка влияния узла: узел важнее, если на него ссылаются важные или многочисленные соседи.","Граф связей"],
["louvain","Louvain (поиск кластеров)","Louvain","Метод, который делит граф на кластеры (сообщества) — группы узлов, связанных между собой плотнее, чем с остальными.","Граф связей"],
["cluster","кластер (группа узлов)","[Кк]ластер(?:ы|ов|а|е|ам)?(?![а-яё])","Группа узлов графа, связанных между собой плотнее, чем с остальными.","Граф связей"],
["graphml","GraphML","GraphML","Формат файла для графов, который открывают программы анализа сетей.","Граф связей"],
["csv","CSV","CSV","Таблица в текстовом файле, открывается в Excel и подобных программах.","Форматы файлов"],
["json","JSON","JSON","Текстовый формат структурированных данных для программ.","Форматы файлов"]
];
// Исключения: окрас/субъективность не трогаем там, где уже есть справка со значками.
var parts=[], map={};
T.forEach(function(t,i){ parts.push("("+t[2].replace(/\((?!\?)/g,"(?:")+")"); map[i]=t; }); /* внутренние группы шаблонов — незахватывающие */
var RX;
try{ RX=new RegExp("(^|[^"+W+"])(?:"+parts.join("|")+")(?!["+W+"])","g"); }
catch(e){ RX=new RegExp("(^|[^"+W+"])(?:"+parts.join("|")+")(?!["+W+"])","g"); }
// без lookbehind (старые браузеры): убрать (?<=/ ) из шаблонов
if(!RX){}
var found={};
var SKIP="script,style,noscript,textarea,svg,code,pre,option,select,.term-tip,.t332-gloss,.cbr-tip,.fh-tip,.ha-tip,.hc-tip,.cbr-bar,.cbr-side,#kgate,.io-sp,[contenteditable]";
function skipText(n){
  var p=n.parentElement; if(!p) return true;
  if(p.closest(SKIP)) return true;
  if(p.closest(".cbr-help-inline") && !p.closest(".t332-gloss")) return false;
  return false;
}
function processNode(n){
  var s=n.nodeValue; if(!s || s.length<2) return;
  if(skipText(n)) return;
  RX.lastIndex=0; var m, last=0, frag=null, guard=0;
  while((m=RX.exec(s)) && guard++<500){
    var gi=-1; for(var i=2;i<m.length;i++){ if(m[i]!==undefined){ gi=i-2; break; } }
    if(gi<0) continue;
    var t=map[gi], start=m.index+m[1].length, end=RX.lastIndex;
    if(t[0]==="const"||t[0]==="pers"){ var before=s.slice(Math.max(0,start-2),start), after=s.slice(end,end+2);
      if(before!=="/ " || (t[0]==="const" && after!==" /") || (t[0]==="pers" && !/^(\)|;|$|\s)/.test(after) && after!=="")){ continue; } }
    if(t[0]==="force"){ var nx=s.charAt(end); if(nx && nx!==" " && nx!=="(") { continue; } }
    if(end<=start){ RX.lastIndex=start+1; continue; }
    var txt=s.slice(start,end);
    // константа/инерция: шаблоны с lookbehind могли не сработать — проверяем соседей
    if(!frag) frag=document.createDocumentFragment();
    if(start>last) frag.appendChild(document.createTextNode(s.slice(last,start)));
    var sp=document.createElement("span");
    sp.className="term-tip"; sp.setAttribute("tabindex","0"); sp.setAttribute("data-t332",t[0]);
    sp.setAttribute("aria-label",txt+": "+t[3]);
    sp.textContent=txt;
    frag.appendChild(sp); found[t[0]]=(found[t[0]]||0)+1;
    last=end;
  }
  if(frag){ if(last<s.length) frag.appendChild(document.createTextNode(s.slice(last))); n.parentNode.replaceChild(frag,n); }
}
function walk(root){
  if(!root) return;
  if(root.nodeType===3){ processNode(root); return; }
  if(root.nodeType!==1 && root.nodeType!==11 && root.nodeType!==9) return;
  var tw=document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), arr=[], x;
  while((x=tw.nextNode())) arr.push(x);
  arr.forEach(function(n){ processNode(n); });
}
// ---------- всплывающее пояснение ----------
var tip=null, cur=null, pinned=false;
function tipEl(){ if(!tip){ tip=document.createElement("div"); tip.className="t332-tip"; tip.setAttribute("role","tooltip"); document.body.appendChild(tip); } return tip; }
function show(el, pin){
  var t=null; T.forEach(function(q){ if(q[0]===el.getAttribute("data-t332")) t=q; });
  if(!t) return;
  var e=tipEl(); e.innerHTML="<b>"+esc(t[1])+"</b><div>"+esc(t[3])+"</div>"; e.style.display="block";
  cur=el; pinned=!!pin;
  var r=el.getBoundingClientRect(), vw=document.documentElement.clientWidth, vh=window.innerHeight;
  var w=e.offsetWidth, h=e.offsetHeight;
  var left=Math.min(Math.max(6, r.left + r.width/2 - w/2), vw - w - 6);
  var top=r.bottom+6; if(top+h>vh-6) top=Math.max(6, r.top-h-6);
  e.style.left=(left+window.pageXOffset)+"px"; e.style.top=(top+window.pageYOffset)+"px";
}
function hide(){ if(tip) tip.style.display="none"; cur=null; pinned=false; }
function term(e){ return e.target && e.target.closest ? e.target.closest(".term-tip") : null; }
var hoverable=window.matchMedia ? window.matchMedia("(hover: hover)").matches : true;
document.addEventListener("mouseover",function(e){ if(!hoverable) return; var t=term(e); if(t && t!==cur) show(t,false); });
document.addEventListener("mouseout",function(e){ if(!hoverable||pinned) return; var t=term(e); if(t && t===cur && !(e.relatedTarget && t.contains(e.relatedTarget))) hide(); });
document.addEventListener("focusin",function(e){ var t=term(e); if(t) show(t,false); });
document.addEventListener("focusout",function(e){ var t=term(e); if(t && t===cur && !pinned) hide(); });
document.addEventListener("click",function(e){
  var t=term(e);
  if(t){ e.preventDefault(); e.stopPropagation(); if(cur===t && pinned) hide(); else show(t,true); return; }
  if(pinned && !(tip && tip.contains(e.target))) hide();
},true);
document.addEventListener("keydown",function(e){
  if(e.key==="Escape"){ hide(); return; }
  var t=term(e); if(t && (e.key==="Enter"||e.key===" ")){ e.preventDefault(); if(cur===t && pinned) hide(); else show(t,true); }
});
window.addEventListener("scroll",function(){ if(cur && !pinned) hide(); },true);
window.addEventListener("resize",function(){ hide(); });
// ---------- словарь ----------
function glossary(){
  var old=document.getElementById("t332-gloss");
  var keys=T.filter(function(t){ return found[t[0]]; });
  if(!keys.length){ if(old) old.parentNode.removeChild(old); return; }
  var groups=[], byG={};
  keys.forEach(function(t){ if(!byG[t[4]]){ byG[t[4]]=[]; groups.push(t[4]); } byG[t[4]].push(t); });
  var h='<summary>Словарь терминов простым языком <span class="t332-n">('+keys.length+')</span></summary><div class="t332-gloss-body"><p class="t332-hint">Термины, отмеченные на странице пунктиром, поясняются при наведении или нажатии. Ниже — все такие термины этой страницы.</p>';
  groups.forEach(function(g){
    h+='<h3>'+esc(g)+'</h3><dl>';
    byG[g].forEach(function(t){ h+='<dt>'+esc(t[1])+'</dt><dd>'+esc(t[3])+'</dd>'; });
    h+='</dl>';
  });
  h+='<p class="t332-cp">Определения — по методике и коду проекта «КОНТУР - I-OSINT BY». © 2026 GREEN-CBR.</p></div>';
  if(old){ old.innerHTML=h; return; }
  var d=document.createElement("details"); d.id="t332-gloss"; d.className="t332-gloss"; d.innerHTML=h;
  var host=document.querySelector("main") || document.querySelector(".cbr-doc") || document.body;
  var copy=host.querySelector("footer, .cbr-copy");
  if(copy && copy.parentNode===host) host.insertBefore(d, copy); else host.appendChild(d);
}
function css(){
  if(document.getElementById("t332-css")) return;
  var st=document.createElement("style"); st.id="t332-css";
  st.textContent=".term-tip{border-bottom:1px dotted currentColor;cursor:help;text-decoration:none}"+
   ".term-tip:focus-visible{outline:2px solid var(--accent,#3d8bfd);outline-offset:1px;border-radius:2px}"+
   ".t332-tip{position:absolute;z-index:9000;max-width:min(340px,calc(100vw - 16px));background:#0e1218;color:#e6edf5;border:1px solid #3d4858;border-radius:8px;padding:8px 10px;font-size:13px;line-height:1.4;box-shadow:0 6px 20px rgba(0,0,0,.45);font-family:inherit;text-align:left;white-space:normal}"+
   ".t332-tip b{display:block;margin-bottom:3px;color:#fff}"+
   ".t332-gloss{margin:22px 0 14px;padding:10px 14px;border:1px solid rgba(140,150,160,.35);border-radius:10px;font-size:14px;line-height:1.45}"+
   ".t332-gloss>summary{cursor:pointer;font-weight:600}"+
   ".t332-gloss h3{font-size:14px;margin:12px 0 4px;opacity:.85}"+
   ".t332-gloss dl{margin:0;display:grid;grid-template-columns:minmax(120px,max-content) 1fr;gap:4px 14px}"+
   ".t332-gloss dt{font-weight:600}"+
   ".t332-gloss dd{margin:0}"+
   ".t332-hint,.t332-cp{font-size:12.5px;opacity:.8;margin:6px 0}"+
   "@media (max-width:640px){.t332-gloss dl{grid-template-columns:1fr;gap:1px 0}.t332-gloss dd{margin:0 0 6px}}";
  (document.head||document.documentElement).appendChild(st);
}
var pending=[], timer=null;
function flush(){ timer=null; var p=pending; pending=[]; p.forEach(function(n){ if(n.isConnected!==false) walk(n); }); glossary(); }
function start(){
  css();
  walk(document.body);
  glossary();
  if(window.MutationObserver){
    new MutationObserver(function(ms){
      ms.forEach(function(m){
        if(m.type==="childList"){ for(var i=0;i<m.addedNodes.length;i++){ var n=m.addedNodes[i]; if(n.nodeType===1 && (n.classList.contains("t332-tip")||n.classList.contains("t332-gloss")||n.id==="t332-css")) continue; if(n.nodeType===1 && n.closest && n.closest(".t332-gloss,.t332-tip")) continue; pending.push(n); } }
        else if(m.type==="characterData"){ pending.push(m.target); }
      });
      if(pending.length && !timer) timer=setTimeout(flush,250);
    }).observe(document.body,{childList:true,subtree:true,characterData:true});
  }
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();
}catch(err){ if(window.console) console.warn("t332u terms", err); }
})();
