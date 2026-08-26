import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

export async function POST() {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'APIキー未設定' }, { status: 500 });
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
中学生の日常（学校・家庭など）で起こる小さな行き違いやトラブル場面（150〜200文字）を1つ生成してください。

【重要：登場人物の表記ルール】
- 固有の個人名は絶対に使わないでください。
- 以下のいずれかのトラブル構図をランダムに選んで生成してください：
  パターンA: 「Aさん」と「Bさん」の1対1のトラブル
  パターンB: 「Aさん」と「グループ1」の1対小集団のトラブル

【条件】
- 誰かを悪者にせず、当事者それぞれに理由がある展開にする。
- 事例文中の人物名は必ず「Aさん」「Bさん」または「グループ1」と記載すること。

【出力フォーマット】
以下のJSON形式のみで出力してください。
factChoicesには、この事例に含まれる「客観的な事実を表す短い言葉（10〜20文字）」を2〜3個（正解）と、事例に含まれないか感情・解釈が入った「誤り」を1〜2個混ぜて、合計4つの選択肢を作成してください。

{
  "title": "タイトル",
  "content": "事例本文（Aさん、Bさん/グループ1という名称を使用）",
  "opponentName": "Bさん" または "グループ1",
  "factChoices": [
    { "text": "Aさんが〇〇した", "isFact": true },
    { "text": "Bさんが〇〇と言った", "isFact": true },
    { "text": "Aさんがわざと無視した", "isFact": false },
    { "text": "Bさんが怒った", "isFact": false }
  ]
}
`;

    // 修正ポイント: ai.models.generateContent の変数定義と呼び出しを追加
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
    console.error('=== Gemini API エラー内容 ===', error?.message || error);
    return NextResponse.json({ error: '事例の生成に失敗しました' }, { status: 500 });
  }
}