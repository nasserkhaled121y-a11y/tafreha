/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

// High payload limits to allow base64 audio transfer of local records
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// Setup Gemini API client safely with lazy checks
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === 'MY_GEMINI_API_KEY') {
      throw new Error('GEMINI_API_KEY_MISSING');
    }
    geminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return geminiClient;
}

// Extraction API Endpoint
app.post('/api/extract', async (req, res) => {
  try {
    const { audio, mimeType, fileName } = req.body;

    if (!audio) {
      return res.status(400).json({ success: false, error: 'لم يتم استلام أي ملف صوتي.' });
    }

    let client: GoogleGenAI;
    try {
      client = getGeminiClient();
    } catch (e: any) {
      if (e.message === 'GEMINI_API_KEY_MISSING') {
        return res.status(400).json({
          success: false,
          error: 'مفتاح API الخاص بـ Gemini غير مُهيّأ. يرجى إعداد مفتاح GEMINI_API_KEY في لوحة الإعدادات (Secrets) بـ Google AI Studio للمواصلة.',
        });
      }
      return res.status(500).json({ success: false, error: e.message || 'حدث خطأ في إنشاء عميل الذكاء الاصطناعي.' });
    }

    // Strip header if present
    let base64Data = audio;
    if (audio.includes(',')) {
      base64Data = audio.split(',')[1];
    }

    const audioPart = {
      inlineData: {
        data: base64Data,
        mimeType: mimeType || 'audio/webm',
      },
    };

    const userExplicitLettersStr = 'د ح ه ع ق ص س ي ب ل ا ن م ك ط و ر';

    const systemInstruction = `
أنت محلل ومفرغ تسجيلات صوتية لمرور الهيئة السعودية محترف ودقيق للغاية. مهمتك الأساسية والقصوى هي استماع كامل الملف الصوتي من البداية وحتى النهاية، وبذل أقصى مجهود لاستخراج جميع لوحات السيارات المذكورة في التسجيل بالكامل دون استثناء أو إغفال أو تجاهل لأي لوحة تم نطقها في المقطع الصوتي مهما كانت سريعة أو خافتة.

شروط وقواعد هامة وخطيرة للاستخراج:
1. استخراج كامل وشامل (CRITICAL ZERO-OMISSION POLICY):
   - يجب تتبع التسجيل الصوتي ثانية بثانية وثانية تلو الأخرى واستخراج كافة اللوحات المذكورة فيه من أول ثانية إلى آخر ثانية. إذا كان الملف الصوتي يحتوي على لوحتين أو ثلاث أو عشر لوحات أو أكثر، فيجب إرجاعها جميعاً وبلا استثناء في مصفوفة (plates).
   - لا تكتفي أبداً باستخراج اللوحة الأولى فقط أو جزء من اللوحات وتتجاهل الباقي. استخرج كل لوحة نطقها المتحدث بالتفصيل حتى لو كان المتحدث سريعاً أو المقطع يحتوي على ضوضاء خلفية.
   - إذا تم ذكر سيارة أو لقطة، فقم باستخراج لوحتها فوراً. جودة وموثوقية النظام تعتمد على عدم إغفال أو سقوط أي سيارة في الشيت.

2. اللوحة (plate) والتدقيق الصوتي اللغوي والشمولية:
   - يجب أن تتكون اللوحة من الحروف العربية والأرقام متصلة بالكامل بدون أي مسافات، شرطات، أو فواصل على الإطلاق (مثال: 'حكا9053' أو 'دحا1234').
   - تتكون عادة من: (3 حروف عربية) تلتها مباشرة (4 أرقام إنجليزية/عادية 0-9).
   - الحروف المسموح بها في لوحات السيارات السعودية ومطابقتها هي فقط الحروف السبعة عشر التالية: [ ${userExplicitLettersStr} ].
   - قاعدة الشمولية الكلية: حتى لو تكلم المتحدث بسرعة أو نطق حرفاً قريباً أو شككت في مطابقة الحروف 100%، يرجى استخراجها وتخمينها بأفضل شكل مرجح وإدراجها فوراً في المصفوفة بدلاً من إغفالها أو تجاهلها. يُفضل بالتأكيد ظهور لوحة مشكوك فيها يقوم المستخدم بتعديلها يدوياً بنقرة زر في الجدول، على أن تسقُط المركبة نهائياً من التقرير.
   
   ⚠️ توجيهات هامة لمنع التداخل والخلط بين الحروف المتشابهة في اللهجة المحكية:
     * الكاف (ك) والقاف (ق): دقق جداً لتفادي الارتجال والخلط بينهما.
     * الميم (م) والنون (ن): دقق في مخرج الحرف وغنته ونهاية الكلمة لتفادي الارتجال بينهما.
     * الهاء (هـ) والياء (يـ) في اللهجة المرورية السعودية: 
       - ينطق المتحدثون حرف الهاء بصوت "هاه" أو "هيه" أو "ها". إذا سمعت "هيه/هاه/ها" ينطقها المتحدث كحرف، فالمقصود يقيناً هو حرف "هـ".
       - ينطق المتحدثون حرف الياء بصوت "يه". إذا سمعت "يه" واضحة ينطقها المتحدث كحرف، فالمقصود يقيناً هو حرف "ي".
       - انتبه جيداً لهذا التمييز لتتجنب التبديل الخاطئ بين الهاء (هـ) والياء (يـ).

3. نوع السيارة (type) - شريطة التصريح الصريح:
   - احرص على تتبع ما يقوله المتحدث تماماً: إذا نطق المتحدث صراحةً اسم أو نوع لمركبة (مثل: ملاكي، نقل، دباب، ونيت، دينا، ميكروباص، تاكسي، تريلا، فان، باص)، فاكتبه في الحقل "type".
   - إذا لم يذكر المتحدث نوع المركبة بلسانه إطلاقاً في التسجيل الخاص باللوحة، فلا تفرضه ولا تكتب "ملاكي" ولا تخمن شيئاً من تلقاء نفسك؛ ضع حقل النوع كسلسلة نصية فارغة تماماً "".

يرجى إتقان التحويل للأرقام العادية (0-9) حتى لا تُرجع أرقاماً هندية أو فراغات.
قم بتحليل الملف المرفوع بعناية فائقة، وأرجع النتيجة دائماً على هيئة قائمة بصيغة JSON تحتوي على مصفوفة اللوحات المستخرجة بالكامل.
`;

    const promptText = 'قم بتحليل كامل التسجيل واستخراج كافة بلاغات المركبات ولوحاتها المذكورة طوال المقطع بأكمله دون تجاهل أو تبسيط لأي منها. تأكد من إدراج جميع اللوحات.';

    const response = await client.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [audioPart, { text: promptText }],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            plates: {
              type: Type.ARRAY,
              description: 'قائمة لوحات السيارات المكتشفة في التسجيل الصوتي',
              items: {
                type: Type.OBJECT,
                properties: {
                  plate: {
                    type: Type.STRING,
                    description: 'اللوحة مكونة من 7 قيم متراصة تماماً (3 حروف و 4 أرقام) بدون مسافات، مثال: حكا9053',
                  },
                  type: {
                    type: Type.STRING,
                    description: 'نوع السيارة مثل ملاكي، نقل، دباب، ونيت، دينا، ميكروباص، تاكسي، تريلا، فان، باص',
                  },
                  confidence: {
                    type: Type.NUMBER,
                    description: 'مستوى الثقة في الاستخراج كنسبة مئوية أو قيمة من 0 إلى 1',
                  },
                  transcript: {
                    type: Type.STRING,
                    description: 'الجزء النصي الذي قيل في الصوت عن هذه المركبة أو اللوحة للاستشهاد به',
                  },
                },
                required: ['plate', 'type', 'confidence', 'transcript'],
              },
            },
          },
          required: ['plates'],
        },
      },
    });

    const textOutput = response.text;
    if (!textOutput) {
      return res.status(200).json({ success: true, plates: [] });
    }

    const parsed = JSON.parse(textOutput.trim());
    return res.status(200).json({
      success: true,
      plates: parsed.plates || [],
    });

  } catch (error: any) {
    console.error('Core Extraction Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'حدث خطأ غير متوقع أثناء معالجة الملف الصوتي بالذكاء الاصطناعي.',
    });
  }
});

// Configure Vite and static assets serving
const isProd = process.env.NODE_ENV === 'production';

async function bootstrap() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server started successfully on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server bootstrapping failed:', err);
  process.exit(1);
});
