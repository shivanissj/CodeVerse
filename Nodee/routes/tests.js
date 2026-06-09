 import express from "express";
import db from "../db.js";
// Missing
import axios from 'axios'; // or
 
const router = express.Router();


import crypto from "crypto";
import dotenv from "dotenv";
dotenv.config();


import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});


 
 // =====================
// Run code separately using Judge0
// =====================
router.post("/judge0/run", async (req, res) => {
  const { source_code, language, stdin } = req.body;

  if (!source_code || !language) {
    return res.status(400).json({ error: "Missing source code or language" });
  }

  try {
    const output = await runCodeWithJudge0(source_code, language, stdin || "");
    res.json({ output }); // wrap in JSON for consistency
  } catch (err) {
    console.error("Error running code:", err.message);
    res.status(500).json({ error: "Code execution failed" });
  }
});

async function evaluateShortOrLong(studentAnswer, questionText) {
  const prompt = `
You are an exam evaluator.
Decide if the student's answer correctly answers the question.
Return only "true" or "false". Do NOT add explanations.

Question: """${questionText}"""
Answer: """${studentAnswer}"""
`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0,
    });

    let text = completion.choices[0].message.content
  .replace(/[`"']/g, "") // remove quotes/backticks
  .trim()
  .toLowerCase();

if (text === "true") return true;
if (text === "false") return false;

// fallback
return false;

  } catch (err) {
    console.error("OpenAI eval error:", err);
    return false;
  }
}



router.post("/test-evaluate", async (req, res) => {
  const { studentAnswer, correctAnswer } = req.body;

  if (!studentAnswer || !correctAnswer) {
    return res.status(400).json({ error: "Missing studentAnswer or correctAnswer" });
  }

  const result = await evaluateShortOrLong(studentAnswer, correctAnswer);

  res.json({
    studentAnswer,
    correctAnswer,
    evaluation: result
  });
});




// Create a new test with questions
router.post("/", async (req, res) => {
  const { name, description, duration, questions, creatorId } = req.body;

  if (!name || !description || !duration || !creatorId) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const conn = await db.getConnection(); // works now because db is a pool
  try {
    await conn.beginTransaction();

    // 1️⃣ Insert into Test table
    const [testRes] = await conn.query(
      "INSERT INTO Test (TestName, Description, Duration, CreatorID) VALUES (?, ?, ?, ?)",
      [name, description, duration, creatorId]
    );
    const testId = testRes.insertId;

    // 2️⃣ Loop through questions
    for (const q of questions) {
      const { type, questionText, marks, description, options, expectedOutput, language } = q;

      // MCQ and Coding go into Question table
      if (type === "mcq_single" || type === "mcq_multiple" || type === "coding") {
        const [qRes] = await conn.query(
          "INSERT INTO Question (TestID, QuestionType, QuestionText, QuestionMarks, Description) VALUES (?, ?, ?, ?, ?)",
          [testId, type, questionText, marks || 0, description || ""]
        );
        const questionId = qRes.insertId;

        // MCQ options
        if (type === "mcq_single" || type === "mcq_multiple") {
          for (const opt of options) {
            await conn.query(
              "INSERT INTO MCQOption (QuestionID, OptionText, IsCorrect) VALUES (?, ?, ?)",
              [questionId, opt.text, opt.isCorrect ? 1 : 0]
            );
          }
        }

        // Coding question details
        if (type === "coding") {
          await conn.query(
            "INSERT INTO CodingQuestion (QuestionID, ExpectedOutput, Language) VALUES (?, ?, ?)",
            [questionId, expectedOutput || "", language || "python"]
          );
        }
      }
if (type === "short") {
  await conn.query(
    "INSERT INTO ShortQuestion (TestID, QuestionText, QuestionMarks, CorrectAnswer) VALUES (?, ?, ?, ?)",
    [testId, questionText, marks || 0, q.correctAnswer || ""]
  );
}

if (type === "long") {
  await conn.query(
    "INSERT INTO LongQuestion (TestID, QuestionText, QuestionMarks, CorrectAnswer) VALUES (?, ?, ?, ?)",
    [testId, questionText, marks || 0, q.correctAnswer || ""]
  );
}


    }

    await conn.commit();
    res.json({ message: "Test created successfully", testId });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: "Failed to create test" });
  } finally {
    conn.release(); // release back to pool
  }
});







router.post("/generate-link", async (req, res) => {
  const { testId, creatorId } = req.body;
  if (!testId || !creatorId) {
    return res.status(400).json({ error: "Missing testId or creatorId" });
  }

  const conn = await db.getConnection();
  try {
    // check if already exists
    const [rows] = await conn.query("SELECT Link FROM TestLink WHERE TestID = ?", [testId]);
    if (rows.length > 0) {
      return res.json({ message: "Link already exists", link: rows[0].Link });
    }

    // generate slug + link
    const slug = crypto.randomBytes(6).toString("hex");
    const link = `http://localhost:5174/test/${slug}`;

    await conn.query(
      "INSERT INTO TestLink (TestID, CreatorID, Link) VALUES (?, ?, ?)",
      [testId, creatorId, link]
    );

    res.json({ message: "Link generated successfully", link });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  } finally {
    conn.release();
  }
});








