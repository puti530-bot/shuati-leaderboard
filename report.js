/* 孩子的學習報告：遊戲裡的家長專區和家長管理頁共用 */
(function(){
const SJ={math:'數學',chi:'國文',eng:'英文',sci:'自然',soc:'社會',life:'生活'},WD=['一','二','三','四','五','六','日'];
const sjOf=u=>{if(u==='every')return '';const m=/^(chi|eng|sci|soc|life)/.exec(u||'');return m?m[1]:'math'};
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const d0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d},ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const add=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x},pct=(r,n)=>n?Math.round(r/n*100):null;
function make(st,names){
  st=st||{};const g=st.g||{},A=(st.attempts||[]).filter(a=>a&&a.t),now=new Date(),td=d0(now),mon=add(td,-((td.getDay()+6)%7)),pm=add(mon,-7),m30=add(td,-29);
  const sum=(a,b)=>{const L=A.filter(x=>{const t=new Date(x.t);return t>=a&&t<b}),n=L.reduce((s,x)=>s+(x.n||0),0),r=L.reduce((s,x)=>s+(x.r||0),0);return{k:L.length,n,r,p:pct(r,n)}};
  const days=WD.map((w,i)=>({w,d:ymd(add(mon,i)),fut:add(mon,i)>td,today:+add(mon,i)===+td,...sum(add(mon,i),add(mon,i+1))}));
  const Q=(g.quits||[]).filter(a=>a&&a.t),qw=Q.filter(x=>{const t=new Date(x.t);return t>=mon&&t<add(mon,7)});
  const S={},K={};A.concat(Q).filter(a=>new Date(a.t)>=m30).forEach(a=>{
    if(a.au){a.au.forEach(k=>{const u=k.slice(0,k.indexOf('|')),s=sjOf(u);if(!s)return;(S[s]=S[s]||{n:0,w:0}).n++;(K[k]=K[k]||{n:0,w:0}).n++});(a.wu||[]).forEach(k=>{const s=sjOf(k.slice(0,k.indexOf('|')));if(!s)return;S[s]&&S[s].w++;if(K[k])K[k].w++})}
    else{const s=sjOf(a.u);if(s){S[s]=S[s]||{n:0,w:0};S[s].n+=a.n||0;S[s].w+=(a.n||0)-(a.r||0)}}});
  const subj=Object.keys(SJ).filter(s=>S[s]&&S[s].n).map(s=>({s,name:SJ[s],n:S[s].n,p:pct(S[s].n-S[s].w,S[s].n)}));
  const weak=Object.keys(K).filter(k=>K[k].w>=2&&K[k].w/K[k].n>=.3).map(k=>{const i=k.indexOf('|'),u=k.slice(0,i);return{k,u,tag:k.slice(i+1),sj:SJ[sjOf(u)],un:(names&&names[u])||'',n:K[k].n,w:K[k].w}}).sort((a,b)=>b.w*b.w/b.n-a.w*a.w/a.n).slice(0,5);
  const last=A.length?new Date(Math.max(...A.map(a=>+new Date(a.t)))):null,ago=last?Math.round((td-d0(last))/864e5):null;
  const wk=sum(mon,add(mon,7)),pv=sum(pm,mon),act=days.filter(x=>x.n).length,V=g.vouchers||[],un=V.filter(v=>!v.paid);
  const D=g.chd||{st:{}},pend=Object.keys(D.st||{}).filter(n=>D.st[n]==='p').length+(g.chp||[]).reduce((a,x)=>a+x.L.length,0),ch=(g.chlog||[]).filter(x=>x.d>=ymd(mon)).reduce((a,x)=>a+(x.n||0),0);
  const sL=((g.sp&&g.sp.L)||[]).filter(x=>x&&x.d),sS=(a,b)=>{const L=sL.filter(x=>x.d>=ymd(a)&&x.d<ymd(b)),J=L.filter(x=>!x.wt),n=J.reduce((s,x)=>s+(x.n||0),0),r=J.reduce((s,x)=>s+(x.ok||0),0);return{k:L.length,n,r,p:pct(r,n),wt:L.length-J.length}};
  const sp=sL.length?{wk:sS(mon,add(mon,7)),pv:sS(pm,mon),last:sL.slice(-3).reverse().map(x=>({d:x.d,un:x.u?(names&&names[x.u])||'英文':'綜合',ok:x.ok||0,n:x.n||0,wt:!!x.wt})),ms:[...new Set(sL.filter(x=>x.d>=ymd(m30)).reverse().reduce((a,x)=>a.concat(x.ms||[]),[]))].slice(0,5)}:null;
  const say=[];
  if(!A.length)say.push('還沒有測驗紀錄。先陪孩子做一回，這裡就會開始有分析。');
  else{
    if(ago>=3)say.push('已經 '+ago+' 天沒練習了，今天可以陪孩子做一回就好。');
    else if(act)say.push('這週練了 '+act+' 天、'+wk.n+' 題'+(ago===0?'，今天也有練。':'。'));
    else say.push('這週還沒開始練習。');
    if(wk.n>=20&&pv.n>=20){const d=wk.p-pv.p;say.push(d>=5?'答對率比上週進步 '+d+' 分，可以好好稱讚。':d<=-5?'答對率比上週低 '+(-d)+' 分，可能是題目變難或太急，可以陪孩子看一下錯題。':'答對率和上週差不多。')}
    if(qw.length)say.push('這週有 '+qw.length+' 回沒做完就放棄（共做 '+qw.reduce((s,x)=>s+(x.n||0),0)+' 題、錯 '+qw.reduce((s,x)=>s+(x.n||0)-(x.r||0),0)+' 題），沒有算進上面的答對率。可以問問是太難還是太累。');
    {const gs=A.filter(x=>x.t&&ymd(new Date(x.t))>=ymd(mon)).reduce((s,x)=>s+(x.gs||0),0);if(gs)say.push('這週有 '+gs+' 題答對了，但孩子自己說不太確定，隔天會再考。願意說不確定是好習慣，可以稱讚。')}
    const lo=subj.filter(x=>x.n>=20).sort((a,b)=>a.p-b.p)[0];if(lo&&lo.p<80)say.push(lo.name+'最需要加強（近 30 天答對 '+lo.p+'%）。');
    {const fl=(g.foglog||[]).filter(x=>x.d>=ymd(mon));if(fl.length)say.push('這週真的練會了'+fl.slice(-3).map(x=>'「'+x.tag.replace(/^競賽：/,'')+'」').join('、')+'。可以問問：「你是怎麼想通的？」稱讚方法，比稱讚聰明更有用。')}
    if(weak[0])say.push('先練「'+weak[0].tag+'」：做 '+weak[0].n+' 題錯 '+weak[0].w+' 題。')}
  return{days,wk,pv,act,subj,weak,last,ago,say,un:un.length,unAmt:un.reduce((a,v)=>a+(v.amt||0),0),pend,ch,sp,has:A.length>0}}
