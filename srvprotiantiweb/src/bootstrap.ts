import { hideStaticGoatLanding } from "./infra/goatLanding";
import { installGoatRuntimeConfig } from "./variant/goatRuntime";
import { isGoatEnvironment } from "./variant/ruleEnvironment";

let appPromise: Promise<void> | undefined;

async function loadGoatConfig() {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(
      new URL(`${import.meta.env.BASE_URL}goat-config.json`, document.baseURI),
      { cache: "no-store", signal: controller.signal },
    );
    if (!response.ok)
      throw Error(`GOAT 配置加载失败（HTTP ${response.status}）。`);
    installGoatRuntimeConfig(await response.json());
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Load the runtime config and the full application once. The GOAT home page is
 * already painted as static HTML; callers may trigger this earlier by clicking
 * a button while the background warm-up is still in flight.
 */
function startApp(): Promise<void> {
  if (!appPromise) {
    appPromise = (async () => {
      if (isGoatEnvironment) await loadGoatConfig();
      await import("./main");
    })().catch((error) => {
      appPromise = undefined;
      throw error;
    });
  }
  return appPromise;
}

function showError(error: unknown) {
  hideStaticGoatLanding();
  const root = document.getElementById("root")!;
  root.setAttribute("role", "alert");
  root.style.cssText =
    "padding:24px;font:16px sans-serif;line-height:1.6;overflow-wrap:anywhere";
  const heading = document.createElement("h1");
  heading.textContent = "页面配置未能加载";
  const detail = document.createElement("p");
  detail.textContent = error instanceof Error ? error.message : String(error);
  const retry = document.createElement("button");
  retry.textContent = "重试";
  retry.style.cssText = "min-height:44px;min-width:88px";
  retry.onclick = () => window.location.reload();
  root.replaceChildren(heading, detail, retry);
  root.dataset.configError = "true";
}

if (isGoatEnvironment) {
  document.title = "GOAT 网页决斗";
  window.__goatStart = (route?: string) => {
    if (route) {
      const target = `#/${route.replace(/^\/+/, "")}`;
      if (location.hash !== target) location.hash = target;
    }
    void startApp().catch(showError);
  };
  // Clicks made before this module was evaluated are queued by the shell.
  for (const route of window.__goatRequests?.splice(0) ?? [])
    window.__goatStart(route);

  // Let the browser paint the inline shell first; the large app bundle is a
  // background warm-up, never a render-blocking dependency of the home page.
  let started = false;
  const warm = () => {
    if (started) return;
    started = true;
    void startApp().catch(showError);
  };
  if (typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(() => window.setTimeout(warm, 0));
    // Background tabs do not run animation frames; still warm them eventually.
    window.setTimeout(warm, 800);
  } else window.setTimeout(warm, 0);
} else {
  void startApp().catch(showError);
}
