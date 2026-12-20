// Server-only answer keys. Only app/api/quiz/route.js imports this file.
// `answer` is the index of the correct option in the matching question's `options`.
export const answerKeys = {
  "nodejs-under-the-hood": {
    q1: {
      answer: 1,
      explanation: "V8 is the JavaScript engine. The event loop and thread pool come from libuv.",
    },
    q2: {
      answer: 2,
      explanation: "Four by default. You can change it with UV_THREADPOOL_SIZE when the process starts.",
    },
    q3: {
      answer: 3,
      explanation: "File system work goes to the thread pool. Network I/O uses operating-system notifications instead.",
    },
    q4: {
      answer: 2,
      explanation: "Synchronous code first (C), then microtasks (B), then the timers phase (A).",
    },
    q5: {
      answer: 1,
      explanation: "The nextTick queue is drained before the Promise microtask queue in CommonJS.",
    },
    q6: {
      answer: 1,
      explanation: "After an I/O callback the loop is in the poll phase, and the check phase (setImmediate) comes next.",
    },
    q7: {
      answer: 0,
      explanation: "Your JavaScript runs on one main thread, so everything waits for the loop to end.",
    },
    q8: {
      answer: 1,
      explanation: "Streams hand you chunks (64 KB by default for files), so you never hold the whole file in memory.",
    },
    q9: {
      answer: 2,
      explanation: "That's backpressure: pause the producer until the writable buffer drains.",
    },
    q10: {
      answer: 0,
      explanation: "Worker threads run JavaScript on separate threads. The other options still run your code on the main thread.",
    },
  },
};
