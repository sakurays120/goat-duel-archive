import { BufferWriter } from "@/infra";

import { ygopro } from "../../../idl/ocgcore";

export default (response: ygopro.CtosGameMsgResponse.SortCardResponse) => {
  const writer = new BufferWriter();
  const order = response.sorted_index;
  if (
    order.length > 255 ||
    new Set(order).size !== order.length ||
    order.some(
      (index) => !Number.isInteger(index) || index < 0 || index >= order.length,
    )
  ) {
    throw new Error("Invalid card sort permutation");
  }
  // Core assigns tc[rank[oldIndex]] = original[oldIndex], while the UI lists
  // old indices in visual order. Send the inverse permutation.
  const ranks = new Uint8Array(order.length);
  order.forEach((oldIndex, rank) => {
    ranks[oldIndex] = rank;
  });
  for (const rank of ranks) {
    writer.writeUint8(rank);
  }

  return writer.toArray();
};
