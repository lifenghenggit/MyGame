"""Run with python tests/core_flow.py using Playwright and Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright, expect


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 640}, reduced_motion="reduce")
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.add_init_script("""let seed=123;
        Math.random=()=>window.draw ?? ((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
        """)
    page.goto(url)
    loc = page.locator
    dialog = loc("dialog")

    def state():
        return page.evaluate("JSON.parse(localStorage.getItem('catstreet-v91'))")

    def cmd(name):
        loc(f'[data-cmd="{name}"]').first.click()

    def tab(index):
        loc(f'nav [data-arg="{index}"]').click()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

    def start(rare=False):
        loc(".rare[data-cmd=meet]" if rare else "[data-cmd=meet]").first.click()
        # 固定抽题，操作和结算都经过页面。
        page.evaluate("window.draw=.1")
        cmd("duel")
        page.evaluate("window.draw=null")

    def win():
        loc("#challenge button").click()
        tiles = loc("#puzzle button")
        if "躲猫猫" in dialog.inner_text():
            cats = [i for i, text in enumerate(tiles.all_text_contents()) if text == "🐱"]
            assert cats
            for i in cats:
                tiles.nth(i).click()
        else:
            expect(dialog).to_contain_text("猜拳")
            # 固定抽题为出爪、扑咬交替或三招循环。
            sequence = loc("#cue").inner_text().split(" → ")[:-1]
            predicted = sequence[len(sequence) % len(set(sequence))]
            counter = {"出爪": "闪避", "扑咬": "出爪", "闪避": "扑咬"}
            tiles.filter(has_text=counter[predicted]).click()
        expect(dialog.locator("h2")).to_contain_text("胜利")

    for index in (1, 3, 0, 2):
        tab(index)
    cmd("fight")
    loc("#skip").click()
    expect(dialog).to_contain_text("落败")
    cmd("close")
    tab(0)
    start()
    page.reload()
    expect(dialog).to_contain_text("躲猫猫")
    win()
    cmd("close")
    refresh = state()["districts"][0]["refresh"]
    for _ in range(3):
        start()
        loc("#giveUp").click()
        expect(dialog).to_contain_text("逃走")
        cmd("close")
    expect(loc("[data-cmd=meet]")).to_have_count(2)
    assert state()["districts"][0]["refresh"] == refresh
    for _ in range(2):
        start()
        win()
        cmd("close")
    tab(1)
    cmd("autoTeam")
    team = state()["game"]["squad"]
    assert len(team) == 3
    tab(2)
    cmd("fight")
    loc("#skip").click()
    expect(dialog).to_contain_text("胜利")
    saved = state()
    assert saved["game"]["lands"][0]["owned"]
    assert any(c["name"] == "肥彪" for c in saved["game"]["cats"])
    cmd("close")
    cmd("fight")
    loc("#skip").click()
    cmd("close")
    assert saved["districts"] == state()["districts"]
    tab(0)
    expect(loc(".rare[data-cmd=meet]")).to_have_count(1)
    start(True)
    loc("#giveUp").click()
    cmd("close")
    after = state()["districts"][0]
    before = saved["districts"][0]
    assert before["refresh"] == after["refresh"]
    assert [a["grade"] for a, b in zip(after["pool"], before["pool"]) if a != b] == ["中级"]
    start(True)
    win()
    expect(dialog).to_contain_text("首只中级猫")
    assert state()["game"]["squad"] == team
    assert dialog.evaluate("d=>d.scrollWidth<=d.clientWidth")
    cmd("mediumJoin")
    updated = state()["game"]["squad"]
    assert sum(a != b for a, b in zip(team, updated)) == 1
    assert any(c["grade"] == "中级" and c["id"] in updated for c in state()["game"]["cats"])
    tab(2)
    cmd("assign")
    cmd("work")
    tab(3)
    cmd("train")
    page.reload()
    game = state()["game"]
    assert game["hero"]["level"] == 2 and game["lands"][0]["worker"]
    assert game["squad"] == updated
    assert game["records"]["mediumGuided"]
    # 首占后，普通猫即使全部逃走也不再补充。
    for _ in range(4):
        start()
        loc("#giveUp").click()
        cmd("close")
    expect(loc("[data-cmd=meet]")).to_have_count(0)
    assert not errors, errors
    page.close()
    print(f"{width}px 核心流程通过")


if __name__ == "__main__":
    demo = Path(__file__).resolve().parents[1] / "demo"
    handler = partial(QuietHandler, directory=str(demo))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=which("chromium"))
            for width in (320, 360):
                exercise(browser, f"http://127.0.0.1:{server.server_port}/", width)
            browser.close()
        finally:
            server.shutdown()
