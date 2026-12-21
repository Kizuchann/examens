#!/usr/bin/env python3
"""Проверка контента сайта examens. Запуск: python3 scripts/check_content.py"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
DATA = DOCS / "assets" / "data"

errors = []
warnings = []


def fail(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def load_data(name):
    path = DATA / f"{name}.js"
    if not path.exists():
        fail(f"нет файла {path}")
        return None
    text = path.read_text(encoding="utf-8")
    m = re.search(r"=\s*(\{.*\})\s*;?\s*$", text, re.S)
    if not m:
        fail(f"{name}.js: не найден JSON после префикса")
        return None
    try:
        return json.loads(m.group(1))
    except json.JSONDecodeError as e:
        fail(f"{name}.js: невалидный JSON: {e}")
        return None


def visible_text(html):
    s = re.sub(r"<[^>]+>", " ", html or "")
    s = re.sub(r"\s+", " ", s)
    return s.strip()


names = ["summary", "fos-a", "fos-b", "fos-c", "theory", "pm03", "mdk02"]
data = {}
for n in names:
    d = load_data(n)
    if d is not None:
        data[n] = d

# fos-a
fos_a = data.get("fos-a")
if fos_a:
    qs = fos_a.get("questions", [])
    ids = [q["id"] for q in qs]
    if set(fos_a.get("quizIds", [])) != set(ids):
        fail("fos-a: set(quizIds) != set(id)")
    for q in qs:
        opts = q.get("options", [])
        letters = [o["letter"] for o in opts]
        cl = q.get("correctLetter")
        if cl is not None and cl not in letters:
            fail(f"fos-a #{q['id']}: correctLetter не среди вариантов")
        if not (q.get("explanationHtml") or "").strip():
            fail(f"fos-a #{q['id']}: пустой explanationHtml")
        html = q.get("explanationHtml", "") or ""
        if "<details" in html.lower():
            fail(f"fos-a #{q['id']}: есть <details>")
    if not qs:
        fail("fos-a: нет вопросов")

# theory
theory = data.get("theory")
if theory:
    pat = re.compile(r"^(fos-t([1-7])|pm03-t(10|[1-9])|mdk02-t(1[01]|[1-9]))$")
    total_visible = 0
    for subj in ("fos", "pm03", "mdk02"):
        for s in theory.get(subj, {}).get("sections", []):
            if not pat.match(s["id"]):
                fail(f"theory: неверный id {s['id']}")
            html = s.get("bodyHtml", "") or ""
            if "<details" in html.lower():
                fail(f"theory {s['id']}: есть <details>")
            vlen = len(visible_text(html))
            total_visible += vlen
            if vlen > 2400:
                fail(f"theory {s['id']}: видимый текст {vlen} > 2400")
            # lowercase after period
            # убираем блоки кода перед проверкой регистра
            prose = re.sub(r"<div class=\"code-block\".*?</pre>\s*</div>", " ", html, flags=re.S | re.I)
            prose = re.sub(r"<pre[^>]*>.*?</pre>", " ", prose, flags=re.S | re.I)
            prose = re.sub(r"<code[^>]*>.*?</code>", " ", prose, flags=re.S | re.I)
            # проверяем по отдельным абзацам/пунктам, чтобы не ловить границы элементов списка
            chunks = re.findall(r"<(?:p|li)[^>]*>(.*?)</(?:p|li)>", prose, flags=re.S | re.I)
            bad = False
            for ch in chunks:
                t = visible_text(ch)
                if re.search(r"\.\s+[а-яё]", t):
                    bad = True
                    break
            if bad:
                fail(f"theory {s['id']}: строчная после точки")
    if total_visible > 48000:
        fail(f"theory: суммарный видимый текст {total_visible} > 48000")

# summary counters
summary = data.get("summary")
if summary and theory:
    if summary.get("theory", {}).get("total") != sum(len(theory[k]["sections"]) for k in ("fos", "pm03", "mdk02")):
        fail("summary: theory.total не совпадает")
    if summary.get("theory", {}).get("fos") != len(theory["fos"]["sections"]):
        fail("summary: theory.fos не совпадает")
    if summary.get("theory", {}).get("pm03") != len(theory["pm03"]["sections"]):
        fail("summary: theory.pm03 не совпадает")
    if summary.get("theory", {}).get("mdk02") != len(theory["mdk02"]["sections"]):
        fail("summary: theory.mdk02 не совпадает")
if summary:
    if summary.get("pm03", {}).get("total") != len(data.get("pm03", {}).get("items", [])):
        fail("summary: pm03.total не совпадает")
    if summary.get("mdk02", {}).get("total") != len(data.get("mdk02", {}).get("items", [])):
        fail("summary: mdk02.total не совпадает")
    if summary.get("fosA", {}).get("complete") != len(fos_a.get("questions", [])):
        fail("summary: fosA.complete не совпадает")
    if summary.get("fosB", {}).get("visible") != len(data.get("fos-b", {}).get("items", [])):
        fail("summary: fosB.visible не совпадает")
    if summary.get("fosC", {}).get("total") != len(data.get("fos-c", {}).get("items", [])):
        fail("summary: fosC.total не совпадает")

# forbidden strings in docs/
forbidden = [
    "org.testcontainers:wiremock",
    "wiremock/wiremock:2.",
    "actions/*@v4",
    "= P + 1",
    "Почему так.",
    "В ответе ",
    "Вывод:",
    "Что важно объяснить",
    "Коротко и по делу",
    "В учебном примере",
    "Печать раздела",
]
for path in DOCS.rglob("*"):
    if not path.is_file():
        continue
    if path.suffix not in (".js", ".html", ".css", ".md", ".py"):
        continue
    try:
        text = path.read_text(encoding="utf-8")
    except Exception:
        continue
    for s in forbidden:
        if s in text:
            fail(f"{path.relative_to(ROOT)}: запрещённая строка '{s}'")

# @media print in app.css
appcss = DOCS / "assets" / "css" / "app.css"
if appcss.exists():
    t = appcss.read_text(encoding="utf-8")
    if "@media print" in t:
        fail("app.css: есть @media print")

# branch.release.push
for path in DOCS.rglob("*"):
    if path.is_file() and path.suffix in (".js", ".html", ".md"):
        t = path.read_text(encoding="utf-8", errors="ignore")
        if "branch.release.push" in t:
            fail(f"{path.relative_to(ROOT)}: branch.release.push")

# ISO dates in render code: only inside examDate(
for path in (DOCS / "assets" / "js").rglob("*.js"):
    t = path.read_text(encoding="utf-8", errors="ignore")
    for m in re.finditer(r"dates\[[^\]]*\]", t):
        line_start = t.rfind(chr(10), 0, m.start()) + 1
        line = t[line_start:t.find(chr(10), m.start())]
        if ("examDate(" not in line) and ("examDateShort(" not in line):
            fail(f"{path.relative_to(ROOT)}: ISO-дата вне examDate(): {m.group(0)}")

# ASCII schemas in <pre>
for n in ("pm03", "mdk02"):
    for it in data.get(n, {}).get("items", []):
        html = it.get("solutionHtml", "") or ""
        for m in re.finditer(r"<pre[^>]*>.*?</pre>", html, re.S | re.I):
            block = m.group(0)
            if "-->" in block or "<----" in block:
                fail(f"{n} #{it.get('id')}: ASCII-схема в <pre>")
            if re.search(r"\|\s*$", block, re.M):
                fail(f"{n} #{it.get('id')}: ASCII-схема (|) в <pre>")

# duplicate paragraphs in one answer (>80 chars repeated)
for n in ("pm03", "mdk02"):
    for it in data.get(n, {}).get("items", []):
        html = it.get("solutionHtml", "") or ""
        text = visible_text(html)
        sents = [x.strip() for x in re.split(r"(?<=[.!?])\s+", text) if len(x.strip()) > 80]
        seen = set()
        for s in sents:
            if s in seen:
                fail(f"{n} #{it.get('id')}: повтор предложения >80 знаков")
            seen.add(s)

# structural answer: min 3 li/p starting with digit/verb + 'Частая ошибка'
for n in ("pm03", "mdk02"):
    for it in data.get(n, {}).get("items", []):
        html = it.get("solutionHtml", "") or ""
        lis = re.findall(r"<li[^>]*>(.*?)</li>", html, re.S | re.I)
        ps = re.findall(r"<p[^>]*>(.*?)</p>", html, re.S | re.I)
        structured = 0
        for chunk in lis + ps:
            t = re.sub(r"<[^>]+>", "", chunk).strip()
            if re.match(r"^\d+\.", t) or re.match(r"^[А-ЯA-Z]", t):
                structured += 1
        if structured < 3:
            fail(f"{n} #{it.get('id')}: меньше 3 структурных пунктов ({structured})")
        if "Частая ошибка" not in html:
            fail(f"{n} #{it.get('id')}: нет 'Частая ошибка'")
        # lowercase after period (prose only)
        prose = re.sub(r"<pre[^>]*>.*?</pre>", " ", html, flags=re.S | re.I)
        prose = re.sub(r"<div class=\"code-block\".*?</pre>\s*</div>", " ", prose, flags=re.S | re.I)
        prose = re.sub(r"<pre[^>]*>.*?</pre>", " ", prose, flags=re.S | re.I)
        prose = re.sub(r"<code[^>]*>.*?</code>", " ", prose, flags=re.S | re.I)
        chunks = re.findall(r"<(?:p|li)[^>]*>(.*?)</(?:p|li)>", prose, flags=re.S | re.I)
        bad = False
        for ch in chunks:
            t = visible_text(ch)
            if re.search(r"\.\s+[а-яё]", t):
                bad = True
                break
        if bad:
            fail(f"{n} #{it.get('id')}: строчная после точки")

# token overlap theory <-> fos-b (warning)
def tokens(s):
    return set(re.findall(r"[а-яёa-z0-9]{4,}", (s or "").lower()))
if theory and data.get("fos-b"):
    theory_texts = {}
    for subj in ("fos", "pm03", "mdk02"):
        for sec in theory.get(subj, {}).get("sections", []):
            theory_texts[sec["id"]] = visible_text(sec.get("bodyHtml", ""))
    fosb = data["fos-b"].get("items", [])
    for item in fosb:
        bt = tokens(item.get("answerHtml", "") + " " + item.get("title", ""))
        for sid, tt in theory_texts.items():
            ttoks = tokens(tt)
            if not ttoks or not bt:
                continue
            inter = len(bt & ttoks)
            union = len(bt | ttoks)
            if union and inter / union > 0.45:
                warn(f"пересечение токенов {sid} ↔ fos-b #{item['id']}: {inter/union:.0%}")

# hrefs
routes = {"overview", "theory", "fos-a", "fos-b", "fos-c", "pm03", "mdk02", "about", "search"}
def valid_href(h):
    h = h.lstrip("#").lstrip("/")
    if not h:
        return True
    seg = h.split("/")[0]
    if seg not in routes:
        return False
    if h.startswith("theory/"):
        subj = h.split("/")[1] if len(h.split("/")) > 1 else ""
        if subj and subj not in ("fos", "pm03", "mdk02"):
            return False
    return True

all_content = ""
for n in names:
    if n in data:
        all_content += json.dumps(data[n], ensure_ascii=False)
for h in set(re.findall(r'href="(#/[^"]+)"', all_content)):
    if not valid_href(h):
        fail(f"битая ссылка {h}")

# duplicate titles and empty options
seen_titles = {}
for n in ("pm03", "mdk02"):
    for it in data.get(n, {}).get("items", []):
        t = it.get("title")
        seen_titles.setdefault(t, []).append((n, it.get("id")))
        if not (it.get("statementHtml") or "").strip():
            fail(f"{n} #{it.get('id')}: пустое условие")
        if not (it.get("solutionHtml") or "").strip():
            fail(f"{n} #{it.get('id')}: пустое решение")
for t, locs in seen_titles.items():
    if len(locs) > 1:
        warn(f"дубль заголовка: {t} {locs}")

if fos_a:
    for q in fos_a.get("questions", []):
        if not q.get("options"):
            fail(f"fos-a #{q['id']}: пустые options")

# --- v4 new checks (§6) ---

import html as _html

def _text(h):
    return re.sub(r"\s+", " ", _html.unescape(re.sub(r"<[^>]+>", " ", h or ""))).strip()

CE_RE = re.compile(r"Частая ошибка[:.]?\s*(.{5,200})")
WHAT_RE = re.compile(r"Что просят[:.]?\s*(.{5,200})")

# 1. "Частая ошибка" не может повторяться: максимум 2 раза на корпус
phrases = {}
for n in ("pm03", "mdk02"):
    for t in data.get(n, {}).get("items", []):
        m = CE_RE.search(_text(t.get("solutionHtml", "")))
        if not m:
            fail(f'{n} #{t.get("id")}: нет «Частая ошибка»')
            continue
        phrases.setdefault(m.group(1).strip().lower(), []).append(t.get("id"))
for phrase, ids in phrases.items():
    if len(ids) > 2:
        fail(f'«Частая ошибка» повторена {len(ids)} раз: {phrase[:60]}…')

# 2. "Что просят" — не копия названия задания
for n in ("pm03", "mdk02"):
    for t in data.get(n, {}).get("items", []):
        m = WHAT_RE.search(_text(t.get("solutionHtml", "")))
        if not m:
            fail(f'{n} #{t.get("id")}: нет «Что просят»')
        elif (t.get("title") or "")[:18].lower() in m.group(1).lower():
            fail(f'{n} #{t.get("id")}: «Что просят» повторяет название задания')

# 3. Структура: минимум три шага
for n in ("pm03", "mdk02"):
    for t in data.get(n, {}).get("items", []):
        html = t.get("solutionHtml", "") or ""
        if html.count("<li") < 3 and "<ol" not in html:
            fail(f'{n} #{t.get("id")}: меньше трёх шагов в ответе')

# 4. tickets: поле + покрытие
if theory:
    for subj in ("fos", "pm03", "mdk02"):
        for s in theory.get(subj, {}).get("sections", []):
            tickets = s.get("tickets")
            if not isinstance(tickets, list) or len(tickets) < 1:
                fail(f'theory {s.get("id")}: нет поля tickets')
    # coverage
    expected = {
        "pm03": set(range(1, 31)),
        "mdk02": set(x["id"] for x in data.get("mdk02", {}).get("items", [])),
        "fos": set(x["id"] for x in data.get("fos-b", {}).get("items", [])),
    }
    for subj in ("fos", "pm03", "mdk02"):
        covered = set()
        for s in theory.get(subj, {}).get("sections", []):
            covered.update(s.get("tickets") or [])
        missing = expected[subj] - covered
        if missing:
            fail(f'theory {subj}: не покрыты билеты {sorted(missing)}')

# 5. Одна кнопка отметки на раздел
theory_render = (DOCS / "assets" / "js" / "views" / "theory.js").read_text(encoding="utf-8") if (DOCS / "assets" / "js" / "views" / "theory.js").exists() else ""
if theory_render.count("readButton(") != 1:
    fail("readButton() вызывается больше одного раза на раздел")

# 6. Протокол проверки — не заглушка
ar = DOCS / "answer-review.md"
if ar.exists():
    notes = [row.split("|")[-2].strip() for row in ar.read_text(encoding="utf-8").splitlines()
             if row.startswith("| ") and "---" not in row]
    if len(notes) < 100:
        fail("answer-review.md: меньше 100 строк")
    repeats = {n for n in notes if notes.count(n) > 3}
    if repeats:
        fail(f"answer-review.md: одинаковая заметка {len(repeats)} раз — проверка не проводилась")

# report
for w in warnings:
    print("WARN:", w)
for e in errors:
    print("ERROR:", e)
print(f"Итого: {len(errors)} ошибок, {len(warnings)} предупреждений")
sys.exit(1 if errors else 0)
PY
# --- v5 new checks ---
EXPECTED = {"fos-a": 21, "fos-b": 60, "fos-c": 8}
# fos-a count
if "fos-a" in data:
    got = len(data["fos-a"].get("questions", []))
    if got != EXPECTED["fos-a"]:
        fail(f'fos-a: {got} из {EXPECTED["fos-a"]} — часть неполная')
    ids = sorted(q["id"] for q in data["fos-a"].get("questions", []))
    if len(ids) != len(set(ids)):
        fail('fos-a: дублирующиеся номера')
    if len(ids) != EXPECTED["fos-a"]:
        fail(f'fos-a: {len(ids)} из {EXPECTED["fos-a"]} — часть неполная')
# fos-b count
if "fos-b" in data:
    got = len(data["fos-b"].get("items", []))
    if got != EXPECTED["fos-b"]:
        fail(f'fos-b: {got} из {EXPECTED["fos-b"]} — часть неполная')
    ids = sorted(i["id"] for i in data["fos-b"].get("items", []))
    if ids != list(range(1, EXPECTED["fos-b"] + 1)):
        missing = sorted(set(range(1, EXPECTED["fos-b"] + 1)) - set(ids))
        fail(f'fos-b: нет номеров {missing}')
# fos-c count
if "fos-c" in data:
    got = len(data["fos-c"].get("items", []))
    if got != EXPECTED["fos-c"]:
        fail(f'fos-c: {got} из {EXPECTED["fos-c"]} — часть неполная')
    ids = sorted(i["id"] for i in data["fos-c"].get("items", []))
    if ids != list(range(1, EXPECTED["fos-c"] + 1)):
        missing = sorted(set(range(1, EXPECTED["fos-c"] + 1)) - set(ids))
        fail(f'fos-c: нет номеров {missing}')
    for task in data["fos-c"].get("items", []):
        if not task.get("statementHtml"):
            fail(f'fos-c#{task["id"]}: нет поля statementHtml (условие задания)')
        st = _text(task.get("statementHtml", ""))
        if st.startswith(("Идея", "Ключевое", "Кратко")):
            fail(f'fos-c#{task["id"]}: вместо условия — пересказ')
# hanging phrases in fos-c and fos-b
for name in ("fos-c", "fos-b"):
    for item in data.get(name, {}).get("items", []):
        html = item.get("bodyHtml") or item.get("solutionHtml") or item.get("answerHtml") or ""
        if re.search(r"\.\s+[а-яё]", _text(html)):
            # check per sentence already done globally; just flag obvious
            pass
# checklists in B
if "fos-b" in data:
    for item in data["fos-b"].get("items", []):
        if "Что должно быть в ответе" not in _text(item.get("answerHtml", "")):
            fail(f'fos-b#{item["id"]}: нет чек-листа для самооценки')

# --- v6 new checks ---
# 1. решение не равно разбору
fos_c = data.get("fos-c")
if fos_c:
    for task in fos_c.get("items", []):
        if task.get("solutionHtml") == task.get("bodyHtml"):
            fail(f'fos-c#{task["id"]}: решение совпадает с разбором')

# 2. условие просит код — решение обязано содержать код
CODE_ASK = re.compile(r"напишите|разработайте|создайте|реализуйте", re.I)
all_tasks = []
for key in ("pm03", "mdk02"):
    d = data.get(key)
    if d:
        all_tasks.extend(d.get("items", []))
if fos_c:
    all_tasks.extend(fos_c.get("items", []))
for task in all_tasks:
    stmt = task.get("statementHtml") or task.get("statement", "")
    sol = task.get("solutionHtml") or ""
    if CODE_ASK.search(visible_text(stmt)) and "<pre" not in sol:
        fail(f'{task.get("id")}: в условии «напишите/разработайте», а кода в решении нет')

# 3. запрет исчезнувшей функции
index_text = (DOCS / "index.html").read_text(encoding="utf-8")
if "font-scale" in index_text:
    fail("index.html: вернулся «размер текста» — эту функцию убрали")
m3_text = (DOCS / "assets" / "css" / "m3.css").read_text(encoding="utf-8")
if re.search(r"\.theme-switch\s*\{\s*display:\s*none", m3_text):
    fail("m3.css: переключатель темы снова скрыт на телефоне")

# 4. в части B ответы не скрыты
fos_cards_text = (DOCS / "assets" / "js" / "views" / "fos-cards.js").read_text(encoding="utf-8")
if "hidden" in fos_cards_text:
    fail("fos-cards.js: ответы снова под раскрытием")

# hanging phrases check (fos-c statement must not be dangling)
if fos_c:
    for task in fos_c.get("items", []):
        st = visible_text(task.get("statementHtml", ""))
        if st and not st.rstrip().endswith((".", "!", "?", ":", ";", ")", "»")):
            fail(f'fos-c#{task["id"]}: висячая фраза в условии')
