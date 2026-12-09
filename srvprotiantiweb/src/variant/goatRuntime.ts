import pin from "./goat-resources.json";

export interface GoatRuntimeConfig {
  schemaVersion: 1;
  revision: string;
  selectedInstanceId: string;
  environment: {
    id: "goat";
    name: string;
    resourceRevision: string;
    cardPoolSha256: string;
    databaseSha256: string;
    lflistSha256: string;
    images: { cn: string; en: string };
  };
  instances: {
    id: string;
    name: string;
    environmentId: "goat";
    protocol: "ygopro";
    protocolVersion: number;
    webSocketUrl: string;
    resourceVersionUrl: string;
    serverLockSha256: string;
    maintenance: boolean;
    features: {
      match: true;
      spectating: boolean;
      replays: false;
      ladder: false;
      practice: false;
    };
  }[];
}
declare global {
  interface Window {
    __GOAT_RUNTIME_CONFIG__?: GoatRuntimeConfig;
  }
}
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("GOAT 配置对象无效。");
  return value as Record<string, unknown>;
};
const label = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim() || value.length > 120)
    throw Error("GOAT 配置标识或名称无效。");
  return value;
};
function address(value: unknown, kind: "wss" | "http", images = false): string {
  if (typeof value !== "string" || /[\s\\]/u.test(value))
    throw Error("GOAT 配置地址无效。");
  const url = new URL(value);
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (kind === "wss"
      ? url.protocol !== "wss:"
      : !(url.protocol === "https:" || (loopback && url.protocol === "http:")))
  )
    throw Error("GOAT 配置须使用安全的公开地址；仅本地测试允许 HTTP。");
  return images ? value.replace(/\/$/, "") : value;
}
/** Validate before loading the app or opening any connection. */
export function validateGoatRuntimeConfig(input: unknown): GoatRuntimeConfig {
  const value = object(input),
    environment = object(value.environment),
    images = object(environment.images);
  if (
    value.schemaVersion !== 1 ||
    environment.id !== "goat" ||
    environment.resourceRevision !== pin.revision ||
    environment.cardPoolSha256 !== pin.cardPool.cardIdsSha256 ||
    environment.databaseSha256 !== pin.files["zh-CN/cards.cdb"].sha256 ||
    environment.lflistSha256 !== pin.files["lflist.conf"].sha256
  )
    throw Error("GOAT 配置结构或规则资源版本不匹配，请恢复上一份可用配置。");
  if (
    !Array.isArray(value.instances) ||
    !value.instances.length ||
    value.instances.length > 20
  )
    throw Error("GOAT 配置缺少有效实例。");
  const ids = new Set<string>();
  const instances = value.instances.map((raw) => {
    const item = object(raw),
      features = object(item.features),
      id = label(item.id);
    const serverLockSha256 =
      item.serverLockSha256 === undefined
        ? pin.serverLockSha256
        : item.serverLockSha256;
    if (
      typeof serverLockSha256 !== "string" ||
      !/^[0-9a-f]{64}$/.test(serverLockSha256)
    )
      throw Error("GOAT 服务器资源锁摘要无效。");
    if (
      ids.has(id) ||
      item.environmentId !== "goat" ||
      item.protocol !== "ygopro" ||
      item.protocolVersion !== pin.protocolVersion ||
      typeof item.maintenance !== "boolean" ||
      features.match !== true ||
      typeof features.spectating !== "boolean" ||
      features.replays !== false ||
      features.ladder !== false ||
      features.practice !== false
    )
      throw Error("GOAT 实例、协议或功能配置不受当前构建支持。");
    ids.add(id);
    return {
      id,
      name: label(item.name),
      environmentId: "goat" as const,
      protocol: "ygopro" as const,
      protocolVersion: pin.protocolVersion,
      webSocketUrl: address(item.webSocketUrl, "wss"),
      resourceVersionUrl: address(item.resourceVersionUrl, "http"),
      serverLockSha256,
      maintenance: item.maintenance,
      features: {
        match: true as const,
        spectating: features.spectating,
        replays: false as const,
        ladder: false as const,
        practice: false as const,
      },
    };
  });
  const selectedInstanceId = label(value.selectedInstanceId);
  if (!ids.has(selectedInstanceId)) throw Error("GOAT 默认实例不存在。");
  return {
    schemaVersion: 1,
    revision: label(value.revision),
    selectedInstanceId,
    environment: {
      id: "goat",
      name: label(environment.name),
      resourceRevision: pin.revision,
      cardPoolSha256: pin.cardPool.cardIdsSha256,
      databaseSha256: pin.files["zh-CN/cards.cdb"].sha256,
      lflistSha256: pin.files["lflist.conf"].sha256,
      images: {
        cn: address(images.cn, "http", true),
        en: address(images.en, "http", true),
      },
    },
    instances,
  };
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
export function installGoatRuntimeConfig(input: unknown) {
  if (window.__GOAT_RUNTIME_CONFIG__)
    throw Error("GOAT 配置在本页会话中不可替换，请重新打开页面。");
  Object.defineProperty(window, "__GOAT_RUNTIME_CONFIG__", {
    value: freeze(validateGoatRuntimeConfig(input)),
    writable: false,
    configurable: false,
  });
}
export function goatRuntime() {
  const config = window.__GOAT_RUNTIME_CONFIG__;
  if (!config) throw Error("GOAT 运行配置尚未加载。");
  return config;
}
export function goatInstance() {
  const config = goatRuntime();
  return config.instances.find(
    (item) => item.id === config.selectedInstanceId,
  )!;
}
