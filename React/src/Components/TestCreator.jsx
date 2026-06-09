 import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./TestCreator.css";

function TestCreator() {
  const navigate = useNavigate();
  const [creatorId, setCreatorId] = useState("");
  const [test, setTest] = useState({
    name: "",
    description: "",
    duration: "",
    questions: [],
    link: "",
  });
  
  const [currentQuestion, setCurrentQuestion] = useState({
  type: "mcq_single",
  questionText: "",
  description: "",
  marks: "",
  options: [],
  expectedOutput: "",
  language: "python"  // default language
});

  // Load user from localStorage and check role
  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      alert("You must login first!");
      navigate("/", { replace: true });
      return;
    }

    const parsedUser = JSON.parse(storedUser);

    if (parsedUser.role !== "creator") {
      alert("Access denied! Only creators can access this page.");
      navigate("/", { replace: true });
      return;
    }

    setCreatorId(parsedUser.id);
  }, [navigate]);

  // Add option for MCQ questions
  const addOption = () => {
    setCurrentQuestion((prev) => ({
      ...prev,
      options: [...prev.options, { text: "", isCorrect: false }],
    }));
  };

  // Add question to test
  const addQuestion = () => {
    if (!currentQuestion.questionText.trim())
      return alert("⚠️ Enter question text!");
    if (!currentQuestion.marks || Number(currentQuestion.marks) <= 0)
      return alert("⚠️ Enter valid marks!");

    if (["mcq_single", "mcq_multiple"].includes(currentQuestion.type)) {
      if (currentQuestion.options.length < 2) {
        return alert("⚠️ Add at least 2 options!");
      }
      if (!currentQuestion.options.some((opt) => opt.isCorrect)) {
        return alert("⚠️ Select at least one correct option!");
      }
      if (currentQuestion.options.some((opt) => !opt.text.trim())) {
        return alert("⚠️ Option text cannot be empty!");
      }
    }

    setTest((prev) => ({
      ...prev,
      questions: [...prev.questions, currentQuestion],
    }));

    setCurrentQuestion({
      type: "mcq_single",
      questionText: "",
      description: "",
      marks: "",
      options: [],
      expectedOutput: "",
    });
  };

  const generateLink = async () => {
  if (!test.testId) {
    return alert("⚠️ Please save the test first before generating link!");
  }

  try {
    const res = await axios.post("http://localhost:3000/api/tests/generate-link", {
      testId: test.testId,
      creatorId: creatorId,
    });

    setTest((prev) => ({ ...prev, link: res.data.link }));
    alert(`✅ Unique link generated: ${res.data.link}`);
  } catch (err) {
    console.error(err);
    alert("❌ Error generating link!");
  }
};


  // Save test
