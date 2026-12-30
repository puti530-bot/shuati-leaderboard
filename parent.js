/* 家長頁：家長用自己的帳號，連結一個或多個孩子。
   links/{孩子}_{家長}、codes/{連結碼}、cmds（家長送出，孩子的裝置收到後套用並刪除） */
const B = 'https://www.gstatic.com/firebasejs/10.12.2/', $ = id => document.getElementById(id), root = $('root'), KR = window.KidReport;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GRN = ['', '小一', '小二', '小三', '小四', '小五', '小六'];
const ERR = { 'auth/invalid-credential': 'email 或密碼不對', 'auth/wrong-password': 'email 或密碼不對', 'auth/user-not-found': '這個 email 還沒註冊', 'auth/email-already-in-use': '這個 email 已經註冊過，請按「登入」', 'auth/weak-password': '密碼至少 6 個字', 'auth/invalid-email': 'email 格式不對', 'auth/too-many-requests': '試太多次了，休息幾分鐘再試', 'auth/network-request-failed': '連不上網路，檢查一下再試', 'permission-denied': '沒有權限。可能是這個功能還沒開通，或連結碼已經過期', unavailable: '連不上網路，檢查一下再試' };
const et = e => ERR[e && e.code] || (e && (e.message || e.code)) || String(e);
let U, F, auth, db, me = null, KIDS = [], cur = null, adding = false, UN = {}, offs = [], CM = {};
const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
let hashCode = clean(decodeURIComponent(location.hash.slice(1))); if (hashCode.length !== 8) hashCode = '';
window.addEventListener('hashchange', () => { const c = clean(decodeURIComponent(location.hash.slice(1))); if (c.length !== 8) return; hashCode = c; if (me) { adding = true; render() } else if (auth) login(true) });
function tip(t) { const e = $('tip'); e.textContent = t; e.className = 'on'; clearTimeout(tip.t); tip.t = setTimeout(() => e.className = '', 4000) }
const fmt = t => { if (!t) return '還沒有'; const d = t.toDate ? t.toDate() : new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
async function unpack(code) {
  code = String(code || ''); let txt;
  if (code.startsWith('TDZ1:')) { const b = atob(code.slice(5)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++)u[i] = b.charCodeAt(i); txt = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text() }
  else if (code.startsWith('TDJ1:')) txt = decodeURIComponent(escape(atob(code.slice(5)))); else return null;
  return JSON.parse(txt)
}

function login(reg) {
  $('out').hidden = true;
  root.innerHTML = '<div class="card"><h3 style="margin-top:0">' + (reg ? '建立家長帳號' : '家長登入') + '</h3><p class="hint">' + (hashCode ? '收到連結碼 <b>' + hashCode + '</b>。登入後就能連上孩子。<br>' : '') + '請用<b>家長自己的 email</b>，不要用孩子的帳號。</p><form id="f"><label for="em">email</label><input id="em" type="email" autocomplete="username"><label for="pw">密碼（至少 6 個字）</label><input id="pw" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '"><p class="err" id="er" role="alert"></p><button class="pri full" id="go">' + (reg ? '建立帳號' : '登入') + '</button></form><div style="text-align:center;margin-top:8px"><button class="link" id="sw">' + (reg ? '已經有家長帳號，去登入' : '第一次使用，建立家長帳號') + '</button>' + (reg ? '' : '<button class="link" id="fg">忘記密碼</button>') + '</div></div>';
  $('sw').onclick = () => login(!reg);
  $('f').onsubmit = async e => { e.preventDefault(); const em = $('em').value.trim(), pw = $('pw').value; if (!em || !pw) { $('er').textContent = '請填 email 和密碼'; return } $('go').disabled = true; try { reg ? await U.createUserWithEmailAndPassword(auth, em, pw) : await U.signInWithEmailAndPassword(auth, em, pw) } catch (x) { if ($('er')) { $('er').textContent = et(x); $('go').disabled = false } } };
  if ($('fg')) $('fg').onclick = async () => { const em = $('em').value.trim(); if (!em) { $('er').textContent = '先填 email，再按忘記密碼'; return } try { await U.sendPasswordResetEmail(auth, em); $('er').textContent = '重設密碼的信已寄出，也看一下垃圾信件匣' } catch (x) { $('er').textContent = et(x) } }
}

async function readKid(k) {
  try { const d = await F.getDoc(F.doc(db, 'users', k.id)); if (!d.exists()) { k.err = '這個孩子的帳號已經不在了'; return k } const v = d.data(); k.nick = v.nick; k.at = v.t; k.st = await unpack(v.save).catch(() => null) || { g: {}, attempts: [] }; k.R = KR.make(k.st, UN); k.err = '';
    try { k.all = (await F.getDocs(F.query(F.collection(db, 'links'), F.where('kid', '==', k.id)))).docs.map(d => ({ ...d.data(), id: d.id })) } catch (e) { k.all = [] } }
  catch (e) { k.err = et(e) } return k
}
async function load(keep) {
  const u = me; const L = (await F.getDocs(F.query(F.collection(db, 'links'), F.where('par', '==', u)))).docs;
  const K = await Promise.all(L.map(d => readKid({ id: d.data().kid, link: d.id, who: d.data().who }))); if (me !== u) return;
  KIDS = K.sort((a, b) => ((a.st && a.st.g.grade) || 9) - ((b.st && b.st.g.grade) || 9));
  if (!KIDS.some(k => k.id === cur)) cur = KIDS[0] ? KIDS[0].id : null;
  if (!keep) adding = !KIDS.length || !!hashCode; render()
}
/* 已送出、孩子的裝置還沒收到的 */
const pend = (k, t) => (CM[k.id] || []).filter(c => c.k === t);
function watch() {
  offs.forEach(f => f()); offs = [];
  offs.push(F.onSnapshot(F.query(F.collection(db, 'cmds'), F.where('par', '==', me)), async q => { const was = CM; CM = {}; q.docs.forEach(d => { const c = d.data(); (CM[c.kid] = CM[c.kid] || []).push(c) });
    const done = KIDS.filter(k => (was[k.id] || []).length > (CM[k.id] || []).length); if (done.length) { await Promise.all(done.map(readKid)); render() } }, () => { }))
}
async function send(k, type, v, msg) { try { await F.addDoc(F.collection(db, 'cmds'), { kid: k.id, par: me, k: type, v: String(v), t: F.serverTimestamp() }); tip(msg + '，孩子的裝置打開遊戲就會生效') } catch (e) { tip('沒有成功：' + et(e)) } render() }

function chores(k) {
  const g = k.st.g || {}, sent = new Set(pend(k, 'chore').flatMap(c => { try { return JSON.parse(c.v).map(x => x.d + '|' + x.n) } catch (e) { return [] } })), L = [];
  (g.chp || []).forEach(x => (x.L || []).forEach(n => L.push({ d: x.d, n }))); if (g.chd) Object.keys(g.chd.st || {}).filter(n => g.chd.st[n] === 'p').forEach(n => L.push({ d: g.chd.d, n }));
  return { wait: L.filter(x => !sent.has(x.d + '|' + x.n)), sent: L.filter(x => sent.has(x.d + '|' + x.n)).length }
}
const vouch = k => { const s = new Set(pend(k, 'pay').map(c => c.v)); return ((k.st.g || {}).vouchers || []).filter(v => !v.paid && !s.has(String(v.id))) };

function render() {
  $('out').hidden = false; const k = KIDS.find(x => x.id === cur);
  let h = '<nav class="kids" aria-label="我的孩子">' + KIDS.map(x => '<button data-k="' + esc(x.id) + '" aria-pressed="' + (!adding && x.id === cur) + '" class="' + (x.st && (chores(x).wait.length || vouch(x).length) ? 'dot' : '') + '">' + esc(x.nick || '孩子') + (x.st && x.st.g.grade ? '・' + GRN[x.st.g.grade] : '') + '</button>').join('') + (KIDS.length ? '<button class="add" data-add>＋ 連結孩子</button>' : '') + '</nav>';
  if (adding || !k) h += addView();
  else if (k.err) h += '<div class="card"><p>' + esc(k.err) + '</p><button id="unl">解除連結</button></div>';
  else h += kidView(k);
  root.innerHTML = h;
  root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { cur = b.dataset.k; adding = false; render() });
  const a = root.querySelector('[data-add]'); if (a) a.onclick = () => { adding = true; render() };
  if (adding || !k) wireAdd(); else wireKid(k)
}
function addView() {
  return '<div class="card"><h3 style="margin-top:0">連結孩子</h3><ol class="hint" style="padding-left:1.3em"><li>在<b>孩子的裝置</b>打開刷題冒險島，登入孩子的帳號。</li><li>首頁最下面進「家長專區」，按「產生連結碼」。</li><li>把 8 個字的碼填在這裡。</li></ol><label for="cd">連結碼</label><input id="cd" class="code" maxlength="9" autocomplete="off" autocapitalize="characters" value="' + esc(hashCode) + '"><label>孩子怎麼叫你</label><div class="who">' + ['爸爸', '媽媽', '爺爺', '奶奶', '外公', '外婆', '家長'].map((w, i) => '<button type="button" data-w="' + w + '" aria-pressed="' + (w === wsel) + '">' + w + '</button>').join('') + '</div><p class="err" id="er" role="alert"></p><button class="pri full" id="lk">連結</button>' + (KIDS.length ? '<button class="full" id="cx">取消</button>' : '') + '</div><p class="hint" style="padding:0 6px">有好幾個孩子，就一個一個連。爸爸和媽媽可以連同一個孩子，但要各用一組碼。</p>'
}
let wsel = '家長';
function wireAdd() {
  root.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { wsel = b.dataset.w; root.querySelectorAll('[data-w]').forEach(x => x.setAttribute('aria-pressed', x === b)) });
  if ($('cx')) $('cx').onclick = () => { adding = false; hashCode = ''; render() };
  $('lk').onclick = async () => {
    const c = clean($('cd').value), er = $('er'); er.textContent = ''; if (c.length !== 8) { er.textContent = '連結碼是 8 個字，再看一次'; return }
    $('lk').disabled = true;
    try {
      const d = await F.getDoc(F.doc(db, 'codes', c)); if (!d.exists()) throw { message: '找不到這組碼。可能打錯了，或已經有人用過（一組碼只能用一次）' };
      const v = d.data(); if (v.exp.toMillis() < Date.now()) throw { message: '這組碼過期了，請在孩子的裝置重新產生' };
      if (v.kid === me) throw { message: '這是孩子自己的帳號。請登出，用家長自己的 email 登入' };
      if (!KIDS.some(k => k.id === v.kid)) { const b = F.writeBatch(db); b.set(F.doc(db, 'links', v.kid + '_' + me), { kid: v.kid, par: me, who: wsel, code: c, t: F.serverTimestamp() }); b.delete(F.doc(db, 'codes', c)); await b.commit() }
      cur = v.kid; hashCode = ''; history.replaceState(null, '', location.pathname); await load(); tip('已連結「' + v.nick + '」✅')
    } catch (x) { if ($('er')) { $('er').textContent = et(x); $('lk').disabled = false } }
  }
}
function kidView(k) {
  const g = k.st.g || {}, C = chores(k), V = vouch(k), last = t => { const L = pend(k, t); return L.length ? L[L.length - 1].v : null }, goal = +(last('goal') || g.goal || 2), lock = last('lock') != null ? last('lock') === '1' : !!g.lockB, wait = (CM[k.id] || []).length;
  const nm = n => esc(String(n).replace(/\s\d{1,2}\s*$/, ''));
  return '<div class="card top"><b>' + esc(k.nick) + '</b><span class="hint" style="margin:0">最後更新 ' + fmt(k.at) + ' <button class="link" id="rf" style="padding:4px">重新整理</button></span></div>' +
    (wait ? '<p class="hint" style="padding:0 6px">⏳ 有 ' + wait + ' 項已送出，等孩子的裝置打開遊戲。</p>' : '') +
    '<h3>等你處理</h3><div class="card">' + (C.wait.length ? '<p class="hint" style="margin-top:0">家事：有做到的留著打勾，沒做到的點掉。</p>' + C.wait.map((x, i) => '<button class="ck" data-c="' + i + '" aria-pressed="true"><i>✓</i><span>' + nm(x.n) + '<small>' + esc(x.d.slice(5).replace('-', '/')) + '</small></span></button>').join('') + '<button class="pri full" id="cok">確認 ' + C.wait.length + ' 件家事</button>' : '') +
    (V.length ? '<div' + (C.wait.length ? ' style="margin-top:16px"' : '') + '>' + V.map(v => '<div class="r"><span>💵 <b>現金券 ' + (v.amt | 0) + ' 元</b><small>' + esc(v.src || '闖關第 ' + v.lv + ' 關') + '・' + esc(v.d) + '</small></span><button data-v="' + esc(v.id) + '">已經給了</button></div>').join('') + '</div>' : '') + (C.wait.length || V.length ? '' : '<p class="hint" style="margin:0">目前沒有要處理的事 👍</p>') + '</div>' +
    '<h3>這週學得怎麼樣</h3><div class="card">' + KR.html(k.R) + (k.R.has ? '<button class="full" id="cp" style="margin-top:14px">📋 複製週報</button>' : '') + '</div>' +
    '<h3>規則</h3><div class="card"><div class="r col"><span><b>每天的目標</b><small>孩子首頁會顯示要寫幾回測驗</small></span><div class="seg">' + [1, 2, 3, 4, 5].map(n => '<button data-go="' + n + '" aria-pressed="' + (n === goal) + '">' + n + ' 回</button>').join('') + '</div></div><div class="r"><span><b>先寫題目，再闖關</b><small>每天寫完 ' + goal + ' 回，才能打 BOSS</small></span><button class="sw" role="switch" id="lkb" aria-checked="' + lock + '" aria-label="先寫題目，再闖關"></button></div></div>' +
    '<h3>⏰ 每日提醒</h3><div class="card" id="rm"></div>' +
    '<h3>誰看得到「' + esc(k.nick) + '」</h3><div class="card">' + (k.all || []).map(l => '<div class="r"><span>🔗 <b>' + esc(l.who) + '</b>' + (l.par === me ? '（你）' : '') + '<small>' + fmt(l.t) + ' 連結</small></span></div>').join('') + '<p class="hint" style="margin-bottom:0">有不認識的人，到孩子裝置的「家長專區」按「解除」。</p></div><h3>其他</h3><div class="card"><div class="r"><span><b>重設家長密碼</b><small>忘記孩子裝置上的 4 位數密碼時用</small></span><button id="pin">重設</button></div><div class="r"><span><b>解除連結</b><small>你是這個孩子的「' + esc(k.who) + '」</small></span><button id="unl">解除</button></div></div>'
}
function wireKid(k) {
  const un = $('unl'); if (un) un.onclick = async () => { if (!confirm('要解除和「' + (k.nick || '孩子') + '」的連結嗎？之後要重新輸入連結碼才能再看。')) return; try { await F.deleteDoc(F.doc(db, 'links', k.link)); cur = null; await load(); tip('已解除連結') } catch (e) { tip(et(e)) } };
  if (k.err) return;
  if (window.Remind) Remind.mount($('rm'), 'parent');
  $('rf').onclick = async () => { $('rf').textContent = '讀取中…'; await readKid(k); render(); tip('已更新') };
  root.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.querySelector('i').textContent = on ? '✓' : ''; const n = root.querySelectorAll('[data-c][aria-pressed=true]').length; $('cok').textContent = n ? '確認 ' + n + ' 件家事' : '全部退回' });
  if ($('cok')) $('cok').onclick = () => { $('cok').disabled = true; const W = chores(k).wait, a = [...root.querySelectorAll('[data-c]')].map(b => ({ ...W[+b.dataset.c], yes: b.getAttribute('aria-pressed') === 'true' })); (async () => { for (let i = 0; i < a.length; i += 15) await send(k, 'chore', JSON.stringify(a.slice(i, i + 15)), '已送出') })() };
  root.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { const v = vouch(k).find(x => String(x.id) === b.dataset.v); if (v && confirm('確認已經把 ' + (v.amt | 0) + ' 元交給「' + k.nick + '」了嗎？')) send(k, 'pay', v.id, '已送出') });
  if ($('cp')) $('cp').onclick = async () => { const t = KR.text(k.R, k.nick); try { await navigator.clipboard.writeText(t); tip('已複製，可以貼到 LINE') } catch (e) { prompt('長按複製：', t) } };
  root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-pressed') !== 'true') send(k, 'goal', b.dataset.go, '目標改成 ' + b.dataset.go + ' 回') });
  $('lkb').onclick = () => { const on = $('lkb').getAttribute('aria-checked') !== 'true'; send(k, 'lock', on ? 1 : 0, on ? '已打開' : '已關閉') };
  $('pin').onclick = () => { const a = prompt('新的 4 位數家長密碼（不要讓孩子看到）'); if (a == null) return; if (!/^\d{4}$/.test(a)) { tip('要 4 位數字，沒有更改'); return } send(k, 'pin', KR.pin(a), '新密碼已送出') }
}

try {
  const [A, u, f] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]); U = u; F = f;
  const app = A.initializeApp(window.LB_CFG); auth = U.getAuth(app); db = F.getFirestore(app); auth.languageCode = 'zh-TW';
  UN = await fetch('units.json').then(r => r.json()).catch(() => ({}));
  $('out').onclick = () => U.signOut(auth);
  U.onAuthStateChanged(auth, async x => {
    offs.forEach(f => f()); offs = []; KIDS = []; CM = {}; cur = null; me = x ? x.uid : null; if (!x) { login(!!hashCode); return }
    root.innerHTML = '<div class="card">讀取中…</div>'; $('out').hidden = false;
    try { await load(); watch() } catch (e) { root.innerHTML = '<div class="card"><p>' + esc(et(e)) + '</p></div>' }
  });
  let hid = 0; document.addEventListener('visibilitychange', async () => { if (document.hidden) hid = Date.now(); else if (me && KIDS.length && !adding && Date.now() - hid > 60000) { await Promise.all(KIDS.map(readKid)); render() } })
} catch (e) { root.innerHTML = '<div class="card"><p>連不上網路，重新整理再試一次。</p></div>' }
