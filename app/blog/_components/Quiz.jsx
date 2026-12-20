"use client";

import { useState } from "react";
import { TbCheck, TbX } from "react-icons/tb";
import { quizzes } from "../quizzes/nodejs-under-the-hood";

function Inline({ text }) {
  return String(text)
    .split(/(`[^`]+`)/g)
    .map((part, i) =>
      part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
        <code key={i}>{part.slice(1, -1)}</code>
      ) : (
        part
      ),
    );
}

function scoreMessage(score, total) {
  if (score === total) return "Perfect score. You could have written this post.";
  if (score >= total * 0.8) return "Really solid. Just a couple to revisit.";
  if (score >= total * 0.5) return "Good start. The explanations below should fill the gaps.";
  return "Some of these are tricky. The explanations below are worth a read.";
}

export default function Quiz({ quizId }) {
  const quiz = quizzes[quizId];
  const [answers, setAnswers] = useState({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  if (!quiz) return null;
  const total = quiz.questions.length;
  const answered = Object.keys(answers).length;
  const done = Boolean(result);
  const resultsById = Object.fromEntries((result?.results || []).map((r) => [r.id, r]));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Please enter your name so I know who took the quiz.");
      return;
    }
    if (answered < total) {
      setError(`You've answered ${answered} of ${total} questions. Please answer them all.`);
      return;
    }
    setStatus("sending");
    try {
      const response = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId, name, email, website, answers }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setResult(data);
      setStatus("done");
      requestAnimationFrame(() =>
        document.getElementById(`${quizId}-result`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
    } catch (err) {
      setStatus("idle");
      setError(err.message || "Something went wrong. Please try again.");
    }
  };

  return (
    <form className="blog-quiz" onSubmit={submit} noValidate aria-labelledby={`${quizId}-title`}>
      <div className="blog-quiz-head">
        <p className="blog-interactive-eyebrow">Test yourself</p>
        <h3 id={`${quizId}-title`}>10 questions on {quiz.title}</h3>
        <p>
          Pick one answer for each question, then submit to see your score and the explanations.
        </p>
      </div>

      <ol className="blog-quiz-questions">
        {quiz.questions.map((question, index) => {
          const r = resultsById[question.id];
          return (
            <li key={question.id} className={`blog-quiz-question ${r ? (r.correct ? "is-correct" : "is-wrong") : ""}`}>
              <fieldset disabled={done}>
                <legend>
                  <span className="blog-quiz-number">{index + 1}</span>
                  <span>
                    <Inline text={question.prompt} />
                  </span>
                </legend>
                {question.code && (
                  <pre className="blog-quiz-code">
                    <code>{question.code}</code>
                  </pre>
                )}
                <div className="blog-quiz-options">
                  {question.options.map((option, optionIndex) => {
                    const chosen = answers[question.id] === optionIndex;
                    const isAnswer = r && r.correctIndex === optionIndex;
                    const state = r ? (isAnswer ? "is-answer" : chosen ? "is-chosen-wrong" : "") : chosen ? "is-chosen" : "";
                    return (
                      <label key={optionIndex} className={`blog-quiz-option ${state}`}>
                        <input
                          type="radio"
                          name={`${quizId}-${question.id}`}
                          value={optionIndex}
                          checked={chosen}
                          onChange={() => {
                            setAnswers((prev) => ({ ...prev, [question.id]: optionIndex }));
                            setError("");
                          }}
                        />
                        <span>
                          <Inline text={option} />
                        </span>
                        {r && isAnswer && <TbCheck aria-label="Correct answer" className="blog-quiz-mark" />}
                        {r && chosen && !isAnswer && <TbX aria-label="Your answer" className="blog-quiz-mark" />}
                      </label>
                    );
                  })}
                </div>
                {r && (
                  <p className="blog-quiz-explanation">
                    <strong>{r.correct ? "Correct." : "Not quite."}</strong> {r.explanation}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>

      {done ? (
        <div id={`${quizId}-result`} className="blog-quiz-result" role="status" aria-live="polite">
          <p className="blog-quiz-score">
            {result.score}
            <span>/{result.total}</span>
          </p>
          <div>
            <p className="blog-quiz-score-title">Thanks for taking the quiz, {name.trim().split(" ")[0]}!</p>
            <p>{scoreMessage(result.score, result.total)}</p>
          </div>
        </div>
      ) : (
        <div className="blog-quiz-submit">
          <div className="blog-quiz-fields">
            <label>
              <span>Your name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                maxLength={80}
                autoComplete="name"
                required
              />
            </label>
            <label>
              <span>
                Email <em>(optional)</em>
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={120}
                autoComplete="email"
              />
            </label>
            {/* Hidden from people; bots tend to fill it in. */}
            <label className="blog-quiz-hp" aria-hidden="true">
              Website
              <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>
          </div>
          <p className="blog-quiz-privacy">
            When you submit, your name, score, and answers are sent to me by email so I know who&apos;s reading. Add
            your email only if you&apos;d like me to be able to reply.
          </p>
          {error && (
            <p className="blog-quiz-error" role="alert">
              {error}
            </p>
          )}
          <div className="blog-quiz-actions">
            <span className="blog-quiz-progress">
              {answered}/{total} answered
            </span>
            <button type="submit" className="blog-quiz-button" disabled={status === "sending"}>
              {status === "sending" ? "Checking…" : "Submit and see my score"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
