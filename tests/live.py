"""Optional public, read-only smoke test. Never uses the user's Twitch session."""
from browser import chrome
import sys
sys.stdout.reconfigure(encoding='utf-8')
JS = r"""() => {
 const result = {};
 for (const [k,s] of Object.entries({
   side:'[data-a-target=side-nav-live-status] span[aria-hidden=true]',
   sideAlt:'[data-a-target=side-nav-live-status] span[aria-hidden=true] + p',
   badge:'.tw-media-card-stat', game:'.game-card p.game-card__ellipsis a',
   channel:'[data-a-target="animated-channel-viewers-count"]',
   alt:'[data-a-target="animated-channel-viewers-count"] ~ p',
   carousel:'.carousel-metadata p', header:'.directory-header-new__info p[title]',
   mobile:'article div:has(> .tw-channel-status-indicator) + p',
   mobvalue:'button .tw-stat__value', mobhead:'main p:has(> span + span) > span:first-child',
   candidates:'[data-tq-count]', live:'.tw-channel-status-text-indicator',
   follows:'.directory-header-new__info p[title]', controls:'[data-tq-choice]'
 })) {
    let list=[...document.querySelectorAll(s)];
    if (['badge','carousel','header','alt'].includes(k))
      list=list.filter(e=>/viewers?|зрител/i.test(e.textContent));
    if(k==='follows')list=list.filter(e=>/followers?|фолловер/i.test(e.textContent));
    if(list.length)result[k]=[list.length,list.filter(e=>e.checkVisibility()).length];
 }
 const order = new Set([...document.querySelectorAll('[data-tq-order]')].map(e=>e.parentElement));
 result.sorted = [...order].map(parent=>{
    const nodes=[...parent.children].filter(e=>e.hasAttribute('data-tq-order'));
    const keys=nodes.map(e=>e.querySelector('.game-card h2,a[href^="/directory/"] h2')?.textContent ||
       e.querySelector('a.side-nav-card__link,a[data-a-target="preview-card-channel-link"],article a[href]')?.getAttribute('href') || '');
    const collator = new Intl.Collator(['ru','en'],{numeric:true,sensitivity:'base'});
    return [nodes.length,keys.every((v,i)=>!i||collator.compare(v,keys[i-1])>=0),
      nodes.every((e,i)=>!i||+getComputedStyle(e).order>=+getComputedStyle(nodes[i-1]).order)];
 });
 const extra=[...document.querySelectorAll('p,span,div,strong,a')].filter(e=>!e.childElementCount &&
   /^\s*(?:\d[\d\s,.]*[KM]?\s+(?:viewers?|зрител(?:ь|ей|я))|(?:viewers?|зрителей)\s*:\s*[\d\s.,]+)\s*$/i.test(e.textContent)
   && e.checkVisibility() && !e.closest('[role=log],.game-card,.directory-header-new__info,.directory-header,[data-a-target=category-card]'));
 if(extra.length) result.leaks=extra.slice(0,3).map(e=>e.className);
 let d=document.querySelector('[data-test-selector=stream-info-card-component__description]');
 if(d)result.embed={category:!!d.querySelector('a'),count:/viewer|зрител/i.test(d.innerText)};
 return result;
}"""


def visit(p, route, name):
    try:
        p.goto(route, wait_until='domcontentloaded', timeout=25000)
        p.wait_for_timeout(10500)
        if p.locator('#browse-sort-drop-down').count():
            p.locator('#browse-sort-drop-down').first.evaluate('b=>b.click()')
            p.wait_for_timeout(500)
        print(name, p.evaluate(JS), flush=True)
    except Exception as exc:
        print(name, str(exc)[:150], flush=True)


def check():
    channel = None
    with chrome() as (ctx, popup):
        p = ctx.new_page()
        for path in ['directory/all','directory','','directory/category/minecraft','search?term=minecraft']:
            visit(p,'https://www.twitch.tv/'+path,path or 'home')
            if not channel and p.locator('a[data-a-target="preview-card-channel-link"]').count():
                channel = p.locator('a[data-a-target="preview-card-channel-link"]').first.get_attribute('href')
            if path.startswith('search'):
                print('search results', p.locator('.search-result-card, .search-results article').count())
        if channel:
            visit(p,'https://www.twitch.tv'+channel, 'channel')
            p.route('http://localhost/',lambda r:r.fulfill(content_type='text/html',body=
                f'<iframe width="960" height="540" src="https://player.twitch.tv/?channel={channel[1:]}&parent=localhost&autoplay=false&muted=true"></iframe>'))
            p.goto('http://localhost/',wait_until='domcontentloaded')
            p.wait_for_timeout(10000)
            for frame in p.frames:
                if frame.url.startswith('https://player.twitch.tv/'):
                    print('embed',frame.evaluate(JS), flush=True)
    with chrome('ru-RU',mobile=True) as (ctx, popup):
        p=ctx.new_page()
        visit(p,'https://m.twitch.tv/directory','mobile directory')
        visit(p,'https://m.twitch.tv/directory/category/minecraft','mobile game')
        if channel:
            visit(p,'https://m.twitch.tv'+channel,'mobile channel')


if __name__ == '__main__':
    check()
