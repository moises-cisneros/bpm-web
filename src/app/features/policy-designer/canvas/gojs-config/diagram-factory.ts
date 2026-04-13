import { NgZone } from '@angular/core';
import * as go from 'gojs';

const MINLENGTH = 280;
const MINBREADTH = 120;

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
  override computeMinSize(): go.Size {
    const lane = this.adornedObject?.part;
    if (!(lane instanceof go.Group)) {
      return super.computeMinSize();
    }

    const minSize = computeMinLaneSize(lane);
    const handle = this.handle;
    const isLengthening = handle?.alignment.equals(go.Spot.Right) ?? false;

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

    const handle = this.handle;
    const isLengthening = handle?.alignment.equals(go.Spot.Right) ?? false;

    if (isLengthening) {
      lane.containingGroup?.memberParts.each((memberLane) => {
        if (!(memberLane instanceof go.Group)) {
          return;
        }

        const shape = memberLane.resizeObject;
        if (shape) {
          shape.width = newRect.width;
        }
      });
    } else {
      super.resize(newRect);
    }

    const diagram = this.diagram;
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

export function initDiagram(zone: NgZone, div: HTMLDivElement): go.Diagram {
  return zone.runOutsideAngular(() => {
    const parseSizeSafe = (value: unknown): go.Size => {
      if (value instanceof go.Size) {
        return value;
      }
      if (typeof value === 'string' && value.trim()) {
        try {
          return go.Size.parse(value);
        } catch {
          return new go.Size(NaN, NaN);
        }
      }
      if (value && typeof value === 'object') {
        const candidate = value as { width?: unknown; height?: unknown };
        const width = typeof candidate.width === 'number' ? candidate.width : NaN;
        const height = typeof candidate.height === 'number' ? candidate.height : NaN;
        return new go.Size(width, height);
      }
      return new go.Size(NaN, NaN);
    };

    const stringifySizeSafe = (size: go.Size): string => go.Size.stringify(size ?? new go.Size(NaN, NaN));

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

    const diagram = new go.Diagram(div);

    const getNodeType = (node: go.Node | null): string => {
      if (!node) {
        return '';
      }

      const data = node.data as Record<string, unknown>;
      const type = data['type'];
      return typeof type === 'string' ? type : '';
    };

    const countOutgoingLinks = (node: go.Node | null): number => {
      if (!node) {
        return 0;
      }

      return node.findLinksOutOf().count;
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

      const fromType = getNodeType(fromNode);
      const outgoing = countOutgoingLinks(fromNode);

      if (!validateCycleLink(fromNode, toNode)) {
        return false;
      }

      if (fromType === 'ACTION') {
        return outgoing < 1;
      }

      if (fromType === 'DECISION') {
        return outgoing < 2;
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
    diagram.toolManager.linkingTool.linkValidation = linkValidation;
    diagram.toolManager.relinkingTool.linkValidation = linkValidation;
    diagram.toolManager.linkingTool.portTargeted = updateLinkingFeedback;
    diagram.toolManager.relinkingTool.portTargeted = updateLinkingFeedback;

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
      group.layerName = 'Background';
      group.background = 'transparent';
      group.movable = true;
      group.copyable = false;
      group.avoidable = false;
      group.minLocation = new go.Point(NaN, -Infinity);
      group.maxLocation = new go.Point(NaN, Infinity);
      group.bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify);
    };

    diagram.groupTemplateMap.add(
      'Lane',
      new go.Group('Horizontal')
        .apply(groupStyle)
        .set({
          selectionObjectName: 'SHAPE',
          resizable: true,
          resizeObjectName: 'SHAPE',
          layout: new go.LayeredDigraphLayout({
            isInitial: false,
            isOngoing: false,
            direction: 0,
            columnSpacing: 16,
            layerSpacing: 16,
          }),
          computesBoundsAfterDrag: true,
          computesBoundsIncludingLinks: false,
          computesBoundsIncludingLocation: true,
          handlesDragDropForMembers: true,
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
        .bindTwoWay('isSubGraphExpanded', 'expanded')
        .add(
          new go.Panel('Horizontal', {
            name: 'HEADER',
            angle: 270,
            alignment: go.Spot.Center,
          })
            .add(
              new go.Panel('Horizontal')
                .bindObject('visible', 'isSubGraphExpanded')
                .add(
                  new go.Shape('Diamond', {
                    width: 8,
                    height: 8,
                    fill: surfaceLowest,
                  }),
                  new go.TextBlock({
                    font: '600 13px Inter, sans-serif',
                    margin: new go.Margin(2, 0, 0, 0),
                    stroke: onSurface,
                  }).bind('text', 'departmentName'),
                ),
              go.GraphObject.build('SubGraphExpanderButton', { margin: 5 }),
            ),
          new go.Panel('Auto')
            .add(
              new go.Shape('Rectangle', {
                name: 'SHAPE',
                fill: 'rgba(0,0,0,0)',
                stroke: outline,
                strokeWidth: 1.2,
                minSize: new go.Size(MINLENGTH, MINBREADTH),
              }).bindTwoWay('desiredSize', 'size', parseSizeSafe, stringifySizeSafe),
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
            alignment: go.Spot.Right,
            desiredSize: new go.Size(7, 50),
            fill: '#a9dcff',
            stroke: '#2d85bd',
            cursor: 'col-resize',
          }).bindObject('visible', '', (adornment) => {
            if (!adornment.adornedPart) {
              return false;
            }

            return adornment.adornedPart.isSubGraphExpanded;
          }),
          new go.Shape({
            alignment: go.Spot.Bottom,
            desiredSize: new go.Size(50, 7),
            fill: '#a9dcff',
            stroke: '#2d85bd',
            cursor: 'row-resize',
          }).bindObject('visible', '', (adornment) => {
            if (!adornment.adornedPart) {
              return false;
            }

            return adornment.adornedPart.isSubGraphExpanded;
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
            fill: 'rgba(0,0,0,0)',
            stroke: null,
          }),
          new go.Placeholder(),
        ),
    );

    const createNodeTemplate = (
      shapeName: go.Shape['figure'],
      config: { fromLinkable: boolean; toLinkable: boolean; desiredSize?: go.Size },
    ): go.Node => {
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

      if (config.desiredSize instanceof go.Size) {
        shapeConfig.desiredSize = config.desiredSize;
      }

      return new go.Node('Auto', {
        locationSpot: go.Spot.Center,
        cursor: 'pointer',
        fromLinkable: config.fromLinkable,
        toLinkable: config.toLinkable,
        dragComputation: stayInGroup,
      })
        .bindTwoWay('location', 'loc', go.Point.parse, go.Point.stringify)
        .add(
          new go.Shape(shapeName, shapeConfig),
          new go.TextBlock({
            margin: 10,
            font: '600 12px Inter, sans-serif',
            stroke: onSurface,
            editable: false,
            textAlign: 'center',
          }).bindTwoWay('text', 'label'),
        );
    };

    diagram.nodeTemplateMap.add('ACTION', createNodeTemplate('RoundedRectangle', { fromLinkable: true, toLinkable: true }));
    diagram.nodeTemplateMap.add('DECISION', createNodeTemplate('Diamond', { fromLinkable: true, toLinkable: true, desiredSize: new go.Size(110, 84) }));
    diagram.nodeTemplateMap.add('PARALLEL', createNodeTemplate('Rectangle', { fromLinkable: true, toLinkable: true }));
    diagram.nodeTemplateMap.add('START', createNodeTemplate('Circle', { fromLinkable: true, toLinkable: false, desiredSize: new go.Size(62, 62) }));
    diagram.nodeTemplateMap.add('END', createNodeTemplate('Circle', { fromLinkable: false, toLinkable: true, desiredSize: new go.Size(62, 62) }));

    diagram.linkTemplate = new go.Link({
      routing: go.Routing.AvoidsNodes,
      curve: go.Curve.Bezier,
      corner: 12,
      relinkableFrom: true,
      relinkableTo: true,
    })
      .bindTwoWay('from', 'sourceNodeId')
      .bindTwoWay('to', 'targetNodeId')
      .add(new go.Shape({ stroke: outline, strokeWidth: 2 }))
      .add(new go.Shape({ toArrow: 'Standard', stroke: null, fill: outline }));

    if (diagram.div) {
      diagram.div.style.background = surface;
    }

    return diagram;
  });
}
