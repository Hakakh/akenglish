// Trang học: Gõ câu, Luyện nghe, Nghe & nói
import { h, mount, toast } from './util.js';
import { tokenize, typeOf, norm, looksVietnamese, matchWords, TYPES, POS } from './text.js';

const MODES = {
  type: ['Gõ câu', 'Nghe phát âm rồi gõ lại.'],
  listen: ['Luyện nghe', 'Ẩn chữ và nghĩa, nghe rồi viết.'],
  speak: ['Nghe & nói', 'Nghe rồi đọc lại vào micro.'],
};
const LEVELS = {
  basic: ['Cơ bản', 'Từ → cụm → câu', ['vocab', 'phrase', 'sentence']],
  middle: ['Trung cấp', 'Từ → câu', ['vocab', 'sentence']],
  hard: ['Nâng cao', 'Chỉ luyện câu', ['sentence']],
};
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let slow = false;

function speak(text) {
  if (!('speechSynthesis' in window)) return toast('Trình duyệt này không đọc được tiếng Anh');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === 'en-US') || null;
  u.rate = slow ? 0.65 : 0.95;
  speechSynthesis.speak(u);
}
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function showStart(data) {
  document.title = `${data.title} · Gõ & Nhớ`;
  let mode = 'type', level = 'basic';
  const pool = l => data.items.filter(i => LEVELS[l][2].includes(typeOf(i)));
  if (!pool(level).length) level = Object.keys(LEVELS).find(l => pool(l).length) || 'basic';

  function choices(name, map, current, pick) {
    return h('fieldset', {}, h('legend', {}, name), Object.entries(map).map(([k, [label, desc]]) => {
      const n = name === 'Độ khó' ? pool(k).length : null;
      return h('label', { class: 'choice' },
        h('input', { type: 'radio', name, value: k, checked: k === current, disabled: n === 0, onchange: () => pick(k) }),
        h('span', {}, h('strong', {}, label), h('small', {}, n === null ? desc : `${desc} · ${n} mục`)));
    }));
  }

  mount(h('section', { class: 'card start' },
    h('h1', {}, data.title),
    h('div', { class: 'cols' },
      choices('Chế độ học', MODES, mode, k => { mode = k; }),
      choices('Độ khó', LEVELS, level, k => { level = k; })),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: slow, onchange: e => { slow = e.target.checked; } }), ' Đọc chậm'),
    h('button', { class: 'primary big', onclick: () => session(data, pool(level), mode) }, 'Bắt đầu')));
}

