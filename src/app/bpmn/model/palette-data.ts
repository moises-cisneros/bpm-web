import type { BasePaletteItemData, NgDiagramPaletteItem } from 'ng-diagram';
import { BpmnNodeType, LANE_DEFAULT_SIZE, NODE_SIZE, type BpmnNodeData, type SwimlaneData } from './bpmn.model';

// 1. CREAMOS LA INTERFAZ QUE MAPEA HACIA MONGODB
export interface FlowGovNodeData extends BasePaletteItemData {
  action_type?: 'FORM' | 'UPLOAD_DOCUMENT' | 'APPROVAL';
  document_permission?: 'VIEW_ONLY' | 'VIEW_EDIT' | 'FULL_ACCESS' | 'NO_ACCESS';
  sla_hours?: number;
  requires_form?: boolean;
  form_schema?: any[]; // Requerido para el NLP
}

export interface PaletteEntry {
  section: string;
  label: string;
  glyph: string;
  item: NgDiagramPaletteItem;
}

// 2. CAMBIAMOS EL TIPO DEL PARÁMETRO A FlowGovNodeData
function flowGovNode(type: string, data: FlowGovNodeData): NgDiagramPaletteItem {
  return {
    type,
    data: data as BasePaletteItemData, // Forzamos el casteo para ng-diagram
    size: NODE_SIZE[type] || { width: 120, height: 80 },
    autoSize: false,
    resizable: false,
    rotatable: false,
  };
}

export const PALETTE: PaletteEntry[] = [
  // ... (Estructura y Control Nodes se mantienen igual) ...
  {
    section: 'Estructura',
    label: 'Activity Partition (Calle)',
    glyph: 'bpmn-lane',
    item: {
      type: BpmnNodeType.Swimlane,
      isGroup: true,
      resizable: true,
      rotatable: false,
      autoSize: false,
      size: { ...LANE_DEFAULT_SIZE },
      data: { label: 'Departamento', order: -1 } as SwimlaneData as BasePaletteItemData,
    },
  },
  {
    section: 'Control Nodes',
    label: 'Initial Node',
    glyph: 'uml-initial',
    item: flowGovNode(BpmnNodeType.StartEvent, { label: 'Inicio' }),
  },
  {
    section: 'Control Nodes',
    label: 'Activity Final',
    glyph: 'uml-activity-final',
    item: flowGovNode(BpmnNodeType.EndEvent, { label: 'Fin de Trámite' }),
  },
  {
    section: 'Control Nodes',
    label: 'Decision / Merge (Rombo)',
    glyph: 'uml-decision',
    item: flowGovNode(BpmnNodeType.ExclusiveGateway, { label: 'Evaluar Condición' }),
  },
  {
    section: 'Control Nodes',
    label: 'Fork / Join (Barra)',
    glyph: 'uml-bar',
    item: flowGovNode(BpmnNodeType.ParallelGateway, { label: 'Flujo Paralelo' }),
  },

  // --- ACCIONES UML 2.5 (Semántica FlowGov Corregida) ---
  {
    section: 'Actions (Tareas)',
    label: 'Opaque Action (Formulario)',
    glyph: 'bpmn-task',
    item: flowGovNode(BpmnNodeType.Task, {
      label: 'Actividad con Formulario',
      action_type: 'FORM',
      requires_form: true,
      form_schema: [], // Agregado para NLP
      document_permission: 'VIEW_ONLY', // Agregado por defecto
      sla_hours: 24
    }),
  },
  {
    section: 'Actions (Tareas)',
    label: 'Opaque Action (Documentos S3)',
    glyph: 'uml-datastore',
    item: flowGovNode(BpmnNodeType.Task, {
      label: 'Gestión Documental',
      action_type: 'UPLOAD_DOCUMENT',
      requires_form: false,
      document_permission: 'VIEW_EDIT', // Permite colaboración ONLYOFFICE
      sla_hours: 48
    }),
  },
  {
    section: 'Actions (Tareas)',
    label: 'Opaque Action (Aprobación)',
    glyph: 'bpmn-task',
    item: flowGovNode(BpmnNodeType.Task, {
      label: 'Revisión y Aprobación',
      action_type: 'APPROVAL',
      requires_form: true,
      form_schema: [], // Agregado para justificación de aprobación
      document_permission: 'FULL_ACCESS', // El aprobador necesita ver todo
      sla_hours: 24
    }),
  }
];

export const PALETTE_SECTIONS = ['Estructura', 'Control Nodes', 'Actions (Tareas)'] as const;