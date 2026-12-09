const messages = {
  cn: {
    joinRanked: "加入 GOAT 排位",
    rankedIdentity:
      "请输入昵称$PIN。PIN 为 4–6 位字母或数字，完整输入最多 19 个字符。",
    joiningRanked: "正在加入排位…",
    cancelRankedJoin: "取消加入",
    rankedJoinTimeout: "服务器未确认入队，请重试。",
    rankedTitle: "GOAT 排位",
    waitingOpponent: "正在等待对手。你可以先选卡组并准备。",
    opponentFound: "对手已加入，请确认卡组并准备。",
    waitingOpponentReady: "已准备，等待对手准备。",
    leaveRanked: "退出排位",
    dismiss: "关闭",
    keepPage:
      "对局中请保留此页面。断线可尝试自动恢复；刷新或关闭页面后，无法仅凭昵称恢复玩家席位。",
    observer:
      "服务器已将你设为观众，尚未恢复玩家席位。你可以观看当前对局；刷新后无法仅凭昵称继续操作原席位。",
  },
  en: {
    joinRanked: "Join GOAT ranked",
    rankedIdentity:
      "Enter nickname$PIN. Use 4–6 letters or digits for the PIN and at most 19 characters total.",
    joiningRanked: "Joining ranked…",
    cancelRankedJoin: "Cancel join",
    rankedJoinTimeout: "The server did not confirm entry. Please try again.",
    rankedTitle: "GOAT ranked",
    waitingOpponent:
      "Waiting for an opponent. You can choose a deck and ready up now.",
    opponentFound: "Opponent found. Check your deck and ready up.",
    waitingOpponentReady: "Ready. Waiting for your opponent to ready up.",
    leaveRanked: "Leave ranked",
    dismiss: "Close",
    keepPage:
      "Keep this page open during a match. A dropped connection can be recovered; after refreshing or closing the page, your nickname alone cannot restore your player seat.",
    observer:
      "The server has admitted you as a spectator, not restored your player seat. You can watch this match; after refreshing, your nickname alone cannot reclaim the original seat.",
  },
  ja: {
    joinRanked: "GOAT ランク戦に参加",
    rankedIdentity:
      "名前$PIN を入力してください。PIN は半角英数字 4～6 桁、全体は 19 文字以内です。",
    joiningRanked: "ランク戦に参加中…",
    cancelRankedJoin: "参加をキャンセル",
    rankedJoinTimeout:
      "サーバーから参加確認が届きませんでした。もう一度お試しください。",
    rankedTitle: "GOAT ランク戦",
    waitingOpponent: "対戦相手を待っています。先にデッキを選んで準備できます。",
    opponentFound:
      "対戦相手が見つかりました。デッキを確認して準備してください。",
    waitingOpponentReady: "準備完了。対戦相手の準備を待っています。",
    leaveRanked: "ランク戦から退出",
    dismiss: "閉じる",
    keepPage:
      "対戦中はこのページを開いたままにしてください。切断時は復元を試みますが、再読み込みやページを閉じた後は、名前だけではプレイヤー席を復元できません。",
    observer:
      "サーバーは観戦者として入室させました。プレイヤー席は復元されていません。観戦はできますが、再読み込み後は名前だけで元の席の操作を再開できません。",
  },
  ko: {
    joinRanked: "GOAT 랭크전 참가",
    rankedIdentity:
      "닉네임$PIN을 입력하세요. PIN은 영문 또는 숫자 4~6자이며 전체 입력은 19자 이내입니다.",
    joiningRanked: "랭크전 참가 중…",
    cancelRankedJoin: "참가 취소",
    rankedJoinTimeout: "서버가 참가를 확인하지 않았습니다. 다시 시도하세요.",
    rankedTitle: "GOAT 랭크전",
    waitingOpponent:
      "상대를 기다리는 중입니다. 덱을 선택하고 미리 준비할 수 있습니다.",
    opponentFound: "상대가 참가했습니다. 덱을 확인하고 준비하세요.",
    waitingOpponentReady: "준비 완료. 상대가 준비하기를 기다리는 중입니다.",
    leaveRanked: "랭크전 나가기",
    dismiss: "닫기",
    keepPage:
      "대전 중에는 이 페이지를 열어 두세요. 연결이 끊기면 복구를 시도하지만 새로고침하거나 페이지를 닫은 뒤에는 이름만으로 플레이어 자리를 복구할 수 없습니다.",
    observer:
      "서버가 관전자 입장을 허용했으며 플레이어 자리는 복구되지 않았습니다. 대전은 볼 수 있지만 새로고침 후 이름만으로 원래 자리의 조작을 재개할 수 없습니다.",
  },
};
export const goatMessages = (language: string) =>
  messages[language as keyof typeof messages] ?? messages.en;