// GET /api/tests/:testId  (fetch full test details + questions)
router.get("/:testId", async (req, res) => {
  const { testId } = req.params;
  if (!testId) return res.status(400).json({ error: "Missing testId" });

  const conn = await db.getConnection();
  try {
    // 1️⃣ Fetch test info
    const [testRows] = await conn.query(
      `SELECT TestID AS testId, TestName AS name, Description AS description, Duration AS duration 
       FROM Test 
       WHERE TestID = ?`,
      [testId]
    );

    if (testRows.length === 0) {
      return res.status(404).json({ error: "Test not found" });
    }
    const test = testRows[0];

    // Prepare questions array
    const questions = [];

    // 2️⃣ MCQ single/multiple questions
    const [mcqRows] = await conn.query(
      `SELECT QuestionID AS questionId, QuestionType AS type, QuestionText AS questionText, 
              QuestionMarks AS marks 
       FROM Question 
       WHERE TestID = ? AND QuestionType IN ('mcq_single', 'mcq_multiple')`,
      [testId]
    );

    for (const q of mcqRows) {
      const [opts] = await conn.query(
        `SELECT OptionID AS optionId, OptionText AS text, IsCorrect AS isCorrect 
         FROM MCQOption 
         WHERE QuestionID = ? 
         ORDER BY OptionID ASC`,
        [q.questionId]
      );
      questions.push({ ...q, options: opts });
    }

    // 3️⃣ Coding questions
    const [codingRows] = await conn.query(
      `SELECT Q.QuestionID AS questionId, Q.QuestionType AS type, Q.QuestionText AS questionText, 
              Q.QuestionMarks AS marks, Q.Description AS description,
              C.ExpectedOutput AS expectedOutput, C.Language AS language
       FROM Question Q
       JOIN CodingQuestion C ON Q.QuestionID = C.QuestionID
       WHERE Q.TestID = ?`,
      [testId]
    );

    codingRows.forEach((q) => {
      questions.push({ ...q, template: "" }); // optional starter code template
    });

    // 4️⃣ Short Answer Questions
    const [shortRows] = await conn.query(
      `SELECT ShortQuestionID AS questionId, QuestionText AS questionText, QuestionMarks AS marks 
       FROM ShortQuestion 
       WHERE TestID = ?`,
      [testId]
    );

    shortRows.forEach((q) => {
      questions.push({ ...q, type: "short" });
    });

    // 5️⃣ Long Answer Questions
    const [longRows] = await conn.query(
      `SELECT LongQuestionID AS questionId, QuestionText AS questionText, QuestionMarks AS marks 
       FROM LongQuestion 
       WHERE TestID = ?`,
      [testId]
    );

    longRows.forEach((q) => {
      questions.push({ ...q, type: "long" });
    });

    // ✅ Final Response
    res.json({ ...test, questions });
  } catch (err) {
    console.error("Error in GET /tests/:testId:", err);
    res.status(500).json({ error: "Failed to fetch test" });
  } finally {
    conn.release();
  }
});
 







