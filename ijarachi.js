// ============================================
// IJARACHI — Ijarachilar sahifasi
// ============================================

const params = new URLSearchParams(window.location.search);
const kvId = params.get('id');

let ijarachiList = [];
let tolovList = [];
let currentKv = null;
let currentDetailId = null;
let xonaFilter = '';

window.yop = function(id) {
  document.getElementById(id).classList.remove('active');
};

// ---------- MA'LUMOT YUKLASH ----------

async function malumotYukla() {
  const container = document.getElementById('listContainer');
  if (!kvId) {
    container.innerHTML = '<p class="loading" style="color:#f87171">KV ID topilmadi. Orqaga qayting.</p>';
    return;
  }
  container.innerHTML = '<p class="loading">Yuklanmoqda...</p>';

  try {
    const { data: kvData, error: kvErr } = await supabaseClient
      .from(JADVALLAR.kv).select('*').eq('id', kvId).single();
    if (kvErr) throw kvErr;
    currentKv = kvData;
    document.getElementById('kvTitle').textContent = kvData.nomi;

    const { data: ijData, error: ijErr } = await supabaseClient
      .from(JADVALLAR.ijarachi).select('*').eq('id_kv', kvId);
    if (ijErr) throw ijErr;
    ijarachiList = ijData || [];

    if (ijarachiList.length > 0) {
      const { data: tolovData, error: tolovErr } = await supabaseClient
        .from(JADVALLAR.tolov).select('*').in('ijarachi_id', ijarachiList.map(i => i.id));
      if (tolovErr) throw tolovErr;
      tolovList = tolovData || [];
    } else {
      tolovList = [];
    }

    toldirXonaFilter();
    renderKartalar();
  } catch (err) {
    console.error(err);
    container.innerHTML = `<p class="loading" style="color:#f87171">Xatolik: ${err.message}</p>`;
  }
}