// Save test
const saveTest = async () => {
  if (!test.name.trim() || !test.description.trim() || !test.duration) {
    return alert("⚠️ Please fill all test details!");
  }
  if (test.questions.length === 0) {
    return alert("⚠️ Add at least one question!");
  }

  try {
    const res = await axios.post("http://localhost:3000/api/tests", {
      ...test,
      duration: Number(test.duration),
      creatorId: creatorId,
    });

    // ✅ Backend sends { message: "Test created successfully", testId }
    if (res.data.testId) {
      setTest((prev) => ({ ...prev, testId: res.data.testId })); // save testId in state
    }

    alert("✅ Test saved successfully!");
  } catch (err) {
    console.error(err);
    alert("❌ Error saving test!");
  }
};


  return (
    <div className="test-creator">
      <h2>Create Test</h2>
      <p>Logged in Creator ID: {creatorId}</p>

      <label>Test Name</label>
      <input
        type="text"
        value={test.name}
        onChange={(e) => setTest({ ...test, name: e.target.value })}
        required
      />

      <label>Description</label>
      <textarea
        value={test.description}
        onChange={(e) => setTest({ ...test, description: e.target.value })}
        required
      />

      <label>Duration (minutes)</label>
      <input
        type="number"
        min="1"
        value={test.duration}
        onChange={(e) => setTest({ ...test, duration: e.target.value })}
        required
      />

      <h3>Add Question</h3>
      <label>Type</label>
      <select
        value={currentQuestion.type}
        onChange={(e) =>
          setCurrentQuestion({ ...currentQuestion, type: e.target.value })
        }
      >
        <option value="mcq_single">MCQ - Single Answer</option>
        <option value="mcq_multiple">MCQ - Multiple Answer</option>
        <option value="coding">Coding</option>
        <option value="short">Short Answer</option>
        <option value="long">Long Answer</option>
      </select>

      <label>Question</label>
      <input
        type="text"
        value={currentQuestion.questionText}
        onChange={(e) =>
          setCurrentQuestion({
            ...currentQuestion,
            questionText: e.target.value,
          })
        }
        required
      />

      <label>Marks</label>
      <input
        type="number"
        min="1"
        value={currentQuestion.marks}
        onChange={(e) =>
          setCurrentQuestion({ ...currentQuestion, marks: e.target.value })
        }
        required
      />

      {["mcq_single", "mcq_multiple"].includes(currentQuestion.type) && (
        <div>
          <button type="button" onClick={addOption}>
            ➕ Add Option
          </button>
          {currentQuestion.options.map((opt, idx) => (
            <div className="option-row" key={idx}>
              <input
                type="text"
                value={opt.text}
                placeholder={`Option ${idx + 1}`}
                onChange={(e) => {
                  const newOptions = [...currentQuestion.options];
                  newOptions[idx].text = e.target.value;
                  setCurrentQuestion({ ...currentQuestion, options: newOptions });
                }}
                required
              />
              {currentQuestion.type === "mcq_single" && (
                <input
                  type="radio"
                  name="correctOption"
                  checked={opt.isCorrect}
                  onChange={() => {
                    const newOptions = currentQuestion.options.map((o, i) => ({
                      ...o,
                      isCorrect: i === idx,
                    }));
                    setCurrentQuestion({ ...currentQuestion, options: newOptions });
                  }}
                />
              )}
              {currentQuestion.type === "mcq_multiple" && (
                <input
                  type="checkbox"
                  checked={opt.isCorrect}
                  onChange={(e) => {
                    const newOptions = [...currentQuestion.options];
                    newOptions[idx].isCorrect = e.target.checked;
                    setCurrentQuestion({ ...currentQuestion, options: newOptions });
                  }}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {currentQuestion.type === "coding" && (
  <>
    <label>Description</label>
    <textarea
      value={currentQuestion.description}
      onChange={(e) =>
        setCurrentQuestion({ ...currentQuestion, description: e.target.value })
      }
    />

    <label>Expected Output</label>
    <input
      type="text"
      value={currentQuestion.expectedOutput}
      onChange={(e) =>
        setCurrentQuestion({ ...currentQuestion, expectedOutput: e.target.value })
      }
    />

    <label>Preferred Language</label>
    <select
      value={currentQuestion.language}
      onChange={(e) =>
        setCurrentQuestion({ ...currentQuestion, language: e.target.value })
      }
    >
      <option value="python">Python</option>
      <option value="cpp">C++</option>
      <option value="java">Java</option>
      <option value="javascript">JavaScript</option>
    </select>
  </>
)}

      <button type="button" onClick={addQuestion}>
        ➕ Add Question
      </button>
       



      <h3>Preview</h3>
      <div className="test-preview">
        <header className="preview-header">
          <h2>{test.name || "Untitled Test"}</h2>
          <p className="desc">{test.description}</p>
          <p className="duration">Duration: {test.duration} minutes</p>
        </header>

        <ol className="question-list">
          {test.questions.map((q, idx) => (
            <li key={idx} className="question-item">
              <p className="question-text">
                {q.questionText} <span className="marks">({q.marks} marks)</span>
              </p>

              {q.type === "mcq_single" && (
  <div className="options-inline">
    {q.options.map((opt, i) => (
      <span
        key={i}
        className={`option-bullet ${opt.isCorrect ? "correct" : "wrong"}`}
      >
        ● {opt.text}
      </span>
    ))}
  </div>
)}

{q.type === "mcq_multiple" && (
  <div className="options-inline">
    {q.options.map((opt, i) => (
      <span
        key={i}
        className={`option-bullet ${opt.isCorrect ? "correct" : "wrong"}`}
      >
        ● {opt.text}
      </span>
    ))}
  </div>
)}


           {q.type === "coding" && (
  <div className="coding-block">
    <p>{q.description}</p>
    <textarea disabled placeholder="Write your code here..."></textarea>
    <p className="expected">
      <b>Expected Output:</b> {q.expectedOutput}
    </p>
    <p className="language">
      <b>Language:</b> {q.language}
    </p>
  </div>
)}


              {q.type === "short" && (
                <input type="text" disabled placeholder="Short answer..." />
              )}

              {q.type === "long" && (
                <textarea disabled placeholder="Long answer..."></textarea>
              )}
            </li>
          ))}
        </ol>
      </div>

      <button type="button" onClick={saveTest}>
        💾 Save Test
      </button>
<button type="button" onClick={generateLink} style={{ marginTop: "10px",marginLeft:"10px" }}>
  🔗 Generate Link
</button>

     {test.link && (
  <div className="test-link-box" style={{ marginTop: "10px" }}>
    <label>Your Test Link:</label>
    <input type="text" value={test.link} readOnly />
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(test.link);
        alert("✅ Link copied to clipboard!");
      }}
    >
      Copy Link
    </button>
  </div>
)}

    </div>
  );
}

export default TestCreator;
