export type PolicyStatus = 'DRAFT' | 'PUBLISHED' | 'COMPLETED' | string;

export interface PolicyMetrics {
  totalInstances: number;
  activeInstances: number;
  completedInstances: number;
  cancelledInstances: number;
}

export interface PolicySummary {
  id: string;
  name: string;
  status: PolicyStatus;
  description: string | null;
  version: number;
  metrics: PolicyMetrics | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CreatePolicyRequest {
  name: string;
}

export interface UpdatePolicyMetadataRequest {
  name?: string;
  description?: string;
}

interface UnknownObject {
  [key: string]: unknown;
}

const isObject = (value: unknown): value is UnknownObject =>
  typeof value === 'object' && value !== null;

const toStringValue = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value : null;

const toNumberValue = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const normalizeStatus = (value: unknown): PolicyStatus => {
  const status = toStringValue(value) ?? 'DRAFT';
  if (status === 'FINALIZED') {
    return 'COMPLETED';
  }

  return status;
};

const normalizeMetrics = (value: unknown): PolicyMetrics | null => {
  if (!isObject(value)) {
    return null;
  }

  return {
    totalInstances: toNumberValue(value['totalInstances'], 0),
    activeInstances: toNumberValue(value['activeInstances'], 0),
    completedInstances: toNumberValue(value['completedInstances'], 0),
    cancelledInstances: toNumberValue(value['cancelledInstances'], 0),
  };
};

export function normalizePolicies(payload: unknown): PolicySummary[] {
  if (!Array.isArray(payload)) {
    return [];
  }

  return payload
    .map((item) => {
      if (!isObject(item)) {
        return null;
      }

      const id = toStringValue(item['id']) ?? toStringValue(item['_id']) ?? toStringValue(item['policyId']);
      const name = toStringValue(item['name']) ?? toStringValue(item['policyName']) ?? 'Politica sin nombre';
      const status = normalizeStatus(item['status']);
      if (!id) {
        return null;
      }

      return {
        id,
        name,
        status,
        description: toStringValue(item['description']),
        version: toNumberValue(item['version'], 1),
        metrics: normalizeMetrics(item['metrics']),
        createdAt: toStringValue(item['createdAt']),
        updatedAt: toStringValue(item['updatedAt']),
      } as PolicySummary;
    })
    .filter((policy): policy is PolicySummary => policy !== null);
}

export function normalizePolicy(item: unknown): PolicySummary | null {
  if (!isObject(item)) {
    return null;
  }

  const id = toStringValue(item['id']) ?? toStringValue(item['_id']) ?? toStringValue(item['policyId']);
  if (!id) {
    return null;
  }

  const name = toStringValue(item['name']) ?? toStringValue(item['policyName']) ?? 'Politica sin nombre';
  const status = normalizeStatus(item['status']);

  return {
    id,
    name,
    status,
    description: toStringValue(item['description']),
    version: toNumberValue(item['version'], 1),
    metrics: normalizeMetrics(item['metrics']),
    createdAt: toStringValue(item['createdAt']),
    updatedAt: toStringValue(item['updatedAt']),
  };
}
