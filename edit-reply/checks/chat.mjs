// Drives the built Hollama app (adapter-node build in $MODJOLT_BUILD/app) in headless Chrome against
// a tiny mock Ollama server on 127.0.0.1 that streams fixed replies. Fully offline: every request to
// a host other than 127.0.0.1 is refused inside the browser and reported.
//
//   node chat.mjs edit       an assistant reply can be edited in place: Cancel keeps it, Save keeps
//                            the rest of the conversation, sends no request, survives a reload, and
//                            the NEXT request to the model carries the edited text, not the original (proof)
//   node chat.mjs unchanged  an unedited conversation (two turns, a user-message edit, a retry), the
//                            session list and the settings page render and send exactly what stock
//                            0.39.0 does (stock-baseline.json)                                      (guard)
//   node chat.mjs record [file]   writes the stock baseline (run on stock only)
//
// Needs CHROME (path to Chrome or Chromium) in the environment.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2];
if (!["edit", "unchanged", "record"].includes(mode)) {
  console.error("usage: node chat.mjs edit|unchanged|record [file]");
  process.exit(2);
}
const APP = path.join(process.env.MODJOLT_BUILD || process.env.APEX_BUILD || "", "app");
if (!fs.existsSync(path.join(APP, "index.js"))) {
  console.error(`no built app at ${APP} (run the build first)`);
  process.exit(2);
}
if (!process.env.CHROME) {
  console.error("CHROME is not set: set it to the path of Chrome or Chromium");
  process.exit(2);
}
const BASELINE = mode === "record" && process.argv[3] ? path.resolve(process.argv[3]) : path.join(HERE, "stock-baseline.json");
const MOCK_PORT = Number(process.env.HOLLAMA_CHECK_PORT || 47328);
const APP_PORT = MOCK_PORT + 1;
const MOCK = `http://127.0.0.1:${MOCK_PORT}`;
const ORIGIN = `http://127.0.0.1:${APP_PORT}`;

const Q1 = "What is the capital of Australia?";
const Q2 = "How many people live there?";
const Q2B = "Roughly how many people live in that city?";
const ORIGINAL = "The capital of Australia is Sydney.";
const EDITED = "The capital of Australia is Canberra.";
const EDITED_AGAIN = "The capital of Australia is Canberra, chosen in 1908.";
const MODEL = "demo-llm:1b";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let done = false;
const children = [];
const tmp = [];
function cleanup() {
  done = true;
  for (const c of children) { try { c.kill("SIGKILL"); } catch {} }
  try { mock.close(); } catch {}
  for (const d of tmp) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
}
const fail = (msg) => { console.error(`FAIL: ${msg}`); cleanup(); process.exit(1); };
process.on("exit", cleanup);
process.on("unhandledRejection", (e) => fail(String(e?.stack || e)));
process.on("uncaughtException", (e) => fail(String(e?.stack || e)));
setTimeout(() => fail("timed out"), 280_000);

// ---- mock Ollama: one model, fixed streamed replies; records every chat request ----------
const chats = [];
const otherRequests = [];
function answer(messages) {
  const last = messages.filter((m) => m.role === "user").at(-1)?.content || "";
  const history = messages.map((m) => m.content).join("\n");
  if (last === Q1) return ORIGINAL;
  if (last === Q2 || last === Q2B) {
    return history.includes("Canberra") ? "Canberra has about 470,000 residents." : "Sydney has about 5.5 million residents.";
  }
  return "This is a fixed test reply.";
}
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST, OPTIONS" };
const mock = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", async () => {
    const p = new URL(req.url, MOCK).pathname;
    if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
    if (req.method === "GET" && p === "/api/tags") {
      res.writeHead(200, { ...cors, "content-type": "application/json" });
      return res.end(JSON.stringify({ models: [{ name: MODEL, model: MODEL, modified_at: "2026-01-01T00:00:00Z", size: 1300000000,
        digest: "0".repeat(64), details: { parent_model: "", format: "gguf", family: "llama", families: ["llama"], parameter_size: "1B", quantization_level: "Q4_0" } }] }));
    }
    if (req.method === "POST" && p === "/api/show") {
      res.writeHead(200, { ...cors, "content-type": "application/json" });
      return res.end(JSON.stringify({ parameters: "", capabilities: ["completion"] }));
    }
    if (req.method === "POST" && p === "/api/chat") {
      const payload = JSON.parse(body);
      chats.push(payload);
      const words = answer(payload.messages).split(/(?<= )/);
      res.writeHead(200, { ...cors, "content-type": "application/x-ndjson" });
      for (const w of words) {
        res.write(JSON.stringify({ model: MODEL, created_at: "2026-01-01T00:00:00Z", message: { role: "assistant", content: w }, done: false }) + "\n");
        await sleep(15);
      }
      return res.end(JSON.stringify({ model: MODEL, created_at: "2026-01-01T00:00:00Z", message: { role: "assistant", content: "" }, done: true, done_reason: "stop" }) + "\n");
    }
    otherRequests.push(`${req.method} ${p}`);
    res.writeHead(404, cors);
    res.end();
  });
});
await new Promise((r, j) => { mock.once("error", j); mock.listen(MOCK_PORT, "127.0.0.1", r); });

