export type UmlElementType = 'START' | 'END' | 'ACTION' | 'DECISION';

export interface PaletteDragPayload {
  kind: 'department' | 'uml';
  departmentName?: string;
  umlType?: UmlElementType;
}

export interface SelectedNodeInfo {
  id: string;
  type: string;
  label: string;
  departmentName: string;
  departmentId: string | null;
  parentId: string | null;
  actionType: string | null;
  actionName: string;
  conditions: string[];
}

export interface NodePropertyUpdate {
  id: string;
  label?: string;
  departmentName?: string | null;
  departmentId?: string | null;
  actionType?: string | null;
  actionName?: string | null;
  conditions?: string[] | null;
}
