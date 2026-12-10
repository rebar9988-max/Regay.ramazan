# Generates src/wird-data.js — the Wird & Adhkar content — from verified, licensed sources only.
# Nothing here is written by hand except short UI titles: every Arabic dhikr is copied verbatim
# (checked by assertion) from its source, every count is stated by the cited source, and every
# Kurdish text is an unmodified published translation.
#
# Sources (download them once, then run:  python3 -I scripts/gen-wird.py <he_ku.json.gz> <uthmani.json> <bamoki.json> <hisn.json>)
#  - HadeethEnc.com Kurdish (Sorani) v2.21.0  — https://hadeethenc.com/ku  (via github.com/Younes12345698/hadeethenc-mirror @429f7bd,
#    file data/v1/hadeeths/ku-2.21.0.json.gz, sha256 d8fc955c…917d). Terms: no modification, credit HadeethEnc.com, show version.
#  - Tanzil Uthmani Quran text — tanzil.net, CC BY 3.0, verbatim only (via github.com/risan/quran-json @6523a9a, sha256 adaebb37…4b761).
#  - QuranEnc kurdish_bamoki v1.1.1 (Sorani) — quranenc.com, no modification, credit + version (same repo, sha256 96a8636f…0704).
#  - Hisn al-Muslim (Sa'id al-Qahtani), Arabic — github.com/rn0x/hisn_almuslim_json @0405ee1 (sha256 baaa876a…d072);
#    used only for one Arabic wording the hadith gives in short form and for footnote citations of Qur'anic adhkar.
import gzip, json, re, sys

he_path, uth_path, bam_path, hisn_path = sys.argv[1:5]
HE = json.load(gzip.open(he_path, "rt", encoding="utf-8"))
assert HE["version"] == "2.21.0", HE["version"]
F = {f: i for i, f in enumerate(HE["fields"])}
ROWS = {r[F["id"]]: r for r in HE["rows"]}
UTH = json.load(open(uth_path, encoding="utf-8"))
BAM = json.load(open(bam_path, encoding="utf-8"))
HISN = json.load(open(hisn_path, encoding="utf-8"))

DIAC = re.compile(r"[ً-ْٰـۖ-ۭ‌‏]")
def norm_char(c):
    c = DIAC.sub("", c)
    if c in "،,؛;.:«»\"'-()": return ""
    return {"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه"}.get(c, c)

def cut(text, start, end):
    """Return the ORIGINAL substring of text that runs from phrase `start` to phrase `end` (inclusive),
    matching phrases with diacritics ignored. Asserts a unique, present match."""
    plain, idx = [], []
    for i, ch in enumerate(text):
        c = norm_char(ch)
        if c == "" or c.isspace() and plain and plain[-1] == " ":
            continue
        plain.append(" " if c.isspace() else c); idx.append(i)
    p = "".join(plain)
    s = "".join(norm_char(c) for c in start); e = "".join(norm_char(c) for c in end)
    a = p.find(s); assert a >= 0, ("start not found", start, text[:80])
    b = p.find(e, a); assert b >= 0, ("end not found", end, text[:80])
    z = idx[b + len(e) - 1] + 1
    while z < len(text) and DIAC.match(text[z]): z += 1   # keep the last letter's harakat
    out = text[idx[a]: z]
    return out.strip(" ،,")

def he(hid):
    r = ROWS[hid]
    return r

used_he = {}
def use(hid):
    r = he(hid)
    used_he[hid] = {
        "ar": r[F["hadith_text_ar"]], "ku": r[F["hadith_text"]],
        "gar": r[F["grade_ar"]], "gku": r[F["grade"]],
        "tar": r[F["takhrij_ar"]], "tku": r[F["takhrij"]],
        "url": r[F["link"]],
    }
    return hid

def hisn_text(sec, i):
    return re.sub(r"\s+", " ", HISN[sec]["text"][i]).strip()
def hisn_note(sec, i):
    return re.sub(r"\s+", " ", HISN[sec]["footnote"][i]).strip()

used_q = {}
def quran(s, a1, a2):
    key = f"{s}:{a1}-{a2}"
    ayat = []
    for a in range(a1, a2 + 1):
        t = next(x["text"] for x in UTH[str(s)] if x["verse"] == a)
        k = next(x["text"] for x in BAM[str(s)] if x["verse"] == a)
        ayat.append([a, t, k])
    used_q[key] = {"s": s, "ayat": ayat}
    return key

