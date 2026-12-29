![twitch reborn — People matter more than numbers](docs/images/banner-en.jpg)

<p align="center">
  <a href="https://github.com/Arsen-Lovecraft/twitch-reborn/releases/latest/download/twitch-reborn.zip"><img src="docs/images/download-en.svg" alt="Download twitch-reborn.zip" width="246" height="46"></a>
</p>

<p align="center">
  <a href="https://github.com/Arsen-Lovecraft/twitch-reborn/releases/latest">Latest release</a> ·
  <a href="#installation">Installation</a> ·
  <a href="README.md">Русский</a> ·
  <a href="https://github.com/Arsen-Lovecraft/twitch-reborn/issues/new/choose">Report a bug</a>
</p>

**twitch reborn** hides individual live viewer counts in Chrome. Pick a stream by its title, game or preview. A channel with twelve viewers can end up at the top of your list.

![The same channels before and after the extension sorts live channels by name and replaces counts with LIVE](docs/images/sidebar-en.png)

*Screenshots of the extension in Chrome using fictional channels and counts. Both switches are on in the right panel.*

## Installation

Use **Google Chrome 133 or newer on a computer**.

1. [Download **twitch-reborn.zip**](https://github.com/Arsen-Lovecraft/twitch-reborn/releases/latest/download/twitch-reborn.zip). Extract it into a permanent folder that contains `manifest.json`.
2. Type `chrome://extensions` in the address bar and enable **Developer mode**.
3. Click **Load unpacked** and select that folder.
4. Refresh your Twitch tabs. Pin the red **TR** icon in Chrome’s extensions menu. Open **TR** and click **English** to switch from Russian.

If you downloaded **Source code (zip)**, select the `extension` subfolder. Keep the unpacked folder in place.

## What changes

<img src="docs/images/popup-en.png" align="right" width="300" alt="English settings for twitch reborn">

**Viewer counts.** Individual stream counts disappear from cards, the sidebar and channel pages. LIVE, uptime, follower counts, recorded video views and category totals stay visible.

**Sorting.** Choose **A–Z** or **Shuffle**. Live channels come first within each sidebar group. Shuffled channels keep their relative order when the count changes.

**Controls.** Both switches work independently. For example, you can hide the counts and keep Twitch’s usual order. The top switch restores the original interface.

**Previews.** Chrome gets a head start on nearby thumbnails as you scroll. Loading ahead may use additional bandwidth.

<br clear="right">

## Updates and support

To update, extract the [latest release](https://github.com/Arsen-Lovecraft/twitch-reborn/releases/latest) into the same folder, click **Reload** in `chrome://extensions` and refresh Twitch. If you remove the extension, refresh any existing tabs.

If a count slips through, [open an issue](https://github.com/Arsen-Lovecraft/twitch-reborn/issues/new/choose) with your browser version, Twitch language and the page type. Crop out any personal information.

[Chrome installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) · [Build and tests](docs/DEVELOPMENT.md) · [Privacy](PRIVACY.md#english)

This independent project is unaffiliated with Twitch. Twitch and the Twitch logo belong to Twitch Interactive, Inc.

## How it works

1. [CSS](extension/content.css) hides known counters at document start. [Scoped checks](extension/counts.js) handle labels in stream metadata. A [MutationObserver](extension/content.js) handles new elements during navigation and scrolling.
2. [Local sorting](extension/sorting.js) reorders loaded cards within each group. It uses channel logins and category names for alphabetical order, or a deterministic hash of those names for shuffle.
3. [IntersectionObserver](extension/images.js) tracks roughly two screens below and one above the viewport. It can only prioritize images once Twitch provides the URLs.
4. The `storage` permission saves [settings](extension/settings.js) locally in your browser profile. Page access is restricted to `https://*.twitch.tv/*`. The extension has no backend, telemetry or Twitch account API access.

Twitch decides which results to send. The extension cannot detect viewbots or change server recommendations. Numbers embedded in video, third-party widgets or unfamiliar layouts may remain visible.
