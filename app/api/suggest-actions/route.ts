// app/api/suggest-actions/route.ts
import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'APIキー未設定' }, { status: 500 });

    const body = await req.json();
    const { scenarioContent, opponentName } = body;

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
以下の場面において、主人公（Aさん）が取ることができる望ましい代替行動の選択肢を4つ提案してください。

【事例】
${scenarioContent}

【条件】
- 中学生が日常で実践できる具体的で前向きな行動にしてください。
- 丁寧で自然な日本語で記述してください。

JSON形式で出力してください:
{
  "actions": [
    "選択肢1",
    "選択肢2",
    "選択肢3",
    "選択肢4"
  ]
}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    // response.text が関数かプロパティかを判定して安全に文字列を取得
    const textResult = typeof response.text === 'function' ? response.text : response.text;
    const data = JSON.parse(textResult || '{}');

    return NextResponse.json(data);

  } catch (error: any) {
    console.error('STEP5 Error:', error);
    // 回数制限時などの予備選択肢
    return NextResponse.json({
      actions: [
        "一旦落ち着いて、状況を相手や先生に説明する",
        "相手に「確認不足でごめんね」と素直に謝る",
        "別の空いている場所や時間を探す",
        "先生に相談して調整してもらう"
      ]
    });
  }
}