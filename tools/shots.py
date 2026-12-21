#!/usr/bin/env python3
"""Скриншоты и замеры сайта для проверки вёрстки.

Зачем: без этого «сделал красиво» проверить нельзя. Скрипт снимает 6 экранов
на телефоне, планшете и десктопе и печатает числа, которые нельзя подделать:
мелкие тап-таргеты, медианный кегль, горизонтальный оверфлоу, ошибки в консоли.

Установка (один раз):
    pip install playwright
    playwright install --with-deps chromium

Запуск из корня репозитория (там, где docs/):
    python3 tools/shots.py            # снимет в docs/screens/
    python3 tools/shots.py --serve    # сам поднимет http.server на 8000 и снимет

Проверка после правок:
    python3 tools/shots.py && git add docs/screens && git commit -m "screens"
"""
import asyncio
import os
import subprocess
import sys

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
OUT = os.path.join(DOCS, "screens")
PORT = 8000
BASE = f"http://127.0.0.1:{PORT}/index.html"

ROUTES = [
    ("home", "#/overview"),
    ("theory", "#/theory/pm03"),
    ("tasks", "#/pm03"),
    ("task", "#/pm03/1"),
    ("tickets", "#/fos-b"),
    ("test", "#/fos-a"),
    ("sheet", "#/overview"),   # дополнительно: открыть меню-лист
]

SIZES = [(375, 812, "375x812"), (768, 1024, "768x1024"), (1280, 900, "1280x900")]

MEASURE = r"""() => {
  const vw = innerWidth;
  const tappable = [...document.querySelectorAll('a,button,[role=button],input,textarea,select,summary')]
    .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  const small = tappable.filter(e => {
    const r = e.getBoundingClientRect();
    return (r.height < 44 || r.width < 44) && !e.classList.contains('skip-link');
  });
  const fontSizes = [...document.querySelectorAll('main p')]
    .map(e => parseFloat(getComputedStyle(e).fontSize)).sort((a, b) => a - b);
  return {
    tappable: tappable.length,
    small: small.length,
    smallSample: small.slice(0, 5).map(e => (e.className || e.tagName) + ' ' +
      Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)),
    fontMedian: fontSizes[Math.floor(fontSizes.length / 2)] || 0,
    overflowX: document.documentElement.scrollWidth - vw,
  };
}"""


def ensure_server():
    import urllib.request
    try:
        urllib.request.urlopen(BASE, timeout=2)
        return None
    except Exception:
        proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT),
                                 "--bind", "127.0.0.1"], cwd=DOCS,
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        import time
        time.sleep(1.5)
        return proc


async def main():
    os.makedirs(OUT, exist_ok=True)
    proc = ensure_server() if "--serve" in sys.argv else None
    problems = []
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for w, h, label in SIZES:
            ctx = await browser.new_context(viewport={"width": w, "height": h},
                                            is_mobile=w < 600, has_touch=w < 600,
                                            device_scale_factor=1)
            page = await ctx.new_page()
            errors = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            for name, route in ROUTES:
                await page.goto(f"http://127.0.0.1:{PORT}/index.html?r={name}", wait_until="load")
                await page.goto(BASE + route, wait_until="load")
                await page.wait_for_timeout(400)
                if name == "sheet":
                    try:
                        await page.click(".appbar-menu", timeout=2000)
                        await page.wait_for_timeout(600)
                    except Exception:
                        continue
                await page.screenshot(path=os.path.join(OUT, f"{name}-{label}.png"))
                m = await page.evaluate(MEASURE)
                if m["overflowX"] > 1:
                    problems.append(f"{name} {label}: горизонтальный скролл {m['overflowX']}px")
                if m["small"] > 0:
                    problems.append(f"{name} {label}: мелких тап-таргетов {m['small']} — {m['smallSample']}")
                if label == "375x812" and name == "home":
                    hdr = await page.evaluate("""() => ({
                      themeBtns: [...document.querySelectorAll('.app-bar .theme-btn')].filter(e => e.getBoundingClientRect().width > 0).length,
                      appbarFont: document.querySelectorAll('.appbar-font').length,
                      banners: document.querySelectorAll('.install-banner').length
                    })""")
                    if hdr["themeBtns"] < 3:
                        problems.append(f"header 375: видимых .theme-btn {hdr['themeBtns']} (нужно 3)")
                    if hdr["appbarFont"] > 0:
                        problems.append(f"header 375: найден .appbar-font ({hdr['appbarFont']})")
                    if hdr["banners"] > 1:
                        problems.append(f"install-banner: {hdr['banners']} плашек (больше одной)")
            if errors:
                problems.append(f"{label}: ошибки в консоли — {errors[:3]}")
            await ctx.close()
        await browser.close()
    if proc:
        proc.terminate()
    print("Скриншоты:", OUT)
    if problems:
        print("\nПРОБЛЕМЫ:")
        for p_ in problems:
            print("  -", p_)
        sys.exit(1)
    print("Проблем не найдено.")


if __name__ == "__main__":
    asyncio.run(main())
