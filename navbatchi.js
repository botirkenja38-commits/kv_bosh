// ============================================
// NAVBATCHI — logikasi (Bajardi/Bajarmadi bilan)
// ============================================

const params = new URLSearchParams(window.location.search);
const kvId = params.get('id');

let ishlarList = [];
let ijarachiList = [];
let navbatchiTarix = [];
let smsShablon = '';

window.yop = id => document.getElementById(id).classList.remove('active');

function kunlarOldin(sanaStr) {
  if (!sanaStr) return { matn: 'Hali ishlamagan', class: 'hech', kun: Infinity };
  const sana = new Date(sanaStr + 'T00:00:00');
  const bugun = bugunDate();
  const farq = Math.floor((bugun - sana) / 86400000);
  if (farq <= 0) return { matn: 'Bugun', class: 'bugun', kun: 0 };
  if (farq === 1) return { matn: '1 kun oldin', class: '', kun: 1 };
  return { matn: `${farq} kun oldin`, class: '', kun: farq };
}

async function malumotYukla() {
  try {
    const [ishRes, ijRes, tarixRes, sozRes] = await Promise.all([
      supabaseClient.from(JADVALLAR.ishlar).select('*').eq('arxivlangan', false).order('yaratilgan'),
      supabaseClient.from(JADVALLAR.ijarachi).select('*').eq('id_kv', kvId),
      supabaseClient.from(JADVALLAR.navbatchi).select('*').order('sana', { ascending: false }),
      supabaseClient.from(JADVALLAR.sozlamalar).select('qiymat').eq('kalit', 'sms_shablon').single()
    ]);

    if (ishRes.error) throw ishRes.error;
    if (ijRes.error) throw ijRes.error;
    if (tarixRes.error) throw tarixRes.error;

    ishlarList = ishRes.data || [];
    ijarachiList = ijRes.data || [];
    navbatchiTarix = tarixRes.data || [];
    smsShablon = (!sozRes.error && sozRes.data?.qiymat)
      || 'Salom {ism}! Bugun siz navbatchisiz. Sizning vazifangiz: {vazifa}. Iltimos, bajaring. Rahmat!';

    renderIshlar();
    renderIjarachilar();
  } catch (err) {
    console.error(err);
    document.getElementById('ishlarList').innerHTML =
      `<p class="loading" style="color:#f87171">Xatolik: ${err.message}</p>`;
    document.getElementById('ijarachilarList').innerHTML = '';
  }
}

function renderIshlar() {
  const el = document.getElementById('ishlarList');
  if (ishlarList.length === 0) {
    el.innerHTML = '<p class="loading">Ish yo\'q. ＋ tugmasini bosing.</p>';
    return;
  }
  el.innerHTML = ishlarList.map(i => `
    <div class="ish-item">
      <span class="ish-nomi">${i.nomi}</span>
      <button class="ish-arch" onclick="arxivOch('${i.id}')" title="Arxivlash">🗄️</button>
    </div>
  `).join('');
}

function renderIjarachilar() {
  const el = document.getElementById('ijarachilarList');
  if (ijarachiList.length === 0) {
    el.innerHTML = '<p class="loading">Ijarachi yo\'q.</p>';
    return;
  }

  // Faqat BAJARILGAN ishlarni hisobga olamiz (bajarildi === true)
  const oxirgiBajarganMap = {};
  navbatchiTarix.forEach(t => {
    if (t.bajarildi !== true) return; // faqat bajargаnlar
    if (!oxirgiBajarganMap[t.ijarachi_id] ||
        new Date(t.sana) > new Date(oxirgiBajarganMap[t.ijarachi_id].sana)) {
      oxirgiBajarganMap[t.ijarachi_id] = t;
    }
  });

  // Oxirgi ish yozuvi (holat belgisi uchun — ⏳/✅/❌)
  const oxirgiYozuvMap = {};
  navbatchiTarix.forEach(t => {
    if (!oxirgiYozuvMap[t.ijarachi_id] ||
        new Date(t.sana) > new Date(oxirgiYozuvMap[t.ijarachi_id].sana)) {
      oxirgiYozuvMap[t.ijarachi_id] = t;
    }
  });

  const sorted = [...ijarachiList].map(ij => {
    const oxirgiBajargan = oxirgiBajarganMap[ij.id] || null;
    const oxirgiYozuv = oxirgiYozuvMap[ij.id] || null;
    const oxirgiSana = oxirgiBajargan ? oxirgiBajargan.sana : null;
    return {
      ij,
      oxirgiBajargan,
      oxirgiYozuv,
      info: kunlarOldin(oxirgiSana)
    };
  }).sort((a, b) => b.info.kun - a.info.kun);

  el.innerHTML = sorted.map(({ ij, oxirgiYozuv, info }) => {
    let holatIcon = '';
    if (oxirgiYozuv) {
      if (oxirgiYozuv.bajarildi === true) holatIcon = ' · ✅';
      else if (oxirgiYozuv.bajarildi === false) holatIcon = ' · ❌';
      else holatIcon = ' · ⏳';
    }

    return `
      <div class="ij-item">
        <div class="ij-top">
          ${ij.profil_rasm
            ? `<img src="${ij.profil_rasm}" class="ij-avatar">`
            : `<div class="ij-avatar">👤</div>`}
          <div class="ij-name-box">
            <h4>${ij.ismi}</h4>
            <div class="sub ${info.class}">Oxirgi bajargan ishi: ${info.matn}${holatIcon}</div>
          </div>
        </div>
        <div class="ij-actions">
          <button class="btn-act btn-belgi" onclick="belgiOch('${ij.id}')">
            <span class="ic">📋</span>Belgilash
          </button>
          <button class="btn-act btn-tarix" onclick="tarixOch('${ij.id}')">
            <span class="ic">📜</span>Avvalgi
          </button>
          <button class="btn-act btn-sms-act" onclick="smsYuborish('${ij.id}')">
            <span class="ic">💬</span>SMS
          </button>
          <button class="btn-act btn-call" onclick="qongiroq('${ij.id}')" ${!ij.nomer ? 'disabled' : ''}>
            <span class="ic">📞</span>Qo'ng'iroq
          </button>
        </div>
      </div>
    `;
  }).join('');
}
// Ish qo'shish
document.getElementById('btnAddIsh').addEventListener('click', () => {
  document.getElementById('ishNomi').value = '';
  document.getElementById('ishModal').classList.add('active');
});

