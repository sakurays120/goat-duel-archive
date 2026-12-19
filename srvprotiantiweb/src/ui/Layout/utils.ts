import { proxy } from "valtio";

import { CookieKeys, getCookie, setCookie } from "@/api/cookies";
import { forbidden } from "@/api/forbiddens";
import { useConfig } from "@/config";
import { accountStore, type User } from "@/stores/accountStore";
import { deckStore } from "@/stores/deckStore";
import { initStore } from "@/stores/initStore";

const { releaseResource } = useConfig();
let sqliteLoading: Promise<void> | undefined;

/** 加载ygodb */
export const initSqlite = async () => {
  if (initStore.sqlite.progress === 1) return;
  if (sqliteLoading) return sqliteLoading;
  sqliteLoading = (async () => {
    const { sqlite } = initStore;
    const progressCallback = (progress: number) =>
      (sqlite.progress = progress * 0.9);
    sqlite.progress = 0.01;
    try {
      const { default: sqliteMiddleWare, sqliteCmd } = await import(
        "@/middleware/sqlite"
      );
      await sqliteMiddleWare({
        cmd: sqliteCmd.INIT,
        initInfo: { releaseDbUrl: releaseResource.cdb, progressCallback },
      });
      sqlite.progress = 1;
    } catch (error) {
      sqlite.progress = 0;
      throw error;
    } finally {
      sqliteLoading = undefined;
    }
  })();
  return sqliteLoading;
};

/** 加载卡组 */
export const initDeck = async () => {
  if (!initStore.decks) {
    await deckStore.initialize();
    initStore.decks = true;
  }
};

/** 加载禁限卡表 */
export const initForbidden = async () => {
  if (!initStore.forbidden) {
    await forbidden.init(releaseResource.lflist);
    initStore.forbidden = true;
  }
};

/** 加载I18N文案 */
export const initI18N = async () => {
  if (!initStore.i18n) {
    const { initStrings } = await import("@/api/strings");
    await initStrings();
    initStore.i18n = true;
  }
};

/** A failed background preload is rethrown by Layout into the route boundary. */
export const runtimeResourceState = proxy<{ error: unknown }>({ error: null });
let runtimeResourcesPromise: Promise<void> | undefined;

/**
 * Load the complete client resources (decks, SQLite card database, banlist and
 * strings). The GOAT home page paints without any of them; routes that need
 * them, or the idle warm-up after the app shell mounts, call this once.
 */
export function initGoatRuntimeResources(): Promise<void> {
  if (
    initStore.decks &&
    initStore.sqlite.progress === 1 &&
    initStore.forbidden &&
    initStore.i18n
  )
    return Promise.resolve();
  if (runtimeResourcesPromise) return runtimeResourcesPromise;
  runtimeResourceState.error = null;
  const pending = (async () => {
    const results = await Promise.allSettled([
      initDeck(),
      initSqlite(),
      initForbidden(),
      initI18N(),
    ]);
    const failed = results.find((result) => result.status === "rejected");
    if (failed?.status === "rejected") {
      runtimeResourceState.error = failed.reason;
      throw failed.reason;
    }
  })();
  runtimeResourcesPromise = pending;
  pending.catch(() => {
    if (runtimeResourcesPromise === pending)
      runtimeResourcesPromise = undefined;
  });
  return pending;
}

/** 加载超先行服配置 */
/** sso登录跳转回来 */
export const handleSSOLogin = async (search: string) => {
  /** 从SSO跳转回的URL之中，解析用户信息 */
  function getSSOUser(searchParams: URLSearchParams): User {
    return Object.fromEntries(searchParams) as unknown as User;
  }

  const sso = new URLSearchParams(search).get("sso");
  const user = sso ? getSSOUser(new URLSearchParams(atob(sso))) : undefined;
  if (user) {
    // Convert userID to [`Number`] here
    user.id = Number(user.id);
    accountStore.login(user);
    setCookie(CookieKeys.USER, JSON.stringify(user));
    // TODO: toast显示登录成功
  }
};

/** 从cookie获取登录态 */
export const getLoginStatus = async () => {
  const user = getCookie<User>(CookieKeys.USER);
  if (user) accountStore.login(user);
};
