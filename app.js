// Điều hướng: ?bai=ID (học) · ?bai=ID#sua=KHOÁ (sửa) · ?soan (tạo mới) · không có gì (trang chủ)
import { h, mount, copyText, learnUrl, editUrl } from './util.js';
import { getStore, myList, remember, isDemo } from './store.js';
import { showEditor } from './editor.js';
import { showStart } from './learn.js';

const params = new URLSearchParams(location.search);
const id = params.get('bai');
const key = new URLSearchParams(location.hash.slice(1)).get('sua');
window.addEventListener('hashchange', () => location.reload());

const message = (title, text, ...extra) => mount(h('section', { class: 'card start' }, h('h1', {}, title), h('p', {}, text), ...extra));

function home() {
  const mine = myList();
  mount(
    h('header', { class: 'top' }, h('h1', {}, 'Gõ & Nhớ'), h('p', { class: 'muted' }, 'Tạo bài luyện từ, cụm từ và câu tiếng Anh rồi gửi link cho học viên.')),
    isDemo ? h('p', { class: 'warn' }, 'Đang ở chế độ thử: bài chỉ lưu trên trình duyệt này. Dán cấu hình vào firebase-config.js để chia sẻ được cho người khác.') : '',
    h('p', {}, h('a', { class: 'button primary big', href: '?soan' }, '+ Tạo bài mới')),
    h('section', { class: 'card' },
      h('h2', {}, 'Bài của tôi'),
      h('p', { class: 'muted' }, 'Danh sách này chỉ lưu trên trình duyệt này. Hãy cất link sửa của mỗi bài; mở link đó trên máy khác để sửa tiếp.'),
      mine.length ? h('ul', { class: 'mine' }, mine.map(s => h('li', {},
        h('strong', {}, s.title),
        h('div', { class: 'actions' },
          h('button', { onclick: () => copyText(learnUrl(s.id)) }, 'Chép link học'),
          h('button', { onclick: () => copyText(editUrl(s.id, s.key)) }, 'Chép link sửa'),
          h('a', { class: 'button', href: learnUrl(s.id) }, 'Học thử'),
          h('a', { class: 'button', href: editUrl(s.id, s.key) }, 'Sửa')))))
        : h('p', { class: 'empty' }, 'Chưa có bài nào.')));
}

async function start() {
  if (params.has('soan') && !id) return showEditor({});
  if (!id) return home();
  if (!/^[A-Za-z0-9]{6,40}$/.test(id)) return message('Link không đúng', 'Hãy kiểm tra lại link bạn nhận được.');
  try {
    const store = await getStore();
    const data = await store.get(id);
    if (!data) return message('Không tìm thấy bài', isDemo ? 'Chế độ thử: bài chỉ mở được trên máy đã tạo ra nó.' : 'Bài có thể đã bị xoá, hoặc link bị thiếu ký tự.');
    if (!key) return showStart(data);
    await store.verify(id, key);
    remember(id, key, data.title);
    showEditor({ id, key, data });
  } catch (e) {
    if (key && e.code === 'permission-denied') return message('Không mở được trang sửa', 'Link sửa không đúng, hoặc luật Firestore chưa được dán đúng.', h('a', { class: 'button', href: learnUrl(id) }, 'Mở trang học'));
    console.error(e);
    message('Không tải được bài', 'Kiểm tra kết nối mạng và cấu hình Firebase rồi thử lại.', h('button', { onclick: () => location.reload() }, 'Thử lại'));
  }
}
start();
