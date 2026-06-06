import { NgZone } from '@angular/core';
import * as go from 'gojs';

const MINLENGTH = 280;
const MINBREADTH = 120;

const toFinite = (value: unknown, fallback: number): number => {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
};

const normalizeLaneSize = (size: go.Size): go.Size => {
  const width = Math.max(MINLENGTH, toFinite(size.width, MINLENGTH));
  const height = Math.max(MINBREADTH, toFinite(size.height, MINBREADTH));
  return new go.Size(width, height);
};

const persistLaneSize = (model: go.GraphLinksModel, laneData: object, width: number, height: number): void => {
  const safeWidth = Math.max(MINLENGTH, toFinite(width, MINLENGTH));
  const safeHeight = Math.max(MINBREADTH, toFinite(height, MINBREADTH));
  const size = go.Size.stringify(new go.Size(safeWidth, safeHeight));

  model.setDataProperty(laneData, 'size', size);
  model.setDataProperty(laneData, 'width', safeWidth);
  model.setDataProperty(laneData, 'height', safeHeight);
};

const computeMinLaneSize = (lane: go.Group): go.Size => {
  if (!lane.isSubGraphExpanded) {
    return new go.Size(MINLENGTH, 1);
  }

  return new go.Size(MINLENGTH, MINBREADTH);
};

const computeLaneSize = (lane: go.Group): go.Size => {
  const size = computeMinLaneSize(lane);

  if (lane.isSubGraphExpanded) {
    const holder = lane.placeholder;
    if (holder) {
      size.height = Math.ceil(Math.max(size.height, holder.actualBounds.height));
    }
  }

  const header = lane.findObject('HEADER');
  if (header) {
    size.height = Math.ceil(Math.max(size.height, header.actualBounds.height));
  }

  return size;
};

const computeMinPoolSize = (pool: go.Group): go.Size => {
  let len = MINLENGTH;

  pool.memberParts.each((lane) => {
    if (!(lane instanceof go.Group) || lane.category !== 'Lane') {
      return;
    }

    const holder = lane.placeholder;
    if (holder) {
      len = Math.max(len, holder.actualBounds.width);
    }
  });

  return new go.Size(len, NaN);
};

class LaneResizingTool extends go.ResizingTool {
  private isLengtheningHandle(): boolean {
    const handle = this.handle;
    if (!handle) {
      return false;
    }

    return handle.name === 'LENGTH' || handle.alignment.equals(go.Spot.Right);
  }

  override computeMinSize(): go.Size {
    const lane = this.adornedObject?.part;
    if (!(lane instanceof go.Group)) {
      return super.computeMinSize();
    }

    const minSize = computeMinLaneSize(lane);
    const isLengthening = this.isLengtheningHandle();

    if (isLengthening) {
      const pool = lane.containingGroup;
      if (pool instanceof go.Group) {
        const poolSize = computeMinPoolSize(pool);
        minSize.width = Math.max(minSize.width, poolSize.width);
      }
      return minSize;
    }

    const laneSize = computeLaneSize(lane);
    minSize.width = Math.max(minSize.width, laneSize.width);
    minSize.height = Math.max(minSize.height, laneSize.height);
    return minSize;
  }

