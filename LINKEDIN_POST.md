# 🎨 Sketchly — ملخص المشروع ومنشورات جاهزة لـ LinkedIn

هذا الملف يحتوي على ملخص شامل لمشروع **Sketchly** ومميزاته التقنية، بالإضافة إلى **نسختين جاهزتين للنشر على LinkedIn** (بالعربية والإنجليزية) يمكنك النسخ والتعديل منهما مباشرة.

---

## 📌 ملخص المشروع (Project Summary)

**Sketchly** هو تطبيق **Whiteboard تفاعلي مفتوح المصدر** (مستوحى من تجربة Excalidraw)، مصمم للرسم الحر، تخطيط الأفكار (Mind-mapping)، رسم المخططات الهندسية (Architecture Diagrams)، والـ Wireframing، مع تركيز أساسي على **الأداء العالي (60+ FPS)**، العمل بدون إنترنت (**Local-First**)، والتعاون اللحظي بين عدة مستخدمين (**Real-Time Collaboration**).

- **Live Demo:** https://sketchly-gamma.vercel.app
- **GitHub Repository:** https://github.com/sahermohamed979/white-board

---

## ✨ أبرز المميزات (Key Features)

1. **رسم يدوي وأشكال هندسية طبيعية (Hand-Drawn Aesthetics):**
   - أشكال متجهة (مستطيلات، معين، دوائر، خطوط، أسهم) مرسومة بطابع يدوي عبر **Rough.js** مع تحكم في الخشونة والانحناء وأنماط التعبئة (`solid`, `hachure`, `cross-hatch`).
   - قلم رسم حر حساس للضغط والحركة باستخدام **perfect-freehand**.
   - أداة نصوص مدمجة داخل الـ SVG مع دعم خطوط متعددة (`sans`, `handwritten`, `mono`)، وإمكانية رفع الصور (`JPG`, `PNG`, `WebP`) مع الحفاظ على الأبعاد.

2. **تعاون لحظي متعدد المستخدمين (Real-Time Collaboration — v3):**
   - إنشاء غرف عمل فورية بروابط دعوة (`/session/[token]`).
   - عرض مؤشرات الماوس الخاصة بالمتعاونين لحظياً (**Remote Cursors**) مع أسماء المشاركين وألوان مميزة، بمعدل تحديث سريع عبر `requestAnimationFrame`.
   - بث مباشر للرسم والتعديلات، مع عداد للمشاركين، مؤقت للجلسة (30 دقيقة)، وتحكم كامل لصاحب الغرفة.

3. **روابط مشاركة للقراءة فقط (Read-Only Shareable Links — v2):**
   - مشاركة نسخة من اللوحة عبر رابط مشفر ومحدد بوقت (`/share/[token]`).
   - إمكانية استعراض اللوحة والتنقل فيها بحرية، أو حفظ نسخة منها محلياً بضغطة زر واحدة.

4. **لوحة لا نهائية وأداء فائق (Infinite Canvas & Performance):**
   - تحريك وتكبير/تصغير سلس (من `10%` إلى `500%`) مباشرة خارج دورة إعادة التصيير الخاصة بـ React (`React Render Loop`) باستخدام DOM transforms و `requestAnimationFrame`.
   - تحديد متعدد للعناصر، تحريك، حذف، ومقابض تغيير حجم من 8 نقاط، مع لوحة خصائص عائمة (Style Panel).

5. **حفظ محلي فوري وبدون إنترنت (Local-First & Time-Travel):**
   - تخزين محلي سريع داخل المتصفح عبر **Dexie.js (IndexedDB)** بدون الحاجة لتسجيل دخول إجباري.
   - نظام تراجع وإعادة (**Undo / Redo**) محسن باستخدام **Zustand + Zundo**.

6. **تخصيص المظهر ودعم كامل للغة العربية:**
   - الوضع الليلي والنهاري (**Light / Dark Mode**) عبر `next-themes` مع شبكات خلفية متعددة (`dots`, `lines`, `small-grid`, `large-grid`).
   - دعم ثنائي اللغة (**العربية RTL** و**الإنجليزية LTR**) عبر `next-intl`.
   - تصدير اللوحات بجودة عالية بصيغة **PNG** أو **SVG** عبر `html-to-image`.

7. **نتائج تدقيق الأداء (Lighthouse Mobile Audit):**
   - 🟢 **Accessibility:** `100 / 100`
   - 🟢 **Best Practices:** `96 / 100`
   - 🟢 **SEO:** `92 / 100`
   - 🟢 **Performance:** `84 / 100` (FCP: `0.8s` | CLS: `0.000`)

---

## 🛠️ التقنيات المستخدمة (Tech Stack)

