'use strict';

const quietDefaults = Object.freeze({
  enabled: true, hideCounts: true, disableViewerSort: true, order: 'alpha'
});

function quietSettings(raw) {
  const values = { ...quietDefaults };
  for (const key of ['enabled', 'hideCounts', 'disableViewerSort']) {
    if (typeof raw[key] === 'boolean') values[key] = raw[key];
  }
  if (raw.order === 'random') values.order = 'random';
  return values;
}

// Subscribe before the first read so a newly opened frame cannot lose a change.
function followQuietSettings(apply) {
  let generation = 0;
  async function read() {
    const current = ++generation;
    const raw = await chrome.storage.local.get(quietDefaults);
    if (generation === current) apply(quietSettings(raw));
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && Object.keys(changes).some(k => k in quietDefaults)) read();
  });
  return read();
}
