# نشر موقع TikLinux على Vercel

هذا الدليل يشرح خطوات إصلاح النشر (خطأ `404: DEPLOYMENT_NOT_FOUND`) وإنشاء Deployment Production جديد.

## المشكلة التي تم تشخيصها

1. **لا يوجد أي سجلات DNS للنطاق `tiklinux.live`** — لا توجد A/NS/CNAME، فالنطاق لا يعمل إطلاقاً. لهذا يعرض Vercel `DEPLOYMENT_NOT_FOUND`.
2. **لا يوجد `vercel.json`** في مشروع الموقع، فلا يعرف Vercel كيف يخدم الملفات.
3. **التطبيق خادم Express + Socket.IO يعمل باستمرار** — Vercel (نموذج serverless) لا يستطيع تشغيل `server.js` مباشرة بهذا الشكل.
4. **المجلد `vercel-site/` المحضّر** يحتوي فقط ملفات الويب الثابتة (لوحة التحكم + أدوات OBS) بدون كود الخادم.

## الحل المعتمد

مجلد **`vercel-site/`** = موقع ثابت (static) يُرفع إلى Vercel، والباك إند (خادم TikTok/Socket.IO) يبقى على مضيف آخر (Railway/Render/VPS + Cloudflare tunnel).

---

## الخطوة 1 — رفع الموقع إلى GitHub (فرع main)

المشروع الحالي ليس مستودع Git بعد، والريبو `alhbariz-web/tiklinux` خاص. ارفع محتويات `vercel-site/` إلى الفرع **main**:

```bash
cd "C:\Users\ibrah\OneDrive\Desktop\HFW 4.93\vercel-site"

git init -b main
git add .
git commit -m "Deploy TikLinux static site (dashboard + OBS tools)"

# أضف الريبو الخاص (يحتاج أنت أن تسجّل دخولك)
git remote add origin https://github.com/alhbariz-web/tiklinux.git
git push -u origin main
```

> Vercel متصل بالريبو `alhbariz-web/tiklinux` على فرع **main**. أي `git push` إلى `main` سيفعّل **Deployment تلقائي**.

---

## الخطوة 2 — إعداد مشروع Vercel (مرة واحدة)

1. افتح https://vercel.com/new
2. اختر ريبو GitHub `alhbariz-web/tiklinux`.
3. الإعدادات:
   - **Framework Preset:** `Other` (موقع ثابت — لا يوجد build).
   - **Build Command:** اتركه فارغاً.
   - **Output Directory:** `.` (الجذر — الملفات الثابتة في الجذر).
   - **Root Directory:** الجذر.
4. اضغط **Deploy**.

بعد أول نشر ناجح ستحصل على رابط مؤقت مثل `https://tiklinux-git-main-alhbariz.vercel.app` ثم:
5. في **Settings → Domains** أضف `tiklinux.live` و `www.tiklinux.live`.

---

## الخطوة 3 — إعداد DNS (نطاق tiklinux.live)

الطريقة الموصى بها (لأن Vercel يدير DNS ويصلح كل شيء تلقائياً):

**اسند nameservers للنطاق إلى Vercel** عند مسجّل النطاق:
```
ns1.vercel-dns.com
ns2.vercel-dns.com
```

أو إن كنت لا تريد تغيير الـ nameservers، أضف هذه السجلات يدوياً عند المسجّل:

| النوع | الاسم                   | القيمة                 |
|-------|-------------------------|------------------------|
| A     | tiklinux.live           | 76.76.21.21            |
| CNAME | www.tiklinux.live       | cname.vercel-dns.com   |

> الانتشار يستغرق من دقائق إلى ساعات.

---

## الخطوة 4 — ربط باك إند حي (يعرض بيانات TikTok للوحات)

أدوات OBS تعمل على **نفس المنشأ** (same-origin): تسحب `/js/socket.io.min.js` وتتصل بـ `io(location.host)`. لكي تشتغل الويدجتات مع بيانات حية من باك إند بعيد:

1. استضف خادم Express (الموجود في `server.js`) عند مضيف متصل على مدار الساعة (مثل Railway/Render أو VPS + Cloudflare).
   - حالياً لديك tunnel مؤقت: `https://pty-sublime-isolated-aug.trycloudflare.com` (يتغير عند كل تشغيل).
2. بعد الحصول على رابط ثابت، أنشئ الحزمة مع تعبئة الباك إند:
   ```bash
   BACKEND_URL=https://tiklinux-backend.your-host.com node scripts/build-vercel-site.js
   ```
   سيضيف هذا `vercel.json` يعيد توجيه (rewrite):
   - `/js/socket.io.min.js` → الباك إند
   - `/api/*` → الباك إند
   - `/socket.io/*` → الباك إند
3. أعد رفع محتويات `vercel-site/` إلى GitHub (تتحدث تلقائياً في Vercel).

---

## بنية vercel.json (الموجودة)

```json
{
  "version": 2,
  "cleanUrls": true,
  "trailingSlash": false,
  "headers": [
    { "source": "/api/(.*)", "headers": [
        { "key": "Access-Control-Allow-Origin", "value": "*" },
        { "key": "Access-Control-Allow-Methods", "value": "GET,POST,PUT,DELETE,OPTIONS" },
        { "key": "Access-Control-Allow-Headers", "value": "Content-Type,Authorization" }
    ]},
    { "source": "/(.*)", "headers": [ { "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" } ] }
  ]
}
```

عند تعيين `BACKEND_URL` يُضاف قسم `rewrites` لإعادة توجيه الاتصال اللحظي و API إلى الباك إند.

## إعادة إنشاء الحزمة

```bash
cd "C:\Users\ibrah\OneDrive\Desktop\HFW 4.93"
node scripts/build-vercel-site.js                # بدون باك إند
BACKEND_URL=https://your-host node scripts/build-vercel-site.js   # مع باك إند
```