  override resize(newRect: go.Rect): void {
    const lane = this.adornedObject?.part;
    if (!(lane instanceof go.Group)) {
      super.resize(newRect);
      return;
    }

    const isLengthening = this.isLengtheningHandle();
    const diagram = this.diagram;

    if (isLengthening) {
      const pool = lane.containingGroup;
      const baseLaneWidth = lane.resizeObject?.width;
      const safeBaseWidth = toFinite(baseLaneWidth, MINLENGTH);
      const requestedWidth = toFinite(newRect.width, safeBaseWidth);
      const minFromPool = pool instanceof go.Group ? computeMinPoolSize(pool).width : MINLENGTH;
      const targetWidth = Math.max(requestedWidth, safeBaseWidth, minFromPool, MINLENGTH);

      if (pool instanceof go.Group) {
        pool.memberParts.each((memberLane) => {
          if (!(memberLane instanceof go.Group) || memberLane.category !== 'Lane') {
            return;
          }

          const shape = memberLane.resizeObject;
          if (shape) {
            shape.width = targetWidth;
            if (diagram?.model instanceof go.GraphLinksModel) {
              persistLaneSize(
                diagram.model,
                memberLane.data,
                targetWidth,
                toFinite(shape.actualBounds.height, MINBREADTH),
              );
            }
          }
        });
      } else {
        const shape = lane.resizeObject;
        if (shape) {
          shape.width = targetWidth;
          if (diagram?.model instanceof go.GraphLinksModel) {
            persistLaneSize(
              diagram.model,
              lane.data,
              targetWidth,
              toFinite(shape.actualBounds.height, MINBREADTH),
            );
          }
        }
      }
    } else {
      const laneSize = computeLaneSize(lane);
      const safeRect = new go.Rect(
        toFinite(newRect.x, lane.actualBounds.x),
        toFinite(newRect.y, lane.actualBounds.y),
        Math.max(MINLENGTH, toFinite(newRect.width, laneSize.width)),
        Math.max(MINBREADTH, toFinite(newRect.height, laneSize.height)),
      );
      super.resize(safeRect);
    }

    if (diagram) {
      diagram.layout.invalidateLayout();
      diagram.findTopLevelGroups().each((group) => {
        if (group.category === 'Pool') {
          group.layout?.invalidateLayout();
        }
      });
      diagram.layoutDiagram();
    }
  }
}

class PoolLayout extends go.GridLayout {
  constructor() {
    super();
    this.cellSize = new go.Size(1, 1);
    this.wrappingColumn = 1;
    this.wrappingWidth = Infinity;
    this.isRealtime = false;
    this.alignment = go.GridAlignment.Position;
    this.comparer = (a, b) => {
      const ay = a.location.y;
      const by = b.location.y;
      if (Number.isNaN(ay) || Number.isNaN(by)) {
        return 0;
      }
      if (ay < by) {
        return -1;
      }
      if (ay > by) {
        return 1;
      }
      return 0;
    };
    this.boundsComputation = (part, _layout, rect) => {
      part.getDocumentBounds(rect);
      rect.inflate(-1, -1);
      return rect;
    };
  }

  override doLayout(coll: go.Diagram | go.Iterable<go.Part>): void {
    const diagram = this.diagram;
    if (!diagram) {
      return;
    }

    diagram.startTransaction('PoolLayout');
    const pool = this.group;
    if (pool && pool.category === 'Pool') {
      const minSize = computeMinPoolSize(pool);
      pool.memberParts.each((lane) => {
        if (!(lane instanceof go.Group) || lane.category !== 'Lane') {
          return;
        }

        const shape = lane.resizeObject;
        if (!shape) {
          return;
        }

        const laneSize = computeLaneSize(lane);
        shape.width = Number.isNaN(shape.width)
          ? minSize.width
          : Math.max(shape.width, minSize.width);
        shape.height = Number.isNaN(shape.height)
          ? laneSize.height
          : Math.max(shape.height, laneSize.height);
      });
    }

    super.doLayout(coll);
    diagram.commitTransaction('PoolLayout');
  }
}

/**
 * CommandHandler personalizado que bloquea operaciones de borrado peligrosas:
 * - Links que salen de nodos DECISION (solo deben modificarse desde el panel de propiedades).
 * Los nodos START y END ya se protegen con `deletable: false` en su template.
 */
class BpmCommandHandler extends go.CommandHandler {
  override canDeleteSelection(): boolean {
    const diagram = this.diagram;
    if (!diagram) return false;

    // Bloquear si cualquier link seleccionado sale de un nodo DECISION.
    const hasProtectedLink = diagram.selection.any((part) => {
      if (!(part instanceof go.Link)) return false;
      const fromNode = part.fromNode;
      if (!fromNode) return false;
      const data = fromNode.data as Record<string, unknown>;
      return typeof data['type'] === 'string' && data['type'] === 'DECISION';
    });

    if (hasProtectedLink) return false;
    return super.canDeleteSelection();
  }
}

