import type { DescService } from "@bufbuild/protobuf";
import { createClient as createConnectClient, type Client as ServiceClient, type Interceptor, type Transport } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";

import { ApiKeyService } from "./gen/enum/api/v1/api_key_service_pb.js";
import { AvailabilityZoneService } from "./gen/enum/api/v1/availability_zone_service_pb.js";
import { DnsRecordSetService } from "./gen/enum/api/v1/dns_record_set_service_pb.js";
import { DnsZoneService } from "./gen/enum/api/v1/dns_zone_service_pb.js";
import { KubernetesClusterService } from "./gen/enum/api/v1/kubernetes_cluster_service_pb.js";
import { ObjectStorageAccessKeyService } from "./gen/enum/api/v1/object_storage_access_key_service_pb.js";
import { ObjectStorageBucketService } from "./gen/enum/api/v1/object_storage_bucket_service_pb.js";
import { ObjectStorageUserPolicyService } from "./gen/enum/api/v1/object_storage_user_policy_service_pb.js";
import { ObjectStorageUserService } from "./gen/enum/api/v1/object_storage_user_service_pb.js";
import { OperationService } from "./gen/enum/api/v1/operation_service_pb.js";
import { OrganizationService } from "./gen/enum/api/v1/organization_service_pb.js";
import { ProjectService } from "./gen/enum/api/v1/project_service_pb.js";
import { RegionService } from "./gen/enum/api/v1/region_service_pb.js";
import { RegistrationService } from "./gen/enum/api/v1/registration_service_pb.js";
import { ServiceAccountService } from "./gen/enum/api/v1/service_account_service_pb.js";
import { UserService } from "./gen/enum/api/v1/user_service_pb.js";

export * from "./gen/enum/api/v1/api_key_pb.js";
export * from "./gen/enum/api/v1/api_key_service_pb.js";
export * from "./gen/enum/api/v1/availability_zone_pb.js";
export * from "./gen/enum/api/v1/availability_zone_service_pb.js";
export * from "./gen/enum/api/v1/common_pb.js";
export * from "./gen/enum/api/v1/dns_record_set_pb.js";
export * from "./gen/enum/api/v1/dns_record_set_service_pb.js";
export * from "./gen/enum/api/v1/dns_zone_pb.js";
export * from "./gen/enum/api/v1/dns_zone_service_pb.js";
export * from "./gen/enum/api/v1/kubernetes_cluster_pb.js";
export * from "./gen/enum/api/v1/kubernetes_cluster_service_pb.js";
export * from "./gen/enum/api/v1/object_storage_access_key_pb.js";
export * from "./gen/enum/api/v1/object_storage_access_key_service_pb.js";
export * from "./gen/enum/api/v1/object_storage_bucket_pb.js";
export * from "./gen/enum/api/v1/object_storage_bucket_service_pb.js";
export * from "./gen/enum/api/v1/object_storage_user_pb.js";
export * from "./gen/enum/api/v1/object_storage_user_policy_pb.js";
export * from "./gen/enum/api/v1/object_storage_user_policy_service_pb.js";
export * from "./gen/enum/api/v1/object_storage_user_service_pb.js";
export * from "./gen/enum/api/v1/operation_pb.js";
export * from "./gen/enum/api/v1/operation_service_pb.js";
export * from "./gen/enum/api/v1/organization_pb.js";
export * from "./gen/enum/api/v1/organization_service_pb.js";
export * from "./gen/enum/api/v1/project_pb.js";
export * from "./gen/enum/api/v1/project_service_pb.js";
export * from "./gen/enum/api/v1/region_pb.js";
export * from "./gen/enum/api/v1/region_service_pb.js";
export * from "./gen/enum/api/v1/registration_service_pb.js";
export * from "./gen/enum/api/v1/service_account_pb.js";
export * from "./gen/enum/api/v1/service_account_service_pb.js";
export * from "./gen/enum/api/v1/user_pb.js";
export * from "./gen/enum/api/v1/user_service_pb.js";
export * from "./gen/enum/reason/v1/reason_pb.js";
export * from "./gen/google/rpc/code_pb.js";
export * from "./gen/google/rpc/error_details_pb.js";
export * from "./operations.js";

