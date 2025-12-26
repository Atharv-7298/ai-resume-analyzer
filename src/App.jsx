import { useState, useEffect } from "react";
import constants, {
  buildPresenceChecklist,
  METRIC_CONFIG,
} from "../constants.js";

import * as pdfjsLib from "pdfjs-dist/build/pdf";
import "pdfjs-dist/build/pdf.worker.entry";

function App() {
  const [aiReady, setAiReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [resumeText, setResumeText] = useState("");
  const [presenceChecklist, setPresenceChecklist] = useState([]);

  /* ---------------- AI Ready Check ---------------- */
  useEffect(() => {
    const interval = setInterval(() => {
      if (window.puter?.ai?.chat) {
        setAiReady(true);
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  /* ---------------- PDF Text Extraction ---------------- */
  const extractPdfText = async (file) => {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

    const texts = await Promise.all(
      Array.from({ length: pdf.numPages }, (_, i) =>
        pdf
          .getPage(i + 1)
          .then((page) =>
            page
              .getTextContent()
              .then((tc) => tc.items.map((it) => it.str).join(" "))
          )
      )
    );

    return texts.join("\n").trim();
  };

  /* ---------------- AI JSON Parser ---------------- */
  const parseJsonResponse = (text) => {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Invalid AI response");
    return JSON.parse(match[0]);
  };

  /* ---------------- AI Resume Analysis ---------------- */
  const analyzeResume = async (text) => {
    const prompt = constants.ANALYZE_RESUME_PROMPT.replace(
      "{{DOCUMENT_TEXT}}",
      text
    );

    const response = await window.puter.ai.chat(
      [
        { role: "system", content: "You are an expert resume reviewer." },
        { role: "user", content: prompt },
      ],
      { model: "gpt-4o" }
    );

    const raw =
      typeof response === "string"
        ? response
        : response?.message?.content || "";

    return parseJsonResponse(raw);
  };

  /* ---------------- Reset ---------------- */
  const reset = () => {
    setUploadedFile(null);
    setAnalysis(null);
    setResumeText("");
    setPresenceChecklist([]);
    setIsLoading(false);
  };

  /* ---------------- Upload Handler ---------------- */
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || file.type !== "application/pdf") {
      alert("Please upload a valid PDF resume.");
      return;
    }

    setUploadedFile(file);
    setIsLoading(true);

    try {
      const text = await extractPdfText(file);
      setResumeText(text);
      setPresenceChecklist(buildPresenceChecklist(text));
      setAnalysis(await analyzeResume(text));
    } catch (err) {
      alert(err.message);
      reset();
    } finally {
      setIsLoading(false);
    }
  };

  const score = parseInt(analysis?.overallScore || 0);

  return (
    <div className="min-h-screen bg-main-gradient flex items-center justify-center px-4">
      <div className="w-full max-w-5xl">
        {/* ================= Header ================= */}
        <div className="text-center mb-10 mt-10">
          <h1 className="text-5xl font-bold text-cyan-300">
            AI Resume Analyzer
          </h1>
          <p className="text-slate-300 mt-2">
            Upload your PDF resume and get instant AI feedback
          </p>
        </div>

        {/* ================= Upload ================= */}
        {!uploadedFile && (
          <div className="upload-area">
            <div className="upload-zone text-center">
              <div className="text-6xl mb-4">📄</div>
              <h3 className="text-xl text-slate-200 font-semibold">
                Upload Your Resume
              </h3>
              <p className="text-slate-400 mb-6">PDF only • Instant analysis</p>

              <input
                type="file"
                accept=".pdf"
                id="file-upload"
                className="hidden"
                onChange={handleFileUpload}
                disabled={!aiReady}
              />

              <label
                htmlFor="file-upload"
                className={`btn-primary ${
                  !aiReady ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                {aiReady ? "Choose PDF File" : "Loading AI..."}
              </label>
            </div>
          </div>
        )}

        {/* ================= Loading ================= */}
        {isLoading && (
          <div className="section-card text-center mt-10">
            <div className="loading-spinner" />
            <p className="text-slate-300">
              Please wait while AI analyzes your resume...
            </p>
          </div>
        )}

        {/* ================= Analysis Results ================= */}
        {analysis && uploadedFile && (
          <>
            {/* ================= Overall Score ================= */}
            <div className="score-card mt-10 text-center">
              <h2 className="text-2xl font-semibold text-slate-100 mb-2">
                Overall Score
              </h2>
              <p className="text-5xl font-bold text-cyan-300">{score}/10</p>

              <div className="progress-bar mt-4">
                <div
                  className={`h-full rounded-full ${
                    score >= 8
                      ? "progress-excellent"
                      : score >= 6
                      ? "progress-good"
                      : "progress-improvement"
                  }`}
                  style={{ width: `${score * 10}%` }}
                />
              </div>

              <p className="text-slate-400 text-sm mt-2">
                Score based on content quality, formatting, and keyword usage
              </p>
            </div>

            {/* ================= Strengths & Improvements ================= */}
            <div className="grid sm:grid-cols-2 gap-6 mt-10">
              <div className="feature-card-green">
                <h4 className="text-green-300 font-semibold mb-4 uppercase">
                  Top Strengths
                </h4>
                {analysis.strengths.slice(0, 3).map((item, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 bg-green-500/10 rounded-lg px-4 py-3 border border-green-500/20 mb-3"
                  >
                    <span className="text-green-400 text-lg leading-6 mt-[2px]">
                      ●
                    </span>
                    <p className="text-slate-100 text-sm leading-relaxed">
                      {item}
                    </p>
                  </div>
                ))}
              </div>

              <div className="feature-card-orange">
                <h4 className="text-orange-300 font-semibold mb-4 uppercase">
                  Main Improvements
                </h4>
                {analysis.improvements.slice(0, 3).map((item, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 bg-orange-500/10 rounded-lg px-4 py-3 border border-orange-500/20 mb-3"
                  >
                    <span className="text-orange-400 text-lg leading-6 mt-[2px]">
                      ●
                    </span>
                    <p className="text-slate-100 text-sm leading-relaxed">
                      {item}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* ================= Executive Summary ================= */}
            <div className="section-card mt-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="icon-container-lg bg-violet-500/20 text-violet-300">
                  📝
                </div>
                <h3 className="text-slate-100 font-semibold text-lg">
                  Executive Summary
                </h3>
              </div>
              <div className="summary-box">
                <p className="text-slate-200 leading-relaxed">
                  {analysis.summary}
                </p>
              </div>
            </div>

            {/* ================= Performance Metrics ================= */}
            <div className="section-card mt-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="icon-container-lg bg-blue-500/20 text-blue-300">
                  📊
                </div>
                <h3 className="text-slate-100 font-semibold text-lg">
                  Performance Metrics
                </h3>
              </div>

              <div className="space-y-4">
                {METRIC_CONFIG.map((cfg) => {
                  const value =
                    analysis.performanceMetrics?.[cfg.key] ?? cfg.defaultValue;

                  return (
                    <div
                      key={cfg.key}
                      className="bg-slate-800/40 rounded-xl p-4 border border-slate-600/30"
                    >
                      <div className="flex justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span>{cfg.icon}</span>
                          <span className="text-slate-100">{cfg.label}</span>
                        </div>
                        <span className="text-slate-200">{value}/10</span>
                      </div>

                      <div className="w-full h-3 bg-slate-700/50 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${cfg.colorClass} shadow-lg transition-all duration-500`}
                          style={{ width: `${value * 10}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ================= Resume Insights ================= */}
            <div className="section-card mt-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="icon-container-lg bg-violet-500/20 text-violet-300">
                  🧠
                </div>
                <h3 className="text-slate-100 font-semibold text-lg">
                  Resume Insights
                </h3>
              </div>

              <div className="bg-slate-800/40 rounded-xl p-5 border border-slate-600/30 space-y-4">
                {(analysis.actionItems || []).slice(0, 3).map((item, i) => (
                  <div key={i} className="flex gap-3">
                    <span className="text-violet-400 mt-1">●</span>
                    <p className="text-slate-200 text-sm leading-relaxed">
                      {item}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* ================= Pro Tips ================= */}
            <div className="section-card mt-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="icon-container-lg bg-emerald-500/20 text-emerald-300">
                  💡
                </div>
                <h3 className="text-slate-100 font-semibold text-lg">
                  Pro Tips
                </h3>
              </div>

              <div className="bg-slate-800/40 rounded-xl p-5 border border-slate-600/30 space-y-4">
                {(analysis.proTips || []).slice(0, 3).map((tip, i) => (
                  <div key={i} className="flex gap-3">
                    <span className="text-emerald-400 mt-1">●</span>
                    <p className="text-slate-200 text-sm leading-relaxed">
                      {tip}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* ================= ATS Optimization ================= */}
            <div className="section-card mt-10 mb-20">
              <div className="flex items-center gap-3 mb-6">
                <div className="icon-container-lg bg-blue-500/20 text-blue-300">
                  🤖
                </div>
                <h3 className="text-slate-100 font-semibold text-lg">
                  ATS Optimization
                </h3>
              </div>

              {/* What is ATS */}
              <div className="bg-slate-800/40 rounded-xl p-5 border border-slate-600/30 mb-6">
                <h4 className="text-blue-300 font-semibold mb-2">
                  What is ATS?
                </h4>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Applicant Tracking Systems (ATS) are used by employers to
                  automatically screen resumes based on formatting, keywords,
                  and structure before human review.
                </p>
              </div>

              {/* Checklist */}
              <div className="bg-slate-800/40 rounded-xl p-5 border border-slate-600/30">
                <h4 className="text-blue-300 font-semibold mb-4">
                  ATS Compatibility Checklist
                </h4>

                <div className="grid sm:grid-cols-2 gap-3">
                  {(presenceChecklist || []).map((item, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 bg-slate-900/40 rounded-lg px-4 py-2 border border-slate-700/40"
                    >
                      <span
                        className={
                          item.present ? "text-green-400" : "text-red-400"
                        }
                      >
                        {item.present ? "✔" : "✖"}
                      </span>
                      <span className="text-slate-200 text-sm">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ================= Keywords ================= */}
            <div className="section-card mt-5 mb-20">
              <h3 className="text-blue-400 font-semibold text-lg mb-4">
                Recommended Keywords
              </h3>
              <div className="flex flex-wrap gap-2">
                {analysis.keywords?.map((k, i) => (
                  <span key={i} className="keyword-tag">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
