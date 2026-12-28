// ============================================
// XARAJAT — logikasi
// ============================================

const params = new URLSearchParams(window.location.search);
const kvId = params.get('id');
let xarajatList = [];

window.yop = id => document.getElementById(id).classList.remove('active');

async function malumotYukla() {
  const el = document.getElementById('xarajatList');
  el.innerHTML = '<p class="loading">Yuklanmoqda...</p>';
  try {
    const { data, error } = await supabaseClient
      .from(JADVALLAR.xarajat)
      .select('*')
      .order('sana', { ascending: false })
      .limit(10);
    if (error) throw error;
    xarajatList = data || [];
    render();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<p class="loading" style="color:#f87171">Xatolik: ${err.message}</p>`;
  }
}

function render() {
  const el = document.getElementById('xarajatList');
  if (xarajatList.length === 0) {
    el.innerHTML = '<p class="loading">Xarajat yo\'q.</p>';
    return;
  }
  el.innerHTML = xarajatList.map(x => `
    <div class="x-item">
      <div class="x-info">
        <div class="x-kat">${x.kategoriya}</div>
        ${x.izoh ? `<div class="x-izoh">${x.izoh}</div>` : ''}
        <div class="x-sana">${formatSana(x.sana)}</div>
      </div>
      <div class="x-summa">${pulFmt(x.summa)}</div>
      <button class="x-del" onclick="bekorQilish('${x.id}')">🗑️</button>
    </div>
  `).join('');
}

document.getElementById('btnAdd').addEventListener('click', async () => {
  const kategoriya = document.getElementById('kategoriya').value;
  const summa = parseFloat(document.getElementById('summa').value);
  const izoh = document.getElementById('izoh').value.trim();
  if (!kategoriya) return toast("Kategoriyani tanlang!", 'error');
  if (!summa || summa <= 0) return toast("Miqdorni kiriting!", 'error');

  const btn = document.getElementById('btnAdd');
  btn.disabled = true;
  btn.textContent = "Qo'shilmoqda...";

  const { error } = await supabaseClient.from(JADVALLAR.xarajat)
    .insert({ kategoriya, summa, izoh: izoh || null });

  btn.disabled = false;
  btn.textContent = "➕ Qo'shish";

  if (error) return toast("Xatolik: " + error.message, 'error');
  document.getElementById('kategoriya').value = '';
  document.getElementById('summa').value = '';
  document.getElementById('izoh').value = '';
  toast("Qo'shildi ✓");
  malumotYukla();
});

window.bekorQilish = function(id) {
  document.getElementById('deleteModal').classList.add('active');
  document.getElementById('deleteConfirm').onclick = async () => {
    const { error } = await supabaseClient.from(JADVALLAR.xarajat).delete().eq('id', id);
    if (error) return toast("Xatolik: " + error.message, 'error');
    window.yop('deleteModal');
    toast("Bekor qilindi");
    malumotYukla();
  };
};

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.page === 'xarajat') return;
    window.location.href = `${btn.dataset.page}.html?id=${kvId}`;
  });
});

malumotYukla();