// ---- the built app (adapter-node), as `node build/index.js` in the app's Docker image ------
const appProc = spawn(process.execPath, [path.join(APP, "index.js")], {
  env: { ...process.env, PORT: String(APP_PORT), HOST: "127.0.0.1", PUBLIC_ADAPTER: "docker-node" },
  stdio: ["ignore", "pipe", "pipe"],
});
children.push(appProc);
let appLog = "";
appProc.stdout.on("data", (d) => (appLog += d));
appProc.stderr.on("data", (d) => (appLog += d));
appProc.on("exit", (code) => { if (!done) fail(`app stopped (${code}): ${appLog.slice(-800)}`); });
for (let i = 0; ; i++) {
  try {
    const r = await fetch(`${ORIGIN}/`);
    if (r.ok && (await r.text()).includes("_app/")) break;
  } catch {}
  if (i > 300) fail(`app did not start: ${appLog.slice(-800)}`);
  await sleep(100);
}

// ---- headless Chrome over the DevTools protocol ----------------------------------------
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "hollama-chrome-"));
tmp.push(profile);
const chrome = spawn(process.env.CHROME, [
  // --no-sandbox: the check already runs inside the operating-system sandbox
  "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter", "--disable-breakpad",
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking",
  "--disable-component-update", "--disable-sync", "--hide-scrollbars", "--force-device-scale-factor=1",
  "--window-size=1280,1024", "--lang=en-US", `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank",
], { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, LANG: "en_US.UTF-8", TZ: "UTC" } });
children.push(chrome);
let chromeErr = "";
chrome.stderr.on("data", (d) => (chromeErr += d));
chrome.on("exit", (code, sig) => { if (!done) fail(`Chrome stopped (${code ?? sig}): ${chromeErr.slice(-800)}`); });
let port;
for (let i = 0; i < 300 && !port; i++) {
  const f = path.join(profile, "DevToolsActivePort");
  if (fs.existsSync(f)) port = fs.readFileSync(f, "utf8").split("\n")[0].trim() || undefined;
  if (!port) await sleep(100);
}
if (!port) fail(`Chrome did not start: ${chromeErr.slice(-500)}`);
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let nextId = 1;
const pending = new Map();
const blocked = [];
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = nextId++;
  const timer = setTimeout(() => { pending.delete(id); reject(new Error(`no answer from Chrome to ${method}`)); }, 20_000);
  pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
  ws.send(JSON.stringify({ id, method, params }));
});
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    return msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
  if (msg.method === "Fetch.requestPaused") {
    const { requestId, request } = msg.params;
    let host = "";
    try { host = new URL(request.url).hostname; } catch {}
    if (host === "127.0.0.1") send("Fetch.continueRequest", { requestId }).catch(() => {});
    else { blocked.push(request.url.slice(0, 120)); send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" }).catch(() => {}); }
  }
};
await send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setTimezoneOverride", { timezoneId: "UTC" });

const evaluate = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const pageText = async () => { try { return (await evaluate(`location.pathname + " | " + document.body.innerText`)).replace(/\s+/g, " ").slice(0, 400); } catch (e) { return String(e); } };
const waitFor = async (expr, what, ms = 30_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if (await evaluate(`!!(${expr})`)) return; } catch {}
    await sleep(150);
  }
  fail(`waited ${ms / 1000}s for ${what} (page: ${await pageText()})`);
};
const goto = async (p) => {
  await send("Page.navigate", { url: ORIGIN + p });
  await waitFor(`document.readyState === "complete" && document.body.innerText.trim().length > 20`, `${p} to load`);
  await sleep(500);
};
const mouse = async (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : "left", clickCount: 1 });
const boxOf = async (elExpr) => evaluate(`(() => { const el = (${elExpr}); if (!el) return null;
  el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect();
  const x = r.x + r.width / 2, y = r.y + r.height / 2; const hit = document.elementFromPoint(x, y);
  return { x, y, hit: !!hit && (hit === el || el.contains(hit)), w: r.width, h: r.height }; })()`);
const clickEl = async (elExpr, what) => {
  const box = await boxOf(elExpr);
  if (!box) fail(`could not find ${what} (page: ${await pageText()})`);
  if (!box.hit || !box.w || !box.h) fail(`${what} is covered or has no size`);
  await mouse("mouseMoved", box.x, box.y);
  await mouse("mousePressed", box.x, box.y);
  await mouse("mouseReleased", box.x, box.y);
  await sleep(300);
};
const hover = async (elExpr) => { const b = await boxOf(elExpr); if (b) { await mouse("mouseMoved", b.x, b.y); await sleep(150); } };
const key = async (k, code, vk, extra = {}) => {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: vk, ...extra });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk });
};
const typeInto = async (elExpr, text, what) => {
  await clickEl(elExpr, what);
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "a", code: "KeyA", windowsVirtualKeyCode: 65, commands: ["selectAll"] });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", windowsVirtualKeyCode: 65 });
  await send("Input.insertText", { text });
  await sleep(200);
};
const J = JSON.stringify;
const articleWith = (text) => `[...document.querySelectorAll("article.article")].find((a) => a.innerText.includes(${J(text)}))`;
const stored = async () => evaluate(`JSON.parse(localStorage.getItem("hollama-sessions") || "[]").find((s) => s.id === "demo01")?.messages?.map((m) => ({ role: m.role, content: m.content })) || null`);
const roleContent = (msgs) => msgs.map((m) => ({ role: m.role, content: m.content }));
const sameJSON = (a, b) => J(a) === J(b);

// Seeds the one server (the mock) the way a person would after adding it in Settings, then opens a session.
async function openSession() {
  await goto("/");
  await waitFor(`localStorage.getItem("hollama-settings")`, "the app to store its default settings");
  await evaluate(`localStorage.setItem("hollama-servers", ${J(J([{ id: "mock01", baseUrl: MOCK, connectionType: "ollama", isVerified: "2026-01-01T00:00:00.000Z", isEnabled: true, label: "Mock Ollama" }]))})`);
  await goto("/sessions/demo01");
  await waitFor(`JSON.parse(localStorage.getItem("hollama-settings")).models?.length === 1`, "the model list from the mock server");
}
async function ask(question, expectReply) {
  const before = chats.length;
  await typeInto(`document.querySelector("textarea[name=prompt]")`, question, "the prompt field");
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.innerText.trim().startsWith("Run") && !b.disabled)`, "the Run button to be enabled");
  await key("Enter", "Enter", 13, { text: "\r" });
  await waitFor(`${articleWith(expectReply)} && !document.querySelector(".prompt-editor__stop")`, `the reply "${expectReply}"`);
  await sleep(300);
  if (chats.length !== before + 1) fail(`expected one chat request for "${question}", the mock got ${chats.length - before}`);
}

