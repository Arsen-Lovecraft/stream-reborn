"""Offline integration tests with Chrome's real MV3/content-script/Storage APIs."""
from pathlib import Path
from browser import chrome

HERE = Path(__file__).parent
checks = 0


def check(ok, reason):
    global checks
    assert ok, reason
    checks += 1


def fixture(route):
    url = route.request.url
    if 'player.twitch.tv' in url:
        html = ('<p data-test-selector="stream-info-card-component__description">'
                'Playing <a href="/category">Game 2</a> for 4,482 viewers</p>'
                '<div data-a-target="player-viewer-count">123</div>')
    elif 'm.twitch.tv' in url:
        html = (HERE / 'mobile.html').read_text(encoding='utf-8')
    elif 'www.twitch.tv' in url:
        html = (HERE / 'fixture.html').read_text(encoding='utf-8')
    else:
        html = '<div data-a-target="viewer-count">10 viewers</div>'
    route.fulfill(content_type='text/html; charset=utf-8', body=html)


def ids(p, group):
    return p.locator('#'+group+' > *').evaluate_all('nodes=>nodes.map(el=>el.id)')


def visible(p, expected, *names):
    for name in names:
        el = p.locator('#'+name)
        check(el.count() == 1 and el.is_visible() == expected, f'{name} should be visible={expected}')


def settle(p):
    p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')


def check_language(popup, lang):
    manifest = popup.evaluate('chrome.runtime.getManifest()')
    check(popup.locator('html').get_attribute('lang') == lang, 'first launch language')
    check(manifest['name'] == popup.title() == 'Stream Reborn', 'manifest and popup name')
    check(popup.locator('h1').text_content() == manifest['name'], 'visible brand')
    check(manifest['action']['default_icon'] == manifest['icons'], 'toolbar and extension icons match')
    check(manifest['action']['default_title'] == manifest['name'] + ' — ' + popup.locator('#motto').text_content(), 'localized title')
    check(manifest['description'].startswith('Скрывает' if lang == 'ru' else 'Hide viewer'), 'localized description')
    check(popup.evaluate("chrome.storage.local.get('language')") == {}, 'no implicit language override')


