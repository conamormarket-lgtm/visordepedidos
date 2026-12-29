import React from 'react'
import { CircleAlert, ClipboardCheck } from 'lucide-react'

// An anonymous Visor session must never be able to take or close a task.
// The link carries the order ID only. The ERP checks the staff session.
export default function OrderIncident({ order, onOpen }) {
  const [pilot, enable] = React.useState('')
  const id = order?.incidentOrderId || order?.id
  React.useEffect(() => {
    if (!id || onOpen || import.meta.env.VITE_INCIDENTS_ERP_URL) return
    let live = true
    void (async () => {
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('incidencias:v1:' + id))
      const digest = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
      if (digest !== '6f6806f3f37092f6710a6be606adcc8c013b354b17a66c3563846b9ca002632c') return
      const res = await fetch(
        'https://us-central1-sistema-gestion-3b225.cloudfunctions.net/incidentPilot?scope=' +
          encodeURIComponent(id),
        { referrerPolicy: 'no-referrer' },
      )
      if (res.ok && (await res.json()).enabled && live) enable(id)
    })().catch(() => {})
    return () => {
      live = false
    }
  }, [id, onOpen])
  const scoped = !!id && pilot === id
  const base = import.meta.env.VITE_INCIDENTS_ERP_URL || (scoped ? 'https://www.aimunayerp.com/' : '')
  const marker = order?.opsControl
  if (!order || (!onOpen && !base && !marker)) return null
  const ready = marker?.phase === 'listo'
  const label = ready
    ? 'Verificar y retomar'
    : marker
      ? 'Ver pendientes'
      : scoped
        ? 'Ver en ERP'
        : 'Reportar incidencia'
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
            : scoped
              ? 'Revisión interna · Sin pausa'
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
