# fmaclen/hollama: Edit an assistant reply in Hollama, so later turns use your corrected text

_In the author's words:_ Add an LLM response editing feature to avoid context pollution (hollama issue #328: 'add the ability to edit LLM responses, so that a bad answer does not pollute the context of later turns'): each assistant reply gets an Edit button; editing it in place and saving changes the stored reply, keeps the rest of the conversation, survives a reload, and the next request to the model sends the edited text instead of the original. Unedited conversations, user-message editing, retry and the session list behave exactly as before.

## What it does

**Benefit:** in Hollama, every **assistant reply** gets an **Edit** button (the pencil, next to Retry and Copy). Fix a wrong or almost-right answer in place, press **Save**, and the conversation goes on from your corrected text: the next message you send carries the edited reply to the model, not the original, so one bad answer no longer poisons the rest of the session.

- The reply turns into a text field with **Cancel** and **Save**; **Esc** also cancels. Save is disabled while the field is empty.
- Saving only changes that reply. It does **not** send anything to the model, and the turns after it stay as they are (editing an early reply in a long session keeps everything after it).
- The edit is stored with the session in the browser (localStorage), so it survives a reload, and it is part of what Copy session and Export give you.
- Everything else is as before: editing your **own** messages still re-runs from that point (stock behaviour), Retry still regenerates, and unedited conversations send exactly the same requests.
- The edit is made in the stored session, which Hollama sends as history for every connection type; the checks use an Ollama connection (OpenAI and OpenAI-compatible connections were not tested).

