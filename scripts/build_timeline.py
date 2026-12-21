#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# © 2026 GREEN-CBR. Все права защищены. Разработчик — GREEN-CBR. Лицензия: LICENSE в корне репозитория.
"""t171u / t360u: публичный таймлайн эволюции сюжетов (iid/timeline/) — только из уже публичных файлов среза.

Решения GREEN t169s969: серверная история изменений (history/oi_history.sqlite) наружу НЕ выкладывается;
публичный таймлайн строится только из публичных данных: начальный и текущий код ОИ 5×5 (oi0, oi1, oi1at),
кластеры дедупликации, связи подтверждения, Окрас и Субъективность материалов, сюжеты ИИД-100.
Обновление t360u (21.12.2026): строгая смысловая и временная проверка группировки сюжетов в обеих вкладках
(без слепого цепочечного склеивания и без объединения по общим фоновым словам вроде «Россия», «США», «НАТО», «БПЛА»).

Вход: каталоги-источники по порядку (первый, где файл есть): ROOT1 [ROOT2 ...]; выход: OUT (iid/timeline).
Только стандартная библиотека.
"""
import csv, json, math, os, re, sys
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

VERSION = "t197u-timeline-3"
COPY = "© 2026 GREEN-CBR. Все права защищены. Разработчик — GREEN-CBR"
MINSK = timezone(timedelta(hours=3))
WINDOW_DAYS = 5          # окно привязки новостей к сюжету ИИД-100 (±5 суток)
MAX_KEY_LINKS = 10       # не более 10 проверенных новостей по ключам на сюжет ИИД-100
MAX_NEWS_SPAN_DAYS = 5   # обычное окно одного сюжета Новостной карты (до 7 суток при очень высоком сходстве)
MAX_NEWS_SPAN_HARD = 7
MAX_CLUSTER_SIZE = 20    # защита от разрастания «мега-кластеров» (кроме почти дословных перепечаток)
csv.field_size_limit(10 ** 8)

# Служебные и общеновостные стоп-слова (исключаются из расчёта сходства заголовков)
_HARD_STOP = {
    "что", "как", "для", "при", "под", "над", "про", "или", "его", "это", "уже", "все", "всё", "так", "они", "она", "оно",
    "был", "была", "были", "было", "будет", "будут", "после", "перед", "через", "между", "также", "более", "менее", "около",
    "очень", "только", "этого", "этой", "этом", "этот", "эта", "эти", "который", "которой", "которые", "которых", "свой",
    "свои", "своих", "своей", "свою", "себя", "себе", "изза", "из-за", "чтобы", "когда", "если", "где", "куда", "откуда",
    "почему", "зачем", "пока", "даже", "лишь", "ведь", "еще", "ещё", "тут", "там", "здесь", "теперь", "сейчас", "тогда",
    "всех", "всем", "всего", "всей", "может", "могут", "мог", "могли", "стали", "стал", "стала", "станет", "стало",
    "есть", "нет", "без", "вне", "причем", "причём", "однако", "против", "среди", "вместо", "вокруг", "вдоль", "кроме",
    "заявил", "заявила", "заявили", "сообщил", "сообщила", "сообщили", "рассказал", "рассказала", "назвал", "назвала",
    "отметил", "отметила", "подчеркнул", "призвал", "призвала", "обвинил", "обвинила", "осудил", "осудила", "объявил",
    "известно", "данные", "данных", "сообщение", "сообщения", "новость", "новости", "материал", "источник", "скрыт",
    "видео", "фото", "главное", "итоги", "последствия", "ситуация", "вопрос", "вопросы", "решение", "заявление",
    "информация", "сми", "агентство", "канал", "пост", "тему", "года", "году", "год", "лет", "день", "дней", "дня",
    "ночи", "ночь", "ночью", "прошедшей", "минувшей", "течение", "сегодня", "вчера", "завтра", "утром", "вечером",
    "новый", "новая", "новые", "нового", "новым", "новых", "первый", "первая", "первые", "второй", "третий",
    "один", "одна", "одно", "два", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять", "десять",
    "несколько", "много", "мало", "больше", "меньше", "часть", "время", "раз", "раза", "случае", "словам", "мнению",
    "оценке", "фоне", "ходе", "рамках", "итоге", "результате", "целом", "общем", "вновь", "снова", "опять",
    "the", "and", "for", "with", "from", "that", "this", "are", "was", "were", "has", "have", "had", "will", "would",
    "could", "should", "about", "into", "over", "after", "before", "under", "between", "amid", "against", "says", "said",
    "report", "reports", "new", "first", "second", "more", "than", "its", "their", "his", "her", "our", "you", "they",
    "not", "but", "out", "off", "all", "one", "two", "three", "four", "five", "how", "why", "what", "who", "when",
    "where", "near", "via",
}

