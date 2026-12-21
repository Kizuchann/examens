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
    # убираем <details> целиком и теги
    s = re.sub(r"<details.*?</details>", " ", html, flags=re.S | re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


# 1. парсинг data-файлов
names = ["summary", "fos-a", "fos-b", "fos-c", "theory", "pm03", "mdk02"]
data = {}
for n in names:
    d = load_data(n)
    if d is not None:
        data[n] = d

# 2. fos-a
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
    if not qs:
        fail("fos-a: нет вопросов")

# 3. theory ids
theory = data.get("theory")
if theory:
    pat = re.compile(r"^(fos-t([1-7])|pm03-t(10|[1-9])|mdk02-t(1[01]|[1-9]))$")
    for subj in ("fos", "pm03", "mdk02"):
        for s in theory.get(subj, {}).get("sections", []):
            if not pat.match(s["id"]):
                fail(f"theory: неверный id {s['id']}")
            # длина
            vlen = len(visible_text(s.get("bodyHtml", "")))
            if vlen > 3200 and s["id"] != "mdk02-t11":
                fail(f"theory {s['id']}: видимый текст {vlen} > 3200")
            elif vlen > 2600:
                warn(f"theory {s['id']}: видимый текст {vlen} > 2600")

# 4. summary counters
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

# 5. forbidden strings in docs/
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
        # openjdk exception: allowed if line contains снят/404
        for line in text.splitlines():
            if s in line:
                if s == "openjdk:17-jdk-slim":
                    if "снят" in line or "404" in line:
                        continue
                    fail(f"{path.relative_to(ROOT)}: запрещённая строка '{s}'")
                else:
                    fail(f"{path.relative_to(ROOT)}: запрещённая строка '{s}'")
                    break

# branch.release.push check
for path in DOCS.rglob("*"):
    if path.is_file() and path.suffix in (".js", ".html", ".md"):
        t = path.read_text(encoding="utf-8", errors="ignore")
        if "branch.release.push" in t:
            fail(f"{path.relative_to(ROOT)}: branch.release.push")

# 6. token overlap theory <-> fos-b (warning)
def tokens(s):
    return set(re.findall(r"[а-яёa-z0-9]{4,}", (s or "").lower()))
if theory and data.get("fos-b"):
    # map theory section id -> text
    theory_texts = {}
    for subj in ("fos", "pm03", "mdk02"):
        for sec in theory.get(subj, {}).get("sections", []):
            theory_texts[sec["id"]] = visible_text(sec.get("bodyHtml", ""))
    fosb = data["fos-b"].get("items", [])
    # group fos-b by id; map to fos-t*? We'll just compute max overlap per fos-b item vs any theory section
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

# 7. hrefs
routes = {"overview", "theory", "fos-a", "fos-b", "fos-c", "pm03", "mdk02", "about", "search"}
def valid_href(h):
    h = h.lstrip("#").lstrip("/")
    if not h:
        return True
    seg = h.split("/")[0]
    if seg not in routes and seg not in ("theory",):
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

# 8. duplicate titles and empty options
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

# fos-a empty options
if fos_a:
    for q in fos_a.get("questions", []):
        if not q.get("options"):
            fail(f"fos-a #{q['id']}: пустые options")

# report
for w in warnings:
    print("WARN:", w)
for e in errors:
    print("ERROR:", e)
print(f"Итого: {len(errors)} ошибок, {len(warnings)} предупреждений")
sys.exit(1 if errors else 0)