Answers [fmaclen/hollama#328 "Add an LLM response editing feature to avoid context poisoning"](https://github.com/fmaclen/hollama/issues/328).

![An assistant reply with the new Edit button (pencil), next to Retry and Copy](images/reply-edit-button.png)

![Editing the reply in place: Cancel or Save](images/editing.png)

![After saving and reloading, the next answer builds on the corrected reply](images/next-answer.png)

The screenshots use a test model (`demo-llm:1b`) served by a small fake Ollama server that returns fixed answers; its second answer depends on whether the history it receives says Sydney or Canberra.

- **Verified on:** Hollama **0.39.0** (commit `544c38f18f2f`, released 2026-11-20, the latest release), macOS (darwin-arm64), **Node 24.21.0** (the repository's `.nvmrc` asks for 24, and its `engine-strict` npm setting refuses Node 22.22.1 because a dev dependency needs 22.22.2+). The app is built as Hollama's own Node server (`PUBLIC_ADAPTER=docker-node`, the same build as its Docker image) and runs with `node build/index.js`. This changes your own self-hosted copy of Hollama, not hollama.fernando.is or the desktop app you may already use.
- **Build notes:** the build runs `npm run build` in a temporary copy of the source and copies the output without its generated `package.json` (ModJolt's build sandbox does not let a build write `package.json` files into the app copy, and Paraglide writes one while compiling messages). The install step also compiles the translations once (`paraglide-js compile`), because Paraglide fetches its two message plugins from cdn.jsdelivr.net and caches them in `project.inlang/cache/`; without that cache an offline build would produce an app without its texts.

**Checks** (headless Chrome against the built app; a small fake Ollama server on 127.0.0.1 streams fixed replies and records every chat request; the browser refuses every other host):

- `reply-edit` (proof, fails without the mod: stock 0.39.0 shows no Edit button on assistant replies): ask "What is the capital of Australia?" and get the wrong "…Sydney."; open Edit, change the text, Cancel: nothing changes. Edit again to "…Canberra." and Save: the reply shows the new text, the stored session holds it, **no request is sent**; after a reload the edited text is still there and the original is gone; the next question's request carries exactly `[question, edited reply, next question]` and no trace of the original; editing the first reply again after a second turn keeps the later turns and sends nothing.
- `stock-unchanged` (guard): an unedited session (two turns, an edit of your own message, a Retry), the session list and the Settings page: all 4 request payloads and 7 page snapshots (the session, the history after each step, the stored session, the session list, Settings) are identical to stock 0.39.0 (`checks/stock-baseline.json`, recorded from stock with `chat.mjs record`, recorded twice and identical). The one allowed difference is the new Edit button in assistant replies' toolbars; whitespace between tags, Svelte's style hashes, random ids and "now"-style times are normalised.
- The app's own tests: Hollama's tests are Playwright end-to-end tests (117). `modjolt test` cannot run them in ModJolt 0.3.0-rc.23 (its check browser does not accept Playwright's launch switches, so no test started on either side). The author ran the same suite outside the sandbox against the stock and the modded build with the same Chrome: 112 pass on both; the same 4 fail on both (3 update-check tests that expect a different build mode and 1 reasoning-timing test), and 1 server-migration test is flaky on both. `svelte-check` reports the same 6 warnings as stock (none in the touched files), and `prettier` and `eslint` are clean on them.

**Limits**

- Only the reply's text is edited. A reasoning model's "Reasoning" block stays as it was.
- Saving does not change the session's "updated" time, so the session keeps its place in the list.
- There is no undo for a saved edit other than editing again; Retry still regenerates a reply from the model.
- Editing assistant replies only; system prompts are edited in Controls, as before.

## Get this feature

_No link to this mod has been added yet, so there is no request to paste. Its author adds one when they publish it (`modjolt export edit-reply --url <its GitHub address, pinned to a commit>`)._

## What changes

- `src/routes/sessions/[id]/Article.svelte`
- `src/routes/sessions/[id]/Messages.svelte`

Flagged by the automatic screen (shown again before you approve):

- sign-in, permissions or secrets code (src/routes/sessions/[id]/Article.svelte, src/routes/sessions/[id]/Messages.svelte). Neither file handles sign-in or secrets; the change is the Edit button, the inline editor and a function that replaces one stored reply.

## Compatibility and verification

| Field | Value |
|---|---|
| Upstream source | https://github.com/fmaclen/hollama.git |
| Base / mod version | 0.39.0 (`544c38f18f2f`) / mod `38141c602925` |
| Last tested | VERIFIED on 0.39.0 (latest release) · darwin-arm64 · Node 24.21.0 · 2026-12-13 |
| Behavioral checks | `reply-edit` (fail without the mod, pass with it); guards: `stock-unchanged` (must not change) |
| Application regression coverage | Hollama's Playwright suite (117 tests) run by the author on 2026-12-13 outside ModJolt's sandbox, stock and modded build: 112 pass on both, the same 4 fail on both, no failures added. `modjolt test` (rc.23) could not start Playwright's browser, so it ran no tests on either side |
| Runtime | `modjolt use --link` gives you a command that runs the last verified copy |
| Permissions and trust | Someone else's code. Nothing of it runs before your own approval. Its checks, dependency install and build then run in the macOS sandbox: your home folder, other projects and drives closed, writes only inside the app copy, no network (the dependency download alone reaches package registries, with no install scripts). The app then runs with your own rights |
| Dependencies | none |

Author-reported evidence; your agent runs every check again on your copy before the mod is used. A passing check proves the behaviour it tests, not that the code is safe or bug-free. This is not a security certification.

## Make it yours

```text
Extend this mod with my idea: <your idea>. Keep edit-reply as a pinned parent, verify my new behavior independently and prepare my extension for sharing without publishing it yet.
```

## Update or remove

Ask your agent to update fmaclen/hollama or remove this mod. An update carries the mod to the new release and checks it again; if it cannot be made green, your copy stays as it was. `modjolt undo` goes back one step. This covers the app's code only; data the app stored while the mod ran stays.

## Credits and license

- Hollama is made by Fernando Maclen and the Hollama contributors (MIT). The request is #328 by konstantin1722 (2025-07-09), with 3 thumbs-up.
- The mod follows Hollama's own patterns: the pencil, Save and Cancel labels and the inline-edit flow already used for session titles (PR #284) and for your own messages (PR #170); no new translations were needed. No upstream pull request for this request was found (checked 2026-12-13).
- Upstream: [fmaclen/hollama](https://github.com/fmaclen/hollama.git), MIT; its notice: [UPSTREAM-LICENSE](UPSTREAM-LICENSE). The code change is a modification of fmaclen/hollama and is shared under its licence.
- This mod: ModJolt
- Independent mod, not endorsed by the fmaclen/hollama project or its author. Made with ModJolt (this line may be removed; licence notices stay).