# Фоновые геополитические и общеотраслевые основы: получают сильно пониженный вес (0.15)
# и сами по себе не могут объединить две новости в один сюжет без совпадения конкретных слов события.
_GENERIC_STEMS = {
    "росс", "российск", "рф", "украин", "украинск", "всу", "беларус", "белорусс", "рб", "сша", "американск",
    "нато", "ес", "евросоюз", "европейск", "европ", "запад", "западн", "кита", "китайск", "мир", "миров",
    "международн", "стран", "государств", "област", "кра", "края", "район", "регион", "город", "территор",
    "бпла", "дрон", "беспилотник", "беспилотн", "летательн", "аппарат", "пво", "атак", "удар", "сбит", "сбил",
    "перехвач", "перехват", "уничтож", "обломк", "военн", "арм", "войск", "сил", "дежурн", "оборон", "миноборон",
    "мид", "оруж", "вооружен", "ракет", "самолет", "самолёт", "санкц", "конфликт", "фронт", "войн", "безопасност",
    "президент", "министр", "глав", "власт", "правительств", "лукашенк", "путин", "трамп", "зеленск", "макрон",
    "uav", "drone", "drones", "russia", "russian", "ukraine", "ukrainian", "belarus", "belarusian", "nato", "usa",
    "military", "army", "defense", "defence", "attack", "attacks", "strike", "strikes", "war", "air", "force",
    "forces", "missile", "missiles", "weapon", "weapons", "sanctions", "president", "minister", "eu",
}

# Регионы РФ для защиты от склейки новостей о разных регионах по общим словам про БПЛА/ПВО
_RU_REGIONS = {
    "московск", "москв", "ленинградск", "петербург", "спб", "брянск", "курск", "белгородск", "воронежск",
    "ростовск", "краснодарск", "ставропольск", "ставропол", "волгоградск", "саратовск", "самарск",
    "орловск", "тульск", "калужск", "смоленск", "тверск", "псковск", "новгородск", "рязанск", "тамбовск",
    "липецк", "нижегородск", "татарстан", "башкортостан", "калининградск", "калининград", "крым", "севастопол",
    "астраханск", "адыге", "дагестан", "чечн", "ингушет", "кабардин", "ульяновск", "пензенск",
    "ярославск", "владимирск", "ивановск", "костромск", "вологодск", "архангельск", "мурманск", "карел",
}

_RU_ENDINGS = (
    "иями", "ями", "ами", "ого", "его", "ому", "ему", "ыми", "ими", "ову", "еву", "ать", "ять", "ить", "еть", "уть",
    "лся", "лась", "лись", "лось", "ться", "тся", "вши", "вш", "ая", "яя", "ое", "ее", "ые", "ие", "ой", "ей", "ый", "ий",
    "ом", "ем", "ам", "ям", "ах", "ях", "ов", "ев", "ей", "ую", "юю", "ию", "ью", "ия", "ья", "ие", "ье", "ою", "ею",
    "ал", "ала", "али", "ил", "ила", "или", "ул", "ула", "ули", "ан", "ана", "аны", "ен", "ена", "ены",
    "а", "я", "о", "е", "ы", "и", "у", "ю", "ь", "й",
)

_TOKEN_RX = re.compile(r"[a-zа-яё0-9]+(?:-[a-zа-яё0-9]+)?", re.I)
_MOD_SUMMARY_RX = re.compile(
    r"(?:в\s+течение\s+прошедш\w*\s+ноч\w*|за\s+минувш\w*\s+ноч\w*|дежурн\w*\s+средств\w*\s+пво|дежурн\w*\s+сил\w*\s+пво)"
    r".{0,80}(?:перехвач|уничтож|сбит)",
    re.I,
)
_IID_ONLY_PREFIX_RX = re.compile(r"^материал\s+‹источник\s+скрыт›\s*:\s*", re.I)
_IID_ONLY_SUFFIX_RX = re.compile(r"\s*[—–-]\s*только\s+для\s+расч[её]та\s+иид\b.*$", re.I)
_SHORT_KEEP = {"су", "ту", "ил", "ми", "ка", "ан", "як", "ввс", "вмф", "чф", "св", "оон", "фсб", "сбу", "гур", "оск", "кб"}


def ru_stem(w):
    if len(w) <= 3 or w.isdigit() or not re.match(r"^[а-яё]+$", w):
        return w
    for e in _RU_ENDINGS:
        if len(w) - len(e) >= 3 and w.endswith(e):
            return w[:-len(e)]
    return w


