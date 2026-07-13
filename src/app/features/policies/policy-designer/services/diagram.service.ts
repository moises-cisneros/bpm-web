import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, type Observable } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import * as go from 'gojs';
import { PoliciesService } from '../../../../core/api/policies.service';
import type { DiagramEdge, DiagramNode, DiagramUpdatePayload } from '../../../../shared/models/realtime.models';

export interface PolicyGraph {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

@Injectable({ providedIn: 'root' })
export class DiagramService {
  private readonly policies = inject(PoliciesService);
  private readonly diagramState$ = new BehaviorSubject<DiagramUpdatePayload | null>(null);

  readonly state$: Observable<DiagramUpdatePayload | null> = this.diagramState$.asObservable();

  get currentState(): DiagramUpdatePayload | null {
    return this.diagramState$.value;
  }

  updateState(payload: DiagramUpdatePayload): void {
    this.diagramState$.next(payload);
  }

  async loadPolicy(policyId: string): Promise<DiagramUpdatePayload> {
    const payload = await firstValueFrom(this.policies.getDraftPolicyDiagram(policyId));
    this.diagramState$.next(payload);
    return payload;
  }

  async savePolicy(policyId: string): Promise<DiagramUpdatePayload> {
    const payload = await firstValueFrom(this.policies.getDraftPolicyDiagram(policyId));
    this.diagramState$.next(payload);
    return payload;
  }

  goJsModelToApiFormat(diagram: go.Diagram): PolicyGraph {
    const model = diagram.model as go.GraphLinksModel;
    const nodes = model.nodeDataArray
      .map((node) => this.toApiNode(node as object))
      .filter((node) => node.id !== 'PoolMaster');

    const edges = model.linkDataArray.map((link) => this.toApiEdge(link as object));

    return { nodes, edges };
  }

  apiFormatToGoJsModel(graph: PolicyGraph): { nodeDataArray: object[]; linkDataArray: object[] } {
    const nodeDataArray = [
      {
        id: 'PoolMaster',
        key: 'PoolMaster',
        type: 'POOL',
        category: 'Pool',
        isGroup: true,
        label: 'Pool Master',
        loc: '0 0',
      },
      ...graph.nodes.map((node) => this.toGoJsNode(node)),
    ];

    const linkDataArray = graph.edges.map((edge) => ({
      id: edge.id,
      key: edge.id,
      sourceNodeId: edge.sourceNodeId,
      targetNodeId: edge.targetNodeId,
      from: edge.sourceNodeId,
      to: edge.targetNodeId,
      condition: edge.condition,
      label: edge.label ?? edge.condition ?? '',
    }));

    return { nodeDataArray, linkDataArray };
  }

  applyApiFormatToDiagram(diagram: go.Diagram, graph: PolicyGraph): void {
    const { nodeDataArray, linkDataArray } = this.apiFormatToGoJsModel(graph);
    const model = diagram.model as go.GraphLinksModel;
    model.startTransaction('load-api-format');
    model.nodeDataArray = nodeDataArray;
    model.linkDataArray = linkDataArray as unknown as object[];
    model.commitTransaction('load-api-format');
    this.updateState({ nodes: graph.nodes, edges: graph.edges, isClearAll: false });
  }

  private toApiNode(node: object): DiagramNode {
    const value = node as Record<string, unknown>;
    const id = this.extractId(value) ?? crypto.randomUUID();
    const category = typeof value['category'] === 'string' ? value['category'] : 'ACTION';
    const typeRaw = typeof value['type'] === 'string' ? value['type'] : category;

    return {
      id,
      type: typeRaw,
      category,
      label: typeof value['label'] === 'string' ? value['label'] : null,
      departmentId: typeof value['departmentId'] === 'string' ? value['departmentId'] : null,
      parentId: typeof value['parentId'] === 'string' ? value['parentId'] : (typeof value['group'] === 'string' ? value['group'] : null),
      group: typeof value['group'] === 'string' ? value['group'] : null,
      formSchema: Array.isArray(value['formSchema']) ? value['formSchema'] : [],
      prerequisites: (value['prerequisites'] as DiagramNode['prerequisites']) ?? null,
      description: typeof value['description'] === 'string' ? value['description'] : null,
      actionType: typeof value['actionType'] === 'string' ? value['actionType'] : null,
      documentPermission: typeof value['documentPermission'] === 'string' ? value['documentPermission'] : 'VIEW_ONLY',
    } as DiagramNode;
  }

  private toApiEdge(edge: object): DiagramEdge {
    const value = edge as Record<string, unknown>;
    const sourceNodeId = String(value['sourceNodeId'] ?? value['from'] ?? '');
    const targetNodeId = String(value['targetNodeId'] ?? value['to'] ?? '');
    const id = this.extractId(value) ?? `${sourceNodeId}->${targetNodeId}`;

    return {
      id,
      sourceNodeId,
      targetNodeId,
      condition: typeof value['condition'] === 'string' ? value['condition'] : null,
      label: typeof value['label'] === 'string' ? value['label'] : null,
    };
  }

  private toGoJsNode(node: DiagramNode): object {
    const isLane = String(node.type).toUpperCase() === 'SWIMLANE' || String(node.category).toUpperCase() === 'SWIMLANE';
    return {
      ...node,
      key: node.id,
      category: isLane ? 'Lane' : node.category ?? node.type,
      isGroup: isLane,
      group: isLane ? 'PoolMaster' : (node.parentId ?? node.group ?? undefined),
      loc: node.loc ?? '0 0',
    };
  }

  private extractId(value: Record<string, unknown>): string | null {
    const id = value['id'] ?? value['key'];
    return typeof id === 'string' && id.trim() ? id : null;
  }
}
