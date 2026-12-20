import CopyCodeButton from "./CopyCodeButton";

const KEYWORDS = new Set([
  "async", "await", "break", "case", "catch", "class", "const", "continue",
  "default", "else", "export", "extends", "false", "finally", "for", "from",
  "function", "if", "import", "let", "new", "null", "of", "return", "switch",
  "this", "throw", "true", "try", "typeof", "undefined", "var", "while",
]);

// Order matters: comments, strings, numbers, then words.
const TOKEN =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d[\d_]*(?:\.\d+)?n?\b)|([A-Za-z_$][\w$]*)/g;

function highlight(code) {
  const parts = [];
  let last = 0;
  let match;
  TOKEN.lastIndex = 0;
  while ((match = TOKEN.exec(code))) {
    if (match.index > last) parts.push(code.slice(last, match.index));
    const [text, comment, string, number, word] = match;
    let kind = null;
    if (comment) kind = "comment";
    else if (string) kind = "string";
    else if (number) kind = "number";
    else if (word) {
      if (KEYWORDS.has(word)) kind = "keyword";
      else if (/^\s*\(/.test(code.slice(TOKEN.lastIndex))) kind = "function";
      else if (code[match.index - 1] === ".") kind = "property";
    }
    parts.push(
      kind ? (
        <span key={match.index} className={`tok-${kind}`}>
          {text}
        </span>
      ) : (
        text
      ),
    );
    last = TOKEN.lastIndex;
  }
  if (last < code.length) parts.push(code.slice(last));
  return parts;
}

export default function CodeBlock({ code, language = "js", title }) {
  const isOutput = language === "text";
  const label = title || (isOutput ? "Output" : "JavaScript");
  return (
    <figure className={`blog-code ${isOutput ? "is-output" : ""}`}>
      <figcaption className="blog-code-bar">
        <span>{label}</span>
        {!isOutput && <CopyCodeButton code={code} />}
      </figcaption>
      <pre tabIndex={0} aria-label={`${label} code`}>
        <code>{isOutput ? code : highlight(code)}</code>
      </pre>
    </figure>
  );
}
