/* КОНТУР - I-OSINT BY — единый модуль формирования PDF-отчёта раздела (t360u; t367u — аналитические документы A4; t367u2 — Карта напряжённости, Аналитика БПЛА, ИИД-100, Таймлайн, Прогноз; t367u3 — Новостная карта, Карта реестра, Граф связей, ОИ 5×5, общие страницы, © 2026 GREEN-CBR) */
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
    { re: /\/tension\/?/i, name: "Карта напряжённости", slug: "tension_karta", closed: false },
    { re: /\/vpo\/?/i, name: "Военно-политическая обстановка (мир)", slug: "vpo_mir", closed: true },
    { re: /\/teiti\/?/i, name: "ТЭиТИ (ТЭК и транспорт)", slug: "teiti", closed: true },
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
      out.push('<text class="pd-svg-mono" x="' + (L + pw - 2) + '" y="' + (T + 8) + '" text-anchor="end" font-size="7.6" font-weight="700" fill="' + C_RED_D + '">макс. ' + series[imax].index + " (" + dm(series[imax].day) + ")</text>");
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


  /* =====================================================================
     t367u этап 2: генераторы A4-документов — Карта напряжённости, Аналитика БПЛА,
     ИИД-100, Таймлайн сюжетов, Прогноз на 15 суток. Общие блоки документа.
     ===================================================================== */
  var C_AMB_D = "#b45309", C_SLATE = "#94a3b8", C_SLATE_D = "#64748b";
  function txtOf(el) { return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function elVal(id) { var e = document.getElementById(id); return e ? String(e.value || "").trim() : ""; }
  function elTxt(id) {
    var e = document.getElementById(id);
    if (!e) return "";
    if (e.options && e.selectedIndex >= 0) return String(e.options[e.selectedIndex].textContent || "").trim();
    return String(e.value || "").trim();
  }
  function elChk(id) { var e = document.getElementById(id); return !!(e && e.checked); }
  function isHiddenEl(el) {
    if (!el) return true;
    if (el.hidden) return true;
    var st = el.style;
    if (st && st.display === "none") return true;
    return false;
  }
  function numOf(s) {
    var m = String(s == null ? "" : s).replace(/\s|\u00a0/g, "").replace(",", ".").match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }
  function pct(a, b, d) { return b ? nf(100 * a / b, d == null ? 0 : d) + " %" : "—"; }
  function plural(n, one, few, many) {
    n = Math.abs(Math.round(n || 0)); var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  function dtm(iso) {
    var m = String(iso || "").match(/(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (m) return m[3] + "." + m[2] + "." + m[1] + " " + m[4] + ":" + m[5];
    return dmy(iso);
  }
  function loadJsonSync(url) {
    try {
      var x = new XMLHttpRequest();
      x.open("GET", url, false);
      x.send(null);
      if ((x.status >= 200 && x.status < 300) || (x.status === 0 && x.responseText)) return JSON.parse(x.responseText);
    } catch (e) {}
    return null;
  }
  function linkHtml(title, url, src) {
    var u = safeUrl(url);
    var t = esc(cleanTitle(title));
    return (u ? '<a class="pd-src-link" href="' + esc(u) + '">' + t + "</a>" : '<span class="pd-ev-title">' + t + "</span>") +
      (src ? '<div class="pd-ev-sum">' + esc(src) + "</div>" : "");
  }
  function execCard2(cls, lbl, func, items) {
    items = (items || []).filter(Boolean);
    if (!items.length) items = ["Данных для этого вывода в текущем срезе нет."];
    return '<div class="pd-exec-card ' + cls + '"><div class="pd-exec-head"><span class="pd-exec-lbl">' + lbl + '</span><span class="pd-exec-func">' + func + '</span></div><ul class="pd-exec-list">' +
      items.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></div>";
  }
  function execStack(what, why, act) {
    return '<div class="pd-exec-stack">' +
      execCard2("ec-what", "Что произошло", "информационная часть", what) +
      execCard2("ec-why", "Почему это произошло", "диагностическая часть", why) +
      execCard2("ec-act", "Что делать дальше / ключевые риски", "прогностическая часть", act) +
      "</div>";
  }
  function coverBlock(o) {
    var H = [];
    H.push('<div class="pd-running-meta" data-meta="' + esc(o.short + " · срез " + o.asOf) + '"></div>');
    H.push('<header class="pd-cover-top"><div class="pd-brand-group"><div class="pd-brand-mark">К</div><div><div class="pd-brand-name">КОНТУР — I-OSINT BY</div><div class="pd-brand-sub">Информационно-аналитический контур · © 2026 GREEN-CBR</div></div></div>' +
      '<div class="pd-cover-badges"><span class="pd-class-pill">' + esc(o.badge) + "</span></div></header>");
    H.push('<h1 class="pd-hero-title">' + esc(o.title) + "</h1>");
    H.push('<p class="pd-hero-sub">' + o.sub + "</p>");
    H.push('<div class="pd-meta-grid">' +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Дата и время среза (Минск, UTC+3)</div><div class="pd-meta-v">' + esc(o.genAt || "—") + "</div></div>" +
      '<div class="pd-meta-cell"><div class="pd-meta-k">' + esc(o.asOfLabel || "Дата данных") + '</div><div class="pd-meta-v">' + esc(o.asOf2 || o.asOf) + "</div></div>" +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Анализируемый период</div><div class="pd-meta-v">' + esc(o.period) + "</div></div>" +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Активные фильтры раздела</div><div class="pd-meta-v">' + esc(o.filters) + "</div></div>" +
      "</div>");
    H.push('<nav class="pd-toc">' + o.toc.map(function (t) {
      return '<div class="pd-toc-item"><span class="pd-toc-n">' + t[0] + '</span><span class="pd-toc-t">' + esc(t[1]) + '</span><span class="pd-toc-d">' + esc(t[2]) + "</span></div>";
    }).join("") + "</nav>");
    return H.join("\n");
  }
  function endNote2(name, genAt, closed) {
    return '<div class="pd-endnote"><div><b>КОНТУР — I-OSINT BY</b> · Аналитический отчёт «' + esc(name) + '» · срез ' + esc(genAt) + ' (Минск, UTC+3)<br>' +
      (closed ? "Отчёт сформирован локально в браузере из расшифрованных данных закрытого раздела и не публикуется на сервере. " : "Отчёт сформирован в браузере из данных последнего среза раздела. ") +
      'Новости и данные — собственность их источников.</div><div><b>© 2026 GREEN-CBR</b></div></div>';
  }
  function defsTable(defs) {
    return '<table class="pd-tbl compact"><thead><tr><th style="width:27%">Показатель</th><th>Определение и правило расчёта</th></tr></thead><tbody>' +
      defs.map(function (d) { return "<tr><td><b>" + esc(d[0]) + "</b></td><td>" + d[1] + "</td></tr>"; }).join("") + "</tbody></table>";
  }
  function tblCap(t) { return '<div class="pd-tbl-cap">' + esc(t) + "</div>"; }
  /* Таблица: cols = [{t, cls, w}], rows = массив массивов HTML-ячеек (или {cells, cls}) */
  function tbl2(cols, rows, cls) {
    return '<table class="pd-tbl compact ' + (cls || "") + '"><thead><tr>' + cols.map(function (c) {
      return '<th' + (c.cls ? ' class="' + c.cls + '"' : "") + (c.w ? ' style="width:' + c.w + '"' : "") + ">" + c.t + "</th>";
    }).join("") + "</tr></thead><tbody>" + rows.map(function (r) {
      var cells = r.cells || r, rc = r.cls || "";
      return "<tr" + (rc ? ' class="' + rc + '"' : "") + ">" + cells.map(function (v, i) {
        var c = cols[i] || {};
        return "<td" + (c.cls ? ' class="' + c.cls + '"' : "") + ">" + (v == null ? "—" : v) + "</td>";
      }).join("") + "</tr>";
    }).join("") + "</tbody></table>";
  }
  function ulList(items) {
    return '<ul class="pd-exec-list" style="margin:2pt 0 6pt 12pt">' + items.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
  }

  /* ---------- SVG: столбцы по времени (динамика количества) ---------- */
  function svgCols(items, opt) {
    opt = opt || {};
    var W = opt.w || 680, H = opt.h || 190, L = 32, R = 10, T = 14, B = 30;
    var pw = W - L - R, ph = H - T - B, n = items.length || 1;
    var mx = opt.max || Math.max.apply(null, items.map(function (s) { return s.value || 0; }).concat([1]));
    var step = pw / n, bw = Math.max(1.5, step * 0.68);
    var out = ['<svg viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg" role="img">'];
    for (var k = 0; k <= 4; k++) {
      var tv = mx * k / 4, y = T + ph * (1 - k / 4);
      out.push('<line x1="' + L + '" y1="' + y + '" x2="' + (L + pw) + '" y2="' + y + '" stroke="#e2e8f0" stroke-width="0.6"/>');
      out.push('<text class="pd-svg-mono" x="' + (L - 4) + '" y="' + (y + 3) + '" text-anchor="end" font-size="7.4" fill="#64748b">' + nf(tv, mx < 8 && mx !== Math.round(mx) ? 1 : 0) + "</text>");
    }
    var imax = 0;
    items.forEach(function (s, i) {
      var v = s.value || 0, h = ph * v / mx;
      if (v > (items[imax].value || 0)) imax = i;
      out.push('<rect x="' + (L + step * i + (step - bw) / 2) + '" y="' + (T + ph - h) + '" width="' + bw + '" height="' + Math.max(0, h) + '" fill="' + (s.color || C_AMB) + '"/>');
    });
    var ls = Math.max(1, Math.ceil(n / (opt.maxLabels || 12)));
    items.forEach(function (s, i) {
      if (i % ls === 0 || i === n - 1) out.push('<text class="pd-svg-mono" x="' + (L + step * i + step / 2) + '" y="' + (T + ph + 12) + '" text-anchor="middle" font-size="7.2" fill="#64748b">' + esc(s.label) + "</text>");
    });
    if (items.length && (items[imax].value || 0) > 0) {
      var lx = Math.min(Math.max(L + step * imax + step / 2, L + 24), L + pw - 24);
      out.push('<text class="pd-svg-mono" x="' + lx + '" y="' + (T + ph - ph * (items[imax].value || 0) / mx - 4) + '" text-anchor="middle" font-size="7.4" font-weight="700" fill="#111827">макс. ' + nf(items[imax].value, 0) + "</text>");
    }
    out.push('<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (L + pw) + '" y2="' + (T + ph) + '" stroke="#94a3b8" stroke-width="0.6"/>');
    if (opt.xLabel) out.push('<text class="pd-svg-lbl" x="' + (L + pw / 2) + '" y="' + (H - 3) + '" text-anchor="middle" font-size="7.4" fill="#64748b">' + esc(opt.xLabel) + "</text>");
    out.push("</svg>");
    return out.join("");
  }

  /* ---------- SVG: сгруппированные горизонтальные столбцы (сравнение двух периодов) ---------- */
  function svgGroupBars(rows, opt) {
    opt = opt || {};
    var W = opt.w || 680, lw = opt.labelW || 190, rw = opt.rightW || 80, rh = opt.rowH || 26, top = 6;
    var H = top + rows.length * rh + 20, pw = W - lw - rw;
    var mx = opt.max || Math.max.apply(null, rows.map(function (r) { return Math.max(r.a || 0, r.b || 0); }).concat([1]));
    var out = ['<svg viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg" role="img">'];
    rows.forEach(function (r, i) {
      var y = top + i * rh, bh = (rh - 8) / 2;
      out.push('<text class="pd-svg-lbl" x="' + (lw - 6) + '" y="' + (y + rh / 2 + 3) + '" text-anchor="end" font-size="9" fill="#1f2937">' + esc(r.label) + "</text>");
      out.push('<rect x="' + lw + '" y="' + (y + 3) + '" width="' + Math.max(0.6, pw * (r.a || 0) / mx) + '" height="' + bh + '" fill="' + (r.colorA || C_SLATE) + '"/>');
      out.push('<rect x="' + lw + '" y="' + (y + 4 + bh) + '" width="' + Math.max(0.6, pw * (r.b || 0) / mx) + '" height="' + bh + '" fill="' + (r.colorB || C_AMB) + '"/>');
      out.push('<text class="pd-svg-mono" x="' + (lw + pw + 6) + '" y="' + (y + rh / 2 + 3) + '" font-size="8.4" font-weight="700" fill="#111827">' + esc(r.right != null ? r.right : nf(r.a, 0) + " / " + nf(r.b, 0)) + "</text>");
    });
    var yb = top + rows.length * rh;
    out.push('<line x1="' + lw + '" y1="' + yb + '" x2="' + (lw + pw) + '" y2="' + yb + '" stroke="#94a3b8" stroke-width="0.6"/>');
    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var x = lw + pw * f;
      out.push('<text class="pd-svg-mono" x="' + x + '" y="' + (yb + 12) + '" text-anchor="middle" font-size="7.6" fill="#64748b">' + nf(mx * f, mx < 10 ? 1 : 0) + "</text>");
    });
    out.push("</svg>");
    return out.join("");
  }

  /* ---------- SVG: линия индекса 0–100 с необязательными столбцами количества ---------- */
  function svgIndexLine(series, opt) {
    opt = opt || {};
    var S = series.map(function (s) { return { day: s.day, index: isNum(s.value) ? s.value : 0, n: s.n || 0 }; });
    return svgLine(S, { bands: opt.bands, bars: !!opt.bars, avgLine: opt.avgLine, h: opt.h || 205, xLabel: opt.xLabel });
  }


  /* ======================= ГЕНЕРАТОР: КАРТА НАПРЯЖЁННОСТИ ======================= */
  var TM_LEVELS = [
    { level: 4, label: "Критический", range: "75–100", color: "#b91c1c", tone: "red" },
    { level: 3, label: "Высокий", range: "50–74", color: "#ea580c", tone: "amber" },
    { level: 2, label: "Повышенный", range: "25–49", color: "#eab308", tone: "amber" },
    { level: 1, label: "Низкий", range: "1–24", color: "#4ade80", tone: "green" },
    { level: 0, label: "Нет данных в срезе", range: "0", color: "#cbd5e1", tone: "slate" }
  ];
  var TM_THEMES = [
    ["conflicts", "Боевые действия и эскалации", "1,5", C_RED],
    ["nuclear", "Ядерная и стратегическая безопасность", "1,3", C_RED_D],
    ["alliances", "Военные союзы, учения и переброска сил", "1,0", C_AMB],
    ["hybrid", "Гибридные угрозы, диверсии и кибератаки", "0,95", C_AMB_D],
    ["sanctions_ves", "Санкции, ВПК и военные расходы", "0,85", C_AMB_L],
    ["diplomacy", "Дипломатия и переговоры", "0,45", C_GRN]
  ];
  function tmLevel(lv) { for (var i = 0; i < TM_LEVELS.length; i++) if (TM_LEVELS[i].level === lv) return TM_LEVELS[i]; return TM_LEVELS[4]; }
  function tmLevelOfScore(s) { if (!(s > 0)) return tmLevel(0); if (s < 25) return tmLevel(1); if (s < 50) return tmLevel(2); if (s < 75) return tmLevel(3); return tmLevel(4); }
  function tmThemeName(k) { for (var i = 0; i < TM_THEMES.length; i++) if (TM_THEMES[i][0] === k) return TM_THEMES[i][1]; return k; }

  function tensionMapFigure() {
    var svg = document.getElementById("tm-svg");
    if (!svg || !svg.querySelector("path")) return "";
    var c = svg.cloneNode(true);
    c.removeAttribute("id"); c.removeAttribute("class");
    c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    c.removeAttribute("style");
    var kids = c.querySelectorAll("*");
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      el.removeAttribute("class");
      if (el.tagName.toLowerCase() === "line") el.setAttribute("stroke", "#e2e8f0");
      var f = (el.getAttribute("fill") || "").toLowerCase();
      if (f === "#334155") el.setAttribute("fill", "#e2e8f0");
      if (el.tagName.toLowerCase() === "path") { el.setAttribute("stroke", "#ffffff"); el.setAttribute("stroke-width", "0.45"); }
      if (el.tagName.toLowerCase() === "circle") { el.setAttribute("stroke", "#475569"); el.setAttribute("stroke-width", "0.4"); }
    }
    var bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bg.setAttribute("x", "0"); bg.setAttribute("y", "0"); bg.setAttribute("width", "1000"); bg.setAttribute("height", "490"); bg.setAttribute("fill", "#f8fafc");
    c.insertBefore(bg, c.firstChild);
    return c.outerHTML;
  }

  function buildTensionReport(sec, info) {
    var D = window.TENSION_DATA;
    if (!D || !D.countries) return null;
    var S = D.sources_summary || {};
    var all = D.countries.slice();
    var F = { q: elVal("tm-q"), cont: elVal("tm-f-cont"), lvl: elVal("tm-f-lvl"), empty: elChk("tm-show-empty") };
    var filtered = !!(F.q || F.cont || F.lvl || F.empty);
    var ql = F.q.toLowerCase();
    var rows = all.filter(function (c) {
      if (!F.empty && !(c.total > 0)) return false;
      if (F.cont && c.continent !== F.cont) return false;
      if (F.lvl !== "" && String(c.level) !== F.lvl) return false;
      if (ql) {
        var hay = (c.name + " " + c.iso + " " + (c.top3 || []).map(function (t) { return t.title + " " + t.source; }).join(" ")).toLowerCase();
        if (hay.indexOf(ql) < 0) return false;
      }
      return true;
    }).sort(function (a, b) { return (b.score - a.score) || (b.kinetic - a.kinetic) || (b.total - a.total); });
    var filterText = filtered ? [
      F.q ? "поиск: «" + F.q + "»" : "", F.cont ? "континент: " + F.cont : "",
      F.lvl !== "" ? "уровень: " + tmLevel(parseInt(F.lvl, 10)).label : "", F.empty ? "показаны страны без данных в срезе" : ""
    ].filter(Boolean).join("; ") : "фильтры не заданы (все континенты, все уровни; страны без данных в срезе скрыты)";

    var genAt = String(D.as_of || info.asof || "").replace("T", " ").replace(/Europe\/Minsk/i, "").trim();
    var asOf = dmy(D.as_of || info.ymd);
    var active = all.filter(function (c) { return c.total > 0; });
    var byLvl = {}; TM_LEVELS.forEach(function (l) { byLvl[l.level] = all.filter(function (c) { return c.level === l.level; }).length; });
    var hi = active.filter(function (c) { return c.level >= 3; });
    var conts = (D.continents || []).slice().sort(function (a, b) { return (b.score - a.score) || (b.kinetic - a.kinetic); });
    var top = rows.filter(function (c) { return c.total > 0; });
    var hot1 = top[0] || null, hotC = conts[0] || null;
    var t30 = sum(active.map(function (c) { return c.total; })), t7 = sum(active.map(function (c) { return c.total_7d; }));
    var kin = sum(active.map(function (c) { return c.kinetic; }));
    var themeTot = {}; TM_THEMES.forEach(function (t) { themeTot[t[0]] = sum(active.map(function (c) { return (c.by_theme || {})[t[0]] || 0; })); });
    var themeAll = sum(TM_THEMES.map(function (t) { return themeTot[t[0]]; }));
    var themesSorted = TM_THEMES.slice().sort(function (a, b) { return themeTot[b[0]] - themeTot[a[0]]; });
    /* темп: доля материалов последних 7 суток; равномерный темп дал бы 7/30 ≈ 23 % */
    function pace(c) { return c.total > 0 ? c.total_7d / c.total : null; }
    var paceAll = t30 ? t7 / t30 : null;
    var accel = top.filter(function (c) { return c.total >= 5 && pace(c) >= 0.35; }).sort(function (a, b) { return pace(b) - pace(a); });
    var kinShare = function (c) { return c.total > 0 ? c.kinetic / c.total : 0; };
    var kinTop = top.filter(function (c) { return c.kinetic > 0; }).sort(function (a, b) { return b.kinetic - a.kinetic; });

    var H = [];
    H.push(coverBlock({
      short: "Карта напряжённости", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Дата данных",
      badge: "Открытый раздел · открытый срез Контура",
      title: "Аналитический отчёт: Карта напряжённости по континентам и странам мира",
      sub: "Раздел «Карта напряжённости»: индекс военно-политической напряжённости стран и континентов по открытому срезу Контура и мировым лентам за 30 суток. Документ отвечает на три вопроса: что произошло, почему это произошло и что делать дальше.",
      period: dmy(D.cutoff_30) + " – " + asOf + " (30 суток; последние 7 суток — с " + dmy(D.cutoff_7) + ")",
      filters: filterText,
      toc: [
        ["1", "Управленческое резюме", "что произошло, почему, что делать дальше; ключевые показатели"],
        ["2", "Методология и охват данных", "объём выборки, источники, формула индекса и уровни напряжённости"],
        ["3", "Основная часть", "карта мира, континенты, страны, темы, сравнение 7 и 30 суток"],
        ["4", "Диагностика, тренды и риски", "очаги напряжённости, ускорение за 7 суток, выводы и рекомендации"],
        ["5", "Приложение: ключевые материалы по странам", "важнейшие материалы стран с наибольшим индексом, со ссылками"]
      ]
    }));

    /* ---------- 1 ---------- */
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("Стран с высоким или критическим уровнем", nf(hi.length, 0), "критический: " + byLvl[4] + " · высокий: " + byLvl[3], hi.length ? "red" : "green") +
      kpiCell("Самая напряжённая страна", hot1 ? esc(hot1.name) : "—", hot1 ? "индекс " + hot1.score + " / 100 · " + tmLevel(hot1.level).label.toLowerCase() : "", hot1 ? tmLevel(hot1.level).tone : "slate") +
      kpiCell("Самый напряжённый континент", hotC ? esc(hotC.name) : "—", hotC ? "индекс " + hotC.score + " / 100 · " + tmLevel(hotC.level).label.toLowerCase() : "", hotC ? tmLevel(hotC.level).tone : "slate") +
      kpiCell("Стран с данными в срезе", nf(active.length, 0) + " из " + nf(S.countries_total || all.length, 0), "без профильных материалов за 30 суток: " + (all.length - active.length), "slate") +
      "</div>");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Профильных материалов за 30 суток", nf(S.matched_items, 0), "просмотрено материалов Контура: " + nf(S.kontur_items_scanned, 0) + " · лент ВПО: " + nf(S.vpo_items_scanned, 0), "slate") +
      kpiCell("Упоминаний силовых событий", nf(S.total_kinetic_mentions, 0), "сумма по странам (материал о нескольких странах учтён у каждой): " + nf(kin, 0), kin ? "red" : "green") +
      kpiCell("Доля материалов последних 7 суток", pct(t7, t30), "при равномерном темпе было бы около 23 %", paceAll != null && paceAll >= 0.3 ? "amber" : "slate") +
      "</div>");
    var what = [];
    what.push("В срезе за 30 суток профильные материалы есть по <b>" + active.length + "</b> " + plural(active.length, "стране", "странам", "странам") + " из " + (S.countries_total || all.length) + ". Критический уровень (75–100) — у <b>" + byLvl[4] + "</b>, высокий (50–74) — у <b>" + byLvl[3] + "</b>, повышенный (25–49) — у " + byLvl[2] + ", низкий (1–24) — у " + byLvl[1] + ".");
    if (top.length) what.push("Наибольший индекс: " + top.slice(0, 5).map(function (c) { return "<b>" + esc(c.name) + "</b> — " + c.score; }).join(", ") + ".");
    if (conts.length) what.push("Континенты по убыванию индекса: " + conts.map(function (c) { return esc(c.name) + " — " + c.score + " (" + tmLevel(c.level).label.toLowerCase() + ")"; }).join("; ") + ".");
    if (filtered) what.push("Отчёт учитывает фильтры таблицы стран: " + esc(filterText) + ". В выборке фильтра — " + rows.length + " " + plural(rows.length, "страна", "страны", "стран") + ".");
    var why = [];
    if (themeAll) why.push("По главной теме материалов (сумма по странам): " + themesSorted.slice(0, 3).map(function (t) { return "«" + esc(t[1]) + "» — " + pct(themeTot[t[0]], themeAll); }).join(", ") + ". Чем тяжелее тема, тем выше вес материала в индексе.");
    if (kinTop.length) why.push("Больше всего материалов о силовых событиях: " + kinTop.slice(0, 4).map(function (c) { return esc(c.name) + " — " + c.kinetic + " из " + c.total + " (" + pct(c.kinetic, c.total) + ")"; }).join(", ") + ". Подтверждённое силовое событие увеличивает вес материала в 1,8 раза.");
    if (hotC && hotC.top3) why.push("Индекс континента на 65 % определяется тремя самыми напряжёнными странами, поэтому " + esc(hotC.name) + " (" + hotC.score + ") держится на очагах: " + hotC.top3.map(function (t) { return esc(t.name) + " (" + t.score + ")"; }).join(", ") + ".");
    var act = [];
    if (hi.length) act.push("Первоочередное наблюдение — страны критического и высокого уровня: " + hi.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 8).map(function (c) { return esc(c.name); }).join(", ") + (hi.length > 8 ? " и др." : "") + ".");
    if (accel.length) act.push("Ускорение за последние 7 суток (доля материалов 7 суток ≥ 35 % при не менее 5 материалах за 30 суток): " + accel.slice(0, 6).map(function (c) { return esc(c.name) + " (" + pct(c.total_7d, c.total) + ")"; }).join(", ") + ".");
    else act.push("Стран с заметным ускорением за последние 7 суток (доля ≥ 35 % при не менее 5 материалах) в выборке нет.");
    act.push("Индекс отражает только открытый срез отслеживаемых источников; «нет данных в срезе» не означает безопасности. Решения принимать вместе с оценкой достоверности материалов (ОИ 5×5) в Новостной карте.");
    H.push(execStack(what, why, act));

    /* ---------- 2 ---------- */
    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push(tblCap("Таблица 2.1. Охват данных среза"));
    H.push(tbl2([{ t: "Показатель охвата" }, { t: "Значение", cls: "num" }, { t: "Пояснение" }], [
      ["Просмотрено материалов открытого среза Контура", nf(S.kontur_items_scanned, 0), "открытый срез без материалов «только для расчёта ИИД»"],
      ["Просмотрено материалов мировых лент ВПО", nf(S.vpo_items_scanned, 0), "открытые мировые новостные и аналитические ленты"],
      ["Профильных материалов, отнесённых к странам", nf(S.matched_items, 0), "материал относится к военно-политической теме и упоминает хотя бы одну страну"],
      ["Стран в справочнике / с данными в срезе", nf(S.countries_total || all.length, 0) + " / " + nf(active.length, 0), "справочник стран Контура"],
      ["Упоминаний силовых событий", nf(S.total_kinetic_mentions, 0), "сумма по странам за 30 суток"]
    ]));
    H.push(tblCap("Таблица 2.2. Определения показателей"));
    H.push(defsTable([
      ["Индекс напряжённости страны (0–100)", "Каждый профильный материал получает вес по тяжести своей самой тяжёлой темы: боевые действия и эскалации — 1,5; ядерная безопасность — 1,3; военные союзы, учения и переброска сил — 1,0; гибридные угрозы, диверсии и кибератаки — 0,95; санкции, ВПК и военные расходы — 0,85; дипломатия и переговоры — 0,45. Вес умножается на 1,8, если в материале есть подтверждённое силовое событие, относящееся к этой стране (удары, обстрелы, боестолкновения, потери), и на коэффициент свежести: 1,0 за последние 7 суток, 0,65 за 8–15 суток, 0,40 за 16–30 суток. Сумма весов W переводится в шкалу 0–100 по формуле min(100; 22 · ln(1 + W / 1,8)); если материалы есть, индекс не ниже 1."],
      ["Уровень напряжённости", "Критический — 75–100; высокий — 50–74; повышенный — 25–49; низкий — 1–24; «нет данных в срезе» — 0 (профильных материалов за 30 суток нет; это не гарантия безопасности)."],
      ["Индекс континента (0–100)", "65 % · средний индекс трёх самых напряжённых стран континента + 35 % · средний индекс всех стран континента с данными в срезе. Так очаг кризиса не размывается спокойными соседями."],
      ["Материалов (30 сут / 7 сут)", "Число профильных материалов, упоминающих страну, за 30 суток и за последние 7 суток."],
      ["Силовых событий", "Число материалов, в которых подтверждено силовое событие, относящееся к этой стране. Отрицания («не погибли») и переносные выражения («удар по экономике») не учитываются."],
      ["Доля материалов последних 7 суток", "Материалы страны за 7 суток / материалы страны за 30 суток. При равномерном темпе доля около 23 % (7 из 30); заметно большая доля означает ускорение потока в последнюю неделю."],
      ["Привязка к стране", "Страна определяется по содержанию материала (упоминания стран и мест), а не по стране источника."],
      ["Ограничения", "Учитывается только открытый 30-суточный срез отслеживаемых источников. Закрытые источники ИИД-100 в расчёт не входят. Контуры стран — Natural Earth 110m (общественное достояние)."]
    ]));

    /* ---------- 3 ---------- */
    H.push(secHd("3", "Основная часть: напряжённость в цифрах и на карте", "диаграммы и таблицы"));
    var mapSvg = tensionMapFigure();
    if (mapSvg) {
      H.push('<h3 class="pd-h3">3.1. Карта мира</h3>');
      H.push(fig("Рис. 3.1", "Индекс напряжённости стран мира за 30 суток", "цвет страны — уровень напряжённости; точки — малые государства",
        '<div class="pd-map">' + mapSvg + "</div>",
        "Карта построена из тех же данных, что и раздел, без элементов интерфейса. Фильтры таблицы на окраску карты не влияют.",
        legend(TM_LEVELS.map(function (l) { return { color: l.color, label: l.label + " (" + l.range + ")" }; }))));
    }
    H.push('<h3 class="pd-h3">3.' + (mapSvg ? "2" : "1") + '. Континенты</h3>');
    var figN = mapSvg ? 2 : 1;
    H.push(fig("Рис. 3." + figN, "Индекс напряжённости континентов", "шкала 0–100; цвет — уровень",
      svgHBars(conts.map(function (c) { return { label: c.name, value: c.score, color: tmLevel(c.level).color, right: c.score + " · " + tmLevel(c.level).label.toLowerCase() }; }), { max: 100, labelW: 170, rightW: 110 }),
      "Справа — индекс и уровень. Континенты упорядочены по убыванию индекса."));
    H.push(tblCap("Таблица 3.1. Континенты по убыванию индекса"));
    H.push(tbl2([{ t: "№", cls: "num" }, { t: "Континент" }, { t: "Индекс", cls: "num" }, { t: "Уровень" }, { t: "Стран с данными / всего", cls: "num" }, { t: "Материалов 30 / 7 сут", cls: "num" }, { t: "Силовых событий", cls: "num" }, { t: "Три самые напряжённые страны" }],
      conts.map(function (c, i) {
        var l = tmLevel(c.level);
        return { cls: l.level >= 3 ? "pd-row-risk-hi" : (l.level === 2 ? "pd-row-risk-mid" : "pd-row-risk-lo"), cells: [i + 1, "<b>" + esc(c.name) + "</b>", c.score, pill(l.label, l.tone), c.countries_active + " / " + c.countries_total, nf(c.total, 0) + " / " + nf(c.total_7d, 0), nf(c.kinetic, 0), (c.top3 || []).map(function (t) { return esc(t.name) + " (" + t.score + ")"; }).join(", ")] };
      })));

    H.push('<h3 class="pd-h3">3.' + (figN + 1) + '. Страны с наибольшим индексом</h3>');
    var topN = top.slice(0, 20);
    H.push(fig("Рис. 3." + (figN + 1), "20 стран с наибольшим индексом напряжённости" + (filtered ? " (с учётом фильтров)" : ""), "шкала 0–100; цвет — уровень",
      svgHBars(topN.map(function (c) { return { label: c.name, value: c.score, color: tmLevel(c.level).color, right: c.score + " · сил. " + c.kinetic }; }), { max: 100, labelW: 170, rightW: 80 }),
      "Справа — индекс и число материалов о силовых событиях по стране."));
    H.push('<div class="pd-fig-pair">' +
      fig("Рис. 3." + (figN + 2), "Распределение стран по уровням", "число стран каждого уровня",
        svgHBars(TM_LEVELS.filter(function (l) { return l.level > 0 || F.empty; }).map(function (l) { return { label: l.label + " (" + l.range + ")", value: byLvl[l.level], color: l.level ? l.color : C_SLATE }; }), { w: 340, labelW: 130, rightW: 36 }), "") +
      fig("Рис. 3." + (figN + 3), "Структура материалов по главной теме", "сумма по странам; один материал учтён у каждой упомянутой страны",
        svgShare(TM_THEMES.map(function (t) { return { value: themeTot[t[0]], color: t[3] }; }), { w: 340 }) +
        '<table class="pd-tbl compact pd-tight-tbl" style="margin-top:4pt"><tbody>' + themesSorted.map(function (t) { return '<tr><td><i class="pd-sw" style="background:' + t[3] + '"></i> ' + esc(t[1]) + "</td><td class=\"num\">" + nf(themeTot[t[0]], 0) + "</td><td class=\"num\">" + pct(themeTot[t[0]], themeAll) + "</td></tr>"; }).join("") + "</tbody></table>", "") +
      "</div>");

    H.push(tblCap("Таблица 3.2. Страны по убыванию индекса" + (filtered ? " (с учётом фильтров)" : "") + (top.length > 45 ? " — первые 45" : "")));
    H.push(tbl2([{ t: "№", cls: "num" }, { t: "Страна" }, { t: "Континент" }, { t: "Индекс", cls: "num" }, { t: "Уровень" }, { t: "Материалов 30 сут", cls: "num" }, { t: "7 сут", cls: "num" }, { t: "Доля 7 сут", cls: "num" }, { t: "Силовых событий", cls: "num" }, { t: "Главная тема" }],
      rows.slice(0, 45).map(function (c, i) {
        var l = tmLevel(c.level), bt = c.by_theme || {};
        var mk = Object.keys(bt).sort(function (a, b) { return bt[b] - bt[a]; })[0];
        return { cls: l.level >= 3 ? "pd-row-risk-hi" : (l.level === 2 ? "pd-row-risk-mid" : (l.level === 1 ? "pd-row-risk-lo" : "")), cells: [i + 1, "<b>" + esc(c.name) + "</b>", esc(c.continent), c.score, pill(l.label, l.tone), nf(c.total, 0), nf(c.total_7d, 0), c.total ? pct(c.total_7d, c.total) : "—", nf(c.kinetic, 0), mk ? esc(tmThemeName(mk)) : "—"] };
      }), "pd-tight-tbl"));

    /* ---------- 4 ---------- */
    H.push('<div class="pd-page-break"></div>');
    H.push(secHd("4", "Диагностика, тренды и риски", "сравнение 7 и 30 суток"));
    var cmp = top.filter(function (c) { return c.total >= 5; }).slice(0, 15);
    H.push('<h3 class="pd-h3">4.1. Темп последней недели</h3>');
    H.push(fig("Рис. 4.1", "Доля материалов последних 7 суток у стран с наибольшим индексом", "пунктир 23 % — доля при равномерном темпе; цвет — выше или ниже равномерного",
      svgHBars(cmp.map(function (c) { var p = 100 * pace(c); return { label: c.name, value: p, cap: 23.3, color: p >= 35 ? C_RED : (p >= 23.3 ? C_AMB : C_GRN), right: nf(p, 0) + " % (" + c.total_7d + "/" + c.total + ")" }; }), { max: 100, labelW: 170, rightW: 90 }),
      "Красный — доля ≥ 35 % (ускорение), янтарный — от 23 до 35 %, зелёный — ниже 23 % (поток слабее, чем в среднем за месяц). Пунктирная рамка отмечает уровень 23 %."));
    H.push('<h3 class="pd-h3">4.2. Силовые события</h3>');
    H.push(fig("Рис. 4.2", "Страны с наибольшим числом материалов о силовых событиях", "за 30 суток",
      svgHBars(kinTop.slice(0, 12).map(function (c) { return { label: c.name, value: c.kinetic, color: kinShare(c) >= 0.2 ? C_RED : C_AMB, right: c.kinetic + " · " + pct(c.kinetic, c.total) }; }), { labelW: 170, rightW: 80 }),
      "Справа — число материалов о силовых событиях и их доля среди материалов страны. Красный — доля 20 % и выше."));
    H.push('<h3 class="pd-h3">4.3. Выводы и рекомендации</h3>');
    var concl = [];
    if (hot1) concl.push("<b>Главный очаг:</b> " + esc(hot1.name) + " — индекс " + hot1.score + " (" + tmLevel(hot1.level).label.toLowerCase() + "), материалов за 30 суток " + hot1.total + ", из них о силовых событиях " + hot1.kinetic + ".");
    concl.push("<b>Масштаб:</b> высокий или критический уровень у " + hi.length + " " + plural(hi.length, "страны", "стран", "стран") + "; " + (conts.length ? "наиболее напряжённый континент — " + esc(hotC.name) + " (" + hotC.score + ")." : ""));
    if (paceAll != null) concl.push("<b>Темп:</b> за последние 7 суток вышло " + pct(t7, t30) + " материалов стран за 30 суток" + (paceAll > 0.26 ? " — поток выше равномерного." : (paceAll < 0.2 ? " — поток ниже равномерного." : " — темп близок к равномерному.")));
    if (accel.length) concl.push("<b>Ускорение:</b> " + accel.slice(0, 6).map(function (c) { return esc(c.name) + " — " + pct(c.total_7d, c.total) + " материалов пришлось на последние 7 суток"; }).join("; ") + ".");
    concl.push("<b>Рекомендация:</b> отслеживать страны критического уровня и страны с ускорением; при оценке отдельных сообщений учитывать достоверность источника. Сравнивать срезы следует по индексу и уровню, а не только по числу материалов.");
    H.push(ulList(concl));

    /* ---------- 5 ---------- */
    H.push(secHd("5", "Приложение: ключевые материалы по странам", "по убыванию важности"));
    H.push('<p class="pd-p">Для каждой из стран с наибольшим индексом' + (filtered ? " (с учётом фильтров)" : "") + " приведены до трёх важнейших материалов. Важность материала внутри страны учитывает тяжесть темы, силовое событие и свежесть; страны идут по убыванию индекса.</p>");
    var appRows = [], n = 0;
    top.slice(0, 15).forEach(function (c) {
      (c.top3 || []).forEach(function (t) {
        n++;
        appRows.push({ cls: t.kinetic ? "pd-row-risk-hi" : "", cells: [n, "<b>" + esc(c.name) + "</b><div class=\"pd-ev-sum\">индекс " + c.score + "</div>", dmy(t.day), linkHtml(t.title, t.url, t.source), t.kinetic ? pill("силовое", "red") : "—"] });
      });
    });
    if (appRows.length) H.push(tbl2([{ t: "№", cls: "num" }, { t: "Страна" }, { t: "Дата", cls: "pd-nowrap" }, { t: "Материал и источник" }, { t: "Признак" }], appRows, "pd-ev-tbl"));
    else H.push('<p class="pd-p"><b>По выбранным фильтрам материалов не найдено.</b></p>');
    H.push(endNote2("Карта напряжённости", genAt, false));
    return H.join("\n");
  }


  /* ======================= ГЕНЕРАТОР: АНАЛИТИКА БПЛА ======================= */
  function bplaRoot() { return document.getElementById("body"); }
  function bplaSections() {
    var root = bplaRoot(), out = { start: [], secs: {} };
    if (!root) return out;
    /* Разделы 3–5 и 7–11 обёрнуты в div, поэтому обход идёт по всем потомкам в порядке документа. */
    var cur = "start", inside = null;
    var all = root.querySelectorAll("*");
    for (var i = 0; i < all.length; i++) {
      var n = all[i];
      if (inside && inside.contains(n)) continue;
      inside = null;
      if (n.tagName === "H2") {
        var m = txtOf(n).match(/^(\d+)\./);
        cur = m ? m[1] : txtOf(n);
        out.secs[cur] = out.secs[cur] || [];
        inside = n;
        continue;
      }
      if (n.querySelector("h2")) continue; /* контейнер с заголовками разделов — спускаемся внутрь */
      (cur === "start" ? out.start : out.secs[cur]).push(n);
      inside = n;
    }
    return out;
  }
  function nodesQuery(nodes, sel) {
    var res = [];
    nodes.forEach(function (n) {
      if (n.nodeType !== 1) return;
      if (n.matches && n.matches(sel)) res.push(n);
      Array.prototype.forEach.call(n.querySelectorAll(sel), function (x) { res.push(x); });
    });
    return res;
  }
  function cellTxt(c) {
    /* Соседние блочные части ячейки (страна и место) разделяются точкой, а не склеиваются. */
    var parts = [];
    Array.prototype.forEach.call(c.childNodes, function (n) {
      var t = n.nodeType === 3 ? n.nodeValue : (n.nodeType === 1 ? n.textContent : "");
      t = String(t || "").replace(/\s+/g, " ").trim();
      if (!t) return;
      var block = n.nodeType === 1 && /^(DIV|P|LI|BR)$/.test(n.tagName);
      if (parts.length && block) parts.push(" · ");
      else if (parts.length) parts.push(" ");
      parts.push(t);
    });
    return parts.join("").replace(/\s+/g, " ").trim() || txtOf(c);
  }
  function tableMatrix(tb) {
    var rows = [];
    Array.prototype.forEach.call(tb.querySelectorAll("tr"), function (tr) {
      if (isHiddenEl(tr)) return;
      var cells = Array.prototype.map.call(tr.children, function (c) { return cellTxt(c); });
      if (cells.length) rows.push(cells);
    });
    return rows;
  }
  function findTable(nodes, headerStart) {
    var tbs = nodesQuery(nodes, "table");
    for (var i = 0; i < tbs.length; i++) {
      var m = tableMatrix(tbs[i]);
      if (m.length && (m[0][0] || "").indexOf(headerStart) === 0) return m;
    }
    return null;
  }
  function findTables(nodes, headerStart) {
    return nodesQuery(nodes, "table").map(tableMatrix).filter(function (m) { return m.length && (m[0][0] || "").indexOf(headerStart) === 0; });
  }
  function pairSlash(s) {
    var p = String(s || "").split("/");
    return [numOf(p[0]), p.length > 1 ? numOf(p[1]) : null];
  }
  function bplaWave(ind) {
    var s = String(ind || "").toLowerCase();
    if (/рост|волн|актив/.test(s)) return { tone: "red", color: C_RED };
    if (/фон/.test(s)) return { tone: "green", color: C_GRN };
    return { tone: "amber", color: C_AMB };
  }
  function liItems(nodes, sel, limit) {
    var lis = nodesQuery(nodes, sel || "li"), out = [];
    for (var i = 0; i < lis.length && out.length < (limit || 40); i++) {
      var li = lis[i];
      if (isHiddenEl(li)) continue;
      var clone = li.cloneNode(true);
      Array.prototype.forEach.call(clone.querySelectorAll("div.m, .nw"), function (d) { d.parentNode.removeChild(d); });
      var head = txtOf(clone);
      var ms = Array.prototype.map.call(li.querySelectorAll("div.m"), function (d) { return { text: txtOf(d), links: Array.prototype.slice.call(d.querySelectorAll("a")) }; });
      var links = Array.prototype.slice.call(li.querySelectorAll("a")).map(function (a) { return { href: a.getAttribute("href"), text: txtOf(a).replace(/^↗/, "") }; });
      out.push({ head: head, ms: ms, links: links, el: li });
    }
    return out;
  }

  function buildBplaReport(sec, info) {
    var root = bplaRoot();
    if (!root || !root.querySelector("h2")) return null;
    var BS = bplaSections();
    var S = function (k) { return BS.secs[k] || []; };

    var slSel = document.getElementById("sls");
    var sliceText = slSel && slSel.selectedIndex >= 0 ? txtOf(slSel.options[slSel.selectedIndex]) : "";
    var d1 = elVal("d1"), d2 = elVal("d2"), fet = elTxt("fet"), fer = elTxt("fer");
    var fparts = [];
    if (sliceText) fparts.push("срез: " + sliceText);
    if (d1 || d2) fparts.push("период: " + (d1 ? dmy(d1) : "начало") + " – " + (d2 ? dmy(d2) : "конец среза"));
    if (elVal("fet")) fparts.push("тип события: " + fet);
    if (elVal("fer")) fparts.push("регион: " + fer);
    var fcP = "", fcD = "", fcT = "";
    nodesQuery(S("4"), "select").forEach(function (s) {
      var k = s.getAttribute("data-k"), t = s.selectedIndex >= 0 ? txtOf(s.options[s.selectedIndex]) : "";
      if (k === "p") fcP = s.value + "|" + t; if (k === "d") fcD = s.value ? t : ""; if (k === "t") fcT = s.value ? t : "";
    });
    var filterText = fparts.length ? fparts.join("; ") : "фильтры не заданы (актуальный срез, весь период данных, все типы и регионы)";

    var startNodes = BS.start;
    var newTbl = findTable(startNodes, "Новое");
    var startText = startNodes.map(txtOf).join(" ");
    var asofM = startText.match(/срез (\d{2}\.\d{2} \d{2}:\d{2})/);
    var genAt = asofM ? asofM[1].replace(/^(\d{2}\.\d{2}) /, "$1." + (info.ymd || "").slice(0, 4) + " ") : String(info.asof || "").replace(/Europe\/Minsk/i, "").trim();
    var asOf = asofM ? asofM[1] : dmy(info.ymd);
    var lastTransit = (startText.match(/Последнее сообщение о транзите через РБ: ([^·]+)/) || [])[1] || "";
    var lastEvent = (startText.match(/последнее событие \(сбит \/ атака \/ залёт\): ([^·]+)/) || [])[1] || "";

    var srcTbl = findTable(S("1"), "Источник");
    var monTbl = findTable(S("1"), "Месяц");
    var corrTbl = findTable(S("2"), "Коридор");
    var kvTbl = findTable(S("2"), "Показатель");
    var relTbl = findTable(S("3"), "Коридор");
    var fcTbl = findTable(S("4"), "Ряд");
    var rtTbl = findTable(S("5"), "Маршрут");
    var dirTbl = findTable(S("9"), "Направление");
    var euTbl = findTable(S("10"), "Дата");
    var evTbl = findTable(S("11"), "Период");
    var regTbls = findTables(S("11"), "Регион");
    var objTbls = findTables(S("11"), "Объект");

    var corridors = (corrTbl || []).slice(1).map(function (r) {
      var a24 = pairSlash(r[1]), a7 = pairSlash(r[2]), all = pairSlash(r[4]);
      return { name: r[0], e24: a24[0], p24: a24[1], e7: a7[0], p7: a7[1], e30: numOf(r[3]), eAll: all[0], pAll: all[1], ind: r[5] || "" };
    });
    var corrNamed = corridors.filter(function (c) { return !/без коридора/.test(c.name); });
    var e30sum = sum(corridors.map(function (c) { return c.e30; }));
    var e7sum = sum(corridors.map(function (c) { return c.e7; }));
    var hot = corridors.filter(function (c) { return bplaWave(c.ind).tone === "red"; });
    var lead30 = corrNamed.slice().sort(function (a, b) { return (b.e30 || 0) - (a.e30 || 0); })[0];
    var leadAll = corrNamed.slice().sort(function (a, b) { return (b.eAll || 0) - (a.eAll || 0); })[0];
    var rel = (relTbl || []).slice(1).map(function (r) { return { name: r[0], hi: numOf(r[1]), mid: numOf(r[2]), lo: numOf(r[3]), avg: r[4] }; });
    var relHi = sum(rel.map(function (r) { return r.hi; })), relMid = sum(rel.map(function (r) { return r.mid; })), relLo = sum(rel.map(function (r) { return r.lo; }));
    var relAll = relHi + relMid + relLo;
    var dirs = (dirTbl || []).slice(1).map(function (r) { var a = pairSlash(r[1]), b = pairSlash(r[2]); return { name: r[0], n7: a[0], n30: a[1], pvo: b[0], atk: b[1], last: r[3] }; });
    var evRows = (evTbl || []).slice(1).map(function (r) { return { per: r[0], pvo: r[1], atk: r[2], inc: r[3], mod: r[4], mx: r[5] }; });
    var ev7 = evRows.filter(function (r) { return /7 сут/.test(r.per); })[0], ev30 = evRows.filter(function (r) { return /30 сут/.test(r.per); })[0], ev24 = evRows.filter(function (r) { return /24 ч/.test(r.per); })[0];
    function evN(s) { return numOf(String(s || "").split("(")[0]); }

    /* прогноз: строки выбранного периода */
    var fcPeriod = fcP ? fcP.split("|")[0] : "30";
    var fcRows = [], curP = null, seen = {};
    nodesQuery(S("4"), "table.fct tr").forEach(function (tr) {
      if (!tr.classList.contains("fr")) return;
      var p = tr.getAttribute("data-f-p");
      if (p !== fcPeriod) return;
      if (isHiddenEl(tr)) return;
      var c = Array.prototype.map.call(tr.children, txtOf);
      fcRows.push({ name: c[0], nights: numOf(c[1]), lam: numOf(c[2]), p24: numOf(c[3]), p7: numOf(c[4]), d: tr.getAttribute("data-f-d"), t: tr.getAttribute("data-f-t") });
    });
    var routes = (rtTbl || []).slice(1).map(function (r) {
      var a = pairSlash(r[1]);
      var nm = r[0];
      return { raw: nm, all: a[0], e30: a[1], conf: r[2], ind: r[3] };
    });
    var recs = nodesQuery(S("6"), "li").map(txtOf).filter(Boolean);
    if (!recs.length) recs = S("6").map(txtOf).filter(Boolean);

    var H = [];
    H.push(coverBlock({
      short: "Аналитика БПЛА", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Срез раздела",
      badge: "Закрытый раздел · сформировано локально в браузере",
      title: "Аналитический отчёт: Аналитика транзита БПЛА",
      sub: "Раздел «Аналитика: транзит БПЛА»: эпизоды пролёта беспилотников через Беларусь по коридорам, направления ударов на Москву, Санкт-Петербург, центр и юг России, инциденты в Европе и события «сбит / атака / залёт». Документ построен из данных открытого среза, показанного в разделе, и отвечает на три вопроса: что произошло, почему это произошло и что делать дальше.",
      period: (d1 || d2) ? ((d1 ? dmy(d1) : "начало данных") + " – " + (d2 ? dmy(d2) : asOf)) : "весь период данных среза (сообщения мониторинга — с 28.01.2023); сводки за 24 ч, 7 и 30 суток",
      filters: filterText,
      toc: [
        ["1", "Управленческое резюме", "что произошло, почему, что делать дальше; ключевые показатели"],
        ["2", "Методология и охват данных", "источники мониторинга, определения эпизода, коридора, достоверности и базовой частоты"],
        ["3", "Основная часть", "коридоры, достоверность, маршруты, направления, Европа, события «сбит / атака / залёт»"],
        ["4", "Диагностика, тренды и прогноз", "помесячная динамика, базовая частота, рекомендации наблюдателю"],
        ["5", "Приложение: ключевые эпизоды и события", "последние эпизоды транзита и события по убыванию значимости, со ссылками"]
      ]
    }));

    /* ---------- 1 ---------- */
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("Эпизодов транзита через РБ за 30 суток", nf(e30sum, 0), "за 7 суток: " + nf(e7sum, 0) + (lead30 ? " · больше всего: " + esc(lead30.name) + " (" + nf(lead30.e30, 0) + ")" : ""), e30sum >= 10 ? "red" : (e30sum > 0 ? "amber" : "green")) +
      kpiCell("Коридоры с индикатором роста", nf(hot.length, 0), hot.length ? hot.map(function (c) { return esc(c.name); }).join(", ") : "все коридоры — «фон»", hot.length ? "red" : "green") +
      kpiCell("Достоверность эпизодов РБ", relAll ? pct(relHi, relAll) : "—", "«вероятно»; «возможно» — " + (relAll ? pct(relMid, relAll) : "—") + "; «не подтверждено» — " + (relAll ? pct(relLo, relAll) : "—"), relAll && relHi / relAll >= 0.3 ? "amber" : "slate") +
      kpiCell("Сюжетов «атака» за 7 суток", ev7 ? esc(ev7.atk) : "—", ev7 ? "«сбит / перехвачен»: " + esc(ev7.pvo) + " · «залёт»: " + esc(ev7.inc) : "", "red") +
      "</div>");
    if (dirs.length) {
      H.push('<div class="pd-kpi-row pd-kpi-row-4">' + dirs.slice(0, 4).map(function (d) {
        return kpiCell(esc(d.name) + ": ночей с сообщениями", nf(d.n7, 0) + " / " + nf(d.n30, 0), "за 7 / 30 суток · последнее: " + esc(d.last || "—"), (d.n7 || 0) >= 5 ? "red" : ((d.n7 || 0) > 0 ? "amber" : "green"));
      }).join("") + "</div>");
    }
    var what = [];
    what.push("За 30 суток в доступных источниках зафиксировано <b>" + nf(e30sum, 0) + "</b> " + plural(e30sum, "эпизод", "эпизода", "эпизодов") + " транзита через Беларусь, за 7 суток — <b>" + nf(e7sum, 0) + "</b>." + (lead30 && lead30.e30 ? " Больше всего за 30 суток — коридор «" + esc(lead30.name) + "» (" + nf(lead30.e30, 0) + ")." : ""));
    what.push("Индикатор активности: " + (hot.length ? "<b>рост</b> по коридорам " + hot.map(function (c) { return "«" + esc(c.name) + "»"; }).join(", ") : "все коридоры в состоянии <b>«фон»</b> (роста нет)") + "." + (lastTransit ? " Последнее сообщение о транзите через РБ: " + esc(lastTransit.trim()) + "." : ""));
    if (ev7) what.push("События «сбит / перехвачен» за 7 суток: " + esc(ev7.pvo) + " (сюжетов (ночей)); «атака и последствия»: " + esc(ev7.atk) + "; «залёт / нарушение»: " + esc(ev7.inc) + "." + (lastEvent ? " Последнее событие: " + esc(lastEvent.trim()) + "." : ""));
    if (newTbl && newTbl.length > 1) {
      var ch = newTbl.slice(1).filter(function (r) { return /\+\d/.test(r[2] || ""); }).slice(0, 5);
      if (ch.length) what.push("С прошлого среза (" + esc((newTbl[0][2] || "").replace("с прошлого среза", "").trim()) + "): " + ch.map(function (r) { return esc(r[0]) + " " + esc(r[2]); }).join("; ") + ".");
    }
    var why = [];
    if (leadAll) why.push("За весь период наблюдений больше всего эпизодов у коридора «" + esc(leadAll.name) + "» (" + nf(leadAll.eAll, 0) + " из " + nf(sum(corridors.map(function (c) { return c.eAll; })), 0) + ").");
    if (kvTbl) kvTbl.slice(1, 4).forEach(function (r) { why.push(esc(r[0]) + ": <b>" + esc(r[1]) + "</b>."); });
    if (relAll) why.push("Достоверность: только " + pct(relHi, relAll) + " эпизодов имеют оценку «вероятно» — большинство сообщений мониторинга не подтверждены независимо, поэтому оценки маршрутов и принадлежности аппаратов остаются предположениями.");
    var act = [];
    fcRows.filter(function (r) { return r.d === "by"; }).sort(function (a, b) { return (b.p7 || 0) - (a.p7 || 0); }).slice(0, 2).forEach(function (r) {
      act.push("Базовая частота, период " + esc(fcPeriod) + " сут: «" + esc(r.name) + "» — вероятность хотя бы одной ночи с эпизодом за 7 суток <b>" + nf(r.p7, 0) + " %</b>, за 24 ч — " + nf(r.p24, 0) + " % (ночей с эпизодом: " + nf(r.nights, 0) + ").");
    });
    recs.slice(0, 2).forEach(function (r) { act.push(esc(r)); });
    act.push("Сообщения мониторинговых каналов не верифицированы; опираться следует на официальные заявления и совпадение независимых источников.");
    H.push(execStack(what, why, act));

    /* ---------- 2 ---------- */
    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    if (srcTbl) {
      H.push(tblCap("Таблица 2.1. Источники сбора раздела"));
      H.push(tbl2(srcTbl[0].slice(0, 5).map(function (h, i) { return { t: esc(h), cls: i === 1 ? "num" : (i === 2 || i === 3 ? "pd-nowrap" : ""), w: i === 0 ? "46%" : (i === 2 || i === 3 ? "13%" : "") }; }), srcTbl.slice(1).map(function (r) { return r.slice(0, 5).map(esc); }), "pd-tight-tbl"));
    }
    H.push(tblCap("Таблица 2.2. Определения показателей"));
    H.push(defsTable([
      ["Эпизод транзита через РБ", "Группа сообщений мониторинга об одном пролёте беспилотников над территорией Беларуси, объединённых по времени и коридору. «Ноль» означает «в доступных источниках не найдено», а не «событий не было»."],
      ["Коридор", "Устойчивое направление пролётов над Беларусью: Могилёвский, Гомельский, Витебско-Псковский, Западный (Гродно → Балтия), Полесский (Брест); «без коридора» — сообщения о Беларуси без указания области."],
      ["Индикатор коридора", "«Рост» — за 7 суток не менее 3 эпизодов и вдвое выше средней недели за 4 предыдущие; «активность за 24 ч» — не менее 3 сообщений; иначе «фон»."],
      ["Достоверность эпизода", "Балл от 0 до 0,9: сообщение мониторинга — 0,35; +0,15 за независимый канал; +0,10, если Минобороны РФ сообщало о той же ночи; +0,20 за официальное или редакционное подтверждение. 0,7 и выше — «вероятно», 0,45–0,7 — «возможно», ниже — «не подтверждено»."],
      ["Базовая частота (прогноз)", "Модель Пуассона: λ = число ночей с событием / число суток выбранного периода; вероятность хотя бы одного события за T суток P = 1 − e^(−λ·T). Это фоновая частота, а не предсказание конкретного налёта."],
      ["Направления", "Москва, Санкт-Петербург и Ленинградская область, центр (ЦФО) и юг (ЮФО и СКФО) России. «Ночей с сообщениями» — число ночей, когда были сообщения о налёте или событиях."],
      ["События «сбит / атака / залёт»", "Сюжеты о сбитых или перехваченных БПЛА, атаках и последствиях, залётах и нарушениях границы. Заявления сторон независимо не проверены; перепечатки объединены; числа из сводок не суммируются."],
      ["Маршруты", "Схемы — обобщение сообщений и прецедентов, а не треки конкретных аппаратов. «Свой/чужой» по открытым данным не определяется; принадлежность — оценка источника."]
    ]));

    /* ---------- 3 ---------- */
    H.push(secHd("3", "Основная часть: коридоры, маршруты и направления", "диаграммы и таблицы"));
    H.push('<h3 class="pd-h3">3.1. Коридоры транзита через Беларусь</h3>');
    if (corrNamed.length) {
      H.push(fig("Рис. 3.1", "Эпизоды транзита по коридорам: 30 суток и весь период", "верхний столбец — эпизоды за 30 суток, нижний — среднемесячное число эпизодов за весь период наблюдений",
        svgGroupBars(corrNamed.map(function (c) { return { label: c.name, a: c.e30 || 0, b: c.eAll || 0, colorA: bplaWave(c.ind).tone === "red" ? C_RED : C_AMB, colorB: C_SLATE, right: nf(c.e30, 0) + " / " + nf(c.eAll, 0) }; }), { labelW: 180, rightW: 70 }),
        "Справа — эпизоды за 30 суток / за весь период. Цвет верхнего столбца: красный — индикатор «рост», янтарный — «фон».",
        legend([{ color: C_AMB, label: "эпизоды за 30 суток (фон)" }, { color: C_RED, label: "эпизоды за 30 суток (рост)" }, { color: C_SLATE, label: "эпизоды за весь период" }])));
      H.push(tblCap("Таблица 3.1. Частота по коридорам (эпизоды / сообщения)"));
      H.push(tbl2([{ t: "Коридор" }, { t: "24 ч", cls: "num" }, { t: "7 сут", cls: "num" }, { t: "30 сут", cls: "num" }, { t: "Всего", cls: "num" }, { t: "Индикатор" }],
        corridors.map(function (c, i) { var r = corrTbl[i + 1]; var w = bplaWave(c.ind); return { cls: w.tone === "red" ? "pd-row-risk-hi" : "", cells: [esc(c.name), esc(r[1]), esc(r[2]), esc(r[3]), esc(r[4]), pill(c.ind || "—", w.tone)] }; })));
    }
    if (kvTbl) {
      H.push(tblCap("Таблица 3.2. Дополнительные показатели анализа"));
      H.push(tbl2([{ t: "Показатель", w: "55%" }, { t: "Значение" }], kvTbl.slice(1).map(function (r) { return [esc(r[0]), esc(r[1])]; })));
    }
    if (rel.length) {
      H.push('<h3 class="pd-h3">3.2. Достоверность эпизодов</h3>');
      H.push(fig("Рис. 3.2", "Достоверность эпизодов по коридорам", "число эпизодов по оценке достоверности за весь период",
        svgHBars(rel.map(function (r) { return { label: r.name, value: (r.hi || 0) + (r.mid || 0) + (r.lo || 0), color: C_SLATE, right: "ср. балл " + (r.avg || "—") }; }), { labelW: 180, rightW: 80 }),
        "Длина столбца — все эпизоды коридора; справа — средний балл достоверности за 30 суток."));
      H.push(tblCap("Таблица 3.3. Достоверность эпизодов"));
      H.push(tbl2([{ t: "Коридор" }, { t: "Вероятно", cls: "num" }, { t: "Возможно", cls: "num" }, { t: "Не подтверждено", cls: "num" }, { t: "30 сут: средний балл", cls: "num" }],
        rel.map(function (r) { return [esc(r.name), '<span class="tc-green">' + nf(r.hi, 0) + "</span>", '<span class="tc-amber">' + nf(r.mid, 0) + "</span>", '<span class="tc-red">' + nf(r.lo, 0) + "</span>", esc(r.avg || "—")]; })));
    }
    if (routes.length) {
      H.push('<h3 class="pd-h3">3.3. Предполагаемые маршруты (оценка)</h3>');
      H.push(tblCap("Таблица 3.4. Маршруты: эпизоды и уверенность оценки"));
      H.push(tbl2([{ t: "Маршрут (схема)", w: "48%" }, { t: "Эпизодов всего / 30 сут", cls: "num" }, { t: "Уверенность" }, { t: "Индикатор" }],
        routes.map(function (r) {
          var w = bplaWave(r.ind);
          var name = r.raw.replace(/(км)\s*$/, "$1");
          return [esc(name), nf(r.all, 0) + " / " + nf(r.e30, 0), esc(r.conf || "—"), pill(r.ind || "—", w.tone)];
        })));
      H.push('<p class="pd-sub-note">Схема — обобщение сообщений и прецедентов, а не трек аппаратов. Карта раздела в отчёт не вставляется: маршруты и объекты сведены в таблицы.</p>');
    }
    if (dirs.length) {
      H.push('<h3 class="pd-h3">3.4. Направления: Москва, Санкт-Петербург, центр и юг России</h3>');
      H.push(fig("Рис. 3.3", "Ночей с сообщениями по направлениям за 7 и 30 суток", "верхний столбец — 7 суток, нижний — 30 суток",
        svgGroupBars(dirs.map(function (d) { return { label: d.name, a: d.n7 || 0, b: d.n30 || 0, colorA: C_RED, colorB: C_AMB, right: nf(d.n7, 0) + " / " + nf(d.n30, 0) }; }), { labelW: 170, rightW: 70 }),
        "Справа — ночей за 7 суток / за 30 суток.",
        legend([{ color: C_RED, label: "ночей за 7 суток" }, { color: C_AMB, label: "ночей за 30 суток" }])));
      H.push(tblCap("Таблица 3.5. Направления"));
      H.push(tbl2([{ t: "Направление" }, { t: "Ночей 7 / 30 сут", cls: "num" }, { t: "30 сут: сбит / атака (ночей)", cls: "num" }, { t: "Последнее" }],
        dirs.map(function (d) { return [esc(d.name), nf(d.n7, 0) + " / " + nf(d.n30, 0), nf(d.pvo, 0) + " / " + nf(d.atk, 0), esc(d.last || "—")]; })));
    }
    if (evRows.length) {
      H.push('<h3 class="pd-h3">3.5. Сбитые и перехваченные БПЛА, атаки и последствия</h3>');
      H.push(tblCap("Таблица 3.6. События по периодам: сюжетов (ночей)"));
      H.push(tbl2([{ t: "Период" }, { t: "Сбит / перехвачен", cls: "num" }, { t: "Атака", cls: "num" }, { t: "Залёт", cls: "num" }, { t: "Сводок МО РФ", cls: "num" }, { t: "Наиб. число в сводке МО", cls: "num" }],
        evRows.map(function (r) { return [esc(r.per), esc(r.pvo), esc(r.atk), esc(r.inc), esc(r.mod), esc(r.mx)]; })));
    }
    if (regTbls.length) {
      var rg = regTbls[0];
      H.push(tblCap("Таблица 3.7. Регионы с наибольшим числом событий (первые 15)"));
      H.push(tbl2(rg[0].map(function (h, i) { return { t: esc(h), cls: i ? "num" : "" }; }), rg.slice(1, 16).map(function (r) { return r.map(esc); }), "pd-tight-tbl"));
    }
    if (objTbls.length) {
      var ob = objTbls[objTbls.length - 1];
      H.push(tblCap("Таблица 3.8. Конкретные объекты и пункты (первые 15)"));
      H.push(tbl2(ob[0].map(function (h, i) { return { t: esc(h), cls: i > 1 ? "num" : "" }; }), ob.slice(1, 16).map(function (r) { return r.map(esc); }), "pd-tight-tbl"));
    }
    if (euTbl) {
      H.push('<h3 class="pd-h3">3.6. Инциденты в Европе</h3>');
      H.push(tblCap("Таблица 3.9. Инциденты в Европе"));
      H.push(tbl2(euTbl[0].map(function (h, i) { return { t: esc(h), cls: i === 0 ? "pd-nowrap" : "", w: i === 0 ? "11%" : "" }; }), euTbl.slice(1).map(function (r) { return r.map(esc); }), "pd-tight-tbl"));
    }

    /* ---------- 4 ---------- */
    H.push(secHd("4", "Диагностика, тренды и прогноз", "динамика и базовая частота"));
    if (monTbl && monTbl.length > 2) {
      var months = monTbl.slice(1).filter(function (r) { return /^\d{2}\.\d{4}$/.test(String(r[0] || "").trim()); }).map(function (r) { return { m: r[0], rb: numOf(r[1]), msg: numOf(r[2]), msk: numOf(r[3]), spb: numOf(r[4]) }; }).reverse();
      var last18 = months.slice(-18);
      H.push('<h3 class="pd-h3">4.1. Помесячная динамика</h3>');
      H.push(fig("Рис. 4.1", "Эпизоды транзита через Беларусь по месяцам", "последние " + last18.length + " месяцев; цвет — относительно среднего за показанный период",
        (function () {
          var av = avg(last18.map(function (x) { return x.rb; })) || 0;
          return svgCols(last18.map(function (x) { return { label: x.m, value: x.rb || 0, color: (x.rb || 0) > av * 1.5 ? C_RED : ((x.rb || 0) >= av ? C_AMB : C_GRN) }; }), { xLabel: "Месяц" });
        })(),
        "Красный — месяц более чем в 1,5 раза выше среднего за показанный период, янтарный — не ниже среднего, зелёный — ниже среднего.",
        legend([{ color: C_RED, label: "выше среднего более чем в 1,5 раза" }, { color: C_AMB, label: "не ниже среднего" }, { color: C_GRN, label: "ниже среднего" }])));
      H.push('<div class="pd-fig-pair">' +
        fig("Рис. 4.2", "Москва: ночей с сообщениями по месяцам", "последние " + last18.length + " месяцев", (function () { var av = avg(last18.map(function (x) { return x.msk; })) || 0; return svgCols(last18.map(function (x) { return { label: x.m, value: x.msk || 0, color: (x.msk || 0) > av * 1.5 ? C_RED : ((x.msk || 0) >= av ? C_AMB : C_GRN) }; }), { w: 340, maxLabels: 9 }); })(), "") +
        fig("Рис. 4.3", "Санкт-Петербург и Лен. обл.: ночей с сообщениями", "последние " + last18.length + " месяцев", (function () { var av = avg(last18.map(function (x) { return x.spb; })) || 0; return svgCols(last18.map(function (x) { return { label: x.m, value: x.spb || 0, color: (x.spb || 0) > av * 1.5 ? C_RED : ((x.spb || 0) >= av ? C_AMB : C_GRN) }; }), { w: 340, maxLabels: 9 }); })(), "") +
        "</div>");
      var last3 = months.slice(-3), prev3 = months.slice(-6, -3);
      var l3 = sum(last3.map(function (x) { return x.rb; })), p3 = sum(prev3.map(function (x) { return x.rb; }));
      H.push('<p class="pd-p">Эпизоды транзита через РБ за последние три месяца (' + esc(last3.map(function (x) { return x.m; }).join(", ")) + "): <b>" + nf(l3, 0) + "</b>; за три предыдущих (" + esc(prev3.map(function (x) { return x.m; }).join(", ")) + "): <b>" + nf(p3, 0) + "</b>" + (p3 ? " (" + signed(100 * (l3 - p3) / p3, 0) + " %)" : "") + ". Текущий месяц может быть неполным.</p>");
    }
    if (fcRows.length) {
      H.push('<h3 class="pd-h3">4.2. Базовая частота событий (период ' + esc(fcPeriod) + ' суток)</h3>');
      H.push(fig("Рис. 4.4", "Вероятность хотя бы одного события за 7 суток по базовой частоте", "цвет — уровень вероятности: красный ≥ 60 %, янтарный 30–59 %, зелёный < 30 %",
        svgHBars(fcRows.map(function (r) { var p = r.p7 || 0; return { label: r.name, value: p, color: p >= 60 ? C_RED : (p >= 30 ? C_AMB : C_GRN), right: nf(p, 0) + " %" }; }), { max: 100, labelW: 230, rightW: 50 }),
        "Расчёт по модели Пуассона из частоты ночей с событием за выбранный период. Это фоновая частота, а не предсказание налёта." + (fcD || fcT ? " Фильтры прогноза: " + esc([fcD, fcT].filter(Boolean).join(", ")) + "." : "")));
      H.push(tblCap("Таблица 4.1. Базовая частота"));
      H.push(tbl2([{ t: "Ряд" }, { t: "Ночей с событием", cls: "num" }, { t: "λ в сутки", cls: "num" }, { t: "≥ 1 за 24 ч", cls: "num" }, { t: "≥ 1 за 7 сут", cls: "num" }],
        fcRows.map(function (r) { return [esc(r.name), nf(r.nights, 0), nf(r.lam, 2), nf(r.p24, 0) + " %", nf(r.p7, 0) + " %"]; }), "pd-tight-tbl"));
    }
    H.push('<h3 class="pd-h3">4.3. Выводы и рекомендации</h3>');
    var concl = [];
    concl.push("<b>Транзит через РБ:</b> за 30 суток " + nf(e30sum, 0) + " эпизодов, за 7 суток " + nf(e7sum, 0) + "; индикатор — " + (hot.length ? "рост по " + hot.length + " " + plural(hot.length, "коридору", "коридорам", "коридорам") : "фон по всем коридорам") + ".");
    if (dirs.length) concl.push("<b>Направления:</b> " + dirs.map(function (d) { return esc(d.name) + " — " + nf(d.n7, 0) + " из 7 ночей с сообщениями"; }).join("; ") + ".");
    if (relAll) concl.push("<b>Достоверность:</b> «вероятно» — " + pct(relHi, relAll) + " эпизодов, «не подтверждено» — " + pct(relLo, relAll) + "; выводы о маршрутах следует считать оценкой.");
    H.push(ulList(concl));
    if (recs.length) {
      H.push('<div class="pd-box pd-box-green"><div class="pd-box-title">Рекомендации наблюдателю и населению (из раздела)</div>' + ulList(recs.map(esc)) + "</div>");
    }

    /* ---------- 5 ---------- */
    H.push(secHd("5", "Приложение: ключевые эпизоды и события", "новые сверху, со ссылками"));
    var eps = liItems(S("3"), "#eplist li", 25);
    H.push('<h3 class="pd-h3">5.1. Последние эпизоды транзита через Беларусь</h3>');
    if (eps.length) {
      H.push(tbl2([{ t: "№", cls: "num" }, { t: "Дата и коридор", w: "24%" }, { t: "Достоверность" }, { t: "Детали" }, { t: "Источники" }],
        eps.map(function (e, i) {
          var parts = e.head.split("·").map(function (x) { return x.trim(); });
          var det = e.ms.length ? e.ms[0].text : "";
          var rel = parts[2] || "";
          var tone = /вероятно/.test(rel) && !/не/.test(rel) ? "green" : (/возможно/.test(rel) ? "amber" : "slate");
          return [i + 1, "<b>" + esc(parts[0] || "") + "</b><div class=\"pd-ev-sum\">" + esc(parts[1] || "") + "</div>", pill(rel || "—", tone), esc(det),
            e.links.slice(0, 3).map(function (l) { var u = safeUrl(l.href); return u ? '<a class="pd-src-link" href="' + esc(u) + '">' + esc(l.text) + "</a>" : esc(l.text); }).join(", ") + (e.links.length > 3 ? " и ещё " + (e.links.length - 3) : "")];
        }), "pd-ev-tbl pd-tight-tbl"));
    } else H.push('<p class="pd-p">Эпизодов по выбранным фильтрам нет.</p>');
    var evs = liItems(S("11"), "#evl li", 25);
    H.push('<h3 class="pd-h3">5.2. Последние события «сбит / атака / залёт»</h3>');
    if (evs.length) {
      H.push(tbl2([{ t: "№", cls: "num" }, { t: "Дата", cls: "pd-nowrap" }, { t: "Тип" }, { t: "Регион и сообщение" }, { t: "Источник" }],
        evs.map(function (e, i) {
          var parts = e.head.split("·").map(function (x) { return x.trim(); });
          var typ = parts[1] || "";
          var tone = /атака/.test(typ) ? "red" : (/залёт|наруш/.test(typ) ? "amber" : "slate");
          var region = e.ms.length ? e.ms[0].text : "";
          var quote = e.ms.length > 1 ? e.ms[1].text : "";
          return { cls: tone === "red" ? "pd-row-risk-hi" : "", cells: [i + 1, esc((parts[0] || "").replace("НОВОЕ", "").trim()), pill(typ || "—", tone), "<b>" + esc(region) + "</b>" + (quote ? '<div class="pd-ev-sum">' + esc(quote) + "</div>" : ""),
            e.links.slice(0, 2).map(function (l) { var u = safeUrl(l.href); return u ? '<a class="pd-src-link" href="' + esc(u) + '">' + esc(l.text) + "</a>" : esc(l.text); }).join(", ")] };
        }), "pd-ev-tbl pd-tight-tbl"));
    } else H.push('<p class="pd-p">Событий по выбранным фильтрам нет.</p>');
    H.push('<p class="pd-sub-note">Заявления сторон и сообщения мониторинга независимо не проверены. Порядок — от новых к более ранним, как в журналах раздела.</p>');
    H.push(endNote2("Аналитика: транзит БПЛА", genAt, true));
    return H.join("\n");
  }


  /* ======================= ГЕНЕРАТОР: ИИД-100 ======================= */
  function iidZone(v) {
    if (!isNum(v)) return { label: "нет данных", tone: "slate", color: C_SLATE_D };
    if (v <= 25) return { label: "спокойно", tone: "green", color: C_GRN };
    if (v <= 50) return { label: "умеренно", tone: "amber", color: C_AMB_L };
    if (v <= 75) return { label: "высокое", tone: "amber", color: C_AMB };
    return { label: "критическое", tone: "red", color: C_RED };
  }
  var IID_COMP = [
    ["V", "Объём", "насколько поток материалов о Беларуси за сутки выше обычного (обычный уровень — среднее за 30 суток)"],
    ["O", "Негативность", "средняя сила негативного окраса материалов о Беларуси за сутки"],
    ["S", "Субъективность", "средняя субъективность (оценочность) негативных материалов"],
    ["R", "Вес источников", "средний вес источников негативных материалов (надёжность и достоверность по ОИ 5×5, охват, категория)"],
    ["C", "Согласованность", "доля негативных материалов, которые за 24 часа поддержали не менее 3 разных издательских групп"]
  ];
  /* t319u: источники «только для расчёта» в PDF не раскрываются — остаётся обозначение «‹источник скрыт›» */
  function iidTitle(t) {
    return cleanTitle(t).replace(/\s*—\s*только для расчёта ИИД, новость не публикуется\s*$/, "");
  }
  function iidHidden(s) { return !!(s && (s.iid_only || /источник скрыт/.test(String(s.title || "")) || (s.sources || []).indexOf("‹источник скрыт›") >= 0)); }

  function buildIidReport(sec, info) {
    var I = window.IID;
    if (!I || !I.day) return null;
    var Dd = I.day, TP = I.today_partial || {}, SER = (I.series || []).slice(), W = (I.config || {}).weights || { V: 0.25, O: 0.25, S: 0.2, R: 0.15, C: 0.15 };
    var fC = elVal("f-country"), fS = elVal("f-sphere"), fMin = elChk("f-min");
    var filtered = !!(fC || fS || fMin);
    var filterText = filtered ? [fC ? "страна источника: " + fC : "", fS ? "сфера: " + fS : "", fMin ? "только ячейки с N ≥ 3" : ""].filter(Boolean).join("; ") : "фильтры не заданы (все страны источников, все сферы)";
    var genAt = dtm(I.computed_at);
    var asOf = dmy(Dd.date);
    var z = iidZone(Dd.iid), z7 = iidZone(I.iid7), zt = iidZone(TP.iid);
    var rows = (I.rows || []).slice().sort(function (a, b) { return (b.iid - a.iid) || (b.N - a.N); });
    if (fC) rows = rows.filter(function (r) { return r.country === fC; });
    var rows7 = {}; (I.rows7 || []).forEach(function (r) { rows7[r.country] = r; });
    var rowsT = {}; (I.rows_today || []).forEach(function (r) { rowsT[r.country] = r; });
    var cols = (I.cols || []).slice().sort(function (a, b) { return (b.iid || 0) - (a.iid || 0); });
    var cells = (I.cells || []).filter(function (c) {
      if (fC && c.country !== fC) return false;
      if (fS && c.sphere !== fS) return false;
      if (fMin && !(c.N >= 3)) return false;
      return true;
    }).sort(function (a, b) { return (b.contrib || 0) - (a.contrib || 0); });
    var stories = (I.stories || []).filter(function (s) {
      if (fC && (s.countries || []).indexOf(fC) < 0) return false;
      if (fS && s.sphere !== fS) return false;
      return true;
    });
    var dayStories = stories.filter(function (s) { return String(s.t0 || "").slice(0, 10) === Dd.date; })
      .sort(function (a, b) { return ((b.contrib_day || 0) - (a.contrib_day || 0)) || ((b.nneg || 0) - (a.nneg || 0)) || String(b.t0).localeCompare(String(a.t0)); });
    var appStories = dayStories.length ? dayStories : stories.slice().sort(function (a, b) { return String(b.t0).localeCompare(String(a.t0)); });
    var ser30 = SER.slice(-30);
    var avg30 = avg(ser30.map(function (s) { return s.iid; }));
    var peak = ser30.reduce(function (a, s) { return (!a || s.iid > a.iid) ? s : a; }, null);
    var highDays = ser30.filter(function (s) { return s.iid > 50; }).length;
    var pts = Dd.points || {}, kk = Dd.k || {};
    var compSorted = IID_COMP.slice().sort(function (a, b) { return (pts[b[0]] || 0) - (pts[a[0]] || 0); });
    var EF = I.effectiveness || {}, NR = I.no_response || {}, CN = I.counts || {};
    var topCountries = rows.filter(function (r) { return r.iid > 0; });

    var H = [];
    H.push(coverBlock({
      short: "ИИД-100", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Расчётные сутки", asOf2: asOf,
      badge: "Закрытый раздел · сформировано локально в браузере",
      title: "Аналитический отчёт: ИИД-100 — индекс информационного давления на Республику Беларусь",
      sub: "Раздел «ИИД-100»: насколько неблагоприятная повестка складывается в отношении Республики Беларусь в собранных открытых источниках (шкала 0–100). Документ отвечает на три вопроса: что произошло, почему это произошло и что делать дальше. Источники «только для расчёта» в отчёте не раскрываются.",
      period: (ser30.length ? dmy(ser30[0].date) + " – " + dmy(ser30[ser30.length - 1].date) : asOf) + " (суточный ряд, 30 суток); расчётные сутки — " + asOf,
      filters: filterText,
      toc: [
        ["1", "Управленческое резюме", "что произошло, почему, что делать дальше; ключевые показатели"],
        ["2", "Методология и охват данных", "какие материалы входят в расчёт, составляющие индекса, зоны, сюжеты и ответы"],
        ["3", "Основная часть", "составляющие, динамика за 30 суток, страны источников, сферы, сюжеты давления"],
        ["4", "Диагностика, тренды и эффективность ответов", "сравнение периодов, факторы, ответы официальных ресурсов"],
        ["5", "Приложение: сюжеты давления", "сюжеты расчётных суток по убыванию вклада, с источниками по правилам раздела"]
      ]
    }));

    /* ---------- 1 ---------- */
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("ИИД за сутки " + asOf, nf(Dd.iid, 0) + " / 100", "зона «" + esc(Dd.zone || z.label) + "» · " + signed(Dd.delta, 0) + " к предыдущим суткам (" + nf(Dd.prev_iid, 0) + ")", z.tone) +
      kpiCell("ИИД за 7 дней", nf(I.iid7, 0) + " / 100", "зона «" + z7.label + "» · " + signed(I.delta7, 0) + " к предыдущим 7 дням (" + nf(I.iid7prev, 0) + ")", z7.tone) +
      kpiCell("Сегодня на " + esc(TP.as_of || "") + " (неполные сутки)", nf(TP.iid, 0) + " / 100", "зона «" + esc(TP.zone || zt.label) + "» · материалов: " + nf(TP.N, 0), zt.tone) +
      kpiCell("Материалов о Беларуси за сутки", nf(Dd.N, 0), "из них негативных: " + nf(Dd.nneg, 0) + " (" + pct(Dd.nneg, Dd.N) + ") · обычно в сутки: " + nf(Dd.B, 1), "slate") +
      "</div>");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Главный вклад", I.top ? esc(I.top.country) : "—", I.top ? "«" + esc(I.top.sphere) + "» · " + nf(I.top.contrib, 1) + " п." : "негативных материалов нет", "amber") +
      kpiCell("Сюжеты давления без ответа (7 дней)", nf(NR.without, 0) + " из " + nf(NR.recent_7d, 0), NR.window_open ? "у " + nf(NR.window_open, 0) + " окно ответа ещё открыто" : "", NR.recent_7d && NR.without / NR.recent_7d > 0.8 ? "red" : "amber") +
      kpiCell("Сюжеты с ответом официальных ресурсов", nf(EF.share_with_response, 1) + " %", "сюжетов давления всего: " + nf(EF.stories_total, 0) + " · с ответом: " + nf(EF.with_response, 0), "slate") +
      "</div>");
    var what = [];
    what.push("ИИД за расчётные сутки " + asOf + " — <b>" + nf(Dd.iid, 0) + " из 100</b> (зона «" + esc(Dd.zone || z.label) + "»), " + signed(Dd.delta, 0) + " к предыдущим суткам. За сутки учтено " + nf(Dd.N, 0) + " материалов о Беларуси, из них негативных (окрас ≤ −0,2) — " + nf(Dd.nneg, 0) + ".");
    what.push("ИИД за 7 дней — <b>" + nf(I.iid7, 0) + "</b> (среднее суточных значений: " + (I.iid7days || []).join(", ") + "), " + signed(I.delta7, 0) + " к предыдущим 7 дням (" + nf(I.iid7prev, 0) + "). Среднее за 30 суток — " + nf(avg30, 1) + ".");
    if (topCountries.length) what.push("Страны источников с наибольшим ИИД за сутки: " + topCountries.slice(0, 4).map(function (r) { return "<b>" + esc(r.country) + "</b> — " + r.iid + " (материалов " + r.N + ", негативных " + r.nneg + ")"; }).join("; ") + ".");
    if (filtered) what.push("Фильтры раздела: " + esc(filterText) + ". Итоговые значения индекса на странице считаются по всем материалам; фильтры применены к таблицам ячеек и приложению.");
    var why = [];
    why.push("Наибольший вклад в индекс дали составляющие: " + compSorted.slice(0, 3).map(function (c) { return "«" + c[1] + "» — " + nf(pts[c[0]], 1) + " п. из " + nf(100 * (W[c[0]] || 0), 0); }).join(", ") + ".");
    if (isNum(Dd.B) && Dd.B > 0) why.push("Поток материалов о Беларуси за сутки — " + nf(Dd.N, 0) + " при обычном уровне " + nf(Dd.B, 1) + " в сутки (" + nf(Dd.N / Dd.B, 2).replace(".", ",") + " обычного уровня).");
    if (I.top) why.push("Главный вклад — " + esc(I.top.country) + ", сфера «" + esc(I.top.sphere) + "»: " + nf(I.top.contrib, 1) + " п. Вклад = ИИД ячейки × число негативных материалов ячейки / число негативных материалов суток.");
    var act = [];
    act.push("Сюжетов давления за 7 дней без ответа официальных ресурсов РБ — <b>" + nf(NR.without, 0) + "</b> из " + nf(NR.recent_7d, 0) + (NR.window_open ? "; у " + nf(NR.window_open, 0) + " окно ответа (72 ч) ещё открыто — ответ возможен" : "") + ".");
    if (isNum(EF.decrease_share)) act.push("Среди сюжетов с ответом снижение давления после ответа отмечено в " + nf(EF.decrease_share, 0) + " % случаев; средняя задержка ответа — " + nf(EF.mean_delay_h, 1) + " ч. " + esc(EF.note || ""));
    act.push("Следить за суточным ИИД и его составляющими; при росте объёма и негативности — проверять сюжеты с наибольшим вкладом (приложение) и наличие ответа в течение 72 часов.");
    H.push(execStack(what, why, act));

    /* ---------- 2 ---------- */
    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push(tblCap("Таблица 2.1. Охват данных"));
    H.push(tbl2([{ t: "Показатель охвата" }, { t: "Значение", cls: "num" }], [
      ["Загружено материалов", nf(CN.items_loaded, 0)],
      ["Материалов о Беларуси в окне расчёта", nf(CN.iid_materials, 0)],
      ["Материалов о Беларуси за расчётные сутки", nf(CN.iid_materials_day, 0)],
      ["Из них материалов источников «только для расчёта» (за сутки)", nf(CN.iid_only_materials, 0) + " (" + nf(CN.iid_only_materials_day, 0) + ")"],
      ["Сюжетов давления", nf(CN.pressure_stories, 0)],
      ["Исключено: источник из Беларуси / язык вне словарей", nf((CN.excluded || {})["источник из Беларуси"], 0) + " / " + nf((CN.excluded || {})["язык вне словарей"], 0)],
      ["Версия методики / словарей / источников", esc(I.method_version) + " / " + esc(I.lex_version) + " / " + esc(I.sources_version)]
    ]));
    H.push(tblCap("Таблица 2.2. Определения показателей"));
    H.push(defsTable([
      ["ИИД-100", "Индекс информационного давления на Республику Беларусь, шкала 0–100 (100 — максимальное давление). ИИД = округление(100 × (wV·kV + wO·kO + wS·kS + wR·kR + wC·kC)); веса: объём " + nf(W.V, 2) + ", негативность " + nf(W.O, 2) + ", субъективность " + nf(W.S, 2) + ", вес источников " + nf(W.R, 2) + ", согласованность " + nf(W.C, 2) + ". Сутки — 00:00–24:00 по Минску."],
      ["Составляющие", IID_COMP.map(function (c) { return c[0] + " «" + c[1] + "» — " + c[2]; }).join("; ") + "."],
      ["Зоны", "0–25 — спокойно; 26–50 — умеренно; 51–75 — высокое; 76–100 — критическое."],
      ["Какие материалы входят", "Материалы с упоминанием Беларуси по словарю упоминаний. Материалы источников из Беларуси и на языках вне словарей в расчёт не входят. Страна — страна издателя; редакции, работающие на аудиторию РБ из-за рубежа, — отдельная категория «Белорусские СМИ за рубежом»."],
      ["Негативный материал", "Окрас S ≤ −0,2. Окрас считается только по предложениям, где названа Беларусь."],
      ["Сюжет давления", "Связная группа материалов за 72 часа об одном инфоповоде, в которой есть хотя бы один негативный материал."],
      ["Ответ", "Материал официального ресурса РБ на тот же инфоповод в течение 72 часов от начала сюжета. Своевременный ответ — не позже 12 часов."],
      ["Источники «только для расчёта»", "Материалы таких источников входят в расчёт, но их ссылки, заголовки в открытом виде и имена источников не публикуются; в отчёте они обозначены «‹источник скрыт›»."]
    ]));

    /* ---------- 3 ---------- */
    H.push(secHd("3", "Основная часть: индекс и его составляющие", "диаграммы и таблицы"));
    H.push('<h3 class="pd-h3">3.1. Составляющие индекса за расчётные сутки</h3>');
    H.push(fig("Рис. 3.1", "Вклад составляющих в ИИД за сутки " + asOf, "пункты индекса; максимум составляющей = 100 × её вес",
      svgHBars(IID_COMP.map(function (c) { var mx = 100 * (W[c[0]] || 0); var v = pts[c[0]] || 0; return { label: c[0] + " · " + c[1], value: v, color: mx && v / mx >= 0.66 ? C_RED : (mx && v / mx >= 0.33 ? C_AMB : C_GRN), right: nf(v, 1) + " из " + nf(mx, 0) + " п." }; }), { max: 25, labelW: 150, rightW: 90 }),
      "Сумма вкладов составляющих равна индексу до округления: " + nf(Dd.raw, 1) + " → " + nf(Dd.iid, 0) + ". Цвет — доля от максимума составляющей: зелёный — менее трети, янтарный — от трети до двух третей, красный — две трети и более."));
    H.push(tblCap("Таблица 3.1. Составляющие"));
    H.push(tbl2([{ t: "Составляющая" }, { t: "Что измеряет" }, { t: "Вес", cls: "num" }, { t: "Значение k (0–1)", cls: "num" }, { t: "Вклад, п.", cls: "num" }],
      IID_COMP.map(function (c) { return [c[0] + " · " + c[1], esc(c[2]), nf(W[c[0]], 2), nf(kk[c[0]], 3), nf(pts[c[0]], 2)]; })));

    H.push('<h3 class="pd-h3">3.2. Динамика за 30 суток</h3>');
    H.push(fig("Рис. 3.2", "Суточный ИИД-100 и число материалов о Беларуси", "линия — ИИД (0–100), цвет точки — зона; серые столбцы — число материалов о Беларуси за сутки",
      svgIndexLine(ser30.map(function (s) { return { day: s.date, value: s.iid, n: s.N }; }), { bars: true, avgLine: avg30, bands: [
        { from: 0, to: 25, color: C_GRN }, { from: 25, to: 50, color: C_AMB_L }, { from: 50, to: 75, color: C_AMB }, { from: 75, to: 100, color: C_RED }] }),
      "Максимум за 30 суток: " + (peak ? peak.iid + " (" + dmy(peak.date) + ")" : "—") + "; суток с высоким или критическим уровнем (выше 50): " + highDays + "."));

    H.push('<h3 class="pd-h3">3.3. Страны источников</h3>');
    var rc = rows.filter(function (r) { return r.N > 0 || (rows7[r.country] || {}).N7 > 0; }).slice(0, 14);
    H.push(fig("Рис. 3.3", "ИИД по странам источников за расчётные сутки и за 7 дней", "верхний столбец — сутки, нижний — 7 дней; цвет — зона суточного значения",
      svgGroupBars(rc.map(function (r) { var r7 = rows7[r.country] || {}; return { label: r.country, a: r.iid || 0, b: r7.iid7 || 0, colorA: iidZone(r.iid).color, colorB: C_SLATE, right: nf(r.iid, 0) + " / " + nf(r7.iid7, 0) }; }), { max: 100, labelW: 190, rightW: 64 }),
      "Справа — ИИД за сутки / за 7 дней.",
      legend([{ color: C_GRN, label: "сутки: спокойно" }, { color: C_AMB_L, label: "сутки: умеренно" }, { color: C_AMB, label: "сутки: высокое" }, { color: C_RED, label: "сутки: критическое" }, { color: C_SLATE, label: "за 7 дней" }])));
    H.push(tblCap("Таблица 3.2. Страны источников по убыванию ИИД за сутки"));
    H.push(tbl2([{ t: "№", cls: "num" }, { t: "Страна источника" }, { t: "ИИД за сутки", cls: "num" }, { t: "Зона" }, { t: "Материалов", cls: "num" }, { t: "Негативных", cls: "num" }, { t: "Сегодня (неполн.)", cls: "num" }, { t: "ИИД за 7 дней", cls: "num" }, { t: "Материалов за 7 дней", cls: "num" }],
      rows.map(function (r, i) {
        var zz = iidZone(r.iid), r7 = rows7[r.country] || {}, rt = rowsT[r.country] || {};
        return { cls: r.iid > 50 ? "pd-row-risk-hi" : (r.iid > 25 ? "pd-row-risk-mid" : ""), cells: [i + 1, "<b>" + esc(r.country) + "</b>", nf(r.iid, 0), pill(r.zone || zz.label, zz.tone), nf(r.N, 0), nf(r.nneg, 0), nf(rt.iid, 0), nf(r7.iid7, 0), nf(r7.N7, 0)] };
      }), "pd-tight-tbl"));
    H.push('<h3 class="pd-h3">3.4. Сферы и ячейки «страна × сфера»</h3>');
    H.push(tblCap("Таблица 3.3. Сферы за расчётные сутки"));
    H.push(tbl2([{ t: "Сфера" }, { t: "ИИД", cls: "num" }, { t: "Зона" }, { t: "Материалов", cls: "num" }, { t: "Негативных", cls: "num" }],
      cols.map(function (c) { var zz = iidZone(c.iid); return [esc(c.sphere), nf(c.iid, 0), pill(c.zone || zz.label, zz.tone), nf(c.N, 0), nf(c.nneg, 0)]; })));
    H.push(tblCap("Таблица 3.4. Ячейки «страна источника × сфера» по убыванию вклада" + (filtered ? " (с учётом фильтров)" : "") + " — первые 15"));
    H.push(tbl2([{ t: "№", cls: "num" }, { t: "Страна источника" }, { t: "Сфера" }, { t: "Материалов", cls: "num" }, { t: "Негативных", cls: "num" }, { t: "ИИД ячейки", cls: "num" }, { t: "Вклад, п.", cls: "num" }],
      cells.slice(0, 15).map(function (c, i) { return [i + 1, esc(c.country), esc(c.sphere), nf(c.N, 0), nf(c.nneg, 0), c.iid == null ? "—" : nf(c.iid, 0), nf(c.contrib, 1)]; }), "pd-tight-tbl"));
    H.push('<p class="pd-sub-note">Ячейка с числом материалов меньше 3 не показывает ИИД («—»): выборка мала, но материалы входят в итоги. Итоги считаются по объединённым суммам, а не как среднее ячеек.</p>');

    /* ---------- 4 ---------- */
    H.push(secHd("4", "Диагностика, тренды и эффективность ответов", "сравнение периодов"));
    var s7 = avg((I.iid7days || []).map(Number)), p7 = avg((I.iid7prevdays || []).map(Number));
    H.push('<div class="pd-fig-pair">' +
      fig("Рис. 4.1", "Средний ИИД: последние и предыдущие 7 дней", "среднее суточных значений",
        svgHBars([{ label: "последние 7 дней", value: s7 || 0, color: iidZone(s7).color }, { label: "предыдущие 7 дней", value: p7 || 0, color: iidZone(p7).color }, { label: "среднее за 30 суток", value: avg30 || 0, color: iidZone(avg30).color }], { w: 340, max: 100, labelW: 120, rightW: 36, dec: 0 }), "") +
      fig("Рис. 4.2", "Негативные материалы о Беларуси по суткам", "последние 30 суток",
        svgCols(ser30.map(function (s) { return { label: dm(s.date), value: s.nneg || 0, color: (s.nneg || 0) > 1.5 * (avg(ser30.map(function (q) { return q.nneg; })) || 0) ? C_RED : C_AMB }; }), { w: 340, maxLabels: 8 }), "") +
      "</div>");
    H.push('<h3 class="pd-h3">4.1. Эффективность ответов официальных ресурсов</h3>');
    H.push(tblCap("Таблица 4.1. Ответы на сюжеты давления"));
    H.push(tbl2([{ t: "Показатель" }, { t: "Значение", cls: "num" }, { t: "Пояснение" }], [
      ["Сюжетов давления всего", nf(EF.stories_total, 0), "за окно хранения сюжетов"],
      ["Сюжетов с закрытым окном ответа", nf(EF.closed, 0), "прошло 72 часа от начала сюжета"],
      ["Сюжетов с ответом", nf(EF.with_response, 0) + " (" + nf(EF.share_with_response, 1) + " %)", "ответ официального ресурса РБ на тот же инфоповод"],
      ["Средняя задержка ответа, ч", nf(EF.mean_delay_h, 1), "от начала сюжета до ответа"],
      ["Своевременных ответов (≤ 12 ч)", nf(EF.timely, 0), ""],
      ["Доля сюжетов со снижением после ответа", nf(EF.decrease_share, 0) + " %", "снижение — изменение ИИД сюжета на 5 пунктов и более вниз"],
      ["ИИД сюжетов с ответом: до → после", nf(EF.with_resp_before, 1) + " → " + nf(EF.with_resp_after, 1), "среднее"],
      ["ИИД сюжетов без ответа: до → после", nf(EF.without_before, 1) + " → " + nf(EF.without_after, 1), "среднее"]
    ]));
    H.push('<p class="pd-sub-note">' + esc(EF.note || "") + "</p>");
    H.push('<h3 class="pd-h3">4.2. Выводы и рекомендации</h3>');
    var concl = [];
    concl.push("<b>Уровень:</b> ИИД за сутки " + nf(Dd.iid, 0) + " («" + esc(Dd.zone || z.label) + "»), за 7 дней " + nf(I.iid7, 0) + " (" + signed(I.delta7, 0) + " к предыдущим 7 дням).");
    concl.push("<b>Фактор:</b> основной вклад — составляющая «" + compSorted[0][1] + "» (" + nf(pts[compSorted[0][0]], 1) + " п.)" + (I.top ? "; главный источник вклада — " + esc(I.top.country) : "") + ".");
    concl.push("<b>Ответы:</b> без ответа остаются " + nf(NR.without, 0) + " из " + nf(NR.recent_7d, 0) + " сюжетов давления за 7 дней.");
    concl.push("<b>Рекомендация:</b> в первую очередь готовить ответы по сюжетам с наибольшим вкладом, у которых окно 72 ч ещё открыто; оценивать эффект по совокупности сюжетов, а не по одному.");
    H.push(ulList(concl));

    /* ---------- 5 ---------- */
    H.push(secHd("5", "Приложение: сюжеты давления", "по убыванию вклада"));
    H.push('<p class="pd-p">' + (dayStories.length ? "Сюжеты давления расчётных суток " + asOf : "Сюжеты давления последних дней (за расчётные сутки сюжетов по фильтру нет)") + (filtered ? ", с учётом фильтров" : "") + ", по убыванию вклада в ИИД суток. Источники «только для расчёта» обозначены «‹источник скрыт›», ссылки на них не приводятся.</p>");
    var ar = appStories.slice(0, 40).map(function (s, i) {
      var hidden = iidHidden(s);
      var srcs = (s.sources || []).map(function (x) { return x === "‹источник скрыт›" ? "‹источник скрыт›" : x; });
      var title = iidTitle(s.title);
      var u = hidden ? "" : safeUrl(s.url);
      var resp = s.response ? "есть" + (isNum(s.response.delay_h) ? " · через " + nf(s.response.delay_h, 1) + " ч" : "") : (s.window_open ? "нет · окно открыто" : "нет");
      return { cls: (s.contrib_day || 0) >= 3 ? "pd-row-risk-hi" : "", cells: [i + 1, dtm(s.t0).slice(0, 16),
        (u ? '<a class="pd-src-link" href="' + esc(u) + '">' + esc(title) + "</a>" : '<span class="pd-ev-title">' + esc(title) + "</span>") + '<div class="pd-ev-sum">' + esc(srcs.join(", ")) + (hidden ? " · только для расчёта" : "") + "</div>",
        esc((s.countries || []).join(", ")) + '<div class="pd-ev-sum">' + esc(s.sphere || "") + "</div>", nf(s.n, 0) + " / " + nf(s.nneg, 0), nf(s.contrib_day, 1), esc(resp) + (s.effect ? '<div class="pd-ev-sum">' + esc(s.effect) + "</div>" : "")] };
    });
    if (ar.length) H.push(tbl2([{ t: "№", cls: "num" }, { t: "Начало (Минск)", cls: "pd-nowrap" }, { t: "Сюжет и источники" }, { t: "Страна источника / сфера" }, { t: "Матер. / негат.", cls: "num" }, { t: "Вклад, п.", cls: "num" }, { t: "Ответ" }], ar, "pd-ev-tbl pd-tight-tbl"));
    else H.push('<p class="pd-p"><b>Сюжетов по выбранным фильтрам не найдено.</b></p>');
    H.push(endNote2("ИИД-100", genAt, true));
    return H.join("\n");
  }


  /* ======================= ГЕНЕРАТОР: ТАЙМЛАЙН СЮЖЕТОВ ======================= */
  var TL_H = 36e5, TL_D = 864e5;
  function tlInfo(s, now) {
    var mats = (s.events || []).filter(function (e) { return e.kind !== "oi_change"; });
    var ts = mats.map(function (e) { return Date.parse(e.t); }).filter(function (x) { return !isNaN(x); });
    var first = ts.length ? Math.min.apply(null, ts) : NaN, last = ts.length ? Math.max.apply(null, ts) : NaN;
    var tr = Infinity;
    (s.events || []).forEach(function (e) {
      var t = Date.parse(e.t);
      var c0 = e.kind === "oi_change" ? "" : (e.oi0 || e.oi || "");
      if (c0.length === 2 && "45".indexOf(c0[1]) >= 0 && !isNaN(t) && t < tr) tr = t;
      if (e.oi1 && e.oi1.length === 2 && "45".indexOf(e.oi1[1]) >= 0) { var t1 = e.kind === "oi_change" ? t : Date.parse(e.oi1at || ""); if (!isNaN(t1) && t1 < tr) tr = t1; }
    });
    var quiet = isNaN(last) ? Infinity : last + 7 * TL_D, close = Math.min(tr, quiet);
    var st = "fading";
    if (close <= now) st = "closed";
    else if (!isNaN(last) && now - last <= 48 * TL_H) st = "active";
    var rs = (s.events || []).filter(function (e) { return e.kind === "response"; })[0], t0 = Date.parse(s.t0);
    var base = isNaN(t0) ? first : t0;
    var ttr = rs && !isNaN(Date.parse(rs.t)) && !isNaN(base) ? Math.max(0, Date.parse(rs.t) - base) : null;
    var nch = (s.events || []).filter(function (e) { return e.kind === "oi_change"; }).length + (s.kind === "iid" ? (s.events || []).filter(function (e) { return e.oi1; }).length : 0);
    return { st: st, first: first, last: last, ttr: ttr, nch: nch, nm: mats.length, hasResp: !!rs };
  }
  var TL_ST = { active: ["активен", "green"], fading: ["затухает", "amber"], closed: ["закрыт", "slate"] };
  function tlDur(ms) { if (ms == null || isNaN(ms)) return "—"; var h = ms / TL_H; return h < 48 ? nf(h, 1) + " ч" : nf(h / 24, 1) + " сут"; }
  function tlOiTone(oi) { var d = String(oi || "").slice(1, 2); if (d === "4" || d === "5") return "red"; if (d === "3") return "amber"; return "green"; }

  function buildTimelineReport(sec, info) {
    var T = window.CBR_TIMELINE;
    if (!T || (!T.news && !T.iid)) return null;
    var newsBtn = document.getElementById("t-news");
    var tab = newsBtn && newsBtn.classList.contains("on") ? "news" : "iid";
    var iidLocked = !!window.CBR_TL327_LOCKED || (document.body.classList.contains("tl-iid-locked"));
    if (tab === "iid" && (iidLocked || !(T.iid || []).length)) tab = (T.news || []).length ? "news" : "iid";
    var isIid = tab === "iid";
    var list = ((isIid ? T.iid : T.news) || []).slice();
    var M = T.meta || {}, CN = M.counts || {};
    var now = Date.now();
    var q = elVal("q").toLowerCase(), onlych = elChk("onlych"), per = elVal("per"), stf = elVal("stf"), rsp = elVal("rsp"), sph = elVal("sph"), cty = elVal("cty");
    var filtered = !!(q || onlych || per || stf || (isIid && rsp) || sph || (isIid && cty));
    var rows = list.map(function (s) { return { s: s, i: tlInfo(s, now) }; }).filter(function (r) {
      var s = r.s;
      if (per) { var lim = now - parseInt(per, 10) * TL_D; if (!(r.i.last >= lim || Date.parse(s.t0) >= lim)) return false; }
      if (onlych && !(r.i.nch > 0 || s.changed)) return false;
      if (stf && r.i.st !== stf) return false;
      if (isIid && rsp === "1" && !r.i.hasResp) return false;
      if (isIid && rsp === "0" && r.i.hasResp) return false;
      if (sph) { var sp = isIid ? [s.sphere] : (s.sp || []); if (sp.indexOf(sph) < 0) return false; }
      if (isIid && cty && (s.countries || []).indexOf(cty) < 0) return false;
      if (q) {
        var hay = [s.title, (s.countries || []).join(" "), s.sphere || "", (s.sp || []).join(" "), (s.key_names || []).join(" ")].concat((s.events || []).map(function (e) { return (e.title || "") + " " + (e.src === "‹источник скрыт›" ? "" : (e.src || "")); })).join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var filterText = "вкладка: " + (isIid ? "сюжеты ИИД-100" : "сюжеты Новостной карты") + (filtered ? "; " + [
      q ? "поиск: «" + elVal("q") + "»" : "", onlych ? "только со сменой кода ОИ 5×5" : "", per ? "период: " + per + " суток" : "",
      stf ? "статус: " + (TL_ST[stf] || [stf])[0] : "", isIid && rsp ? "отклик: " + (rsp === "1" ? "есть" : "нет") : "", sph ? "сфера: " + sph : "", isIid && cty ? "страна: " + cty : ""
    ].filter(Boolean).join("; ") : "; прочие фильтры не заданы");

    var genAt = dtm(M.built_at || info.asof);
    var asOf = dmy(M.built_at || info.ymd);
    var cnt = { active: 0, fading: 0, closed: 0 };
    rows.forEach(function (r) { cnt[r.i.st]++; });
    var withCh = rows.filter(function (r) { return r.i.nch > 0 || r.s.changed; }).length;
    var withResp = rows.filter(function (r) { return r.i.hasResp; }).length;
    var ttrs = rows.map(function (r) { return r.i.ttr; }).filter(isNum);
    var multi = rows.filter(function (r) { return (r.s.n || 0) >= 2; }).length;
    /* динамика: сюжеты по дню начала, последние 30 суток */
    var days = [];
    for (var d = 29; d >= 0; d--) days.push(new Date(now + 3 * TL_H - d * TL_D).toISOString().slice(0, 10));
    var byDay = {}; days.forEach(function (x) { byDay[x] = { n: 0, ch: 0 }; });
    rows.forEach(function (r) { var k = String(r.s.t0 || "").slice(0, 10); if (byDay[k]) { byDay[k].n++; if (r.i.nch > 0 || r.s.changed) byDay[k].ch++; } });
    var last7 = sum(days.slice(-7).map(function (x) { return byDay[x].n; })), prev7 = sum(days.slice(-14, -7).map(function (x) { return byDay[x].n; }));
    var avgDay = avg(days.map(function (x) { return byDay[x].n; })) || 0;
    /* сферы */
    var sphCnt = {};
    rows.forEach(function (r) { var sp = isIid ? [r.s.sphere || "—"] : ((r.s.sp || []).length ? r.s.sp : ["без сферы"]); sp.forEach(function (x) { sphCnt[x] = (sphCnt[x] || 0) + 1; }); });
    var sphRows = Object.keys(sphCnt).map(function (k) { return { k: k, n: sphCnt[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10);
    var ctyCnt = {};
    if (isIid) rows.forEach(function (r) { (r.s.countries || []).forEach(function (x) { ctyCnt[x] = (ctyCnt[x] || 0) + 1; }); });
    var ctyRows = Object.keys(ctyCnt).map(function (k) { return { k: k, n: ctyCnt[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10);
    var eff = {};
    if (isIid) rows.forEach(function (r) { var e = r.s.effect || (r.s.closed ? "эффект не определён" : "окно ответа открыто"); eff[e] = (eff[e] || 0) + 1; });
    /* важность: активные раньше, затем число материалов, затем свежесть */
    var stRank = { active: 0, fading: 1, closed: 2 };
    var ranked = rows.slice().sort(function (a, b) {
      return (stRank[a.i.st] - stRank[b.i.st]) || ((b.s.n || 0) - (a.s.n || 0)) || ((b.i.nch || 0) - (a.i.nch || 0)) || ((b.i.last || 0) - (a.i.last || 0));
    });
    var okrNeg = rows.filter(function (r) { var o = r.s.okr_range; return o && o.length && o[0] < 0; }).length;

    var H = [];
    H.push(coverBlock({
      short: "Таймлайн сюжетов", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Данные ИИД / Новостной карты",
      asOf2: (M.iid_computed_at ? dtm(M.iid_computed_at) : "—") + " / " + (M.news_as_of || "—"),
      badge: isIid ? "Сюжеты ИИД-100 · сформировано после открытия ключом" : "Открытая вкладка «Сюжеты Новостной карты»",
      title: "Аналитический отчёт: Таймлайн эволюции сюжетов — " + (isIid ? "сюжеты ИИД-100" : "сюжеты Новостной карты"),
      sub: "Раздел «Таймлайн сюжетов»: как развиваются сюжеты во времени — появление материалов, смена кода достоверности ОИ 5×5, изменение окраса и ответы официальных ресурсов. Документ отвечает на три вопроса: что произошло, почему это произошло и что делать дальше." + (isIid ? " Источники «только для расчёта» в отчёте не раскрываются." : ""),
      period: dmy(days[0]) + " – " + dmy(days[days.length - 1]) + " (динамика за 30 суток)" + (per ? "; фильтр периода: " + per + " суток" : ""),
      filters: filterText,
      toc: [
        ["1", "Управленческое резюме", "что произошло, почему, что делать дальше; ключевые показатели"],
        ["2", "Методология и охват данных", "как объединяются сюжеты, статусы, смена кода ОИ 5×5, отклик"],
        ["3", "Основная часть", "статусы, динамика начала сюжетов, сферы, страны источников"],
        ["4", "Диагностика, тренды и риски", "изменения достоверности, отклики, выводы и рекомендации"],
        ["5", "Приложение: ключевые сюжеты", "сюжеты по убыванию важности со ссылками"]
      ]
    }));

    /* ---------- 1 ---------- */
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("Сюжетов в выборке", nf(rows.length, 0), "из " + nf(list.length, 0) + " на вкладке" + (filtered ? " · с учётом фильтров" : ""), "slate") +
      kpiCell("Активных сюжетов", nf(cnt.active, 0), "последний материал не старше 48 ч · " + pct(cnt.active, rows.length), cnt.active ? "red" : "green") +
      kpiCell("Затухающих / закрытых", nf(cnt.fading, 0) + " / " + nf(cnt.closed, 0), "затухает — от 48 ч до 7 суток без новых материалов", "amber") +
      kpiCell(isIid ? "Сюжетов с откликом" : "Сюжетов со сменой кода ОИ", isIid ? nf(withResp, 0) : nf(withCh, 0), isIid ? pct(withResp, rows.length) + " выборки · со сменой кода ОИ: " + nf(withCh, 0) : pct(withCh, rows.length) + " выборки", "slate") +
      "</div>");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Новых сюжетов за 7 суток", nf(last7, 0), "предыдущие 7 суток: " + nf(prev7, 0) + (prev7 ? " · " + signed(100 * (last7 - prev7) / prev7, 0) + " %" : ""), last7 > prev7 * 1.2 ? "amber" : "slate") +
      kpiCell("Сюжетов из 2 и более материалов", nf(multi, 0), pct(multi, rows.length) + " выборки", "slate") +
      kpiCell(isIid ? "Среднее время до отклика" : "Сюжетов с негативным окрасом", isIid ? tlDur(avg(ttrs)) : nf(okrNeg, 0), isIid ? "по " + ttrs.length + " " + plural(ttrs.length, "сюжету", "сюжетам", "сюжетам") + " с откликом" : "минимальный окрас материалов сюжета ниже 0 · " + pct(okrNeg, rows.length), "slate") +
      "</div>");
    var what = [];
    what.push("На вкладке «" + (isIid ? "Сюжеты ИИД-100" : "Сюжеты Новостной карты") + "»" + (filtered ? " с учётом фильтров" : "") + " — <b>" + nf(rows.length, 0) + "</b> " + plural(rows.length, "сюжет", "сюжета", "сюжетов") + ": активных " + cnt.active + ", затухающих " + cnt.fading + ", закрытых " + cnt.closed + ".");
    what.push("За последние 7 суток началось " + nf(last7, 0) + " сюжетов, за предыдущие 7 суток — " + nf(prev7, 0) + ".");
    if (ranked.length) what.push("Наиболее значимые активные сюжеты: " + ranked.filter(function (r) { return r.i.st === "active"; }).slice(0, 3).map(function (r) { return "«" + esc(iidTitle(r.s.title)) + "» (" + nf(r.s.n, 0) + " " + plural(r.s.n, "материал", "материала", "материалов") + ")"; }).join("; ") + (cnt.active ? "" : "активных сюжетов нет") + ".");
    var why = [];
    if (sphRows.length) why.push("Больше всего сюжетов по сферам: " + sphRows.slice(0, 3).map(function (x) { return "«" + esc(x.k) + "» — " + x.n; }).join(", ") + ".");
    if (isIid && ctyRows.length) why.push("По странам источников: " + ctyRows.slice(0, 3).map(function (x) { return esc(x.k) + " — " + x.n; }).join(", ") + ".");
    why.push("Смена кода ОИ 5×5 отмечена у " + nf(withCh, 0) + " сюжетов (" + pct(withCh, rows.length) + "): это изменение оценки надёжности источника или достоверности сведений по мере появления новых материалов.");
    if (isIid) why.push("Отклик официальных ресурсов есть у " + nf(withResp, 0) + " сюжетов (" + pct(withResp, rows.length) + ")" + (ttrs.length ? "; среднее время до отклика — " + tlDur(avg(ttrs)) : "") + ".");
    var act = [];
    act.push("В первую очередь следить за активными сюжетами (" + cnt.active + "): у них последний материал не старше 48 часов, развитие продолжается.");
    if (isIid) act.push("Сюжеты ИИД-100 без отклика, у которых окно ответа ещё открыто, — кандидаты для ответа официальных ресурсов.");
    act.push("Сюжет, в котором появился материал с кодом ОИ 5×5 …4 или …5 (слух / недостоверно), закрывается; такие сюжеты не следует использовать как подтверждённые сведения.");
    H.push(execStack(what, why, act));

    /* ---------- 2 ---------- */
    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push(tblCap("Таблица 2.1. Охват данных"));
    H.push(tbl2([{ t: "Показатель охвата" }, { t: "Значение", cls: "num" }], [
      ["Сюжетов ИИД-100 в данных раздела", nf(CN.iid_stories, 0) + (iidLocked ? " (закрытая часть не открыта)" : "")],
      ["Из них сюжетов только из материалов «только для расчёта»", nf(CN.iid_only_stories, 0)],
      ["Сюжетов Новостной карты", nf(CN.news_stories, 0)],
      ["Сюжетов Новостной карты со сменой оценок", nf(CN.news_changed, 0)],
      ["Версия таймлайна / расчёт ИИД", esc(M.version || "—") + " / " + esc(M.iid_computed_at ? dtm(M.iid_computed_at) : "—")]
    ]));
    H.push(tblCap("Таблица 2.2. Определения показателей"));
    H.push(defsTable([
      ["Сюжет", "Группа материалов об одном инфоповоде. " + esc(((M.rules || {}).keys) || "Общие фоновые слова сами по себе не объединяют новости; проверяется совпадение редких смысловых слов, окно до 5 суток.")],
      ["Статус сюжета", "«Закрыт» — появился материал с кодом ОИ 5×5 …4 или …5 (слух / недостоверно) или 7 суток нет новых материалов (что наступит раньше); «активен» — последний материал не старше 48 часов; «затухает» — от 48 часов до 7 суток. Статус рассчитан на момент формирования отчёта (Минск)."],
      ["ОИ 5×5", "Оценка сообщения по двум признакам: надёжность источника (буква А–Д) и достоверность сведений (цифра 1–5). Коды …4 и …5 означают «слух / недостоверно»."],
      ["Смена кода ОИ 5×5", "Изменение кода оценки материала или появление в сюжете материала с другим кодом."],
      ["Окрас", "Оценка тональности материала от −1 (негатив) до +1 (позитив). Диапазон окраса — наименьший и наибольший окрас материалов сюжета."],
      ["Отклик", "Ответ официального ресурса РБ на сюжет ИИД-100. Время до отклика — от начала сюжета до отклика."],
      ["Важность сюжета в приложении", "Сначала активные сюжеты, затем затухающие и закрытые; внутри статуса — по убыванию числа материалов, затем числа смен кода ОИ и свежести."],
      ["Источники «только для расчёта»", "Имена таких источников и ссылки на их материалы не раскрываются; используется обозначение «‹источник скрыт›»."]
    ]));

    /* ---------- 3 ---------- */
    H.push(secHd("3", "Основная часть: сюжеты в цифрах", "диаграммы и таблицы"));
    H.push('<h3 class="pd-h3">3.1. Статусы сюжетов</h3>');
    H.push('<div class="pd-fig-pair">' +
      fig("Рис. 3.1", "Распределение сюжетов по статусу", "число сюжетов",
        svgHBars([{ label: "активен", value: cnt.active, color: C_RED }, { label: "затухает", value: cnt.fading, color: C_AMB }, { label: "закрыт", value: cnt.closed, color: C_SLATE }], { w: 340, labelW: 80, rightW: 40 }),
        "Красный — активные сюжеты (требуют внимания), янтарный — затухающие, серый — закрытые.") +
      fig("Рис. 3.2", "Структура выборки по статусу", "доля сюжетов",
        svgShare([{ value: cnt.active, color: C_RED }, { value: cnt.fading, color: C_AMB }, { value: cnt.closed, color: C_SLATE }], { w: 340 }), "",
        legend([{ color: C_RED, label: "активен " + pct(cnt.active, rows.length) }, { color: C_AMB, label: "затухает " + pct(cnt.fading, rows.length) }, { color: C_SLATE, label: "закрыт " + pct(cnt.closed, rows.length) }])) +
      "</div>");
    H.push('<h3 class="pd-h3">3.2. Динамика начала сюжетов</h3>');
    H.push(fig("Рис. 3.3", "Число сюжетов по дню начала, последние 30 суток", "цвет — относительно среднего за 30 суток",
      svgCols(days.map(function (x) { var v = byDay[x].n; return { label: dm(x), value: v, color: v > 1.5 * avgDay ? C_RED : (v >= avgDay ? C_AMB : C_GRN) }; }), { xLabel: "День начала сюжета (день.месяц)" }),
      "Среднее за 30 суток: " + nf(avgDay, 1) + " сюжета в день. Красный — более чем в 1,5 раза выше среднего, янтарный — не ниже среднего, зелёный — ниже среднего."));
    H.push('<h3 class="pd-h3">3.3. Сферы' + (isIid ? " и страны источников" : "") + "</h3>");
    if (isIid && ctyRows.length) {
      H.push('<div class="pd-fig-pair">' +
        fig("Рис. 3.4", "Сюжеты по сферам", "число сюжетов", svgHBars(sphRows.map(function (x) { return { label: x.k, value: x.n, color: C_AMB }; }), { w: 340, labelW: 130, rightW: 36 }), "") +
        fig("Рис. 3.5", "Сюжеты по странам источников", "число сюжетов", svgHBars(ctyRows.map(function (x) { return { label: x.k, value: x.n, color: C_AMB_D }; }), { w: 340, labelW: 130, rightW: 36 }), "") +
        "</div>");
    } else {
      H.push(fig("Рис. 3.4", "Сюжеты по сферам", "число сюжетов; сюжет может относиться к нескольким сферам", svgHBars(sphRows.map(function (x) { return { label: x.k, value: x.n, color: C_AMB }; }), { labelW: 190, rightW: 50 }), ""));
    }
    H.push(tblCap("Таблица 3.1. Сводка по статусам"));
    H.push(tbl2([{ t: "Статус" }, { t: "Сюжетов", cls: "num" }, { t: "Доля", cls: "num" }, { t: "Среднее число материалов", cls: "num" }, { t: "Со сменой кода ОИ", cls: "num" }].concat(isIid ? [{ t: "С откликом", cls: "num" }] : []),
      ["active", "fading", "closed"].map(function (k) {
        var rr = rows.filter(function (r) { return r.i.st === k; });
        var cells = [pill(TL_ST[k][0], TL_ST[k][1]), nf(rr.length, 0), pct(rr.length, rows.length), nf(avg(rr.map(function (r) { return r.s.n || 0; })), 1), nf(rr.filter(function (r) { return r.i.nch > 0 || r.s.changed; }).length, 0)];
        if (isIid) cells.push(nf(rr.filter(function (r) { return r.i.hasResp; }).length, 0));
        return cells;
      })));

    /* ---------- 4 ---------- */
    H.push(secHd("4", "Диагностика, тренды и риски", "развитие сюжетов"));
    if (isIid) {
      var ek = Object.keys(eff).sort(function (a, b) { return eff[b] - eff[a]; });
      H.push('<h3 class="pd-h3">4.1. Изменение давления после начала сюжета</h3>');
      H.push(tblCap("Таблица 4.1. Эффект по сюжетам ИИД-100"));
      H.push(tbl2([{ t: "Эффект" }, { t: "Сюжетов", cls: "num" }, { t: "Доля", cls: "num" }], ek.map(function (k) {
        var tone = k === "усиление" ? "pd-row-risk-hi" : (k === "снижение" ? "pd-row-risk-lo" : "");
        return { cls: tone, cells: [esc(k), nf(eff[k], 0), pct(eff[k], rows.length)] };
      })));
      H.push('<p class="pd-sub-note">Эффект — изменение ИИД сюжета между окнами «до» и «после» ответа (или 72 часов без ответа): снижение — на 5 пунктов и более вниз, усиление — на 5 пунктов и более вверх. Пока окно «после» не закрыто, эффект не ставится.</p>');
    } else {
      var chDays = days.map(function (x) { return { label: dm(x), value: byDay[x].ch, color: C_AMB_D }; });
      H.push('<h3 class="pd-h3">4.1. Сюжеты со сменой оценок</h3>');
      H.push(fig("Рис. 4.1", "Сюжеты со сменой оценок по дню начала", "последние 30 суток", svgCols(chDays, { h: 170 }), "Учтены сюжеты, у которых менялся код ОИ 5×5 или другие оценки."));
    }
    H.push('<h3 class="pd-h3">4.2. Выводы и рекомендации</h3>');
    var concl = [];
    concl.push("<b>Состояние:</b> активны " + cnt.active + " из " + rows.length + " сюжетов (" + pct(cnt.active, rows.length) + "); закрыто " + cnt.closed + ".");
    concl.push("<b>Темп:</b> новых сюжетов за 7 суток — " + last7 + " против " + prev7 + " за предыдущие 7 суток" + (prev7 ? " (" + signed(100 * (last7 - prev7) / prev7, 0) + " %)" : "") + ".");
    concl.push("<b>Достоверность:</b> смена кода ОИ 5×5 — у " + withCh + " сюжетов; закрытие по коду «слух / недостоверно» означает, что сведения сюжета не подтверждены.");
    concl.push("<b>Рекомендация:</b> проверять активные сюжеты ежедневно; для сюжетов с несколькими материалами сверять оценки разных источников; закрытые сюжеты использовать только как справочные.");
    H.push(ulList(concl));

    /* ---------- 5 ---------- */
    H.push('<div class="pd-page-break"></div>');
    H.push(secHd("5", "Приложение: ключевые сюжеты", "по убыванию важности"));
    H.push('<p class="pd-p">Сюжеты' + (filtered ? " с учётом фильтров" : "") + " упорядочены по важности: активные, затем затухающие и закрытые; внутри статуса — по числу материалов. Показаны первые 40.</p>");
    var cols = [{ t: "№", cls: "num" }, { t: "Начало (Минск)", cls: "pd-nowrap" }, { t: "Сюжет и источник" }, { t: isIid ? "Страна источника / сфера" : "Сферы" }, { t: "Матер.", cls: "num" }, { t: "Смен ОИ", cls: "num" }, { t: "Статус" }];
    if (isIid) cols.push({ t: "Отклик" });
    var ar = ranked.slice(0, 40).map(function (r, i) {
      var s = r.s, hidden = isIid && iidHidden(s);
      var u = hidden ? "" : safeUrl(s.url);
      var title = iidTitle(s.title);
      var src = "";
      if (!hidden) { var m0 = (s.events || []).filter(function (e) { return e.kind === "material"; })[0]; src = m0 ? (m0.src || "") : hostOf(u); }
      else src = "‹источник скрыт› · только для расчёта";
      var cells = [i + 1, dtm(s.t0), (u ? '<a class="pd-src-link" href="' + esc(u) + '">' + esc(title) + "</a>" : '<span class="pd-ev-title">' + esc(title) + "</span>") + (src ? '<div class="pd-ev-sum">' + esc(src) + "</div>" : ""),
        isIid ? esc((s.countries || []).join(", ")) + '<div class="pd-ev-sum">' + esc(s.sphere || "") + "</div>" : esc((s.sp || []).join(", ") || "—"),
        nf(s.n, 0), nf(r.i.nch, 0), pill(TL_ST[r.i.st][0], TL_ST[r.i.st][1])];
      if (isIid) cells.push(r.i.hasResp ? "есть · " + tlDur(r.i.ttr) : "нет");
      return { cls: r.i.st === "active" ? "pd-row-risk-hi" : "", cells: cells };
    });
    if (ar.length) H.push(tbl2(cols, ar, "pd-ev-tbl pd-tight-tbl"));
    else H.push('<p class="pd-p"><b>По выбранным фильтрам сюжетов не найдено.</b></p>');
    H.push(endNote2("Таймлайн сюжетов", genAt, isIid));
    return H.join("\n");
  }


  /* ======================= ГЕНЕРАТОР: ПРОГНОЗ НА 15 СУТОК ======================= */
  var FC_WIN = { W1: "1–3 суток", W2: "4–7 суток", W3: "8–15 суток" };
  var FC_FAM = { news: "Негативная повестка Контура", gdelt: "Конфликтные события GDELT", market: "Резкое движение рынков", planned: "Календарь" };
  var FC_BLOCKS = [
    ["риск", "Риск", "опубликованные риски: частота выше обычной, данные свежие, навык окна подтверждён"],
    ["пониженный", "Пониженный", "вероятность ниже обычной частоты"],
    ["фон", "Фон", "вероятность близка к обычной частоте"],
    ["навык не подтверждён", "Навык не подтверждён", "на истории модель для этого окна не показала преимущества перед простым базовым прогнозом"],
    ["устарело", "Устарело", "исходные данные отстают от даты расчёта"]
  ];
  function fcProbTone(p) {
    if (!isNum(p)) return { tone: "slate", color: C_SLATE_D, label: "нет данных" };
    if (p >= 60) return { tone: "red", color: C_RED, label: "высокая" };
    if (p >= 40) return { tone: "amber", color: C_AMB, label: "повышенная" };
    if (p >= 20) return { tone: "amber", color: C_AMB_L, label: "умеренная" };
    return { tone: "green", color: C_GRN, label: "низкая" };
  }
  function fcBlockName(b) { for (var i = 0; i < FC_BLOCKS.length; i++) if (FC_BLOCKS[i][0] === b) return FC_BLOCKS[i][1]; return b || "—"; }

  function buildForecastReport(sec, info) {
    var D = window.KONTUR_FORECAST_15D || loadJsonSync("forecast_15d.json");
    if (!D || !D.rows) return null;
    var LV = window.KONTUR_FORECAST_LIVE || loadJsonSync("live.json") || D.live || {};
    var chip = document.querySelector("#filters .chip.on");
    var fam = chip ? chip.getAttribute("data-f") : "all";
    var famName = { all: "все типы", news: "Контур", gdelt: "GDELT", market: "рынки", planned: "календарь" }[fam] || fam;
    var rows = D.rows.filter(function (r) { return fam === "all" || !fam || r.family === fam || (fam === "planned" && r.kind === "календарь"); });
    var filterText = fam && fam !== "all" ? "тип прогноза: " + famName : "фильтры не заданы (все типы: Контур, GDELT, рынки, календарь)";
    var genAt = dtm(D.computed_at);
    var asOf = dmy(D.today || info.ymd);
    var P = D.period || {};
    var risks = rows.filter(function (r) { return r.publish_block === "риск"; }).sort(function (a, b) { return (b.lift || 0) - (a.lift || 0) || (b.probability || 0) - (a.probability || 0); });
    var byProb = risks.slice().sort(function (a, b) { return (b.probability || 0) - (a.probability || 0); });
    var low = rows.filter(function (r) { return r.publish_block === "пониженный"; }).sort(function (a, b) { return (a.lift || 0) - (b.lift || 0); });
    var blockCnt = {}; FC_BLOCKS.forEach(function (b) { blockCnt[b[0]] = rows.filter(function (r) { return r.publish_block === b[0]; }).length; });
    var winCnt = {}; ["W1", "W2", "W3"].forEach(function (w) { winCnt[w] = risks.filter(function (r) { return r.window === w; }).length; });
    var A = LV.all || {}, BF = LV.by_family || {};
    var hiP = risks.filter(function (r) { return (r.probability || 0) >= 40; });
    var topLift = risks[0] || null, topP = byProb[0] || null;
    var planned = rows.filter(function (r) { return r.kind === "календарь"; });
    var stale = rows.filter(function (r) { return r.publish_block === "устарело"; });

    var H = [];
    H.push(coverBlock({
      short: "Прогноз 15 суток", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Данные по", asOf2: dmy(D.data_to),
      badge: "Открытый раздел · выпуск " + (D.release_id || asOf),
      title: "Аналитический отчёт: Прогноз на 15 суток",
      sub: "Раздел «Прогноз на 15 суток»: вероятности всплесков негативной повестки, конфликтных событий и резких движений рынков на горизонтах 1–3, 4–7 и 8–15 суток. Прогнозируются всплески негативной повестки, а не сами события. Документ отвечает на три вопроса: что прогнозируется, почему и что делать дальше.",
      period: dmy(D.today) + " – " + (rows.length ? dmy(rows.map(function (r) { return r.date_to; }).sort().slice(-1)[0]) : "—") + " (горизонт " + (D.horizon_days || 15) + " суток); история для проверки: " + dmy(P.from || D.data_from) + " – " + dmy(P.to || D.data_to),
      filters: filterText,
      toc: [
        ["1", "Управленческое резюме", "что прогнозируется, почему, что делать дальше; ключевые показатели"],
        ["2", "Методология и охват данных", "история, источники, определения вероятности, обычной частоты, превышения и точности"],
        ["3", "Основная часть", "риски по вероятности и превышению, окна, группы прогнозов, точность модели"],
        ["4", "Диагностика, тренды и ограничения", "факторы рисков, пониженные риски, свежесть данных, выводы"],
        ["5", "Прогноз развития и зависимости по странам (с % вероятности)", "сводная таблица, диаграмма вероятностей, цепочки с ОИ и критерии сверки"],
        ["6", "Приложение: опубликованные риски", "риски по убыванию превышения обычной частоты, с пояснениями и действиями"]
      ]
    }));

    /* ---------- 1 ---------- */
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("Опубликованных рисков", nf(risks.length, 0), "из " + nf(rows.length, 0) + " строк прогноза" + (fam && fam !== "all" ? " (фильтр)" : ""), risks.length ? "red" : "green") +
      kpiCell("Наибольшая вероятность среди рисков", topP ? nf(topP.probability, 0) + " %" : "—", topP ? esc(topP.event) + " · " + dm(topP.date_from) + "–" + dm(topP.date_to) : "", topP ? fcProbTone(topP.probability).tone : "slate") +
      kpiCell("Наибольшее превышение обычной частоты", topLift ? "×" + nf(topLift.lift, 2) : "—", topLift ? esc(topLift.event) + " · " + nf(topLift.probability, 0) + " % против обычных " + nf(topLift.baseline, 0) + " %" : "", "amber") +
      kpiCell("Рисков с вероятностью 40 % и выше", nf(hiP.length, 0), "повышенная и высокая вероятность", hiP.length ? "red" : "green") +
      "</div>");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Оценка ошибки прогноза (Брайер)", nf(A.brier, 4), "проверено окон: " + nf(A.n != null ? A.n : LV.n_all, 0) + " · базовый прогноз: " + nf(A.brier_clim, 4) + " · чем меньше, тем точнее", "slate") +
      kpiCell("Выигрыш к базовому прогнозу (BSS)", isNum(A.bss) ? signed(100 * A.bss, 1) + " %" : "—", "насколько модель точнее прогноза по частоте прошлого года", A.bss > 0 ? "green" : "red") +
      kpiCell("Пониженных рисков", nf(low.length, 0), "вероятность ниже обычной частоты", "green") +
      "</div>");
    var what = [];
    what.push("В выпуске от " + esc(genAt) + " опубликовано <b>" + risks.length + "</b> " + plural(risks.length, "риск", "риска", "рисков") + " из " + rows.length + " строк прогноза: окна 1–3 суток — " + winCnt.W1 + ", 4–7 суток — " + winCnt.W2 + ", 8–15 суток — " + winCnt.W3 + ".");
    if (risks.length) what.push("Риски с наибольшим превышением обычной частоты: " + risks.slice(0, 4).map(function (r) { return "<b>" + esc(r.event) + "</b> (" + dm(r.date_from) + "–" + dm(r.date_to) + ") — " + nf(r.probability, 0) + " % при обычных " + nf(r.baseline, 0) + " %, ×" + nf(r.lift, 2); }).join("; ") + ".");
    if (topP) what.push("Самая высокая вероятность среди опубликованных рисков — " + nf(topP.probability, 0) + " %: " + esc(topP.event) + " (" + dmy(topP.date_from) + " – " + dmy(topP.date_to) + ").");
    if (!risks.length) what.push("Опубликованных рисков по выбранному фильтру нет.");
    var why = [];
    risks.slice(0, 3).forEach(function (r) { why.push("<b>" + esc(r.event) + "</b>: " + esc(plainExplain(r.explain || r.signals || ""))); });
    if (stale.length) why.push("Не опубликованы из-за устаревших исходных данных: " + stale.length + " " + plural(stale.length, "строка", "строки", "строк") + " (в основном конфликтные события GDELT и рынки).");
    var act = [];
    var acts = [];
    risks.forEach(function (r) { (r.actions || []).forEach(function (a) { if (acts.indexOf(a) < 0) acts.push(a); }); });
    acts.slice(0, 5).forEach(function (a) { act.push(esc(a)); });
    if (hiP.length) act.push("Приоритет подготовки — риски с вероятностью 40 % и выше: " + hiP.map(function (r) { return esc(r.event) + " (" + dm(r.date_from) + "–" + dm(r.date_to) + ")"; }).join(", ") + ".");
    act.push("Вероятности — оценка модели, проверенная на истории, а не гарантия; решения принимать с учётом точности модели (раздел 3) и свежести данных.");
    H.push(execStack(what, why, act));

    /* ---------- 2 ---------- */
    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push(tblCap("Таблица 2.1. Охват данных"));
    H.push(tbl2([{ t: "Показатель охвата" }, { t: "Значение", cls: "num" }], [
      ["Период истории Контура", dmy(P.from || D.data_from) + " – " + dmy(P.to || D.data_to) + " (" + nf(P.days, 0) + " суток)"],
      ["Материалов в истории", nf(P.materials, 0) + " (медиана " + nf(P.median_per_day, 0) + " в сутки)"],
      ["Строк прогноза в выпуске / после фильтра", nf(D.rows.length, 0) + " / " + nf(rows.length, 0)],
      ["Проверенных окон ранее опубликованных выпусков", nf(LV.n_all, 0)],
      ["Версия прогноза / выпуск", esc(D.version || "—") + " / " + esc(D.release_id || "—")]
    ]));
    H.push(tblCap("Таблица 2.2. Определения показателей"));
    H.push(defsTable([
      ["Что прогнозируется", "Всплеск негативной повестки: хотя бы в одни сутки окна доля негативных материалов (окрас ≤ −0,2) по теме выше 90-го процентиля своих прошлых 180 суток и таких материалов не меньше 3 за сутки. Для GDELT — всплеск конфликтных событий, для рынков — резкое движение котировки."],
      ["Вероятность", "Оценка модели, что событие (всплеск) произойдёт в указанном окне, в процентах. Вероятности выше 60 % при малом числе наблюдений публикуются как 60 %."],
      ["Обычная частота", "Как часто такой всплеск происходил в этом окне в прошлом (базовая частота)."],
      ["Превышение обычной частоты (lift)", "Отношение вероятности к обычной частоте с поправками: знаменатель сглажен, база не ниже 2 п. п., рост ограничен. Значение 1,2 и выше означает, что вероятность заметно выше обычной."],
      ["Окна", "W1 — 1–3 суток, W2 — 4–7 суток, W3 — 8–15 суток от даты расчёта. Окно 8–15 суток для GDELT и рынков не публикуется."],
      ["Блоки публикации", FC_BLOCKS.map(function (b) { return "«" + b[1] + "» — " + b[2]; }).join("; ") + ". Правило риска: превышение ≥ 1,2, свежие данные и подтверждённый навык окна."],
      ["Оценка ошибки прогноза (Брайер)", "Средний квадрат разницы между заявленной вероятностью и исходом (1 — сбылось, 0 — нет); от 0 до 1, чем меньше, тем точнее."],
      ["Выигрыш к базовому прогнозу (BSS)", "Насколько оценка ошибки модели меньше, чем у прогноза по частоте прошлого года, в процентах; больше 0 — модель точнее базового прогноза."],
      ["Навык окна", "Подтверждён, если на истории модель точнее сильнейшего из простых базовых прогнозов."]
    ]));

    /* ---------- 3 ---------- */
    H.push(secHd("3", "Основная часть: прогноз в цифрах", "диаграммы и таблицы"));
    H.push('<h3 class="pd-h3">3.1. Опубликованные риски</h3>');
    if (byProb.length) {
      H.push(fig("Рис. 3.1", "Вероятность опубликованных рисков и обычная частота", "риски по убыванию вероятности; цвет — уровень вероятности",
        svgGroupBars(byProb.map(function (r) { return { label: r.event + " · " + dm(r.date_from) + "–" + dm(r.date_to), a: r.probability || 0, b: r.baseline || 0, colorA: fcProbTone(r.probability).color, colorB: C_SLATE, right: nf(r.probability, 0) + " / " + nf(r.baseline, 0) + " %" }; }), { max: 100, labelW: 250, rightW: 80, rowH: 24 }),
        "Справа — вероятность / обычная частота. Цвет верхнего столбца: зелёный — ниже 20 %, светло-янтарный — 20–39 %, янтарный — 40–59 %, красный — 60 % и выше.",
        legend([{ color: C_GRN, label: "< 20 % низкая" }, { color: C_AMB_L, label: "20–39 % умеренная" }, { color: C_AMB, label: "40–59 % повышенная" }, { color: C_RED, label: "≥ 60 % высокая" }, { color: C_SLATE, label: "обычная частота" }])));
      H.push(fig("Рис. 3.2", "Превышение обычной частоты у опубликованных рисков", "во сколько раз вероятность выше обычной; порог публикации риска — 1,2",
        svgHBars(risks.map(function (r) { return { label: r.event + " · " + dm(r.date_from) + "–" + dm(r.date_to), value: r.lift || 0, color: (r.lift || 0) >= 2 ? C_RED : C_AMB, right: "×" + nf(r.lift, 2) }; }), { labelW: 250, rightW: 50, dec: 1 }),
        "Красный — превышение в 2 раза и более, янтарный — от 1 до 2 раз."));
    }
    H.push('<div class="pd-fig-pair">' +
      fig("Рис. 3.3", "Строки прогноза по блокам публикации", "число строк" + (fam && fam !== "all" ? " (фильтр)" : ""),
        svgHBars(FC_BLOCKS.map(function (b) { return { label: b[1], value: blockCnt[b[0]] || 0, color: b[0] === "риск" ? C_RED : (b[0] === "пониженный" ? C_GRN : (b[0] === "фон" ? C_AMB_L : C_SLATE)) }; }), { w: 340, labelW: 130, rightW: 30 }), "") +
      fig("Рис. 3.4", "Опубликованные риски по окнам", "число рисков",
        svgHBars(["W1", "W2", "W3"].map(function (w) { return { label: FC_WIN[w], value: winCnt[w], color: w === "W1" ? C_RED : C_AMB }; }), { w: 340, labelW: 90, rightW: 30 }), "Красный — ближайшее окно 1–3 суток.") +
      "</div>");
    H.push(tblCap("Таблица 3.1. Опубликованные риски по убыванию превышения обычной частоты"));
    if (risks.length) {
      H.push(tbl2([{ t: "№", cls: "num" }, { t: "Риск" }, { t: "Группа" }, { t: "Окно" }, { t: "Даты", cls: "pd-nowrap" }, { t: "Вероятность", cls: "num" }, { t: "Обычно", cls: "num" }, { t: "Превышение", cls: "num" }],
        risks.map(function (r, i) { var t = fcProbTone(r.probability); return { cls: (r.probability || 0) >= 40 ? "pd-row-risk-hi" : "", cells: [i + 1, "<b>" + esc(r.event) + "</b>", esc(FC_FAM[r.family] || r.family), FC_WIN[r.window] || esc(r.window), dm(r.date_from) + "–" + dm(r.date_to), '<span class="tc-' + t.tone + '">' + nf(r.probability, 0) + " %</span>", nf(r.baseline, 0) + " %", "×" + nf(r.lift, 2)] }; }), "pd-tight-tbl"));
    } else H.push('<p class="pd-p">Опубликованных рисков нет.</p>');

    H.push('<h3 class="pd-h3">3.2. Точность модели на проверенных окнах</h3>');
    var fams = [["news", "Негативная повестка Контура"], ["gdelt", "Конфликтные события GDELT"], ["market", "Резкое движение рынков"]];
    H.push(tblCap("Таблица 3.2. Точность по группам прогнозов"));
    H.push(tbl2([{ t: "Группа" }, { t: "Проверено окон", cls: "num" }, { t: "Оценка ошибки (Брайер)", cls: "num" }, { t: "Базовый прогноз", cls: "num" }, { t: "Выигрыш BSS", cls: "num" }, { t: "Доля сбывшихся при p ≥ 50 %", cls: "num" }],
      [["Все группы", A]].concat(fams.map(function (f) { return [f[1], BF[f[0]] || {}]; })).map(function (x) {
        var a = x[1] || {};
        return [esc(x[0]), nf(a.n, 0), nf(a.brier, 4), nf(a.brier_clim, 4), isNum(a.bss) ? '<span class="' + (a.bss > 0 ? "tc-green" : "tc-red") + '">' + signed(100 * a.bss, 1) + " %</span>" : "—", isNum(a.hit_p50) ? nf(100 * a.hit_p50, 1) + " % (" + nf(a.n_p50, 0) + ")" : "—"];
      })));
    H.push('<p class="pd-sub-note">' + esc(LV.note || "Сверяются только истекшие окна ранее опубликованных выпусков.") + " В скобках — число прогнозов с вероятностью 50 % и выше.</p>");

    /* ---------- 4 ---------- */
    H.push('<div class="pd-page-break"></div>');
    H.push(secHd("4", "Диагностика, тренды и ограничения", "факторы и свежесть"));
    if (risks.length) {
      H.push('<h3 class="pd-h3">4.1. На чём держатся основные риски</h3>');
      H.push(tblCap("Таблица 4.1. Сигналы и главные признаки рисков"));
      H.push(tbl2([{ t: "Риск / окно" , w: "24%" }, { t: "Сигналы" }, { t: "Главные признаки" }],
        risks.slice(0, 8).map(function (r) {
          var top = ((r.contrib || {}).top || []).slice(0, 3).map(function (x) { return esc(x.f) + (isNum(x.share) ? " (" + nf(100 * x.share, 0) + " % вклада)" : ""); }).join("; ");
          return ["<b>" + esc(r.event) + "</b><div class=\"pd-ev-sum\">" + dm(r.date_from) + "–" + dm(r.date_to) + " · " + (FC_WIN[r.window] || "") + "</div>", esc(plainExplain(r.signals || r.explain || "")), top || "—"];
        }), "pd-tight-tbl"));
    }
    if (low.length) {
      H.push('<h3 class="pd-h3">4.2. Пониженные риски</h3>');
      H.push(fig("Рис. 4.1", "Пониженные риски: вероятность и обычная частота", "вероятность ниже обычной частоты",
        svgGroupBars(low.slice(0, 12).map(function (r) { return { label: r.event + " · " + dm(r.date_from) + "–" + dm(r.date_to), a: r.probability || 0, b: r.baseline || 0, colorA: C_GRN, colorB: C_SLATE, right: nf(r.probability, 0) + " / " + nf(r.baseline, 0) + " %" }; }), { max: 100, labelW: 250, rightW: 80 }),
        "Зелёный — вероятность, серый — обычная частота.", legend([{ color: C_GRN, label: "вероятность" }, { color: C_SLATE, label: "обычная частота" }])));
    }
    H.push('<h3 class="pd-h3">4.3. Ограничения</h3>');
    H.push(ulList([
      "Регионы и темы определяются словарным поиском по заголовку и тезисам материалов.",
      "GDELT (открытая база мировых новостей; коды конфликтных событий 14–20) и рыночные ряды — отдельные строки только на 1–7 суток." ,
      "Строки с устаревшими исходными данными и окна с неподтверждённым навыком не публикуются как риски.",
      "Вероятности — оценка модели, проверенная на истории; не гарантия и не инвестиционная рекомендация."
    ]));
    H.push('<h3 class="pd-h3">4.4. Выводы и рекомендации</h3>');
    var concl = [];
    concl.push("<b>Итог:</b> опубликовано " + risks.length + " " + plural(risks.length, "риск", "риска", "рисков") + (topLift ? "; наибольшее превышение обычной частоты — " + esc(topLift.event) + " (×" + nf(topLift.lift, 2) + ")" : "") + ".");
    if (isNum(A.bss)) concl.push("<b>Точность:</b> выигрыш модели к базовому прогнозу " + signed(100 * A.bss, 1) + " % по " + nf(A.n, 0) + " проверенным окнам.");
    concl.push("<b>Пониженные риски:</b> " + low.length + " " + plural(low.length, "строка", "строки", "строк") + " с вероятностью ниже обычной.");
    concl.push("<b>Рекомендация:</b> готовиться прежде всего к рискам ближайшего окна и рискам с вероятностью 40 % и выше; перепроверять прогноз после каждого нового выпуска.");
    H.push(ulList(concl));

    /* ---------- 5 (t374u + t375u + t376u): Универсальные сценарии развития и зависимости по странам ---------- */
    var SC_EL = document.getElementById("t371u-scenarios-data");
    var SC_DATA = null;
    if (SC_EL && SC_EL.textContent) {
      try { SC_DATA = JSON.parse(SC_EL.textContent); } catch (_e) { SC_DATA = null; }
    }
    if (SC_DATA && SC_DATA.countries && SC_DATA.countries.length) {
      var scCards = SC_DATA.countries;
      var scMeth = SC_DATA.methodology || {};
      var scHist = scMeth.history || {};
      var scGref = scMeth.gdelt_reference || null;
      var scTr = scMeth.translation_stats || {};
      H.push(secHd("5", "Прогноз развития и зависимости по странам (с % вероятности)", scCards.length + " активных стран"));
      H.push('<p class="pd-p">Универсальный модуль отслеживает <b>любую страну мира</b>, в отношении которой за последние ' +
        esc(String(SC_DATA.window_days || 14)) + ' суток зафиксированы угроза, подготовка или факт военной агрессии (удара/атаки). ' +
        'Ранжирование выполняется строго по объективной свежести, разнообразию независимых источников и надёжности прогноза без ручных приоритетов. ' +
        'Все материалы прошли штатный анализ Контура (ОИ, окрас, субъективность) и приведены с русским переводом (русских/переведённых заголовков: ' +
        nf((scTr.already_ru || 0) + (scTr.from_oi || 0) + (scTr.translated_vpo || 0), 0) + '). Историческая база: ' +
        nf(scHist.matched_crisis_items || 0, 0) + ' кризисных материалов по ' + nf(scHist.countries_in_history || 0, 0) + ' странам' +
        (scGref ? '; справка GDELT (' + esc(scGref.period) + '): ' + nf(scGref.episodes_n, 0) + ' всплесков боевых событий (повтор за 7 сут — ' + nf(scGref.repeat_fight_7d_pct, 1) + ' %, за 30 сут — ' + nf(scGref.repeat_fight_30d_pct, 1) + ' %)' : '') + '.</p>');

      // 5.1 Сводная аналитическая таблица по всем активным странам
      H.push('<h3 class="pd-h3">5.1. Сводная таблица активных стран, источников угрозы и вероятностей</h3>');
      H.push(tblCap("Таблица 5.1. Активные страны по объективному рейтингу свежести и достоверности"));
      H.push(tbl2(
        [
          { t: "№", cls: "num" },
          { t: "Страна-цель" },
          { t: "Агрессор / источник угрозы" },
          { t: "Стадия" },
          { t: "ОИ / Окрас / Субъ." },
          { t: "Мат. / ист.", cls: "num" },
          { t: "Ведущий исход 7 сут" },
          { t: "Ведущий исход 30 сут" },
          { t: "Сверка до", cls: "pd-nowrap" }
        ],
        scCards.map(function (c, idx) {
          var h7 = (c.horizons && c.horizons["7d"]) || {};
          var h30 = (c.horizons && c.horizons["30d"]) || {};
          var s7 = (h7.scenarios || []).slice().sort(function (a, b) { return (b.prob_pct || 0) - (a.prob_pct || 0); })[0] || {};
          var s30 = (h30.scenarios || []).slice().sort(function (a, b) { return (b.prob_pct || 0) - (a.prob_pct || 0); })[0] || {};
          var asum = c.analysis_summary || {};
          var toneCls = s7.tone === "escalation" ? "tc-bad" : (s7.tone === "deterrence" ? "tc-ok" : "tc-warn");
          var toneCls30 = s30.tone === "escalation" ? "tc-bad" : (s30.tone === "deterrence" ? "tc-ok" : "tc-warn");
          var oiBadge = "ОИ " + esc(asum.oi_top_code || "—") + " · " + esc(asum.sentiment_dominant || "—") + (asum.subjectivity_avg_pct != null ? " · " + asum.subjectivity_avg_pct + "%" : "");
          return {
            cls: (c.stage_code === "strike" || c.stage_code === "escalation") ? "pd-row-risk-hi" : "",
            cells: [
              idx + 1,
              "<b>" + esc(c.country) + "</b><div class=\"pd-ev-sum\">рейтинг " + nf(c.ranking_score || 0, 1) + "/100</div>",
              esc(c.attacker || "Источник угрозы не назван в публикациях"),
              esc(c.stage || "—"),
              '<span class="pd-ev-sum">' + oiBadge + '</span>',
              nf(c.items_14d || 0, 0) + " / " + nf(c.unique_sources_n || 0, 0),
              '<span class="' + toneCls + '"><b>' + nf(s7.prob_pct || 0, 0) + ' %</b></span> <span class="pd-ev-sum">' + esc((s7.title || "").replace(/^[А-Я]\.\s*/, "")) + '</span>',
              '<span class="' + toneCls30 + '"><b>' + nf(s30.prob_pct || 0, 0) + ' %</b></span> <span class="pd-ev-sum">' + esc((s30.title || "").replace(/^[А-Я]\.\s*/, "")) + '</span>',
              dmy(h7.check_by || "")
            ]
          };
        }),
        "pd-tight-tbl"
      ));

      // Рис. 5.1 SVG-диаграмма сравнения вероятностей сценариев (7 сут и 30 сут) по топ-8 странам
      (function () {
        var topC = scCards.slice(0, 8);
        var W = 680, rowH = 34, labelW = 155, barW = 420, padT = 10, padB = 10;
        var svgH = padT + topC.length * rowH + padB;
        var out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + svgH + '" width="100%" style="max-width:' + W + 'px;display:block">'];
        var toneColor = { escalation: "#dc2626", pressure: "#d97706", deterrence: "#16a34a" };
        topC.forEach(function (c, i) {
          var y = padT + i * rowH;
          out.push('<text x="' + (labelW - 8) + '" y="' + (y + 13) + '" text-anchor="end" font-size="11" font-weight="600" fill="#1e293b">' + esc(c.country) + '</text>');
          out.push('<text x="' + (labelW - 8) + '" y="' + (y + 25) + '" text-anchor="end" font-size="9" fill="#64748b">' + esc((c.attacker || "").slice(0, 22)) + '</text>');
          // 7d bar (top thin) and 30d bar (bottom thin)
          [["7d", y + 3, 10], ["30d", y + 16, 10]].forEach(function (pair) {
            var hk = pair[0], by = pair[1], bh = pair[2];
            var hObj = (c.horizons && c.horizons[hk]) || {};
            var x = labelW;
            (hObj.scenarios || []).forEach(function (sc) {
              var w = Math.max(0, (sc.prob_pct || 0) * barW / 100);
              var col = toneColor[sc.tone] || "#64748b";
              if (w > 0.5) {
                out.push('<rect x="' + x.toFixed(1) + '" y="' + by + '" width="' + w.toFixed(1) + '" height="' + bh + '" fill="' + col + '" />');
                if (w >= 26) {
                  out.push('<text x="' + (x + w / 2).toFixed(1) + '" y="' + (by + 8) + '" text-anchor="middle" font-size="8.5" font-weight="700" fill="#ffffff">' + (sc.prob_pct || 0) + '%</text>');
                }
              }
              x += w;
            });
            out.push('<text x="' + (labelW + barW + 6) + '" y="' + (by + 8) + '" font-size="8.5" fill="#475569">' + (hk === "7d" ? "7 сут" : "30 сут") + '</text>');
          });
        });
        out.push('</svg>');
        H.push(fig("Рис. 5.1", "Распределение вероятностей сценариев на 7 и 30 суток по ключевым странам", "сумма по каждой полосе = 100 %; верхняя полоса — 7 сут, нижняя — 30 сут",
          out.join(""),
          "Цвета по правилу Контура: красный — эскалация / военный ответ / начало удара; янтарный — продолжение ударов / давления без военного ответа; зелёный — дипломатический ответ / сдерживание / деэскалация.",
          legend([{ color: "#dc2626", label: "эскалация / удар" }, { color: "#d97706", label: "продолжение ударов / давления" }, { color: "#16a34a", label: "сдерживание / дипломатия" }])));
      })();

      // 5.2 Подробные аналитические карточки по топ-5 странам (по объективному рейтингу)
      H.push('<h3 class="pd-h3">5.2. Подробный разбор топ-5 стран: цепочки зависимостей, факторы и критерии сверки</h3>');
      scCards.slice(0, 5).forEach(function (c, idx) {
        var asum = c.analysis_summary || {};
        var h7 = (c.horizons && c.horizons["7d"]) || {};
        var h30 = (c.horizons && c.horizons["30d"]) || {};
        H.push('<div class="pd-card" style="margin:0 0 10px;padding:8px 10px;border:1px solid #cbd5e1;page-break-inside:avoid">');
        H.push('<div style="font-weight:700;font-size:12px;margin-bottom:4px">' + (idx + 1) + '. ' + esc(c.country) +
          ' — <span style="color:#b91c1c">' + esc(c.stage) + '</span> · Источник угрозы / агрессор: <b>' + esc(c.attacker || "Источник угрозы не назван в публикациях") + '</b>' +
          ' <span style="color:#64748b;font-weight:400">(рейтинг ' + nf(c.ranking_score || 0, 1) + '/100; ОИ ' + esc(asum.oi_top_code || "—") + ', А–Б/1–2: ' + nf(asum.oi_ab12_pct || 0, 0) + '%; окрас: ' + esc(asum.sentiment_dominant || "—") + '; субъ.: ' + (asum.subjectivity_avg_pct != null ? asum.subjectivity_avg_pct + "%" : "—") + ')</span></div>');
        // Цепочка зависимостей
        var chItems = (c.chain || []).map(function (st) {
          var ev1 = (st.evidence && st.evidence[0]) ? (' — «' + esc(st.evidence[0].title) + '» [' + esc(st.evidence[0].source) + ', ОИ ' + esc(st.evidence[0].oi_code || "—") + ']') : (' — ' + esc(st.summary || ""));
          return '<b>' + esc(st.label) + '</b>' + (st.count ? ' (' + st.count + ')' : '') + ev1;
        });
        H.push('<div class="pd-ev-sum" style="margin:0 0 6px">' + chItems.join(" → ") + '</div>');
        // Таблица сценариев 7 и 30 сут
        var scRows = [];
        (h7.scenarios || []).forEach(function (s7, si) {
          var s30 = (h30.scenarios && h30.scenarios[si]) || {};
          var factors = [];
          if (s7.raises && s7.raises.length) factors.push("↑ " + s7.raises.slice(0, 2).join("; "));
          if (s7.lowers && s7.lowers.length) factors.push("↓ " + s7.lowers.slice(0, 2).join("; "));
          scRows.push([
            "<b>" + esc(s7.title) + "</b>",
            "<b>" + nf(s7.prob_pct, 0) + " %</b> <span class=\"pd-ev-sum\">(база " + nf(s7.baseline_pct, 0) + "%, " + s7.ci_low_pct + "–" + s7.ci_high_pct + "%)</span>",
            "<b>" + nf(s30.prob_pct || 0, 0) + " %</b> <span class=\"pd-ev-sum\">(база " + nf(s30.baseline_pct || 0, 0) + "%, " + (s30.ci_low_pct || 0) + "–" + (s30.ci_high_pct || 0) + "%)</span>",
            '<span class="pd-ev-sum">' + esc(factors.join(" | ") || "—") + '</span>',
            '<span class="pd-ev-sum">' + esc(s7.verify_criterion || "—") + '</span>'
          ]);
        });
        H.push(tbl2(
          [{ t: "Сценарий" }, { t: "7 сут (N=" + (h7.baseline_n || 0) + ")" }, { t: "30 сут (N=" + (h30.baseline_n || 0) + ")" }, { t: "Ключевые факторы" }, { t: "Критерий сверки" }],
          scRows,
          "pd-tight-tbl"
        ));
        H.push('</div>');
      });

      // 5.3 Практические выводы и рекомендации по модулю сценариев
      H.push('<h3 class="pd-h3">5.3. Практические выводы и рекомендации по сценариям</h3>');
      var top1 = scCards[0];
      var highEsc = scCards.filter(function (c) {
        var s7 = ((c.horizons && c.horizons["7d"] && c.horizons["7d"].scenarios) || []);
        return s7.some(function (x) { return (x.tone === "escalation" || x.tone === "pressure") && (x.prob_pct || 0) >= 50; });
      });
      H.push(ulList([
        "<b>Лидер объективного рейтинга:</b> " + esc(top1.country) + " (рейтинг " + nf(top1.ranking_score || 0, 1) + "/100; источник угрозы: " + esc(top1.attacker || "—") + "; стадия: " + esc(top1.stage) + ").",
        "<b>Повышенный риск продолжения ударов или эскалации на 7 сут (≥50 %):</b> " + (highEsc.length ? highEsc.map(function (c) { return esc(c.country); }).join(", ") : "не выявлено") + ".",
        "<b>Контроль достоверности:</b> проверять срабатывание заявленных критериев сверки к датам окончания горизонтов (7 и 30 суток) и сопоставлять с картой напряжённости, новостной картой и Графом связей Контура."
      ]));
    }

    /* ---------- 6 ---------- */
    H.push(secHd("6", "Приложение: опубликованные риски", "по убыванию превышения"));
    H.push('<p class="pd-p">Опубликованные риски' + (fam && fam !== "all" ? " с учётом фильтра (" + esc(filterText) + ")" : "") + " по убыванию превышения обычной частоты, как в разделе. Пояснения приведены понятными формулировками.</p>");
    if (risks.length) {
      H.push(tbl2([{ t: "№", cls: "num" }, { t: "Риск и окно", w: "22%" }, { t: "Пояснение" }, { t: "Вероятность", cls: "num" }, { t: "Превышение", cls: "num" }, { t: "Рекомендуемые действия" }],
        risks.map(function (r, i) {
          var t = fcProbTone(r.probability);
          return { cls: (r.probability || 0) >= 40 ? "pd-row-risk-hi" : "", cells: [i + 1, "<b>" + esc(r.event) + "</b><div class=\"pd-ev-sum\">" + dmy(r.date_from) + " – " + dmy(r.date_to) + " · " + (FC_WIN[r.window] || "") + "</div><div class=\"pd-ev-sum\">" + esc(r.source || "") + "</div>",
            esc(plainExplain(r.explain || "")), '<span class="tc-' + t.tone + '">' + nf(r.probability, 0) + " %</span><div class=\"pd-ev-sum\">обычно " + nf(r.baseline, 0) + " %</div>", "×" + nf(r.lift, 2), esc((r.actions || []).join(" ")) || "—"] };
        }), "pd-ev-tbl pd-tight-tbl"));
    } else H.push('<p class="pd-p"><b>Опубликованных рисков по выбранному фильтру нет.</b></p>');
    if (planned.length) {
      H.push(tblCap("Таблица 5.1. Плановые события календаря"));
      H.push(tbl2([{ t: "Дата" }, { t: "Событие" }, { t: "Пояснение" }], planned.map(function (r) { return [dmy(r.date_from), esc(r.event), esc(r.explain || "")]; })));
    }
    H.push(endNote2("Прогноз на 15 суток", genAt, false));
    return H.join("\n");
  }

  REPORT_BUILDERS.tension_karta = { build: buildTensionReport, title: "Аналитический отчёт: Карта напряжённости" };
  REPORT_BUILDERS.bpla_analitika = { build: buildBplaReport, title: "Аналитический отчёт: Аналитика транзита БПЛА" };
  REPORT_BUILDERS.iid_100 = { build: buildIidReport, title: "Аналитический отчёт: ИИД-100" };
  REPORT_BUILDERS.timeline = { build: buildTimelineReport, title: "Аналитический отчёт: Таймлайн сюжетов" };
  REPORT_BUILDERS.prognoz_15d = { build: buildForecastReport, title: "Аналитический отчёт: Прогноз на 15 суток" };

  REPORT_BUILDERS.vpo_mir = { build: buildVpoReport, title: "Аналитический отчёт: ВПО (мир)" };

  function buildTeitiReport(sec, info) {
    var D = window.TEITI_DATA;
    if (!D || typeof D !== "object" || !D.kpis) return null;
    var M = D.meta || {}, K = D.kpis || {}, EV = D.events || [], MKS = D.markets || [], SCS = D.scenarios || [], OBJS = D.objects_registry || [], GR = D.graph || {nodes:[], edges:[]};
    var genAt = String(M.generated_at || info.asof || "").replace(/Europe\/Minsk/i, "").trim();
    var H = [];
    H.push('<div class="pd-cover">');
    H.push('<div class="pd-kicker">КОНТУР - I-OSINT BY · ЗАКРЫТЫЙ АНАЛИТИЧЕСКИЙ ОТЧЁТ · СНГ, ЕАЭС И СОСЕДИ</div>');
    H.push('<h1 class="pd-title">ТЭиТИ — Топливно-энергетическая и транспортная инфраструктуры</h1>');
    H.push('<p class="pd-sub">Структурированный информационно-аналитический отчёт по открытым источникам, рынкам, сбоям, проектам, объектам и сценариям развития в 25 странах зоны охвата.</p>');
    H.push('<div class="pd-meta-grid">' +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Дата и время среза (Минск, UTC+3)</div><div class="pd-meta-v">' + esc(genAt || "—") + '</div></div>' +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Анализируемый период</div><div class="pd-meta-v">' + esc((M.period_from||"—") + " – " + (M.period_to||"—")) + ' (30 суток)</div></div>' +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Охват</div><div class="pd-meta-v">25 стран (СНГ, ЕАЭС и граничащие по суше) + трансграничные коридоры</div></div>' +
      '<div class="pd-meta-cell"><div class="pd-meta-k">Доступ и границы</div><div class="pd-meta-v">Закрытый раздел (t296u) · мониторинг открытых данных</div></div>' +
      '</div></div>');

    H.push('<h2 class="pd-h2">1. Введение и сводные показатели (30 суток)</h2>');
    H.push('<p class="pd-p">За 30 суток обработано <b>' + esc(K.materials_30d) + '</b> уникальных материалов с русским переводом, объединённых в <b>' + esc(K.events_30d) + '</b> событий (ТЭК — <b>' + esc(K.tek_events_30d) + '</b>, транспорт — <b>' + esc(K.transport_events_30d) + '</b>). Зафиксировано <b>' + esc(K.disruptions_30d) + '</b> сбоев и ограничений, <b>' + esc(K.restored_30d) + '</b> восстановлений, <b>' + esc(K.confirmed_30d) + '</b> подтверждённых событий. Доля негативных материалов: <b>' + esc(K.negative_pct != null ? K.negative_pct + "%" : "нет данных") + '</b>; охват картой (объект/город): <b>' + esc(K.map_coverage_pct != null ? K.map_coverage_pct + "%" : "нет данных") + '</b>.</p>');
    H.push(tblCap("Таблица 1.1. Ключевые показатели ТЭиТИ"));
    H.push(tbl2([{t:"Показатель"},{t:"Значение"},{t:"Методическое определение"}], [
      ["Материалы (30 сут)", String(K.materials_30d), "Уникальные публикации, прошедшие отбор, перевод и фильтрацию без iid_only"],
      ["События (30 сут)", String(K.events_30d), "Кластеризованные уникальные события; изменение к пред. 30 сут: " + (K.delta_events_pct != null ? K.delta_events_pct + "%" : "нет данных")],
      ["ТЭК / Транспорт", K.tek_events_30d + " / " + K.transport_events_30d, "События по отраслям (одно событие может относиться к обеим ветвям)"],
      ["Сбои и ограничения", String(K.disruptions_30d), "Аварии, повреждения, закрытия и ограничения; восстановлено: " + K.restored_30d],
      ["Подтверждённые события", String(K.confirmed_30d), "Официальный источник либо ≥ 2 независимых источников"]
    ]));

    H.push('<h2 class="pd-h2">2. Методология, охват и источники</h2>');
    H.push('<p class="pd-p">Охват включает 10 государств СНГ/ЕАЭС (Армения, Беларусь, Казахстан, Кыргызстан, Россия, Азербайджан, Молдова, Таджикистан, Туркменистан, Узбекистан) и 15 стран, граничащих с ними по суше (Польша, Литва, Латвия, Эстония, Финляндия, Норвегия, Украина, Румыния, Грузия, Турция, Иран, Афганистан, Китай, Монголия, КНДР), плюс трансграничные коридоры и санкции. Привязка к стране ведётся строго по содержанию текста. ' + esc(M.boundaries || "") + '</p>');

    var byC = {}; EV.forEach(function(e){ (e.countries||[]).forEach(function(c){ byC[c] = (byC[c]||0) + 1; }); });
    var cRows = Object.keys(byC).map(function(k){ return {label: k, value: byC[k], color: C_AMB}; }).sort(function(a,b){ return b.value - a.value; }).slice(0, 12);
    if (cRows.length && typeof svgHBars === "function" && typeof fig === "function") {
      H.push(fig("Рис. 1", "События ТЭиТИ по странам зоны охвата (топ-12)", "за 30 суток", svgHBars(cRows, {labelW: 150}), "Привязка к стране выполнена по содержанию материала."));
    }
    H.push('<h2 class="pd-h2">3. Важнейшие события и диагностика сбоев</h2>');
    H.push(tblCap("Таблица 3.1. Топ-15 событий по убыванию важности"));
    H.push(tbl2([{t:"Дата"},{t:"Страны"},{t:"Вид / Оценки"},{t:"Событие и источник"}], EV.slice(0, 15).map(function(e){
      return [esc(e.date_msk), esc((e.countries||[]).join(", ")), esc(e.event_type_name + " · ОИ " + e.oi_code + " · " + e.sentiment), esc(e.title_ru + " (" + e.source + ")")];
    })));

    H.push('<h2 class="pd-h2">4. Рыночные индикаторы и санкционное регулирование</h2>');
    if (MKS.length) {
      H.push(tblCap("Таблица 4.1. Индикаторы энергоносителей и валют"));
      H.push(tbl2([{t:"Индикатор"},{t:"Значение"},{t:"Изм. 30 сут"},{t:"Дата"}], MKS.map(function(m){
        return [esc(m.name), esc(m.value + " " + m.unit), esc((m.chg_short_label||"") + ": " + (m.chg_short_pct!=null?(m.chg_short_pct>0?"+":"")+m.chg_short_pct+"%":"—") + " · " + (m.chg_long_label||"") + ": " + (m.chg_long_pct!=null?(m.chg_long_pct>0?"+":"")+m.chg_long_pct+"%":"—")), esc(m.as_of)];
      })));
    }

    H.push('<h2 class="pd-h2">5. Реестр ключевых объектов и связи</h2>');
    var actObj = OBJS.filter(function(o){ return o.events_30d > 0; }).slice(0, 15);
    if (actObj.length) {
      H.push(tblCap("Таблица 5.1. Активные объекты инфраструктуры за 30 суток"));
      H.push(tbl2([{t:"Объект"},{t:"Страна / Вид"},{t:"Оператор"},{t:"Событий (сбоев)"}], actObj.map(function(o){
        return [esc(o.name), esc(o.country + " · " + o.kind), esc(o.operator), esc(o.events_30d + " (" + o.disruptions_30d + ")")];
      })));
    }
    H.push('<p class="pd-p">Во внутреннем графе связей ТЭиТИ зафиксировано <b>' + esc(GR.nodes.length) + '</b> узлов и <b>' + esc(GR.edges.length) + '</b> подтверждённых связей. ' + esc(GR.isolated_note || "") + '</p>');

    H.push('<h2 class="pd-h2">6. Сценарии развития (7 и 30 суток) и выводы</h2>');
    if (SCS.length) {
      H.push(tblCap("Таблица 6.1. Сценарии по активным странам (ранжирование по свежести и достоверности)"));
      H.push(tbl2([{t:"Страна"},{t:"Подтема / База"},{t:"Горизонт 7 сут"},{t:"Горизонт 30 сут"}], SCS.slice(0, 8).map(function(s){
        var s7 = s.prob_ready ? s.h7.map(function(x){ return x.pct + "% [" + x.ci_lo + "–" + x.ci_hi + "%] " + x.label; }).join("; ") : s.prob_note;
        var s30 = s.prob_ready ? s.h30.map(function(x){ return x.pct + "% [" + x.ci_lo + "–" + x.ci_hi + "%] " + x.label; }).join("; ") : s.prob_note;
        return [esc(s.country + " · " + s.subtheme), esc(s.base_scope), esc(s7), esc(s30)];
      })));
    }
    H.push('<p class="pd-p"><b>Выводы и рекомендации:</b> приоритетного контроля требуют узлы с повторяющимися сбоями и пограничными ограничениями; при планировании перевозок и энергоснабжения учитывать сроки вступления санкционных пакетов ЕС, динамику цен Brent/TTF и резервные маршруты в зоне СНГ/ЕАЭС.</p>');
    H.push(endNote2("ТЭиТИ (ТЭК и транспорт)", genAt, true));
    return H.join("\n");
  }
  REPORT_BUILDERS.teiti = { build: buildTeitiReport, title: "Аналитический отчёт: ТЭиТИ" };



  /* ======================= t367u3: ЭТАП 3 — НОВОСТНАЯ КАРТА, КАРТА РЕЕСТРА, ГРАФ СВЯЗЕЙ, ОИ 5×5, ОБЩИЕ СТРАНИЦЫ ======================= */
  var B3_SRC = "АБВГД", B3_INF = "12345";
  function b3Status(code) { if (!code) return ""; var d = String(code).slice(1, 2), s = String(code).slice(0, 1); if (d === "1") return "новость"; if (d === "2" && "АБВ".indexOf(s) >= 0) return "утверждение"; return "слух"; }
  function b3StatusTone(st) { return st === "новость" ? "green" : st === "утверждение" ? "amber" : st === "слух" ? "red" : "slate"; }
  function b3StatusColor(st) { return st === "новость" ? C_GRN : st === "утверждение" ? C_AMB : C_RED; }
  function b3OiPill(code) { if (!code) return "—"; var st = b3Status(code); return pill(code + " · " + st, b3StatusTone(st)); }
  /* t319u: источники, скрытые на страницах (размытие), в PDF не раскрываются */
  function b3Ext(src, url) { try { return !!(window.CBR_EXT && window.CBR_EXT.isExt && window.CBR_EXT.isExt(src || "", url || "")); } catch (e) { return false; } }
  function b3SrcName(src, url) { return b3Ext(src, url) ? "‹источник скрыт›" : esc(src || hostOf(url) || "—"); }
  function b3Link(title, url, src) {
    if (b3Ext(src, url)) return '<span class="pd-ev-title">' + esc(cleanTitle(title)) + '</span><div class="pd-ev-sum">‹источник скрыт›</div>';
    return linkHtml(title, url, src);
  }
  function b3Day(s) { return String(s || "").slice(0, 10); }
  function b3Shift(day, n) { var d = new Date(day + "T00:00:00Z"); if (isNaN(d)) return ""; d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function b3DaysBetween(a, b) { var x = new Date(a + "T00:00:00Z"), y = new Date(b + "T00:00:00Z"); return Math.round((y - x) / 864e5); }
  function b3Count(arr, fn) { var m = {}; arr.forEach(function (x) { var k = fn(x); if (k == null || k === "") k = "—"; m[k] = (m[k] || 0) + 1; }); return m; }
  function b3Sorted(m, limit) { var a = Object.keys(m).map(function (k) { return { key: k, value: m[k] }; }).sort(function (x, y) { return y.value - x.value || (x.key < y.key ? -1 : 1); }); return limit ? a.slice(0, limit) : a; }
  function b3Short(s, n) { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; }
  function b3SentTone(v) { if (v == null || v === "") return "slate"; v = +v; return v < 0 ? "red" : v > 0 ? "green" : "amber"; }
  function b3SentColor(v) { if (v == null || v === "") return C_SLATE; v = +v; return v <= -2 ? C_RED_D : v < 0 ? C_RED : v > 0 ? C_GRN : C_AMB; }
  var B3_SENT = { "-2": "резко негативный", "-1": "умеренно негативный", "0": "нейтральный", "1": "умеренно позитивный", "2": "резко позитивный" };
  function b3SentLabel(v) { if (v == null || v === "") return "нет данных"; var k = String(v); return (v > 0 ? "+" : v < 0 ? "−" + (-v) : "0") + " " + (B3_SENT[k] || ""); }
  function b3Checked(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function b3SelText(id) { var e = document.getElementById(id); if (!e) return ""; if (e.options && e.selectedIndex >= 0) return String(e.options[e.selectedIndex].textContent || "").trim(); return String(e.value || "").trim(); }
  function b3OiDefs() {
    return [
      ["Код ОИ 5×5", "Буквенно-цифровой код из двух независимых шкал: буква — надёжность источника (А — официальный первоисточник, Б — обычно надёжен, В — иногда надёжен, Г — обычно ненадёжен, Д — оценить нельзя); цифра — достоверность сведений (1 — подтверждено, 2 — вероятно, 3 — возможно, 4 — оценить нельзя, 5 — сомнительно или противоречит подтверждённому)."],
      ["Первоначальная ОИ и ОИ со временем", "Первоначальная ОИ — код на момент первой публикации. ОИ со временем — код после пересмотра, если более поздние материалы подтвердили содержание; если пересмотра не было, поле пустое. Рабочий код записи — ОИ со временем, если он есть, иначе Первоначальная ОИ."],
      ["Статус по коду", "«новость» — сведения 1 (подтверждено); «утверждение» — сведения 2 при источнике А, Б или В; «слух» — сведения 3, 4, 5, а также Г2 и Д2. Официальный источник сам по себе не делает сведения подтверждёнными."],
      ["Окрас (−2…+2)", "Оценка тона упоминания по правилам контура: −2 резко негативный, −1 умеренно негативный, 0 нейтральный, +1 умеренно позитивный, +2 резко позитивный; «нет данных» — окрас не размечен."],
      ["Источники, скрытые на страницах", "Названия и ссылки источников, которые на страницах Контура показываются скрытыми, в отчёте не раскрываются и обозначаются «‹источник скрыт›»; сами материалы учитываются в подсчётах."]
    ];
  }
  function b3OiMatrix(counts, title) {
    var rows = [];
    B3_SRC.split("").forEach(function (s) {
      var cells = ["<b>" + s + "</b>"];
      B3_INF.split("").forEach(function (d) { var c = s + d, n = counts ? (counts[c] || 0) : null; cells.push(counts ? (n ? "<b>" + nf(n, 0) + "</b>" : "0") + '<div class="pd-ev-sum">' + b3Status(c) + "</div>" : b3Status(c)); });
      rows.push(cells);
    });
    return tbl2([{ t: "Источник / сведения" }, { t: "1 — подтверждено", cls: "num" }, { t: "2 — вероятно", cls: "num" }, { t: "3 — возможно", cls: "num" }, { t: "4 — оценить нельзя", cls: "num" }, { t: "5 — сомнительно", cls: "num" }], rows);
  }

  /* ---------- НОВОСТНАЯ КАРТА ---------- */
  function b3NewsStories() {
    var D = window.NEWS_MAP_DATA; if (!D || !D.items || !D.clusters) return null;
    var F = D.fields || [], C = window.NEWS_CONTOUR || null, cx = C && C.items ? C.items : {};
    var items = D.items.map(function (a) {
      var o = {}; F.forEach(function (k, i) { o[k] = a[i]; });
      o.code = o.oi1 || o.oi0 || ""; o.st = b3Status(o.code); o.cx = cx[o.id] || null;
      o.lo = o.ev ? (o.ev.length === 7 ? o.ev + "-01" : o.ev) : b3Day(o.pub);
      o.hi = o.ev ? (o.ev.length === 7 ? o.ev + "-31" : o.ev) : b3Day(o.pub);
      o.day = o.ev ? (o.ev.length === 7 ? o.ev + "-01" : o.ev) : b3Day(o.pub);
      return o;
    });
    var areas = (D.areas && D.areas.features) || [];
    var stories = D.clusters.map(function (c, i) {
      var s = { i: i, items: (c[0] || []).map(function (k) { return items[k]; }).filter(Boolean), places: c[1] || [], current: !!c[3] };
      s.head = s.items[0]; s.lift = s.items.some(function (x) { return x.lift; });
      s.txt = s.items.map(function (x) { return (x.t + " " + x.src).toLowerCase(); }).join(" ");
      return s;
    }).filter(function (s) { return s.head; });
    return { D: D, C: C, items: items, areas: areas, stories: stories };
  }
  function b3NewsFilters(M) {
    var f = { q: elVal("q").toLowerCase(), d1: elVal("d1"), d2: elVal("d2"), topic: elVal("topic"), cat: elVal("cat"), sec: elVal("sec"),
      onlylift: elChk("onlylift"), onlycur: elChk("onlycur"), subj: elVal("subj"), rtype: elVal("rtype"), rmin: parseInt(elVal("rmin") || "1", 10) || 1,
      sph: b3Checked("#sphf input:checked").map(function (i) { return i.getAttribute("data-k"); }),
      sentOff: b3Checked("#sentf .s.off").map(function (i) { return i.getAttribute("data-v"); }),
      risk: b3Checked("#riskf input:checked").map(function (i) { return i.getAttribute("data-k") || txtOf(i.parentNode); }),
      statOff: b3Checked("#stat input").filter(function (i) { return !i.checked; }).map(function (i) { return txtOf(i.parentNode); }),
      codesOff: b3Checked("#mx td.c.off").map(function (i) { return i.getAttribute("data-c"); }),
      place: null, ent: null, entName: "" };
    var pl = document.querySelector("#places li.sel"); if (pl && pl.dataset && pl.dataset.i != null) f.place = +pl.dataset.i;
    var en = document.querySelector('#ents li[style*="background"]'); if (en && en.dataset && en.dataset.i != null) { f.ent = +en.dataset.i; f.entName = txtOf(en); }
    var days = M.items.map(function (x) { return x.lo; }).concat(M.items.map(function (x) { return x.hi; })).filter(Boolean).sort();
    var d1e = document.getElementById("d1"), d2e = document.getElementById("d2");
    f.minD = (d1e && d1e.min) || days[0] || ""; f.maxD = (d2e && d2e.max) || days[days.length - 1] || "";
    if (!f.d1) f.d1 = f.minD; if (!f.d2) f.d2 = f.maxD;
    return f;
  }
  function b3NewsVisible(s, f, M) {
    var x = s.head;
    if (!(x.hi >= f.d1 && x.lo <= f.d2)) return false;
    if (f.statOff.indexOf(x.st) >= 0) return false;
    if (f.codesOff.indexOf(x.code) >= 0) return false;
    if (f.topic && x.topic !== f.topic) return false;
    if (f.cat && x.cat !== f.cat) return false;
    if (f.sec && x.sec !== f.sec) return false;
    if (f.onlylift && !s.lift) return false;
    if (f.onlycur && !s.current) return false;
    if (f.q.length > 1 && s.txt.indexOf(f.q) < 0) return false;
    var c = x.cx;
    var active = f.sph.length || f.ent != null || f.rtype || f.rmin > 1 || f.sentOff.length || f.subj || f.risk.length;
    if (!active) return true;
    var C = M.C;
    if (f.ent != null && C && C.entities && C.entities[f.ent]) {
      var eid = C.entities[f.ent][0];
      if (!s.items.some(function (it) { return it.cx && (it.cx[5] || []).indexOf(eid) >= 0; })) return false;
    }
    if (f.rtype || f.rmin > 1) {
      if (!C || !C.relations) return false;
      var urls = {}; s.items.forEach(function (it) { urls[it.url] = 1; });
      var ok = C.relations.some(function (r) { return (!f.rtype || r[2] === f.rtype) && (r[3] || 0) >= f.rmin && (r[6] || []).some(function (e) { return urls[e[0]]; }); });
      if (!ok) return false;
    }
    if (f.sph.length) { if (!c || !(c[0] || []).some(function (p) { return f.sph.indexOf(p[0]) >= 0 || f.sph.indexOf(p[0] + "|" + p[1]) >= 0; })) return false; }
    if (f.sentOff.length) { var v = c ? c[2] : null; var key = v == null ? "nd" : String(v); if (f.sentOff.indexOf(key) >= 0) return false; }
    if (f.subj) { var sv = c ? c[3] : null; if (sv == null) return false; if (f.subj === "lt0.5") { if (!(sv < 0.5)) return false; } else if (!(sv >= parseFloat(f.subj.slice(2)))) return false; }
    if (f.risk.length) { if (!c || !(c[4] || []).some(function (r) { return f.risk.indexOf(r) >= 0; })) return false; }
    return true;
  }
  function b3NewsFilterText(f, M) {
    var t = [];
    if (f.d1 !== f.minD || f.d2 !== f.maxD) t.push("период " + dmy(f.d1) + " — " + dmy(f.d2));
    if (f.q.length > 1) t.push("поиск «" + f.q + "»");
    if (f.topic) t.push("тема: " + f.topic); if (f.cat) t.push("категория: " + f.cat); if (f.sec) t.push("раздел: " + f.sec);
    if (f.sph.length) t.push("сферы: " + f.sph.map(function (s) { return s.replace("|", " · "); }).join(", "));
    if (f.statOff.length) t.push("скрыты статусы: " + f.statOff.join(", "));
    if (f.codesOff.length) t.push("скрыты коды ОИ: " + f.codesOff.join(", "));
    if (f.sentOff.length) t.push("скрыт окрас: " + f.sentOff.map(function (v) { return v === "nd" ? "нет данных" : v; }).join(", "));
    if (f.subj) t.push("субъективность: " + b3SelText("subj"));
    if (f.risk.length) t.push("маркеры рисков: " + f.risk.join(", "));
    if (f.rtype) t.push("тип связи: " + b3SelText("rtype"));
    if (f.rmin > 1) t.push("доказательств связи: " + f.rmin + " и более");
    if (f.ent != null) t.push("сущность: " + f.entName);
    if (f.onlylift) t.push("только сюжеты с поднятыми записями до 2026 г.");
    if (f.onlycur) t.push("только актуальные записи");
    if (f.place != null && M.areas[f.place]) t.push("выбрано место: " + M.areas[f.place].properties.name);
    return t.length ? t.join("; ") : "фильтры не заданы (все сведения карты за весь период)";
  }
  function buildNewsMapReport(sec, info) {
    var M = b3NewsStories(); if (!M) return null;
    var D = M.D, areas = M.areas;
    var f = b3NewsFilters(M);
    var periodChanged = f.d1 !== f.minD || f.d2 !== f.maxD;
    var vis = M.stories.filter(function (s) { return b3NewsVisible(s, f, M); });
    if (f.place != null) vis = vis.filter(function (s) { return s.places.indexOf(f.place) >= 0; });
    var filterText = b3NewsFilterText(f, M);
    var genAt = dtm(D.as_of || info.asof || "");
    var asOf = dmy(D.as_of || info.ymd);
    var nItems = sum(vis.map(function (s) { return s.items.length; }));
    var bySt = b3Count(vis, function (s) { return s.head.st; });
    var heads = vis.map(function (s) { return s.head; });
    var byCode = b3Count(heads, function (x) { return x.code; });
    var revised = heads.filter(function (x) { return !!x.oi1; }).length;
    /* места */
    var perPlace = {};
    vis.forEach(function (s) { s.places.forEach(function (p) { (perPlace[p] = perPlace[p] || []).push(s); }); });
    var placeRows = Object.keys(perPlace).map(function (p) {
      var ss = perPlace[p], a = areas[p] || { properties: {} };
      var st = b3Count(ss, function (s) { return s.head.st; });
      var neg = ss.filter(function (s) { var c = s.head.cx; return c && c[2] != null && c[2] < 0; }).length;
      return { i: +p, name: a.properties.name || ("место " + p), prec: a.properties.precision || "", n: ss.length, news: st["новость"] || 0, claim: st["утверждение"] || 0, rumor: st["слух"] || 0, neg: neg, items: sum(ss.map(function (s) { return s.items.length; })) };
    }).sort(function (a, b) { return b.n - a.n; });
    var PREC = { country: "страна", region: "регион", city: "город", sea: "акватория" };
    var byPrec = b3Count(placeRows, function (r) { return PREC[r.prec] || r.prec; });
    /* динамика по суткам публикации головной записи */
    var lastDay = b3Day(D.as_of) || info.ymd;
    var dayCnt = b3Count(vis, function (s) { return b3Day(s.head.pub); });
    var series = [];
    for (var k = 29; k >= 0; k--) { var dd = b3Shift(lastDay, -k); series.push({ label: dm(dd), value: dayCnt[dd] || 0, day: dd }); }
    var last7 = sum(series.slice(23).map(function (s) { return s.value; })), prev7 = sum(series.slice(16, 23).map(function (s) { return s.value; }));
    var chg7 = prev7 ? 100 * (last7 - prev7) / prev7 : null;
    var peak = series.slice().sort(function (a, b) { return b.value - a.value; })[0];
    /* сферы, разделы, окрас */
    var sphCnt = {};
    vis.forEach(function (s) { var c = s.head.cx; ((c && c[0]) || []).forEach(function (p) { sphCnt[p[0]] = (sphCnt[p[0]] || 0) + 1; }); });
    var sphRows = b3Sorted(sphCnt, 10);
    var secCnt = b3Count(vis, function (s) { return s.head.sec || "не указан"; });
    var sentCnt = b3Count(vis, function (s) { var c = s.head.cx; return c && c[2] != null ? String(c[2]) : "nd"; });
    var negN = (sentCnt["-2"] || 0) + (sentCnt["-1"] || 0), posN = (sentCnt["1"] || 0) + (sentCnt["2"] || 0);
    var srcCnt = b3Count(vis, function (s) { return b3Ext(s.head.src, s.head.url) ? "‹источник скрыт›" : s.head.src; });
    var srcRows = b3Sorted(srcCnt, 10);
    var rumorShare = vis.length ? (bySt["слух"] || 0) / vis.length : 0;
    /* важность: достоверность сведений (1 выше 5), затем надёжность источника (А выше Д), затем свежесть */
    function impKey(s) { var c = s.head.code || "Д5"; return [B3_INF.indexOf(c.slice(1, 2)), B3_SRC.indexOf(c.slice(0, 1)), s.head.pub || ""]; }
    var ranked = vis.slice().sort(function (a, b) {
      var x = impKey(a), y = impKey(b);
      if (x[0] !== y[0]) return x[0] - y[0];
      if (x[1] !== y[1]) return x[1] - y[1];
      return x[2] < y[2] ? 1 : x[2] > y[2] ? -1 : 0;
    });
    var topPlace = placeRows[0] || null;
    var top3share = vis.length ? sum(placeRows.slice(0, 3).map(function (r) { return r.n; })) : 0;
    var multi = vis.filter(function (s) { return s.places.length >= 3; }).length;

    var H = [];
    H.push(coverBlock({
      short: "Новостная карта", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Проход ОИ 5×5", asOf2: dtm(D.oi_as_of),
      badge: "Открытый раздел · открытый срез Контура",
      title: "Аналитический отчёт: Новостная карта — сведения по местам",
      sub: "Распределение новостных сведений по местам (страны, регионы, города, акватории), их достоверность по коду ОИ 5×5, окрас и динамика. Период данных: с " + dmy(D.from) + " по " + asOf + ".",
      period: periodChanged ? "с " + dmy(f.d1) + " по " + dmy(f.d2) : "весь период карты: публикации с " + dmy(D.from) + " по " + dmy(D.as_of) + (f.minD < String(D.from) ? "; ранние записи, поднятые из базы, датированы с " + dmy(f.minD) : ""), filters: filterText,
      toc: [["1", "Управленческое резюме", "ключевые цифры и выводы"], ["2", "Методология и охват", "определения показателей"], ["3", "Основная часть", "места, динамика, достоверность"], ["4", "Диагностика и рекомендации", "концентрации, тренды, аномалии"], ["5", "Приложение", "важнейшие сведения"]]
    }));
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("Сведений в выборке", nf(vis.length, 0), "материалов в них: " + nf(nItems, 0) + " · всего сведений на карте: " + nf(M.stories.length, 0), "slate") +
      kpiCell("Мест со сведениями", nf(placeRows.length, 0), "из " + areas.length + " областей карты", "slate") +
      kpiCell("Подтверждённые сведения (новости)", pct(bySt["новость"] || 0, vis.length), nf(bySt["новость"] || 0, 0) + " сведений со сведениями «1»", "green") +
      kpiCell("Слухи и недостоверное", pct(bySt["слух"] || 0, vis.length), nf(bySt["слух"] || 0, 0) + " сведений · утверждений: " + nf(bySt["утверждение"] || 0, 0), rumorShare >= 0.5 ? "red" : "amber") +
      "</div>");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Место с наибольшим числом сведений", topPlace ? esc(topPlace.name) : "—", topPlace ? nf(topPlace.n, 0) + " сведений · " + pct(topPlace.n, vis.length) + " выборки" : "", "amber") +
      kpiCell("Сведения за последние 7 суток", nf(last7, 0), "предыдущие 7 суток: " + nf(prev7, 0) + (chg7 != null ? " · изменение " + signed(chg7, 0) + " %" : ""), chg7 != null && chg7 > 25 ? "red" : chg7 != null && chg7 < -25 ? "green" : "slate") +
      kpiCell("Негативный окрас", pct(negN, vis.length), "негативных: " + nf(negN, 0) + " · позитивных: " + nf(posN, 0), negN > posN ? "red" : "slate") +
      "</div>");
    var what = [], why = [], act = [];
    what.push("На Новостной карте в выборке <b>" + nf(vis.length, 0) + "</b> " + plural(vis.length, "сведение", "сведения", "сведений") + " (" + nf(nItems, 0) + " " + plural(nItems, "материал", "материала", "материалов") + "), привязанных к <b>" + placeRows.length + "</b> местам." + (filterText.indexOf("не заданы") < 0 ? " Учтены фильтры страницы: " + esc(filterText) + "." : ""));
    what.push("По статусу кода ОИ 5×5: новости (подтверждено) — " + nf(bySt["новость"] || 0, 0) + " (" + pct(bySt["новость"] || 0, vis.length) + "), утверждения — " + nf(bySt["утверждение"] || 0, 0) + " (" + pct(bySt["утверждение"] || 0, vis.length) + "), слухи — " + nf(bySt["слух"] || 0, 0) + " (" + pct(bySt["слух"] || 0, vis.length) + "). Пересмотр кода со временем был у " + nf(revised, 0) + " сведений.");
    if (topPlace) what.push("Больше всего сведений относится к месту «<b>" + esc(topPlace.name) + "</b>» — " + nf(topPlace.n, 0) + ". Три первых места вместе дают " + nf(top3share, 0) + " привязок.");
    if (placeRows.length) why.push("Концентрация по местам: " + placeRows.slice(0, 5).map(function (r) { return esc(r.name) + " — " + nf(r.n, 0); }).join(", ") + ". Одно сведение может относиться к нескольким местам, поэтому сумма по местам больше числа сведений.");
    if (sphRows.length) why.push("Основные сферы сведений: " + sphRows.slice(0, 4).map(function (r) { return "«" + esc(r.key) + "» — " + nf(r.value, 0); }).join(", ") + ".");
    why.push("За последние 7 суток опубликовано " + nf(last7, 0) + " сведений выборки, за предыдущие 7 суток — " + nf(prev7, 0) + (chg7 != null ? " (изменение " + signed(chg7, 0) + " %)" : "") + "." + (peak && peak.value ? " Пик за 30 суток — " + dmy(peak.day) + " (" + nf(peak.value, 0) + ")." : ""));
    var rumorPlaces = placeRows.filter(function (r) { return r.n >= 20; }).sort(function (a, b) { return b.rumor / b.n - a.rumor / a.n; }).slice(0, 3);
    if (rumorPlaces.length) act.push("Проверять в первую очередь места с высокой долей слухов (от 20 сведений): " + rumorPlaces.map(function (r) { return esc(r.name) + " — " + pct(r.rumor, r.n); }).join(", ") + ".");
    if (topPlace) act.push("Держать под наблюдением «" + esc(topPlace.name) + "» и другие места из верхней части таблицы 3.1; решения опирать на сведения со статусом «новость» (подтверждено).");
    act.push("Сравнивать срезы по долям статусов и динамике за 7 суток, а не только по общему числу сведений: число зависит от активности источников.");
    H.push(execStack(what, why, act));

    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push(tblCap("Таблица 2.1. Охват данных среза"));
    H.push(tbl2([{ t: "Показатель охвата" }, { t: "Значение", cls: "num" }, { t: "Пояснение" }], [
      ["Материалов на Новостной карте", nf(M.items.length, 0), "записи карты с датой публикации с " + dmy(D.from)],
      ["Сведений (сюжетов) на карте", nf(M.stories.length, 0), "сюжет — группа материалов об одном факте; сведение на карте — один сюжет"],
      ["Сведений в выборке отчёта", nf(vis.length, 0), "после применения фильтров страницы"],
      ["Областей (мест) на карте", nf(areas.length, 0), "страны, регионы, города и акватории словаря мест"],
      ["Проход ОИ 5×5", esc(dtm(D.oi_as_of)), "время расчёта кодов достоверности"]
    ]));
    H.push(tblCap("Таблица 2.2. Определения показателей"));
    H.push(defsTable([
      ["Сведение (сюжет)", "Группа материалов об одном и том же факте. Головная запись сюжета — первая запись списка; её код, статус, дата и окрас используются в подсчётах отчёта."],
      ["Место", "Область словаря мест: страна, регион, город или акватория. Место рисуется областью целиком: в новости названо место, а не адрес события. Сведение учитывается у каждого места, к которому оно привязано."],
      ["Дата сведения", "Дата события, если она названа в тексте; иначе дата публикации. По ней работает фильтр периода."],
      ["Доля", "Число сведений с признаком / число сведений в выборке × 100 %."],
      ["Изменение за 7 суток", "(сведения, опубликованные за последние 7 суток − сведения за предыдущие 7 суток) / сведения за предыдущие 7 суток × 100 %."]
    ].concat(b3OiDefs())));

    H.push(secHd("3", "Основная часть: места, динамика и достоверность", "диаграммы и таблицы"));
    var figN = 0;
    if (placeRows.length) {
      figN++;
      H.push('<h3 class="pd-h3">3.1. Места с наибольшим числом сведений</h3>');
      H.push(fig("Рис. " + figN, "Места по числу сведений", "до 15 мест; цвет — преобладающий статус сведений места", svgHBars(placeRows.slice(0, 15).map(function (r) {
        var dom = r.rumor >= r.news && r.rumor >= r.claim ? "слух" : r.news >= r.claim ? "новость" : "утверждение";
        return { label: b3Short(r.name, 34), value: r.n, color: b3StatusColor(dom), right: nf(r.n, 0) + " · " + pct(r.n, vis.length) };
      }), { labelW: 180 }), "Цвет столбца: зелёный — среди сведений места больше всего подтверждённых новостей; янтарный — больше всего утверждений; красный — больше всего слухов.",
        legend([{ color: C_GRN, label: "преобладают новости" }, { color: C_AMB, label: "преобладают утверждения" }, { color: C_RED, label: "преобладают слухи" }])));
      H.push(tblCap("Таблица 3.1. Места по числу сведений (до 20)" ));
      H.push(tbl2([{ t: "№", cls: "num" }, { t: "Место" }, { t: "Тип места" }, { t: "Сведений", cls: "num" }, { t: "Доля", cls: "num" }, { t: "Новости", cls: "num" }, { t: "Утверждения", cls: "num" }, { t: "Слухи", cls: "num" }, { t: "Негативный окрас", cls: "num" }],
        placeRows.slice(0, 20).map(function (r, i) { return [i + 1, "<b>" + esc(r.name) + "</b>", esc(PREC[r.prec] || r.prec || "—"), nf(r.n, 0), pct(r.n, vis.length), nf(r.news, 0), nf(r.claim, 0), nf(r.rumor, 0), nf(r.neg, 0) + " (" + pct(r.neg, r.n) + ")"]; })));
      H.push('<p class="pd-p">По типам мест: ' + Object.keys(byPrec).map(function (k) { return esc(k) + " — " + byPrec[k]; }).join(", ") + ". Сведений, привязанных к трём и более местам: " + nf(multi, 0) + ".</p>");
    }
    figN++;
    H.push('<h3 class="pd-h3">3.2. Динамика публикаций за 30 суток</h3>');
    H.push(fig("Рис. " + figN, "Сведения выборки по дате публикации головной записи", "последние 30 суток до " + dmy(lastDay), svgCols(series.map(function (s, i) { return { label: s.label, value: s.value, color: i >= 23 ? C_AMB_D : "#fcd34d" }; }), { h: 180 }),
      "Янтарным выделены последние 7 суток, светло-янтарным — предыдущие дни. Последние сутки могут быть неполными."));
    figN++;
    H.push('<h3 class="pd-h3">3.3. Достоверность сведений (ОИ 5×5)</h3>');
    H.push(fig("Рис. " + figN, "Статусы сведений выборки", "по рабочему коду ОИ 5×5 головной записи", svgShare([
      { value: bySt["новость"] || 0, color: C_GRN }, { value: bySt["утверждение"] || 0, color: C_AMB }, { value: bySt["слух"] || 0, color: C_RED }], {}),
      "Доля сведений каждого статуса.", legend([{ color: C_GRN, label: "новость (подтверждено): " + nf(bySt["новость"] || 0, 0) }, { color: C_AMB, label: "утверждение: " + nf(bySt["утверждение"] || 0, 0) }, { color: C_RED, label: "слух: " + nf(bySt["слух"] || 0, 0) }])));
    H.push(tblCap("Таблица 3.2. Матрица ОИ 5×5: число сведений выборки по коду"));
    H.push(b3OiMatrix(byCode));
    figN++;
    H.push('<h3 class="pd-h3">3.4. Сферы, разделы и окрас</h3>');
    if (sphRows.length) H.push(fig("Рис. " + figN, "Сферы сведений", "сведение может относиться к нескольким сферам", svgHBars(sphRows.map(function (r) { return { label: b3Short(r.key, 34), value: r.value, color: C_AMB }; }), { labelW: 190 }), "Число сведений выборки, отнесённых к сфере."));
    var sentRows = ["-2", "-1", "0", "1", "2", "nd"].map(function (k) { return { label: k === "nd" ? "нет данных" : b3SentLabel(+k), value: sentCnt[k] || 0, color: k === "nd" ? C_SLATE : b3SentColor(+k) }; });
    H.push(tblCap("Таблица 3.3. Окрас сведений выборки"));
    H.push(tbl2([{ t: "Окрас" }, { t: "Сведений", cls: "num" }, { t: "Доля", cls: "num" }], sentRows.map(function (r) { return [esc(r.label), nf(r.value, 0), pct(r.value, vis.length)]; })));
    H.push(tblCap("Таблица 3.4. Разделы классификации"));
    H.push(tbl2([{ t: "Раздел" }, { t: "Сведений", cls: "num" }, { t: "Доля", cls: "num" }], b3Sorted(secCnt).map(function (r) { return [esc(r.key), nf(r.value, 0), pct(r.value, vis.length)]; })));

    H.push(secHd("4", "Диагностика причин, трендов и аномалий", "концентрации и изменения"));
    var diag = [];
    if (topPlace) diag.push("<b>Концентрация.</b> На «" + esc(topPlace.name) + "» приходится " + pct(topPlace.n, vis.length) + " сведений выборки" + (placeRows.length > 2 ? "; три первых места — " + placeRows.slice(0, 3).map(function (r) { return esc(r.name); }).join(", ") : "") + ". Такая концентрация отражает и интенсивность событий, и состав отслеживаемых источников.");
    if (chg7 != null) diag.push("<b>Тренд.</b> Поток сведений за последние 7 суток " + (chg7 > 10 ? "вырос" : chg7 < -10 ? "снизился" : "остался примерно на прежнем уровне") + " относительно предыдущих 7 суток (" + signed(chg7, 0) + " %)." + (peak && peak.value ? " Наибольшее число публикаций за 30 суток — " + dmy(peak.day) + "." : ""));
    diag.push("<b>Достоверность.</b> " + (rumorShare >= 0.5 ? "Более половины сведений выборки имеют статус «слух» — выводы по ним требуют независимого подтверждения." : "Доля слухов — " + pct(bySt["слух"] || 0, vis.length) + "; подтверждённые сведения составляют " + pct(bySt["новость"] || 0, vis.length) + "."));
    var negPlaces = placeRows.filter(function (r) { return r.n >= 20; }).sort(function (a, b) { return b.neg / b.n - a.neg / a.n; }).slice(0, 3);
    if (negPlaces.length) diag.push("<b>Окрас.</b> Наибольшая доля негативного окраса среди мест от 20 сведений: " + negPlaces.map(function (r) { return esc(r.name) + " — " + pct(r.neg, r.n); }).join(", ") + ".");
    var avgDay = avg(series.slice(0, 29).map(function (s) { return s.value; }));
    var anom = series.filter(function (s) { return avgDay && s.value >= 2 * avgDay && s.value >= 5; });
    diag.push("<b>Аномалии.</b> " + (anom.length ? "Дни с числом сведений не менее чем вдвое выше среднего за 30 суток (" + nf(avgDay, 1) + "): " + anom.map(function (s) { return dmy(s.day) + " (" + s.value + ")"; }).join(", ") + "." : "Дней с числом сведений вдвое выше среднего за 30 суток не выявлено."));
    H.push(ulList(diag));
    H.push('<h3 class="pd-h3">4.1. Выводы, прогноз и рекомендации</h3>');
    var concl = [];
    concl.push("<b>Вывод.</b> Информационный фон выборки сосредоточен на " + (topPlace ? "месте «" + esc(topPlace.name) + "»" : "нескольких местах") + "; подтверждённая часть составляет " + pct(bySt["новость"] || 0, vis.length) + ".");
    concl.push("<b>Прогноз.</b> " + (chg7 != null && chg7 > 25 ? "При сохранении роста потока в ближайшие дни вероятно дальнейшее увеличение числа сведений по ведущим местам." : chg7 != null && chg7 < -25 ? "При сохранении снижения поток сведений в ближайшие дни, вероятно, останется ниже уровня предыдущей недели." : "При отсутствии новых крупных событий поток сведений в ближайшие дни, вероятно, останется около текущего уровня.") + " Это оценка тенденции по открытым данным, а не расчёт вероятности события.");
    concl.push("<b>Рекомендации.</b> Для решений использовать прежде всего подтверждённые сведения; по местам с высокой долей слухов запрашивать независимое подтверждение; отслеживать места с ростом негативного окраса.");
    H.push(ulList(concl));

    H.push(tblCap("Таблица 4.1. Источники головных записей сведений выборки (до 10)"));
    H.push(tbl2([{ t: "Источник" }, { t: "Сведений", cls: "num" }, { t: "Доля", cls: "num" }], srcRows.map(function (r) { return [esc(r.key), nf(r.value, 0), pct(r.value, vis.length)]; })));

    H.push(secHd("5", "Приложение: важнейшие сведения", "по убыванию важности"));
    H.push('<p class="pd-p">Порядок важности: сначала достоверность сведений (1 → 5), затем надёжность источника (А → Д), затем свежесть (новее выше). Приведены до 36 сведений' + (filterText.indexOf("не заданы") < 0 ? " с учётом фильтров" : "") + ".</p>");
    if (ranked.length) H.push(tbl2([{ t: "№", cls: "num" }, { t: "Дата", cls: "pd-nowrap" }, { t: "ОИ 5×5" }, { t: "Сведение и источник" }, { t: "Места" }, { t: "Матер.", cls: "num" }],
      ranked.slice(0, 36).map(function (s, i) {
        var x = s.head;
        return [i + 1, dmy(x.day), b3OiPill(x.code), b3Link(x.tf && x.t ? x.t : x.t, x.url, x.src) + (s.items.length > 1 ? '<div class="pd-ev-sum">материалов в сюжете: ' + s.items.length + "</div>" : ""),
          esc(s.places.map(function (p) { return areas[p] ? areas[p].properties.name : ""; }).filter(Boolean).join("; ")), nf(s.items.length, 0)];
      }), "pd-ev-tbl"));
    else H.push('<p class="pd-p"><b>По выбранным фильтрам сведений не найдено.</b></p>');
    H.push(endNote2("Новостная карта", genAt, false));
    return H.join("\n");
  }

  /* ---------- КАРТА РЕЕСТРА (закрытый раздел: данные доступны только после открытия ключом) ---------- */
  var B3_KIND = { agency: "агентство / ведомство", company: "компания", research: "исследовательская организация", program: "программа", external: "внешний узел", person: "персона", "darpa-program": "программа DARPA", vessel: "судно" };
  function b3Kind(k) { return B3_KIND[k] || k || "—"; }
  function b3MapFilters() {
    var p = elVal("fper"), d1 = elVal("fd1"), d2 = elVal("fd2");
    function dshift(d) { var t = new Date(Date.now() + 3 * 3600e3 - d * 864e5); return t.toISOString().slice(0, 10); }
    if (p.charAt(0) === "d") d1 = d1 || dshift(+p.slice(1));
    if (p.charAt(0) === "y") { d1 = d1 || p.slice(1) + "-01-01"; d2 = d2 || p.slice(1) + "-12-31"; }
    return { sp: elVal("fsph"), d1: d1, d2: d2, sq: elVal("fsq").toLowerCase(), rel: elVal("frel"), imp: elVal("fimp"), okr: elVal("fokr"), typ: elVal("ftyp"), how: elVal("fhow"),
      block: elVal("fblock"), country: elVal("fcountry"), nodes: elVal("fsrc"), q: elVal("q"), per: p, eu: elChk("eu-sanc-on") };
  }
  function b3MapPass(f, it, how) {
    var code = it[6] || it[5] || "";
    if (f.sp && !(it[7] || []).some(function (s) { return s[0] === f.sp; })) return false;
    if (f.d1 && it[0] < f.d1) return false;
    if (f.d2 && it[0] > f.d2) return false;
    if (f.sq && !((it[1] || "").toLowerCase().indexOf(f.sq) >= 0 || (it[2] || "").toLowerCase().indexOf(f.sq) >= 0)) return false;
    if (f.rel && f.rel.indexOf(code.slice(1, 2)) < 0) return false;
    if (f.imp && f.imp.indexOf(code.slice(0, 1)) < 0) return false;
    if (f.okr) { var v = it[8]; if (f.okr === "none") { if (v != null) return false; } else if (f.okr === "neg") { if (!(v < 0)) return false; } else if (f.okr === "pos") { if (!(v > 0)) return false; } else if (String(v) !== f.okr) return false; }
    if (f.typ && b3Status(code) !== f.typ) return false;
    if (f.how && how !== f.how) return false;
    return true;
  }
  function b3MapFilterText(f) {
    var t = [];
    if (f.d1 || f.d2) t.push("период " + (f.d1 ? "с " + dmy(f.d1) : "") + (f.d2 ? " по " + dmy(f.d2) : ""));
    if (f.sp) t.push("сфера: " + b3SelText("fsph"));
    if (f.sq) t.push("поиск по источнику/ссылке «" + f.sq + "»");
    if (f.rel) t.push("достоверность: " + b3SelText("frel"));
    if (f.imp) t.push("значимость: " + b3SelText("fimp"));
    if (f.okr) t.push("окрас: " + b3SelText("fokr"));
    if (f.typ) t.push("тип: " + b3SelText("ftyp"));
    if (f.how) t.push("основание связи: " + b3SelText("fhow"));
    if (f.country) t.push("страна: " + b3SelText("fcountry"));
    if (f.block) t.push("регион / блок: " + b3SelText("fblock"));
    if (f.nodes) t.push("узлы: " + b3SelText("fsrc"));
    if (f.q) t.push("поиск узла «" + f.q + "»");
    if (f.eu) t.push("показан слой санкций ЕС");
    return t.length ? t.join("; ") : "фильтры не заданы (все узлы и сведения карты)";
  }
  function buildRegistryMapReport(sec, info) {
    var M = window.MAP_DATA, C = window.REG_CONTOUR;
    if (!C || !C.nodes || !C.items) return null;
    var f = b3MapFilters();
    var filterText = b3MapFilterText(f);
    var itemActive = !!(f.sp || f.d1 || f.d2 || f.sq || f.rel || f.imp || f.okr || f.typ || f.how);
    var nodes = C.nodes, ids = Object.keys(nodes);
    function nodeIt(n) {
      if (!n.mg || !n.mg.length) return n.it || [];
      var seen = {}; (n.it || []).forEach(function (x) { seen[x[0]] = 1; });
      var out = (n.it || []).slice();
      n.mg.forEach(function (m) { var d = nodes[m[0]]; if (d) (d.it || []).forEach(function (x) { if (!seen[x[0]]) { seen[x[0]] = 1; out.push(x); } }); });
      return out;
    }
    var rows = ids.map(function (id) {
      var n = nodes[id];
      var its = nodeIt(n).map(function (x) { return { h: x[0], how: x[1], it: C.items[x[0]] }; }).filter(function (x) { return x.it && (!itemActive || b3MapPass(f, x.it, x.how)); });
      return { id: id, n: n, its: its, cnt: its.length };
    });
    var shown = rows.filter(function (r) {
      var n = r.n;
      if (f.nodes === "реестр" && n.src !== "реестр") return false;
      if (f.nodes === "контур" && n.src === "реестр") return false;
      if (f.nodes === "nopt" && n.loc !== false) return false;
      if (f.country && String(n.country || "").toLowerCase().indexOf(String(b3SelText("fcountry")).toLowerCase().replace(/^страна:\s*/, "")) < 0) return false;
      if (f.q && String(n.name || "").toLowerCase().indexOf(f.q.toLowerCase()) < 0) return false;
      if (itemActive && !r.cnt) return false;
      return true;
    });
    var reg = M && M.nodes ? M.nodes : [];
    var located = reg.filter(function (n) { return n.lat != null && n.lon != null; });
    var live = C.live || {};
    var genAt = String(info.asof || "").replace(/Europe\/Minsk/i, "").trim();
    var asOf = dmy(info.ymd);
    var bySrc = b3Count(shown, function (r) { return r.n.src === "реестр" ? "реестр" : "контур (нет в реестре)"; });
    var byKind = b3Count(shown, function (r) { return b3Kind(r.n.kind); });
    var byCountry = b3Count(shown, function (r) { return r.n.country || "страна не указана"; });
    var countryRows = b3Sorted(byCountry, 15);
    var topNodes = shown.slice().sort(function (a, b) { return b.cnt - a.cnt; });
    /* сведения выборки — уникальные материалы, связанные с показанными узлами */
    var seenIt = {}, its = [];
    shown.forEach(function (r) { r.its.forEach(function (x) { if (!seenIt[x.h]) { seenIt[x.h] = 1; its.push(x.it); } }); });
    var bySt = b3Count(its, function (it) { return b3Status(it[6] || it[5]); });
    var byCode = b3Count(its, function (it) { return it[6] || it[5]; });
    var sentCnt = b3Count(its, function (it) { return it[8] == null ? "nd" : String(it[8]); });
    var negN = (sentCnt["-2"] || 0) + (sentCnt["-1"] || 0), posN = (sentCnt["1"] || 0) + (sentCnt["2"] || 0);
    var sphCnt = {}; its.forEach(function (it) { (it[7] || []).forEach(function (s) { sphCnt[s[0]] = (sphCnt[s[0]] || 0) + 1; }); });
    var sphRows = b3Sorted(sphCnt, 10);
    var lastDay = String(C.last_item || info.ymd).slice(0, 10);
    var dayCnt = b3Count(its, function (it) { return b3Day(it[0]); });
    var series = [];
    for (var k = 29; k >= 0; k--) { var dd = b3Shift(lastDay, -k); series.push({ label: dm(dd), value: dayCnt[dd] || 0, day: dd }); }
    var last7 = sum(series.slice(23).map(function (s) { return s.value; })), prev7 = sum(series.slice(16, 23).map(function (s) { return s.value; }));
    var chg7 = prev7 ? 100 * (last7 - prev7) / prev7 : null;
    var rels = (C.rels || []).filter(function (r) { return !itemActive || !r.d || ((!f.d1 || r.d >= f.d1) && (!f.d2 || r.d <= f.d2)); });
    var relTypes = b3Sorted(b3Count(rels, function (r) { return r.t; }), 12);
    var links = M && M.links ? M.links : [];
    var linkTypes = b3Sorted(b3Count(links, function (l) { return l.type; }));
    var noPoint = shown.filter(function (r) { return r.n.loc === false; }).length;
    var ls = C.links_stats || {};
    function nodeName(id, lab) { if (id && nodes[id]) return nodes[id].name; if (id) { for (var i = 0; i < reg.length; i++) if (reg[i].id === id) return reg[i].name; } return lab ? lab[1] : "—"; }

    var H = [];
    H.push(coverBlock({
      short: "Карта реестра", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Проход ОИ 5×5", asOf2: dtm(C.oi_as_of),
      badge: "Закрытый раздел · формируется локально после открытия ключом",
      title: "Аналитический отчёт: Карта реестра — организации, компании и связанные сведения",
      sub: "Узлы реестра сил и компаний и узлы контура на карте, связанные с ними новости, связи между узлами, распределение по странам и типам, достоверность и окрас сведений. Сведения с " + dmy(C.from) + ", последняя запись " + dmy(C.last_item) + ".",
      period: (f.d1 || f.d2) ? ((f.d1 ? "с " + dmy(f.d1) : "с " + dmy(C.from)) + (f.d2 ? " по " + dmy(f.d2) : " по " + dmy(C.last_item))) : "с " + dmy(C.from) + " по " + dmy(C.last_item),
      filters: filterText,
      toc: [["1", "Управленческое резюме", "ключевые цифры и выводы"], ["2", "Методология и охват", "определения показателей"], ["3", "Основная часть", "узлы, страны, сведения, связи"], ["4", "Диагностика и рекомендации", "концентрации, тренды"], ["5", "Приложение", "важнейшие сведения"]]
    }));
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("Узлов в выборке", nf(shown.length, 0), "всего узлов карты: " + nf(ids.length, 0) + " · из реестра: " + nf(bySrc["реестр"] || 0, 0), "slate") +
      kpiCell("Объектов реестра на карте", nf(located.length, 0), "из " + nf(reg.length, 0) + " записей реестра с координатами", "slate") +
      kpiCell("Связанных сведений", nf(its.length, 0), "уникальные материалы, связанные с узлами выборки", "slate") +
      kpiCell("Связей между узлами", nf(rels.length, 0), "связи контура с основанием" + (links.length ? " · связи реестра: " + links.length : ""), "slate") +
      "</div>");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Подтверждённые сведения", pct(bySt["новость"] || 0, its.length), nf(bySt["новость"] || 0, 0) + " материалов со сведениями «1»", "green") +
      kpiCell("Слухи и недостоверное", pct(bySt["слух"] || 0, its.length), nf(bySt["слух"] || 0, 0) + " материалов · утверждений: " + nf(bySt["утверждение"] || 0, 0), (bySt["слух"] || 0) > (bySt["новость"] || 0) ? "red" : "amber") +
      kpiCell("Сведения за последние 7 суток", nf(last7, 0), "предыдущие 7 суток: " + nf(prev7, 0) + (chg7 != null ? " · изменение " + signed(chg7, 0) + " %" : ""), chg7 != null && chg7 > 25 ? "red" : "slate") +
      "</div>");
    var what = [], why = [], act = [];
    what.push("В выборке <b>" + nf(shown.length, 0) + "</b> " + plural(shown.length, "узел", "узла", "узлов") + " Карты реестра: из реестра — " + nf(bySrc["реестр"] || 0, 0) + ", добавлено контуром — " + nf(bySrc["контур (нет в реестре)"] || 0, 0) + "." + (filterText.indexOf("не заданы") < 0 ? " Учтены фильтры страницы: " + esc(filterText) + "." : ""));
    what.push("С узлами выборки связано <b>" + nf(its.length, 0) + "</b> уникальных материалов. По статусу ОИ 5×5: новости — " + pct(bySt["новость"] || 0, its.length) + ", утверждения — " + pct(bySt["утверждение"] || 0, its.length) + ", слухи — " + pct(bySt["слух"] || 0, its.length) + ".");
    if (topNodes.length && topNodes[0].cnt) what.push("Больше всего связанных материалов у узла «<b>" + esc(topNodes[0].n.name) + "</b>» — " + nf(topNodes[0].cnt, 0) + ".");
    if (live.orgs) why.push("Изменения среза: новых организаций — " + nf(live.orgs.new, 0) + ", обновлённых — " + nf(live.orgs.upd, 0) + (live.rels ? "; новых связей — " + nf(live.rels.new, 0) : "") + ".");
    if (countryRows.length) why.push("Страны с наибольшим числом узлов: " + countryRows.slice(0, 5).map(function (r) { return esc(r.key) + " — " + nf(r.value, 0); }).join(", ") + ".");
    if (relTypes.length) why.push("Основные типы связей между узлами: " + relTypes.slice(0, 4).map(function (r) { return "«" + esc(r.key) + "» — " + nf(r.value, 0); }).join(", ") + ".");
    if (topNodes.length) act.push("В первую очередь просматривать узлы с наибольшим числом связанных материалов: " + topNodes.slice(0, 5).filter(function (r) { return r.cnt; }).map(function (r) { return esc(r.n.name); }).join(", ") + ".");
    act.push("Оценивать упоминания узлов вместе с достоверностью материалов: доля слухов в выборке — " + pct(bySt["слух"] || 0, its.length) + ".");
    if (noPoint) act.push("Узлов без точки на карте: " + nf(noPoint, 0) + " — они участвуют в списках и связях, но не показаны точкой; для них стоит уточнить местоположение по официальным источникам.");
    H.push(execStack(what, why, act));

    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push(tblCap("Таблица 2.1. Охват данных среза"));
    H.push(tbl2([{ t: "Показатель охвата" }, { t: "Значение", cls: "num" }, { t: "Пояснение" }], [
      ["Узлов на Карте реестра", nf(ids.length, 0), "узлы реестра и узлы, найденные контуром"],
      ["Записей реестра с координатами", nf(reg.length, 0) + " / " + nf(located.length, 0), "записи карты реестра / из них с координатами"],
      ["Материалов, разобранных для связей", nf(ls.items_coded, 0), "из них связаны с узлами: " + nf(ls.items_linked, 0)],
      ["Связей материал → узел", nf(ls.links, 0), "по основанию: " + Object.keys(ls.by_how || {}).map(function (k) { return esc(k) + " — " + ls.by_how[k]; }).join(", ")],
      ["Связей между узлами (контур)", nf((C.rels || []).length, 0), "связь ставится только при реальном основании с источником"],
      ["Связей реестра", nf(links.length, 0), "структура, контракты, партнёрство, бенефициары, заказчики"]
    ]));
    H.push(tblCap("Таблица 2.2. Определения показателей"));
    H.push(defsTable([
      ["Узел", "Организация, компания, ведомство, исследовательская организация или программа на Карте реестра. «Реестр» — узел из реестра сил и компаний; «контур» — узел, найденный при разборе новостей и отсутствующий в реестре."],
      ["Связанные сведения", "Материалы, связанные с узлом по основанию: имя в заголовке, имя в тексте, сайт компании как источник или упоминание контура. В отчёте материал, связанный с несколькими узлами, считается один раз."],
      ["Число материалов узла", "Число связанных с узлом материалов, прошедших фильтры сведений страницы."],
      ["Связь между узлами", "Отношение между двумя узлами (поставка, контракт, должность, разработка и т. п.) с основанием и ссылкой на источник. Совместные упоминания без основания связью не считаются."],
      ["Точка на карте", "Координаты узла по адресу из официального источника или на уровне города. Узел без координат на карту точкой не ставится."]
    ].concat(b3OiDefs())));

    H.push(secHd("3", "Основная часть: узлы, страны, сведения и связи", "диаграммы и таблицы"));
    var figN = 1;
    H.push('<h3 class="pd-h3">3.1. Узлы с наибольшим числом связанных материалов</h3>');
    H.push(fig("Рис. " + figN, "Узлы по числу связанных материалов", "до 15 узлов выборки", svgHBars(topNodes.slice(0, 15).map(function (r) { return { label: b3Short(r.n.name, 36), value: r.cnt, color: r.n.src === "реестр" ? C_AMB_D : C_AMB, right: nf(r.cnt, 0) }; }), { labelW: 210 }),
      "Тёмно-янтарный — узел реестра, янтарный — узел контура."),
      legend([{ color: C_AMB_D, label: "узел реестра" }, { color: C_AMB, label: "узел контура" }]));
    H.push(tblCap("Таблица 3.1. Узлы по числу связанных материалов (до 20)"));
    H.push(tbl2([{ t: "№", cls: "num" }, { t: "Узел" }, { t: "Тип" }, { t: "Страна" }, { t: "Источник узла" }, { t: "Материалов", cls: "num" }, { t: "Точка на карте" }],
      topNodes.slice(0, 20).map(function (r, i) { return [i + 1, "<b>" + esc(r.n.name) + "</b>", esc(b3Kind(r.n.kind)), esc(r.n.country || "—"), esc(r.n.src || "—"), nf(r.cnt, 0), r.n.loc === false ? pill("нет", "amber") : "есть"]; })));
    figN++;
    H.push('<h3 class="pd-h3">3.2. Страны и типы узлов</h3>');
    H.push(fig("Рис. " + figN, "Страны по числу узлов", "до 15 стран", svgHBars(countryRows.map(function (r) { return { label: b3Short(r.key, 30), value: r.value, color: C_AMB }; }), { labelW: 170 }), "Число узлов выборки по стране узла."));
    H.push(tblCap("Таблица 3.2. Типы узлов"));
    H.push(tbl2([{ t: "Тип узла" }, { t: "Узлов", cls: "num" }, { t: "Доля", cls: "num" }], b3Sorted(byKind).map(function (r) { return [esc(r.key), nf(r.value, 0), pct(r.value, shown.length)]; })));
    figN++;
    H.push('<h3 class="pd-h3">3.3. Достоверность и окрас связанных сведений</h3>');
    H.push(fig("Рис. " + figN, "Статусы связанных материалов", "по рабочему коду ОИ 5×5", svgShare([{ value: bySt["новость"] || 0, color: C_GRN }, { value: bySt["утверждение"] || 0, color: C_AMB }, { value: bySt["слух"] || 0, color: C_RED }], {}),
      "Доля материалов каждого статуса.", legend([{ color: C_GRN, label: "новость: " + nf(bySt["новость"] || 0, 0) }, { color: C_AMB, label: "утверждение: " + nf(bySt["утверждение"] || 0, 0) }, { color: C_RED, label: "слух: " + nf(bySt["слух"] || 0, 0) }])));
    H.push(tblCap("Таблица 3.3. Матрица ОИ 5×5: число связанных материалов по коду"));
    H.push(b3OiMatrix(byCode));
    H.push(tblCap("Таблица 3.4. Окрас связанных материалов"));
    H.push(tbl2([{ t: "Окрас" }, { t: "Материалов", cls: "num" }, { t: "Доля", cls: "num" }], ["-2", "-1", "0", "1", "2", "nd"].map(function (kk) { var v = sentCnt[kk] || 0; return [kk === "nd" ? "нет данных" : esc(b3SentLabel(+kk)), nf(v, 0), pct(v, its.length)]; })));
    figN++;
    H.push('<h3 class="pd-h3">3.4. Динамика связанных материалов за 30 суток</h3>');
    H.push(fig("Рис. " + figN, "Связанные материалы по дате", "последние 30 суток до " + dmy(lastDay), svgCols(series.map(function (s, i) { return { label: s.label, value: s.value, color: i >= 23 ? C_AMB_D : "#fcd34d" }; }), { h: 180 }), "Янтарным выделены последние 7 суток."));
    if (relTypes.length || linkTypes.length) {
      H.push('<h3 class="pd-h3">3.5. Связи между узлами</h3>');
      H.push(tblCap("Таблица 3.5. Типы связей"));
      H.push(tbl2([{ t: "Тип связи" }, { t: "Набор" }, { t: "Связей", cls: "num" }], relTypes.map(function (r) { return [esc(r.key), "контур", nf(r.value, 0)]; }).concat(linkTypes.map(function (r) { return [esc(r.key), "реестр", nf(r.value, 0)]; }))));
      var topRels = rels.slice().sort(function (a, b) { return (b.n || 0) - (a.n || 0); }).slice(0, 15);
      if (topRels.length) {
        H.push(tblCap("Таблица 3.6. Связи с наибольшим числом подтверждений (до 15)"));
        H.push(tbl2([{ t: "Узел А" }, { t: "Связь" }, { t: "Узел Б" }, { t: "Подтверждений", cls: "num" }, { t: "Дата", cls: "pd-nowrap" }], topRels.map(function (r) {
          return [esc(b3Short(nodeName(r.a, r.al), 40)), esc(r.t), esc(b3Short(nodeName(r.b, r.bl), 40)), nf(r.n, 0), r.d ? dmy(r.d) : "—"];
        })));
      }
    }
    if (sphRows.length) {
      H.push(tblCap("Таблица 3.7. Сферы связанных материалов"));
      H.push(tbl2([{ t: "Сфера" }, { t: "Материалов", cls: "num" }, { t: "Доля", cls: "num" }], sphRows.map(function (r) { return [esc(r.key), nf(r.value, 0), pct(r.value, its.length)]; })));
    }

    H.push(secHd("4", "Диагностика причин, трендов и аномалий", "концентрации и изменения"));
    var diag = [];
    var top5 = sum(topNodes.slice(0, 5).map(function (r) { return r.cnt; })), allCnt = sum(topNodes.map(function (r) { return r.cnt; }));
    if (allCnt) diag.push("<b>Концентрация.</b> Пять узлов с наибольшим числом материалов дают " + pct(top5, allCnt) + " связей «материал → узел» выборки (материал, связанный с несколькими узлами, учтён у каждого).");
    if (countryRows.length) diag.push("<b>География.</b> Наибольшее число узлов — у страны «" + esc(countryRows[0].key) + "» (" + pct(countryRows[0].value, shown.length) + " узлов выборки).");
    if (chg7 != null) diag.push("<b>Тренд.</b> Число связанных материалов за последние 7 суток " + (chg7 > 10 ? "выросло" : chg7 < -10 ? "снизилось" : "почти не изменилось") + " относительно предыдущих 7 суток (" + signed(chg7, 0) + " %).");
    diag.push("<b>Достоверность.</b> Подтверждённые материалы — " + pct(bySt["новость"] || 0, its.length) + ", слухи — " + pct(bySt["слух"] || 0, its.length) + "; негативный окрас — " + pct(negN, its.length) + ", позитивный — " + pct(posN, its.length) + ".");
    var silent = shown.filter(function (r) { return !r.cnt; }).length;
    diag.push("<b>Узлы без сведений.</b> Узлов выборки без связанных материалов при текущих фильтрах: " + nf(silent, 0) + " из " + nf(shown.length, 0) + ".");
    H.push(ulList(diag));
    H.push('<h3 class="pd-h3">4.1. Выводы, прогноз и рекомендации</h3>');
    H.push(ulList([
      "<b>Вывод.</b> Активность вокруг узлов карты сосредоточена на небольшом числе организаций; состав узлов отражает как реестр, так и организации, найденные контуром в новостях.",
      "<b>Прогноз.</b> " + (chg7 != null && chg7 > 25 ? "При сохранении роста числа материалов вероятно появление новых связей и обновлений у ведущих узлов." : "Существенных изменений состава ведущих узлов в ближайшие срезы не ожидается, если поток материалов останется на текущем уровне.") + " Оценка тенденции по открытым данным.",
      "<b>Рекомендации.</b> Следить за узлами из верхней части таблицы 3.1 и за новыми узлами среза; проверять связи с малым числом подтверждений по источникам; учитывать достоверность материалов при оценке упоминаний."
    ]));

    H.push(secHd("5", "Приложение: важнейшие связанные сведения", "по убыванию важности"));
    H.push('<p class="pd-p">Порядок важности: сначала достоверность сведений (1 → 5), затем надёжность источника (А → Д), затем свежесть (новее выше). До 40 материалов.</p>');
    var ranked = its.slice().sort(function (a, b) {
      var ca = a[6] || a[5] || "Д5", cb = b[6] || b[5] || "Д5";
      var ia = B3_INF.indexOf(ca.slice(1, 2)), ib = B3_INF.indexOf(cb.slice(1, 2)); if (ia !== ib) return ia - ib;
      var sa = B3_SRC.indexOf(ca.slice(0, 1)), sb = B3_SRC.indexOf(cb.slice(0, 1)); if (sa !== sb) return sa - sb;
      return a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0;
    });
    var nodeOf = {};
    shown.forEach(function (r) { r.its.forEach(function (x) { (nodeOf[x.h] = nodeOf[x.h] || []).push(r.n.name); }); });
    var hOf = {}; shown.forEach(function (r) { r.its.forEach(function (x) { hOf[x.it] = x.h; }); });
    if (ranked.length) H.push(tbl2([{ t: "№", cls: "num" }, { t: "Дата", cls: "pd-nowrap" }, { t: "ОИ 5×5" }, { t: "Материал и источник" }, { t: "Узлы" }],
      ranked.slice(0, 40).map(function (it, i) {
        var title = it[4] || it[3];
        return [i + 1, dmy(it[0]), b3OiPill(it[6] || it[5]), b3Link(title, it[2], it[1]), esc(b3Short((nodeOf[hOf[it]] || []).slice(0, 4).join("; "), 120))];
      }), "pd-ev-tbl"));
    else H.push('<p class="pd-p"><b>По выбранным фильтрам связанных материалов не найдено.</b></p>');
    H.push(endNote2("Карта реестра", genAt, true));
    return H.join("\n");
  }

  /* ---------- ГРАФ СВЯЗЕЙ (закрытый раздел) ---------- */
  function b3GraphView() {
    var G = window.CBR_GRAPH; if (!G || !G.nodes || !G.edges) return null;
    var N = {}; G.nodes.forEach(function (n) { N[n.id] = n; });
    var ids = null, eids = null, fromView = false;
    try {
      var V = window.CBR_GRAPH_VIEW;
      if (V && V.cy && V.cy.nodes) {
        ids = {}; eids = {};
        V.cy.nodes().forEach(function (n) { ids[n.id()] = 1; });
        V.cy.edges().forEach(function (e) { eids[String(e.id()).replace(/^e\|/, "")] = 1; });
        fromView = Object.keys(ids).length > 0;
      }
    } catch (e) { fromView = false; }
    var nodes, edges;
    if (fromView) {
      nodes = G.nodes.filter(function (n) { return ids[n.id]; });
      edges = G.edges.filter(function (e) { return eids[e.id] && ids[e.s] && ids[e.t]; });
    } else {
      var arch = document.getElementById("garch"); var archOn = !arch || arch.checked;
      nodes = G.nodes.filter(function (n) { return archOn || n.act !== false; });
      var ok = {}; nodes.forEach(function (n) { ok[n.id] = 1; });
      edges = G.edges.filter(function (e) { return ok[e.s] && ok[e.t] && (archOn || e.act !== false); });
    }
    return { G: G, N: N, nodes: nodes, edges: edges, fromView: fromView };
  }
  function b3GraphFilterText(V) {
    var t = [];
    var offK = b3Checked("#fkind input").filter(function (i) { return !i.checked; }).map(function (i) { return txtOf(i.parentNode).replace(/\s*\d[\d\s]*$/, ""); });
    var offE = b3Checked("#fedge input").filter(function (i) { return !i.checked; }).map(function (i) { return txtOf(i.parentNode).replace(/\s*\d[\d\s]*$/, ""); });
    if (offK.length) t.push("скрыты типы узлов: " + offK.join(", "));
    if (offE.length) t.push("скрыты группы связей: " + offE.join(", "));
    if (elVal("fcountry")) t.push("страна: " + b3SelText("fcountry"));
    if (elVal("fblock")) t.push("регион / блок: " + b3SelText("fblock"));
    var hop = elVal("hop"); if (hop && hop !== "0" && b3SelText("hop") !== "весь граф") t.push("окрестность: " + b3SelText("hop"));
    if (elChk("iso")) t.push("показаны узлы без связей");
    var ga = document.getElementById("garch"); if (ga && !ga.checked) t.push("архивные узлы скрыты");
    if (elVal("q")) t.push("поиск «" + elVal("q") + "» (поиск не меняет состав графа)");
    var base = V.fromView ? "текущий вид графа на экране" : "весь граф";
    return t.length ? base + "; " + t.join("; ") : base + "; фильтры не заданы";
  }
  function buildGraphReport(sec, info) {
    var V = b3GraphView(); if (!V) return null;
    var G = V.G, M = G.meta || {}, N = V.N;
    var nodes = V.nodes, edges = V.edges;
    var filterText = b3GraphFilterText(V);
    var genAt = String(M.slice || info.asof || "").replace(/Europe\/Minsk/i, "").trim();
    var asOf = dmy(M.slice_iso || info.ymd);
    var deg = {};
    edges.forEach(function (e) { deg[e.s] = (deg[e.s] || 0) + 1; deg[e.t] = (deg[e.t] || 0) + 1; });
    var iso = nodes.filter(function (n) { return !deg[n.id]; }).length;
    var byKind = b3Count(nodes, function (n) { return b3Kind(n.kind); });
    var bySrc = b3Count(nodes, function (n) { return n.src; });
    var byCountry = b3Sorted(b3Count(nodes.filter(function (n) { return n.country; }), function (n) { return n.country; }), 15);
    var noCountry = nodes.filter(function (n) { return !n.country; }).length;
    var byGroup = b3Sorted(b3Count(edges, function (e) { return e.g; }));
    var byType = b3Sorted(b3Count(edges, function (e) { return e.type; }), 15);
    var hubs = nodes.slice().sort(function (a, b) { return (deg[b.id] || 0) - (deg[a.id] || 0) || (b.n || 0) - (a.n || 0); });
    var newN = nodes.filter(function (n) { return n.nw; }), newE = edges.filter(function (e) { return e.nw; });
    var archN = nodes.filter(function (n) { return n.act === false; }).length, archE = edges.filter(function (e) { return e.act === false; }).length;
    var persons = nodes.filter(function (n) { return n.kind === "person"; }).length;
    var hist = (M.history || []).slice();
    if (!hist.some(function (h) { return h.slice === M.slice; })) hist.push({ slice: M.slice, iso: M.slice_iso, nodes: M.counts ? M.counts.nodes : G.nodes.length, edges: M.counts ? M.counts.edges : G.edges.length, active_nodes: M.active_nodes, active_edges: M.active_edges });
    var prev = M.prev || null;
    var dN = prev ? (M.counts ? M.counts.nodes : G.nodes.length) - prev.nodes : null;
    var dE = prev ? (M.counts ? M.counts.edges : G.edges.length) - prev.edges : null;
    var dens = nodes.length > 1 ? 2 * edges.length / nodes.length : 0;
    var top10deg = sum(hubs.slice(0, 10).map(function (n) { return deg[n.id] || 0; }));
    var oiCnt = b3Count(edges.filter(function (e) { return e.oi; }), function (e) { return b3Status(e.oi); });
    var oiEdges = edges.filter(function (e) { return e.oi; }).length;

    var H = [];
    H.push(coverBlock({
      short: "Граф связей", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Проход ОИ 5×5", asOf2: dtm(M.oi_as_of),
      badge: "Закрытый раздел · формируется локально после открытия ключом",
      title: "Аналитический отчёт: Граф связей — узлы, связи и структура сети",
      sub: "Состав графа связей Контура: типы узлов и связей, ключевые узлы по числу связей, страны, изменения относительно прошлого среза и динамика размера графа. Учёт связей ведётся с " + esc(M.ledger_since || "—") + ".",
      period: "учёт с " + (M.ledger_since || "—") + " по срез " + genAt, filters: filterText,
      toc: [["1", "Управленческое резюме", "ключевые цифры и выводы"], ["2", "Методология и охват", "определения показателей"], ["3", "Основная часть", "узлы, связи, ключевые узлы"], ["4", "Диагностика и рекомендации", "структура, изменения"], ["5", "Приложение", "ключевые связи"]]
    }));
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("Узлов в выборке", nf(nodes.length, 0), "всего в графе: " + nf(G.nodes.length, 0) + " · персон: " + nf(persons, 0), "slate") +
      kpiCell("Связей в выборке", nf(edges.length, 0), "всего в графе: " + nf(G.edges.length, 0), "slate") +
      kpiCell("Новых с прошлого среза", nf(newN.length, 0) + " / " + nf(newE.length, 0), "узлов / связей" + (prev ? " · прошлый срез " + esc(prev.slice) : ""), newN.length || newE.length ? "amber" : "slate") +
      kpiCell("Изменение размера графа", (dN == null ? "—" : signed(dN, 0)) + " / " + (dE == null ? "—" : signed(dE, 0)), "узлов / связей относительно прошлого среза", "slate") +
      "</div>");
    H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
      kpiCell("Среднее число связей на узел", nf(dens, 2), "2 × связи / узлы выборки", "slate") +
      kpiCell("Узлов без связей в выборке", nf(iso, 0), pct(iso, nodes.length) + " узлов выборки", iso ? "amber" : "green") +
      kpiCell("Архивных в выборке", nf(archN, 0) + " / " + nf(archE, 0), "узлов / связей, не найденных в последнем срезе", archN ? "amber" : "slate") +
      "</div>");
    var what = [], why = [], act = [];
    what.push("В выборке отчёта <b>" + nf(nodes.length, 0) + "</b> " + plural(nodes.length, "узел", "узла", "узлов") + " и <b>" + nf(edges.length, 0) + "</b> " + plural(edges.length, "связь", "связи", "связей") + " (" + esc(filterText) + ").");
    if (hubs.length && deg[hubs[0].id]) what.push("Самый связанный узел — «<b>" + esc(hubs[0].label) + "</b>» (" + nf(deg[hubs[0].id], 0) + " " + plural(deg[hubs[0].id], "связь", "связи", "связей") + ").");
    what.push("С прошлого среза добавлено узлов: " + nf(newN.length, 0) + ", связей: " + nf(newE.length, 0) + ".");
    why.push("Состав узлов по типам: " + b3Sorted(byKind).slice(0, 5).map(function (r) { return esc(r.key) + " — " + nf(r.value, 0); }).join(", ") + ".");
    if (byGroup.length) why.push("Связи по группам источников основания: " + byGroup.map(function (r) { return "«" + esc(r.key) + "» — " + nf(r.value, 0) + " (" + pct(r.value, edges.length) + ")"; }).join(", ") + ".");
    if (byCountry.length) why.push("Страны с наибольшим числом узлов: " + byCountry.slice(0, 5).map(function (r) { return esc(r.key) + " — " + nf(r.value, 0); }).join(", ") + "; узлов без указанной страны: " + nf(noCountry, 0) + ".");
    if (hubs.length) act.push("При анализе сети начинать с ключевых узлов: " + hubs.slice(0, 6).filter(function (n) { return deg[n.id]; }).map(function (n) { return esc(n.label); }).join(", ") + ".");
    if (newN.length) act.push("Проверить новые узлы среза: " + newN.slice(0, 8).map(function (n) { return esc(n.label); }).join(", ") + (newN.length > 8 ? " и др." : "") + ".");
    act.push("Связь в графе означает наличие основания с источником, а не оценку характера отношений; для оценки содержания открывать основание связи.");
    H.push(execStack(what, why, act));

    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push(tblCap("Таблица 2.1. Охват данных среза"));
    H.push(tbl2([{ t: "Показатель охвата" }, { t: "Значение", cls: "num" }, { t: "Пояснение" }], [
      ["Узлов в графе / активных", nf(M.counts ? M.counts.nodes : G.nodes.length, 0) + " / " + nf(M.active_nodes, 0), "активные — найденные в последнем срезе"],
      ["Связей в графе / активных", nf(M.counts ? M.counts.edges : G.edges.length, 0) + " / " + nf(M.active_edges, 0), "активные — найденные в последнем срезе"],
      ["Персон / программ DARPA", nf(M.counts ? M.counts.persons : persons, 0) + " / " + nf(M.counts ? M.counts.darpa_programs : 0, 0), "по данным сборки графа"],
      ["Архивных узлов / связей", nf(M.archived_nodes, 0) + " / " + nf(M.archived_edges, 0), "были в учёте, но не найдены в последнем срезе"],
      ["Прошлый срез", prev ? esc(prev.slice) : "—", prev ? "узлов " + nf(prev.nodes, 0) + ", связей " + nf(prev.edges, 0) : ""]
    ]));
    H.push(tblCap("Таблица 2.2. Определения показателей"));
    H.push(defsTable([
      ["Узел", "Объект графа: организация, компания, персона, программа, ведомство или судно. Тип узла указан в данных графа."],
      ["Связь", "Отношение между двумя узлами с основанием и ссылкой на источник (правило: связь только при реальной связи; совместные упоминания не включены)."],
      ["Число связей узла", "Число связей выборки, в которых участвует узел (как начало или конец связи)."],
      ["Среднее число связей на узел", "2 × число связей выборки / число узлов выборки: каждая связь соединяет два узла."],
      ["Новый узел / связь", "Появился в текущем срезе и отсутствовал в прошлом."],
      ["Архивный узел / связь", "Есть в учёте графа, но не найден в последнем срезе; на графе показан пунктиром."],
      ["Группа связи", "Набор данных, из которого получено основание связи: реестр, контур, программы DARPA, санкции ЕС."],
      ["Персональные данные", "Имена персон приводятся только так, как они указаны в открытых источниках оснований связей; контактные данные в отчёт не включаются."]
    ]));

    H.push(secHd("3", "Основная часть: узлы, связи и ключевые узлы", "диаграммы и таблицы"));
    var figN = 1;
    H.push('<h3 class="pd-h3">3.1. Ключевые узлы по числу связей</h3>');
    H.push(fig("Рис. " + figN, "Узлы с наибольшим числом связей", "до 15 узлов выборки", svgHBars(hubs.slice(0, 15).map(function (n) {
      var col = n.kind === "person" ? C_AMB_L : n.kind === "darpa-program" || n.kind === "program" ? C_SLATE_D : C_AMB;
      return { label: b3Short(n.label, 36), value: deg[n.id] || 0, color: col, right: nf(deg[n.id] || 0, 0) };
    }), { labelW: 210 }), "Цвет различает тип узла и не означает уровень риска.", legend([{ color: C_AMB, label: "организации и компании" }, { color: C_AMB_L, label: "персоны" }, { color: C_SLATE_D, label: "программы" }])));
    H.push(tblCap("Таблица 3.1. Ключевые узлы (до 20)"));
    H.push(tbl2([{ t: "№", cls: "num" }, { t: "Узел" }, { t: "Тип" }, { t: "Страна" }, { t: "Набор" }, { t: "Связей", cls: "num" }, { t: "Признак" }],
      hubs.slice(0, 20).map(function (n, i) { return [i + 1, "<b>" + esc(n.label) + "</b>", esc(b3Kind(n.kind)), esc(n.country || "—"), esc(n.src || "—"), nf(deg[n.id] || 0, 0), n.nw ? pill("новый", "amber") : n.act === false ? pill("архивный", "slate") : "—"]; })));
    figN++;
    H.push('<h3 class="pd-h3">3.2. Типы узлов и группы связей</h3>');
    H.push(tblCap("Таблица 3.2. Типы узлов выборки"));
    H.push(tbl2([{ t: "Тип узла" }, { t: "Узлов", cls: "num" }, { t: "Доля", cls: "num" }], b3Sorted(byKind).map(function (r) { return [esc(r.key), nf(r.value, 0), pct(r.value, nodes.length)]; })));
    if (byGroup.length) H.push(fig("Рис. " + figN, "Связи по группам оснований", "доля группы в связях выборки", svgHBars(byGroup.map(function (r, i) { return { label: r.key, value: r.value, color: [C_AMB_D, C_AMB, C_AMB_L, C_SLATE_D][i % 4], right: nf(r.value, 0) + " · " + pct(r.value, edges.length) }; }), { labelW: 170 }), "Число связей каждой группы."));
    H.push(tblCap("Таблица 3.3. Типы связей (до 15)"));
    H.push(tbl2([{ t: "Тип связи" }, { t: "Связей", cls: "num" }, { t: "Доля", cls: "num" }], byType.map(function (r) { return [esc(r.key), nf(r.value, 0), pct(r.value, edges.length)]; })));
    if (byCountry.length) {
      figN++;
      H.push('<h3 class="pd-h3">3.3. Страны узлов</h3>');
      H.push(fig("Рис. " + figN, "Страны по числу узлов", "до 15 стран; узлы без страны: " + nf(noCountry, 0), svgHBars(byCountry.map(function (r) { return { label: b3Short(r.key, 30), value: r.value, color: C_AMB }; }), { labelW: 170 }), "Число узлов выборки по указанной стране."));
    }
    if (hist.length > 1) {
      figN++;
      H.push('<h3 class="pd-h3">3.4. Размер графа по срезам</h3>');
      H.push(fig("Рис. " + figN, "Число узлов по срезам", "последние " + hist.length + " срезов", svgCols(hist.map(function (h) { return { label: String(h.slice || "").slice(0, 5) + " " + String(h.slice || "").slice(11, 16), value: h.nodes || 0, color: C_AMB }; }), { h: 170, maxLabels: 10 }), "Число узлов графа (включая архивные) на момент среза."));
      H.push(tblCap("Таблица 3.4. Срезы графа"));
      H.push(tbl2([{ t: "Срез", cls: "pd-nowrap" }, { t: "Узлов", cls: "num" }, { t: "Связей", cls: "num" }, { t: "Активных узлов", cls: "num" }, { t: "Активных связей", cls: "num" }], hist.map(function (h) { return [esc(h.slice), nf(h.nodes, 0), nf(h.edges, 0), nf(h.active_nodes, 0), nf(h.active_edges, 0)]; })));
    }

    H.push(secHd("4", "Диагностика структуры, изменений и аномалий", "концентрация связей"));
    var diag = [];
    if (edges.length) diag.push("<b>Концентрация.</b> На 10 самых связанных узлов приходится " + nf(top10deg, 0) + " концов связей из " + nf(2 * edges.length, 0) + " (" + pct(top10deg, 2 * edges.length) + ").");
    if (byGroup.length) diag.push("<b>Основания.</b> Наибольшая группа связей — «" + esc(byGroup[0].key) + "» (" + pct(byGroup[0].value, edges.length) + "); структура графа во многом определяется этим набором данных.");
    diag.push("<b>Изменения.</b> " + (prev ? "Относительно среза " + esc(prev.slice) + " число узлов изменилось на " + signed(dN, 0) + ", связей — на " + signed(dE, 0) + "." : "Данных прошлого среза нет.") + " Новых узлов в выборке: " + nf(newN.length, 0) + ", новых связей: " + nf(newE.length, 0) + ".");
    diag.push("<b>Связность.</b> Узлов без связей в выборке: " + nf(iso, 0) + " (" + pct(iso, nodes.length) + "); среднее число связей на узел — " + nf(dens, 2) + ".");
    if (oiEdges) diag.push("<b>Достоверность оснований.</b> У " + nf(oiEdges, 0) + " связей контура указан код ОИ 5×5: подтверждённые — " + nf(oiCnt["новость"] || 0, 0) + ", утверждения — " + nf(oiCnt["утверждение"] || 0, 0) + ", слухи — " + nf(oiCnt["слух"] || 0, 0) + ".");
    H.push(ulList(diag));
    H.push('<h3 class="pd-h3">4.1. Выводы, прогноз и рекомендации</h3>');
    H.push(ulList([
      "<b>Вывод.</b> Сеть связей держится на ключевых узлах; основные группы оснований определяют, какие отношения видны в графе.",
      "<b>Прогноз.</b> " + (newN.length + newE.length > 0 ? "Граф продолжает пополняться; в следующих срезах вероятно появление новых узлов и связей вокруг ключевых узлов." : "При отсутствии новых данных размер графа в ближайших срезах, вероятно, останется почти неизменным.") + " Оценка тенденции, а не вероятности события.",
      "<b>Рекомендации.</b> Проверять новые узлы и связи по основаниям; для ключевых узлов просматривать окрестность (фильтр «шаги»); учитывать, что отсутствие связи в графе не означает отсутствия отношений."
    ]));

    H.push(secHd("5", "Приложение: ключевые связи", "новые и наиболее подтверждённые"));
    var appE = edges.slice().sort(function (a, b) { return (b.nw ? 1 : 0) - (a.nw ? 1 : 0) || (b.n || 0) - (a.n || 0) || ((deg[b.s] || 0) + (deg[b.t] || 0)) - ((deg[a.s] || 0) + (deg[a.t] || 0)); }).slice(0, 34);
    H.push('<p class="pd-p">Сначала новые связи среза, затем связи по числу подтверждений и связности узлов. До 34 связей.</p>');
    if (appE.length) H.push(tbl2([{ t: "№", cls: "num" }, { t: "Узел А" }, { t: "Связь" }, { t: "Узел Б" }, { t: "Группа" }, { t: "Подтв.", cls: "num" }, { t: "Основание" }],
      appE.map(function (e, i) {
        var a = N[e.s] || {}, b = N[e.t] || {};
        var basis = b3Ext("", e.url) ? esc(b3Short(e.basis || "", 140)) + '<div class="pd-ev-sum">‹источник скрыт›</div>' : (safeUrl(e.url) ? '<a class="pd-src-link" href="' + esc(e.url) + '">' + esc(b3Short(e.basis || e.url, 140)) + "</a>" : esc(b3Short(e.basis || "", 140)));
        return [i + 1, esc(b3Short(a.label || e.s, 40)) + (e.nw ? " " + pill("новая", "amber") : ""), esc(e.type), esc(b3Short(b.label || e.t, 40)), esc(e.g), nf(e.n, 0), basis || "—"];
      }), "pd-ev-tbl"));
    H.push(endNote2("Граф связей", genAt, true));
    return H.join("\n");
  }

  /* ---------- ОИ 5×5 (цветная матрица) ---------- */
  var B3_PAL = { "А1": ["#0B5D2A", "#fff"], "Б1": ["#1B7A3D", "#fff"], "В1": ["#2E9A4F", "#fff"], "Г1": ["#5BB86A", "#000"], "Д1": ["#A8D5B0", "#000"], "А2": ["#B45309", "#fff"], "Б2": ["#D97706", "#fff"], "В2": ["#F59E0B", "#000"], "Г2": ["#FBBF24", "#000"], "Д2": ["#FDE68A", "#000"], "А3": ["#F9A825", "#000"], "Б3": ["#FBC02D", "#000"], "В3": ["#FDD835", "#000"], "Г3": ["#FFEE58", "#000"], "Д3": ["#FFF59D", "#000"], "А4": ["#EF6C00", "#fff"], "Б4": ["#FB8C00", "#000"], "В4": ["#FFA726", "#000"], "Г4": ["#FFCC80", "#000"], "Д4": ["#BDBDBD", "#000"], "А5": ["#B71C1C", "#fff"], "Б5": ["#C62828", "#fff"], "В5": ["#E53935", "#fff"], "Г5": ["#EF5350", "#000"], "Д5": ["#4A0000", "#fff"] };
  var B3_SRC_DESC = { "А": "официальный первоисточник", "Б": "обычно надёжен", "В": "иногда надёжен", "Г": "обычно ненадёжен", "Д": "оценить нельзя" };
  var B3_INF_DESC = { "1": "подтверждено", "2": "вероятно", "3": "возможно", "4": "оценить нельзя", "5": "сомнительно или противоречит подтверждённому" };
  function b3OiSvgMatrix(c0, c1) {
    var cw = 104, ch = 46, lw = 150, top = 40, W = lw + 5 * cw + 6, Hh = top + 5 * ch + 6;
    var out = ['<svg viewBox="0 0 ' + W + " " + Hh + '" xmlns="http://www.w3.org/2000/svg" role="img">'];
    B3_INF.split("").forEach(function (d, j) {
      out.push('<text x="' + (lw + j * cw + cw / 2) + '" y="16" text-anchor="middle" font-size="12" font-weight="700" fill="#111827">' + d + "</text>");
      out.push('<text x="' + (lw + j * cw + cw / 2) + '" y="31" text-anchor="middle" font-size="8" fill="#475569">' + esc(b3Short(B3_INF_DESC[d], 26)) + "</text>");
    });
    B3_SRC.split("").forEach(function (s, i) {
      var y = top + i * ch;
      out.push('<text x="' + (lw - 70) + '" y="' + (y + ch / 2 + 5) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#111827">' + s + "</text>");
      out.push('<text x="' + (lw - 56) + '" y="' + (y + ch / 2 + 4) + '" font-size="8" fill="#475569">' + esc(b3Short(B3_SRC_DESC[s], 22)) + "</text>");
      B3_INF.split("").forEach(function (d, j) {
        var c = s + d, p = B3_PAL[c], x = lw + j * cw;
        out.push('<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (cw - 4) + '" height="' + (ch - 4) + '" rx="2" fill="' + p[0] + '"/>');
        out.push('<text x="' + (x + 8) + '" y="' + (y + 18) + '" font-size="10" font-weight="700" fill="' + p[1] + '">' + c + "</text>");
        if (c0) {
          out.push('<text x="' + (x + cw - 8) + '" y="' + (y + 19) + '" text-anchor="end" font-size="11" font-weight="700" fill="' + p[1] + '">' + nf(c0[c] || 0, 0) + "</text>");
          out.push('<text x="' + (x + cw - 8) + '" y="' + (y + 34) + '" text-anchor="end" font-size="8" fill="' + p[1] + '">со временем: ' + nf((c1 && c1[c]) || 0, 0) + "</text>");
        } else {
          out.push('<text x="' + (x + cw - 8) + '" y="' + (y + 27) + '" text-anchor="end" font-size="8.5" fill="' + p[1] + '">' + esc(b3Status(c)) + "</text>");
        }
      });
    });
    out.push("</svg>");
    return out.join("");
  }
  function buildOiReport(sec, info) {
    var D = window.NEWS_MAP_DATA;
    if (!D || !D.items) {
      try {
        var xr = new XMLHttpRequest(); xr.open("GET", "../news-map/data.js", false); xr.send(null);
        if ((xr.status >= 200 && xr.status < 300) || (xr.status === 0 && xr.responseText)) { var tx = xr.responseText; D = JSON.parse(tx.slice(tx.indexOf("{")).replace(/;\s*$/, "")); }
      } catch (eD) { D = null; }
    }
    var items = [];
    if (D && D.items && D.fields) {
      var F = D.fields;
      items = D.items.map(function (a) { var o = {}; F.forEach(function (k, i) { o[k] = a[i]; }); return o; });
    }
    var genAt = String(info.asof || "").replace(/Europe\/Minsk/i, "").trim();
    var asOf = dmy(info.ymd);
    var oiAt = D && D.oi_as_of ? dtm(D.oi_as_of) : "";
    var c0 = b3Count(items.filter(function (x) { return x.oi0; }), function (x) { return x.oi0; });
    var c1 = b3Count(items.filter(function (x) { return x.oi1; }), function (x) { return x.oi1; });
    var coded = items.filter(function (x) { return x.oi0; });
    var work = coded.map(function (x) { return x.oi1 || x.oi0; });
    var st0 = b3Count(coded, function (x) { return b3Status(x.oi0); });
    var stW = b3Count(work, function (c) { return b3Status(c); });
    var revised = coded.filter(function (x) { return !!x.oi1; });
    var up = revised.filter(function (x) { return B3_INF.indexOf(x.oi1.slice(1, 2)) < B3_INF.indexOf(x.oi0.slice(1, 2)); }).length;
    var bySrc0 = b3Count(coded, function (x) { return x.oi0.slice(0, 1); });
    var byInf0 = b3Count(coded, function (x) { return x.oi0.slice(1, 2); });
    var byInfW = b3Count(work, function (c) { return c.slice(1, 2); });
    /* по годам публикации */
    var years = {};
    coded.forEach(function (x) { var y = String(x.pub || "").slice(0, 4); if (!y) return; var o = years[y] = years[y] || { n: 0, news: 0, claim: 0, rumor: 0, rev: 0 }; o.n++; var st = b3Status(x.oi1 || x.oi0); if (st === "новость") o.news++; else if (st === "утверждение") o.claim++; else o.rumor++; if (x.oi1) o.rev++; });
    var yearKeys = Object.keys(years).sort();
    /* по месяцам последних 12 месяцев: доля подтверждённых */
    var lastDay = b3Day((D && D.as_of) || info.ymd);
    var months = {};
    coded.forEach(function (x) { var m = String(x.pub || "").slice(0, 7); if (!m) return; var o = months[m] = months[m] || { n: 0, news: 0, rumor: 0 }; o.n++; var st = b3Status(x.oi1 || x.oi0); if (st === "новость") o.news++; if (st === "слух") o.rumor++; });
    var mKeys = Object.keys(months).sort().slice(-12);
    var secCnt = {};
    coded.forEach(function (x) { var k = x.sec || "не указан"; var o = secCnt[k] = secCnt[k] || { n: 0, news: 0, rumor: 0 }; o.n++; var st = b3Status(x.oi1 || x.oi0); if (st === "новость") o.news++; if (st === "слух") o.rumor++; });
    var secRows = Object.keys(secCnt).map(function (k) { return { key: k, o: secCnt[k] }; }).sort(function (a, b) { return b.o.n - a.o.n; });
    var topCodes = b3Sorted(b3Count(work, function (c) { return c; }), 8);
    var rumorShare = coded.length ? (stW["слух"] || 0) / coded.length : 0;

    var H = [];
    H.push(coverBlock({
      short: "ОИ 5×5", asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Проход ОИ 5×5", asOf2: oiAt || "—",
      badge: "Открытый раздел · методика и распределение кодов",
      title: "Аналитический отчёт: Цветная матрица ОИ 5×5 — достоверность сведений",
      sub: "Правила буквенно-цифрового кода ОИ 5×5 (надёжность источника × достоверность сведений) и распределение кодов по материалам открытого среза Новостной карты" + (D && D.from ? " с " + dmy(D.from) : "") + ".",
      period: D && D.from ? "публикации с " + dmy(D.from) + " по " + dmy(D.as_of) : "текущий срез", filters: "фильтров на странице нет (матрица и пояснения показаны полностью)",
      toc: [["1", "Управленческое резюме", "ключевые цифры и выводы"], ["2", "Методология", "правила кода и статуса"], ["3", "Основная часть", "матрица и распределение"], ["4", "Диагностика и рекомендации", "пересмотры, динамика"], ["5", "Приложение", "коды и статусы"]]
    }));
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    if (coded.length) {
      H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
        kpiCell("Материалов с кодом ОИ 5×5", nf(coded.length, 0), "открытый срез Новостной карты", "slate") +
        kpiCell("Подтверждено (сведения 1)", pct(stW["новость"] || 0, coded.length), nf(stW["новость"] || 0, 0) + " материалов по рабочему коду", "green") +
        kpiCell("Утверждения", pct(stW["утверждение"] || 0, coded.length), nf(stW["утверждение"] || 0, 0) + " материалов", "amber") +
        kpiCell("Слухи и недостоверное", pct(stW["слух"] || 0, coded.length), nf(stW["слух"] || 0, 0) + " материалов", rumorShare >= 0.5 ? "red" : "amber") +
        "</div>");
      H.push('<div class="pd-kpi-row pd-kpi-row-3">' +
        kpiCell("Пересмотрено со временем", nf(revised.length, 0), pct(revised.length, coded.length) + " материалов с кодом", "slate") +
        kpiCell("Достоверность повышена при пересмотре", nf(up, 0), pct(up, revised.length) + " пересмотренных", "green") +
        kpiCell("Самый частый рабочий код", topCodes.length ? esc(topCodes[0].key) : "—", topCodes.length ? nf(topCodes[0].value, 0) + " материалов · " + b3Status(topCodes[0].key) : "", topCodes.length ? b3StatusTone(b3Status(topCodes[0].key)) : "slate") +
        "</div>");
    }
    var what = [], why = [], act = [];
    if (coded.length) {
      what.push("В открытом срезе Новостной карты код ОИ 5×5 есть у <b>" + nf(coded.length, 0) + "</b> материалов. По рабочему коду (ОИ со временем, если был пересмотр, иначе Первоначальная ОИ): подтверждено — " + pct(stW["новость"] || 0, coded.length) + ", утверждения — " + pct(stW["утверждение"] || 0, coded.length) + ", слухи — " + pct(stW["слух"] || 0, coded.length) + ".");
      what.push("По Первоначальной ОИ подтверждённых было " + pct(st0["новость"] || 0, coded.length) + "; пересмотр со временем выполнен для " + nf(revised.length, 0) + " материалов, из них у " + nf(up, 0) + " достоверность повысилась.");
      why.push("Распределение по достоверности сведений (Первоначальная ОИ): " + B3_INF.split("").map(function (d) { return d + " — " + pct(byInf0[d] || 0, coded.length); }).join(", ") + ".");
      why.push("Распределение по надёжности источника: " + B3_SRC.split("").map(function (s) { return s + " — " + pct(bySrc0[s] || 0, coded.length); }).join(", ") + ". Надёжность источника и достоверность сведений оцениваются независимо.");
      act.push(rumorShare >= 0.5 ? "Более половины материалов не подтверждены независимо: для решений использовать материалы со сведениями «1», остальные считать требующими проверки." : "Для решений опираться на подтверждённые материалы; утверждения и слухи проверять по независимым источникам.");
      act.push("Следить за пересмотрами: материал со статусом «утверждение» или «слух» может стать «новостью» после независимого подтверждения.");
    } else {
      what.push("Данные распределения кодов недоступны в этом сеансе; отчёт содержит правила матрицы ОИ 5×5 со страницы.");
      act.push("Распределение кодов смотреть в данных ОИ 5×5 и на Новостной карте.");
    }
    H.push(execStack(what, why, act));

    H.push(secHd("2", "Методология и охват данных", "как получены цифры"));
    H.push(tblCap("Таблица 2.1. Определения"));
    H.push(defsTable(b3OiDefs().concat([
      ["Цвет клетки матрицы", "Цвет — представление уже присвоенного кода и на расчёт кода не влияет. Основной цвет — по сведениям: 1 — зелёный, 2 — синий, 3 — жёлтый, 4 — серо-оранжевый, 5 — красный. Оттенок — по источнику: А темнее и насыщеннее, Д светлее; Д4 — серый, Д5 — тёмно-бордовый."],
      ["Рабочий код", "ОИ со временем, если пересмотр был; иначе Первоначальная ОИ."],
      ["Охват подсчёта", "Материалы открытого среза Новостной карты (записи с кодом Первоначальной ОИ). Материалы, поступившие после прохода ОИ, получают код при следующем проходе. Материалы источников «только для расчёта» в открытый срез не входят."]
    ])));
    H.push(tblCap("Таблица 2.2. Правило статуса по коду"));
    H.push(tbl2([{ t: "Статус" }, { t: "Коды ОИ 5×5" }, { t: "Правило" }], [
      [pill("новость", "green"), "сведения 1 (А1, Б1, В1, Г1, Д1)", "подтверждена хотя бы одним независимым источником либо закреплена официальным документом первоисточника"],
      [pill("утверждение", "amber"), "А2, Б2, В2", "названа организация или официальное заявление, независимого подтверждения нет"],
      [pill("слух", "red"), "сведения 3, 4, 5; также Г2 и Д2", "одна цепочка без организации или официального заявления, анонимные источники, достоверность оценить нельзя или сведения сомнительны"]
    ]));

    H.push(secHd("3", "Основная часть: матрица и распределение кодов", "диаграммы и таблицы"));
    var figN = 1;
    H.push('<h3 class="pd-h3">3.1. Матрица 5×5' + (coded.length ? " с числом материалов" : "") + "</h3>");
    H.push(fig("Рис. " + figN, "Цветная матрица ОИ 5×5", coded.length ? "в клетке: число материалов по Первоначальной ОИ; ниже — число материалов, у которых этот код стал ОИ со временем" : "цвет клетки — представление кода", b3OiSvgMatrix(coded.length ? c0 : null, c1), "Строки — надёжность источника (А–Д), столбцы — достоверность сведений (1–5). Цвета соответствуют странице «ОИ 5×5»."));
    if (coded.length) {
      figN++;
      H.push('<h3 class="pd-h3">3.2. Статусы: Первоначальная ОИ и рабочий код</h3>');
      H.push(fig("Рис. " + figN, "Статусы материалов до и после пересмотра", "верхний столбец пары — Первоначальная ОИ, нижний — рабочий код", svgGroupBars(["новость", "утверждение", "слух"].map(function (st) {
        return { label: st, a: st0[st] || 0, b: stW[st] || 0, colorA: C_SLATE, colorB: b3StatusColor(st), right: nf(st0[st] || 0, 0) + " → " + nf(stW[st] || 0, 0) };
      }), { labelW: 120 }), "Сравнение статусов по Первоначальной ОИ и по рабочему коду.", legend([{ color: C_SLATE, label: "по Первоначальной ОИ" }, { color: C_GRN, label: "рабочий код: новость" }, { color: C_AMB, label: "рабочий код: утверждение" }, { color: C_RED, label: "рабочий код: слух" }])));
      H.push(tblCap("Таблица 3.1. Достоверность сведений: Первоначальная ОИ и рабочий код"));
      H.push(tbl2([{ t: "Сведения" }, { t: "Значение" }, { t: "Первоначальная ОИ", cls: "num" }, { t: "Доля", cls: "num" }, { t: "Рабочий код", cls: "num" }, { t: "Доля", cls: "num" }], B3_INF.split("").map(function (d) {
        return [d, esc(B3_INF_DESC[d]), nf(byInf0[d] || 0, 0), pct(byInf0[d] || 0, coded.length), nf(byInfW[d] || 0, 0), pct(byInfW[d] || 0, coded.length)];
      })));
      if (yearKeys.length) {
        H.push(tblCap("Таблица 3.2. Статусы по году публикации (рабочий код)"));
        H.push(tbl2([{ t: "Год" }, { t: "Материалов", cls: "num" }, { t: "Новости", cls: "num" }, { t: "Утверждения", cls: "num" }, { t: "Слухи", cls: "num" }, { t: "Пересмотрено", cls: "num" }], yearKeys.map(function (y) { var o = years[y]; return [y, nf(o.n, 0), nf(o.news, 0) + " (" + pct(o.news, o.n) + ")", nf(o.claim, 0) + " (" + pct(o.claim, o.n) + ")", nf(o.rumor, 0) + " (" + pct(o.rumor, o.n) + ")", nf(o.rev, 0)]; })));
      }
      if (mKeys.length > 1) {
        figN++;
        H.push('<h3 class="pd-h3">3.3. Доля подтверждённых материалов по месяцам</h3>');
        H.push(fig("Рис. " + figN, "Доля материалов со статусом «новость» по месяцам публикации", "последние " + mKeys.length + " месяцев, %", svgCols(mKeys.map(function (m) { var o = months[m]; var p = o.n ? 100 * o.news / o.n : 0; return { label: m.slice(5, 7) + "." + m.slice(2, 4), value: Math.round(p), color: p >= 40 ? C_GRN : p >= 20 ? C_AMB : C_RED }; }), { h: 170, max: 100 }),
          "Зелёный — доля подтверждённых 40 % и выше, янтарный — 20–39 %, красный — ниже 20 %. Последний месяц может быть неполным."));
      }
      if (secRows.length) {
        H.push(tblCap("Таблица 3.3. Статусы по разделам классификации"));
        H.push(tbl2([{ t: "Раздел" }, { t: "Материалов", cls: "num" }, { t: "Подтверждено", cls: "num" }, { t: "Слухи", cls: "num" }], secRows.map(function (r) { return [esc(r.key), nf(r.o.n, 0), pct(r.o.news, r.o.n), pct(r.o.rumor, r.o.n)]; })));
      }
    }

    H.push(secHd("4", "Диагностика, выводы и рекомендации", "пересмотры и динамика"));
    var diag = [];
    if (coded.length) {
      diag.push("<b>Пересмотры.</b> ОИ со временем заполнена у " + pct(revised.length, coded.length) + " материалов; подтверждение со временем обычно повышает достоверность сведений, но не повышает надёжность издателя.");
      if (mKeys.length > 1) {
        var a = months[mKeys[mKeys.length - 1]], b = months[mKeys[mKeys.length - 2]];
        diag.push("<b>Динамика.</b> Доля подтверждённых в месяце " + mKeys[mKeys.length - 1] + " — " + pct(a.news, a.n) + ", в предыдущем месяце — " + pct(b.news, b.n) + ".");
      }
      var weak = secRows.filter(function (r) { return r.o.n >= 50; }).sort(function (x, y) { return y.o.rumor / y.o.n - x.o.rumor / x.o.n; })[0];
      if (weak) diag.push("<b>Разделы.</b> Наибольшая доля слухов среди разделов от 50 материалов — «" + esc(weak.key) + "» (" + pct(weak.o.rumor, weak.o.n) + ").");
      diag.push("<b>Ограничение.</b> Код отражает открытые материалы отслеживаемых источников на момент прохода ОИ; отсутствие подтверждения не означает, что сведения ложны.");
    } else diag.push("Распределение кодов не загружено.");
    H.push(ulList(diag));
    H.push(ulList([
      "<b>Вывод.</b> " + (coded.length ? "Подтверждённая часть открытого среза — " + pct(stW["новость"] || 0, coded.length) + "; остальное — утверждения и слухи." : "Матрица задаёт единые правила оценки достоверности."),
      "<b>Прогноз.</b> Доля подтверждённых материалов меняется по мере появления независимых подтверждений; заметных изменений без крупных событий не ожидается.",
      "<b>Рекомендации.</b> В решениях разделять подтверждённые сведения и утверждения/слухи; при ссылке на материал указывать его код ОИ 5×5; перепроверять материалы со сведениями 3–5."
    ]));

    H.push(secHd("5", "Приложение: все коды матрицы", "справочник"));
    var rows = [];
    B3_SRC.split("").forEach(function (s) { B3_INF.split("").forEach(function (d) { var c = s + d, p = B3_PAL[c]; rows.push(['<span class="pd-pill" style="background:' + p[0] + ";color:" + p[1] + '">' + c + "</span>", esc(B3_SRC_DESC[s]), esc(B3_INF_DESC[d]), pill(b3Status(c), b3StatusTone(b3Status(c))), p[0], coded.length ? nf(c0[c] || 0, 0) : "—", coded.length ? nf(c1[c] || 0, 0) : "—"]); }); });
    H.push(tbl2([{ t: "Код" }, { t: "Источник" }, { t: "Сведения" }, { t: "Статус" }, { t: "Цвет" }, { t: "Первонач. ОИ", cls: "num" }, { t: "ОИ со временем", cls: "num" }], rows));
    H.push(endNote2("ОИ 5×5", genAt, false));
    return H.join("\n");
  }

  /* ---------- ОБЩИЕ СТРАНИЦЫ: единый структурированный документ из содержимого текущей страницы ---------- */
  function b3CleanClone(root) {
    var c = root.cloneNode(true);
    var kill = c.querySelectorAll("script,style,noscript,template,svg,canvas,iframe,video,audio,button,input,select,textarea,nav,header.cbr-bar,footer,.cbr-pdf-btn,.cbr-pdf-toast,#cbr-pdf-print-header,#cbr-pdf-print-footer,#cbr-pdf-doc,#kgate,#gate,.leaflet-container,.cbr-explain,.exp-pop,.cbr-copy,form");
    for (var i = 0; i < kill.length; i++) if (kill[i].parentNode) kill[i].parentNode.removeChild(kill[i]);
    var hidden = c.querySelectorAll("[hidden],[aria-hidden='true']");
    for (var j = 0; j < hidden.length; j++) if (hidden[j].parentNode) hidden[j].parentNode.removeChild(hidden[j]);
    return c;
  }
  function b3Inline(el) {
    var out = "";
    var kids = el.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType === 3) out += esc(n.nodeValue);
      else if (n.nodeType === 1) {
        var tag = n.tagName.toLowerCase();
        if (tag === "br") { out += " "; continue; }
        var inner = b3Inline(n);
        if (tag === "a") {
          var href = n.getAttribute("href") || "";
          var abs = href; try { abs = new URL(href, location.href).href; } catch (e) {}
          if (b3Ext("", abs)) out += inner + " <span class=\"pd-ev-sum\">‹источник скрыт›</span>";
          else if (/^https?:/i.test(abs) && abs.indexOf(location.origin) !== 0) out += '<a class="pd-src-link" href="' + esc(abs) + '">' + inner + "</a>";
          else out += inner;
        } else if (tag === "b" || tag === "strong") out += "<b>" + inner + "</b>";
        else if (tag === "code") out += "<span class=\"pd-svg-mono\">" + inner + "</span>";
        else if (tag === "img") out += "";
        else out += inner + (/^(p|div|li|tr|h[1-6]|section|details|summary|blockquote|pre)$/.test(tag) ? " " : "");
      }
    }
    return out.replace(/\s+/g, " ").trim();
  }
  function b3Plain(el) { return txtOf(el); }
  function b3TableOf(tb, maxRows) {
    var trs = Array.prototype.slice.call(tb.querySelectorAll("tr"));
    if (!trs.length) return null;
    var head = [], body = [];
    trs.forEach(function (tr) {
      var cells = Array.prototype.slice.call(tr.children).filter(function (c) { return /^(td|th)$/i.test(c.tagName); });
      if (!cells.length) return;
      if (!head.length && cells.every(function (c) { return c.tagName.toLowerCase() === "th"; })) head = cells.map(function (c) { return b3Short(b3Plain(c), 60); });
      else body.push(cells.map(function (c) { return b3Inline(c); }));
    });
    var ncol = Math.max.apply(null, [head.length].concat(body.map(function (r) { return r.length; })));
    if (!ncol) return null;
    if (!head.length) { head = body.shift() || []; }
    while (head.length < ncol) head.push("");
    var nums = [];
    for (var k = 0; k < ncol; k++) {
      var vals = body.map(function (r) { return String(r[k] || "").replace(/<[^>]+>/g, "").trim(); }).filter(Boolean);
      var nn = vals.filter(function (v) { return /^[-+−]?\d[\d\s.,]*%?$/.test(v); }).length;
      nums.push(vals.length > 0 && nn / vals.length >= 0.7);
    }
    var cols = head.map(function (h, k) { return { t: esc(h), cls: nums[k] ? "num" : "" }; });
    var rows = body.slice(0, maxRows).map(function (r) { var rr = r.slice(); while (rr.length < ncol) rr.push(""); return rr.map(function (v) { return v.length > 1200 ? v.slice(0, 1200) + "…" : v; }); });
    return { cols: cols, rows: rows, total: body.length, nums: nums, head: head, body: body };
  }
  function b3PageModel() {
    var root = document.querySelector("main.cbr-doc") || document.querySelector("main") || document.body;
    var c = b3CleanClone(root);
    var blocks = [], heads = [], tables = [], lists = [], paras = [];
    var all = c.querySelectorAll("h1,h2,h3,h4,p,table,ul,ol,pre,blockquote,summary");
    for (var i = 0; i < all.length; i++) {
      var el = all[i], tag = el.tagName.toLowerCase();
      if (tag !== "table" && el.closest && el.closest("table")) continue;
      if ((tag === "p" || tag === "ul" || tag === "ol") && el.parentNode && el.parentNode.closest && el.parentNode.closest("li") && tag !== "p") { /* вложенные списки учитываются в родительском */ }
      if ((tag === "ul" || tag === "ol") && el.parentElement && el.parentElement.closest("ul,ol")) continue;
      if (tag === "summary" && el.parentNode && el.parentNode.querySelector("h2,h3")) continue;
      var txt = b3Plain(el);
      if (!txt && tag !== "table") continue;
      if (/^h[1-4]$/.test(tag) || tag === "summary") { var h = { type: "h", level: tag === "summary" ? 3 : +tag.slice(1), text: txt }; heads.push(h); blocks.push(h); }
      else if (tag === "table") { var t = b3TableOf(el, 30); if (t && t.total) { t.caption = ""; var cap = el.querySelector("caption"); if (cap) t.caption = b3Plain(cap); t.prevHead = heads.length ? heads[heads.length - 1].text : ""; tables.push(t); blocks.push({ type: "table", t: t }); } }
      else if (tag === "ul" || tag === "ol") {
        var lis = Array.prototype.slice.call(el.children).filter(function (x) { return x.tagName && x.tagName.toLowerCase() === "li"; });
        var items = lis.map(function (li) { return b3Inline(li); }).filter(Boolean);
        if (items.length) { var L = { type: "list", items: items, prevHead: heads.length ? heads[heads.length - 1].text : "" }; lists.push(L); blocks.push(L); }
      } else { var p = b3Inline(el); if (p.length > 1) { paras.push(p); blocks.push({ type: "p", html: p }); } }
    }
    var h1 = heads.filter(function (h) { return h.level === 1; })[0];
    return { blocks: blocks, heads: heads, tables: tables, lists: lists, paras: paras, title: h1 ? h1.text : "" };
  }
  function b3NumVal(s) { var v = numOf(String(s).replace(/<[^>]+>/g, "")); return v; }
  function buildGenericReport(sec, info) {
    var P = b3PageModel();
    var name = sec.name || P.title || document.title;
    var genAt = String(info.asof || "").replace(/Europe\/Minsk/i, "").trim();
    var asOf = dmy(info.ymd);
    var words = 0; P.paras.forEach(function (p) { words += p.replace(/<[^>]+>/g, "").split(/\s+/).length; });
    var listItems = sum(P.lists.map(function (l) { return l.items.length; }));
    var tableRows = sum(P.tables.map(function (t) { return t.total; }));
    var links = 0; try { links = (document.querySelector("main.cbr-doc") || document.body).querySelectorAll("a[href^='http']").length; } catch (e) {}
    var h2 = P.heads.filter(function (h) { return h.level === 2; });
    /* диаграмма: первая таблица с текстовым первым столбцом и числовым столбцом, 2–15 строк */
    var chart = null;
    for (var ti = 0; ti < P.tables.length && !chart; ti++) {
      var t = P.tables[ti];
      if (t.total < 2 || t.cols.length < 2) continue;
      for (var k = 1; k < t.cols.length; k++) {
        if (!t.nums[k] || t.nums[0]) continue;
        var rows = t.body.slice(0, 15).map(function (r) { return { label: b3Short(String(r[0] || "").replace(/<[^>]+>/g, ""), 36), value: b3NumVal(r[k]) || 0 }; }).filter(function (r) { return r.label; });
        if (rows.length >= 2 && rows.some(function (r) { return r.value > 0; })) { chart = { rows: rows, title: t.caption || t.prevHead || "Таблица страницы", col: t.head[k] || "значение", total: t.total }; break; }
      }
    }
    var H = [];
    H.push(coverBlock({
      short: name, asOf: asOf, genAt: genAt + " (Минск)", asOfLabel: "Проход ОИ 5×5", asOf2: info.oi ? dtm(info.oi) : "—",
      badge: sec.closed ? "Закрытый раздел · формируется локально" : "Открытая страница Контура",
      title: "Аналитический отчёт: " + (P.title || name),
      sub: "Структурированный документ по содержимому страницы «" + esc(name) + "»: состав страницы, таблицы и списки в табличном виде, ключевые положения и рекомендации по использованию.",
      period: "срез " + genAt, filters: "фильтры страницы не применяются к печатному документу; содержимое берётся в текущем состоянии страницы",
      toc: [["1", "Управленческое резюме", "состав страницы"], ["2", "Методология", "как собран документ"], ["3", "Основная часть", "содержание, таблицы, списки"], ["4", "Диагностика и рекомендации", "выводы"], ["5", "Приложение", "разделы страницы"]]
    }));
    H.push(secHd("1", "Управленческое резюме", "для принятия решений"));
    H.push('<div class="pd-kpi-row pd-kpi-row-4">' +
      kpiCell("Разделов страницы (заголовки 2-го уровня)", nf(h2.length, 0), "всего заголовков: " + nf(P.heads.length, 0), "slate") +
      kpiCell("Таблиц на странице", nf(P.tables.length, 0), "строк данных: " + nf(tableRows, 0), "slate") +
      kpiCell("Списков / пунктов", nf(P.lists.length, 0) + " / " + nf(listItems, 0), "перечни и записи страницы", "slate") +
      kpiCell("Абзацев текста", nf(P.paras.length, 0), "слов в абзацах: около " + nf(words, 0) + " · внешних ссылок: " + nf(links, 0), "slate") +
      "</div>");
    var what = [], why = [], act = [];
    what.push("Страница «<b>" + esc(P.title || name) + "</b>» содержит " + nf(h2.length, 0) + " " + plural(h2.length, "раздел", "раздела", "разделов") + ", " + nf(P.tables.length, 0) + " " + plural(P.tables.length, "таблицу", "таблицы", "таблиц") + " и " + nf(listItems, 0) + " " + plural(listItems, "пункт", "пункта", "пунктов") + " списков.");
    P.paras.slice(0, 2).forEach(function (p) { what.push(p.length > 600 ? p.slice(0, 600) + "…" : p); });
    if (h2.length) why.push("Структура страницы: " + h2.slice(0, 12).map(function (h) { return "«" + esc(b3Short(h.text, 60)) + "»"; }).join(", ") + (h2.length > 12 ? " и др." : "") + ".");
    if (P.tables.length) why.push("Таблицы страницы: " + P.tables.slice(0, 6).map(function (t) { return "«" + esc(b3Short(t.caption || t.prevHead || "без названия", 50)) + "» — " + t.total + " " + plural(t.total, "строка", "строки", "строк"); }).join("; ") + ".");
    act.push("Использовать документ как сводку страницы на срез " + esc(genAt) + "; первоисточники проверять по ссылкам в таблицах и списках.");
    act.push("Для количественных выводов по новостям использовать профильные разделы: «Актуальный отчёт», «Новостная карта», «ОИ 5×5».");
    H.push(execStack(what, why, act));

    H.push(secHd("2", "Методология и охват данных", "как собран документ"));
    H.push(defsTable([
      ["Источник документа", "Содержимое текущей страницы в браузере на момент формирования: заголовки, абзацы, таблицы и списки. Элементы управления, меню, карта и скрипты в документ не включаются; снимки экрана не используются."],
      ["Раздел страницы", "Часть страницы под заголовком 2-го уровня."],
      ["Строк данных таблицы", "Число строк таблицы без строки заголовков. В документ переносится до 30 строк каждой таблицы; если строк больше, это указано под таблицей."],
      ["Числовой столбец", "Столбец, в котором не менее 70 % непустых значений — числа."],
      ["Срез", "Дата и время последнего обновления данных Контура (Минск, UTC+3)."],
      ["Источники, скрытые на страницах", "Ссылки на источники, которые на страницах Контура показываются скрытыми, в документе не раскрываются."]
    ]));

    H.push(secHd("3", "Основная часть: содержание страницы", "таблицы и списки"));
    var figN = 0;
    if (chart) {
      figN++;
      H.push(fig("Рис. " + figN, "«" + b3Short(chart.title, 70) + "»: " + chart.col, "до 15 строк таблицы" + (chart.total > 15 ? " из " + chart.total : ""), svgHBars(chart.rows.map(function (r) { return { label: r.label, value: r.value, color: C_AMB }; }), { labelW: 200 }), "Значения столбца «" + esc(chart.col) + "» по строкам таблицы страницы."));
    }
    var tno = 0, lno = 0, outCount = 0, MAXB = 420;
    var curHead = "";
    P.blocks.forEach(function (b) {
      if (outCount > MAXB) return;
      if (b.type === "h") {
        if (b.level === 1) return;
        curHead = b.text;
        H.push('<h3 class="pd-h3">' + esc(b.text) + "</h3>"); outCount++;
      } else if (b.type === "p") {
        H.push('<p class="pd-p">' + (b.html.length > 2500 ? b.html.slice(0, 2500) + "…" : b.html) + "</p>"); outCount++;
      } else if (b.type === "table") {
        tno++;
        H.push(tblCap("Таблица 3." + tno + ". " + (b.t.caption || b.t.prevHead || "Таблица страницы")));
        H.push(tbl2(b.t.cols, b.t.rows));
        if (b.t.total > b.t.rows.length) H.push('<p class="pd-p">Показаны первые ' + b.t.rows.length + " строк из " + b.t.total + ".</p>");
        outCount += b.t.rows.length;
      } else if (b.type === "list") {
        lno++;
        var lim = 40;
        H.push(tblCap("Таблица-перечень 3." + lno + ". " + (b.prevHead || "Список страницы") + " (" + b.items.length + " " + plural(b.items.length, "пункт", "пункта", "пунктов") + ")"));
        H.push(tbl2([{ t: "№", cls: "num", w: "6%" }, { t: "Пункт" }], b.items.slice(0, lim).map(function (x, i) { return [i + 1, x.length > 1500 ? x.slice(0, 1500) + "…" : x]; })));
        if (b.items.length > lim) H.push('<p class="pd-p">Показаны первые ' + lim + " пунктов из " + b.items.length + ".</p>");
        outCount += Math.min(lim, b.items.length);
      }
    });
    if (outCount > MAXB) H.push('<p class="pd-p"><b>Дальнейшее содержимое страницы сокращено для печатного документа.</b></p>');

    H.push(secHd("4", "Диагностика и рекомендации", "выводы по странице"));
    var diag = [];
    diag.push("<b>Состав.</b> " + (P.tables.length ? "Основная часть данных страницы представлена таблицами (" + P.tables.length + ")." : "Таблиц на странице нет; содержание представлено текстом и списками.") + (listItems ? " Списки содержат " + listItems + " " + plural(listItems, "пункт", "пункта", "пунктов") + "." : ""));
    if (h2.length) {
      var big = null;
      diag.push("<b>Структура.</b> Разделы страницы: " + h2.length + ".");
    }
    diag.push("<b>Актуальность.</b> Документ отражает страницу на срез " + esc(genAt) + " (Минск).");
    H.push(ulList(diag));
    H.push(ulList([
      "<b>Рекомендации.</b> При использовании сведений страницы учитывать дату среза и проверять первоисточники по ссылкам.",
      "<b>Прогноз.</b> Содержание справочных и методических страниц меняется редко; страницы с данными обновляются при каждой выгрузке Контура."
    ]));

    H.push(secHd("5", "Приложение: разделы страницы", "по порядку следования"));
    if (h2.length) H.push(tbl2([{ t: "№", cls: "num" }, { t: "Раздел страницы" }], h2.map(function (h, i) { return [i + 1, esc(h.text)]; })));
    else H.push('<p class="pd-p">Разделов с заголовками 2-го уровня на странице нет.</p>');
    H.push(endNote2(name, genAt, !!sec.closed));
    return H.join("\n");
  }

  REPORT_BUILDERS.news_map = { build: buildNewsMapReport, title: "Аналитический отчёт: Новостная карта" };
  REPORT_BUILDERS.news_map_text = { build: buildGenericReport, title: "Аналитический отчёт: Новостная карта (текстовая версия)" };
  REPORT_BUILDERS.karta_reestra = { build: buildRegistryMapReport, title: "Аналитический отчёт: Карта реестра" };
  REPORT_BUILDERS.graf_svyazej = { build: buildGraphReport, title: "Аналитический отчёт: Граф связей" };
  REPORT_BUILDERS.oi_5x5_matrica = { build: buildOiReport, title: "Аналитический отчёт: ОИ 5×5" };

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
    var html = null;
    if (b) { try { html = b.build(sec, info); } catch (e) { html = null; } }
    /* t367u3: если генератора раздела нет или данных нет — единый структурированный документ по содержимому страницы (прежний режим «снимок интерфейса + текст» больше не используется) */
    if (!html) { try { html = buildGenericReport(sec, info); } catch (e2) { html = null; } }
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
