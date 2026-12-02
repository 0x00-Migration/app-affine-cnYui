// acdev 0.1.3 cannot transfer a MessagePort into a Worker. The pinned upstream
// consumer can bind the same port in the page, keeping IDB, Yjs and cloud sync.
export function installStorageWorker() {
  const NativeWorker = globalThis.Worker;
  let loading;
  class StorageWorker extends EventTarget {
    constructor(url) {
      super();
      this.peer = new EventTarget();
      this.peer.postMessage = (data) =>
        queueMicrotask(() =>
          this.dispatchEvent(new MessageEvent("message", { data })),
        );
      loading ??= new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = url.replace(".worker.js", ".worker.dopame.js");
        script.onload = resolve;
        script.onerror = () =>
          reject(Error("Could not load the AFFiNE storage worker"));
        document.head.appendChild(script);
      });
      this.ready = loading.then(() =>
        globalThis.__affineConnectStorage(this.peer),
      );
    }
    postMessage(data) {
      this.ready.then(() => {
        if (this.peer)
          this.peer.dispatchEvent(new MessageEvent("message", { data }));
      });
    }
    terminate() {
      this.peer = null;
    }
  }
  globalThis.Worker = class extends NativeWorker {
    constructor(url, options) {
      const path = new URL(url, location.href);
      if (
        path.origin === location.origin &&
        path.pathname === "/js/nbstore-0.27.4.worker.js"
      )
        return new StorageWorker(path.href);
      super(url, options);
    }
  };
}
