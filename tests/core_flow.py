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


def visible_action(page, cmd):
    assert page.locator(f'main [data-cmd="{cmd}"]').first.evaluate("""el=>{
        const r=el.getBoundingClientRect()
        return r.top>=0 && r.bottom<=document.querySelector('nav').getBoundingClientRect().top
          && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }"""), cmd


def check_collection(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 640})
    page.set_default_timeout(4000)
    page.goto(url)
    loc = page.locator
    loc("#furBox").click()
    expect(loc("[data-cmd=knit]")).to_be_disabled()
    loc("dialog [data-cmd=close]").click()
    page.evaluate("""()=>{
      for(let i=0;i<2;i++)g.encounter({...g.spawn(),grade:'普通',name:'狸花'})(1)
      for(const key of g.albumDistricts()[0].keys)g.records.album[key]=true
      g.records.fur=config.knitting.cost*2
      render(1)
    }""")
    loc("main [data-cmd=album]").click()
    expect(loc(".specimen.missing")).to_have_count(26)
    expect(loc(".specimen.collected").filter(has_text="狸花").first).to_contain_text("持有 2 只")
    expect(loc("dialog")).to_contain_text("13 / 13")
    assert loc("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth")
    before = page.evaluate("g.fish")
    loc("dialog [data-cmd=collection]").click()
    assert page.evaluate("g.fish") == before + 72
    loc("dialog [data-cmd=close]").click()
    loc("#furBox").click()
    loc("[data-cmd=knit]").click()
    expect(loc("[data-cmd=knit]")).to_be_disabled()
    page.reload()
    loc("#furBox").click()
    expect(loc("[data-cmd=knit]")).to_be_disabled()
    loc("[data-cmd=exchange]").click()
    expect(loc("[data-cmd=exchange]")).to_be_disabled()
    page.reload()
    assert page.evaluate("g.fish") == before + 172
    assert page.evaluate("g.records.fur===12 && !g.records.sweaters && !g.collection('album').due")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.close()
    print(f"{width}px 街区图鉴与织衣兑换通过")


