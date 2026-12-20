// Questions only. The answer key lives on the server (app/api/quiz/answer-keys.js)
// so it isn't shipped to the browser.
export const nodejsQuiz = {
  id: "nodejs-under-the-hood",
  title: "Node.js under the hood",
  questions: [
    {
      id: "q1",
      prompt: "What is V8's job in Node.js?",
      options: [
        "Running the event loop",
        "Parsing, compiling, and executing your JavaScript",
        "Managing the thread pool",
        "Handling HTTP routing",
      ],
    },
    {
      id: "q2",
      prompt: "How many threads does the libuv thread pool have by default?",
      options: ["1", "2", "4", "One per CPU core"],
    },
    {
      id: "q3",
      prompt: "Which of these usually runs on the libuv thread pool?",
      options: [
        "A `Promise.then()` callback",
        "Waiting for data on an incoming network connection",
        "`console.log()`",
        "Reading a file with `fs.readFile()`",
      ],
    },
    {
      id: "q4",
      prompt: "What does this print?",
      code: 'setTimeout(() => console.log("A"), 0);\nPromise.resolve().then(() => console.log("B"));\nconsole.log("C");',
      options: ["A, B, C", "C, A, B", "C, B, A", "B, C, A"],
    },
    {
      id: "q5",
      prompt:
        "In a CommonJS file, which runs first: a `process.nextTick()` callback or a resolved Promise callback?",
      options: [
        "The Promise callback",
        "The `process.nextTick()` callback",
        "Whichever was registered first",
        "It's random",
      ],
    },
    {
      id: "q6",
      prompt:
        "Inside an I/O callback (like the callback of `fs.readFile()`), you call `setTimeout(fn, 0)` and `setImmediate(fn)`. Which runs first?",
      options: [
        "`setTimeout` always runs first",
        "`setImmediate` always runs first",
        "The order isn't guaranteed",
        "They run at the same time",
      ],
    },
    {
      id: "q7",
      prompt:
        "A request handler runs a synchronous loop for 5 seconds. What happens to other requests that arrive meanwhile?",
      options: [
        "They wait until the loop finishes",
        "They're handled by the thread pool instead",
        "Node automatically starts another thread for them",
        "They're rejected immediately",
      ],
    },
    {
      id: "q8",
      prompt: "What does `fs.createReadStream()` give you that `fs.readFile()` doesn't?",
      options: [
        "Faster disk reads",
        "The file in chunks as they arrive, instead of all at once",
        "Automatic compression",
        "A synchronous result",
      ],
    },
    {
      id: "q9",
      prompt: "`writable.write(chunk)` returns `false`. What should you do?",
      options: [
        "Call `write()` again straight away",
        "Destroy the stream",
        'Pause the readable stream and resume it on the "drain" event',
        "Ignore it; Node will handle it",
      ],
    },
    {
      id: "q10",
      prompt:
        "You need to run a CPU-heavy calculation without blocking the main thread of a single Node.js process. What fits best?",
      options: [
        "The `worker_threads` module",
        "Wrapping it in `setImmediate()`",
        "Increasing `UV_THREADPOOL_SIZE`",
        "Making the function `async`",
      ],
    },
  ],
};

export const quizzes = { [nodejsQuiz.id]: nodejsQuiz };
