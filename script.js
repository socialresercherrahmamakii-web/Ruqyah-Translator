// إغلاق شاشة الترحيب
document.getElementById('startBtn').addEventListener('click', () => {
  document.getElementById('splash').style.display = 'none';
});

// خريطة تحويل صوتي (تقريبية) من الإنجليزية إلى كتابة عربية
function transliterateToArabic(word) {
  let w = (word || '').toLowerCase().trim();

  // شائعة قبل الأحرف المفردة
  const patterns = [
    [/tion\b/g, 'شن'],
    [/sion\b/g, 'جن'],
    [/ture\b/g, 'تشر'],
    [/ough/g, 'او'],
    [/eau/g, 'او'],
    [/ph/g, 'ف'],
    [/gh/g, 'غ'],
    [/ch/g, 'تش'],
    [/sh/g, 'ش'],
    [/th/g, 'ذ'], // قد تحتاج "ث" حسب الكلمة
    [/ck/g, 'ك'],
    [/qu/g, 'كُو'],
    [/ee/g, 'ي'],
    [/oo/g, 'و'],
    [/ai/g, 'اي'],
    [/ay/g, 'اي'],
    [/ei/g, 'ي'],
    [/ie/g, 'اي'],
    [/oa/g, 'او'],
    [/ou/g, 'او'],
    [/ow/g, 'او'],
    [/au/g, 'او'],
    [/wr/g, 'ر'],  // write -> رايت
    [/wh/g, 'و'],  // what -> وت
    [/^kn/g, 'ن'], // know -> نو
    [/^ps/g, 'س'], // psychology -> سايكولوجي
    [/^gn/g, 'ن'],
    [/^x/g, 'كس'],
    [/x/g, 'كس'],
    [/\bing\b/g, 'نج'],
    [/\bed\b/g, 'د'],
  ];
  for (const [re, rep] of patterns) {
    w = w.replace(re, rep);
  }

  // أحرف مفردة
  const map = {
    a:'ا', b:'ب', c:'ك', d:'د', e:'ي', f:'ف', g:'ج', h:'ه', i:'ي',
    j:'ج', k:'ك', l:'ل', m:'م', n:'ن', o:'و', p:'ب', q:'ق', r:'ر',
    s:'س', t:'ت', u:'و', v:'ف', w:'و', y:'ي', z:'ز'
  };
  let out = '';
  for (const ch of w) out += map[ch] ?? ch;

  // تنعيم بسيط لبعض النهايات
  out = out.replace(/يي\b/g, 'ي').replace(/وو\b/g, 'و');
  return out;
}

// فلترة علامات الترقيم والرموز
function cleanToken(t) {
  if (!t) return '';
  return t.replace(/[.,!?;:()[\]{}"“”'’`~_*\\/+=<>^$%#|]+/g, '');
}

// ترجمة كلمة عبر MyMemory (مع تحكم بالخطأ)
async function translateWord(word) {
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|ar`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('network');
    const data = await res.json();
    const t = data?.responseData?.translatedText;
    if (t && typeof t === 'string') return t;
    return ''; // ما توفر نص
  } catch {
    return ''; // نُعيد فراغ ونكمل
  }
}

// بناء صف في الجدول
function appendRow({en, ar, pron}) {
  const results = document.getElementById('results');
  const row = document.createElement('div');
  row.className = 'row data';

  const c1 = document.createElement('div'); c1.textContent = en || '';
  const c2 = document.createElement('div'); c2.textContent = ar || '';
  const c3 = document.createElement('div'); c3.textContent = pron || '';

  row.appendChild(c1); row.appendChild(c2); row.appendChild(c3);
  results.appendChild(row);
}

// حالة التطبيق الحالية (لحفظ النتائج)
const state = {
  rows: [] // {en, ar, pron}
};

function clearResults() {
  state.rows = [];
  document.querySelectorAll('.row.data').forEach(r => r.remove());
}

function setStatus(msg, kind='info') {
  const el = document.getElementById('status');
  el.textContent = msg || '';
  el.style.color = kind === 'error' ? '#fca5a5' : kind === 'ok' ? '#86efac' : '#94a3b8';
}

// معالجة نص كامل
async function processText(text) {
  if (!text) return;
  clearResults();
  setStatus('جاري المعالجة… قد يستغرق بضع ثوانٍ حسب طول النص والصورة.', 'info');

  const tokens = text.split(/\s+/).map(cleanToken).filter(Boolean);
  // حد علشان لا ينهك الـ API إذا الصورة طويلة
  const MAX = 120;
  const words = tokens.slice(0, MAX);

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const pron = transliterateToArabic(w);
    const ar = await translateWord(w);
    const row = { en: w, ar: ar || '—', pron: pron || '—' };
    state.rows.push(row);
    appendRow(row);
    if ((i+1) % 10 === 0) setStatus(`تقدّم: ${i+1}/${words.length}`, 'info');
  }
  setStatus(`تمت الترجمة (${words.length} كلمة).`, 'ok');
}

// أزرار التحكم
document.getElementById('goBtn').addEventListener('click', () => {
  const t = document.getElementById('inputText').value.trim();
  processText(t);
});

document.getElementById('clearBtn').addEventListener('click', () => {
  document.getElementById('inputText').value = '';
  clearResults();
  document.getElementById('uploadedImage').style.display = 'none';
  setStatus('');
});

// رفع صورة + OCR ثم ترجمة مباشرة
document.getElementById('imageUpload').addEventListener('change', (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const dataUrl = e.target.result;
    const img = document.getElementById('uploadedImage');
    img.src = dataUrl; img.style.display = 'block';

    setStatus('جاري استخراج النص من الصورة (OCR)…', 'info');
    Tesseract.recognize(dataUrl, 'eng').then(({ data:{ text } }) => {
      const extracted = (text || '').trim().replace(/\s+/g, ' ');
      document.getElementById('inputText').value = extracted;
      if (extracted) {
        processText(extracted);
      } else {
        setStatus('لم يتم العثور على نص في الصورة.', 'error');
      }
    }).catch(() => {
      setStatus('تعذر قراءة النص من الصورة. جرّب صورة أوضح.', 'error');
    });
  };
  reader.readAsDataURL(file);
});

// حفظ CSV
document.getElementById('saveCsvBtn').addEventListener('click', () => {
  if (!state.rows.length) { setStatus('لا توجد نتائج لحفظها.', 'error'); return; }
  const header = ['English','Arabic','Pron'];
  const lines = [header.join(',')];
  state.rows.forEach(r => {
    const esc = (s)=> `"${String(s||'').replace(/"/g,'""')}"`;
    lines.push([esc(r.en), esc(r.ar), esc(r.pron)].join(','));
  });
  const blob = new Blob([lines.join('\n')], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'translations.csv';
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  setStatus('تم حفظ الملف CSV.', 'ok');
});

// حفظ JSON
document.getElementById('saveJsonBtn').addEventListener('click', () => {
  if (!state.rows.length) { setStatus('لا توجد نتائج لحفظها.', 'error'); return; }
  const blob = new Blob([JSON.stringify(state.rows, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'translations.json';
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  setStatus('تم حفظ الملف JSON.', 'ok');
});

// دعم الترجمة بالضغط Enter داخل حقل النص
document.getElementById('inputText').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    document.getElementById('goBtn').click();
  }
});
