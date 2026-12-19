// Context of a Duel, containing datas and states
// that we need to interact with server and player
import { CardStore } from "@/stores/cardStore";
import { ChatStore } from "@/stores/chatStore";
import { HistoryStore } from "@/stores/historyStore";
import { MatStore } from "@/stores/matStore/store";
import { PlaceStore } from "@/stores/placeStore";
import { RoomStore } from "@/stores/roomStore";
import { SideStore } from "@/stores/sideStore";

interface ContextInitInfo {
  matStore?: MatStore;
  cardStore?: CardStore;
  placeStore?: PlaceStore;
  roomStore?: RoomStore;
  chatStore?: ChatStore;
  sideStore?: SideStore;
  historyStore?: HistoryStore;
}

export class Context {
  public matStore: MatStore;
  public cardStore: CardStore;
  public placeStore: PlaceStore;
  public roomStore: RoomStore;
  public chatStore: ChatStore;
  public sideStore: SideStore;
  public historyStore: HistoryStore;

  constructor();
  constructor(initInfo: ContextInitInfo);
  constructor(initInfo?: ContextInitInfo) {
    const {
      matStore,
      cardStore,
      placeStore,
      roomStore,
      chatStore,
      sideStore,
      historyStore,
    } = initInfo ?? {};
    this.matStore = matStore ?? new MatStore();
    this.cardStore = cardStore ?? new CardStore();
    this.placeStore = placeStore ?? new PlaceStore();
    this.roomStore = roomStore ?? new RoomStore();
    this.chatStore = chatStore ?? new ChatStore();
    this.sideStore = sideStore ?? new SideStore();
    this.historyStore = historyStore ?? new HistoryStore();
  }
}
