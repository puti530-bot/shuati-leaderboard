/* 每日刷題提醒：把「每天重複、時間到會響」的行程加進手機或電腦內建的行事曆。
   沒有伺服器、排程或金鑰；行程裡也不放暱稱等個資。遊戲的家長專區和家長頁共用。 */
(function () {
  /* ===== 改預設時間、文字就改這裡（時間是 24 小時制、台北時間） ===== */
  const CFG = {
    kid: { time: '19:00', title: '📚 刷題時間到了', note: '打開刷題冒險島，完成今天的目標。', page: './' },
    parent: { time: '20:30', title: '👀 看看孩子今天刷題了沒', note: '打開家長頁，看今天的練習紀錄。', page: 'parent.html' }
  };
  const MIN = 15, KEY = 'math4-remind-';   // 行程長度（分鐘）；選過的時間記在這台裝置
  const here = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : 'https://puti530-bot.github.io/shuati-leaderboard/remind.js';
  const okT = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '');
  const p2 = n => String(n).padStart(2, '0');
  const stamp = d => d.getUTCFullYear() + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()) + 'T' + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) + p2(d.getUTCSeconds());
  /* 第一次響的時間：今天還沒過就今天，過了就明天。台灣固定 UTC+8，用位移後的 UTC 欄位當台北時間 */
  function span(time, now) {
    if (!okT(time)) throw new Error('時間格式不對');
    const tp = new Date(now + 8 * 36e5), a = time.split(':');
    let s = Date.UTC(tp.getUTCFullYear(), tp.getUTCMonth(), tp.getUTCDate(), +a[0], +a[1]);
    if (s <= tp.getTime()) s += 864e5;
    return [stamp(new Date(s)), stamp(new Date(s + MIN * 6e4))];
  }
  const url = who => new URL(CFG[who].page, here).href;
  const icsEsc = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  /* iCalendar 規定一行最多 75 位元組，超過要換行接續，不能切斷中文字 */
  function fold(l) { let o = '', n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 75) { o += '\r\n '; n = 1 } o += c; n += b } return o }
  function ics(who, time, now = Date.now()) {
    const c = CFG[who], [s, e] = span(time, now);
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//shuati//daily reminder//ZH', 'CALSCALE:GREGORIAN',
      'BEGIN:VTIMEZONE', 'TZID:Asia/Taipei', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0800', 'TZOFFSETTO:+0800', 'TZNAME:CST', 'END:STANDARD', 'END:VTIMEZONE',
      'BEGIN:VEVENT', 'UID:shuati-daily-' + who + '@shuati-leaderboard', 'SEQUENCE:' + Math.floor(now / 6e4), 'DTSTAMP:' + stamp(new Date(now)) + 'Z',
      'DTSTART;TZID=Asia/Taipei:' + s, 'DTEND;TZID=Asia/Taipei:' + e, 'RRULE:FREQ=DAILY', 'TRANSP:TRANSPARENT',
      'SUMMARY:' + icsEsc(c.title), 'DESCRIPTION:' + icsEsc(c.note + '\n' + url(who)), 'URL:' + url(who),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + icsEsc(c.title), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'
    ].map(fold).join('\r\n') + '\r\n';
  }
  function gcal(who, time, now = Date.now()) {
    const c = CFG[who];
    return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: c.title, details: c.note + '\n' + url(who), dates: span(time, now).join('/'), ctz: 'Asia/Taipei', recur: 'RRULE:FREQ=DAILY' });
  }
  function getTime(who) { try { const t = localStorage.getItem(KEY + who); if (okT(t)) return t } catch (e) { } return CFG[who].time }
  function download(who, time) {
    const u = URL.createObjectURL(new Blob([ics(who, time)], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
    a.href = u; a.download = 'shuati-' + who + '.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
  }
  /* 在 el 裡畫出設定；who = 'kid' 或 'parent' */
  function mount(el, who) {
    if (!el) return;
    const kid = who === 'kid', and = /Android/i.test(navigator.userAgent);
    const bI = '<button type="button" data-rm="ics"' + (and ? '' : ' class="pri"') + '>🍎 iPhone／iPad／電腦</button>', bG = '<button type="button" data-rm="g"' + (and ? ' class="pri"' : '') + '>🤖 Android（Google 日曆）</button>';
    el.innerHTML = '<label style="display:block"><b>' + (kid ? '每天幾點提醒孩子' : '每天幾點提醒我') + '</b><input type="time" required value="' + getTime(who) + '" style="display:block;width:100%;font:inherit;font-size:18px;padding:10px;margin:6px 0 10px;border-radius:12px;border:1px solid #b9c8cd;box-sizing:border-box"></label>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' + (and ? bG + bI : bI + bG) + '</div><p class="hint" role="status" style="margin:10px 0 0">' + (kid ? '請用<b>孩子的裝置</b>按，提醒才會在孩子那邊響。' : '提醒會在你現在用的這台裝置響。') + '不管今天練了沒，每天都會響。</p>' +
      '<details style="margin-top:8px"><summary>怎麼改時間、怎麼關掉</summary><p class="hint" style="margin:6px 0 0"><b>改時間：</b>在行事曆打開這個行程直接改，選「所有行程」；或先刪掉舊的，再回來重新加。只改上面的時間，已經加進去的提醒不會跟著變。<br><b>關掉：</b>在行事曆刪除這個行程，選「所有行程」或「刪除所有未來行程」。<br><b>按了沒反應：</b>從 LINE 打開的網頁可能不能加，請改用 Safari 或 Chrome 打開。</p></details>';
    const inp = el.querySelector('input'), msg = el.querySelector('[role=status]');
    inp.onchange = () => { if (okT(inp.value)) try { localStorage.setItem(KEY + who, inp.value) } catch (e) { } };
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
      const t = inp.value; if (!okT(t)) { msg.textContent = '請先選一個時間。'; return }
      if (b.dataset.rm === 'g') { window.open(gcal(who, t), '_blank', 'noopener'); msg.textContent = '在 Google 日曆按「儲存」前，請看一下「通知」：改成「活動開始時」，才會在 ' + t + ' 準時響。' }
      else { download(who, t); msg.textContent = '打開剛下載的檔案，按「加入」，每天 ' + t + ' 就會響。' }
    });
  }
  const api = { CFG, ics, gcal, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.Remind = api;
})();
