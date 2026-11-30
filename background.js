const bloqueados = {}; // tabId -> { dominio: cantidad }
const TODOS = ['main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object', 'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'webtransport', 'webbundle', 'other'];

async function reglas() {
  const { permitidos = [], confiables = [], activo = false } = await chrome.storage.local.get(['permitidos', 'confiables', 'activo']);
  const viejas = (await chrome.declarativeNetRequest.getDynamicRules()).map(r => r.id);
  const nuevas = [];
  if (activo) {
    // 1) bloquear todo; las páginas completas se mandan a un aviso
    nuevas.push({ id: 1, priority: 1, action: { type: 'block' }, condition: { resourceTypes: TODOS.filter(t => t !== 'main_frame') } });
    nuevas.push({ id: 2, priority: 1, action: { type: 'redirect', redirect: { regexSubstitution: `chrome-extension://${chrome.runtime.id}/fuera.html#\\0` } }, condition: { regexFilter: '^https?://.*', resourceTypes: ['main_frame'] } });
    // 2) dejar pasar los permitidos
    const dom = [...new Set([...permitidos, ...confiables])];
    if (dom.length) nuevas.push({ id: 3, priority: 2, action: { type: 'allow' }, condition: { requestDomains: dom, resourceTypes: TODOS } });
    // 3) los "confiables" pueden cargar lo que quieran
    if (confiables.length) nuevas.push({ id: 4, priority: 3, action: { type: 'allowAllRequests' }, condition: { requestDomains: confiables, resourceTypes: ['main_frame', 'sub_frame'] } });
  }
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: viejas, addRules: nuevas });
  chrome.action.setBadgeText({ text: activo ? '' : 'off' });
  chrome.action.setBadgeBackgroundColor({ color: '#777' });
}
chrome.runtime.onInstalled.addListener(reglas);
chrome.runtime.onStartup.addListener(reglas);
chrome.storage.onChanged.addListener((c) => { if (c.permitidos || c.confiables || c.activo) reglas(); });

chrome.webRequest.onBeforeRequest.addListener((d) => { if (d.type === 'main_frame' && d.tabId >= 0) bloqueados[d.tabId] = {}; }, { urls: ['<all_urls>'] });
chrome.webRequest.onErrorOccurred.addListener((d) => {
  if (d.tabId < 0 || d.error !== 'net::ERR_BLOCKED_BY_CLIENT') return;
  let h; try { h = new URL(d.url).hostname; } catch { return; }
  const b = bloqueados[d.tabId] = bloqueados[d.tabId] || {};
  b[h] = (b[h] || 0) + 1;
  const n = Object.values(b).reduce((s, x) => s + x, 0);
  chrome.action.setBadgeBackgroundColor({ tabId: d.tabId, color: '#2f8f5b' });
  chrome.action.setBadgeText({ tabId: d.tabId, text: String(n > 999 ? '999+' : n) }).catch(() => {});
  chrome.storage.session.set({ bloqueados });
}, { urls: ['<all_urls>'] });
chrome.tabs.onRemoved.addListener((id) => delete bloqueados[id]);
chrome.storage.session.get('bloqueados').then(s => Object.assign(bloqueados, s.bloqueados || {}));
chrome.runtime.onMessage.addListener((m, _s, r) => { if (m.tipo === 'bloqueados') r(bloqueados[m.tabId] || {}); });
