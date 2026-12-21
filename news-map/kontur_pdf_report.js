/* КОНТУР - I-OSINT BY — единый модуль формирования PDF-отчёта раздела (t360u, © 2026 GREEN-CBR) */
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

  function preparePrint() {
    if (isSectionLocked()) return false;
    var sec = detectSection();
    var info = getAsofInfo();
    ensurePrintHeaderFooter(sec, info);
    snapshotCanvases();
    expandDetailsForPrint();

    if (origTitle === null) origTitle = document.title;
    document.title = "KONTUR_" + sec.slug + "_" + info.ymd;
    return true;
  }

  function cleanupPrint() {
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
    getAsofInfo: getAsofInfo
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountButton);
  } else {
    mountButton();
  }
})();
