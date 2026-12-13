# Hollama: edit an assistant reply

> **Official ModJolt catalog mod.**

In [Hollama](https://github.com/fmaclen/hollama) **0.39.0**, an Edit button on every assistant reply, so a wrong answer can be corrected instead of poisoning the rest of the chat.

![Hollama chat: the assistant reply "The capital of Australia is Sydney." with a pencil Edit button next to Retry and Copy](images/reply-edit-button.png)

## Try this mod

**Where it works** (ModJolt 0.4.0-rc.3, adding this mod as someone else's code):

| System | This mod | How we know |
|---|---|---|
| macOS (Apple silicon) | Not supported in 0.4.0-rc.3 | Its checks drive a browser, and on macOS ModJolt starts no browser for someone else's code. After your approval the import stops with the reason; `modjolt abort` leaves the mod out. |
| Linux | Not yet verified | Tried by the maintainers, not verified yet: 0.4.0-rc.2's isolated install refuses its recorded install command (npm ci plus a Paraglide warm-up), so the Debian 13 VM run stopped before its checks (before E45). |

Build notes: Node.js 24 (the app refuses Node 22). Builds the app before its checks. E45 on every system: the isolated build is refused because Paraglide writes a package.json outside the build output.

For Linux: paste this into Claude Code on a Linux machine. This mod is not yet verified on Linux; browser checks of someone else's mods are verified there only in the maintainers' virtual machines, never on real hardware. On a Mac it stops after your approval (see above).

```text
Give me fmaclen/hollama with this exact mod: https://github.com/modjolt/hollama-edit-reply/tree/331a23a736ca3b1b45ab614f2955270582ff4c9a/edit-reply and nothing else. If ModJolt is not installed, get it only from its official release https://github.com/modjolt/modjolt/releases/tag/v0.4.0-rc.3 and, before installing, verify the release and asset attestations with gh and check that the archive's SHA-256 is 0157dd5af28eb511f6777d3ef3fb35b0e6e86d9928a8ddb3c059999b18410053. Use a fresh copy of the Hollama version the mod names. Show me what the mods change and stop for my own approval before any third-party code runs. Then open the working app. Stop if any verification fails.
```

This link is pinned to one exact version (commit `331a23a736ca3b1b45ab614f2955270582ff4c9a`); this page can change, the pinned files can't.

**Before you paste it:**
- Check that the ModJolt link in it really is `github.com/modjolt/modjolt`. An attestation shows the file came from that release; it doesn't make the code safe.
- It needs Claude Code on macOS (Apple silicon) or Linux ([see PLATFORMS](https://github.com/modjolt/modjolt/blob/main/docs/PLATFORMS.md)), Node.js 24 (the app refuses Node 22), git, the GitHub CLI (`gh`) signed in to any GitHub account (to verify the release), on Linux also bubblewrap and Chromium from the distribution (not a snap), and a few GB free ([full list](https://github.com/modjolt/modjolt/blob/main/docs/QUICKSTART.md)).
- Use a test setup: the customised app runs with your own rights, and undo restores code, not data.

**What it does and doesn't do:** Every assistant reply gets a pencil Edit button. The reply becomes a text field with Cancel and Save in place. Save replaces only that reply in the stored session: nothing is sent to the model, later turns stay, and the edit survives a reload. The next request carries the edited text as history. Checked in headless Chrome against a fake Ollama server: the next request's history is exactly the question, the edited reply and the new question, with no trace of the original; a guard keeps requests and pages of an unedited session identical to stock, including editing your own message and Retry. Hollama's own Playwright suite, run by hand, shows the same failures with and without the mod. It answers [hollama#328](https://github.com/fmaclen/hollama/issues/328).

**[What it changes, its checks and evidence →](edit-reply/README.md)** · **Did it work for you? [Tell us](https://github.com/modjolt/modjolt/issues/new?template=it-worked.yml&title=Worked%3A%20modjolt/hollama-edit-reply%20on%20%3Csystem%3E)** (two minutes, optional) · Problems with this mod: open an issue here (no tokens, private URLs or credentials). ModJolt itself: [its repository](https://github.com/modjolt/modjolt).

Made with [ModJolt](https://github.com/modjolt/modjolt): *Don't rebuild it. Make it yours.* Independent mod, not endorsed by the Hollama project; the code change follows Hollama's MIT licence ([UPSTREAM-LICENSE](edit-reply/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

---

**This is a ModJolt mod:** one feature for your own copy of Hollama, with the checks that show it works and the exact version it was built on. [ModJolt](https://github.com/modjolt/modjolt) brings game-style modding to the open-source apps you use every day, powered by AI: create features, install and combine other people's mods, share your own, and keep them working as the app evolves.

**[More mods in the catalog →](https://github.com/modjolt/modjolt#the-catalog)** · **[Make your own →](https://github.com/modjolt/modjolt#what-would-you-change)** · *Make the feature. Keep the change.*
