/* 排行榜：本週答對題數，依年級分開排。資料存在 Firebase（免費方案），只存暱稱、年級、題數。 */
const V = '10.12.2', B = 'https://www.gstatic.com/firebasejs/' + V + '/';
const L = window.__LB, $ = L.el, esc = L.esc, modal = L.modal, save = L.save, curGr = L.curGr, GRN = L.GRN, showBackup = L.showBackup;
let fb = null, me = null, lastSent = null, sendT = null;

function monday(d = new Date()) { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m }
function wkKey() { const m = monday(); return m.getFullYear() + String(m.getMonth() + 1).padStart(2, '0') + String(m.getDate()).padStart(2, '0') }
function colName(gr) { return 'lb_' + wkKey() + '_' + gr }
function weekN() {
  const m = monday().getTime(), gr = curGr();
  let n = 0; for (const a of L.state.attempts || []) { if (!a || !a.t) continue; if (new Date(a.t).getTime() < m) continue; if ((a.gr || gr) !== gr) continue; n += a.r || 0 }
  return Math.min(n, 3000)
}
const BAD = ['幹', '靠北', '白癡', '白痴', '智障', '去死', '操', '屎', '屁', '婊', '雞掰', '機掰', 'fuck', 'shit', 'bitch', 'sex', '性'];
function nickOK(s) { s = (s || '').trim(); if (s.length < 1 || s.length > 12) return '暱稱要 1～12 個字'; const l = s.toLowerCase(); if (BAD.some(b => l.includes(b))) return '這個暱稱不太適合，換一個吧'; if (/[<>]/.test(s)) return '暱稱不能有 < >'; return '' }

async function init() {
  if (fb) return fb;
  const cfg = window.LB_CFG; if (!cfg || !cfg.apiKey) throw new Error('nocfg');
  const [A, U, F] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
  const app = A.initializeApp(cfg), auth = U.getAuth(app), db = F.getFirestore(app);
  if (!auth.currentUser) await U.signInAnonymously(auth);
  me = auth.currentUser.uid; fb = { F, db }; return fb
}
async function push(force) {
  const g = L.state.g; if (!g.nick || !g.grade) return;
  const n = weekN(), k = colName(g.grade) + '|' + g.nick + '|' + n;
  if (!force && k === lastSent) return;
  const { F, db } = await init();
  await F.setDoc(F.doc(db, colName(g.grade), me), { nick: g.nick, grade: g.grade, n, t: F.serverTimestamp() });
  lastSent = k
}
function later() { if (!L.state.g.nick || !window.LB_CFG) return; clearTimeout(sendT); sendT = setTimeout(() => push().catch(() => {}), 25000) }
window.__lbSaved = later;

async function askNick() {
  const cur = L.state.g.nick || '';
  modal('<h3>🏆 取一個排行榜暱稱</h3><p class="hint">排行榜上只會出現暱稱、年級和本週答對題數。<b>不要用真名</b>，例如「閃電小虎」「數學忍者」。</p><input id="lb-nick" maxlength="12" value="' + esc(cur) + '" style="width:100%;font-size:18px;padding:10px;border-radius:12px;border:1px solid var(--line)" placeholder="1～12 個字"><p id="lb-err" style="color:#c0392b;min-height:1.2em"></p><div class="row" style="justify-content:center"><button type="button" class="pri" id="lb-ok">確定</button></div>');
  $('lb-ok').onclick = () => { const v = $('lb-nick').value.trim(), e = nickOK(v); if (e) { $('lb-err').textContent = e; return } L.state.g.nick = v; lastSent = null; save(); showRank() }
}

async function showRank() {
  const g = L.state.g;
  if (!g.grade) { modal('<h3>🏆 排行榜</h3><p>先選好年級再來看排行榜喔！</p>'); return }
  if (!window.LB_CFG || !window.LB_CFG.apiKey) { modal('<h3>🏆 排行榜</h3><p>排行榜還在準備中，過幾天再來看！</p>'); return }
  if (!g.nick) { askNick(); return }
  const gn = GRN[g.grade] || ('小' + g.grade), n = weekN();
  modal('<h3>🏆 ' + gn + '・本週答對題數</h3><p class="hint">每週一 0 點重新開始。你的暱稱：<b>' + esc(g.nick) + '</b>（<a href="#" id="lb-rn">改暱稱</a>）・你本週答對 <b>' + n + '</b> 題</p><div id="lb-list"><p>讀取中…</p></div><div class="row" style="justify-content:center;margin-top:8px;gap:8px"><button type="button" id="lb-mv">🚚 從舊網址搬進度</button></div>');
  $('lb-rn').onclick = e => { e.preventDefault(); askNick() };
  $('lb-mv').onclick = showMove;
  try {
    await push(true);
    const { F, db } = fb;
    const qs = await F.getDocs(F.query(F.collection(db, colName(g.grade)), F.orderBy('n', 'desc'), F.limit(50)));
    const rows = []; qs.forEach(d => rows.push({ id: d.id, ...d.data() }));
    if (!$('lb-list')) return;
    if (!rows.length) { $('lb-list').innerHTML = '<p>這週還沒有人上榜，快去做測驗搶第一！</p>'; return }
    let rk = 0, prev = null;
    $('lb-list').innerHTML = '<ol style="list-style:none;padding:0;margin:0;text-align:left">' + rows.map((r, i) => { if (r.n !== prev) { rk = i + 1; prev = r.n } const md = rk === 1 ? '🥇' : rk === 2 ? '🥈' : rk === 3 ? '🥉' : rk + '.'; const mine = r.id === me; return '<li style="display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:12px;margin:3px 0;' + (mine ? 'background:#fff4c2;font-weight:700' : 'background:rgba(0,0,0,.03)') + '"><span style="width:2.2em;text-align:center">' + md + '</span><span style="flex:1">' + esc(r.nick) + (mine ? '（你）' : '') + '</span><b>' + (r.n | 0) + ' 題</b></li>' }).join('') + '</ol>'
  } catch (e) {
    if ($('lb-list')) $('lb-list').innerHTML = '<p>連不上排行榜（' + esc(e.code || e.message || e) + '），等一下再試試。</p>'
  }
}
function showMove() {
  modal('<h3>🚚 從舊網址搬進度</h3><ol style="text-align:left;line-height:1.7"><li>打開<b>舊的網址</b>（claude.ai 那個），在首頁打開「🧹 家事・年級設定…」，按「💾 備份／還原進度」，再按「複製」。</li><li>回到<b>這個新網址</b>，按下面的按鈕，把備份碼整段貼到「還原」的框框，按還原。</li><li>完成！寵物、金幣、測驗紀錄都會搬過來。</li></ol><div class="row" style="justify-content:center"><button type="button" class="pri" id="mv-go">💾 打開還原</button></div>');
  $('mv-go').onclick = showBackup
}
window.showRank = showRank; window.showMove = showMove;
const b = document.getElementById('lb-open'); if (b) b.onclick = showRank;
const m = document.getElementById('mv-open'); if (m) m.onclick = showMove;
if (window.LB_CFG && window.LB_CFG.apiKey && L.state.g.nick) setTimeout(() => push().catch(() => {}), 3000);