def check_reset(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 640})
    page.goto(url)
    assert page.evaluate("""() => {
        const bottom = document.querySelector("nav").getBoundingClientRect().top
        return [...document.querySelectorAll("[data-cmd=meet]")].filter(el=>{
            const r=el.getBoundingClientRect()
            return r.top>=0 && r.bottom<=bottom &&
                el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }).length>=2
    }""")
    expect(page.locator("#offline")).to_be_hidden()
    page.click('nav [data-arg="2"]')
    visible_action(page, "fight")
    page.click('nav [data-arg="3"]')
    expect(page.locator("#lockedSkills")).to_have_js_property("open", False)
    page.click("#lockedSkills summary")
    expect(page.locator("#lockedSkills .card").first).to_be_visible()
    page.evaluate("scrollTo(0,820)")
    page.click('nav [data-arg="0"]')
    page.click('nav [data-arg="3"]')
    expect(page.locator("#lockedSkills")).to_have_js_property("open", True)
    assert abs(page.evaluate("scrollY") - 820) <= 2
    page.click('nav [data-arg="0"]')
    page.evaluate("""()=>{
        // 补齐占领时的威望与时间，避免 NaN 使每次计时都重绘并合上区域菜单。
        const now=Date.now()
        lands.slice(0,4).forEach(l=>Object.assign(l,{
          owned:true,rank:0,fame:100,updated:now,next:now+600000
        }))
        lands[3].raid="黑爪帮"
    }""")
    page.click('nav [data-arg="2"]')
    visible_action(page, "raid")
    assert page.evaluate("region") == 1
    page.click(".district summary")
    assert not page.evaluate("g.collect(Date.now())")
    page.click('[data-cmd=region][data-arg="0"]')
    assert page.evaluate("region") == 0
    page.evaluate("lands.forEach(l=>{l.owned=false;l.raid=null});render(0)")
    page.click("#guide [data-cmd=chapters]")
    expect(page.locator("dialog")).to_contain_text("纪念章")
    page.evaluate("document.querySelector('dialog').scrollTop=900")
    assert page.locator("dialog [data-cmd=close]").first.evaluate("""button=>{
        const r=button.getBoundingClientRect()
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===button
    }""")
    page.click("dialog [data-cmd=close]")
    page.click(".district summary")
    expect(page.locator("[data-cmd=region]").last).to_be_disabled()
    page.click("[data-cmd=region]")
    page.click("#settings")
    page.click("#tips")
    expect(page.locator("#tipsHelp")).to_be_visible()
    page.click("dialog [data-cmd=close]")
    page.evaluate("g.bank={items:{纸箱巷:200},duration:60000};render()")
    page.click("#offline")
    page.click("dialog [data-cmd=close]")
    page.click("#offline")
    page.click("dialog [data-cmd=claim]")
    expect(page.locator("#offline")).to_be_hidden()
    assert page.evaluate("g.fish") == 2
    expect(page.locator("#feedback")).to_contain_text("+2")
    page.click("#throne")
    expect(page.locator("#feedback")).to_be_hidden()
    page.keyboard.press("Escape")
    expect(page.locator("dialog")).to_be_hidden()
    page.evaluate("""() => {
        hero.level = 7
        g.records.endlessBest = 6001
        save()
        localStorage.setItem('unrelated', 'keep')
    }""")
    page.reload()
    assert page.evaluate("hero.level") == 7
    page.click("#settings")
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.click("#reset")
    assert page.evaluate("hero.level") == 7
    page.reload()
    assert page.evaluate("g.records.endlessBest") == 6001
    page.click("#settings")
    page.once("dialog", lambda dialog: dialog.accept())
    with page.expect_event("load", timeout=5000):
        page.click("#reset")
    for _ in range(2):
        assert page.evaluate("hero.level") == 1
        assert page.evaluate("g.records.endlessBest") == 0
        assert page.evaluate("localStorage.getItem('unrelated')") == "keep"
        page.reload()
    page.close()
    print(f"{width}px 取消、确认重开与刷新通过")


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
    visible_action(page, "autoTeam")
    cmd("autoTeam")
    expect(loc("#feedback")).to_contain_text("3/3")
    expect(loc("nav .active[data-tip]")).to_have_count(0)
    team = state()["game"]["squad"]
    assert len(team) == 3
    tab(2)
    visible_action(page, "fight")
    cmd("fight")
    loc("#skip").click()
    expect(dialog).to_contain_text("胜利")
    expect(loc(".battle-summary")).to_contain_text("上次")
    saved = state()
    assert saved["game"]["lands"][0]["owned"]
    assert any(c["name"] == "肥彪" for c in saved["game"]["cats"])
    cmd("close")
    visible_action(page, "fight")
    expect(loc("main [data-cmd=fight]").first).to_have_attribute("data-arg","1")
    loc('main [data-cmd=fight][data-arg="0"]').click()
    loc("#skip").click()
    expect(loc(".battle-summary")).not_to_contain_text("上次")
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


