// Wird & Adhkar section (وێرد و ئەذکارەکان). Content comes only from window.RR_WIRD (generated from
// HadeethEnc.com, Tanzil, QuranEnc and Hisn al-Muslim by scripts/gen-wird.py). Progress, favourites and
// the last position are kept on the device (localStorage); daily counters restart with the local day.
(function () {
  "use strict";
  const W = window.RR_WIRD;
  const root = () => document.getElementById("rr-wird");
  if (!W) return;

  const K = { counts: "regay_ramazan_wird_counts", favs: "regay_ramazan_wird_favs", last: "regay_ramazan_wird_last", font: "regay_ramazan_wird_font", ctarget: "regay_ramazan_wird_custom_targets" };
  const CATS = [
    { c: "m", ku: "وێردی بەیانی", kmr: "وێردێ سپێدێ", ar: "أذكار الصباح", i: '<path d="M3 18h18M5 14a7 7 0 0 1 14 0"/><path d="M12 3v3M4.2 7.2l2 2M19.8 7.2l-2 2"/>' },
    { c: "e", ku: "وێردی ئێوارە", kmr: "وێردێ ئێڤاری", ar: "أذكار المساء", i: '<path d="M3 18h18M5 14a7 7 0 0 1 14 0"/><path d="M12 9v-6m-3 3 3 3 3-3"/>' },
    { c: "p", ku: "ئەذکاری دوای نوێژ", kmr: "زکرێن پشتی نڤێژێ", ar: "أذكار بعد الصلاة", i: '<path d="M4 20h16M6 20V10l6-5 6 5v10"/><path d="M10 20v-5h4v5"/>' },
    { c: "n", ku: "ئەذکاری پێش خەوتن", kmr: "زکرێن بەری نڤستنێ", ar: "أذكار النوم", i: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>' },
    { c: "w", ku: "ئەذکاری کاتی بەیانی و خەبەربوون", kmr: "زکرێن سپێدێ و هشیاربوونێ", ar: "أذكار الاستيقاظ", i: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 2M5 4 2.5 6.5M19 4l2.5 2.5"/>' },
    { c: "t", ku: "تەسبیح و ئیستغفار", kmr: "تەسبیح و ئیستغفار", ar: "التسبيح والاستغفار", i: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="4" r="1.6"/><circle cx="20" cy="12" r="1.6"/><circle cx="12" cy="20" r="1.6"/><circle cx="4" cy="12" r="1.6"/>' },
    { c: "s", ku: "سەڵەوات لەسەر پێغەمبەر ﷺ", kmr: "سەلەوات ل سەر پێغەمبەری ﷺ", ar: "الصلاة على النبي ﷺ", i: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>' },
    { c: "d", ku: "دوعاکانی ڕۆژانە", kmr: "دوعایێن ڕۆژانە", ar: "الأدعية اليومية", i: '<path d="M7 11V6a2 2 0 0 1 4 0v5m0-1V5a2 2 0 0 1 4 0v6m0-2a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.5L3 14a2 2 0 0 1 3.4-2L7 13"/>' },
    { c: "x", ku: "وێردە تایبەتەکان", kmr: "وێردێن تایبەت", ar: "الأوراد الخاصة", i: '<path d="M6 3h12v18l-6-4-6 4z"/>' },
  ];
  const T = {
    ku: { readFull: "خوێندنەوەی تەواو", addFirst: "زیادکردنی زیکری تایبەت", emptyShort: "هێشتا بەتاڵە", title: "وێرد و ئەذکارەکان", sub: "زیکر و دوعای سەحیح، بە دەقی عەرەبی و وەرگێڕانی کوردی", cont: "بەردەوامبوون", items: "زیکر", done: "تەواو", back: "گەڕانەوە", prev: "پێشوو", next: "دواتر", reset: "سەرلەنوێ", resetQ: "دڵنیایت؟ دووبارە دابگرە", fav: "دڵخواز", unfav: "لابردن لە دڵخواز", copy: "کۆپی", share: "هاوبەشکردن", copied: "کۆپی کرا", tap: "بۆ ژماردن دەست لێبدە", tr: "وەرگێڕان و ڕوونکردنەوە", src: "سەرچاوە", grade: "پلە", quran: "قورئانی پیرۆز", favAdded: "خرایە دڵخوازەکان", favRemoved: "لە دڵخوازەکان لابرا", catDone: "ئەم بەشە تەواو بوو", allDoneItem: "تەواو بوو", favs: "دڵخوازەکانی وێرد", custom: "زیکرە تایبەتەکانی خۆت", addPh: "زیکرێکی تایبەت بنووسە...", add: "زیادکردن", remove: "سڕینەوە", emptyX: "هێشتا هیچت لێرە نییە. لە هەر زیکرێکدا دوگمەی «دڵخواز» دابگرە، یان زیکرێکی تایبەت زیاد بکە.", target: "ژمارەی ئامانج", times: "جار", tasbih: "کردنەوەی تەسبیح", font: "قەبارەی نووسین", custNote: "ئەم زیکرەت خۆت زیادت کردووە", srcNote: "سەرچاوەکان: HadeethEnc.com (وەرگێڕانی کوردی v" + W.src.he.version + ")، دەقی قورئان Tanzil، وەرگێڕانی قورئان QuranEnc (bamoki v1.1.1)، حصن المسلم. هیچ دەقێک دەستکاری نەکراوە.", virtue: "فەرموودەی پەیوەندیدار", lang: "زمان", of: "لە", kun: "وەرگێڕانێکی کوردیی پەسەندکراو بۆ ئەم زیکرە بەردەست نییە؛ تەنها دەقی عەرەبی و سەرچاوەکەی نیشان دەدرێت.", edit: "دەستکاری", save: "پاشەکەوت", cancel: "پاشگەزبوونەوە", tyQ: "ئایەتی قورئان", tyH: "فەرموودەی پێغەمبەر ﷺ", tyN: "لە حصن المسلم", tyC: "زیکری تایبەتی خۆت", featured: "دوعای ڕۆژ" },
    kmr: { readFull: "خواندنا تەمام", addFirst: "زێدەکرنا زکرێ تایبەت", emptyShort: "هێشتا ڤالایە", title: "وێرد و زکر", sub: "زکر و دوعایێن دروست، ب دەقێ عەرەبی و وەرگێڕانا کوردی", cont: "بەردەوامبوون", items: "زکر", done: "تەمام", back: "زڤڕین", prev: "یێ بەری", next: "یێ پاشتر", reset: "ژنوی", resetQ: "تو پشتڕاستی؟ دووبارە دابگرە", fav: "دلخواز", unfav: "ڕاکرن ژ دلخوازان", copy: "کۆپی", share: "پارڤەکرن", copied: "هاتە کۆپیکرن", tap: "بۆ هژمارتنێ دەستێ خۆ لێ بدە", tr: "وەرگێڕان و ڕوونکرن", src: "ژێدەر", grade: "پلە", quran: "قورئانا پیرۆز", favAdded: "هاتە زێدەکرن بۆ دلخوازان", favRemoved: "ژ دلخوازان هاتە ڕاکرن", catDone: "ئەڤ پشکە تەمام بوو", allDoneItem: "تەمام بوو", favs: "دلخوازێن وێردی", custom: "زکرێن تە یێن تایبەت", addPh: "زکرەکێ تایبەت بنڤیسە...", add: "زێدەکرن", remove: "ژێبرن", emptyX: "هێشتا چ ل ڤێرە نینن. ل هەر زکرەکێ دوگمێ «دلخواز» دابگرە، یان زکرەکێ تایبەت زێدە بکە.", target: "ژمارا ئارمانج", times: "جار", tasbih: "ڤەکرنا تەسبیحێ", font: "مەزناهیا نڤیسینێ", custNote: "تە ب خۆ ئەڤ زکرە زێدە کریە", srcNote: "ژێدەر: HadeethEnc.com (وەرگێڕانا کوردی v" + W.src.he.version + ")، دەقێ قورئانێ Tanzil، وەرگێڕانا قورئانێ QuranEnc (bamoki v1.1.1)، حصن المسلم. چ دەق نەهاتینە دەستکاریکرن. وەرگێڕانێن کوردی ب سۆرانی نە.", virtue: "فەرموودا گرێدای", lang: "زمان", of: "ژ", kun: "وەرگێڕانەکا کوردی یا پەسندکری بۆ ڤی زکری بەردەست نینە؛ بتنێ دەقێ عەرەبی و ژێدەرێ وی دهێنە نیشاندان.", edit: "دەستکاری", save: "پاشەکەفتکرن", cancel: "هەلوەشاندن", tyQ: "ئایەتێن قورئانێ", tyH: "فەرموودا پێغەمبەری ﷺ", tyN: "ژ حصن المسلم", tyC: "زکرێ تە یێ تایبەت", featured: "دوعایا ڕۆژێ" },
    ar: { readFull: "اقرأ كاملاً", addFirst: "أضف ذكراً خاصاً", emptyShort: "فارغ بعد", title: "الأوراد والأذكار", sub: "أذكار وأدعية صحيحة بنصها العربي", cont: "متابعة", items: "ذكر", done: "تم", back: "رجوع", prev: "السابق", next: "التالي", reset: "إعادة", resetQ: "متأكد؟ اضغط مرة أخرى", fav: "المفضلة", unfav: "إزالة من المفضلة", copy: "نسخ", share: "مشاركة", copied: "تم النسخ", tap: "اضغط للعد", tr: "الحديث", src: "المصدر", grade: "الدرجة", quran: "القرآن الكريم", favAdded: "أضيف إلى المفضلة", favRemoved: "أزيل من المفضلة", catDone: "اكتمل هذا القسم", allDoneItem: "اكتمل", favs: "أوراد المفضلة", custom: "أذكارك الخاصة", addPh: "اكتب ذكرا خاصا...", add: "إضافة", remove: "حذف", emptyX: "لا يوجد شيء هنا بعد. اضغط «المفضلة» في أي ذكر، أو أضف ذكرا خاصا.", target: "العدد المطلوب", times: "مرة", tasbih: "فتح المسبحة", font: "حجم الخط", custNote: "ذكر أضفته بنفسك", srcNote: "المصادر: موسوعة الأحاديث المترجمة HadeethEnc.com (الإصدار الكردي " + W.src.he.version + ")، نص المصحف من Tanzil، الترجمة الكردية للقرآن من QuranEnc، حصن المسلم. دون أي تعديل على النصوص.", virtue: "الحديث المتعلق", lang: "اللغة", of: "من", kun: "", edit: "تعديل", save: "حفظ", cancel: "إلغاء", tyQ: "آيات قرآنية", tyH: "حديث نبوي", tyN: "من حصن المسلم", tyC: "ذكر خاص أضفته", featured: "دعاء اليوم" },
  };
  // L(): content language (verified Kurdish Sorani or Arabic). UL(): interface language (Sorani, Badini or Arabic).
  const L = () => (typeof state !== "undefined" && state.lang === "ar" ? "ar" : "ku");
  const UL = () => (typeof state !== "undefined" && state.lang === "ar" ? "ar" : typeof state !== "undefined" && state.lang === "kmr" ? "kmr" : "ku");
  const t = (k) => T[UL()][k];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const br = (s) => esc(s).replace(/\n+/g, "<br>");
  const svg = (p, cls) => `<svg class="${cls || ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
  const I = {
    back: '<path d="M9 6l6 6-6 6"/>', prev: '<path d="M9 6l6 6-6 6"/>', next: '<path d="M15 6l-6 6 6 6"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7"/><path d="M4 4v4.7h4.7"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  };
  const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const day = () => { try { return todayKey(); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  function counts() { let c = ls.get(K.counts, {}); if (!c || typeof c !== "object" || Array.isArray(c) || c._day !== day()) { c = { _day: day() }; ls.set(K.counts, c); } return c; }
  function setCount(id, n) { const c = counts(); if (n > 0) c[id] = n; else delete c[id]; ls.set(K.counts, c); }
  const favs = () => { const v = ls.get(K.favs, []); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; };
  const byId = {}; W.items.forEach((it) => { byId[it.id] = it; });
  const custom = () => { try { return customDhikrList(); } catch (e) { return []; } };
  const ctargets = () => { const v = ls.get(K.ctarget, {}); return v && typeof v === "object" ? v : {}; };
  function customItem(text, i) { const tg = Number(ctargets()[text]) || 33; return { id: "x_" + i, c: "x", tk: text, ta: text, n: tg, ar: text, custom: true, cidx: i }; }
  function itemsOf(c) {
    if (c === "x") return [...favs().map((id) => byId[id]).filter(Boolean), ...custom().map(customItem)];
    return W.items.filter((it) => it.c === c);
  }
  const get = (id) => byId[id] || (id && id.startsWith("x_") ? (custom()[+id.slice(2)] != null ? customItem(custom()[+id.slice(2)], +id.slice(2)) : null) : null);
  const cnt = (it) => Math.min(it.n, Number(counts()[it.id]) || 0);
  const isDone = (it) => cnt(it) >= it.n;
  const font = () => Math.min(40, Math.max(18, Number(ls.get(K.font, 26)) || 26));

  let view = { v: "home", c: null, id: null };
  let armed = null, editing = null, lastTap = 0, holdUntil = 0;
  const toast = (m) => { try { showToast(m); } catch (e) {} };
  const vib = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

  function catTitle(c) { const x = CATS.find((k) => k.c === c); return x ? x[UL()] : ""; }
  function itemTitle(it) { return L() === "ar" ? it.ta : it.tk; }

  function langSwitch() {
    const cur = UL();
    return `<div class="rw-lang" role="group" aria-label="${t("lang")}"><button type="button" data-rw="lang" data-l="ckb" lang="ckb" aria-pressed="${cur === "ku"}">سۆرانی</button><button type="button" data-rw="lang" data-l="kmr" lang="ku" aria-pressed="${cur === "kmr"}">بادینی</button><button type="button" data-rw="lang" data-l="ar" lang="ar" aria-pressed="${cur === "ar"}">العربية</button></div>`;
  }

  function renderHome() {
    const last = ls.get(K.last, null); const li = last && get(last.id);
    let h = `<div class="rw-head"><div><h2 class="rw-h">${t("title")}</h2><p class="rw-sub">${t("sub")}</p></div>${langSwitch()}</div>`;
    if (li) h += `<button type="button" class="rw-cont" data-rw="open" data-id="${esc(li.id)}" data-c="${esc(last.c || li.c)}"><span class="rw-ic">${svg(I.next)}</span><span><small>${t("cont")} · ${esc(catTitle(last.c || li.c))}</small><b>${esc(itemTitle(li))}</b></span><em>${cnt(li)}/${li.n}</em></button>`;
    const duas = W.items.filter((x) => x.c === "d"); const dIdx = (() => { const d = day(); let n = 0; for (const ch of d) n = (n * 31 + ch.charCodeAt(0)) % 9973; return n % duas.length; })(); const fd = duas[dIdx];
    if (fd) { const src = fd.h && W.he[fd.h] ? (L() === "ar" ? W.he[fd.h].tar : W.he[fd.h].tku) : ""; h += `<button type="button" class="rw-feat" data-rw="open" data-id="${esc(fd.id)}" data-c="d"><span class="rw-feat-k">${svg('<path d="M7 11V6a2 2 0 0 1 4 0v5m0-1V5a2 2 0 0 1 4 0v6m0-2a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.5L3 14a2 2 0 0 1 3.4-2L7 13"/>')}<b>${esc(t("featured"))}</b></span><span class="rw-feat-ar" lang="ar" dir="rtl">${esc(fd.ar)}</span><small>${esc(src)}</small><span class="rw-feat-more">${esc(t("readFull"))} ${svg(I.next)}</span></button>`; }
    h += `<div class="rw-grid">` + CATS.map((k) => { const list = itemsOf(k.c); const d = list.filter(isDone).length; const pct = list.length ? Math.round((d / list.length) * 100) : 0; const empty = !list.length; return `<button type="button" class="rw-cat${empty ? " is-empty" : ""}${k.c === "x" ? " is-custom" : ""}" data-rw="cat" data-c="${k.c}"><span class="rw-wm" aria-hidden="true">${svg(k.i)}</span><span class="rw-ic">${svg(empty ? I.plus : k.i)}</span><b>${esc(k[UL()])}</b>${empty ? `<small class="rw-cta">${esc(t("emptyShort"))} · ${esc(t("addFirst"))}</small>` : `<small>${list.length} ${t("items")} · ${d}/${list.length} ${t("done")}</small><i class="rw-bar" role="progressbar" aria-label="${esc(k[UL()])}" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${d}"><i style="width:${Math.max(pct, 0)}%"></i></i>`}</button>`; }).join("") + `</div>`;
    h += `<button type="button" class="rw-tasbih" data-rw="tasbih">${svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>')}<span>${t("tasbih")}</span></button>`;
    h += `<p class="rw-note">${esc(t("srcNote"))}</p>`;
    return h;
  }

  function renderList(c) {
    const list = itemsOf(c); const d = list.filter(isDone).length;
    const tot = list.reduce((s, it) => s + it.n, 0), got = list.reduce((s, it) => s + cnt(it), 0);
    let h = `<div class="rw-top"><button type="button" class="rw-iconbtn" data-rw="home" aria-label="${t("back")}">${svg(I.back)}</button><h2 class="rw-h">${esc(catTitle(c))}</h2>${langSwitch()}</div>`;
    h += `<div class="rw-prog"><div><b>${d}/${list.length}</b> <small>${t("done")}</small></div><i class="rw-bar"><i style="width:${tot ? Math.round((got / tot) * 100) : 0}%"></i></i>${list.length ? `<button type="button" class="rw-mini" data-rw="resetcat" data-c="${c}">${svg(I.reset)}<span>${armed === "cat:" + c ? t("resetQ") : t("reset")}</span></button>` : ""}</div>`;
    if (c === "x") {
      h += `<div class="rw-add"><label class="sr-only" for="rw-add-input">${t("addPh")}</label><input id="rw-add-input" type="text" maxlength="200" dir="auto" placeholder="${t("addPh")}"><button type="button" data-rw="addcustom">${svg(I.plus)}<span>${t("add")}</span></button></div>`;
      if (!list.length) h += `<p class="rw-empty">${t("emptyX")}</p>`;
    }
    h += `<ol class="rw-list">` + list.map((it, i) => { const n = cnt(it); const fav = favs().includes(it.id); return `<li><button type="button" class="rw-item${isDone(it) ? " is-done" : ""}" data-rw="open" data-id="${esc(it.id)}" data-c="${c}"><span class="rw-num">${isDone(it) ? svg(I.check) : i + 1}</span><span class="rw-item-b"><b>${esc(itemTitle(it))}</b><span class="rw-prev" lang="ar" dir="rtl">${esc(previewAr(it))}</span></span><span class="rw-cnt">${n}/${it.n}</span></button>${it.custom ? `<button type="button" class="rw-iconbtn rw-del" data-rw="delcustom" data-i="${it.cidx}" aria-label="${t("remove")}">${svg(I.trash)}</button>` : `<button type="button" class="rw-iconbtn rw-fav" data-rw="fav" data-id="${esc(it.id)}" aria-pressed="${fav}" aria-label="${fav ? t("unfav") : t("fav")}">${svg(I.heart)}</button>`}</li>`; }).join("") + `</ol>`;
    return h;
  }

  function previewAr(it) { if (it.ar) return it.ar; return it.q.split("|").map((k) => W.q[k].ayat.map((a) => a[1]).join(" ")).join(" "); }

  function quranHTML(it) {
    return it.q.split("|").map((k) => { const q = W.q[k]; return `<p class="rw-ar rw-q" lang="ar" dir="rtl" style="font-size:${font()}px">${q.ayat.map((a) => `${esc(a[1])} <span class="rw-ayn">﴿${a[0].toLocaleString("ar-EG")}﴾</span>`).join(" ")}</p>`; }).join("");
  }
  function quranKu(it) {
    return it.q.split("|").map((k) => { const q = W.q[k]; return `<p class="rw-ku"><b>${esc(t("quran"))} ${q.s}:${q.ayat[0][0]}${q.ayat.length > 1 ? "-" + q.ayat[q.ayat.length - 1][0] : ""}</b><br>${q.ayat.map((a) => `(${a[0]}) ${esc(a[2])}`).join(" ")}</p>`; }).join("");
  }
  function heBlock(hid) {
    const r = W.he[hid]; if (!r) return "";
    const ku = L() === "ku";
    return `<div class="rw-tr"><p class="${ku ? "rw-ku" : "rw-ar rw-ar-s"}" ${ku ? "" : 'lang="ar" dir="rtl"'}>${br(ku ? r.ku : r.ar)}</p><p class="rw-src"><span>${t("grade")}: ${esc(ku ? r.gku : r.gar)}</span><span>${esc(ku ? r.tku : r.tar)}</span><a href="${esc(r.url.replace("/ku/", ku ? "/ku/" : "/ar/"))}" target="_blank" rel="noopener">${svg(I.link)}HadeethEnc.com · v${esc(W.src.he.version)}</a></p></div>`;
  }

  function renderItem(c, id) {
    const list = itemsOf(c); const idx = list.findIndex((x) => x.id === id); const it = list[idx] || get(id);
    if (!it) { view = { v: "list", c, id: null }; return renderList(c); }
    ls.set(K.last, { c, id: it.id });
    const n = cnt(it), pct = it.n ? n / it.n : 0, R = 54, C = 2 * Math.PI * R;
    const fav = favs().includes(it.id);
    let h = `<div class="rw-top"><button type="button" class="rw-iconbtn" data-rw="cat" data-c="${c}" aria-label="${t("back")}">${svg(I.back)}</button><div class="rw-pos"><small>${esc(catTitle(c))}</small><b>${idx + 1} ${t("of")} ${list.length}</b></div>${langSwitch()}${it.custom ? "" : `<button type="button" class="rw-iconbtn rw-fav" data-rw="fav" data-id="${esc(it.id)}" aria-pressed="${fav}" aria-label="${fav ? t("unfav") : t("fav")}">${svg(I.heart)}</button>`}</div>`;
    const ty = it.custom ? t("tyC") : it.q ? t("tyQ") : it.h ? t("tyH") : t("tyN");
    h += `<article class="rw-card"><div class="rw-meta"><span class="rw-ty">${esc(ty)}</span><span class="rw-times">${it.n} ${t("times")}</span></div><h3 class="rw-title">${esc(itemTitle(it))}</h3>`;
    h += it.q ? quranHTML(it) : `<p class="rw-ar" lang="ar" dir="rtl" style="font-size:${font()}px">${esc(it.ar)}</p>`;
    h += `<div class="rw-font" role="group" aria-label="${t("font")}"><button type="button" data-rw="font" data-d="-2" aria-label="${t("font")} −">A-</button><button type="button" data-rw="font" data-d="2" aria-label="${t("font")} +">A+</button></div>`;
    // translation / source
    if (it.custom && editing === it.id) h += `<div class="rw-edit"><label class="sr-only" for="rw-edit-input">${t("edit")}</label><input id="rw-edit-input" type="text" maxlength="200" dir="auto" value="${esc(it.ar)}"><button type="button" data-rw="saveedit">${t("save")}</button><button type="button" data-rw="canceledit" class="rw-sec">${t("cancel")}</button></div>`;
    if (it.custom) h += `<p class="rw-src"><span>${t("custNote")}</span><button type="button" class="rw-mini" data-rw="edit">${t("edit")}</button></p><div class="rw-targets" role="group" aria-label="${t("target")}">${[33, 99, 100].map((v) => `<button type="button" data-rw="ctarget" data-v="${v}" aria-pressed="${it.n === v}">${v}</button>`).join("")}</div>`;
    else {
      if (it.kun && L() === "ku") h += `<p class="rw-nok">${esc(t("kun"))}</p>`;
      h += `<details class="rw-det" ${L() === "ku" ? "open" : ""}><summary>${it.q ? (L() === "ku" ? t("tr") : t("src")) : t("tr")}</summary>`;
      if (it.q && L() === "ku") h += quranKu(it) + `<p class="rw-src"><span>Tanzil (CC BY 3.0) · QuranEnc kurdish_bamoki v1.1.1</span></p>`;
      if (it.q && L() === "ar") h += `<p class="rw-src"><span>Tanzil · ${t("quran")}</span></p>`;
      if (it.h) h += (it.q ? `<p class="rw-vh">${t("virtue")}</p>` : "") + heBlock(it.h);
      if (it.h2) h += heBlock(it.h2);
      if (it.note) h += `<p class="rw-src"><span>${t("src")}: ${esc(W.src.hisn.name)} — </span><span lang="ar" dir="rtl">${esc(it.note)}</span></p>`;
      h += `</details>`;
    }
    h += `</article>`;
    h += `<div class="rw-counter"><button type="button" class="rw-tap${isDone(it) ? " is-done" : ""}" data-rw="tap" aria-label="${t("tap")}: ${n} / ${it.n}"><svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="${R}" class="rw-ring-bg"/><circle cx="64" cy="64" r="${R}" class="rw-ring" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}"/></svg><span class="rw-n" aria-live="polite">${isDone(it) ? svg(I.check, "rw-ok") : n}</span><small>${n} / ${it.n} ${t("times")}</small></button><p class="rw-hint">${isDone(it) ? t("allDoneItem") : t("tap")}</p></div>`;
    h += `<div class="rw-actions"><button type="button" data-rw="nav" data-d="-1" ${idx <= 0 ? "disabled" : ""}>${svg(I.prev)}<span>${t("prev")}</span></button><button type="button" data-rw="resetitem">${svg(I.reset)}<span>${armed === "item:" + it.id ? t("resetQ") : t("reset")}</span></button><button type="button" data-rw="copy">${svg(I.copy)}<span>${t("copy")}</span></button><button type="button" data-rw="share">${svg(I.share)}<span>${t("share")}</span></button><button type="button" data-rw="nav" data-d="1" ${idx < 0 || idx >= list.length - 1 ? "disabled" : ""}><span>${t("next")}</span>${svg(I.next)}</button></div>`;
    return h;
  }

  function render() {
    const el = root(); if (!el) return;
    el.dir = "rtl"; el.lang = UL() === "ar" ? "ar" : UL() === "kmr" ? "ku" : "ckb";
    el.innerHTML = view.v === "item" ? renderItem(view.c, view.id) : view.v === "list" ? renderList(view.c) : renderHome();
  }
  function go(v) { view = v; armed = null; editing = null; render(); const el = root(); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" }); }

  function textOf(it) {
    const ar = it.q ? previewAr(it) : it.ar; let s = itemTitle(it) + "\n\n" + ar;
    if (it.h && W.he[it.h]) s += "\n\n" + (L() === "ku" ? W.he[it.h].ku : W.he[it.h].ar) + "\n" + W.he[it.h].url;
    if (it.q) s += "\n\n" + it.q.split("|").map((k) => "[" + k + "]").join(" ") + (L() === "ku" ? "\n" + it.q.split("|").map((k) => W.q[k].ayat.map((a) => "(" + a[0] + ") " + a[2]).join(" ")).join("\n") : "");
    return s + "\n\n— " + (L() === "ar" ? "الأوراد والأذكار · ڕێگای ڕەمەزان" : "وێرد و ئەذکارەکان · ڕێگای ڕەمەزان");
  }
  async function copyText(s) {
    try { await navigator.clipboard.writeText(s); toast(t("copied")); return; } catch (e) {}
    try { const ta = document.createElement("textarea"); ta.value = s; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); toast(t("copied")); } catch (e) {}
  }

  function onClick(e) {
    const b = e.target.closest("[data-rw]"); if (!b || !root().contains(b)) return;
    const a = b.dataset.rw;
    if (a !== "resetcat" && a !== "resetitem") armed = null;
    if (a === "lang") { try { setLanguage(b.dataset.l); } catch (err) {} render(); return; }
    if (a === "home") return go({ v: "home" });
    if (a === "cat") return go({ v: "list", c: b.dataset.c });
    if (a === "open") return go({ v: "item", c: b.dataset.c, id: b.dataset.id });
    if (a === "tasbih") { try { switchTab("qibla"); switchSpiritSubTab("tasbih"); } catch (err) {} return; }
    if (a === "fav") { const id = b.dataset.id; let f = favs(); const on = f.includes(id); f = on ? f.filter((x) => x !== id) : [id, ...f]; ls.set(K.favs, f.slice(0, 300)); toast(on ? t("favRemoved") : t("favAdded")); render(); return; }
    if (a === "resetcat") { const key = "cat:" + b.dataset.c; if (armed !== key) { armed = key; render(); return; } armed = null; itemsOf(b.dataset.c).forEach((it) => setCount(it.id, 0)); render(); return; }
    if (a === "addcustom") { const inp = document.getElementById("rw-add-input"); const txt = (inp && inp.value || "").replace(/[<>]/g, "").trim(); if (!txt) { toast(L() === "ar" ? "اكتب نص الذكر" : "دەقی زیکرەکە بنووسە"); return; } const v = custom(); if (v.includes(txt)) { toast(L() === "ar" ? "هذا الذكر موجود" : "ئەم زیکرە پێشتر زیادکراوە"); return; } if (v.length >= 20) { toast(L() === "ar" ? "الحد الأقصى ٢٠ ذكرا" : "زۆرترین ٢٠ زیکری تایبەت"); return; } v.push(txt); ls.set("regay_ramazan_custom_dhikr", v); try { syncDhikrOptions(); } catch (err) {} render(); return; }
    if (a === "delcustom") { const i = +b.dataset.i; const v = custom(); const txt = v[i]; if (txt == null) return; v.splice(i, 1); ls.set("regay_ramazan_custom_dhikr", v); const c = counts(); Object.keys(c).filter((k) => k.startsWith("x_")).forEach((k) => delete c[k]); ls.set(K.counts, c); try { syncDhikrOptions(); } catch (err) {} render(); return; }
    // item view actions
    const it = get(view.id); if (!it) return;
    const list = itemsOf(view.c); const idx = list.findIndex((x) => x.id === it.id);
    if (a === "tap") {
      const now = Date.now(); if (now - lastTap < 90 || now < holdUntil) return; lastTap = now;
      const n = cnt(it); if (n >= it.n) { vib(15); return; }
      setCount(it.id, n + 1); vib(12);
      if (n + 1 >= it.n) {
        vib([30, 40, 30]);
        if (list.filter(isDone).length === list.length) toast(t("catDone"));
        render();
        if (idx >= 0 && idx < list.length - 1) { const nextId = list[idx + 1].id, cur = view.id; setTimeout(() => { if (view.v === "item" && view.id === cur) { go({ v: "item", c: view.c, id: nextId }); holdUntil = Date.now() + 450; } }, 700); }
        return;
      }
      // light update without re-render jump
      render(); return;
    }
    if (a === "nav") { const j = idx + Number(b.dataset.d); if (j >= 0 && j < list.length) go({ v: "item", c: view.c, id: list[j].id }); return; }
    if (a === "resetitem") { const key = "item:" + it.id; if (armed !== key) { armed = key; render(); return; } armed = null; setCount(it.id, 0); render(); return; }
    if (a === "font") { ls.set(K.font, Math.min(40, Math.max(18, font() + Number(b.dataset.d)))); render(); return; }
    if (a === "copy") { copyText(textOf(it)); return; }
    if (a === "share") { const s = textOf(it); if (navigator.share) { navigator.share({ title: itemTitle(it), text: s }).catch((err) => { if (!err || err.name !== "AbortError") copyText(s); }); } else copyText(s); return; }
    if (a === "edit" && it.custom) { editing = it.id; render(); setTimeout(() => document.getElementById("rw-edit-input")?.focus(), 0); return; }
    if (a === "canceledit") { editing = null; render(); return; }
    if (a === "saveedit" && it.custom) {
      const txt = (document.getElementById("rw-edit-input")?.value || "").replace(/[<>]/g, "").trim();
      if (!txt) { toast(t("addPh")); return; }
      const v = custom(); if (v.some((x, i) => x === txt && i !== it.cidx)) { toast(UL() === "ar" ? "هذا الذكر موجود" : "ئەم زیکرە پێشتر زیادکراوە"); return; }
      const old = v[it.cidx]; v[it.cidx] = txt; ls.set("regay_ramazan_custom_dhikr", v);
      const tg = ctargets(); if (old in tg) { tg[txt] = tg[old]; delete tg[old]; ls.set(K.ctarget, tg); }
      try { syncDhikrOptions(); } catch (err) {} editing = null; render(); return;
    }
    if (a === "ctarget" && it.custom) { const tg = ctargets(); tg[it.ar] = Number(b.dataset.v); ls.set(K.ctarget, tg); render(); return; }
  }

  // Public API (favourites sheet, shortcuts)
  const API = {
    render, openCat(c) { if (CATS.some((k) => k.c === c)) go({ v: "list", c }); }, openItem(id) { const it = get(id); if (it) go({ v: "item", c: it.c, id }); },
    home() { go({ v: "home" }); }, favItems() { return favs().map((id) => byId[id]).filter(Boolean).map((it) => ({ id: it.id, title: itemTitle(it), ar: previewAr(it) })); },
    toggleFav(id) { ls.set(K.favs, favs().filter((x) => x !== id)); render(); }, state: () => ({ ...view }),
  };
  window.RRWird = API;

  function init() {
    const el = root(); if (!el) return;
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", (e) => { if (e.key !== "Enter" || !e.target) return; if (e.target.id === "rw-add-input") { e.preventDefault(); el.querySelector('[data-rw="addcustom"]')?.click(); } if (e.target.id === "rw-edit-input") { e.preventDefault(); el.querySelector('[data-rw="saveedit"]')?.click(); } });
    // Shortcuts that used the old tabs open the matching Wird category.
    if (typeof window.switchAdhkarTab === "function") { const orig = window.switchAdhkarTab; window.switchAdhkarTab = function (tab) { try { orig(tab); } catch (e) {} const m = { morning: "m", evening: "e", duas: "d" }[tab]; if (m) API.openCat(m); }; }
    if (typeof window.setLanguage === "function") { const origL = window.setLanguage; window.setLanguage = function (code) { origL(code); render(); }; }
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
