// ============================================
// INDEX — Bosh sahifa logikasi
// ============================================

let kvList = [];
let barchaIjarachi = [];
let barchaTolovlar = [];

window.yop = function(id) {
  document.getElementById(id).classList.remove('active');
};

// ---------- MA'LUMOT YUKLASH ----------

async function malumotYukla() {
  const el = document.getElementById('kvList');
  el.innerHTML = '<p class="loading">Yuklanmoqda...</p>';

  try {
    const [kvRes, ijRes, tolovRes] = await Promise.all([
      supabaseClient.from(JADVALLAR.kv).select('*').order('nomi'),
      supabaseClient.from(JADVALLAR.ijarachi).select('*'),
      supabaseClient.from(JADVALLAR.tolov).select('ijarachi_id, summa')
    ]);

    if (kvRes.error) throw kvRes.error;
    if (ijRes.error) throw ijRes.error;
    if (tolovRes.error) throw tolovRes.error;

    kvList = kvRes.data || [];
    barchaIjarachi = ijRes.data || [];
    barchaTolovlar = tolovRes.data || [];

    renderStatistika();
    renderKvList();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<p class="loading" style="color:#f87171">Xatolik: ${err.message}</p>`;
  }
}

// ---------- STATISTIKA ----------

function tolovMapYarat() {
  const map = {};
  barchaTolovlar.forEach(t => {
    if (!map[t.ijarachi_id]) map[t.ijarachi_id] = 0;
    map[t.ijarachi_id] += Number(t.summa);
  });
  return map;
}

function renderStatistika() {
  const bugun = bugunDate();
  const map = tolovMapYarat();
  let yaqin = 0, qarzdor = 0;

  barchaIjarachi.forEach(ij => {
    const { rang } = holatHisobla(ij, map[ij.id] || 0, bugun);
    if (rang === 'sariq') yaqin++;
    if (rang === 'qizil') qarzdor++;
  });

  document.getElementById('jamiIjarachi').textContent = barchaIjarachi.length;
  document.getElementById('yaqinSoni').textContent = yaqin;
  document.getElementById('qarzdorSoni').textContent = qarzdor;
}

// ---------- KV RO'YXATI ----------

function renderKvList() {
  const el = document.getElementById('kvList');
  if (kvList.length === 0) {
    el.innerHTML = '<p class="loading">KV yo\'q. "＋ KV" tugmasini bosing.</p>';
    return;
  }

  const bugun = bugunDate();
  const map = tolovMapYarat();
  const tartib = { qora: 1, qizil: 2, sariq: 3, yashil: 4 };

  el.innerHTML = kvList.map(kv => {
    const shuKvIj = barchaIjarachi.filter(ij => ij.id_kv === kv.id);
    let kvRang = 'yashil';
    shuKvIj.forEach(ij => {
      const { rang } = holatHisobla(ij, map[ij.id] || 0, bugun);
      if (tartib[rang] < tartib[kvRang]) kvRang = rang;
    });
    const boshJoy = Math.max(0, Number(kv.sigimi) - shuKvIj.length);

    return `
      <div class="kv-card ${kvRang}" onclick="window.location.href='ijarachi.html?id=${kv.id}'">
        <div class="kv-info">
          <h3>${kv.nomi}</h3>
          <div class="kv-sub">${shuKvIj.length}/${kv.sigimi} ijarachi · ${boshJoy} bo'sh joy</div>
        </div>
        <div class="kv-actions" onclick="event.stopPropagation()">
          <button onclick="tahrirlaKv('${kv.id}')">✏️</button>
          <button class="btn-delete" onclick="ochirishKv('${kv.id}')">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

// ---------- KV QO'SHISH / TAHRIRLASH ----------

document.getElementById('btnAddKv').addEventListener('click', () => {
  document.getElementById('kvModalTitle').textContent = "KV qo'shish";
  document.getElementById('kvId').value = '';
  document.getElementById('kvNomi').value = '';
  document.getElementById('kvSigimi').value = '';
  document.getElementById('kvModal').classList.add('active');
});

window.tahrirlaKv = function(id) {
  const kv = kvList.find(k => k.id === id);
  if (!kv) return;
  document.getElementById('kvModalTitle').textContent = "KV tahrirlash";
  document.getElementById('kvId').value = kv.id;
  document.getElementById('kvNomi').value = kv.nomi;
  document.getElementById('kvSigimi').value = kv.sigimi;
  document.getElementById('kvModal').classList.add('active');
};

document.getElementById('kvSave').addEventListener('click', async () => {
  const id = document.getElementById('kvId').value;
  const nomi = document.getElementById('kvNomi').value.trim();
  const sigimi = parseInt(document.getElementById('kvSigimi').value);
  if (!nomi) return toast("Nomini kiriting!", 'error');
  if (!sigimi || sigimi < 1) return toast("Sig'imni kiriting!", 'error');

  const btn = document.getElementById('kvSave');
  btn.disabled = true;
  btn.textContent = "Saqlanmoqda...";

  const data = { nomi, sigimi };
  const res = id
    ? await supabaseClient.from(JADVALLAR.kv).update(data).eq('id', id)
    : await supabaseClient.from(JADVALLAR.kv).insert(data);

  btn.disabled = false;
  btn.textContent = "Saqlash";

  if (res.error) return toast("Xatolik: " + res.error.message, 'error');
  window.yop('kvModal');
  toast("Saqlandi ✓");
  malumotYukla();
});

window.ochirishKv = function(id) {
  const kv = kvList.find(k => k.id === id);
  if (!kv) return;
  document.getElementById('deleteKvNomi').textContent = kv.nomi;
  document.getElementById('deleteModal').classList.add('active');
  document.getElementById('deleteConfirm').onclick = async () => {
    const { error } = await supabaseClient.from(JADVALLAR.kv).delete().eq('id', id);
    if (error) return toast("O'chirilmadi: " + error.message, 'error');
    window.yop('deleteModal');
    toast("O'chirildi");
    malumotYukla();
  };
};

// ---------- STATISTIKA BOSILGANDA ----------

document.getElementById('statYaqin').addEventListener('click', () => {
  const bugun = bugunDate();
  const map = tolovMapYarat();
  const royxat = barchaIjarachi.filter(ij => holatHisobla(ij, map[ij.id] || 0, bugun).rang === 'sariq');

  document.getElementById('listModalTitle').textContent = "⏰ To'lovi yaqin";
  document.getElementById('listModalBody').innerHTML = royxat.length === 0
    ? '<p class="loading">Yo\'q</p>'
    : royxat.map(ij => {
        const kv = kvList.find(k => k.id === ij.id_kv);
        const kelganKun = new Date(ij.kelgan_kun).getDate();
        const tolovSanasi = new Date(bugun.getFullYear(), bugun.getMonth(), kelganKun);
        const farq = Math.ceil((tolovSanasi - bugun) / 86400000);
        return `
          <div class="list-item">
            <div class="list-item-info">
              <h4>${ij.ismi}</h4>
              <p>${kv ? kv.nomi : '—'} · ${farq} kundan keyin</p>
            </div>
            <span class="list-item-badge badge-sariq">${farq} kun</span>
          </div>
        `;
      }).join('');
  document.getElementById('listModal').classList.add('active');
});

document.getElementById('statQarzdor').addEventListener('click', () => {
  const bugun = bugunDate();
  const map = tolovMapYarat();
  const royxat = barchaIjarachi.filter(ij => holatHisobla(ij, map[ij.id] || 0, bugun).rang === 'qizil');

  document.getElementById('listModalTitle').textContent = "🔴 Qarzdorlar";
  document.getElementById('listModalBody').innerHTML = royxat.length === 0
    ? '<p class="loading">Yo\'q</p>'
    : royxat.map(ij => {
        const kv = kvList.find(k => k.id === ij.id_kv);
        const { qarz } = holatHisobla(ij, map[ij.id] || 0, bugun);
        return `
          <div class="list-item">
            <div class="list-item-info">
              <h4>${ij.ismi}</h4>
              <p>${kv ? kv.nomi : '—'}</p>
            </div>
            <span class="list-item-badge badge-qizil">${pulFmt(qarz)}</span>
          </div>
        `;
      }).join('');
  document.getElementById('listModal').classList.add('active');
});

malumotYukla();