export function initDiagram(zone: NgZone, div: HTMLDivElement): go.Diagram {
  return zone.runOutsideAngular(() => {
    const parseSizeSafe = (value: unknown): go.Size => {
      if (value instanceof go.Size) {
        return normalizeLaneSize(value);
      }
      if (typeof value === 'string' && value.trim()) {
        try {
          return normalizeLaneSize(go.Size.parse(value));
        } catch {
          return new go.Size(MINLENGTH, MINBREADTH);
        }
      }
      if (value && typeof value === 'object') {
        const candidate = value as { width?: unknown; height?: unknown };
        return normalizeLaneSize(new go.Size(
          toFinite(candidate.width, MINLENGTH),
          toFinite(candidate.height, MINBREADTH),
        ));
      }
      return new go.Size(MINLENGTH, MINBREADTH);
    };

    const stringifySizeSafe = (size: go.Size): string => {
      const safe = size ? normalizeLaneSize(size) : new go.Size(MINLENGTH, MINBREADTH);
      return go.Size.stringify(safe);
    };

    const token = (name: string, fallback: string): string => {
      if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
        return fallback;
      }

      const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return value || fallback;
    };

    const surface = token('--surface', '#f9f9ff');
    const surfaceLow = token('--surface-container-low', '#f0f3ff');
    const surfaceLowest = token('--surface-container-lowest', '#ffffff');
    const onSurface = token('--on-surface', '#1a1c22');
    const onSurfaceVariant = token('--on-surface-variant', '#44474f');
    const tertiary = token('--on-tertiary-container', '#b56a00');
    const outline = token('--outline-variant', '#c4c7d0');
    const laneFill = token('--lane-fill', '#e9f0fc');
    const laneHeaderFill = token('--lane-header-fill', '#dbe7fb');
    const laneStroke = token('--lane-stroke', '#6f87a8');
    const poolFill = token('--pool-fill', '#f4f7ff');
    const poolStroke = token('--pool-stroke', '#9aa8bf');

    const diagram = new go.Diagram(div);

    const getNodeType = (node: go.Node | null): string => {
      if (!node) {
        return '';
      }

      const data = node.data as Record<string, unknown>;
      const type = data['type'];
      return typeof type === 'string' ? type : '';
    };

    const getDecisionType = (node: go.Node | null): string => {
      if (!node) {
        return '';
      }

      const data = node.data as Record<string, unknown>;
      const decisionType = data['decisionType'];
      return typeof decisionType === 'string' ? decisionType : '';
    };

    const countOutgoingLinks = (node: go.Node | null): number => {
      if (!node) {
        return 0;
      }

      return node.findLinksOutOf().count;
    };

    const countIncomingLinks = (node: go.Node | null): number => {
      if (!node) {
        return 0;
      }

      return node.findLinksInto().count;
    };

    const validateCycleLink = (fromNode: go.Node, toNode: go.Node): boolean => {
      if (fromNode === toNode) {
        const data = fromNode.data as Record<string, unknown>;
        return data['allowSelfLoop'] === true;
      }

      return true;
    };

    const isInsideLane = (node: go.Node): boolean => {
      const lane = node.containingGroup;
      return lane instanceof go.Group && lane.category === 'Lane';
    };

    const linkValidation = (
      fromNode: go.Node | null,
      _fromPort: go.GraphObject | null,
      toNode: go.Node | null,
      _toPort: go.GraphObject | null,
      _link?: go.Link | null,
    ): boolean => {
      if (!fromNode || !toNode) {
        return false;
      }

      if (!validateCycleLink(fromNode, toNode)) {
        return false;
      }

      const fromType = getNodeType(fromNode);
      const toType   = getNodeType(toNode);
      const outgoing = countOutgoingLinks(fromNode);
      const toIncoming = countIncomingLinks(toNode);

      // START nunca puede ser destino de ningún link.
      if (toType === 'START') {
        return false;
      }

      // END nunca puede ser origen de ningún link.
      if (fromType === 'END') {
        return false;
      }

      // ACTION: solo permite 1 salida (múltiples entradas son válidas).
      if (fromType === 'ACTION') {
        return outgoing < 1;
      }

      // START: solo 1 salida, 0 entradas (ya bloqueado arriba como destino).
      if (fromType === 'START') {
        return outgoing < 1;
      }

      // DECISION: CONDITIONAL limita a 2 salidas; LOOP sin límite en este validador.
      if (fromType === 'DECISION') {
        const decisionType = getDecisionType(fromNode);
        if (decisionType === 'CONDITIONAL') {
          return outgoing < 2;
        }

        return true;
      }

      if (fromType === 'PARALLEL') {
        return true;
      }

      return true;
    };


    const updateLinkingFeedback = (
      realNode: go.Node | null,
      realPort: go.GraphObject | null,
      tempNode: go.Node | null,
      tempPort: go.GraphObject | null,
      toEnd: boolean,
    ): void => {
      const tool = diagram.toolManager.linkingTool;
      const fromNode = toEnd ? tool.originalFromNode : realNode;
      const fromPort = toEnd ? tool.originalFromPort : realPort;
      const toNode = toEnd ? realNode : tool.originalToNode;
      const toPort = toEnd ? realPort : tool.originalToPort;
      const isValid = !!fromNode && !!toNode && !!fromPort && !!toPort && linkValidation(fromNode, fromPort, toNode, toPort);

      diagram.currentCursor = isValid ? 'copy' : 'not-allowed';
      const tempPath = tool.temporaryLink.path;
      if (tempPath) {
        tempPath.stroke = isValid ? '#0c8f5b' : '#bb1616';
        tempPath.strokeWidth = 2.5;
      }

      if (tempNode && tempPort) {
        tempNode.opacity = isValid ? 1 : 0.85;
      }
    };

    const stayInGroup = (part: go.Part, pt: go.Point, _gridPt: go.Point): go.Point => {
      if (!(part instanceof go.Node)) {
        return pt;
      }

      const group = part.containingGroup;
      if (!group) {
        return pt;
      }

      const back = group.resizeObject;
      if (!back) {
        return pt;
      }

      const bounds = back.getDocumentBounds();
      const partBounds = part.actualBounds;
      const location = part.location;
      const placeholder = group.placeholder;
      const margin = placeholder
        ? (placeholder.padding instanceof go.Margin ? placeholder.padding : new go.Margin(placeholder.padding))
        : new go.Margin(0);

      const x = Math.max(bounds.x + margin.left, Math.min(pt.x, bounds.right - margin.right - partBounds.width - 1)) + (location.x - partBounds.x);
      const y = Math.max(bounds.y + margin.top, Math.min(pt.y, bounds.bottom - margin.bottom - partBounds.height - 1)) + (location.y - partBounds.y);
      return new go.Point(x, y);
    };

    diagram.initialAutoScale = go.Diagram.Uniform;
    diagram.allowDrop = true;
    diagram.allowResize = true;
    diagram.model = new go.GraphLinksModel({
      nodeKeyProperty: 'id',
      nodeGroupKeyProperty: 'group',
      linkKeyProperty: 'id',
      linkFromKeyProperty: 'sourceNodeId',
      linkToKeyProperty: 'targetNodeId',
    });
    diagram.undoManager.isEnabled = true;
    diagram.toolManager.draggingTool.isGridSnapEnabled = true;
    diagram.toolManager.resizingTool = new LaneResizingTool();
    diagram.layout = new PoolLayout();
    diagram.commandHandler = new BpmCommandHandler();
    diagram.toolManager.linkingTool.linkValidation = linkValidation;
    diagram.toolManager.relinkingTool.linkValidation = linkValidation;
    diagram.toolManager.linkingTool.portTargeted = updateLinkingFeedback;
    diagram.toolManager.relinkingTool.portTargeted = updateLinkingFeedback;

    // Persist geometry for the full pool on lane resize.
    // PoolLayout can reposition sibling lanes; persisting all lane size+loc
    // avoids stale snapshots where only the actively resized lane is updated.
    diagram.addDiagramListener('PartResized', (event) => {
      const lane = event.subject.part;
      if (!(lane instanceof go.Group) || lane.category !== 'Lane') {
        return;
      }

      const pool = lane.containingGroup;
      const lanes: go.Group[] = [];
      if (pool instanceof go.Group && pool.category === 'Pool') {
        pool.memberParts.each((member) => {
          if (member instanceof go.Group && member.category === 'Lane') {
            lanes.push(member);
          }
        });
      } else {
        lanes.push(lane);
      }

      const model = diagram.model as go.GraphLinksModel;
      model.startTransaction('persist-lane-size');
      for (const currentLane of lanes) {
        const nextWidth = Math.max(MINLENGTH, toFinite(currentLane.actualBounds.width, MINLENGTH));
        const nextHeight = Math.max(MINBREADTH, toFinite(currentLane.actualBounds.height, MINBREADTH));
        persistLaneSize(model, currentLane.data, nextWidth, nextHeight);
        model.setDataProperty(currentLane.data, 'loc', go.Point.stringify(currentLane.location));
      }
      model.commitTransaction('persist-lane-size');
    });

    const enforceConditionalLinkLabels = (link: go.Link): void => {
      if (!(link instanceof go.Link)) {
        return;
      }

      const fromNode = link.fromNode;
      if (!fromNode || getNodeType(fromNode) !== 'DECISION' || getDecisionType(fromNode) !== 'CONDITIONAL') {
        return;
      }

      const outgoingLinks: go.Link[] = [];
      fromNode.findLinksOutOf().each((item) => outgoingLinks.push(item));
      if (outgoingLinks.length > 2) {
        const model = diagram.model as go.GraphLinksModel;
        model.startTransaction('enforce-conditional-max-2-links');
        model.removeLinkData(link.data);
        model.commitTransaction('enforce-conditional-max-2-links');
        return;
      }

      const model = diagram.model as go.GraphLinksModel;
      const normalizeCondition = (raw: unknown): 'SI' | 'NO' | null => {
        if (typeof raw !== 'string') {
          return null;
        }

        const normalized = raw.trim().toUpperCase();
        if (normalized === 'SI') {
          return 'SI';
        }
        if (normalized === 'NO') {
          return 'NO';
        }
        return null;
      };

      const occupied = new Set<'SI' | 'NO'>();
      model.startTransaction('set-conditional-edge-label');
      for (const outgoing of outgoingLinks) {
        const current = normalizeCondition(
          typeof outgoing.data?.['label'] === 'string'
            ? outgoing.data['label']
            : (typeof outgoing.data?.['text'] === 'string'
              ? outgoing.data['text']
              : outgoing.data?.['condition']),
        );
        if (current && outgoing !== link) {
          occupied.add(current);
        }

        if (current && outgoing.data?.['condition'] !== current) {
          model.setDataProperty(outgoing.data, 'condition', current);
        }
        if (current && outgoing.data?.['label'] !== current) {
          model.setDataProperty(outgoing.data, 'label', current);
        }
        if (current && outgoing.data?.['text'] !== current) {
          model.setDataProperty(outgoing.data, 'text', current);
        }
      }

      const nextCondition = occupied.has('SI') ? 'NO' : 'SI';
      model.setDataProperty(link.data, 'condition', nextCondition);
      model.setDataProperty(link.data, 'label', nextCondition);
      model.setDataProperty(link.data, 'text', nextCondition);
      model.commitTransaction('set-conditional-edge-label');
    };

    diagram.addDiagramListener('LinkDrawn', (event) => {
      const link = event.subject;
      if (!(link instanceof go.Link)) {
        return;
      }

      enforceConditionalLinkLabels(link);
    });

    diagram.addDiagramListener('LinkRelinked', (event) => {
      const link = event.subject;
      if (!(link instanceof go.Link)) {
        return;
      }

      enforceConditionalLinkLabels(link);
    });

    diagram.mouseDragOver = (event) => {
      const hasInvalid = event.diagram.selection.any((part) => part instanceof go.Node && !(part instanceof go.Group) && !isInsideLane(part));
      if (hasInvalid) {
        event.diagram.currentCursor = 'not-allowed';
      }
    };

    diagram.mouseDrop = (event) => {
      const hasInvalid = event.diagram.selection.any((part) => part instanceof go.Node && !(part instanceof go.Group) && !isInsideLane(part));
      if (hasInvalid) {
        event.diagram.currentTool.doCancel();
      }
    };

    const groupStyle = (group: go.Group): void => {
      group.layerName = '';
      group.background = 'transparent';
      group.movable = true;
      group.copyable = false;
      group.avoidable = false;
      // Ensure groups render deterministically even when loc is missing/legacy.
      // Pool/Lane geometry is persisted; when absent we still need a stable origin.
      group.locationSpot = go.Spot.TopLeft;
      group.minLocation = new go.Point(NaN, -Infinity);
      group.maxLocation = new go.Point(NaN, Infinity);
      group.bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify);
    };

    diagram.groupTemplateMap.add(
      'Lane',
      new go.Group('Vertical')
        .apply(groupStyle)
        .set({
          isSubGraphExpanded: true,
          selectable: true,
          movable: false,
          background: 'rgba(0,0,0,0.001)',
          selectionObjectName: 'SHAPE',
          selectionAdorned: true,
          resizable: true,
          resizeCellSize: new go.Size(8, 8),
          resizeObjectName: 'SHAPE',
          computesBoundsAfterDrag: true,
          computesBoundsIncludingLinks: false,
          computesBoundsIncludingLocation: true,
          handlesDragDropForMembers: true,
          // Prevent collapsing the swimlane under any circumstance.
          // If isSubGraphExpanded is set to false for any reason (keyboard shortcuts,
          // programmatic calls, etc.), immediately revert it to keep the lane always open.
          subGraphExpandedChanged: (group: go.Group) => {
            if (!group.isSubGraphExpanded) {
              group.diagram?.commit(() => {
                group.isSubGraphExpanded = true;
              }, 'force-expand-lane');
            }
          },
          mouseDrop: (event, laneObj) => {
            const lane = laneObj.part;
            if (!(lane instanceof go.Group)) {
              event.diagram.currentTool.doCancel();
              return;
            }

            const valid = event.diagram.selection.all((part) => !(part instanceof go.Group));
            if (!valid) {
              event.diagram.currentTool.doCancel();
              return;
            }

            const ok = lane.addMembers(event.diagram.selection, true);
            if (!ok) {
              event.diagram.currentTool.doCancel();
            }
          },
        })
        .add(
          new go.Panel('Horizontal', {
            name: 'HEADER',
            angle: 0,
            alignment: go.Spot.Left,
            background: laneHeaderFill,
          })
            .add(
              new go.Panel('Horizontal', {
                margin: new go.Margin(4, 8),
              })
                .add(
                  new go.Shape('Diamond', {
                    width: 8,
                    height: 8,
                    fill: surfaceLowest,
                    margin: new go.Margin(0, 4, 0, 0),
                  }),
                  new go.TextBlock({
                    font: '600 13px Inter, sans-serif',
                    margin: new go.Margin(0, 0, 0, 2),
                    stroke: onSurface,
                  }).bind(
                    new go.Binding('text', '', (_: unknown, obj: go.GraphObject): string => {
                      const data = obj.part?.data as Record<string, unknown> | undefined;
                      const departmentId = typeof data?.['departmentId'] === 'string' ? data['departmentId'] : null;
                      const fallback = typeof data?.['label'] === 'string' ? data['label'] : '';
                      const modelData = obj.part?.diagram?.model?.modelData as Record<string, unknown> | undefined;
                      const catalog = modelData?.['departmentCatalog'] as Record<string, string> | undefined;
                      if (departmentId && catalog && typeof catalog[departmentId] === 'string' && catalog[departmentId].trim().length > 0) {
                        return catalog[departmentId];
                      }
                      return fallback;
                    }),
                  ),
                ),
            ),
          new go.Panel('Auto')
            .add(
              new go.Shape('Rectangle', {
                name: 'SHAPE',
                fill: laneFill,
                stroke: laneStroke,
                strokeWidth: 1.8,
                minSize: new go.Size(MINLENGTH, MINBREADTH),
                cursor: 'default',
              })
                // desiredSize binding on the Shape (not the Group) is what GoJS
                // actually honours inside Panel('Auto'). The width/height bindings
                // were silently ignored because Auto sizes from content outward.
                .bind(
                  new go.Binding(
                    'desiredSize',
                    'size',
                    (value: unknown): go.Size => parseSizeSafe(value),
                  ).makeTwoWay((size: go.Size): string => stringifySizeSafe(size)),
                ),
              new go.Placeholder({
                padding: 12,
                alignment: go.Spot.TopLeft,
              }),
            ),
        ),
    );

    diagram.groupTemplateMap.get('Lane')!.resizeAdornmentTemplate =
      new go.Adornment('Spot')
        .add(
          new go.Placeholder(),
          new go.Shape({
            name: 'LENGTH',
            alignment: go.Spot.Right,
            desiredSize: new go.Size(14, 84),
            fill: '#a9dcff',
            stroke: '#2d85bd',
            strokeWidth: 1.4,
            cursor: 'col-resize',
          }),
          new go.Shape({
            name: 'BREADTH',
            alignment: go.Spot.Bottom,
            desiredSize: new go.Size(84, 14),
            fill: '#a9dcff',
            stroke: '#2d85bd',
            strokeWidth: 1.4,
            cursor: 'row-resize',
          }),
        );

    diagram.groupTemplateMap.add(
      'Pool',
      new go.Group('Auto')
        .apply(groupStyle)
        .set({
          selectable: false,
          movable: false,
          copyable: false,
          layout: new PoolLayout(),
        })
        .add(
          new go.Shape({
            fill: poolFill,
            stroke: poolStroke,
            strokeWidth: 1.2,
          }),
          new go.Placeholder(),
        ),
    );

    const createNodeTemplate = (
      shapeName: go.Shape['figure'],
      config: {
        fromLinkable: boolean;
        toLinkable: boolean;
        desiredSize?: go.Size;
        minSize?: go.Size;
      },
    ): go.Node => {
      const makePort = (id: string, spot: go.Spot): go.Shape => {
        return new go.Shape('Circle', {
          portId: id,
          alignment: spot,
          alignmentFocus: spot,
          fromSpot: spot,
          toSpot: spot,
          fromLinkable: config.fromLinkable,
          toLinkable: config.toLinkable,
          fill: 'rgba(0,0,0,0)',
          stroke: null,
          desiredSize: new go.Size(12, 12),
          cursor: 'crosshair',
        });
      };

      const shapeConfig: {
        stroke: string;
        strokeWidth: number;
        fill: string;
        minSize: go.Size;
        desiredSize?: go.Size;
      } = {
        stroke: outline,
        strokeWidth: 1.2,
        fill: surfaceLowest,
        minSize: new go.Size(120, 52),
      };

      if (config.minSize instanceof go.Size) {
        shapeConfig.minSize = config.minSize;
      }

      if (config.desiredSize instanceof go.Size) {
        shapeConfig.desiredSize = config.desiredSize;
      }

      return new go.Node('Spot', {
        locationSpot: go.Spot.Center,
        cursor: 'pointer',
        fromLinkable: false,
        toLinkable: false,
        dragComputation: stayInGroup,
      })
        .bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify)
        .add(
          new go.Panel('Auto')
            .add(
              new go.Shape(shapeName, shapeConfig),
              new go.TextBlock({
                margin: 10,
                font: '600 12px Inter, sans-serif',
                stroke: onSurface,
                editable: false,
                textAlign: 'center',
              }).bindTwoWay('text', 'label'),
            ),
          makePort('T', go.Spot.Top),
          makePort('R', go.Spot.Right),
          makePort('B', go.Spot.Bottom),
          makePort('L', go.Spot.Left),
        );
    };

    const createTerminatorTemplate = (config: { fromLinkable: boolean; toLinkable: boolean; deletable?: boolean }): go.Node => {
      const makePort = (id: string, spot: go.Spot): go.Shape => {
        return new go.Shape('Circle', {
          portId: id,
          alignment: spot,
          alignmentFocus: spot,
          fromSpot: spot,
          toSpot: spot,
          fromLinkable: config.fromLinkable,
          toLinkable: config.toLinkable,
          fill: 'rgba(0,0,0,0)',
          stroke: null,
          desiredSize: new go.Size(12, 12),
          cursor: 'crosshair',
        });
      };

      return new go.Node('Vertical', {
        locationSpot: go.Spot.Center,
        cursor: 'pointer',
        fromLinkable: false,
        toLinkable: false,
        deletable: config.deletable !== false, // false solo si se pasa explícitamente false
        dragComputation: stayInGroup,
      })
        .bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify)
        .add(
          new go.Panel('Spot')
            .add(
              new go.Shape('Circle', {
                stroke: outline,
                strokeWidth: 1.2,
                fill: surfaceLowest,
                minSize: new go.Size(40, 40),
                desiredSize: new go.Size(40, 40),
              }),
              makePort('T', go.Spot.Top),
              makePort('R', go.Spot.Right),
              makePort('B', go.Spot.Bottom),
              makePort('L', go.Spot.Left),
            ),
          new go.TextBlock({
            margin: new go.Margin(4, 0, 0, 0),
            font: '600 11px Inter, sans-serif',
            stroke: onSurface,
            editable: false,
            textAlign: 'center',
          }).bindTwoWay('text', 'label'),
        );
    };

    const createBarNodeTemplate = (config: { fromLinkable: boolean; toLinkable: boolean }): go.Node => {
      const makePort = (id: string, spot: go.Spot): go.Shape => {
        return new go.Shape('Circle', {
          portId: id,
          alignment: spot,
          alignmentFocus: spot,
          fromSpot: spot,
          toSpot: spot,
          fromLinkable: config.fromLinkable,
          toLinkable: config.toLinkable,
          fill: 'rgba(0,0,0,0)',
          stroke: null,
          desiredSize: new go.Size(12, 12),
          cursor: 'crosshair',
        });
      };

      return new go.Node('Spot', {
        locationSpot: go.Spot.Center,
        cursor: 'pointer',
        fromLinkable: false,
        toLinkable: false,
        dragComputation: stayInGroup,
      })
        .bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify)
        .add(
          new go.Panel('Auto')
            .add(
              new go.Shape('Rectangle', {
                stroke: outline,
                strokeWidth: 1.2,
                fill: surfaceLow,
                minSize: new go.Size(120, 12),
                desiredSize: new go.Size(120, 12),
              }),
              new go.TextBlock({
                margin: 2,
                font: '600 10px Inter, sans-serif',
                stroke: onSurfaceVariant,
                editable: false,
                textAlign: 'center',
              }).bindTwoWay('text', 'label'),
            ),
          makePort('T', go.Spot.Top),
          makePort('R', go.Spot.Right),
          makePort('B', go.Spot.Bottom),
          makePort('L', go.Spot.Left),
        );
    };

    diagram.nodeTemplateMap.add('ACTION', createNodeTemplate('RoundedRectangle', { fromLinkable: true, toLinkable: true }));
    diagram.nodeTemplateMap.add('DECISION', createNodeTemplate('Diamond', { fromLinkable: true, toLinkable: true, desiredSize: new go.Size(110, 84) }));
    diagram.nodeTemplateMap.add('PARALLEL', createNodeTemplate('Rectangle', { fromLinkable: true, toLinkable: true }));
    diagram.nodeTemplateMap.add('FORK', createBarNodeTemplate({ fromLinkable: true, toLinkable: true }));
    diagram.nodeTemplateMap.add('JOIN', createBarNodeTemplate({ fromLinkable: true, toLinkable: true }));
    // START y END son nodos de ciclo de vida del diagrama: nunca deben poder borrarse.
    diagram.nodeTemplateMap.add('START', createTerminatorTemplate({ fromLinkable: true, toLinkable: false, deletable: false }));
    diagram.nodeTemplateMap.add('END', createTerminatorTemplate({ fromLinkable: false, toLinkable: true, deletable: false }));

    diagram.linkTemplate = new go.Link({
      routing: go.Routing.AvoidsNodes,
      curve: go.Curve.Bezier,
      corner: 12,
      relinkableFrom: true,
      relinkableTo: true,
    })
      .add(new go.Shape({ stroke: outline, strokeWidth: 2 }))
      .add(new go.Shape({ toArrow: 'Standard', stroke: null, fill: outline }))
      .add(
        new go.Panel('Auto')
          .add(
            new go.Shape('RoundedRectangle', {
              fill: surfaceLow,
              stroke: null,
            }),
            new go.TextBlock({
              margin: new go.Margin(3, 6, 3, 6),
              font: '600 11px Inter, sans-serif',
              stroke: onSurfaceVariant,
              editable: false,
            }).bindTwoWay('text', 'label'),
          )
          .bind(new go.Binding('visible', 'label', (value: unknown): boolean => {
            return typeof value === 'string' && value.trim().length > 0;
          })),
      );

    if (diagram.div) {
      diagram.div.style.background = surface;
    }

    return diagram;
  });
}
