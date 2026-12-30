import React from 'react'
import { CircleAlert, ClipboardCheck } from 'lucide-react'

// An anonymous Visor session must never be able to take or close a task.
// The link carries the order ID only. The ERP checks the staff session.
export default function OrderIncident({ order, onOpen }) {
  const base = import.meta.env.VITE_INCIDENTS_ERP_URL || 'https://www.aimunayerp.com/'
  const marker = order?.opsControl
  if (!order || (!onOpen && !base && !marker)) return null
  const ready = marker?.phase === 'listo'
  const label = ready
    ? 'Verificar y retomar'
    : marker
      ? 'Ver pendientes'
      : 'Ver incidencias en el ERP'
  const style = {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    padding: '12px 14px',
    borderRadius: 14,
    flexWrap: 'wrap',
    marginBottom: 12,
    fontSize: 14,
    fontWeight: 600,
    background: ready ? '#daf5ea' : marker ? '#ffefeb' : '#eff1ff',
    color: ready ? '#05604c' : marker ? '#972c2b' : '#4436ac',
  }
  return (
    <aside style={style} aria-label="Incidencias del pedido">
      {ready ? <ClipboardCheck size={19} /> : <CircleAlert size={19} />}
      <div style={{ flex: '1 1 140px' }}>
        {ready
          ? 'Validaciones completas'
          : marker
            ? 'En pausa por incidencia'
            : 'Novedades del pedido'}
        {marker && (
          <div style={{ fontSize: 13, fontWeight: 400 }}>
            {marker.stage} · {ready ? 'Falta confirmar el inicio' : 'Inicio y salida detenidos'}
          </div>
        )}
        {marker?.areas?.length > 0 && <div style={{ fontSize: 13 }}>Falta {marker.areas.join(', ')}</div>}
        {marker?.newTemplate && (
          <div style={{ fontSize: 13 }}>
            Descarta la plantilla anterior. Verifica la versión vigente en la ficha.
          </div>
        )}
      </div>
      {onOpen ? (
        <button style={{ fontWeight: 700, minHeight: 42 }} onClick={onOpen}>
          {label}
        </button>
      ) : (
        base && (
          <a
            style={{ color: 'inherit', padding: '10px 0', textDecoration: 'underline' }}
            target="_blank"
            rel="noreferrer"
            href={base + '?incidencia=' + encodeURIComponent(order.incidentOrderId || order.id)}
          >
            {label}
          </a>
        )
      )}
    </aside>
  )
}
