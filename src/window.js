// Open the current AFFiNE document in a second Dopame window.
(async () => {
  const [{ open }, { window: appWindow }] = await Promise.all([
    import("acde:open"),
    import("acde:window"),
  ]);
  const isDoc = (path) =>
    /^\/workspace\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(path);
  appWindow.on("request", (request) => {
    if (
      request.kind !== "edit-doc" ||
      typeof request.path !== "string" ||
      !isDoc(request.path)
    )
      return;
    history.replaceState(null, "", request.path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "在新窗口打开";
  button.title = "在另一个 Dopame 窗口打开当前文档";
  button.style.cssText =
    "position:fixed;bottom:12px;right:68px;z-index:1000;padding:5px 10px;border:1px solid #bbb;border-radius:6px;background:white;color:#343434;cursor:pointer";
  button.onclick = async () => {
    if (isDoc(location.pathname))
      await open("affine", { kind: "edit-doc", path: location.pathname }, { newWindow: true });
  };
  // libacde cannot resolve the editor's percentage height through display:contents.
  let wrapper, viewport;
  const resize = () => {
    if (viewport && wrapper) {
      const height = Math.round(wrapper.getBoundingClientRect().height);
      if (height > 0 && viewport.style.height !== height + "px")
        viewport.style.setProperty("height", height + "px", "important");
    }
  };
  const sizes = new ResizeObserver(resize);
  const update = () => {
    const current = document.querySelector(".affine-edgeless-viewport");
    if (current !== viewport) {
      sizes.disconnect();
      viewport = current;
      wrapper = viewport?.closest(".editor-wrapper");
      if (wrapper) { sizes.observe(wrapper); resize(); }
    }
    button.hidden =
      !isDoc(location.pathname) || !document.querySelector("editor-host");
    if (!button.isConnected) document.body.appendChild(button);
  };
  if (!document.body)
    await new Promise((resolve) =>
      document.addEventListener("DOMContentLoaded", resolve, { once: true }),
    );
  update();
  const observer = new MutationObserver(update);
  observer.observe(document.body, { childList: true, subtree: true });
})().catch((error) => console.error("AFFiNE window integration:", error));
