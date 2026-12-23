/* 帳號（暱稱＋密碼）、雲端存檔、排行榜。資料存在 Firebase 免費方案。
   帳號：暱稱轉成一個假的 email（不收真的 email），密碼至少 6 碼。
   雲端：users/{uid} = {nick, save: 壓縮後的進度, saved, t}
   排行榜：lb_{週一日期}_{年級}/{uid} = {nick, grade, n, t}，n = 本週答對題數 */
const L = window.__LB, $ = L.el, esc = L.esc, modal = L.modal, curGr = L.curGr, GRN = L.GRN, showBackup = L.showBackup;
const V = '10.12.2', B = 'https://www.gstatic.com/firebasejs/' + V + '/';
let authKnown = false, pendNick = '', fb = null, me = null, myNick = '', ready = false, lastLb = null, lastUp = 0, upT = null, lbT = null;

/* ---------- helpers ---------- */
function monday(d = new Date()) { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m }
function wkKey() { const m = monday(); return m.getFullYear() + String(m.getMonth() + 1).padStart(2, '0') + String(m.getDate()).padStart(2, '0') }
function colName(gr) { return 'lb_' + wkKey() + '_' + gr }
function prevColName(gr) { const m = monday(); m.setDate(m.getDate() - 7); return 'lb_' + m.getFullYear() + String(m.getMonth() + 1).padStart(2, '0') + String(m.getDate()).padStart(2, '0') + '_' + gr }
function weekNToday0() {   // 本週到「昨天結束」為止的答對題數（今天之前）
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const m = monday().getTime(), e = t0.getTime(), gr = curGr();
  let n = 0; for (const a of L.state.attempts || []) { if (!a || !a.t) continue; const t = new Date(a.t).getTime(); if (t < m || t >= e) continue; if ((a.gr || gr) !== gr) continue; n += a.r || 0 }
  return Math.min(n, 3000)
}
function weekN() {
  const m = monday().getTime(), gr = curGr();
  let n = 0; for (const a of L.state.attempts || []) { if (!a || !a.t) continue; if (new Date(a.t).getTime() < m) continue; if ((a.gr || gr) !== gr) continue; n += a.r || 0 }
  return Math.min(n, 3000)
}
const BAD = ['幹', '靠北', '白癡', '白痴', '智障', '去死', '婊', '雞掰', '機掰', 'fuck', 'shit', 'bitch', 'sex'];
function normNick(s) { return (s || '').normalize('NFKC').trim() }
function nickOK(s) { if (s.length < 2 || s.length > 12) return '暱稱要 2～12 個字'; const l = s.toLowerCase(); if (BAD.some(b => l.includes(b))) return '這個暱稱不太適合，換一個吧'; if (/[<>@\/\s.]/.test(s)) return '暱稱不能有空白和 < > @ / .'; return '' }
const ERR = {
  'is-parent': '這是家長帳號，不能用來玩。請開家長頁：puti530-bot.github.io/shuati-leaderboard/parent.html',
  'nick-taken': '這個暱稱已經有人用了，換一個吧',
  'auth/email-already-in-use': '這個 email 已經註冊過了，請直接登入',
  'auth/invalid-email': 'email 格式不對', 'auth/missing-email': '請先輸入 email',
  'auth/invalid-credential': 'email 或密碼不對', 'auth/wrong-password': 'email 或密碼不對', 'auth/user-not-found': '這個 email 還沒註冊',
  'auth/weak-password': '密碼至少要 6 個字', 'auth/too-many-requests': '試太多次了，休息幾分鐘再試',
  'auth/network-request-failed': '連不上網路，檢查一下網路再試'
};
const errTxt = e => ERR[e && e.code] || ('發生問題：' + ((e && (e.code || e.message)) || e));
let regP = null, pendGrade = 0;

/* ---------- firebase ---------- */
async function init() {
  if (fb) return fb;
  const [A, U, F] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
  const app = A.initializeApp(window.LB_CFG), auth = U.getAuth(app), db = F.getFirestore(app);
  try { auth.languageCode = 'zh-TW' } catch (e) { }
  fb = { U, F, auth, db }; return fb
}