ITEMS = []
def item(cat, iid, t_ku, t_ar, n, ar=None, h=None, h2=None, q=None, note=None, kun=None):
    assert ar or q
    assert h or q or note, iid
    ITEMS.append({k: v for k, v in dict(id=iid, c=cat, tk=t_ku, ta=t_ar, n=n, ar=ar, h=h, h2=h2, q=q, note=note, kun=kun).items() if v is not None})

def hisn_ar(sec, i, start=None, end=None):
    t = re.sub(r"،(?=\S)", "، ", hisn_text(sec, i).replace("*", " "))
    t = re.sub(r"\s+", " ", t).strip()
    if start: t = cut(t, start, end)
    return re.sub(r"\s+([،,])", r"\1", t).strip()

def A(hid, s, e):
    return cut(he(hid)[F["hadith_text_ar"]], s, e)

# ---- Morning ----
SM = "أذكار الصباح والمساء"; SN = "أذكار النوم"; SW = "أذكار الاستيقاظ من النوم"
item("m", "m_kursi", "ئایەتی کورسی", "آية الكرسي", 1, q=quran(2, 255, 255), note=hisn_note(SM, 1))
item("m", "m_quls", "سوورەتی ئیخلاص و فەلەق و ناس", "الإخلاص والمعوذتان", 3, q=quran(112, 1, 4) + "|" + quran(113, 1, 5) + "|" + quran(114, 1, 6), h=use("6082"))
m3 = re.sub(r"\s+([،,])", r"\1", cut(hisn_text(SM, 3), "اصبحنا واصبح الملك لله", "وعذاب في القبر"))
item("m", "m_asbahna", "زیکری بەیانیان: أصبحنا وأصبح الملك لله", "أصبحنا وأصبح الملك لله", 1, ar=m3, h=use("3008"), note=hisn_note(SM, 5))
item("m", "m_bika", "اللهم بك أصبحنا", "اللهم بك أصبحنا", 1, ar=A("5490", "اللهم بك اصبحنا", "واليك النشور"), h=use("5490"))
item("m", "m_sayyid", "سەیدولئیستیغفار", "سيد الاستغفار", 1, ar=A("5503", "اللهم انت ربي", "لا يغفر الذنوب الا انت"), h=use("5503"))
item("m", "m_fatir", "اللهم فاطر السماوات والأرض", "اللهم فاطر السماوات والأرض", 1, ar=A("3006", "اللهم فاطر", "او اجره الي مسلم"), h=use("3006"))
item("m", "m_afiya", "داوای عافیەت", "سؤال العافية", 1, ar=A("5485", "اللهم اني اسالك العافيه في الدنيا", "ان اغتال من تحتي"), h=use("5485"))
item("m", "m_hayy", "يا حي يا قيوم", "يا حي يا قيوم", 1, ar=hisn_ar(SM, 14), note=hisn_note(SM, 20), kun=1)
item("m", "m_bismillah", "بسم الله الذي لا يضر مع اسمه شيء", "بسم الله الذي لا يضر مع اسمه شيء", 3, ar=A("6093", "بسم الله الذي لا يضر", "وهو السميع العليم"), h=use("6093"))

# ---- Evening ----
e_ar = A("3008", "امسينا وامسي الملك لله", "لا شريك له") + "، " + A("3008", "له الملك وله الحمد وهو", "وعذاب في القبر")
item("e", "e_kursi", "ئایەتی کورسی", "آية الكرسي", 1, q=quran(2, 255, 255), note=hisn_note(SM, 1))
item("e", "e_quls", "سوورەتی ئیخلاص و فەلەق و ناس", "الإخلاص والمعوذتان", 3, q=quran(112, 1, 4) + "|" + quran(113, 1, 5) + "|" + quran(114, 1, 6), h="6082")
item("e", "e_amsayna", "زیکری ئێواران: أمسينا وأمسى الملك لله", "أمسينا وأمسى الملك لله", 1, ar=e_ar, h="3008")
item("e", "e_bika", "بك أمسينا", "بك أمسينا", 1, ar=A("5490", "بك امسينا وبك اصبحنا", "واليك النشور"), h="5490")
item("e", "e_sayyid", "سەیدولئیستیغفار", "سيد الاستغفار", 1, ar=A("5503", "اللهم انت ربي", "لا يغفر الذنوب الا انت"), h="5503")
item("e", "e_fatir", "اللهم فاطر السماوات والأرض", "اللهم فاطر السماوات والأرض", 1, ar=A("3006", "اللهم فاطر", "او اجره الي مسلم"), h="3006")
item("e", "e_afiya", "داوای عافیەت", "سؤال العافية", 1, ar=A("5485", "اللهم اني اسالك العافيه في الدنيا", "ان اغتال من تحتي"), h="5485")
item("e", "e_hayy", "يا حي يا قيوم", "يا حي يا قيوم", 1, ar=hisn_ar(SM, 14), note=hisn_note(SM, 20), kun=1)
item("e", "e_bismillah", "بسم الله الذي لا يضر مع اسمه شيء", "بسم الله الذي لا يضر مع اسمه شيء", 3, ar=A("6093", "بسم الله الذي لا يضر", "وهو السميع العليم"), h="6093")

