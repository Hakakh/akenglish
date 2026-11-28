// Lưu dữ liệu: Firestore khi đã cấu hình, nếu chưa thì lưu tạm trong trình duyệt (chế độ thử).
import { firebaseConfig } from './firebase-config.js';

export const isDemo = !firebaseConfig;
const CDN = 'https://www.gstatic.com/firebasejs/12.19.0';

const read = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const denied = () => Object.assign(new Error('Link sửa không đúng'), { code: 'permission-denied' });

function demoStore() {
  const all = () => read('gn_demo_sets', {});
  const check = (id, key) => { const s = all()[id]; if (!s || s.key !== key) throw denied(); };
  return {
    async get(id) { const s = all()[id]; return s ? s.data : null; },
    async create(id, key, data) { write('gn_demo_sets', { ...all(), [id]: { key, data } }); },
    async verify(id, key) { check(id, key); },
    async update(id, key, data) { check(id, key); write('gn_demo_sets', { ...all(), [id]: { key, data } }); },
    async remove(id, key) { check(id, key); const a = all(); delete a[id]; write('gn_demo_sets', a); },
  };
}

// Cách bảo vệ không cần đăng nhập (khớp với firestore.rules):
//   sets/{id}    nội dung bài, ai có id thì đọc được, không liệt kê được
//   keys/{id}    khoá sửa, không ai đọc được
//   proofs/{id}  mỗi lần sửa/xoá phải ghi kèm đúng khoá trong cùng một lượt ghi
async function firebaseStore() {
  const [{ initializeApp }, fs] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-firestore.js`),
  ]);
  const db = fs.getFirestore(initializeApp(firebaseConfig));
  const ref = (c, id) => fs.doc(db, c, id);
  const proof = key => ({ key, at: fs.serverTimestamp() });
  const body = d => ({ title: d.title, items: d.items, updatedAt: fs.serverTimestamp() });
  // Không để nút "Lưu" quay mãi khi mất mạng
  const timed = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Mạng chậm hoặc mất kết nối')), 15000))]);
  return {
    async get(id) { const s = await timed(fs.getDoc(ref('sets', id))); return s.exists() ? s.data() : null; },
    create(id, key, data) {
      const b = fs.writeBatch(db);
      b.set(ref('sets', id), body(data));
      b.set(ref('keys', id), { key });
      return timed(b.commit());
    },
    verify(id, key) { return timed(fs.setDoc(ref('proofs', id), proof(key))); },
    update(id, key, data) {
      const b = fs.writeBatch(db);
      b.set(ref('proofs', id), proof(key));
      b.set(ref('sets', id), body(data));
      return timed(b.commit());
    },
    remove(id, key) {
      const b = fs.writeBatch(db);
      b.set(ref('proofs', id), proof(key));
      b.delete(ref('sets', id));
      return timed(b.commit());
    },
  };
}

let cached;
export function getStore() {
  cached ??= isDemo ? Promise.resolve(demoStore()) : firebaseStore();
  cached.catch(() => { cached = undefined; });
  return cached;
}

// Danh sách bài tạo trên máy này
export const myList = () => read('gn_mine', []);
export function remember(id, key, title) {
  try { write('gn_mine', [{ id, key, title }, ...myList().filter(s => s.id !== id)]); } catch { /* chế độ riêng tư */ }
}
export function forget(id) {
  try { write('gn_mine', myList().filter(s => s.id !== id)); } catch { /* chế độ riêng tư */ }
}
