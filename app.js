// ShweTipiṭaka - Offline Myanmar Pāli Reader
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const yearEl = $('#year'); if (yearEl) yearEl.textContent = new Date().getFullYear();

// Theme / Font
const state = {
  theme: localStorage.getItem('theme') || 'dark',
  font:  localStorage.getItem('font')  || 'my',   // 'my' or 'ro'
  activeNikaya: 'DN',
  activeSutta: null,
  dataCache: {},
  dict: null,
  installEvt: null
};
applyTheme();
function applyTheme(){
  if(state.theme==='light') document.documentElement.classList.add('light');
  else document.documentElement.classList.remove('light');
  $('#btnTheme').textContent = state.theme==='light' ? '☀' : '🌙';
}
$('#btnTheme').addEventListener('click', ()=>{
  state.theme = state.theme==='light' ? 'dark' : 'light';
  localStorage.setItem('theme', state.theme);
  applyTheme();
});
$('#btnFont').addEventListener('click', ()=>{
  state.font = state.font==='my' ? 'ro' : 'my';
  localStorage.setItem('font', state.font);
  renderCurrent();
});

// Install prompt
window.addEventListener('beforeinstallprompt', (e)=>{
  e.preventDefault();
  state.installEvt = e;
  $('#btnInstall').style.display = 'inline-block';
});
$('#btnInstall').addEventListener('click', async ()=>{
  if(!state.installEvt) return;
  state.installEvt.prompt();
  await state.installEvt.userChoice;
  $('#btnInstall').style.display = 'none';
});

// Demo catalog
const CATALOG = [
  { id:'dn1', nikaya:'DN', code:'DN 1', title:'ဘရဟ္မာဇာလသုတ်', paliTitle:'Brahmajāla Sutta', meta:'ဒီးဃနိကာယ', file:'pali/dn1.json' },
  { id:'mn1', nikaya:'MN', code:'MN 1', title:'မူးလပရိယာယသုတ်', paliTitle:'Mūlapariyāya Sutta', meta:'မဇ္ဈိမနိကာယ', file:'pali/mn1.json' }
];

// Sidebar UI
function renderNikayas(){
  const nks = [...new Set(CATALOG.map(x=>x.nikaya))];
  const wrap = $('#nikayaList'); wrap.innerHTML='';
  nks.forEach(nk=>{
    const el = document.createElement('div');
    el.className = 'chip' + (nk===state.activeNikaya? ' active':'');
    el.textContent = nk;
    el.onclick = ()=>{ state.activeNikaya = nk; renderSuttaList(); };
    wrap.appendChild(el);
  });
}
function renderSuttaList(){
  const list = $('#suttaList'); list.innerHTML='';
  CATALOG.filter(x=>x.nikaya===state.activeNikaya).forEach(x=>{
    const el = document.createElement('div');
    el.className = 'sutta-item';
    el.innerHTML = `<span class="tag">${x.code}</span><div><div><strong>${x.title}</strong></div><div class="muted">${x.paliTitle}</div></div>`;
    el.onclick = ()=> openSutta(x.id);
    list.appendChild(el);
  });
}
renderNikayas(); renderSuttaList();

// Load dict
async function loadDict(){
  if(state.dict) return state.dict;
  const res = await fetch('dict/pali-my.json');
  state.dict = await res.json();
  return state.dict;
}