def is_generic(st):
    if st in _GENERIC_STEMS:
        return True
    for g in ("российск", "украинск", "белорусс", "беларус", "беспилот", "американ", "европейск", "международ"):
        if st.startswith(g):
            return True
    return False


def tokenize_title(title):
    low = (title or "").lower().replace("ё", "е")
    low = _IID_ONLY_PREFIX_RX.sub("", low)
    low = _IID_ONLY_SUFFIX_RX.sub("", low)
    raw = _TOKEN_RX.findall(low)
    stems, nums, regions = [], set(), set()
    for tok in raw:
        if tok in _HARD_STOP:
            continue
        if tok.isdigit():
            if len(tok) >= 2 and not (2020 <= int(tok) <= 2030):
                nums.add(tok)
                stems.append("#" + tok)
            continue
        if len(tok) < 3:
            if tok in _SHORT_KEEP:
                stems.append(tok)
            continue
        st = ru_stem(tok)
        if st in _HARD_STOP or len(st) < 2:
            continue
        stems.append(st)
        for rg in _RU_REGIONS:
            if st.startswith(rg):
                regions.add(rg)
                break
    uniq = set(stems)
    spec = {s for s in uniq if not is_generic(s)}
    bigrams = {
        stems[i] + "_" + stems[i + 1]
        for i in range(len(stems) - 1)
        if not (is_generic(stems[i]) and is_generic(stems[i + 1]))
    }
    return {
        "stems": uniq,
        "spec": spec,
        "bigrams": bigrams,
        "nums": nums,
        "regions": regions,
        "is_mod": bool(_MOD_SUMMARY_RX.search(low)),
        "has_cyr": bool(re.search(r"[а-я]", low)),
    }


def find(roots, rel):
    for r in roots:
        p = Path(r) / rel
        if p.exists():
            return p
    raise FileNotFoundError(rel)


def js_obj(p):
    t = Path(p).read_text(encoding="utf-8")
    t = t[t.index("=") + 1:].strip()
    return json.loads(t[:-1] if t.endswith(";") else t)


def parse_t(s):
    if not s:
        return None
    s = s.strip().replace(" ", "T")
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    if len(s) == 10:
        s += "T00:00+03:00"
    if re.match(r".*T\d\d:\d\d$", s):
        s += "+03:00"     # время карт — Europe/Minsk
    try:
        d = datetime.fromisoformat(s)
    except ValueError:
        return None
    return d if d.tzinfo else d.replace(tzinfo=MINSK)


def iso(d):
    return d.astimezone(MINSK).isoformat(timespec="minutes") if d else ""


def form_rx(lex, forms, lang="ru"):
    L = lex["langs"][lang]
    ends = sorted(L.get("endings") or [], key=len, reverse=True)
    prefix = L.get("form_mode") == "prefix"
    parts = []
    for f in forms:
        words = f.lower().split()
        last = words[-1]
        if prefix and len(last) >= 5:
            lt = re.escape(last) + r"\w*"
        else:
            e = "|".join(re.escape(x) for x in ends)
            lt = re.escape(last) + (f"(?:{e})?" if e else "") + r"(?!\w)"
        toks = [re.escape(w) + r"\w*" for w in words[:-1]] + [lt]
        parts.append((r"(?<![\w-])" if prefix else r"(?<!\w)") + r"[\s,]+".join(toks))
    return re.compile("|".join(parts)) if parts else None


