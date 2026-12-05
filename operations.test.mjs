import assert from "node:assert/strict";
import { test } from "node:test";

import { create, toBinary } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";

import { ErrorInfoSchema, RetryInfoSchema } from "./dist/gen/google/rpc/error_details_pb.js";
import { OperationState } from "./dist/gen/enum/api/v1/operation_pb.js";
import { createClient } from "./dist/index.js";
import { errorReason, operationError, waitOperation } from "./dist/operations.js";

const reasonError = (code, reason, metadata = {}) =>
  new ConnectError(reason, code, undefined, [
    { desc: ErrorInfoSchema, value: { reason, domain: "enum.co", metadata } },
    { desc: RetryInfoSchema, value: { retryDelay: { nanos: 1_000_000 } } },
  ]);

const running = { id: "op-1", state: OperationState.RUNNING };

test("a rate limited wait is sent again after the given delay", async () => {
  let waits = 0;

  const operations = {
    waitOperation: async () => {
      waits++;
      if (waits === 1) {
        throw reasonError(Code.ResourceExhausted, "RATE_LIMITED");
      }

      return { operation: { id: "op-1", state: OperationState.SUCCEEDED } };
    },
  };

  const op = await waitOperation(operations, running);

  assert.equal(op.state, OperationState.SUCCEEDED);
  assert.equal(waits, 2);
});

test("an unavailable wait is sent again after the given delay", async () => {
  let waits = 0;

  const operations = {
    waitOperation: async () => {
      waits++;
      if (waits === 1) {
        throw reasonError(Code.Unavailable, "UNAVAILABLE");
      }

      return { operation: { id: "op-1", state: OperationState.SUCCEEDED } };
    },
  };

  const op = await waitOperation(operations, running, { signal: AbortSignal.timeout(10000) });

  assert.equal(op.state, OperationState.SUCCEEDED);
  assert.equal(waits, 2);
});

test("a wait that does not reach the API is sent again", async () => {
  let waits = 0;

  const operations = {
    waitOperation: async () => {
      waits++;
      if (waits === 1) {
        throw new ConnectError("connection refused", Code.Unavailable);
      }

      return { operation: { id: "op-1", state: OperationState.SUCCEEDED } };
    },
  };

  const op = await waitOperation(operations, running, { signal: AbortSignal.timeout(10000) });

  assert.equal(op.state, OperationState.SUCCEEDED);
  assert.equal(waits, 2);
});

test("too many waits gets the operation instead", async () => {
  let gets = 0;

  const operations = {
    waitOperation: async () => {
      throw reasonError(Code.ResourceExhausted, "TOO_MANY_WAITS");
    },
    getOperation: async () => {
      gets++;
      if (gets === 1) {
        throw reasonError(Code.ResourceExhausted, "RATE_LIMITED");
      }

      return { operation: { id: "op-1", state: OperationState.FAILED, error: { reason: "NOT_EMPTY" } } };
    },
  };

  const op = await waitOperation(operations, running, { signal: AbortSignal.timeout(10000) });

  assert.equal(op.state, OperationState.FAILED);
  assert.equal(gets, 2);
  assert.equal(errorReason(operationError(op)).reason, "NOT_EMPTY");
});

test("an unavailable get is sent again", async () => {
  let gets = 0;

  const operations = {
    waitOperation: async () => {
      throw reasonError(Code.ResourceExhausted, "TOO_MANY_WAITS");
    },
    getOperation: async () => {
      gets++;
      if (gets === 1) {
        throw reasonError(Code.Unavailable, "UNAVAILABLE");
      }

      return { operation: { id: "op-1", state: OperationState.SUCCEEDED } };
    },
  };

  const op = await waitOperation(operations, running, { signal: AbortSignal.timeout(10000) });

  assert.equal(op.state, OperationState.SUCCEEDED);
  assert.equal(gets, 2);
});

test("a cancelled operation has the reason CANCELLED", () => {
  assert.equal(errorReason(operationError({ id: "op-2", state: OperationState.CANCELLED })).reason, "CANCELLED");
});

test("other errors are thrown", async () => {
  const operations = {
    waitOperation: async () => {
      throw reasonError(Code.NotFound, "NOT_FOUND");
    },
  };

  await assert.rejects(waitOperation(operations, running), (err) => ConnectError.from(err).code === Code.NotFound);

  const unreachable = {
    waitOperation: async () => {
      throw reasonError(Code.Unavailable, "PARENT_ZONE_UNREACHABLE");
    },
  };

  await assert.rejects(waitOperation(unreachable, running, { signal: AbortSignal.timeout(5000) }), (err) => errorReason(err).reason === "PARENT_ZONE_UNREACHABLE");
});

test("errorReason returns the reason and its values", () => {
  const { reason, metadata } = errorReason(reasonError(Code.Aborted, "OPERATION_IN_PROGRESS", { operation_id: "op-2" }));

  assert.equal(reason, "OPERATION_IN_PROGRESS");
  assert.equal(metadata.operation_id, "op-2");
  assert.equal(errorReason(new Error("plain")).reason, "");
  assert.equal(operationError({ id: "op-1", state: OperationState.SUCCEEDED }), undefined);
});

test("errorReason reads the reason of an error the API sent", async () => {
  const info = create(ErrorInfoSchema, { reason: "QUOTA_EXCEEDED", domain: "enum.co", metadata: { limit: "10" } });
  const body = { code: "resource_exhausted", message: "quota", details: [{ type: ErrorInfoSchema.typeName, value: Buffer.from(toBinary(ErrorInfoSchema, info)).toString("base64") }] };

  globalThis.fetch = async () => new Response(JSON.stringify(body), { status: 429, headers: { "Content-Type": "application/json" } });

  const { dns } = createClient({ baseUrl: "http://enum.test" });
  const err = await dns.zones.listDnsZones({ projectId: "p" }).catch((e) => e);

  assert.deepEqual(errorReason(err), { reason: "QUOTA_EXCEEDED", metadata: { limit: "10" } });
});
