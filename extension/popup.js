'use strict';
const byId = id => document.getElementById(id);
const english = {
  motto: 'People matter more than numbers',
  hideLabel: 'Hide stream viewer counts',
  sortLabel: 'Disable sorting by viewers',
  orderLabel: 'Local order',
  alpha: 'A–Z', random: 'Shuffle',
  note: 'Only loaded cards are reordered. Twitch chooses which results to send.',
  slogan: 'I love Twitch, but I’m so fucking sick of viewbotters!'
};
const russian = Object.fromEntries(Object.keys(english).map(id => [id, byId(id).textContent]));
let prefs;
function translate(lang) {
  document.documentElement.lang = lang;
  const ru = lang === 'ru';
  byId('language').textContent = ru ? 'English' : 'Русский';
  byId('language').lang = ru ? 'en' : 'ru';
  for (const [id,label] of Object.entries(ru ? russian : english)) byId(id).textContent = label;
  if (prefs) paint(prefs);
}
function paint(next) {
  prefs = next;
  const ru = document.documentElement.lang === 'ru';
  byId('status').textContent = prefs.enabled ?
    (ru ? 'Включено' : 'Enabled') :
    (ru ? 'Выключено' : 'Disabled');
  for (const id of ['enabled','hideCounts','disableViewerSort']) {
    byId(id).checked = prefs[id];
    byId(id).disabled = id !== 'enabled' && !prefs.enabled;
  }
  byId('order').disabled = !(prefs.enabled && prefs.disableViewerSort);
  document.querySelector('input[value="' + prefs.order + '"]').checked = true;
}
function error() {
  byId('status').textContent = document.documentElement.lang === 'ru' ? 'Ошибка настроек' : 'Settings unavailable';
}
byId('language').addEventListener('click', () => {
  const language = document.documentElement.lang === 'ru' ? 'en' : 'ru';
  translate(language);
  chrome.storage.local.set({language}).catch(error);
});
document.addEventListener('change', event => {
  const input = event.target;
  const data = input.name === 'order' ? {order:input.value} : {[input.id]:input.checked};
  chrome.storage.local.set(data).catch(error);
});
const defaultLanguage = chrome.i18n.getUILanguage().split('-')[0] === 'ru' ? 'ru' : 'en';
translate(defaultLanguage);
chrome.storage.local.get('language').then(({language}) => {
  if (language === 'ru' || language === 'en') translate(language);
  return followQuietSettings(paint);
}).catch(error);