const md=d=>+d.slice(5,7)+'/'+ +d.slice(8,10);
function spH(s){if(!s)return '';const w=s.wk,df=w.p!=null&&s.pv.p!=null?w.p-s.pv.p:null;
  return '<h4>🎤 英文口試<small>這週</small></h4><p class="krk">'+(w.k?'練了 <b>'+w.k+'</b> 次'+(w.n?'，說對 <b>'+w.r+'</b> / '+w.n+' 題'+(df==null?'':df>0?'，比上週進步':df<0?'，比上週少一些':'，和上週一樣'):'')+(w.wt?'。有 '+w.wt+' 次錄音沒有評分':'')+'。':'這週還沒練口試。')+'</p><div class="krw krq">'+s.last.map(x=>'<div><span><b>'+esc(x.un)+'</b><small>'+md(x.d)+'</small></span><em>'+(x.wt?'錄音沒評分':'說對 '+x.ok+' / '+x.n)+'</em></div>').join('')+'</div>'+(s.ms.length?'<p class="krk">可以陪孩子再唸：</p><ul class="krs">'+s.ms.map(t=>'<li lang="en">'+esc(t)+'</li>').join('')+'</ul>':'')}
function html(R){const mx=Math.max(1,...R.days.map(d=>d.n));
  const diff=R.wk.p!=null&&R.pv.p!=null?R.wk.p-R.pv.p:null;
  return '<div class="kr"><ul class="krs">'+R.say.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+(!R.has?spH(R.sp)+'</div>':
  '<div class="krn"><div><b>'+R.act+'<small> 天</small></b><span>這週有練習</span></div><div><b>'+R.wk.n+'<small> 題</small></b><span>這週做了</span></div><div><b>'+(R.wk.p==null?'—':R.wk.p+'<small>%</small>')+'</b><span>答對率'+(diff==null?'':diff>0?'（↑'+diff+'）':diff<0?'（↓'+(-diff)+'）':'（持平）')+'</span></div></div>'+
  '<div class="krd" role="img" aria-label="這週每天做的題數：'+R.days.map(d=>'週'+d.w+' '+d.n+' 題').join('、')+'">'+R.days.map(d=>'<div class="'+(d.fut?'fut':'')+(d.today?' td':'')+'"><em>'+(d.n||(d.fut?'':'0'))+'</em><i style="height:'+(d.n?Math.max(8,Math.round(d.n/mx*64)):3)+'px"></i><span>'+d.w+'</span></div>').join('')+'</div>'+
  (R.subj.length?'<h4>各科答對率<small>近 30 天</small></h4><div class="krj">'+R.subj.map(x=>'<div><span>'+x.name+'</span><p><i class="'+(x.p>=80?'g':x.p>=60?'y':'r')+'" style="width:'+x.p+'%"></i></p><b>'+x.p+'%</b><small>'+x.n+' 題</small></div>').join('')+'</div>':'')+
  (R.weak.length?'<h4>最需要加強的題型<small>近 30 天</small></h4><div class="krw">'+R.weak.map(x=>'<div><span><b>'+esc(x.tag)+'</b><small>'+x.sj+(x.un?'・'+esc(x.un):'')+'</small></span><em>'+x.n+' 題錯 '+x.w+'</em></div>').join('')+'</div>':'')+spH(R.sp)+'</div>')}