/* ---------- login gate ---------- */
const CSS = '#gate{position:fixed;inset:0;z-index:99999;background:linear-gradient(180deg,#0e6f86 0,#2191a6 220px,#f1f8f9 221px);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}#gate .gbox{background:#fff;border-radius:20px;box-shadow:0 10px 30px rgba(0,0,0,.12);padding:22px;max-width:380px;width:100%;text-align:center}#gate input{width:100%;box-sizing:border-box;font-size:18px;padding:11px;border-radius:12px;border:1px solid #ccc;margin:6px 0}#gate .gtab{display:flex;gap:6px;margin:12px 0}#gate .gtab button{flex:1;padding:10px;border-radius:999px;border:1px solid #ccc;background:#fff;font-size:16px}#gate .gtab button.on{background:#e2f3f6;color:#0e6f86;border-color:#0e7a93;font-weight:700}#gate .go{width:100%;margin-top:8px;padding:12px;font-size:18px;border-radius:999px;border:0;background:#0e7a93;color:#fff;font-weight:700;box-shadow:0 3px 0 rgba(0,0,0,.15)}#gate .gerr{color:#c0392b;min-height:1.3em;margin:6px 0 0}#gate .gok{color:#1e8449}#gate .ghint{color:#777;font-size:13px;line-height:1.5}#gate .glink{background:none;border:0;color:#0e6f86;text-decoration:underline;font-size:14px;margin-top:8px}';
function gate(mode, msg) {
  let g = $('gate');
  if (!g) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); g = document.createElement('div'); g.id = 'gate'; document.body.appendChild(g) }
  const reg = mode === 'reg';
  g.innerHTML = '<div class="gbox"><div style="font-size:42px">📚</div><h2 style="margin:4px 0">刷題冒險島</h2>' +
    (mode === 'wait' ? '<p>' + (msg || '連線中…') + '</p></div>' :
    '<div class="gtab"><button type="button" id="g-li" class="' + (reg ? '' : 'on') + '">登入</button><button type="button" id="g-rg" class="' + (reg ? 'on' : '') + '">第一次來？註冊</button></div>' +
    '<input id="g-em" type="email" inputmode="email" placeholder="email" autocomplete="username">' +
    (reg ? '<input id="g-nick" maxlength="12" placeholder="排行榜暱稱（不要用真名）" autocomplete="nickname">' : '') +
    '<input id="g-pw" type="password" placeholder="密碼（至少 6 個字）" autocomplete="' + (reg ? 'new-password' : 'current-password') + '"><label style="display:block;text-align:left;font-size:14px;color:#555"><input type="checkbox" id="g-show" style="width:auto;margin:0 6px 0 2px">顯示密碼</label>' +
    '<p class="gerr" id="g-err">' + esc(msg || '') + '</p><button type="button" class="go" id="g-go">' + (reg ? '註冊並開始' : '登入') + '</button>' +
    (reg ? '' : '<button type="button" class="glink" id="g-fg">忘記密碼？</button>') +
    '<button type="button" class="glink" id="g-x">先逛逛，晚點再登入</button><a class="glink" style="display:block" href="parent.html">我是家長，看孩子的學習報告</a><p class="ghint">' + (reg ? '只要 3 樣：email、密碼、暱稱。<br>排行榜上只顯示暱稱，不會顯示 email。' : '換手機、換電腦，用同一組 email 和密碼登入，進度都在。') + '</p></div>');
  if (mode === 'wait') return;
  $('g-li').onclick = () => gate('in'); $('g-rg').onclick = () => gate('reg'); $('g-x').onclick = ungate;
  const em = () => $('g-em').value.trim();
  if (!reg) $('g-fg').onclick = async () => {
    const er = $('g-err'); if (!/^\S+@\S+\.\S+$/.test(em())) { er.className = 'gerr'; er.textContent = '先在上面輸入註冊時的 email，再按「忘記密碼」'; return }
    try { const { U, auth } = await init(); await U.sendPasswordResetEmail(auth, em()); er.className = 'gerr gok'; er.textContent = '已寄出重設密碼的信到 ' + em() + '，去信箱點連結（也看一下垃圾信件匣）' }
    catch (e) { er.className = 'gerr'; er.textContent = errTxt(e) }
  };
  const go = async () => {
    const e1 = em(), pw = $('g-pw').value, er = $('g-err'), bt = $('g-go'); er.className = 'gerr';
    if (!/^\S+@\S+\.\S+$/.test(e1)) { er.textContent = 'email 格式不對'; return }
    let nick = '';
    if (reg) { nick = normNick($('g-nick').value); const e = nickOK(nick); if (e) { er.textContent = e; return } if (pw.length < 6) { er.textContent = '密碼至少要 6 個字'; return } }
    else if (!pw) { er.textContent = '請輸入密碼'; return }
    bt.disabled = true; bt.textContent = '處理中…'; er.textContent = '';
    try {
      const { U, F, auth, db } = await init();
      if (reg) {
        const key = nick.toLowerCase();
        if ((await F.getDoc(F.doc(db, 'nicks', key))).exists()) throw { code: 'nick-taken' };
        pendNick = nick;
        regP = (async () => {
          const c = await U.createUserWithEmailAndPassword(auth, e1, pw);
          try { await F.setDoc(F.doc(db, 'nicks', key), { uid: c.user.uid }); await F.setDoc(F.doc(db, 'users', c.user.uid), { nick, save: '', saved: 0, t: F.serverTimestamp() }) }
          catch (x) { await U.deleteUser(c.user).catch(() => { }); throw (x && x.code === 'permission-denied') ? { code: 'nick-taken' } : x }
        })();
        try { await regP } finally { regP = null }
      }
      else await U.signInWithEmailAndPassword(auth, e1, pw)
    } catch (e) { bt.disabled = false; bt.textContent = reg ? '註冊並開始' : '登入'; er.textContent = errTxt(e) }
  };
  $('g-show').onchange = e => { $('g-pw').type = e.target.checked ? 'text' : 'password' };
  $('g-go').onclick = go;
  g.querySelectorAll('input:not([type=checkbox])').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') go() });
  $('g-em').focus()
}
function ungate() { const g = $('gate'); if (g) g.remove() }

