# ARCHITECTURE.md — Diseño Técnico (architect-flow)

Fuente de verdad para decisiones de arquitectura del frontend. Convenciones de código en `CLAUDE.md`. Reglas del agente en `AGENTS.md`. Principios visuales en `Design.md`.

---

## 1. Integración de GoJS con Angular — Sin Romper Change Detection

### 1.1 El Problema

GoJS mantiene su propio modelo de datos (`go.Model`) y ciclo de render completamente ajeno a Angular. Si se manipula el diagrama dentro de la zona de Angular, cada evento de GoJS (mouse, drag, selección) dispara la detección de cambios de Angular innecesariamente.

### 1.2 Solución: Inicialización Fuera de NgZone

El diagrama se crea y toda su interacción se maneja **fuera de la zona de Angular** usando `NgZone.runOutsideAngular()`. Solo se entra a la zona cuando un cambio del diagrama debe actualizar el estado del componente.

```typescript
// features/policy-designer/canvas/canvas.component.ts
@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #diagramDiv class="diagram-host"></div>`,
})
export class CanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild("diagramDiv", { static: true }) diagramRef!: ElementRef<HTMLDivElement>;

  private readonly zone = inject(NgZone);
  private readonly diagramService = inject(DiagramService);
  private diagram!: go.Diagram;

  ngAfterViewInit(): void {
    // ⚠️ Todo lo de GoJS vive fuera de NgZone
    this.zone.runOutsideAngular(() => {
      this.diagram = this.diagramService.createDiagram(this.diagramRef.nativeElement);

      // Escuchar cambios del usuario en el diagrama
      this.diagram.addModelChangedListener((e) => {
        if (!e.isTransactionFinished) return;
        // Entrar a la zona SOLO para actualizar el estado Angular
        this.zone.run(() => {
          this.diagramService.onLocalChange(e.model!.toJson());
        });
      });
    });
  }

  // API pública para que servicios externos apliquen cambios al diagrama
  applyExternalChanges(modelJson: string): void {
    this.zone.runOutsideAngular(() => {
      go.Model.applyIncrementalJson(this.diagram.model, JSON.parse(modelJson));
    });
  }
}
```

### 1.3 `DiagramService` y `gojs-config/`

La carpeta `gojs-config/` (ver estructura en `CLAUDE.md §1`) contiene toda la configuración declarativa de GoJS:

- `diagram-factory.ts`: Crea la instancia `go.Diagram` con propiedades globales (fondo, grid, undo manager).
- `node-templates.ts`: Define los templates visuales para cada tipo de nodo (`ACTION`, `DECISION`, `START`, `END`). Los estilos deben seguir `Design.md` (sin líneas pesadas, paleta tonal).
- `swimlane-layout.ts`: Configura el layout `go.SwimLaneLayout` para las calles de departamento.

`DiagramService` es el único lugar desde donde se llama a `gojs-config/`. Ningún componente importa `gojs-config/` directamente.

---

## 2. Sincronización en Tiempo Real con RxStomp

### 2.1 Canales STOMP

Corresponden a los canales definidos en `flow-backend/specs/ARCHITECTURE.md §2`:

| Canal                            | Dirección   | Propósito                       |
| -------------------------------- | ----------- | ------------------------------- |
| `/topic/diagram/{policyId}`      | Suscripción | Recibir cambios de otros admins |
| `/app/diagram/{policyId}/update` | Publicación | Enviar cambios propios          |

### 2.2 `DiagramSyncService` — Fusión de Cambios

El problema central es evitar bucles: cuando llega un cambio del socket, aplicarlo al diagrama dispararía el `ModelChangedListener`, que lo reenviaría al socket, creando un ciclo infinito.

La solución es un flag `isApplyingRemoteChange` que suspende la publicación saliente mientras se aplica un cambio entrante.

```typescript
// core/stomp/diagram-sync.service.ts
@Injectable({ providedIn: "root" })
export class DiagramSyncService {
  private readonly stomp = inject(StompService);
  private isApplyingRemote = false;

  // Stream de cambios entrantes del socket, ya parseados
  readonly remoteChanges$ = (policyId: string) =>
    this.stomp.watch(`/topic/diagram/${policyId}`).pipe(
      map((msg) => JSON.parse(msg.body) as DiagramPatch),
      // Ignorar mensajes propios (el backend los reenvía con el senderId)
      filter((patch) => patch.senderId !== this.stomp.clientId),
      takeUntilDestroyed(),
    );

  applyRemoteChange(canvas: CanvasComponent, patch: DiagramPatch): void {
    this.isApplyingRemote = true;
    canvas.applyExternalChanges(patch.modelJson);
    this.isApplyingRemote = false;
  }

