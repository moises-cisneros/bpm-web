export interface Department {
  id: string;
  name: string;
  description: string | null;
  status?: string;
  funcionarios_asignados: {
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
  }[];
}

export interface RawDepartment {
  id?: string;
  name?: string;
  description?: string;
  status?: string;
  funcionarios_asignados?: any[];
}

export function normalizeDepartments(payload: unknown): Department[] {
  if (!Array.isArray(payload)) {
    return [];
  }

  const normalized = payload
    .map((item) => {
      const value = item as RawDepartment;
      const name = (value.name ?? '').trim();
      if (!name) return null;

      const id = (value.id ?? name).trim();
      return {
        id,
        name,
        description: value.description ?? null,
        status: value.status ?? 'ACTIVE',
        funcionarios_asignados: Array.isArray(value.funcionarios_asignados) ? value.funcionarios_asignados.map(f => ({
          id: f.id ?? '',
          nombre: f.nombre ?? '',
          apellido: f.apellido ?? '',
          correo: f.correo ?? ''
        })) : []
      } as Department;
    })
    .filter((item): item is Department => item !== null);

  return normalized;
}
