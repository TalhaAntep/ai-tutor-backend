// app/api/chat/route.js
import Groq from "groq-sdk";
import { NextResponse } from "next/server";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(req) {
  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio");
    const historyString = formData.get("history"); // Geçmişi al

    if (!audioFile) return NextResponse.json({ error: "No audio" }, { status: 400 });

    // 1. Sesi Metne Çevir
    const transcription = await groq.audio.transcriptions.create({
      file: audioFile,
      model: "whisper-large-v3",
      response_format: "json",
      language: "en",
    });

    const userText = transcription.text;
    
    // Geçmişi hazırla
    let conversationHistory = [];
    if (historyString) {
      try {
        const rawHistory = JSON.parse(historyString);
        conversationHistory = rawHistory.slice(-10).map(msg => ({
          role: msg.role === 'user' ? 'user' : 'assistant',
          content: msg.text
        }));
      } catch (e) { console.error(e); }
    }

    // 2. Cevap Üret
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: "You are a helpful English tutor. Keep answers short, natural dialog and conversational. If the user makes a mistake, provide the correction at the very end inside parentheses like (Correction: ...)."
        },
        ...conversationHistory,
        { role: "user", content: userText },
      ],
      model: "llama-3.3-70b-versatile",
    });

    const aiResponse = chatCompletion.choices[0]?.message?.content || "";

    // Sadece metni döndürüyoruz (Ses mobilde halledilecek)
    return NextResponse.json({ 
      userText: userText,
      aiResponse: aiResponse 
    });

  } catch (error) {
    console.error("Hata:", error);
    return NextResponse.json({ error: "Hata" }, { status: 500 });
  }
}