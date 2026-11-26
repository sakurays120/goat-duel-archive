import { installGoatRuntimeConfig } from "./variant/goatRuntime";
import { isGoatEnvironment } from "./variant/ruleEnvironment";

async function start() {
  if (isGoatEnvironment) {
    document.title = "GOAT 网页决斗";
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(
        new URL(
          `${import.meta.env.BASE_URL}goat-config.json`,
          document.baseURI,
        ),
        { cache: "no-store", signal: controller.signal },
      );
      if (!response.ok)
        throw Error(`GOAT 配置加载失败（HTTP ${response.status}）。`);
      installGoatRuntimeConfig(await response.json());
    } finally {
      window.clearTimeout(timer);
    }
  }
  await import("./main");
}
void start().catch((error) => {
  const root = document.getElementById("root")!;
  root.setAttribute("role", "alert");
  root.style.cssText =
    "padding:24px;font:16px sans-serif;line-height:1.6;overflow-wrap:anywhere";
  const heading = document.createElement("h1");
  heading.textContent = "页面配置未能加载";
  const detail = document.createElement("p");
  detail.textContent =
    error instanceof Error ? error.message : "请检查站点配置后重试。";
  const retry = document.createElement("button");
  retry.textContent = "重试";
  retry.style.cssText = "min-height:44px;min-width:88px";
  retry.onclick = () => window.location.reload();
  root.replaceChildren(heading, detail, retry);
  root.dataset.configError = "true";
});
