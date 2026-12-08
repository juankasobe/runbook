import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';

/** Calm recessed paper command block with accessible copy-to-clipboard feedback. */
@Component({
  selector: 'app-command-block',
  templateUrl: './command-block.component.html',
  styleUrl: './command-block.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandBlockComponent {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private resetTimer: ReturnType<typeof setTimeout> | null = null;

  readonly command = input.required<string>();
  readonly copied = signal(false);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.resetTimer) {
        clearTimeout(this.resetTimer);
      }
    });
  }

  async copy(): Promise<void> {
    const text = this.command();
    const clipboard = this.document.defaultView?.navigator?.clipboard;

    try {
      if (clipboard?.writeText) {
        await clipboard.writeText(text);
      } else {
        this.fallbackCopy(text);
      }
    } catch {
      this.fallbackCopy(text);
    }

    this.markCopied();
  }

  private markCopied(): void {
    this.copied.set(true);
    if (this.resetTimer) {
      clearTimeout(this.resetTimer);
    }
    this.resetTimer = setTimeout(() => {
      this.copied.set(false);
    }, 1700);
  }

  private fallbackCopy(text: string): void {
    const textarea = this.document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    this.document.body.appendChild(textarea);
    textarea.select();
    try {
      this.document.execCommand('copy');
    } finally {
      this.document.body.removeChild(textarea);
    }
  }
}