router.post("/:testId/submit", async (req, res) => {
  const { testId } = req.params;
  const { userId, answers, timeTakenSec } = req.body;

  if (!testId || !userId || !answers) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1️⃣ Insert submission record
    const [submissionResult] = await conn.query(
      "INSERT INTO Submission (TestID, UserID) VALUES (?, ?)",
      [testId, userId]
    );
    const submissionId = submissionResult.insertId;

    // 2️⃣ Insert answers
    for (const ans of answers) {
      const { questionId, type } = ans;

      if (type === "mcq_single") {
        await conn.query(
          "INSERT INTO SubmissionMCQSingle (SubmissionID, QuestionID, SelectedOptionID) VALUES (?, ?, ?)",
          [submissionId, questionId, ans.selected || null]
        );
      } 
      else if (type === "mcq_multiple") {
        for (const opt of ans.selected || []) {
          await conn.query(
            "INSERT INTO SubmissionMCQMultiple (SubmissionID, QuestionID, SelectedOptionID) VALUES (?, ?, ?)",
            [submissionId, questionId, opt]
          );
        }
      } 
      else if (type === "short") {
  await conn.query(
    "INSERT INTO SubmissionShort (SubmissionID, QuestionID, AnswerText) VALUES (?, ?, ?)",
    [submissionId, questionId, ans.text || ""]
  );
}

else if (type === "long") {
  await conn.query(
    "INSERT INTO SubmissionLong (SubmissionID, QuestionID, AnswerText) VALUES (?, ?, ?)",
    [submissionId, questionId, ans.text || ""]
  );
}

      else if (type === "coding") {
  // directly use CodingQuestionID from request
  await conn.query(
    "INSERT INTO SubmissionCoding (SubmissionID, QuestionID, SourceCode, Language, StdIn) VALUES (?, ?, ?, ?, ?)",
    [submissionId, questionId, ans.source, ans.language, ans.stdin || ""]
  );
}

    }

    await conn.commit();
    res.json({ success: true, submissionId });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: "User can submit test only once", details: err.message });
  } finally {
    conn.release();
  }
});








