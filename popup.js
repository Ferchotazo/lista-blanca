const $ = (id) => document.getElementById(id);
const BASICOS = ['google.com', 'google.com.ar', 'gstatic.com', 'googleapis.com', 'googleusercontent.com', 'youtube.com', 'ytimg.com', 'googlevideo.com', 'ggpht.com', 'whatsapp.com', 'whatsapp.net', 'wikipedia.org', 'wikimedia.org', 'github.com', 'githubassets.com', 'githubusercontent.com'];
let tab, host = '', st = {};
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sinWww = (h) => h.replace(/^www\./, '');
const en = (lista, d) => lista.some(x => d === x || d.endsWith('.' + x));

async function guardar(p) { Object.assign(st, p); await chrome.storage.local.set(p); pintar(); }

async function pintar() {
  $('activo').checked = st.activo;
  $('estado').textContent = st.activo ? 'prendida' : 'en pausa'; $('estado').className = 'estado small ' + (st.activo ? 'ok' : 'muted');
  $('intro').hidden = st.permitidos.length + st.confiables.length > 0;
  $('host').textContent = host || '—';
  const conf = en(st.confiables, host), perm = en(st.permitidos, host);
  $('hostEstado').textContent = conf ? '⭐ Confiable: carga todo' : perm ? 'Permitido (lo de otros sitios se bloquea)' : 'No está en tu lista';
  $('confiar').textContent = conf ? 'Dejar de confiar' : 'Confiar en este sitio';
  $('confiar').disabled = !host;
  const b = await chrome.runtime.sendMessage({ tipo: 'bloqueados', tabId: tab.id });
  $('bloq').innerHTML = Object.entries(b).sort((x, y) => y[1] - x[1]).map(([d, n]) => `<div class="dom"><span class="n">${esc(d)}</span><span class="muted small">${n}</span>${en(st.permitidos, d) ? '<span class="ok small">permitido ✓</span>' : `<button data-p="${esc(d)}">Permitir</button>`}</div>`).join('') || `<span class="muted">${st.activo ? 'Nada bloqueado 🎉' : 'Está en pausa, no se bloquea nada.'}</span>`;
  $('bloq').querySelectorAll('[data-p]').forEach(x => x.onclick = () => guardar({ permitidos: [...st.permitidos, x.dataset.p] }));
  const todos = [...st.confiables.map(d => [d, true]), ...st.permitidos.filter(d => !st.confiables.includes(d)).map(d => [d, false])];
  $('lista').innerHTML = todos.map(([d, c]) => `<div class="dom"><span class="n">${c ? '⭐ ' : ''}${esc(d)}</span><button data-q="${esc(d)}">Quitar</button></div>`).join('') || '<span class="muted">Tu lista está vacía.</span>';
  $('lista').querySelectorAll('[data-q]').forEach(x => x.onclick = () => guardar({ permitidos: st.permitidos.filter(d => d !== x.dataset.q), confiables: st.confiables.filter(d => d !== x.dataset.q) }));
}

$('activo').onchange = (e) => guardar({ activo: e.target.checked });
$('confiar').onclick = () => {
  const h = sinWww(host);
  if (en(st.confiables, host)) guardar({ confiables: st.confiables.filter(d => !(host === d || host.endsWith('.' + d))) });
  else guardar({ confiables: [...st.confiables, h], permitidos: [...new Set([...st.permitidos, h])] });
};
$('basicos').onclick = () => guardar({ permitidos: [...new Set([...st.permitidos, ...BASICOS])] });
$('agregar').onclick = () => {
  const d = $('nuevo').value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  if (d) guardar({ permitidos: [...new Set([...st.permitidos, d])] }); $('nuevo').value = '';
};
$('nuevo').onkeydown = (e) => { if (e.key === 'Enter') $('agregar').click(); };
$('tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b)); $('vPagina').hidden = b.dataset.v !== 'pagina'; $('vLista').hidden = b.dataset.v !== 'lista'; };

(async () => {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const u = new URL(tab.url);
    if (u.protocol === 'chrome-extension:' && u.pathname === '/fuera.html') host = new URL(decodeURIComponent(u.hash.slice(1))).hostname;
    else if (/^https?:$/.test(u.protocol)) host = u.hostname;
  } catch {}
  st = await chrome.storage.local.get({ activo: false, permitidos: [], confiables: [] });
  pintar();
})();
