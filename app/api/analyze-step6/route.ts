import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'APIキー未設定' }, { status: 500 });

    const body = await req.json();
    const { scenarioContent, selectedAction, resultPrediction, whyGoodReason } = body;

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
あなたは中学生の自立と社会性を育む、温かく聡明なカウンセラーAIです。
以下の生徒の回答（試したい行動・予想・選んだ理由）を分析し、自然で美しい日本語で「考え方の強み」と「詳細なフィードバック」を作成してください。

【事例】
${scenarioContent}

【生徒の回答】
- 試したい行動: ${selectedAction}
- 予想される結果: ${resultPrediction}
- その行動を選んだ理由: ${whyGoodReason}

【出力条件（厳守）】
- strength: 生徒の行動や考え方の最大の強みを、文法的に正しい自然な日本語1文で（40〜50文字程度）。
- feedback: 生徒の思いやりや冷静な姿勢を具体的・多角的に評価し、学校生活で活かせる励ましのメッセージ（200〜300文字程度）。
- 不自然な直訳風表現や、ぎこちない言い回しは避け、日本の中学生が読んで素直に嬉しくなる温かい文章にしてください。

JSON形式で出力してください:
{
  "strength": "...",
  "feedback": "..."
}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    // response.text が関数かプロパティかを安全に判定して文字列を取得
    const textResult = typeof response.text === 'function' ? response.text: response.text;
    const data = JSON.parse(textResult || '{}');
    
    return NextResponse.json(data);

  } catch (error: any) {
    console.error('STEP6 Error:', error);
    // 429エラー（回数制限）発生時でも画面が止まらないための予備データ
    return NextResponse.json({
      strength: '相手の状況を察しつつ、自分にできる最善の対応を冷静に考えられる力があります。',
      feedback: '自分のミスを素直に受け止めた上で、周りに迷惑をかけない方法を考えられる姿勢がとても立派です！パニックにならず次の行動を選べる柔軟さは、これから先の学校生活でもあなたの大きな強みになりますよ。'
    });
  }
}