router.post("/:testId/evaluate/:submissionId", async (req, res) => {
  const { testId, submissionId } = req.params;
  const conn = await db.getConnection();

  try {
    // =====================
    // 1️⃣ Fetch submissions
    // =====================
    const [mcqSingle] = await conn.query(
      `SELECT s.SubmissionID, q.QuestionMarks, sm.QuestionID, sm.SelectedOptionID, o.IsCorrect
       FROM SubmissionMCQSingle sm
       JOIN Submission s ON sm.SubmissionID = s.SubmissionID
       JOIN Question q ON sm.QuestionID = q.QuestionID
       LEFT JOIN MCQOption o ON sm.SelectedOptionID = o.OptionID
       WHERE s.SubmissionID = ?`,
      [submissionId]
    );

    const [mcqMultiple] = await conn.query(
      `SELECT s.SubmissionID, q.QuestionMarks, sm.QuestionID, sm.SelectedOptionID, o.IsCorrect
       FROM SubmissionMCQMultiple sm
       JOIN Submission s ON sm.SubmissionID = s.SubmissionID
       JOIN Question q ON sm.QuestionID = q.QuestionID
       LEFT JOIN MCQOption o ON sm.SelectedOptionID = o.OptionID
       WHERE s.SubmissionID = ?`,
      [submissionId]
    );

    const [shortAnswers] = await conn.query(
      `SELECT ss.AnswerText, q.QuestionMarks, ss.QuestionID
       FROM SubmissionShort ss
       JOIN ShortQuestion q ON ss.QuestionID = q.ShortQuestionID
       WHERE ss.SubmissionID = ?`,
      [submissionId]
    );

    const [longAnswers] = await conn.query(
      `SELECT sl.AnswerText, q.QuestionMarks, sl.QuestionID
       FROM SubmissionLong sl
       JOIN LongQuestion q ON sl.QuestionID = q.LongQuestionID
       WHERE sl.SubmissionID = ?`,
      [submissionId]
    );

    const [codingAnswers] = await conn.query(
      `SELECT sc.SourceCode, sc.Language, sc.StdIn, cq.ExpectedOutput, q.QuestionMarks
       FROM SubmissionCoding sc
       JOIN CodingQuestion cq ON sc.QuestionID = cq.QuestionID
       JOIN Question q ON cq.QuestionID = q.QuestionID
       WHERE sc.SubmissionID = ?`,
      [submissionId]
    );

    let totalScore = 0;

    // =====================
    // 2️⃣ Evaluate MCQ Single
    // =====================
    for (const row of mcqSingle) {
      if (row.IsCorrect === 1) totalScore += Number(row.QuestionMarks);
    }

    // =====================
    // 3️⃣ Evaluate MCQ Multiple
 // =====================
// 3️⃣ Evaluate MCQ Multiple (fixed)
// =====================
const answersGrouped = {};
for (const row of mcqMultiple) {
  if (!answersGrouped[row.QuestionID])
    answersGrouped[row.QuestionID] = { selected: [], correctOptions: [], marks: Number(row.QuestionMarks) };

  answersGrouped[row.QuestionID].selected.push(row.SelectedOptionID);

  if (row.IsCorrect === 1) answersGrouped[row.QuestionID].correctOptions.push(row.OptionID);
}

// Compare arrays to give full marks only if exactly correct
for (const qId in answersGrouped) {
  const g = answersGrouped[qId];
  g.selected.sort();
  g.correctOptions.sort();
  if (JSON.stringify(g.selected) === JSON.stringify(g.correctOptions)) {
    totalScore += g.marks;
  }
}

    // =====================
    // 4️⃣ Evaluate Short/Long Answers
  for (const ans of shortAnswers) {
  const [ref] = await conn.query(
    "SELECT QuestionText, QuestionMarks FROM ShortQuestion WHERE ShortQuestionID = ?",
    [ans.QuestionID]
  );
  const questionText = ref?.[0]?.QuestionText || "";
  const marks = Number(ref?.[0]?.QuestionMarks || 0);

  if (!questionText) {
    console.warn("Empty questionText for ShortQuestionID:", ans.QuestionID);
    continue;
  }

  const isCorrect = await evaluateShortOrLong(ans.AnswerText, questionText);

  if (isCorrect) totalScore += marks;

  // store evaluation result (optional but recommended)
  await conn.query(
    "UPDATE SubmissionShort SET IsCorrect = ? WHERE SubmissionID = ? AND QuestionID = ?",
    [isCorrect ? 1 : 0, submissionId, ans.QuestionID]
  );
}

for (const ans of longAnswers) {
  const [ref] = await conn.query(
    "SELECT QuestionText, QuestionMarks FROM LongQuestion WHERE LongQuestionID = ?",
    [ans.QuestionID]
  );
  const questionText = ref?.[0]?.QuestionText || "";
  const marks = Number(ref?.[0]?.QuestionMarks || 0);

  if (!questionText) {
    console.warn("Empty questionText for LongQuestionID:", ans.QuestionID);
    continue;
  }

  const isCorrect = await evaluateShortOrLong(ans.AnswerText, questionText);

  if (isCorrect) totalScore += marks;

  await conn.query(
    "UPDATE SubmissionLong SET IsCorrect = ? WHERE SubmissionID = ? AND QuestionID = ?",
    [isCorrect ? 1 : 0, submissionId, ans.QuestionID]
  );
}


    // =====================
    // 5️⃣ Evaluate Coding
 
/**
 * Robust Java wrapper:
 * - removes package statement
 * - strips comments (single-line and multi-line) when searching
 * - finds a top-level class name (if any) and renames it to User_<OldName>
 * - appends a public class Main with a reflective main() that attempts to
 *   call User_<OldName>.main(String[]) or User_<OldName>.run() (static or instance)
 */
function wrapJavaCode(source) {
  if (!source) return `public class Main { public static void main(String[] args) { } }`;

  // 1) remove package declaration (Judge0 compiles as Main.java)
  let code = source.replace(/^\s*package\s+[\w.]+;\s*/m, "");

  // 2) strip comments for detection (keep original for embedding)
  const detectionCode = code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").trim();

  // 3) find first top-level class name (public or not)
  // match patterns like: "public class Name", "class Name", optionally prefixed by annotations/ modifiers
  const classRegex = /(?:^|\n)\s*(?:@[\w.]+\s*)*(?:public\s+|private\s+|protected\s+)?(?:final\s+|abstract\s+|sealed\s+|non-sealed\s+|static\s+)*class\s+([A-Za-z_]\w*)/m;
  const m = detectionCode.match(classRegex);

  if (!m) {
    // No class found -> wrap whole source inside Main.main
    // Keep original code inside the main so prints still work
    return `public class Main {
  public static void main(String[] args) throws Exception {
${code.split("\n").map(line => "    " + line).join("\n")}
  }
}`;
  }

  const oldName = m[1];
  const userName = `User_${oldName}`;

  // 4) rename the user's top-level class name to User_<old>
  //    Do a whole-word replace; avoid replacing inside string literals is hard, but this is pragmatic
  const safeRegex = new RegExp(`\\b${oldName}\\b`, "g");
  code = code.replace(safeRegex, userName);

  // 5) remove any leading 'public' modifier on the renamed class so we don't have file-name mismatch
  code = code.replace(new RegExp(`\\bpublic\\s+class\\s+${userName}\\b`), `class ${userName}`);

  // 6) Build reflective Main that tries to call:
  //    1) static main(String[])
  //    2) static run()
  //    3) instance run()
  // If user's class itself printed to stdout, that output is preserved.
  const wrapper = `
${code}

public class Main {
  public static void main(String[] args) {
    try {
      // Try to call a static main(String[]) if present
      try {
        java.lang.reflect.Method m = Class.forName("${userName}").getMethod("main", String[].class);
        if (m != null) {
          m.invoke(null, (Object) new String[0]);
          return;
        }
      } catch (NoSuchMethodException nsme) {
        // ignore and try run()
      }

      // Try static run()
      try {
        java.lang.reflect.Method r = Class.forName("${userName}").getMethod("run");
        if ((r.getModifiers() & java.lang.reflect.Modifier.STATIC) != 0) {
          r.invoke(null);
          return;
        } else {
          Object inst = Class.forName("${userName}").getDeclaredConstructor().newInstance();
          r.invoke(inst);
          return;
        }
      } catch (NoSuchMethodException nsme) {
        // ignore and finish
      }
    } catch (Throwable t) {
      // Print any runtime/reflect errors so Judge0 returns it in stderr (helpful for debugging)
      t.printStackTrace();
    }
  }
}
`;

  return wrapper;
}



for (const ans of codingAnswers) {
  let codeToRun = ans.SourceCode;

  if (ans.Language.toLowerCase() === "java") {
    codeToRun = wrapJavaCode(ans.SourceCode);
  }

  console.log("Code sent to Judge0:\n", codeToRun);

 const outputNormalized = normalizeCodingOutput(outputRaw);
const expectedNormalized = normalizeCodingOutput(ans.ExpectedOutput || "");

// Use line by line comparison if needed
if (outputNormalized === expectedNormalized) {
  totalScore += Number(ans.QuestionMarks);
} else {
  console.log("Mismatch found!");
  console.log("Output:", JSON.stringify(outputNormalized));
  console.log("Expected:", JSON.stringify(expectedNormalized));
}

}



    // =====================
    // 6️⃣ Save numeric score
    // =====================
    await conn.query("UPDATE Submission SET Score = ? WHERE SubmissionID = ?", [
      totalScore,
      submissionId,
    ]);

    res.json({ success: true, score: totalScore });
  } catch (err) {
    console.error("Error evaluating test:", err);
    res.status(500).json({ error: "Failed to evaluate test", details: err.message });
  } finally {
    conn.release();
  }
});

