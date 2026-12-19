import "./controlPanel.css";

import { SettingOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useNavigation,
  useRouteError,
} from "react-router-dom";
import { useSnapshot } from "valtio";

import { useAdaptiveViewportScale } from "@/hook";
import { hideStaticGoatLanding } from "@/infra/goatLanding";
import {
  freshPageUrl,
  repairPageAssets,
  ResourceLoadError,
} from "@/infra/resource";
import { replayCaptureStatus } from "@/replay/captureStatus";
import { initStore } from "@/stores/initStore";
import { RoomStage, roomStore } from "@/stores/roomStore";
import { settingStore } from "@/stores/settingStore";
import { RpsFeedback } from "@/ui/RpsFeedback";
import { basePath, environmentId, getLanguage } from "@/variant";
import { connectionStore } from "@/variant/connection";
import { goatMessages } from "@/variant/goatMessages";
import { siteMessages } from "@/variant/messages";
import { isGoatEnvironment } from "@/variant/ruleEnvironment";

import { setCssProperties } from "../Duel/PlayMat/css";
import { I18NSelector, useI18N } from "../I18N";
import { rankedSession } from "../Match/rankedSession";
import {
  openSettingPanel,
  type SettingProps,
} from "../Setting/openSettingPanel";
import styles from "./index.module.scss";
import {
  initDeck,
  initForbidden,
  initGoatRuntimeResources,
  initI18N,
  initSqlite,
  runtimeResourceState,
} from "./utils";

const LazySettingPanel = lazy(() =>
  import("../Setting").then((module) => ({ default: module.SettingPanel })),
);

const disconnectSrvpro = () => {
  void import("../Match/util")
    .then((module) => module.disconnectSrvpro())
    .catch(() => undefined);
};

const reconnectSrvpro = () => {
  void import("../Match/util")
    .then((module) => module.reconnectSrvpro())
    .catch(() => undefined);
};

export const loader = async () => {
  if (isGoatEnvironment) {
    // The home page only needs the local deck list. The card database, WASM,
    // banlist and core strings load after the app shell has painted.
    await initDeck();
    setCssProperties();
    return null;
  }
  const results = await Promise.allSettled([
    initDeck(),
    initSqlite(),
    initForbidden(),
    initI18N(),
  ]);
  const failed = results.find((result) => result.status === "rejected");
  if (failed?.status === "rejected") throw failed.reason;
  setCssProperties();
  return null;
};

export const ErrorBoundary = () => {
  const error = useRouteError();
  const text = siteMessages(getLanguage());
  useEffect(() => {
    hideStaticGoatLanding();
    disconnectSrvpro();
  }, []);
  const [retrying, setRetrying] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const retry = async () => {
    setRetrying(true);
    setRecoveryError("");
    try {
      if (
        error instanceof ResourceLoadError &&
        error.resource.startsWith("Page:")
      )
        await repairPageAssets(basePath);
      location.replace(freshPageUrl());
    } catch (failure) {
      setRecoveryError(
        failure instanceof Error ? failure.message : String(failure),
      );
      setRetrying(false);
    }
  };
  return (
    <div
      role="alert"
      data-testid="page-load-error"
      style={{ maxWidth: 600, margin: "10vh auto", padding: 24 }}
    >
      <h1>
        {error instanceof ResourceLoadError ? text.loadFailed : text.pageFailed}
      </h1>
      <p>{error instanceof Error ? error.message : String(error)}</p>
      <p>{text.recoveryHint}</p>
      {recoveryError && <p role="status">{recoveryError}</p>}
      <Button
        data-testid="retry-page-load"
        type="primary"
        loading={retrying}
        onClick={retry}
      >
        {text.retry}
      </Button>
      <Button
        style={{ marginLeft: 12 }}
        onClick={() => location.replace(freshPageUrl(true))}
      >
        {text.back}
      </Button>
    </div>
  );
};

