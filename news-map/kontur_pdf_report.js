/* КОНТУР - I-OSINT BY — единый модуль формирования PDF-отчёта раздела (t360u; t367u — аналитические документы A4, © 2026 GREEN-CBR) */
(function () {
  "use strict";
  if (window.__KONTUR_PDF_REPORT_INIT) return;
  window.__KONTUR_PDF_REPORT_INIT = true;

  var origTitle = null;
  var openedDetails = [];
  var tempImages = [];
  var hiddenCanvases = [];
  var toastTimer = null;
  var btnEl = null;
  var toastEl = null;

  var SECTION_MAP = [
    { re: /\/bpla\/analytics\/?/i, name: "Аналитика: транзит БПЛА", slug: "bpla_analitika", closed: true },
    { re: /\/iid\/timeline\/?/i, name: "Таймлайн сюжетов", slug: "timeline", closed: false },
    { re: /\/iid\/IID_METHOD/i, name: "Методика ИИД-100", slug: "iid_method", closed: false },
    { re: /\/iid\/IID_DICTIONARIES/i, name: "Словари ИИД-100", slug: "iid_dictionaries", closed: false },
    { re: /\/iid\/?/i, name: "ИИД-100", slug: "iid_100", closed: true },
    { re: /\/vpo\/?/i, name: "Военно-политическая обстановка (мир)", slug: "vpo_mir", closed: true },
    { re: /\/forecast\/FORMULAS/i, name: "Прогноз 15 суток — формулы", slug: "prognoz_formulas", closed: false },
    { re: /\/forecast\/CASES/i, name: "Прогноз 15 суток — кейсы", slug: "prognoz_cases", closed: false },
    { re: /\/forecast\/WHY/i, name: "Прогноз 15 суток — обоснование", slug: "prognoz_why", closed: false },
    { re: /\/forecast\/?/i, name: "Прогноз на 15 суток", slug: "prognoz_15d", closed: false },
    { re: /\/news-map\/text\.html/i, name: "Новостная карта (текстовая версия)", slug: "news_map_text", closed: false },
    { re: /\/news-map\/?/i, name: "Новостная карта", slug: "news_map", closed: false },
    { re: /\/map\/?/i, name: "Карта реестра", slug: "karta_reestra", closed: true },
    { re: /\/graph\/?/i, name: "Граф связей", slug: "graf_svyazej", closed: true },
    { re: /\/oi-5x5\/?/i, name: "Цветная матрица ОИ 5×5", slug: "oi_5x5_matrica", closed: false },
    { re: /\/OI_5x5/i, name: "Методика ОИ 5×5", slug: "oi_5x5", closed: false },
    { re: /\/data\/oi5x5\/?/i, name: "Данные ОИ 5×5", slug: "dannye_oi_5x5", closed: false },
    { re: /\/data\/mention_gap/i, name: "Разрыв упоминаний", slug: "razryv_upominanij", closed: false },
    { re: /\/SOURCES/i, name: "Источники сбора", slug: "istochniki", closed: false },
    { re: /\/INGEST_LOG/i, name: "Журнал подключений источников", slug: "zhurnal_istochnikov", closed: false },
    { re: /\/darpa-programs\/?/i, name: "Программы DARPA", slug: "darpa_programs", closed: false },
    { re: /\/search\.html/i, name: "Поиск по разделам", slug: "poisk", closed: false },
    { re: /\/AUDIT/i, name: "Аудит", slug: "audit", closed: false },
    { re: /\/BRAVE1/i, name: "BRAVE1", slug: "brave1", closed: false },
    { re: /(%D0%9E%D0%A2%D0%A7|ОТЧЁТ|ОТЧЕТ)/i, name: "Актуальный отчёт", slug: "aktualnyj_otchet", closed: false }
  ];

  function detectSection() {
    var path = "";
    try { path = decodeURIComponent(location.pathname || "/"); } catch (e) { path = location.pathname || "/"; }
    for (var i = 0; i < SECTION_MAP.length; i++) {
      if (SECTION_MAP[i].re.test(path) || SECTION_MAP[i].re.test(location.pathname || "")) {
        return SECTION_MAP[i];
      }
    }
    var rawTitle = (document.title || "").replace(/^КОНТУР\s*[-—–]\s*I-OSINT BY\s*[-—–]?\s*/i, "").trim();
    if (!rawTitle || /\/(index\.html)?$/i.test(path)) {
      return { name: rawTitle || "Главная (сводка контура)", slug: "glavnaya", closed: false };
    }
    var slug = rawTitle
      .toLowerCase()
      .replace(/[^a-z0-9а-яё]+/gi, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 36) || "razdel";
    return { name: rawTitle, slug: slug, closed: false };
  }

  function isSectionLocked() {
    var b = document.body;
    if (!b) return false;
    if (b.classList.contains("tl-news-open") && !b.classList.contains("tl-iid-locked")) return false;
    if (
      b.classList.contains("cbr-locked") ||
      b.classList.contains("locked") ||
      b.classList.contains("tl-iid-locked")
    ) {
      return true;
    }
    var ids = ["kgate", "gate"];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) {
        var st = window.getComputedStyle(el);
        if (st && st.display !== "none" && st.visibility !== "hidden" && el.offsetParent !== null) {
          return true;
        }
      }
    }
    return false;
  }

  function getAsofInfo() {
    var asof = "";
    var oi = "";
    if (window.CBR_ASOF && typeof window.CBR_ASOF === "object") {
      asof = String(window.CBR_ASOF.as_of || "").trim();
      oi = String(window.CBR_ASOF.oi_as_of || "").trim();
    }
    if (!asof) {
      var el = document.getElementById("cbr-asof");
      if (el && el.dataset && el.dataset.asof) asof = String(el.dataset.asof).trim();
    }
    if (!asof) {
      var b = document.querySelector(".cbr-asof .cbr-last b");
      if (b && b.textContent) asof = b.textContent.replace(/Europe\/Minsk/i, "").trim();
    }
    var ymd = "";
    var m = asof.match(/(\d{2})\.(\d{2})\.(\d{4})/);
    if (m) {
      ymd = m[3] + "-" + m[2] + "-" + m[1];
    } else {
      var m2 = asof.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (m2) {
        ymd = m2[1] + "-" + m2[2] + "-" + m2[3];
      } else {
        var nowMinsk = new Date(Date.now() + 3 * 3600 * 1000);
        ymd = nowMinsk.toISOString().slice(0, 10);
      }
    }
    return { asof: asof || (ymd + " Europe/Minsk"), oi: oi, ymd: ymd };
  }

  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "cbr-pdf-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toastEl) toastEl.classList.remove("on");
    }, 4500);
  }

  function updateButtonState() {
    if (!btnEl) return;
    var locked = isSectionLocked();
    btnEl.setAttribute("data-locked", locked ? "1" : "0");
    btnEl.title = locked
      ? "Откройте раздел ключом доступа, чтобы сформировать PDF-отчёт"
      : "Сформировать PDF-отчёт по разделу на последний срез";
  }

  function ensurePrintHeaderFooter(sec, info) {
    var hdr = document.getElementById("cbr-pdf-print-header");
    if (!hdr) {
      hdr = document.createElement("div");
      hdr.id = "cbr-pdf-print-header";
      document.body.insertBefore(hdr, document.body.firstChild);
    }
    var asofLabel = info.asof.indexOf("Europe/Minsk") >= 0 ? info.asof : (info.asof + " Europe/Minsk");
    var oiPart = info.oi ? (" · Проход ОИ 5×5: " + info.oi + " Europe/Minsk") : "";
    var localPart = sec.closed ? " · Сформировано локально в браузере из расшифрованных данных" : "";
    var urlClean = location.origin + location.pathname;
    try { urlClean = decodeURI(urlClean); } catch (e) {}

    hdr.innerHTML = "";
    var brandRow = document.createElement("div");
    brandRow.className = "cbr-pdf-brand-row";
    var leftBrand = document.createElement("span");
    leftBrand.textContent = "КОНТУР — I-OSINT BY · ОТЧЁТ ПО РАЗДЕЛУ";
    var rightBrand = document.createElement("span");
    rightBrand.textContent = "© 2026 GREEN-CBR";
    brandRow.appendChild(leftBrand);
    brandRow.appendChild(rightBrand);

    var titleEl = document.createElement("div");
    titleEl.className = "cbr-pdf-sec-title";
    titleEl.textContent = sec.name;

    var metaEl = document.createElement("div");
    metaEl.className = "cbr-pdf-meta";
    metaEl.textContent = "Последний срез: " + asofLabel + oiPart + localPart + " · " + urlClean;

    hdr.appendChild(brandRow);
    hdr.appendChild(titleEl);
    hdr.appendChild(metaEl);

    var ftr = document.getElementById("cbr-pdf-print-footer");
    if (!ftr) {
      ftr = document.createElement("div");
      ftr.id = "cbr-pdf-print-footer";
      document.body.appendChild(ftr);
    }
    ftr.textContent =
      "КОНТУР — I-OSINT BY · Раздел «" + sec.name + "» · Последний срез: " + asofLabel +
      " · © 2026 GREEN-CBR. Все права защищены. Новости — собственность их источников.";
  }

  function snapshotCanvases() {
    tempImages = [];
    hiddenCanvases = [];

    if (window.cy && typeof window.cy.png === "function") {
      var cyBox = document.getElementById("cy");
      if (cyBox && cyBox.offsetWidth > 0 && cyBox.offsetHeight > 0) {
        try {
          var png = window.cy.png({ bg: "#ffffff", full: false, scale: 2 });
          if (png && png.indexOf("data:image/") === 0) {
            var cyImg = document.createElement("img");
            cyImg.className = "cbr-pdf-canvas-img";
            cyImg.alt = "Граф связей";
            cyImg.src = png;
            cyBox.parentNode.insertBefore(cyImg, cyBox.nextSibling);
            tempImages.push(cyImg);
          }
        } catch (e) {}
      }
    }

    var canvases = document.querySelectorAll("canvas");
    for (var i = 0; i < canvases.length; i++) {
      var c = canvases[i];
      if (!c || !c.parentNode) continue;
      if (c.closest && c.closest("#cy")) continue;
      var rect = c.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20 || c.width === 0 || c.height === 0) continue;
      var st = window.getComputedStyle(c);
      if (st && (st.display === "none" || st.visibility === "hidden")) continue;
      try {
        var dataUrl = c.toDataURL("image/png");
        if (dataUrl && dataUrl.length > 100) {
          var img = document.createElement("img");
          img.className = "cbr-pdf-canvas-img";
          img.src = dataUrl;
          img.alt = c.getAttribute("aria-label") || "График раздела";
          c.parentNode.insertBefore(img, c.nextSibling);
          c.classList.add("cbr-pdf-canvas-hidden");
          tempImages.push(img);
          hiddenCanvases.push(c);
        }
      } catch (e) {}
    }
  }

  function expandDetailsForPrint() {
    openedDetails = [];
    var all = document.querySelectorAll("details:not([open])");
    var limit = Math.min(all.length, 40);
    for (var i = 0; i < limit; i++) {
      var d = all[i];
      if (d.closest && (d.closest("#kgate") || d.closest("#gate") || d.closest(".cbr-side"))) continue;
      d.setAttribute("open", "");
      openedDetails.push(d);
    }
  }

  /* =====================================================================
     t367u: МОДУЛЬНЫЙ ДВИЖОК АНАЛИТИЧЕСКИХ PDF-ДОКУМЕНТОВ A4
     REPORT_BUILDERS[slug] — генератор документа раздела из живых данных.
     Разделы без генератора печатаются по прежней схеме (обратная совместимость).
     ===================================================================== */
  var REPORT_BUILDERS = {};

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function isNum(v) { return typeof v === "number" && isFinite(v); }
  function nf(v, d) {
    if (!isNum(v)) return "—";
    var s = v.toFixed(d == null ? 0 : d);
    var p = s.split(".");
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return p.join(",");
  }
  function signed(v, d) {
    if (!isNum(v)) return "—";
    return (v > 0 ? "+" : (v < 0 ? "−" : "")) + nf(Math.abs(v), d);
  }
  function dmy(iso) {
    var m = String(iso || "").match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? (m[3] + "." + m[2] + "." + m[1]) : String(iso || "—");
  }
  function dm(iso) {
    var m = String(iso || "").match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? (m[3] + "." + m[2]) : String(iso || "");
  }
  function avg(arr) {
    var a = arr.filter(isNum);
    if (!a.length) return null;
    return a.reduce(function (x, y) { return x + y; }, 0) / a.length;
  }
  function sum(arr) { return arr.filter(isNum).reduce(function (x, y) { return x + y; }, 0); }
  function cleanTitle(t) {
    return String(t || "").replace(/<\s*</g, "«").replace(/>\s*>/g, "»").replace(/\s+/g, " ").trim();
  }
  function hostOf(u) {
    try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
  }
  function safeUrl(u) {
    u = String(u || "").trim();
    return /^https?:\/\//i.test(u) ? u : "";
  }
  /* Цветовая шкала риска: красный — высокий, янтарный — средний, зелёный — низкий */
  var C_RED = "#dc2626", C_RED_D = "#991b1b", C_AMB = "#d97706", C_AMB_L = "#f59e0b", C_GRN = "#16a34a", C_GRN_D = "#15803d";
  function topShareText(regs, subs) {
    var lbl = {}; subs.forEach(function (s) { lbl[s.key] = s.label; });
    var parts = regs.map(function (r) {
      var m = r.by_subtheme || {}, tot = sum(Object.keys(m).map(function (k) { return m[k]; }));
      var ks = Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 2);
      return esc(r.label) + " — " + ks.map(function (k) { return "«" + esc(lbl[k] || k) + "» " + (tot ? nf(100 * m[k] / tot, 0) : "—") + " %"; }).join(" и ");
    });
    return parts.length ? ". Наибольшие доли материалов этих регионов (от суммы по подтемам): " + parts.join("; ") : "";
  }
  function zoneOf(v) {
    if (!isNum(v)) return { key: "na", label: "нет данных", tone: "slate", color: "#64748b" };
    if (v >= 75) return { key: "crisis", label: "кризис", tone: "red", color: C_RED };
    if (v >= 55) return { key: "high", label: "повышено", tone: "amber", color: C_AMB };
    if (v >= 30) return { key: "mid", label: "умеренно", tone: "amber", color: C_AMB_L };
    return { key: "calm", label: "спокойно", tone: "green", color: C_GRN };
  }
  function plainExplain(s) {
    s = String(s || "");
    s = s.replace(/\s*Счётчик «всплесков за 30 сут»[\s\S]*$/, "");
    s = s.replace(/\s*\(прокси ИИД\)/g, "");
    s = s.replace(/GDELT \(CAMEO ([^)]*)\)/g, "GDELT (открытая база мировых новостей; коды конфликтных событий $1)");
    s = s.replace(/\(импульс ([+\-−]?[0-9.,]+)\)/g, "(изменение доли относительно обычной: $1)");
    s = s.replace(/(\d+) всплеска/g, "$1 случая резкого роста числа событий");
    s = s.replace(/(\d+) всплесков/g, "$1 случаев резкого роста числа событий");
    s = s.replace(/(\d+) всплеск(?![а-яё])/g, "$1 резкий рост числа событий");
    return s.replace(/\s+/g, " ").trim();
  }
  function probTone(p) {
    if (!isNum(p)) return { tone: "slate", color: "#64748b" };
    if (p >= 50) return { tone: "red", color: C_RED };
    if (p >= 30) return { tone: "amber", color: C_AMB };
    return { tone: "green", color: C_GRN };
  }
  function pill(text, tone) { return '<span class="pd-pill pd-pill-' + tone + '">' + esc(text) + "</span>"; }

  /* ---------- SVG: горизонтальные столбцы (сравнение) ---------- */
  function svgHBars(rows, opt) {
    opt = opt || {};
    var W = opt.w || 680, lw = opt.labelW || 190, rw = opt.rightW || 92, rh = opt.rowH || 21;
    var top = 6, H = top + rows.length * rh + 20;
    var pw = W - lw - rw;
    var mx = opt.max || Math.max.apply(null, rows.map(function (r) { return r.value || 0; }).concat([1]));
    var out = ['<svg viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg" role="img">'];
    if (opt.bands) {
      opt.bands.forEach(function (b) {
        var x1 = lw + pw * b.from / mx, x2 = lw + pw * Math.min(b.to, mx) / mx;
        out.push('<rect x="' + x1 + '" y="' + top + '" width="' + Math.max(0, x2 - x1) + '" height="' + (rows.length * rh) + '" fill="' + b.color + '" opacity="0.10"/>');
      });
    }
    rows.forEach(function (r, i) {
      var y = top + i * rh, bh = rh - 7;
      var v = isNum(r.value) ? r.value : 0;
      var bw = Math.max(0.8, pw * Math.min(v, mx) / mx);
      out.push('<text class="pd-svg-lbl" x="' + (lw - 6) + '" y="' + (y + rh / 2 + 3) + '" text-anchor="end" font-size="9.2" fill="#1f2937">' + esc(r.label) + "</text>");
      out.push('<rect x="' + lw + '" y="' + (y + 3.5) + '" width="' + pw + '" height="' + bh + '" fill="#f1f5f9"/>');
      if (isNum(r.cap)) {
        var cw = pw * Math.min(r.cap, mx) / mx;
        out.push('<rect x="' + lw + '" y="' + (y + 3.5) + '" width="' + cw + '" height="' + bh + '" fill="none" stroke="#94a3b8" stroke-dasharray="2 2" stroke-width="0.7"/>');
      }
      out.push('<rect x="' + lw + '" y="' + (y + 3.5) + '" width="' + bw + '" height="' + bh + '" fill="' + (r.color || C_AMB) + '"/>');
      out.push('<text class="pd-svg-mono" x="' + (lw + pw + 6) + '" y="' + (y + rh / 2 + 3) + '" font-size="8.8" font-weight="700" fill="#111827">' + esc(r.right != null ? r.right : nf(v, opt.dec || 0)) + "</text>");
    });
    var yb = top + rows.length * rh;
    out.push('<line x1="' + lw + '" y1="' + yb + '" x2="' + (lw + pw) + '" y2="' + yb + '" stroke="#94a3b8" stroke-width="0.6"/>');
    var ticks = opt.ticks || [0, mx / 4, mx / 2, 3 * mx / 4, mx];
    ticks.forEach(function (t) {
      var x = lw + pw * t / mx;
      out.push('<line x1="' + x + '" y1="' + yb + '" x2="' + x + '" y2="' + (yb + 3) + '" stroke="#94a3b8" stroke-width="0.6"/>');
      out.push('<text class="pd-svg-mono" x="' + x + '" y="' + (yb + 12) + '" text-anchor="middle" font-size="7.6" fill="#64748b">' + nf(t, 0) + "</text>");
    });
    if (opt.axisLabel) out.push('<text class="pd-svg-lbl" x="' + (lw + pw + 6) + '" y="' + (yb + 12) + '" font-size="7.4" fill="#64748b">' + esc(opt.axisLabel) + "</text>");
    out.push("</svg>");
    return out.join("");
  }

  /* ---------- SVG: горизонтальные столбцы с отклонением (изменение, %) ---------- */
  function svgDivBars(rows, opt) {
    opt = opt || {};
    var W = opt.w || 340, lw = opt.labelW || 118, rw = 48, rh = opt.rowH || 19, top = 4;
    var H = top + rows.length * rh + 16, pw = W - lw - rw;
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.value || 0); }).concat([1]));
    var zero = lw + pw / 2, half = pw / 2;
    var out = ['<svg viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg" role="img">'];
    rows.forEach(function (r, i) {
      var y = top + i * rh, bh = rh - 6, v = isNum(r.value) ? r.value : 0;
      var w = half * Math.abs(v) / mx;
      out.push('<text class="pd-svg-lbl" x="' + (lw - 5) + '" y="' + (y + rh / 2 + 3) + '" text-anchor="end" font-size="8.4" fill="#1f2937">' + esc(r.label) + "</text>");
      out.push('<rect x="' + (v >= 0 ? zero : zero - w) + '" y="' + (y + 3) + '" width="' + Math.max(0.6, w) + '" height="' + bh + '" fill="' + (r.color || C_AMB) + '"/>');
      out.push('<text class="pd-svg-mono" x="' + (lw + pw + 5) + '" y="' + (y + rh / 2 + 3) + '" font-size="8" font-weight="700" fill="#111827">' + signed(v, 1) + " %</text>");
    });
    out.push('<line x1="' + zero + '" y1="' + top + '" x2="' + zero + '" y2="' + (top + rows.length * rh) + '" stroke="#475569" stroke-width="0.7"/>');
    out.push("</svg>");
    return out.join("");
  }

  /* ---------- SVG: линия динамики с зонами ---------- */
  function svgLine(series, opt) {
    opt = opt || {};
    var W = opt.w || 680, H = opt.h || 215, L = 30, R = 12, T = 10, B = 30;
    var pw = W - L - R, ph = H - T - B, mx = opt.max || 100;
    var n = series.length;
    var X = function (i) { return L + (n <= 1 ? pw / 2 : pw * i / (n - 1)); };
    var Y = function (v) { return T + ph * (1 - Math.min(Math.max(v, 0), mx) / mx); };
    var out = ['<svg viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg" role="img">'];
    (opt.bands || []).forEach(function (b) {
      var y1 = Y(Math.min(b.to, mx)), y2 = Y(b.from);
      out.push('<rect x="' + L + '" y="' + y1 + '" width="' + pw + '" height="' + (y2 - y1) + '" fill="' + b.color + '" opacity="0.09"/>');
    });
    [0, 25, 50, 75, 100].forEach(function (t) {
      if (t > mx) return;
      out.push('<line x1="' + L + '" y1="' + Y(t) + '" x2="' + (L + pw) + '" y2="' + Y(t) + '" stroke="#cbd5e1" stroke-width="0.5"/>');
      out.push('<text class="pd-svg-mono" x="' + (L - 4) + '" y="' + (Y(t) + 3) + '" text-anchor="end" font-size="7.6" fill="#64748b">' + t + "</text>");
    });
    if (opt.bars) {
      var bmax = Math.max.apply(null, series.map(function (s) { return s.n || 0; }).concat([1]));
      var bwid = Math.max(2, pw / n * 0.55);
      series.forEach(function (s, i) {
        var h = ph * 0.45 * (s.n || 0) / bmax;
        out.push('<rect x="' + (X(i) - bwid / 2) + '" y="' + (T + ph - h) + '" width="' + bwid + '" height="' + h + '" fill="#cbd5e1" opacity="0.75"/>');
      });
    }
    var pts = series.map(function (s, i) { return X(i) + "," + Y(s.index); }).join(" ");
    out.push('<polyline points="' + pts + '" fill="none" stroke="#334155" stroke-width="1.6" stroke-linejoin="round"/>');
    series.forEach(function (s, i) {
      out.push('<circle cx="' + X(i) + '" cy="' + Y(s.index) + '" r="2.6" fill="' + zoneOf(s.index).color + '" stroke="#ffffff" stroke-width="0.7"/>');
    });
    if (opt.avgLine != null) {
      out.push('<line x1="' + L + '" y1="' + Y(opt.avgLine) + '" x2="' + (L + pw) + '" y2="' + Y(opt.avgLine) + '" stroke="#0f172a" stroke-dasharray="4 3" stroke-width="0.8"/>');
      out.push('<text class="pd-svg-mono" x="' + (L + pw - 3) + '" y="' + (Y(opt.avgLine) - 3) + '" text-anchor="end" font-size="7.2" fill="#0f172a">среднее за 30 сут: ' + nf(opt.avgLine, 1) + "</text>");
    }
    var step = Math.max(1, Math.ceil(n / 10));
    series.forEach(function (s, i) {
      if (i % step === 0 || i === n - 1) {
        out.push('<text class="pd-svg-mono" x="' + X(i) + '" y="' + (T + ph + 12) + '" text-anchor="middle" font-size="7.4" fill="#64748b">' + dm(s.day) + "</text>");
      }
    });
    var imax = 0; series.forEach(function (s, i) { if (s.index > series[imax].index) imax = i; });
    if (n) {
      var lx = Math.min(Math.max(X(imax), L + 30), L + pw - 30);
      out.push('<text class="pd-svg-mono" x="' + lx + '" y="' + (Y(series[imax].index) - 6) + '" text-anchor="middle" font-size="7.6" font-weight="700" fill="' + C_RED_D + '">макс. ' + series[imax].index + " (" + dm(series[imax].day) + ")</text>");
    }
    out.push('<text class="pd-svg-lbl" x="' + (L + pw / 2) + '" y="' + (H - 3) + '" text-anchor="middle" font-size="7.4" fill="#64748b">' + esc(opt.xLabel || "Дата (день.месяц)") + "</text>");
    out.push("</svg>");
    return out.join("");
  }

  /* ---------- SVG: структура (100 % горизонтальная полоса) + легенда ---------- */
  function svgShare(parts, opt) {
    opt = opt || {};
    var W = opt.w || 680, H = 26, total = sum(parts.map(function (p) { return p.value; })) || 1;
    var out = ['<svg viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg" role="img">'];
    var x = 0;
    parts.forEach(function (p) {
      var w = W * (p.value || 0) / total;
      out.push('<rect x="' + x + '" y="2" width="' + Math.max(0, w - 0.8) + '" height="22" fill="' + p.color + '"/>');
      if (w > 34) out.push('<text class="pd-svg-mono" x="' + (x + w / 2) + '" y="16.5" text-anchor="middle" font-size="8.6" font-weight="700" fill="#ffffff">' + nf(100 * p.value / total, 0) + " %</text>");
      x += w;
    });
    out.push("</svg>");
    return out.join("");
  }
  function legend(items) {
    return '<div class="pd-legend">' + items.map(function (it) {
      return '<span class="pd-leg-item"><i class="pd-sw" style="background:' + it.color + '"></i>' + esc(it.label) + "</span>";
    }).join("") + "</div>";
  }
  function fig(num, title, sub, svg, cap, leg) {
    return '<figure class="pd-fig"><div class="pd-fig-hd"><div class="pd-fig-title">' + esc(num + ". " + title) + "</div>" +
      (sub ? '<div class="pd-fig-sub">' + esc(sub) + "</div>" : "") + "</div>" + svg + (leg || "") +
      (cap ? '<figcaption class="pd-fig-cap">' + cap + "</figcaption>" : "") + "</figure>";
  }
  function secHd(num, title, tag) {
    return '<div class="pd-sec-hd"><span class="pd-sec-num">' + esc(num) + '</span><span class="pd-sec-title">' + esc(title) + "</span>" +
      (tag ? '<span class="pd-sec-tag">' + esc(tag) + "</span>" : "") + "</div>";
  }
  function kpiCell(lbl, val, sub, tone) {
    return '<div class="pd-kpi tone-' + tone + '"><div class="pd-kpi-lbl">' + esc(lbl) + '</div><div class="pd-kpi-val">' + val + '</div><div class="pd-kpi-sub">' + sub + "</div></div>";
  }
  function barCell(p) {
    var t = probTone(p);
    return '<div class="pd-bar-cell"><span class="pd-bar-track"><span class="pd-bar-fill" style="display:block;width:' + Math.max(0, Math.min(100, p || 0)) + "%;background:" + t.color + '"></span></span><b class="tc-' + t.tone + '">' + nf(p, 0) + " %</b></div>";
  }

  /* ======================= ГЕНЕРАТОР: ВПО (мир) ======================= */
  var SUB_COLORS = { conflicts: C_RED, nuclear: C_RED_D, alliances: C_AMB, sanctions_ves: C_AMB_L, hybrid: "#b45309", diplomacy: C_GRN };
  var ZONE_BANDS = [
    { from: 0, to: 30, color: C_GRN, label: "спокойно 0–29" },
    { from: 30, to: 55, color: C_AMB_L, label: "умеренно 30–54" },
    { from: 55, to: 75, color: C_AMB, label: "повышено 55–74" },
    { from: 75, to: 100, color: C_RED, label: "кризис 75–100" }
  ];

  function vpoFilters() {
    function v(id) { var e = document.getElementById(id); return e ? String(e.value || "") : ""; }
    function txt(id) {
      var e = document.getElementById(id);
      if (!e || !e.value) return "";
      var o = e.options && e.selectedIndex >= 0 ? e.options[e.selectedIndex] : null;
      return o ? o.textContent.trim() : e.value;
    }
    function yr(id) { var b = document.querySelector("#" + id + " button.on"); return b ? (b.getAttribute("data-yr") || b.textContent.trim()) : ""; }
    return {
      reg: v("flt-reg"), sub: v("flt-sub"), ev: v("flt-ev"), q: v("flt-q").trim(),
      regT: txt("flt-reg"), subT: txt("flt-sub"), evT: txt("flt-ev"),
      wbYear: yr("ves-wb-years"), imfYear: yr("ves-imf-years")
    };
  }

  function buildVpoReport(sec, info) {
    var D = window.VPO_DATA;
    if (!D || typeof D !== "object" || !D.kpi) return null;
    var K = D.kpi || {}, SUBS = D.subthemes || [], REGS = (D.regions || []).slice(), DAYS = D.daily_30d || [];
    var FC = D.forecast || {}, LV = FC.live || {}, VES = D.ves || {}, EVD = D.evidence_dist || {};
    var F = vpoFilters();
    var storiesAll = (D.stories || []).slice().sort(function (a, b) {
      var pa = (a.scores || {}).priority_score, pb = (b.scores || {}).priority_score;
      pa = isNum(pa) ? pa : -1e9; pb = isNum(pb) ? pb : -1e9;
      if (pb !== pa) return pb - pa;
      return String(b.day || "").localeCompare(String(a.day || ""));
    });
    var stories = storiesAll.filter(function (s) {
      if (F.reg && s.region !== F.reg) return false;
      if (F.sub && s.subtheme !== F.sub) return false;
      if (F.ev && (s.evidence || {}).level !== F.ev) return false;
      if (F.q && (String(s.title || "") + " " + String(s.region_label || "") + " " + String((s.evidence || {}).source || "")).toLowerCase().indexOf(F.q.toLowerCase()) < 0) return false;
      return true;
    });
    var filtered = !!(F.reg || F.sub || F.ev || F.q);
    var filterText = filtered
      ? [F.reg ? "регион: " + F.regT : "", F.sub ? "подтема: " + F.subT : "", F.ev ? "доказательства: " + F.evT : "", F.q ? "поиск: «" + F.q + "»" : ""].filter(Boolean).join("; ")
      : "фильтры не заданы (все 7 макрорегионов, все 6 подтем, все уровни доказательств)";

    var genAt = String(D.generated_at || info.asof || "").replace(/Europe\/Minsk/i, "").trim();
    var asOf = dmy(D.as_of || info.ymd);
    var periodFrom = DAYS.length ? dmy(DAYS[0].day) : "—", periodTo = DAYS.length ? dmy(DAYS[DAYS.length - 1].day) : asOf;

    /* --- расчёты для резюме и диагностики --- */
    var idx = K.global_tension, zone = zoneOf(idx);
    var last7 = DAYS.slice(-7), prev7 = DAYS.slice(-14, -7);
    var a7 = avg(last7.map(function (d) { return d.index; })), p7 = avg(prev7.map(function (d) { return d.index; }));
    var a30 = avg(DAYS.map(function (d) { return d.index; }));
    var n7 = sum(last7.map(function (d) { return d.n; })), np7 = sum(prev7.map(function (d) { return d.n; }));
    var peak = DAYS.reduce(function (a, d) { return (!a || d.index > a.index) ? d : a; }, null);
    var crisisDays = DAYS.filter(function (d) { return d.index >= 75; }).length;
    var subsSorted = SUBS.slice().sort(function (a, b) { return (b.contrib || 0) - (a.contrib || 0); });
    var satSubs = SUBS.filter(function (s) { return isNum(s.k) && s.k >= 0.999; });
    var regsSorted = REGS.sort(function (a, b) { return (b.tension || 0) - (a.tension || 0) || (b.n_30d || 0) - (a.n_30d || 0); });
    var topRegs = regsSorted.filter(function (r) { return r.tension >= 75; });
    var markets = VES.markets || [];
    function mk(code) { for (var i = 0; i < markets.length; i++) if (markets[i].code === code) return markets[i]; return null; }
    var brent = mk("brent"), vix = mk("vix");
    var risks = (FC.risks_15d || []).filter(function (r) { return r.publishable !== false; }).slice().sort(function (a, b) { return (b.probability || 0) - (a.probability || 0); });
    var lifted = risks.filter(function (r) { return isNum(r.lift) && r.lift >= 1.3; }).sort(function (a, b) { return b.lift - a.lift; });
    var scen = (FC.scenarios_30_90 || []).slice().sort(function (a, b) { return (b.tension || 0) - (a.tension || 0) || (b.n_30d || 0) - (a.n_30d || 0); });
    var topStory = stories[0] || null;
    var evTotal = sum(["confirmed", "official", "monitor", "claim", "single"].map(function (k) { return EVD[k] || 0; }));
    var evHigh = (EVD.confirmed || 0) + (EVD.official || 0);

    var H = [];
    H.push('<div class="pd-running-meta" data-meta="ВПО / ВЭС · срез ' + esc(asOf) + '"></div>');

    /* ---------- ТИТУЛЬНЫЙ БЛОК ---------- */
    H.push('<header class="pd-cover-top"><div class="pd-brand-group"><div class="pd-brand-mark">К</div><div><div class="pd-brand-name">КОНТУР — I-OSINT BY</div><div class="pd-brand-sub">Информационно-аналитический контур · © 2026 GREEN-CBR</div></div></div>' +
      '<div class="pd-cover-badges"><span class="pd-class-pill">Закрытый раздел · сформировано локально в браузере</span></div></header>');
    H.push('<h1 class="pd-hero-title">Аналитический отчёт: Военно-политическая обстановка в мире (ВПО и ВЭС)</h1>');
    H.push('<p class="pd-hero-sub">Раздел «ВПО (мир)»: анализ военно-политической обстановки, прогноз её развития и военно-экономическая составляющая (ВЭС). Документ построен из данных последнего среза раздела и отвечает на три вопроса: что произошло, почему это произошло и что делать дальше.</p>');
    H.push('<div class="pd-meta-grid">' +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Дата и время среза (Минск, UTC+3)</div><div class="pd-meta-v">' + esc(genAt || "—") + "</div></div>" +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Дата данных</div><div class="pd-meta-v">' + esc(asOf) + "</div></div>" +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Анализируемый период</div><div class="pd-meta-v">' + esc(periodFrom) + " – " + esc(periodTo) + " (30 суток)</div></div>" +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Активные фильтры раздела</div><div class="pd-meta-v">' + esc(filterText) + "</div></div>" +
      "</div>");
    var toc = [
      ["1", "Управленческое резюме", "что произошло, почему, что делать дальше; ключевые показатели"],
      ["2", "Методология и охват данных", "объём выборки, источники, определения показателей ВПО, ВЭС, ОИ 5×5 и прогноза"],
      ["3", "Основная часть", "диаграммы и таблицы: подтемы, динамика, регионы, ВЭС, военные расходы"],
      ["4", "Диагностика и прогноз развития ВПО", "тренды, факторы сдвигов, риски на 15 суток, сценарии на 30–90 суток"],
      ["5", "Приложение: ключевые события и источники", "важнейшие материалы по убыванию важности со ссылками"]
    ];
    H.push('<nav class="pd-toc">' + toc.map(function (t) {
      return '<div class="pd-toc-item"><span class="pd-toc-n">' + t[0] + '</span><span class="pd-toc-t">' + esc(t[1]) + '</span><span class="pd-toc-d">' + esc(t[2]) + "</span></div>";
    }).join("") + "</nav>");

    /* ---------- 1. УПРАВЛЕНЧЕСКОЕ РЕЗЮМЕ ---------- */
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    var dIdx = (isNum(a7) && isNum(p7)) ? a7 - p7 : null;
    var what = [];
    what.push("Индекс глобальной напряжённости ВПО — <b>" + nf(idx, 0) + " из 100</b> (зона «" + esc(K.tension_zone || zone.label) + "»). Это среднее суточных значений индекса за последние 7 суток" +
      (isNum(dIdx) ? "; неделей ранее среднее за 7 суток составляло <b>" + nf(p7, 1) + "</b> (" + signed(dIdx, 1) + " пункта)" : "") + ".");
    if (peak) what.push("За 30 суток (" + esc(periodFrom) + " – " + esc(periodTo) + ") индекс достигал максимума <b>" + peak.index + "</b> " + dmy(peak.day) + " при потоке " + nf(peak.n, 0) + " материалов за сутки; в зоне «кризис» (75 и выше) находились <b>" + crisisDays + "</b> из " + DAYS.length + " суток.");
    if (topRegs.length) what.push("Наибольшая региональная напряжённость (75 и выше): <b>" + topRegs.map(function (r) { return esc(r.label) + " — " + r.tension; }).join("; ") + "</b>.");
    if (topStory) what.push("Самый важный материал в выборке приложения: «" + esc(cleanTitle(topStory.title)) + "» (" + dmy(topStory.day) + ", " + esc(topStory.region_label) + ", балл важности " + nf((topStory.scores || {}).priority_score, 0) + ").");
    var why = [];
    if (subsSorted.length) why.push("Наибольший вклад в индекс дают подтемы: " + subsSorted.slice(0, 3).map(function (s) { return "<b>" + esc(s.label) + "</b> — " + nf(s.contrib, 1) + " из " + nf(s.max_contrib, 0) + " возможных баллов (" + nf(s.n_30d, 0) + " материалов за 30 суток)"; }).join("; ") + ".");
    if (satSubs.length) why.push("Подтемы, достигшие предела насыщения (нормированная интенсивность K = 1): " + satSubs.map(function (s) { return esc(s.label); }).join(", ") + ". Их вклад уже равен максимальному весу, поэтому дальнейший рост потока по ним индекс не увеличивает.");
    why.push("Поток военно-политических материалов за последние 7 суток — <b>" + nf(n7, 0) + "</b>" + (np7 ? " против " + nf(np7, 0) + " за предыдущие 7 суток (" + signed(100 * (n7 - np7) / np7, 0) + " %)" : "") + ".");
    if (brent || vix) why.push("Военно-экономический фон: " + (brent ? "нефть Brent " + nf(brent.value, 2) + " " + esc(brent.unit) + " (" + signed(brent.chg7_pct, 1) + " % за 7 суток, " + signed(brent.chg30_pct, 1) + " % за 30 суток)" : "") +
      (brent && vix ? "; " : "") + (vix ? "индекс страха VIX " + nf(vix.value, 2) + " (" + signed(vix.chg7_pct, 1) + " % за 7 суток)" : "") + ". Индекс давления ВЭС — <b>" + nf(K.ves_pressure, 0) + " из 100</b>.");
    var act = [];
    if (risks.length) act.push("Наиболее вероятный риск прогноза на 15 суток: <b>" + esc(risks[0].event) + "</b> в окне " + dmy(risks[0].date_from) + " – " + dmy(risks[0].date_to) + " — вероятность <b>" + nf(risks[0].probability, 0) + " %</b> (обычная частота в этом окне " + nf(risks[0].baseline, 0) + " %).");
    if (lifted.length) act.push("Сильнее обычного повышены риски: " + lifted.slice(0, 3).map(function (r) { return "<b>" + esc(r.event) + "</b> (" + dmy(r.date_from) + " – " + dmy(r.date_to) + "): " + nf(r.probability, 0) + " % против обычных " + nf(r.baseline, 0) + " %, в " + nf(r.lift, 2) + " раза выше обычного"; }).join("; ") + ".");
    if (scen.length) act.push("Сценарии на 30–90 суток: для регионов с высокой напряжённостью базовый сценарий — «" + esc(scen[0].base) + "». Признак эскалации: " + esc(scen[0].escalation_trigger) + " Признак разрядки: " + esc(scen[0].deescalation_trigger));
    act.push("Рекомендуется ежедневно отслеживать суточный индекс ВПО и долю материалов о конфликтах, а также риски с вероятностью выше обычной частоты; решения принимать с учётом уровня доказательности материалов (подтверждено или официально — " + (evTotal ? nf(100 * evHigh / evTotal, 0) : "—") + " % учтённых материалов).");

    function execCard(cls, lbl, func, items) {
      return '<div class="pd-exec-card ' + cls + '"><div class="pd-exec-head"><span class="pd-exec-lbl">' + lbl + '</span><span class="pd-exec-func">' + func + '</span></div><ul class="pd-exec-list">' +
        items.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></div>";
    }
    var vesTone = K.ves_pressure >= 75 ? "red" : (K.ves_pressure >= 40 ? "amber" : "green");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Индекс глобальной напряжённости ВПО", nf(idx, 0) + " / 100", "зона «" + esc(K.tension_zone || zone.label) + "»" + (isNum(dIdx) ? " · " + signed(dIdx, 1) + " к предыдущим 7 суткам" : ""), zone.tone) +
      kpiCell("Индекс давления ВЭС", nf(K.ves_pressure, 0) + " / 100", "санкционных режимов ЕС: " + nf(K.eu_sanctions_count, 0) + " · стран с данными о военных расходах: " + nf(K.wb_countries_count, 0), vesTone) +
      kpiCell("Военно-политических материалов за 30 суток", nf(K.news_milpol_30d, 0), "всего в базе: " + nf(K.news_milpol_total, 0), "slate") +
      "</div>");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Материалов в лентах ВПО", nf(K.vpo_fresh_total, 0), "лент ВПО, ответивших без ошибки: " + nf(K.vpo_sources_ok, 0), "slate") +
      kpiCell("Оценка Брайера (Brier) прогноза", nf(LV.brier != null ? LV.brier : K.live_brier, 4), "проверено окон: " + nf(LV.n_all != null ? LV.n_all : K.live_n, 0) + " · базовый прогноз: " + nf(LV.brier_clim, 4), "slate") +
      kpiCell("Индекс качества Брайера (BSS)", (isNum(LV.bss_pct != null ? LV.bss_pct : K.live_bss_pct) ? signed(LV.bss_pct != null ? LV.bss_pct : K.live_bss_pct, 1) + " %" : "—"), "насколько модель точнее базового прогноза", (LV.bss_pct > 0 ? "green" : "red")) +
      "</div>");

    H.push('<div class="pd-exec-stack">' +
      execCard("ec-what", "Что произошло", "информационная часть", what) +
      execCard("ec-why", "Почему это произошло", "диагностическая часть", why) +
      execCard("ec-act", "Что делать дальше / ключевые риски", "прогностическая часть", act) +
      "</div>");

    /* ---------- 2. МЕТОДОЛОГИЯ ---------- */
    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push('<p class="pd-p">Раздел объединяет три части: анализ ВПО (военно-политической обстановки), прогноз развития ВПО и военно-экономическую составляющую (ВЭС). Индекс глобальной напряжённости ВПО полностью отделён от ИИД-100 — индекса информационного давления на Беларусь.</p>');
    H.push('<div class="pd-tbl-cap">Таблица 2.1. Охват данных среза</div>');
    H.push('<table class="pd-tbl compact"><thead><tr><th>Показатель охвата</th><th class="num">Значение</th><th>Что именно посчитано</th></tr></thead><tbody>' +
      "<tr><td>Период анализа</td><td class=\"num\">" + esc(periodFrom) + " – " + esc(periodTo) + "</td><td>30 календарных суток, заканчивающихся датой данных " + esc(asOf) + "</td></tr>" +
      "<tr><td>Военно-политические материалы за 30 суток</td><td class=\"num\">" + nf(K.news_milpol_30d, 0) + "</td><td>материалы базы Контура и мировых открытых лент ВПО, отнесённые к военно-политической тематике</td></tr>" +
      "<tr><td>Военно-политические материалы всего</td><td class=\"num\">" + nf(K.news_milpol_total, 0) + "</td><td>весь накопленный объём военно-политических материалов в базе</td></tr>" +
      "<tr><td>Материалы лент ВПО</td><td class=\"num\">" + nf(K.vpo_fresh_total, 0) + "</td><td>материалы, собранные отдельными мировыми лентами ВПО; лент, ответивших без ошибки: " + nf(K.vpo_sources_ok, 0) + "</td></tr>" +
      "<tr><td>Макрорегионы × подтемы</td><td class=\"num\">" + REGS.length + " × " + SUBS.length + "</td><td>каждый материал относится к одному макрорегиону и может относиться к нескольким подтемам</td></tr>" +
      "<tr><td>Материалы в приложении</td><td class=\"num\">" + stories.length + " из " + storiesAll.length + "</td><td>отобранные ключевые сюжеты" + (filtered ? " с учётом активных фильтров раздела" : "") + ", по убыванию балла важности</td></tr>" +
      "<tr><td>Проверенные окна прогноза</td><td class=\"num\">" + nf(LV.n_all != null ? LV.n_all : K.live_n, 0) + "</td><td>окна прогноза, для которых уже известен фактический исход и посчитана ошибка</td></tr>" +
      "<tr><td>Санкционные режимы ЕС</td><td class=\"num\">" + nf(K.eu_sanctions_count, 0) + "</td><td>число режимов ограничительных мер Европейского союза</td></tr>" +
      "</tbody></table>");

    if (evTotal) {
      var evParts = [
        { key: "confirmed", label: "Подтверждено (2+ источника)", color: C_GRN_D },
        { key: "official", label: "Официальное заявление", color: C_GRN },
        { key: "monitor", label: "Профильный мониторинг", color: C_AMB_L },
        { key: "claim", label: "Заявление / требует сверки", color: C_AMB },
        { key: "single", label: "Единичное сообщение", color: C_RED }
      ].map(function (p) { p.value = EVD[p.key] || 0; return p; });
      H.push(fig("Рис. 2.1", "Уровень доказательности учтённых материалов", "структура, доля от " + nf(evTotal, 0) + " материалов",
        svgShare(evParts), "Зелёный — сведения подтверждены или исходят из официального источника; янтарный — профильный мониторинг или заявление, требующее сверки; красный — единичное сообщение без подтверждения.",
        legend(evParts.map(function (p) { return { color: p.color, label: p.label + " — " + nf(p.value, 0) }; }))));
    }

    H.push('<div class="pd-tbl-cap">Таблица 2.2. Определения показателей</div>');
    var defs = [
      ["Индекс глобальной напряжённости ВПО (0–100)", "Сумма вкладов 6 подтем за сутки: вклад подтемы = 100 × W × K, где W — вес подтемы (конфликты и эскалации 0,28; военные союзы и учения 0,20; ядерная и стратегическая стабильность 0,16; санкции, ВПК и бюджеты 0,16; дипломатия и договоры 0,10; гибридные угрозы и кибер 0,10), а K — нормированная интенсивность подтемы за сутки от 0 до 1 (число материалов подтемы, делённое на порог насыщения, но не больше 1). Итоговый индекс раздела — среднее суточных значений за последние 7 суток. Зоны: 0–29 — спокойно, 30–54 — умеренно, 55–74 — повышено, 75–100 — кризис."],
      ["Региональная напряжённость (0–100)", "Показатель макрорегиона за 30 суток: 22 × ln(1 + взвешенный объём / 4), но не больше 100. Взвешенный объём — число материалов региона по подтемам с множителями: конфликты 1,4; ядерная стабильность 1,3; союзы и учения 1,0; санкции и ВЭС 0,9; гибридные угрозы 0,9; дипломатия 0,5. Это отдельный показатель: он не равен индексу глобальной напряжённости и с ним напрямую не складывается."],
      ["Индекс давления ВЭС (0–100)", "Сумма четырёх составляющих, не больше 100: уровень индекса страха VIX (до 35 баллов), величина изменения цены нефти Brent за 30 суток без учёта направления (до 25), число санкционных режимов ЕС (до 25), число материалов подтемы «Санкции, ВПК и бюджеты» за 30 суток (до 15)."],
      ["Балл важности материала", "10 × тяжесть темы (1–5) + 15 × признак силового события (0 или 1) + 3 × число подтверждений (не больше 4) + 2 × надёжность источника − 4 × возраст материала в сутках (не больше 30). Материалы в приложении упорядочены по убыванию этого балла; при отборе в первые 10 позиций допускается не более 3 материалов одного источника."],
      ["Оценка Брайера (Brier)", "Среднее значение квадрата разности между предсказанной вероятностью события (от 0 до 1) и фактическим исходом (1 — событие произошло, 0 — не произошло). Диапазон от 0 (безошибочный прогноз) до 1; при постоянном прогнозе 0,5 значение равно 0,25. Чем меньше значение, тем точнее прогноз."],
      ["Индекс качества Брайера (BSS)", "BSS = 1 − Brier модели / Brier базового прогноза, в процентах. Базовый (климатологический) прогноз — постоянная вероятность, равная частоте события в прошлом. Положительное значение означает, что модель точнее базового прогноза, 0 — на уровне базового, отрицательное — хуже базового."],
      ["Вероятность риска и обычная частота", "Вероятность — оценка модели для указанного окна. Обычная частота (базовая) — доля случаев, когда такое событие происходило в аналогичных окнах ранее. Превышение над обычным — отношение вероятности к обычной частоте."],
      ["Оценка оперативной информации (ОИ 5×5)", "Матрица оценки сообщений по двум осям от 1 до 5: надёжность источника и достоверность сведений. В данных раздела ВПО оценки ОИ 5×5 по отдельным материалам не хранятся, поэтому в приложении вместо них указаны уровень доказательности и балл важности материала."]
    ];
    H.push('<table class="pd-tbl compact"><thead><tr><th style="width:27%">Показатель</th><th>Определение и правило расчёта</th></tr></thead><tbody>' +
      defs.map(function (d) { return "<tr><td><b>" + esc(d[0]) + "</b></td><td>" + esc(d[1]) + "</td></tr>"; }).join("") + "</tbody></table>");
    H.push('<p class="pd-sub-note">Источники: база Контура и мировые открытые ленты ВПО; прогноз — модель раздела «Прогноз на 15 суток»; рынки — открытые ряды котировок; военные расходы — Всемирный банк (показатель MS.MIL.XPND.GD.ZS); макроэкономика — прогноз МВФ WEO; санкции — официальный журнал Совета ЕС и карта санкций ЕС.</p>');

    /* ---------- 3. ОСНОВНАЯ ЧАСТЬ ---------- */
    H.push(secHd("3", "Основная часть: ВПО и ВЭС в цифрах", "диаграммы и таблицы"));
    H.push('<h3 class="pd-h3">3.1. Составляющие глобальной напряжённости</h3>');
    var subRows = SUBS.slice().sort(function (a, b) { return (b.contrib || 0) - (a.contrib || 0); }).map(function (s) {
      return { label: s.label, value: s.contrib, cap: s.max_contrib, color: SUB_COLORS[s.key] || C_AMB, right: nf(s.contrib, 1) + " / " + nf(s.max_contrib, 0) };
    });
    H.push(fig("Рис. 3.1", "Вклад подтем в индекс глобальной напряжённости", "баллы вклада за последние 7 суток; пунктир — предельный вклад подтемы",
      svgHBars(subRows, { max: 30, labelW: 200, rightW: 70, ticks: [0, 5, 10, 15, 20, 25, 30] }),
      "Сумма вкладов шести подтем даёт суточный индекс. Красный — подтемы прямого силового и стратегического противостояния, янтарный — союзы, санкции и гибридные угрозы, зелёный — дипломатия.",
      legend([{ color: C_RED, label: "конфликты и эскалации" }, { color: C_RED_D, label: "ядерная стабильность" }, { color: C_AMB, label: "союзы и учения; гибридные угрозы" }, { color: C_AMB_L, label: "санкции, ВПК и бюджеты" }, { color: C_GRN, label: "дипломатия и договоры" }])));
    H.push('<div class="pd-tbl-cap">Таблица 3.1. Подтемы ВПО</div>');
    H.push('<table class="pd-tbl compact"><thead><tr><th>Подтема</th><th class="num">Вес W</th><th class="num">Интенсивность K (7 сут)</th><th class="num">Вклад, баллов</th><th class="num">Предел вклада</th><th class="num">Материалов за 30 сут</th><th class="num">Материалов всего</th></tr></thead><tbody>' +
      SUBS.map(function (s) {
        return "<tr><td>" + esc(s.label) + "</td><td class=\"num\">" + nf(s.weight, 2) + "</td><td class=\"num\">" + nf(s.k, 3) + "</td><td class=\"num\"><b>" + nf(s.contrib, 2) + "</b></td><td class=\"num\">" + nf(s.max_contrib, 0) + "</td><td class=\"num\">" + nf(s.n_30d, 0) + "</td><td class=\"num\">" + nf(s.n_all, 0) + "</td></tr>";
      }).join("") + "</tbody><tfoot><tr><td>Итого (сумма вкладов)</td><td class=\"num\">" + nf(sum(SUBS.map(function (s) { return s.weight; })), 2) + "</td><td></td><td class=\"num\">" + nf(sum(SUBS.map(function (s) { return s.contrib; })), 2) + "</td><td class=\"num\">100</td><td class=\"num\"></td><td class=\"num\"></td></tr></tfoot></table>");
    H.push('<p class="pd-sub-note">Один материал может относиться к нескольким подтемам, поэтому сумма материалов по подтемам может превышать число материалов.</p>');

    H.push('<h3 class="pd-h3">3.2. Динамика за 30 суток</h3>');
    H.push(fig("Рис. 3.2", "Суточный индекс глобальной напряжённости ВПО и поток материалов", "линия — индекс (0–100), цвет точки — зона; серые столбцы — число материалов за сутки",
      svgLine(DAYS, { bands: ZONE_BANDS, bars: true, avgLine: a30 }),
      "Последние 7 суток: среднее " + nf(a7, 1) + "; предыдущие 7 суток: среднее " + nf(p7, 1) + "; среднее за 30 суток: " + nf(a30, 1) + "."));

    H.push('<h3 class="pd-h3">3.3. Макрорегионы</h3>');
    H.push(fig("Рис. 3.3", "Региональная напряжённость макрорегионов", "шкала 0–100 за 30 суток; фон — зоны",
      svgHBars(regsSorted.map(function (r) { return { label: r.label, value: r.tension, color: zoneOf(r.tension).color, right: r.tension + " · " + nf(r.n_30d, 0) + " мат." }; }),
        { max: 100, labelW: 200, rightW: 90, bands: ZONE_BANDS }),
      "Справа от значения — число материалов региона за 30 суток. Цвет столбца соответствует зоне: зелёный — спокойно, янтарный — умеренно или повышено, красный — кризис."));
    var subKeys = SUBS.map(function (s) { return s.key; });
    function heatColor(v, mx) {
      if (!v) return "background:#f8fafc;color:#94a3b8";
      var t = v / mx;
      if (t >= 0.5) return "background:#dc2626;color:#ffffff";
      if (t >= 0.25) return "background:#f87171;color:#111827";
      if (t >= 0.1) return "background:#fcd34d;color:#111827";
      return "background:#fef3c7;color:#111827";
    }
    var mxCell = 1;
    REGS.forEach(function (r) { subKeys.forEach(function (k) { mxCell = Math.max(mxCell, (r.by_subtheme || {})[k] || 0); }); });
    H.push('<div class="pd-tbl-cap">Таблица 3.2. Макрорегионы: напряжённость и распределение материалов по подтемам за 30 суток</div>');
    H.push('<table class="pd-tbl compact pd-heat"><thead><tr><th>Макрорегион</th><th class="num">Материалов</th><th class="num">Напряжённость</th><th class="ctr">Зона</th>' +
      SUBS.map(function (s) { return '<th class="ctr">' + esc(s.label.replace(" и стратег. стабильность", " / стратег. стабильность")) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      regsSorted.map(function (r) {
        var z = zoneOf(r.tension);
        return "<tr><td>" + esc(r.label) + "</td><td class=\"num\">" + nf(r.n_30d, 0) + "</td><td class=\"num\"><b>" + r.tension + "</b></td><td class=\"ctr\">" + pill(z.label, z.tone) + "</td>" +
          subKeys.map(function (k) { var v = (r.by_subtheme || {})[k] || 0; return '<td class="hm-cell" style="' + heatColor(v, mxCell) + '">' + nf(v, 0) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>");
    H.push('<p class="pd-sub-note">Цвет ячеек подтем: чем темнее красный, тем больше материалов в сочетании «регион — подтема»; светло-жёлтый — мало материалов.</p>');

    /* --- ВЭС --- */
    H.push('<h3 class="pd-h3">3.4. Военно-экономическая составляющая (ВЭС)</h3>');
    if (markets.length) {
      H.push('<div class="pd-fig-pair"><div>' +
        fig("Рис. 3.4", "Изменение рынков и курсов за 7 суток", "%",
          svgDivBars(markets.map(function (m) {
            var v = m.chg7_pct;
            var risk = (m.code === "vix" || m.code === "brent") ? (v > 0 ? C_RED : C_GRN) : C_AMB;
            return { label: m.name, value: v, color: risk };
          }), { w: 340, labelW: 120 }),
          "Для нефти Brent и VIX рост выделен красным (усиление риска), снижение — зелёным; прочие ряды — янтарным.") +
        '</div><div>' +
        fig("Рис. 3.5", "Изменение рынков и курсов за 30 суток", "%",
          svgDivBars(markets.map(function (m) {
            var v = m.chg30_pct;
            var risk = (m.code === "vix" || m.code === "brent") ? (v > 0 ? C_RED : C_GRN) : C_AMB;
            return { label: m.name, value: v, color: risk };
          }), { w: 340, labelW: 120 }), "") +
        "</div></div>");
      H.push('<div class="pd-tbl-cap">Таблица 3.3. Рынки и курсы ВЭС</div>');
      H.push('<table class="pd-tbl compact"><thead><tr><th>Показатель</th><th>Группа</th><th class="num">Дата</th><th class="num">Значение</th><th>Ед.</th><th class="num">За 7 сут, %</th><th class="num">За 30 сут, %</th></tr></thead><tbody>' +
        markets.map(function (m) {
          return "<tr><td>" + esc(m.name) + "</td><td>" + esc(m.group) + "</td><td class=\"num\">" + dmy(m.as_of) + "</td><td class=\"num\"><b>" + nf(m.value, m.value < 1 ? 4 : 2) + "</b></td><td>" + esc(m.unit) + "</td><td class=\"num\">" + signed(m.chg7_pct, 2) + "</td><td class=\"num\">" + signed(m.chg30_pct, 2) + "</td></tr>";
        }).join("") + "</tbody></table>");
    }

    var wb = (VES.wb_mil_gdp || []).slice();
    var wbYear = F.wbYear || (VES.wb_mil_years || [])[0] || "";
    if (wb.length) {
      var wbRows = wb.map(function (c) {
        var v = (c.years && wbYear && c.years[wbYear] != null) ? c.years[wbYear] : (c.year === wbYear || !wbYear ? c.pct_gdp : null);
        return { iso3: c.iso3, country: c.country, v: v, years: c.years || {} };
      }).filter(function (c) { return isNum(c.v); }).sort(function (a, b) { return b.v - a.v; });
      var world = wbRows.filter(function (c) { return c.iso3 === "WLD"; })[0];
      var yrs = (VES.wb_mil_years || []).slice().sort();
      H.push('<div class="pd-tbl-cap">Таблица 3.4. Военные расходы, % ВВП, ' + esc(wbYear) + " год (Всемирный банк)</div>");
      H.push(fig("Рис. 3.6", "Военные расходы стран, % ВВП, " + wbYear + " год", "по убыванию доли",
        svgHBars(wbRows.map(function (c) {
          var col = c.iso3 === "WLD" ? "#475569" : (c.iso3 === "BLR" ? C_AMB : (world && c.v > world.v * 2 ? C_RED : (world && c.v > world.v ? C_AMB : C_GRN)));
          return { label: c.country, value: c.v, color: col, right: nf(c.v, 2) + " %" };
        }), { max: Math.ceil(Math.max.apply(null, wbRows.map(function (c) { return c.v; })) / 5) * 5, labelW: 130, rightW: 60, rowH: 16 }),
        "Красный — более чем вдвое выше среднемирового уровня, янтарный — выше среднемирового, зелёный — не выше среднемирового; серый — мир в среднем. Беларусь выделена янтарным независимо от уровня для удобства поиска."));
      H.push('<table class="pd-tbl compact"><thead><tr><th>Страна</th>' + yrs.map(function (y) { return '<th class="num">' + esc(y) + "</th>"; }).join("") + '<th class="num">Изменение ' + esc(yrs[0]) + "→" + esc(yrs[yrs.length - 1]) + ", п. п.</th></tr></thead><tbody>" +
        wbRows.map(function (c) {
          var d = (isNum(c.years[yrs[0]]) && isNum(c.years[yrs[yrs.length - 1]])) ? c.years[yrs[yrs.length - 1]] - c.years[yrs[0]] : null;
          return '<tr' + (c.iso3 === "WLD" ? ' class="pd-row-world"' : (c.iso3 === "BLR" ? ' class="pd-row-hl"' : "")) + "><td>" + esc(c.country) + "</td>" +
            yrs.map(function (y) { return '<td class="num">' + nf(c.years[y], 2) + "</td>"; }).join("") + '<td class="num">' + signed(d, 2) + "</td></tr>";
        }).join("") + "</tbody></table>");
    }

    var imf = (VES.imf_weo || []).slice();
    var imfYear = F.imfYear || (VES.imf_weo_years || [])[0] || "";
    if (imf.length) {
      var imfRows = imf.map(function (c) { var y = (c.years || {})[imfYear] || {}; return { country: c.country, g: y.gdp_growth, gdp: y.gdp_usd_bn, inf: y.inflation_pct, debt: y.debt_pct_gdp }; })
        .sort(function (a, b) { return (b.gdp || 0) - (a.gdp || 0); });
      H.push('<div class="pd-tbl-cap">Таблица 3.5. Макроэкономический фон, ' + esc(imfYear) + " год (прогноз МВФ WEO)</div>");
      H.push('<table class="pd-tbl compact"><thead><tr><th>Страна</th><th class="num">Рост ВВП, %</th><th class="num">ВВП, млрд $</th><th class="num">Инфляция, %</th><th class="num">Госдолг, % ВВП</th></tr></thead><tbody>' +
        imfRows.map(function (c) {
          return "<tr><td>" + esc(c.country) + "</td><td class=\"num" + (isNum(c.g) && c.g < 0 ? " tc-red" : "") + "\">" + nf(c.g, 1) + "</td><td class=\"num\">" + nf(c.gdp, 0) + "</td><td class=\"num" + (isNum(c.inf) && c.inf >= 10 ? " tc-red" : "") + "\">" + nf(c.inf, 1) + "</td><td class=\"num" + (isNum(c.debt) && c.debt >= 100 ? " tc-amber" : "") + "\">" + nf(c.debt, 1) + "</td></tr>";
        }).join("") + "</tbody></table>");
      H.push('<p class="pd-sub-note">Выделено: красным — снижение ВВП или инфляция 10 % и выше; янтарным — государственный долг 100 % ВВП и выше.</p>');
    }

    var EU = VES.eu_sanctions_full || null;
    if (EU && EU.totals) {
      var T = EU.totals;
      H.push('<div class="pd-tbl-cap">Таблица 3.6. Ограничительные меры ЕС: сводка</div>');
      H.push('<div class="pd-mini-stats">' +
        [["Режимов санкций", K.eu_sanctions_count], ["Объектов в перечнях", T.unique_targets], ["Физических лиц", T.persons], ["Организаций", T.organizations], ["Судов", T.vessels], ["Объектов имущества", T.assets]].map(function (x) {
          return '<div class="pd-mini-stat"><div class="v">' + nf(x[1], 0) + '</div><div class="k">' + esc(x[0]) + "</div></div>";
        }).join("") + "</div>");
      var progNames = { "EU-RUS": "ЕС — Россия", "EU-UKR": "ЕС — Украина (территориальная целостность)", "EU-BLR": "ЕС — Беларусь", "EU-RUSDA": "ЕС — Россия (дестабилизирующие действия)" };
      var bp = EU.by_program || {};
      H.push('<table class="pd-tbl compact"><thead><tr><th>Программа санкций ЕС</th><th class="num">Записей в перечне</th>' + (EU.package_22 ? '<th>Последний пакет</th>' : "") + "</tr></thead><tbody>" +
        Object.keys(bp).sort(function (a, b) { return bp[b] - bp[a]; }).map(function (k, i) {
          var p22 = "";
          if (EU.package_22) p22 = i === 0 ? "пакет от " + dmy(EU.package_22.date) + ": " + nf(EU.package_22.unique_entries, 0) + " записей, из них судов " + nf(EU.package_22.vessels_added, 0) : "";
          return "<tr><td>" + esc(progNames[k] || k) + "</td><td class=\"num\">" + nf(bp[k], 0) + "</td>" + (EU.package_22 ? "<td>" + esc(p22) + "</td>" : "") + "</tr>";
        }).join("") + "</tbody></table>");
      H.push('<p class="pd-sub-note">Одна запись может относиться к нескольким программам, поэтому сумма по программам может превышать число объектов. Данные на ' + esc(String(EU.as_of || "").replace("UTC+03:00", "Минск")) + ".</p>");
    }

    /* ---------- 4. ДИАГНОСТИКА И ПРОГНОЗ ---------- */
    H.push('<div class="pd-page-break"></div>');
    H.push(secHd("4", "Диагностика и прогноз развития ВПО", "тренды, факторы, сценарии"));
    H.push('<h3 class="pd-h3">4.1. Тренды и факторы сдвигов</h3>');
    var diag = [];
    if (isNum(dIdx)) {
      var dir = dIdx > 1 ? "вырос" : (dIdx < -1 ? "снизился" : "почти не изменился");
      diag.push("Средний индекс за последние 7 суток (" + nf(a7, 1) + ") " + dir + " относительно предыдущих 7 суток (" + nf(p7, 1) + "): " + signed(dIdx, 1) + " пункта. Относительно среднего за 30 суток (" + nf(a30, 1) + ") отклонение составляет " + signed(a7 - a30, 1) + " пункта.");
    }
    if (peak) diag.push("Пик суточного индекса — " + peak.index + " (" + dmy(peak.day) + "); последнее суточное значение — " + (DAYS.length ? DAYS[DAYS.length - 1].index + " (" + dmy(DAYS[DAYS.length - 1].day) + ", материалов: " + nf(DAYS[DAYS.length - 1].n, 0) + ")" : "—") + ". Суточные значения колеблются сильнее недельного среднего, поэтому для выводов используется среднее за 7 суток.");
    var lastDay = DAYS.length ? DAYS[DAYS.length - 1] : null;
    if (lastDay && lastDay.points) {
      var drops = SUBS.map(function (s) {
        var lp = (lastDay.points[s.key] || {}).contrib;
        return { label: s.label, last: lp, avg7: s.contrib };
      }).filter(function (x) { return isNum(x.last); }).sort(function (a, b) { return (a.last - a.avg7) - (b.last - b.avg7); });
      if (drops.length) diag.push("Вклад подтем в последние сутки по сравнению со средним за 7 суток: " + drops.map(function (x) { return esc(x.label) + " " + nf(x.last, 1) + " против " + nf(x.avg7, 1); }).join("; ") + ".");
    }
    if (topRegs.length) diag.push("Региональная напряжённость достигла потолка шкалы (100) в регионах: " + regsSorted.filter(function (r) { return r.tension >= 100; }).map(function (r) { return esc(r.label); }).join(", ") + topShareText(regsSorted.filter(function (r) { return r.tension >= 100; }), SUBS) + ".");
    H.push('<ul class="pd-exec-list" style="margin-bottom:6pt">' + diag.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>");

    H.push('<h3 class="pd-h3">4.2. Качество прогноза</h3>');
    var fam = LV.by_family || {};
    var famNames = { news: "Новостные потоки", gdelt: "События GDELT (открытая база мировых новостей)", market: "Рынки" };
    H.push('<table class="pd-tbl compact"><thead><tr><th>Направление прогноза</th><th class="num">Проверено окон</th><th class="num">Оценка Брайера (Brier)</th><th class="num">Индекс качества Брайера (BSS), %</th></tr></thead><tbody>' +
      '<tr class="pd-row-world"><td>Все направления</td><td class="num">' + nf(LV.n_all, 0) + "</td><td class=\"num\">" + nf(LV.brier, 4) + "</td><td class=\"num\">" + signed(LV.bss_pct, 1) + "</td></tr>" +
      Object.keys(fam).map(function (k) { var f = fam[k] || {}; return "<tr><td>" + esc(famNames[k] || k) + "</td><td class=\"num\">" + nf(f.n, 0) + "</td><td class=\"num\">" + nf(f.brier, 4) + "</td><td class=\"num " + (f.bss_pct > 0 ? "tc-green" : "tc-red") + "\">" + signed(f.bss_pct, 1) + "</td></tr>"; }).join("") +
      "</tbody></table>");
    H.push('<p class="pd-sub-note">Оценка Брайера базового прогноза: ' + nf(LV.brier_clim, 4) + ". Доля окон, где исход совпал с наиболее вероятным по прогнозу вариантом (порог 50 %): " + nf(LV.hit_p50_pct, 1) + " %. Расчёт прогноза: " + esc(String(LV.computed_at || "").replace("T", " ").slice(0, 16)) + " (Минск).</p>");

    H.push('<h3 class="pd-h3 pd-h3-amber">4.3. Риски на 15 суток</h3>');
    if (risks.length) {
      H.push(fig("Рис. 4.1", "Вероятность рисков прогноза (первые 12 по убыванию вероятности)", "%; цвет — уровень вероятности",
        svgHBars(risks.slice(0, 12).map(function (r) { return { label: r.event + " · " + dm(r.date_from) + "–" + dm(r.date_to), value: r.probability, color: probTone(r.probability).color, right: nf(r.probability, 0) + " % (об. " + nf(r.baseline, 0) + " %)" }; }),
          { max: 100, labelW: 250, rightW: 100, rowH: 17 }),
        "Красный — вероятность 50 % и выше, янтарный — от 30 до 49 %, зелёный — ниже 30 %. «Об.» — обычная частота события в аналогичных окнах.",
        legend([{ color: C_RED, label: "≥ 50 %" }, { color: C_AMB, label: "30–49 %" }, { color: C_GRN, label: "< 30 %" }])));
      H.push('<div class="pd-tbl-cap">Таблица 4.1. Риски прогноза на 15 суток по убыванию вероятности</div>');
      H.push('<table class="pd-tbl compact"><thead><tr><th>Событие</th><th class="pd-nowrap">Окно</th><th class="num">Вероятность</th><th class="num">Обычная частота</th><th class="num">Превышение над обычным, раз</th><th>Пояснение модели</th></tr></thead><tbody>' +
        risks.map(function (r) {
          var t = probTone(r.probability);
          var cls = t.tone === "red" ? "pd-row-risk-hi" : (t.tone === "amber" ? "pd-row-risk-mid" : "pd-row-risk-lo");
          return '<tr class="' + cls + '"><td>' + esc(r.event) + "</td><td class=\"pd-nowrap\">" + dm(r.date_from) + "–" + dm(r.date_to) + "</td><td class=\"num\">" + barCell(r.probability) + "</td><td class=\"num\">" + nf(r.baseline, 0) + " %</td><td class=\"num" + (r.lift >= 1.3 ? " tc-red" : "") + "\">" + nf(r.lift, 2) + "</td><td>" + esc(plainExplain(r.explain || "")) + "</td></tr>";
        }).join("") + "</tbody></table>");
    }

    H.push('<h3 class="pd-h3">4.4. Сценарии на 30–90 суток по макрорегионам</h3>');
    if (scen.length) {
      H.push('<table class="pd-tbl compact"><thead><tr><th>Макрорегион</th><th class="num">Напряжённость</th><th class="num">Материалов за 30 сут</th><th>Базовый сценарий</th><th>Признак эскалации</th><th>Признак разрядки</th></tr></thead><tbody>' +
        scen.map(function (s) {
          var z = zoneOf(s.tension);
          var cls = z.tone === "red" ? "pd-row-risk-hi" : (z.tone === "amber" ? "pd-row-risk-mid" : "pd-row-risk-lo");
          return '<tr class="' + cls + '"><td>' + esc(s.region) + "</td><td class=\"num\"><b>" + s.tension + "</b></td><td class=\"num\">" + nf(s.n_30d, 0) + "</td><td>" + esc(s.base) + "</td><td>" + esc(s.escalation_trigger) + "</td><td>" + esc(s.deescalation_trigger) + "</td></tr>";
        }).join("") + "</tbody></table>");
      H.push('<p class="pd-sub-note">Сценарии описательные: числовая вероятность для них моделью не рассчитывается, поэтому цвет строки задан по зоне региональной напряжённости (красный — кризис, янтарный — умеренно или повышено, зелёный — спокойно). Числовые вероятности приведены в таблице 4.1.</p>');
    }
    H.push('<div class="pd-box pd-box-accent"><div class="pd-box-title">Выводы и рекомендации</div><ul class="pd-exec-list">' +
      "<li>Обстановка в мире по индексу ВПО находится в зоне «" + esc(K.tension_zone || zone.label) + "» (" + nf(idx, 0) + " из 100)" + (isNum(dIdx) ? ", изменение за неделю " + signed(dIdx, 1) + " пункта" : "") + ".</li>" +
      (lifted.length ? "<li>Приоритет наблюдения — риски, превышающие обычную частоту в 1,3 раза и более: " + lifted.slice(0, 4).map(function (r) { return esc(r.event) + " (" + dm(r.date_from) + "–" + dm(r.date_to) + ")"; }).join(", ") + ".</li>" : "") +
      "<li>При оценке отдельных сообщений учитывать уровень доказательности: доля единичных сообщений и заявлений, требующих сверки, составляет " + (evTotal ? nf(100 * ((EVD.single || 0) + (EVD.claim || 0)) / evTotal, 0) : "—") + " %.</li>" +
      "<li>Прогноз модели точнее базового прогноза: индекс качества Брайера (BSS) " + signed(LV.bss_pct, 1) + " %, однако вероятности следует трактовать как оценки, а не как гарантированные исходы.</li>" +
      "</ul></div>");

    /* ---------- 5. ПРИЛОЖЕНИЕ ---------- */
    H.push('<div class="pd-page-break"></div>');
    H.push(secHd("5", "Приложение: ключевые события и источники", "по убыванию важности"));
    H.push('<p class="pd-p">Ключевые сюжеты раздела' + (filtered ? " с учётом активных фильтров (" + esc(filterText) + ")" : "") + ", упорядоченные по убыванию балла важности (определение — в таблице 2.2). Заголовки приведены на русском языке; ссылка ведёт на первоисточник.</p>");
    if (!stories.length) {
      H.push('<p class="pd-p"><b>По выбранным фильтрам сюжетов не найдено.</b></p>');
    } else {
      H.push('<table class="pd-tbl compact pd-ev-tbl"><thead><tr><th class="num">№</th><th class="pd-nowrap">Дата</th><th>Материал и источник</th><th>Регион / подтема</th><th class="ctr">Острота, 1–5</th><th class="num">Балл важности</th><th>Уровень доказательности</th></tr></thead><tbody>' +
        stories.map(function (s, i) {
          var sc = s.scores || {}, ev = s.evidence || {};
          var u = safeUrl(ev.url);
          var p = sc.priority_score;
          var pc = isNum(p) ? (p >= 60 ? "tc-red" : (p >= 40 ? "tc-amber" : "tc-green")) : "";
          return '<tr><td class="num">' + (i + 1) + "</td><td class=\"pd-nowrap\">" + dmy(s.day) + "</td><td><div class=\"pd-ev-title\">" + esc(cleanTitle(s.title)) + "</div>" +
            (u ? '<a class="pd-src-link" href="' + esc(u) + '">' + esc(ev.source || hostOf(u)) + " · " + esc(hostOf(u)) + "</a>" : '<span class="pd-ev-sum">' + esc(ev.source || "") + "</span>") + "</td>" +
            "<td>" + esc(s.region_label) + '<div class="pd-ev-sum">' + esc(s.subtheme_label) + "</div></td>" +
            '<td class="ctr">' + nf(sc.tension_1_5, 0) + "</td><td class=\"num " + pc + "\">" + nf(p, 0) + "</td><td>" + esc(ev.status_label || "—") + (isNum(ev.confirmations) ? '<div class="pd-ev-sum">подтверждений: ' + ev.confirmations + "</div>" : "") + "</td></tr>";
        }).join("") + "</tbody></table>");
    }
    H.push('<div class="pd-endnote"><div><b>КОНТУР — I-OSINT BY</b> · Аналитический отчёт «ВПО (мир)» · срез ' + esc(genAt || asOf) + ' (Минск, UTC+3)<br>Отчёт сформирован локально в браузере из расшифрованных данных закрытого раздела и не публикуется на сервере. Новости и данные — собственность их источников.</div><div><b>© 2026 GREEN-CBR</b></div></div>');
    return H.join("\n");
  }

  REPORT_BUILDERS.vpo_mir = { build: buildVpoReport, title: "Аналитический отчёт: ВПО (мир)" };

  function activeBuilder(sec) {
    var b = sec && REPORT_BUILDERS[sec.slug];
    return b && typeof b.build === "function" ? b : null;
  }
  function removeDoc() {
    var d = document.getElementById("cbr-pdf-doc");
    if (d && d.parentNode) d.parentNode.removeChild(d);
    if (document.body) document.body.classList.remove("cbr-pdf-doc-mode");
    if (document.documentElement) document.documentElement.classList.remove("cbr-pdf-doc-html");
  }
  /* Возвращает true, если документ собран; false — генератора нет или данных нет (тогда прежняя схема). */
  function buildDocForPrint(sec, info) {
    var b = activeBuilder(sec);
    if (!b) return false;
    var html = null;
    try { html = b.build(sec, info); } catch (e) { html = null; }
    if (!html) return false;
    removeDoc();
    var doc = document.createElement("article");
    doc.id = "cbr-pdf-doc";
    doc.setAttribute("lang", "ru");
    doc.innerHTML = html;
    document.body.appendChild(doc);
    document.body.classList.add("cbr-pdf-doc-mode");
    document.documentElement.classList.add("cbr-pdf-doc-html");
    return true;
  }

  function preparePrint() {
    if (isSectionLocked()) return false;
    var sec = detectSection();
    var info = getAsofInfo();
    if (buildDocForPrint(sec, info)) {
      if (origTitle === null) origTitle = document.title;
      document.title = "KONTUR_" + sec.slug + "_" + info.ymd;
      return true;
    }
    removeDoc();
    ensurePrintHeaderFooter(sec, info);
    snapshotCanvases();
    expandDetailsForPrint();

    if (origTitle === null) origTitle = document.title;
    document.title = "KONTUR_" + sec.slug + "_" + info.ymd;
    return true;
  }

  function cleanupPrint() {
    removeDoc();
    if (origTitle !== null) {
      document.title = origTitle;
      origTitle = null;
    }
    for (var i = 0; i < tempImages.length; i++) {
      if (tempImages[i] && tempImages[i].parentNode) {
        tempImages[i].parentNode.removeChild(tempImages[i]);
      }
    }
    tempImages = [];
    for (var j = 0; j < hiddenCanvases.length; j++) {
      if (hiddenCanvases[j]) hiddenCanvases[j].classList.remove("cbr-pdf-canvas-hidden");
    }
    hiddenCanvases = [];
    for (var k = 0; k < openedDetails.length; k++) {
      if (openedDetails[k]) openedDetails[k].removeAttribute("open");
    }
    openedDetails = [];
  }

  function runPdfReport() {
    updateButtonState();
    if (isSectionLocked()) {
      showToast("Откройте раздел ключом доступа, чтобы сформировать PDF-отчёт по последнему срезу.");
      var inp = document.querySelector("#kgate input.k, #gate input.k, #kgate input, #gate input");
      if (inp && typeof inp.focus === "function") {
        try { inp.focus(); } catch (e) {}
      }
      return false;
    }
    var ok = preparePrint();
    if (!ok) return false;
    setTimeout(function () {
      try {
        window.print();
      } finally {
        setTimeout(cleanupPrint, 1200);
      }
    }, 60);
    return true;
  }

  function mountButton() {
    if (document.getElementById("cbr-pdf-btn")) return;
    var bar = document.querySelector("header.cbr-bar");
    if (!bar) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "cbr-pdf-btn";
    btn.className = "cbr-pdf-btn";
    btn.setAttribute("aria-label", "Отчет PDF");
    btn.innerHTML =
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 1.5h5.5L13 5v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1z"/>' +
      '<path d="M9.5 1.5V5H13"/>' +
      '<path d="M5.5 8.5h5M5.5 11h3.5"/>' +
      "</svg><span>Отчет PDF</span>";

    btn.addEventListener("click", runPdfReport);
    bar.appendChild(btn);
    btnEl = btn;
    updateButtonState();

    if (window.MutationObserver && document.body) {
      var mo = new MutationObserver(updateButtonState);
      mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }
  }

  window.addEventListener("beforeprint", function () {
    if (!isSectionLocked() && origTitle === null) {
      preparePrint();
    }
  });
  window.addEventListener("afterprint", cleanupPrint);

  window.KONTUR_PDF_REPORT = {
    open: runPdfReport,
    prepare: preparePrint,
    cleanup: cleanupPrint,
    isLocked: isSectionLocked,
    detectSection: detectSection,
    getAsofInfo: getAsofInfo,
    builders: REPORT_BUILDERS,
    buildDoc: buildDocForPrint
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountButton);
  } else {
    mountButton();
  }
})();
