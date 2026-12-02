// Load the upstream page after its private server has started, without closing the last window.
export async function launch() {
  const message = document.querySelector("[role=status]");
  try {
    let state;
    do {
      state = await (await fetch("/_dopame/ready")).json();
      message.textContent = state.status;
      if (state.failure) return;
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
  } catch (error) {
    const msg = document.createElement("p");
    msg.setAttribute("role", "alert");
    msg.textContent = "AFFiNE could not open: " + error.message;
    document.body.appendChild(msg);
  }
}
