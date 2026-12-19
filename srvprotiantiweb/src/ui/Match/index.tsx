import { CloseOutlined, CopyOutlined } from "@ant-design/icons";
import { App, Button, Input } from "antd";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useSnapshot } from "valtio";

import { ygopro } from "@/api";
import { AudioActionType, changeScene } from "@/infra/audio";
import { replayCaptureStatus } from "@/replay/capture";
import { localizeReplayText } from "@/replay/localizedText";
import { resetUniverse, RoomStage, roomStore } from "@/stores";
import { useI18N } from "@/ui/I18N";
import { Background } from "@/ui/Shared";
import { MobileHomeLink } from "@/ui/Shared/MobileHomeLink";
import {
  duelWebSocketUrl,
  type Language,
  validateDuelWebSocketUrl,
} from "@/variant";
import { connectionStore } from "@/variant/connection";
import { goatMessages } from "@/variant/goatMessages";
import { readJoinForm, saveJoinForm } from "@/variant/joinForm";
import { communityLinks, roomRulesUrl } from "@/variant/links";
import { siteMessages } from "@/variant/messages";
import { mobileMessages } from "@/variant/mobileMessages";
import { previewMessages } from "@/variant/previewMessages";
import {
  isRoomCommand,
  readRoomLink,
  type RoomLink,
  websiteObserverNickname,
} from "@/variant/roomLink";
import {
  goatRankedRoom,
  isGoatEnvironment,
  isValidGoatRankedIdentity,
  isValidGoatRoom,
} from "@/variant/ruleEnvironment";
import { webEntryMessages } from "@/variant/webEntryMessages";
import { localizedWebsiteUrl } from "@/variant/websiteLink";

import { initGoatRuntimeResources } from "../Layout/utils";
import styles from "./index.module.scss";
import { connectSrvpro, disconnectSrvpro, finishSrvproReplays } from "./util";

export const loader = async () => {
  await finishSrvproReplays();
  resetUniverse();
  changeScene(AudioActionType.BGM_MENU);
  return null;
};

export const Component = () => {
  const { search } = useLocation();
  useEffect(() => {
    if (isGoatEnvironment)
      void initGoatRuntimeResources().catch(() => undefined);
  }, []);
  return (
    <>
      <ReplayReceipt />
      <JoinRoomForm
        key={search}
        link={readRoomLink(new URLSearchParams(search))}
      />
    </>
  );
};

function ReplayReceipt() {
  const { t } = useTranslation("ClientUI");
  const { language } = useI18N();
  const status = useSnapshot(replayCaptureStatus),
    navigate = useNavigate();
  const [dismissed, setDismissed] = useState("");
  const receipt = `${status.state}:${status.notice}:${status.saved}:${status.detail}`;
  useEffect(() => {
    if (status.state === "idle" || status.state === "receiving") return;
    const timer = setTimeout(() => setDismissed(receipt), 7000);
    return () => clearTimeout(timer);
  }, [receipt, status.state]);
  if (status.state === "idle" || dismissed === receipt) return null;
  return (
    <div
      style={{
        position: "fixed",
        bottom: 12,
        left: 12,
        right: 12,
        zIndex: 20,
        background: "#17212b",
        color: "#fff",
        padding: "8px 12px",
        borderRadius: 8,
        display: "flex",
        gap: 12,
        alignItems: "center",
        justifyContent: "space-between",
      }}
      role="status"
      data-testid="replay-receipt"
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        {t(`Replay${status.notice}`, {
          count: status.saved,
          detail: localizeReplayText(status.detail, language as Language),
        })}
      </span>
      <Button style={{ flexShrink: 0 }} onClick={() => navigate("/replays")}>
        {siteMessages(language).replays}
      </Button>
      <Button
        data-testid="replay-receipt-close"
        style={{ flexShrink: 0 }}
        type="text"
        icon={<CloseOutlined />}
        aria-label={mobileMessages(language).close}
        onClick={() => setDismissed(receipt)}
      />
    </div>
  );
}

