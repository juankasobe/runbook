import { Injectable, inject } from '@angular/core';
import {
  GeneratedRunbookDraft,
  RunbookAiGenerateRequest,
  RunbookAiGenerateResult,
} from '../models/runbook-ai.model';
import { RunbookCategory, RunbookStep } from '../models/runbook.model';
import { AUTH_PORT } from '../ports/auth.port';
import { RunbookAiPort } from '../ports/runbook-ai.port';

const GENERATE_ENDPOINT = '/api/generate-runbook';
const VALID_CATEGORIES: readonly RunbookCategory[] = ['Odoo', 'Hardware', 'Network', 'Software'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateResponseDraft(raw: unknown): GeneratedRunbookDraft {
  if (!isRecord(raw)) {
    throw new Error('La respuesta de Gemini no incluyó un borrador válido.');
  }

  const title = typeof raw['title'] === 'string' ? raw['title'].trim() : '';
  const symptom = typeof raw['symptom'] === 'string' ? raw['symptom'].trim() : '';
  const rootCause = typeof raw['rootCause'] === 'string' ? raw['rootCause'].trim() : '';
  const rawCategory = raw['category'];
  const category: RunbookCategory =
    typeof rawCategory === 'string' && VALID_CATEGORIES.includes(rawCategory as RunbookCategory)
      ? (rawCategory as RunbookCategory)
      : 'Software';

  const tags = Array.isArray(raw['tags'])
    ? raw['tags']
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().toLowerCase())
        .slice(0, 10)
    : [];

  const rawSteps = Array.isArray(raw['steps']) ? raw['steps'] : [];
  const steps: RunbookStep[] = [];
  for (const item of rawSteps) {
    if (!isRecord(item)) {
      continue;
    }
    const stepTitle = typeof item['title'] === 'string' ? item['title'].trim() : '';
    const detail = typeof item['detail'] === 'string' ? item['detail'].trim() : '';
    const command = typeof item['command'] === 'string' ? item['command'].trim() : '';
    if (!stepTitle || !detail) {
      continue;
    }
    steps.push({
      order: steps.length + 1,
      title: stepTitle,
      detail,
      ...(command ? { command } : {}),
    });
  }

  if (title.length < 4 || symptom.length < 8 || rootCause.length < 8 || steps.length === 0) {
    throw new Error('El borrador devuelto por Gemini está incompleto.');
  }

  return {
    title,
    category,
    tags,
    symptom,
    rootCause,
    steps,
  };
}

function mapHttpError(status: number, serverMessage?: string): string {
  switch (status) {
    case 401:
      return 'Tu sesión de Google Admin expiró o no es válida. Volvé a iniciar sesión.';
    case 403:
      return 'Tu cuenta no tiene permisos de administrador para generar borradores con Gemini.';
    case 413:
      return 'La captura adjunta supera el tamaño máximo permitido (3 MB).';
    case 429:
      return 'Se alcanzó el límite temporal de solicitudes a Gemini. Intentá nuevamente en unos segundos.';
    case 400:
      return serverMessage || 'Ingresá notas más detalladas o una captura válida antes de generar.';
    case 502:
      return serverMessage || 'No pudimos generar el borrador con Gemini en este momento.';
    case 504:
      return 'La generación con Gemini tardó demasiado y superó el tiempo de espera. Probá nuevamente o acortá las notas.';
    default:
      return serverMessage || 'No pudimos generar el borrador con Gemini en este momento.';
  }
}

/** Adapter calling the authenticated Netlify Function backed by Gemini Interactions API. */
@Injectable({ providedIn: 'root' })
export class GeminiRunbookAiAdapter implements RunbookAiPort {
  private readonly authPort = inject(AUTH_PORT);

