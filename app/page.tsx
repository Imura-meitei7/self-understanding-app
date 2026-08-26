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

  // STEP1: 事例読み込み（直接Gemini API呼出し）
  const fetchScenario = async () => {
    setLoading(true);
    try {
      if (!apiKey) {
        alert('APIキーが設定されていません。.env.local を確認してください。');
        return;
      }

      const prompt = `
あなたは自立活動支援Webアプリの事例生成AIです。
以下の条件を厳格に守り、中学生向けの事例と選択肢を1つ生成してください。

【条件】
- 中学生の日常生活（学校・給食・清掃・部活動など）の場面
- 150文字〜200文字程度
- 登場人物は2人（自分: Aさん、相手: Bさんなど）
- 誰も悪者にせず、双方に理由がある展開にする
- 事実（実際に起こったこと）と客観的でない意見/思い込みの選択肢を合計4つ作成する

【出力フォーマット】
JSON形式のみで出力してください:
{
  "title": "タイトル",
  "content": "事例本文",
  "opponentName": "Bさん",
  "factChoices": [
    { "text": "事実の選択肢1", "isFact": true },
    { "text": "事実の選択肢2", "isFact": true },
    { "text": "思い込み/感情の選択肢1", "isFact": false },
    { "text": "思い込み/感情の選択肢2", "isFact": false }
  ]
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

      if (!res.ok) throw new Error('API通信エラー');

      const result = await res.json();
      const data = JSON.parse(result.candidates[0].content.parts[0].text);

      setLearningData({
        scenario: {
          title: data.title || '行き違いの場面',
          content: data.content || '事例を取得できませんでした。',
          opponentName: data.opponentName || 'Bさん',
          factChoices: data.factChoices || []
        },
        selectedFacts: [],
        step2: { emotion: '', reason: '' },
        step3: { emotion: '', reason: '' },
        step4: { summary: '' },
        step5: { actionChoices: [], selectedAction: '', resultPrediction: '', whyGoodReason: '' },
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

  // STEP4へ進む処理（要約の自動生成）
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

  // STEP5へ進む処理（行動選択肢の生成）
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

  // STEP6へ進む処理（レポート＆強みの判定）
  const processStep6 = async () => {
    setLoading(true);
    let strengthText = '相手と自分の状況を客観的に整理できる力';
    let feedbackText = '状況や相手の気持ちを落ち着いて振り返ることができましたね！この振り返りの習慣が次の素敵な行動に繋がります。';

    try {
      if (apiKey) {
        const prompt = `
以下の生徒の学習結果に対して、生徒の「強み・長所」と「温かいフィードバックメッセージ」を生成してください。

【選んだ行動】 ${learningData.step5.selectedAction}
【予測される結果】 ${learningData.step5.resultPrediction}
【その理由】 ${learningData.step5.whyGoodReason}

JSON形式で出力してください:
{
  "strength": "強み（15文字程度）",
  "feedback": "フィードバック文章（100文字程度）"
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
      // ログの保存
      const newLog: HistoryLog = {
        id: Date.now().toString(),
        date: new Date().toLocaleDateString('ja-JP'),
        title: learningData.scenario.title || '振り返り学習',
        exp: 10,
        selectedAction: learningData.step5.selectedAction,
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
      if (!apiKey) {
        setAnalysisResult({
          summary: '相手を気遣いつつ冷静に対処する力に長けています',
          overallFeedback: 'これまでの取り組みを見ると、トラブルに対して慌てず、相手の気持ちと自分の行動をバランスよく考えられていることがよく分かります。'
        });
        return;
      }

      const historySummary = logs.map((l, i) => `学習${i + 1}: [タイトル] ${l.title} [選んだ行動] ${l.selectedAction} [強み] ${l.strength}`).join('\n');

      const prompt = `
あなたは中学生の成長を見守るカウンセラーAIです。
以下の学習ログを分析し、生徒の強みや傾向をまとめたメッセージを作成してください。

【学習ログ】
${historySummary}

JSON形式で出力してください:
{
  "summary": "行動パターンの特徴（20文字程度）",
  "overallFeedback": "温かいメッセージ（150文字程度）"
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
        setAnalysisResult(parsed);
      } else {
        throw new Error('分析エラー');
      }
    } catch (e) {
      console.error(e);
      setAnalysisResult({
        summary: '周りを気遣いつつ冷静に問題解決に向き合える力があります',
        overallFeedback: 'これまでの取り組みを見ると、トラブルに対して慌てず、相手の気持ちと自分の行動をバランスよく考えられていることがよく分かります。'
      });
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-800">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* ヘッダー */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row justify-between items-center gap-3">
          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
            <span className="text-sm font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100">
              ステップ {step} / 6
            </span>
            <button
              onClick={() => setShowCalendar(!showCalendar)}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
            >
              <span>📅</span> {showCalendar ? '学習に戻る' : `学習カレンダー (${logs.length})`}
            </button>
          </div>
          <div className="text-sm font-bold text-slate-700 self-end md:self-center">
            獲得EXP : <span className="text-indigo-600 text-xl font-black">{exp}</span>
          </div>
        </div>

        {/* ステップバーナビゲーション */}
        {!showCalendar && (
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between text-xs font-semibold text-slate-400 overflow-x-auto">
            {[1, 2, 3, 4, 5, 6].map((s) => (
              <div
                key={s}
                className={`flex items-center gap-1 px-2 py-1 rounded-md transition ${
                  step === s
                    ? 'bg-indigo-600 text-white font-bold'
                    : step > s
                    ? 'text-indigo-600 font-medium'
                    : ''
                }`}
              >
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${step === s ? 'bg-white text-indigo-600' : step > s ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-200 text-slate-500'}`}>
                  {s}
                </span>
                <span className="whitespace-nowrap">
                  {s === 1 && '事実'}
                  {s === 2 && 'Aさん気持ち'}
                  {s === 3 && '相手気持ち'}
                  {s === 4 && 'AI整理'}
                  {s === 5 && '行動選択'}
                  {s === 6 && 'レポート'}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* メインコンテンツエリア */}
        {showCalendar ? (
          /* カレンダーモジュール */
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <span>📅</span> 学習ログ＆自己理解カレンダー
                </h2>
                <p className="text-xs text-slate-500 mt-1">これまでの学習履歴とあなたの強みの蓄積です。</p>
              </div>
              <button
                onClick={analyzeHistory}
                disabled={analyzing}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition shadow-sm disabled:bg-slate-300"
              >
                {analyzing ? 'AI分析中...' : '🤖 全体傾向をAI分析'}
              </button>
            </div>

            {/* AI分析結果の表示 */}
            {analysisResult && (
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold text-indigo-700">【あなたの行動傾向・強み】</div>
                <div className="text-sm font-bold text-indigo-900">{analysisResult.summary}</div>
                <p className="text-xs text-slate-700 leading-relaxed">{analysisResult.overallFeedback}</p>
              </div>
            )}

            {/* ログ一覧 */}
            <div className="space-y-3">
              {logs.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">まだ学習ログがありません。</p>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-xs space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>{log.date}</span>
                      <span className="font-bold text-indigo-600">+{log.exp} EXP</span>
                    </div>
                    <div className="font-bold text-slate-800">{log.title}</div>
                    <div className="text-slate-600">選択した行動: {log.selectedAction}</div>
                    <div className="text-indigo-600 font-medium">発揮した強み: {log.strength}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* STEP 1〜6 学習画面 */
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            {/* STEP 1 */}
            {step === 1 && (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-800">STEP1: 実際に起こった事実にチェックを入れよう</h2>
                {learningData.scenario.content ? (
                  <div className="space-y-4">
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-sm leading-relaxed">
                      <div className="font-bold text-indigo-600 mb-1">{learningData.scenario.title}</div>
                      {learningData.scenario.content}
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-600">【事実の選択肢】</div>
                      {learningData.scenario.factChoices.map((choice, idx) => (
                        <label key={idx} className="flex items-center gap-3 p-3 border rounded-lg hover:bg-slate-50 cursor-pointer text-xs">
                          <input
                            type="checkbox"
                            checked={learningData.selectedFacts.includes(choice.text)}
                            onChange={() => toggleFact(choice.text)}
                            className="w-4 h-4 text-indigo-600 rounded"
                          />
                          <span>{choice.text}</span>
                        </label>
                      ))}
                    </div>
                    <button
                      onClick={() => setStep(2)}
                      disabled={learningData.selectedFacts.length === 0}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg text-sm transition disabled:bg-slate-300"
                    >
                      次へ（Aさんの気持ち）
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-8 space-y-4">
                    <p className="text-xs text-slate-500">新しい事例をAIで生成して学習を開始します。</p>
                    <button
                      onClick={fetchScenario}
                      disabled={loading}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-lg text-sm transition disabled:bg-slate-300"
                    >
                      {loading ? '事例を生成中...' : '学習を開始する'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* STEP 2 */}
            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-800">STEP2: Aさん（自分）の気持ちと理由を選ぼう</h2>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600">どんな気持ちになりましたか？</label>
                  <div className="grid grid-cols-2 gap-2">
                    {EMOTION_OPTIONS.map((emo) => (
                      <button
                        key={emo}
                        onClick={() => setLearningData(p => ({ ...p, step2: { ...p.step2, emotion: emo } }))}
                        className={`p-2.5 text-xs rounded-lg border transition ${learningData.step2.emotion === emo ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-50 hover:bg-slate-100'}`}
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
                    placeholder="例: 急に言われてびっくりしたから"
                    className="w-full p-3 border rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                    rows={3}
                  />
                </div>
                <button
                  onClick={() => setStep(3)}
                  disabled={!learningData.step2.emotion || !learningData.step2.reason}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg text-sm transition disabled:bg-slate-300"
                >
                  次へ（相手の気持ち）
                </button>
              </div>
            )}

            {/* STEP 3 */}
            {step === 3 && (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-800">STEP3: {learningData.scenario.opponentName}の気持ちと理由を推測しよう</h2>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600">{learningData.scenario.opponentName}はどんな気持ちだったと思いますか？</label>
                  <div className="grid grid-cols-2 gap-2">
                    {EMOTION_OPTIONS.map((emo) => (
                      <button
                        key={emo}
                        onClick={() => setLearningData(p => ({ ...p, step3: { ...p.step3, emotion: emo } }))}
                        className={`p-2.5 text-xs rounded-lg border transition ${learningData.step3.emotion === emo ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-50 hover:bg-slate-100'}`}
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
                    className="w-full p-3 border rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                    rows={3}
                  />
                </div>
                <button
                  onClick={processStep4}
                  disabled={loading || !learningData.step3.emotion || !learningData.step3.reason}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg text-sm transition disabled:bg-slate-300"
                >
                  {loading ? 'AIが整理中...' : '次へ（AI整理）'}
                </button>
              </div>
            )}

            {/* STEP 4 */}
            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-800">STEP4: 状況と双方の気持ちの整理（AI分析）</h2>
                <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-lg space-y-2">
                  <div className="text-xs font-bold text-indigo-700">🤖 AIによる整理結果</div>
                  <p className="text-xs text-indigo-950 leading-relaxed">{learningData.step4.summary}</p>
                </div>
                <button
                  onClick={processStep5}
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg text-sm transition disabled:bg-slate-300"
                >
                  {loading ? '行動案を作成中...' : '次へ（行動選択）'}
                </button>
              </div>
            )}

            {/* STEP 5 */}
            {step === 5 && (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-800">STEP5: 次につながる行動を選択しよう</h2>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600">どんな行動をとりますか？</label>
                  {learningData.step5.actionChoices.map((act, idx) => (
                    <button
                      key={idx}
                      onClick={() => setLearningData(p => ({ ...p, step5: { ...p.step5, selectedAction: act } }))}
                      className={`w-full p-3 text-xs text-left rounded-lg border transition ${learningData.step5.selectedAction === act ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-50 hover:bg-slate-100'}`}
                    >
                      {act}
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600">その行動をとると、どうなると思いますか？（結果予測）</label>
                  <input
                    type="text"
                    value={learningData.step5.resultPrediction}
                    onChange={(e) => setLearningData(p => ({ ...p, step5: { ...p.step5, resultPrediction: e.target.value } }))}
                    placeholder="例: お互いに冷静に話ができるようになる"
                    className="w-full p-3 border rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600">その行動が良いと思う理由は？</label>
                  <input
                    type="text"
                    value={learningData.step5.whyGoodReason}
                    onChange={(e) => setLearningData(p => ({ ...p, step5: { ...p.step5, whyGoodReason: e.target.value } }))}
                    placeholder="例: 自分の気持ちも相手の気持ちも大切にできるから"
                    className="w-full p-3 border rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  onClick={processStep6}
                  disabled={loading || !learningData.step5.selectedAction || !learningData.step5.resultPrediction}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg text-sm transition disabled:bg-slate-300"
                >
                  {loading ? 'レポートを作成中...' : '学習を完了してレポートを見る'}
                </button>
              </div>
            )}

            {/* STEP 6 */}
            {step === 6 && (
              <div className="space-y-6 text-center">
                <div className="text-4xl">🎉</div>
                <h2 className="text-lg font-bold text-slate-800">学習完了レポート</h2>
                
                <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl text-left space-y-3">
                  <div className="text-xs font-bold text-indigo-700">今回あつまった強み</div>
                  <div className="text-sm font-bold text-indigo-900">{learningData.step6.strength}</div>
                  <p className="text-xs text-slate-700 leading-relaxed">{learningData.step6.feedback}</p>
                </div>

                <button
                  onClick={fetchScenario}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg text-sm transition"
                >
                  次の学習をはじめる
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}