  publishLocalChange(policyId: string, modelJson: string): void {
    if (this.isApplyingRemote) return; // 🛑 Rompe el ciclo
    this.stomp.publish({
      destination: `/app/diagram/${policyId}/update`,
      body: JSON.stringify({ modelJson, senderId: this.stomp.clientId }),
    });
  }
}
```

### 2.3 Composición en `PolicyDesignerComponent`

El componente padre orquesta el canvas y el sync service sin que ninguno conozca al otro directamente.

```typescript
// features/policy-designer/policy-designer.component.ts
export class PolicyDesignerComponent implements OnInit {
  @ViewChild(CanvasComponent) canvas!: CanvasComponent;

  private readonly sync = inject(DiagramSyncService);
  private readonly route = inject(ActivatedRoute);
  readonly policyId = this.route.snapshot.params["id"];

  ngOnInit(): void {
    // Suscribir cambios remotos y aplicarlos al canvas
    this.sync.remoteChanges$(this.policyId).subscribe((patch) => {
      this.sync.applyRemoteChange(this.canvas, patch);
    });
  }

  // Llamado por el canvas cuando el usuario hace un cambio
  onLocalDiagramChange(modelJson: string): void {
    this.sync.publishLocalChange(this.policyId, modelJson);
  }
}
```

---

## 3. Comunicación AI Chat → Canvas

### 3.1 Flujo

```
AiChatComponent
  → POST /api/ai/diagram-command (prompt del usuario)
  ← { commandType, payload }   (instrucción estructurada del backend)
  → DiagramCommandService.execute(command)
  → CanvasComponent.applyExternalChanges(newModelJson)
```

### 3.2 `DiagramCommandService`

Traduce las instrucciones del backend (JSON estructurado) en operaciones sobre el modelo de GoJS. Opera siempre fuera de NgZone (ver §1.2).

```typescript
// core/api/diagram-command.service.ts
@Injectable({ providedIn: "root" })
export class DiagramCommandService {
  private readonly zone = inject(NgZone);

  execute(diagram: go.Diagram, command: DiagramCommand): void {
    this.zone.runOutsideAngular(() => {
      diagram.model.startTransaction("ai-command");
      switch (command.type) {
        case "ADD_NODE":
          this.addNode(diagram, command.payload);
          break;
        case "ADD_EDGE":
          this.addEdge(diagram, command.payload);
          break;
        case "DELETE_NODE":
          this.deleteNode(diagram, command.payload);
          break;
        case "MOVE_NODE":
          this.moveNode(diagram, command.payload);
          break;
      }
      diagram.model.commitTransaction("ai-command");
    });
    // El ModelChangedListener del canvas detectará el commit y publicará vía STOMP
  }

  private addNode(diagram: go.Diagram, payload: AddNodePayload): void {
    (diagram.model as go.GraphLinksModel).addNodeData({
      key: payload.id,
      text: payload.label,
      category: payload.nodeType, // 'ACTION' | 'DECISION' | 'START' | 'END'
      group: payload.swimlaneId, // parentId de la Calle
      loc: payload.position,
    });
  }
  // ... addEdge, deleteNode, moveNode siguen el mismo patrón
}
```

### 3.3 Contrato de Comandos del Backend

```typescript
// shared/models/diagram-command.model.ts
export type CommandType = "ADD_NODE" | "ADD_EDGE" | "DELETE_NODE" | "MOVE_NODE";

export interface DiagramCommand {
  type: CommandType;
  payload: AddNodePayload | AddEdgePayload | DeleteNodePayload | MoveNodePayload;
}

export interface AddNodePayload {
  id: string;
  label: string;
  nodeType: "ACTION" | "DECISION" | "START" | "END";
  swimlaneId: string;
  position: string; // formato GoJS: "x y"
}
```

### 3.4 `AiChatComponent` — Aislamiento

El componente de chat no conoce GoJS ni `DiagramCommandService` directamente. Emite un `Output` con el comando recibido del backend, y `PolicyDesignerComponent` lo delega al servicio. Esto mantiene el chat como un componente de UI puro.

```typescript
// features/policy-designer/ai-chat/ai-chat.component.ts
export class AiChatComponent {
  @Output() commandReceived = new EventEmitter<DiagramCommand>();

  private readonly api = inject(ApiService);
  readonly prompt = signal("");

  sendPrompt(): void {
    this.api.post<DiagramCommand>("/ai/diagram-command", { prompt: this.prompt() }).subscribe((command) => this.commandReceived.emit(command));
  }
}
```
