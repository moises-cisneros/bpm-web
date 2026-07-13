import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../../../core/auth/auth.service';
import { DiagramWsService, type CollaboratorPresence } from '../../services/diagram-ws.service';

@Component({
  standalone: true,
  selector: 'app-collaboration-indicator',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="presence-bar" aria-label="Colaboradores conectados">
      @if (collaborators().length === 0) {
        <span class="solo">Solo tú</span>
      } @else {
        @for (user of collaborators(); track user.userId) {
          <span class="avatar" [style.background]="user.color" [title]="user.userName">
            {{ initials(user.userName) }}
          </span>
        }
      }
    </section>
  `,
  styles: [`
    .presence-bar { display: flex; align-items: center; gap: 6px; }
    .solo { font-size: 0.8rem; color: var(--on-surface-variant); font-family: Inter, sans-serif; }
    .avatar {
      width: 28px; height: 28px; border-radius: 50%;
      display: inline-flex; align-items: center; justify-content: center;
      color: var(--surface-container-lowest); font-size: 0.7rem; font-weight: 600;
      font-family: Inter, sans-serif;
    }
  `],
})
export class CollaborationIndicatorComponent implements OnInit {
  private readonly ws = inject(DiagramWsService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  @Input({ required: true }) policyId!: string;

  readonly collaborators = signal<CollaboratorPresence[]>([]);

  ngOnInit(): void {
    const currentUser = this.auth.currentUser();
    if (currentUser) {
      this.ws.publishPresence(this.policyId, this.auth.getCurrentUserId(), currentUser.fullName);
    }

    this.ws.onPresenceChanges(this.policyId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((list) => {
        const enriched = list.map((entry, index) => ({
          ...entry,
          color: entry.color || this.ws.assignPresenceColor(index),
        }));
        this.collaborators.set(enriched);
      });

    this.ws.onDiagramChanges(this.policyId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event.userId && event.userName) {
          const existing = this.collaborators();
          if (!existing.some((c) => c.userId === event.userId)) {
            this.collaborators.set([
              ...existing,
              {
                userId: event.userId,
                userName: event.userName,
                color: this.ws.assignPresenceColor(existing.length),
              },
            ]);
          }
        }
      });
  }

  initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
}
