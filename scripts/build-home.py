#!/usr/bin/env python3
"""Build the serayae.me home page, English and Arabic, from one template.

    python3 scripts/build-home.py

Writes index.html and ar/index.html. Edit copy in COPY below, never in the HTML:
both languages come from the same markup, so a section can't drift between them.
Then run `node .github/scripts/csp.js` (no inline scripts are emitted, so the
policy should not change).
"""
import html
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.join(ROOT, 'scripts', 'home')
PH = json.load(open(os.path.join(HERE, 'phosphor.json')))
COND = json.load(open(os.path.join(HERE, 'conditions.json')))
VER = '20261206h1'
PLAY = 'https://play.google.com/store/apps/details?id=com.solrasafety.app&amp;pcampaignid=web_share'
API_CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; "
           "font-src 'self'; connect-src 'self' https://serayae-api-01118af29270.herokuapp.com; object-src 'none'; base-uri 'self'; "
           "form-action 'self'; upgrade-insecure-requests")


def icon(name, weight='regular', cls=''):
    paths = ''.join(f'<path d="{d}"/>' for d in PH[name][weight])
    c = f' class="{cls}"' if cls else ''
    return f'<svg{c} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">{paths}</svg>'


AR_CAT = {'fatigue': 'الطاقة والإرهاق', 'pain': 'الألم والمفاصل والنسيج الضام', 'heart': 'القلب والدورة الدموية',
          'autoimmune': 'المناعة الذاتية', 'brain': 'الدماغ والأعصاب', 'gut': 'الجهاز الهضمي',
          'allergy': 'الحساسية والمناعة والتنفس', 'womens': 'صحة المرأة', 'hormones': 'الغدة الدرقية والسكري',
          'mental': 'الصحة النفسية', 'skin': 'الجلد'}