// ---- proof: edit an assistant reply ------------------------------------------------------
if (mode === "edit") {
  await openSession();
  await ask(Q1, ORIGINAL);
  const assistant = `${articleWith(ORIGINAL)}`;
  await waitFor(assistant + `?.classList.contains("article--assistant")`, "the assistant reply article");
  await hover(assistant);
  const editBtn = (art) => `${art}?.querySelector('nav button[title="Edit"]')`;
  if (!(await evaluate(`!!${editBtn(assistant)}`))) fail(`the assistant reply "${ORIGINAL}" has no Edit button (stock 0.39.0 only lets you edit your own messages)`);

  // Cancel leaves the reply as it was
  await clickEl(editBtn(assistant), "the Edit button of the reply");
  const replyField = (art) => `${art}?.querySelector("textarea")`;
  await waitFor(replyField(`document.querySelector("article.article--assistant")`), "an editable field in the reply");
  if (await evaluate(`document.querySelector("article.article--assistant textarea").value`) !== ORIGINAL) fail("the reply editor does not start with the reply's text");
  await typeInto(`document.querySelector("article.article--assistant textarea")`, "A throwaway change", "the reply editor");
  const btnIn = (label) => `[...document.querySelector("article.article--assistant").querySelectorAll("button")].find((b) => b.innerText.trim() === ${J(label)})`;
  await clickEl(btnIn("Cancel"), "the Cancel button of the reply editor");
  await waitFor(`!document.querySelector("article.article--assistant textarea") && ${articleWith(ORIGINAL)}`, "the editor to close with the original reply");
  if (!sameJSON(await stored(), [{ role: "user", content: Q1 }, { role: "assistant", content: ORIGINAL }])) fail(`Cancel changed the stored session: ${J(await stored())}`);

  // Save changes the reply in place, sends nothing
  await hover(`document.querySelector("article.article--assistant")`);
  await clickEl(editBtn(`document.querySelector("article.article--assistant")`), "the Edit button of the reply");
  await waitFor(`document.querySelector("article.article--assistant textarea")`, "the reply editor");
  await typeInto(`document.querySelector("article.article--assistant textarea")`, EDITED, "the reply editor");
  await clickEl(btnIn("Save"), "the Save button of the reply editor");
  await waitFor(`!document.querySelector("article.article--assistant textarea") && ${articleWith(EDITED)}`, "the edited reply to show");
  if (await evaluate(`document.querySelector(".session__history").innerText.includes(${J(ORIGINAL)})`)) fail("the original reply is still shown after Save");
  await sleep(500);
  if (chats.length !== 1) fail(`saving the edit sent ${chats.length - 1} request(s) to the model; it should send none`);
  if (!sameJSON(await stored(), [{ role: "user", content: Q1 }, { role: "assistant", content: EDITED }])) fail(`stored session after Save: ${J(await stored())}`);

  // Survives a reload
  await goto("/sessions/demo01");
  await waitFor(articleWith(EDITED), "the edited reply after a reload");
  if (await evaluate(`document.body.innerText.includes(${J(ORIGINAL)})`)) fail("the original reply came back after a reload");
  await waitFor(`JSON.parse(localStorage.getItem("hollama-settings")).models?.length === 1`, "the model list after the reload");

  // The next request carries the edited reply, not the original
  await ask(Q2, "Canberra has about 470,000 residents.");
  const sent = roleContent(chats[1].messages);
  const expected = [{ role: "user", content: Q1 }, { role: "assistant", content: EDITED }, { role: "user", content: Q2 }];
  if (!sameJSON(sent, expected)) fail(`the next request's history is ${J(sent)}, expected ${J(expected)}`);
  if (J(chats[1]).includes("Sydney")) fail("the next request still contains the original reply");

  // Editing an earlier reply keeps the later turns
  const first = `document.querySelectorAll("article.article--assistant")[0]`;
  await hover(first);
  await clickEl(editBtn(first), "the Edit button of the first reply");
  await waitFor(`${first}.querySelector("textarea")`, "the editor of the first reply");
  await typeInto(`${first}.querySelector("textarea")`, EDITED_AGAIN, "the editor of the first reply");
  await clickEl(`[...${first}.querySelectorAll("button")].find((b) => b.innerText.trim() === "Save")`, "Save on the first reply");
  await waitFor(articleWith(EDITED_AGAIN), "the first reply edited again");
  const after = await stored();
  const want = [{ role: "user", content: Q1 }, { role: "assistant", content: EDITED_AGAIN }, { role: "user", content: Q2 }, { role: "assistant", content: "Canberra has about 470,000 residents." }];
  if (!sameJSON(after, want)) fail(`editing an earlier reply changed the rest of the conversation: ${J(after)}`);
  if (chats.length !== 2) fail("editing an earlier reply sent a request");
  if (blocked.length) fail(`the app tried to reach other hosts: ${blocked.join(", ")}`);
  if (otherRequests.length) console.log(`note: other mock requests: ${otherRequests.join(", ")}`);
  console.log(`ok: reply edited in place (Cancel kept it), no request on Save, kept after reload; next request sent ${J(sent)}; later turns kept when an earlier reply is edited`);
  cleanup();
  process.exit(0);
}

