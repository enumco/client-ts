import { create } from "@bufbuild/protobuf";
import { DurationSchema } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type Client } from "@connectrpc/connect";

import { ErrorInfoSchema, RetryInfoSchema } from "./gen/google/rpc/error_details_pb.js";
import { OperationService } from "./gen/enum/api/v1/operation_service_pb.js";
import { type Operation, OperationState } from "./gen/enum/api/v1/operation_pb.js";
import { Reason } from "./gen/enum/reason/v1/reason_pb.js";

const REASON_DOMAIN = "enum.co";
const WAIT_SLICE_SECONDS = 30;
const POLL_INTERVAL_MS = 2000;

const RATE_LIMITED = Reason[Reason.RATE_LIMITED];
const UNAVAILABLE = Reason[Reason.UNAVAILABLE];
const TOO_MANY_WAITS = Reason[Reason.TOO_MANY_WAITS];

type OperationClient = Pick<Client<typeof OperationService>, "getOperation" | "waitOperation">;

export interface WaitOptions {
  /** Ends the wait. The change itself goes on. */
  signal?: AbortSignal;
}

/** Whether the operation succeeded, failed or was cancelled. */
export function operationEnded(op: Operation | undefined): boolean {
  return op?.state === OperationState.SUCCEEDED || op?.state === OperationState.FAILED || op?.state === OperationState.CANCELLED;
}

/**
 * Waits until the operation has ended or the signal aborts, and returns the
 * operation as it then stands. A failed operation is returned, not thrown; see
 * operationError.
 */
export async function waitOperation(operations: OperationClient, op: Operation | undefined, { signal }: WaitOptions = {}): Promise<Operation | undefined> {
  let current = op;

  while (current && !operationEnded(current)) {
    signal?.throwIfAborted();

    const { id } = current;

    try {
      const resp = await operations.waitOperation({ id, timeout: create(DurationSchema, { seconds: BigInt(WAIT_SLICE_SECONDS) }) }, { signal });
      current = resp.operation ?? current;
    } catch (err) {
      if (errorReason(err).reason === TOO_MANY_WAITS) {
        current = await pollOperation(operations, current, signal);
      } else if (retryable(err)) {
        await sleep(retryDelay(err), signal);
      } else {
        throw err;
      }
    }
  }

  return current;
}

async function pollOperation(operations: OperationClient, op: Operation, signal?: AbortSignal): Promise<Operation> {
  const until = Date.now() + WAIT_SLICE_SECONDS * 1000;
  let current = op;
  let delay = POLL_INTERVAL_MS;

  while (!operationEnded(current) && Date.now() < until) {
    await sleep(delay, signal);

    try {
      current = (await operations.getOperation({ id: current.id }, { signal })).operation ?? current;
      delay = POLL_INTERVAL_MS;
    } catch (err) {
      if (!retryable(err)) {
        throw err;
      }

      delay = retryDelay(err);
    }
  }

  return current;
}

/**
 * Whether a failed request can be sent again after retryDelay. A bare
 * Unavailable without a reason never reached the API, so it is retried too; one
 * with its own reason, such as PARENT_ZONE_UNREACHABLE, is not.
 */
function retryable(err: unknown): boolean {
  const { reason } = errorReason(err);
  if (reason === "") {
    return ConnectError.from(err).code === Code.Unavailable;
  }

  return reason === RATE_LIMITED || reason === UNAVAILABLE;
}

function retryDelay(err: unknown): number {
  const delay = ConnectError.from(err).findDetails(RetryInfoSchema)[0]?.retryDelay;
  if (!delay) {
    return POLL_INTERVAL_MS;
  }

  return Number(delay.seconds) * 1000 + delay.nanos / 1e6;
}

/** An operation that ended without its change taking effect. */
export class OperationError extends Error {
  constructor(readonly operation: Operation) {
    super(operation.state === OperationState.CANCELLED ? `operation ${operation.id} cancelled` : `operation ${operation.id} failed: ${operation.error?.reason ?? ""}`);
  }
}

/** An OperationError for a failed or cancelled operation, else undefined. */
export function operationError(op: Operation | undefined): OperationError | undefined {
  if (op?.state !== OperationState.FAILED && op?.state !== OperationState.CANCELLED) {
    return undefined;
  }

  return new OperationError(op);
}

/** The reason of a failed request or operation, e.g. OPERATION_IN_PROGRESS, and its values. A cancelled operation is CANCELLED. The reason is "" for any other error. */
export function errorReason(err: unknown): { reason: string; metadata: Record<string, string> } {
  if (err instanceof OperationError) {
    const reason = err.operation.state === OperationState.CANCELLED ? "CANCELLED" : (err.operation.error?.reason ?? "");
    return { reason, metadata: {} };
  }

  const info = ConnectError.from(err)
    .findDetails(ErrorInfoSchema)
    .find((d) => d.domain === REASON_DOMAIN);

  return { reason: info?.reason ?? "", metadata: info?.metadata ?? {} };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();

    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