def build(roots):
    iid = json.loads(find(roots, "iid/iid.json").read_text(encoding="utf-8"))
    lex = json.loads(find(roots, "iid/iid_lex.json").read_text(encoding="utf-8"))
    nm = js_obj(find(roots, "news-map/data.js"))
    cx = js_obj(find(roots, "news-map/contour.js"))
    ni = js_obj(find(roots, "map/node_index.js"))
    F = nm["fields"]
    items = [dict(zip(F, a)) for a in nm["items"]]
    by_id = {x["id"]: i for i, x in enumerate(items)}
    by_url = {x["url"]: i for i, x in enumerate(items) if x.get("url")}
    for x in items:
        c = cx["items"].get(x["id"])
        x["okr"] = c[2] if c else None
        x["okr_score"] = c[1] if c else None
        x["subj"] = c[3] if c else None
        x["sp"] = sorted({q[0] for q in (c[0] or []) if q and q[0]}) if c else []   # t197u волна 3: сферы материала (фильтр таймлайна)
        x["_t"] = parse_t(x.get("pub"))

    # t360u: токенизация и веса редкости (IDF) по всем заголовкам Новостной карты
    toks = [tokenize_title(x.get("t") or "") for x in items]
    df = Counter()
    for tk in toks:
        for st in tk["stems"]:
            df[st] += 1
    n_docs = max(1, len(items))
    idf = {st: math.log((n_docs + 1.0) / (cnt + 1.0)) + 1.0 for st, cnt in df.items()}

    def make_vec(tk):
        v, n2 = {}, 0.0
        for st in tk["stems"]:
            w = idf.get(st, 6.0) * (0.15 if is_generic(st) else 1.0)
            v[st] = w
            n2 += w * w
        inv = 1.0 / math.sqrt(n2) if n2 > 0 else 0.0
        if inv:
            for st in v:
                v[st] *= inv
        return v

    vecs = [make_vec(tk) for tk in toks]

    def sim_toks(t1, v1, t2, v2, dt_hours=None):
        """Оценка смыслового сходства двух заголовков с защитой от шаблонных сводок и разных регионов."""
        if dt_hours is not None and dt_hours > MAX_NEWS_SPAN_HARD * 24:
            return 0.0, False
        # Шаблонные ночные сводки ПВО МО РФ за разные ночи или с разными числами сбитых БПЛА не объединяем
        if t1["is_mod"] and t2["is_mod"]:
            if dt_hours is not None and dt_hours > 36.0:
                return 0.0, False
            if t1["nums"] and t2["nums"] and not (t1["nums"] & t2["nums"]):
                return 0.0, False
        if len(v1) > len(v2):
            cos = sum(w * v1[s] for s, w in v2.items() if s in v1)
        else:
            cos = sum(w * v2[s] for s, w in v1.items() if s in v2)
        spec_inter = t1["spec"] & t2["spec"]
        n_spec = len(spec_inter)
        spec_idf_sum = sum(idf.get(s, 6.0) for s in spec_inter)
        max_idf = max((idf.get(s, 6.0) for s in spec_inter), default=0.0)
        bg_inter = len(t1["bigrams"] & t2["bigrams"])
        # Если в заголовках названы разные регионы РФ без пересечения — не склеиваем по общим словам про БПЛА
        if t1["regions"] and t2["regions"] and not (t1["regions"] & t2["regions"]):
            if cos < 0.58:
                return cos, False
        if dt_hours is not None and dt_hours > MAX_NEWS_SPAN_DAYS * 24:
            return cos, (cos >= 0.48 and n_spec >= 3)
        near_in_time = (dt_hours is not None and dt_hours <= 48.0)
        ok = (
            (n_spec >= 2 and cos >= 0.28)
            or (n_spec >= 3 and cos >= 0.22)
            or (n_spec >= 2 and bg_inter >= 1 and cos >= 0.22)
            or (near_in_time and n_spec >= 2 and spec_idf_sum >= 10.5 and cos >= 0.20)
            or (n_spec == 1 and max_idf >= 6.8 and cos >= 0.36)
        )
        return cos, ok

    def pair_sim(i, j):
        d1, d2 = items[i]["_t"], items[j]["_t"]
        dt_h = abs((d1 - d2).total_seconds()) / 3600.0 if (d1 and d2) else None
        return sim_toks(toks[i], vecs[i], toks[j], vecs[j], dt_h)

    def split_clean_cluster(members):
        """Разделение сырого кластера на смысловые подсюжеты с проверкой по ядру (медоиду) и среднему сходству."""
        uniq = sorted(set(members), key=lambda k: (items[k]["_t"] or datetime.min.replace(tzinfo=MINSK), k))
        if len(uniq) <= 1:
            return [uniq]
        sim_cache = {}
        deg = Counter()
        for a_idx in range(len(uniq)):
            u = uniq[a_idx]
            for b_idx in range(a_idx + 1, len(uniq)):
                v = uniq[b_idx]
                c_uv, ok_uv = pair_sim(u, v)
                sim_cache[(u, v)] = sim_cache[(v, u)] = (c_uv, ok_uv)
                if ok_uv:
                    deg[u] += c_uv
                    deg[v] += c_uv
        order = sorted(uniq, key=lambda u: (-deg[u], items[u]["_t"] or datetime.min.replace(tzinfo=MINSK)))
        subs = []  # [(medoid, [members])]
        for u in order:
            best_ci, best_score = -1, -1.0
            tu = items[u]["_t"]
            for ci, (med, mems) in enumerate(subs):
                c_med, ok_med = sim_cache[(u, med)]
                if not ok_med:
                    continue
                if tu:
                    ts = [items[m]["_t"] for m in mems if items[m]["_t"]]
                    if ts:
                        span_h = (max(max(ts), tu) - min(min(ts), tu)).total_seconds() / 3600.0
                        if span_h > MAX_NEWS_SPAN_HARD * 24 or (span_h > MAX_NEWS_SPAN_DAYS * 24 and c_med < 0.48):
                            continue
                sims = [sim_cache[(u, m)][0] for m in mems]
                oks = sum(1 for m in mems if sim_cache[(u, m)][1])
                avg_s = sum(sims) / len(sims)
                if oks * 2 < len(mems) or avg_s < 0.21:
                    continue
                if len(mems) >= MAX_CLUSTER_SIZE and avg_s < 0.65:
                    continue
                if avg_s > best_score:
                    best_score = avg_s
                    best_ci = ci
            if best_ci >= 0:
                subs[best_ci][1].append(u)
            else:
                subs.append((u, [u]))
        return [sorted(mems, key=lambda k: (items[k]["_t"] or datetime.min.replace(tzinfo=MINSK), k)) for _, mems in subs]

    clusters = [[k for k in c[0]] for c in nm["clusters"]]
    cl_of = {}
    for ci, c in enumerate(clusters):
        for k in c:
            cl_of[k] = ci
    # связи подтверждения/перепечатки/ссылки — только между материалами карты
    links = {}
    for r in csv.DictReader(open(find(roots, "data/oi5x5/links_news.csv"), encoding="utf-8")):
        a, b = by_id.get(r["id_a"][:16]), by_id.get(r["id_b"][:16])
        if a is None or b is None or r["link_type"] == "тот_же_факт":
            continue
        links.setdefault(a, []).append((b, r["link_type"]))
        links.setdefault(b, []).append((a, r["link_type"]))
    # словарь ключей мест и организаций (ru — заголовки карты по-русски)
    krx, kname = {}, {}
    for grp in ("places", "orgs", "mention"):
        for p in lex.get(grp) or []:
            fr = (p.get("forms") or {}).get("ru")
            if fr:
                rx = form_rx(lex, fr)
                if rx:
                    krx["P:" + p["code"] if grp == "places" else "O:" + p["code"]] = rx
                    kname["P:" + p["code"] if grp == "places" else "O:" + p["code"]] = p.get("name") or p["code"]
    node_items = ni.get("items") or {}
    node_names = {k: v[0] for k, v in (ni.get("nodes") or {}).items()}

    countries = {"O:" + p["code"] for p in lex.get("mention") or [] if p.get("kind") == "страна"}

    def is_country(k):
        return (k.startswith("P:") and "-" not in k[2:]) or k in countries

    def ev_item(i, via, kind="material"):
        x = items[i]
        return {"kind": kind, "t": iso(x["_t"]), "src": x["src"], "url": x["url"], "title": x["t"], "oi": x.get("oi1") or x["oi0"],
                "oi0": x["oi0"], "oi1": x.get("oi1") or "", "oi1at": x.get("oi1at") or "", "okr": x["okr"], "okr_score": x["okr_score"],
                "subj": x["subj"], "id": x["id"], "via": via}

    def key_match(i, key):
        x = items[i]
        if key.startswith("O:reg:"):
            return key[6:] in (node_items.get(x["id"]) or [])
        rx = krx.get(key)
        return bool(rx and rx.search((x.get("t") or "").lower()))

    # Предвычисляем попадания ключей, реально встречающихся в сюжетах ИИД-100, и помечаем слишком широкие ключи (>1.5% корпуса)
    used_iid_keys = {k for s in iid.get("stories") or [] for k in (s.get("keys") or []) if k[:2] in ("P:", "O:")}
    key_hits = {k: [i for i in range(len(items)) if key_match(i, k)] for k in used_iid_keys}
    broad_keys = {k for k, arr in key_hits.items() if len(arr) > int(0.015 * n_docs)}

    stories = []
    for s in iid.get("stories") or []:
        t0 = parse_t(s.get("t0"))
        io = bool(s.get("io_name"))
        st = {"id": "iid:" + s["id"], "kind": "iid", "title": s.get("title") or "", "url": s.get("url") or "", "t0": iso(t0),
              "window_until": s.get("window_until") or "", "countries": s.get("countries") or [], "sphere": s.get("sphere") or "",
              "iid_before": (s.get("before") or {}).get("iid"), "iid_after": (s.get("after") or {}).get("iid"), "delta": s.get("delta"),
              "effect": s.get("effect"), "closed": bool(s.get("after_closed")), "n": s.get("n"), "nneg": s.get("nneg"),
              "keys": [k for k in s.get("keys") or [] if k[:2] in ("P:", "O:")], "iid_only": io}
        if io:
            st["io_name"] = s["io_name"]
        anchor_tk = tokenize_title(st["title"])
        anchor_vec = make_vec(anchor_tk)
        evs, seen = [], set()
        raw_mats = s.get("materials") or []
        for idx_m, m in enumerate(raw_mats):
            # В разросшихся сюжетах ИИД (>5 материалов) отсеиваем случайно приклеенные по цепочке материалы другой сути
            if idx_m > 0 and len(raw_mats) > 5:
                mtk = tokenize_title(m.get("title") or "")
                if anchor_tk["spec"] and mtk["spec"]:
                    tm = parse_t(m.get("t"))
                    dt_h = abs((tm - t0).total_seconds()) / 3600.0 if (tm and t0) else None
                    if mtk["has_cyr"] == anchor_tk["has_cyr"]:
                        _, ok_m = sim_toks(anchor_tk, anchor_vec, mtk, make_vec(mtk), dt_h)
                        if not ok_m:
                            continue
                    else:
                        # Разные алфавиты (например, греческий/английский и русский): оставляем только при общем редком слове/модели/числе
                        if not ((anchor_tk["spec"] & mtk["spec"]) or (anchor_tk["nums"] & mtk["nums"])):
                            continue
            e = {"kind": "material", "t": m.get("t") or "", "src": m.get("source") or "", "url": m.get("url") or "", "title": m.get("title") or "",
                 "oi": m.get("oi") or "", "okr": None, "okr_score": m.get("S"), "subj": m.get("subj"), "via": "материал сюжета ИИД-100"}
            if m.get("iid_only"):
                e.update(iid_only=True, url="", src="‹источник скрыт›")
            evs.append(e)
            i = by_url.get(m.get("url")) if m.get("url") else None
            if i is not None:
                seen.add(i)
                e.update({k: v for k, v in ev_item(i, e["via"]).items() if k in ("oi0", "oi1", "oi1at", "okr", "id")})
                ci = cl_of.get(i)
                for k in (clusters[ci] if ci is not None else []):
                    if k not in seen:
                        _, ok_c = pair_sim(i, k)
                        if ok_c:
                            seen.add(k)
                            evs.append(ev_item(k, "тот же сюжет (кластер дедупликации)", "linked"))
                for k, lt in links.get(i, []):
                    if k not in seen:
                        _, ok_l = pair_sim(i, k)
                        if ok_l:
                            seen.add(k)
                            evs.append(ev_item(k, lt.replace("_", " ") + " (связь ОИ 5×5)", "linked"))
        if s.get("response"):
            r = s["response"]
            evs.append({"kind": "response", "t": r.get("t") or "", "src": r.get("source") or "", "url": r.get("url") or "", "title": r.get("title") or "",
                        "oi": r.get("oi") or "", "okr": None, "okr_score": None, "subj": r.get("subj"), "via": "отклик (ИИД-100): " + (r.get("timely") or "")})
        if t0 and st["keys"] and anchor_tk["spec"]:
            need = min(2, len(st["keys"]))
            lo, hi = t0 - timedelta(days=WINDOW_DAYS), t0 + timedelta(days=WINDOW_DAYS)
            pool = set()
            for k in st["keys"]:
                if not is_country(k):
                    pool.update(key_hits.get(k, ()))
            cand = []
            for i in pool:
                x = items[i]
                if i in seen or not x["_t"] or not (lo <= x["_t"] <= hi):
                    continue
                hit = [k for k in st["keys"] if key_match(i, k)]
                if len(hit) < need or not any(not is_country(k) for k in hit):
                    continue
                dt_h = abs((x["_t"] - t0).total_seconds()) / 3600.0
                cos, ok_k = sim_toks(anchor_tk, anchor_vec, toks[i], vecs[i], dt_h)
                only_broad = all(is_country(k) or k in broad_keys for k in hit)
                if ok_k and (not only_broad or cos >= 0.34):
                    cand.append((len(hit), cos, -dt_h, i, hit))
            cand.sort(reverse=True)
            for nh, _, _, i, hit in cand[:MAX_KEY_LINKS]:
                names = [kname.get(k) or node_names.get(k[6:], k[6:]) if k.startswith("O:reg:") else kname.get(k, k) for k in hit]
                evs.append(ev_item(i, "ключи: " + ", ".join(names), "linked"))
            st["key_links_total"] = len(cand)
        st["key_names"] = [node_names.get(k[6:], k[6:]) if k.startswith("O:reg:") else kname.get(k, k) for k in st["keys"]]
        evs.sort(key=lambda e: e["t"] or "")
        st["events"] = evs
        stories.append(st)

    # сюжеты Новостной карты: разделяем сырые кластеры на смысловые подсюжеты, затем добавляем только проверенные связи ОИ 5×5
    nstories = []
    seen_news_ids = set()
    for ci, c in enumerate(clusters):
        if len(c) < 2 and not any(items[k].get("oi1") for k in c):
            continue
        subs = split_clean_cluster(c)
        for sub in subs:
            sub_set = set(sub)
            med = sub[0]
            if len(sub) > 2:
                med = max(sub, key=lambda u: sum(pair_sim(u, v)[0] for v in sub if v != u))
            linked_add = []
            for k in sub:
                for j, lt in links.get(k, []):
                    if j in sub_set:
                        continue
                    c_m, ok_m = pair_sim(j, med)
                    if not ok_m:
                        continue
                    tj = items[j]["_t"]
                    if tj:
                        ts = [items[m]["_t"] for m in sub if items[m]["_t"]]
                        if ts:
                            span_h = (max(max(ts), tj) - min(min(ts), tj)).total_seconds() / 3600.0
                            if span_h > MAX_NEWS_SPAN_HARD * 24 or (span_h > MAX_NEWS_SPAN_DAYS * 24 and c_m < 0.48):
                                continue
                    avg_s = sum(pair_sim(j, m)[0] for m in sub) / len(sub)
                    if avg_s >= 0.22:
                        sub_set.add(j)
                        linked_add.append((j, lt))
            if len(sub) + len(linked_add) < 2 and not any(items[k].get("oi1") for k in sub):
                continue
            head_idx = max(sub, key=lambda k: (items[k].get("pub") or "", k))
            h = items[head_idx]
            sid = "news:" + h["id"]
            if sid in seen_news_ids:
                continue
            seen_news_ids.add(sid)
            evs = [ev_item(k, "материал сюжета (кластер дедупликации)") for k in sub]
            for j, lt in linked_add:
                evs.append(ev_item(j, lt.replace("_", " ") + " (связь ОИ 5×5)", "linked"))
            for k in sub:
                x = items[k]
                if x.get("oi1") and x.get("oi1at"):
                    evs.append({"kind": "oi_change", "t": iso(parse_t(x["oi1at"])), "day": len(x["oi1at"]) == 10, "src": x["src"], "url": x["url"], "title": x["t"], "oi": x["oi1"],
                                "oi0": x["oi0"], "oi1": x["oi1"], "oi1at": x["oi1at"], "okr": x["okr"], "okr_score": x["okr_score"], "subj": x["subj"],
                                "id": x["id"], "via": "код ОИ 5×5 изменился: %s → %s" % (x["oi0"], x["oi1"])})
            evs.sort(key=lambda e: e["t"] or "")
            okrs = [e["okr"] for e in evs if e.get("okr") is not None and e["kind"] != "oi_change"]
            nstories.append({"id": sid, "kind": "news", "title": h["t"], "url": h["url"], "t0": evs[0]["t"] if evs else "",
                             "t1": evs[-1]["t"] if evs else "", "n": len(sub), "changed": any(items[k].get("oi1") for k in sub),
                             "okr_range": [min(okrs), max(okrs)] if okrs else None, "sp": sorted({q for k in sub for q in items[k].get("sp") or []}), "events": evs})
    nstories.sort(key=lambda s: s["t1"], reverse=True)
    meta = {"version": VERSION, "built_at": datetime.now(MINSK).isoformat(timespec="seconds"), "copyright": COPY,
            "iid_computed_at": iid.get("computed_at"), "iid_method": iid.get("method_version"), "news_as_of": nm.get("as_of"), "oi_as_of": nm.get("oi_as_of"),
            "rules": {"window_days": WINDOW_DAYS, "max_key_links": MAX_KEY_LINKS,
                      "news_span_days": MAX_NEWS_SPAN_DAYS, "max_cluster_size": MAX_CLUSTER_SIZE,
                      "keys": "Смысловая проверка сюжетов (t360u): общие фоновые слова (страны, блоки, «БПЛА», «санкции», «заявил») сами по себе не склеивают новости; проверяется совпадение редких смысловых слов с ядром сюжета, отсутствие конфликта регионов и шаблонных сводок за разные даты, окно до 5 суток (до 7 суток при высоком сходстве)."},
            "history_note": "Полная история изменений ОИ 5×5, Окраса и Субъективности хранится только на сервере (решение GREEN t169s969) и сюда не выкладывается. Здесь — только публичные данные: начальный и текущий код ОИ (с датой изменения), проверенные сюжетные кластеры, связи подтверждения, Окрас и Субъективность материалов.",
            "counts": {"iid_stories": len(stories), "iid_only_stories": sum(1 for s in stories if s["iid_only"]), "news_stories": len(nstories),
                       "news_changed": sum(1 for s in nstories if s["changed"])}}
    return {"meta": meta, "iid": stories, "news": nstories}