const DEFAULT_BASE_URL = "https://api.enum.co";

export interface ClientOptions {
  token?: string;
  baseUrl?: string;
  interceptors?: Interceptor[];
}

export interface Client {
  users: ServiceClient<typeof UserService>;
  organizations: ServiceClient<typeof OrganizationService>;
  projects: ServiceClient<typeof ProjectService>;
  registration: ServiceClient<typeof RegistrationService>;
  regions: ServiceClient<typeof RegionService>;
  availabilityZones: ServiceClient<typeof AvailabilityZoneService>;
  dns: {
    zones: ServiceClient<typeof DnsZoneService>;
    recordSets: ServiceClient<typeof DnsRecordSetService>;
  };
  serviceAccounts: ServiceClient<typeof ServiceAccountService>;
  apiKeys: ServiceClient<typeof ApiKeyService>;
  operations: ServiceClient<typeof OperationService>;
  kubernetes: {
    clusters: ServiceClient<typeof KubernetesClusterService>;
  };
  storage: {
    users: ServiceClient<typeof ObjectStorageUserService>;
    accessKeys: ServiceClient<typeof ObjectStorageAccessKeyService>;
    buckets: ServiceClient<typeof ObjectStorageBucketService>;
    policies: ServiceClient<typeof ObjectStorageUserPolicyService>;
  };
}

export function createClient({ token, baseUrl = DEFAULT_BASE_URL, interceptors = [] }: ClientOptions = {}): Client {
  const auth: Interceptor = (next) => (req) => {
    req.header.set("Authorization", `Bearer ${token}`);
    return next(req);
  };

  const transport = createConnectTransport({
    baseUrl,
    interceptors: token ? [auth, ...interceptors] : interceptors,
  });

  return {
    users: withRequestIds(UserService, transport),
    organizations: withRequestIds(OrganizationService, transport),
    projects: withRequestIds(ProjectService, transport),
    registration: withRequestIds(RegistrationService, transport),
    regions: withRequestIds(RegionService, transport),
    availabilityZones: withRequestIds(AvailabilityZoneService, transport),
    dns: {
      zones: withRequestIds(DnsZoneService, transport),
      recordSets: withRequestIds(DnsRecordSetService, transport),
    },
    serviceAccounts: withRequestIds(ServiceAccountService, transport),
    apiKeys: withRequestIds(ApiKeyService, transport),
    operations: withRequestIds(OperationService, transport),
    kubernetes: {
      clusters: withRequestIds(KubernetesClusterService, transport),
    },
    storage: {
      users: withRequestIds(ObjectStorageUserService, transport),
      accessKeys: withRequestIds(ObjectStorageAccessKeyService, transport),
      buckets: withRequestIds(ObjectStorageBucketService, transport),
      policies: withRequestIds(ObjectStorageUserPolicyService, transport),
    },
  };
}

// withRequestIds gives every request without a requestId a new one, on a copy,
// so the caller's object can be reused for a different call. To retry a call
// safely, set requestId yourself.
export function withRequestIds<T extends DescService>(service: T, transport: Transport): ServiceClient<T> {
  const client = createConnectClient(service, transport) as Record<string, unknown>;

  for (const method of service.methods) {
    if (method.methodKind !== "unary" || !method.input.fields.some((f) => f.localName === "requestId")) {
      continue;
    }

    const name = method.localName;
    const call = client[name] as (req: { requestId?: string }, options?: unknown) => unknown;
    client[name] = (req: { requestId?: string } = {}, options?: unknown) => call(req.requestId ? req : { ...req, requestId: crypto.randomUUID() }, options);
  }

  return client as ServiceClient<T>;
}
