import React from 'react';
import { Phone, Package, AlertTriangle, Truck, Home, Ruler, PlusCircle, Building2, Wallet } from 'lucide-react';
import { formatearPagoCero } from '../utils/cobranza';
import { STAGE_LABELS, ZONAS } from '../constants';
import OrderIncident from './OrderIncident';
import AreaIcon from './AreaIcon';
import PossibleMarketingCheck from './PossibleMarketingCheck';

// fechaEnvio puede llegar como Timestamp ({ seconds }), string, número o Date.
// Antes solo se leía .seconds y los demás formatos pintaban "Invalid Date".
const formatFechaEnvio = (fecha) => {
    if (!fecha) return 'Pendiente';
    const d = typeof fecha.seconds === 'number' ? new Date(fecha.seconds * 1000) : new Date(fecha);
    if (isNaN(d.getTime())) return 'Pendiente';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

const OrderDetails = ({ order, fullWidth = false, showStage = false }) => {
    if (!order) return null;

    // Prioridad del ERP (casilla al registrar) o marcada desde el CRM: para el
    // operario es lo mismo, se pintan igual.
    const esPrioritario = order.esPrioridad || order.prioridadCRM;

    // La cola de Provincia se ordena por el momento en que el cliente terminó
    // de pagar, así que ahí se muestra la fecha: el operario ve por qué el
    // pedido está en esa posición. En Lima el dato no ordena nada y no se pinta.
    const esProvincia = order.zonaEnvio === ZONAS.PROVINCIA;
    const pagoCero = esProvincia ? formatearPagoCero(order) : null;

    return (
        // Main Container: fullWidth = sin imagen (POR MAYOR) → ocupa todo el ancho
        <div className={`${fullWidth ? 'w-full' : 'w-full xl:w-[65%]'} min-w-0 min-h-0 p-5 overflow-y-auto flex flex-col h-auto xl:h-full relative backdrop-blur-xl bg-white/30 border-t xl:border-t-0 xl:border-l border-white/30 shadow-none flex-1`}>

            <OrderIncident order={order} />
            {order.observations && (
                <div className="bg-white/90 border border-slate-200 rounded-xl p-3 shadow-sm mb-4">
                    <div className="flex items-center gap-1.5 mb-1 text-rose-500">
                        <AlertTriangle size={14} />
                        <span className="text-[10px] font-bold uppercase tracking-wider">Observaciones</span>
                    </div>
                    <p className="text-sm font-medium text-slate-700">{order.observations}</p>
                </div>
            )}

            {/* Header Section */}
            <div className="flex flex-col mb-4 pb-4 border-b border-slate-200/60">
                <div className="flex justify-between items-start mb-2">
                    <div className="flex flex-col">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Orden de Producción</span>
                        <h2 className="text-3xl font-bold text-slate-800 tracking-tight">#{order.orderId}<PossibleMarketingCheck key={order.id} order={order} /></h2>
                    </div>

                    {order.etiquetaEmpaquetado && (
                        <div className="flex-1 flex justify-center mt-2 mx-4">
                            <span className="px-4 py-1.5 bg-rose-50 text-rose-600 rounded-xl text-xs font-black ring-2 ring-rose-500 shadow-sm uppercase tracking-wider text-center">
                                {order.etiquetaEmpaquetado}
                            </span>
                        </div>
                    )}
                    {order.etiquetaEstampado && (
                        <div className="flex-1 flex justify-center mt-2 mx-4">
                            <span className="px-4 py-1.5 bg-orange-50 text-orange-600 rounded-xl text-xs font-black ring-2 ring-orange-400 shadow-sm uppercase tracking-wider text-center">
                                {order.etiquetaEstampado}
                            </span>
                        </div>
                    )}
                    {order.etiquetaPreparacion && (
                        <div className="flex-1 flex justify-center mt-2 mx-4">
                            <span className="px-4 py-1.5 bg-amber-50 text-amber-700 rounded-xl text-xs font-black ring-2 ring-amber-400 shadow-sm uppercase tracking-wider text-center">
                                {order.etiquetaPreparacion}
                            </span>
                        </div>
                    )}
                    <div className="flex flex-col items-end gap-1">
                        {/* Número de Cola */}
                        {order.numeroColaDisplay != null && (
                            <div className={`flex flex-col items-center justify-center px-3 py-1 rounded-xl shadow-md ring-2 min-w-[60px] ${
                                esPrioritario
                                    ? 'bg-rose-500 ring-rose-300 shadow-rose-300/50'
                                    : 'bg-slate-700 ring-slate-400/40 shadow-slate-400/30'
                            }`}>
                                <span className={`text-[9px] font-black uppercase tracking-widest leading-none mb-0.5 ${
                                    esPrioritario ? 'text-rose-100' : 'text-slate-300'
                                }`}>Cola</span>
                                <span className="text-2xl font-black text-white leading-none tracking-tight">
                                    {order.numeroColaDisplay}
                                </span>
                            </div>
                        )}

                        {esPrioritario && (
                            <span className="px-2 py-0.5 bg-rose-100 text-rose-600 rounded-full text-[10px] font-bold ring-1 ring-rose-200 flex items-center gap-1 shadow-sm">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                                PRIORIDAD
                            </span>
                        )}
                        <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-md">
                            {formatFechaEnvio(order.date)}
                        </span>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    {showStage && (
                        <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 rounded-lg border border-blue-200 text-blue-700">
                            <AreaIcon area={order.status} size={14} />
                            <span className="text-xs font-bold">{STAGE_LABELS[order.status]}</span>
                        </div>
                    )}
                    {order.deliveryType === 'AGENCIA' ? (
                        <div className="flex items-center gap-2 px-3 py-1 bg-indigo-50/50 rounded-lg border border-indigo-100 text-indigo-700">
                            <Truck size={14} className="stroke-[2px]" />
                            <span className="text-xs font-bold">Agencia</span>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50/50 rounded-lg border border-emerald-100 text-emerald-700">
                            <Home size={14} className="stroke-[2px]" />
                            <span className="text-xs font-bold">Delivery</span>
                        </div>
                    )}

                    <div className="flex items-center gap-2 px-3 py-1 bg-slate-50/80 rounded-lg border border-slate-100 text-slate-600">
                        <span className="text-xs font-semibold">📷 {order.images?.length || 0} fotos</span>
                    </div>

                    {/* Agencia de envío registrada en el pedido (agenciaEnvio de Firebase) */}
                    {order.agenciaEnvio && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-violet-50 rounded-lg border border-violet-200 text-violet-800">
                            <Building2 size={14} className="stroke-[2px] shrink-0" />
                            <span className="text-xs font-black uppercase tracking-wide">{order.agenciaEnvio}</span>
                        </div>
                    )}

                    {/* Momento del pago completo — es lo que ordena la cola de Provincia */}
                    {esProvincia && (
                        <div className={`flex items-center gap-2 px-3 py-1 rounded-lg border ${
                            pagoCero
                                ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800'
                                : 'bg-amber-50/60 border-amber-200 text-amber-800'
                        }`}>
                            <Wallet size={14} className="stroke-[2px] shrink-0" />
                            <span className="text-xs font-bold">
                                {pagoCero ? `Pagó: ${pagoCero}` : 'Pago sin fecha registrada'}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Content Grid */}
            <div className="space-y-4">

                {/* Destination & Contact Card */}
                <div className="grid grid-cols-1 gap-3">
                    <div className="bg-white/60 p-3 rounded-xl border border-slate-100 shadow-sm relative overflow-hidden group">
                        <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 rounded-l-xl"></div>
                        <div className="ml-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Destino</span>
                            <p className="text-lg font-bold text-slate-800 mt-0.5 leading-tight">{order.destination}</p>
                        </div>
                    </div>

                    <div className="bg-white/60 p-3 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between group">
                        <div className="ml-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contacto</span>
                            <p className="text-xl font-bold text-blue-600 mt-0.5 tracking-tight font-mono">{order.phone}</p>
                        </div>
                        <div className="bg-blue-50 text-blue-600 p-2 rounded-lg">
                            <Phone size={18} />
                        </div>
                    </div>
                </div>

                {/* Products Section */}
                <div className="bg-white/80 rounded-xl border border-slate-200/60 shadow-sm overflow-hidden">
                    <div className="bg-slate-50/80 px-4 py-2 border-b border-slate-100 flex items-center gap-2">
                        <Package size={14} className="text-slate-400" />
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Detalle del Pedido</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {order.products && Object.entries(order.products).map(([name, qty], idx) => (
                            <div key={idx} className="p-2.5 flex items-center gap-3">
                                <span className="flex items-center justify-center w-7 h-7 bg-slate-900 text-white rounded-lg font-bold text-sm">
                                    {qty}
                                </span>
                                <span className="text-sm font-semibold text-slate-700">{name}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Added Items (Items agregados) */}
                {order.itemsAgregados && order.itemsAgregados.length > 0 && (
                    <div className="bg-white/80 rounded-xl border border-blue-100/60 shadow-sm overflow-hidden">
                        <div className="bg-blue-50/80 px-4 py-2 border-b border-blue-100 flex items-center gap-2">
                            <PlusCircle size={14} className="text-blue-500" />
                            <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Ítems Agregados</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {order.itemsAgregados.map((item, idx) => (
                                <div key={`agregado-${idx}`} className="p-2.5 flex items-center gap-3">
                                    <span className="flex items-center justify-center w-7 h-7 bg-blue-100 text-blue-700 rounded-lg font-bold text-sm shadow-sm border border-blue-200">
                                        {item.qty}
                                    </span>
                                    <span className="text-sm font-semibold text-slate-700">{item.name}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Specs / Sizes */}
                <div className="bg-amber-50/40 rounded-xl border border-amber-100/60 p-3">
                    <div className="flex items-center gap-2 mb-1">
                        <Ruler size={14} className="text-amber-500" />
                        <span className="text-[10px] font-bold text-amber-600/70 uppercase tracking-wider">Tallas</span>
                    </div>
                    {(() => {
                        let sizesObj = order.sizes;
                        if (typeof sizesObj === 'string') {
                            try {
                                if (sizesObj.startsWith('"') && sizesObj.endsWith('"')) {
                                    sizesObj = JSON.parse(sizesObj);
                                }
                                sizesObj = JSON.parse(sizesObj);
                            } catch (e) {
                                return <p className="text-sm font-medium text-slate-800">{order.sizes}</p>;
                            }
                        }

                        if (Array.isArray(sizesObj)) {
                            return (
                                <div className="space-y-2 mt-2">
                                    {sizesObj.map((item, index) => {
                                        if (typeof item === 'string') {
                                            return (
                                                <div key={index} className="text-sm font-medium text-slate-800 bg-white/60 p-2 rounded-lg border border-amber-100/50">
                                                    {item}
                                                </div>
                                            );
                                        }
                                        return (
                                            <div key={index} className="flex flex-wrap items-center gap-2 bg-white/60 p-2 rounded-lg border border-amber-100/50">
                                                {item.cantidad !== undefined && (
                                                    <span className="flex items-center justify-center min-w-[24px] h-[24px] px-1.5 bg-amber-200 text-amber-800 rounded font-bold text-xs shadow-sm">
                                                        {item.cantidad}
                                                    </span>
                                                )}
                                                {item.tipoPrenda && (
                                                    <span className="text-xs font-bold text-slate-700">{item.tipoPrenda}</span>
                                                )}
                                                {item.color && (
                                                    <span className="text-[10px] font-bold text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200 shadow-sm uppercase tracking-wider">{item.color}</span>
                                                )}
                                                {item.talla && (
                                                    <span className="text-xs font-black text-amber-900 bg-gradient-to-br from-amber-100 to-amber-200 px-2 py-0.5 rounded-md border border-amber-300 shadow-sm">{item.talla}</span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        }

                        return <p className="text-sm font-medium text-slate-800">{JSON.stringify(sizesObj)}</p>;
                    })()}
                </div>

                {/* Design Notes & Comments */}
                {(order.notasDiseño || order.comments) && (
                    <div className="bg-white/90 border border-slate-200 rounded-xl p-3 shadow-sm space-y-2">
                        {order.notasDiseño && (
                            <div className="bg-indigo-50/70 p-2.5 rounded-lg border border-indigo-100">
                                <span className="text-[10px] font-black text-indigo-500 uppercase tracking-wider mb-1 block">Notas de Diseño</span>
                                <p className="text-sm font-semibold text-indigo-900 leading-tight">{order.notasDiseño}</p>
                            </div>
                        )}
                        {order.comments && (
                            <div className={order.notasDiseño ? "pt-2 border-t border-slate-100" : ""}>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Comentarios</span>
                                <p className="text-xs text-slate-600 italic">"{order.comments}"</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default OrderDetails;
