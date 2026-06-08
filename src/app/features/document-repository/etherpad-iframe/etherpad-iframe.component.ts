import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

@Component({
  standalone: true,
  selector: 'app-etherpad-iframe',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="iframe-container" [class.dark-theme]="isDarkTheme()">
      @if (loading()) {
        <div class="skeleton-loader accent-flow">
          <div class="skeleton-header"></div>
          <div class="skeleton-line" style="width: 90%;"></div>
          <div class="skeleton-line" style="width: 80%;"></div>
          <div class="skeleton-line" style="width: 95%;"></div>
          <div class="skeleton-line" style="width: 70%;"></div>
        </div>
      }
      <iframe
        #padIframe
        [src]="safeUrl()"
        [hidden]="loading()"
        (load)="onIframeLoad()"
        title="Editor Colaborativo Etherpad"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      ></iframe>
    </div>
  `,
  styles: [`
    .iframe-container {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 500px;
      border-radius: var(--radius-md, 8px);
      overflow: hidden;
      background: var(--surface-container, #f3f4f6);
    }
    
    iframe {
      width: 100%;
      height: 100%;
      min-height: 500px;
      border: none;
    }

    /* Skeletons */
    .skeleton-loader {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      height: 100%;
      position: absolute;
      top: 0;
      left: 0;
      background: var(--surface-container, #f3f4f6);
      z-index: 10;
    }

    .skeleton-header {
      height: 40px;
      background: var(--surface-container-highest, #e5e7eb);
      border-radius: var(--radius-sm, 4px);
      margin-bottom: 20px;
    }

    .skeleton-line {
      height: 16px;
      background: var(--surface-container-highest, #e5e7eb);
      border-radius: var(--radius-sm, 4px);
    }

    /* Accent flow animation */
    .accent-flow .skeleton-header,
    .accent-flow .skeleton-line {
      background: linear-gradient(90deg, 
        var(--surface-container-highest, #e5e7eb) 25%, 
        var(--surface-container-high, #d1d5db) 50%, 
        var(--surface-container-highest, #e5e7eb) 75%);
      background-size: 200% 100%;
      animation: skeleton-flow 1.5s infinite linear;
    }

    @keyframes skeleton-flow {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
  `],
})
export class EtherpadIframeComponent implements OnInit {
  private readonly sanitizer = inject(DomSanitizer);

  @Input({ required: true }) padUrl!: string;
  @Input() userName: string = 'Funcionario';
  @Input() readOnly: boolean = false;

  @ViewChild('padIframe') iframeRef!: ElementRef<HTMLIFrameElement>;

  readonly loading = signal(true);
  readonly safeUrl = signal<SafeResourceUrl | null>(null);
  readonly isDarkTheme = signal(false);

  ngOnInit(): void {
    this.checkTheme();
    this.buildUrl();
    
    // Listen for system theme changes if we want to sync dynamically
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      this.isDarkTheme.set(e.matches);
      // Reload iframe with new theme if needed, or communicate via postMessage
      this.buildUrl();
    });
  }

  private checkTheme(): void {
    // Check if the body or root element has a dark theme class, or check system pref
    const isDark = document.body.classList.contains('dark-theme') || 
                   window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.isDarkTheme.set(isDark);
  }

  private buildUrl(): void {
    this.loading.set(true);
    let finalUrl = this.padUrl;
    
    const params = new URLSearchParams();
    
    if (this.readOnly) {
      params.append('readOnly', 'true');
      params.append('showChat', 'false');
    } else {
      params.append('userName', this.userName);
      params.append('showChat', 'true');
    }
    
    // Theme sync parameter (assuming Etherpad skin supports it, e.g. via plugin or custom skin)
    params.append('theme', this.isDarkTheme() ? 'dark' : 'light');

    if (finalUrl.includes('?')) {
      finalUrl += '&' + params.toString();
    } else {
      finalUrl += '?' + params.toString();
    }

    this.safeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(finalUrl));
  }

  onIframeLoad(): void {
    this.loading.set(false);
  }
}