/* ---------- cloud save ---------- */
async function refreshNick() { const { F, db } = fb; const d = await F.getDoc(F.doc(db, 'users', me)); if (d.exists() && d.data().nick && d.data().nick !== myNick) { myNick = d.data().nick; L.state.g.nick = myNick; const b = $('acct-open'); if (b) b.textContent = '👤 ' + myNick } }
async function loadCloud(user) {
  const { F, db } = fb; let snap;
  for (let i = 0; i < 3; i++) { snap = await F.getDoc(F.doc(db, 'users', user.uid)); if (snap.exists()) break; await new Promise(r => setTimeout(r, 800)) }
  const d = snap.exists() ? snap.data() : {};
  if (!d.nick && !pendNick) throw { code: 'is-parent' };
  myNick = d.nick || pendNick; me = user.uid;
  const loc = L.state, locMine = loc.g && loc.g.uid === me, locFree = !(loc.g && loc.g.uid);
  if (d.save) {
    let cloud = null; try { cloud = await L.unpackState(d.save) } catch (e) { }
    if (cloud && !(locMine && (loc.saved || 0) > (cloud.saved || 0))) { cloud.g = cloud.g || {}; cloud.g.uid = me; L.setState(cloud) }
    else if (!locMine) { L.setState({ saved: 0, attempts: [], g: { uid: me } }) }
  } else if (locFree) { loc.g.uid = me }          // 第一次登入：這台裝置原本的進度歸這個帳號
  else if (!locMine) { L.setState({ saved: 0, attempts: [], g: { uid: me } }) }
  L.state.g.nick = myNick;
  if (pendNick && !L.state.g.gift) {   // 新學員註冊禮：12/22～12/26 聖誕活動 3000 金幣，之後 1500 金幣（抽獎券已有新手禮物 30 張）
    const d = new Date(), xmas = d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() >= 22 && d.getDate() <= 26;
    const gift = xmas ? { tk: 0, coin: 3000, x: 1 } : { tk: 0, coin: 1500 };
    const g = L.state.g; g.gift = gift; g.tk = (g.tk || 0) + gift.tk; g.coin = (g.coin || 0) + gift.coin;
    L.setState(L.state);
    const showGift = () => modal('<h3>' + (gift.x ? '🎄 聖誕節新學員禮物' : '🎁 新學員見面禮') + '</h3><p style="font-size:18px">歡迎 <b>' + esc(myNick) + '</b>！送你<br>🪙 <b>' + gift.coin + '</b> 金幣</p><p class="hint">到「寵物」頁的商店逛逛吧！' + (gift.x ? '<br>（12/22～12/26 聖誕活動限定加倍）' : '') + '</p>');
    let k = 0; const iv = setInterval(() => { if (++k > 600) { clearInterval(iv); return } if (L.state.g.grade && $('modal').hidden) { clearInterval(iv); showGift() } }, 500)
  }
  pendNick = '';
  if (pendGrade && !L.state.g.grade) { L.state.g.grade = pendGrade; L.setState(L.state) } pendGrade = 0;
  window.__lbCloud = 1; ready = true;
  { const st = $('status'); if (st) st.textContent = '已登入：' + myNick + '・進度會自動存到雲端' }
  const s = $('svwarn'); if (s) s.hidden = true;
  await upload(true);
  listenCmds(); watchLinks();
  refreshBonus(true)
}
async function upload(force) {
  if (!ready) return; const st = L.state;
  if (!force && (st.saved || 0) <= lastUp) return;
  st.g.uid = me;
  const { F, db } = fb, code = await L.packState();
  if (code.length > 900000) return;
  const put = () => F.setDoc(F.doc(db, 'users', me), { nick: myNick, save: code, saved: st.saved || 0, t: F.serverTimestamp() });
  try { await put() } catch (e) { await refreshNick(); await put() }
  lastUp = st.saved || 0
}
let noP = false;
async function pushLb() {
  if (!ready) return; const g = L.state.g; if (!g.grade) return;
  const n = weekN(), p = weekNToday0(), k = colName(g.grade) + '|' + n + '|' + p; if (k === lastLb) return;
  const { F, db } = fb, ref = F.doc(db, colName(g.grade), me), base = { nick: myNick, grade: g.grade, n, t: F.serverTimestamp() };
  if (noP) await F.setDoc(ref, base);
  else { try { await F.setDoc(ref, { ...base, p }) } catch (e) { if (e && e.code === 'permission-denied') { noP = true; await F.setDoc(ref, base) } else throw e } }
  lastLb = k
}
window.__lbSaved = () => {
  if (!ready) return;
  clearTimeout(upT); upT = setTimeout(() => upload().catch(() => { }), 8000);
  clearTimeout(lbT); lbT = setTimeout(() => pushLb().catch(() => { }), 20000)
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && ready) { upload().catch(() => { }); pushLb().catch(() => { }) } });

