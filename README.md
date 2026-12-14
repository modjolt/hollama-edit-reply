# Hollama: edit an assistant reply

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official ModJolt mod.** Not endorsed by the Hollama project.

**Not a Mac install.** It has not been checked on Linux yet: an earlier release's isolated install refused its recorded install command (npm ci plus a Paraglide warm-up). E45 on every system: the isolated build is refused because Paraglide writes a package.json outside the build output.

![Hollama chat: the assistant reply "The capital of Australia is Sydney." with a pencil Edit button next to Retry and Copy](images/reply-edit-button.png)

In [Hollama](https://github.com/fmaclen/hollama) **0.39.0**, an Edit button on every assistant reply, so a wrong answer can be corrected instead of poisoning the rest of the chat.

## Install

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** On Linux, paste. It has not been checked there yet. On a Mac, this does not produce a running app.

```text
Give me fmaclen/hollama with this exact mod: https://github.com/modjolt/hollama-edit-reply/tree/331a23a736ca3b1b45ab614f2955270582ff4c9a/edit-reply and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the hollama version the mod names. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `331a23a736ca3b1b45ab614f2955270582ff4c9a`.

## What it does and does not do

Every assistant reply gets a pencil Edit button. The reply becomes a text field with Cancel and Save in place. Save replaces only that reply in the stored session: nothing is sent to the model, later turns stay, and the edit survives a reload. The next request carries the edited text as history. Checked in headless Chrome against a fake Ollama server: the next request's history is exactly the question, the edited reply and the new question, with no trace of the original; a guard keeps requests and pages of an unedited session identical to stock, including editing your own message and Retry. Hollama's own Playwright suite, run by hand, shows the same failures with and without the mod. It answers [hollama#328](https://github.com/fmaclen/hollama/issues/328).

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Not supported. | Not recorded. Not run in the Mac Linux VM either. |
| Linux | The app can run on Linux. | Not recorded. An earlier release's isolated install refused its recorded install command (npm ci plus a Paraglide warm-up). |

Checked with Node.js 24. Node.js 24 (the app refuses Node 22). Builds the app before its checks. E45 on every system: the isolated build is refused because Paraglide writes a package.json outside the build output.

## Licence

Independent mod, not endorsed by the Hollama project; the code change follows Hollama's MIT licence ([UPSTREAM-LICENSE](edit-reply/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
