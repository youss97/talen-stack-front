"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, Frown } from "lucide-react";
import type { PublicTalopsiaAssessment } from "@/types/talopsia";

const getApiUrl = () => process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

const LIKERT_SCALE = [1, 2, 3, 4, 5];

type Phase = "loading" | "error" | "welcome" | "likert" | "forced_choice" | "done";

export default function TalopsiaPublicTestPage() {
  const t = useTranslations("public.talopsia");
  const params = useParams();
  const token = params.token as string;

  const [phase, setPhase] = useState<Phase>("loading");
  const [data, setData] = useState<PublicTalopsiaAssessment | null>(null);
  const [likertAnswers, setLikertAnswers] = useState<Record<string, number>>({});
  const [fcAnswers, setFcAnswers] = useState<Record<string, "A" | "B">>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`${getApiUrl()}/public/talopsia/assessments/${token}`)
      .then(async (res) => {
        if (!res.ok) {
          setError(res.status === 404 ? t("notFound") : t("genericError"));
          setPhase("error");
          return;
        }
        const json: PublicTalopsiaAssessment = await res.json();
        if (json.status === "completed") {
          setPhase("done");
          return;
        }
        setData(json);
        const likertInit: Record<string, number> = {};
        (json.likert_progress || []).forEach((p) => { likertInit[p.question_id] = p.value; });
        setLikertAnswers(likertInit);
        const fcInit: Record<string, "A" | "B"> = {};
        (json.forced_choice_progress || []).forEach((p) => { fcInit[p.block_id] = p.choice; });
        setFcAnswers(fcInit);
        setPhase("welcome");
      })
      .catch(() => {
        setError(t("genericError"));
        setPhase("error");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const saveProgress = async (likert: Record<string, number>, fc: Record<string, "A" | "B">) => {
    try {
      await fetch(`${getApiUrl()}/public/talopsia/assessments/${token}/progress`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          likert_progress: Object.entries(likert).map(([question_id, value]) => ({ question_id, value })),
          forced_choice_progress: Object.entries(fc).map(([block_id, choice]) => ({ block_id, choice })),
        }),
      });
    } catch {
      // Sauvegarde de progression best-effort : un échec ne doit jamais bloquer le candidat.
    }
  };

  const likertCount = data?.likert_items.length || 0;
  const likertDone = Object.keys(likertAnswers).length;
  const fcCount = data?.forced_choice_blocks.length || 0;
  const fcDone = Object.keys(fcAnswers).length;

  const totalDone = phase === "forced_choice" ? likertCount + fcDone : likertDone;
  const totalCount = likertCount + fcCount;
  const progressPercent = totalCount ? Math.round((totalDone / totalCount) * 100) : 0;

  const handleLikertChange = (questionId: string, value: number) => {
    setLikertAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleFcChange = (blockId: string, choice: "A" | "B") => {
    setFcAnswers((prev) => ({ ...prev, [blockId]: choice }));
  };

  const goToForcedChoice = async () => {
    await saveProgress(likertAnswers, fcAnswers);
    setPhase("forced_choice");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async () => {
    if (!data) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${getApiUrl()}/public/talopsia/assessments/${token}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          likert_answers: Object.entries(likertAnswers).map(([question_id, value]) => ({ question_id, value })),
          forced_choice_answers: Object.entries(fcAnswers).map(([block_id, choice]) => ({ block_id, choice })),
        }),
      });
      if (!res.ok) {
        setError(t("submitError"));
        setIsSubmitting(false);
        return;
      }
      setPhase("done");
    } catch {
      setError(t("submitError"));
      setIsSubmitting(false);
    }
  };

  const likertComplete = likertDone === likertCount;
  const fcComplete = fcDone === fcCount;

  if (phase === "loading") {
    return <CenteredScreen><Spinner /></CenteredScreen>;
  }

  if (phase === "error") {
    return (
      <CenteredScreen>
        <Frown className="mx-auto mb-4 text-gray-300" size={48} strokeWidth={1.5} />
        <p className="text-gray-600">{error}</p>
      </CenteredScreen>
    );
  }

  if (phase === "done") {
    return (
      <CenteredScreen>
        <CheckCircle2 className="mx-auto mb-4 text-brand-500" size={48} strokeWidth={1.5} />
        <h1 className="mb-2 text-xl font-semibold text-gray-800">{t("thankYouTitle")}</h1>
        <p className="text-gray-500">{t("thankYouMessage")}</p>
      </CenteredScreen>
    );
  }

  if (phase === "welcome" && data) {
    return (
      <CenteredScreen wide>
        <h1 className="mb-3 text-2xl font-bold text-gray-800">{t("welcomeTitle")}</h1>
        {data.candidate_first_name && (
          <p className="mb-4 text-gray-600">{t("welcomeGreeting", { name: data.candidate_first_name })}</p>
        )}
        <p className="mb-6 whitespace-pre-line text-sm text-gray-600">
          {t("instructions", { count: likertCount + fcCount })}
        </p>
        <button
          type="button"
          onClick={() => setPhase("likert")}
          className="rounded-lg bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700"
        >
          {t("startButton")}
        </button>
      </CenteredScreen>
    );
  }

  if (!data) return null;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-2xl px-4">
        <div className="mb-6">
          <div className="mb-1 flex justify-between text-xs text-gray-500">
            <span>{phase === "likert" ? t("likertStepLabel", { done: likertDone, total: likertCount }) : t("forcedChoiceStepLabel", { done: fcDone, total: fcCount })}</span>
            <span>{progressPercent}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-gray-200">
            <div className="h-2 rounded-full bg-brand-500 transition-all" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>

        {phase === "likert" && (
          <div className="space-y-4">
            {data.likert_items.map((item, idx) => (
              <div key={item.id} className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="mb-3 text-sm font-medium text-gray-800">{idx + 1}. {item.text}</p>
                <div className="grid grid-cols-5 gap-2">
                  {LIKERT_SCALE.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleLikertChange(item.id, v)}
                      className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors ${
                        likertAnswers[item.id] === v
                          ? "border-brand-500 bg-brand-50 text-brand-700"
                          : "border-gray-200 text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      {t(`likertScale.${v}`)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="sticky bottom-4 flex justify-end pt-2">
              <button
                type="button"
                disabled={!likertComplete}
                onClick={goToForcedChoice}
                className="rounded-lg bg-brand-600 px-6 py-3 font-medium text-white disabled:opacity-40"
              >
                {t("nextButton")}
              </button>
            </div>
          </div>
        )}

        {phase === "forced_choice" && (
          <div className="space-y-4">
            <p className="mb-2 text-sm text-gray-500">{t("forcedChoiceInstruction")}</p>
            {data.forced_choice_blocks.map((block, idx) => (
              <div key={block.id} className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="mb-3 text-xs font-medium text-gray-400">{t("forcedChoiceBlockLabel", { n: idx + 1 })}</p>
                <div className="space-y-2">
                  {(["A", "B"] as const).map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => handleFcChange(block.id, choice)}
                      className={`w-full rounded-lg border p-3 text-start text-sm transition-colors ${
                        fcAnswers[block.id] === choice
                          ? "border-brand-500 bg-brand-50 text-brand-700"
                          : "border-gray-200 text-gray-700 hover:border-gray-300"
                      }`}
                    >
                      {choice === "A" ? block.text_a : block.text_b}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {error && <p className="text-sm text-error-500">{error}</p>}
            <div className="sticky bottom-4 flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPhase("likert")}
                className="rounded-lg border border-gray-300 px-5 py-3 font-medium text-gray-600"
              >
                {t("previousButton")}
              </button>
              <button
                type="button"
                disabled={!fcComplete || isSubmitting}
                onClick={handleSubmit}
                className="rounded-lg bg-brand-600 px-6 py-3 font-medium text-white disabled:opacity-40"
              >
                {isSubmitting ? t("submitting") : t("submitButton")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CenteredScreen({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className={`w-full ${wide ? "max-w-lg" : "max-w-sm"} rounded-2xl bg-white p-8 text-center shadow-sm`}>
        {children}
      </div>
    </div>
  );
}

function Spinner() {
  return <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-brand-500" />;
}
