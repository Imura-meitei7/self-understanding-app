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
  const [loading, setLoading] = useState<boolean>(false);

  // カレンダー画面での自己分析結果用ステート
  const [historyAnalysis, setHistoryAnalysis] = useState<{
    summary: string;
    overallFeedback: string;
  } | null>(null);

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

  useEffect(() => {
    const saved = localStorage.getItem('self_act_logs');
    if (saved) {
      try {
        setLogs(JSON.parse(saved));
      } catch (e) {}
    }
  }, []);

  // STEP1: 事例読み込み（リセット処理を統合）
  const fetchScenario = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/generate-scenario', { method: 'POST' });
      const data = await res.json();

      setLearningData({
        scenario: {
          title: data.title,
          content: data.content,
          opponentName: data.opponentName || 'Bさん',
          factChoices: data.factChoices || []
        },
        selectedFacts: [],
        step2: { emotion: '', reason: '' },
        step3: { emotion: '', reason: '' },
        step4: { summary: '' },
        step5: {
          actionChoices: [],
          selectedAction: '',
          resultPrediction: '',
          whyGoodReason: ''
        },
        step6: { strength: '', feedback: '' }
      });
      setStep(1);
    } catch (e) {
      alert('事例の取得に失敗しました');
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

  const processStep4 = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/summarize-step4', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioContent: learningData.scenario.content,
          selectedFacts: learningData.selectedFacts,
          aEmotion: learningData.step2.emotion,
          aReason: learningData.step2.reason,
          opponentName: learningData.scenario.opponentName,
          bEmotion: learningData.step3.emotion,
          bReason: learningData.step3.reason
        })
      });
      const data = await res.json();
      setLearningData((prev) => ({
        ...prev,
        step4: { summary: data.summary || 'AI要約の生成に失敗しました' }
      }));
      setStep(4);
    } catch (e) {
      alert('AI要約の生成中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const processStep5 = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/suggest-actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioContent: learningData.scenario.content,
          opponentName: learningData.scenario.opponentName
        })
      });
      const data = await res.json();
      setLearningData((prev) => ({
        ...prev,
        step5: {
          ...prev.step5,
          actionChoices: data.actions || [
            '後で話そうと伝える',
            '自分の状況（理由）を説明する',
            '少し立ち止まって話を聞く',
            '先生や周りに相談する'
          ]
        }
      }));
      setStep(5);
    } catch (e) {
      alert('代替行動案の生成中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const processStep6 = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/analyze-step6', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioContent: learningData.scenario.content,
          selectedAction: learningData.step5.selectedAction,
          resultPrediction: learningData.step5.resultPrediction,
          whyGoodReason: learningData.step5.whyGoodReason
        })
      });
      const data = await res.json();

      const analysisResult = {
        strength: data.strength || '周囲とのバランスを考える力があります',
        feedback:
          data.feedback ||
          '相手の立場に立った素敵な行動を選べましたね！自分の気持ちだけでなく周囲の状況も冷静に見極められるのは素晴らしい強みです。'
      };

      setLearningData((prev) => ({ ...prev, step6: analysisResult }));

      const finalExp = exp + 50;
      setExp(finalExp);

      const newLog: HistoryLog = {
        id: Date.now().toString(),
        date: new Date().toISOString().split('T')[0],
        title: learningData.scenario.title || '事例学習',
        exp: 120,
        selectedAction: learningData.step5.selectedAction,
        strength: analysisResult.strength
      };

      const updatedLogs = [newLog, ...logs];
      setLogs(updatedLogs);
      localStorage.setItem('self_act_logs', JSON.stringify(updatedLogs));

      setStep(6);
    } catch (e) {
      alert('AI分析の生成中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const isTwoColumnLayout = step >= 5;

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-800">
      <div className="max-w-6xl mx-auto space-y-4">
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

        {/* カレンダーモジュール */}
        {showCalendar ? (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <span>📅</span> 学習ログ＆自己理解カレンダー
                </h2>
                <p className="text-xs text-slate-500">これまでの学習履歴とあなたの強みの蓄積です。</p>
              </div>
              <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100">
                通算 {logs.length} 回達成
              </span>
            </div>

            {logs.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">まだ完了した学習履歴がありません。</p>
            ) : (
              <div className="space-y-6">
                {/* 累積データAI自己分析パネル */}
                <div className="bg-gradient-to-br from-indigo-50 to-slate-50 p-5 rounded-xl border border-indigo-100 space-y-4 shadow-sm">
                  <div className="flex justify-between items-center flex-wrap gap-2">
                    <h3 className="font-bold text-indigo-900 text-sm flex items-center gap-2">
                      <span>🔍</span> これまでの累積データからの自己分析[cite: 1]
                    </h3>
                    <button
                      onClick={async () => {
                        setLoading(true);
                        try {
                          const res = await fetch('/api/analyze-history', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ logs })
                          });
                          const data = await res.json();
                          setHistoryAnalysis(data);
                        } catch (e) {
                          alert('分析の取得に失敗しました');
                        } finally {
                          setLoading(false);
                        }
                      }}
                      disabled={loading}
                      className="text-xs bg-indigo-600 text-white font-medium px-3 py-1.5 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
                    >
                      {loading ? '分析中...' : '最新のログで総合分析'}[cite: 1]
                    </button>
                  </div>

                  {historyAnalysis ? (
                    <div className="space-y-3">
                      <div className="bg-white p-3 rounded-lg border border-indigo-100 shadow-sm">
                        <span className="text-[10px] font-bold text-indigo-500 block uppercase mb-1">あなたの主な強み傾向</span>
                        <p className="text-sm font-bold text-slate-800">{historyAnalysis.summary}</p>
                      </div>
                      <div className="bg-white/80 p-3.5 rounded-lg border border-indigo-50 text-xs text-slate-700 leading-relaxed shadow-sm">
                        {historyAnalysis.overallFeedback}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      「最新のログで総合分析」ボタンを押すと、これまでのすべての学習からAIがあなたの思考傾向と強みを可視化します。[cite: 1]
                    </p>
                  )}
                </div>

                {/* 学習履歴リスト */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-slate-500">学習履歴一覧</h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {logs.map((log) => (
                      <div key={log.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
                        <div className="flex justify-between items-center text-xs text-slate-400">
                          <span>{log.date}</span>
                          <span className="text-indigo-600 font-bold">+{log.exp} EXP</span>
                        </div>
                        <h3 className="font-bold text-slate-800 text-sm">{log.title}</h3>
                        <div className="text-xs text-slate-600 bg-white p-2.5 rounded border border-slate-100">
                          <span className="font-bold text-slate-500 block mb-0.5">選んだ行動:</span>
                          {log.selectedAction}
                        </div>
                        <div className="text-xs text-indigo-700 bg-indigo-50 p-2.5 rounded border border-indigo-100">
                          <span className="font-bold block mb-0.5">💡 あなたの強み:</span>
                          {log.strength}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* メイン学習エリア */
          <div className={`grid gap-6 ${isTwoColumnLayout ? 'grid-cols-1 md:grid-cols-12' : 'grid-cols-1 max-w-2xl mx-auto'}`}>
            
            {/* 左カラム */}
            <div className={`${isTwoColumnLayout ? 'md:col-span-5' : 'w-full'} space-y-4`}>
              {learningData.scenario.content && (
                <div className="bg-indigo-50/60 border border-indigo-100 p-4 rounded-xl shadow-sm">
                  <span className="text-xs font-bold text-indigo-600 bg-white px-2.5 py-0.5 rounded border border-indigo-200 mb-2 inline-block">
                    対象の事例
                  </span>
                  <h2 className="font-bold text-slate-800 text-base mb-1">{learningData.scenario.title}</h2>
                  <p className="text-slate-700 text-sm leading-relaxed">{learningData.scenario.content}</p>
                </div>
              )}

              {step >= 5 && (
                <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm space-y-4 md:sticky md:top-4">
                  <h3 className="font-bold text-slate-800 text-sm border-b pb-2 flex items-center gap-2">
                    <span>🧠</span> 整理された状況と心情
                  </h3>

                  <div className="space-y-2 text-xs">
                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <span className="font-bold text-slate-400 block text-[10px] uppercase mb-0.5">1. 事実</span>
                      <p className="font-medium text-slate-700">{learningData.selectedFacts.join(' / ')}</p>
                    </div>

                    <div className="text-center text-slate-400 font-bold text-xs">↓</div>

                    <div className="bg-indigo-50/50 p-2.5 rounded-lg border border-indigo-100">
                      <span className="font-bold text-indigo-500 block text-[10px] uppercase mb-0.5">2. Aさんの気持ち</span>
                      <p className="font-medium text-slate-700">「{learningData.step2.emotion}」</p>
                      <p className="text-slate-500 text-[11px] mt-0.5">理由: {learningData.step2.reason}</p>
                    </div>

                    <div className="text-center text-slate-400 font-bold text-xs">↓</div>

                    <div className="bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-100">
                      <span className="font-bold text-emerald-600 block text-[10px] uppercase mb-0.5">3. {learningData.scenario.opponentName}の気持ち</span>
                      <p className="font-medium text-slate-700">「{learningData.step3.emotion}」</p>
                      <p className="text-slate-500 text-[11px] mt-0.5">理由: {learningData.step3.reason}</p>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                    <span className="font-bold text-indigo-600 block mb-1">🤖 AIによる整理</span>
                    <p className="text-slate-700 leading-relaxed">{learningData.step4.summary}</p>
                  </div>
                </div>
              )}
            </div>

            {/* 右カラム */}
            <div className={`${isTwoColumnLayout ? 'md:col-span-7' : 'w-full'}`}>
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                
                {/* STEP1 */}
                {step === 1 && (
                  <div>
                    <h1 className="text-lg font-bold text-slate-800 mb-1">STEP1: 事実を確認する</h1>
                    <p className="text-xs text-slate-500 mb-6">事例から「実際に起こった事実」を選んでみましょう。</p>

                    {!learningData.scenario.content ? (
                      <button
                        onClick={fetchScenario}
                        disabled={loading}
                        className="w-full py-3.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition shadow-sm disabled:opacity-50 text-sm"
                      >
                        {loading ? '事例を生成中...' : '新しい事例を読み込む'}
                      </button>
                    ) : (
                      <div className="space-y-4">
                        <label className="block text-sm font-medium text-slate-700">
                          起きた「事実」を表す言葉を選んでください（複数選択可）
                        </label>

                        <div className="space-y-2">
                          {learningData.scenario.factChoices.map((choice, idx) => {
                            const isSelected = learningData.selectedFacts.includes(choice.text);
                            return (
                              <button
                                key={idx}
                                onClick={() => toggleFact(choice.text)}
                                className={`w-full text-left p-3 rounded-xl border text-sm transition flex items-center gap-3 ${
                                  isSelected
                                    ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-medium'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <span className={`w-5 h-5 rounded flex items-center justify-center text-xs border ${
                                  isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 bg-white'
                                }`}>
                                  {isSelected ? '✓' : ''}
                                </span>
                                {choice.text}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          onClick={() => {
                            if (learningData.selectedFacts.length === 0) return alert('事実を少なくとも1つ選択してください');
                            setExp((prev) => prev + 10);
                            setStep(2);
                          }}
                          className="w-full py-3.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition shadow-sm mt-4 text-sm"
                        >
                          次へ進む（+10 EXP）
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* STEP2 */}
                {step === 2 && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-lg font-bold text-slate-800 mb-1">STEP2: Aさんの気持ちを考える</h1>
                      <p className="text-xs text-slate-500">事例を見ながら、Aさんの気持ちを選択・入力してください。</p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Aさんの気持ち</label>
                      <div className="flex flex-wrap gap-2">
                        {EMOTION_OPTIONS.map((emo) => (
                          <button
                            key={emo}
                            onClick={() => setLearningData({
                              ...learningData,
                              step2: { ...learningData.step2, emotion: emo }
                            })}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                              learningData.step2.emotion === emo
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {emo}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">理由（ひとこと）</label>
                      <input
                        type="text"
                        className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm text-slate-800"
                        placeholder="例：急いでいたから"
                        value={learningData.step2.reason}
                        onChange={(e) => setLearningData({
                          ...learningData,
                          step2: { ...learningData.step2, reason: e.target.value }
                        })}
                      />
                    </div>

                    <button
                      onClick={() => {
                        if (!learningData.step2.emotion || !learningData.step2.reason.trim()) {
                          return alert('気持ちと理由を入力してください');
                        }
                        setExp((prev) => prev + 30);
                        setStep(3);
                      }}
                      className="w-full py-3.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition shadow-sm text-sm"
                    >
                      次へ進む（+30 EXP）
                    </button>
                  </div>
                )}

                {/* STEP3 */}
                {step === 3 && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-lg font-bold text-slate-800 mb-1">
                        STEP3: {learningData.scenario.opponentName} の気持ちを考える
                      </h1>
                      <p className="text-xs text-slate-500">相手の立場に立って、どう感じたか想像してみましょう。</p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        {learningData.scenario.opponentName} の気持ち
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {EMOTION_OPTIONS.map((emo) => (
                          <button
                            key={emo}
                            onClick={() => setLearningData({
                              ...learningData,
                              step3: { ...learningData.step3, emotion: emo }
                            })}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                              learningData.step3.emotion === emo
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {emo}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">理由（ひとこと）</label>
                      <input
                        type="text"
                        className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm text-slate-800"
                        placeholder="例：言葉が強かったから"
                        value={learningData.step3.reason}
                        onChange={(e) => setLearningData({
                          ...learningData,
                          step3: { ...learningData.step3, reason: e.target.value }
                        })}
                      />
                    </div>

                    <button
                      disabled={loading}
                      onClick={() => {
                        if (!learningData.step3.emotion || !learningData.step3.reason.trim()) {
                          return alert('気持ちと理由を入力してください');
                        }
                        setExp((prev) => prev + 30);
                        processStep4();
                      }}
                      className="w-full py-3.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition shadow-sm disabled:opacity-50 text-sm"
                    >
                      {loading ? 'AIが情報を整理中...' : 'AI整理画面へ進む（+30 EXP）'}
                    </button>
                  </div>
                )}

                {/* STEP4 */}
                {step === 4 && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-lg font-bold text-slate-800 mb-1">STEP4: 思考の整理と可視化</h1>
                      <p className="text-xs text-slate-500">あなたが入力した内容を因果関係として整理しました。</p>
                    </div>

                    <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm">
                      <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                        <span className="text-xs font-bold text-slate-400 block mb-1">事実</span>
                        <p className="font-medium text-slate-700">{learningData.selectedFacts.join(' / ')}</p>
                      </div>

                      <div className="text-center text-slate-400 font-bold">↓</div>

                      <div className="bg-indigo-50/50 p-3 rounded-lg border border-indigo-100 shadow-sm">
                        <span className="text-xs font-bold text-indigo-500 block mb-1">Aさんの気持ち</span>
                        <p className="font-medium text-slate-700">「{learningData.step2.emotion}」（理由: {learningData.step2.reason}）</p>
                      </div>

                      <div className="text-center text-slate-400 font-bold">↓</div>

                      <div className="bg-emerald-50/50 p-3 rounded-lg border border-emerald-100 shadow-sm">
                        <span className="text-xs font-bold text-emerald-600 block mb-1">{learningData.scenario.opponentName}の気持ち</span>
                        <p className="font-medium text-slate-700">「{learningData.step3.emotion}」（理由: {learningData.step3.reason}）</p>
                      </div>
                    </div>

                    <div className="bg-indigo-50/70 p-4 rounded-xl border border-indigo-100">
                      <span className="text-xs font-bold text-indigo-600 block mb-1 flex items-center gap-1">
                        <span>🤖</span> AIによる整理
                      </span>
                      <p className="text-slate-800 text-sm leading-relaxed">{learningData.step4.summary}</p>
                    </div>

                    <button
                      disabled={loading}
                      onClick={processStep5}
                      className="w-full py-3.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition shadow-sm disabled:opacity-50 text-sm"
                    >
                      {loading ? '別の行動案を生成中...' : '別の行動を考える（STEP5へ）'}
                    </button>
                  </div>
                )}

                {/* STEP5 */}
                {step === 5 && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-lg font-bold text-slate-800 mb-1">STEP5: 別の行動を考える</h1>
                      <p className="text-xs text-slate-500">左側のパネルを見ながら、Aさんはどんな行動をとることもできたか考えてみましょう。</p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">試してみたい別の行動案</label>
                      <div className="space-y-2">
                        {learningData.step5.actionChoices.map((action, idx) => (
                          <button
                            key={idx}
                            onClick={() => setLearningData({
                              ...learningData,
                              step5: { ...learningData.step5, selectedAction: action }
                            })}
                            className={`w-full text-left p-3 rounded-xl border text-sm transition ${
                              learningData.step5.selectedAction === action
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-medium'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {action}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">その行動をするとどうなりそうですか？（結果予測）</label>
                      <input
                        type="text"
                        className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm text-slate-800"
                        placeholder="例：お互いに落ち着いて話ができるようになる"
                        value={learningData.step5.resultPrediction}
                        onChange={(e) => setLearningData({
                          ...learningData,
                          step5: { ...learningData.step5, resultPrediction: e.target.value }
                        })}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">あなたはなぜその行動がよいと思いましたか？</label>
                      <input
                        type="text"
                        className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm text-slate-800"
                        placeholder="例：相手の気持ちも大切にしながら伝えることができるから"
                        value={learningData.step5.whyGoodReason}
                        onChange={(e) => setLearningData({
                          ...learningData,
                          step5: { ...learningData.step5, whyGoodReason: e.target.value }
                        })}
                      />
                    </div>

                    <button
                      disabled={loading}
                      onClick={() => {
                        if (!learningData.step5.selectedAction || !learningData.step5.resultPrediction.trim() || !learningData.step5.whyGoodReason.trim()) {
                          return alert('行動案の選択と、2つの質問への回答を入力してください');
                        }
                        processStep6();
                      }}
                      className="w-full py-3.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition shadow-sm disabled:opacity-50 text-sm"
                    >
                      {loading ? 'AIがあなたの強みを分析中...' : '総合結果レポートを見る（STEP6へ）'}
                    </button>
                  </div>
                )}

                {/* STEP6 */}
                {step === 6 && (
                  <div className="space-y-5">
                    <div className="text-center space-y-1 py-1">
                      <span className="text-3xl">🎉</span>
                      <h1 className="text-lg font-bold text-slate-800">学習完了レポート</h1>
                      <p className="text-xs text-slate-500">素晴らしい思考の整理ができました！</p>
                    </div>

                    {/* 選択した行動と予測 */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-sm">
                      <div>
                        <span className="text-xs font-bold text-slate-400 block mb-0.5">試してみたい別の行動</span>
                        <p className="font-bold text-indigo-700">{learningData.step5.selectedAction}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200">
                        <div>
                          <span className="font-bold text-slate-500 block mb-0.5">予想される結果</span>
                          <p className="text-slate-700 leading-relaxed">{learningData.step5.resultPrediction}</p>
                        </div>
                        <div>
                          <span className="font-bold text-slate-500 block mb-0.5">選択した理由</span>
                          <p className="text-slate-700 leading-relaxed">{learningData.step5.whyGoodReason}</p>
                        </div>
                      </div>
                    </div>

                    {/* AI分析: 強み & フィードバック */}
                    <div className="bg-gradient-to-br from-indigo-50/70 to-purple-50/70 p-5 rounded-xl border border-indigo-100 space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">💡</span>
                        <h2 className="font-bold text-indigo-900 text-sm">AIによるあなたの「考え方の強み」分析</h2>
                      </div>

                      <p className="font-bold text-indigo-800 text-sm bg-white/90 p-3 rounded-lg border border-indigo-100 leading-relaxed shadow-sm">
                        {learningData.step6.strength}
                      </p>

                      <div className="text-xs text-slate-700 leading-relaxed pt-1 space-y-2">
                        <p className="bg-white/60 p-3 rounded-lg border border-indigo-50/50">
                          {learningData.step6.feedback}
                        </p>
                      </div>
                    </div>

                    <button
                      disabled={loading}
                      onClick={fetchScenario}
                      className="w-full py-3.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition shadow-sm disabled:opacity-50 text-sm"
                    >
                      {loading ? '新しい事例を生成中...' : '新しい事例にチャレンジする'}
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