// ---- guard: stock behaviour of an unedited conversation ------------------------------------
const normalize = (html) => html
  .replace(/<!--[\s\S]*?-->/g, "")
  // whitespace-only text between tags (not rendered between the flex items it sits in)
  .replace(/>\s+</g, "> <")
  .replace(/svelte-[a-z0-9]+/g, "svelte-h")
  // "New session" / "New knowledge" links carry a fresh random id
  .replace(/href="\/(sessions|knowledge)\/(?!demo01")[a-z0-9]+"/g, 'href="/$1/<new>"')
  // the model picker's popup id is random per page load
  .replace(/aria-controls="[A-Za-z0-9_-]{10}"/g, 'aria-controls="<id>"')
  .replace(/\b((\d+|an?) (second|minute)s? ago|in \d+ seconds?|now)\b/g, "<recent>");
// The one addition this guard allows: the reply's own Edit button in an assistant reply's toolbar.
const snap = async (sel) => normalize(await evaluate(`(() => { const el = document.querySelector(${J(sel)}); if (!el) return null;
  const c = el.cloneNode(true); c.querySelectorAll('article.article--assistant nav button[title="Edit"]').forEach((b) => b.remove());
  // the start-up script names build-hashed files, which change with any code change
  c.querySelectorAll("script").forEach((s) => s.remove());
  return c.outerHTML; })()`) || "");