// Open sutta
async function openSutta(id){
  const item = CATALOG.find(x=>x.id===id);
  if(!item) return;
  state.activeSutta = item;
  if(!state.dataCache[id]){
    const res = await fetch(item.file);
    state.dataCache[id] = await res.json();
  }
  $('#results').style.display='none';
  $('#reader').style.display='block';
  renderCurrent();
  history.replaceState({}, '', `#${id}`);
}
function renderCurrent(){
  const it = state.activeSutta;
  if(!it) return;
  const data = state.dataCache[it.id];
  $('#suttaId').textContent = it.code + ' • ' + it.paliTitle;
  $('#suttaTitle').textContent = it.title;
  $('#suttaMeta').textContent = it.meta;
  const body = $('#suttaBody'); body.innerHTML='';

  data.paras.forEach(p=>{
    const card = document.createElement('div');
    card.className = 'card';
    const pali = document.createElement('div');
    pali.className = 'pali';
    pali.innerHTML = highlight(p.pali);
    const mm = document.createElement('div');
    mm.className = 'mm';
    mm.textContent = p.mm;
    if(state.font==='ro'){ // roman prefer
      pali.style.fontFamily = '"Noto Serif", serif';
      mm.style.fontFamily = '"Noto Serif", serif';
    }else{
      pali.style.fontFamily = '"Noto Serif", serif';
      mm.style.fontFamily = '"Noto Sans Myanmar", system-ui';
    }
    card.appendChild(pali);
    card.appendChild(mm);
    body.appendChild(card);
  });

  enableTooltips();
}

// Tooltips (dictionary popup on Pāli words)
function enableTooltips(){
  $$('#suttaBody .pali .wd').forEach(el=>{
    el.addEventListener('mouseenter', async (e)=>{
      const dict = await loadDict();
      const key = el.dataset.key;
      const val = dict[key];
      if(!val) return;
      const tip = document.createElement('div');
      tip.className = 'tooltip';
      tip.textContent = val;
      document.body.appendChild(tip);
      const r = el.getBoundingClientRect();
      tip.style.left = (r.left + r.width/2) + 'px';
      tip.style.top  = (r.top + window.scrollY - 8) + 'px';
      el._tip = tip;
    });
    el.addEventListener('mouseleave', ()=>{
      if(el._tip){ el._tip.remove(); el._tip = null; }
    });
  });
}

// very tiny highlighter: wraps \w+ with spans and adds data-key lowercase
function highlight(txt){
  return txt.split(/(\s+)/).map(tok=>{
    if(/\s+/.test(tok)) return tok;
    const key = tok.toLowerCase().replace(/[^a-zāīūṅñṭḍṇṃ]/g,'');
    if(!key) return tok;
    return `<span class="wd" data-key="${key}">${tok}</span>`;
  }).join('');
}

// Search
$('#btnSearch').addEventListener('click', doSearch);
$('#q').addEventListener('keydown', e=>{ if(e.key==='Enter') doSearch(); });
async function doSearch(){
  const kw = $('#q').value.trim().toLowerCase();
  if(!kw){ $('#results').style.display='none'; $('#reader').style.display='block'; return; }
  const results = [];
  for(const it of CATALOG){
    if(!state.dataCache[it.id]){
      const res = await fetch(it.file);
      state.dataCache[it.id] = await res.json();
    }
    const data = state.dataCache[it.id];
    data.paras.forEach((p,i)=>{
      const hay = (p.pali + ' ' + p.mm).toLowerCase();
      if(hay.includes(kw)){
        const ctx = p.mm.length>120 ? (p.mm.slice(0,120)+'…') : p.mm;
        results.push({id:it.id, code:it.code, title:it.title, idx:i, ctx});
      }
    });
  }
  const box = $('#results'); box.innerHTML=''; $('#reader').style.display='none'; box.style.display='grid';
  if(!results.length){ box.innerHTML = '<div class="result">မတွေ့ပါ…</div>'; return; }
  results.slice(0,100).forEach(r=>{
    const el = document.createElement('div');
    el.className = 'result';
    el.innerHTML = `<div class="row"><span class="tag">${r.code}</span> <strong>${r.title}</strong></div>
      <div class="note">${escapeHtml(r.ctx)}</div>`;
    el.onclick = async ()=>{ await openSutta(r.id); window.scrollTo({top:0}); };
    box.appendChild(el);
  });
}
function escapeHtml(s){ return s.replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

// Deep link
if(location.hash){
  const id = location.hash.slice(1);
  const it = CATALOG.find(x=>x.id===id);
  if(it){ openSutta(id); } else { openSutta('dn1'); }
}else{
  openSutta('dn1');
}
