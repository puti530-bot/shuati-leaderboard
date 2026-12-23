/* 介面操作：寵物頁分頁、作答時的專注模式 */
(function(){
  const $=id=>document.getElementById(id),pet=$('v-pet');
  function tab(k){pet.dataset.tab=k;
    pet.querySelectorAll('[data-pt]').forEach(b=>{const on=b.dataset.pt===k;b.setAttribute('aria-selected',on);if(on){const w=b.parentElement;w.scrollLeft=b.offsetLeft-w.clientWidth/2+b.offsetWidth/2}});
    pet.querySelectorAll('.pp').forEach(p=>p.hidden=!p.dataset.pp.split(' ').includes(k))}
  pet.querySelectorAll('[data-pt]').forEach(b=>b.onclick=()=>{tab(b.dataset.pt);window.scrollTo(0,0)});
  tab('mine');
  /* 有蛋可抽、還沒有寵物時，直接停在「抽蛋」 */
  window.addEventListener('hashchange',()=>{if(location.hash==='#pet'){const L=window.__LB,g=L&&L.state&&L.state.g;tab(g&&g.starter&&!g.pets.length&&g.tk>=1?'draw':'mine')}focus()});
  /* 作答中收起導覽列，避免誤按 */
  function focus(){const run=!$('q-run').hidden&&!$('v-quiz').hidden,fight=!$('b-fight').hidden&&!$('v-boss').hidden;document.body.classList.toggle('focus',run||fight);document.body.classList.toggle('onpet',!pet.hidden)}
  const mo=new MutationObserver(focus);['v-pet','q-run','v-quiz','b-fight','v-boss'].forEach(id=>mo.observe($(id),{attributes:true,attributeFilter:['hidden']}));focus();
})();
