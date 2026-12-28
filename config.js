// ============================================
// CONFIG — Supabase va jadval nomlari
// ============================================

const SUPABASE_URL = 'https://cwkuwuztwxnbeiozlowl.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VLxmUMs0eQm1mXWb_mFIkw_E57fDF2w';



const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const JADVALLAR = {
  kv: 'birinchi_sayt_kv',
  ijarachi: 'birinchi_sayt_ijarachi',
  tolov: 'birinchi_sayt_tolov_tarixi',
  xarajat: 'birinchi_sayt_xarajat',
  ishlar: 'birinchi_sayt_ishlar',
  navbatchi: 'birinchi_sayt_navbatchi_tarix',
  sozlamalar: 'birinchi_sayt_sozlamalar'
};

const STORAGE_BUCKET = 'rasm';
const OYLAR = ["Yanvar","Fevral","Mart","Aprel","May","Iyun","Iyul","Avgust","Sentabr","Oktyabr","Noyabr","Dekabr"];

// ---------- UMUMIY YORDAMCHILAR ----------

function pulFmt(n) {
  return Math.round(Number(n) || 0).toLocaleString('uz-UZ') + " so'm";
}

function formatSana(s) {
  if (!s) return '—';
  const d = new Date(s);
  return `${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`;
}

function bugunStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function bugunDate() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// Kelgan kundan bugungacha o'tgan to'liq oylar soni
function kechganOylar(kelganStr, bugun) {
  const kelgan = new Date(kelganStr);
  kelgan.setHours(0, 0, 0, 0);
  if (bugun < kelgan) return 0;
  let yil = bugun.getFullYear() - kelgan.getFullYear();
  let oy = bugun.getMonth() - kelgan.getMonth();
  let kun = bugun.getDate() - kelgan.getDate();
  let jami = yil * 12 + oy;
  if (kun >= 0) jami += 1;
  return jami > 0 ? jami : 0;
}

// Ijarachi holati: rang (qizil/sariq/yashil) + qarz
function holatHisobla(ij, tolanganSumma, bugun) {
  const oylar = kechganOylar(ij.kelgan_kun, bugun);
  const kerak = oylar * Number(ij.oylik_tolov);
  const qarz = kerak - Number(tolanganSumma);
  let rang = 'yashil';
  if (qarz > 0.5) {
    rang = 'qizil';
  } else {
    const kelganKun = new Date(ij.kelgan_kun).getDate();
    const tolovSanasi = new Date(bugun.getFullYear(), bugun.getMonth(), kelganKun);
    if (bugun <= tolovSanasi) {
      const farq = Math.ceil((tolovSanasi - bugun) / 86400000);
      if (farq <= 5) rang = 'sariq';
    }
  }
  return { rang, qarz };
}

// To'lovlar tarixini oylar bilan aniqlash
function tolovTarixiOylarBilan(ij, tolovlar) {
  const sorted = [...tolovlar].sort((a, b) => new Date(a.sana) - new Date(b.sana));
  const kelgan = new Date(ij.kelgan_kun);
  let yil = kelgan.getFullYear();
  let oy = kelgan.getMonth();
  const oylik = Number(ij.oylik_tolov);
  let joriyQoldiq = oylik;
  const natija = [];

  for (const t of sorted) {
    let summa = Number(t.summa);
    const oylar = [];
    let xavfsizlik = 0;
    while (summa > 0.5 && xavfsizlik < 600) {
      xavfsizlik++;
      if (joriyQoldiq <= 0.5) {
        oy++;
        if (oy > 11) { oy = 0; yil++; }
        joriyQoldiq = oylik;
      }
      const olin = Math.min(summa, joriyQoldiq);
      oylar.push({ yil, oy, summa: olin });
      summa -= olin;
      joriyQoldiq -= olin;
    }
    natija.push({ ...t, oylar });
  }
  return natija;
}

// Toast xabarnoma
function toast(xabar, tur = 'info') {
  const old = document.getElementById('globalToast');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'globalToast';
  el.textContent = xabar;
  el.style.cssText = `
    position: fixed; bottom: 90px; left: 50%; transform: translateX(-50%);
    background: ${tur === 'error' ? 'linear-gradient(135deg,#ef4444,#dc2626)' : 'linear-gradient(135deg,#3b82f6,#2563eb)'};
    color: #fff; padding: 12px 22px; border-radius: 30px;
    font-size: 14px; font-weight: 600; z-index: 9999;
    box-shadow: 0 0 24px rgba(${tur === 'error' ? '239,68,68' : '59,130,246'},0.6);
    max-width: 90%; text-align: center; animation: toastIn 0.25s ease;
  `;
  document.body.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.3s';
    setTimeout(() => el.remove(), 300);
  }, 2500);
}

// Service Worker ro'yxatdan o'tkazish
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}