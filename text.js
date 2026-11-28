// Xử lý văn bản: tách từ, so đáp án, nhận biết loại mục, đọc dữ liệu dán hàng loạt.
export const TYPES = { vocab: 'Từ vựng', phrase: 'Cụm từ', sentence: 'Câu' };
export const POS = ['Danh từ', 'Động từ', 'Tính từ', 'Trạng từ', 'Đại từ', 'Giới từ', 'Mạo từ', 'Liên từ', 'Thán từ'];

const unify = s => s.normalize('NFC').replace(/[‘’ʼ´`]/g, "'");

// "England." -> "england" ; giữ dấu ' và - nằm trong từ
export const norm = w => unify(w).toLowerCase().replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '');

// Mỗi từ: { show: phần hiển thị, key: phần học viên phải gõ }. Dấu câu đứng riêng gộp vào từ trước.
export function tokenize(en) {
  const out = [];
  for (const part of en.trim().split(/\s+/)) {
    const key = norm(part);
    if (key && key !== "'") out.push({ show: part, key });
    else if (out.length) out[out.length - 1].show += ' ' + part;
  }
  return out;
}

export function autoType(en) {
  if (/[.?!]["'”’)]*$/.test(en.trim())) return 'sentence';
  return tokenize(en).length > 1 ? 'phrase' : 'vocab';
}
export const typeOf = item => item.type && item.type !== 'auto' ? item.type : autoType(item.en);

// Bộ gõ tiếng Việt đang bật: xuất hiện chữ có dấu mà đáp án không có
export function looksVietnamese(typed, target) {
  return [...unify(typed).toLowerCase()].some(c => c.charCodeAt(0) > 127 && /\p{L}/u.test(c) && !target.includes(c));
}

const POS_ALIAS = { n: 'Danh từ', v: 'Động từ', adj: 'Tính từ', adv: 'Trạng từ', pron: 'Đại từ', prep: 'Giới từ', art: 'Mạo từ', conj: 'Liên từ', interj: 'Thán từ' };
export function parsePos(s) {
  const t = (s || '').trim().toLowerCase().replace(/\.$/, '');
  return POS.find(p => p.toLowerCase() === t) || POS_ALIAS[t] || '';
}

// Mỗi dòng: tiếng Anh | nghĩa | phiên âm | từ loại   (hoặc dán 4 cột từ Excel / Google Sheets)
export function parseBulk(text) {
  return text.split(/\r?\n/).map(line => {
    const [en = '', vi = '', ipa = '', pos = ''] = line.split(line.includes('\t') ? '\t' : '|').map(s => s.trim());
    return { type: 'auto', en, vi, ipa: ipa.replace(/^\/|\/$/g, ''), pos: parsePos(pos) };
  }).filter(i => tokenize(i.en).length);
}

// Số từ khớp theo thứ tự (dùng để chấm phần nói)
export function matchWords(targets, said) {
  const a = targets, b = said.split(/\s+/).map(norm).filter(Boolean);
  const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const hit = a.map(() => false);
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { hit[i] = true; i++; j++; }
    else if (d[i + 1][j] >= d[i][j + 1]) i++;
    else j++;
  }
  return hit;
}
