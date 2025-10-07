// ShweTipiṭaka — Burmese-only version (Pāli/မြန်မာ toggle)
const $ = s=>document.querySelector(s); const $$ = s=>Array.from(document.querySelectorAll(s));
$('#year').textContent = new Date().getFullYear();

const state = {
  theme: localStorage.getItem('theme') || 'dark',
  mode:  localStorage.getItem('mode')  || 'both', // 'pali' | 'mm' | 'both'
  pitaka: 'sutta',
  active: null,
  cache: {},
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
  localStorage.setItem('theme', state.theme); applyTheme();
});
$('#langMode').value = state.mode;
$('#langMode').addEventListener('change', e=>{
  state.mode = e.target.value; localStorage.setItem('mode', state.mode); renderCurrent();
});

// PWA install
window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); state.installEvt=e; $('#btnInstall').style.display='inline-block';});
$('#btnInstall').addEventListener('click', async ()=>{ if(!state.installEvt) return; state.installEvt.prompt(); await state.installEvt.userChoice; $('#btnInstall').style.display='none';});

// Catalog (demo)
const CATALOG = [
  { id:'dn1', pitaka:'sutta', code:'DN 1', title:'ဘရဟ္မာဇာလသုတ်', file:'sutta/dn1.json', meta:'ဒီးဃနိကာယ' },
  { id:'mn1', pitaka:'sutta', code:'MN 1', title:'မူးလပရိယာယသုတ်', file:'sutta/mn1.json', meta:'မဇ္ဈိမနိကာယ' },
  { id:'pārājika', pitaka:'vinaya', code:'Vin I', title:'ပါရာဇိကာ', file:'vinaya/parajika.json', meta:'နည်းဝင်ပိဋက' },
  { id:'dhammasaṅgaṇī', pitaka:'abhi', code:'Dhs', title:'ဓမ္မသင်္ဂဏီ', file:'abhi/dhammasangani.json', meta:'အဘိဓမ္မပိဋက' }
];

// Sidebar
function renderPitakas(){
  const list = $('#pitakaList'); list.innerHTML='';
  const names = [{k:'vinaya',t:'နည်းဝင်'},{k:'sutta',t:'သုတ်'},{k:'abhi',t:'အဘိဓမ္မ'}];
  names.forEach(n=>{
    const el = document.createElement('div'); el.className='chip'+(n.k===state.pitaka?' active':'');
    el.textContent = n.t; el.onclick=()=>{ state.pitaka=n.k; renderTextList(); };
    list.appendChild(el);
  });
}
function renderTextList(){
  const list = $('#textList'); list.innerHTML='';
  CATALOG.filter(x=>x.pitaka===state.pitaka).forEach(x=>{
    const el = document.createElement('div'); el.className='sutta-item';
    el.innerHTML = `<span class="tag">${x.code}</span><div><div><strong>${x.title}</strong></div><div class="muted">${x.meta}</div></div>`;
    el.onclick = ()=> openText(x.id);
    list.appendChild(el);
  });
}
renderPitakas(); renderTextList();

// Dict (optional tooltip on Pāli)
async function loadDict(){ if(state.dict) return state.dict; const r=await fetch('dict/pali-my.json'); state.dict=await r.json(); return state.dict; }

// Open & render
async function openText(id){
  const it = CATALOG.find(x=>x.id===id); if(!it) return;
  state.active = it;
  if(!state.cache[id]){
    const res = await fetch(it.file); state.cache[id] = await res.json();
  }
  $('#results').style.display='none'; $('#reader').style.display='block';
  history.replaceState({},'',`#${id}`);
  renderCurrent();
}
function renderCurrent(){
  const it = state.active; if(!it) return;
  const data = state.cache[it.id];
  $('#textId').textContent = it.code;
  $('#textTitle').textContent = it.title;
  $('#textMeta').textContent = it.meta;
  const body = $('#textBody'); body.innerHTML='';

  data.paras.forEach(p=>{
    const card = document.createElement('div'); card.className='card';
    if(state.mode!=='mm'){ // show Pāli
      const pali = document.createElement('div'); pali.className='pali';
      pali.innerHTML = hi(p.pali);
      card.appendChild(pali);
    }
    if(state.mode!=='pali'){ // show Myanmar
      const mm = document.createElement('div'); mm.className='mm'; mm.textContent = p.mm;
      card.appendChild(mm);
    }
    body.appendChild(card);
  });
  tooltips();
}

// highlight words for tooltip
function hi(txt){
  return txt.split(/(\s+)/).map(tok=>{
    if(/\s+/.test(tok)) return tok;
    const key = tok.toLowerCase().replace(/[^a-zāīūṅñṭḍṇṃ]/g,'');
    if(!key) return tok;
    return `<span class="wd" data-key="${key}">${tok}</span>`;
  }).join('');
}
function tooltips(){
  $$('#textBody .pali .wd').forEach(el=>{
    el.addEventListener('mouseenter', async ()=>{
      const d = await loadDict(); const val = d[el.dataset.key]; if(!val) return;
      const tip = document.createElement('div'); tip.className='tooltip'; tip.textContent=val; document.body.appendChild(tip);
      const r = el.getBoundingClientRect(); tip.style.left=(r.left+r.width/2)+'px'; tip.style.top=(r.top+scrollY-8)+'px'; el._tip=tip;
    });
    el.addEventListener('mouseleave', ()=>{ if(el._tip){el._tip.remove(); el._tip=null;} });
  });
}

// Search (simple demo)
$('#btnSearch').addEventListener('click', doSearch);
$('#q').addEventListener('keydown', e=>{ if(e.key==='Enter') doSearch(); });
async function doSearch(){
  const kw = $('#q').value.trim().toLowerCase();
  if(!kw){ $('#results').style.display='none'; $('#reader').style.display='block'; return; }
  const resu=[];
  for(const it of CATALOG){
    if(!state.cache[it.id]){ const r=await fetch(it.file); state.cache[it.id]=await r.json(); }
    state.cache[it.id].paras.forEach((p,i)=>{
      const hay = (p.pali+' '+p.mm).toLowerCase();
      if(hay.includes(kw)){
        resu.push({id:it.id, code:it.code, title:it.title, idx:i, ctx:(p.mm.length>120?p.mm.slice(0,120)+'…':p.mm)});
      }
    });
  }
  const box = $('#results'); box.innerHTML=''; $('#reader').style.display='none'; box.style.display='grid';
  if(!resu.length){ box.innerHTML='<div class="result">မတွေ့ပါ…</div>'; return; }
  resu.slice(0,100).forEach(r=>{
    const el=document.createElement('div'); el.className='result';
    el.innerHTML = `<div class="row"><span class="tag">${r.code}</span> <strong>${r.title}</strong></div><div class="note">${esc(r.ctx)}</div>`;
    el.onclick = ()=> openText(r.id);
    box.appendChild(el);
  });
}
function esc(s){ return s.replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

// Deep link
if(location.hash){ const id=location.hash.slice(1); const it=CATALOG.find(x=>x.id===id); openText(it?it.id:'dn1'); } else { openText('dn1'); }