export const JoinRoomForm = ({
  link,
  autoConnect = false,
  claimAutojoin,
}: {
  link?: RoomLink;
  autoConnect?: boolean;
  claimAutojoin?: () => boolean;
}) => {
  const spectate = !!link?.spectate;
  const autoStarted = useRef(false);
  const [invalidLink, setInvalidLink] = useState(!!link?.invalid);
  const [nickname, setNickname] = useState(
    () =>
      link?.nickname ??
      (spectate ? websiteObserverNickname : readJoinForm().nickname),
  );
  const [roomName, setRoomName] = useState(
    () => link?.room ?? (spectate ? "" : readJoinForm().roomName),
  );
  const [connecting, setConnecting] = useState(false);
  const rankedAttempt = useRef<AbortController>();
  const { joined, errorMsg, selfType, stage } = useSnapshot(roomStore);
  const connection = useSnapshot(connectionStore);
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { language } = useI18N();
  const text = siteMessages(language);
  const goatText = goatMessages(language);
  const ranked = isGoatEnvironment && !spectate && roomName === goatRankedRoom;
  const endpointError = validateDuelWebSocketUrl(language);
  const roomListUrl = localizedWebsiteUrl(
    communityLinks.website,
    language,
    "rooms.html",
  );

  async function copyPublicValue(value: string) {
    // Sharing the public identity must never include account or room passwords.
    const publicValue = value.split("$")[0];
    if (!publicValue.trim()) return;
    try {
      await navigator.clipboard.writeText(publicValue);
      message.success({ content: text.copied, key: "join-form-copy" });
    } catch {
      message.error({ content: text.copyFailed, key: "join-form-copy" });
    }
  }

  useEffect(() => {
    if (
      joined &&
      (!spectate || selfType === ygopro.StocTypeChange.SelfType.OBSERVER)
    )
      navigate(stage === RoomStage.DUEL_START ? "/duel" : "/waitroom", {
        replace: !!link,
      });
  }, [joined, selfType, stage, spectate, link, navigate]);

  useEffect(() => {
    if (
      !spectate ||
      !connecting ||
      !joined ||
      selfType === ygopro.StocTypeChange.SelfType.OBSERVER
    )
      return;
    const timer = window.setTimeout(() => {
      disconnectSrvpro();
      resetUniverse();
      setConnecting(false);
      message.error(text.spectatorNotAccepted);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [
    spectate,
    connecting,
    joined,
    selfType,
    message,
    text.spectatorNotAccepted,
  ]);

  useEffect(() => {
    if (errorMsg) {
      message.error(errorMsg);
      if (rankedAttempt.current && !roomStore.joined) {
        rankedAttempt.current.abort();
        rankedAttempt.current = undefined;
        disconnectSrvpro();
      }
      setConnecting(false);
      roomStore.errorMsg = undefined;
    }
  }, [errorMsg, message]);

  useEffect(() => {
    if (connection.state === "disconnected") setConnecting(false);
  }, [connection.state]);

  const cancelRankedJoin = useCallback(() => {
    rankedAttempt.current?.abort();
    rankedAttempt.current = undefined;
    disconnectSrvpro();
    setConnecting(false);
  }, []);

  useEffect(
    () => () => {
      if (!rankedAttempt.current || roomStore.joined) return;
      rankedAttempt.current.abort();
      disconnectSrvpro();
    },
    [],
  );

  useEffect(() => {
    if (!ranked || !connecting || joined || connection.state !== "connected")
      return;
    const timeout = window.setTimeout(() => {
      if (roomStore.joined) return;
      cancelRankedJoin();
      message.error(goatText.rankedJoinTimeout);
    }, 15000);
    return () => window.clearTimeout(timeout);
  }, [
    ranked,
    connecting,
    joined,
    connection.state,
    cancelRankedJoin,
    message,
    goatText,
  ]);

  const connect = useCallback(async () => {
    if (connecting) return;
    if (invalidLink) return message.error(text.invalidRoomLink);
    if (endpointError) return message.error(endpointError);
    if (ranked && !isValidGoatRankedIdentity(nickname))
      return message.error(goatText.rankedIdentity);
    const nicknameParts = nickname.split("$");
    if (
      !nickname.trim() ||
      nickname.length > 19 ||
      /[\0\r\n\\]/.test(nickname) ||
      nicknameParts.length > 2 ||
      nicknameParts.some((part) => !part)
    ) {
      return message.error(text.invalidNick);
    }
    if (
      !roomName.trim() ||
      roomName.length > 19 ||
      /[\0\r\n]/.test(roomName) ||
      (isGoatEnvironment && !isValidGoatRoom(roomName))
    ) {
      return message.error(text.invalidRoom);
    }
    if (spectate && isRoomCommand(roomName))
      return message.error(text.spectatorRoomCommand);
    if (!spectate) {
      saveJoinForm({ nickname, roomName });
    } else if (nickname.includes("$")) {
      saveJoinForm({ nickname, roomName: "" });
    }
    setConnecting(true);
    const attempt = ranked ? new AbortController() : undefined;
    rankedAttempt.current = attempt;
    try {
      await connectSrvpro(
        {
          ip: duelWebSocketUrl,
          player: nickname,
          passWd: roomName,
          spectate,
        },
        attempt?.signal,
      );
    } catch (error) {
      if (attempt?.signal.aborted) return;
      setConnecting(false);
      message.error(error instanceof Error ? error.message : String(error));
    }
  }, [
    connecting,
    invalidLink,
    endpointError,
    nickname,
    roomName,
    spectate,
    ranked,
    message,
    text,
    goatText,
  ]);

  useEffect(() => {
    if ((!spectate && !autoConnect) || !link?.autojoin || autoStarted.current)
      return;
    autoStarted.current = true;
    if (claimAutojoin && !claimAutojoin()) return;
    void connect();
  }, [spectate, autoConnect, link?.autojoin, claimAutojoin, connect]);

  return (
    <>
      <Background />
      <div
        className={styles.container}
        style={{
          maxWidth: 480,
          width: "calc(100% - 32px)",
          height: "auto",
          padding: isGoatEnvironment ? 18 : 24,
          display: "grid",
          gap: 18,
          background: "var(--paper, #1b2130e8)",
          borderRadius: 12,
        }}
      >
        <div className={styles.pageHeading}>
          <h1>{spectate ? text.spectate : text.connect}</h1>
          <MobileHomeLink />
        </div>
        {spectate && connecting && (
          <p role="status">{text.spectatorLinkHint}</p>
        )}
        {spectate && !link?.autojoin && <p>{text.spectatorManualHint}</p>}
        <div className={styles.fieldHeading}>
          <label htmlFor="player-nickname">{text.nickname}</label>
          <Button
            className={styles.copyButton}
            size="small"
            icon={<CopyOutlined />}
            aria-label={text.copyNickname}
            title={text.copyNickname}
            data-testid="copy-nickname"
            disabled={!nickname.split("$")[0].trim()}
            onClick={() => void copyPublicValue(nickname)}
          >
            {text.copy}
          </Button>
        </div>
        <Input
          id="player-nickname"
          value={nickname}
          disabled={ranked && connecting}
          aria-describedby={ranked ? "ranked-identity-hint" : undefined}
          autoCapitalize={ranked ? "none" : undefined}
          spellCheck={ranked ? false : undefined}
          maxLength={19}
          onChange={(event) => {
            setNickname(event.target.value);
            setInvalidLink(false);
            if (!spectate) saveJoinForm({ nickname: event.target.value });
          }}
          autoComplete="off"
        />
        {!spectate && (
          <small id={ranked ? "ranked-identity-hint" : undefined}>
            {ranked ? goatText.rankedIdentity : text.nicknameHint}
          </small>
        )}
        {isGoatEnvironment && !spectate && (
          <p data-testid="goat-refresh-hint">
            {goatMessages(language).keepPage}
          </p>
        )}
        <div className={styles.fieldHeading}>
          <label htmlFor="room-name">{text.room}</label>
          <Button
            className={styles.copyButton}
            size="small"
            icon={<CopyOutlined />}
            aria-label={text.copyRoom}
            title={text.copyRoom}
            data-testid="copy-room-name"
            disabled={!roomName.split("$")[0].trim()}
            onClick={() => void copyPublicValue(roomName)}
          >
            {text.copy}
          </Button>
        </div>
        <Input
          id="room-name"
          aria-describedby="room-hint"
          value={roomName}
          disabled={ranked && connecting}
          maxLength={19}
          onChange={(event) => {
            setRoomName(event.target.value);
            setInvalidLink(false);
            if (!spectate) saveJoinForm({ roomName: event.target.value });
          }}
          onPressEnter={connect}
        />
        <p id="room-hint">
          {spectate ? (
            text.spectatorRoomCommand
          ) : (
            <>
              {/* The first "TT" in the hint fills the room name: players
                  otherwise type M#TT or paste a waiting room's name and
                  open a room instead of joining the ladder queue. */}
              {(() => {
                const ladderRoom = isGoatEnvironment ? goatRankedRoom : "TT";
                const at = text.roomHintBefore.indexOf(ladderRoom);
                if (at < 0) return text.roomHintBefore;
                return (
                  <>
                    {text.roomHintBefore.slice(0, at)}
                    <button
                      type="button"
                      className={styles.fillLadderRoom}
                      data-testid="room-fill-tt"
                      aria-label={
                        isGoatEnvironment
                          ? goatText.joinRanked
                          : text.fillLadderRoom
                      }
                      title={
                        isGoatEnvironment
                          ? goatText.joinRanked
                          : text.fillLadderRoom
                      }
                      disabled={ranked && connecting}
                      onClick={() => {
                        setRoomName(ladderRoom);
                        setInvalidLink(false);
                        saveJoinForm({ roomName: ladderRoom });
                        document
                          .getElementById(
                            isGoatEnvironment ? "player-nickname" : "room-name",
                          )
                          ?.focus();
                      }}
                    >
                      {ladderRoom}
                    </button>
                    {text.roomHintBefore.slice(at + ladderRoom.length)}
                  </>
                );
              })()}
              {!isGoatEnvironment && (
                <a
                  className={styles.roomRulesLink}
                  href={roomRulesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {text.roomRules}
                </a>
              )}
              {text.roomHintAfter}
            </>
          )}
        </p>
        {invalidLink && <p role="alert">{text.invalidRoomLink}</p>}
        <p data-testid="join-cache-help">
          {spectate
            ? nickname.includes("$")
              ? webEntryMessages(language).spectatorCache
              : previewMessages(language).spectatorRestore
            : previewMessages(language).joinPersistence}
        </p>
        {endpointError && <p role="alert">{endpointError}</p>}
        {connection.state === "disconnected" && (
          <p role="alert">{connection.detail}</p>
        )}
        {!isGoatEnvironment && (
          <div className={styles.roomDirectory}>
            <a
              className={styles.roomRulesLink}
              data-testid="room-list"
              href={roomListUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{text.roomList}:</span>
              <span>{roomListUrl}</span>
            </a>
            <p>{text.roomListHint}</p>
          </div>
        )}
        <Button
          data-testid="connect-submit"
          type="primary"
          size="large"
          loading={connecting}
          disabled={!!endpointError}
          onClick={connect}
        >
          {spectate ? text.spectate : ranked ? goatText.joinRanked : text.join}
        </Button>
        {ranked && connecting && (
          <>
            <p role="status">{goatText.joiningRanked}</p>
            <Button onClick={cancelRankedJoin}>
              {goatText.cancelRankedJoin}
            </Button>
          </>
        )}
        {link && (
          <Button onClick={() => navigate("/match")}>{text.back}</Button>
        )}
        <Button onClick={() => navigate("/build")}>{text.edit}</Button>
      </div>
    </>
  );
};