const snapshots = {};
await openSession();
snapshots.emptySession = await snap(".session");
await ask(Q1, ORIGINAL);
await ask(Q2, "Sydney has about 5.5 million residents.");
snapshots.twoTurns = await snap(".session__history");
// Stock feature: edit your own message (prompt editor), which re-runs from there
const user2 = articleWith(Q2);
await hover(user2);
await clickEl(`${user2}.querySelector('nav button[title="Edit"]')`, "the Edit button of the second question");
await waitFor(`document.querySelector(".cm-content")`, "the prompt code editor with the message");
await typeInto(`document.querySelector(".cm-content")`, Q2B, "the prompt code editor");
await clickEl(`[...document.querySelectorAll(".prompt-editor button")].find((b) => b.innerText.trim().startsWith("Run"))`, "Run");
await waitFor(`${articleWith(Q2B)} && document.querySelectorAll("article.article--assistant").length === 2 && !document.querySelector(".prompt-editor__stop")`, "the answer to the edited question");
await sleep(300);
snapshots.afterUserEdit = await snap(".session__history");
// Stock feature: retry the last reply
const last = `[...document.querySelectorAll("article.article--assistant")].at(-1)`;
await hover(last);
await clickEl(`${last}.querySelector('nav button[title="Retry"]')`, "Retry on the last reply");
for (let i = 0; chats.length < 4; i++) { if (i > 150) fail("Retry sent no request"); await sleep(100); }
await waitFor(`document.querySelectorAll("article.article--assistant").length === 2 && !document.querySelector(".prompt-editor__stop")`, "the retried reply");
await sleep(500);
snapshots.afterRetry = await snap(".session__history");
snapshots.stored = await stored();
await goto("/sessions");
await waitFor(`document.querySelector('[data-testid="session-item"]')`, "the session list");
snapshots.sessionList = await snap("body");
await goto("/settings");
await waitFor(`document.querySelector('[data-testid="server"]')`, "the settings page");
snapshots.settings = await snap("body");
const result = { requests: chats, snapshots, blocked, otherRequests };

if (mode === "record") {
  fs.writeFileSync(BASELINE, JSON.stringify(result, null, 1) + "\n");
  console.log(`recorded ${chats.length} requests and ${Object.keys(snapshots).length} snapshots to ${path.basename(BASELINE)}`);
  cleanup();
  process.exit(0);
}
const base = JSON.parse(fs.readFileSync(BASELINE, "utf8"));
const diffs = [];
const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `at ${i}: stock "${a.slice(Math.max(0, i - 80), i + 120)}" vs now "${b.slice(Math.max(0, i - 80), i + 120)}"`; };
for (const k of ["requests", "blocked", "otherRequests"]) if (J(base[k]) !== J(result[k])) diffs.push(`${k} differ ${firstDiff(J(base[k]), J(result[k]))}`);
for (const k of Object.keys(base.snapshots)) if (J(base.snapshots[k]) !== J(result.snapshots[k])) diffs.push(`${k} differs ${firstDiff(J(base.snapshots[k]), J(result.snapshots[k]))}`);
if (diffs.length) fail(diffs.join("\n"));
console.log(`ok: ${chats.length} request payloads and ${Object.keys(snapshots).length} snapshots (empty session, two turns, user edit, retry, stored session, session list, settings) equal stock 0.39.0`);
cleanup();
process.exit(0);