def main():
    for locale in ('en-US', 'fr-FR'):
        with chrome(locale) as (_, popup):
            check_language(popup, 'en')
    with chrome('ru-RU') as (ctx, popup):
        check_language(popup, 'ru')
        errors = []
        ctx.on('weberror', lambda err: errors.append(str(err.error)))
        ctx.route('https://**/*', fixture)
        popup.set_default_timeout(5000)
        p = ctx.new_page()
        p.set_default_timeout(4500)
        p.goto('https://www.twitch.tv/directory/all')
        p.wait_for_selector('#streams [data-tq-order]')
        settle(p)
        hidden = ('count','sideN','sideAlt','sidenum','carouselN','searchN',
                  'channelN','channelAlt','one','foreign','widget','suggest')
        keep = ('live','liveSide','liveRu','title','title2','category','followers','time','plays',
                'header','gameN','ruN','categoryStat',
                'dur','misc','tag','chat','ad','more','subs','rec','recent','suggestF')
        original = ['z','ad','b','a','more']
        alpha = ['a','ad','b','z','more']
        visible(p,False,*hidden,'vw1','vw2')
        visible(p,True,*keep)
        check(ids(p,'streams')==alpha, 'cards and ad in actual DOM')
        check(ids(p,'games')==['g1','g2'], 'natural sort in Russian')
        check(ids(p,'side')==['ae','ze'], 'wrapped sidebar')
        for icon in ['dot','person']:
            check(p.locator('#'+icon).evaluate("e=>getComputedStyle(e,'::before').content")=='"LIVE"', icon+' badge')
        visible(p,False,'personIcon')
        p.evaluate("""()=>{
          const off=document.createElement('div'); off.id='off';
          off.innerHTML='<div class="side-nav-card"><a href="/aardvark" class="side-nav-card__link"><p>Offline</p></a></div>';
          document.getElementById('side').prepend(off);
        }""")
        settle(p)
        check(ids(p,'side')==['ae','ze','off'],'online first even when login sorts last')
        p.locator('#off p').evaluate("e=>e.textContent='Прямая трансляция, Chess'")
        settle(p)
        check(ids(p,'side')==['off','ae','ze'],'collapsed channel went live')
        p.locator('#off p').evaluate("e=>e.textContent='Не в сети'")
        settle(p)
        check(ids(p,'side')==['ae','ze','off'],'collapsed channel went offline')
        p.locator('#ae .side-nav-card').evaluate("e=>e.dataset.live='false'")
        settle(p)
        check(ids(p,'side')==['ze','off','ae'],'explicit offline overrides stale status')
        p.locator('#ae .side-nav-card').evaluate("e=>e.dataset.live='true'")
        settle(p)
        check(ids(p,'side')==['ae','ze','off'],'online group is alphabetized')
        check(p.evaluate("""async()=>{
            let writes=0;
            const obs=new MutationObserver(records=>writes+=records.length);
            obs.observe(document,{subtree:true,attributes:true,attributeFilter:['data-tq-order']});
            document.getElementById('b').style.opacity='.92';
            document.getElementById('sideN').textContent='9.8K';
            document.getElementById('gameN').textContent='51K viewers';
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
            obs.disconnect();
            return writes===0;
        }"""),'no order writes on animation and count changes')
        visible(p,True,'gameN')
        visible(p,False,'sideN')
        check(ids(p,'vod')==['v1','v2'], 'recording order untouched')
        check(popup.locator('#motto').inner_text().lower()=='люди важнее цифр', 'Russian motto')
        check(popup.locator('#slogan').inner_text().startswith('Люблю твич,'), 'Russian slogan')
        popup.locator('#language').click()
        check(popup.locator('#slogan').inner_text().startswith('I love Twitch,'), 'English slogan')
        check(popup.locator('#sortLabel').inner_text()=='Disable sorting by viewers', 'English labels')
        popup.reload()
        popup.wait_for_selector('#enabled:enabled')
        check(popup.locator('html').get_attribute('lang')=='en', 'popup language stored')
        popup.locator('#language').click()
        p.evaluate("""()=>{document.getElementById('tip').append('Прямая трансляция', ' | 972 зрителя')}""")
        settle(p)
        check(p.locator('#tip').inner_text()=='Прямая трансляция','split hover text')
        p.evaluate("""()=>{document.getElementById('tip').lastChild.data=' | 1 зритель'}""")
        settle(p)
        check(p.locator('#tip').inner_text()=='Прямая трансляция','updated split hover text')
        check(p.locator('#streams > *').evaluate_all('a=>a.map(e=>+getComputedStyle(e).order)') == list(range(5)), 'visual order')
        check(p.locator('select').input_value() == 'recommended', 'native select')
        check(p.locator('#mixed').inner_text()=='LIVE · 04:32', 'mixed text')
        check(p.locator('#mixed').get_attribute('aria-label')=='LIVE · 04:32', 'mixed label')
        check(p.locator('#browse-sort-drop-down').get_attribute('data-tq-label').startswith('А'), 'local sort label')
        check(p.evaluate("""()=>{let x=0; const el=document.querySelector('#vw1'); el.addEventListener('click',()=>x++);el.click();return x===0}"""),'viewer action blocked')
        embed = p.frames[1]
        check('4,482' not in embed.locator('p').inner_text() and embed.locator('a').is_visible(), 'embedded link')
        check(not embed.locator('div').is_visible(), 'embedded player count')
        check(p.evaluate("""()=>new Promise(r=>{
            history.pushState({},'', '/search?term=test');
            document.querySelector('#hover').innerHTML='<div role="tooltip"><span id="dynamic">3 зрителя</span><span id="other">92 followers</span></div>';
            document.querySelector('#count').firstChild.data='91.4K viewers';
            requestAnimationFrame(()=>r(!document.querySelector('#dynamic').checkVisibility() && !document.querySelector('#count').checkVisibility()));
        })"""), 'SPA and dynamic stats hidden at first frame')
        visible(p,True,'other')
        p.evaluate("document.getElementById('dynamic').textContent='10 followers'")
        visible(p,True,'dynamic')
        p.evaluate("document.getElementById('dynamic').firstChild.data='1 зритель'")
        visible(p,False,'dynamic')
        p.evaluate("""()=>{
          window.saved=document.getElementById('z');
          saved.addEventListener('click',()=>saved.dataset.clicked='yes');
          const d=document.createElement('div'); d.id='c'; d.style.order='5';
          d.innerHTML='<article><a href="/carrot" data-a-target="preview-card-channel-link">Carrot</a><div class="tw-media-card-stat" id="newN">1.2K viewers</div></article>';
          document.querySelector('#streams').append(d);
        }""")
        settle(p)
        check(ids(p,'streams')==['a','ad','b','c','more','z'],'infinite loading')
        visible(p,False,'newN')
        popup.locator('#hideCounts').click()
        p.wait_for_selector('#count')
        visible(p,True,*hidden)
        visible(p,False,'vw2')
        check(ids(p,'streams')==['a','ad','b','c','more','z'],'hide toggle independent')
        check('4,482' in embed.locator('p').inner_text(), 'embed restoration')
        check('1,200' in p.locator('#mixed').inner_text(), 'text restoration')
        check(p.locator('#tip').inner_text()=='Прямая трансляция | 1 зритель', 'latest tooltip restored')
        popup.locator('#hideCounts').click()
        p.wait_for_selector('#count',state='hidden')
        popup.locator('#random').click()
        p.wait_for_selector('[data-tq-label^="Вразброс"]')
        first=ids(p,'streams')
        check(ids(p,'side')[-1]=='off','live first while shuffled')
        check(set(first)==set(original+['c']) and first[1]=='ad' and first[4]=='more','stable set')
        p.evaluate("document.getElementById('count').textContent='10 viewers'")
        settle(p)
        check(first==ids(p,'streams'), 'random stability')
        popup.locator('#disableViewerSort').click()
        p.wait_for_selector('#vw1')
        visible(p,False,*hidden)
        check(ids(p,'streams')==original+['c'],'native order restored')
        check(p.locator('select').input_value()=='viewers','original select restored')
        check(ids(p,'side')==['off','ze','ae'],'sidebar order restored')
        check(p.evaluate("()=>{saved.click();return document.getElementById('z')===saved && saved.dataset.clicked==='yes'}"),'original handler')
        popup.locator('#disableViewerSort').click()
        p.wait_for_selector('[data-tq-label^="Вразброс"]')
        check(ids(p,'streams')==first,'same shuffle on reactivation')
        popup.locator('#alpha').click()
        p.wait_for_selector('[data-tq-label^="А"]')
        p.evaluate("document.getElementById('c').remove()")
        settle(p)
        check(ids(p,'streams')==alpha,'removed card')
        mobile=ctx.new_page()
        mobile.goto('https://m.twitch.tv/directory/category/test')
        mobile.wait_for_selector('#channelN',state='hidden')
        visible(mobile,False,'channelN','mobileCard')
        visible(mobile,True,'f','f2','n','dot','n2','categoryN')
        check('зрител' in mobile.locator('#mixed').inner_text(), 'mobile Russian label')
        check('Viewers' in mobile.locator('#english').inner_text(), 'mobile English label')
        outside=ctx.new_page()
        outside.goto('https://example.org/')
        check(outside.locator('div').is_visible(),'no access outside Twitch')
        popup.locator('#enabled').click()
        p.wait_for_selector('#vw2')
        mobile.wait_for_selector('#n')
        visible(p,True,*hidden,*keep)
        visible(p,True,'personIcon')
        check(p.locator('#dot').evaluate("e=>getComputedStyle(e,'::before').content")=='none','original dot')
        check('зрителей' in mobile.locator('#mixed').inner_text(),'mobile restoration')
        check(ids(p,'streams')==original and not p.locator('[data-tq-order]').count(), 'master switch restoration')
        check(p.locator('#count').inner_text()=='10 viewers','latest count restored')
        check(p.locator('#b').evaluate("e=>e.style.order==='2' && e.style.opacity==='0.92'"),'page CSS intact')
        p.reload()
        p.wait_for_selector('html[data-tq-show]',state='attached')
        visible(p,True,'count','vw1')
        popup.reload()
        popup.wait_for_selector('#enabled:enabled')
        check(not popup.locator('#enabled').is_checked(),'stored preference')
        popup.locator('#enabled').click()
        p.wait_for_selector('#count',state='hidden')
        p.wait_for_selector('[data-tq-order]')
        check(ids(p,'streams')==alpha,'re-enabled across tabs')
        check(not errors, errors[:2])
        print(f'PASS: {checks} assertions in Chrome {ctx.browser.version}')


if __name__ == '__main__':
    main()