/* ---------- screens ---------- */
/* 全年級合併排行：讀 6 個年級榜，同一人加總，取前幾名 */
async function fetchAll(lim) {
  const { F, db } = fb, m = new Map();
  const res = await Promise.all([1, 2, 3, 4, 5, 6].map(gr => F.getDocs(F.query(F.collection(db, colName(gr)), F.orderBy('n', 'desc'), F.limit(lim)))));
  res.forEach(qs => qs.forEach(d => { const x = d.data(), o = m.get(d.id); if (o) { o.n += (x.n | 0); if ((x.n | 0) > o.top) { o.top = x.n | 0; o.grade = x.grade } } else m.set(d.id, { id: d.id, nick: x.nick, grade: x.grade, n: x.n | 0, top: x.n | 0 }) }));
  const rows = [...m.values()].filter(r => r.n > 0).sort((a, b) => b.n - a.n);
  let rk = 0, prev = null; rows.forEach((r, i) => { if (r.n !== prev) { rk = i + 1; prev = r.n } r.rk = rk });
  return rows
}
/* 加成用「昨天結束時」的名次：星期一用上週最終名次，其他天用 p（今天之前的累計）；規則還沒更新時改用目前名次 */
async function bonusRows() {
  const { F, db } = fb, mon = new Date().getDay() === 1;
  const get = async (colFn, f) => { const res = await Promise.all([1, 2, 3, 4, 5, 6].map(gr => F.getDocs(F.query(F.collection(db, colFn(gr)), F.orderBy(f, 'desc'), F.limit(12))))); const m = new Map(); res.forEach(qs => qs.forEach(d => { const v = d.data()[f] | 0; m.set(d.id, (m.get(d.id) || 0) + v) })); return [...m].map(([id, n]) => ({ id, n })).filter(x => x.n > 0).sort((a, b) => b.n - a.n) };
  let rows = mon ? await get(prevColName, 'n') : await get(colName, 'p');
  if (!rows.length && !mon) rows = await get(colName, 'n');
  let rk = 0, prev = null; rows.forEach((r, i) => { if (r.n !== prev) { rk = i + 1; prev = r.n } r.rk = rk });
  return rows
}
async function dailyBonus() {
  const d = new Date(), key = 'lbbonus2_' + me + '_' + d.getFullYear() + (d.getMonth() + 1) + d.getDate();
  let v = null; try { v = JSON.parse(localStorage.getItem(key)) } catch (e) { }
  if (!v) { lastLb = null; try { await pushLb() } catch (e) { } const rows = await bonusRows(), mine = rows.find(x => x.id === me); v = { b: mine ? bonusOf(mine.rk) : 0, rk: mine ? mine.rk : 0 }; try { localStorage.setItem(key, JSON.stringify(v)) } catch (e) { } }
  window.__rankBonus = v.b; window.__rankNo = v.rk; return v
}
const bonusOf = rk => (rk >= 1 && rk <= 10) ? 30 - (rk - 1) * 3 : 0;
let rkT = 0;
async function refreshBonus(force) {
  if (!ready) return; if (!force && Date.now() - rkT < 240000) return; rkT = Date.now();
  try { await dailyBonus() } catch (e) { }
}
window.__lbRefresh = () => refreshBonus(false);
setInterval(() => { if (document.visibilityState === 'visible') refreshBonus(false) }, 300000);
async function showRank() {
  if (!ready) { if (window.LB_CFG && window.LB_CFG.apiKey) { gate('in', '要先登入或註冊才能看排行榜喔'); return } modal('<h3>🏆 排行榜</h3><p>排行榜還在準備中，過幾天再來看！</p>'); return }
  const n = weekN();
  modal('<h3>🏆 全年級・本週答對題數</h3><p class="hint">不分年級一起排，每週一 0 點重新開始。你是 <b>' + esc(myNick) + '</b>，本週答對 <b>' + n + '</b> 題。<br>🎁 <b>前 10 名</b>闖關掉落材料加成：第 1 名 +30%，每低一名少 3%，第 10 名 +3%。<b>用昨天結束時的名次決定今天的加成</b>。</p><div id="lb-list"><p>讀取中…</p></div>');
  try {
    lastLb = null; try { await pushLb() } catch (e) { }
    const [all, lk] = await Promise.all([fetchAll(30), dailyBonus().catch(() => ({ b: 0, rk: 0 }))]); rkT = Date.now();
    const rows = all.slice(0, 50), mine = all.find(x => x.id === me);
    
    if (!$('lb-list')) return;
    if (!rows.length) { $('lb-list').innerHTML = '<p>這週還沒有人上榜，快去做測驗搶第一！</p>'; return }
    const tip = (lk.b ? '<p style="margin:0 0 4px;font-weight:700;color:#b25a00">🎁 今天闖關掉落材料 +' + lk.b + '%</p>' : '<p class="hint" style="margin:0 0 4px">今天沒有闖關加成。</p>') + '<p class="hint" style="margin:0 0 8px">' + (mine ? '你現在第 ' + mine.rk + ' 名。' : '本週還沒上榜，做測驗就會出現。') + '今天的加成是看「昨天結束時」的名次決定的，每天更新一次。</p>';
    $('lb-list').innerHTML = tip + '<ol style="list-style:none;padding:0;margin:0;text-align:left">' + rows.map(r => { const rk = r.rk, md = rk === 1 ? '🥇' : rk === 2 ? '🥈' : rk === 3 ? '🥉' : rk + '.', b = bonusOf(rk), me_ = r.id === me; return '<li style="display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:12px;margin:3px 0;' + (me_ ? 'background:#fff4c2;font-weight:700' : 'background:rgba(0,0,0,.03)') + '"><span style="width:2.2em;text-align:center">' + md + '</span><span style="flex:1">' + esc(r.nick) + (me_ ? '（你）' : '') + ' <small style="opacity:.6;font-weight:400">' + esc(GRN[r.grade] || '') + '</small></span>' + '<b>' + r.n + ' 題</b></li>' }).join('') + '</ol>'
  } catch (e) {
    if ($('lb-list')) $('lb-list').innerHTML = '<p>連不上排行榜（' + esc(e.code || e.message || e) + '），等一下再試試。</p>'
  }
}
function showMove() {
  modal('<h3>🚚 從舊網址搬進度</h3><ol style="text-align:left;line-height:1.7"><li>打開<b>舊的網址</b>（claude.ai 那個），在首頁打開「🧹 家事・年級設定…」，按「💾 備份／還原進度」，再按「複製」。</li><li>回到<b>這個新網址</b>，按下面的按鈕，把備份碼整段貼到「還原」的框框，按還原。</li><li>完成！寵物、金幣、測驗紀錄都會搬過來，也會自動存到你的帳號。</li></ol><div class="row" style="justify-content:center"><button type="button" class="pri" id="mv-go">💾 打開還原</button></div>');
  $('mv-go').onclick = showBackup
}
function showAcct() {
  modal('<h3>👤 我的帳號</h3><p>暱稱：<b>' + esc(myNick) + '</b></p><p class="hint">進度會自動存到雲端。換手機、換電腦，用同一組 email 和密碼登入就能接著玩。</p><div class="row" style="justify-content:center"><button type="button" id="ac-out">登出</button></div>');
  $('ac-out').onclick = async () => {
    try { await upload(true) } catch (e) { }
    ready = false; window.__lbCloud = 0; stopCmds();
    L.setState({ saved: 0, attempts: [] });
    await fb.U.signOut(fb.auth)
  }
}
/* ---------- 連結家長（多對多） ---------- */
let cmdOff = null, lkOff = null, lkIv = null;
function stopCmds() { if (cmdOff) { cmdOff(); cmdOff = null } if (lkOff) { lkOff(); lkOff = null } clearInterval(lkIv) }
/* 有新的家長連上時，在孩子的裝置跳出通知（每個連結一次） */
function watchLinks() {
  const { F, db } = fb, who = me;
  lkOff = F.onSnapshot(F.query(F.collection(db, 'links'), F.where('kid', '==', who)), qs => {
    if (!ready || me !== who) return;
    if (curCode && qs.docs.some(d => d.data().code === curCode.c)) curCode = null;
    if ($('par-link') && !$('v-parent').hidden) window.__lbLinks();
    const seen = L.state.g.lks || [], key = d => d.id + '|' + d.data().code, N = qs.docs.filter(d => !seen.includes(key(d))); clearInterval(lkIv); if (!N.length) return;
    lkIv = setInterval(() => {
      if (!ready || me !== who) { clearInterval(lkIv); return } if (!$('modal').hidden || $('gate') || document.body.classList.contains('focus') || !L.state.g.grade) return; clearInterval(lkIv);
      L.state.g.lks = (L.state.g.lks || []).concat(N.map(key)).slice(-30); L.save();
      modal('<h3>🔗 有新的家長連結</h3><p><b>' + N.map(d => esc(d.data().who)).join('、') + '</b> 連到你的帳號了，可以看學習報告、確認家事。</p><p class="hint">如果不是你家的大人，請馬上告訴爸爸媽媽，到「家長專區」按「解除」。</p>')
    }, 600)
  }, () => { })
}
function listenCmds() {
  stopCmds(); const { F, db } = fb, who = me, done = new Set();
  cmdOff = F.onSnapshot(F.query(F.collection(db, 'cmds'), F.where('kid', '==', who)), async qs => {
    if (!ready || me !== who) return;
    const N = qs.docs.filter(d => !done.has(d.id)).sort((a, b) => ((a.data().t && a.data().t.toMillis()) || 0) - ((b.data().t && b.data().t.toMillis()) || 0)); if (!N.length) return;
    N.forEach(d => { done.add(d.id); const c = d.data(); try { L.applyCmd(c.k, c.v) } catch (e) { console.warn('cmd', e) } });
    try { await upload(true); for (const d of N) await F.deleteDoc(d.ref) } catch (e) { }
  }, () => { })
}
const PURL = new URL('parent.html', location.href).href.split(/[?#]/)[0], CS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let curCode = null;
window.__lbLinks = async () => {
  const el = $('par-link'); if (!el || !ready) return; const { F, db } = fb;
  let P; try { P = (await F.getDocs(F.query(F.collection(db, 'links'), F.where('kid', '==', me)))).docs } catch (e) { el.innerHTML = '<p class="hint" style="margin:0">連結家長的功能還沒開通，或現在沒有網路，晚點再試。</p>'; return }
  const live = curCode && curCode.me === me && curCode.exp > Date.now();
  el.innerHTML = (P.length ? P.map(d => '<div class="pt"><span class="pi">🔗</span><span><b>' + esc(d.data().who) + '</b><small>' + (d.data().t ? (x => (x.getMonth() + 1) + '/' + x.getDate() + ' ')(d.data().t.toDate()) : '') + '連結・看得到學習報告</small></span><button type="button" data-un="' + esc(d.id) + '">解除</button></div>').join('') : '') +
    (live ? '<div class="lkc"><span>連結碼（24 小時內有效）</span><b>' + curCode.c.slice(0, 4) + ' ' + curCode.c.slice(4) + '</b><p class="hint">請家長用自己的手機打開家長頁，輸入這組碼。<b>一組只能用一次</b>，爸爸和媽媽要各產生一組。</p><button type="button" class="pri" id="lk-sh">📤 傳給家長</button></div>'
      : '<p class="hint">家長用自己的手機，就能看報告、確認家事、改目標。一個孩子可以連好幾位家長，一位家長也能連好幾個孩子。</p><button type="button" class="pri" id="lk-new">產生連結碼</button>');
  el.querySelectorAll('[data-un]').forEach(b => b.onclick = async () => { if (!b.dataset.s) { b.dataset.s = 1; b.textContent = '確定解除？'; return } b.disabled = true; try { await F.deleteDoc(F.doc(db, 'links', b.dataset.un)) } catch (e) { } window.__lbLinks() });
  if ($('lk-new')) $('lk-new').onclick = async () => {
    const b = $('lk-new'); b.disabled = true; const r = crypto.getRandomValues(new Uint8Array(8)), c = [...r].map(x => CS[x % 32]).join(''), exp = Date.now() + 864e5;
    try { await F.setDoc(F.doc(db, 'codes', c), { kid: me, nick: myNick, exp: F.Timestamp.fromMillis(exp) }); curCode = { c, exp, me }; window.__lbLinks() } catch (e) { b.disabled = false; b.textContent = '沒有成功，再試一次' }
  };
  if ($('lk-sh')) $('lk-sh').onclick = async () => {
    const u = PURL + '#' + curCode.c, t = '刷題冒險島：連結「' + myNick + '」的家長頁（連結碼 ' + curCode.c + '，24 小時內有效）';
    if (navigator.share) { try { await navigator.share({ text: t, url: u }); return } catch (e) { if (e && e.name === 'AbortError') return } }
    try { await navigator.clipboard.writeText(t + '\n' + u); $('lk-sh').textContent = '✅ 已複製，貼到 LINE' } catch (e) { modal('<h3>傳給家長</h3><p style="word-break:break-all">' + esc(t) + '<br>' + esc(u) + '</p>') }
  }
};
window.showRank = showRank; window.showMove = showMove;
$('lb-open').onclick = showRank; { const nr = $('nav-rank'); if (nr) nr.onclick = e => { e.preventDefault(); showRank(); }; } $('mv-open').onclick = showMove; $('acct-open').onclick = showAcct;

/* ---------- start ---------- */
function topBtn() {
  const h = document.querySelector('header'); if (!h) return null;
  let b = $('acct-top'); if (!b) { b = document.createElement('button'); b.id = 'acct-top'; b.type = 'button'; h.insertBefore(b, h.querySelector('nav')); b.onclick = () => ready ? showAcct() : gate('in') }
  return b
}
function updTop() { const b = topBtn(); if (b) b.textContent = ready ? '👤 ' + myNick : '👤 登入／註冊' }
window.__needLogin = what => {
  if (!window.LB_CFG || !window.LB_CFG.apiKey || ready) return false;
  if (!authKnown) { gate('wait', '確認登入狀態中…請稍等一下再按一次'); setTimeout(() => { if (!ready && !$('g-go')) ungate() }, 1800); return true }
  gate('in', '要先登入或註冊才能' + what + '喔'); return true
};
if (window.LB_CFG && window.LB_CFG.apiKey) {
  updTop();
  init().then(({ U, auth }) => {
    U.onAuthStateChanged(auth, async user => {
      authKnown = true;
      if (!user) { ready = false; window.__lbCloud = 0; stopCmds(); $('acct-open').hidden = true; updTop(); if (!$('g-go')) ungate(); return }
      gate('wait', '讀取你的進度…');
      if (regP) { try { await regP } catch (e) { return } }
      try { await loadCloud(user); $('acct-open').hidden = false; $('acct-open').textContent = '👤 ' + myNick; updTop(); ungate(); setTimeout(() => pushLb().catch(() => { }), 3000) }
      catch (e) { console.warn('LBERR', e && e.stack || e); gate('in', '讀取進度失敗：' + errTxt(e) + '，請重新登入'); U.signOut(auth).catch(() => { }) }
    })
  }).catch(e => { authKnown = true })
}
