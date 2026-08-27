'use client';

import { useState, useEffect } from 'react';

const EMOTION_OPTIONS = [
  'イライラした・怒った',
  '焦った',
  '戸惑った・パニックになった',
  '困った',
  '不安だった・心配だった',
  '悲しかった・傷ついた',
  '恥ずかしかった',
  'がっかりした・ショックだった',
  'うらやましかった',
  'わからない・複雑な気持ち'
];

type FactChoice = {
  text: string;
  isFact: boolean;
};

type HistoryLog = {
  id: string;
  date: string;
  title: string;
  exp: number;
  selectedAction: string;
  strength: string;
};

// 配列をシャッフルするユーティリティ関数
const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export default function Home() {
  const [step, setStep] = useState<number>(1);
  const [exp, setExp] = useState<number>(0);
  const [logs, setLogs] = useState<HistoryLog[]>([]);
  const [showCalendar, setShowCalendar] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<{ summary: string; overallFeedback: string } | null>(null);
  const [analyzing, setAnalyzing] = useState<boolean>(false);

  const [learningData, setLearningData] = useState({
    scenario: {
      title: '',
      content: '',
      opponentName: 'Bさん',
      factChoices: [] as FactChoice[]
    },
    selectedFacts: [] as string[],
    step2: { emotion: '', reason: '' },
    step3: { emotion: '', reason: '' },
    step4: { summary: '' },
    step5: {
      actionChoices: [] as string[],
      selectedAction: '',
      customAction: '',
      resultPrediction: '',
      whyGoodReason: ''
    },
    step6: {
      strength: '',
      feedback: ''
    }
  });

  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    const saved = localStorage.getItem('self_act_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setLogs(parsed);
        const totalExp = parsed.reduce((sum: number, log: HistoryLog) => sum + (log.exp || 10), 0);
        setExp(totalExp);
      } catch (e) {}
    }
  }, []);

  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';

 // STEP1: 事例読み込み（場面多様化＋選択肢6個生成）
  const fetchScenario = async () => {
    setLoading(true);
    try {
      if (!apiKey) {
        alert('APIキーが設定されていません。');
        return;
      }

      const prompt = `
あなたは自立活動支援Webアプリの事例生成AIです。
以下の条件を厳格に守り、中学生向けの事例と選択肢を1つ生成してください。

【条件】
- 以下の場面カテゴリから「ランダムに1つ」を必ず選んで事例を作成してください（特定の場面に偏らないようにすること）:
  [部活動の練習・連絡、休み時間の移動・おしゃべり、授業中のペアワーク・グループ発表、給食の配膳・片付け、委員会活動・生徒会、体育のチーム分け・試合、学校行事（文化祭・修学旅行）の準備、掃除時間]
- 150文字〜200文字程度
- 登場人物は2人（自分: Aさん、相手: Bさんなど）
- 誰も悪者にせず、双方に理由がある展開にする
- 事実（実際に起こったこと）3つと、客観的でない意見/思い込み3つの「合計6つの選択肢」を作成する

【出力フォーマット】
JSON形式のみで出力してください:
{
  "title": "タイトル",
  "content": "事例本文",
  "opponentName": "Bさん",
  "factChoices": [
    { "text": "事実の選択肢1", "isFact": true },
    { "text": "事実の選択肢2", "isFact": true },
    { "text": "事実の選択肢3", "isFact": true },
    { "text": "思い込み/感情の選択肢1", "isFact": false },
    { "text": "思い込み/感情の選択肢2", "isFact": false },
    { "text": "思い込み/感情の選択肢3", "isFact": false }
  ]
}
`;

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.9
          }
        })
      });

      if (!res.ok) throw new Error('API通信エラー');

      const result = await res.json();
      const data = JSON.parse(result.candidates[0].content.parts[0].text);

      // ★型を FactChoice[] と明示してシャッフル
      const rawChoices: FactChoice[] = data.factChoices || [];
      const shuffledChoices = shuffleArray<FactChoice>(rawChoices);

      setLearningData({
        scenario: {
          title: data.title || '行き違いの場面',
          content: data.content || '事例を取得できませんでした。',
          opponentName: data.opponentName || 'Bさん',
          factChoices: shuffledChoices
        },
        selectedFacts: [],
        step2: { emotion: '', reason: '' },
        step3: { emotion: '', reason: '' },
        step4: { summary: '' },
        step5: { actionChoices: [], selectedAction: '', customAction: '', resultPrediction: '', whyGoodReason: '' },
        step6: { strength: '', feedback: '' }
      });
      setStep(1);
    } catch (e) {
      console.error(e);
      alert('事例の取得に失敗しました。');
    } finally {
      setLoading(false);
    }
  
  };

  const toggleFact = (text: string) => {
    setLearningData((prev) => {
      const exists = prev.selectedFacts.includes(text);
      const nextFacts = exists
        ? prev.selectedFacts.filter((f) => f !== text)
        : [...prev.selectedFacts, text];
      return { ...prev, selectedFacts: nextFacts };
    });
  };

  // STEP4要約処理
  const processStep4 = async () => {
    setLoading(true);
    let summaryText = '双方の状況や気持ちに行き違いがあり、お互いの状況が十分に伝わっていなかった可能性があります。';
    try {
      if (apiKey) {
        const prompt = `
以下の学習データを元に、AI要約文を1文で作成してください。

【事例】
${learningData.scenario.content}

【整理データ】
- 事実: ${learningData.selectedFacts.join(', ')}
- Aさんの気持ち: ${learningData.step2.emotion}（理由: ${learningData.step2.reason}）
- ${learningData.scenario.opponentName}の気持ち: ${learningData.step3.emotion}（理由: ${learningData.step3.reason}）

【ルール】
- 感情や結果を断定せず、「〜かもしれません」「〜の可能性があります」という表現を必ず使用してください。
- 形式: 「Aさんは〇〇だったため△△しました。その結果、${learningData.scenario.opponentName}は□□という気持ちになった可能性があり、◇◇が起こりました。」のように1文で整理してください。

JSON形式で出力してください:
{ "summary": "作成した要約文" }
`;

        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        });

        if (res.ok) {
          const result = await res.json();
          const parsed = JSON.parse(result.candidates[0].content.parts[0].text);
          if (parsed.summary) summaryText = parsed.summary;
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLearningData(prev => ({ ...prev, step4: { summary: summaryText } }));
      setStep(4);
      setLoading(false);
    }
  };

  // STEP5行動案生成
  const processStep5 = async () => {
    setLoading(true);
    let choices = [
      '理由や自分の状況を伝えてみる',
      '一度落ち着いて相手の話を聞いてみる',
      '先生や周りの友達に間に入ってもらう'
    ];
    try {
      if (apiKey) {
        const prompt = `
以下の事例に対して、当事者が取れる「次につながる行動案」を3個提案してください。

【事例】
${learningData.scenario.content}

【ルール】
- 中学生が日常で実践しやすい具体的でポジティブな行動にする
- 各選択肢は15〜25文字程度

JSON形式で出力してください:
{ "actions": ["行動案1", "行動案2", "行動案3"] }
`;

        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        });

        if (res.ok) {
          const result = await res.json();
          const parsed = JSON.parse(result.candidates[0].content.parts[0].text);
          if (parsed.actions && parsed.actions.length > 0) choices = parsed.actions;
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLearningData(prev => ({
        ...prev,
        step5: { ...prev.step5, actionChoices: choices }
      }));
      setStep(5);
      setLoading(false);
    }
  };

  // STEP6レポート生成
  const processStep6 = async () => {
    setLoading(true);
    let strengthText = '相手と自分の状況を客観的に整理できる力';
    let feedbackText = '状況や相手の気持ちを落ち着いて振り返ることができましたね！この振り返りの習慣が次の素敵な行動に繋がります。';

    const actionSummary = [
      learningData.step5.selectedAction ? `【選択した行動】${learningData.step5.selectedAction}` : '',
      learningData.step5.customAction ? `【自分ならではの工夫・具体案】${learningData.step5.customAction}` : ''
    ].filter(Boolean).join(' / ');

    try {
      if (apiKey) {
        const prompt = `
以下の生徒の学習結果に対して、生徒の「強み・長所」と「温かいフィードバックメッセージ」を生成してください。
特に生徒が自分で考えたオリジナルの行動案や工夫（具体案）がある場合は、それを大いに褒めて評価してください。

【選択・記述された行動】 ${actionSummary}
【予測される結果】 ${learningData.step5.resultPrediction}
【その理由】 ${learningData.step5.whyGoodReason}

JSON形式で出力してください:
{
  "strength": "強み（100文字程度）",
  "feedback": "フィードバック文章（300文字程度）"
}
`;

        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        });

        if (res.ok) {
          const result = await res.json();
          const parsed = JSON.parse(result.candidates[0].content.parts[0].text);
          if (parsed.strength) strengthText = parsed.strength;
          if (parsed.feedback) feedbackText = parsed.feedback;
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      const newLog: HistoryLog = {
        id: Date.now().toString(),
        date: new Date().toLocaleDateString('ja-JP'),
        title: learningData.scenario.title || '振り返り学習',
        exp: 10,
        selectedAction: actionSummary,
        strength: strengthText
      };

      const updatedLogs = [newLog, ...logs];
      setLogs(updatedLogs);
      localStorage.setItem('self_act_logs', JSON.stringify(updatedLogs));
      setExp(prev => prev + 10);

      setLearningData(prev => ({
        ...prev,
        step6: { strength: strengthText, feedback: feedbackText }
      }));
      setStep(6);
      setLoading(false);
    }
  };

  // カレンダーのAI分析機能
  const analyzeHistory = async () => {
    if (logs.length === 0) {
      alert('分析する学習ログがありません。まず学習を進めてみましょう！');
      return;
    }
    setAnalyzing(true);
    try {
      if (!apiKey) return;

      const historySummary = logs.map((l, i) => `学習${i + 1}: [タイトル] ${l.title} [選んだ行動・自分案] ${l.selectedAction} [強み] ${l.strength}`).join('\n');

      const prompt = `
あなたは中学生の成長を見守るカウンセラーAIです。
以下の学習ログを分析し、生徒の強みや傾向をまとめたメッセージを作成してください。

【学習ログ】
${historySummary}

JSON形式で出力してください:
{
  "summary": "行動パターンの特徴（50文字程度）",
  "overallFeedback": "温かいメッセージ（250文字程度）"
}
`;

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });

      if (res.ok) {
        const result = await res.json();
        setAnalysisResult(JSON.parse(result.candidates[0].content.parts[0].text));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAnalyzing(false);
    }
  };

  const canProceedStep5 = 
    (learningData.step5.selectedAction || learningData.step5.customAction.trim() !== '') &&
    learningData.step5.resultPrediction.trim() !== '';

  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-6 text-slate-800">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* ヘッダー */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row justify-between items-center gap-3">
          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
            <h1 className="font-bold text-slate-800 text-base">自立活動支援アプリ</h1>
            <button
              onClick={() => setShowCalendar(!showCalendar)}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
            >
              <span>📅</span> {showCalendar ? '学習画面に戻る' : `学習カレンダー (${logs.length})`}
            </button>
          </div>
          <div className="text-sm font-bold text-slate-700">
            獲得EXP : <span className="text-indigo-600 text-xl font-black">{exp}</span>
          </div>
        </div>

        {/* メイン画面 */}
        {showCalendar ? (
          /* カレンダー表示 */
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-slate-800">📅 学習ログ＆自己理解カレンダー</h2>
              <button
                onClick={analyzeHistory}
                disabled={analyzing}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition disabled:bg-slate-300"
              >
                {analyzing ? '分析中...' : '🤖 全体傾向をAI分析'}
              </button>
            </div>
            {analysisResult && (
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold text-indigo-700">【あなたの行動傾向・強み】</div>
                <div className="text-sm font-bold text-indigo-900">{analysisResult.summary}</div>
                <p className="text-xs text-slate-700 leading-relaxed">{analysisResult.overallFeedback}</p>
              </div>
            )}
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-xs space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>{log.date}</span>
                    <span className="font-bold text-indigo-600">+{log.exp} EXP</span>
                  </div>
                  <div className="font-bold text-slate-800">{log.title}</div>
                  <div className="text-slate-600">選択・記述した行動: {log.selectedAction}</div>
                  <div className="text-indigo-600 font-medium">発揮した強み: {log.strength}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* 2カラム表示 */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* 左カラム（参照パネル） */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4 sticky top-6">
                <div className="border-b pb-3 flex items-center justify-between">
                  <h2 className="font-bold text-sm text-slate-700 flex items-center gap-2">
                    <span>📖</span> 事例と整理データの確認
                  </h2>
                  <span className="text-xs bg-indigo-50 text-indigo-600 px-2.5 py-1 rounded-full font-bold">
                    STEP {step} / 6
                  </span>
                </div>

                {/* ① 事例本文 */}
                {learningData.scenario.content ? (
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2">
                    <div className="font-bold text-xs text-indigo-600">【事例】{learningData.scenario.title}</div>
                    <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                      {learningData.scenario.content}
                    </p>
                  </div>
                ) : (
                  <div className="bg-slate-50 p-6 rounded-lg border border-dashed border-slate-300 text-center text-xs text-slate-400">
                    右側の「事例を生成して始める」ボタンを押すと、ここに事例が表示されます。
                  </div>
                )}

                {/* ② 整理ログ */}
                <div className="space-y-3 pt-2">
                  <div className="text-xs font-bold text-slate-500 border-b pb-1">これまでの整理状況</div>
                  
                  {/* 事実 */}
                  <div className="text-xs space-y-1">
                    <span className="font-bold text-slate-600">・確認した事実:</span>
                    {learningData.selectedFacts.length > 0 ? (
                      <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                        {learningData.selectedFacts.map((f, i) => <li key={i}>{f}</li>)}
                      </ul>
                    ) : (
                      <span className="text-slate-400 pl-2">未選択</span>
                    )}
                  </div>

                  {/* Aさんの気持ち */}
                  <div className="text-xs space-y-0.5">
                    <span className="font-bold text-slate-600">・Aさんの気持ち:</span>{' '}
                    {learningData.step2.emotion ? (
                      <span className="text-slate-800 font-medium">{learningData.step2.emotion} （理由: {learningData.step2.reason}）</span>
                    ) : (
                      <span className="text-slate-400">未入力</span>
                    )}
                  </div>

                  {/* 相手の気持ち */}
                  <div className="text-xs space-y-0.5">
                    <span className="font-bold text-slate-600">・{learningData.scenario.opponentName || '相手'}の気持ち:</span>{' '}
                    {learningData.step3.emotion ? (
                      <span className="text-slate-800 font-medium">{learningData.step3.emotion} （理由: {learningData.step3.reason}）</span>
                    ) : (
                      <span className="text-slate-400">未入力</span>
                    )}
                  </div>
                </div>

                {/* ③ STEP4 AI整理メッセージ */}
                {learningData.step4.summary && (
                  <div className="bg-indigo-50 border border-indigo-100 p-3.5 rounded-lg space-y-1 mt-2">
                    <div className="text-[11px] font-bold text-indigo-700 flex items-center gap-1">
                      <span>🤖</span> AIによる状況の整理
                    </div>
                    <p className="text-xs text-indigo-950 leading-relaxed font-medium">
                      {learningData.step4.summary}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 右カラム（操作ワークエリア） */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 min-h-[500px]">
                
                {/* STEP 1 */}
                {step === 1 && (
                  <div className="space-y-5">
                    <div className="border-b pb-3">
                      <h2 className="text-base font-bold text-slate-800">STEP1: 実際に起こった「事実」を選ぼう</h2>
                      <p className="text-xs text-slate-500 mt-1">思い込みや感情ではなく、客観的に起こった事実だけにチェックを入れてください。</p>
                    </div>

                    {learningData.scenario.content ? (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          {learningData.scenario.factChoices.map((choice, idx) => (
                            <label key={idx} className="flex items-center gap-3 p-3.5 border rounded-xl hover:bg-slate-50 cursor-pointer text-xs transition">
                              <input
                                type="checkbox"
                                checked={learningData.selectedFacts.includes(choice.text)}
                                onChange={() => toggleFact(choice.text)}
                                className="w-4 h-4 text-indigo-600 rounded"
                              />
                              <span className="text-slate-700 font-medium">{choice.text}</span>
                            </label>
                          ))}
                        </div>
                        <button
                          onClick={() => setStep(2)}
                          disabled={learningData.selectedFacts.length === 0}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl text-sm transition disabled:bg-slate-300"
                        >
                          次へ（Aさんの気持ちを考える）
                        </button>
                      </div>
                    ) : (
                      <div className="text-center py-12 space-y-4">
                        <p className="text-xs text-slate-500">新しい事例を生成して自立活動の振り返りを始めます。</p>
                        <button
                          onClick={fetchScenario}
                          disabled={loading}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-8 py-3.5 rounded-xl text-sm transition disabled:bg-slate-300 shadow-sm"
                        >
                          {loading ? '事例を生成中...' : '事例を生成して始める'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 2 */}
                {step === 2 && (
                  <div className="space-y-5">
                    <div className="border-b pb-3">
                      <h2 className="text-base font-bold text-slate-800">STEP2: Aさん（自分）の気持ちと理由</h2>
                      <p className="text-xs text-slate-500 mt-1">場面が起きたとき、Aさんはどんな気持ちだったでしょうか？</p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">気持ちを選択</label>
                      <div className="grid grid-cols-2 gap-2">
                        {EMOTION_OPTIONS.map((emo) => (
                          <button
                            key={emo}
                            onClick={() => setLearningData(p => ({ ...p, step2: { ...p.step2, emotion: emo } }))}
                            className={`p-3 text-xs rounded-xl border transition ${learningData.step2.emotion === emo ? 'bg-indigo-600 text-white font-bold border-indigo-600' : 'bg-slate-50 hover:bg-slate-100 text-slate-700'}`}
                          >
                            {emo}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">そう思った理由は？</label>
                      <textarea
                        value={learningData.step2.reason}
                        onChange={(e) => setLearningData(p => ({ ...p, step2: { ...p.step2, reason: e.target.value } }))}
                        placeholder="例: 急に強い口調で言われて驚いたから"
                        className="w-full p-3 border rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                        rows={3}
                      />
                    </div>
                    <button
                      onClick={() => setStep(3)}
                      disabled={!learningData.step2.emotion || !learningData.step2.reason}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl text-sm transition disabled:bg-slate-300"
                    >
                      次へ（相手の気持ちを推測する）
                    </button>
                  </div>
                )}

                {/* STEP 3 */}
                {step === 3 && (
                  <div className="space-y-5">
                    <div className="border-b pb-3">
                      <h2 className="text-base font-bold text-slate-800">STEP3: {learningData.scenario.opponentName}の気持ちと理由</h2>
                      <p className="text-xs text-slate-500 mt-1">相手の立場に立って、気持ちやその背景を推測してみましょう。</p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">{learningData.scenario.opponentName}の気持ちを選択</label>
                      <div className="grid grid-cols-2 gap-2">
                        {EMOTION_OPTIONS.map((emo) => (
                          <button
                            key={emo}
                            onClick={() => setLearningData(p => ({ ...p, step3: { ...p.step3, emotion: emo } }))}
                            className={`p-3 text-xs rounded-xl border transition ${learningData.step3.emotion === emo ? 'bg-indigo-600 text-white font-bold border-indigo-600' : 'bg-slate-50 hover:bg-slate-100 text-slate-700'}`}
                          >
                            {emo}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">そう推測した理由は？</label>
                      <textarea
                        value={learningData.step3.reason}
                        onChange={(e) => setLearningData(p => ({ ...p, step3: { ...p.step3, reason: e.target.value } }))}
                        placeholder="例: 相手も時間に追われてあせっていたのかもしれない"
                        className="w-full p-3 border rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                        rows={3}
                      />
                    </div>
                    <button
                      onClick={processStep4}
                      disabled={loading || !learningData.step3.emotion || !learningData.step3.reason}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl text-sm transition disabled:bg-slate-300"
                    >
                      {loading ? 'AIが状況を整理中...' : '次へ（AI整理）'}
                    </button>
                  </div>
                )}

                {/* STEP 4 */}
                {step === 4 && (
                  <div className="space-y-5">
                    <div className="border-b pb-3">
                      <h2 className="text-base font-bold text-slate-800">STEP4: 整理完了（確認）</h2>
                      <p className="text-xs text-slate-500 mt-1">左側のパネルにAIによる要約メッセージが追加されました。内容を確認してみましょう。</p>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-600 leading-relaxed">
                      これまでの「事実」「お互いの気持ち」を整理しました。左側の青い枠線エリアにAIによる整理文章が表示されています。確認できたら次の行動選択へ進みましょう。
                    </div>
                    <button
                      onClick={processStep5}
                      disabled={loading}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl text-sm transition disabled:bg-slate-300"
                    >
                      {loading ? '行動案を作成中...' : '次へ（試してみたい対応を選ぶ）'}
                    </button>
                  </div>
                )}

                {/* STEP 5 */}
                {step === 5 && (
                  <div className="space-y-5">
                    <div className="border-b pb-3">
                      <h2 className="text-base font-bold text-slate-800">STEP5: 試してみたい対応（行動選択）</h2>
                      <p className="text-xs text-slate-500 mt-1">選択肢から選ぶか、自分ならどうするか書いてみましょう。</p>
                    </div>

                    {/* AI提案の選択肢 */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">💡 試してみたい行動を選択（どれか1つ）</label>
                      {learningData.step5.actionChoices.map((act, idx) => (
                        <button
                          key={idx}
                          onClick={() => setLearningData(p => ({
                            ...p,
                            step5: {
                              ...p.step5,
                              selectedAction: p.step5.selectedAction === act ? '' : act
                            }
                          }))}
                          className={`w-full p-3.5 text-xs text-left rounded-xl border transition ${learningData.step5.selectedAction === act ? 'bg-indigo-600 text-white font-bold border-indigo-600' : 'bg-slate-50 hover:bg-slate-100 text-slate-700'}`}
                        >
                          {act}
                        </button>
                      ))}
                    </div>

                    {/* 自分ならどうするかの自由記述欄 */}
                    <div className="space-y-2 pt-1 border-t border-slate-100">
                      <label className="text-xs font-bold text-slate-600 flex items-center gap-1">
                        <span>✍️</span> 自分ならどうするか（自由記述・任意）
                      </label>
                      <textarea
                        value={learningData.step5.customAction}
                        onChange={(e) => setLearningData(p => ({
                          ...p,
                          step5: { ...p.step5, customAction: e.target.value }
                        }))}
                        placeholder="例: 「ごめんね、次から気をつけるね」と最初に一言謝ってから理由を説明する"
                        className="w-full p-3 border rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white"
                        rows={2}
                      />
                      <p className="text-[11px] text-slate-400">※自分で考えた行動を書くと、AIがその工夫を詳しく分析・評価してくれます！</p>
                    </div>

                    {/* 結果予測 */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">その行動をとると、どうなると思いますか？（結果予測）</label>
                      <input
                        type="text"
                        value={learningData.step5.resultPrediction}
                        onChange={(e) => setLearningData(p => ({ ...p, step5: { ...p.step5, resultPrediction: e.target.value } }))}
                        placeholder="例: お互いに冷静に話ができるようになる"
                        className="w-full p-3 border rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    {/* 理由 */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">その行動が良いと思う理由は？</label>
                      <input
                        type="text"
                        value={learningData.step5.whyGoodReason}
                        onChange={(e) => setLearningData(p => ({ ...p, step5: { ...p.step5, whyGoodReason: e.target.value } }))}
                        placeholder="例: 自分の気持ちも相手の気持ちも大切にできるから"
                        className="w-full p-3 border rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <button
                      onClick={processStep6}
                      disabled={loading || !canProceedStep5}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl text-sm transition disabled:bg-slate-300"
                    >
                      {loading ? '最終レポートを作成中...' : '学習を完了してレポートを見る'}
                    </button>
                  </div>
                )}

                {/* STEP 6 */}
                {step === 6 && (
                  <div className="space-y-6 text-center py-4">
                    <div className="text-4xl">🎉</div>
                    <h2 className="text-lg font-bold text-slate-800">学習完了レポート</h2>
                    
                    <div className="bg-indigo-50 border border-indigo-100 p-5 rounded-2xl text-left space-y-3">
                      <div className="text-xs font-bold text-indigo-700">【今回発揮されたあなたの強み】</div>
                      <div className="text-sm font-bold text-indigo-900">{learningData.step6.strength}</div>
                      <p className="text-xs text-slate-700 leading-relaxed">{learningData.step6.feedback}</p>
                    </div>

                    <button
                      onClick={fetchScenario}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl text-sm transition shadow-sm"
                    >
                      次の新しい事例を読み込む
                    </button>
                  </div>
                )}

              </div>
            </div>

          </div>
        )}
      </div>
    </main>
  );
}