# ---- After prayer ----
SUB = A(use("3791"), "سبحان الله", "سبحان الله"); HAM = A("3791", "الحمد لله", "الحمد لله"); KAB = A("3791", "والله اكبر", "والله اكبر")[2:].strip()
assert KAB.startswith("ال") or KAB.startswith("ٱل") or KAB.startswith("اللَّه") or KAB.startswith("اللَّهُ"), KAB
item("p", "p_istighfar", "ئیستیغفار (سێ جار)", "الاستغفار ثلاثا", 3, ar=A(use("10947"), "استغفر الله", "استغفر الله"), h="10947")
item("p", "p_salam", "اللهم أنت السلام", "اللهم أنت السلام", 1, ar=A("10947", "اللهم انت السلام", "والاكرام"), h="10947")
item("p", "p_mughira", "لا مانع لما أعطيت", "لا مانع لما أعطيت", 1, ar=A(use("65102"), "لا اله الا الله وحده", "منك الجد"), h="65102")
item("p", "p_zubayr", "تەهلیلی دوای نوێژ", "التهليل دبر الصلاة", 1, ar=A(use("6203"), "لا اله الا الله وحده", "ولو كره الكافرون"), h="6203")
item("p", "p_sub33", "سبحان الله", "سبحان الله", 33, ar=SUB, h=use("10948"))
item("p", "p_ham33", "الحمد لله", "الحمد لله", 33, ar=HAM, h="10948")
item("p", "p_kab33", "الله أكبر", "الله أكبر", 33, ar=KAB, h="10948")
item("p", "p_tamam", "تەواوکردنی سەد", "تمام المائة", 1, ar=A("10948", "لا اله الا الله وحده", "علي كل شيء قدير"), h="10948")
item("p", "p_aini", "اللهم أعني على ذكرك", "اللهم أعني على ذكرك", 1, ar=A(use("3518"), "اللهم اعني", "وحسن عبادتك"), h="3518")
item("p", "p_kursi", "ئایەتی کورسی", "آية الكرسي", 1, q=quran(2, 255, 255), h=use("10950"))

# ---- Sleep ----
item("n", "n_quls", "فووکردن و خوێندنی ئیخلاص و فەلەق و ناس", "النفث بالإخلاص والمعوذتين", 3, q=quran(112, 1, 4) + "|" + quran(113, 1, 5) + "|" + quran(114, 1, 6), h=use("65060"))
item("n", "n_kursi", "ئایەتی کورسی", "آية الكرسي", 1, q=quran(2, 255, 255), note=hisn_note(SN, 1))
item("n", "n_baqara", "دوو ئایەتی کۆتایی سوورەتی بەقەرە", "خواتيم سورة البقرة", 1, q=quran(2, 285, 286), h=use("6274"))
item("n", "n_bismika", "باسمك ربي وضعت جنبي", "باسمك ربي وضعت جنبي", 1, ar=A(use("6034"), "باسمك ربي", "عبادك الصالحين"), h="6034")
item("n", "n_sub33", "سبحان الله", "سبحان الله", 33, ar=SUB, h=use("6076"))
item("n", "n_ham33", "الحمد لله", "الحمد لله", 33, ar=HAM, h="6076")
item("n", "n_kab34", "الله أكبر", "الله أكبر", 34, ar=KAB, h="6076")
r6076 = he("6076")[F["hadith_text_ar"]]; assert "وَكَبِّرَا أَرْبَعًا وَثَلاَثِينَ" in r6076 or "أَرْبَعًا وَثَلاَثِينَ" in r6076
item("n", "n_atamana", "الحمد لله الذي أطعمنا وسقانا", "الحمد لله الذي أطعمنا وسقانا", 1, ar=A(use("5882"), "الحمد لله الذي اطعمنا", "ولا مؤوي"), h="5882")
item("n", "n_fatir", "اللهم فاطر السماوات والأرض", "اللهم فاطر السماوات والأرض", 1, ar=A("3006", "اللهم فاطر", "او اجره الي مسلم"), h="3006")
item("n", "n_qini", "اللهم قني عذابك", "اللهم قني عذابك", 1, ar=A(use("6167"), "اللهم قني", "عبادك"), h="6167")

