# enum TypeScript API Client

TypeScript client for the enum API.

## Installation

```bash
npm install @enumco/client
```

## Usage

```ts
import { createClient } from "@enumco/client";

const client = createClient({ token: "your-api-token" });

const { users } = await client.users.listUsers({});
const { organization } = await client.organizations.getOrganization({ id: "org-123" });
const { project } = await client.projects.getProject({ id: "proj-456" });
```

## Services

| Property | Service |
|---|---|
| `client.users` | UserService |
| `client.organizations` | OrganizationService |
| `client.projects` | ProjectService |
| `client.regions` | RegionService |
| `client.availabilityZones` | AvailabilityZoneService |
| `client.dns.zones` | DnsZoneService |
| `client.dns.recordSets` | DnsRecordSetService |
| `client.kubernetes.clusters` | KubernetesClusterService |
| `client.storage.users` | ObjectStorageUserService |
| `client.storage.accessKeys` | ObjectStorageAccessKeyService |
| `client.storage.buckets` | ObjectStorageBucketService |
| `client.storage.policies` | ObjectStorageUserPolicyService |
| `client.serviceAccounts` | ServiceAccountService |
| `client.apiKeys` | ApiKeyService |
| `client.operations` | OperationService |

## Operations

Every create, update, delete and verify returns an operation. The change goes on after the response.

```ts
import { createClient, errorReason, operationError, waitOperation } from "@enumco/client";

const { operation } = await client.storage.buckets.createObjectStorageBucket({ projectId, name: "invoices" });
const op = await waitOperation(client.operations, operation, { signal: AbortSignal.timeout(600_000) });

const err = operationError(op);
if (err) {
  console.error(errorReason(err).reason);
}
```

| Function | Description |
|---|---|
| `waitOperation(operations, op, { signal })` | Waits until the operation has ended or the signal aborts. Waits out `RATE_LIMITED` and `UNAVAILABLE`, and gets the operation instead on `TOO_MANY_WAITS` |
| `operationEnded(op)` | Whether the operation succeeded, failed or was cancelled |
| `operationError(op)` | An `OperationError` for a failed or cancelled operation, else `undefined` |
| `errorReason(err)` | The reason of a failed request or operation, and its values |

Every request that takes a `requestId` gets a new one when you set none. To retry a request safely, set `requestId` yourself and send the same ID again.

## Options

| Option | Description |
|---|---|
| `token` | Bearer token for authentication |
| `baseUrl` | Override the API endpoint (default: `https://api.enum.co`) |

## Documentation

See [enum Docs](https://docs.enum.co/api/).

## License

[Apache License 2.0](LICENSE)
