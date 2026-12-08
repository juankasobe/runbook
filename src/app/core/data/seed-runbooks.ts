import { Runbook } from '../models/runbook.model';

/** Sanitized real-world IT & Odoo runbooks used as initial demo dataset. */
export const SEED_RUNBOOKS: readonly Runbook[] = [
  {
    id: 'rb-odoo-lock-date',
    title: 'Odoo: bloqueo del plan de cuentas tras el cierre fiscal',
    slug: 'odoo-bloqueo-plan-cuentas-cierre-fiscal',
    category: 'Odoo',
    tags: ['odoo-17', 'contabilidad', 'permisos'],
    symptom:
      'Los usuarios de contabilidad reciben UserError al intentar reabrir o reclasificar asientos de un período recién cerrado.',
    rootCause:
      'La fecha de bloqueo contable (lock_date) quedó fijada en la compañía y el usuario no pertenece al grupo Asesor Contable.',
    steps: [
      {
        order: 1,
        title: 'Verificar fechas de bloqueo activas en la compañía',
        detail:
          'Consultá las fechas de fiscalyear_lock_date y period_lock_date desde Odoo shell antes de modificar permisos.',
        command:
          'odoo-bin shell -d prod_db -c /etc/odoo/odoo.conf --no-http <<< "print(env.company.read([\'period_lock_date\', \'fiscalyear_lock_date\']))"',
      },
      {
        order: 2,
        title: 'Validar pertenencia al grupo Asesor Contable',
        detail:
          'Confirmá que solo el responsable autorizado pertenezca a account.group_account_manager para editar fechas de cierre.',
      },
      {
        order: 3,
        title: 'Registrar ajuste auditado y restaurar el cierre',
        detail:
          'Mové temporalmente la fecha de bloqueo un día atrás, aplicá el asiento de ajuste y volvé a cerrar el período.',
        command: 'sudo systemctl reload odoo17',
      },
    ],
    helpfulCount: 18,
    status: 'published',
    createdAt: '2026-11-18T14:00:00.000Z',
    updatedAt: '2026-12-06T10:30:00.000Z',
  },
  {
    id: 'rb-odoo-qweb-assets',
    title: 'Odoo: vista rota y estilos ausentes tras actualizar módulo web',
    slug: 'odoo-vista-rota-assets-desactualizados',
    category: 'Odoo',
    tags: ['odoo-17', 'qweb', 'postgresql'],
    symptom:
      'El backend carga sin hoja de estilos CSS y la consola del navegador muestra errores 404 en /web/assets/.',
    rootCause:
      'Los bundles compilados en ir.attachment quedaron apuntando a un hash anterior tras un despliegue sin regeneración de assets.',
    steps: [
      {
        order: 1,
        title: 'Comprobar errores de bundle en el log de Odoo',
        detail:
          'Verificá si existen referencias a web.assets_backend o permisos de escritura en filestore.',
        command: 'sudo journalctl -u odoo17 -n 80 --no-pager | grep -i assets',
      },
      {
        order: 2,
        title: 'Limpiar adjuntos de assets compilados en PostgreSQL',
        detail:
          'Eliminá únicamente los adjuntos generados bajo /web/assets/% para forzar su recompilación limpia en el próximo request.',
        command:
          'psql -U odoo -d prod_db -c "DELETE FROM ir_attachment WHERE url LIKE \'/web/assets/%\';"',
      },
      {
        order: 3,
        title: 'Actualizar módulo base y reiniciar el servicio',
        detail:
          'Ejecutá una actualización controlada de base/web si el cambio incluyó plantillas QWeb nuevas.',
        command: 'sudo systemctl restart odoo17',
      },
    ],
    helpfulCount: 15,
    status: 'published',
    createdAt: '2026-11-20T09:15:00.000Z',
    updatedAt: '2026-12-04T16:20:00.000Z',
  },
  {
    id: 'rb-network-wireguard-dns',
    title: 'VPN WireGuard conectada sin resolución DNS interna',
    slug: 'wireguard-conectada-sin-resolucion-dns',
    category: 'Network',
    tags: ['vpn', 'dns', 'linux'],
    symptom:
      'El túnel WireGuard muestra handshake activo y responde por IP privada, pero los dominios internos *.corp fallan con NXDOMAIN.',
    rootCause:
      'systemd-resolved no asoció el servidor DNS de la interfaz wg0 como ruta de split-DNS al levantar el túnel.',
    steps: [
      {
        order: 1,
        title: 'Inspeccionar DNS asignado a la interfaz wg0',
        detail:
          'Confirmá si la interfaz figura con el servidor interno y el dominio de búsqueda en resolvectl.',
        command: 'resolvectl status wg0',
      },
      {
        order: 2,
        title: 'Aplicar DNS corporativo y dominio de enrutamiento',
        detail:
          'Inyectá el resolver interno y el sufijo ~corp para validar la resolución sin tirar el túnel activo.',
        command: 'sudo resolvectl dns wg0 10.20.0.10 && sudo resolvectl domain wg0 "~corp"',
      },
      {
        order: 3,
        title: 'Verificar resolución contra el DNS interno',
        detail:
          'Comprobá que la consulta responda desde 10.20.0.10 y no escape hacia el DNS del proveedor.',
        command: 'resolvectl query erp.corp',
      },
    ],
    helpfulCount: 14,
    status: 'published',
    createdAt: '2026-11-12T11:00:00.000Z',
    updatedAt: '2026-12-03T12:10:00.000Z',
  },
  {
    id: 'rb-network-nginx-502',
    title: 'Nginx devuelve 502 Bad Gateway en rutas longpolling de Odoo',
    slug: 'nginx-502-bad-gateway-longpolling-odoo',
    category: 'Network',
    tags: ['nginx', 'odoo-17', 'websocket'],
    symptom:
      'El navegador recibe 502 en /websocket o /longpolling y el chat interno o las notificaciones POS se desconectan.',
    rootCause:
      'El upstream apunta al puerto incorrecto o workers gevent no arrancó por falta de python3-gevent / proxy_mode.',
    steps: [
      {
        order: 1,
        title: 'Verificar puertos en escucha en el host',
        detail:
          'Confirmá que el puerto gevent (8072) esté abierto además del puerto HTTP principal (8069).',
        command: 'sudo ss -ltnp | grep -E "8069|8072"',
      },
      {
        order: 2,
        title: 'Validar sintaxis y cabeceras Upgrade en Nginx',
        detail:
          'Asegurá que el location /websocket incluya proxy_set_header Upgrade y Connection "upgrade".',
        command: 'sudo nginx -t && sudo systemctl reload nginx',
      },
      {
        order: 3,
        title: 'Probar respuesta local del puerto gevent',
        detail:
          'Consultá el endpoint directo antes de revisar reglas de firewall intermedias.',
        command: 'curl -i http://127.0.0.1:8072/websocket',
      },
    ],
    helpfulCount: 12,
    status: 'published',
    createdAt: '2026-11-14T15:30:00.000Z',
    updatedAt: '2026-12-01T18:00:00.000Z',
  },
  {
    id: 'rb-hardware-nvme-ro',
    title: 'SSD NVMe montado en solo lectura tras corte eléctrico',
    slug: 'ssd-nvme-solo-lectura-corte-electrico',
    category: 'Hardware',
    tags: ['ssd', 'ext4', 'recuperacion'],
    symptom:
      'El servidor entra en modo emergencia o rechaza escrituras con el error "Read-only file system" en /var/lib/postgresql.',
    rootCause:
      'Inconsistencia en el journal ext4 tras pérdida abrupta de energía; el kernel remonta el volumen en ro para evitar corrupción.',
    steps: [
      {
        order: 1,
        title: 'Confirmar errores de bloque en dmesg',
        detail:
          'Descartá una falla física de controladora revisando mensajes del kernel sobre NVMe y ext4.',
        command: 'sudo dmesg -T | grep -iE "nvme|ext4|remount"',
      },
      {
        order: 2,
        title: 'Desmontar volumen afectado y ejecutar fsck',
        detail:
          'Detené PostgreSQL, desmontá la partición de datos y repará el árbol de inodos sin forzar escritura.',
        command:
          'sudo systemctl stop postgresql && sudo umount /dev/nvme0n1p2 && sudo fsck -y /dev/nvme0n1p2',
      },
      {
        order: 3,
        title: 'Remontar en lectura-escritura y validar salud SMART',
        detail:
          'Volvé a montar y verificá que Media and Data Integrity Errors permanezca en 0.',
        command: 'sudo mount -a && sudo nvme smart-log /dev/nvme0n1 | grep -i media_errors',
      },
    ],
    helpfulCount: 11,
    status: 'published',
    createdAt: '2026-11-10T08:40:00.000Z',
    updatedAt: '2026-11-29T09:15:00.000Z',
  },
  {
    id: 'rb-hardware-zebra-usb',
    title: 'Impresora térmica Zebra deja de imprimir etiquetas tras suspensión USB',
    slug: 'impresora-zebra-usb-autosuspend',
    category: 'Hardware',
    tags: ['impresoras', 'usb', 'linux'],
    symptom:
      'CUPS marca la cola como "Waiting for printer to become available" después de unos minutos sin actividad en puestos de despacho.',
    rootCause:
      'La política usbcore autosuspend del sistema operativo o concentrador USB suspende la interfaz de la impresora en reposo.',
    steps: [
      {
        order: 1,
        title: 'Identificar Vendor ID y Product ID de la impresora',
        detail:
          'Localizá el identificador USB exacto del dispositivo Zebra conectado al equipo.',
        command: 'lsusb | grep -i zebra',
      },
      {
        order: 2,
        title: 'Verificar estado actual de la cola CUPS',
        detail:
          'Revisá si la cola quedó pausada o bloqueada por error de comunicación.',
        command: 'lpstat -p -d',
      },
      {
        order: 3,
        title: 'Reactivar cola y deshabilitar autosuspend por regla udev',
        detail:
          'Fijá power/control=on para ese Vendor ID en /etc/udev/rules.d/ y recargá reglas.',
        command: 'sudo udevadm control --reload-rules && sudo cupsenable Zebra_ZD220',
      },
    ],
    helpfulCount: 8,
    status: 'published',
    createdAt: '2026-11-08T13:00:00.000Z',
    updatedAt: '2026-11-25T14:50:00.000Z',
  },
  {
    id: 'rb-software-systemd-port',
    title: 'Servicio systemd de Odoo en bucle de reinicio por puerto ocupado',
    slug: 'systemd-odoo-bucle-reinicio-puerto-ocupado',
    category: 'Software',
    tags: ['systemd', 'odoo-17', 'linux'],
    symptom:
      'journalctl reporta "Address already in use" en el puerto 8069 y el servicio reinicia cada 5 segundos.',
    rootCause:
      'Un worker huérfano quedó colgado tras un reload previo y retiene el socket TCP 8069.',
    steps: [
      {
        order: 1,
        title: 'Identificar el PID que retiene el puerto 8069',
        detail:
          'Listá el socket en escucha con ss para identificar el proceso exacto antes de terminarlo.',
        command: 'sudo ss -ltnp | grep :8069',
      },
      {
        order: 2,
        title: 'Detener el servicio y limpiar el proceso huérfano',
        detail:
          'Enviá SIGTERM primero para permitir cierre limpio; usá SIGKILL solo si no responde tras 5 segundos.',
        command: 'sudo systemctl stop odoo17 && sudo pkill -f "odoo-bin"',
      },
      {
        order: 3,
        title: 'Iniciar el servicio y confirmar healthcheck',
        detail:
          'Levantá systemd nuevamente y confirmá código HTTP 200 en /web/health.',
        command: 'sudo systemctl start odoo17 && curl -I http://127.0.0.1:8069/web/health',
      },
    ],
    helpfulCount: 9,
    status: 'published',
    createdAt: '2026-11-05T17:20:00.000Z',
    updatedAt: '2026-11-22T11:05:00.000Z',
  },
  {
    id: 'rb-software-proxmox-quorum',
    title: 'Proxmox: nodo con quórum degradado tras reinicio de switch',
    slug: 'proxmox-nodo-quorum-degradado-switch',
    category: 'Network',
    tags: ['proxmox', 'cluster', 'linux'],
    symptom:
      'La interfaz web bloquea el inicio de máquinas virtuales con "cluster not ready - no quorum?".',
    rootCause:
      'Corosync perdió conectividad multicast/unicast en la red de anillo tras el cambio de puerto en el switch.',
    steps: [
      {
        order: 1,
        title: 'Consultar estado de nodos y votos en Corosync',
        detail:
          'Comprobá cuántos nodos responden y cuál es el quórum esperado del clúster.',
        command: 'pvecm status',
      },
      {
        order: 2,
        title: 'Reiniciar servicio corosync en el nodo afectado',
        detail:
          'Una vez restaurado el enlace físico del switch, reiniciá corosync sin tocar las VMs activas.',
        command: 'sudo systemctl restart corosync pve-cluster',
      },
    ],
    helpfulCount: 3,
    status: 'draft',
    createdAt: '2026-12-07T19:00:00.000Z',
    updatedAt: '2026-12-07T19:00:00.000Z',
  },
];
