// Trang soạn và sửa bài
import { h, mount, toast, copyText, randomId, learnUrl, editUrl } from './util.js';
import { TYPES, POS, tokenize, autoType, parseBulk } from './text.js';
import { getStore, remember, forget, isDemo } from './store.js';

const SAMPLE = `restaurant | nhà hàng | ˈrestrɒnt | n
in a restaurant | trong một nhà hàng
we | chúng tôi | wiː | pron
are | thì, ở | ɑː | v
We are in a restaurant. | Chúng tôi đang ở trong một nhà hàng.`;

export function showEditor({ id = null, key = null, data = null }) {
  let items = data ? data.items.map(i => ({ ...i })) : [];
  let dirty = false;
  const touch = () => { dirty = true; status.textContent = 'Có thay đổi chưa lưu'; };
  window.onbeforeunload = e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };

  const status = h('span', { class: 'muted', role: 'status' });
  const title = h('input', { id: 'title', maxlength: 120, placeholder: 'Ví dụ: Grade 6 – Unit 1 – Vocabulary', value: data?.title || '', oninput: touch });
  const rows = h('div', { class: 'rows' });
  const count = h('span', { class: 'muted' });
  const share = h('section', { class: 'card share' });

  function renderRows() {
    count.textContent = `${items.length} mục`;
    rows.replaceChildren(...(items.length ? items.map(row) : [h('p', { class: 'empty' }, 'Chưa có mục nào. Dán danh sách ở ô bên trên hoặc bấm "Thêm một mục".')]));
  }

  function row(item, i) {
    const autoOpt = h('option', { value: 'auto' });
    const relabel = () => { autoOpt.textContent = `Tự động (${TYPES[autoType(item.en || '')]})`; };
    relabel();
    const field = (name, label, extra = {}) => h('input', {
      value: item[name] || '', placeholder: label, 'aria-label': `${label}, mục ${i + 1}`, class: `f-${name}`, ...extra,
      oninput: e => { item[name] = e.target.value; touch(); if (name === 'en') relabel(); },
    });
    const select = (name, label, options) => {
      const s = h('select', { 'aria-label': `${label}, mục ${i + 1}`, class: `f-${name}`, onchange: e => { item[name] = e.target.value; touch(); } }, options);
      s.value = item[name] || options[0].value;
      return s;
    };
    const move = d => { const j = i + d; if (j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]]; touch(); renderRows(); };
    return h('div', { class: 'row' },
      h('span', { class: 'num' }, String(i + 1)),
      field('en', 'Tiếng Anh', { autocapitalize: 'off', spellcheck: 'true', lang: 'en' }),
      field('vi', 'Nghĩa tiếng Việt'),
      field('ipa', 'Phiên âm (tuỳ chọn)'),
      select('type', 'Loại', [autoOpt, ...Object.entries(TYPES).map(([v, t]) => h('option', { value: v }, t))]),
      select('pos', 'Từ loại', [h('option', { value: '' }, 'Từ loại…'), ...POS.map(p => h('option', { value: p }, p))]),
      h('span', { class: 'tools' },
        h('button', { type: 'button', title: 'Đưa lên', 'aria-label': 'Đưa lên', onclick: () => move(-1) }, '↑'),
        h('button', { type: 'button', title: 'Đưa xuống', 'aria-label': 'Đưa xuống', onclick: () => move(1) }, '↓'),
        h('button', { type: 'button', title: 'Chèn mục bên dưới', 'aria-label': 'Chèn mục bên dưới', onclick: () => { items.splice(i + 1, 0, blank()); touch(); renderRows(); } }, '+'),
        h('button', { type: 'button', title: 'Xoá mục', 'aria-label': 'Xoá mục', class: 'danger', onclick: () => { items.splice(i, 1); touch(); renderRows(); } }, '✕')));
  }

  const blank = () => ({ type: 'auto', en: '', vi: '', ipa: '', pos: '' });
  const bulk = h('textarea', { id: 'bulk', rows: 6, spellcheck: 'false', placeholder: SAMPLE });

  function addBulk() {
    const added = parseBulk(bulk.value);
    if (!added.length) return toast('Chưa có dòng nào hợp lệ');
    items = [...items.filter(i => i.en.trim() || i.vi.trim()), ...added];
    bulk.value = '';
    touch(); renderRows(); toast(`Đã thêm ${added.length} mục`);
  }

  function collect() {
    const name = title.value.trim();
    if (!name) { title.focus(); throw new Error('Hãy đặt tên bài'); }
    if (bulk.value.trim()) throw new Error('Ô dán danh sách còn chữ. Bấm "Thêm vào bài" hoặc xoá ô đó.');
    const clean = items
      .map(i => ({ type: i.type || 'auto', en: i.en.trim().replace(/\s+/g, ' '), vi: (i.vi || '').trim(), ipa: (i.ipa || '').trim(), pos: i.pos || '' }))
      .filter(i => i.en || i.vi);
    const bad = clean.findIndex(i => !tokenize(i.en).length);
    if (bad >= 0) throw new Error(`Mục ${bad + 1} chưa có tiếng Anh`);
    if (!clean.length) throw new Error('Bài cần ít nhất 1 mục');
    if (clean.length > 300) throw new Error('Mỗi bài tối đa 300 mục, hãy tách thành nhiều bài');
    return { title: name, items: clean };
  }

  const saveBtn = h('button', { class: 'primary', onclick: save }, 'Lưu bài');
  async function save() {
    let d;
    try { d = collect(); } catch (e) { return toast(e.message); }
    saveBtn.disabled = true; status.textContent = 'Đang lưu…';
    const snapshot = JSON.stringify([title.value, items]);
    try {
      const store = await getStore();
      if (id) await store.update(id, key, d);
      else {
        const newId = randomId(10), newKey = randomId(32);
        await store.create(newId, newKey, d);
        id = newId; key = newKey;
        history.replaceState(null, '', editUrl(id, key));
      }
      remember(id, key, d.title);
      dirty = JSON.stringify([title.value, items]) !== snapshot;   // gõ thêm trong lúc đang lưu
      if (!dirty) { items = d.items.map(i => ({ ...i })); renderRows(); }
      status.textContent = dirty ? 'Có thay đổi chưa lưu' : 'Đã lưu';
      renderShare(); toast('Đã lưu bài');
    } catch (e) {
      status.textContent = 'Chưa lưu được';
      toast(e.code === 'permission-denied' ? 'Không lưu được: link sửa không đúng hoặc luật Firestore chưa đúng' : `Không lưu được: ${e.message}`);
    } finally { saveBtn.disabled = false; }
  }

  function linkLine(label, note, url) {
    return h('div', { class: 'linkline' },
      h('strong', {}, label), h('span', { class: 'muted' }, note),
      h('div', {}, h('input', { readonly: true, value: url, 'aria-label': label, onfocus: e => e.target.select() }),
        h('button', { onclick: () => copyText(url) }, 'Sao chép')));
  }

  function renderShare() {
    share.hidden = !id;
    if (!id) return;
    share.replaceChildren(
      h('h2', {}, 'Link của bài này'),
      linkLine('Link học', isDemo ? 'Chế độ thử: chỉ mở được trên máy này.' : 'Gửi cho học viên.', learnUrl(id)),
      linkLine('Link sửa', 'Giữ riêng và lưu lại: ai có link này sẽ sửa và xoá được bài.', editUrl(id, key)),
      h('div', { class: 'actions' },
        h('a', { class: 'button', href: learnUrl(id), target: '_blank', rel: 'noopener' }, 'Học thử'),
        h('button', { class: 'danger', onclick: remove }, 'Xoá bài')));
  }

  async function remove() {
    if (!confirm('Xoá hẳn bài này? Link học sẽ không dùng được nữa.')) return;
    try {
      await (await getStore()).remove(id, key);
      forget(id); dirty = false; location.href = location.pathname;
    } catch (e) { toast(`Không xoá được: ${e.message}`); }
  }

  mount(
    h('header', { class: 'top' },
      h('a', { href: location.pathname, class: 'back' }, '← Bài của tôi'),
      h('h1', {}, id ? 'Sửa bài' : 'Tạo bài mới')),
    share,
    h('section', { class: 'card' }, h('label', { for: 'title' }, 'Tên bài'), title),
    h('section', { class: 'card' },
      h('label', { for: 'bulk' }, 'Dán nhanh nhiều mục'),
      h('p', { class: 'muted' }, 'Mỗi dòng: tiếng Anh | nghĩa | phiên âm | từ loại. Hai phần sau có thể bỏ trống. Cũng dán được các cột từ Excel hoặc Google Sheets. Xếp theo thứ tự từ → cụm → câu để học dần.'),
      bulk,
      h('div', { class: 'actions' }, h('button', { onclick: addBulk }, 'Thêm vào bài'))),
    h('section', { class: 'card' },
      h('div', { class: 'between' }, h('h2', {}, 'Nội dung bài'), count),
      rows,
      h('div', { class: 'actions' }, h('button', { onclick: () => { items.push(blank()); touch(); renderRows(); rows.lastElementChild.querySelector('input').focus(); } }, '+ Thêm một mục'))),
    h('div', { class: 'savebar' }, status, saveBtn));
  renderRows(); renderShare();
}
