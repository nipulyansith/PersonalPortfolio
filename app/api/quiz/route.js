import { Resend } from "resend";
import { quizzes } from "../../blog/quizzes/nodejs-under-the-hood";
import { answerKeys } from "./answer-keys";

const NOTIFY_EMAIL = process.env.QUIZ_NOTIFY_EMAIL || "nipulyansith26@gmail.com";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best-effort rate limit (per server instance): 5 submissions per IP per 10 minutes.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const recent = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const hits = (recent.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return hits.length > MAX_PER_WINDOW;
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function cleanText(value, max) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

const plain = (text) => text.replace(/`/g, "");

/** The notification email sent to the site owner. */
function QuizEmail({ quiz, results, name, email, score, total }) {
  return (
    <div style={{ fontFamily: "Arial, sans-serif", color: "#233d34", padding: "20px", maxWidth: "640px" }}>
      <h2 style={{ color: "#167765", margin: "0 0 12px" }}>Someone finished your quiz</h2>
      <p style={{ margin: "0 0 4px" }}>
        <strong>Name:</strong> {name}
      </p>
      <p style={{ margin: "0 0 4px" }}>
        <strong>Email:</strong> {email || "Not provided"}
      </p>
      <p style={{ margin: "0 0 4px" }}>
        <strong>Quiz:</strong> {quiz.title}
      </p>
      <p style={{ margin: "0 0 16px", fontSize: "18px" }}>
        <strong>Score:</strong> {score} / {total}
      </p>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: "14px" }}>
        <tbody>
          {quiz.questions.map((question, i) => {
            const result = results[i];
            return (
              <tr key={question.id} style={{ borderTop: "1px solid #d3dfd6" }}>
                <td style={{ padding: "8px 6px", verticalAlign: "top" }}>{result.correct ? "✅" : "❌"}</td>
                <td style={{ padding: "8px 6px" }}>
                  <div>
                    {i + 1}. {plain(question.prompt)}
                  </div>
                  <div style={{ color: "#596e60" }}>
                    Answered: {plain(question.options[result.chosen])}
                    {!result.correct && ` (correct: ${plain(question.options[result.correctIndex])})`}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const quiz = quizzes[body?.quizId];
  const key = answerKeys[body?.quizId];
  if (!quiz || !key) return json({ error: "Unknown quiz." }, 404);

  const name = cleanText(body.name, 80);
  const email = cleanText(body.email, 120);
  if (!name) return json({ error: "Please enter your name." }, 400);
  if (email && !EMAIL_PATTERN.test(email)) {
    return json({ error: "That email address doesn't look right." }, 400);
  }

  const answers = body.answers && typeof body.answers === "object" ? body.answers : {};
  const results = quiz.questions.map((question) => {
    const raw = answers[question.id];
    const chosen = Number.isInteger(raw) && raw >= 0 && raw < question.options.length ? raw : null;
    const { answer, explanation } = key[question.id];
    return { id: question.id, chosen, correctIndex: answer, correct: chosen === answer, explanation };
  });
  if (results.some((r) => r.chosen === null)) {
    return json({ error: "Please answer every question." }, 400);
  }

  const score = results.filter((r) => r.correct).length;
  const total = results.length;
  const response = { score, total, results: results.map(({ chosen, ...rest }) => rest) };

  // Honeypot: bots fill hidden fields. Give them a normal-looking result but send nothing.
  if (cleanText(body.website, 200)) return json(response);

  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  if (rateLimited(ip)) return json(response);

  if (!process.env.RESEND_API_KEY) {
    console.warn("Quiz submission not emailed: RESEND_API_KEY is not set.");
    return json(response);
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: "My Portfolio <onboarding@resend.dev>",
      to: [NOTIFY_EMAIL],
      ...(email ? { replyTo: email } : {}),
      subject: `Quiz: ${name} scored ${score}/${total} on "${quiz.title}"`,
      react: <QuizEmail quiz={quiz} results={results} name={name} email={email} score={score} total={total} />,
    });
    if (error) console.error("Quiz email failed:", error);
  } catch (err) {
    console.error("Quiz email failed:", err);
  }

  return json(response);
}
