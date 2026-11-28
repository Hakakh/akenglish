// Hàm dùng chung. Nội dung người dùng nhập luôn được đưa vào trang dưới dạng văn bản.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter(c => c != null && c !== false));
  return el;
}

export function mount(...nodes) {
  document.getElementById('app').replaceChildren(...nodes);
  window.scrollTo(0, 0);
}

let toastTimer;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Đã sao chép link'); }
  catch { window.prompt('Sao chép link này:', text); }
}

export function randomId(len) {
  const abc = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(len)), n => abc[n % abc.length]).join('');
}

const base = () => location.origin + location.pathname;
export const learnUrl = id => `${base()}?bai=${id}`;
export const editUrl = (id, key) => `${base()}?bai=${id}#sua=${key}`;
