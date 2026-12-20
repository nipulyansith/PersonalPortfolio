const p = (text) => ({ type: "paragraph", text });
const h = (text) => ({ type: "subheading", text });
const code = (source, title) => ({ type: "code", language: "js", code: source.trim(), title });
const output = (source) => ({ type: "code", language: "text", code: source.trim() });
const diagram = (name) => ({ type: "diagram", name });

export const nodejsUnderTheHood = {
  id: "2",
  title: "What I Learned When I Finally Looked Under the Hood of Node.js",
  excerpt:
    "I built most of my university projects with Node.js without really knowing how it worked. So I went back and studied the event loop, libuv, streams, and threads properly.",
  description:
    "A personal walkthrough of Node.js internals: V8 and libuv, the single-threaded question, the event loop phases, microtasks, blocking, streams and backpressure, worker threads, and clustering. Includes interactive diagrams.",
  author: "Nipul Yansith",
  publishedAt: "2026-12-19",
  publishedLabel: "December 19, 2026",
  readMinutes: 20,
  category: "Backend",
  kicker: "Notes from studying Node.js",
  tags: ["Node.js", "Backend", "Learning"],
  cover: {
    src: "/images/blog/nodejs-event-loop-cover.svg",
    alt: "An event loop drawn as a teal ring of six phases, with data chunks flowing past and worker threads beside it",
    width: 1536,
    height: 1024,
  },
  intro: [
    p("Most of my university projects were built with Node.js."),
    p(
      "The biggest one was ParkEase, an urban parking management system. It had a web app and two mobile apps, and one Express backend served all three. I could set up a server, write routes, connect a database, and get things working.",
    ),
    p(
      "But if someone had asked me how Node.js actually handled all of that, I don't think I could have given a proper answer.",
    ),
    p(
      'I knew the words. "Event loop." "Non-blocking." "Single-threaded." I even used them in conversations. I just couldn\'t explain what they really meant.',
    ),
    p(
      "So I finally went back and studied the parts I had been skipping. This post is a cleaned-up version of my notes, written the way I wish someone had explained it to me back when I was building those projects.",
    ),
    p(
      "I've added some interactive diagrams along the way. Some of these ideas only clicked for me once I could see them moving.",
    ),
  ],
  sections: [
    {
      id: "what-is-nodejs",
      label: "What Node.js is",
      title: "So, What Exactly Is Node.js?",
      blocks: [
        p("Let's start with something everyone has written at some point:"),
        code(`console.log("Hello World");`),
        p(
          "This is just JavaScript. You can run it in your browser's developer console, or you can run it with Node.js.",
        ),
        p(
          "That's the simplest way I can describe Node.js: it's a runtime environment that lets JavaScript run outside the browser.",
        ),
        p("Before Node.js, JavaScript mostly lived in browsers. There, it could:"),
        {
          type: "list",
          items: [
            "Manipulate HTML elements.",
            "Handle button clicks.",
            "Make HTTP requests.",
            "Use browser APIs like `localStorage`.",
          ],
        },
        p(
          "But a browser won't let your JavaScript start an HTTP server, read files from your disk, or open a connection to MongoDB. That's not what browsers are for.",
        ),
        p("Node.js gives JavaScript the environment and the APIs to do those things."),
        p(
          'During university, I mostly thought of it as "the thing that runs my Express server." It turns out there\'s a lot more going on underneath.',
        ),
      ],
    },
    {
      id: "what-its-made-of",
      label: "What it's made of",
      title: "Node.js Is a Few Pieces Working Together",
      blocks: [
        p(
          "Node.js isn't one single thing. It's a combination of pieces, and once I understood what each piece does, a lot of other concepts started making sense.",
        ),
        diagram("NodeArchitecture"),
        p("There are three names worth remembering."),
        h("V8: the part that runs your JavaScript"),
        p(
          "V8 is Google's open-source JavaScript engine. It's the same engine that runs JavaScript in Chrome.",
        ),
        code(`
const x = 10;
const y = 20;

console.log(x + y);
`),
        p(
          "V8 parses this code, compiles it, and executes it. It also uses Just-In-Time (JIT) compilation, which means code that runs often gets optimized while your program is running.",
        ),
        h("libuv: the part that handles the waiting"),
        p("libuv is a C library that Node.js uses for:"),
        {
          type: "list",
          items: [
            "The event loop.",
            "Asynchronous I/O.",
            "A thread pool for certain operations.",
            "Hiding the differences between Windows, Linux, and macOS.",
          ],
        },
        p(
          "Honestly, I had never heard of libuv while I was at university. Now I think it's the most important piece to understand, because most of the \"magic\" people attribute to Node.js happens here.",
        ),
        h("Node.js APIs: the bridge"),
        p(
          "Node.js exposes APIs that let your JavaScript talk to the operating system: the file system, networking, timers, streams, crypto, and more.",
        ),
        code(`
const fs = require("fs");

fs.readFile("data.txt", "utf8", (err, data) => {
    console.log(data);
});
`),
        p(
          "Plain JavaScript has no idea what a file is. The `fs` module comes from Node.js, not from the language itself.",
        ),
      ],
    },
    {
      id: "single-threaded",
      label: "Is it single-threaded?",
      title: "Is Node.js Really Single-Threaded?",
      blocks: [
        p(
          "This was the question that made me realize I didn't understand Node.js as well as I thought I did.",
        ),
        p(
          'I\'d always heard "Node.js is single-threaded" and just accepted it. It\'s partially true, but it leaves out the most interesting part of the story.',
        ),
        h("Your JavaScript runs on one thread"),
        code(`
console.log("First");

console.log("Second");

console.log("Third");
`),
        output(`
First
Second
Third
`),
        p(
          "Nothing surprising here. JavaScript runs these lines one after another on a single main thread, with a single call stack. Node doesn't run the first line on one thread and the second line on another.",
        ),
        h("But the work doesn't always happen there"),
        p("Now look at this:"),
        code(`
const fs = require("fs");

console.log("Start");

fs.readFile("data.txt", "utf8", (err, data) => {
    console.log("File reading completed");
});

console.log("End");
`),
        output(`
Start
End
File reading completed
`),
        p(
          'The first time I really thought about this, it felt strange. Why does "End" print before the file has been read?',
        ),
        p(
          "Honestly, this was the thing that tripped me up most when I started with Node.js. Callbacks, then Promises, and code that seemed to run out of order: a log line printing before the thing I expected to happen first, or `Promise { <pending> }` showing up where I expected data. It took me a while before sync and async calls really made sense.",
        ),
        p(
          "Because `fs.readFile()` is asynchronous. Node starts the file read, and instead of waiting for it, moves on to the next line. When the file is ready, the callback gets its turn.",
        ),
        h("So who actually reads the file?"),
        p(
          "This is where libuv comes in. For file system operations, libuv hands the work over to its thread pool. By default, that pool has four threads.",
        ),
        diagram("ThreadPoolFlow"),
        p("So there are other threads. They just aren't running your JavaScript."),
        {
          type: "list",
          items: [
            "The main thread runs your JavaScript.",
            "The libuv thread pool handles things like file system operations, `dns.lookup()`, and some `crypto` and `zlib` work.",
            "The operating system handles network I/O.",
          ],
        },
        p(
          "You can change the thread pool size with the `UV_THREADPOOL_SIZE` environment variable, but it needs to be set when the process starts.",
        ),
        p(
          "Network requests work differently. Node doesn't give every incoming request its own thread. Instead, it asks the operating system to let it know when a connection has data ready (using epoll on Linux, kqueue on macOS, and IOCP on Windows). One thread can keep track of thousands of connections this way, because most of the time, a connection is just waiting.",
        ),
        h("This changed how I looked at my own projects"),
        p(
          "In ParkEase, requests from the web app and both mobile apps all went to the same Node.js backend, and I never once thought about threads. It just worked.",
        ),
        p(
          "Now I understand why. Most of the time spent on each request wasn't calculation. It was waiting: waiting for the database to find free parking slots, waiting for a booking to be saved.",
        ),
        p(
          "The same goes for an inventory management system I'm building as a personal project these days. It has an hourly job that works through products running low on stock, five at a time. Nearly all of that time is spent waiting on an external API and the database. (That job also taught me a lesson about running more than one process, which I'll get to in the clustering section.)",
        ),
        p(
          "And waiting is exactly what Node.js is good at. While one task waits on the network, the main thread is free to move another one forward.",
        ),
        {
          type: "quote",
          text: "Node.js runs your JavaScript on one thread. That doesn't mean all the work happens on one thread.",
        },
      ],
    },
    {
      id: "call-stack",
      label: "The call stack",
      title: "Before the Event Loop: The Call Stack",
      blocks: [
        p("To understand the event loop, I first had to get comfortable with the call stack."),
        p(
          "The call stack is how JavaScript keeps track of which function is currently running. When a function is called, it's pushed onto the stack. When it finishes, it's popped off.",
        ),
        diagram("CallStackStepper"),
        p(
          "JavaScript only ever runs the function on top of the stack. Everything underneath is waiting for it to finish.",
        ),
        h("Then I tried setTimeout with 0"),
        code(`
console.log("Start");

setTimeout(() => {
    console.log("Timer callback");
}, 0);

console.log("End");
`),
        output(`
Start
End
Timer callback
`),
        p(
          'I used to think a 0 ms timer meant "run this immediately." It doesn\'t. `setTimeout()` registers a timer with the runtime, and the callback only runs after the current code has finished and the event loop reaches the timers phase.',
        ),
        p(
          "So who decides when that callback finally gets to run? That's the event loop's job.",
        ),
      ],
    },
    {
      id: "event-loop",
      label: "The event loop",
      title: "The Event Loop, Phase by Phase",
      blocks: [
        p(
          "This was the part of my notes that I ended up drawing by hand, because it never really stuck until I could see it as a picture. Here's that diagram, brought to life.",
        ),
        p(
          "The event loop decides when callbacks from asynchronous operations get to run on the main thread. It keeps going around in a loop, and each time around, it moves through a fixed set of phases. Each phase has its own queue of callbacks.",
        ),
        diagram("EventLoopCycle"),
        p("The six phases, in order:"),
        {
          type: "ordered-list",
          items: [
            "Timers: runs `setTimeout()` and `setInterval()` callbacks whose time has come.",
            "Pending callbacks: runs some system-level I/O callbacks that were deferred from the previous loop, such as certain TCP errors.",
            "Idle, prepare: used internally by Node. You won't interact with this one.",
            "Poll: picks up new I/O events and runs their callbacks, like a finished file read or data arriving on a socket. If nothing else is scheduled, the loop waits here for new events.",
            "Check: runs `setImmediate()` callbacks, right after the poll phase.",
            'Close callbacks: runs close events, like `socket.on("close")`.',
          ],
        },
        p(
          "One detail I missed for a long time: timers aren't exact. `setTimeout(fn, 100)` means the callback runs after at least 100 ms, not exactly at 100 ms. If the main thread is busy, it waits longer.",
        ),
        h("Microtasks jump the queue"),
        p(
          "There are two more queues that aren't part of those six phases, and they have a higher priority: the `process.nextTick()` queue and the Promise microtask queue.",
        ),
        p(
          "After every single callback, Node empties both of these queues before moving on. First, all the `nextTick` callbacks. Then, all the resolved Promise callbacks.",
        ),
        code(`
setTimeout(() => {
    console.log("timeout 1");

    Promise.resolve().then(() => {
        console.log("promise inside timeout 1");
    });
}, 0);

setTimeout(() => {
    console.log("timeout 2");
}, 0);
`),
        output(`
timeout 1
promise inside timeout 1
timeout 2
`),
        p(
          'The promise runs before "timeout 2", even though both timers were ready at the same time. This has been the behaviour since Node 11. Before that, microtasks only ran between phases, which is why some older articles show a different output.',
        ),
        h("Putting it all together"),
        p(
          "This is the example that finally made everything click for me. Before you step through it, make your guess.",
        ),
        diagram("PredictExecutionOrder"),
        p(
          "The two synchronous logs come first, because they run directly on the call stack. Then the microtasks: `nextTick` before the Promise. Then the event loop moves through its phases: timers, then check.",
        ),
        p(
          "There's a catch with that last pair, though. When I ran this file, `setTimeout` printed before `setImmediate` every time. But Node doesn't actually guarantee that order when both are called from the main module. It depends on how quickly the process enters the loop, so on another machine or under load, the order can flip.",
        ),
        p("Inside an I/O callback, however, the order is always the same:"),
        code(`
const fs = require("fs");

fs.readFile(__filename, () => {
    setTimeout(() => console.log("setTimeout"), 0);
    setImmediate(() => console.log("setImmediate"));
});
`),
        output(`
setImmediate
setTimeout
`),
        p(
          "Once the I/O callback finishes, the loop is in the poll phase. The check phase comes next, so `setImmediate()` runs before the loop wraps back around to timers.",
        ),
        p(
          "One more surprise: all of these examples use CommonJS (`require`). In an ES module, a Promise callback can run before a `process.nextTick()` callback at the top level, because the module itself is evaluated as part of a Promise job. The rules are the same; you're just starting from a different point in the loop.",
        ),
      ],
    },
    {
      id: "blocking",
      label: "Blocking the event loop",
      title: "What Happens When You Block It",
      blocks: [
        p(
          "Once I understood the event loop, the most important rule in Node.js made a lot more sense: don't block the main thread.",
        ),
        code(`
console.log("Start");

const start = Date.now();

while (Date.now() - start < 5000) {
    // Blocking the main thread
}

console.log("End");
`),
        p(
          "This loop keeps the main thread busy for about five seconds. During that time, nothing else on the main thread can run:",
        ),
        {
          type: "list",
          items: [
            "Timers can't fire.",
            "Promise callbacks can't run.",
            "Incoming requests can't be handled.",
            "Even a simple health-check endpoint has to wait.",
          ],
        },
        diagram("BlockingTimeline"),
        p(
          "I've run into this in real work too. A request that should have been quick became slow, and the cause wasn't the database or the network. Something heavy was running synchronously on the main thread, and everything else had to wait behind it.",
        ),
        p(
          "That's when it clicked for me why people say Node.js is great for I/O-heavy work but needs care with CPU-heavy work. Waiting is cheap. Calculating on the main thread is not.",
        ),
        p(
          "A timeline is one thing, but it's more convincing when it happens to you. The page you're reading has the same problem: the browser also runs its JavaScript on one main thread. So here's the same mistake, done to this page. Press the first button, then try tapping or scrolling while it runs.",
        ),
        diagram("FreezeDemo"),
        p(
          "If you tapped during the freeze, notice that your taps didn't disappear. They sat in a queue until the loop finished, and then they all ran at once. That's exactly what happens to requests when a Node server's event loop is blocked: nothing is dropped, everything just waits.",
        ),
        p("Some ways to block the event loop without realizing it:"),
        {
          type: "list",
          items: [
            "Using synchronous APIs like `fs.readFileSync()` inside a request handler.",
            "Calling `JSON.parse()` or `JSON.stringify()` on very large payloads.",
            "Running big loops, sorts, or transformations over large arrays.",
            "Running complex regular expressions against long strings.",
            "Doing CPU-heavy work like image processing or hashing synchronously.",
          ],
        },
        p(
          "So what do you do when the work really is CPU-heavy? We'll get to worker threads soon. But first, streams, because they solve a different problem: memory.",
        ),
      ],
    },
    {
      id: "streams",
      label: "Streams and buffers",
      title: "Streams: Not Loading Everything at Once",
      blocks: [
        p(
          "In my university projects, I almost always used `fs.readFile()`. It works, and for small files, it's perfectly fine.",
        ),
        code(`
const fs = require("fs");

fs.readFile("video.mp4", (err, data) => {
    if (err) throw err;

    console.log("File loaded");
});
`),
        p(
          "The problem is that `readFile()` loads the entire file into memory before your callback runs. For a 1 GB video, that's 1 GB of memory. If 20 users request it at the same time, you can see where this is going.",
        ),
        diagram("MemoryComparison"),
        p(
          "A stream lets you process data piece by piece. Instead of waiting for the whole file, you get it in chunks as they become available. By default, a file read stream gives you chunks of 64 KB.",
        ),
        code(`
const fs = require("fs");

const readable = fs.createReadStream("large-file.txt");

readable.on("data", (chunk) => {
    console.log("Received chunk:", chunk.length);
});

readable.on("end", () => {
    console.log("Finished reading");
});

readable.on("error", (err) => {
    console.error(err);
});
`),
        {
          type: "list",
          items: [
            '`fs.createReadStream()` creates a readable stream.',
            'The `"data"` event gives you each chunk as it arrives.',
            'The `"end"` event fires when there is no more data.',
            'The `"error"` event handles anything that goes wrong.',
          ],
        },
        h("The four types of streams"),
        {
          type: "table",
          caption: "The four stream types in Node.js",
          headers: ["Type", "What it does", "Example"],
          rows: [
            ["Readable", "You read data from it", "`fs.createReadStream()`, an incoming HTTP request"],
            ["Writable", "You write data to it", "`fs.createWriteStream()`, an HTTP response"],
            ["Duplex", "Both readable and writable, independently", "A TCP socket"],
            ["Transform", "A duplex stream that changes data as it passes through", "`zlib.createGzip()`"],
          ],
        },
        h("Piping streams together"),
        p("One of the nicest things about streams is how easily they connect."),
        code(`
const fs = require("fs");

const readable = fs.createReadStream("input.txt");

const writable = fs.createWriteStream("output.txt");

readable.pipe(writable);
`),
        p("That single line copies the file chunk by chunk, without loading all of it into memory."),
        p(
          "Later, I learned that in real code, `stream.pipeline()` is usually the better choice. `pipe()` doesn't forward errors between streams, so if something fails halfway, you can end up with streams that never get cleaned up. `pipeline()` handles errors and cleanup for you:",
        ),
        code(`
const fs = require("fs");
const zlib = require("zlib");
const { pipeline } = require("stream/promises");

async function compressFile() {
    await pipeline(
        fs.createReadStream("input.txt"),
        zlib.createGzip(),
        fs.createWriteStream("input.txt.gz")
    );

    console.log("Compression finished");
}

compressFile().catch(console.error);
`),
        h("Backpressure"),
        p("This was a term I had heard plenty of times but never really understood."),
        p(
          "Imagine reading a file at 100 MB per second, but writing it somewhere that can only handle 10 MB per second. The data that hasn't been written yet has to sit somewhere. That somewhere is memory, and it keeps growing.",
        ),
        p("Backpressure is how a slow consumer tells a fast producer to slow down."),
        diagram("BackpressureSim"),
        p(
          "`pipe()` and `pipeline()` handle backpressure for you. But if you write to a stream manually, you need to check what `write()` returns:",
        ),
        code(`
readable.on("data", (chunk) => {
    const canContinue = writable.write(chunk);

    if (!canContinue) {
        readable.pause();

        writable.once("drain", () => {
            readable.resume();
        });
    }
});
`),
        {
          type: "ordered-list",
          items: [
            "`write()` returns `false` when the writable stream's internal buffer reaches its limit (the `highWaterMark`).",
            "We pause the readable stream.",
            'We wait for the writable stream to emit `"drain"`.',
            "Then we resume reading.",
          ],
        },
        h("And what's a Buffer?"),
        code(`
const buffer = Buffer.from("Hello");

console.log(buffer);
console.log(buffer.toString());
`),
        output(`
<Buffer 48 65 6c 6c 6f>
Hello
`),
        p(
          "A Buffer is a sequence of raw bytes in memory. It's how Node.js handles binary data like images, videos, PDFs, audio, and network packets. Those chunks you get from a file stream? They're Buffers.",
        ),
        p("The way I remember the difference: a Buffer is data. A stream is data moving over time."),
      ],
    },
    {
      id: "worker-threads",
      label: "Worker threads",
      title: "Worker Threads: Moving Heavy Work Off the Main Thread",
      blocks: [
        p("Back to the CPU-heavy problem. Here's an Express route that would block everything:"),
        code(`
app.get("/calculate", (req, res) => {
    let count = 0;

    for (let i = 0; i < 5_000_000_000; i++) {
        if (i % 3 === 0) count++;
    }

    res.json({ count });
});
`),
        p(
          "The calculation itself doesn't matter. It just keeps the CPU busy for several seconds, and while it runs, every other request to the server waits.",
        ),
        p(
          "Node's answer to this is the `worker_threads` module. If you tried the second button in the freeze demo above, you've already seen the idea: the browser's Web Worker is its version of the same thing.",
        ),
        p(
          "Worker threads let you run JavaScript on separate threads inside the same Node.js process. Each worker gets its own V8 isolate (a separate JavaScript environment), its own event loop, and its own memory. Workers and the main thread talk to each other by sending messages.",
        ),
        code(
          `
const { Worker } = require("worker_threads");

const worker = new Worker("./worker.js", {
    workerData: { limit: 5_000_000_000 },
});

worker.on("message", (count) => {
    console.log("Result from worker:", count);
});

worker.on("error", (error) => {
    console.error(error);
});

console.log("Main thread continues...");
`,
          "main.js",
        ),
        code(
          `
const { parentPort, workerData } = require("worker_threads");

let count = 0;

for (let i = 0; i < workerData.limit; i++) {
    if (i % 3 === 0) count++;
}

parentPort.postMessage(count);
`,
          "worker.js",
        ),
        p("Here's what happens:"),
        {
          type: "ordered-list",
          items: [
            "`main.js` creates a worker and passes it some data.",
            "Node starts running `worker.js` on a separate thread.",
            'The main thread doesn\'t wait. It prints "Main thread continues..." straight away.',
            "The worker does the heavy calculation.",
            "The worker sends the result back with `parentPort.postMessage()`.",
            'The main thread receives it through the `"message"` event.',
          ],
        },
        p("The expensive calculation never touches the main thread."),
        h("When should you use them?"),
        p("Worker threads are a good fit for:"),
        {
          type: "list",
          items: [
            "Image and video processing.",
            "Large calculations.",
            "CPU-heavy data transformations.",
            "Parsing very large files.",
            "Cryptographic work.",
          ],
        },
        p(
          "They're usually not needed for database queries or HTTP calls. That work is I/O, and Node.js already handles it asynchronously. Wrapping every database query in a worker would just add overhead.",
        ),
        p(
          "This connected back to my inventory job. Calling an API and saving to the database is I/O. But if the reorder amounts were calculated locally, say by running a forecasting model over months of sales history in JavaScript, that would be CPU work, and that's exactly the kind of job worker threads are for.",
        ),
        p(
          "One more thing: starting a worker isn't free. Creating a new one for every small task adds overhead, so production systems usually keep a pool of workers and reuse them.",
        ),
      ],
    },
    {
      id: "clustering",
      label: "Clustering",
      title: "Clustering: Using Every CPU Core",
      blocks: [
        p(
          'Worker threads solve the "one heavy task" problem. Clustering solves a different one.',
        ),
        p(
          "Say your server has eight CPU cores. A single Node.js process runs your JavaScript on one main thread, so most of those cores are sitting idle. The `cluster` module lets you start multiple Node.js processes that share the same server port.",
        ),
        p(
          "Each process is a full copy of your app, with its own memory, its own V8 instance, and its own event loop. A primary process starts and manages them.",
        ),
        code(`
const cluster = require("cluster");
const os = require("os");
const http = require("http");

if (cluster.isPrimary) {
    const cpuCount = os.availableParallelism();

    console.log(\`Primary process: \${process.pid}\`);

    for (let i = 0; i < cpuCount; i++) {
        cluster.fork();
    }
} else {
    http.createServer((req, res) => {
        res.end(\`Handled by process \${process.pid}\`);
    }).listen(3000);

    console.log(\`Worker started: \${process.pid}\`);
}
`),
        {
          type: "list",
          items: [
            "`cluster.isPrimary` checks whether this is the primary process.",
            "`os.availableParallelism()` tells you how many parallel units of work the machine can run, which is a good number of workers to start.",
            "`cluster.fork()` starts a new worker process that runs this same file.",
            "`process.pid` is the operating system's ID for the process, so you can see which worker handled a request.",
          ],
        },
        p(
          "On most platforms, the primary process accepts connections and hands them to the workers in turn (round-robin). Windows is the exception: there, the operating system distributes connections by default.",
        ),
        diagram("WorkersVsCluster"),
        h("Worker threads vs clustering"),
        {
          type: "table",
          caption: "Worker threads compared with the cluster module",
          headers: ["", "Worker threads", "Cluster"],
          rows: [
            ["Unit", "Threads inside one process", "Separate processes"],
            ["Memory", "Separate by default; can share with `SharedArrayBuffer`", "Completely separate"],
            ["Communication", "Messages and shared memory", "Inter-process messages"],
            ["Best for", "CPU-heavy tasks", "Handling more requests across CPU cores"],
            ["If one crashes", "That worker stops; the main thread gets an error event", "Only that process dies; the primary can start a new one"],
          ],
        },
        p(
          "The way I remember it: worker threads are more threads inside one process. Clustering is more processes running the whole app.",
        ),
        p(
          "And in many modern setups, you don't use the `cluster` module directly at all. Process managers like PM2, or multiple containers behind a load balancer, do the same job at the infrastructure level.",
        ),
        h("The bug that more processes gave me"),
        p(
          "This part I learned the hard way, in that inventory management system.",
        ),
        p(
          "Remember the hourly job? It finds products that are running low and drafts a reorder request for each one. To draft a request, it calls an AI API to estimate how much to reorder, and every one of those calls costs money.",
        ),
        p(
          "The job is scheduled inside the Node.js app itself. With one process, that's fine. But once I ran the app as four instances with PM2, every instance had its own copy of the schedule. On the hour, all four woke up together and picked up the same low-stock products.",
        ),
        p(
          "That meant duplicate AI calls, four times the cost, and sometimes different reorder amounts saved for the same product, depending on which instance finished last.",
        ),
        p(
          "An in-memory flag couldn't fix it, because each instance only sees its own memory. They needed something shared. So I used a lock in Redis:",
        ),
        code(`
const { eachLimit } = require("async");

// Runs every hour, on every instance.
async function reorderJob() {
    // Only one instance can create this key. The others get null and skip.
    const gotLock = await redis.set("lock:reorder-job", "1", {
        NX: true,             // only set it if it doesn't already exist
        PX: 30 * 60 * 1000,   // expire after 30 minutes, even if we crash
    });

    if (!gotLock) return;

    const products = await findLowStockProducts();

    // Work on at most five products at a time.
    await eachLimit(products, 5, async (product) => {
        const amount = await estimateReorderAmount(product); // the paid AI call
        await saveReorderDraft(product.id, amount);
    });
}
`),
        {
          type: "list",
          items: [
            "`NX` means the key is only set if it doesn't exist yet. Redis handles one command at a time, so exactly one instance wins, and the rest skip this run.",
            "`PX` gives the lock an expiry. If the winning instance crashes halfway through, the lock disappears after 30 minutes, so the next run isn't stuck forever.",
            "`eachLimit()` from the `async` library keeps five products in progress at once. Whenever one finishes, it picks up the next one in the list.",
          ],
        },
        p(
          "Then I asked myself the obvious question: if there are four instances, why let only one of them do all the work?",
        ),
        p(
          "Because for now, it doesn't need to be faster. One instance handling five products at a time finishes an hourly batch easily at the volume I expect, and the other instances keep serving API requests the whole time. It's a simple tradeoff. If the number of products ever outgrows that, the next step is to turn each product into its own job in a queue, so every instance can safely take different products.",
        ),
        {
          type: "quote",
          text: "Running more processes isn't free. Anything that should happen once now needs coordination.",
        },
      ],
    },
    {
      id: "questions",
      label: "What I can explain now",
      title: "Questions I Can Finally Answer",
      blocks: [
        p(
          "When I started studying this, my goal was simple: be able to explain the things I had been using for years. These are the questions I used to test myself.",
        ),
        p("If you're learning Node.js, try answering them without scrolling back up."),
        {
          type: "ordered-list",
          items: [
            "What is Node.js, and what do V8 and libuv do?",
            "Is Node.js single-threaded? Explain.",
            "How does Node.js handle many incoming requests at once?",
            "What is the event loop, and what are its phases?",
            "What's the difference between `setTimeout()` and `setImmediate()`?",
            "What's the difference between `process.nextTick()` and Promise callbacks?",
            "What happens when you block the event loop?",
            "What are streams, and what are the four types?",
            "What is backpressure?",
            "What is a Buffer?",
            "What are worker threads, and when should you use them?",
            "What is clustering, and how is it different from worker threads?",
            "If a scheduled job runs on every instance of your app, how do you make sure it only runs once?",
          ],
        },
      ],
    },
    {
      id: "final-thoughts",
      label: "Final thoughts",
      title: "Final Thoughts",
      blocks: [
        p(
          "I built a lot of things with Node.js before I understood any of this. And honestly, that's fine. You don't need to know what libuv is to build your first Express API.",
        ),
        p("But understanding what happens underneath has changed how I read code."),
        p(
          "I notice when something synchronous is sitting inside a request handler. I think twice before reading a whole file into memory. And when a request is slow, \"is something blocking the event loop?\" is now one of the first questions I ask.",
        ),
        p(
          "I'm still learning, and there's a lot more underneath that I haven't explored yet. But I'm really glad I finally looked under the hood.",
        ),
        {
          type: "quote",
          text: "Node.js isn't efficient because it does everything at once. It's efficient because it doesn't sit around waiting.",
        },
        {
          type: "note",
          text: "The examples in this post were run on Node.js 20 using CommonJS. Timer and microtask ordering can differ slightly between Node versions and between CommonJS and ES modules.",
        },
      ],
    },
    {
      id: "quiz",
      label: "Quick quiz",
      title: "Before You Go: A Quick Quiz",
      blocks: [
        p(
          "If you made it this far, thank you for reading. Here's a short quiz to check what stuck. You'll see your score out of 10 straight away, with an explanation for every question.",
        ),
        p(
          "It also helps me. I'd genuinely like to know who reads these posts, so when you submit, your name and score come to me by email.",
        ),
        { type: "quiz", quizId: "nodejs-under-the-hood" },
      ],
    },
  ],
};