document.getElementById('ishSave').addEventListener('click', async () => {
  const nomi = document.getElementById('ishNomi').value.trim();
  if (!nomi) return toast("Ish nomini kiriting!", 'error');
  const btn = document.getElementById('ishSave');
  btn.disabled = true;
  btn.textContent = "Qo'shilmoqda...";
  const { error } = await supabaseClient.from(JADVALLAR.ishlar).insert({ nomi, arxivlangan: false });
  btn.disabled = false;
  btn.textContent = "Qo'shish";
  if (error) return toast("Xatolik: " + error.message, 'error');
  window.yop('ishModal');
  toast("Qo'shildi ✓");
  malumotYukla();
});

// Arxivlash
window.arxivOch = function(id) {
  const ish = ishlarList.find(i => i.id === id);
  if (!ish) return;
  document.getElementById('arxivNomi').textContent = ish.nomi;
  document.getElementById('arxivModal').classList.add('active');
  document.getElementById('arxivConfirm').onclick = async () => {
    const { error } = await supabaseClient.from(JADVALLAR.ishlar).update({ arxivlangan: true }).eq('id', id);
    if (error) return toast("Xatolik: " + error.message, 'error');
    window.yop('arxivModal');
    toast("Arxivlandi");
    malumotYukla();
  };
};

// Ish belgilash
window.belgiOch = function(ijarachiId) {
  const ij = ijarachiList.find(i => i.id === ijarachiId);
  if (!ij) return;
  if (ishlarList.length === 0) return toast("Avval ish qo'shing!", 'error');

  document.getElementById('belgiTitle').textContent = `📋 ${ij.ismi}`;
  document.getElementById('belgiIjarachiId').value = ijarachiId;

  const sel = document.getElementById('belgiIsh');
  sel.innerHTML = '<option value="">Tanlang...</option>' +
    ishlarList.map(i => `<option value="${i.id}">${i.nomi}</option>`).join('');

  document.getElementById('belgiSana').value = bugunStr();
  document.getElementById('belgiModal').classList.add('active');
};

document.getElementById('belgiSave').addEventListener('click', async () => {
  const ijarachiId = document.getElementById('belgiIjarachiId').value;
  const ishId = document.getElementById('belgiIsh').value;
  const sana = document.getElementById('belgiSana').value;
  if (!ishId) return toast("Ishni tanlang!", 'error');
  if (!sana) return toast("Sanani tanlang!", 'error');

  const ish = ishlarList.find(i => i.id === ishId);
  if (!ish) return;

  const btn = document.getElementById('belgiSave');
  btn.disabled = true;
  btn.textContent = "Belgilanmoqda...";

  const { error } = await supabaseClient.from(JADVALLAR.navbatchi).insert({
    ijarachi_id: ijarachiId,
    ish_id: ishId,
    vazifa: ish.nomi,
    sana
  });

  btn.disabled = false;
  btn.textContent = "Belgilash";

  if (error) return toast("Xatolik: " + error.message, 'error');
  window.yop('belgiModal');
  toast("Belgilandi ✓");
  malumotYukla();
});