  async generateDraft(request: RunbookAiGenerateRequest): Promise<RunbookAiGenerateResult> {
    const session = this.authPort.session();
    if (session?.mode !== 'firebase') {
      throw new Error(
        'La generación en vivo con Gemini requiere iniciar sesión con tu cuenta Google Admin.',
      );
    }

    const token = await this.authPort.getIdToken?.();
    if (!token) {
      throw new Error(
        'No se pudo obtener el token de autenticación de Firebase. Reingresá en /admin/login.',
      );
    }

    let response: Response;
    try {
      response = await fetch(GENERATE_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          notes: request.notes.trim(),
          ...(request.image ? { image: request.image } : {}),
        }),
      });
    } catch {
      throw new Error('Error de red al conectar con /api/generate-runbook.');
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      if (response.ok || response.status === 404) {
        throw new Error(
          'El endpoint /api/generate-runbook no está disponible en este servidor local. Usá npm run dev:netlify y abrí http://localhost:8888.',
        );
      }
      throw new Error(mapHttpError(response.status));
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error('El servidor devolvió una respuesta JSON inválida.');
    }

    const serverError =
      isRecord(payload) && typeof payload['error'] === 'string' ? payload['error'] : undefined;

    if (!response.ok) {
      throw new Error(mapHttpError(response.status, serverError));
    }

    if (!isRecord(payload)) {
      throw new Error('La respuesta de /api/generate-runbook no tiene el formato esperado.');
    }

    const draft = validateResponseDraft(payload['draft']);
    const model = typeof payload['model'] === 'string' ? payload['model'] : 'gemini-3.5-flash-lite';
    return { draft, model };
  }

  generateDemoDraft(notes: string): RunbookAiGenerateResult {
    const normalized = notes.trim().toLowerCase();

    if (
      normalized.includes('odoo') ||
      normalized.includes('qweb') ||
      normalized.includes('postgres') ||
      normalized.includes('contab')
    ) {
      return {
        model: 'demo-preview',
        simulated: true,
        draft: {
          title: 'Odoo: error de workers y sesiones expiradas tras despliegue',
          category: 'Odoo',
          tags: ['odoo-17', 'workers', 'postgresql'],
          symptom:
            'Los usuarios reportan cierres inesperados de sesión y timeouts intermitentes al confirmar pedidos o reportes QWeb.',
          rootCause:
            'Desajuste entre limit_memory_hard, workers activos y conexiones inactivas en PostgreSQL tras actualizar módulos.',
          steps: [
            {
              order: 1,
              title: 'Revisar errores de worker y memoria en el log de Odoo',
              detail:
                'Inspeccioná las últimas líneas del servicio para confirmar si el worker alcanzó limit_memory_hard o timeout de CPU.',
              command: 'sudo journalctl -u odoo17 -n 120 --no-pager | grep -Ei "memory|timeout|error"',
            },
            {
              order: 2,
              title: 'Verificar conexiones bloqueadas en PostgreSQL',
              detail:
                'Consultá sesiones activas o bloqueos prolongados en <DB_NAME> antes de reiniciar workers.',
              command: 'psql -d <DB_NAME> -c "SELECT pid, state, wait_event_type FROM pg_stat_activity WHERE state <> \'idle\';"',
            },
            {
              order: 3,
              title: 'Reiniciar el servicio de Odoo de forma controlada',
              detail:
                'Aplicá el reinicio fuera de pico operativo y validá que el endpoint /web/health responda 200 OK.',
              command: 'sudo systemctl restart odoo17 && curl -fsS http://127.0.0.1:8069/web/health',
            },
          ],
        },
      };
    }

    if (
      normalized.includes('vpn') ||
      normalized.includes('dns') ||
      normalized.includes('red') ||
      normalized.includes('network') ||
      normalized.includes('ssl') ||
      normalized.includes('ssh') ||
      normalized.includes('502')
    ) {
      return {
        model: 'demo-preview',
        simulated: true,
        draft: {
          title: 'Red: falla de resolución DNS interna al conectar por VPN',
          category: 'Network',
          tags: ['vpn', 'dns', 'conectividad'],
          symptom:
            'El túnel VPN establece conexión pero los servicios internos devuelven timeout o ERR_NAME_NOT_RESOLVED.',
          rootCause:
            'El cliente VPN no recibió las rutas split-DNS o mantiene caché DNS obsoleta del adaptador previo.',
          steps: [
            {
              order: 1,
              title: 'Comprobar rutas activas y resolución del dominio interno',
              detail:
                'Verificá qué servidor DNS responde para el dominio interno <INTERNAL_HOST> mientras la VPN está activa.',
              command: 'nslookup <INTERNAL_HOST>',
            },
            {
              order: 2,
              title: 'Limpiar caché DNS y validar puerto de destino',
              detail:
                'Limpiá la caché local y confirmá alcance TCP al servicio interno sin pérdida de paquetes.',
              command: 'ipconfig /flushdns',
            },
          ],
        },
      };
    }

    if (
      normalized.includes('disco') ||
      normalized.includes('nvme') ||
      normalized.includes('ram') ||
      normalized.includes('impresora') ||
      normalized.includes('hardware') ||
      normalized.includes('usb')
    ) {
      return {
        model: 'demo-preview',
        simulated: true,
        draft: {
          title: 'Hardware: degradación de almacenamiento y errores de I/O en estación',
          category: 'Hardware',
          tags: ['almacenamiento', 'smart', 'diagnostico'],
          symptom:
            'El equipo presenta congelamientos intermitentes y advertencias de lectura/escritura en el visor de eventos.',
          rootCause:
            'Sectores reasignados o cableado/controladora NVMe con errores de enlace bajo carga sostenida.',
          steps: [
            {
              order: 1,
              title: 'Inspeccionar estado SMART de la unidad',
              detail:
                'Revisá atributos críticos de desgaste, temperatura y errores de media antes de respaldar.',
              command: 'sudo smartctl -a /dev/nvme0n1',
            },
            {
              order: 2,
              title: 'Priorizar respaldo de datos críticos',
              detail:
                'Sincronizá el perfil del usuario hacia almacenamiento externo antes de reemplazar la unidad.',
            },
          ],
        },
      };
    }

    return {
      model: 'demo-preview',
      simulated: true,
      draft: {
        title: 'Software: servicio local detenido tras actualización automática',
        category: 'Software',
        tags: ['systemd', 'servicio', 'diagnostico'],
        symptom:
          'La aplicación responde con error de conexión rechazada luego de una ventana de mantenimiento o actualización.',
        rootCause:
          'El demonio falló al iniciar por un archivo de configuración incompatible o permisos modificados en el directorio de trabajo.',
        steps: [
          {
            order: 1,
            title: 'Inspeccionar estado del servicio y últimas líneas de log',
            detail:
              'Confirmá el código de salida y el mensaje exacto de falla antes de modificar configuración.',
            command: 'sudo systemctl status <SERVICE_NAME> --no-pager',
          },
          {
            order: 2,
            title: 'Validar sintaxis de configuración y reiniciar',
            detail:
              'Corregí la directiva observada en el log, validá la configuración y levantá nuevamente el servicio.',
            command: 'sudo systemctl restart <SERVICE_NAME>',
          },
        ],
      },
    };
  }
}