# t327u (GREEN 18.12.2026): «Сюжеты Новостной карты» (iid/timeline/#tab=news) открыты без ключа.
# Открытый файл iid/timeline/news_timeline_data.js — ТОЛЬКО сюжеты Новостной карты и метаданные Новостной карты.
# Сюжеты ИИД-100 (ключ "iid"), их счётчики и время расчёта ИИД-100 сюда не попадают; полный timeline_data.js
# по-прежнему шифруется t296u_seal.py. Перед записью — самопроверка: при любом признаке данных ИИД-100 файл не пишется.
NEWS_PUBLIC = "news_timeline_data.js"
_NEWS_FORBID = ("iid_only", "io_name", "‹источник скрыт›", '"iid:', "только для расчёта", "iid_computed_at",
                "iid_stories", "iid_only_stories")


def news_public_payload(d):
    m = d.get("meta") or {}
    news = [s for s in d.get("news") or [] if s.get("kind") == "news" and not s.get("iid_only")]
    meta = {"version": m.get("version"), "built_at": m.get("built_at"), "copyright": m.get("copyright"), "scope": "news",
            "news_as_of": m.get("news_as_of"), "oi_as_of": m.get("oi_as_of"), "history_note": m.get("history_note"),
            "counts": {"news_stories": len(news), "news_changed": sum(1 for s in news if s.get("changed"))}}
    return {"meta": meta, "news": news}


