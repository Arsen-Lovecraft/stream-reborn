<p align="center">
  <strong>English</strong> &nbsp;·&nbsp; <a href="README.ru.md">Русский</a>
</p>

![Stream Reborn — People matter more than numbers](docs/images/banner-en.jpg)

<p align="center">
  <a href="https://github.com/Arsen-Lovecraft/stream-reborn/releases/latest/download/stream-reborn.zip"><img src="docs/images/download-en.svg" alt="Download stream-reborn.zip" width="246" height="46"></a>
</p>

<p align="center">
  <a href="https://github.com/Arsen-Lovecraft/stream-reborn/releases/latest">Latest release</a> ·
  <a href="#installation">Installation</a> ·
  <a href="LICENSE">MIT license</a> ·
  <a href="https://github.com/Arsen-Lovecraft/stream-reborn/issues/new/choose">Report a bug</a>
</p>

**Stream Reborn** is a Chrome extension that hides live viewer counts on Twitch. Pick a stream by its title, game or preview. Sort by channel name or shuffle the list to give a small channel a chance to appear first.

![The same channels before and after the extension sorts live channels by name and replaces counts with LIVE](docs/images/sidebar-en.png)

*The same test sidebar in Chrome with both switches off and on. Channel names and viewer counts are fictional.*

## Installation

You’ll need **Chrome 133 or later on desktop**. The download is ready to use.

1. [Download **stream-reborn.zip**](https://github.com/Arsen-Lovecraft/stream-reborn/releases/latest/download/stream-reborn.zip). Extract it into a folder you can leave in place.
2. Type `chrome://extensions` in the address bar and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Refresh your Twitch tabs. Pin the red **SR** icon in Chrome’s extensions menu.

If you downloaded **Source code (zip)**, select the `extension` subfolder.

## What changes

<img src="docs/images/popup-en.png" align="right" width="300" alt="English settings for Stream Reborn">

**Viewer counts.** Individual stream counts disappear from cards, the sidebar and channel pages. LIVE, uptime, follower counts, recorded video views and category totals stay visible.

**Sorting.** Channels start in **A–Z** order. Choose **Shuffle** for a random order that stays stable as counts change. Live channels come first within each sidebar group.

**Controls.** Open **SR** to change either setting independently. You can hide counts and keep Twitch’s usual order. The top switch restores the original interface.

**Language.** The menu opens in English unless Chrome is in Russian. Your language choice in **SR** overrides this default.

**Previews.** Chrome gets a head start on nearby thumbnails as you scroll. Loading ahead may use additional bandwidth.

<br clear="right">

## Updates and support

To update, extract the [latest release](https://github.com/Arsen-Lovecraft/stream-reborn/releases/latest) into the same folder, click **Reload** in `chrome://extensions` and refresh Twitch. If you remove the extension, refresh any existing tabs.

If a count slips through, [open an issue](https://github.com/Arsen-Lovecraft/stream-reborn/issues/new/choose) with your browser version, Twitch language and the page type. Crop out any personal information.

[Chrome installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) · [Build and tests](docs/DEVELOPMENT.md) · [Privacy](PRIVACY.md#english)

[MIT license](LICENSE) · Free to use, modify and redistribute, including commercially. Keep the copyright and license notices with copies or substantial portions of the work.

Independent project. Twitch Interactive, Inc. does not sponsor or endorse this extension.

## How it works

1. [CSS](extension/content.css) hides known counters at document start. [Scoped checks](extension/counts.js) handle labels in stream metadata. A [MutationObserver](extension/content.js) handles new elements during navigation and scrolling.
2. [Local sorting](extension/sorting.js) reorders loaded cards within each group. It uses channel logins and category names for alphabetical order, or a deterministic hash of those names for shuffle.
3. [IntersectionObserver](extension/images.js) tracks roughly two screens below and one above the viewport. It can only prioritize images once Twitch provides the URLs.
4. The `storage` permission saves [settings](extension/settings.js) locally in your browser profile. Page access is restricted to `https://*.twitch.tv/*`. The extension has no backend, telemetry or Twitch account API access.

Twitch decides which results to send. The extension cannot detect viewbots or change server recommendations. Numbers embedded in video, third-party widgets or unfamiliar layouts may remain visible.
