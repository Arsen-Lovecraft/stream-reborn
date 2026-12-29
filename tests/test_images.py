"""Exercise preloading, scrolling and cleanup without sending real requests."""
from collections import Counter
from browser import chrome


def main():
    with chrome('ru-RU') as (ctx, popup):
        requests = Counter()
        def serve(route):
            if route.request.resource_type == 'image':
                requests[route.request.url] += 1
                route.fulfill(content_type='image/svg+xml', body='<svg xmlns="http://www.w3.org/2000/svg" width="60" height="80"/>')
            else:
                route.fulfill(content_type='text/html', body="""<style>
                  .tw-tower {display:grid;grid-template-columns:repeat(5,1fr)}
                  .tw-tower > div {height:160px} img {width:60px;height:80px}
                  main {height:400px;overflow:auto;overflow-anchor:none}
                  </style><main data-a-target="root-scroller"></main>""")
        ctx.route('https://**/*', serve)
        p = ctx.new_page()
        p.set_default_timeout(5000)
        cdp = ctx.new_cdp_session(p)
        cdp.send('Network.enable')
        priorities = {}
        def capture(event):
            if event['type'] == 'Image':
                req = event['request']
                priorities[req['url'].rsplit('/',1)[1]] = req['initialPriority']
        cdp.on('Network.requestWillBeSent', capture)
        p.goto('https://www.twitch.tv/')
        p.evaluate("""()=>{
          const rows = ['game','stream'].map(kind=>{
            const items=Array.from({length:10},(_,i)=>{
              const idx=9-i;
              if (kind==='game') return '<div><div class="game-card"><a href="/directory/category/g'+idx+'"><h2>Game '+idx+'</h2><img class="tw-image" src="/game'+i+'"></a></div></div>';
              return '<div><article><a class="preview-card-image-link" href="/channel'+idx+'"><img class="tw-image" src="/stream'+i+'"></a><img src="/avatar'+i+'"><div class="tw-media-card-stat">4 viewers</div></article></div>';
            });
            return '<div class="tw-tower" id="'+kind+'">'+items.join('')+'</div>';
          });
          // A shelf can mount its placeholders before Twitch supplies the URLs.
          // Requests already dispatched by an HTML parser cannot be reprioritized
          // reliably. A second, direct insertion below checks that case too.
          document.querySelector('main').innerHTML=rows.join('').replaceAll(' src=', ' data-src=');
          queueMicrotask(()=>{for (const img of document.images) img.src=img.dataset.src});
        }""")
        p.wait_for_function('document.images.length===30 && [...document.images].every(i=>i.naturalWidth)')
        p.wait_for_selector('#stream [data-tq-order]')
        assert len(requests)==30 and max(requests.values())==1, requests
        assert p.locator('#game img[fetchpriority=high]').count()==10
        assert p.locator('#stream img[fetchpriority=high]').count()==10
        assert p.locator('img[src*="avatar"][fetchpriority]').count()==0
        assert p.locator('.tw-media-card-stat:visible').count()==0
        assert p.locator('#game h2').first.inner_text()=='Game 0'
        assert p.locator('#stream a').first.get_attribute('href')=='/channel0'
        assert all(priorities[f'game{i}']=='High' for i in range(10)), priorities
        assert all(priorities[f'stream{i}']=='High' for i in range(10)), priorities
        popup.locator('#enabled').click()
        p.wait_for_selector('html[data-tq-off]',state='attached')
        assert p.locator('[fetchpriority]').count()==0
        assert p.locator('#stream a').first.get_attribute('href')=='/channel9'
        popup.locator('#enabled').click()
        p.wait_for_selector('#stream [data-tq-order]')
        p.evaluate("""()=>{
          document.querySelector('main').insertAdjacentHTML('beforeend',
            '<div class="game-card"><img class="tw-image" src="/direct"></div>'+
            '<div class="game-card"><img class="tw-image" fetchpriority="low" src="/explicit"></div>')
        }""")
        p.wait_for_function('document.images.length===32 && [...document.images].every(i=>i.naturalWidth)')
        assert p.locator('[src="/explicit"]').get_attribute('fetchpriority')=='low'
        p.evaluate("""()=>{
          history.pushState({},'', '/directory/all');
          document.querySelector('main').innerHTML='<div class="game-card"><img class="tw-image" src="/other"></div>'
        }""")
        p.wait_for_function('document.images[0].naturalWidth > 0')
        assert len(requests)==33 and max(requests.values())==1
        # Deep, native lazy images. A regular viewport observer would miss
        # these until they passed the inner scroller's clipping boundary.
        p.evaluate("""()=>{
          const s=document.querySelector('main');
          s.innerHTML='<div style="height:7600px"></div>'+
            '<div class="game-card"><img class="tw-image" id="aheadGame" loading="lazy" src="/aheadGame"></div>'+
            '<a class="preview-card-image-link"><img id="aheadStream" loading="lazy" src="/aheadStream"></a>'+
            '<div style="height:6500px"></div>'+
            '<a class="preview-card-image-link"><img id="distant" loading="lazy" src="/distant"></a>'+
            '<div style="height:3000px"></div>';
        }""")
        p.wait_for_function('document.querySelector("main").scrollHeight>16000')
        p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
        assert len(requests)==33, requests
        assert p.locator('img[loading=lazy]').count()==3
        p.evaluate('document.querySelector("main").scrollTop=6700')
        p.wait_for_function("['aheadGame','aheadStream'].every(id=>document.getElementById(id).loading==='eager' && document.getElementById(id).naturalWidth)")
        assert p.evaluate("""()=>['aheadGame','aheadStream'].every(id=>{
          const img=document.getElementById(id);
          return img.getBoundingClientRect().top>document.querySelector('main').getBoundingClientRect().bottom
        })""")
        assert p.locator('#distant').get_attribute('loading')=='lazy'
        assert len(requests)==35, requests
        p.evaluate('document.querySelector("main").scrollTop=13300')
        p.wait_for_function("document.getElementById('distant').loading==='eager' && document.getElementById('distant').naturalWidth")
        p.wait_for_function("document.getElementById('aheadGame').loading==='lazy'")
        # Append a new row above the viewport and return towards it.
        p.evaluate("""()=>{document.querySelector('main').insertAdjacentHTML('beforeend',
            '<div class="game-card" style="position:relative;top:-8500px"><img id="back" class="tw-image" loading="lazy" src="/back"></div>')}""")
        p.evaluate("""()=>{const s=document.querySelector('main'), img=document.getElementById('back');
          s.scrollTop+=img.getBoundingClientRect().top-s.getBoundingClientRect().top+240}""")
        p.wait_for_function("document.getElementById('back').loading==='eager' && document.getElementById('back').naturalWidth")
        assert p.evaluate("document.getElementById('back').getBoundingClientRect().bottom<document.querySelector('main').getBoundingClientRect().top")
        popup.locator('#enabled').click()
        p.wait_for_selector('html[data-tq-off]',state='attached')
        assert p.locator('img[loading=lazy]').count()==4
        assert p.locator('[fetchpriority]').count()==0
        assert len(requests)==37 and max(requests.values())==1, requests
        print('PASS: 20 priority hints, two forward scrolls, reverse scroll, SPA, 37 images, no duplicate requests')


if __name__ == '__main__':
    main()