- **Framework & Language:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5
- **Styling & UI:** Tailwind CSS v4, shadcn/ui, `@base-ui/react`, Lucide React
- **State & Storage:** Zustand 5, Immer, Zundo, Dexie.js 4 (IndexedDB), TanStack React Query v5
- **Canvas & Graphics:** Rough.js, `perfect-freehand`, `html-to-image`, `@use-gesture/react`
- **Realtime:** Supabase Realtime (Broadcast & Presence)
- **i18n & Validation:** `next-intl` v4 (AR/EN), `next-themes`, Zod, React Hook Form
- **Testing:** Vitest, Testing Library, Playwright

---

## 📝 بوست LinkedIn جاهز (النسخة العربية)

```text
🎨 سعيد جداً بمشاركة أحدث مشاريعي: Sketchly — تطبيق Whiteboard تفاعلي مفتوح المصدر!

الفكرة كانت بناء سبورة افتراضية سريعة وسلسة لرسم الـ Architecture Diagrams، الـ Wireframes، وتبادل الأفكار، مع تجربة رسم يدوي طبيعية ودعم كامل للعمل بدون إنترنت والتعاون اللحظي.

✨ أبرز المميزات اللي اشتغلت عليها:
• رسم يدوي وأشكال هندسية عبر Rough.js وقلم حر سلس بـ perfect-freehand
• تعاون لحظي (Real-Time) عبر Supabase Realtime مع عرض مؤشرات المشاركين وبث مباشر للرسم
• حفظ محلي فوري (Local-First) باستخدام Dexie.js (IndexedDB) + Undo/Redo عبر Zustand & Zundo
• مشاركة اللوحات بروابط قراءة فقط محددة بوقت مع إمكانية حفظها محلياً بضغطة زر
• تحريك وتكبير سلس (10% - 500%) خارج دورة React Render لضمان 60+ FPS
• دعم كامل للغتين العربية (RTL) والإنجليزية (LTR) + Light/Dark Mode
• تصدير اللوحات بصيغة PNG و SVG

⚡ نتائج الـ Lighthouse على الموبايل:
• Accessibility: 100/100
• Best Practices: 96/100
• SEO: 92/100
• Performance: 84/100 (0.000 CLS)

🛠️ Tech Stack:
Next.js 16 • React 19 • TypeScript • Tailwind CSS v4 • Zustand • Supabase Realtime • Dexie.js • Rough.js • next-intl

🔗 جرب التطبيق الآن (Live Demo):
https://sketchly-gamma.vercel.app

💻 الكود متاح Open Source على GitHub:
https://github.com/sahermohamed979/white-board

يسعدني جداً سماع آرائكم ومقترحاتكم! 👇

#NextJS #React #TypeScript #WebDevelopment #OpenSource #Frontend #Supabase #TailwindCSS #BuildInPublic
```

---

## 📝 Ready-to-Post LinkedIn Draft (English Version)

```text
🎨 Excited to share my latest open-source project: Sketchly — a high-performance, local-first virtual whiteboard!

Built for wireframing, architecture diagrams, mind-mapping, and freehand sketching, Sketchly combines hand-drawn aesthetics with smooth 60+ FPS canvas interactions and real-time multi-user collaboration.

✨ Key Highlights:
• Hand-Drawn Vector Geometry & Freehand Inking powered by Rough.js & perfect-freehand
• Real-Time Multi-User Collaboration via Supabase Realtime (live cursors, stroke streaming, room lifecycle & timer)
• Local-First Persistence with Dexie.js (IndexedDB) + optimized Undo/Redo using Zustand & Zundo
• Read-Only Shareable Links with expiration dates and one-click local import
• Infinite Canvas (10%–500% focal zoom & pan) decoupled from React's render loop via direct DOM transforms & requestAnimationFrame
• Bilingual Support (English LTR & Arabic RTL) with next-intl + Light/Dark themes
• High-quality PNG & SVG Export

⚡ Mobile Lighthouse Audit:
• Accessibility: 100/100
• Best Practices: 96/100
• SEO: 92/100
• Performance: 84/100 (0.8s FCP, 0.000 CLS)

🛠️ Tech Stack:
Next.js 16 • React 19 • TypeScript 5 • Tailwind CSS v4 • Zustand 5 • Supabase Realtime • Dexie.js • Rough.js • next-intl

🔗 Live Demo: https://sketchly-gamma.vercel.app
💻 GitHub Repo: https://github.com/sahermohamed979/white-board

Would love to hear your feedback and thoughts! 👇

#NextJS #React19 #TypeScript #WebDevelopment #OpenSource #Supabase #FrontendEngineering #BuildInPublic
```
