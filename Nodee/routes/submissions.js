/* import express from "express";
import { db } from "../db.js";
import axios from "axios";

const router = express.Router();

// --------------------
// SUBMIT TEST
// --------------------
router.post("/submit/:testId/:rid", async (req, res) => {
  const { testId, rid } = req.params;
  const { mcqAnswers, shortLongAnswers, codingAnswers } = req.body;

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Insert Submission (one per user per test)
    const [subRes] = await conn.query(
      `INSERT INTO Submission (TestID, RID) 
       VALUES (?, ?) 
       ON DUPLICATE KEY UPDATE SubmissionID=LAST_INSERT_ID(SubmissionID)`,
      [testId, rid]
    );
    const submissionId = subRes.insertId;

    // ---------- MCQ ----------
    for (const ans of mcqAnswers) {
      for (const optionId of ans.optionIds) {
        await conn.query(
          `INSERT IGNORE INTO SubmissionMCQChoice 
           (SubmissionID, QuestionID, OptionID) VALUES (?, ?, ?)`,
          [submissionId, ans.questionId, optionId]
        );
      }
    }

    // ---------- Short/Long ----------
    for (const ans of shortLongAnswers) {
      await conn.query(
        `INSERT INTO SubmissionShortLong 
         (SubmissionID, QuestionID, GivenAnswer) VALUES (?, ?, ?)`,
        [submissionId, ans.questionId, ans.givenAnswer]
      );
    }

    // ---------- Coding ----------
    for (const ans of codingAnswers) {
      await conn.query(
        `INSERT INTO SubmissionCoding 
         (SubmissionID, QuestionID, GivenCode) VALUES (?, ?, ?)`,
        [submissionId, ans.questionId, ans.givenCode]
      );
    }

    await conn.commit();
    res.json({ message: "Submission saved", submissionId });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: "Submission failed" });
  } finally {
    conn.release();
  }
});

// --------------------
// EVALUATE TEST
// --------------------
router.post("/evaluate/:submissionId", async (req, res) => {
  const { submissionId } = req.params;
  let totalScore = 0;

  const conn = await db.getConnection();
  try {
    // ---------- MCQ ----------
    const [mcqAnswers] = await conn.query(
      `SELECT sm.QuestionID, GROUP_CONCAT(sm.OptionID) as chosen, q.QuestionMarks
       FROM SubmissionMCQChoice sm
       JOIN MCQQuestion q ON sm.QuestionID = q.QuestionID
       WHERE sm.SubmissionID=?
       GROUP BY sm.QuestionID`,
      [submissionId]
    );

    for (const row of mcqAnswers) {
      const [correct] = await conn.query(
        "SELECT GROUP_CONCAT(OptionID) as correct FROM MCQOption WHERE QuestionID=? AND IsCorrect=1",
        [row.QuestionID]
      );

      const chosenSet = new Set((row.chosen || "").split(',').map(Number));
      const correctSet = new Set((correct[0].correct || "").split(',').map(Number));

      const isCorrect =
        chosenSet.size === correctSet.size &&
        [...chosenSet].every((x) => correctSet.has(x));

      if (isCorrect) totalScore += row.QuestionMarks;
    }

    // ---------- Short/Long ----------
    const [shortAnswers] = await conn.query(
      `SELECT ss.SubmissionDetailID, ss.GivenAnswer, q.ExpectedAnswer, q.QuestionMarks
       FROM SubmissionShortLong ss
       JOIN ShortLongQuestion q ON ss.QuestionID = q.QuestionID
       WHERE ss.SubmissionID=?`,
      [submissionId]
    );

    for (const row of shortAnswers) {
      const given = (row.GivenAnswer || "").trim().toLowerCase();
      const expected = (row.ExpectedAnswer || "").trim().toLowerCase();

      // Full mark if exact match, 0 otherwise (optional: implement partial match here)
      const marks = given === expected ? row.QuestionMarks : 0;
      totalScore += marks;

      await conn.query(
        "UPDATE SubmissionShortLong SET ObtainedMarks=? WHERE SubmissionDetailID=?",
        [marks, row.SubmissionDetailID]
      );
    }

    // ---------- Coding ----------
    const [codingAnswers] = await conn.query(
      `SELECT sc.SubmissionDetailID, sc.GivenCode, q.ExpectedOutput, q.QuestionMarks
       FROM SubmissionCoding sc
       JOIN CodingQuestion q ON sc.QuestionID = q.QuestionID
       WHERE sc.SubmissionID=?`,
      [submissionId]
    );

    for (const row of codingAnswers) {
      try {
        const result = await axios.post(
          "https://judge0-ce.p.rapidapi.com/submissions?base64_encoded=false&wait=true",
          {
            source_code: row.GivenCode,
            language_id: 52, // Node.js
            stdin: "",
          },
          {
            headers: {
              "x-rapidapi-host": "judge0-ce.p.rapidapi.com",
              "x-rapidapi-key": "YOUR_JUDGE0_API_KEY",
              "content-type": "application/json",
            },
          }
        );

        const output = (result.data.stdout || "").trim();
        const marks = output === (row.ExpectedOutput || "").trim() ? row.QuestionMarks : 0;
        totalScore += marks;

        await conn.query(
          "UPDATE SubmissionCoding SET ObtainedMarks=? WHERE SubmissionDetailID=?",
          [marks, row.SubmissionDetailID]
        );
      } catch (err) {
        console.error("Coding evaluation failed for SubmissionDetailID:", row.SubmissionDetailID, err);
      }
    }

    // Update total score in Submission table
    await conn.query(
      "UPDATE Submission SET Score=? WHERE SubmissionID=?",
      [totalScore, submissionId]
    );

    res.json({ message: "Evaluation complete", totalScore });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Evaluation failed" });
  } finally {
    conn.release();
  }
});

export default router;
*/