function toldirXonaFilter() {
  const sel = document.getElementById('xonaFilter');
  const xonalar = [...new Set(ijarachiList.map(i => i.hona).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">Barchasi</option>' +
    xonalar.map(x => `<option value="${x}">${x}</option>`).join('');
  sel.value = xonaFilter;
}

document.getElementById('xonaFilter').addEventListener('change', e => {
  xonaFilter = e.target.value;
  renderKartalar();
});

// ---------- KARTALAR ----------

function renderKartalar() {
  const container = document.getElementById('listContainer');
  let filtered = ijarachiList;
  if (xonaFilter) filtered = filtered.filter(i => i.hona === xonaFilter);

  if (filtered.length === 0) {
    container.innerHTML = '<p class="loading">Ijarachi yo\'q. "＋ Ijarachi" bosing.</p>';
    return;
  }

  const bugun = bugunDate();
  const tolovMap = {};
  tolovList.forEach(t => {
    if (!tolovMap[t.ijarachi_id]) tolovMap[t.ijarachi_id] = 0;
    tolovMap[t.ijarachi_id] += Number(t.summa);
  });

  const tartib = { qizil: 1, sariq: 2, yashil: 3 };
  const withRang = filtered.map(ij => {
    const tolangan = tolovMap[ij.id] || 0;
    const { rang, qarz } = holatHisobla(ij, tolangan, bugun);
    return { ij, rang, qarz };
  }).sort((a, b) => tartib[a.rang] - tartib[b.rang]);

  let html = '';
  let joriyGuruh = '';
  for (const item of withRang) {
    const { ij, rang, qarz } = item;
    if (joriyGuruh !== rang) {
      joriyGuruh = rang;
      const nomlar = {
        qizil: '🔴 Qarzdor',
        sariq: '🟡 To\'lov vaqti yaqin',
        yashil: '🟢 Hammasi joyida'
      };
      html += `<div class="group-title ${rang}">${nomlar[rang]}</div>`;
    }
    html += `
      <div class="ij-card ${rang}" onclick="showDetail('${ij.id}')">
        <div class="ij-row">
          ${ij.profil_rasm
            ? `<img src="${ij.profil_rasm}" class="ij-avatar">`
            : `<div class="ij-avatar">👤</div>`}
          <div class="ij-info">
            <h3>${ij.ismi}</h3>
            <div class="sub">🚪 ${ij.hona} · Kelgan: ${formatSana(ij.kelgan_kun)}</div>
            ${qarz > 0.5 ? `<div class="qarz">Qarz: ${pulFmt(qarz)}</div>` : ''}
          </div>
        </div>
        <div class="quick-actions" onclick="event.stopPropagation()">
          ${ij.nomer
            ? `<button class="btn-quick btn-call" onclick="window.location.href='tel:${ij.nomer.replace(/\s/g,'')}'">📞 Qo'ng'iroq</button>`
            : ''}
          ${ij.telegram
            ? `<button class="btn-quick btn-tg" onclick="window.open('https://t.me/${ij.telegram.replace('@','')}','_blank')">✈️ Telegram</button>`
            : ''}
          <button class="btn-quick btn-pay" onclick="tolovOch('${ij.id}')">💰 To'lov</button>
        </div>
      </div>
    `;
  }
  container.innerHTML = html;
}

// ---------- KARTA MODAL ----------

async function showDetail(id) {
  const ij = ijarachiList.find(i => i.id === id);
  if (!ij) return;
  currentDetailId = id;

  const bugun = bugunDate();
  const shuTolovlar = tolovList.filter(t => t.ijarachi_id === id);
  const tolangan = shuTolovlar.reduce((s, t) => s + Number(t.summa), 0);
  const { qarz, rang } = holatHisobla(ij, tolangan, bugun);

  const tarix = tolovTarixiOylarBilan(ij, shuTolovlar);
  const oxirgi = [...tarix].reverse();

  let tarixHtml = '';
  if (oxirgi.length === 0) {
    tarixHtml = '<p style="color:#64748b;font-size:13px;padding:8px 0;">To\'lovlar yo\'q.</p>';
  } else {
    tarixHtml = oxirgi.map(t => {
      const oylarStr = t.oylar.map(o => `${OYLAR[o.oy]} ${o.yil}`).join(', ');
      return `
        <div class="tolov-item">
          <div>
            <div class="tolov-sana">${formatSana(t.sana)}</div>
            ${t.izoh ? `<div style="font-size:11px;color:#64748b;">${t.izoh}</div>` : ''}
          </div>
          <div style="text-align:right;">
            <div class="tolov-summa">${pulFmt(t.summa)}</div>
            <div class="tolov-oy">${oylarStr}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  document.getElementById('dTitle').textContent = ij.ismi;
  document.getElementById('dBody').innerHTML = `
    <div style="display:flex;gap:14px;margin-bottom:16px;">
      ${ij.profil_rasm
        ? `<img src="${ij.profil_rasm}" style="width:80px;height:80px;border-radius:50%;object-fit:cover;border:2px solid rgba(59,130,246,0.4);">`
        : `<div style="width:80px;height:80px;border-radius:50%;background:rgba(59,130,246,0.15);border:2px solid rgba(59,130,246,0.4);display:flex;justify-content:center;align-items:center;font-size:32px;">👤</div>`}
      <div style="flex:1;min-width:0;">
        <p style="font-size:13px;margin-bottom:4px;"><b>Xona:</b> ${ij.hona}</p>
        <p style="font-size:13px;margin-bottom:4px;"><b>Kelgan:</b> ${formatSana(ij.kelgan_kun)}</p>
        <p style="font-size:13px;margin-bottom:4px;"><b>Oylik:</b> ${pulFmt(ij.oylik_tolov)}</p>
        <p style="font-size:13px;margin-bottom:4px;"><b>Qarz:</b>
          <span style="color:${qarz > 0.5 ? '#f87171' : '#4ade80'};font-weight:700;">
            ${qarz > 0.5 ? pulFmt(qarz) : 'Yo\'q'}
          </span>
        </p>
      </div>
    </div>
    <p style="font-size:13px;margin-bottom:4px;">📞 ${ij.nomer || 'Yo\'q'}</p>
    <p style="font-size:13px;margin-bottom:14px;">✈️ ${ij.telegram || 'Yo\'q'}</p>
    <h4 style="font-size:14px;margin-bottom:8px;border-bottom:2px solid rgba(59,130,246,0.4);padding-bottom:6px;color:#60a5fa;">
      To'lov tarixi
    </h4>
    ${tarixHtml}
  `;
  document.getElementById('detailModal').classList.add('active');
}

document.getElementById('dBtnDoc').onclick = () => xujjatlar(currentDetailId);
document.getElementById('dBtnEdit').onclick = () => { window.yop('detailModal'); tahrirla(currentDetailId); };
document.getElementById('dBtnDelete').onclick = () => { window.yop('detailModal'); ochirishIjarachi(currentDetailId); };

// ---------- TO'LOV ----------

function tolovOch(id) {
  const ij = ijarachiList.find(i => i.id === id);
  if (!ij) return;
  window.yop('detailModal');

  const bugun = bugunDate();
  const shuTolovlar = tolovList.filter(t => t.ijarachi_id === id);
  const tolangan = shuTolovlar.reduce((s, t) => s + Number(t.summa), 0);
  const { qarz } = holatHisobla(ij, tolangan, bugun);

  document.getElementById('payId').value = id;
  document.getElementById('payName').textContent = ij.ismi;
  document.getElementById('payInfo').textContent = qarz > 0.5
    ? `Joriy qarz: ${pulFmt(qarz)}`
    : `Qarz yo'q · Oylik: ${pulFmt(ij.oylik_tolov)}`;
  document.getElementById('paySumma').value = qarz > 0.5
    ? Math.min(Math.round(qarz), Number(ij.oylik_tolov))
    : ij.oylik_tolov;
  document.getElementById('payIzoh').value = '';

  document.getElementById('payModal').classList.add('active');
}

document.getElementById('paySave').onclick = async () => {
  const id = document.getElementById('payId').value;
  const summa = parseFloat(document.getElementById('paySumma').value);
  const izoh = document.getElementById('payIzoh').value.trim();
  if (!summa || summa <= 0) return toast("Summani kiriting!", 'error');

  const btn = document.getElementById('paySave');
  btn.disabled = true;
  btn.textContent = "To'lanmoqda...";

  const { error } = await supabaseClient.from(JADVALLAR.tolov)
    .insert({ ijarachi_id: id, summa, izoh: izoh || null });

  btn.disabled = false;
  btn.textContent = "To'lash";

  if (error) return toast("Xatolik: " + error.message, 'error');
  window.yop('payModal');
  toast("To'lov qabul qilindi ✓");
  malumotYukla();
};

// ---------- QO'SHISH / TAHRIRLASH ----------

document.getElementById('btnAdd').addEventListener('click', () => {
  if (currentKv && ijarachiList.length >= Number(currentKv.sigimi)) {
    return toast("Sig'im to'lgan!", 'error');
  }
  document.getElementById('formTitle').textContent = "Ijarachi qo'shish";
  ['fId','fIsmi','fNomer','fTelegram','fOylik','fKelgan','fHona'].forEach(id => {
    document.getElementById(id).value = '';
  });
  ['fProfil','fPasOld','fPasOrqa'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('formModal').classList.add('active');
});

function tahrirla(id) {
  const ij = ijarachiList.find(i => i.id === id);
  if (!ij) return;
  document.getElementById('formTitle').textContent = "Ijarachi tahrirlash";
  document.getElementById('fId').value = ij.id;
  document.getElementById('fIsmi').value = ij.ismi;
  document.getElementById('fNomer').value = ij.nomer || '';
  document.getElementById('fTelegram').value = ij.telegram || '';
  document.getElementById('fOylik').value = ij.oylik_tolov;
  document.getElementById('fKelgan').value = ij.kelgan_kun;
  document.getElementById('fHona').value = ij.hona;
  ['fProfil','fPasOld','fPasOrqa'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('formModal').classList.add('active');
}

async function rasmYukla(file, ijarachiId, turi) {
  if (!file) return null;
  const ext = file.name.split('.').pop();
  const nom = `${ijarachiId}_${turi}_${Date.now()}.${ext}`;
  const { error } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .upload(nom, file, { cacheControl: '3600', upsert: true });
  if (error) {
    console.error("Rasm:", error);
    return null;
  }
  return supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(nom).data.publicUrl;
}

document.getElementById('formSave').addEventListener('click', async () => {
  const id = document.getElementById('fId').value;
  const ismi = document.getElementById('fIsmi').value.trim();
  const oylik = parseFloat(document.getElementById('fOylik').value);
  const kelgan = document.getElementById('fKelgan').value;
  const hona = document.getElementById('fHona').value.trim();

  if (!ismi) return toast("Ismni kiriting!", 'error');
  if (!oylik || oylik <= 0) return toast("Oylik to'lovni kiriting!", 'error');
  if (!kelgan) return toast("Kelgan kunini tanlang!", 'error');
  if (!hona) return toast("Xonani kiriting!", 'error');

  const btn = document.getElementById('formSave');
  btn.disabled = true;
  btn.textContent = "Saqlanmoqda...";

  const data = {
    id_kv: kvId,
    ismi,
    nomer: document.getElementById('fNomer').value.trim() || null,
    telegram: document.getElementById('fTelegram').value.trim() || null,
    oylik_tolov: oylik,
    kelgan_kun: kelgan,
    hona
  };

  let yangiId = id;
  let error;

  if (id) {
    const res = await supabaseClient.from(JADVALLAR.ijarachi).update(data).eq('id', id);
    error = res.error;
  } else {
    const res = await supabaseClient.from(JADVALLAR.ijarachi).insert(data).select().single();
    error = res.error;
    if (!error && res.data) yangiId = res.data.id;
  }

  if (error) {
    console.error(error);
    btn.disabled = false;
    btn.textContent = "Saqlash";
    return toast("Xatolik: " + error.message, 'error');
  }

  const profilFile = document.getElementById('fProfil').files[0];
  const pasOldFile = document.getElementById('fPasOld').files[0];
  const pasOrqaFile = document.getElementById('fPasOrqa').files[0];

  const yangilanish = {};
  if (profilFile) {
    const url = await rasmYukla(profilFile, yangiId, 'profil');
    if (url) yangilanish.profil_rasm = url;
  }
  if (pasOldFile) {
    const url = await rasmYukla(pasOldFile, yangiId, 'pasport_old');
    if (url) yangilanish.pasport_old = url;
  }
  if (pasOrqaFile) {
    const url = await rasmYukla(pasOrqaFile, yangiId, 'pasport_orqa');
    if (url) yangilanish.pasport_orqa = url;
  }
  if (Object.keys(yangilanish).length > 0) {
    await supabaseClient.from(JADVALLAR.ijarachi).update(yangilanish).eq('id', yangiId);
  }

  btn.disabled = false;
  btn.textContent = "Saqlash";
  window.yop('formModal');
  toast("Saqlandi ✓");
  malumotYukla();
});

// ---------- O'CHIRISH ----------

function ochirishIjarachi(id) {
  document.getElementById('deleteIjarachiNomi').textContent =
    ijarachiList.find(i => i.id === id)?.ismi || 'Ijarachi';
  document.getElementById('deleteModal').classList.add('active');
  document.getElementById('deleteConfirm').onclick = async () => {
    const { error } = await supabaseClient.from(JADVALLAR.ijarachi).delete().eq('id', id);
    if (error) return toast("O'chirilmadi: " + error.message, 'error');
    window.yop('deleteModal');
    toast("O'chirildi");
    malumotYukla();
  };
}

// ---------- XUJJATLAR ----------

function xujjatlar(id) {
  const ij = ijarachiList.find(i => i.id === id);
  if (!ij) return;
  window.yop('detailModal');
  document.getElementById('docBody').innerHTML = `
    <div class="doc-item">
      <h4>Pasport oldi</h4>
      ${ij.pasport_old
        ? `<img src="${ij.pasport_old}"><a href="${ij.pasport_old}" target="_blank">📥 Yuklab olish</a>`
        : '<p style="color:#64748b">Yuklanmagan</p>'}
    </div>
    <div class="doc-item">
      <h4>Pasport orqasi</h4>
      ${ij.pasport_orqa
        ? `<img src="${ij.pasport_orqa}"><a href="${ij.pasport_orqa}" target="_blank">📥 Yuklab olish</a>`
        : '<p style="color:#64748b">Yuklanmagan</p>'}
    </div>
  `;
  document.getElementById('docModal').classList.add('active');
}

// ---------- NAVIGATSIYA ----------

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.page === 'ijarachi') return;
    window.location.href = `${btn.dataset.page}.html?id=${kvId}`;
  });
});

malumotYukla();