// Tarix
window.tarixOch = function(ijarachiId) {
  const ij = ijarachiList.find(i => i.id === ijarachiId);
  if (!ij) return;
  const tarix = navbatchiTarix.filter(t => t.ijarachi_id === ijarachiId).slice(0, 10);
  document.getElementById('tarixTitle').textContent = `📜 ${ij.ismi}`;

  document.getElementById('tarixBody').innerHTML = tarix.length === 0
    ? '<p class="loading">Hali ish belgilanmagan.</p>'
    : tarix.map(t => {
        let holat = '';
        if (t.bajarildi === true) {
          holat = '<span style="color:#4ade80;font-weight:700;text-shadow:0 0 10px rgba(34,197,94,0.5);">✅ Bajardi</span>';
        } else if (t.bajarildi === false) {
          holat = '<span style="color:#f87171;font-weight:700;text-shadow:0 0 10px rgba(239,68,68,0.5);">❌ Bajarmadi</span>';
        } else {
          holat = `<button class="btn btn-primary" style="padding:5px 12px;font-size:12px;min-height:34px;" onclick="bajarishOch('${t.id}')">Baholash</button>`;
        }

        return `
          <div class="tarix-item">
            <div style="flex:1;min-width:0;">
              <div class="tarix-vazifa">${t.vazifa}</div>
              <div class="tarix-sana">${formatSana(t.sana)}</div>
            </div>
            <div style="flex-shrink:0;">${holat}</div>
          </div>
        `;
      }).join('');

  document.getElementById('tarixModal').classList.add('active');
};

// ---------- BAJARDI / BAJARMADI ----------

window.bajarishOch = function(tarixId) {
  const t = navbatchiTarix.find(x => x.id === tarixId);
  if (!t) return;
  const ij = ijarachiList.find(i => i.id === t.ijarachi_id);

  document.getElementById('bajarishTarixId').value = tarixId;
  document.getElementById('bajarishTitle').textContent = '📋 ' + t.vazifa;
  document.getElementById('bajarishInfo').textContent =
    `${ij ? ij.ismi : 'Ijarachi'} — ${formatSana(t.sana)}`;

  document.getElementById('bajarishModal').classList.add('active');

  document.getElementById('btnBajardi').onclick = () => bajarishBelgilash(tarixId, true);
  document.getElementById('btnBajarmadi').onclick = () => bajarishBelgilash(tarixId, false);
};

async function bajarishBelgilash(tarixId, bajarildi) {
  const { error } = await supabaseClient
    .from(JADVALLAR.navbatchi)
    .update({ bajarildi })
    .eq('id', tarixId);

  if (error) return toast("Xatolik: " + error.message, 'error');

  window.yop('bajarishModal');
  toast(bajarildi ? "✅ Bajardi deb belgilandi" : "❌ Bajarmadi deb belgilandi");
  malumotYukla();

  // Agar tarix modal ochiq bo'lsa, uni ham yangilash
  const tarixModal = document.getElementById('tarixModal');
  if (tarixModal.classList.contains('active')) {
    // Qayta ochish
    const hozirgiSarlavha = document.getElementById('tarixTitle').textContent;
    const ij = ijarachiList.find(i => hozirgiSarlavha.includes(i.ismi));
    if (ij) setTimeout(() => tarixOch(ij.id), 100);
  }
}

// SMS
window.smsYuborish = function(ijarachiId) {
  const ij = ijarachiList.find(i => i.id === ijarachiId);
  if (!ij) return;
  const oxirgi = navbatchiTarix.find(t => t.ijarachi_id === ijarachiId);
  const vazifa = oxirgi ? oxirgi.vazifa : 'navbatchilik';
  const matn = smsShablon.replace(/{ism}/g, ij.ismi).replace(/{vazifa}/g, vazifa);

  if (ij.nomer) {
    window.location.href = `sms:${ij.nomer.replace(/\s/g,'')}?body=${encodeURIComponent(matn)}`;
  } else if (ij.telegram) {
    window.open(`https://t.me/${ij.telegram.replace('@','')}?text=${encodeURIComponent(matn)}`, '_blank');
  } else {
    toast("Telefon/Telegram yo'q", 'error');
  }
};

// Qo'ng'iroq
window.qongiroq = function(ijarachiId) {
  const ij = ijarachiList.find(i => i.id === ijarachiId);
  if (!ij || !ij.nomer) return;
  window.location.href = `tel:${ij.nomer.replace(/\s/g,'')}`;
};

// SMS shablon
document.getElementById('btnSmsShablon').addEventListener('click', () => {
  document.getElementById('smsShablon').value = smsShablon;
  document.getElementById('smsModal').classList.add('active');
});

document.getElementById('smsSave').addEventListener('click', async () => {
  const qiymat = document.getElementById('smsShablon').value.trim();
  if (!qiymat) return toast("Matnni kiriting!", 'error');
  const btn = document.getElementById('smsSave');
  btn.disabled = true;
  btn.textContent = "Saqlanmoqda...";
  const { error } = await supabaseClient.from(JADVALLAR.sozlamalar)
    .upsert({ kalit: 'sms_shablon', qiymat, yangilangan: new Date().toISOString() }, { onConflict: 'kalit' });
  btn.disabled = false;
  btn.textContent = "Saqlash";
  if (error) return toast("Xatolik: " + error.message, 'error');
  smsShablon = qiymat;
  window.yop('smsModal');
  toast("Saqlandi ✓");
});

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.page === 'navbatchi') return;
    window.location.href = `${btn.dataset.page}.html?id=${kvId}`;
  });
});

malumotYukla();