function normalizeCodingOutput(output) {
  if (!output) return "";
  return String(output)
    .replace(/\r/g, "")         // remove carriage returns
    .split("\n")                // split lines
    .map(line => line.trim())   // trim each line
    .filter(line => line !== "")// remove empty lines
    .join("\n");                // join with single newline
}


// ----------------- main function -----------------
async function runCodeWithJudge0(source, language, stdin) {
  try {
    const langMap = {
      python: 71,
      cpp: 54,
      java: 62,
      javascript: 63,
    };
    const langId = langMap[language.toLowerCase()] || 71;

    const { data: submission } = await axios.post(
      "https://judge0-ce.p.rapidapi.com/submissions?base64_encoded=false&wait=true",
      {
        source_code: source,
        language_id: langId,
        stdin: stdin || "",
      },
      {
        headers: {
          "Content-Type": "application/json",
          "X-RapidAPI-Key": process.env.RAPIDAPI_KEY,
          "X-RapidAPI-Host": "judge0-ce.p.rapidapi.com",
        },
      }
    );

    const rawOutput = submission.stdout || submission.stderr || submission.compile_output || "";
    console.log("---- Raw Judge0 Output ----");
console.log(JSON.stringify(outputRaw));
console.log("---- Expected Output ----");
console.log(JSON.stringify(ans.ExpectedOutput));
console.log("---- Normalized Output ----");
console.log(JSON.stringify(outputNormalized));
console.log("---- Normalized Expected ----");
console.log(JSON.stringify(expectedNormalized));

   return normalizeCodingOutput(rawOutput);
 // ✅ cleaned output
  } catch (err) {
    console.error("Judge0 error:", err.message);
    return "";
  }
}

 


export default router; 