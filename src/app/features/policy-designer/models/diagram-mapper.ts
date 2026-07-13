import { Node as NgDiagramNode, Edge as NgDiagramEdge } from 'ng-diagram';
import { DiagramNode, DiagramEdge, DiagramUpdatePayload } from '../../../shared/models/realtime.models';
import { BpmnNodeType, NODE_SIZE, LANE_DEFAULT_SIZE } from './bpmn.model';

export function mapBackendToNgDiagram(payload: DiagramUpdatePayload): { nodes: NgDiagramNode[], edges: NgDiagramEdge[] } {
  const nodes: NgDiagramNode[] = payload.nodes.map(node => {
    let x = 0, y = 0;
    if (node.loc) {
      const parts = node.loc.split(' ');
      if (parts.length >= 2) {
        x = parseFloat(parts[0]) || 0;
        y = parseFloat(parts[1]) || 0;
      }
    }

    let width = node.width || undefined;
    let height = node.height || undefined;
    if (node.size && (!width || !height)) {
      const parts = node.size.split(' ');
      if (parts.length >= 2) {
        width = parseFloat(parts[0]) || width;
        height = parseFloat(parts[1]) || height;
      }
    }

    const { label, parentId, ...restNode } = node;

    // Map backend NodeType string to ng-diagram BpmnNodeType
    let ngType: string = BpmnNodeType.Task;
    if (node.type) {
      switch (node.type.toUpperCase()) {
        case 'START': ngType = BpmnNodeType.StartEvent as any; break;
        case 'END': ngType = BpmnNodeType.EndEvent as any; break;
        case 'DECISION': ngType = BpmnNodeType.ExclusiveGateway as any; break;
        case 'PARALLEL': ngType = BpmnNodeType.ParallelGateway as any; break;
        case 'SWIMLANE': ngType = BpmnNodeType.Swimlane as any; break;
        case 'ACTION': ngType = BpmnNodeType.Task as any; break;
        default: ngType = node.type as any; break;
      }
    }

    const isGroup = node.category === 'SWIMLANE' || node.type === 'SWIMLANE' || ngType === BpmnNodeType.Swimlane;
    const computedGroupId = parentId || node.group || undefined;

    return {
      ...restNode,
      id: node.id,
      type: ngType,
      position: { x, y },
      size: (width && height) ? { width, height } : (ngType === BpmnNodeType.Swimlane ? { ...LANE_DEFAULT_SIZE } : (NODE_SIZE[ngType] || undefined)),
      groupId: computedGroupId,
      ...(isGroup ? { isGroup: true } : {}),
      data: {
        label: label || '',
        departmentId: node.departmentId,
        instrucciones: node['instrucciones'],
        tiempoEstimado: node['tiempoEstimado'],
        responsable: node['responsable'],
        documentosRequeridos: node['documentosRequeridos'],
        isGroup: isGroup,
        parentId: computedGroupId,
        action_type: node.actionType || restNode['action_type'],
        document_permission: node.documentPermission || restNode['document_permission'],
        form_schema: node.formSchema || restNode['form_schema'],
        ...restNode
      }
    } as any;
  });

  const edges: NgDiagramEdge[] = payload.edges.map(edge => {
    return {
      id: edge.id,
      type: 'bpmn-edge',
      source: edge.sourceNodeId,
      target: edge.targetNodeId,
      data: {
        kind: 'sequence',
        condition: edge.condition,
        label: edge.label || edge.text || ''
      }
    };
  });

  return { nodes, edges };
}

export function mapNgDiagramToBackend(nodes: NgDiagramNode[], edges: NgDiagramEdge[]): { nodes: DiagramNode[], edges: DiagramEdge[] } {
  const backendNodes: DiagramNode[] = nodes.map(node => {
    const data: any = node.data || {};
    const { id, type, position, size, measuredBounds, data: ignoredData, ...restNode } = node as any;
    const isGroup = data.isGroup || node.type === BpmnNodeType.Swimlane || ('isGroup' in node && (node as any).isGroup);
    const parentId = data.parentId || node.groupId || null;
    
    // Map ng-diagram BpmnNodeType to backend NodeType string
    let backendType = 'ACTION';
    if (node.type) {
      switch (node.type) {
        case BpmnNodeType.StartEvent: backendType = 'START'; break;
        case BpmnNodeType.EndEvent: backendType = 'END'; break;
        case BpmnNodeType.ExclusiveGateway: backendType = 'DECISION'; break;
        case BpmnNodeType.ParallelGateway: backendType = 'PARALLEL'; break;
        case BpmnNodeType.Swimlane: backendType = 'SWIMLANE'; break;
        case BpmnNodeType.Task:
        case BpmnNodeType.UserTask:
        case BpmnNodeType.ServiceTask: backendType = 'ACTION'; break;
        default: backendType = 'ACTION'; break;
      }
    }

    return {
      ...data,
      ...restNode,
      id: node.id,
      type: backendType,
      category: isGroup ? 'SWIMLANE' : 'ACTION',
      loc: node.position ? `${node.position.x} ${node.position.y}` : (data.loc || '0 0'),
      size: node.size ? `${node.size.width} ${node.size.height}` : (node.measuredBounds ? `${node.measuredBounds.width} ${node.measuredBounds.height}` : (data.size || null)),
      width: node.size?.width || node.measuredBounds?.width || data.width,
      height: node.size?.height || node.measuredBounds?.height || data.height,
      parentId: parentId,
      group: parentId,
      label: data.label || '',
      departmentId: data.departmentId || null,
      instrucciones: data.instrucciones,
      tiempoEstimado: data.tiempoEstimado,
      responsable: data.responsable,
      documentosRequeridos: data.documentosRequeridos,
      actionType: data.action_type || data.actionType,
      documentPermission: data.document_permission || data.documentPermission,
      formSchema: data.form_schema || data.formSchema
    };
  });

  const backendEdges: DiagramEdge[] = edges.map(edge => {
    const data: any = edge.data || {};
    return {
      id: edge.id,
      sourceNodeId: edge.source,
      targetNodeId: edge.target,
      condition: data.condition || null,
      label: data.label || null
    };
  });

  return { nodes: backendNodes, edges: backendEdges };
}
