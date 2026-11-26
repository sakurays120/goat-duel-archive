const messages = {
  cn: {
    dismiss: "关闭",
    keepPage:
      "对局中请保留此页面。断线可尝试自动恢复；刷新或关闭页面后，无法仅凭昵称恢复玩家席位。",
    observer:
      "服务器已将你设为观众，尚未恢复玩家席位。你可以观看当前对局；刷新后无法仅凭昵称继续操作原席位。",
  },
  en: {
    dismiss: "Close",
    keepPage:
      "Keep this page open during a match. A dropped connection can be recovered; after refreshing or closing the page, your nickname alone cannot restore your player seat.",
    observer:
      "The server has admitted you as a spectator, not restored your player seat. You can watch this match; after refreshing, your nickname alone cannot reclaim the original seat.",
  },
  ja: {
    dismiss: "閉じる",
    keepPage:
      "対戦中はこのページを開いたままにしてください。切断時は復元を試みますが、再読み込みやページを閉じた後は、名前だけではプレイヤー席を復元できません。",
    observer:
      "サーバーは観戦者として入室させました。プレイヤー席は復元されていません。観戦はできますが、再読み込み後は名前だけで元の席の操作を再開できません。",
  },
  ko: {
    dismiss: "닫기",
    keepPage:
      "대전 중에는 이 페이지를 열어 두세요. 연결이 끊기면 복구를 시도하지만 새로고침하거나 페이지를 닫은 뒤에는 이름만으로 플레이어 자리를 복구할 수 없습니다.",
    observer:
      "서버가 관전자 입장을 허용했으며 플레이어 자리는 복구되지 않았습니다. 대전은 볼 수 있지만 새로고침 후 이름만으로 원래 자리의 조작을 재개할 수 없습니다.",
  },
};
export const goatMessages = (language: string) =>
  messages[language as keyof typeof messages] ?? messages.en;
