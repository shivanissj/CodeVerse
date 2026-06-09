 import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { Editor } from "@monaco-editor/react";
import "./UserTestPage.css";

export default function UserTestPage() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const [test, setTest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mcqCodingAnswers, setMcqCodingAnswers] = useState({});
  const [shortAnswers, setShortAnswers] = useState({});
  const [longAnswers, setLongAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [timerSec, setTimerSec] = useState(0);
  const timerRef = useRef(null);
  const [runningOutput, setRunningOutput] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const backendURL = "http://localhost:3000"; // <- Express server

  // Check login
  useEffect(() => {
    const sUser = localStorage.getItem("user");
    if (!sUser) {
      alert("You must login to take test.");
      navigate("/", { replace: true });
    }
  }, [navigate]);

  // Fetch test data
  useEffect(() => {
    if (!testId) return;
    const fetchTest = async () => {
      try {
        setLoading(true);
        const resTest = await axios.get(`${backendURL}/api/tests/${encodeURIComponent(testId)}`);
        const rawTest = resTest.data;
        setTest(rawTest);
        setTimerSec((rawTest.duration || 0) * 60);
      } catch (err) {
        console.error(err);
        alert("Failed to load test.");
        navigate("/", { replace: true });
      } finally {
        setLoading(false);
      }
    };
    fetchTest();
  }, [testId, navigate]);

  // Timer
  useEffect(() => {
    if (!test || submitted) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimerSec((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current);
          autoSubmit();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [test, submitted]);

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // MCQ & Coding handlers
  const handleMCQSingle = (qid, optionId) => {
    if (submitted) return;
    setMcqCodingAnswers(prev => ({ ...prev, [qid]: optionId }));
  };

  const handleMCQMultiple = (qid, optionId, checked) => {
    if (submitted) return;
    setMcqCodingAnswers(prev => {
      const cur = new Set(prev[qid] || []);
      if (checked) cur.add(optionId);
      else cur.delete(optionId);
      return { ...prev, [qid]: Array.from(cur).sort((a, b) => a - b) };
    });
  };

  const handleCodeChange = (qid, value) => {
    if (submitted) return;
    setMcqCodingAnswers(prev => ({ ...prev, [qid]: { ...prev[qid], source: value } }));
  };

  const handleCodeLangChange = (qid, lang) => {
  if (submitted) return;
  setMcqCodingAnswers(prev => ({
    ...prev,
    [qid]: { 
      ...prev[qid],
      language: lang,
      source: prev[qid]?.source || test.questions.find(q => q.questionId === qid)?.template || ""
    }
  }));
};

  const handleCodeStdinChange = (qid, stdin) => {
    if (submitted) return;
    setMcqCodingAnswers(prev => ({ ...prev, [qid]: { ...prev[qid], stdin } }));
  };

  const runCode = async (qid) => {
  const codeAns = mcqCodingAnswers[qid] || {};
const source = codeAns.source || test.questions.find(q => q.questionId === qid)?.template || "";

// Ensure language is picked from the latest selection
const language = codeAns.language || test.questions.find(q => q.questionId === qid)?.language || "python";

  if (!source.trim()) { alert("Write code before running."); return; }

  setRunningOutput(o => ({ ...o, [qid]: { loading: true } }));

  try {
    const res = await axios.post(`${backendURL}/api/tests/judge0/run`, {
  source_code: source,
  language,
  stdin: codeAns.stdin || ""
});


    setRunningOutput(o => ({ ...o, [qid]: { loading: false, result: res.data.output } }));
  } catch (err) {
    console.error(err);
    setRunningOutput(o => ({ ...o, [qid]: { loading: false, error: err.response?.data?.error || "Run failed" } }));
  }
};


  // Short & Long answer handlers
  const handleShortAnswer = (id, text) => {
    if (submitted) return;
    setShortAnswers(prev => ({ ...prev, [id]: text }));
  };

  const handleLongAnswer = (id, text) => {
    if (submitted) return;
    setLongAnswers(prev => ({ ...prev, [id]: text }));
  };

 // Submit test and then evaluate marks
const submitTest = async () => {
  if (submitted) return;
  const sUser = localStorage.getItem("user");
  if (!sUser) { alert("User not logged in."); return; }
  const parsedUser = JSON.parse(sUser);

  const payloadAnswers = [
    ...test.questions
      .filter(q => ["mcq_single","mcq_multiple","coding"].includes(q.type))
      .map(q => {
        const a = mcqCodingAnswers[q.questionId];
        if (q.type === "mcq_single") 
          return { questionId: q.questionId, type: q.type, selected: a || null };
        if (q.type === "mcq_multiple") 
          return { questionId: q.questionId, type: q.type, selected: a || [] };
        if (q.type === "coding") 
          return { questionId: q.questionId, type: q.type, source: a?.source || "", language: a?.language || "python", stdin: a?.stdin || "" };
      }),
    ...Object.entries(shortAnswers).map(([id, text]) => ({ questionId: id, type: "short", text })),
    ...Object.entries(longAnswers).map(([id, text]) => ({ questionId: id, type: "long", text })),
  ];

  setIsSubmitting(true);
  try {
    const timeAllowedSec = (test.duration || 0) * 60;
    const timeTakenSec = Math.max(0, timeAllowedSec - timerSec);

    // 1️⃣ Submit test
    const submitRes = await axios.post(
      `${backendURL}/api/tests/${encodeURIComponent(test.testId)}/submit`,
      {
        userId: parsedUser.id,
        answers: payloadAnswers,
        timeTakenSec
      }
    );

    setSubmitted(true);
    setIsSubmitting(false);
    alert("Test submitted successfully.");

    // 2️⃣ Call evaluate API immediately after submission
    const evaluateRes = await axios.post(
      `${backendURL}/api/tests/${encodeURIComponent(test.testId)}/evaluate/${submitRes.data.submissionId}`
    );

    const totalMarks = test.questions.reduce((sum, q) => sum + Number(q.marks || 0), 0);
const obtainedScore = Math.round(evaluateRes.data.score);

alert(`Your score: ${obtainedScore} / ${totalMarks}`);

  } catch (err) {
    console.error("Submission/Evaluation error:", err.response?.data || err.message);
    setIsSubmitting(false);

    const errorMsg = err.response?.data?.error || err.response?.data?.message || "Submission/Evaluation failed.";
    alert(errorMsg);
  }
};



  const autoSubmit = async () => {
    if (!submitted) {
      alert("Time's up! Auto-submitting your test...");
      await submitTest();
    }
  };

  if (loading || !test) return <div className="user-test-page"><p>Loading test...</p></div>;

  return (
    <div className="user-test-page">
      <header className="test-header">
        <h2>{test.name}</h2>
        <p>{test.description}</p>
        <div className="meta">
          <span>Duration: {test.duration} min</span>
          <span className={`timer ${timerSec <= 30 ? "urgent" : ""}`}>Time left: {formatTime(timerSec)}</span>
          <span>{submitted ? "Submitted" : "In progress"}</span>
        </div>
      </header>

      <ol className="questions-ol">
        {test.questions.map((q, idx) => (
          <li
            key={
              q.type === "short" ? `short-${q.questionId}` :
              q.type === "long" ? `long-${q.questionId}` :
              q.questionId
            }
            className={`question-item ${q.type}`}
          >
            <div className="q-top">
              <strong>Q{idx + 1}.</strong>
              <span className="q-text">{q.questionText}</span>
              <span className="marks">({q.marks} marks)</span>
            </div>

            {q.type === "mcq_single" && (
              <div className="options">
                {q.options.map(opt => (
                  <label key={opt.optionId} className="option-row">
                    <input
                      type="radio"
                      name={`q-${q.questionId}`}
                      checked={mcqCodingAnswers[q.questionId] === opt.optionId}
                      disabled={submitted}
                      onChange={() => handleMCQSingle(q.questionId, opt.optionId)}
                    />
                    <span>{opt.text}</span>
                  </label>
                ))}
              </div>
            )}

            {q.type === "mcq_multiple" && (
              <div className="options">
                {q.options.map(opt => {
                  const checked = (mcqCodingAnswers[q.questionId] || []).includes(opt.optionId);
                  return (
                    <label key={opt.optionId} className="option-row">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={submitted}
                        onChange={(e) => handleMCQMultiple(q.questionId, opt.optionId, e.target.checked)}
                      />
                      <span>{opt.text}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {q.type === "short" && (
              <input
                type="text"
                value={shortAnswers[q.questionId] || ""}
                disabled={submitted}
                onChange={(e) => handleShortAnswer(q.questionId, e.target.value)}
                placeholder="Type your short answer..."
              />
            )}

            {q.type === "long" && (
              <textarea
                value={longAnswers[q.questionId] || ""}
                disabled={submitted}
                onChange={(e) => handleLongAnswer(q.questionId, e.target.value)}
                placeholder="Type your detailed/long answer..."
              />
            )}

            {q.type === "coding" && (
              <div className="coding-block">
                <div className="coding-meta">
                  <label>
                    Language:
                    <select
                      value={mcqCodingAnswers[q.questionId]?.language || q.language || "python"}
                      disabled={submitted}
                      onChange={(e) => handleCodeLangChange(q.questionId, e.target.value)}
                    >
                      <option value="python">Python</option>
                      <option value="cpp">C++</option>
                      <option value="java">Java</option>
                      <option value="javascript">JavaScript</option>
                    </select>
                  </label>
                  <button
                    onClick={() => runCode(q.questionId)}
                    disabled={submitted || runningOutput[q.questionId]?.loading}
                  >
                    {runningOutput[q.questionId]?.loading ? "Running..." : "Run"}
                  </button>
                </div>

                <Editor
                  height="300px"
                  language={mcqCodingAnswers[q.questionId]?.language || q.language || "python"}
                  value={mcqCodingAnswers[q.questionId]?.source || q.template || ""}
                  onChange={(v) => handleCodeChange(q.questionId, v)}
                  options={{ minimap: { enabled: false }, fontSize: 14, automaticLayout: true }}
                />

                <div className="stdin">
                  <label>STDIN (optional)</label>
                  <input
                    type="text"
                    value={mcqCodingAnswers[q.questionId]?.stdin || ""}
                    disabled={submitted}
                    onChange={(e) => handleCodeStdinChange(q.questionId, e.target.value)}
                  />
                </div>

                <div className="run-output">
                  <strong>Output / Result:</strong>
                  <div className="output-box">
                    {runningOutput[q.questionId]?.loading && <div>Running...</div>}
                    {runningOutput[q.questionId]?.error && <div className="err">{runningOutput[q.questionId].error}</div>}
                    {runningOutput[q.questionId]?.result && (
                      <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(runningOutput[q.questionId].result, null, 2)}</pre>
                    )}
                    {!runningOutput[q.questionId] && <div className="muted">No run output yet.</div>}
                  </div>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>

      <div className="submit-area">
        <button onClick={submitTest} disabled={submitted || isSubmitting}>
          {isSubmitting ? "Submitting..." : "Submit Test"}
        </button>
        {submitted && <span className="submitted-note">Submitted — thank you!</span>}
      </div>
    </div>
  );
}
