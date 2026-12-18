// Mismo criterio que Ventas del ERP (lib/ventas-dashboard.ts).
const MARCA_WEB = 'Walá';
const SIN_MARCA = 'SIN_MARCA'; // Las claves de marcas reales son minúsculas.

export const marcaDe = (pedido) => {
    const marca = String(pedido.marca || '').trim();
    if (marca) return marca;
    return pedido.webAprobado || pedido.origenPedidoWebId || pedido.web ? MARCA_WEB : '';
};

const claveMarca = (nombre) => nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const claveWeb = claveMarca(MARCA_WEB);

export const coincideMarca = (pedido, filtro) => (
    !filtro || (claveMarca(marcaDe(pedido)) || SIN_MARCA) === filtro
);

export const opcionesMarca = (catalogo, pedidos) => {
    // Preferir la escritura del catálogo y conservar marcas históricas de la cola.
    const etiquetas = new Map();
    const agregar = (nombre) => {
        const clave = claveMarca(nombre);
        if (clave && !etiquetas.has(clave)) {
            etiquetas.set(clave, clave === claveWeb ? MARCA_WEB : nombre);
        }
    };
    for (const marca of catalogo) {
        if (typeof marca === 'string') agregar(marca.trim());
    }
    for (const pedido of pedidos) agregar(marcaDe(pedido));

    const opciones = Array.from(etiquetas, ([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es'));
    opciones.push({ value: SIN_MARCA, label: 'Sin marca' });
    return opciones;
};
