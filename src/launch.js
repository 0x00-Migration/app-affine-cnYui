// Load the upstream page after its private server has started, without closing
// the last window, and expose Boss AI actions plus Dopame workspace utilities.
export async function launch() {
  let bootDone = false;
  let bootError = null;
  let bootPromise = null;

  const acdeImport = (id) => import(id);
  const isDocPath = (path) => /^\/workspace\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(path);

  async function waitReady(call) {
    let step = 0;
    while (true) {
      if (call?.signal?.aborted) throw Error("Action cancelled");
      const state = await (await fetch("/_dopame/ready", { cache: "no-store" })).json();
      const message = document.querySelector("[role=status]");
      if (message && !bootDone) message.textContent = state.status;
      if (state.failure) throw Error(state.status || "AFFiNE failed to start");
      if (state.ready) break;
      if (call?.progress) call.progress(Math.min(0.8, 0.1 + step * 0.05), state.status || "Starting AFFiNE");
      step += 1;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (bootPromise) await bootPromise;
    if (bootError) throw bootError;
  }

  function getEditorHost() {
    return document.querySelector("editor-host");
  }

  function getBlockSuiteDoc() {
    const host = getEditorHost();
    return host?.doc || host?.store || null;
  }

  function getDocSummary() {
    const doc = getBlockSuiteDoc();
    const isEdgeless = Boolean(document.querySelector(".affine-edgeless-viewport"));
    const titleInput = document.querySelector(".doc-title-container, [data-testid='doc-title-input'], affine-doc-title");
    const title = (doc?.meta?.title || titleInput?.textContent || document.title || "Untitled").trim();
    const stats = { headings: 0, paragraphs: 0, lists: 0, codeBlocks: 0, notes: 0 };
    const lines = ["# " + title, ""];
    const headings = [];

    if (doc?.getBlockByFlavour || doc?.getBlocksByFlavour) {
      const getBy = (f) => (doc.getBlocksByFlavour ? doc.getBlocksByFlavour(f) : doc.getBlockByFlavour(f)) || [];
      const notes = getBy("affine:note");
      stats.notes = notes.length;
      const walk = (block) => {
        if (!block) return;
        const flavour = block.flavour || block.model?.flavour || "";
        const model = block.model || block;
        const text = typeof model.text?.toString === "function" ? model.text.toString() : "";
        if (flavour === "affine:paragraph") {
          const ptype = model.type || "text";
          if (/^h[1-6]$/.test(ptype)) {
            stats.headings += 1;
            const lvl = Number(ptype[1]);
            lines.push("#".repeat(lvl) + " " + text, "");
            if (text.trim()) headings.push({ level: lvl, text: text.trim() });
          } else {
            if (text.trim()) stats.paragraphs += 1;
            if (text) lines.push(text, "");
          }
        } else if (flavour === "affine:list") {
          stats.lists += 1;
          const prefix = model.type === "numbered" ? "1. " : model.type === "todo" ? "- [ ] " : "- ";
          lines.push(prefix + text);
        } else if (flavour === "affine:code") {
          stats.codeBlocks += 1;
          lines.push("```" + (model.language || ""), text, "```", "");
        }
        const children = model.children || block.children || [];
        for (const child of children) walk(child);
      };
      for (const note of notes) walk(note);
    } else {
      const host = getEditorHost();
      const raw = (host?.textContent || "").trim();
      if (raw) {
        stats.paragraphs = raw.split(/\n+/).filter(Boolean).length;
        lines.push(raw, "");
      }
    }

    return {
      path: location.pathname,
      title,
      mode: isEdgeless ? "edgeless" : "page",
      stats,
      headings,
      markdown: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n",
    };
  }

  function appendBlocksToDoc(blocks) {
    const doc = getBlockSuiteDoc();
    if (!doc) throw Error("No active AFFiNE document editor; open a document first");
    const getBy = (f) => (doc.getBlocksByFlavour ? doc.getBlocksByFlavour(f) : doc.getBlockByFlavour(f)) || [];
    const notes = getBy("affine:note");
    const noteId = notes[0]?.id || notes[0]?.model?.id;
    if (!noteId) throw Error("Active document has no note container");
    const TextCtor = doc.Text || notes[0]?.children?.[0]?.text?.constructor ||
      notes[0]?.model?.children?.[0]?.text?.constructor;
    const makeText = (str) => (TextCtor ? new TextCtor(String(str)) : String(str));
    let added = 0;
    for (const item of blocks || []) {
      const kind = String(item?.type || "paragraph").toLowerCase();
      const text = String(item?.text ?? "");
      if (kind === "heading" || /^h[1-6]$/.test(kind)) {
        const htype = /^h[1-6]$/.test(kind) ? kind : "h2";
        doc.addBlock("affine:paragraph", { type: htype, text: makeText(text) }, noteId);
      } else if (kind === "bulleted" || kind === "list" || kind === "numbered" || kind === "todo") {
        const ltype = kind === "numbered" ? "numbered" : kind === "todo" ? "todo" : "bulleted";
        doc.addBlock("affine:list", { type: ltype, text: makeText(text) }, noteId);
      } else if (kind === "code") {
        doc.addBlock("affine:code", { text: makeText(text) }, noteId);
      } else {
        doc.addBlock("affine:paragraph", { type: "text", text: makeText(text) }, noteId);
      }
      added += 1;
    }
    return added;
  }

  function addEdgelessNoteToDoc(text) {
    const doc = getBlockSuiteDoc();
    if (!doc) throw Error("No active AFFiNE document editor; open a document first");
    const root = doc.root || (doc.getBlocksByFlavour ? doc.getBlocksByFlavour("affine:page")[0] : null);
    const rootId = root?.id || root?.model?.id;
    if (!rootId) throw Error("Could not find AFFiNE page root block");
    const noteId = doc.addBlock(
      "affine:note",
      { xywh: "[120,240,360,120]", displayMode: "both" },
      rootId,
    );
    const getBy = (f) => (doc.getBlocksByFlavour ? doc.getBlocksByFlavour(f) : doc.getBlockByFlavour(f)) || [];
    const existingNotes = getBy("affine:note");
    const TextCtor = doc.Text || existingNotes[0]?.children?.[0]?.text?.constructor ||
      existingNotes[0]?.model?.children?.[0]?.text?.constructor;
    doc.addBlock(
      "affine:paragraph",
      { type: "text", text: TextCtor ? new TextCtor(String(text)) : String(text) },
      noteId,
    );
    return noteId;
  }

  async function ensureEdgelessMode() {
    if (document.querySelector(".affine-edgeless-viewport")) return "edgeless";
    const toggle = document.querySelector(
      '[data-testid="switch-edgeless-mode-button"], button[aria-label*="Edgeless" i], button[aria-label*="白板"]',
    );
    if (toggle) {
      toggle.click();
      for (let i = 0; i < 20; i++) {
        if (document.querySelector(".affine-edgeless-viewport")) return "edgeless";
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    return document.querySelector(".affine-edgeless-viewport") ? "edgeless" : "page";
  }

  function installDopameToolkit() {
    if (document.getElementById("dopame-affine-bar")) return;
    const bar = document.createElement("div");
    bar.id = "dopame-affine-bar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "Dopame AFFiNE 工具栏");
    bar.style.cssText =
      "position:fixed;bottom:12px;right:190px;z-index:1000;display:flex;gap:6px;align-items:center;" +
      "padding:4px 8px;border-radius:8px;border:1px solid #bbb;background:rgba(255,255,255,.95);" +
      "color:#343434;font:12px/1.3 system-ui,sans-serif;";
    const btnCss =
      "padding:4px 8px;border-radius:6px;border:1px solid #bbb;background:#fff;color:#343434;cursor:pointer;font-size:12px;";

    const exportBtn = document.createElement("button");
    exportBtn.type = "button";
    exportBtn.textContent = "导出 Markdown";
    exportBtn.setAttribute("aria-label", "导出当前 AFFiNE 文档为 Markdown 文件");
    exportBtn.style.cssText = btnCss;
    exportBtn.onclick = () => {
      const info = getDocSummary();
      const filename = (info.title.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 64) || "affine-doc") + ".md";
      const blob = new Blob([info.markdown], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      exportBtn.textContent = "已导出";
      setTimeout(() => { exportBtn.textContent = "导出 Markdown"; }, 1800);
    };

    const statsBtn = document.createElement("button");
    statsBtn.type = "button";
    statsBtn.textContent = "大纲与统计";
    statsBtn.setAttribute("aria-label", "查看当前文档结构统计与大纲");
    statsBtn.style.cssText = btnCss;

    const noteBtn = document.createElement("button");
    noteBtn.type = "button";
    noteBtn.textContent = "快捷便签";
    noteBtn.setAttribute("aria-label", "在白板快速添加文字便签");
    noteBtn.style.cssText = btnCss;

    const panel = document.createElement("aside");
    panel.id = "dopame-affine-panel";
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", "AFFiNE 文档大纲与统计");
    panel.hidden = true;
    panel.style.cssText =
      "position:fixed;bottom:54px;right:16px;z-index:1001;width:270px;max-height:360px;overflow:auto;" +
      "padding:12px;border-radius:10px;border:1px solid #bbb;background:#fff;color:#222;" +
      "box-shadow:0 8px 24px rgba(0,0,0,.16);font:12px/1.5 system-ui,sans-serif;";

    statsBtn.onclick = () => {
      panel.hidden = !panel.hidden;
      if (panel.hidden) return;
      const info = getDocSummary();
      panel.replaceChildren();
      const head = document.createElement("div");
      head.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-weight:600;";
      const h = document.createElement("span");
      h.textContent = `${info.title} (${info.mode === "edgeless" ? "白板" : "页面"})`;
      const close = document.createElement("button");
      close.type = "button";
      close.textContent = "关闭";
      close.style.cssText = btnCss;
      close.onclick = () => { panel.hidden = true; };
      head.append(h, close);

      const s = info.stats;
      const box = document.createElement("div");
      box.style.cssText = "padding:6px 8px;border-radius:6px;background:#f6f8fa;margin-bottom:8px;";
      box.textContent = `标题 ${s.headings} · 段落 ${s.paragraphs} · 列表 ${s.lists} · 代码块 ${s.codeBlocks} · 便签容器 ${s.notes}`;

      const list = document.createElement("div");
      if (!info.headings.length) {
        list.textContent = "当前文档暂无标题块";
      } else {
        for (const item of info.headings) {
          const row = document.createElement("div");
          row.style.paddingLeft = `${(item.level - 1) * 10}px`;
          row.textContent = "• " + item.text;
          list.append(row);
        }
      }
      panel.append(head, box, list);
    };

    noteBtn.onclick = async () => {
      try {
        await ensureEdgelessMode();
        const text = window.prompt ? window.prompt("输入便签内容", "Dopame 快速便签") : "Dopame 快速便签";
        if (text && text.trim()) addEdgelessNoteToDoc(text.trim());
      } catch (e) {
        console.error("Add quick note failed:", e);
      }
    };

    bar.append(exportBtn, statsBtn, noteBtn);

    function syncVisibility() {
      const visible = isDocPath(location.pathname) && Boolean(getEditorHost());
      bar.hidden = !visible;
      noteBtn.hidden = !document.querySelector(".affine-edgeless-viewport");
      if (!visible) panel.hidden = true;
      if (!bar.isConnected && document.body) document.body.append(bar, panel);
    }

    syncVisibility();
    const obs = new MutationObserver(syncVisibility);
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("popstate", syncVisibility);
  }

  // Register Boss AI actions immediately so cold-start calls wait for readiness
  // instead of hitting the 10-second no_handler timeout.
  (async () => {
    let actions;
    try {
      ({ actions } = await acdeImport("acde:actions"));
    } catch {
      return;
    }
    if (!actions?.handle) return;

    const wrap = (fn) => async (args, call) => {
      try {
        await waitReady(call);
        const output = await fn(args || {}, call);
        return { ok: true, output };
      } catch (error) {
        return { error: { code: "action_failed", message: error?.message || String(error) } };
      }
    };

    actions.handle("get_workspace_status", wrap(async () => {
      let signedIn = false;
      try {
        const res = await fetch("/api/auth/session", { credentials: "include" });
        const json = await res.json();
        signedIn = Boolean(json?.user);
      } catch {}
      const info = getDocSummary();
      return {
        signedIn,
        path: info.path,
        title: info.title,
        mode: info.mode,
        stats: info.stats,
      };
    }));

    actions.handle("create_doc", wrap(async (args, call) => {
      const before = location.pathname;
      const newBtn = document.querySelector(
        '[data-testid="sidebar-new-page-button"], [data-testid="new-page-button"], button[aria-label*="New Page" i], button[aria-label*="新建"]',
      );
      if (newBtn) {
        newBtn.click();
        if (call?.progress) call.progress(0.85, "Creating new document");
        const deadline = Date.now() + 10000;
        while (Date.now() < deadline) {
          if (location.pathname !== before && isDocPath(location.pathname) && getBlockSuiteDoc()) break;
          await new Promise((r) => setTimeout(r, 250));
        }
      }
      const doc = getBlockSuiteDoc();
      if (!doc) throw Error("Could not open a new document; sign in and open a workspace first");
      const title = String(args.title || "").trim();
      if (title) {
        try {
          if (doc.meta && typeof doc.meta === "object") doc.meta.title = title;
          const root = doc.root || (doc.getBlocksByFlavour ? doc.getBlocksByFlavour("affine:page")[0] : null);
          if (root?.title?.replace) root.title.replace(0, root.title.length, title);
        } catch {}
      }
      const blocksAdded = Array.isArray(args.blocks) && args.blocks.length ? appendBlocksToDoc(args.blocks) : 0;
      const info = getDocSummary();
      return { path: info.path, title: title || info.title, blocksAdded };
    }));

    actions.handle("append_blocks", wrap(async (args) => {
      const blocksAdded = appendBlocksToDoc(args.blocks || []);
      return { path: location.pathname, blocksAdded };
    }));

    actions.handle("add_edgeless_note", wrap(async (args) => {
      const text = String(args.text || "").trim();
      if (!text) throw Error("Note text is required");
      const mode = await ensureEdgelessMode();
      addEdgelessNoteToDoc(text);
      return { path: location.pathname, mode, text };
    }));

    actions.handle("open_in_new_window", wrap(async () => {
      if (!isDocPath(location.pathname)) throw Error("Open an AFFiNE document first");
      const { open } = await acdeImport("acde:open");
      await open("affine", { kind: "edit-doc", path: location.pathname }, { newWindow: true });
      return { opened: true, path: location.pathname };
    }));

    actions.handle("export_doc_markdown", wrap(async () => {
      const info = getDocSummary();
      return {
        title: info.title,
        path: info.path,
        markdown: info.markdown,
        stats: info.stats,
      };
    }));
  })();

  bootPromise = (async () => {
    const message = document.querySelector("[role=status]");
    try {
      let state;
      do {
        state = await (await fetch("/_dopame/ready")).json();
        if (message) message.textContent = state.status;
        if (state.failure) throw Error(state.status);
        if (!state.ready)
          await new Promise((resolve) => setTimeout(resolve, 500));
      } while (!state.ready);
      const path = location.pathname;
      const response = await fetch(path + location.search, {
        headers: { Accept: "text/html", "x-dopame-document": "upstream" },
      });
      if (!response.ok) throw Error("HTTP " + response.status);
      const source = new DOMParser().parseFromString(
        await response.text(),
        "text/html",
      );
      const admin =
        source.querySelector('meta[name="env:publicPath"]')?.content ===
        "/admin/";
      if (admin && !path.startsWith("/admin"))
        history.replaceState(null, "", "/admin/setup");
      const scripts = Array.from(source.querySelectorAll("script"));
      scripts.forEach((script) => script.remove());
      document.head.innerHTML = source.head.innerHTML;
      document.body.innerHTML = source.body.innerHTML;
      for (const script of scripts) {
        const node = document.createElement("script");
        for (const attribute of Array.from(script.attributes))
          node.setAttribute(attribute.name, attribute.value);
        if (script.src) {
          node.async = false;
          await new Promise((resolve, reject) => {
            node.onload = resolve;
            node.onerror = () =>
              reject(Error("Could not load " + script.getAttribute("src")));
            document.body.appendChild(node);
          });
        } else {
          node.textContent = script.textContent;
          document.body.appendChild(node);
        }
      }
      document.dispatchEvent(new Event("DOMContentLoaded"));
      installDopameToolkit();
      bootDone = true;
    } catch (error) {
      bootError = error;
      const msg = document.createElement("p");
      msg.setAttribute("role", "alert");
      msg.textContent = "AFFiNE could not open: " + error.message;
      document.body.appendChild(msg);
    }
  })();
  await bootPromise;
}
