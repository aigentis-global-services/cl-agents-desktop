import { m, t } from "./messages";
import type { OutgoingEvent } from "../relay/outbox";

/** A refused retry cannot prove an earlier uncertain publication never landed. */
export function isDefinitiveCanvasConflict(
  operation: OutgoingEvent | undefined,
): boolean {
  return (
    operation?.event.kind === 40100 &&
    operation.delivery === "failed" &&
    operation.error?.startsWith("conflict:") === true
  );
}

/** A confirmed revision mismatch; refreshing is required before another save. */
export class CanvasConflictError extends Error {
  constructor() {
    super(t(m["canvas.conflict"]));
    this.name = "CanvasConflictError";
  }
}
