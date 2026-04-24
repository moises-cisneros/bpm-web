import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({ providedIn: 'root' })
export class AlertsService {
  async confirmImpactChange(message: string): Promise<boolean> {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Cambio con impacto',
      text: message,
      showCancelButton: true,
      confirmButtonText: 'Sí, continuar',
      cancelButtonText: 'Cancelar',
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
    });
  }

  toastSuccess(message: string): void {
    void Swal.fire({
      toast: true,
      position: 'bottom-end',
      showConfirmButton: false,
      timer: 1800,
      timerProgressBar: true,
      icon: 'success',
      title: message,
    });
  }

  toastError(message: string): void {
    void Swal.fire({
      toast: true,
      position: 'bottom-end',
      showConfirmButton: false,
      timer: 2200,
      timerProgressBar: true,
      icon: 'error',
      title: message,
    });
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

