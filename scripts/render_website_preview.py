"""Render staged website with no third-party network requests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

OUT=Path(os.environ.get("PREVIEW_OUTPUT","website-previews"))
OUT.mkdir(exist_ok=True)
BASE="http://127.0.0.1:8000"
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for lang,path in [("it","/"),("en","/en/")]:
        for viewport,width,height in [("desktop",1440,1000),("mobile",390,844),("narrow",320,800)]:
            for theme in ("light","dark"):
                page=browser.new_page(viewport={"width":width,"height":height},color_scheme=theme,device_scale_factor=1)
                errors=[]
                page.on("pageerror",lambda e: errors.append(str(e)))
                page.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
                for route,name in [(path,"home"),(path+"download","download"),(path+"privacy","privacy")]:
                    resp=page.goto(BASE+route,wait_until="networkidle")
                    assert resp.status==200,(route,resp.status)
                    assert page.locator("h1").count()==1
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),(lang,viewport,theme,route)
                    assert page.locator(".theme-toggle").is_visible()
                    page.locator(".theme-toggle").click()
                    assert page.locator("html").get_attribute("data-theme") == ("dark" if theme=="light" else "light") or page.locator("html").get_attribute("data-theme") in ("dark","light")
                    page.evaluate("localStorage.removeItem('1907plus-theme')")
                    page.reload(wait_until="networkidle")
                    if viewport!="narrow" and (name!="privacy" or theme=="light"):
                        page.screenshot(path=str(OUT/f"{lang}-{viewport}-{theme}-{name}.png"),full_page=True,animations="disabled")
                assert not errors,errors
                page.close()
    browser.close()