export const Component = () => {
  const { controlPanelSide } = useSnapshot(settingStore);
  const [settingsRequest, setSettingsRequest] = useState<{
    key: number;
    props: SettingProps;
  } | null>(null);
  useLayoutEffect(() => {
    hideStaticGoatLanding();
    document.documentElement.dataset.controlSide = controlPanelSide;
  }, [controlPanelSide]);
  const { t } = useTranslation("ClientUI");
  const { pathname, search } = useLocation();
  const navigation = useNavigation();
  const capture = useSnapshot(replayCaptureStatus);
  // HUD and portal overlays always retain their physical touch target sizes.
  // Only the duel board scales inside its own available area.
  useAdaptiveViewportScale({
    designWidth: 390,
    designHeight: 620,
    minScale: 1,
  });
  // The replay library and player share /replays; only the player (?id=)
  // uses the full-screen duel layout.
  const replayPlaying =
    pathname === "/replays" && new URLSearchParams(search).has("id");
  const hideHeader =
    ["/waitroom", "/duel", "/side"].includes(pathname) || replayPlaying;
  const connection = useSnapshot(connectionStore);
  const runtimeResources = useSnapshot(runtimeResourceState);
  const initState = useSnapshot(initStore);
  const { language } = useI18N();
  const text = siteMessages(language);
  const navigate = useNavigate();
  useEffect(() => {
    const onOpen = (event: Event) =>
      setSettingsRequest({
        key: Date.now(),
        props: (event as CustomEvent<SettingProps>).detail ?? {},
      });
    window.addEventListener("neos:open-settings", onOpen);
    return () => window.removeEventListener("neos:open-settings", onOpen);
  }, []);
  useEffect(() => {
    if (connection.resumeRoute) {
      const route = connection.resumeRoute;
      connectionStore.resumeRoute = undefined;
      navigate(route, { replace: true });
    }
  }, [connection.resumeRoute, navigate]);
  useEffect(() => {
    if (!isGoatEnvironment) return;
    if (window.__goatOpenSettings) {
      window.__goatOpenSettings = false;
      const timer = window.setTimeout(() => openSettingPanel({}), 50);
      return () => window.clearTimeout(timer);
    }
  }, []);
  useEffect(() => {
    if (!isGoatEnvironment || pathname !== "/") return;
    // Warm the heavy resources only after the real home page has mounted and
    // the browser has had a chance to paint it. Navigating to a route that
    // needs them triggers the same idempotent loader immediately.
    const timer = window.setTimeout(() => {
      void initGoatRuntimeResources().catch(() => undefined);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (runtimeResources.error) throw runtimeResources.error;

  return (
    <>
      {settingsRequest && (
        <Suspense fallback={null}>
          <LazySettingPanel
            key={settingsRequest.key}
            initialProps={settingsRequest.props}
          />
        </Suspense>
      )}
      <RpsFeedback />
      {navigation.state === "loading" &&
        navigation.location?.pathname === "/match" &&
        capture.state === "receiving" &&
        createPortal(
          <div className={styles.replayTail} role="status">
            <span>{t("ReplayTail", { count: capture.saved })}</span>
            <Button onClick={disconnectSrvpro}>{t("ReturnNow")}</Button>
          </div>,
          document.body,
        )}
      {!hideHeader && (
        <nav className={styles.navbar} aria-label={t("Navigation")}>
          <NavLink to="/" className={styles["logo-container"]}>
            <strong
              style={{ color: "white", fontSize: 16, whiteSpace: "nowrap" }}
            >
              {isGoatEnvironment ? "GOAT YGOPRO" : "706 YGOPRO"}
            </strong>
          </NavLink>
          <NavLink to="/match" className={styles.link}>
            {text.connect}
          </NavLink>
          <NavLink to="/build" className={styles.link}>
            {text.decks}
          </NavLink>
          {!isGoatEnvironment && (
            <NavLink to="/replays" className={styles.link}>
              {text.replays}
            </NavLink>
          )}
          <span style={{ flexGrow: 1 }} />
          <I18NSelector />
          <Button
            data-testid="open-settings"
            aria-label={text.settings}
            icon={<SettingOutlined />}
            size="small"
            onClick={() => openSettingPanel({})}
          >
            <span className={styles.settingsLabel}>{text.settings}</span>
          </Button>
        </nav>
      )}
      {hideHeader &&
        pathname !== "/duel" &&
        pathname !== "/waitroom" &&
        !replayPlaying && (
          <div className={styles.localeFloating}>
            <I18NSelector />
          </div>
        )}
      <main
        className={styles.main}
        data-environment={environmentId}
        data-ready={initState.sqlite.progress === 1}
      >
        {(connection.state === "disconnected" ||
          connection.state === "recovering") &&
          pathname !== "/match" &&
          createPortal(
            <div
              role="alert"
              data-testid="connection-alert"
              className={styles.connectionAlert}
              style={
                connection.state === "recovering"
                  ? {
                      inset: 0,
                      transform: "none",
                      width: "100%",
                      borderRadius: 0,
                      justifyContent: "center",
                      background: "#101827ee",
                      flexDirection: "column",
                    }
                  : undefined
              }
            >
              <span>{connection.detail}</span>
              {connection.state === "disconnected" &&
                !(
                  isGoatEnvironment &&
                  rankedSession.active &&
                  roomStore.stage === RoomStage.WAITING
                ) && (
                  <Button
                    data-testid="resume-connection"
                    onClick={reconnectSrvpro}
                  >
                    {text.retry}
                  </Button>
                )}
              <NavLink to="/match">{text.back}</NavLink>
            </div>,
            document.body,
          )}
        {isGoatEnvironment &&
          connection.unexpectedObserver &&
          pathname === "/duel" &&
          createPortal(
            <div
              role="status"
              data-testid="goat-observer-notice"
              style={{
                position: "fixed",
                top: 12,
                left: "50%",
                transform: "translateX(-50%)",
                width: "min(560px, calc(100vw - 24px))",
                zIndex: 1800,
                padding: 12,
                background: "#17212b",
                border: "1px solid #8ba8c8",
                borderRadius: 8,
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <span>{goatMessages(language).observer}</span>
              <Button
                onClick={() => {
                  connectionStore.unexpectedObserver = false;
                }}
                style={{ minHeight: 44 }}
              >
                {goatMessages(language).dismiss}
              </Button>
            </div>,
            document.body,
          )}
        <Outlet key={`${pathname}:${connection.epoch}`} />
      </main>
    </>
  );
};