B = '<bdi>Serayae</bdi>'
COPY = {
 'en': dict(
  dir='ltr', other='/ar/', other_lang='ar', other_label='العربية', home='/', privacy='/privacy.html', terms='/terms.html', delete='/delete-account.html',
  title='Serayae: a private health companion for chronic illness',
  desc='Serayae understands your chronic illness, and what matters to you. A private health companion, awake day and night. Free on Android, in Arabic and English.',
  og_img='og-image.jpg',
  og_alt='Serayae. A smiling woman talks to Serayae on her phone, the plush Mint Cloud beside her, with the words: Understands your chronic illness, and what matters to you.',
  skip='Skip to content',
  nav=[('#how', 'How it works'), ('#safety', 'Safety'), ('#privacy', 'Privacy'), ('#faq', 'Questions')],
  get='Get the app', play='Get it on Google Play', wl='iPhone? Get one email when it’s out.',
  h1='Serayae understands your chronic illness, <span class="acc">and what matters to&nbsp;you.</span>',
  lead='A private health companion, awake day and night. It turns one sentence into proof your doctor can read, and reaches your people in three seconds.',
  say_h='Say it once.',
  say_p='Tell Serayae what happened, in your own words. It logs the symptom, the medicine and the time, on the right day.',
  say_note='Typing is free. Talking out loud is part of Serayae Plus.',
  say_text='Migraine since lunch. I took my sumatriptan, and slept badly.',
  logged=[('Lightning', '#FDE3D6', '#8A3D12', 'Migraine', 'Severe · since 1:00 PM'),
          ('Pill', '#DFE7FB', '#2F4F9A', 'Sumatriptan 50 mg', 'taken 1:10 PM'),
          ('Moon', '#EFE9FB', '#4B3A8A', 'Sleep', '5 h 12 m · from your watch')],
  logged_label='Logged',
  proof_h='Walk in with proof.',
  proof_p='Thirty days of taps become three pages your doctor can read in a minute, in Arabic or English.',
  facts=[('9', 'headache days this month, up from 5'), ('26/30', 'doses taken'), ('1st', 'thing on the page: your allergy')],
  proof_fine='Recorded observations, not a diagnosis.',
  report='report-en', report_alt='Sample Doctor Visit report for a fictional patient: a month of headache days, doses and sleep on one page.',
  sample='Sample report · fictional patient',
  safe_h='Your people, three seconds away.',
  safe_p='Hold SOS for three seconds. The people you chose get your live location, and a private link for 24 hours.',
  phones=[('sos-sent-en', 'Hold SOS, 3 seconds', 'A pocket can’t send it.', 'The SOS screen after sending: safety contacts and their status, a recording indicator, and the call button.'),
          ('sos-shake-en', 'Or shake it', 'Five seconds to cancel.', 'A five-second countdown after a shake, with a large Cancel button.'),
          ('sos-offline-en', 'No signal?', 'Text them in one tap.', 'No connection screen with a one-tap text to safety contacts.'),
          ('track-en', 'Followed live', 'A private link, for 24 hours.', 'The live tracking page a safety contact opens, with a map and the last known position.')],
  safe_note='Serayae isn’t an emergency service. If you’re in danger, call your local emergency number. In the app, the call button uses the number for your region; these screens show 112.',
  pace_h='Plan the day around your energy.',
  pace_p='A one-tap morning check-in sets today’s points. A short night or a low HRV from your watch takes a little off, and every rest break gives some back.',
  pace_fine='Sleep and HRV are read on your phone from Apple Health or Health Connect, only if you connect them.',
  for_h='Made for life with a long-term condition.',
  for_cards=[('Living with a chronic illness', 'Log flares, medicines and sleep in a sentence, and see how this month compares with the last.'),
             ('Still looking for a diagnosis', 'Keep a dated record of what happens, so the next appointment starts from facts, not memory.'),
             ('Looking out for someone', 'Be one of their safety contacts. Their SOS reaches your phone, with their live location for 24 hours.')],
  cond='50 conditions in 11 groups, from migraine and type 2 diabetes to lupus, POTS and long COVID. Groups for each one, where people post anonymously.',
  cond_more='See all 50 conditions',
  priv_h='Your health stays yours.',
  priv=[('LockSimple', 'Encrypted on the way to our servers. Your Serayae AI messages are encrypted in our database too.'),
        ('ShieldCheck', 'Never sold, and never used to train AI models.'),
        ('HandHeart', 'Your safety contacts see your SOS and your location, never your health.'),
        ('Lifebuoy', 'A message that sounds like a crisis never goes to the AI. Serayae answers it with help lines.'),
        ('Trash', 'Delete your account in the app, and your data goes with it.')],
  priv_more='Read the Privacy Policy',
  plans_h='Free, with one paid extra.',
  free_t='Free', free=['Text chat with Serayae AI', 'Symptoms, medicines and sleep', 'Doctor reports in Arabic or English', 'Pacing and groups', 'SOS and safety contacts'],
  plus_t='Serayae Plus', plus=['Everything in Free', 'Voice calls with Serayae AI, day or night', 'Monthly or yearly, at your app store’s price'],
  faq_h='Questions people ask',
  faq=[('Who is Serayae for?', 'Adults living with a long-term condition, with or without a diagnosis, and the people who look out for them. Accounts are for people aged 18 and over.'),
       ('Is Serayae a doctor?', 'No. Serayae AI can make mistakes, and it doesn’t diagnose or treat. It helps you record what happened and prepare for your appointment. Your doctor decides.'),
       ('What does it cost?', 'Text chat, logging, doctor reports, pacing, groups and SOS are free. Voice calls with Serayae AI are part of Serayae Plus, monthly or yearly, at the price your app store shows.'),
       ('Does it work in Arabic?', 'Yes. The app, Serayae AI and the doctor report all work in Arabic and English.'),
       ('Will someone come when I press SOS?', 'Serayae alerts the people you chose, with your live location, and where available asks verified helpers nearby. It can’t promise anyone will come. If you’re in danger, call your local emergency number first.'),
       ('Who can see my health information?', 'You. Your safety contacts never see it, and our staff tools are built so they can’t. You choose when to share a report.'),
       ('Where is my data kept?', 'On servers in the European Union (Ireland). The <a href="/privacy.html">Privacy Policy</a> names every company that handles it, and what each one receives.')],
  close_h='Start tonight.',
  close_p='Free on Android today. iPhone is on its way.',
  foot=[('Privacy', '/privacy.html'), ('Terms', '/terms.html'), ('Delete account', '/delete-account.html')],
  foot_em='Serayae isn’t an emergency service. If you’re in danger, call your local emergency number.',
 ),
 'ar': dict(
  dir='rtl', other='/', other_lang='en', other_label='English', home='/ar/', privacy='/privacy-ar.html', terms='/terms-ar.html', delete='/delete-account-ar.html',
  title='Serayae: رفيق صحي خاص للحالات المزمنة',
  desc='يفهم Serayae الحالة المزمنة، وما يهمّ فعلًا. رفيق صحي خاص، ليلًا ونهارًا. مجاني على Android، بالعربية والإنجليزية.',
  og_img='og-image-ar.jpg',
  og_alt='Serayae. امرأة مبتسمة تتحدث مع Serayae على هاتفها، وبجانبها السحابة النعناعية، مع عبارة: يفهم الحالة المزمنة، وما يهمّ فعلًا.',
  skip='الانتقال إلى المحتوى',
  nav=[('#how', 'طريقة العمل'), ('#safety', 'الأمان'), ('#privacy', 'الخصوصية'), ('#faq', 'أسئلة')],
  get='تنزيل التطبيق', play='التنزيل من <bdi>Google Play</bdi>', wl='نسخة <bdi>iPhone</bdi>: رسالة بريد واحدة عند صدورها.',
  h1=f'يفهم {B} الحالة المزمنة، <span class="acc">وما يهمّ&nbsp;فعلًا.</span>',
  lead='رفيق صحي خاص، ليلًا ونهارًا. جملة واحدة تصبح دليلًا يقرؤه الطبيب، وجهات الأمان على بُعد ٣ ثوانٍ.',
  say_h='جملة واحدة تكفي.',
  say_p=f'ما حدث، بالكلمات المعتادة. ويسجّل {B} العَرَض والدواء والوقت، في اليوم الصحيح.',
  say_note='الكتابة مجانية. والحديث بالصوت جزء من <bdi>Serayae Plus</bdi>.',
  say_text='صداع نصفي من الظهر. أخذتُ دواء الصداع، والنوم كان سيئًا.',
  logged=[('Lightning', '#FDE3D6', '#8A3D12', 'صداع نصفي', 'شديد · منذ ١:٠٠ م'),
          ('Pill', '#DFE7FB', '#2F4F9A', '<bdi>Sumatriptan 50 mg</bdi>', 'الجرعة ١:١٠ م'),
          ('Moon', '#EFE9FB', '#4B3A8A', 'النوم', '٥ س ١٢ د · من الساعة الذكية')],
  logged_label='تم التسجيل',
  proof_h='زيارة الطبيب، ومعها الدليل.',
  proof_p='ثلاثون يومًا من اللمسات تصبح ثلاث صفحات يقرؤها الطبيب في دقيقة، بالعربية أو الإنجليزية.',
  facts=[('٩', 'أيام صداع هذا الشهر، كانت ٥'), ('٢٦/٣٠', 'جرعة مأخوذة'), ('أولًا', 'الحساسية في رأس الصفحة')],
  proof_fine='ملاحظات مسجّلة، وليست تشخيصًا.',
  report='report-ar', report_alt='نموذج تقرير زيارة الطبيب ببيانات خيالية: أيام الصداع والجرعات والنوم لشهر في صفحة واحدة.',
  sample='نموذج تقرير · بيانات خيالية',
  safe_h='جهات الأمان على بُعد ٣ ثوانٍ.',
  safe_p='ضغطة مطوّلة على زر الاستغاثة لمدة ٣ ثوانٍ، فيصل الموقع المباشر إلى جهات الأمان المختارة، مع رابط خاص لمدة ٢٤ ساعة.',
  phones=[('sos-sent-ar', 'ضغط مطوّل ٣ ثوانٍ', 'الجيب لا يرسله بالخطأ.', 'شاشة نداء الاستغاثة بعد الإرسال: جهات الأمان وحالتها، ومؤشر التسجيل، وزر الاتصال.'),
          ('sos-shake-ar', 'أو هزّ الهاتف', 'خمس ثوانٍ للإلغاء.', 'عدّ تنازلي لخمس ثوانٍ بعد هزّ الهاتف، مع زر إلغاء كبير.'),
          ('sos-offline-ar', 'لا توجد شبكة؟', 'رسالة نصية بلمسة واحدة.', 'شاشة انقطاع الاتصال مع رسالة نصية بلمسة واحدة إلى جهات الأمان.'),
          ('track-ar', 'متابعة مباشرة', 'رابط خاص لمدة ٢٤ ساعة.', 'صفحة المتابعة المباشرة التي تفتحها جهة الأمان، مع الخريطة وآخر موقع معروف.')],
  safe_note=f'{B} ليس خدمة طوارئ. عند الخطر، الاتصال برقم الطوارئ المحلي. زر الاتصال في التطبيق يستخدم رقم الطوارئ للمنطقة الحالية، والشاشات هنا تعرض 112.',
  pace_h='خطة اليوم على قدر الطاقة.',
  pace_p='تسجيل صباحي بلمسة واحدة يحدّد نقاط اليوم. الليلة القصيرة أو <bdi>HRV</bdi> المنخفض من الساعة الذكية ينقصان منها قليلًا، وكل استراحة تعيد بعضها.',
  pace_fine='يُقرأ النوم و <bdi>HRV</bdi> على الهاتف من <bdi>Apple Health</bdi> أو <bdi>Health Connect</bdi>، فقط عند ربطهما.',
  for_h='صُمّم للحياة مع حالة مزمنة.',
  for_cards=[('مع حالة مزمنة', 'تسجيل النوبات والأدوية والنوم بجملة واحدة، ومقارنة هذا الشهر بالشهر السابق.'),
             ('في انتظار التشخيص', 'سجل مؤرَّخ لما يحدث، لتبدأ الزيارة القادمة من الوقائع لا من الذاكرة.'),
             ('رعاية شخص عزيز', 'عند الانضمام إلى جهات الأمان، يصل نداء الاستغاثة إلى الهاتف مع الموقع المباشر لمدة ٢٤ ساعة.')],
  cond='٥٠ حالة في ١١ مجموعة، من الصداع النصفي والسكري من النوع الثاني إلى الذئبة ومتلازمة تسرّع القلب الوضعي (<bdi>POTS</bdi>) وكوفيد طويل الأمد. ولكل حالة مجموعة للنشر باسم مجهول.',
  cond_more='كل الحالات الخمسين',
  priv_h='البيانات الصحية تبقى خاصة.',
  priv=[('LockSimple', 'تشفير في الطريق إلى خوادمنا، ورسائل <bdi>Serayae AI</bdi> مشفّرة في قاعدة البيانات أيضًا.'),
        ('ShieldCheck', 'لا بيع للبيانات أبدًا، ولا استخدام لها في تدريب نماذج الذكاء الاصطناعي.'),
        ('HandHeart', 'جهات الأمان ترى نداء الاستغاثة والموقع، ولا ترى المعلومات الصحية أبدًا.'),
        ('Lifebuoy', 'الرسالة التي توحي بأزمة لا تصل إلى الذكاء الاصطناعي أبدًا، والرد عليها يكون بأرقام المساعدة.'),
        ('Trash', 'حذف الحساب من التطبيق يحذف البيانات معه.')],
  priv_more='قراءة سياسة الخصوصية',
  plans_h='مجاني، مع إضافة واحدة مدفوعة.',
  free_t='مجاني', free=['محادثة نصية مع <bdi>Serayae AI</bdi>', 'الأعراض والأدوية والنوم', 'تقارير الطبيب بالعربية أو الإنجليزية', 'خطة الطاقة والمجموعات', 'نداء الاستغاثة وجهات الأمان'],
  plus_t='<bdi>Serayae Plus</bdi>', plus=['كل ما في الخطة المجانية', 'مكالمات صوتية مع <bdi>Serayae AI</bdi>، ليلًا أو نهارًا', 'شهريًا أو سنويًا، بسعر المتجر'],
  faq_h='أسئلة شائعة',
  faq=[(f'لمن صُمّم {B}؟', 'للحياة مع حالة مزمنة، بتشخيص أو قبل التشخيص، ولرعاية شخص عزيز. الحساب متاح من عمر ١٨ عامًا فأكثر.'),
       (f'هل {B} طبيب؟', 'لا. قد يخطئ <bdi>Serayae AI</bdi>، ولا يشخّص ولا يعالج. دوره تسجيل ما حدث والتحضير لموعد الطبيب. والقرار للطبيب.'),
       ('كم التكلفة؟', 'المحادثة النصية والتسجيل وتقارير الطبيب وخطة الطاقة والمجموعات ونداء الاستغاثة كلها مجانية. والمكالمات الصوتية مع <bdi>Serayae AI</bdi> جزء من <bdi>Serayae Plus</bdi>، شهريًا أو سنويًا، بالسعر الظاهر في متجر التطبيقات.'),
       ('هل يعمل بالعربية؟', 'نعم. التطبيق كاملًا، ومعه <bdi>Serayae AI</bdi> وتقرير الطبيب، بالعربية والإنجليزية.'),
       ('هل سيحضر أحد عند نداء الاستغاثة؟', 'يصل التنبيه إلى جهات الأمان المختارة مع الموقع المباشر، ويُطلب من مساعدين موثَّقين قريبين حيث يتوفر ذلك. ولا يمكن ضمان حضور أحد. عند الخطر، الاتصال برقم الطوارئ المحلي أولًا.'),
       ('من يرى المعلومات الصحية؟', 'المعلومات الصحية خاصة بالحساب وحده. جهات الأمان لا تراها أبدًا، وأدوات فريق العمل مصممة بحيث لا تصل إليها. ومشاركة التقرير قرار شخصي.'),
       ('أين تُحفظ البيانات؟', 'على خوادم في الاتحاد الأوروبي (أيرلندا). وتذكر <a href="/privacy-ar.html">سياسة الخصوصية</a> كل شركة تتعامل معها وما تتلقاه كل واحدة.')],
  close_h='البداية الليلة.',
  close_p='مجاني على <bdi>Android</bdi> الآن. ونسخة <bdi>iPhone</bdi> في الطريق.',
  foot=[('الخصوصية', '/privacy-ar.html'), ('الشروط', '/terms-ar.html'), ('حذف الحساب', '/delete-account-ar.html')],
  foot_em=f'{B} ليس خدمة طوارئ. عند الخطر، الاتصال برقم الطوارئ المحلي.',
 ),
}


