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
  parentId: string | null;
}

export interface NodePropertyUpdate {
  id: string;
  label?: string;
  departmentName?: string;
}
