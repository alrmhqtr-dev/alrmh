"""Website check: both languages, desktop and phone widths.

Checks the branch cards (name, place, tap-to-call number, directions opening Google Maps
in a new tab), the links into the customer app, the language switch, right-to-left in
Arabic, no sideways scrolling on a phone, no page errors, and no axe issues.

    cd apps/site && pnpm build && pnpm exec vite preview --port 4175 --strictPort &
    AXE=/path/to/axe.min.js SITE=http://localhost:4175 APP=https://app.example python3 tests/e2e/site.py

APP must match the VITE_APP_URL the site was built with (default: the Vercel preview of the app).
"""
import os, sys
from urllib.parse import unquote
from playwright.sync_api import sync_playwright

SITE = os.environ.get("SITE", "http://localhost:4175").rstrip("/")
APP = os.environ.get("APP", "https://alrmh-app-alrmhqtr-dev.vercel.app").rstrip("/")
AXE = open(os.environ["AXE"]).read()
CHROME = os.environ.get("CHROME_PATH", "/usr/bin/google-chrome")

BRANCHES = {
    "ar": [("فرع العزيزية", "العزيزية، الدوحة، قطر", "tel:+97430306767", "+974 3030 6767", "العزيزية+الدوحة"),
           ("فرع الوكرة", "الوكرة، قطر", "tel:+97450843123", "+974 5084 3123", "الوكرة+قطر")],
    "en": [("Al Aziziyah Branch", "Al Aziziyah, Doha, Qatar", "tel:+97430306767", "+974 3030 6767", "العزيزية+الدوحة"),
           ("Al Wakrah Branch", "Al Wakrah, Qatar", "tel:+97450843123", "+974 5084 3123", "الوكرة+قطر")],
}

passed, failed = 0, []


def check(name, ok, detail=""):
    global passed
    if ok:
        passed += 1
        print("ok  ", name)
    else:
        failed.append(name)
        print("FAIL", name, detail)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    for lang, path in (("ar", "/"), ("en", "/en/")):
        for width in (1280, 375):
            tag = f"{lang} {width}px"
            page = browser.new_page(viewport={"width": width, "height": 860})
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.goto(SITE + path, wait_until="networkidle")
            page.wait_for_timeout(300)

            html = page.locator("html")
            check(f"{tag}: lang and direction", html.get_attribute("lang") == lang and html.get_attribute("dir") == ("rtl" if lang == "ar" else "ltr"))
            check(f"{tag}: no sideways scrolling", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))

            cards = page.locator(".branch")
            check(f"{tag}: two branch cards", cards.count() == 2, cards.count())
            for i, (name, place, tel, shown, query) in enumerate(BRANCHES[lang]):
                card = cards.nth(i)
                check(f"{tag}: {name} name and place", card.locator("h3").inner_text().strip() == name and place in card.inner_text())
                phone = card.locator("a.branch-phone")
                check(f"{tag}: {name} phone is tap to call", phone.get_attribute("href") == tel and phone.inner_text().strip() == shown)
                d = card.locator("a.btn")
                href = unquote(d.get_attribute("href") or "")
                check(f"{tag}: {name} directions open Google Maps in a new tab",
                      href.startswith("https://www.google.com/maps/search/?api=1&query=") and query in href
                      and d.get_attribute("target") == "_blank" and "noopener" in (d.get_attribute("rel") or ""), href)
                check(f"{tag}: {name} directions button visible", d.is_visible())

            app_links = [a.get_attribute("href") for a in page.locator(f'a[href^="{APP}"]').all()]
            check(f"{tag}: app links carry the language", len(app_links) >= 4 and all(f"lang={lang}" in h for h in app_links), app_links)
            check(f"{tag}: install link", any(h.startswith(f"{APP}/install?") for h in app_links))

            other = "/en/" if lang == "ar" else "/"
            check(f"{tag}: language switch", page.locator(f'a.lang[href="{other}"]').count() == 1)

            page.add_script_tag(content=AXE)
            issues = page.evaluate("""async () => (await axe.run(document, { resultTypes: ['violations'] })).violations
              .map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(', '))""")
            check(f"{tag}: no accessibility issues", not issues, issues)
            check(f"{tag}: no page errors", not errors, errors)
            page.close()

    # The switch leads to the other language and back.
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    page.goto(SITE + "/")
    page.locator("a.lang").click()
    page.wait_for_load_state()
    ok = page.locator("html").get_attribute("lang") == "en"
    page.locator("a.lang").click()
    page.wait_for_load_state()
    check("language switch goes to English and back", ok and page.locator("html").get_attribute("lang") == "ar")
    browser.close()

print(f"\n{passed} passed, {len(failed)} failed")
sys.exit(1 if failed else 0)