def write_news_public(out, d):
    p = Path(out) / NEWS_PUBLIC
    try:
        nd = news_public_payload(d)
        body = json.dumps(nd, ensure_ascii=False, separators=(",", ":"))
        bad = [f for f in _NEWS_FORBID if f in body]
        if bad or len(nd["news"]) != len(d.get("news") or []):
            raise RuntimeError("признаки данных ИИД-100 в открытой части: %s" % (bad or "число сюжетов"))
        tmp = p.with_name(p.name + ".tmp")
        tmp.write_text("/* %s. Таймлайн сюжетов Новостной карты — открытая часть (%s, t327u). */\nwindow.CBR_TIMELINE_NEWS=%s;\n" % (
            COPY, VERSION, body), encoding="utf-8")
        os.replace(tmp, p)
        print("t327u news_timeline_data.js: сюжетов Новостной карты %d" % len(nd["news"]), file=sys.stderr)
    except Exception as e:
        # закрыто: открытого файла с сомнительным содержимым быть не должно
        for q in (p, p.with_name(p.name + ".tmp")):
            try:
                q.unlink()
            except Exception:
                pass
        print("t327u news_timeline_data.js НЕ записан: " + str(e)[:200], file=sys.stderr)


def main():
    *roots, out = sys.argv[1:]
    out = Path(out)
    d = build(roots)
    out.mkdir(parents=True, exist_ok=True)
    (out / "timeline_data.js").write_text("/* %s. Таймлайн сюжетов (%s). */\nwindow.CBR_TIMELINE=%s;\n" % (
        COPY, VERSION, json.dumps(d, ensure_ascii=False, separators=(",", ":"))), encoding="utf-8")
    print(json.dumps(d["meta"]["counts"], ensure_ascii=False))
    write_news_public(out, d)   # t327u
    # t197u: «Что нового с прошлого среза» в Актуальном отчёте: срез (staging) против опубликованного (repo).
    # Таймлайн — последний шаг сборки; ошибка блока на таймлайн не влияет (в отчёте остаётся «сравнение не выполнено»).
    try:
        import subprocess
        p = subprocess.run([sys.executable, str(Path(__file__).with_name("build_whatsnew.py")), roots[0], roots[-1]],
                           capture_output=True, text=True, timeout=300)
        print((p.stdout + p.stderr).strip()[-200:], file=sys.stderr)
    except Exception as e:
        print("t197u whatsnew: " + str(e)[:200], file=sys.stderr)
    # t197u волна 3: каталог «Источники сбора» (SOURCES.md: состояние сбора, КПД лент за 30 суток, архив); журнал — INGEST_LOG.md.
    # При ошибке в срез кладётся опубликованный SOURCES.md (каталог не откатывается к шаблону).
    try:
        import subprocess, shutil
        p = subprocess.run([sys.executable, str(Path(__file__).with_name("build_sources.py")), roots[0], roots[1] if len(roots) > 1 else roots[0]],
                           capture_output=True, text=True, timeout=300)
        print((p.stdout + p.stderr).strip()[-200:], file=sys.stderr)
        if p.returncode and not (Path(roots[0]) / "SOURCES.md").exists() and (Path(roots[-1]) / "SOURCES.md").exists():
            shutil.copy2(Path(roots[-1]) / "SOURCES.md", Path(roots[0]) / "SOURCES.md")
    except Exception as e:
        print("t197u sources: " + str(e)[:200], file=sys.stderr)


if __name__ == "__main__":
    main()
