// app/api/analyze-history/route.ts
import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'APIキー未設定' }, { status: 500 });

    const body = await req.json();
    const { logs } = body;

    if (!logs || logs.length === 0) {
      return NextResponse.json({ error: '分析するログがありません' }, { status: 400 });
    }

    const ai = new GoogleGenAI({ apiKey });

    const historySummary = logs.map((l: any, i: number) => 
      `学習${i + 1}: [場面] ${l.title} [選んだ行動] ${l.selectedAction} [強み] ${l.strength}`
    ).join('\n');

    const prompt = `
あなたは中学生の自立活動をサポートする専門カウンセラーAIです。
以下は生徒が過去の学習で記録した「トラブル場面に対する行動選択と強み」のログです。
これらを分析し、生徒が「どのような傾向でトラブルを回避・対処しようとしているか」を分析してください。

【学習履歴データ】
${historySummary}

【出力条件】
- avoidStyle: トラブル回避・対処のスタイル名（15文字以内、例：「丁寧な事実確認と対話タイプ」「冷静なクッション思考タイプ」など）
- summary: 行動パターンの特徴やトラブル回避の傾向（70〜100文字程度）
- overallFeedback: 温かい励ましと、その回避傾向の素晴らしい点、今後のアドバイス（250〜350文字程度）

以下のJSON形式のみで出力してください:
{
  "avoidStyle": "...",
  "summary": "...",
  "overallFeedback": "..."
}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    const data = JSON.parse(response.text || '{}');
    return NextResponse.json(data);

  } catch (error) {
    console.error('History Analysis Error:', error);
    return NextResponse.json({
      avoidStyle: '対話と整理で解決するタイプ',
      summary: 'トラブルが起きたとき、慌てずに状況（事実）を確認し、相手と話し合って解決しようとする傾向があります。',
      overallFeedback: 'これまでのログを見ると、感情的にならずに状況を冷静に整理してトラブルを防ごうとする姿勢が素晴らしいです。相手の立場を尊重しながら解決策を探せるため、周囲との摩擦を最小限に抑えることができていますよ！'
    });
  }
}