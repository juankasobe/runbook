import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  ALLOWED_AI_IMAGE_MIME_TYPES,
  AllowedAiImageMimeType,
  MAX_AI_IMAGE_BYTES,
  MAX_AI_NOTES_LENGTH,
  RunbookAiGenerateResult,
} from '../../../../core/models/runbook-ai.model';
import { RUNBOOK_AI_PORT } from '../../../../core/ports/runbook-ai.port';

interface AttachedImagePreview {
  fileName: string;
  mimeType: AllowedAiImageMimeType;
  base64: string;
  dataUrl: string;
  sizeBytes: number;
}

const MIN_NOTES_WITHOUT_IMAGE = 10;

/** Collapsible Admin Studio assistant that drafts structured runbooks from notes or screenshots. */
@Component({
  selector: 'app-ai-draft-panel',
  templateUrl: './ai-draft-panel.component.html',
  styleUrl: './ai-draft-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiDraftPanelComponent {
  private readonly aiPort = inject(RUNBOOK_AI_PORT, { optional: true });
  private readonly fileInputRef = viewChild<ElementRef<HTMLInputElement>>('imageInput');

  readonly isDemoMode = input(false);
  readonly defaultOpen = input(true);

  readonly draftGenerated = output<RunbookAiGenerateResult>();

  protected readonly maxNotesLength = MAX_AI_NOTES_LENGTH;
  protected readonly expanded = signal(true);
  protected readonly notes = signal('');
  protected readonly attachedImage = signal<AttachedImagePreview | null>(null);
  protected readonly generating = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly statusMessage = signal<string | null>(null);

  protected readonly hasValidInput = computed(() => {
    const hasImage = this.attachedImage() !== null;
    const trimmedLength = this.notes().trim().length;
    return hasImage || trimmedLength >= MIN_NOTES_WITHOUT_IMAGE;
  });

  protected readonly canGenerateLive = computed(
    () => !this.isDemoMode() && !this.generating() && this.hasValidInput(),
  );

  private defaultApplied = false;

  constructor() {
    effect(() => {
      if (!this.defaultApplied) {
        this.expanded.set(this.defaultOpen());
        this.defaultApplied = true;
      }
    });
  }

  protected toggleExpanded(): void {
    this.expanded.update((open) => !open);
  }

  protected onNotesInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.notes.set(target.value);
    this.errorMessage.set(null);
  }

  protected onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (file) {
      this.processImageFile(file);
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    const items = event.clipboardData?.items;
    if (!items) {
      return;
    }

    for (const item of Array.from(items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          this.processImageFile(file);
          return;
        }
      }
    }
  }

  protected clearImage(): void {
    this.attachedImage.set(null);
    const inputEl = this.fileInputRef()?.nativeElement;
    if (inputEl) {
      inputEl.value = '';
    }
  }

  protected async generateWithGemini(): Promise<void> {
    if (!this.canGenerateLive()) {
      return;
    }

    if (!this.aiPort) {
      this.errorMessage.set('El servicio de generación con Gemini no está configurado.');
      return;
    }

    const currentImage = this.attachedImage();
    this.generating.set(true);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    try {
      const result = await this.aiPort.generateDraft({
        notes: this.notes().trim(),
        ...(currentImage
          ? {
              image: {
                data: currentImage.base64,
                mimeType: currentImage.mimeType,
              },
            }
          : {}),
      });
      this.statusMessage.set(`Borrador generado con ${result.model} y aplicado al formulario.`);
      this.draftGenerated.emit(result);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'No pudimos generar el borrador con Gemini.';
      this.errorMessage.set(message);
    } finally {
      this.generating.set(false);
    }
  }

  protected generateDemo(): void {
    if (!this.aiPort || this.generating()) {
      return;
    }

    this.errorMessage.set(null);
    const result = this.aiPort.generateDemoDraft(this.notes());
    this.statusMessage.set('Borrador de ejemplo cargado en el formulario.');
    this.draftGenerated.emit(result);
  }

  private processImageFile(file: File): void {
    this.errorMessage.set(null);

    if (!(ALLOWED_AI_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
      this.errorMessage.set('Formato de imagen no compatible. Usá PNG, JPEG o WebP.');
      return;
    }

    if (file.size > MAX_AI_IMAGE_BYTES) {
      this.errorMessage.set('La imagen supera el límite de 3 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = dataUrl.indexOf(',');
      if (!dataUrl.startsWith('data:image/') || commaIndex === -1) {
        this.errorMessage.set('No se pudo leer la imagen seleccionada.');
        return;
      }

      const base64 = dataUrl.slice(commaIndex + 1);
      this.attachedImage.set({
        fileName: file.name || 'captura-error.png',
        mimeType: file.type as AllowedAiImageMimeType,
        base64,
        dataUrl,
        sizeBytes: file.size,
      });
    };
    reader.onerror = () => {
      this.errorMessage.set('Error al leer el archivo de imagen.');
    };
    reader.readAsDataURL(file);
  }
}