def attr(s):
    return html.escape(s, quote=True)


def cond_list(lang):
    out = []
    for c in COND:
        label = AR_CAT[c['key']] if lang == 'ar' else html.escape(c['label'])
        names = ' · '.join(html.escape(n) for n in c['names'])
        if lang == 'ar':
            names = f'<bdi dir="ltr">{names}</bdi>'
        out.append(f'<div><b>{label}</b><span>{names}</span></div>')
    return ''.join(out)


def head(t, lang):
    url = 'https://serayae.me' + t['home']
    return f'''<!DOCTYPE html>
<html lang="{lang}" dir="{t['dir']}">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="{API_CSP}" data-csp="sprint4">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>{t['title']}</title>
<meta name="description" content="{attr(t['desc'])}" />
<meta name="robots" content="index,follow" />
<meta name="theme-color" content="#0E1D18" />
<link rel="icon" href="/favicon.ico?v=2" sizes="32x32" />
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
<link rel="manifest" href="/site.webmanifest" />
<link rel="canonical" href="{url}" />
<link rel="alternate" hreflang="en" href="https://serayae.me/" />
<link rel="alternate" hreflang="ar" href="https://serayae.me/ar/" />
<link rel="alternate" hreflang="x-default" href="https://serayae.me/" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Serayae" />
<meta property="og:title" content="{attr(t['title'])}" />
<meta property="og:description" content="{attr(t['desc'])}" />
<meta property="og:url" content="{url}" />
<meta property="og:image" content="https://serayae.me/{t['og_img']}" />
<meta property="og:image:type" content="image/jpeg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="{attr(t['og_alt'])}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image:alt" content="{attr(t['og_alt'])}" />
<link rel="preload" href="/fonts/v5/{'cairo-arabic' if lang == 'ar' else 'hanken-grotesk-latin'}-wght-normal.woff2" as="font" type="font/woff2" crossorigin />
<link rel="preload" href="/media/home/hero-1600.webp" as="image" imagesrcset="/media/home/hero-900.webp 900w, /media/home/hero-1600.webp 1600w" imagesizes="100vw" />
<link rel="stylesheet" href="/css/v5.css?v={VER}" />
<link rel="stylesheet" href="/css/home.css?v={VER}" />
</head>
'''


