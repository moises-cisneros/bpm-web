import type { BasePaletteItemData, NgDiagramPaletteItem } from 'ng-diagram';
import { BpmnNodeType, LANE_DEFAULT_SIZE, NODE_SIZE, type BpmnNodeData, type SwimlaneData } from './bpmn.model';

export interface PaletteEntry {
  /** Group heading in the palette. */
  section: string;
  label: string;
  /** Icon name of the tile glyph in the app sprite (IconSpriteComponent). */
  glyph: string;
  item: NgDiagramPaletteItem;
}

function node(type: string, data: BpmnNodeData): NgDiagramPaletteItem {
  // BpmnNodeData has `label`, so it satisfies BasePaletteItemData.
  return {
    type,
    data: data as BasePaletteItemData,
    size: NODE_SIZE[type],
    // Elements have fixed shapes — keep the declared size, don't shrink to content.
    autoSize: false,
    resizable: false,
    rotatable: false,
  };
}

export const PALETTE: PaletteEntry[] = [
  {
    section: 'Events',
    label: 'Initial Node',
    glyph: 'uml-initial',
    item: node(BpmnNodeType.StartEvent, { label: 'Initial Node' }),
  },
  {
    section: 'Events',
    label: 'Activity Final',
    glyph: 'uml-activity-final',
    item: node(BpmnNodeType.EndEvent, { label: 'Activity Final' }),
  },
  {
    section: 'Events',
    label: 'Wait Time',
    glyph: 'uml-timer',
    item: node(BpmnNodeType.TimerEvent, { label: 'Wait Time' }),
  },
  {
    section: 'Events',
    label: 'Flow Final',
    glyph: 'uml-flow-final',
    item: node(BpmnNodeType.FlowFinalEvent, { label: 'Flow Final' }),
  },
  {
    section: 'Activities',
    label: 'Action',
    glyph: 'bpmn-task',
    item: node(BpmnNodeType.Task, { label: 'Action' }),
  },
  {
    section: 'Activities',
    label: 'Send Signal Action',
    glyph: 'uml-send',
    item: node(BpmnNodeType.SendTask, { label: 'Send Signal' }),
  },
  {
    section: 'Activities',
    label: 'Accept Event Action',
    glyph: 'uml-receive',
    item: node(BpmnNodeType.ReceiveTask, { label: 'Accept Event' }),
  },
  {
    section: 'Artifacts',
    label: 'Object Node',
    glyph: 'uml-datastore', // Generic rectangle
    item: node(BpmnNodeType.DataObject, { label: 'Object Node' }),
  },
  {
    section: 'Artifacts',
    label: 'Data Store',
    glyph: 'uml-datastore',
    item: node(BpmnNodeType.DataStore, { label: 'Data Store' }),
  },
  {
    section: 'Artifacts',
    label: 'Central Buffer',
    glyph: 'uml-datastore',
    item: node(BpmnNodeType.CentralBuffer, { label: 'Central Buffer' }),
  },
  {
    section: 'Artifacts',
    label: 'Pin',
    glyph: 'uml-pin',
    item: node(BpmnNodeType.Pin, { label: 'Pin' }),
  },
  {
    section: 'Artifacts',
    label: 'Connector',
    glyph: 'uml-initial', // A circle works for the connector glyph
    item: node(BpmnNodeType.ConnectorNode, { label: 'A' }),
  },
  {
    section: 'Gateways',
    label: 'Decision Node',
    glyph: 'uml-decision',
    item: node(BpmnNodeType.ExclusiveGateway, { label: 'Decision' }),
  },
  {
    section: 'Gateways',
    label: 'Merge Node',
    glyph: 'uml-decision',
    item: node(BpmnNodeType.ExclusiveGateway, { label: 'Merge' }),
  },
  {
    section: 'Gateways',
    label: 'Fork Node',
    glyph: 'uml-bar',
    item: node(BpmnNodeType.ParallelGateway, { label: 'Fork' }),
  },
  {
    section: 'Gateways',
    label: 'Join Node',
    glyph: 'uml-bar',
    item: node(BpmnNodeType.ParallelGateway, { label: 'Join' }),
  },
  {
    section: 'Containers',
    label: 'Activity Partition',
    glyph: 'bpmn-lane',
    item: {
      type: BpmnNodeType.Swimlane,
      isGroup: true,
      resizable: true,
      rotatable: false,
      autoSize: false,
      size: { ...LANE_DEFAULT_SIZE },
      // `order` is assigned on drop (append to the bottom of the stack).
      data: { label: 'New Lane', order: -1 } as SwimlaneData as BasePaletteItemData,
    },
  },
];

export const PALETTE_SECTIONS = ['Events', 'Activities', 'Gateways', 'Artifacts', 'Containers'] as const;
