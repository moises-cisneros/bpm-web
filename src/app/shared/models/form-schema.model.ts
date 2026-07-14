export type DynamicFieldType = 'TEXT' | 'NUMBER' | 'DATE' | 'BOOLEAN' | 'SELECT' | 'IMAGE' | 'SIGNATURE' | 'DROPDOWN' | 'CHECKBOX' | 'FILE' | 'DATAGRID' | 'TAGS' | 'TEXTAREA' | 'BUTTON';

export interface DynamicFormField {
  fieldName: string;
  label: string;
  fieldType: DynamicFieldType;
  required: boolean;
  options?: string[];
  placeholder?: string;
}

export interface DynamicFormSchema {
  fields: DynamicFormField[];
}
