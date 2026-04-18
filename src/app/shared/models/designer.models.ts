export type UmlElementType = 'START' | 'END' | 'ACTION' | 'DECISION';

export type DecisionType = 'CONDITIONAL' | 'LOOP';
export type FormFieldType = 'TEXT' | 'NUMBER' | 'DROPDOWN' | 'CHECKBOX' | 'FILE';

export interface FormSchemaField {
  fieldName: string;
  description: string;
  fieldType: FormFieldType;
  options: string[];
}

export interface PaletteDragPayload {
  kind: 'department' | 'uml';
  departmentName?: string;
  umlType?: UmlElementType;
}

export interface SelectedNodeInfo {
  id: string;
  type: string;
  category?: string | null;
  label: string;
  departmentName: string;
  departmentId: string | null;
  parentId: string | null;
  actionType: string | null;
  actionName: string;
  conditions: string[];
  decisionType: DecisionType | null;
  loopCount: number | null;
  formSchema: FormSchemaField[];
}

export interface NodePropertyUpdate {
  id: string;
  label?: string;
  departmentName?: string | null;
  departmentId?: string | null;
  actionType?: string | null;
  actionName?: string | null;
  conditions?: string[] | null;
  decisionType?: DecisionType | null;
  loopCount?: number | null;
  formSchema?: FormSchemaField[] | null;
}