function text(R,name){const d=new Date();return '📚 '+(name||'孩子')+'的刷題週報（'+(d.getMonth()+1)+'/'+d.getDate()+'）\n'+'這週練習 '+R.act+' 天、'+R.wk.n+' 題'+(R.wk.p==null?'':'，答對率 '+R.wk.p+'%'+(R.pv.p==null?'':'（上週 '+R.pv.p+'%）'))+'\n'+(R.subj.length?'各科（近 30 天）：'+R.subj.map(x=>x.name+' '+x.p+'%').join('、')+'\n':'')+(R.weak.length?'要加強：'+R.weak.slice(0,3).map(x=>x.sj+'「'+x.tag+'」').join('、')+'\n':'')+(R.sp&&R.sp.wk.k?'英文口試 '+R.sp.wk.k+' 次'+(R.sp.wk.n?'，說對 '+R.sp.wk.r+' / '+R.sp.wk.n+' 題':'')+'\n':'')+(R.ch?'做家事 '+R.ch+' 件\n':'')+R.say.map(x=>'・'+x).join('\n')}
const pin=s=>{let h=2166136261;s='math4-pin:'+s;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)};
const st=document.createElement('style');st.textContent='.krk{margin:6px 0}.krw.krq em{color:#0e6f86}.krs{margin:0 0 14px;padding-left:1.2em;line-height:1.6}.krs li{margin:2px 0}.krn{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}.krn>div{background:#eef7f9;border-radius:14px;padding:10px 4px}.krn b{display:block;font-size:26px;line-height:1.15;color:#0e6f86}.krn b small{font-size:14px;font-weight:500}.krn span{font-size:13px;color:#4d6168}.krd{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;margin:16px 0 4px;text-align:center}.krd>div{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:104px}.krd i{display:block;width:70%;max-width:34px;background:#2191a6;border-radius:6px 6px 2px 2px}.krd em{font-style:normal;font-size:13px;color:#4d6168}.krd span{font-size:14px;margin-top:4px;color:#4d6168}.krd .td span{font-weight:700;color:#0e6f86;background:#d9eff3;border-radius:8px;padding:0 7px}.krd .fut i{background:#dfe9ec}.kr h4{margin:18px 0 8px;font-size:17px}.kr h4 small{font-weight:400;font-size:13px;color:#4d6168;margin-left:6px}.krj>div{display:grid;grid-template-columns:2.4em 1fr 3em 4em;gap:8px;align-items:center;margin:7px 0}.krj p{margin:0;height:12px;border-radius:9px;background:#e6eef0;overflow:hidden}.krj i{display:block;height:100%;border-radius:9px}.krj i.g{background:#2f9e6e}.krj i.y{background:#e0a21b}.krj i.r{background:#dd5a4a}.krj b{text-align:right}.krj small{color:#4d6168;font-size:13px;white-space:nowrap}.krw>div{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:9px 0;border-top:1px solid #e3ecee}.krw>div:first-child{border-top:0}.krw small{display:block;color:#4d6168;font-size:13px}.krw em{font-style:normal;font-size:14px;color:#b8402f;white-space:nowrap}';document.head.appendChild(st);
window.KidReport={make,html,text,pin}})();
