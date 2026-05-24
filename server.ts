import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Utilize JSON parsing for APIs
  app.use(express.json());

  // Initialize GoogleGenAI safely & lazily
  let ai: GoogleGenAI | null = null;
  function getGeminiClient(): GoogleGenAI {
    if (!ai) {
      const apiKey = process.env.GEMINI_API_KEY;
      ai = new GoogleGenAI({
        apiKey: apiKey || "",
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }
    return ai;
  }

  // AI Recommendation Endpoint
  app.post("/api/mood-recommendations", async (req, res) => {
    try {
      const { stars, label, routines } = req.body;
      
      const apiKeyExists = !!process.env.GEMINI_API_KEY;
      if (!apiKeyExists) {
        return res.json({
          recommendation: "### 💡 Tips AI - Luminaplanner\n\nUntuk mendapatkan rekomendasi AI yang disesuaikan dengan kondisi energi saat ini, harap masukkan kunci API **GEMINI_API_KEY** Anda di menu **Settings > Secrets** pada dashboard AI Studio Anda terlebih dahulu!\n\n_Meskipun begitu, karena hari ini energi Anda berpangkat **" + label + " (${stars}/5)**, pastikan Anda menyeimbangkan waktu belajar Anda dengan porsi istirahat yang seimbang!_"
        });
      }

      const client = getGeminiClient();
      const prompt = `User memilih tingkat energi/mood sebesar ${stars}/5 hari ini (Tingkat Energi: "${label}").
Jadwal harian harian mereka hari ini:
${routines && routines.length > 0 ? routines.map((r: any) => `- ${r.title} (${r.startTime.split('T')[1] || 'Waktu tidak diset'}) [Jenis: ${r.type}]`).join('\n') : "(Belum ada kegiatan terdaftar untuk hari ini)"}

Berikan saran penyesuaian intensitas belajar atau prioritas porsi istirahat agar pengerjaan efisien sesuai energi ${stars} dari 5. 
Tuliskan 3-4 rekomendasi konkret yang ringkas, hangat, bersahabat, and suportif dalam Bahasa Indonesia. Format dengan list bullet point Markdown.`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "Anda adalah AI Coach manajemen waktu Islami yang santun, ramah, dan sangat memotivasi untuk Luminaplanner. Selalu jawab dengan gaya pembawaan yang sejuk, praktis, dan menyemangati mahasiswa."
        }
      });

      res.json({
        recommendation: response.text || "Gagal menghasilkan saran dari AI."
      });
    } catch (err: any) {
      console.error("Error generating recommend:", err);
      res.json({
        recommendation: "### ⚠️ Kesalahan AI\n\nGagal terhubung atau memproses permintaan ke AI Coach saat ini. Silakan coba beberapa saat lagi!"
      });
    }
  });

  // Serve static assets or mount Vite dev server middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Luminaplanner server booted and running on port ${PORT}`);
  });
}

startServer();