# ---- Waking ----
item("w", "w_ahyana", "الحمد لله الذي أحيانا", "الحمد لله الذي أحيانا", 1, ar=hisn_ar(SW, 0), note=hisn_note(SW, 2), kun=1)
item("w", "w_afani", "الحمد لله الذي عافاني في جسدي", "الحمد لله الذي عافاني في جسدي", 1, ar=hisn_ar(SW, 1), note=hisn_note(SW, 3), kun=1)
item("w", "w_taarra", "زیکری بەخەبەرهاتن لە شەودا", "ذكر من تعارّ من الليل", 1, ar=hisn_ar(SW, 2, "لا اله الا الله وحده", "العلي العظيم"), note=hisn_note(SW, 5), kun=1)
item("w", "w_taarra_dua", "اللهم اغفر لي", "اللهم اغفر لي", 1, ar=hisn_ar(SW, 2, "اللهم اغفر لي", "اللهم اغفر لي"), note=hisn_note(SW, 5), kun=1)
item("w", "w_imran", "کۆتایی سوورەتی ئال عیمران", "خواتيم سورة آل عمران", 1, q=quran(3, 190, 200), note=hisn_note(SW, 6))
item("w", "w_istiftah", "سبحانك اللهم وبحمدك", "سبحانك اللهم وبحمدك", 1, ar=A(use("10905"), "سبحانك اللهم", "ولا اله غيرك"), h="10905")
item("w", "w_tahlil3", "لا إله إلا الله", "لا إله إلا الله", 3, ar=A("10905", "لا اله الا الله", "لا اله الا الله"), h="10905")
item("w", "w_takbir3", "الله أكبر كبيرا", "الله أكبر كبيرا", 3, ar=A("10905", "الله اكبر كبيرا", "الله اكبر كبيرا"), h="10905")
item("w", "w_audhu", "پەنا گرتن پێش خوێندن", "الاستعاذة", 1, ar=A("10905", "اعوذ بالله السميع", "ونفثه"), h="10905")

# ---- Tasbih & Istighfar ----
item("t", "t_subhan100", "سبحان الله وبحمده (سەد جار)", "سبحان الله وبحمده مائة مرة", 100, ar=A(use("5516"), "سبحان الله وبحمده", "سبحان الله وبحمده"), h="5516")
item("t", "t_tahlil100", "لا إله إلا الله وحده… (سەد جار)", "لا إله إلا الله وحده… مائة مرة", 100, ar=A(use("65905"), "لا اله الا الله", "علي كل شيء قدير"), h="65905")
item("t", "t_tahlil10", "لا إله إلا الله وحده… (دە جار)", "لا إله إلا الله وحده… عشر مرات", 10, ar=A(use("5517"), "لا اله الا الله", "علي كل شيء قدير"), h="5517")
item("t", "t_juwayriya", "سبحان الله وبحمده عدد خلقه", "سبحان الله وبحمده عدد خلقه", 3, ar=A(use("5508"), "سبحان الله وبحمده عدد", "ومداد كلماته"), h="5508")
item("t", "t_kalimatan", "دوو وشە سووک لەسەر زمان", "كلمتان خفيفتان", 1, ar=A(use("5507"), "سبحان الله العظيم", "سبحان الله وبحمده"), h="5507")
item("t", "t_baqiyat", "الباقيات الصالحات", "الباقيات الصالحات", 1, ar=A(use("5477"), "لا اله الا الله، وسبحان", "الا بالله"), h="5477")
item("t", "t_ghiras", "چێنراوەکانی بەهەشت", "غراس الجنة", 1, ar=A("3791", "سبحان الله والحمد لله", "والله اكبر"), h="3791")
item("t", "t_istighfar100", "أستغفر الله وأتوب إليه", "أستغفر الله وأتوب إليه", 100, ar=A(use("4808"), "استغفر الله واتوب اليه", "واتوب اليه"), h="4808", h2=use("4809"))
item("t", "t_hayy", "أستغفر الله الذي لا إله إلا هو الحي القيوم", "أستغفر الله الذي لا إله إلا هو الحي القيوم", 1, ar=A(use("10576"), "استغفر الله الذي", "واتوب اليه"), h="10576")
item("t", "t_radi", "رضيت بالله ربا", "رضيت بالله ربا", 1, ar=A(use("65906"), "رضيت بالله", "بمحمد رسولا"), h="65906")
item("t", "t_arabi", "ئەو وتانەی پێغەمبەر ﷺ فێری دەشتەکییەکی کرد", "كلمات علمها النبي ﷺ أعرابيا", 1, ar=A(use("6112"), "لا اله الا الله وحده", "العزيز الحكيم"), h="6112")