def page(lang):
    t = COPY[lang]
    ar = lang == 'ar'
    play_btn = lambda cls: f'<a class="btn {cls}" href="{PLAY}">{icon("GooglePlayLogo", "fill")}{t["play"]}</a>'
    ctas = lambda cls: f'<div class="ctas">{play_btn(cls)}<a class="tlink" href="#waitlist">{t["wl"]}</a></div>'
    nav = ''.join(f'<a href="{h}">{x}</a>' for h, x in t['nav'])
    logged = ''.join(
        f'<li><span class="ic" style="background:{bg};color:{fg}">{icon(ic, "fill")}</span>'
        f'<span><b>{a}</b><span class="dt">{b}</span></span><span class="ok" title="{attr(t["logged_label"])}">{icon("Check")}</span></li>'
        for ic, bg, fg, a, b in t['logged'])
    facts = ''.join(f'<li><b>{a}</b><span>{b}</span></li>' for a, b in t['facts'])
    phones = ''.join(
        f'<figure class="phone"><div class="frame"><img src="/media/home/{img}-600.webp" width="600" height="1298" loading="lazy" decoding="async" alt="{attr(alt)}"></div>'
        f'<figcaption><b>{a}</b><span>{b}</span></figcaption></figure>'
        for img, a, b, alt in t['phones'])
    cards = ''.join(f'<div class="card"><h3 class="d3">{a}</h3><p>{b}</p></div>' for a, b in t['for_cards'])
    plist = ''.join(f'<li>{icon(ic)}<span>{x}</span></li>' for ic, x in t['priv'])
    li = lambda xs: ''.join(f'<li>{icon("Check")}<span>{x}</span></li>' for x in xs)
    faq = ''.join(f'<details><summary><span>{q}</span>{icon("Plus")}</summary><p>{a}</p></details>' for q, a in t['faq'])
    foot = ''.join(f'<a href="{h}">{x}</a>' for x, h in t['foot'])
    pace = open(os.path.join(HERE, f'pace-{lang}.frag'), encoding='utf-8').read()
    dialog = open(os.path.join(HERE, f'dialog-{lang}.frag'), encoding='utf-8').read()

    return head(t, lang) + f'''<body class="v5 hm" dir="{t['dir']}">
<a class="skip" href="#main">{t['skip']}</a>
<header class="nav"><div class="wrap">
<a class="brand" href="{t['home']}"><img src="/media/v5/app-icon.png" alt="" width="32" height="32"><span dir="ltr">Serayae</span></a>
<nav class="links" aria-label="{'الأقسام' if ar else 'Sections'}">{nav}</nav>
<a class="lang" href="{t['other']}" hreflang="{t['other_lang']}" lang="{t['other_lang']}">{t['other_label']}</a>
<a class="btn btn-light btn-sm" href="{PLAY}">{t['get']}</a>
</div></header>
<main id="main">

<section class="hero"><div class="hero-in">
<picture><img src="/media/home/hero-1600.webp" srcset="/media/home/hero-900.webp 900w, /media/home/hero-1600.webp 1600w" sizes="100vw" width="1600" height="1097" alt="" fetchpriority="high"></picture>
<div class="hero-copy"><div class="wrap"><div class="inner">
<h1 class="d1">{t['h1']}</h1>
<p class="lead">{t['lead']}</p>
{ctas('btn-light')}
</div></div></div>
</div></section>

<section class="sec" id="how"><div class="wrap split">
<div class="stack rv"><h2 class="d2">{t['say_h']}</h2><p class="lead">{t['say_p']}</p><p class="small">{t['say_note']}</p></div>
<div class="demo rv"><img class="cloud" src="/media/home/cloud-400.webp" width="357" height="392" alt="" loading="lazy">
<p class="bubble"><span class="sr">{t['say_text']}</span><span aria-hidden="true" data-type>{t['say_text']}</span><span class="caret"></span></p>
<ul class="logged" aria-label="{attr(t['logged_label'])}">{logged}</ul></div>
</div></section>

<section class="sec" id="doctor" style="padding-top:0"><div class="wrap split">
<div class="paper rv"><img src="/media/home/{t['report']}-1100.webp" srcset="/media/home/{t['report']}-700.webp 700w, /media/home/{t['report']}-1100.webp 1100w" sizes="(max-width:900px) 92vw, 540px" width="1100" height="1556" loading="lazy" decoding="async" alt="{attr(t['report_alt'])}"></div>
<div class="rv"><h2 class="d2">{t['proof_h']}</h2><p class="lead" style="margin-top:20px">{t['proof_p']}</p><ul class="facts">{facts}</ul><p class="small" style="margin-top:18px">{t['proof_fine']}</p></div>
</div></section>

<section class="sec dark" id="safety"><div class="wrap">
<div class="stack rv"><h2 class="d2">{t['safe_h']}</h2><p class="lead">{t['safe_p']}</p></div>
<div class="phones" role="region" tabindex="0" aria-label="{'شاشات نداء الاستغاثة' if ar else 'SOS screens'}">{phones}</div>
<p class="note">{t['safe_note']}</p>
</div></section>

<section class="sec"><div class="wrap split">
<div class="pace-panel rv"><div class="pace-im">{pace}</div></div>
<div class="stack rv"><h2 class="d2">{t['pace_h']}</h2><p class="lead">{t['pace_p']}</p><p class="small">{t['pace_fine']}</p></div>
</div></section>

<section class="sec" style="padding-top:0"><div class="wrap">
<h2 class="d2 rv">{t['for_h']}</h2>
<div class="cards">{cards}</div>
<div class="conds"><p>{t['cond']}</p><details><summary>{t['cond_more']}</summary><div class="cg">{cond_list(lang)}</div></details></div>
</div></section>

<section class="sec" id="privacy" style="padding-top:0"><div class="wrap split">
<div class="shot rv"><img src="/media/home/portrait-1000.webp" srcset="/media/home/portrait-600.webp 600w, /media/home/portrait-1000.webp 1000w" sizes="(max-width:900px) 92vw, 540px" width="1000" height="1371" loading="lazy" decoding="async" alt=""></div>
<div class="rv"><h2 class="d2">{t['priv_h']}</h2><ul class="plist">{plist}</ul><a class="more" href="{t['privacy']}">{t['priv_more']}</a></div>
</div></section>

<section class="sec" id="faq" style="padding-top:0"><div class="wrap">
<h2 class="d2 rv">{t['plans_h']}</h2>
<div class="plans"><div class="plan"><h3 class="d3">{t['free_t']}</h3><ul>{li(t['free'])}</ul></div><div class="plan plus"><h3 class="d3">{t['plus_t']}</h3><ul>{li(t['plus'])}</ul></div></div>
<div class="faq"><h3 class="d3" style="margin-bottom:12px">{t['faq_h']}</h3>{faq}</div>
</div></section>

<section class="sec dark close"><div class="wrap">
<img class="cloud" src="/media/home/cloud-400.webp" width="357" height="392" alt="" loading="lazy">
<h2 class="d1">{t['close_h']}</h2>
<p class="lead">{t['close_p']}</p>
{ctas('btn-light')}
</div></section>
</main>
<footer class="foot"><div class="wrap">{foot}<a href="mailto:team@serayae.me"><bdi>team@serayae.me</bdi></a><span class="copy">© {'٢٠٢٦' if ar else '2026'} <bdi>Serayae</bdi></span><span class="em">{t['foot_em']}</span></div></footer>
{dialog}
<script src="/js/main.js?v={VER}"></script>
<script src="/js/home.js?v={VER}"></script>
</body>
</html>
'''


if __name__ == '__main__':
    for lang, path in (('en', 'index.html'), ('ar', 'ar/index.html')):
        with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as f:
            f.write(page(lang))
        print('wrote', path)
