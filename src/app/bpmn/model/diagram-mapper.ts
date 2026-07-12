import { Node as NgDiagramNode, Edge as NgDiagramEdge } from 'ng-diagram';
import { DiagramNode, DiagramEdge, DiagramUpdatePayload } from '../../shared/models/realtime.models';
import { BpmnNodeType } from './bpmn.model';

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

    return {
      id: node.id,
      type: node.type || BpmnNodeType.Task,
      position: { x, y },
      size: width && height ? { width, height } : undefined,
      data: {
        label: label || '',
        departmentId: node.departmentId,
        instrucciones: node['instrucciones'],
        tiempoEstimado: node['tiempoEstimado'],
        responsable: node['responsable'],
        documentosRequeridos: node['documentosRequeridos'],
        isGroup: node.category === 'SWIMLANE' || node.type === BpmnNodeType.Swimlane,
        parentId: parentId || node.group || undefined,
        ...restNode
      }
    };
  });

  const edges: NgDiagramEdge[] = payload.edges.map(edge => {
    return {
      id: edge.id,
      source: edge.sourceNodeId,
      target: edge.targetNodeId,
      data: {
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
    const isGroup = data.isGroup || node.type === BpmnNodeType.Swimlane;
    const parentId = data.parentId || null;
    return {
      ...data,
      id: node.id,
      type: node.type || 'bpmn-task',
      category: isGroup ? 'SWIMLANE' : 'ACTION',
      loc: node.position ? `${node.position.x} ${node.position.y}` : '0 0',
      size: node.size ? `${node.size.width} ${node.size.height}` : null,
      width: node.size?.width,
      height: node.size?.height,
      parentId: parentId,
      group: parentId,
      label: data.label || '',
      departmentId: data.departmentId || null,
      instrucciones: data.instrucciones,
      tiempoEstimado: data.tiempoEstimado,
      responsable: data.responsable,
      documentosRequeridos: data.documentosRequeridos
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