function session(data, queue, mode) {
  // Tra phiên âm và từ loại của từng từ trong câu từ các mục từ vựng của bài
  const dict = new Map(data.items.filter(i => tokenize(i.en).length === 1).map(i => [norm(i.en), i]));
  const stats = { done: 0, right: 0, errors: 0, combo: 0, best: 0, review: new Set(), skipped: new Set(), start: Date.now() };
  let index = 0, solved = false, ctrlAlone = false, recog = null, current;

  const el = {
    pos: h('span', {}), bar: h('progress', { max: queue.length, value: 0, 'aria-label': 'Tiến độ' }),
    time: h('span', { class: 'time' }, '00:00'), combo: h('b', {}, '0'), acc: h('b', {}, '–'),
    stage: h('section', { class: 'stage' }), actions: h('div', { class: 'actions center' }),
  };
  const timer = setInterval(() => { el.time.textContent = fmt(Math.floor((Date.now() - stats.start) / 1000)); }, 1000);

  function score() {
    el.combo.textContent = stats.combo;
    const total = stats.right + stats.errors;
    el.acc.textContent = total ? `${Math.round(100 * stats.right / total)}%` : '–';
  }
  function mistake() {
    stats.errors++; stats.combo = 0; current.clean = false; stats.review.add(current.item); score();
  }

  function onKeyDown(e) {
    ctrlAlone = e.key === 'Control' && !e.repeat;
    if (e.key === 'Enter' && !e.repeat && !e.isComposing) {
      if (e.target.closest?.('button, a')) return;           // để nút đang chọn tự xử lý
      e.preventDefault();
      if (solved) next(); else if (mode === 'speak') current.record?.();
    } else if (e.key === 'Tab' && e.target.classList?.contains('typing')) {
      e.preventDefault(); current.peek();
    }
  }
  function onKeyUp(e) { if (e.key === 'Control' && ctrlAlone) speak(current.item.en); ctrlAlone = false; }
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  function stop() {
    clearInterval(timer);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    recog?.abort(); window.speechSynthesis?.cancel();
  }

  function show() {
    recog?.abort(); recog = null;
    solved = false;
    const item = queue[index];
    const words = tokenize(item.en);
    const type = typeOf(item);
    current = { item, clean: true, peeked: false };
    el.pos.textContent = `Mục ${index + 1}/${queue.length}`;
    el.bar.value = index;

    const answer = h('p', { class: 'answer', hidden: true, lang: 'en' }, item.en);
    current.peek = () => {
      answer.hidden = false;
      if (!current.peeked) { current.peeked = true; mistake(); }
      el.stage.querySelector('.typing')?.focus();
    };

    const showEnglish = mode === 'type' && type !== 'sentence';
    const meaning = h('p', { class: 'meaning' }, item.vi);
    const parts = [h('span', { class: 'tag' }, TYPES[type]), showEnglish && h('p', { class: 'english', lang: 'en' }, item.en)];
    if (mode === 'type') parts.push(meaning);
    else if (item.vi) {
      meaning.hidden = true;
      parts.push(h('button', { class: 'link', onclick: e => { meaning.hidden = false; e.target.remove(); } }, 'Xem nghĩa'), meaning);
    }
    parts.push(answer, mode === 'speak' ? speakArea(words) : typeArea(words));
    el.stage.replaceChildren(...parts.filter(Boolean));

    el.actions.replaceChildren(
      h('button', { onclick: () => { speak(item.en); el.stage.querySelector('.typing')?.focus(); } }, '🔊 Nghe ', h('kbd', {}, 'Ctrl')),
      h('button', { onclick: current.peek }, 'Hiện đáp án ', mode !== 'speak' && h('kbd', {}, 'Tab')),
      h('button', { onclick: () => { stats.skipped.add(current.item); if (current.clean) mistake(); next(); } }, 'Bỏ qua →'));
    el.stage.querySelector('.typing')?.focus();
    speak(item.en);
  }

  function typeArea(words) {
    let at = 0, typed = '', wasWrong = false;
    const blanks = h('div', { class: 'blanks', 'aria-hidden': 'true' });
    const warn = h('p', { class: 'warn', hidden: true, role: 'alert' }, 'Bạn đang bật bộ gõ tiếng Việt. Chuyển sang tiếng Anh (Unikey: bấm Ctrl + Shift) rồi gõ tiếp.');
    const input = h('input', {
      class: 'typing', type: 'text', lang: 'en', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
      'aria-label': 'Gõ câu tiếng Anh', oninput: onInput,
    });

    function paint() {
      blanks.replaceChildren(...words.map((w, i) => {
        const cls = i < at ? 'ok' : i === at ? `now${wasWrong ? ' bad' : ''}` : '';
        const text = i < at ? w.key : i === at ? typed : '';
        const b = h('span', { class: `blank ${cls}` }, text);
        b.style.minWidth = `${Math.max(w.key.length, 1) * 0.62 + 0.3}em`;
        return b;
      }));
    }
    function onInput() {
      if (solved) return;
      const raw = input.value;
      const pieces = raw.split(/\s+/).filter(Boolean);
      let rest = '';
      for (let i = 0; i < pieces.length && at < words.length; i++) {
        if (norm(pieces[i]) === words[at].key) { at++; wasWrong = false; continue; }
        rest = pieces[i];
        // bấm cách khi từ còn sai: giữ lại để sửa và tính một lỗi
        const ended = i < pieces.length - 1 || /\s$/.test(raw);
        if (ended && !wasWrong && !looksVietnamese(rest, words[at].key)) { wasWrong = true; mistake(); }
        break;
      }
      if (rest !== raw) input.value = rest;
      typed = rest;
      const target = words[at]?.key || '';
      const vietnamese = !!rest && looksVietnamese(rest, target);
      warn.hidden = !vietnamese;
      const wrong = !!rest && !target.startsWith(norm(rest));
      if (wrong && !wasWrong && !vietnamese) mistake();
      wasWrong = wrong;
      paint();
      if (at === words.length) { input.blur(); finish(words); }
    }
    paint();
    return h('div', {}, h('div', { class: 'typebox' }, blanks, input), warn,
      h('p', { class: 'muted hint' }, 'Chạm vào dòng kẻ để gõ. Đúng từ nào, con trỏ tự sang từ tiếp theo.'));
  }

  function speakArea(words) {
    const result = h('p', { class: 'heard', role: 'status' });
    if (!Recognition) {
      current.record = null;
      return h('div', {},
        h('p', { class: 'warn' }, 'Trình duyệt này không nhận dạng giọng nói (nên dùng Chrome). Hãy đọc to rồi tự xác nhận.'),
        h('button', { class: 'primary', onclick: () => finish(words) }, 'Tôi đã đọc xong'));
    }
    const mic = h('button', { class: 'mic', onclick: () => current.record() }, '🎤 Bấm để nói');
    current.record = () => {
      if (recog) return recog.stop();
      window.speechSynthesis?.cancel();
      const mine = recog = new Recognition();
      mine.lang = 'en-US'; mine.maxAlternatives = 3;
      mic.textContent = '● Đang nghe… bấm để dừng';
      mine.onresult = e => {
        if (recog !== mine || solved) return;
        const tries = Array.from(e.results[0], a => ({ said: a.transcript, hit: matchWords(words.map(w => w.key), a.transcript) }));
        const best = tries.sort((a, b) => b.hit.filter(Boolean).length - a.hit.filter(Boolean).length)[0];
        result.replaceChildren(
          h('span', {}, `Máy nghe được: "${best.said}"`),
          h('span', { class: 'words', lang: 'en' }, words.map((w, i) => h('span', { class: best.hit[i] ? 'ok' : 'bad' }, w.show + ' '))));
        if (best.hit.filter(Boolean).length / words.length >= 0.8) finish(words, result);
        else mistake();
      };
      mine.onerror = e => {
        if (e.error === 'aborted') return;
        toast(e.error === 'not-allowed' ? 'Hãy cho phép trang dùng micro' : e.error === 'no-speech' ? 'Chưa nghe thấy gì, thử lại nhé' : 'Không nhận dạng được, thử lại hoặc bấm Bỏ qua');
      };
      mine.onend = () => { if (recog === mine) { recog = null; mic.textContent = '🎤 Bấm để nói'; } };
      mine.start();
    };
    return h('div', {}, mic, result);
  }

  function finish(words, extra) {
    if (solved) return;
    solved = true; stats.done++;
    if (current.clean) { stats.right++; stats.combo++; stats.best = Math.max(stats.best, stats.combo); }
    score();
    el.bar.value = index + 1;
    const { item } = current;
    const type = typeOf(item);
    // Mục từ vựng nhiều chữ (vd. "ice cream") hiện thành một khối
    const blocks = type === 'vocab' ? [{ show: item.en, info: item }]
      : words.map(w => ({ show: w.show, info: dict.get(w.key) }));
    const nextBtn = h('button', { class: 'primary big', onclick: next }, index + 1 < queue.length ? 'Tiếp tục (Enter)' : 'Xem kết quả (Enter)');
    el.stage.replaceChildren(...[
      h('p', { class: 'good', role: 'status' }, current.clean ? 'Chính xác!' : 'Hoàn thành'),
      h('div', { class: 'chips', lang: 'en' }, blocks.map(({ show, info }) => h('span', { class: `chip p${POS.indexOf(info?.pos) + 1}` },
        h('small', { class: 'ipa' }, info?.ipa ? `/${info.ipa}/` : ' '), h('b', {}, show), h('small', {}, info?.pos || ' ')))),
      type !== 'vocab' && item.ipa && h('p', { class: 'ipa' }, `/${item.ipa}/`),
      h('p', { class: 'meaning' }, item.vi), extra, nextBtn].filter(Boolean));
    el.actions.replaceChildren(h('button', { onclick: e => { speak(item.en); e.currentTarget.blur(); } }, '🔊 Nghe ', h('kbd', {}, 'Ctrl')));
    document.activeElement?.blur();
    speak(item.en);
  }

  function next() {
    index++;
    if (index < queue.length) return show();
    stop();
    const total = stats.right + stats.errors;
    const review = queue.filter(i => stats.review.has(i));
    const skipped = queue.filter(i => stats.skipped.has(i));
    const tile = (v, l) => h('div', {}, h('b', {}, v), h('small', {}, l));
    mount(h('section', { class: 'card start' },
      h('h1', {}, 'Kết quả'), h('p', { class: 'muted' }, data.title),
      skipped.length ? h('div', { class: 'warn' }, h('strong', {}, `Đã bỏ qua: ${skipped.length}/${queue.length} mục`),
        h('ul', { class: 'review' }, skipped.map(i => h('li', {}, h('b', { lang: 'en' }, i.en), h('span', {}, i.vi)))))
        : h('p', { class: 'good' }, 'Đã bỏ qua: 0 mục'),
      h('div', { class: 'tiles' },
        tile(`${stats.done}/${queue.length}`, 'mục hoàn thành'), tile(total ? `${Math.round(100 * stats.right / total)}%` : '–', 'chính xác'),
        tile(String(stats.best), 'combo cao nhất'), tile(fmt(Math.floor((Date.now() - stats.start) / 1000)), 'thời gian')),
      review.length ? h('div', {}, h('h2', {}, `Cần ôn lại (${review.length})`),
        h('ul', { class: 'review' }, review.map(i => h('li', {}, h('b', { lang: 'en' }, i.en), h('span', {}, i.vi))))) : h('p', { class: 'good' }, 'Không sai mục nào!'),
      h('div', { class: 'actions center' },
        review.length ? h('button', { class: 'primary', onclick: () => session(data, review, mode) }, 'Ôn lại mục sai') : null,
        h('button', { onclick: () => session(data, queue, mode) }, 'Học lại'),
        h('button', { onclick: () => showStart(data) }, 'Đổi chế độ'))));
  }

  mount(
    h('header', { class: 'hud' },
      h('div', { class: 'between' },
        h('button', { onclick: () => { stop(); showStart(data); } }, '← Thoát'),
        h('strong', { class: 'name' }, data.title), el.time),
      el.bar,
      h('div', { class: 'between' }, el.pos, h('span', { class: 'score' }, 'Combo ', el.combo, ' · Chính xác ', el.acc))),
    el.stage, el.actions);
  score(); show();
}