def check_battles(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 640})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_default_timeout(3500)
    page.goto(url)
    loc = page.locator
    # 同品种三只小弟，只调整第二、三位。先败，再换序获胜。
    page.evaluate("""()=>{
      const [a,b,c]=['传功','接棒','截击'].map(talent=>{
        const cat=Object.assign(g.spawn(),{name:'奶牛',talent,hp:148,atk:22})
        g.encounter(cat)(1)
        return cat
      })
      squad.push(c,b,a)
      render(2)
    }""")
    loc('[data-cmd=fight][data-arg="1"]').click()
    loc("#skip").click()
    summary = loc(".battle-summary")
    expect(summary).to_contain_text("截击")
    expect(loc("dialog .advice")).to_contain_text("【天赋】-「传功」")
    expect(loc("dialog .furGain")).to_contain_text("猫毛 +1")
    assert page.evaluate("g.records.fur") == 4
    expect(summary).not_to_contain_text("上次")
    loc("dialog [data-cmd=adjust]").click()
    loc('[data-cmd=up][data-arg="2"]').click()
    loc("main [data-cmd=rematch]").click()
    loc("#skip").click()
    expect(summary).to_contain_text("上次")
    expect(summary).to_contain_text("翻盘")
    expect(summary).to_contain_text("调整出场顺序")
    expect(summary).to_contain_text("攻击 +14")
    expect(summary).to_contain_text("接棒")
    loc("dialog .battle-log summary").click()
    receiver = page.evaluate("squad[2].id")
    expect(loc("dialog .battle-log")).to_contain_text(f"奶牛 #{receiver}")
    assert loc("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth")
    page.reload()
    loc('nav [data-arg="2"]').click()
    loc('[data-cmd=fight][data-arg="1"]').click()
    loc("#skip").click()
    expect(summary).to_contain_text("上次")
    expect(summary).not_to_contain_text("翻盘")
    loc("dialog [data-cmd=close]").click()
    loc('[data-cmd=daily][data-arg="1"]').click()
    loc("#skip").click()
    expect(summary).not_to_contain_text("上次")
    expect(loc("dialog [data-cmd=daily]")).to_have_count(0)
    loc("dialog [data-cmd=close]").click()
    expect(loc('[data-cmd=daily][data-arg="1"]')).to_be_disabled()

    # 同一阵容挑战猫王，只增加一级重爪，实际多扣 8 血。
    def throne():
        loc("#throne").click()
        loc("[data-cmd=monarch]").click()
        loc("#skip").click()

    throne()
    expect(summary).not_to_contain_text("上次")
    loc("dialog [data-cmd=close]").click()
    loc('nav [data-arg="3"]').click()
    loc('[data-cmd=filter][data-arg="可提升"]').click()
    loc("[data-cmd=unlock][data-arg=punch]").click()
    loc("dialog [data-cmd=equip]").click()
    loc('[data-cmd=filter][data-arg="已学"]').click()
    expect(loc("main .card [data-cmd=remove][data-arg=punch]").last).to_be_visible()
    throne()
    expect(summary).to_contain_text("重爪")
    hp = summary.locator("tr").filter(has_text="敌方总余血").locator("td").all_text_contents()
    assert int(hp[0]) - int(hp[1]) == 8
    assert loc("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth")
    assert not errors, errors
    page.close()
    print(f"{width}px 换序翻盘、读档、每日挑战和重爪对照通过")


def check_tower(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 640})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(3000)
    page.goto(url)
    loc = page.locator
    loc("#throne").click()
    expect(loc("[data-cmd=floor]")).to_have_count(5)
    expect(loc("[data-cmd=infiniteFloor]")).to_be_disabled()
    expect(loc('[data-cmd=floor][data-arg="2"]')).to_be_disabled()
    page.evaluate("Object.assign(hero,{hp:10000,atk:3000})")

    def fight():
        loc("[data-cmd=monarch]").click()
        loc("#skip").click()

    # 首战打穿。第二层改成只能打一次，验证失败重试和跨层战报。
    fight()
    expect(loc("dialog")).to_contain_text("加冕")
    assert page.evaluate("g.fish") == 100
    loc("[data-cmd=floor]").click()
    expect(loc(".royal")).to_contain_text("第 2 层")
    expect(loc("[data-cmd=solo]")).to_be_visible()
    page.evaluate("hero.hp=100")
    fight()
    expect(loc(".battle-summary")).not_to_contain_text("上次")
    loc("dialog [data-cmd=adjust]").click()
    loc("[data-cmd=rematch]").click()
    loc("#skip").click()
    expect(loc(".battle-summary")).to_contain_text("上次")
    page.reload()
    loc("#throne").click()
    expect(loc(".royal")).to_contain_text("3000 / 3450")
    loc('[data-cmd=floor][data-arg="1"]').click()
    page.evaluate("hero.hp=10000")
    fight()
    expect(loc("dialog")).to_contain_text("复战胜利")
    assert page.evaluate("g.fish") == 100
    loc("dialog [data-cmd=close]").click()
    page.evaluate("Object.assign(hero,{hp:10000,atk:10000})")
    for n in range(2, 6):
        loc("#throne").click()
        expect(loc(".royal")).to_contain_text(f"第 {n} 层")
        assert loc("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth")
        fight()
        assert page.evaluate("g.records.kingCleared") == n
        loc("dialog [data-cmd=close]").click()
    page.reload()
    loc("#throne").click()
    expect(loc(".royal")).to_contain_text("全部通关")
    fight()
    assert page.evaluate("g.fish") == 1500
    loc("dialog [data-cmd=close]").click()
    loc("#throne").click()
    loc("[data-cmd=infiniteFloor]").click()
    expect(loc(".royal")).to_contain_text("无尽")
    page.evaluate("Object.assign(hero,{hp:100,atk:6001})")
    loc("[data-cmd=endless]").click()
    expect(loc("#arena")).to_contain_text("累计伤害")
    loc("#skip").click()
    expect(loc("dialog h2").first).to_contain_text("新纪录")
    expect(loc(".battle-summary")).to_contain_text("6001")
    assert page.evaluate("g.fish") == 1600
    loc("dialog [data-cmd=adjust]").click()
    loc("[data-cmd=rematch]").click()
    loc("#skip").click()
    expect(loc("dialog")).to_contain_text("追平")
    page.reload()
    expect(loc("#throne")).to_contain_text("6001")
    loc("#throne").click()
    loc("[data-cmd=infiniteFloor]").click()
    page.evaluate("hero.atk++")
    loc("[data-cmd=endless]").click()
    expect(loc("dialog h2").first).to_contain_text("新纪录")
    expect(loc(".battle-summary")).to_contain_text("6002")
    assert page.evaluate("g.fish") == 1700
    assert loc("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth")
    assert not errors, errors
    page.close()
    print(f"{width}px 五层首通、无尽突破、重载和复战通过")


