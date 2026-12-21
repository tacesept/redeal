import { randomUUID } from "node:crypto";

export function publicPageStamp() {
  return { snapshot: randomUUID(), checkedAt: Date.now() };
}
