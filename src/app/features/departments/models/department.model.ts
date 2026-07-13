export interface Department {
  id: string;
  name: string;
  description: string | null;
  color_code: string | null;
}

export interface RawDepartment {
  id?: string;
  departmentId?: string;
  name?: string;
  departmentName?: string;
  description?: string;
  color_code?: string;
}

export function normalizeDepartments(payload: unknown): Department[] {
  if (!Array.isArray(payload)) {
    return [];
  }

  const normalized = payload
    .map((item) => {
      const value = item as RawDepartment | string;
      if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return null;
        return {
          id: trimmed,
          name: trimmed,
          description: null,
          color_code: null,
        } satisfies Department;
      }

      const name = (value.departmentName ?? value.name ?? '').trim();
      if (!name) {
        return null;
      }

      const id = (value.departmentId ?? value.id ?? name).trim();
      return {
        id,
        name,
        description: value.description ?? null,
        color_code: value.color_code ?? null,
      } satisfies Department;
    })
    .filter((item): item is Department => item !== null);

  return normalized;
}
