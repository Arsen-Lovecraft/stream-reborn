"""Support for a disposable headless Chrome instance. No real profile or debug port."""
import contextlib
import json
import os
import pathlib
import tempfile
from playwright.sync_api import sync_playwright

BASE = pathlib.Path(__file__).resolve().parents[1]
EXT = BASE / 'extension'
TMP = BASE.parent / 'tmp' / 'twitch_viewer_count_hider'
TMP.mkdir(parents=True, exist_ok=True)
os.environ.update(TEMP=str(TMP), TMP=str(TMP))
tempfile.tempdir = str(TMP)


@contextlib.contextmanager
def chrome(locale='en-US', mobile=False):
    with sync_playwright() as pw, tempfile.TemporaryDirectory(dir=TMP, ignore_cleanup_errors=True) as profile:
        # Playwright emulates the page locale. Chrome reads the manifest locale at startup.
        ui_lang = locale.split('-')[0]
        pathlib.Path(profile, 'Local State').write_text(
            json.dumps({'intl': {'app_locale': ui_lang}}), encoding='utf-8')
        device = dict(pw.devices['Pixel 7']) if mobile else {'viewport': {'width': 1600, 'height': 940}}
        device.pop('default_browser_type', None)
        ctx = pw.chromium.launch_persistent_context(
            profile, channel='chrome', headless=True, locale=locale, **device,
            ignore_default_args=['--disable-extensions'],
            args=['--enable-unsafe-extension-debugging', '--mute-audio', '--no-first-run', '--lang='+ui_lang])
        try:
            client = ctx.browser.new_browser_cdp_session()
            extension = client.send('Extensions.loadUnpacked', {'path': str(EXT)})
            popup = ctx.new_page()
            popup.goto('chrome-extension://' + extension['id'] + '/popup.html')
            popup.wait_for_selector('#enabled:enabled', timeout=5000)
            yield ctx, popup
        finally:
            ctx.close()


if __name__ == '__main__':
    with chrome() as (context, controls):
        print('Chrome', context.browser.version, controls.title())
        controls.locator('body').screenshot(path=TMP / 'popup.png')
