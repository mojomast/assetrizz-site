export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const sleep = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
export const spriteUrl = (slug) => `./sprites/${slug}.png`;
export async function getJSON(p) { const r = await fetch(p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); }
/* tiny JSON syntax colouring */
export function hl(obj, space = 2) {
  const t = typeof obj === 'string' ? obj : JSON.stringify(obj, null, space);
  return esc(t).replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    (m, s, colon, b, n) => s ? (colon ? `<span class="tk-k">${s}</span>${colon}` : `<span class="tk-s">${s}</span>`) : b ? `<span class="tk-b">${b}</span>` : `<span class="tk-n">${n}</span>`);
}
export function copyButtons(root = document) {
  $$('.cp button', root).forEach((b) => b.addEventListener('click', async () => {
    const txt = b.parentElement.querySelector('pre').textContent;
    try { await navigator.clipboard.writeText(txt); b.textContent = 'COPIED'; } catch (e) { b.textContent = 'SELECT+COPY'; }
    setTimeout(() => (b.textContent = 'COPY'), 1400);
  }));
}
