"""Reproducible main-thread work during updates on a synthetic Twitch page."""
from browser import chrome


def measure():
    cards = ''.join(f'<div style="order:{i}"><article><a data-a-target="preview-card-channel-link" href="/stream{499-i}">stream{499-i}</a><div class="tw-media-card-stat">12 viewers</div></article></div>' for i in range(500))
    side = ''.join(f'<div class="side-nav-card"><a class="side-nav-card__link" href="/user{i}">user{i}</a><div class="side-nav-card__live-status"><div class="tw-channel-status-indicator"></div><span>42</span></div></div>' for i in range(60))
    page = f'<div class="side-nav-section">{side}</div><div class="tw-tower">{cards}</div><div role="log" id="chat"></div>'
    with chrome() as (ctx, popup):
        ctx.route('https://**/*',lambda r:r.fulfill(content_type='text/html',body=page))
        p=ctx.new_page()
        p.goto('https://www.twitch.tv/directory/all')
        # A sidebar can finish a frame before the main grid. Exclude both
        # initial sorts from the measurement of subsequent UI updates.
        p.wait_for_function("document.querySelectorAll('[data-tq-order]').length === 560")
        p.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(true)))')
        cdp=ctx.new_cdp_session(p)
        cdp.send('Performance.enable')
        def duration():
            return {v['name']:v['value'] for v in cdp.send('Performance.getMetrics')['metrics']}['TaskDuration']
        p.evaluate("""()=>{window.writes=0;new MutationObserver(rs=>writes+=rs.length).observe(document,{subtree:true,attributes:true,attributeFilter:['data-tq-order']})}""")
        for i in range(3):
            before=duration()
            writes=p.evaluate("""async()=>{
                window.writes=0;
                const side=document.querySelectorAll('.side-nav-card'), chat=document.getElementById('chat');
                for (let i=0;i<40;i++) {
                    for(let j=0;j<20;j++){
                        const message=document.createElement('div');
                        message.innerHTML='<span>test</span><span>text</span>';
                        chat.append(message);
                        if(chat.childElementCount>80)chat.firstChild.remove();
                        side[j].style.opacity=(i%2 ? '1':'.98');
                    }
                    side[i].querySelector('span').textContent=String(100+i);
                    await new Promise(requestAnimationFrame);
                }
                return writes;
            }""")
            print(f'40 frames, main-thread task time {(duration()-before)*1000:.1f} ms, order writes {writes}')


if __name__ == '__main__':
    measure()