# ---- Salawat ----
item("s", "s_ibrahimiya", "سەڵەواتی ئیبراهیمی", "الصلاة الإبراهيمية", 1, ar=A(use("5377"), "اللهم صل علي محمد", "انك حميد مجيد، اللهم بارك علي محمد وعلي ال محمد، كما باركت علي ال ابراهيم، انك حميد مجيد"), h="5377", h2=use("65087"))

# ---- Daily duas ----
item("d", "d_home_out", "دەرچوون لە ماڵ", "الخروج من المنزل", 1, ar=A(use("3504"), "بسم الله توكلت", "الا بالله"), h="3504")
item("d", "d_manzil", "دابەزین لە شوێنێک", "نزول المنزل", 1, ar=A(use("5932"), "اعوذ بكلمات الله", "من شر ما خلق"), h="5932")
item("d", "d_safar", "نزای سەفەر", "دعاء السفر", 1, ar=A(use("6003"), "سبحان الذي سخر", "في المال والاهل والولد"), h="6003")
item("d", "d_khala", "چوونە سەر ئاو", "دخول الخلاء", 1, ar=A(use("3150"), "اللهم اني اعوذ بك من الخبث", "والخبائث"), h="3150")
item("d", "d_huda", "داوای هیدایەت و تەقوا", "سؤال الهدى والتقى", 1, ar=A(use("3596"), "اللهم اني اسالك الهدي", "والغني"), h="3596")
item("d", "d_thabbit", "يا مقلب القلوب", "يا مقلب القلوب", 1, ar=A(use("3142"), "يا مقلب القلوب", "علي دينك"), h="3142")
item("d", "d_ajz", "پەنا گرتن لە بێتوانایی و تەمەڵی", "الاستعاذة من العجز والكسل", 1, ar=A(use("5878"), "اللهم اني اعوذ بك من العجز", "لا يستجاب لها"), h="5878")
item("d", "d_zawal", "پەنا گرتن لە نەمانی نیعمەت", "الاستعاذة من زوال النعمة", 1, ar=A(use("5488"), "اللهم اني اعوذ بك من زوال", "وجميع سخطك"), h="5488")
item("d", "d_akhlaq", "پەنا گرتن لە ڕەوشتی خراپ", "الاستعاذة من منكرات الأخلاق", 1, ar=A(use("5329"), "اللهم اني اعوذ بك من منكرات", "والاهواء"), h="5329")
item("d", "d_aslamtu", "اللهم لك أسلمت", "اللهم لك أسلمت", 1, ar=A(use("3056"), "اللهم لك اسلمت", "يموتون"), h="3056")
item("d", "d_arba", "پەنا گرتن لە چوار شت", "الاستعاذة من أربع", 1, ar=A(use("3103"), "اللهم اني اعوذ بك من عذاب القبر", "المسيح الدجال"), h="3103")
item("d", "d_ighfir", "اللهم اغفر لي وارحمني", "اللهم اغفر لي وارحمني", 1, ar=A("6112", "اللهم اغفر لي", "وارزقني"), h="6112")

# Every referenced hadith must be embedded.
for it in ITEMS:
    for k in ("h", "h2"):
        if it.get(k): assert it[k] in used_he, it
ids = [i["id"] for i in ITEMS]; assert len(ids) == len(set(ids))

data = {
    "v": 1,
    "src": {
        "he": {"name": "HadeethEnc.com", "lang": "ku", "version": HE["version"], "updated": HE["updated"], "url": "https://hadeethenc.com/ku"},
        "tanzil": {"name": "Tanzil Quran Text (Uthmani)", "license": "CC BY 3.0 — verbatim", "url": "https://tanzil.net"},
        "bamoki": {"name": "QuranEnc — kurdish_bamoki", "version": "1.1.1", "url": "https://quranenc.com/ku/browse/kurdish_bamoki"},
        "hisn": {"name": "حصن المسلم — سعيد بن علي بن وهف القحطاني"},
    },
    "he": used_he, "q": used_q, "items": ITEMS,
}
js = "// GENERATED by scripts/gen-wird.py — do not edit by hand. Content: HadeethEnc.com (ku v" + HE["version"] + "), Tanzil, QuranEnc kurdish_bamoki v1.1.1, Hisn al-Muslim.\nwindow.RR_WIRD = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
assert "</script" not in js
open("src/wird-data.js", "w", encoding="utf-8").write(js)
from collections import Counter
print(len(ITEMS), "items", dict(Counter(i["c"] for i in ITEMS)), len(used_he), "hadiths", f"{len(js)/1024:.1f} KiB")
