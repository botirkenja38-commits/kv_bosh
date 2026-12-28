// ============================================
// HISOBOT — logikasi
// ============================================

const params = new URLSearchParams(window.location.search);
const kvId = params.get('id');

let barchaTolovlar = [];
let barchaXarajatlar = [];
let barchaIjarachilar = [];

// Oylar select ini to'ldirish
document.getElementById('tanOy').innerHTML = OYLAR.map((o, i) => `<option value="${i}">${o}</option>`).join('');
document.getElementById('tanOy').value = new Date().getMonth();
document.getElementById('tanYil').value = new Date().getFullYear();

function oyKaliti(sanaStr) {
  const d = new Date(sanaStr);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

function davrChegaralari() {
  const tur = document.getElementById('davrTur').value;
  const yil = parseInt(document.getElementById('tanYil').value) || new Date().getFullYear();
  if (tur === 'oy') {
    const oy = parseInt(document.getElementById('tanOy').value);
    return {
      bosh: new Date(yil, oy, 1, 0, 0, 0),
      oxir: new Date(yil, oy + 1, 0, 23, 59, 59)
    };
  } else {
    const dan = document.getElementById('tanDan').value;
    const gacha = document.getElementById('tanGacha').value;
    return {
      bosh: dan ? new Date(dan + 'T00:00:00') : new Date(yil, 0, 1),
      oxir: gacha ? new Date(gacha + 'T23:59:59') : new Date(yil, 11, 31, 23, 59, 59)
    };
  }
}

function davrIchida(sanaStr, bosh, oxir) {
  const d = new Date(sanaStr);
  return d >= bosh && d <= oxir;
}

async function malumotYukla() {
  try {
    const [tRes, xRes, ijRes] = await Promise.all([
      supabaseClient.from(JADVALLAR.tolov).select('*').order('sana', { ascending: false }),
      supabaseClient.from(JADVALLAR.xarajat).select('*').order('sana', { ascending: false }),
      supabaseClient.from(JADVALLAR.ijarachi).select('*')
    ]);
    if (tRes.error) throw tRes.error;
    if (xRes.error) throw xRes.error;
    if (ijRes.error) throw ijRes.error;

    barchaTolovlar = tRes.data || [];
    barchaXarajatlar = xRes.data || [];
    barchaIjarachilar = ijRes.data || [];

    const sel = document.getElementById('tanIjarachi');
    const tartib = [...barchaIjarachilar].sort((a, b) => a.ismi.localeCompare(b.ismi));
    sel.innerHTML = '<option value="">Tanlang...</option>' +
      tartib.map(ij => `<option value="${ij.id}">${ij.ismi} (${ij.hona})</option>`).join('');

    hisoblaVaRender();
  } catch (err) {
    console.error(err);
    document.getElementById('oyJadvalBody').innerHTML =
      `<tr><td colspan="4" class="loading" style="color:#f87171">Xatolik: ${err.message}</td></tr>`;
  }
}

function hisoblaVaRender() {
  const { bosh, oxir } = davrChegaralari();
  const davrTolovlar = barchaTolovlar.filter(t => davrIchida(t.sana, bosh, oxir));
  const davrXarajatlar = barchaXarajatlar.filter(x => davrIchida(x.sana, bosh, oxir));

  const jamiTushum = davrTolovlar.reduce((s, t) => s + Number(t.summa), 0);
  const jamiXarajat = davrXarajatlar.reduce((s, x) => s + Number(x.summa), 0);

  document.getElementById('statTushum').textContent = pulFmt(jamiTushum);
  document.getElementById('statXarajat').textContent = pulFmt(jamiXarajat);
  document.getElementById('statFoyda').textContent = pulFmt(jamiTushum - jamiXarajat);

  renderOylarJadval();
  renderXarajatlarRoyxat(davrXarajatlar);
}

function renderOylarJadval() {
  const tbody = document.getElementById('oyJadvalBody');
  const oyMap = {};
  barchaTolovlar.forEach(t => {
    const k = oyKaliti(t.sana);
    if (!oyMap[k]) oyMap[k] = { tushum: 0, xarajat: 0 };
    oyMap[k].tushum += Number(t.summa);
  });
  barchaXarajatlar.forEach(x => {
    const k = oyKaliti(x.sana);
    if (!oyMap[k]) oyMap[k] = { tushum: 0, xarajat: 0 };
    oyMap[k].xarajat += Number(x.summa);
  });

  const kalitlar = Object.keys(oyMap).sort().reverse();
  if (kalitlar.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="loading">Ma\'lumot yo\'q.</td></tr>';
    return;
  }

  tbody.innerHTML = kalitlar.map(k => {
    const [yil, oyStr] = k.split('-');
    const oyNomi = OYLAR[parseInt(oyStr) - 1];
    const { tushum, xarajat } = oyMap[k];
    const foyda = tushum - xarajat;
    return `
      <tr>
        <td><b>${oyNomi} ${yil}</b></td>
        <td style="color:#4ade80;font-weight:600;">${pulFmt(tushum)}</td>
        <td style="color:#f87171;font-weight:600;">${pulFmt(xarajat)}</td>
        <td class="${foyda >= 0 ? 'foyda-pos' : 'foyda-neg'}">${pulFmt(foyda)}</td>
      </tr>
    `;
  }).join('');
}

function renderXarajatlarRoyxat(xarajatlar) {
  const el = document.getElementById('xarajatRoyxat');
  if (xarajatlar.length === 0) {
    el.innerHTML = '<p class="loading">Xarajat yo\'q.</p>';
    return;
  }
  const oyMap = {};
  xarajatlar.forEach(x => {
    const k = oyKaliti(x.sana);
    if (!oyMap[k]) oyMap[k] = [];
    oyMap[k].push(x);
  });
  const kalitlar = Object.keys(oyMap).sort().reverse();
  el.innerHTML = kalitlar.map(k => {
    const [yil, oyStr] = k.split('-');
    const oyNomi = OYLAR[parseInt(oyStr) - 1];
    const rows = oyMap[k].map(x => `
      <div class="x-row">
        <span class="x-kat">${x.kategoriya}${x.izoh ? ` — ${x.izoh}` : ''} <span style="color:#64748b;font-weight:400;">(${formatSana(x.sana)})</span></span>
        <span class="x-summa">${pulFmt(x.summa)}</span>
      </div>
    `).join('');
    return `<div class="oy-group"><div class="oy-group-title">${oyNomi} ${yil}</div>${rows}</div>`;
  }).join('');
}

document.getElementById('davrTur').addEventListener('change', e => {
  const oy = e.target.value === 'oy';
  document.getElementById('oyTanlash').style.display = oy ? '' : 'none';
  document.getElementById('oraliqDan').style.display = oy ? 'none' : '';
  document.getElementById('oraliqGacha').style.display = oy ? 'none' : '';
  hisoblaVaRender();
});

['tanOy', 'tanYil', 'tanDan', 'tanGacha'].forEach(id => {
  document.getElementById(id).addEventListener('change', hisoblaVaRender);
});

// Excel — umumiy
document.getElementById('btnExcelUmumiy').addEventListener('click', () => {
  const oyMap = {};
  barchaTolovlar.forEach(t => {
    const k = oyKaliti(t.sana);
    if (!oyMap[k]) oyMap[k] = { tushum: 0, xarajat: 0 };
    oyMap[k].tushum += Number(t.summa);
  });
  barchaXarajatlar.forEach(x => {
    const k = oyKaliti(x.sana);
    if (!oyMap[k]) oyMap[k] = { tushum: 0, xarajat: 0 };
    oyMap[k].xarajat += Number(x.summa);
  });
  const kalitlar = Object.keys(oyMap).sort();
  if (kalitlar.length === 0) return toast("Ma'lumot yo'q!", 'error');

  const rows = kalitlar.map(k => {
    const [yil, oyStr] = k.split('-');
    return {
      "Oy": `${OYLAR[parseInt(oyStr) - 1]} ${yil}`,
      "Tushum (so'm)": oyMap[k].tushum,
      "Xarajat (so'm)": oyMap[k].xarajat,
      "Sof foyda (so'm)": oyMap[k].tushum - oyMap[k].xarajat
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Oylik hisobot");
  XLSX.writeFile(wb, `hisobot_${bugunStr()}.xls`);
  toast("Yuklab olindi ✓");
});

// Excel — ijarachi
document.getElementById('btnExcelIjarachi').addEventListener('click', () => {
  const id = document.getElementById('tanIjarachi').value;
  if (!id) return toast("Ijarachini tanlang!", 'error');
  const ij = barchaIjarachilar.find(i => i.id === id);
  if (!ij) return;
  const tolovlar = barchaTolovlar.filter(t => t.ijarachi_id === id).sort((a, b) => new Date(a.sana) - new Date(b.sana));
  if (tolovlar.length === 0) return toast("To'lovlar yo'q!", 'error');

  const rows = tolovlar.map(t => ({
    "Sana": formatSana(t.sana),
    "Summa (so'm)": Number(t.summa),
    "Izoh": t.izoh || ''
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "To'lov tarixi");
  XLSX.writeFile(wb, `${ij.ismi.replace(/\s/g,'_')}_tolovlar_${bugunStr()}.xls`);
  toast("Yuklab olindi ✓");
});

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.page === 'hisobot') return;
    window.location.href = `${btn.dataset.page}.html?id=${kvId}`;
  });
});

malumotYukla();