# مساعد القناة الذكي وتحليل بياناتها العامة

يستخدم مساعد المحادثة Gemini وOpenAI API وAnthropic API عبر خادم Python محلي، ويرسل السؤال إلى المزودين الثلاثة بالتوازي للمقارنة. يرسل الموقع بيانات `CHANNEL_DATA` وسجل المحادثة إلى الخادم ثم إلى المزودين المهيئين؛ مفاتيح API لا تصل إلى المتصفح. لكل مزود مفتاح وفوترة API منفصلان، واشتراك ChatGPT لا يتضمن تلقائياً رصيد OpenAI API.

## إعداد المفاتيح

1. أنشئ مفاتيح المزودين الذين تريد استخدامهم: [Gemini](https://aistudio.google.com/apikey)، و[OpenAI API](https://platform.openai.com/api-keys)، و[Anthropic API](https://console.anthropic.com/settings/keys).
2. لتحليل بيانات القناة العامة، أنشئ مفتاحاً في Google Cloud Console، وفعّل **YouTube Data API v3** للمشروع.
3. افتح ملف `.env` في مجلد المشروع وأدخل المفتاح بعد علامة `=`، من دون علامات اقتباس:

   ```text
   GEMINI_API_KEY=
   OPENAI_API_KEY=
   ANTHROPIC_API_KEY=
   YOUTUBE_API_KEY=
   FAL_KEY=
   LONG_VIDEO_ACCESS_TOKEN=
   APP_ALLOWED_ORIGINS=
   GOOGLE_TTS_VOICE=ar-XA-Standard-A
   ```

   الصق كل مفتاح بعد اسمه، واترك مفاتيح المزودين الذين لا تستخدمهم فارغة؛ ستظهر رسالة واضحة لكل مزود غير مُهيأ. اترك `YOUTUBE_API_KEY` فارغاً إذا لم تستخدم تحليل بيانات القناة. ملف `.env` مستثنى من Git؛ لا ترسله أو ترفعه، ولا تستخدم مفاتيح سبق نشرها.
4. أوقف الخادم الحالي من نافذة الطرفية التي يعمل فيها بالضغط على `Ctrl+C`، ثم شغّله من مجلد المشروع:

   ```sh
   python3 serve.py
   ```

   يقرأ الخادم إعدادات `.env` عند بدء التشغيل، مع إعطاء الأولوية لمتغيرات البيئة المضبوطة مسبقاً. يشغّل `serve.py` خادم `ai_server.py`. إذا لم يوجد مفتاح Gemini أو YouTube في `.env`، سيطلبهما الخادم في الطرفية التفاعلية بإدخال مخفي. يلزم مفتاح واحد على الأقل من `GEMINI_API_KEY` أو `OPENAI_API_KEY` أو `ANTHROPIC_API_KEY` للمقارنة؛ وتحليل بيانات القناة العامة يحتاج `GEMINI_API_KEY` و`YOUTUBE_API_KEY`. في بيئة استضافة، خزّن المفاتيح كمتغيرات سرية ثم أعد تشغيل الخدمة.

5. افتح `http://127.0.0.1:4173`. استخدم زر **حلّل بيانات قناتي الآن** لجلب معلومات القناة العامة وأحدث 10 مقاطع ثم إنشاء توصيات.

## إنتاج فيديو طويل بالذكاء الاصطناعي

يستخدم استوديو الفيديو الطويل **Gemini** لتخطيط الفصول والمشاهد، و**fal MiniMax H3 Max** لتوليد مقاطع 480p، و**Google Cloud Text-to-Speech** للتعليق الصوتي، ثم **FFmpeg** للتجميع. لا يضمن نموذج النص إلى فيديو ثبات هوية الشخصيات ولا يستخدم صورة مرجعية للإطار السابق. النسخة الحالية لا تولّد موسيقى أو مؤثرات صوتية أو مزامنة شفاه.

1. ثبّت اعتماد Google المستخدم من مجلد المشروع:

   ```sh
   python3 -m pip install -r requirements.txt
   ```

2. فعّل **Cloud Text-to-Speech API** والفوترة في مشروع Google Cloud، ثم جهّز Application Default Credentials محلياً. للمطور المحلي استخدم Google Cloud CLI:

   ```sh
   gcloud auth application-default login
   ```

   أو اضبط `GOOGLE_APPLICATION_CREDENTIALS` ليشير إلى ملف اعتماد خدمة محفوظ خارج مجلد المشروع؛ لا ترفع ملف الاعتماد إلى Git ولا ترسله في المحادثة. تستخدم Google TTS مصادقة Google Cloud، وليس قيمة `TTS_API_KEY` الوهمية الواردة في المثال.

3. ثبّت FFmpeg و`ffprobe`، فهما مطلوبان لمزج التعليق الصوتي وتجميع MP4. على macOS مع Homebrew:

   ```sh
   brew install ffmpeg
   ```

4. أضف إلى `.env` مفتاح fal ورمز دخول محلياً طويلاً. أنشئ الرمز في الطرفية ثم ضعه في `.env`، ولا تلصقه في المحادثة:

   ```sh
   python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
   ```

   ```text
   FAL_KEY=
   LONG_VIDEO_ACCESS_TOKEN=
   GOOGLE_TTS_VOICE=ar-XA-Standard-A
   ```

   يمكن إنشاء مفتاح fal من [لوحة مفاتيح fal](https://fal.ai/dashboard/keys). يتطلب التخطيط أيضاً `GEMINI_API_KEY`. أدخلي `LONG_VIDEO_ACCESS_TOKEN` في صفحة الاستوديو من كل جهاز تريدين استخدامه.

   متغيرات `VIDEO_API_BASE_URL` و`VIDEO_API_KEY` و`TTS_API_BASE_URL` و`TTS_API_KEY` من المثال العام لا تستخدمها هذه النسخة؛ سيحذّر الخادم عنها. احذفيها من `.env` بعد إضافة الإعدادات الفعلية أعلاه.

5. شغّلي الخادم مجدداً وافتحي قسم **فيديو طويل بالذكاء الاصطناعي**. ينشئ أولاً مخططاً تحفظه الخدمة محلياً؛ لا يبدأ توليد الفيديو حتى تراجعي الخطة وتؤكدي التكلفة. يتطلب كل استئناف بعد فشل أو توقف الخادم موافقة جديدة إذا ارتفع الحد المقدّر.

وفق السعر المعروض حالياً لنموذج fal المختار، تكلفة الفيديو وحده عند 480p نحو **0.05 دولار/ثانية**؛ حد الأمان المعروض يضيف هامشاً يصل إلى 0.7 ثانية لكل مشهد (تقريباً **38.52 دولاراً لـ12 دقيقة** و**96.30 دولاراً لـ30 دقيقة**). هذه تقديرات وليست عرض سعر، ولا تشمل أحرف Google TTS، وقد تتغير الأسعار. راجعي [صفحة النموذج والتسعير](https://fal.ai/models/minimax/h3-max/text-to-video/api) قبل كل مشروع. لا يرسل الموقع مفاتيح الخدمات إلى المتصفح، ويطلب رمز دخول خاصاً قبل الوصول إلى مشاريع الفيديو.

## واجهة Vercel مع خادم Python دائم

1. استخدم جذر المستودع كـ **Root Directory / Docker build context** في Render؛ يجب أن يكون `Dockerfile` و`requirements.txt` موجودين في هذا الجذر نفسه. ينسخ Dockerfile ملف الاعتماديات من سياق البناء إلى `/app/requirements.txt` ثم يشغّل `python3 serve.py` مع FFmpeg. لا تضبط مجلد خدمة فرعياً إلا إذا نقلت ملفات Python وDockerfile و`requirements.txt` كلها إليه.
2. عند إنشاء الخدمة، أدخل أسرار `GEMINI_API_KEY` و`FAL_KEY` و`LONG_VIDEO_ACCESS_TOKEN` في Render، وأضف ملف بيانات اعتماد Google كـ **Secret File** في المسار `/etc/secrets/google-service-account.json`. اضبط `APP_ALLOWED_ORIGINS` على `https://abu3zam.vercel.app`؛ أضف نطاقات Vercel الأخرى كأصول منفصلة مفصولة بفواصل إذا احتجتها، ولا تستخدم `*`.
3. بعد نجاح النشر، انسخ أصل الخدمة الفعلي الذي يعرضه Render، ثم ضعه عبر HTTPS في `api-config.js`:

   ```js
   window.SITE_API_BASE_URL = "https://عنوان-خدمة-render-الفعلي";
   ```

   استخدم الأصل فقط دون `/api` أو مسار إضافي، ثم أعد نشر ملفات الواجهة على Vercel. عنوان الملف إعداد عام وليس سراً؛ لا تضع المفاتيح فيه.

تستخدم الواجهة هذا العنوان لكل طلبات API. إذا بقي الإعداد فارغاً على نطاق عام، ستظهر رسالة إعداد واضحة بدلاً من محاولة إرسال الطلب إلى مسار API غير موجود على Vercel.

يستخدم الخادم `gemini-4-hydrogen` افتراضياً. يمكن تغيير النموذج بواسطة `GEMINI_MODEL`، والمنفذ بواسطة `APP_PORT`. يستمع الخادم على شبكة Wi-Fi المحلية كي يمكن فتحه من الهاتف؛ لا تعرضه على الإنترنت العام دون إضافة مصادقة وحماية مناسبة.

تستخدم المقارنة افتراضياً `gpt-6.2-sol` عبر OpenAI Responses API و`claude-sonnet-5-5` عبر Anthropic Messages API. يمكن ضبط `OPENAI_MODEL` و`ANTHROPIC_MODEL` في `.env`. راجع [نماذج OpenAI](https://developers.openai.com/api/docs/models) و[نماذج Claude](https://platform.claude.com/docs/en/models/overview) قبل تغييرها.

يعتمد زر التحليل على بيانات YouTube العامة فقط، ولا يقرأ إحصاءات YouTube Studio الخاصة مثل CTR والاحتفاظ ومصادر الزيارات.
