const url = decodeURIComponent(location.hash.slice(1));
let dom = ''; try { dom = new URL(url).hostname.replace(/^www\./, ''); } catch {}
document.getElementById('d').textContent = dom;
document.title = `${dom} — no está en tu lista`;
async function sumar(confiar) {
  const st = await chrome.storage.local.get({ permitidos: [], confiables: [] });
  const p = { permitidos: [...new Set([...st.permitidos, dom])] };
  if (confiar) p.confiables = [...new Set([...st.confiables, dom])];
  await chrome.storage.local.set(p);
  setTimeout(() => location.replace(url), 400);
}
document.getElementById('permitir').onclick = () => sumar(false);
document.getElementById('confiar').onclick = () => sumar(true);
document.getElementById('volver').onclick = () => history.back();
