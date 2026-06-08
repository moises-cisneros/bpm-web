import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({ providedIn: 'root' })
export class ConfirmationDialogService {
  async confirmDelete(entityName: string): Promise<boolean> {
    const result = await Swal.fire({
      title: `¿Eliminar ${entityName}?`,
      text: 'Esta acción no se puede deshacer.',
      icon: 'warning',
      iconColor: 'var(--error)',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--error)',
      cancelButtonColor: 'var(--on-surface-variant)',
      background: 'var(--surface-container-lowest)',
      color: 'var(--on-surface)',
    });
    return result.isConfirmed;
  }

  async confirmImpactChange(message: string): Promise<boolean> {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Cambio con impacto',
      text: message,
      showCancelButton: true,
      confirmButtonText: 'Sí, continuar',
      cancelButtonText: 'Cancelar',
      background: 'var(--surface-container-lowest)',
      color: 'var(--on-surface)',
      confirmButtonColor: 'var(--primary)',
    });
    return result.isConfirmed;
  }

  async warnMissingData(title: string, userFacingItems: string[]): Promise<void> {
    await Swal.fire({
      icon: 'warning',
      title,
      html: `<p>Completa la configuración antes de continuar.</p>
<ul style="text-align:left;margin:8px 0 0;padding-left:18px;">
  ${userFacingItems.map((e) => `<li>${this.escapeHtml(e)}</li>`).join('')}
</ul>`,
      confirmButtonText: 'Entendido',
      background: 'var(--surface-container-lowest)',
      color: 'var(--on-surface)',
      confirmButtonColor: 'var(--primary)',
    });
  }

  showToast(message: string, type: 'success' | 'error' | 'info' | 'warning'): void {
    void Swal.fire({
      title: message,
      icon: type,
      toast: true,
      position: 'top-end',
      timer: 4000,
      timerProgressBar: true,
      showConfirmButton: false,
      background: 'var(--surface-container-lowest)',
      color: 'var(--on-surface)',
    });
  }

  toastSuccess(message: string): void {
    this.showToast(message, 'success');
  }

  toastError(message: string): void {
    this.showToast(message, 'error');
  }

  private escapeHtml(input: string): string {
    return input
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