def check_recaps(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 640}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_default_timeout(3000)
    page.clock.install()
    page.add_init_script("""Math.random=()=>0.1
        if(!location.hash)localStorage.clear()""")
    loc = page.locator

    def begin(mode, retry=False):
        page.goto(url)
        page.evaluate("history.replaceState(null, '', '#keep')")
        page.evaluate("""([mode,retry])=>{
          config.capture.modes=[mode]
          g.hero.atk=5
          g.records.firstNormal=true
          if(retry)g.hero.hp=32
        }""", [mode, retry])
        loc("[data-cmd=meet]").first.click()
        loc("[data-cmd=duel]").click()
        loc("#challenge button").click()

    def check(text):
        expect(loc(".recap")).to_contain_text(text)
        assert loc("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth")

    begin("guess")
    loc("#puzzle button").first.click()
    check("闪避")
    begin("hide")
    page.clock.fast_forward(3200)
    for i in (0, 7, 8):
        loc("#puzzle button").nth(i).click()
    check("找到 1/3")
    assert loc(".recap-grid span").count() == 9
    begin("memory", True)
    page.clock.fast_forward(2400)
    loc("#puzzle button").nth(1).click()
    check("第 1 步")
    page.reload()
    check("右上")
    loc(".recap button").click()
    expect(loc(".recap button")).to_be_disabled()
    loc("#challenge .cta").click()
    expect(loc(".recap")).to_have_count(0)
    page.clock.fast_forward(12000)
    check("完成 0/3")
    begin("trap")
    for _ in range(3):
        index = page.evaluate("""()=>{
          const b=g.records.capture.round.board
          return Array.from({length:b.size**2},(_,i)=>i).find(i=>blockStep(b,i)&&!escapePath(b).includes(i))
        }""")
        loc("#puzzle button").nth(index).click()
        if loc(".recap").count():
            break
    check("堵墙")
    assert loc(".recap-grid span").count() == 16
    begin("lure")
    loc("#puzzle button").click()
    check("提前")
    begin("lure")
    page.clock.fast_forward(5000)
    check("错过")
    begin("lure")
    page.clock.fast_forward(1250)
    loc("#puzzle button").click()
    page.clock.fast_forward(3000)
    check("1/5")
    begin("guess")
    loc("#giveUp").click()
    expect(loc(".recap")).to_have_count(0)
    expect(loc("dialog")).not_to_contain_text("升级阿橘")
    assert not errors, errors
    page.close()
    print(f"{width}px 单挑复盘通过")


if __name__ == "__main__":
    demo = Path(__file__).resolve().parents[1] / "demo"
    handler = partial(QuietHandler, directory=str(demo))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=which("chromium"))
            for width in (320, 360):
                url = f"http://127.0.0.1:{server.server_port}/"
                check_collection(browser, url, width)
                check_reset(browser, url, width)
                check_tower(browser, url, width)
                check_battles(browser, url, width)
                check_recaps(browser, url, width)
                exercise(browser, url, width)
            browser.close()
        finally:
            server.shutdown()
