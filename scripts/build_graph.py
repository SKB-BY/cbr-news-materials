#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# © 2026 GREEN-CBR. Все права защищены. Разработчик — GREEN-CBR. Лицензия: LICENSE в корне репозитория.
"""t171u: граф связей «Контура» (graph/) — только из уже публичных файлов среза.

Вход: каталоги ROOT1 [ROOT2 …] по порядку (первый, где файл есть; staging → templates → repo):
  map/data.js (MAP_DATA: узлы реестра, внешние узлы, аналитические связи с URL источника)
  map/contour.js (REG_CONTOUR: узлы node_links t167u-links-2, их материалы, связи контура между узлами)
  darpa-programs/data/darpa_programs.csv, darpa_orgs.csv, darpa_program_orgs.csv
  news-map/entities.json, news-map/relations.json (персоны и их связи с узлами)
t234u: свежая сборка дополняет учётную книгу graph_ledger/ledger.json (накопление, даты первого/последнего появления,
выбывшие узлы и связи сохраняются с act=false); метка среза — _data/asof.json первого каталога.
Выход OUT: graph_data.js (window.CBR_GRAPH), graph.json, graph.graphml (весь граф), registry.graphml (весь реестр).

Правила:
  * t167u: связь — только реальная (основание с URL: реестр, DARPA, цитаты контура). «Названы в одном материале»
    (совместное упоминание) НЕ включается: заготовка ниже выключена (COMENTION_ENABLED = False, решение GREEN t169s969).
  * DARPA: все программы каталога — узлы; связь программа→организация только при evidence_url; программа→DARPA — по darpa_url.
  * Персоны: только из публичных материалов контура (entities.json), без контактов; узел — если есть связь
    с узлом графа (сопоставление по имени или алиасу, точное после нормализации).
Только стандартная библиотека.
"""
import csv, hashlib, json, os, re, sys, unicodedata
from datetime import datetime, timezone, timedelta
from pathlib import Path
from xml.sax.saxutils import escape as xesc, quoteattr

VERSION = "t234u-graph-2"
COPY = "© 2026 GREEN-CBR. Все права защищены. Разработчик — GREEN-CBR"
COMENTION_ENABLED = False   # GREEN t169s969: тип «названы в одном материале» не включать
MINSK = timezone(timedelta(hours=3))
csv.field_size_limit(10 ** 8)

LINK_TYPES = {"contract": "контракт (реестр)", "partner": "партнёрство (реестр)", "structure": "структура (реестр)",
              "ubo": "бенефициар (реестр)", "customer": "заказчик (реестр)",
              "eu_owner": "бенефициар / руководитель (санкции ЕС)",
              "eu_holding": "входит в холдинг / группу (санкции ЕС)",
              "eu_shared_addr": "общий юрадрес (санкции ЕС)",
              "eu_vessel": "капитан / оператор судна (санкции ЕС)"}
DARPA_ROLES = {"performer": "исполнитель программы DARPA", "performer (grant)": "исполнитель по гранту DARPA",
               "prime": "головной исполнитель DARPA", "SETA": "SETA-поддержка DARPA", "grew-from": "выросла из программы DARPA"}


def js_obj(p):
    t = Path(p).read_text(encoding="utf-8")
    t = t[t.index("=") + 1:].strip()
    if t.endswith(";"):
        t = t[:-1]
    return json.loads(t)


sys.path.insert(0, str(Path(__file__).resolve().parent))
try:
    from countries_ref import normalize_country as _norm_country
except Exception:
    def _norm_country(s): return (s or '').strip()


