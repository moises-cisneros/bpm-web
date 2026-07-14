export type UmlElementType = 'START' | 'END' | 'ACTION' | 'DECISION' | 'FORK' | 'JOIN';

export type DecisionType = 'CONDITIONAL' | 'LOOP';
export type FormFieldType = 'TEXT' | 'NUMBER' | 'DROPDOWN' | 'CHECKBOX' | 'FILE' | 'DATAGRID' | 'TAGS' | 'TEXTAREA' | 'BUTTON';

export interface FormSchemaField {
  fieldName: string;
  description: string;
  fieldType: FormFieldType;
  required: boolean;
  options: string[];
}

export interface PaletteDragPayload {
  kind: 'department' | 'uml';
  departmentId?: string;
  umlType?: UmlElementType;
}

export interface SelectedNodeInfo {
  id: string;
  type: string;
  category?: string | null;
  label: string;
  departmentId: string | null;
  parentId: string | null;
  actionType: string | null;
  conditions: string[];
  decisionType: DecisionType | null;
  loopCount: number | null;
  formSchema: FormSchemaField[];
  sla_hours?: number;
}

export interface NodePropertyUpdate {
  id: string;
  label?: string;
  departmentId?: string | null;
  actionType?: string | null;
  conditions?: string[] | null;
  decisionType?: DecisionType | null;
  loopCount?: number | null;
  formSchema?: FormSchemaField[] | null;
  sla_hours?: number;
}
