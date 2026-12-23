"""Run python tests/save_guard.py against isolated same-origin tabs."""
from core_flow import (partial, QuietHandler, Path, ThreadingHTTPServer, Thread,
                       sync_playwright, which, expect)


def raw(page):
    return page.evaluate("localStorage.getItem('catstreet-v91')")


def damaged(ctx, url):
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_function("localStorage.getItem('catstreet-v91')")
    variants = page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('catstreet-v91'))
        const invalid=[s=>s.game.squad=[999],s=>s.game.lands[0]={owned:true},
            s=>s.game.hero.level=-1,s=>s.game.records.album=[]]
        return invalid.map(change=>{
            const copy=structuredClone(s)
            change(copy)
            return JSON.stringify(copy)
        })
    }""")
    for value in ["{", "", "null", '{"game":{}}', *variants]:
        page.goto(url + "LICENSE.txt")
        page.evaluate("v=>localStorage.setItem('catstreet-v91',v)", value)
        page.goto(url)
        page.reload()
        assert raw(page) == value, "异常原文被覆盖"
        expect(page.locator("#saveGuard")).to_be_visible()
        page.once("dialog", lambda d: d.dismiss())
        page.click("#discardSave")
        assert raw(page) == value
    page.evaluate("""()=>{
        Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}
    }""")
    page.once("dialog", lambda d: d.accept())
    page.click("#discardSave")
    assert raw(page) == value
    page.reload()
    page.once("dialog", lambda d: d.accept())
    with page.expect_event("load"):
        page.click("#discardSave")
    page.wait_for_function("JSON.parse(localStorage.getItem('catstreet-v91'))?.game.hero.level===1")
    assert page.evaluate("localStorage.getItem('catstreet-v91.damaged')") == value
    assert not errors, errors
    page.close()


def conflict(ctx, url):
    a, b = ctx.new_page(), ctx.new_page()
    a.goto(url)
    a.wait_for_function("localStorage.getItem('catstreet-v91')")
    a.evaluate("hero.level=7;save()")
    b.goto(url)
    a.click("#settings")
    a.once("dialog", lambda d: d.accept())
    with a.expect_event("load"):
        a.click("#reset")
    a.wait_for_function("JSON.parse(localStorage.getItem('catstreet-v91'))?.game.hero.level===1")
    b.reload()
    assert b.evaluate("hero.level") == 1, "旧页面离开时写回了旧进度"
    expect(b.locator("#saveGuard")).to_be_visible()
    a.evaluate("hero.level=8;save()")
    b.evaluate("hero.level=5;save()")
    a.close()
    b.reload()
    assert b.evaluate("hero.level") == 8
    expect(b.locator("#saveGuard")).to_have_count(0)
    b.close()


def fallback(ctx, url):
    # No Web Locks or storage notification. The pre-write check must still work.
    ctx.add_init_script("""
        Object.defineProperty(navigator,'locks',{value:undefined})
        addEventListener('storage', e=>e.stopImmediatePropagation())
    """)
    a, b = ctx.new_page(), ctx.new_page()
    a.goto(url)
    a.evaluate("hero.level=4; save()")
    b.goto(url)
    b.evaluate("hero.level=8; save()")
    a.evaluate("hero.level=6; save()")
    expect(a.locator("#saveGuard")).to_be_visible()
    a.close()
    b.reload()
    assert b.evaluate("hero.level") == 8


def legacy(ctx, url):
    page = ctx.new_page()
    page.goto(url)
    page.wait_for_function("localStorage.getItem('catstreet-v91')")
    page.goto(url + "LICENSE.txt")
    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('catstreet-v91'))
        s.game.hero.level=7
        delete s.game.records.kingBest
        delete s.game.records.seen
        delete s.game.records.fur
        s.game.records.crowned=true
        localStorage.setItem('catstreet-v91', JSON.stringify(s))
    }""")
    page.goto(url)
    page.wait_for_function("JSON.parse(localStorage.getItem('catstreet-v91')).game.records.kingCleared===1")
    assert page.evaluate("hero.level===7 && g.records.fur===0")
    expect(page.locator("#saveGuard")).to_have_count(0)


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=str(Path(__file__).resolve().parents[1] / "demo"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        failures = []
        for test in (damaged, conflict, fallback, legacy):
            context = browser.new_context(viewport={"width": 320, "height": 640})
            context.set_default_timeout(3000)
            try:
                test(context, f"http://127.0.0.1:{server.server_port}/")
                print(test.__name__, "通过")
            except Exception as error:
                failures.append((test.__name__, str(error)))
            finally:
                context.close()
        browser.close()
        server.shutdown()
        assert not failures, failures