def norm(s):
    s = unicodedata.normalize("NFKC", s or "").lower().replace("ё", "е")
    s = re.sub(r"[«»\"'“”„()\[\],.]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def find(roots, rel):
    for r in roots:
        p = Path(r) / rel
        if p.exists():
            return p
    raise FileNotFoundError(rel)


# ---- t234u (GREEN): накопление графа между выгрузками. Свежая сборка из данных среза ДОПОЛНЯЕТ учётную книгу
# (graph_ledger/ledger.json на сервере, вне репозитория): новые узлы и связи добавляются с датой первого появления,
# уже виденные получают дату последнего появления, пропавшие из свежих данных НЕ удаляются — остаются в графе
# с пометкой act=false (в последнем срезе не найдены) и прежними датами. Источник истины для связи — тот же URL-основание.
LEDGER_KEEP_SLICES = 60


def sealed_dir():
    """t302u: непубличные файлы выгрузки контура (российские юрлица, слияния) — public-export/map-inputs/pub на сервере."""
    p = os.environ.get("CBR_T302U_SEALED")
    p = Path(p) if p else Path(__file__).resolve().parent.parent.parent / "map-inputs" / "pub"
    return p if (p / "entities_sealed.json").exists() else None


def ledger_path():
    p = os.environ.get("CBR_GRAPH_LEDGER")
    return Path(p) if p else Path(__file__).resolve().parent.parent.parent / "graph_ledger" / "ledger.json"


def slice_info(roots):
    """Метка среза выгрузки (как в assets/asof.js): _data/asof.json первого каталога; иначе текущее время."""
    for r in roots:
        p = Path(r) / "_data" / "asof.json"
        if p.exists():
            try:
                lab = json.loads(p.read_text(encoding="utf-8")).get("as_of") or ""
                d = datetime.strptime(lab, "%d.%m.%Y %H:%M")
                return lab, d.strftime("%Y-%m-%d %H:%M")
            except Exception:
                pass
    d = datetime.now(MINSK)
    return d.strftime("%d.%m.%Y %H:%M"), d.strftime("%Y-%m-%d %H:%M")


def edge_key(e, seen):
    base = [e["g"], e["s"], e["t"], e.get("type") or ""]
    if e["g"] != "контур":   # у связей контура основание-URL меняется с новыми материалами — ключ без URL
        base.append(e.get("url") or "")
    k = hashlib.sha1("|".join(base).encode("utf-8")).hexdigest()[:16]
    n = seen.get(k, 0)
    seen[k] = n + 1
    return k if n == 0 else "%s.%d" % (k, n)


def accumulate(nodes, edges, sl_label, sl_iso):
    """nodes: dict id→узел (свежие), edges: список свежих связей. Возвращает (узлы, связи, сведения, учётная книга)."""
    lp = ledger_path()
    L = {"since": sl_label, "since_iso": sl_iso, "nodes": {}, "edges": {}, "slices": []}
    if lp.exists():
        try:
            L = json.loads(lp.read_text(encoding="utf-8"))
        except Exception as ex:
            raise SystemExit("graph ledger не читается: %s" % str(ex)[:120])
    prevs = [s for s in L.get("slices") or [] if s.get("iso") != sl_iso]
    prev = prevs[-1] if prevs else None
    LN, LE = L["nodes"], L["edges"]
    # t374u2: перенести прежние связи сценариев в допустимую группу, сохранив даты
    for _lk in list(LE):
        _lr = LE[_lk]
        _le = _lr.get("rec") or {}
        if _le.get("g") == "сценарии" and _le.get("type") == "военная агрессия / угроза":
            _le = dict(_le)
            _le["g"] = "контур"
            if not str(_le.get("url") or "").startswith("http"):
                _le["url"] = "https://skb-by.github.io/cbr-news-materials/forecast/#scenarios"
            if not str(_le.get("basis") or "").startswith("Сценарии прогноза. "):
                _le["basis"] = "Сценарии прогноза. " + str(_le.get("basis") or "")
            _nk = edge_key(_le, {})
            del LE[_lk]
            _nr = dict(_lr, rec=_le)
            if _nk in LE:
                _ex = LE[_nk]
                _first = min(_ex["first"], _nr["first"])
                if _nr["last"] > _ex["last"]:
                    _ex = _nr
                LE[_nk] = dict(_ex, first=_first)
            else:
                LE[_nk] = _nr
    seen, fresh_keys = {}, {}
    for nid, n in nodes.items():
        old = LN.get(nid)
        LN[nid] = {"first": old["first"] if old else sl_iso, "last": sl_iso, "rec": n}
    for e in edges:
        k = edge_key(e, seen)
        fresh_keys[k] = e
        old = LE.get(k)
        LE[k] = {"first": old["first"] if old else sl_iso, "last": sl_iso, "id": e["id"], "rec": e}
    out_n, out_e = [], []
    for nid, r in LN.items():
        n = dict(r["rec"])
        n.update(first=r["first"], last=r["last"], act=(r["last"] == sl_iso))
        out_n.append(n)
    for k, r in LE.items():
        e = dict(r["rec"])
        e["id"] = r["id"] if r["last"] == sl_iso else "arc:" + k
        e.update(first=r["first"], last=r["last"], act=(r["last"] == sl_iso))
        out_e.append(e)
    info = {"slice": sl_label, "slice_iso": sl_iso, "ledger_since": L.get("since"), "prev": prev,
            "active_nodes": sum(1 for n in out_n if n["act"]), "active_edges": sum(1 for e in out_e if e["act"]),
            "archived_nodes": sum(1 for n in out_n if not n["act"]), "archived_edges": sum(1 for e in out_e if not e["act"]),
            "new_nodes": sum(1 for n in out_n if n["first"] == sl_iso and sl_iso != L.get("since_iso")),
            "new_edges": sum(1 for e in out_e if e["first"] == sl_iso and sl_iso != L.get("since_iso"))}
    return out_n, out_e, info, L


def ledger_save(L, info, nodes_total, edges_total):
    sl = [s for s in L.get("slices") or [] if s.get("iso") != info["slice_iso"]]
    sl.append({"iso": info["slice_iso"], "slice": info["slice"], "nodes": nodes_total, "edges": edges_total,
               "active_nodes": info["active_nodes"], "active_edges": info["active_edges"]})
    L["slices"] = sl[-LEDGER_KEEP_SLICES:]
    lp = ledger_path()
    lp.parent.mkdir(parents=True, exist_ok=True)
    if lp.exists():
        (lp.parent / "ledger.prev.json").write_bytes(lp.read_bytes())
    tmp = lp.with_suffix(".tmp")
    tmp.write_text(json.dumps(L, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, lp)




# ---- t303u (17.12.2026, HSBC-46): ручные слияния узлов с подписью ключом «Аналитики» (@uavs_news_bot /merge_nodes).
# Правила — graph_ledger/node_merges.sqlite (node_merges.py рядом с учётной книгой). Применяются ПОВЕРХ готового графа
# (учётная книга не переписывается — откат слияния возвращает граф как был). Нет базы/модуля — без изменений.  t303u-merge
def _t303u_merges(all_n, all_e):
    try:
        import importlib.util
        p = Path(os.environ.get("CBR_NODE_MERGES_PY") or (Path(__file__).resolve().parent.parent.parent / "graph_ledger" / "node_merges.py"))
        if not p.exists():
            return all_n, all_e, 0
        spec = importlib.util.spec_from_file_location("node_merges_t303u", p)
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        return m.apply_to_graph(all_n, all_e)
    except Exception as ex:   # слияния не должны ломать выгрузку
        print("t303u: ручные слияния не применены: %s" % str(ex)[:200], file=sys.stderr)
        return all_n, all_e, 0


def build(roots):
    md = js_obj(find(roots, "map/data.js"))
    rc = js_obj(find(roots, "map/contour.js"))
    nodes, edges = {}, []

    def add_node(nid, **kw):
        if "country" in kw:
            kw["country"] = _norm_country(kw["country"])
        if nid not in nodes:
            nodes[nid] = dict(id=nid, **kw)
        elif not nodes[nid].get("country") and kw.get("country"):
            nodes[nid]["country"] = kw["country"]
        return nodes[nid]

    # 1) узлы реестра и node_links (map/contour.js — тот же набор, что на «Карте реестра»)
    regd = {n["id"]: n for n in md["nodes"]}
    for nid, v in rc["nodes"].items():
        r = regd.get(nid, {})
        add_node(nid, label=v.get("name") or nid, kind=v.get("kind") or "", country=v.get("country") or r.get("country") or "",
                 src=v.get("src") or "", n=len(v.get("it") or []), url=r.get("url") or "",
                 role=r.get("role_focus") or "", reg=bool(r))
    for x in md.get("external") or []:
        add_node(x["id"], label=x.get("name") or x["id"], kind="external", country=x.get("country") or "",
                 src="реестр (внешний узел)", n=0, url="", role=x.get("note") or "", reg=False)
    # t300u (16.12.2026): все узлы Карты реестра (map/data.js), даже если их нет в map/contour.js
    for x in md.get("nodes") or []:
        add_node(x["id"], label=x.get("name") or x["id"], kind=x.get("kind") or "company", country=x.get("country") or "",
                 src="реестр", n=0, url=x.get("url") or "", role=x.get("role_focus") or "", reg=True)
    byname = {}
    for nid, n in nodes.items():
        byname.setdefault(norm(n["label"]), nid)

    # 2) аналитические связи реестра (map/data.js links: basis + URL источника)
    for i, l in enumerate(md.get("links") or []):
        if l["from"] in nodes and l["to"] in nodes and l.get("source"):
            edges.append(dict(id="reg:%d" % i, s=l["from"], t=l["to"], type=LINK_TYPES.get(l["type"], l["type"]),
                              g="реестр", basis=l.get("basis") or "", url=l["source"], date="", n=1))

    # 3) связи контура между узлами (REG_CONTOUR.rels, оба конца — узлы), с Окрасом связи
    # t197u волна 3: у связи — коды ОИ 5×5 (текущие), сферы, число разных доменов-источников и даты по материалам-основаниям
    rcu = {}
    for v in (rc.get("items") or {}).values():
        if isinstance(v, list) and len(v) > 7 and v[2]:
            rcu[v[2]] = v

    def ev_meta(ev):
        oi, sp, dom, ds = set(), set(), set(), []
        for x in ev:
            it = rcu.get(x[0])
            if it:
                c = it[6] or it[5]
                if c:
                    oi.add(c)
                for q in it[7] or []:
                    if q and q[0]:
                        sp.add(q[0])
            m = re.match(r"https?://(?:www\.)?([^/]+)", x[0] or "")
            if m:
                dom.add(m.group(1).lower())
            if x[1]:
                ds.append(str(x[1])[:10])
        return dict(oi=sorted(oi), sp=sorted(sp), nd=len(dom), d0=min(ds) if ds else "", d1=max(ds) if ds else "")
    for i, r in enumerate(rc.get("rels") or []):
        if r.get("a") in nodes and r.get("b") in nodes:
            ev = [[e[0], e[1], e[2]] for e in (r.get("ev") or [])[:5]]
            if not ev:
                continue
            edges.append(dict(id="ctr:%d" % i, s=r["a"], t=r["b"], type=r.get("t") or "", g="контур",
                              basis="цитаты из материалов (контур)", url=ev[0][0], date=r.get("d") or "",
                              n=r.get("n") or len(ev), s2=r.get("s2"), s1=r.get("s1"), ev=ev, **ev_meta(r.get("ev") or [])))

    # 4) DARPA: все программы — узлы; программа→DARPA по darpa_url; программа→организация по evidence_url
    progs = list(csv.DictReader(open(find(roots, "darpa-programs/data/darpa_programs.csv"), encoding="utf-8")))
    orgs = {o["id"]: o for o in csv.DictReader(open(find(roots, "darpa-programs/data/darpa_orgs.csv"), encoding="utf-8"))}
    darpa = "darpa" if "darpa" in nodes else None
    for p in progs:
        pid = "darpa-prog:" + p["id"]
        add_node(pid, label=(p.get("short") or p["id"]) + ((" — " + p["official_name"]) if p.get("official_name") and p.get("official_name") != p.get("short") else ""),
                 kind="darpa-program", country="США", src="DARPA", n=int(p.get("news_count") or 0),
                 url=p.get("darpa_url") or "", role=(p.get("office") or "") + ((" · " + p["status"]) if p.get("status") else ""),
                 reg=False, page="../darpa-programs/programs/%s/" % p["id"])
        if darpa and p.get("darpa_url"):
            edges.append(dict(id="dprog:" + p["id"], s=pid, t=darpa, type="программа DARPA", g="DARPA",
                              basis="страница программы на darpa.mil" + ((" · офис " + p["office"]) if p.get("office") else ""),
                              url=p["darpa_url"], date="", n=1))
    omap = {}
    try:   # t302u: «GENERAL ATOMICS AERONAUTICAL SYSTEMS, INC.» = узел «General Atomics Aeronautical Systems»
        from t293u_norm import org_key as _ok
    except Exception:
        _ok = None
    okidx = {}
    if _ok:
        for nid, n in nodes.items():
            if n["kind"] not in ("person", "darpa-program", "external") and not nid.startswith("darpa-org:"):
                k = _ok(n["label"])
                if len(k) >= 5:
                    okidx.setdefault(k, set()).add(nid)
    _used_po = {}
    for oid, o in orgs.items():
        if oid in nodes:
            omap[oid] = oid
        elif norm(o.get("name")) in byname:
            omap[oid] = byname[norm(o.get("name"))]
        elif _ok and len(okidx.get(_ok(o.get("name") or ""), ())) == 1:
            omap[oid] = next(iter(okidx[_ok(o.get("name") or "")]))
            _used_po[oid] = omap[oid]
    # t302u: если на узел уже сведена другая организация DARPA — не сливать (иначе пары программа–исполнитель схлопнутся)
    _tc = {}
    for oid, t_ in omap.items():
        _tc[t_] = _tc.get(t_, 0) + 1
    for oid, t_ in list(_used_po.items()):
        if _tc.get(t_, 0) > 1:
            omap.pop(oid, None)
    for i, r in enumerate(csv.DictReader(open(find(roots, "darpa-programs/data/darpa_program_orgs.csv"), encoding="utf-8"))):
        if not r.get("evidence_url"):
            continue
        pid = "darpa-prog:" + r["program_id"]
        if pid not in nodes:
            continue
        oid = r["org_id"]
        nid = omap.get(oid)
        if not nid:
            o = orgs.get(oid, {})
            nid = "darpa-org:" + oid
            add_node(nid, label=o.get("name") or oid, kind="research" if "research" in (r.get("entity_type") or o.get("entity_type") or "") else "company",
                     country="", src="DARPA (организация)", n=int(o.get("news_count") or 0), url="",
                     role=(o.get("listing_status") or "") + ((" · " + o["parent"]) if o.get("parent") else ""), reg=False)
        edges.append(dict(id="dpo:%d" % i, s=pid, t=nid, type=DARPA_ROLES.get(r.get("role"), r.get("role") or ""), g="DARPA",
                          basis=r.get("note") or "", url=r["evidence_url"], date=r.get("evidence_date") or "", n=1))

    # 5) персоны: только публичные лица из публичных материалов; связь — из relations.json с цитатами
    ents = {e["id"]: e for e in json.loads(find(roots, "news-map/entities.json").read_text(encoding="utf-8"))}
    # t302u (GREEN 17.12.2026): российские юрлица и их связи — только в закрытом ключом графе (непубличные файлы выгрузки)
    sealed_rels, MERGES, MSIG = [], {}, {}
    _sp = sealed_dir()
    try:
        if _sp:
            for e in json.loads((_sp / "entities_sealed.json").read_text(encoding="utf-8")):
                ents.setdefault(e["id"], e)
            sealed_rels = json.loads((_sp / "relations_sealed.json").read_text(encoding="utf-8"))
            _mj = json.loads((_sp / "merges_sealed.json").read_text(encoding="utf-8"))
            MERGES, MSIG = _mj.get("map") or {}, _mj.get("sig") or {}
    except Exception as _ex:
        print("t302u sealed: " + str(_ex)[:200], file=sys.stderr)
    # t302u: сопоставление организации с узлом графа по вариантам названия (основа до « — », сокращение в скобках,
    # без орг.-правовой формы и кавычек) — «Госкомвоенпром» -> узел реестра goskomvoenprom, а не отдельный узел
    try:
        from t293u_norm import variants_keys as _vk
    except Exception:
        _vk = lambda x: set()
    vidx = {}
    for nid, n in nodes.items():
        if n["kind"] in ("person", "darpa-program"):
            continue
        for k in _vk(n["label"]) | {norm(n["label"].split(" — ")[0])}:
            vidx.setdefault(k, set()).add(nid)
    def ent_node(eid):
        if "c:" + eid in nodes:
            return "c:" + eid
        e = ents.get(eid) or {}
        for nm in [e.get("name")] + list(e.get("aliases") or []):
            if nm and norm(nm) in byname and nodes[byname[norm(nm)]]["kind"] != "person":
                return byname[norm(nm)]
        for nm in [e.get("name")] + list(e.get("aliases") or []):
            hits = set()
            for k in (_vk(nm or "") | {norm((nm or "").split(" — ")[0])}) - {""}:
                hits |= vidx.get(k, set())
            if len(hits) == 1:
                return next(iter(hits))
        # t301u (17.12.2026): организация лица из контура (компания/организация с цитатой) — свой узел, если её нет в реестре/контуре карты
        if e.get("type") in ("компания", "организация") and e.get("name"):
            nid = "c:" + eid
            add_node(nid, label=e.get("name"), kind="company" if e.get("type") == "компания" else "agency",
                     country=e.get("country") or ("Россия" if e.get("ru") else ""),
                     src="контур (организация лица)", n=int(e.get("items") or 0), url="", role="", reg=False)
            byname.setdefault(norm(e.get("name")), nid)
            for k in _vk(e.get("name")):
                vidx.setdefault(k, set()).add(nid)
            return nid
        return None
    persons = 0
    for r in json.loads(find(roots, "news-map/relations.json").read_text(encoding="utf-8")) + sealed_rels:
        fa, fb = ents.get(r["from"], {}), ents.get(r["to"], {})
        pe, other = (fa, r["to"]) if fa.get("type") == "персона" else ((fb, r["from"]) if fb.get("type") == "персона" else (None, None))
        if not pe:
            continue
        if ents.get(other, {}).get("type") == "персона":
            on = "person:" + other if other in ents else None
        else:
            on = ent_node(other)
        ev = [[e.get("url") or "", (e.get("published_at") or "")[:16].replace("T", " "), e.get("quote") or ""] for e in (r.get("evidence") or [])[:5]]
        ev = [e for e in ev if e[0]]
        if not on or not ev:
            continue
        pid = "person:" + pe["id"]
        if pid not in nodes:
            add_node(pid, label=pe.get("name") or pe["id"], kind="person", country=pe.get("country") or "",
                     src="контур (персона)", n=int(pe.get("items") or 0), url="", role="", reg=False)
            persons += 1
        if on.startswith("person:") and on not in nodes:
            o = ents[other]
            add_node(on, label=o.get("name") or other, kind="person", country=o.get("country") or "",
                     src="контур (персона)", n=int(o.get("items") or 0), url="", role="", reg=False)
            persons += 1
        s = r.get("sentiment") or {}
        a, b = ("person:" + r["from"], on) if fa.get("type") == "персона" else (on, "person:" + r["to"])
        edges.append(dict(id="per:" + r["id"], s=a, t=b, type=r.get("type") or "", g="контур",
                          basis="цитаты из материалов (контур)", url=ev[0][0], date=r.get("event_date") or "",
                          n=r.get("evidence_count") or len(ev), s2=s.get("score_pm2"), s1=s.get("score_pm1"), ev=ev,
                          **ev_meta(ev)))  # t197u-w3: oi/sp/nd/d0/d1 и у связей персон

    # 5b) t356u (21.12.2026): подтверждённые связи санкций ЕС (пакеты 1-22, РФ и РБ)
    for _eud in (Path("/agg/eu_sanctions"), Path("/data/setup/news-aggregator/eu_sanctions")):
        _egp = _eud / "eu_sanctions_graph.json"
        if _egp.exists():
            try:
                _eg = json.loads(_egp.read_text(encoding="utf-8"))
                _eu_idmap = {}
                for _en in _eg.get("nodes", []):
                    _lbl = _en.get("label") or _en["id"]
                    _ex_id = byname.get(norm(_lbl)) if _en.get("kind") != "person" else None
                    if _ex_id and _ex_id in nodes:
                        _eu_idmap[_en["id"]] = _ex_id
                    else:
                        _nid = "eu:" + _en["id"]
                        _eu_idmap[_en["id"]] = _nid
                        _ek = _en.get("kind")
                        _mk = "person" if _ek == "person" else ("vessel" if _ek == "vessel" else "company")
                        add_node(_nid, label=_lbl, kind=_mk, country=_en.get("country") or "",
                                 src="санкции ЕС", n=1, url=_en.get("url") or "https://sanctionsmap.eu/",
                                 role=_en.get("role") or "", reg=False)
                for _i, _ee in enumerate(_eg.get("edges", [])):
                    _sa = _eu_idmap.get(_ee["a"])
                    _tb = _eu_idmap.get(_ee["b"])
                    if _sa and _tb and _sa != _tb:
                        edges.append(dict(
                            id="eu:" + str(_i), s=_sa, t=_tb,
                            type=LINK_TYPES.get(_ee.get("type"), _ee.get("type") or "санкции ЕС"),
                            g="санкции ЕС",
                            basis=_ee.get("basis") or "Официальный журнал ЕС",
                            url=_ee.get("url") or "https://sanctionsmap.eu/",
                            date="", n=1, s2=None, s1=None, ev=[],
                        ))
            except Exception as _ege:
                print("t356u eu_sanctions graph warning:", str(_ege)[:200], file=sys.stderr)
            break

    # 6) заготовка «названы в одном материале» — выключена
    if COMENTION_ENABLED:  # pragma: no cover
        raise SystemExit("COMENTION_ENABLED: тип не утверждён GREEN")

    # t300u (16.12.2026): дедупликация графа по тем же правилам, что Карта реестра — узлы с пометкой dup в map/contour.js
    # (слитые t293u/t295u) не показываются отдельно, их связи переносятся на основной узел; петли и повторы убираются.
    DUP = {}
    for nid, v in rc["nodes"].items():
        d = v.get("dup")
        if d and d != nid:
            DUP[nid] = d
    def _canon(x):
        seen_ = set()
        while x in DUP and x not in seen_:
            seen_.add(x); x = DUP[x]
        return x
    # t302u: узлы, слитые в контуре (t301u/t302u, с подписью), и организации лиц, совпавшие с узлом реестра, —
    # не отдельные узлы (в т.ч. в учётной книге прошлых срезов); узлы Карты реестра (map/contour.js) не трогаются
    def _t302_target(x):
        if x in rc["nodes"]:
            return None
        if x.startswith("darpa-org:") and x not in nodes:
            t_ = omap.get(x[10:])
            return t_ if t_ and t_ in nodes else None
        if x.startswith("person:"):
            k = MERGES.get(x[7:])
            return ("person:" + k) if k and k != x[7:] else None
        if x.startswith("c:"):
            eid = x[2:]
            k = MERGES.get(eid, eid)
            if k in ents:
                t_ = ent_node(k)
                return t_ if t_ and t_ != x else None
        return None
    _lp = ledger_path()
    _cand = set(nodes)
    _llab = {}
    try:
        if _lp.exists():
            for _k, _v in json.loads(_lp.read_text(encoding="utf-8")).get("nodes", {}).items():
                _cand.add(_k); _llab[_k] = ((_v.get("rec") or {}).get("label") or "")
    except Exception:
        pass
    T302 = {}
    for x in _cand:
        if x in DUP:
            continue
        t_ = _t302_target(x)
        if t_:
            DUP[x] = t_; T302[x] = t_
    # сведения о слиянии (кто слит, основание, подпись) — у основного узла
    for d_, t_ in T302.items():
        tn = nodes.get(_canon(t_))
        if tn is not None:
            sg = MSIG.get(d_.split(":", 1)[1], {})
            tn.setdefault("mg", [])
            if len(tn["mg"]) < 12:
                tn["mg"].append([d_, sg.get("dup_name") or (nodes.get(d_) or {}).get("label") or _llab.get(d_) or d_, sg.get("reason") or "совпадение с узлом реестра",
                                 sg.get("signed_by") or "auto:t302u"])
    dd_nodes = sum(1 for nid in list(nodes) if _canon(nid) != nid)
    for nid in list(nodes):
        if _canon(nid) != nid:
            nodes.pop(nid, None)
    dd_edges, dd_loops, _seen_e = 0, 0, set()
    _out_e = []
    for e in edges:
        e = dict(e)
        e["s"], e["t"] = _canon(e["s"]), _canon(e["t"])
        if e["s"] == e["t"]:
            dd_loops += 1
            continue
        k_ = (e["g"], frozenset((e["s"], e["t"])) if e["g"] != "контур" else (e["s"], e["t"]), e.get("type") or "")
        if k_ in _seen_e:
            dd_edges += 1
            continue
        _seen_e.add(k_)
        if e["s"] in nodes and e["t"] in nodes:
            _out_e.append(e)
    edges = _out_e

    # t376u: отражение активных связок «агрессор -> страна-цель» из модуля сценариев (forecast/scenarios.json)
    try:
        # t374u2: сборка идёт в контейнере cbr-public-export, где корень агрегатора — /agg
        _sc_path = None
        for _sc_cand in (Path("/agg/forecast/scenarios.json"), Path("/data/setup/news-aggregator/forecast/scenarios.json")):
            if _sc_cand.exists():
                _sc_path = _sc_cand
                break
        if _sc_path is not None:
            _sc_d = json.loads(_sc_path.read_text(encoding="utf-8"))
            for _ci, _card in enumerate(_sc_d.get("countries") or []):
                _tgt = (_card.get("country") or "").strip()
                _att = (_card.get("attacker") or "").strip()
                if not _tgt or not _att or _att.startswith("Источник угрозы"):
                    continue
                _tid = byname.get(norm(_tgt)) or ("scenario_country:" + norm(_tgt))
                _aid = byname.get(norm(_att)) or ("scenario_country:" + norm(_att))
                if _tid == _aid:
                    continue
                add_node(_tid, label=_tgt, kind="country", country=_tgt, src="сценарии прогноза",
                         n=int(_card.get("items_14d") or 1), url="../forecast/#scenarios",
                         role="страна-цель (" + (_card.get("stage") or "") + ")", reg=False)
                add_node(_aid, label=_att, kind="country", country=_att, src="сценарии прогноза",
                         n=int(_card.get("items_14d") or 1), url="../forecast/#scenarios",
                         role="источник угрозы / агрессор", reg=False)
                _h7s = ((_card.get("horizons") or {}).get("7d") or {}).get("scenarios") or []
                _top7 = max(_h7s, key=lambda x: x.get("prob_pct", 0)) if _h7s else {}
                _basis = (
                    f"Стадия: {_card.get('stage','')}; 7 сут: {_top7.get('title','')} ({_top7.get('prob_pct',0)}%); "
                    f"материалов за 14 сут: {_card.get('items_14d',0)}"
                )
                # t197u-w3: ОИ, сферы, число доменов и даты по опубликованным материалам сценария
                _sc_ev = {}
                for _ch in _card.get("chain") or []:
                    for _ev in _ch.get("evidence") or []:
                        if isinstance(_ev, dict) and str(_ev.get("url") or "").startswith("http"):
                            _sc_ev.setdefault(_ev["url"], _ev)
                _sc_list = []
                _asof = datetime.strptime(_sc_d["as_of"], "%Y-%m-%d") if _sc_d.get("as_of") else datetime.now(MINSK).replace(tzinfo=None)
                for _u, _ev in _sc_ev.items():
                    _day = ""
                    _m = re.match(r"(\d{2})\.(\d{2}) ", str(_ev.get("published_at") or ""))
                    if _m:
                        try:
                            _dt = datetime(_asof.year, int(_m.group(2)), int(_m.group(1)))
                            if _dt.date() > _asof.date():
                                _dt = datetime(_asof.year - 1, int(_m.group(2)), int(_m.group(1)))
                            _day = _dt.strftime("%Y-%m-%d")
                        except ValueError:
                            pass
                    _sc_list.append([_u, _day, _ev.get("title") or ""])
                _sc_meta = ev_meta(_sc_list)
                _sc_meta["oi"] = sorted(set(_sc_meta["oi"]) | {str(_ev["oi_code"]) for _ev in _sc_ev.values() if _ev.get("oi_code")})
                edges.append(dict(
                    **_sc_meta,
                    id="sc:%d" % _ci,
                    s=_aid,
                    t=_tid,
                    type="военная агрессия / угроза",
                    g="контур",
                    basis="Сценарии прогноза. " + _basis,
                    url="https://skb-by.github.io/cbr-news-materials/forecast/#scenarios",
                    date=_sc_d.get("as_of") or "",
                    n=int(_card.get("items_14d") or 1),
                ))
    except Exception:
        pass

    # t234u: накопление — свежие узлы и связи дополняют учётную книгу, выбывшие не теряются
    sl_label, sl_iso = slice_info(roots)
    all_n, all_e, acc, ledger = accumulate(nodes, edges, sl_label, sl_iso)
    # t300u: слитые дубли, оставшиеся в учётной книге от прошлых срезов, тоже не показываются
    all_n = [n for n in all_n if _canon(n["id"]) == n["id"]]
    # t301u: персоны, слитые фонетической сверкой или удалённые как мусор (нет в news-map/entities.json), из книги не показываются
    all_n = [n for n in all_n if not (n["id"].startswith("person:") and n["id"][7:] not in ents)]
    _ids_ok = {n["id"] for n in all_n}
    _keep_e, _seen_a = [], set()
    # t302u: связь, переадресованная слиянием, не дублирует уже существующую связь той же пары и типа
    for e in all_e:
        if (_canon(e["s"]), _canon(e["t"])) == (e["s"], e["t"]):
            _seen_a.add((e["g"], e["s"], e["t"], e.get("type") or ""))
    for e in all_e:
        s_, t_ = _canon(e["s"]), _canon(e["t"])
        if s_ == t_ or s_ not in _ids_ok or t_ not in _ids_ok:
            continue
        if (s_, t_) != (e["s"], e["t"]):
            e = dict(e, s=s_, t=t_)
            ka = (e["g"], s_, t_, e.get("type") or "")
            if ka in _seen_a:
                continue
            _seen_a.add(ka)
        _keep_e.append(e)
    all_e = _keep_e
    all_n, all_e, _t303u_n = _t303u_merges(all_n, all_e)   # t303u-merge: ручные слияния (подпись ключом)
    # t300u: новые с прошлого среза (как на Карте реестра) — узлы и связи, впервые появившиеся в этом срезе
    _prev = (acc.get("prev") or {}).get("iso")
    for n in all_n:
        n["nw"] = bool(_prev and n.get("first") == sl_iso and n.get("first") != _prev)
    for e in all_e:
        e["nw"] = bool(_prev and e.get("first") == sl_iso and e.get("first") != _prev)
    deg = {}
    for e in all_e:
        deg[e["s"]] = deg.get(e["s"], 0) + 1
        deg[e["t"]] = deg.get(e["t"], 0) + 1
    for n in all_n:
        n["deg"] = deg.get(n["id"], 0)
    edges = all_e
    nodes = {n["id"]: n for n in all_n}
    # t299u: после дедупликации t300u счётчики активных/архивных — по итоговому графу (иначе meta расходится с данными)
    acc = dict(acc, active_nodes=sum(1 for n in all_n if n.get("act")), active_edges=sum(1 for e in all_e if e.get("act")),
               archived_nodes=sum(1 for n in all_n if not n.get("act")), archived_edges=sum(1 for e in all_e if not e.get("act")))
    meta = {"version": VERSION, "links_version": rc.get("links_version"), "oi_as_of": rc.get("oi_as_of"),
            "built_at": datetime.now(MINSK).isoformat(timespec="seconds"), "copyright": COPY,
            "rule": "t167u: связь только при реальной связи (основание с URL); совместные упоминания не включены",
            "counts": {"nodes": len(nodes), "edges": len(edges), "persons": sum(1 for n in nodes.values() if n["kind"] == "person"),
                       "darpa_programs": sum(1 for n in nodes.values() if n["kind"] == "darpa-program")}}
    hist = [dict(s) for s in (ledger.get("slices") or []) if s.get("iso") != sl_iso][-7:]
    hist.append({"iso": sl_iso, "slice": sl_label, "nodes": len(nodes), "edges": len(edges),
                 "active_nodes": acc["active_nodes"], "active_edges": acc["active_edges"]})
    meta.update(slice=sl_label, slice_iso=sl_iso, ledger_since=acc["ledger_since"], prev=acc["prev"],
                new_nodes=acc["new_nodes"], new_edges=acc["new_edges"], active_nodes=acc["active_nodes"], active_edges=acc["active_edges"],
                archived_nodes=acc["archived_nodes"], archived_edges=acc["archived_edges"], history=hist,
                accumulate="t234u: свежая сборка дополняет учётную книгу; пропавшие из данных узлы и связи сохраняются (act=false) с датами первого и последнего появления")
    if _t303u_n:   # t303u-merge
        meta["manual_merges"] = _t303u_n
    return {"meta": meta, "nodes": list(nodes.values()), "edges": edges}, md, (ledger, acc)


NODE_KEYS = ["label", "kind", "country", "src", "n", "deg", "url", "role", "first", "last", "act"]
EDGE_KEYS = ["type", "g", "basis", "url", "date", "n", "s2", "s1", "first", "last", "act"]


def graphml(nodes, edges, meta, title):
    o = ['<?xml version="1.0" encoding="UTF-8"?>', "<!-- %s. %s -->" % (xesc(title), xesc(COPY)),
         '<graphml xmlns="http://graphml.graphdrawing.org/xmlns">']
    for k in NODE_KEYS:
        o.append('<key id="n_%s" for="node" attr.name="%s" attr.type="string"/>' % (k, k))
    for k in EDGE_KEYS:
        o.append('<key id="e_%s" for="edge" attr.name="%s" attr.type="string"/>' % (k, k))
    o.append('<key id="g_meta" for="graph" attr.name="meta" attr.type="string"/>')
    o.append('<graph id="kontur" edgedefault="directed"><data key="g_meta">%s</data>' % xesc(json.dumps(meta, ensure_ascii=False)))
    for n in nodes:
        o.append("<node id=%s>%s</node>" % (quoteattr(n["id"]), "".join(
            '<data key="n_%s">%s</data>' % (k, xesc(str(n.get(k)))) for k in NODE_KEYS if n.get(k) not in (None, ""))))
    for e in edges:
        o.append("<edge id=%s source=%s target=%s>%s</edge>" % (quoteattr(e["id"]), quoteattr(e["s"]), quoteattr(e["t"]), "".join(
            '<data key="e_%s">%s</data>' % (k, xesc(str(e.get(k)))) for k in EDGE_KEYS if e.get(k) not in (None, ""))))
    o.append("</graph></graphml>")
    return "\n".join(o) + "\n"


def main():
    *roots, out = sys.argv[1:]
    out = Path(out)
    g, md, (ledger, acc) = build(roots)
    out.mkdir(parents=True, exist_ok=True)
    js = json.dumps(g, ensure_ascii=False, separators=(",", ":"))
    (out / "graph_data.js").write_text("/* %s. Граф связей «Контура» (%s). */\nwindow.CBR_GRAPH=%s;\n" % (COPY, VERSION, js), encoding="utf-8")
    (out / "graph.json").write_text(json.dumps(g, ensure_ascii=False, indent=0), encoding="utf-8")
    (out / "graph.graphml").write_text(graphml(g["nodes"], g["edges"], g["meta"], "КОНТУР — весь граф связей"), encoding="utf-8")
    regids = {n["id"] for n in md["nodes"]} | {x["id"] for x in md.get("external") or []}
    rn = [n for n in g["nodes"] if n["id"] in regids]
    re_ = [e for e in g["edges"] if e["s"] in regids and e["t"] in regids]
    rmeta = dict(g["meta"], counts={"nodes": len(rn), "edges": len(re_)}, scope="весь реестр (узлы map/data.js и связи между ними)")
    (out / "registry.graphml").write_text(graphml(rn, re_, rmeta, "КОНТУР — весь реестр"), encoding="utf-8")
    ledger_save(ledger, acc, len(g["nodes"]), len(g["edges"]))   # только после успешной записи всех файлов графа
    m = g["meta"]
    print(json.dumps(m["counts"] | {"registry_nodes": len(rn), "registry_edges": len(re_), "slice": m["slice"], "new_nodes": m["new_nodes"],
                                    "new_edges": m["new_edges"], "archived_nodes": m["archived_nodes"], "archived_edges": m["archived_edges"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
