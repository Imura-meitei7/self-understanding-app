import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'APIキー未設定' }, { status: 500 });

    const body = await req.json();
    const { scenarioContent, selectedFacts, aEmotion, aReason, opponentName, bEmotion, bReason } = body;

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
以下の学習データを元に、AI要約文を1文で作成してください。

【事例内容】
${scenarioContent}

【整理された情報】
- 事実: ${selectedFacts.join(', ')}
- Aさんの気持ち: ${aEmotion}（理由: ${aReason}）
- ${opponentName}の気持ち: ${bEmotion}（理由: ${bReason}）

【ルール】
- 感情や結果を断定せず、「〜かもしれません」「〜の可能性があります」「〜と考えられます」という表現を必ず使用してください。
- 形式: 「Aさんは〇〇だったため△△しました。その結果、${opponentName}は□□という気持ちになった可能性があり、◇◇が起こりました。」のように1文で整理してください。

JSON形式で出力してください:
{
  "summary": "作成した要約文"
}
`;

    // 修正ポイント: ai.models.generateContent の呼び出しを追加
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const data = JSON.parse(response.text || '{}');
    return NextResponse.json(data);

  } catch (error: any) {
    console.error('STEP4 Error:', error);
    return NextResponse.json({ error: 'STEP4要約の生成に失敗しました' }, { status: 500 });
  }
}