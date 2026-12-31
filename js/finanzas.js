/**
 * SISTEMA MONARCA / EMILY OS · MÓDULO DE FINANZAS PERSONALES
 * Ingresos (Fijos vs Aleatorios), Gastos agrupados por Categorías Dinámicas,
 * Deudas, Metas de Ahorro Quincenales, Regla 50/40/10 y Gráfica Ejecutiva.
 */

function obtenerFechaMesFinanzas() {
    var offset = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.mesOffset) || 0;
    var d = new Date();
    d.setDate(1); // Fijar día 1 para evitar desbordes al cambiar meses
    d.setMonth(d.getMonth() + offset);
    return d;
}

function calcularSemanasDelMes(anio, mes) {
    var primerDia = new Date(anio, mes, 1);
    var ultimoDia = new Date(anio, mes + 1, 0);

    // En JS getDay(): Domingo = 0, Lunes = 1, ..., Sábado = 6
    // Desplazamiento para que la semana siempre inicie en LUNES:
    var diaSemanaPrimer = (primerDia.getDay() + 6) % 7; 
    var actualLunes = new Date(anio, mes, 1 - diaSemanaPrimer);

    var semanas = [];
    while (actualLunes <= ultimoDia) {
        var domingoFin = new Date(actualLunes.getFullYear(), actualLunes.getMonth(), actualLunes.getDate() + 6);
        var num = semanas.length + 1;

        var diaIni = actualLunes.getDate();
        var diaFin = domingoFin.getDate();

        var yIni = actualLunes.getFullYear();
        var mIni = String(actualLunes.getMonth() + 1).padStart(2, '0');
        var dIni = String(diaIni).padStart(2, '0');
        var claveIni = yIni + '-' + mIni + '-' + dIni;

        var yFin = domingoFin.getFullYear();
        var mFin = String(domingoFin.getMonth() + 1).padStart(2, '0');
        var dFin = String(diaFin).padStart(2, '0');
        var claveFin = yFin + '-' + mFin + '-' + dFin;

        var diasSemana = [];
        for (var step = 0; step < 7; step++) {
            var diaPaso = new Date(actualLunes.getFullYear(), actualLunes.getMonth(), actualLunes.getDate() + step);
            diasSemana.push(diaPaso.getDate());
        }

        semanas.push({
            num: num,
            clave: 'sem' + num,
            inicioDia: diaIni,
            finDia: diaFin,
            claveIni: claveIni,
            claveFin: claveFin,
            dias: diasSemana,
            etiqueta: 'Sem ' + num + ' (' + diaIni + '-' + diaFin + ')'
        });

        actualLunes = new Date(actualLunes.getFullYear(), actualLunes.getMonth(), actualLunes.getDate() + 7);
    }
    return semanas;
}

function obtenerSemanaActualParaMes(anio, mes) {
    var hoy = new Date();
    var y = hoy.getFullYear();
    var m = String(hoy.getMonth() + 1).padStart(2, '0');
    var d = String(hoy.getDate()).padStart(2, '0');
    var hoyStr = y + '-' + m + '-' + d;

    var semanas = calcularSemanasDelMes(anio, mes);
    for (var i = 0; i < semanas.length; i++) {
        if (hoyStr >= semanas[i].claveIni && hoyStr <= semanas[i].claveFin) {
            return semanas[i].clave;
        }
    }
    return semanas.length > 0 ? semanas[0].clave : 'sem1';
}

function obtenerSemanasMesActivo() {
    var f = obtenerFechaMesFinanzas();
    return calcularSemanasDelMes(f.getFullYear(), f.getMonth());
}

function obtenerTituloPeriodo(vq) {
    if (vq === 'mes') return 'Mes Completo';
    var semanas = obtenerSemanasMesActivo();
    var s = semanas.find(function(x) { return x.clave === vq; });
    if (s) return s.etiqueta;
    if (vq === 'q1') return '1.ª Quincena (1-15)';
    if (vq === 'q2') return '2.ª Quincena (16-31)';
    return 'Período Activo';
}

function obtenerNombrePeriodo(vq) {
    if (vq === 'mes') return 'este mes';
    var semanas = obtenerSemanasMesActivo();
    var s = semanas.find(function(x) { return x.clave === vq; });
    if (s) return 'la ' + s.etiqueta;
    if (vq === 'q1') return 'la 1.ª Quincena';
    if (vq === 'q2') return 'la 2.ª Quincena';
    return 'este período';
}

var ESTADO_FINANZAS = window.ESTADO_FINANZAS || {
    mesOffset: 0,
    chartInstance: null,
    tabIngresosActivo: 'todos',
    vistaQuincena: 'sem1',
    modoGrafico: 'comparativa',
    reglaCorteCobro: 'auto',
    filtroGastos: 'todos',
    seccionActiva: 'panel',
    calDiaSeleccionado: null,
    calFiltroTipo: 'todos',
    calUltimoMovimiento: null
};
window.ESTADO_FINANZAS = ESTADO_FINANZAS;

function cambiarCorteRegla504010(corte) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    var valido = (corte === 'dia15' || corte === 'ultimo' || corte === 'ambos') ? corte : 'auto';
    window.ESTADO_FINANZAS.reglaCorteCobro = valido;
    renderizarFinanzas(APP_STATE.finanzas);
}
window.cambiarCorteRegla504010 = cambiarCorteRegla504010;

function cargarFinanzas() {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.mesOffset = 0; // Al entrar, siempre al mes actual
    window.ESTADO_FINANZAS.reglaCorteCobro = 'auto';
    if (!window.ESTADO_FINANZAS.seccionActiva) window.ESTADO_FINANZAS.seccionActiva = 'panel';
    if (!window.ESTADO_FINANZAS.calFiltroTipo) window.ESTADO_FINANZAS.calFiltroTipo = 'todos';
    var fechaMes = obtenerFechaMesFinanzas();
    var semActual = obtenerSemanaActualParaMes(fechaMes.getFullYear(), fechaMes.getMonth());
    cambiarPeriodoFinanzas(semActual, true);
    inicializarComparacionesAhorroPorDefecto();
    if (typeof cambiarSeccionFinanzas === 'function') {
        cambiarSeccionFinanzas(window.ESTADO_FINANZAS.seccionActiva, true);
    }
    renderizarFinanzas(APP_STATE.finanzas);
    notificarToastSiHayRetrasosFinanzas();
    if (typeof actualizarTasasBCV === 'function') {
        actualizarTasasBCV(false);
    }
}

function cambiarModoGrafico(modo) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.modoGrafico = modo;
    var b50 = document.getElementById('btn-chart-504010');
    var bDona = document.getElementById('btn-chart-dona');
    if (b50) b50.classList.toggle('active', modo === 'comparativa');
    if (bDona) bDona.classList.toggle('active', modo === 'dona');
    renderizarFinanzas(APP_STATE.finanzas);
}

function cambiarFiltroGastosUI(filtro) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.filtroGastos = filtro;
    var bT = document.getElementById('tab-gastos-todos');
    var bP = document.getElementById('tab-gastos-programados');
    var bO = document.getElementById('tab-gastos-ocasionales');
    if (bT) bT.classList.toggle('active', filtro === 'todos');
    if (bP) bP.classList.toggle('active', filtro === 'programados');
    if (bO) bO.classList.toggle('active', filtro === 'ocasionales');
    renderizarFinanzas(APP_STATE.finanzas);
}

function seleccionarTipoGastoModal(tipo) {
    var inTipo = document.getElementById('modal-gasto-tipo');
    if (inTipo) inTipo.value = tipo;

    var btnP = document.getElementById('btn-modal-gasto-tipo-prog');
    var btnO = document.getElementById('btn-modal-gasto-tipo-ocas');
    var grpDia = document.getElementById('grupo-gasto-dia');
    var grpFecha = document.getElementById('grupo-gasto-fecha');
    var inNom = document.getElementById('modal-gasto-nombre');
    var inF = document.getElementById('modal-gasto-fuente');

    if (tipo === 'programado') {
        if (btnP) {
            btnP.style.background = '#1e263c';
            btnP.style.borderColor = '#f59e0b';
            btnP.style.color = '#fbbf24';
            btnP.setAttribute('aria-pressed', 'true');
        }
        if (btnO) {
            btnO.style.background = 'transparent';
            btnO.style.borderColor = 'rgba(255, 255, 255, 0.1)';
            btnO.style.color = '#94a3b8';
            btnO.setAttribute('aria-pressed', 'false');
        }
        if (grpDia) grpDia.style.display = 'block';
        if (grpFecha) grpFecha.style.display = 'block';
        var lblFProg = document.getElementById('label-modal-gasto-fecha');
        if (lblFProg) lblFProg.textContent = 'Fecha exacta de pago (opcional — déjalo vacío si es mensual)';
        var panelPresP = document.getElementById('grupo-gasto-prestamo-panel');
        if (panelPresP) panelPresP.style.display = 'none';
        var inEditP = document.getElementById('modal-gasto-edit-id');
        var chkDescP = document.getElementById('modal-gasto-descontar-ahora');
        if (chkDescP && !(inEditP && inEditP.value)) chkDescP.checked = false;
        if (inNom) inNom.placeholder = "Ej: Pago préstamo Emilia, Gasolina, Alquiler...";
        if (inF) inF.placeholder = "Ej: Detalle adicional o notas de este pago programado...";
    } else {
        if (btnP) {
            btnP.style.background = 'transparent';
            btnP.style.borderColor = 'rgba(255, 255, 255, 0.1)';
            btnP.style.color = '#94a3b8';
            btnP.setAttribute('aria-pressed', 'false');
        }
        if (btnO) {
            btnO.style.background = '#1e263c';
            btnO.style.borderColor = '#ef4444';
            btnO.style.color = '#f87171';
            btnO.setAttribute('aria-pressed', 'true');
        }
        if (grpDia) grpDia.style.display = 'none';
        if (grpFecha) grpFecha.style.display = 'block';
        if (inNom) inNom.placeholder = "Ej: Salida con Gerardo, Compra rápida, Repuesto...";
        if (inF) inF.placeholder = "Ej: Detalle de cosas incluidas o usa la mini calculadora...";

        var inFecha = document.getElementById('modal-gasto-fecha');
        if (inFecha && !inFecha.value) {
            var hoy = new Date();
            var y = hoy.getFullYear();
            var m = String(hoy.getMonth() + 1).padStart(2, '0');
            var d = String(hoy.getDate()).padStart(2, '0');
            inFecha.value = y + '-' + m + '-' + d;
        }
    }
}

function obtenerTasaConversionFinanzas(tasaModo) {
    var modo = (tasaModo === 'paralelo' || tasaModo === 'eur') ? tasaModo : 'bcv';
    if (typeof obtenerTasaParaTarjeta === 'function') {
        var res = obtenerTasaParaTarjeta(modo);
        if (res && res.valor > 0) return res;
    }
    var cache = (typeof leerCacheTasasBCV === 'function') ? (leerCacheTasasBCV() || {}) : {};
    var usdBcv = Number(cache.usd) || 0;
    var eurBcv = Number(cache.eur) || 0;
    var par = Number(cache.paralelo) || 0;
    if (modo === 'paralelo' && par > 0) return { valor: par, label: 'Paralelo', fallback: false };
    if (modo === 'eur' && eurBcv > 0) return { valor: eurBcv, label: 'Euro BCV', fallback: false };
    if (usdBcv > 0) return { valor: usdBcv, label: 'BCV USD', fallback: modo !== 'bcv' };
    if (par > 0) return { valor: par, label: 'Paralelo', fallback: true };
    return { valor: 0, label: 'Sin tasa', fallback: true };
}

function convertirMontoFinanzasAUsd(montoInput, moneda, tasaModo) {
    var val = Math.max(0, Number(montoInput) || 0);
    var mon = (moneda === 'VES') ? 'VES' : 'USD';
    var tasaInfo = obtenerTasaConversionFinanzas(tasaModo);
    if (mon === 'VES') {
        if (!tasaInfo.valor || tasaInfo.valor <= 0) {
            return { valido: false, usd: 0, bs: val, tasaUsada: 0, tasaLabel: tasaInfo.label, monedaOrigen: 'VES' };
        }
        var usdConv = Math.round((val / tasaInfo.valor) * 100) / 100;
        return { valido: true, usd: usdConv, bs: Math.round(val * 100) / 100, tasaUsada: tasaInfo.valor, tasaLabel: tasaInfo.label, monedaOrigen: 'VES' };
    }
    var bsEq = tasaInfo.valor > 0 ? Math.round((val * tasaInfo.valor) * 100) / 100 : 0;
    return { valido: true, usd: Math.round(val * 100) / 100, bs: bsEq, tasaUsada: tasaInfo.valor || 0, tasaLabel: tasaInfo.label, monedaOrigen: 'USD' };
}

function obtenerMesClaveVistaFinanzas() {
    var fechaMes = (typeof obtenerFechaMesFinanzas === 'function') ? obtenerFechaMesFinanzas() : new Date();
    return fechaMes.getFullYear() + '-' + String(fechaMes.getMonth() + 1).padStart(2, '0');
}

function obtenerMesClaveFechaFinanzas(val) {
    if (!val) return '';
    if (typeof val === 'string') {
        var s = val.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s) || /^\d{4}-\d{2}$/.test(s)) {
            return s.slice(0, 7);
        }
        var dStr = new Date(s);
        if (!isNaN(dStr.getTime())) {
            return dStr.getFullYear() + '-' + String(dStr.getMonth() + 1).padStart(2, '0');
        }
        if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7);
        return '';
    }
    var d = new Date(val);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function _mesAnteriorClaveFinanzas(mesClave) {
    var base = (typeof mesClave === 'string' && /^\d{4}-\d{2}/.test(mesClave)) ? mesClave.slice(0, 7) : obtenerMesClaveFechaFinanzas(new Date());
    var parts = base.split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10) - 1;
    var dt = new Date(y, m - 1, 1);
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
}

function esItemRecurrenteMensualReal(item, esGasto) {
    if (!item) return false;
    if (esGasto) {
        if (item.tipo === 'ocasional' || item.esPrestamo || item.fechaManualFija) return false;
        if (item.tipo !== 'programado' && !item.dia) return false;
        if (item.fecha && typeof item.fecha === 'string' && item.fecha.length >= 10) {
            if (!item.dia) return false;
            var diaF = parseInt(item.fecha.slice(8, 10), 10);
            var diaObj = parseInt(item.dia, 10);
            if (!isNaN(diaF) && !isNaN(diaObj) && diaF !== diaObj) {
                return true;
            }
            return false;
        }
        return true;
    }

    var info = clasificarOrigenIngreso(item);
    if (info.tipoDestino !== 'fija') return false;
    if (item.ventaId || item.cuotaId || item.prestamoGastoId || item.esCobroPrestamo || item.fechaManualFija) return false;
    var esBoomMesFijo = /^ING-BOOM-\d{4}-\d{2}/.test(String(item.id || ''));
    if (esBoomMesFijo) return false;
    if (item.fecha && typeof item.fecha === 'string' && item.fecha.length >= 10) {
        if (!item.dia) return false;
        var diaFI = parseInt(item.fecha.slice(8, 10), 10);
        var diaOI = parseInt(item.dia, 10);
        if (!isNaN(diaFI) && !isNaN(diaOI) && diaFI !== diaOI) {
            return true;
        }
        return false;
    }
    return true;
}

function _inferirMesItemNoRecurrenteFinanzas(item, esGasto) {
    if (!item) return '';
    var m = obtenerMesClaveFechaFinanzas(item.fecha);
    if (m) return m;
    var idStr = String(item.id || '');
    var boomM = /^ING-BOOM-(\d{4}-\d{2})/.exec(idStr);
    if (boomM) return boomM[1];
    m = obtenerMesClaveFechaFinanzas(esGasto ? item.fechaPago : item.fechaCobro);
    if (m) return m;
    m = obtenerMesClaveFechaFinanzas(item.timestamp || item.fechaCreacion);
    if (m) return m;
    var idTsM = /^(?:ING|GAS|DEUDA)-(\d{12,14})/.exec(idStr);
    if (idTsM) {
        m = obtenerMesClaveFechaFinanzas(Number(idTsM[1]));
        if (m) return m;
    }
    return '';
}

function resolverFechaMovEnMesFinanzas(item, esGasto, anioActivo, mesActivo) {
    var mesClave = anioActivo + '-' + String(mesActivo + 1).padStart(2, '0');
    var totalDiasMes = new Date(anioActivo, mesActivo + 1, 0).getDate();
    var esRec = esItemRecurrenteMensualReal(item, esGasto);
    if (esRec) {
        var excMap = (item && item.excepcionesMes && typeof item.excepcionesMes === 'object') ? item.excepcionesMes : null;
        if (excMap) {
            var keysExc = Object.keys(excMap);
            for (var i = 0; i < keysExc.length; i++) {
                var fDest = excMap[keysExc[i]];
                if (typeof fDest === 'string' && fDest.length >= 10 && fDest.slice(0, 7) === mesClave) {
                    return {
                        aplica: true,
                        fechaISO: fDest.slice(0, 10),
                        esRecurrente: true,
                        esExcepcion: true,
                        excMesTxt: fDest.slice(0, 10),
                        mesOrigenRegla: keysExc[i]
                    };
                }
            }
            if (typeof excMap[mesClave] === 'string' && excMap[mesClave].length >= 7 && excMap[mesClave].slice(0, 7) !== mesClave) {
                return { aplica: false, fechaISO: '', esRecurrente: true, esExcepcion: true, excMesTxt: '', mesOrigenRegla: mesClave };
            }
        }
        var diaRec = Math.min(Math.max(1, parseInt(item && item.dia, 10) || (esGasto ? 16 : 15)), totalDiasMes);
        var fRec = anioActivo + '-' + String(mesActivo + 1).padStart(2, '0') + '-' + String(diaRec).padStart(2, '0');
        return {
            aplica: true,
            fechaISO: fRec,
            esRecurrente: true,
            esExcepcion: false,
            excMesTxt: '',
            mesOrigenRegla: mesClave
        };
    }

    var mesItem = _inferirMesItemNoRecurrenteFinanzas(item, esGasto);
    if (mesItem && mesItem !== mesClave) {
        return { aplica: false, fechaISO: '', esRecurrente: false, esExcepcion: false, excMesTxt: '', mesOrigenRegla: mesClave };
    }
    if (!mesItem) {
        return { aplica: false, fechaISO: '', esRecurrente: false, esExcepcion: false, excMesTxt: '', mesOrigenRegla: mesClave };
    }
    var diaSolo = Math.min(Math.max(1, parseInt(item && item.dia, 10) || 15), totalDiasMes);
    var fExact = (item && item.fecha && typeof item.fecha === 'string' && item.fecha.length >= 10)
        ? item.fecha.slice(0, 10)
        : (anioActivo + '-' + String(mesActivo + 1).padStart(2, '0') + '-' + String(diaSolo).padStart(2, '0'));
    return {
        aplica: true,
        fechaISO: fExact,
        esRecurrente: false,
        esExcepcion: false,
        excMesTxt: '',
        mesOrigenRegla: mesClave
    };
}

function _sincronizarEspejoEstadoHoyItemFinanzas(item, esGasto) {
    if (!item || !esItemRecurrenteMensualReal(item, esGasto)) return;
    var hoyMes = obtenerMesClaveFechaFinanzas(new Date());
    if (esGasto) {
        var mapG = (item.pagosPorMes && typeof item.pagosPorMes === 'object') ? item.pagosPorMes : {};
        var regHoyG = mapG[hoyMes];
        item.pagado = !!(regHoyG && regHoyG.pagado);
        item.montoAbonado = regHoyG ? (Number(regHoyG.montoAbonado) || 0) : 0;
        if (regHoyG && regHoyG.fechaPago) item.fechaPago = regHoyG.fechaPago;
        else delete item.fechaPago;
    } else {
        var mapI = (item.cobrosPorMes && typeof item.cobrosPorMes === 'object') ? item.cobrosPorMes : {};
        var regHoyI = mapI[hoyMes];
        item.cobrado = !!(regHoyI && regHoyI.cobrado);
        if (item.cobrado && regHoyI && regHoyI.montoCobrado !== null && regHoyI.montoCobrado !== undefined) {
            item.montoCobrado = regHoyI.montoCobrado;
        } else {
            delete item.montoCobrado;
        }
        if (item.cobrado && regHoyI && regHoyI.fechaCobro) item.fechaCobro = regHoyI.fechaCobro;
        else delete item.fechaCobro;
    }
}

function _migrarEstadoMensualItemFinanzas(item, esGasto) {
    if (!item || !esItemRecurrenteMensualReal(item, esGasto)) return;
    var hoyMes = obtenerMesClaveFechaFinanzas(new Date());
    var mesAnt = _mesAnteriorClaveFinanzas(hoyMes);

    if (esGasto) {
        if (item.pagosPorMes && typeof item.pagosPorMes === 'object') return;
        item.pagosPorMes = {};
        if (Array.isArray(item.abonos) && item.abonos.length > 0) {
            item.abonos.forEach(function(ab) {
                if (!ab) return;
                var mKey = obtenerMesClaveFechaFinanzas(ab.fecha) || obtenerMesClaveFechaFinanzas(item.fechaPago) || obtenerMesClaveFechaFinanzas(item.timestamp) || mesAnt;
                if (!item.pagosPorMes[mKey]) {
                    item.pagosPorMes[mKey] = {
                        pagado: false,
                        montoAbonado: 0,
                        fechaPago: '',
                        abonos: [],
                        tarjetaId: item.tarjetaId || null,
                        tarjetasMovs: [],
                        tarjetaDeltaNativo: 0,
                        tarjetaDeltaUsdRef: 0
                    };
                }
                item.pagosPorMes[mKey].abonos.push(ab);
            });
            var totalG = Math.max(0, Number(item.monto) || 0);
            Object.keys(item.pagosPorMes).forEach(function(mk) {
                var rG = item.pagosPorMes[mk];
                var sumA = 0;
                (rG.abonos || []).forEach(function(a) { sumA += (Number(a.montoUsd) || 0); });
                rG.montoAbonado = Math.min(totalG, Math.round(sumA * 100) / 100);
                rG.pagado = (rG.montoAbonado >= totalG - 0.009 && totalG > 0);
                if (rG.pagado && !rG.fechaPago) {
                    var ultAb = rG.abonos[rG.abonos.length - 1];
                    rG.fechaPago = (ultAb && ultAb.fecha) ? ultAb.fecha : (item.fechaPago || '');
                }
            });
            item.abonos = [];
        } else if (item.pagado) {
            var mesPago = obtenerMesClaveFechaFinanzas(item.fechaPago) ||
                obtenerMesClaveFechaFinanzas(item.fecha) ||
                obtenerMesClaveFechaFinanzas(item.timestamp) ||
                obtenerMesClaveFechaFinanzas(item.fechaActualizacion) ||
                mesAnt;
            item.pagosPorMes[mesPago] = {
                pagado: true,
                montoAbonado: Number(item.montoAbonado) || Number(item.monto) || 0,
                fechaPago: item.fechaPago || '',
                abonos: [],
                tarjetaId: item.tarjetaId || null,
                tarjetasMovs: Array.isArray(item.tarjetasMovs) ? item.tarjetasMovs.slice() : [],
                tarjetaDeltaNativo: item.tarjetaDeltaNativo || 0,
                tarjetaDeltaUsdRef: item.tarjetaDeltaUsdRef || 0
            };
            if (mesPago !== hoyMes) {
                item.tarjetasMovs = [];
                delete item.tarjetaDeltaNativo;
                delete item.tarjetaDeltaUsdRef;
            }
        }
        _sincronizarEspejoEstadoHoyItemFinanzas(item, true);
        return;
    }

    if (item.cobrosPorMes && typeof item.cobrosPorMes === 'object') return;
    item.cobrosPorMes = {};
    if (item.cobrado) {
        var mesCob = obtenerMesClaveFechaFinanzas(item.fechaCobro) ||
            obtenerMesClaveFechaFinanzas(item.fecha) ||
            obtenerMesClaveFechaFinanzas(item.timestamp) ||
            obtenerMesClaveFechaFinanzas(item.fechaActualizacion) ||
            mesAnt;
        item.cobrosPorMes[mesCob] = {
            cobrado: true,
            montoCobrado: (item.montoCobrado !== undefined && item.montoCobrado !== null && item.montoCobrado !== '')
                ? Number(item.montoCobrado)
                : (Number(item.monto) || 0),
            fechaCobro: item.fechaCobro || '',
            tarjetaId: item.tarjetaId || null,
            tarjetasMovs: Array.isArray(item.tarjetasMovs) ? item.tarjetasMovs.slice() : [],
            tarjetasDistribucion: Array.isArray(item.tarjetasDistribucion) ? item.tarjetasDistribucion.slice() : [],
            tarjetaDeltaNativo: item.tarjetaDeltaNativo || 0,
            tarjetaDeltaUsdRef: item.tarjetaDeltaUsdRef || 0
        };
        if (mesCob !== hoyMes) {
            item.tarjetasMovs = [];
            delete item.tarjetaDeltaNativo;
            delete item.tarjetaDeltaUsdRef;
        }
    }
    _sincronizarEspejoEstadoHoyItemFinanzas(item, false);
}

function obtenerEstadoCobroIngresoEnMes(item, mesClave) {
    if (!item) {
        return { cobrado: false, montoCobrado: null, fechaCobro: '', tarjetaId: null, tarjetasMovs: [], tarjetasDistribucion: [], tarjetaDeltaNativo: 0, tarjetaDeltaUsdRef: 0 };
    }
    if (!esItemRecurrenteMensualReal(item, false)) {
        return {
            cobrado: !!item.cobrado,
            montoCobrado: (item.montoCobrado !== undefined && item.montoCobrado !== null && item.montoCobrado !== '') ? Number(item.montoCobrado) : null,
            fechaCobro: item.fechaCobro || '',
            tarjetaId: item.tarjetaId || null,
            tarjetasMovs: Array.isArray(item.tarjetasMovs) ? item.tarjetasMovs : [],
            tarjetasDistribucion: Array.isArray(item.tarjetasDistribucion) ? item.tarjetasDistribucion : [],
            tarjetaDeltaNativo: item.tarjetaDeltaNativo || 0,
            tarjetaDeltaUsdRef: item.tarjetaDeltaUsdRef || 0
        };
    }
    _migrarEstadoMensualItemFinanzas(item, false);
    var mKey = (mesClave && /^\d{4}-\d{2}/.test(mesClave)) ? mesClave.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    var reg = (item.cobrosPorMes && item.cobrosPorMes[mKey]) ? item.cobrosPorMes[mKey] : null;
    if (!reg || !reg.cobrado) {
        return {
            cobrado: false,
            montoCobrado: null,
            fechaCobro: '',
            tarjetaId: item.tarjetaId || null,
            tarjetasMovs: [],
            tarjetasDistribucion: Array.isArray(item.tarjetasDistribucion) ? item.tarjetasDistribucion : [],
            tarjetaDeltaNativo: 0,
            tarjetaDeltaUsdRef: 0
        };
    }
    return reg;
}

function obtenerORegistrarCobroMesIngresoFinanzas(item, mesClave) {
    if (!item || !esItemRecurrenteMensualReal(item, false)) return item;
    _migrarEstadoMensualItemFinanzas(item, false);
    var mKey = (mesClave && /^\d{4}-\d{2}/.test(mesClave)) ? mesClave.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    if (!item.cobrosPorMes || typeof item.cobrosPorMes !== 'object') item.cobrosPorMes = {};
    if (!item.cobrosPorMes[mKey] || typeof item.cobrosPorMes[mKey] !== 'object') {
        item.cobrosPorMes[mKey] = {
            cobrado: false,
            montoCobrado: null,
            fechaCobro: '',
            tarjetaId: item.tarjetaId || null,
            tarjetasMovs: [],
            tarjetasDistribucion: Array.isArray(item.tarjetasDistribucion) ? item.tarjetasDistribucion.slice() : [],
            tarjetaDeltaNativo: 0,
            tarjetaDeltaUsdRef: 0
        };
    }
    return item.cobrosPorMes[mKey];
}

function obtenerEstadoPagoGastoEnMes(gasto, mesClave) {
    if (!gasto) {
        return { pagado: false, montoAbonado: 0, fechaPago: '', abonos: [], tarjetaId: null, tarjetasMovs: [], tarjetaDeltaNativo: 0, tarjetaDeltaUsdRef: 0 };
    }
    if (!esItemRecurrenteMensualReal(gasto, true)) {
        return {
            pagado: !!gasto.pagado,
            montoAbonado: Number(gasto.montoAbonado) || (gasto.pagado ? (Number(gasto.monto) || 0) : 0),
            fechaPago: gasto.fechaPago || '',
            abonos: Array.isArray(gasto.abonos) ? gasto.abonos : [],
            tarjetaId: gasto.tarjetaId || null,
            tarjetasMovs: Array.isArray(gasto.tarjetasMovs) ? gasto.tarjetasMovs : [],
            tarjetaDeltaNativo: gasto.tarjetaDeltaNativo || 0,
            tarjetaDeltaUsdRef: gasto.tarjetaDeltaUsdRef || 0
        };
    }
    _migrarEstadoMensualItemFinanzas(gasto, true);
    var mKey = (mesClave && /^\d{4}-\d{2}/.test(mesClave)) ? mesClave.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    var reg = (gasto.pagosPorMes && gasto.pagosPorMes[mKey]) ? gasto.pagosPorMes[mKey] : null;
    if (!reg) {
        return {
            pagado: false,
            montoAbonado: 0,
            fechaPago: '',
            abonos: [],
            tarjetaId: gasto.tarjetaId || null,
            tarjetasMovs: [],
            tarjetaDeltaNativo: 0,
            tarjetaDeltaUsdRef: 0
        };
    }
    if (!Array.isArray(reg.abonos)) reg.abonos = [];
    return reg;
}

function obtenerORegistrarPagoMesGastoFinanzas(gasto, mesClave) {
    if (!gasto || !esItemRecurrenteMensualReal(gasto, true)) return gasto;
    _migrarEstadoMensualItemFinanzas(gasto, true);
    var mKey = (mesClave && /^\d{4}-\d{2}/.test(mesClave)) ? mesClave.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    if (!gasto.pagosPorMes || typeof gasto.pagosPorMes !== 'object') gasto.pagosPorMes = {};
    if (!gasto.pagosPorMes[mKey] || typeof gasto.pagosPorMes[mKey] !== 'object') {
        gasto.pagosPorMes[mKey] = {
            pagado: false,
            montoAbonado: 0,
            fechaPago: '',
            abonos: [],
            tarjetaId: gasto.tarjetaId || null,
            tarjetasMovs: [],
            tarjetaDeltaNativo: 0,
            tarjetaDeltaUsdRef: 0
        };
    }
    if (!Array.isArray(gasto.pagosPorMes[mKey].abonos)) gasto.pagosPorMes[mKey].abonos = [];
    return gasto.pagosPorMes[mKey];
}

function sanearDatosFinanzasRecurrentesYCategorias(f) {
    if (!f) return;
    if (!Array.isArray(f.categoriasGastos) || f.categoriasGastos.length === 0) {
        f.categoriasGastos = JSON.parse(JSON.stringify(DEFAULT_STATE.finanzas.categoriasGastos));
    } else {
        var elimCats = (typeof APP_STATE !== 'undefined' && APP_STATE && APP_STATE._eliminados && Array.isArray(APP_STATE._eliminados.finanzas_categoriasGastos))
            ? APP_STATE._eliminados.finanzas_categoriasGastos
            : [];
        var tienePrestamosCat = f.categoriasGastos.some(function(c) {
            return c && (c.id === 'CAT-PRESTAMOS' || String(c.nombre || '').toLowerCase().indexOf('prestam') !== -1 || String(c.nombre || '').toLowerCase().indexOf('préstam') !== -1);
        });
        if (!tienePrestamosCat && elimCats.indexOf('CAT-PRESTAMOS') === -1) {
            var idxOtros = f.categoriasGastos.findIndex(function(c) { return c && c.id === 'CAT-OTROS'; });
            var catPres = { id: 'CAT-PRESTAMOS', nombre: 'Préstamos', icono: '🤝', color: '#38bdf8' };
            if (idxOtros >= 0) f.categoriasGastos.splice(idxOtros, 0, catPres);
            else f.categoriasGastos.push(catPres);
        }
    }

    // Limpiar entradas ficticias de pruebas antiguas (ej. "Venta Auriculares Pro") y ventas de Almacén huérfanas
    if (Array.isArray(f.ingresos) && f.ingresos.length > 0) {
        var ventasInvMap = null;
        if (typeof APP_STATE !== 'undefined' && APP_STATE && APP_STATE.inventario && Array.isArray(APP_STATE.inventario.ventas)) {
            ventasInvMap = {};
            APP_STATE.inventario.ventas.forEach(function(v) {
                if (v && v.id) ventasInvMap[v.id] = true;
            });
        }
        var huboLimpiezaFicticia = false;
        f.ingresos = f.ingresos.filter(function(item) {
            if (!item) return false;
            var txtIng = String(item.fuente || item.concepto || item.nombre || item.titulo || '').toLowerCase().trim();
            var esFicticioAuric = txtIng.indexOf('venta auriculares pro') !== -1;
            var esVentaHuerfana = !!(item.ventaId && ventasInvMap && !ventasInvMap[item.ventaId] && !item.cobrado);
            if (esFicticioAuric || esVentaHuerfana) {
                if (item.id && typeof registrarTombstone === 'function') {
                    registrarTombstone('finanzas_ingresos', item.id);
                }
                huboLimpiezaFicticia = true;
                return false;
            }
            return true;
        });
        if (huboLimpiezaFicticia && typeof MonarcaDB !== 'undefined' && typeof APP_STATE !== 'undefined' && APP_STATE) {
            MonarcaDB.save(APP_STATE);
        }
    }

    (f.ingresos || []).forEach(function(item) {
        if (!item) return;
        if (esItemRecurrenteMensualReal(item, false) && item.fecha && typeof item.fecha === 'string' && item.fecha.length >= 10) {
            var dFecha = parseInt(item.fecha.slice(8, 10), 10);
            var dReg = parseInt(item.dia, 10);
            if (!isNaN(dFecha) && !isNaN(dReg) && dFecha !== dReg) {
                item.fecha = '';
            }
        } else if (!item.cobrado && /^ING-BOOM-\d{4}-\d{2}/.test(String(item.id || '')) && item.dia && item.fecha && typeof item.fecha === 'string' && item.fecha.length >= 10) {
            var dFechaB = parseInt(item.fecha.slice(8, 10), 10);
            var dRegB = parseInt(item.dia, 10);
            if (!isNaN(dFechaB) && !isNaN(dRegB) && dFechaB !== dRegB) {
                var ymB = String(item.id).slice(9, 16);
                item.fecha = ymB + '-' + String(Math.min(31, Math.max(1, dRegB))).padStart(2, '0');
            }
        }
        if (esItemRecurrenteMensualReal(item, false)) {
            _migrarEstadoMensualItemFinanzas(item, false);
        }
    });

    (f.gastos || []).forEach(function(item) {
        if (!item) return;
        if (esItemRecurrenteMensualReal(item, true) && item.fecha && typeof item.fecha === 'string' && item.fecha.length >= 10) {
            var dFechaG = parseInt(item.fecha.slice(8, 10), 10);
            var dRegG = parseInt(item.dia, 10);
            if (!isNaN(dFechaG) && !isNaN(dRegG) && dFechaG !== dRegG) {
                item.fecha = '';
            }
        }
        if (esItemRecurrenteMensualReal(item, true)) {
            _migrarEstadoMensualItemFinanzas(item, true);
        }
    });
}

function seleccionarDireccionPrestamoGasto(dir) {
    var d = (dir === 'otorgado') ? 'otorgado' : 'recibido';
    var inDir = document.getElementById('modal-gasto-prestamo-direccion');
    if (inDir) inDir.value = d;
    var btnRec = document.getElementById('btn-prestamo-dir-recibido');
    var btnOtor = document.getElementById('btn-prestamo-dir-otorgado');
    var boxOtor = document.getElementById('grupo-prestamo-otorgado-campos');
    var hintRec = document.getElementById('prestamo-dir-recibido-hint');
    if (btnRec) btnRec.classList.toggle('is-active', d === 'recibido');
    if (btnOtor) btnOtor.classList.toggle('is-active', d === 'otorgado');
    if (boxOtor) boxOtor.style.display = (d === 'otorgado') ? 'block' : 'none';
    if (hintRec) hintRec.style.display = (d === 'recibido') ? 'block' : 'none';

    var inEdit = document.getElementById('modal-gasto-edit-id');
    var chkDesc = document.getElementById('modal-gasto-descontar-ahora');
    if (d === 'recibido') {
        if (typeof seleccionarTipoGastoModal === 'function') seleccionarTipoGastoModal('programado');
        if (chkDesc && !(inEdit && inEdit.value)) chkDesc.checked = false;
    } else {
        if (typeof seleccionarTipoGastoModal === 'function') seleccionarTipoGastoModal('ocasional');
        if (chkDesc && !(inEdit && inEdit.value)) chkDesc.checked = true;
    }
}
if (typeof window !== 'undefined') {
    window.seleccionarDireccionPrestamoGasto = seleccionarDireccionPrestamoGasto;
}

function esCategoriaPrestamoNombre(nombreCat) {
    var c = String(nombreCat || '').toLowerCase().trim();
    return c.indexOf('prestam') !== -1 || c.indexOf('préstam') !== -1;
}

function alCambiarCategoriaEnModalGasto() {
    var inCat = document.getElementById('modal-gasto-categoria');
    var inPilar = document.getElementById('modal-gasto-pilar');
    var inNom = document.getElementById('modal-gasto-nombre');
    var lblNom = document.getElementById('label-modal-gasto-nombre');
    var inFu = document.getElementById('modal-gasto-fuente');
    var lblFu = document.getElementById('label-modal-gasto-fuente');
    var lblFecha = document.getElementById('label-modal-gasto-fecha');
    var panelPres = document.getElementById('grupo-gasto-prestamo-panel');
    var inEditId = document.getElementById('modal-gasto-edit-id');
    var inTipo = document.getElementById('modal-gasto-tipo');
    if (!inCat) return;

    var esProgActual = Boolean(inTipo && inTipo.value === 'programado');
    var esCatPres = esCategoriaPrestamoNombre(inCat.value);
    var inDir = document.getElementById('modal-gasto-prestamo-direccion');
    var dirVal = inDir ? inDir.value : (esProgActual ? 'recibido' : 'otorgado');
    var esPres = esCatPres && dirVal === 'otorgado';
    if (panelPres) {
        panelPres.style.display = esCatPres ? 'block' : 'none';
    }
    if (esCatPres) {
        var boxOtor = document.getElementById('grupo-prestamo-otorgado-campos');
        var hintRec = document.getElementById('prestamo-dir-recibido-hint');
        var btnRec = document.getElementById('btn-prestamo-dir-recibido');
        var btnOtor = document.getElementById('btn-prestamo-dir-otorgado');
        if (btnRec) btnRec.classList.toggle('is-active', dirVal === 'recibido');
        if (btnOtor) btnOtor.classList.toggle('is-active', dirVal === 'otorgado');
        if (boxOtor) boxOtor.style.display = (dirVal === 'otorgado') ? 'block' : 'none';
        if (hintRec) hintRec.style.display = (dirVal === 'recibido') ? 'block' : 'none';
    }
    if (lblNom) {
        lblNom.textContent = esPres ? 'Nombre / Título del Préstamo (ej: Compartir, Ayuda):' : 'Nombre / Título (Corto):';
    }
    if (inNom) {
        inNom.placeholder = esPres ? 'Ej: Compartir con Gerardo, Ayuda emergencia...' : (esProgActual ? 'Ej: Pago préstamo Emilia, Alquiler, Gasolina...' : 'Ej: Mercado semanal, Gasolina, Repuesto Moto...');
    }
    if (lblFu) {
        lblFu.textContent = esPres ? 'Concepto / Detalle del Préstamo (opcional):' : 'Concepto / Detalle (opcional si pusiste Nombre):';
    }
    if (lblFecha) {
        lblFecha.textContent = esPres ? 'Fecha en que entregas el préstamo:' : (esProgActual ? 'Fecha exacta de pago (opcional — déjalo vacío si es mensual)' : 'Fecha del Gasto:');
    }
    if (inFu) {
        inFu.placeholder = esPres ? 'Ej: Cerveza, sardinas, refresco (o usa Sumar cosas)...' : 'Ej: Detalle adicional o lista de cosas sumadas...';
    }

    if (esPres) {
        if (typeof poblarDatalistPersonasFinanzas === 'function') poblarDatalistPersonasFinanzas();
        if (inPilar) inPilar.value = 'inversion';
        var chkDesc = document.getElementById('modal-gasto-descontar-ahora');
        if (chkDesc && !(inEditId && inEditId.value)) chkDesc.checked = true;
        var inFechaUnica = document.getElementById('modal-gasto-prestamo-fecha-unica');
        if (inFechaUnica && !inFechaUnica.value) {
            var prox = new Date();
            prox.setDate(prox.getDate() + 15);
            inFechaUnica.value = prox.toISOString().slice(0, 10);
        }
        if (typeof actualizarResumenPartesPrestamoUI === 'function') actualizarResumenPartesPrestamoUI();
    } else if (inPilar) {
        var cat = inCat.value.toLowerCase();
        if (cat.indexOf('invers') !== -1 || cat.indexOf('trabajo') !== -1 || cat.indexOf('negocio') !== -1) {
            inPilar.value = 'inversion';
        } else if (cat.indexOf('entretenimiento') !== -1 || cat.indexOf('ocio') !== -1 || cat.indexOf('capricho') !== -1 || cat.indexOf('juego') !== -1 || cat.indexOf('divers') !== -1) {
            inPilar.value = 'caprichos';
        } else {
            inPilar.value = 'gastos';
        }
    }
    var boxFreno = document.getElementById('contenedor-freno-impulso-modal-gasto');
    if (boxFreno && esPres) {
        boxFreno.style.display = 'none';
    } else if (typeof alCambiarMontoGastoModal === 'function') {
        var inMontoG = document.getElementById('modal-gasto-monto');
        if (inMontoG && inMontoG.value) alCambiarMontoGastoModal(inMontoG.value);
    }
}

function obtenerPilarGasto(gasto) {
    if (gasto.pilar && (gasto.pilar === 'inversion' || gasto.pilar === 'gastos' || gasto.pilar === 'caprichos')) {
        return gasto.pilar;
    }
    var cat = (gasto.categoria || "").toLowerCase();
    if (cat.indexOf('invers') !== -1 || cat.indexOf('trabajo') !== -1 || cat.indexOf('negocio') !== -1 || cat.indexOf('prestam') !== -1 || cat.indexOf('préstam') !== -1) {
        return 'inversion';
    }
    if (cat.indexOf('entretenimiento') !== -1 || cat.indexOf('ocio') !== -1 || cat.indexOf('capricho') !== -1 || cat.indexOf('juego') !== -1 || cat.indexOf('divers') !== -1 || cat.indexOf('salida') !== -1) {
        return 'caprichos';
    }
    return 'gastos';
}

function clasificarOrigenIngreso(item) {
    if (!item) return { tipoDestino: 'fija', origen: 'general', origenId: 'FIJA', nombreOrigen: 'Finanza Personal', icono: '📅', badgeHtml: '' };

    var desc = ((item.fuente || item.concepto || item.descripcion || item.nombre || '') + ' ' + (item.categoria || '')).toLowerCase();
    var idStr = String(item.id || '').toLowerCase();
    var tipoRaw = String(item.tipo || '').toLowerCase();

    // 0. Cobro de Préstamo otorgado desde Salidas -> Entrada Aleatoria programada por fecha exacta
    if (item.esCobroPrestamo || item.prestamoGastoId || idStr.indexOf('ing-prest-') === 0) {
        var nomPer = item.personaPrestamo ? (' · ' + escaparHTML(item.personaPrestamo)) : '';
        return {
            tipoDestino: 'aleatoria',
            origen: 'prestamo',
            origenId: 'PRESTAMO',
            nombreOrigen: 'Préstamo',
            icono: '🤝',
            badgeHtml: '<span class="badge-prestamo-fin">🤝 Cobro Préstamo' + nomPer + '</span>'
        };
    }

    // 1. Boom Solutions -> Entrada Fija Mensual (Sueldo)
    if (item.origenLabor === 'LAB-BOOM' || item.laborId === 'LAB-BOOM' || idStr.indexOf('boom') !== -1 || desc.indexOf('boom') !== -1) {
        return {
            tipoDestino: 'fija',
            origen: 'labor',
            origenId: 'LAB-BOOM',
            nombreOrigen: 'Boom Solutions',
            icono: '🚀',
            badgeHtml: '<span class="badge-cat" style="background: rgba(99, 102, 241, 0.18); color: #818cf8; border: 1px solid rgba(99, 102, 241, 0.35); font-weight: 700;">🚀 Labor: Boom Solutions</span>'
        };
    }

    // 2. Personal Trainer -> Entrada Fija Mensual
    if (item.origenLabor === 'LAB-TRAINER' || item.laborId === 'LAB-TRAINER' || idStr.indexOf('trainer') !== -1 || desc.indexOf('trainer') !== -1 || desc.indexOf('entrenamiento') !== -1 || desc.indexOf('coaching') !== -1) {
        return {
            tipoDestino: 'fija',
            origen: 'labor',
            origenId: 'LAB-TRAINER',
            nombreOrigen: 'Personal Trainer',
            icono: '🏋️',
            badgeHtml: '<span class="badge-cat" style="background: rgba(16, 185, 129, 0.18); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); font-weight: 700;">🏋️ Labor: Personal Trainer</span>'
        };
    }

    // 3. Barbería -> Entrada Aleatoria (Variable por cortes)
    if (item.origenLabor === 'LAB-BARBER' || item.laborId === 'LAB-BARBER' || idStr.indexOf('barber') !== -1 || desc.indexOf('barber') !== -1 || desc.indexOf('corte') !== -1 || desc.indexOf('degradado') !== -1) {
        return {
            tipoDestino: 'aleatoria',
            origen: 'labor',
            origenId: 'LAB-BARBER',
            nombreOrigen: 'Barbería',
            icono: '💈',
            badgeHtml: '<span class="badge-cat" style="background: rgba(56, 189, 248, 0.18); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); font-weight: 700;">💈 Labor: Barbería</span>'
        };
    }

    // 3.5. Repostería (Labor manual) -> Entrada Aleatoria
    if (item.origenLabor === 'LAB-REPOSTERIA' || item.laborId === 'LAB-REPOSTERIA') {
        return {
            tipoDestino: 'aleatoria',
            origen: 'labor',
            origenId: 'LAB-REPOSTERIA',
            nombreOrigen: 'Repostería',
            icono: '🍨',
            badgeHtml: '<span class="badge-cat" style="background: rgba(236, 72, 153, 0.18); color: #f472b6; border: 1px solid rgba(244, 114, 182, 0.35); font-weight: 700;">🍨 Labor: Repostería</span>'
        };
    }

    // 4. Almacén -> Ventas y créditos de inventario / ventas únicas personales (incluye apartado Repostería)
    if (item.ventaId || item.cuotaId || idStr.indexOf('almacen') !== -1 || idStr.indexOf('inv-') !== -1 || tipoRaw === 'almacen' || tipoRaw === 'credito' || desc.indexOf('almacén') !== -1 || desc.indexOf('almacen') !== -1 || desc.indexOf('producto') !== -1 || desc.indexOf('mercanc') !== -1) {
        var subTxt = item.ventaId ? (item.cuotaId ? 'Crédito Cuota' : 'Venta Contado') : 'Venta';
        if (item.esVentaUnica) {
            var subVU = item.cuotaId ? 'Cuota' : 'Contado';
            return {
                tipoDestino: 'almacen',
                origen: 'almacen',
                origenId: 'ALMACEN',
                nombreOrigen: 'Venta Única',
                icono: '✨',
                badgeHtml: '<span class="badge-cat" style="background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.35); font-weight: 700;">✨ Venta Única · ' + subVU + '</span>'
            };
        }
        if (item.apartado === 'reposteria') {
            return {
                tipoDestino: 'almacen',
                origen: 'almacen',
                origenId: 'ALMACEN-REPOSTERIA',
                nombreOrigen: 'Almacén · Repostería',
                icono: '🍨',
                badgeHtml: '<span class="badge-cat" style="background: rgba(236, 72, 153, 0.18); color: #f472b6; border: 1px solid rgba(244, 114, 182, 0.38); font-weight: 700;">🍨 Almacén · Repostería (' + subTxt + ')</span>'
            };
        }
        return {
            tipoDestino: 'almacen',
            origen: 'almacen',
            origenId: 'ALMACEN',
            nombreOrigen: 'Almacén',
            icono: '📦',
            badgeHtml: '<span class="badge-cat" style="background: rgba(245, 158, 11, 0.18); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.35); font-weight: 700;">📦 Almacén: ' + subTxt + '</span>'
        };
    }

    // 5. Entrada Fija General
    if (tipoRaw === 'fija' || (!tipoRaw && !item.fecha && item.dia !== undefined)) {
        return {
            tipoDestino: 'fija',
            origen: 'general',
            origenId: 'FIJA',
            nombreOrigen: 'Finanza Personal',
            icono: '📅',
            badgeHtml: '<span class="badge-cat" style="background: rgba(148, 163, 184, 0.15); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.25);">📅 Finanza Personal</span>'
        };
    }

    // 6. Entrada Aleatoria General
    return {
        tipoDestino: 'aleatoria',
        origen: 'general',
        origenId: 'ALEATORIA',
        nombreOrigen: 'Entrada Aleatoria',
        icono: '⚡',
        badgeHtml: '<span class="badge-cat" style="background: rgba(148, 163, 184, 0.15); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.25);">⚡ Ingreso Variable</span>'
    };
}

function cambiarTabIngresos(tab) {
    var tabVal = (tab === 'fijos' || tab === 'aleatorios' || tab === 'almacen' || tab === 'almacen_labores')
        ? (tab === 'almacen_labores' ? 'almacen' : tab)
        : 'todos';
    ESTADO_FINANZAS.tabIngresosActivo = tabVal;
    var tabs = {
        todos: { btn: 'tab-ingresos-todos', vis: 'vista-ingresos-todos' },
        fijos: { btn: 'tab-ingresos-fijos', vis: 'vista-ingresos-fijos' },
        aleatorios: { btn: 'tab-ingresos-aleatorios', vis: 'vista-ingresos-aleatorios' },
        almacen: { btn: 'tab-ingresos-almacen', vis: 'vista-ingresos-almacen' }
    };
    Object.keys(tabs).forEach(function(k) {
        var activo = (k === tabVal);
        var bEl = document.getElementById(tabs[k].btn);
        var vEl = document.getElementById(tabs[k].vis);
        if (bEl) bEl.classList.toggle('active', activo);
        if (vEl) vEl.style.display = activo ? 'block' : 'none';
    });
}

function capturarMovimientosAbiertosFinanzas() {
    var mapa = {};
    if (typeof document === 'undefined' || !document.querySelectorAll) return mapa;
    var abiertos = document.querySelectorAll('#vista-finanzas-movimientos details.fin-tx-details[open]');
    for (var i = 0; i < abiertos.length; i++) {
        var k = abiertos[i].getAttribute('data-mov-key');
        if (k) mapa[k] = true;
    }
    return mapa;
}

function construirTarjetaMovimientoDesplegableHTML(cfg) {
    var clsExtra = (cfg.isOverdue ? ' is-overdue' : '') + (cfg.isDone ? ' is-done' : '') + (cfg.isIngreso ? ' is-entrada' : ' is-salida');
    var openAttr = cfg.isOpen ? ' open' : '';
    var keyAttr = escaparHTML(String(cfg.movKey || ''));
    var subtitleBlock = cfg.subtitleHtml ? `<div class="fin-tx-expanded-sub">${cfg.subtitleHtml}</div>` : '';
    var metaBlock = cfg.metaHtml ? `<div class="fin-tx-meta">${cfg.metaHtml}</div>` : '';
    var actionsBlock = cfg.actionsHtml ? `<div class="fin-tx-actions-row">${cfg.actionsHtml}</div>` : '';
    return `
            <details class="fin-tx-details${clsExtra}" data-mov-key="${keyAttr}"${openAttr}>
                <summary class="fin-tx-summary">
                    <span class="fin-tx-summary-left">
                        <span class="fin-tx-compact-icon" aria-hidden="true">${cfg.icono}</span>
                        <span class="fin-tx-compact-title">${cfg.tituloHtml}</span>
                    </span>
                    <span class="fin-tx-summary-right">
                        ${cfg.statusCueHtml}
                        <span class="fin-tx-compact-monto ${cfg.montoClass}">${cfg.montoTexto}</span>
                    </span>
                </summary>
                <div class="fin-tx-expanded-body">
                    ${subtitleBlock}
                    ${metaBlock}
                    ${actionsBlock}
                </div>
            </details>`;
}

function seleccionarTipoIngresoModal(tipo) {
    var inTipo = document.getElementById('modal-ingreso-tipo');
    if (inTipo) inTipo.value = tipo;

    var btnF = document.getElementById('btn-modal-tipo-fija');
    var btnA = document.getElementById('btn-modal-tipo-aleatoria');
    var btnAlm = document.getElementById('btn-modal-tipo-almacen');
    var grpDia = document.getElementById('grupo-ingreso-dia');
    var grpFecha = document.getElementById('grupo-ingreso-fecha');
    var grpCobroWa = document.getElementById('grupo-ingreso-cobro-wa');
    var inF = document.getElementById('modal-ingreso-fuente');

    // Reset general de estilos
    [btnF, btnA, btnAlm].forEach(function(b) {
        if (b) {
            b.style.background = 'transparent';
            b.style.borderColor = 'rgba(255, 255, 255, 0.1)';
            b.style.color = '#94a3b8';
        }
    });

    if (tipo === 'fija') {
        if (btnF) {
            btnF.style.background = '#1e263c';
            btnF.style.borderColor = '#38bdf8';
            btnF.style.color = '#38bdf8';
        }
        if (grpDia) grpDia.style.display = 'block';
        if (grpFecha) grpFecha.style.display = 'none';
        if (grpCobroWa) grpCobroWa.style.display = 'none';
        if (inF) inF.placeholder = "Ej: Sueldo Principal, Renta, Nómina...";
    } else if (tipo === 'almacen') {
        if (btnAlm) {
            btnAlm.style.background = '#1e263c';
            btnAlm.style.borderColor = '#c084fc';
            btnAlm.style.color = '#c084fc';
        }
        if (grpDia) grpDia.style.display = 'none';
        if (grpFecha) grpFecha.style.display = 'block';
        if (grpCobroWa) grpCobroWa.style.display = 'block';
        if (inF) inF.placeholder = "Ej: Venta de mercancía, Honorarios de diseño, Asesoría técnica...";

        var inFecha = document.getElementById('modal-ingreso-fecha');
        if (inFecha && !inFecha.value) {
            var hoy = new Date();
            var y = hoy.getFullYear();
            var m = String(hoy.getMonth() + 1).padStart(2, '0');
            var d = String(hoy.getDate()).padStart(2, '0');
            inFecha.value = y + '-' + m + '-' + d;
        }
        if (typeof poblarDatalistPersonasFinanzas === 'function') poblarDatalistPersonasFinanzas();
    } else {
        if (btnA) {
            btnA.style.background = '#1e263c';
            btnA.style.borderColor = '#38bdf8';
            btnA.style.color = '#38bdf8';
        }
        if (grpDia) grpDia.style.display = 'none';
        if (grpFecha) grpFecha.style.display = 'block';
        if (grpCobroWa) grpCobroWa.style.display = 'block';
        if (inF) inF.placeholder = "Ej: Bono Freelance, Venta Ocasional, Comisión...";

        var inFecha = document.getElementById('modal-ingreso-fecha');
        if (inFecha && !inFecha.value) {
            var hoy = new Date();
            var y = hoy.getFullYear();
            var m = String(hoy.getMonth() + 1).padStart(2, '0');
            var d = String(hoy.getDate()).padStart(2, '0');
            inFecha.value = y + '-' + m + '-' + d;
        }
        if (typeof poblarDatalistPersonasFinanzas === 'function') poblarDatalistPersonasFinanzas();
    }
}

function construirBadgesTarjetasMovHTML(item, estMesOpt) {
    if (!item || typeof asegurarArrayTarjetasFinanzas !== 'function') return '';
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var srcMovs = (estMesOpt && Array.isArray(estMesOpt.tarjetasMovs) && estMesOpt.tarjetasMovs.length > 0)
        ? estMesOpt.tarjetasMovs
        : (!estMesOpt && Array.isArray(item.tarjetasMovs) && item.tarjetasMovs.length > 0 ? item.tarjetasMovs : null);
    var srcDist = (estMesOpt && Array.isArray(estMesOpt.tarjetasDistribucion) && estMesOpt.tarjetasDistribucion.length > 0)
        ? estMesOpt.tarjetasDistribucion
        : (Array.isArray(item.tarjetasDistribucion) && item.tarjetasDistribucion.length > 0 ? item.tarjetasDistribucion : null);
    var dist = srcMovs || srcDist;

    if (dist && dist.length > 0) {
        return dist.map(function(row) {
            if (!row || !row.tarjetaId) return '';
            var tObj = tarjetas.find(function(x) { return x.id === row.tarjetaId; });
            var nomT = tObj ? construirTituloTarjeta(tObj) : 'Tarjeta';
            var mU = Number(row.montoUsd || row.deltaUsdRef) || 0;
            var txtM = mU > 0 ? (' ($' + mU.toFixed(2) + ')') : '';
            return '<span class="badge-tarjeta-mov">💳 ' + escaparHTML(nomT) + txtM + '</span>';
        }).join('');
    }
    var trjIdBadge = (estMesOpt && estMesOpt.tarjetaId) ? estMesOpt.tarjetaId : item.tarjetaId;
    if (trjIdBadge && trjIdBadge !== '__EFECTIVO__') {
        var tSingle = tarjetas.find(function(x) { return x.id === trjIdBadge; });
        var nomS = tSingle ? construirTituloTarjeta(tSingle) : 'Tarjeta';
        return '<span class="badge-tarjeta-mov">💳 ' + escaparHTML(nomS) + '</span>';
    }
    if (trjIdBadge === '__EFECTIVO__') {
        return '<span class="badge-cat" style="background: rgba(148, 163, 184, 0.14); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.25);">💵 Efectivo</span>';
    }
    return '';
}

function _esIngresoExtraORegaloBoom(ig) {
    if (!ig) return false;
    var txt = ((ig.fuente || ig.concepto || ig.descripcion || ig.nombre || ig.titulo || '') + ' ' + (ig.categoria || '')).toLowerCase();
    return /\b(regalo|navide|navidad|aguinaldo|propina|premio|obsequio|utilidad|extra|rifa|detalle)\b/.test(txt);
}

function esIngresoFijoDeLabor(item) {
    if (!item) return false;
    if (_esIngresoExtraORegaloBoom(item)) return false;
    if (item.esLaborProtegida === true) return true;
    if (item.origenLabor === 'LAB-BOOM') return true;
    var idStr = String(item.id || '').toLowerCase();
    if (idStr.indexOf('boom') !== -1) return true;
    var desc = ((item.fuente || item.concepto || item.nombre || item.titulo || item.descripcion || '') + ' ' + (item.categoria || '')).toLowerCase();
    if (item.tipo === 'fija' && (desc.indexOf('boom solutions') !== -1 || desc.indexOf('pago quincenal boom') !== -1 || desc.indexOf('bono boom') !== -1 || (desc.indexOf('boom') !== -1 && (desc.indexOf('sueldo') !== -1 || desc.indexOf('quincena') !== -1 || desc.indexOf('bono') !== -1)))) {
        return true;
    }
    if (item.origenLabor && item.tipo === 'fija') return true;
    return false;
}

function _clasificarCorteBoomIngreso(ig) {
    if (!ig) return null;
    if (_esIngresoExtraORegaloBoom(ig)) return null;
    if (ig.corteBoom === 'bono3' || ig.corteBoom === 'quincena1' || ig.corteBoom === 'quincena2') {
        return ig.corteBoom;
    }
    var desc = ((ig.fuente || ig.concepto || ig.descripcion || ig.nombre || '') + ' ' + (ig.categoria || '')).toLowerCase();
    var idStr = String(ig.id || '').toLowerCase();
    var esBoom = idStr.indexOf('boom') !== -1 || desc.indexOf('boom') !== -1 || ig.origenLabor === 'LAB-BOOM';
    if (!esBoom) return null;

    var dia = Number(ig.dia);
    if (isNaN(dia) && ig.fecha) {
        var p = String(ig.fecha).split('-');
        if (p.length === 3) dia = Number(p[2]);
    }
    if (idStr.indexOf('bono') !== -1 || idStr.indexOf('cesta') !== -1 || desc.indexOf('bono') !== -1 || desc.indexOf('cesta') !== -1 || (!isNaN(dia) && dia <= 5)) {
        return 'bono3';
    }
    if (idStr.indexOf('quincena1') !== -1 || idStr.indexOf('q1') !== -1 || desc.indexOf('quincena 1') !== -1 || desc.indexOf('primer corte') !== -1 || (!isNaN(dia) && dia > 5 && dia <= 15)) {
        return 'quincena1';
    }
    if (idStr.indexOf('quincena2') !== -1 || idStr.indexOf('q2') !== -1 || desc.indexOf('quincena 2') !== -1 || desc.indexOf('segundo corte') !== -1 || (!isNaN(dia) && dia > 15)) {
        return 'quincena2';
    }
    return null;
}

var _ASEGURANDO_LABORES_FIN = false;
function asegurarEntradasFijasLaboresEnFinanzas(f) {
    if (_ASEGURANDO_LABORES_FIN) return;
    if (!f || !Array.isArray(f.ingresos)) return;
    _ASEGURANDO_LABORES_FIN = true;
    try {
        var hoyDt = new Date();
        var mesHoy = hoyDt.getFullYear() + '-' + String(hoyDt.getMonth() + 1).padStart(2, '0');
        var hoyDiaNum = hoyDt.getDate();
        var huboCambios = false;

        // Paso 0: Liberar cualquier regalo/extra (ej. "Regalo Boom") que haya secuestrado un corte fijo de Boom
        f.ingresos.forEach(function(ig) {
            if (!ig || !_esIngresoExtraORegaloBoom(ig)) return;
            var estabaSecuestrado = Boolean(ig.corteBoom || ig.origenLabor === 'LAB-BOOM' || ig.esLaborProtegida || ig.tipo === 'fija');
            if (!estabaSecuestrado) return;
            var corteAnterior = ig.corteBoom;
            delete ig.corteBoom;
            if (ig.origenLabor === 'LAB-BOOM') delete ig.origenLabor;
            delete ig.esLaborProtegida;
            ig.tipo = 'aleatoria';
            if (!ig.fecha) {
                var regMesReg = (ig.cobrosPorMes && ig.cobrosPorMes[mesHoy]) ? ig.cobrosPorMes[mesHoy] : null;
                if (regMesReg && regMesReg.fechaCobro && /^\d{4}-\d{2}-\d{2}/.test(regMesReg.fechaCobro)) {
                    ig.fecha = regMesReg.fechaCobro.slice(0, 10);
                } else {
                    ig.fecha = mesHoy + '-' + String(Math.min(hoyDiaNum, 28)).padStart(2, '0');
                }
            }
            if (corteAnterior && APP_STATE && APP_STATE.subappBoom && APP_STATE.subappBoom.planificaciones && APP_STATE.subappBoom.planificaciones[mesHoy]) {
                var pmReg = APP_STATE.subappBoom.planificaciones[mesHoy];
                var diaCorteReg = corteAnterior === 'bono3' ? 3 : (corteAnterior === 'quincena1' ? 15 : 30);
                if (hoyDiaNum < diaCorteReg) {
                    if (pmReg.pagosCobrados) pmReg.pagosCobrados[corteAnterior] = false;
                    if (pmReg.montosRealesCobrados) delete pmReg.montosRealesCobrados[corteAnterior];
                    if (pmReg.cobrosConfirmados) delete pmReg.cobrosConfirmados[corteAnterior];
                }
            }
            huboCambios = true;
        });

        var tieneBoom = !!(APP_STATE && APP_STATE.subappBoom) ||
            (APP_STATE && Array.isArray(APP_STATE.labores) && APP_STATE.labores.some(function(l) {
                return l && (l.id === 'LAB-BOOM' || String(l.nombre || '').toLowerCase().indexOf('boom') !== -1);
            })) ||
            f.ingresos.some(function(ig) { return _clasificarCorteBoomIngreso(ig) !== null; });

        if (!tieneBoom) return;

        var cfg = (APP_STATE && APP_STATE.subappBoom && APP_STATE.subappBoom.config) || {};
        var cortes = [
            { tipoPago: 'bono3', dia: 3, canonicalId: 'ING-BOOM-FIJO-bono3', titulo: 'Bono Boom Solutions (Día 3)', monto: Number(cfg.bonoDia3) || 40 },
            { tipoPago: 'quincena1', dia: 15, canonicalId: 'ING-BOOM-FIJO-quincena1', titulo: 'Sueldo Quincena 1 Boom Solutions (Día 15)', monto: Number(cfg.sueldoQuincena1) || 205 },
            { tipoPago: 'quincena2', dia: 30, canonicalId: 'ING-BOOM-FIJO-quincena2', titulo: 'Sueldo Quincena 2 Boom Solutions (Día 30)', monto: Number(cfg.sueldoQuincena2) || 205 }
        ];

        var porCorte = { bono3: [], quincena1: [], quincena2: [] };
        f.ingresos.forEach(function(ig) {
            var c = _clasificarCorteBoomIngreso(ig);
            if (c && porCorte[c]) porCorte[c].push(ig);
        });

        var idsAEliminar = {};

        cortes.forEach(function(corte) {
            var lista = porCorte[corte.tipoPago] || [];
            var keeper = null;

            if (lista.length > 1) {
                // Elegir el mejor registro único (preferir el cobrado este mes, luego el canónico, luego fija)
                lista.sort(function(a, b) {
                    var aCob = !!(a.cobrosPorMes && a.cobrosPorMes[mesHoy] && a.cobrosPorMes[mesHoy].cobrado) || !!a.cobrado;
                    var bCob = !!(b.cobrosPorMes && b.cobrosPorMes[mesHoy] && b.cobrosPorMes[mesHoy].cobrado) || !!b.cobrado;
                    if (aCob !== bCob) return aCob ? -1 : 1;
                    var aCan = a.id === corte.canonicalId;
                    var bCan = b.id === corte.canonicalId;
                    if (aCan !== bCan) return aCan ? -1 : 1;
                    var aFija = a.tipo === 'fija';
                    var bFija = b.tipo === 'fija';
                    if (aFija !== bFija) return aFija ? -1 : 1;
                    return 0;
                });
                keeper = lista[0];
                if (!keeper.cobrosPorMes || typeof keeper.cobrosPorMes !== 'object') keeper.cobrosPorMes = {};

                for (var idx = 1; idx < lista.length; idx++) {
                    var dup = lista[idx];
                    if (dup && dup.cobrosPorMes && typeof dup.cobrosPorMes === 'object') {
                        Object.keys(dup.cobrosPorMes).forEach(function(mk) {
                            if (dup.cobrosPorMes[mk] && dup.cobrosPorMes[mk].cobrado && (!keeper.cobrosPorMes[mk] || !keeper.cobrosPorMes[mk].cobrado)) {
                                keeper.cobrosPorMes[mk] = Object.assign({}, dup.cobrosPorMes[mk]);
                            }
                        });
                    }
                    if (dup && dup.id) {
                        idsAEliminar[dup.id] = true;
                        if (typeof registrarTombstone === 'function' && dup.id !== corte.canonicalId) {
                            registrarTombstone('finanzas_ingresos', dup.id);
                        }
                    }
                }
                huboCambios = true;
            } else if (lista.length === 1) {
                keeper = lista[0];
            } else if (corte.monto > 0) {
                // Reconstruir automáticamente la entrada fija de Labor si fue eliminada o falta
                keeper = {
                    id: corte.canonicalId,
                    fuente: corte.titulo,
                    tipo: 'fija',
                    categoria: 'Sueldos & Pagos Programados',
                    monto: corte.monto,
                    dia: corte.dia,
                    cobrado: false,
                    cobrosPorMes: {},
                    origenLabor: 'LAB-BOOM',
                    esLaborProtegida: true,
                    corteBoom: corte.tipoPago
                };
                f.ingresos.push(keeper);
                huboCambios = true;
            }

            if (keeper) {
                if (keeper.fuente !== corte.titulo) { keeper.fuente = corte.titulo; huboCambios = true; }
                if (keeper.concepto && keeper.concepto !== corte.titulo) { keeper.concepto = corte.titulo; huboCambios = true; }
                if (keeper.tipo !== 'fija') { keeper.tipo = 'fija'; huboCambios = true; }
                if (keeper.origenLabor !== 'LAB-BOOM') { keeper.origenLabor = 'LAB-BOOM'; huboCambios = true; }
                if (keeper.esLaborProtegida !== true) { keeper.esLaborProtegida = true; huboCambios = true; }
                if (keeper.corteBoom !== corte.tipoPago) { keeper.corteBoom = corte.tipoPago; huboCambios = true; }
                if (Number(keeper.dia) !== corte.dia) { keeper.dia = corte.dia; huboCambios = true; }
                if (keeper.fecha) { delete keeper.fecha; huboCambios = true; }
                if (!(Number(keeper.monto) > 0) && corte.monto > 0) { keeper.monto = corte.monto; huboCambios = true; }
                if (!keeper.cobrosPorMes || typeof keeper.cobrosPorMes !== 'object') { keeper.cobrosPorMes = {}; huboCambios = true; }

                // Nunca mantener como "cobrado" un corte cuya fecha aún no ha llegado (ej. Día 30 cuando hoy es Día 15)
                // si no tiene confirmación explícita reciente (`confirmadoEnCuenta === true`)
                Object.keys(keeper.cobrosPorMes).forEach(function(mk) {
                    var regMk = keeper.cobrosPorMes[mk];
                    if (!regMk || !regMk.cobrado) return;
                    var esCorteFuturoMk = (mk > mesHoy) || (mk === mesHoy && hoyDiaNum < corte.dia);
                    if (esCorteFuturoMk && regMk.confirmadoEnCuenta !== true) {
                        regMk.cobrado = false;
                        regMk.montoCobrado = null;
                        regMk.fechaCobro = '';
                        regMk.tarjetasMovs = [];
                        huboCambios = true;
                        if (APP_STATE && APP_STATE.subappBoom && APP_STATE.subappBoom.planificaciones && APP_STATE.subappBoom.planificaciones[mk]) {
                            var pm = APP_STATE.subappBoom.planificaciones[mk];
                            if (pm.pagosCobrados) pm.pagosCobrados[corte.tipoPago] = false;
                            if (pm.montosRealesCobrados) delete pm.montosRealesCobrados[corte.tipoPago];
                            if (pm.cobrosConfirmados) delete pm.cobrosConfirmados[corte.tipoPago];
                        }
                    }
                });

                if (typeof _sincronizarEspejoEstadoHoyItemFinanzas === 'function') {
                    _sincronizarEspejoEstadoHoyItemFinanzas(keeper, false);
                }
            }
        });

        var keysDel = Object.keys(idsAEliminar);
        if (keysDel.length > 0) {
            f.ingresos = f.ingresos.filter(function(ig) { return !ig || !idsAEliminar[ig.id]; });
            huboCambios = true;
        }

        if (huboCambios && typeof MonarcaDB !== 'undefined' && typeof APP_STATE !== 'undefined' && APP_STATE) {
            MonarcaDB.save(APP_STATE);
        }
    } finally {
        _ASEGURANDO_LABORES_FIN = false;
    }
}

if (typeof window !== 'undefined') {
    window.esIngresoFijoDeLabor = esIngresoFijoDeLabor;
    window._clasificarCorteBoomIngreso = _clasificarCorteBoomIngreso;
    window.asegurarEntradasFijasLaboresEnFinanzas = asegurarEntradasFijasLaboresEnFinanzas;
}

function renderizarFinanzas(fin) {
    if (typeof renderizarBannerArqueoMatutino === 'function') {
        try { renderizarBannerArqueoMatutino(); } catch (eArq) {}
    }
    var f = fin || APP_STATE.finanzas || DEFAULT_STATE.finanzas;

    // Sanear categorías base (incl. Préstamos) y fechas residuales en fijos/programados
    sanearDatosFinanzasRecurrentesYCategorias(f);
    // Proteger, restaurar y deduplicar entradas fijas vinculadas a Labores (ej. Boom Solutions)
    asegurarEntradasFijasLaboresEnFinanzas(f);
    // Inicializar tarjeta Krece y sus créditos actuales (una sola vez, respetando eliminaciones)
    if (typeof asegurarTarjetaKreceInicial === 'function') asegurarTarjetaKreceInicial(f);
    // Inicializar tarjeta Binance Virtual (una sola vez, respetando eliminaciones)
    if (typeof asegurarTarjetaBinanceVirtualInicial === 'function') asegurarTarjetaBinanceVirtualInicial(f);

    var fechaMes = obtenerFechaMesFinanzas();
    var anioActivo = fechaMes.getFullYear();
    var mesActivo = fechaMes.getMonth();
    var semanasActivas = calcularSemanasDelMes(anioActivo, mesActivo);

    var vq = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.vistaQuincena) || 'mes';
    if (vq !== 'mes') {
        var existeSem = semanasActivas.some(function(s) { return s.clave === vq; });
        if (!existeSem) {
            vq = semanasActivas.length > 0 ? semanasActivas[0].clave : 'mes';
            if (window.ESTADO_FINANZAS) window.ESTADO_FINANZAS.vistaQuincena = vq;
        }
    }
    var semanaActivaObj = semanasActivas.find(function(s) { return s.clave === vq; });

    // Renderizar barra compacta de una sola fila: stepper de semana con flechas (◀ Semana X ▶) + botón Mes Completo
    var barraSemanas = document.getElementById('quincena-selector-bar');
    if (barraSemanas) {
        var esMesActivo = (vq === 'mes');
        if (!esMesActivo && semanaActivaObj && window.ESTADO_FINANZAS) {
            window.ESTADO_FINANZAS.ultimaSemanaSeleccionada = semanaActivaObj.clave;
        }
        var claveFallback = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.ultimaSemanaSeleccionada) || obtenerSemanaActualParaMes(anioActivo, mesActivo);
        var semMostrar = semanaActivaObj || semanasActivas.find(function(s) { return s.clave === claveFallback; }) || semanasActivas[0];
        var semIdx = semMostrar ? semanasActivas.indexOf(semMostrar) : 0;
        var semLabel = semMostrar ? semMostrar.etiqueta : 'Sem 1';
        var semTotalTxt = semanasActivas.length ? ((semIdx + 1) + '/' + semanasActivas.length) : '';
        var semClaveClick = semMostrar ? semMostrar.clave : 'sem1';

        barraSemanas.innerHTML = `
            <div class="fin-semana-stepper ${!esMesActivo ? 'is-active' : ''}" role="group" aria-label="Navegación semanal">
                <button type="button" class="fin-semana-arrow" onclick="navegarSemanaFinanzas(-1)" aria-label="Semana anterior" title="Semana anterior">◀</button>
                <button type="button" class="fin-semana-pill-btn ${!esMesActivo ? 'active' : ''}" id="btn-vista-semana-actual" onclick="cambiarPeriodoFinanzas('${semClaveClick}')" title="Ver solo ${semLabel}">
                    <span>🗓️</span>
                    <span class="fin-semana-label">${semLabel}</span>
                    ${semTotalTxt ? `<span class="fin-semana-counter">${semTotalTxt}</span>` : ''}
                </button>
                <button type="button" class="fin-semana-arrow" onclick="navegarSemanaFinanzas(1)" aria-label="Semana siguiente" title="Semana siguiente">▶</button>
            </div>
            <button type="button" class="btn-quincena-tab btn-mes-completo-toggle ${esMesActivo ? 'active' : ''}" id="btn-vista-mes" onclick="toggleMesCompletoFinanzas()" title="Alternar entre Mes Completo y la semana activa">
                <span>📅</span> Mes Completo
            </button>`;
    }

    var mesClaveVista = anioActivo + '-' + String(mesActivo + 1).padStart(2, '0');
    function coincideQuincena(dia, fechaStr, itemRef, esGastoOpt) {
        if (itemRef) {
            var esGastoRef = (typeof esGastoOpt === 'boolean')
                ? esGastoOpt
                : (itemRef.tipo === 'programado' || itemRef.tipo === 'ocasional' || (itemRef.concepto !== undefined && itemRef.fuente === undefined));
            var infoMesRef = resolverFechaMovEnMesFinanzas(itemRef, esGastoRef, anioActivo, mesActivo);
            if (!infoMesRef.aplica) return false;
            fechaStr = infoMesRef.fechaISO;
        } else {
            var fechaLimpia = (fechaStr && typeof fechaStr === 'string') ? fechaStr.trim() : '';
            if (fechaLimpia && fechaLimpia.length >= 7) {
                var mChk = obtenerMesClaveFechaFinanzas(fechaLimpia);
                if (mChk && mChk !== mesClaveVista) return false;
            } else if (dia === null || dia === undefined) {
                return false;
            }
        }
        if (vq === 'mes') return true;
        if (semanaActivaObj) {
            // 1. Si viene con fecha ISO (YYYY-MM-DD), comparar con el rango exacto de la semana
            var fechaISOChk = (fechaStr && typeof fechaStr === 'string' && fechaStr.length >= 10) ? fechaStr.slice(0, 10) : '';
            if (fechaISOChk) {
                return fechaISOChk >= semanaActivaObj.claveIni && fechaISOChk <= semanaActivaObj.claveFin;
            }
            // 2. Si solo tiene día numérico (ej: 5, 15, 30), evaluar si ese día está en los 7 días de la semana
            var d = parseInt(dia, 10);
            if (!isNaN(d) && semanaActivaObj.dias) {
                return semanaActivaObj.dias.indexOf(d) !== -1;
            }
        }
        return true;
    }

    // 1. Cabecera
    var inNom = document.getElementById('finanzas-input-nombre');
    var inMes = document.getElementById('finanzas-input-mes');
    var inObj = document.getElementById('finanzas-input-objetivo');
    if (inNom) inNom.value = "Gabriel Arias";
    if (inMes) {
        var nombreMesDisplay = fechaMes.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
        nombreMesDisplay = nombreMesDisplay.charAt(0).toUpperCase() + nombreMesDisplay.slice(1);
        inMes.value = nombreMesDisplay;
    }
    if (inObj && f && f.cabecera) {
        inObj.value = f.cabecera.objetivo || "";
    }

    var retrasosResumen = (typeof obtenerRetrasosFinanzas === 'function')
        ? obtenerRetrasosFinanzas(f)
        : { todos: [], cobros: [], pagos: [], totalCount: 0, countCobros: 0, countPagos: 0, totalCobrosUsd: 0, totalPagosUsd: 0 };
    var retrasoMap = {};
    (retrasosResumen.todos || []).forEach(function(r) {
        if (r && r.uid) retrasoMap[r.uid] = r;
    });

    // 2. Ingresos (Separados en Fijos vs Aleatorios vs Almacén & Labores y Filtrados por Quincena)
    var totIngresosMes = 0;       // Proyección total del mes completo (para Regla 50/40/10)
    var totIngresosVista = 0;     // Total del período seleccionado (mes, q1 o q2)
    var ingresosCobradosVista = 0;   // Dinero real en cuenta (cobrado: true)
    var ingresosPendientesVista = 0; // Dinero por cobrar (cobrado: false)

    var totFijos = 0;
    var totAleatorios = 0;
    var totAlmacen = 0;
    var countFijos = 0;
    var countAleatorios = 0;
    var countAlmacen = 0;

    var movAbiertosMap = capturarMovimientosAbiertosFinanzas();
    var htmlTodosIngresos = '';
    var htmlFijos = '';
    var htmlAleatorios = '';
    var htmlAlmacen = '';

    (f.ingresos || []).forEach(function(item) {
        var m = Number(item.monto) || 0;
        var infoMesIng = resolverFechaMovEnMesFinanzas(item, false, anioActivo, mesActivo);
        if (!infoMesIng.aplica) return;

        totIngresosMes += m;

        var aplicaVista = coincideQuincena(item.dia, infoMesIng.fechaISO, item, false);
        if (!aplicaVista) return;

        totIngresosVista += m;
        var estCobroIng = obtenerEstadoCobroIngresoEnMes(item, mesClaveVista);
        var estaCobrado = !!estCobroIng.cobrado;
        var montoRealCobrado = (estaCobrado && estCobroIng.montoCobrado !== undefined && estCobroIng.montoCobrado !== null && estCobroIng.montoCobrado !== "")
            ? Number(estCobroIng.montoCobrado)
            : m;

        if (estaCobrado) {
            ingresosCobradosVista += montoRealCobrado;
        } else {
            ingresosPendientesVista += m;
        }

        var esLaborProt = esIngresoFijoDeLabor(item);
        var badgeCobroHtml = estaCobrado
            ? (esLaborProt
                ? `<span class="badge-ingreso-cobrado" title="Cobro definitivo confirmado en cuenta">✅ EN CUENTA ($${montoRealCobrado.toFixed(2)}) · 🔒</span>`
                : `<span class="badge-ingreso-cobrado" title="Cobro registrado">✅ EN CUENTA ($${montoRealCobrado.toFixed(2)})</span>
               <button type="button" class="btn-cobrar-ingreso btn-deshacer-cobro" onclick="deshacerCobroIngresoUI('${item.id}', '${mesClaveVista}')" title="Desmarcar dinero en cuenta">↩</button>`)
            : `<span class="badge-ingreso-pendiente">⏳ Pendiente</span>
               <button type="button" class="btn-cobrar-ingreso" onclick="cobrarIngresoUI('${item.id}', '${mesClaveVista}')" title="Confirmar y sumar este dinero a mi cuenta real">💰 Sumar a Cuenta</button>`;

        var infoOrigen = clasificarOrigenIngreso(item);
        item.tipo = infoOrigen.tipoDestino;

        var tituloIngreso = item.fuente || item.concepto || item.nombre || item.titulo || item.descripcion || (infoOrigen.tipoDestino === 'almacen' ? 'Venta Almacén' : 'Entrada de Ingreso');
        var tituloIngresoEsc = escaparHTML(String(tituloIngreso));

        var fechaStr = item.fecha || ('Día ' + (item.dia || 15));
        var esRecIng = infoMesIng.esRecurrente;
        var fechaEffIng = infoMesIng.fechaISO;
        var excMesIng = infoMesIng.excMesTxt || '';
        var retIng = !estaCobrado ? retrasoMap['ingreso:' + item.id] : null;
        if (retIng && retIng.mesOrigenRegla && retIng.mesOrigenRegla !== mesClaveVista) retIng = null;
        var badgeRetrasoIngHtml = retIng
            ? `<span class="cuota-badge-vencida">🚨 Retrasado · ${retIng.diasRetraso}d</span>`
            : '';
        var tarjetasIngHtml = construirBadgesTarjetasMovHTML(item, estCobroIng);
        var badgeConvIngHtml = (item.monedaOrigen === 'VES' && item.montoOriginalBs > 0)
            ? `<span class="badge-cat" style="background: rgba(56, 189, 248, 0.1); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.2);">Bs. ${Number(item.montoOriginalBs).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`
            : '';
        var btnCobroWaIngHtml = (typeof generarBotonCobroWhatsAppIngresoHTML === 'function')
            ? generarBotonCobroWhatsAppIngresoHTML(item, fechaEffIng, infoOrigen, null, mesClaveVista)
            : '';
        var btnReprogIngHtml = !estaCobrado
            ? `<button type="button" class="btn-mover-fecha-fin" onclick="abrirModalMoverFechaFinanza('ingreso', '${item.id}', '', '${retIng ? retIng.mesOrigenRegla : infoMesIng.mesOrigenRegla}', '${retIng ? retIng.fechaISO : fechaEffIng}', ${esRecIng ? 'true' : 'false'})" title="Reprogramar fecha">📅 Reprogramar</button>`
            : '';
        var btnEditIngHtml = `<button type="button" class="btn-edit-mov-fin" onclick="editarIngresoFinanzasUI('${item.id}')" title="Editar / asignar tarjetas">✏️</button>`;
        var btnDelIngHtml = esLaborProt
            ? `<span style="font-size:10.5px; font-weight:700; color:#64748b; padding:4px 7px; border-radius:6px; background:rgba(100,116,139,0.12); border:1px solid rgba(100,116,139,0.22); white-space:nowrap;" title="Entrada fija vinculada a Labor (protegida, no eliminable)">🔒 Labor</span>`
            : `<button type="button" class="btn-delete-row" title="Eliminar entrada" onclick="eliminarRegistroFinanzasUI('${item.id}', 'ingreso')">✕</button>`;

        var movKeyIng = 'ingreso:' + item.id;
        var statusCueIng = retIng
            ? '<span class="fin-tx-compact-status is-overdue" title="Retrasado">🚨</span>'
            : (estaCobrado
                ? '<span class="fin-tx-compact-status is-done" title="En cuenta">✅</span>'
                : '<span class="fin-tx-compact-status is-pending" title="Pendiente">⏳</span>');
        var montoCompactIng = '+$' + (estaCobrado ? montoRealCobrado : m).toFixed(2);
        var subtitleIngHtml = (estaCobrado && Math.abs(montoRealCobrado - m) > 0.001)
            ? `Planificado: $${m.toFixed(2)} · En cuenta: $${montoRealCobrado.toFixed(2)}`
            : '';

        var metaIngHtml = '';
        if (infoOrigen.tipoDestino === 'almacen') {
            totAlmacen += m;
            countAlmacen++;
            metaIngHtml = `
                ${infoOrigen.badgeHtml}
                ${badgeRetrasoIngHtml}
                ${tarjetasIngHtml}
                <span class="badge-cat" style="background: rgba(255, 255, 255, 0.05); color: #94a3b8; border: 1px solid rgba(255, 255, 255, 0.1);">
                    📅 ${escaparHTML(String(fechaStr))}
                </span>`;
        } else if (infoOrigen.tipoDestino === 'aleatoria') {
            totAleatorios += m;
            countAleatorios++;
            metaIngHtml = `
                ${infoOrigen.badgeHtml}
                ${badgeRetrasoIngHtml}
                ${tarjetasIngHtml}
                ${badgeConvIngHtml}
                <span class="badge-cat" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3);">
                    ⚡ ${escaparHTML(String(fechaStr))}
                </span>`;
        } else {
            totFijos += m;
            countFijos++;
            var diaNum = item.dia || 15;
            var badgeFechaFijaHtml = excMesIng
                ? `<span class="badge-cat" style="background: rgba(245, 158, 11, 0.16); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.32);">📅 Este mes: ${formatearFechaCorta(excMesIng)} (Base Día ${diaNum})</span>`
                : `<span class="badge-cat" style="background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3);">📅 Cobro Día ${diaNum} de cada mes</span>`;
            metaIngHtml = `
                ${infoOrigen.badgeHtml}
                ${badgeRetrasoIngHtml}
                ${tarjetasIngHtml}
                ${badgeConvIngHtml}
                ${badgeFechaFijaHtml}`;
        }

        var cardIngHtml = construirTarjetaMovimientoDesplegableHTML({
            movKey: movKeyIng,
            isOpen: !!movAbiertosMap[movKeyIng],
            isOverdue: !!retIng,
            isDone: estaCobrado,
            isIngreso: true,
            icono: infoOrigen.icono,
            tituloHtml: tituloIngresoEsc,
            statusCueHtml: statusCueIng,
            montoClass: 'monto-positivo',
            montoTexto: montoCompactIng,
            subtitleHtml: subtitleIngHtml,
            metaHtml: metaIngHtml,
            actionsHtml: `${badgeCobroHtml} ${btnCobroWaIngHtml} ${btnReprogIngHtml} ${btnEditIngHtml} ${btnDelIngHtml}`
        });

        htmlTodosIngresos += cardIngHtml;
        if (infoOrigen.tipoDestino === 'almacen') {
            htmlAlmacen += cardIngHtml;
        } else if (infoOrigen.tipoDestino === 'aleatoria') {
            htmlAleatorios += cardIngHtml;
        } else {
            htmlFijos += cardIngHtml;
        }
    });

    var totalIngCount = countFijos + countAleatorios + countAlmacen;
    if (totalIngCount === 0) {
        htmlTodosIngresos = `<div class="finanzas-empty-hint">Sin entradas registradas para ${obtenerNombrePeriodo(vq)}.</div>`;
    }
    if (countFijos === 0) {
        htmlFijos = `<div class="finanzas-empty-hint">Sin entradas fijas programadas para ${obtenerNombrePeriodo(vq)}.</div>`;
    }
    if (countAleatorios === 0) {
        htmlAleatorios = `<div class="finanzas-empty-hint">Sin entradas variables para ${obtenerNombrePeriodo(vq)}.</div>`;
    }
    if (countAlmacen === 0) {
        htmlAlmacen = `<div class="finanzas-empty-hint">Sin ventas o entradas de almacén para ${obtenerNombrePeriodo(vq)}.</div>`;
    }

    var elContTodosIng = document.getElementById('lista-ingresos-todos');
    if (elContTodosIng) elContTodosIng.innerHTML = htmlTodosIngresos;

    var elContFijos = document.getElementById('lista-ingresos-fijos');
    if (elContFijos) elContFijos.innerHTML = htmlFijos;

    var elContAleatorios = document.getElementById('lista-ingresos-aleatorios');
    if (elContAleatorios) elContAleatorios.innerHTML = htmlAleatorios;

    var elContAlmacen = document.getElementById('lista-ingresos-almacen');
    if (elContAlmacen) elContAlmacen.innerHTML = htmlAlmacen;

    // Badges y Subtotales de Ingresos
    var bCountTodosIng = document.getElementById('badge-count-ingresos-todos');
    if (bCountTodosIng) bCountTodosIng.innerText = totalIngCount;
    var bCountF = document.getElementById('badge-count-fijos');
    if (bCountF) bCountF.innerText = countFijos;
    var bCountA = document.getElementById('badge-count-aleatorios');
    if (bCountA) bCountA.innerText = countAleatorios;
    var bCountAlm = document.getElementById('badge-count-almacen');
    if (bCountAlm) bCountAlm.innerText = countAlmacen;

    var subF = document.getElementById('subtotal-ingresos-fijos');
    if (subF) subF.innerText = '$' + totFijos.toFixed(2);
    var subA = document.getElementById('subtotal-ingresos-aleatorios');
    if (subA) subA.innerText = '$' + totAleatorios.toFixed(2);
    var subAlm = document.getElementById('subtotal-ingresos-almacen');
    if (subAlm) subAlm.innerText = '$' + totAlmacen.toFixed(2);

    // Total General Ingresos & Resumen Nivel 1
    var totalIngEl = document.getElementById('label-total-ingresos') || document.getElementById('total-ingresos-display');
    if (totalIngEl) totalIngEl.innerText = '$' + totIngresosVista.toFixed(2);

    var sumIngMetaEl = document.getElementById('summary-ingresos-meta');
    if (sumIngMetaEl) {
        if (totalIngCount === 0) {
            sumIngMetaEl.innerText = 'Sin entradas en ' + obtenerNombrePeriodo(vq);
        } else if (ingresosPendientesVista > 0.009) {
            sumIngMetaEl.innerText = totalIngCount + ' ' + (totalIngCount === 1 ? 'entrada' : 'entradas') + ' · ⏳ $' + ingresosPendientesVista.toFixed(2) + ' pend.';
        } else {
            sumIngMetaEl.innerText = totalIngCount + ' ' + (totalIngCount === 1 ? 'entrada' : 'entradas') + ' · ✅ Al día';
        }
    }
    var sumIngTotEl = document.getElementById('summary-ingresos-total');
    if (sumIngTotEl) sumIngTotEl.innerText = '+$' + totIngresosVista.toFixed(2);
    cambiarTabIngresos(ESTADO_FINANZAS.tabIngresosActivo || 'todos');

    // Dinero Real en Cuenta vs Por Cobrar
    var resDineroRealEl = document.getElementById('resumen-dinero-real');
    if (resDineroRealEl) resDineroRealEl.innerText = '$' + ingresosCobradosVista.toFixed(2);
    var resPorCobrarTxt = document.getElementById('resumen-por-cobrar-txt');
    if (resPorCobrarTxt) resPorCobrarTxt.innerText = 'Por cobrar: $' + ingresosPendientesVista.toFixed(2);

    // 3. Gastos (Programados vs Ocasionales, Pilares 50/40/10 y Categorías)
    var totGastos = 0;
    var totGastosPagados = 0;
    var countProg = 0;
    var countOcas = 0;

    var gastosPorCategoria = {};
    var gastosAgrupados = {};

    f.categoriasGastos.forEach(function(cat) {
        gastosAgrupados[cat.nombre] = {
            id: cat.id,
            icono: cat.icono || "🏷️",
            color: cat.color || "#64748b",
            items: [],
            subtotal: 0
        };
    });

    // Cuotas Abonadas a Metas en la Quincena / Mes (Cuentan como Inversión Real)
    var cuotasAbonadasVista = 0;
    (f.aportesMetas || []).forEach(function(ap) {
        if (coincideQuincena(ap.dia, ap.fecha)) {
            cuotasAbonadasVista += (Number(ap.monto) || 0);
        }
    });

    var realInversionVista = cuotasAbonadasVista; // Inversión real arranca con cuotas a metas de ahorro
    var realGastosVista = 0;
    var realCaprichosVista = 0;

    var filtroG = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.filtroGastos) || 'todos';

    (f.gastos || []).forEach(function(item) {
        if (!coincideQuincena(item.dia, item.fecha, item, true)) return;

        var estAbPre = (typeof normalizarAbonosGasto === 'function')
            ? normalizarAbonosGasto(item, mesClaveVista)
            : { total: Number(item.monto) || 0, abonado: Number(item.montoAbonado) || 0 };
        var estPagoPre = obtenerEstadoPagoGastoEnMes(item, mesClaveVista);
        var m = Number(item.monto) || 0;
        totGastos += m;
        if (estPagoPre.pagado) totGastosPagados += m;
        else if (estAbPre.abonado > 0) totGastosPagados += Math.min(m, estAbPre.abonado);

        var esOcas = item.tipo === 'ocasional';
        if (esOcas) {
            countOcas++;
        } else {
            countProg++;
        }

        var pilar = obtenerPilarGasto(item);
        if (pilar === 'inversion') {
            realInversionVista += m;
        } else if (pilar === 'caprichos') {
            realCaprichosVista += m;
        } else {
            realGastosVista += m;
        }

        var catNombre = item.categoria || "Otros";
        gastosPorCategoria[catNombre] = (gastosPorCategoria[catNombre] || 0) + m;

        if (!gastosAgrupados[catNombre]) {
            gastosAgrupados[catNombre] = {
                id: "CAT-CUSTOM-" + catNombre.replace(/\s+/g, '-'),
                icono: "🏷️",
                color: "#64748b",
                items: [],
                subtotal: 0
            };
        }

        // Respetar filtro de gastos si está activo
        var incluirEnLista = true;
        if (filtroG === 'programados' && esOcas) incluirEnLista = false;
        if (filtroG === 'ocasionales' && !esOcas) incluirEnLista = false;

        if (incluirEnLista) {
            gastosAgrupados[catNombre].items.push(item);
            gastosAgrupados[catNombre].subtotal += m;
        }
    });

    // Actualizar badges en tabs de gastos
    var bGProg = document.getElementById('badge-count-gastos-prog');
    var bGOcas = document.getElementById('badge-count-gastos-ocas');
    if (bGProg) bGProg.innerText = countProg;
    if (bGOcas) bGOcas.innerText = countOcas;

    var contGastosCat = document.getElementById('contenedor-gastos-categorias');
    if (contGastosCat) {
        var htmlGrupos = '';
        var categoriasConGastos = 0;

        Object.keys(gastosAgrupados).forEach(function(catNombre) {
            var grupo = gastosAgrupados[catNombre];
            if (!grupo.items || grupo.items.length === 0) return;

            categoriasConGastos++;
            var subMonto = grupo.subtotal;
            var numItems = grupo.items.length;

            htmlGrupos += `
            <div class="categoria-gastos-group">
                <div class="categoria-gastos-header">
                    <div class="categoria-gastos-title">
                        <span style="font-size: 16px;" aria-hidden="true">${grupo.icono}</span>
                        <span>${escaparHTML(String(catNombre))}</span>
                        <span class="fin-cat-count">(${numItems})</span>
                    </div>
                    <div class="categoria-gastos-subtotal">-$${subMonto.toFixed(2)}</div>
                </div>
                <div class="finanzas-tx-list">`;

            grupo.items.forEach(function(gasto) {
                var estAbG = (typeof normalizarAbonosGasto === 'function')
                    ? normalizarAbonosGasto(gasto, mesClaveVista)
                    : { total: Number(gasto.monto) || 0, abonado: Number(gasto.montoAbonado) || 0 };
                var estPagoG = obtenerEstadoPagoGastoEnMes(gasto, mesClaveVista);
                var infoMesG = resolverFechaMovEnMesFinanzas(gasto, true, anioActivo, mesActivo);
                var gm = Number(gasto.monto) || 0;
                var gDia = gasto.dia || 16;
                var esOcasG = gasto.tipo === 'ocasional';
                var pilarG = obtenerPilarGasto(gasto);
                var estaPagadoG = !!estPagoG.pagado;
                var esRecG = infoMesG.esRecurrente;
                var fechaEffG = infoMesG.fechaISO;
                var excMesG = infoMesG.excMesTxt || '';
                var retG = !estaPagadoG ? retrasoMap['gasto:' + gasto.id] : null;
                if (retG && retG.mesOrigenRegla && retG.mesOrigenRegla !== mesClaveVista) retG = null;

                var badgeTipoHtml = esOcasG
                    ? `<span class="badge-gasto-ocasional">⚡ ${escaparHTML(String(gasto.fecha || 'Ocasional'))}</span>`
                    : (excMesG
                        ? `<span class="badge-gasto-programado">📅 Este mes: ${formatearFechaCorta(excMesG)} (Base Día ${gDia})</span>`
                        : `<span class="badge-gasto-programado">📅 Día ${gDia} (Fijo)</span>`);

                var badgeRetrasoGHtml = retG
                    ? `<span class="cuota-badge-vencida">🚨 Retrasado · ${retG.diasRetraso}d</span>`
                    : '';

                var badgePilarHtml = '';
                if (pilarG === 'inversion') badgePilarHtml = `<span class="badge-pilar-inversion">🚀 50% Inversión</span>`;
                else if (pilarG === 'caprichos') badgePilarHtml = `<span class="badge-pilar-caprichos">🎉 10% Caprichos</span>`;
                else badgePilarHtml = `<span class="badge-pilar-gastos">🏠 40% Fijos</span>`;

                var tarjetasGasHtml = construirBadgesTarjetasMovHTML(gasto, estPagoG);
                var badgeConvGasHtml = (gasto.monedaOrigen === 'VES' && gasto.montoOriginalBs > 0)
                    ? `<span class="badge-cat" style="background: rgba(56, 189, 248, 0.1); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.2);">Bs. ${Number(gasto.montoOriginalBs).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`
                    : '';
                var badgePrestamoGasHtml = '';
                if (gasto.esPrestamo || esCategoriaPrestamoNombre(gasto.categoria)) {
                    var ingresosPrestLinked = (f.ingresos || []).filter(function(ig) { return ig && ig.prestamoGastoId === gasto.id; });
                    var cobradosP = ingresosPrestLinked.filter(function(ig) { return !!ig.cobrado; }).length;
                    var totalP = ingresosPrestLinked.length || (Array.isArray(gasto.cuotasPrestamo) ? gasto.cuotasPrestamo.length : 1);
                    var perNom = gasto.personaPrestamo ? ('A: ' + escaparHTML(gasto.personaPrestamo)) : 'Préstamo';
                    badgePrestamoGasHtml = `<span class="badge-prestamo-fin">🤝 ${perNom} · ${cobradosP}/${totalP} cobrado${totalP === 1 ? '' : 's'}</span>`;
                }

                var badgeAbonoHtml = (!estaPagadoG && estAbG.abonado > 0.009)
                    ? `<span class="badge-pilar-inversion" style="background: rgba(56, 189, 248, 0.14); color: #38bdf8;">💸 Abonado: $${estAbG.abonado.toFixed(2)} / $${gm.toFixed(2)}</span>`
                    : '';

                var nombreG = String(gasto.nombre || '').trim();
                var conceptoG = String(gasto.concepto || '').trim();
                var tituloRenderG = escaparHTML(nombreG || conceptoG || 'Salida');
                var subtituloRenderG = (nombreG && conceptoG && conceptoG !== nombreG)
                    ? escaparHTML(conceptoG)
                    : '';
                var badgeDesgloseG = (Array.isArray(gasto.desgloseItems) && gasto.desgloseItems.length > 0)
                    ? `<span class="badge-calc-desglose">🧮 ${gasto.desgloseItems.length} ítem${gasto.desgloseItems.length === 1 ? '' : 's'}</span>`
                    : '';

                var badgePagoHtml = estaPagadoG
                    ? `<span class="badge-ingreso-cobrado">✅ PAGADO</span>
                       <button type="button" class="btn-cobrar-ingreso btn-deshacer-cobro" onclick="deshacerPagoGastoUI('${gasto.id}', '${mesClaveVista}')" title="Desmarcar pago">↩</button>`
                    : `<button type="button" class="btn-pagar-deuda" onclick="pagarGastoUI('${gasto.id}', '${mesClaveVista}')" title="Marcar como pagado / debitado">💳 Marcar Pagado</button>
                       <button type="button" class="btn-mover-fecha-fin" onclick="abrirModalMoverFechaFinanza('gasto', '${gasto.id}', '', '${retG ? retG.mesOrigenRegla : infoMesG.mesOrigenRegla}', '${retG ? retG.fechaISO : fechaEffG}', ${esRecG ? 'true' : 'false'})" title="Reprogramar fecha">📅 Reprogramar</button>`;

                var movKeyG = 'gasto:' + gasto.id;
                var statusCueG = retG
                    ? '<span class="fin-tx-compact-status is-overdue" title="Retrasado">🚨</span>'
                    : (estaPagadoG
                        ? '<span class="fin-tx-compact-status is-done" title="Pagado">✅</span>'
                        : '<span class="fin-tx-compact-status is-pending" title="Por pagar">⏳</span>');

                htmlGrupos += construirTarjetaMovimientoDesplegableHTML({
                    movKey: movKeyG,
                    isOpen: !!movAbiertosMap[movKeyG],
                    isOverdue: !!retG,
                    isDone: estaPagadoG,
                    isIngreso: false,
                    icono: grupo.icono,
                    tituloHtml: tituloRenderG,
                    statusCueHtml: statusCueG,
                    montoClass: 'monto-negativo',
                    montoTexto: '-$' + gm.toFixed(2),
                    subtitleHtml: subtituloRenderG,
                    metaHtml: `
                        ${badgeTipoHtml}
                        ${badgeRetrasoGHtml}
                        ${badgePrestamoGasHtml}
                        ${badgeDesgloseG}
                        ${tarjetasGasHtml}
                        ${badgeConvGasHtml}
                        ${badgePilarHtml}
                        ${badgeAbonoHtml}`,
                    actionsHtml: `
                        ${badgePagoHtml}
                        <button type="button" class="btn-edit-mov-fin" onclick="editarGastoFinanzasUI('${gasto.id}')" title="Editar salida / tarjeta">✏️</button>
                        <button type="button" class="btn-delete-row" title="Eliminar gasto" onclick="eliminarRegistroFinanzasUI('${gasto.id}', 'gasto')">✕</button>`
                });
            });

            htmlGrupos += `
                </div>
            </div>`;
        });

        if (categoriasConGastos === 0) {
            htmlGrupos = `
            <div class="finanzas-empty-hint">
                <div style="font-size: 24px; margin-bottom: 6px;">💳</div>
                <div>Sin gastos registrados para ${filtroG === 'programados' ? 'la sección de Programados' : (filtroG === 'ocasionales' ? 'la sección de Ocasionales' : obtenerNombrePeriodo(vq))}.</div>
                <div style="font-size: 11.5px; margin-top: 4px; color: #64748b;">Usa el botón "+ Programado" o "+ Ocasional" para clasificar tus salidas.</div>
            </div>`;
        }

        contGastosCat.innerHTML = htmlGrupos;
    }

    // Actualizar etiquetas de Total Gastos & Resumen Nivel 1
    var totalGasEl = document.getElementById('label-total-gastos') || document.getElementById('total-gastos-display');
    if (totalGasEl) totalGasEl.innerText = '$' + totGastos.toFixed(2);
    var resGasEl = document.getElementById('resumen-total-gastos');
    if (resGasEl) resGasEl.innerText = '$' + totGastos.toFixed(2);
    var totGastosPorPagar = Math.max(0, Math.round((totGastos - totGastosPagados) * 100) / 100);
    var resPorPagarEl = document.getElementById('resumen-por-pagar-txt');
    if (resPorPagarEl) {
        resPorPagarEl.innerText = 'Pagado: $' + totGastosPagados.toFixed(2) + ' · Por pagar: $' + totGastosPorPagar.toFixed(2);
    }

    var totalGasCount = countProg + countOcas;
    var sumGasMetaEl = document.getElementById('summary-gastos-meta');
    if (sumGasMetaEl) {
        if (totalGasCount === 0) {
            sumGasMetaEl.innerText = 'Sin salidas en ' + obtenerNombrePeriodo(vq);
        } else if (totGastosPorPagar > 0.009) {
            sumGasMetaEl.innerText = totalGasCount + ' ' + (totalGasCount === 1 ? 'salida' : 'salidas') + ' · ⏳ $' + totGastosPorPagar.toFixed(2) + ' por pagar';
        } else {
            sumGasMetaEl.innerText = totalGasCount + ' ' + (totalGasCount === 1 ? 'salida' : 'salidas') + ' · ✅ Al día';
        }
    }
    var sumGasTotEl = document.getElementById('summary-gastos-total');
    if (sumGasTotEl) sumGasTotEl.innerText = '-$' + totGastos.toFixed(2);

    // 4. Regla 50 / 40 / 10 (EXCLUSIVA para días de cobro: 15 y último día de cada mes)
    var ultimoDiaMes = new Date(anioActivo, mesActivo + 1, 0).getDate();
    var baseCobro15 = 0;
    var baseCobroUltimo = 0;
    var ultimoUsaDia30EnMes31 = false;

    (f.ingresos || []).forEach(function(item) {
        if (!item) return;
        var infoRegla = resolverFechaMovEnMesFinanzas(item, false, anioActivo, mesActivo);
        if (!infoRegla.aplica) return;
        var esRec = infoRegla.esRecurrente;
        var fechaEff = infoRegla.fechaISO;
        if (!fechaEff || typeof fechaEff !== 'string' || fechaEff.slice(0, 7) !== mesClaveVista) return;

        var diaEff = parseInt(fechaEff.slice(8, 10), 10);
        if (isNaN(diaEff)) return;

        var mPlan = Number(item.monto) || 0;
        var estCobRegla = obtenerEstadoCobroIngresoEnMes(item, mesClaveVista);
        var mUsar = (estCobRegla.cobrado && estCobRegla.montoCobrado !== undefined && estCobRegla.montoCobrado !== null && estCobRegla.montoCobrado !== '')
            ? (Number(estCobRegla.montoCobrado) || 0)
            : mPlan;
        if (mUsar <= 0) return;

        var titStr = String(item.fuente || item.concepto || item.nombre || item.titulo || '');
        var idStr = String(item.id || '').toLowerCase();
        var esSueldoDia30EnMes31 = (
            ultimoDiaMes === 31 &&
            diaEff === 30 &&
            (esRec || idStr.indexOf('quincena2') !== -1 || /quincena\s*2|d[ií]a\s*30|sueldo|n[oó]mina|boom/i.test(titStr))
        );

        if (diaEff === 15) {
            baseCobro15 += mUsar;
        } else if (diaEff === ultimoDiaMes || esSueldoDia30EnMes31) {
            baseCobroUltimo += mUsar;
            if (esSueldoDia30EnMes31) ultimoUsaDia30EnMes31 = true;
        }
    });

    // Respaldo inteligente desde Boom Solutions solo si aún no se ha registrado ese cobro en f.ingresos para este mes
    var boomCfg = (window.APP_STATE && APP_STATE.subappBoom && APP_STATE.subappBoom.config) ? APP_STATE.subappBoom.config : null;
    var boomPlanMes = (window.APP_STATE && APP_STATE.subappBoom && APP_STATE.subappBoom.planificaciones) ? APP_STATE.subappBoom.planificaciones[mesClaveVista] : null;
    if (boomCfg && boomPlanMes) {
        if (baseCobro15 <= 0 && Number(boomCfg.sueldoQuincena1) > 0) {
            baseCobro15 = Number(boomCfg.sueldoQuincena1) || 0;
        }
        if (baseCobroUltimo <= 0 && Number(boomCfg.sueldoQuincena2) > 0) {
            baseCobroUltimo = Number(boomCfg.sueldoQuincena2) || 0;
            if (ultimoDiaMes === 31) ultimoUsaDia30EnMes31 = true;
        }
    }

    var baseCobroAmbos = baseCobro15 + baseCobroUltimo;
    var fechaCobro15 = mesClaveVista + '-15';
    var fechaCobroUltimo = mesClaveVista + '-' + String(ultimoDiaMes).padStart(2, '0');
    var fechaCobroDia30 = mesClaveVista + '-30';
    var semanaIncluye15 = (vq === 'mes') || (!!semanaActivaObj && fechaCobro15 >= semanaActivaObj.claveIni && fechaCobro15 <= semanaActivaObj.claveFin);
    var semanaIncluyeUltimo = (vq === 'mes') || (!!semanaActivaObj && (
        (fechaCobroUltimo >= semanaActivaObj.claveIni && fechaCobroUltimo <= semanaActivaObj.claveFin) ||
        (ultimoUsaDia30EnMes31 && fechaCobroDia30 >= semanaActivaObj.claveIni && fechaCobroDia30 <= semanaActivaObj.claveFin)
    ));

    var corteSeleccionado = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.reglaCorteCobro) || 'auto';
    var corteEfectivo = 'sin_cobro';
    if (corteSeleccionado === 'dia15' || corteSeleccionado === 'ultimo' || corteSeleccionado === 'ambos') {
        corteEfectivo = corteSeleccionado;
    } else {
        if (vq === 'mes' || (semanaIncluye15 && semanaIncluyeUltimo)) {
            corteEfectivo = 'ambos';
        } else if (semanaIncluye15) {
            corteEfectivo = 'dia15';
        } else if (semanaIncluyeUltimo) {
            corteEfectivo = 'ultimo';
        } else {
            corteEfectivo = 'sin_cobro';
        }
    }

    var baseCalculoRegla = 0;
    var etiquetaBaseRegla = '';
    if (corteEfectivo === 'dia15') {
        baseCalculoRegla = baseCobro15;
        etiquetaBaseRegla = 'Cobro Día 15';
    } else if (corteEfectivo === 'ultimo') {
        baseCalculoRegla = baseCobroUltimo;
        etiquetaBaseRegla = 'Cobro Último (Día ' + ultimoDiaMes + ')';
    } else if (corteEfectivo === 'ambos') {
        baseCalculoRegla = baseCobroAmbos;
        etiquetaBaseRegla = 'Cobros 15 y ' + ultimoDiaMes;
    } else {
        baseCalculoRegla = 0;
        etiquetaBaseRegla = 'Sin cobro en ' + obtenerTituloPeriodo(vq);
    }

    // Calcular ejecución real correspondiente al alcance de la regla (para que consultar 15/Último/Ambos sea coherente)
    var realInversionRegla = realInversionVista;
    var realGastosRegla = realGastosVista;
    var realCaprichosRegla = realCaprichosVista;
    if (corteEfectivo === 'sin_cobro') {
        realInversionRegla = 0;
        realGastosRegla = 0;
        realCaprichosRegla = 0;
    } else if (corteSeleccionado !== 'auto') {
        var rInvC = 0, rGasC = 0, rCapC = 0;
        var enRangoCorte = function(diaVal, fechaVal, itemObj, esGasto) {
            var fEff = '';
            if (itemObj) {
                var infoRC = resolverFechaMovEnMesFinanzas(itemObj, !!esGasto, anioActivo, mesActivo);
                if (!infoRC.aplica) return false;
                fEff = infoRC.fechaISO;
            } else {
                var fRaw = String(fechaVal || '');
                var mRC = obtenerMesClaveFechaFinanzas(fRaw);
                if (!mRC || mRC !== mesClaveVista) return false;
                fEff = fRaw.slice(0, 10);
            }
            if (corteEfectivo === 'ambos') return true;
            var dN = fEff && fEff.length >= 10 ? parseInt(fEff.slice(8, 10), 10) : (parseInt(diaVal, 10) || 15);
            if (corteEfectivo === 'dia15') return dN >= 1 && dN <= 15;
            return dN >= 16;
        };
        (f.aportesMetas || []).forEach(function(ap) {
            if (enRangoCorte(ap.dia, ap.fecha, null, false)) rInvC += (Number(ap.monto) || 0);
        });
        (f.gastos || []).forEach(function(g) {
            if (!enRangoCorte(g.dia, g.fecha, g, true)) return;
            var gm = Number(g.monto) || 0;
            var pG = obtenerPilarGasto(g);
            if (pG === 'inversion') rInvC += gm;
            else if (pG === 'caprichos') rCapC += gm;
            else rGasC += gm;
        });
        realInversionRegla = rInvC;
        realGastosRegla = rGasC;
        realCaprichosRegla = rCapC;
    }

    var meta50 = baseCalculoRegla * 0.50; // 50% Inversión y Multiplicación
    var meta40 = baseCalculoRegla * 0.40; // 40% Gastos Fijos y Necesidades
    var meta10 = baseCalculoRegla * 0.10; // 10% Caprichos y Ocio

    // Actualizar subtítulo, barra de días de cobro y banner informativo cuando la semana no tiene día de cobro
    var reglaSub = document.getElementById('regla-subtitulo-periodo');
    if (reglaSub) {
        reglaSub.innerText = corteEfectivo === 'sin_cobro'
            ? ('Solo días de cobro (15 y ' + ultimoDiaMes + ') · No aplica a ingresos semanales')
            : (etiquetaBaseRegla + ' · Base: $' + baseCalculoRegla.toFixed(2));
    }

    var barraCobroEl = document.getElementById('regla-dias-cobro-bar');
    if (barraCobroEl) {
        var semanaSinCobro = (!semanaIncluye15 && !semanaIncluyeUltimo && vq !== 'mes');
        var pillSemanaSinCobro = semanaSinCobro
            ? ('<button type="button" class="regla-cobro-pill ' + (corteEfectivo === 'sin_cobro' ? 'is-active' : '') + '" onclick="cambiarCorteRegla504010(\'auto\')">' + obtenerTituloPeriodo(vq) + '</button>')
            : '';
        barraCobroEl.innerHTML =
            pillSemanaSinCobro +
            '<button type="button" class="regla-cobro-pill ' + (corteEfectivo === 'dia15' ? 'is-active' : '') + '" onclick="cambiarCorteRegla504010(\'dia15\')">Día 15 <span class="regla-pill-amt">$' + baseCobro15.toFixed(2) + '</span></button>' +
            '<button type="button" class="regla-cobro-pill ' + (corteEfectivo === 'ultimo' ? 'is-active' : '') + '" onclick="cambiarCorteRegla504010(\'ultimo\')">Último (' + ultimoDiaMes + ') <span class="regla-pill-amt">$' + baseCobroUltimo.toFixed(2) + '</span></button>' +
            '<button type="button" class="regla-cobro-pill ' + (corteEfectivo === 'ambos' ? 'is-active' : '') + '" onclick="cambiarCorteRegla504010(\'ambos\')">15 y ' + ultimoDiaMes + ' <span class="regla-pill-amt">$' + baseCobroAmbos.toFixed(2) + '</span></button>';
    }

    var bannerSinCobroEl = document.getElementById('regla-sin-cobro-banner');
    if (bannerSinCobroEl) {
        if (corteEfectivo === 'sin_cobro') {
            var extraSemTxt = totIngresosVista > 0
                ? (' Tus ingresos semanales ($' + totIngresosVista.toFixed(2) + ') no alteran esta regla.')
                : '';
            bannerSinCobroEl.innerHTML =
                '<span>📌</span>' +
                '<div><strong>' + obtenerTituloPeriodo(vq) + ' no incluye día de cobro.</strong> La Regla 50/40/10 solo se aplica a tus cobros del <strong>día 15</strong> y <strong>último de mes (día ' + ultimoDiaMes + ')</strong>.' + extraSemTxt + ' Pulsa <strong>Día 15</strong>, <strong>Último (' + ultimoDiaMes + ')</strong> o <strong>15 y ' + ultimoDiaMes + '</strong> arriba para consultar tu distribución.</div>';
            bannerSinCobroEl.style.display = 'flex';
        } else if (baseCalculoRegla <= 0) {
            bannerSinCobroEl.innerHTML =
                '<span>💡</span>' +
                '<div>Sin cobros registrados para <strong>' + etiquetaBaseRegla + '</strong> en este mes. Registra tus ingresos del día 15 o día ' + ultimoDiaMes + ' para activar la distribución 50/40/10.</div>';
            bannerSinCobroEl.style.display = 'flex';
        } else {
            bannerSinCobroEl.style.display = 'none';
        }
    }

    // Tarjeta 50% Inversión
    var el50Monto = document.getElementById('regla-monto-50') || document.getElementById('regla-50-monto');
    var el50Real = document.getElementById('regla-real-50');
    var el50Fill = document.getElementById('regla-bar-fill-50');
    var el50PctLbl = document.getElementById('regla-pct-label-50');
    var el50Tag = document.getElementById('regla-tag-50');
    if (el50Monto) el50Monto.innerText = '$' + meta50.toFixed(2);
    if (el50Real) el50Real.innerText = '$' + realInversionRegla.toFixed(2);
    var pct50 = meta50 > 0 ? Math.round((realInversionRegla / meta50) * 100) : 0;
    if (el50Fill) {
        el50Fill.style.width = Math.min(100, pct50) + '%';
        el50Fill.style.background = pct50 >= 100 ? '#10b981' : '#06b6d4';
    }
    if (el50PctLbl) el50PctLbl.innerText = corteEfectivo === 'sin_cobro' ? 'Solo días 15 y ' + ultimoDiaMes : (pct50 + '% de meta');
    if (el50Tag) {
        if (corteEfectivo === 'sin_cobro') {
            el50Tag.innerText = 'Sin cobro';
            el50Tag.style.background = 'rgba(148, 163, 184, 0.14)';
            el50Tag.style.color = '#94a3b8';
        } else if (pct50 >= 100) {
            el50Tag.innerText = "⭐ Meta Cumplida";
            el50Tag.style.background = "rgba(16, 185, 129, 0.15)";
            el50Tag.style.color = "#34d399";
        } else {
            el50Tag.innerText = "En curso";
            el50Tag.style.background = "rgba(6, 182, 212, 0.15)";
            el50Tag.style.color = "#22d3ee";
        }
    }

    // Tarjeta 40% Gastos Fijos
    var el40Monto = document.getElementById('regla-monto-40') || document.getElementById('regla-40-monto');
    var el40Real = document.getElementById('regla-real-40');
    var el40Fill = document.getElementById('regla-bar-fill-40');
    var el40PctLbl = document.getElementById('regla-pct-label-40');
    var el40Tag = document.getElementById('regla-tag-40');
    if (el40Monto) el40Monto.innerText = '$' + meta40.toFixed(2);
    if (el40Real) el40Real.innerText = '$' + realGastosRegla.toFixed(2);
    var pct40 = meta40 > 0 ? Math.round((realGastosRegla / meta40) * 100) : 0;
    if (el40Fill) {
        el40Fill.style.width = Math.min(100, pct40) + '%';
        el40Fill.style.background = pct40 > 100 ? '#ef4444' : '#f59e0b';
    }
    if (el40PctLbl) el40PctLbl.innerText = corteEfectivo === 'sin_cobro' ? 'Solo días 15 y ' + ultimoDiaMes : (pct40 + '% de límite');
    if (el40Tag) {
        if (corteEfectivo === 'sin_cobro') {
            el40Tag.innerText = 'Sin cobro';
            el40Tag.style.background = 'rgba(148, 163, 184, 0.14)';
            el40Tag.style.color = '#94a3b8';
        } else if (pct40 > 100) {
            el40Tag.innerText = `⚠️ Excedido (+$${(realGastosRegla - meta40).toFixed(2)})`;
            el40Tag.style.background = "rgba(239, 68, 68, 0.15)";
            el40Tag.style.color = "#f87171";
        } else {
            el40Tag.innerText = "Dentro de límite";
            el40Tag.style.background = "rgba(245, 158, 11, 0.15)";
            el40Tag.style.color = "#fbbf24";
        }
    }

    // Tarjeta 10% Caprichos
    var el10Monto = document.getElementById('regla-monto-10') || document.getElementById('regla-10-monto');
    var el10Real = document.getElementById('regla-real-10');
    var el10Fill = document.getElementById('regla-bar-fill-10');
    var el10PctLbl = document.getElementById('regla-pct-label-10');
    var el10Tag = document.getElementById('regla-tag-10');
    if (el10Monto) el10Monto.innerText = '$' + meta10.toFixed(2);
    if (el10Real) el10Real.innerText = '$' + realCaprichosRegla.toFixed(2);
    var pct10 = meta10 > 0 ? Math.round((realCaprichosRegla / meta10) * 100) : 0;
    if (el10Fill) {
        el10Fill.style.width = Math.min(100, pct10) + '%';
        el10Fill.style.background = pct10 > 100 ? '#f43f5e' : '#ec4899';
    }
    if (el10PctLbl) el10PctLbl.innerText = corteEfectivo === 'sin_cobro' ? 'Solo días 15 y ' + ultimoDiaMes : (pct10 + '% de límite');
    if (el10Tag) {
        if (corteEfectivo === 'sin_cobro') {
            el10Tag.innerText = 'Sin cobro';
            el10Tag.style.background = 'rgba(148, 163, 184, 0.14)';
            el10Tag.style.color = '#94a3b8';
        } else if (pct10 > 100) {
            el10Tag.innerText = `⚠️ Excedido (+$${(realCaprichosRegla - meta10).toFixed(2)})`;
            el10Tag.style.background = "rgba(244, 63, 94, 0.15)";
            el10Tag.style.color = "#f43f5e";
        } else {
            el10Tag.innerText = "Dentro de límite";
            el10Tag.style.background = "rgba(236, 72, 153, 0.15)";
            el10Tag.style.color = "#f472b6";
        }
    }

    // Actualizar tarjeta métrica superior: 50% Inversión y Multiplicación (solo días de cobro)
    var resInversionEl = document.getElementById('resumen-total-inversion') || document.getElementById('resumen-total-ahorro-inversion');
    if (resInversionEl) resInversionEl.innerText = '$' + meta50.toFixed(2);
    var resInvSubEl = document.getElementById('resumen-inversion-sub-txt');
    if (resInvSubEl) {
        resInvSubEl.innerText = corteEfectivo === 'sin_cobro'
            ? ('Solo días 15 y ' + ultimoDiaMes)
            : (etiquetaBaseRegla + ' ($' + baseCalculoRegla.toFixed(2) + ')');
    }

    // 5. Deudas y Cronograma de Pagos (Créditos en Cuotas)
    var resDeudas = renderizarDeudasYCronograma(f, vq, coincideQuincena);
    var totDeudasPendientes = resDeudas.totPendientes;
    var totDeudasPagadas = resDeudas.totPagadas;
    var deudasPagadasPeriodo = Number(resDeudas.pagadasPeriodo) || 0;
    var deudasPendientesPeriodo = Number(resDeudas.pendientesPeriodo) || 0;

    var badgePlanDeu = document.getElementById('badge-plan-deudas-count');
    if (badgePlanDeu) {
        if (resDeudas.activasCount > 0) {
            badgePlanDeu.textContent = String(resDeudas.activasCount);
            badgePlanDeu.style.display = 'inline-flex';
        } else {
            badgePlanDeu.style.display = 'none';
        }
    }

    // 6. Metas Quincenales (Rediseño limpio v11.14 alineado con Deudas v2)
    var gridMetas = document.getElementById('contenedor-metas-cards') || document.getElementById('grid-finanzas-metas');
    if (gridMetas) {
        var htmlMetas = '';
        (f.metas || []).forEach(function(item) {
            var tot = Number(item.metaTotal) || 0;
            var ahorr = Number(item.ahorrado) || 0;
            var falt = Math.max(0, tot - ahorr);
            var pct = tot > 0 ? Math.min(100, Math.round((ahorr / tot) * 100)) : (ahorr > 0 ? 100 : 0);
            var cuota = Number(item.cuotaQuincenal) || 0;
            var cumplida = tot > 0 && falt <= 0.009;
            var cuotasRest = (!cumplida && cuota > 0) ? Math.ceil(falt / cuota) : 0;
            var badgeEstadoMeta = cumplida
                ? '<span class="badge-deuda-liquidada">✅ 100% CUMPLIDA</span>'
                : (cuotasRest > 0
                    ? '<span class="badge-deuda-flexible">⏳ ' + cuotasRest + (cuotasRest === 1 ? ' cuota restante' : ' cuotas restantes') + '</span>'
                    : '<span class="badge-deuda-flexible">🎯 En progreso</span>');

            var accionMetaHtml = cumplida
                ? '<div class="deuda-saldada-banner">🎉 ¡Meta de ahorro completada al 100%!</div>'
                : `<button type="button" class="btn-sumar-cuota" onclick="abonarCuotaMetaUI('${item.id}')">
                    <span>⚡</span> +1 Cuota Quincenal · $${cuota.toFixed(2)}
                </button>`;

            htmlMetas += `
            <div class="meta-card ${cumplida ? 'is-completed' : ''}">
                <div>
                    <div class="meta-card-head-row">
                        <div class="meta-card-title-group">
                            <span class="meta-icon-pill">${cumplida ? '🏆' : '🎯'}</span>
                            <h4 class="meta-card-title">${escaparHTML(item.nombre || 'Meta de Ahorro')}</h4>
                        </div>
                        <div class="meta-card-head-right">
                            <span class="meta-card-pct-pill ${cumplida ? 'is-done' : ''}">${pct}%</span>
                            <button type="button" class="btn-delete-row" title="Eliminar meta" aria-label="Eliminar meta" onclick="eliminarRegistroFinanzasUI('${item.id}', 'meta')">✕</button>
                        </div>
                    </div>
                    <div class="meta-card-meta-row">
                        ${badgeEstadoMeta}
                        <span class="deuda-meta-pill">🗓️ 15 y Último</span>
                    </div>
                    <div class="meta-progress-block">
                        <div class="meta-numbers-row">
                            <span>Ahorrado <strong style="color: #34d399;">$${ahorr.toFixed(2)}</strong></span>
                            <span>Meta <strong style="color: #f8fafc;">$${tot.toFixed(2)}</strong></span>
                        </div>
                        <div class="meta-progress-track">
                            <div class="meta-progress-fill" style="width: ${pct}%;"></div>
                        </div>
                    </div>
                    <div class="deuda-stats-strip meta-stats-strip">
                        <div class="deuda-stat-cell">
                            <span class="dmb-lbl">Ahorrado</span>
                            <span class="dmb-val" style="color: #34d399;">$${ahorr.toFixed(2)}</span>
                        </div>
                        <div class="deuda-stat-cell">
                            <span class="dmb-lbl">Faltante</span>
                            <span class="dmb-val" style="color: ${cumplida ? '#34d399' : '#fbbf24'};">$${falt.toFixed(2)}</span>
                        </div>
                        <div class="deuda-stat-cell">
                            <span class="dmb-lbl">Cuota</span>
                            <span class="dmb-val" style="color: #38bdf8;">$${cuota.toFixed(2)}</span>
                        </div>
                    </div>
                </div>
                ${accionMetaHtml}
            </div>`;
        });
        if (!f.metas || f.metas.length === 0) {
            htmlMetas = '<div class="finanzas-empty-hint" style="grid-column: 1/-1;">No hay metas de ahorro registradas. Agrega una nueva meta con el botón superior.</div>';
        }
        gridMetas.innerHTML = htmlMetas;
    }

    var badgePlanMet = document.getElementById('badge-plan-metas-count');
    if (badgePlanMet) {
        var metasActivas = (f.metas || []).filter(function(m) { return (Number(m.ahorrado) || 0) < (Number(m.metaTotal) || 0) - 0.009; }).length;
        if (metasActivas > 0) {
            badgePlanMet.textContent = String(metasActivas);
            badgePlanMet.style.display = 'inline-flex';
        } else {
            badgePlanMet.style.display = 'none';
        }
    }

    var resDeuSub = document.getElementById('resumen-deudas-sub-txt');
    if (resDeuSub) {
        resDeuSub.textContent = 'Cuotas período: $' + (deudasPagadasPeriodo + deudasPendientesPeriodo).toFixed(2);
    }

    var badgeMov = document.getElementById('badge-finanzas-mov-count');
    if (badgeMov) {
        var movTotCount = (countFijos + countAleatorios + countAlmacen) + (countProg + countOcas);
        if (movTotCount > 0) {
            badgeMov.textContent = String(movTotCount);
            badgeMov.style.display = 'inline-flex';
        } else {
            badgeMov.style.display = 'none';
        }
    }
    var movPerLbl = document.getElementById('movimientos-periodo-label');
    if (movPerLbl) {
        movPerLbl.textContent = obtenerTituloPeriodo(vq);
    }

    // 7. Fórmula de Liquidez Real (Balance Neto Libre del Período)
    var balanceRealEnMano = ingresosCobradosVista - totGastos - cuotasAbonadasVista - deudasPagadasPeriodo;
    var compromisosPeriodo = totGastos + cuotasAbonadasVista + deudasPendientesPeriodo + deudasPagadasPeriodo;
    var balanceProyectado = totIngresosVista - compromisosPeriodo;

    var resFlujoEl = document.getElementById('resumen-flujo-neto');
    if (resFlujoEl) {
        resFlujoEl.innerText = (balanceRealEnMano >= 0 ? '+$' : '-$') + Math.abs(balanceRealEnMano).toFixed(2);
        resFlujoEl.style.color = balanceRealEnMano >= 0 ? '#34d399' : '#f87171';
    }

    // Desglose interactivo
    var bCobrado = document.getElementById('breakdown-cobrado');
    var bGastos = document.getElementById('breakdown-gastos');
    var bCuotas = document.getElementById('breakdown-cuotas');
    var bDeudas = document.getElementById('breakdown-deudas');
    var bResultado = document.getElementById('breakdown-resultado');
    var bProyeccion = document.getElementById('breakdown-proyeccion');

    if (bCobrado) bCobrado.innerHTML = `Cobrado: <strong>$${ingresosCobradosVista.toFixed(2)}</strong>`;
    if (bGastos) bGastos.innerHTML = `Gastos: <strong>$${totGastos.toFixed(2)}</strong>`;
    if (bCuotas) bCuotas.innerHTML = `Cuotas Metas: <strong>$${cuotasAbonadasVista.toFixed(2)}</strong>`;
    if (bDeudas) bDeudas.innerHTML = `Cuotas Deuda: <strong>$${deudasPagadasPeriodo.toFixed(2)}</strong>`;
    if (bResultado) {
        bResultado.innerText = (balanceRealEnMano >= 0 ? '+$' : '-$') + Math.abs(balanceRealEnMano).toFixed(2) + ' (Período)';
        bResultado.style.color = balanceRealEnMano >= 0 ? '#34d399' : '#f87171';
    }
    if (bProyeccion) {
        var titProy = vq === 'mes' ? 'Fin de Mes' : obtenerTituloPeriodo(vq);
        bProyeccion.innerHTML = `Proyección ${titProy}: Ingresos ($${totIngresosVista.toFixed(2)}) - Compromisos período ($${compromisosPeriodo.toFixed(2)}) = <strong style="color: ${balanceProyectado >= 0 ? '#34d399' : '#f87171'};">${balanceProyectado >= 0 ? '+$' : '-$'}${Math.abs(balanceProyectado).toFixed(2)}</strong>`;
    }

    var badgeEstado = document.getElementById('badge-balance-estado');
    if (badgeEstado) {
        if (balanceRealEnMano >= 0) {
            badgeEstado.innerText = "FLUJO SALUDABLE (DISPONIBLE)";
            badgeEstado.style.background = "rgba(16, 185, 129, 0.15)";
            badgeEstado.style.color = "#34d399";
            badgeEstado.style.borderColor = "rgba(16, 185, 129, 0.3)";
        } else {
            badgeEstado.innerText = "DÉFICIT EN PERÍODO";
            badgeEstado.style.background = "rgba(239, 68, 68, 0.15)";
            badgeEstado.style.color = "#f87171";
            badgeEstado.style.borderColor = "rgba(239, 68, 68, 0.3)";
        }
    }

    // 8. Gráfico de Métricas (Comparativa 50/40/10 vs Dona)
    renderizarGraficoFinanzas({
        gastosPorCat: gastosPorCategoria,
        totIng: totIngresosVista,
        totGas: totGastos,
        estimadoInversion: meta50,
        realInversion: realInversionRegla,
        estimadoGastos: meta40,
        realGastos: realGastosRegla,
        estimadoCaprichos: meta10,
        realCaprichos: realCaprichosRegla,
        vq: vq
    });

    // Actualizar selector dinámico de categorías para el modal de gastos
    poblarSelectCategoriasGastos();

    // Sincronizar badge y selects de Tarjetas & Billeteras
    if (typeof poblarSelectsTarjetasFinanzas === 'function') {
        poblarSelectsTarjetasFinanzas();
    }

    // Sincronizar badge de Planificación de Pagos
    if (typeof actualizarBadgePlanificacionFinanzas === 'function') {
        actualizarBadgePlanificacionFinanzas(f);
    }

    // Sincronizar badge y vista del Calendario Cronológico de Cobros y Pagos (ahora dentro de Planificación)
    if (typeof actualizarBadgeCalendarioFinanzas === 'function') {
        actualizarBadgeCalendarioFinanzas(f, anioActivo, mesActivo);
    }
    if (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.seccionActiva === 'tarjetas' && typeof renderizarTarjetasFinanzas === 'function') {
        renderizarTarjetasFinanzas();
    } else if (window.ESTADO_FINANZAS && (window.ESTADO_FINANZAS.seccionActiva === 'planificacion' || window.ESTADO_FINANZAS.seccionActiva === 'calendario')) {
        if (window.ESTADO_FINANZAS.seccionActiva === 'calendario' || window.ESTADO_FINANZAS.subtabPlanificacion === 'calendario') {
            if (typeof renderizarCalendarioFinanzas === 'function') renderizarCalendarioFinanzas();
        } else if (typeof renderizarPlanificacionFinanzas === 'function') {
            renderizarPlanificacionFinanzas();
        }
    }

    if (typeof renderizarBannerAlertaRetrasosFinanzas === 'function') {
        renderizarBannerAlertaRetrasosFinanzas(f, retrasosResumen);
    }
    if (typeof refrescarModalReprogramarSiAbiertoFinanzas === 'function') {
        refrescarModalReprogramarSiAbiertoFinanzas();
    }
    if (typeof actualizarBadgeNotificaciones === 'function') {
        actualizarBadgeNotificaciones();
    }
}

function dibujarGraficoFinanzasCanvasFallback(canvas, modo, opts) {
    if (!canvas || !canvas.getContext) return;
    var parent = canvas.parentElement;
    var cssW = Math.max(260, Math.round((parent && parent.clientWidth) || canvas.clientWidth || 320));
    var cssH = Math.max(220, Math.round((parent && parent.clientHeight) || canvas.clientHeight || 250));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';

    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    if (modo === 'dona') {
        var gastosPorCat = opts.gastosPorCat || {};
        var catKeys = Object.keys(gastosPorCat).filter(function(k) { return (Number(gastosPorCat[k]) || 0) > 0; });
        var palette = ['#6366f1', '#38bdf8', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#f43f5e', '#06b6d4'];
        var total = catKeys.reduce(function(acc, k) { return acc + (Number(gastosPorCat[k]) || 0); }, 0);

        var cx = cssW / 2;
        var cy = Math.min(cssH * 0.43, 98);
        var outerR = Math.min(68, cssW * 0.24, cy - 12);
        var innerR = outerR * 0.64;

        if (total <= 0) {
            ctx.beginPath();
            ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
            ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.fill();
            ctx.fillStyle = '#94a3b8';
            ctx.font = '700 12px Plus Jakarta Sans, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Sin gastos', cx, cy);
            return;
        }

        var ang = -Math.PI / 2;
        catKeys.forEach(function(k, idx) {
            var val = Number(gastosPorCat[k]) || 0;
            var slice = (val / total) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, outerR, ang, ang + slice);
            ctx.closePath();
            ctx.fillStyle = palette[idx % palette.length];
            ctx.fill();
            ctx.strokeStyle = '#0f131d';
            ctx.lineWidth = 2;
            ctx.stroke();
            ang += slice;
        });

        ctx.beginPath();
        ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
        ctx.fillStyle = '#0f131d';
        ctx.fill();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 9.5px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TOTAL', cx, cy - 9);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 13px Plus Jakarta Sans, sans-serif';
        ctx.fillText('$' + total.toFixed(0), cx, cy + 8);

        var legY = cy + outerR + 18;
        var cols = Math.min(2, catKeys.length);
        var colW = (cssW - 20) / cols;
        catKeys.slice(0, 6).forEach(function(k, idx) {
            var col = idx % cols;
            var row = Math.floor(idx / cols);
            var lx = 12 + col * colW;
            var ly = legY + row * 18;
            if (ly > cssH - 8) return;
            ctx.fillStyle = palette[idx % palette.length];
            ctx.fillRect(lx, ly - 5, 9, 9);
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '600 10.5px Plus Jakarta Sans, sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            var lbl = (k.length > 13 ? k.slice(0, 12) + '…' : k) + ' $' + Number(gastosPorCat[k]).toFixed(0);
            ctx.fillText(lbl, lx + 13, ly);
        });
        return;
    }

    // Modo comparativa 50 / 40 / 10 (Barras agrupadas Estimado vs Real)
    var groups = [
        { lbl: '50% Inv.', est: Number(opts.estimadoInversion) || 0, real: Number(opts.realInversion) || 0, estCol: '#06b6d4', realCol: '#10b981' },
        { lbl: '40% Fijos', est: Number(opts.estimadoGastos) || 0, real: Number(opts.realGastos) || 0, estCol: '#f59e0b', realCol: (Number(opts.realGastos) || 0) > (Number(opts.estimadoGastos) || 0) ? '#ef4444' : '#38bdf8' },
        { lbl: '10% Ocio', est: Number(opts.estimadoCaprichos) || 0, real: Number(opts.realCaprichos) || 0, estCol: '#ec4899', realCol: (Number(opts.realCaprichos) || 0) > (Number(opts.estimadoCaprichos) || 0) ? '#f43f5e' : '#a855f7' }
    ];

    var maxVal = 10;
    groups.forEach(function(g) {
        if (g.est > maxVal) maxVal = g.est;
        if (g.real > maxVal) maxVal = g.real;
    });
    maxVal = Math.ceil((maxVal * 1.18) / 10) * 10;

    var padL = 42;
    var padR = 14;
    var padT = 22;
    var padB = 46;
    var plotW = cssW - padL - padR;
    var plotH = cssH - padT - padB;

    // Líneas guía horizontales
    ctx.font = '600 10px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var s = 0; s <= 4; s++) {
        var frac = s / 4;
        var gy = padT + plotH - frac * plotH;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(cssW - padR, gy);
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillText('$' + Math.round(maxVal * frac), padL - 6, gy);
    }

    var slotW = plotW / groups.length;
    var barW = Math.min(28, Math.max(16, slotW * 0.28));
    var gapBar = 6;

    var drawRoundedBar = function(x, y, w, h, r) {
        if (h < 2) h = 2;
        var rr = Math.min(r, w / 2, h);
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        ctx.lineTo(x, y + rr);
        ctx.quadraticCurveTo(x, y, x + rr, y);
        ctx.lineTo(x + w - rr, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
    };

    groups.forEach(function(g, idx) {
        var centerX = padL + slotW * idx + slotW / 2;
        var xEst = centerX - barW - gapBar / 2;
        var xReal = centerX + gapBar / 2;

        var hEst = (g.est / maxVal) * plotH;
        var yEst = padT + plotH - hEst;
        drawRoundedBar(xEst, yEst, barW, hEst, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        ctx.strokeStyle = g.estCol;
        ctx.lineWidth = 1.75;
        ctx.stroke();

        var hReal = (g.real / maxVal) * plotH;
        var yReal = padT + plotH - hReal;
        drawRoundedBar(xReal, yReal, barW, hReal, 5);
        ctx.fillStyle = g.realCol;
        ctx.fill();

        // Etiquetas numéricas encima
        ctx.font = '700 9.5px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText('$' + Math.round(g.est), xEst + barW / 2, yEst - 4);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText('$' + Math.round(g.real), xReal + barW / 2, yReal - 4);

        // Etiqueta eje X
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 11px Plus Jakarta Sans, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(g.lbl, centerX, padT + plotH + 8);
    });

    // Leyenda compacta inferior
    var legY2 = cssH - 13;
    ctx.font = '700 10.5px Plus Jakarta Sans, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var startLegX = Math.max(12, cssW / 2 - 110);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(startLegX, legY2 - 5, 10, 10);
    ctx.strokeRect(startLegX, legY2 - 5, 10, 10);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Estimado ($)', startLegX + 15, legY2);

    ctx.fillStyle = '#10b981';
    ctx.fillRect(startLegX + 106, legY2 - 5, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Ejecución Real ($)', startLegX + 121, legY2);
}

function renderizarGraficoFinanzas(opts) {
    var ctx = document.getElementById('graficoFinanzas') || document.getElementById('chart-finanzas-resumen');
    if (!ctx) return;

    if (ESTADO_FINANZAS.chartInstance) {
        ESTADO_FINANZAS.chartInstance.destroy();
        ESTADO_FINANZAS.chartInstance = null;
    }

    var modo = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.modoGrafico) || 'comparativa';

    try {
        if (typeof Chart === 'undefined') {
            dibujarGraficoFinanzasCanvasFallback(ctx, modo, opts || {});
            return;
        }

        if (modo === 'comparativa') {
            // GRÁFICO COMPARATIVO: ESTIMADO VS REAL (REGLA 50 / 40 / 10)
            var labels = ['Inversión (50%)', 'Gastos Fijos (40%)', 'Caprichos (10%)'];
            var dataEstimado = [
                opts.estimadoInversion || 0,
                opts.estimadoGastos || 0,
                opts.estimadoCaprichos || 0
            ];
            var dataReal = [
                opts.realInversion || 0,
                opts.realGastos || 0,
                opts.realCaprichos || 0
            ];

            var colorRealInversion = '#10b981';
            var colorRealGastos = (opts.realGastos || 0) > (opts.estimadoGastos || 0) ? '#ef4444' : '#38bdf8';
            var colorRealCaprichos = (opts.realCaprichos || 0) > (opts.estimadoCaprichos || 0) ? '#f43f5e' : '#a855f7';

            ESTADO_FINANZAS.chartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Presupuesto Estimado ($)',
                            data: dataEstimado,
                            backgroundColor: 'rgba(255, 255, 255, 0.08)',
                            borderColor: ['#06b6d4', '#f59e0b', '#ec4899'],
                            borderWidth: 2,
                            borderRadius: 6
                        },
                        {
                            label: 'Ejecución Real ($)',
                            data: dataReal,
                            backgroundColor: [colorRealInversion, colorRealGastos, colorRealCaprichos],
                            borderRadius: 6
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: {
                            grid: { color: 'rgba(255, 255, 255, 0.05)' },
                            ticks: {
                                color: '#94a3b8',
                                font: { family: 'Plus Jakarta Sans', size: 11, weight: '700' }
                            }
                        },
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(255, 255, 255, 0.05)' },
                            ticks: {
                                color: '#94a3b8',
                                callback: function(val) { return '$' + val; },
                                font: { family: 'Plus Jakarta Sans', size: 10 }
                            }
                        }
                    },
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                color: '#cbd5e1',
                                boxWidth: 12,
                                padding: 12,
                                font: { family: 'Plus Jakarta Sans', size: 11, weight: '700' }
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    var val = context.raw || 0;
                                    return ' ' + context.dataset.label + ': $' + Number(val).toFixed(2);
                                },
                                afterBody: function(items) {
                                    if (!items || items.length === 0) return '';
                                    var idx = items[0].dataIndex;
                                    var est = dataEstimado[idx];
                                    var real = dataReal[idx];
                                    var pct = est > 0 ? Math.round((real / est) * 100) : 0;
                                    var dif = real - est;
                                    var txtDif = dif >= 0 ? '+$' + dif.toFixed(2) : '-$' + Math.abs(dif).toFixed(2);
                                    return `Ejecución: ${pct}% | Diferencia: ${txtDif}`;
                                }
                            }
                        }
                    }
                }
            });
        } else {
            // GRÁFICO DE DONA: DISTRIBUCIÓN POR CATEGORÍAS
            var gastosPorCat = opts.gastosPorCat || {};
            var catLabels = Object.keys(gastosPorCat);
            var catData = Object.values(gastosPorCat);
            var tieneGastosReales = catLabels.length > 0 && (opts.totGas || 0) > 0;

            if (!tieneGastosReales) {
                catLabels = ["Sin gastos registrados"];
                catData = [1];
            }

            var cyberPalette = [
                '#6366f1', '#38bdf8', '#10b981', '#f59e0b',
                '#ec4899', '#8b5cf6', '#f43f5e', '#06b6d4',
                '#14b8a6', '#a855f7'
            ];

            ESTADO_FINANZAS.chartInstance = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: catLabels,
                    datasets: [{
                        data: catData,
                        backgroundColor: tieneGastosReales ? cyberPalette : ['rgba(255, 255, 255, 0.08)'],
                        borderWidth: 2,
                        borderColor: '#0f131d',
                        hoverOffset: tieneGastosReales ? 6 : 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                color: '#94a3b8',
                                boxWidth: 12,
                                padding: 12,
                                font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' }
                            }
                        },
                        tooltip: {
                            enabled: tieneGastosReales,
                            callbacks: {
                                label: function(context) {
                                    var val = context.raw || 0;
                                    return ' ' + context.label + ': $' + Number(val).toFixed(2);
                                }
                            }
                        }
                    },
                    cutout: '72%'
                }
            });
        }
    } catch (e) {
        console.warn("Chart.js no disponible para renderizar gráfico de finanzas:", e);
        dibujarGraficoFinanzasCanvasFallback(ctx, modo, opts || {});
    }
}

// ==========================================================================
// GESTIÓN DINÁMICA DE CATEGORÍAS DE GASTOS
// ==========================================================================

function abrirModalCategoriasGastos() {
    var m = document.getElementById('modal-gestion-categorias-gastos');
    if (m) {
        m.style.display = 'flex';
        renderizarListaCategorias();
    }
}

function cerrarModalCategoriasGastos() {
    var m = document.getElementById('modal-gestion-categorias-gastos');
    if (m) m.style.display = 'none';
    poblarSelectCategoriasGastos();
}

function poblarSelectCategoriasGastos() {
    var select = document.getElementById('modal-gasto-categoria');
    var fin = APP_STATE.finanzas || DEFAULT_STATE.finanzas;
    var cats = fin.categoriasGastos || DEFAULT_STATE.finanzas.categoriasGastos;

    if (select) {
        var actual = select.value;
        var html = '';

        cats.forEach(function(cat) {
            var icon = cat.icono || "🏷️";
            html += `<option value="${cat.nombre}">${icon} ${cat.nombre}</option>`;
        });

        select.innerHTML = html;
        if (actual) select.value = actual;
    }

    if (typeof poblarCategoriasAsistenteFinanza === 'function') {
        poblarCategoriasAsistenteFinanza();
    }
}

function renderizarListaCategorias() {
    var cont = document.getElementById('lista-categorias-activas');
    if (!cont) return;

    var fin = APP_STATE.finanzas || DEFAULT_STATE.finanzas;
    var cats = fin.categoriasGastos || DEFAULT_STATE.finanzas.categoriasGastos;

    var html = '';
    cats.forEach(function(cat) {
        var esDefault = ['CAT-VIVIENDA', 'CAT-ALIMENTACION', 'CAT-MOTO', 'CAT-SERVICIOS', 'CAT-SALUD', 'CAT-ENTRETENIMIENTO', 'CAT-INVERSION', 'CAT-PRESTAMOS', 'CAT-OTROS'].includes(cat.id);
        var icon = cat.icono || "🏷️";

        html += `
        <div class="category-manager-item">
            <div class="category-manager-info">
                <span style="font-size: 20px;">${icon}</span>
                <span>${cat.nombre}</span>
            </div>
            <div>
                ${!esDefault ? `
                    <button class="btn-delete-row" title="Eliminar categoría" onclick="eliminarCategoriaGasto('${cat.id}')">✕</button>
                ` : `
                    <span style="font-size: 10.5px; color: #64748b; font-weight: 600;">Base</span>
                `}
            </div>
        </div>`;
    });

    cont.innerHTML = html;
}

function guardarNuevaCategoriaGasto() {
    var inNom = document.getElementById('nueva-cat-nombre');
    var inIco = document.getElementById('nueva-cat-icono');

    var nom = inNom ? inNom.value.trim() : "";
    var ico = inIco ? inIco.value.trim() : "🏷️";

    if (!nom) {
        alert("Por favor escribe un nombre para la categoría.");
        return;
    }

    if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
    if (!APP_STATE.finanzas.categoriasGastos) {
        APP_STATE.finanzas.categoriasGastos = JSON.parse(JSON.stringify(DEFAULT_STATE.finanzas.categoriasGastos));
    }

    var existe = APP_STATE.finanzas.categoriasGastos.some(function(c) {
        return c.nombre.toLowerCase() === nom.toLowerCase();
    });

    if (existe) {
        alert("Ya existe una categoría con este nombre.");
        return;
    }

    var nuevaCat = {
        id: "CAT-" + Date.now(),
        nombre: nom,
        icono: ico || "🏷️",
        color: "#6366f1"
    };

    APP_STATE.finanzas.categoriasGastos.push(nuevaCat);
    MonarcaDB.save(APP_STATE);

    if (inNom) inNom.value = "";
    if (inIco) inIco.value = "🏷️";

    renderizarListaCategorias();
    poblarSelectCategoriasGastos();
    renderizarFinanzas(APP_STATE.finanzas);
}

function eliminarCategoriaGasto(id) {
    if (!confirm("¿Deseas eliminar esta categoría personalizada?")) return;
    if (!APP_STATE.finanzas || !APP_STATE.finanzas.categoriasGastos) return;

    if (typeof registrarTombstone === 'function') {
        registrarTombstone('finanzas_categoriasGastos', id);
    }

    APP_STATE.finanzas.categoriasGastos = APP_STATE.finanzas.categoriasGastos.filter(function(c) {
        return c.id !== id;
    });

    MonarcaDB.save(APP_STATE);
    renderizarListaCategorias();
    poblarSelectCategoriasGastos();
    renderizarFinanzas(APP_STATE.finanzas);
}

// ==========================================================================
// HELPERS DE DISTRIBUCIÓN MULTI-TARJETA, MONEDA Y PRÉSTAMOS
// ==========================================================================

function construirOpcionesTarjetasHTML(selectedId) {
    var tarjetas = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
    var cache = (typeof leerCacheTasasBCV === 'function') ? leerCacheTasasBCV() : {};
    var html = '<option value="">-- Selecciona Tarjeta --</option>';
    tarjetas.forEach(function(t) {
        var est = calcularEstadoTarjetaEnVivo(t, cache);
        var saldoTxt = est.monedaBase === 'USD'
            ? (formatearUsdTarjeta(est.saldoUsd) + ' USDT')
            : (formatearTasaBsDisplay(est.saldoBs, 2) + ' ≈ ' + formatearUsdTarjeta(est.valorActualUsd));
        var sel = (selectedId && selectedId === t.id) ? ' selected' : '';
        html += '<option value="' + escaparHTML(t.id) + '"' + sel + '>' + escaparHTML(construirTituloTarjeta(t)) + ' (' + saldoTxt + ')</option>';
    });
    return html;
}

function obtenerMontoObjetivoSplitModal(ctx) {
    if (ctx === 'cobro') {
        var inR = document.getElementById('modal-cobro-ingreso-real');
        return Math.max(0, parseFloat(inR ? inR.value : '0') || 0);
    }
    var inM = document.getElementById('modal-ingreso-monto');
    var selMon = document.getElementById('modal-ingreso-moneda');
    var selTasa = document.getElementById('modal-ingreso-tasa-tipo');
    var conv = convertirMontoFinanzasAUsd(inM ? inM.value : 0, selMon ? selMon.value : 'USD', selTasa ? selTasa.value : 'bcv');
    return conv.valido ? conv.usd : 0;
}

function esModoSplitTarjetasActivo(ctx) {
    var grpSplit = document.getElementById('grupo-' + ctx + '-tarjetas-split');
    return !!(grpSplit && grpSplit.style.display !== 'none');
}

function establecerModoSplitTarjetasModal(ctx, activo, rowsOpt) {
    var grpUnica = document.getElementById('grupo-' + ctx + '-tarjeta-unica');
    var grpSplit = document.getElementById('grupo-' + ctx + '-tarjetas-split');
    var btn = document.getElementById('btn-toggle-split-' + ctx);
    if (grpUnica) grpUnica.style.display = activo ? 'none' : 'block';
    if (grpSplit) grpSplit.style.display = activo ? 'block' : 'none';
    if (btn) {
        btn.classList.toggle('is-active', !!activo);
        btn.textContent = activo ? '💳 Usar 1 sola tarjeta' : '✂️ Dividir en 2+ tarjetas';
    }
    if (activo) {
        var rows = Array.isArray(rowsOpt) && rowsOpt.length > 0 ? rowsOpt : null;
        if (!rows) {
            var tarjetas = asegurarArrayTarjetasFinanzas();
            var totObj = obtenerMontoObjetivoSplitModal(ctx);
            var m1 = totObj > 0 ? Math.round((totObj / 2) * 100) / 100 : '';
            var m2 = totObj > 0 ? Math.round((totObj - Number(m1 || 0)) * 100) / 100 : '';
            rows = [
                { tarjetaId: tarjetas[0] ? tarjetas[0].id : '', montoUsd: m1 },
                { tarjetaId: tarjetas[1] ? tarjetas[1].id : (tarjetas[0] ? tarjetas[0].id : ''), montoUsd: m2 }
            ];
        }
        renderizarListaSplitTarjetasModal(ctx, rows);
    }
    if (ctx === 'cobro' && typeof actualizarPreviewCobroTarjeta === 'function') {
        actualizarPreviewCobroTarjeta();
    }
}

function toggleModoSplitTarjetasModal(ctx) {
    establecerModoSplitTarjetasModal(ctx, !esModoSplitTarjetasActivo(ctx));
}

function renderizarListaSplitTarjetasModal(ctx, rows) {
    var cont = document.getElementById('lista-' + ctx + '-tarjetas-split');
    if (!cont) return;
    cont.innerHTML = '';
    (rows || []).forEach(function(r) {
        agregarFilaSplitTarjetaModal(ctx, r.tarjetaId || '', r.montoUsd != null && r.montoUsd !== '' ? Number(r.montoUsd) : '');
    });
    alCambiarSplitTarjetasUI(ctx);
}

function agregarFilaSplitTarjetaModal(ctx, tarjetaIdOpt, montoOpt) {
    var cont = document.getElementById('lista-' + ctx + '-tarjetas-split');
    if (!cont) return;
    var row = document.createElement('div');
    row.className = 'fin-split-card-row';

    var tarjetas = asegurarArrayTarjetasFinanzas();
    var chosenId = tarjetaIdOpt || (tarjetas[cont.children.length] ? tarjetas[cont.children.length].id : (tarjetas[0] ? tarjetas[0].id : ''));
    var valMonto = (montoOpt !== undefined && montoOpt !== null && montoOpt !== '') ? Number(montoOpt).toFixed(2) : '';

    row.innerHTML =
        '<select class="ideas-select fin-split-trj-select" style="flex: 1.6; min-width: 130px; padding: 7px 8px; font-size: 12px;" onchange="alCambiarSplitTarjetasUI(\'' + ctx + '\')">' +
            construirOpcionesTarjetasHTML(chosenId) +
        '</select>' +
        '<input type="number" step="0.01" min="0" class="modal-input fin-split-trj-monto" placeholder="$ USD" value="' + escaparHTML(valMonto) + '" style="flex: 0.9; min-width: 80px; padding: 7px 8px; font-size: 12px; font-weight: 800; color: #34d399;" oninput="alCambiarSplitTarjetasUI(\'' + ctx + '\')">' +
        '<button type="button" class="fin-split-del-btn" title="Quitar tarjeta" onclick="eliminarFilaSplitTarjetaModal(\'' + ctx + '\', this)">✕</button>';

    cont.appendChild(row);
    alCambiarSplitTarjetasUI(ctx);
}

function eliminarFilaSplitTarjetaModal(ctx, btnEl) {
    var cont = document.getElementById('lista-' + ctx + '-tarjetas-split');
    if (!cont) return;
    var row = btnEl ? btnEl.closest('.fin-split-card-row') : null;
    if (row && cont.children.length > 1) {
        row.remove();
        alCambiarSplitTarjetasUI(ctx);
    } else if (cont.children.length <= 1) {
        establecerModoSplitTarjetasModal(ctx, false);
    }
}

function leerFilasSplitTarjetasModal(ctx) {
    var cont = document.getElementById('lista-' + ctx + '-tarjetas-split');
    if (!cont) return [];
    var filas = [];
    Array.from(cont.querySelectorAll('.fin-split-card-row')).forEach(function(rowEl) {
        var sel = rowEl.querySelector('.fin-split-trj-select');
        var inp = rowEl.querySelector('.fin-split-trj-monto');
        var trjId = sel ? sel.value : '';
        var m = Math.round(Math.max(0, parseFloat(inp ? inp.value : '0') || 0) * 100) / 100;
        if (trjId && m > 0) {
            filas.push({ tarjetaId: trjId, montoUsd: m });
        }
    });
    return filas;
}

function actualizarResumenSplitTarjetasUI(ctx) {
    var sumEl = document.getElementById('resumen-' + ctx + '-tarjetas-split');
    if (!sumEl) return;
    var filas = leerFilasSplitTarjetasModal(ctx);
    var sum = Math.round(filas.reduce(function(acc, r) { return acc + r.montoUsd; }, 0) * 100) / 100;
    var obj = obtenerMontoObjetivoSplitModal(ctx);
    if (obj > 0) {
        var diff = Math.round((obj - sum) * 100) / 100;
        if (Math.abs(diff) <= 0.02) {
            sumEl.style.color = '#34d399';
            sumEl.textContent = '✓ Repartido: $' + sum.toFixed(2) + ' / $' + obj.toFixed(2);
        } else {
            sumEl.style.color = '#fbbf24';
            sumEl.textContent = 'Asignado: $' + sum.toFixed(2) + ' · ' + (diff > 0 ? ('Faltan $' + diff.toFixed(2)) : ('Excede por $' + Math.abs(diff).toFixed(2)));
        }
    } else {
        sumEl.style.color = '#38bdf8';
        sumEl.textContent = 'Asignado: $' + sum.toFixed(2);
    }
}

function alCambiarSplitTarjetasUI(ctx) {
    actualizarResumenSplitTarjetasUI(ctx);
    if (ctx === 'cobro' && typeof actualizarPreviewCobroTarjeta === 'function') {
        actualizarPreviewCobroTarjeta();
    }
}

function actualizarPreviewMonedaIngreso() {
    var inM = document.getElementById('modal-ingreso-monto');
    var selMon = document.getElementById('modal-ingreso-moneda');
    var selTasa = document.getElementById('modal-ingreso-tasa-tipo');
    var prev = document.getElementById('modal-ingreso-conv-preview');
    var mon = selMon ? selMon.value : 'USD';
    if (selTasa) selTasa.style.display = (mon === 'VES') ? 'block' : 'none';
    if (prev) {
        var val = parseFloat(inM ? inM.value : '0') || 0;
        var conv = convertirMontoFinanzasAUsd(val, mon, selTasa ? selTasa.value : 'bcv');
        if (val > 0 && mon === 'VES') {
            prev.style.display = 'block';
            prev.innerHTML = conv.valido
                ? ('Equivale a <strong style="color:#34d399;">$' + conv.usd.toFixed(2) + ' USD</strong> (Tasa ' + escaparHTML(conv.tasaLabel) + ': ' + Number(conv.tasaUsada).toFixed(2) + ')')
                : '⚠️ No hay tasa cargada en caché para convertir Bs. a $.';
        } else if (val > 0 && mon === 'USD' && conv.tasaUsada > 0) {
            prev.style.display = 'block';
            prev.innerHTML = 'Se mantiene en <strong style="color:#34d399;">$' + conv.usd.toFixed(2) + ' USD</strong> · Ref. ' + formatearTasaBsDisplay(conv.bs, 2) + ' (' + escaparHTML(conv.tasaLabel) + ').';
        } else {
            prev.style.display = 'none';
        }
    }
    if (esModoSplitTarjetasActivo('ingreso')) alCambiarSplitTarjetasUI('ingreso');
}

function poblarDatalistPersonasFinanzas() {
    var dl = document.getElementById('datalist-personas-finanzas');
    if (!dl) return;
    var personas = (typeof APP_STATE !== 'undefined' && APP_STATE && Array.isArray(APP_STATE.agendaPersonas))
        ? APP_STATE.agendaPersonas
        : [];
    var vistos = {};
    var opts = [];
    personas.forEach(function(p) {
        if (!p || !p.nombre) return;
        var n = String(p.nombre).trim();
        var low = n.toLowerCase();
        if (!n || vistos[low]) return;
        vistos[low] = true;
        opts.push('<option value="' + escaparHTML(n) + '"></option>');
    });
    dl.innerHTML = opts.join('');
}

function seleccionarModalidadPrestamoGasto(mod) {
    var m = (mod === 'partes') ? 'partes' : 'unico';
    var inMod = document.getElementById('modal-gasto-prestamo-devolucion');
    var btnU = document.getElementById('btn-prestamo-dev-unico');
    var btnP = document.getElementById('btn-prestamo-dev-partes');
    var grpU = document.getElementById('grupo-prestamo-fecha-unica');
    var grpP = document.getElementById('grupo-prestamo-partes');
    if (inMod) inMod.value = m;
    if (btnU) btnU.classList.toggle('is-active', m === 'unico');
    if (btnP) btnP.classList.toggle('is-active', m === 'partes');
    if (grpU) grpU.style.display = (m === 'unico') ? 'block' : 'none';
    if (grpP) grpP.style.display = (m === 'partes') ? 'block' : 'none';

    if (m === 'partes') {
        var lista = document.getElementById('lista-partes-prestamo');
        if (lista && lista.children.length === 0) {
            var d1 = new Date(); d1.setDate(d1.getDate() + 15);
            var d2 = new Date(); d2.setDate(d2.getDate() + 30);
            agregarPartePrestamoUI(d1.toISOString().slice(0, 10), '');
            agregarPartePrestamoUI(d2.toISOString().slice(0, 10), '');
            repartirEquitativoPartesPrestamo();
        } else {
            actualizarResumenPartesPrestamoUI();
        }
    }
}

function agregarPartePrestamoUI(fechaOpt, montoOpt, monedaOpt) {
    var cont = document.getElementById('lista-partes-prestamo');
    if (!cont) return;
    var row = document.createElement('div');
    row.className = 'fin-split-card-row';

    var fDef = fechaOpt;
    if (!fDef) {
        var base = new Date();
        base.setDate(base.getDate() + 15 * (cont.children.length + 1));
        fDef = base.toISOString().slice(0, 10);
    }
    var mVal = (montoOpt !== undefined && montoOpt !== null && montoOpt !== '') ? Number(montoOpt).toFixed(2) : '';
    var mon = (monedaOpt === 'VES') ? 'VES' : 'USD';

    row.innerHTML =
        '<input type="date" class="modal-input fin-prest-parte-fecha" value="' + escaparHTML(fDef) + '" style="flex: 1.35; min-width: 108px; padding: 6px 5px; font-size: 11.5px;" onchange="actualizarResumenPartesPrestamoUI()">' +
        '<input type="number" step="0.01" min="0" class="modal-input fin-prest-parte-monto" placeholder="Monto" value="' + escaparHTML(mVal) + '" style="flex: 0.85; min-width: 58px; padding: 6px 6px; font-size: 12px; font-weight: 800; color: #34d399;" oninput="actualizarResumenPartesPrestamoUI()">' +
        '<select class="ideas-select fin-prest-parte-mon" style="flex: 0.5; min-width: 46px; padding: 6px 4px; font-size: 11.5px;" onchange="actualizarResumenPartesPrestamoUI()">' +
            '<option value="USD"' + (mon === 'USD' ? ' selected' : '') + '>$</option>' +
            '<option value="VES"' + (mon === 'VES' ? ' selected' : '') + '>Bs</option>' +
        '</select>' +
        '<button type="button" class="fin-split-del-btn" title="Quitar parte" onclick="eliminarPartePrestamoUI(this)">✕</button>';

    cont.appendChild(row);
    actualizarResumenPartesPrestamoUI();
}

function eliminarPartePrestamoUI(btnEl) {
    var cont = document.getElementById('lista-partes-prestamo');
    if (!cont) return;
    var row = btnEl ? btnEl.closest('.fin-split-card-row') : null;
    if (row && cont.children.length > 1) {
        row.remove();
        actualizarResumenPartesPrestamoUI();
    }
}

function repartirEquitativoPartesPrestamo() {
    var cont = document.getElementById('lista-partes-prestamo');
    if (!cont || cont.children.length === 0) return;
    var inM = document.getElementById('modal-gasto-monto');
    var selMon = document.getElementById('modal-gasto-moneda');
    var selTasa = document.getElementById('modal-gasto-tasa-tipo');
    var convTotal = convertirMontoFinanzasAUsd(inM ? inM.value : 0, selMon ? selMon.value : 'USD', selTasa ? selTasa.value : 'bcv');
    var totUsd = convTotal.valido ? convTotal.usd : 0;
    var rows = Array.from(cont.querySelectorAll('.fin-split-card-row'));
    if (totUsd <= 0 || rows.length === 0) return;

    var baseParte = Math.floor((totUsd / rows.length) * 100) / 100;
    var acum = 0;
    rows.forEach(function(r, idx) {
        var selM = r.querySelector('.fin-prest-parte-mon');
        var inp = r.querySelector('.fin-prest-parte-monto');
        if (selM) selM.value = 'USD';
        var val = (idx === rows.length - 1) ? Math.round((totUsd - acum) * 100) / 100 : baseParte;
        acum += val;
        if (inp) inp.value = val.toFixed(2);
    });
    actualizarResumenPartesPrestamoUI();
}

function leerPartesPrestamoDesdeDOM(tasaModo) {
    var cont = document.getElementById('lista-partes-prestamo');
    if (!cont) return [];
    var out = [];
    Array.from(cont.querySelectorAll('.fin-split-card-row')).forEach(function(row) {
        var fIn = row.querySelector('.fin-prest-parte-fecha');
        var mIn = row.querySelector('.fin-prest-parte-monto');
        var monIn = row.querySelector('.fin-prest-parte-mon');
        var fecha = fIn ? String(fIn.value || '').slice(0, 10) : '';
        var mon = monIn ? monIn.value : 'USD';
        var rawM = Math.max(0, parseFloat(mIn ? mIn.value : '0') || 0);
        var conv = convertirMontoFinanzasAUsd(rawM, mon, tasaModo || 'bcv');
        if (fecha && rawM > 0 && conv.valido) {
            out.push({
                fecha: fecha,
                montoUsd: conv.usd,
                monedaOrigen: mon,
                montoOriginal: rawM
            });
        }
    });
    return out;
}

function actualizarResumenPartesPrestamoUI() {
    var el = document.getElementById('resumen-partes-prestamo');
    if (!el) return;
    var inM = document.getElementById('modal-gasto-monto');
    var selMon = document.getElementById('modal-gasto-moneda');
    var selTasa = document.getElementById('modal-gasto-tasa-tipo');
    var tasaModo = selTasa ? selTasa.value : 'bcv';
    var convTot = convertirMontoFinanzasAUsd(inM ? inM.value : 0, selMon ? selMon.value : 'USD', tasaModo);
    var partes = leerPartesPrestamoDesdeDOM(tasaModo);
    var sum = Math.round(partes.reduce(function(a, p) { return a + p.montoUsd; }, 0) * 100) / 100;
    if (convTot.valido && convTot.usd > 0) {
        var diff = Math.round((convTot.usd - sum) * 100) / 100;
        if (Math.abs(diff) <= 0.05) {
            el.style.color = '#34d399';
            el.textContent = '✓ Suma exacta: $' + sum.toFixed(2) + ' (' + partes.length + ' cobros)';
        } else {
            el.style.color = '#fbbf24';
            el.textContent = 'Suma partes: $' + sum.toFixed(2) + ' / $' + convTot.usd.toFixed(2);
        }
    } else {
        el.style.color = '#38bdf8';
        el.textContent = 'Suma partes: $' + sum.toFixed(2);
    }
}

// ==========================================================================
// MODALES Y OPERACIONES FINANCIERAS
// ==========================================================================

function abrirModalIngreso(tipoPorDefecto, fechaOpcional) {
    var m = document.getElementById('modal-finanzas-ingreso') || document.getElementById('modal-finanza-ingreso');
    if (!m) return;
    if (typeof poblarSelectsTarjetasFinanzas === 'function') poblarSelectsTarjetasFinanzas();

    var inEdit = document.getElementById('modal-ingreso-edit-id');
    var titEl = document.getElementById('modal-ingreso-modal-titulo');
    var inF = document.getElementById('modal-ingreso-fuente');
    var inDia = document.getElementById('modal-ingreso-dia');
    var inFecha = document.getElementById('modal-ingreso-fecha');
    var inM = document.getElementById('modal-ingreso-monto');
    var selMon = document.getElementById('modal-ingreso-moneda');
    var selTasa = document.getElementById('modal-ingreso-tasa-tipo');
    var selTrj = document.getElementById('modal-ingreso-tarjeta');
    var inPers = document.getElementById('modal-ingreso-persona');
    var inTel = document.getElementById('modal-ingreso-telefono');
    var inMsgWa = document.getElementById('modal-ingreso-mensaje-wa');
    var btnSave = document.getElementById('btn-guardar-modal-ingreso');

    if (inEdit) inEdit.value = '';
    if (titEl) titEl.textContent = 'AGREGAR NUEVA ENTRADA DE INGRESO';
    if (btnSave) btnSave.textContent = '✓ Guardar Entrada';
    if (inF) inF.value = '';
    if (inDia) inDia.value = '15';
    if (inFecha) inFecha.value = '';
    if (inM) inM.value = '';
    if (selMon) selMon.value = 'USD';
    if (selTasa) selTasa.value = 'bcv';
    if (selTrj) selTrj.value = '';
    if (inPers) inPers.value = '';
    if (inTel) inTel.value = '';
    if (inMsgWa) inMsgWa.value = '';
    establecerModoSplitTarjetasModal('ingreso', false);

    if (fechaOpcional && typeof fechaOpcional === 'string' && fechaOpcional.length >= 10) {
        if (inFecha) inFecha.value = fechaOpcional.slice(0, 10);
        var diaP = parseInt(fechaOpcional.slice(8, 10), 10);
        if (inDia && !isNaN(diaP)) inDia.value = diaP;
    }
    m.style.display = 'flex';
    seleccionarTipoIngresoModal(tipoPorDefecto || 'fija');
    actualizarPreviewMonedaIngreso();
}

function editarIngresoFinanzasUI(id) {
    if (!APP_STATE || !APP_STATE.finanzas || !Array.isArray(APP_STATE.finanzas.ingresos)) return;
    var item = APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === id; });
    if (!item) return;

    var m = document.getElementById('modal-finanzas-ingreso');
    if (!m) return;
    if (typeof poblarSelectsTarjetasFinanzas === 'function') poblarSelectsTarjetasFinanzas();

    var inEdit = document.getElementById('modal-ingreso-edit-id');
    var titEl = document.getElementById('modal-ingreso-modal-titulo');
    var inF = document.getElementById('modal-ingreso-fuente');
    var inDia = document.getElementById('modal-ingreso-dia');
    var inFecha = document.getElementById('modal-ingreso-fecha');
    var inM = document.getElementById('modal-ingreso-monto');
    var selMon = document.getElementById('modal-ingreso-moneda');
    var selTasa = document.getElementById('modal-ingreso-tasa-tipo');
    var selTrj = document.getElementById('modal-ingreso-tarjeta');
    var inPers = document.getElementById('modal-ingreso-persona');
    var inTel = document.getElementById('modal-ingreso-telefono');
    var inMsgWa = document.getElementById('modal-ingreso-mensaje-wa');
    var btnSave = document.getElementById('btn-guardar-modal-ingreso');

    var infoOrig = clasificarOrigenIngreso(item);
    var tipoDest = infoOrig.tipoDestino || item.tipo || 'fija';
    var datosCobro = (typeof resolverDatosCobroPersonaIngreso === 'function') ? resolverDatosCobroPersonaIngreso(item) : null;

    if (inEdit) inEdit.value = item.id;
    if (titEl) titEl.textContent = 'EDITAR ENTRADA Y TARJETAS';
    if (btnSave) btnSave.textContent = '✓ Guardar Cambios';
    if (inF) inF.value = item.fuente || item.concepto || item.nombre || '';
    if (inDia) inDia.value = item.dia || 15;
    if (inFecha) inFecha.value = (item.fecha && String(item.fecha).length >= 10) ? String(item.fecha).slice(0, 10) : '';
    if (selMon) selMon.value = 'USD';
    if (selTasa) selTasa.value = item.tasaTipo || 'bcv';
    if (inM) inM.value = Number(item.monto || 0).toFixed(2);
    if (inPers) inPers.value = item.personaCobro || item.personaPrestamo || item.cliente || (datosCobro ? datosCobro.personaRaw : '') || '';
    if (inTel) inTel.value = item.telefonoCobro || (datosCobro ? datosCobro.telefonoRaw : '') || '';
    if (inMsgWa) inMsgWa.value = item.mensajeCobroPersonalizado || '';

    seleccionarTipoIngresoModal(tipoDest);

    var estIngEd = obtenerEstadoCobroIngresoEnMes(item, obtenerMesClaveVistaFinanzas());
    var distRows = Array.isArray(estIngEd.tarjetasMovs) && estIngEd.tarjetasMovs.length > 0
        ? estIngEd.tarjetasMovs.map(function(r) { return { tarjetaId: r.tarjetaId, montoUsd: r.montoUsd || r.deltaUsdRef || 0 }; })
        : (Array.isArray(item.tarjetasDistribucion) && item.tarjetasDistribucion.length > 0 ? item.tarjetasDistribucion : null);

    if (distRows && distRows.length > 1) {
        establecerModoSplitTarjetasModal('ingreso', true, distRows);
    } else {
        establecerModoSplitTarjetasModal('ingreso', false);
        var trjUni = (distRows && distRows.length === 1) ? distRows[0].tarjetaId : (estIngEd.tarjetaId || item.tarjetaId || '');
        if (selTrj) selTrj.value = trjUni || '';
    }

    actualizarPreviewMonedaIngreso();
    m.style.display = 'flex';
}

function cerrarModalIngreso() {
    var m = document.getElementById('modal-finanzas-ingreso') || document.getElementById('modal-finanza-ingreso');
    if (m) m.style.display = 'none';
}

function confirmarAgregarIngreso() {
    var inEdit = document.getElementById('modal-ingreso-edit-id');
    var editId = inEdit ? inEdit.value.trim() : '';
    var inF = document.getElementById('modal-ingreso-fuente');
    var inD = document.getElementById('modal-ingreso-dia');
    var inFecha = document.getElementById('modal-ingreso-fecha');
    var inM = document.getElementById('modal-ingreso-monto');
    var selMon = document.getElementById('modal-ingreso-moneda');
    var selTasa = document.getElementById('modal-ingreso-tasa-tipo');
    var inTipo = document.getElementById('modal-ingreso-tipo');
    var selTrj = document.getElementById('modal-ingreso-tarjeta');
    var inPers = document.getElementById('modal-ingreso-persona');
    var inTel = document.getElementById('modal-ingreso-telefono');
    var inMsgWa = document.getElementById('modal-ingreso-mensaje-wa');

    var tipo = inTipo ? inTipo.value : 'fija';
    var f = inF ? inF.value.trim() : "";
    var monIn = selMon ? selMon.value : 'USD';
    var tasaModo = selTasa ? selTasa.value : 'bcv';
    var rawMonto = inM ? (parseFloat(inM.value) || 0) : 0;
    var conv = convertirMontoFinanzasAUsd(rawMonto, monIn, tasaModo);

    if (!f || rawMonto <= 0) {
        alert("Completa la fuente/concepto y un monto válido.");
        return;
    }
    if (!conv.valido || conv.usd <= 0) {
        alert("No hay tasa cargada en caché para convertir Bolívares a $ USD.");
        return;
    }
    var m = conv.usd;
    var d = inD ? (Number(inD.value) || 15) : 15;
    var fecha = (tipo === 'fija') ? "" : (inFecha ? inFecha.value : "");
    if (tipo !== 'fija' && fecha && fecha.length >= 10) {
        var diaParsed = parseInt(fecha.slice(8, 10), 10);
        if (!isNaN(diaParsed)) d = diaParsed;
    }

    var personaCobro = (tipo !== 'fija' && inPers) ? inPers.value.trim() : '';
    var telefonoCobro = (tipo !== 'fija' && inTel) ? inTel.value.trim() : '';
    var mensajeCobroPersonalizado = (tipo !== 'fija' && inMsgWa) ? inMsgWa.value.trim() : '';
    if (personaCobro && !telefonoCobro && typeof buscarTelefonoPersonaEnMonarca === 'function') {
        telefonoCobro = buscarTelefonoPersonaEnMonarca(personaCobro) || '';
    }

    // Tarjeta(s) destino
    var tarjetasDistribucion = [];
    var tarjetaIdUnica = null;
    if (esModoSplitTarjetasActivo('ingreso')) {
        tarjetasDistribucion = leerFilasSplitTarjetasModal('ingreso');
        if (tarjetasDistribucion.length === 0) {
            alert("Agrega al menos 1 tarjeta con monto válido en la división o vuelve a 1 sola tarjeta.");
            return;
        }
        var sumSplit = Math.round(tarjetasDistribucion.reduce(function(a, x) { return a + x.montoUsd; }, 0) * 100) / 100;
        if (Math.abs(sumSplit - m) > 0.05) {
            alert("La suma asignada a las tarjetas ($" + sumSplit.toFixed(2) + ") debe coincidir con el monto del ingreso ($" + m.toFixed(2) + ").");
            return;
        }
        if (tarjetasDistribucion.length === 1) {
            tarjetaIdUnica = tarjetasDistribucion[0].tarjetaId;
        }
    } else {
        var vTrj = selTrj ? selTrj.value : '';
        if (vTrj) {
            tarjetaIdUnica = vTrj;
            tarjetasDistribucion = [{ tarjetaId: vTrj, montoUsd: m }];
        }
    }

    if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
    if (!APP_STATE.finanzas.ingresos) APP_STATE.finanzas.ingresos = [];

    var nowIng = Date.now();

    if (editId) {
        var exist = APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === editId; });
        if (!exist) return;

        var mesVistaIng = obtenerMesClaveVistaFinanzas();
        var eraRecIngEd = esItemRecurrenteMensualReal(exist, false);
        var estPrevIngEd = obtenerEstadoCobroIngresoEnMes(exist, mesVistaIng);

        // Si ya estaba cobrado en este mes, revertir movimientos previos en tarjetas antes de actualizar distribución
        if (estPrevIngEd.cobrado) {
            revertirTarjetasMovimientoFinanzas(exist, true, eraRecIngEd ? mesVistaIng : null);
        }

        exist.fuente = f;
        exist.dia = d;
        exist.fecha = fecha;
        exist.monto = m;
        exist.monedaOrigen = monIn;
        exist.montoOriginalBs = (monIn === 'VES') ? conv.bs : 0;
        exist.tasaTipo = tasaModo;
        exist.tasaUsada = conv.tasaUsada || 0;
        exist.tarjetaId = tarjetaIdUnica;
        exist.tarjetasDistribucion = tarjetasDistribucion.slice();
        if (tipo !== 'fija') {
            exist.personaCobro = personaCobro;
            exist.telefonoCobro = telefonoCobro;
            exist.mensajeCobroPersonalizado = mensajeCobroPersonalizado;
            if (exist.esCobroPrestamo && personaCobro) exist.personaPrestamo = personaCobro;
        }
        var infoEdit = clasificarOrigenIngreso(exist);
        exist.tipo = infoEdit.tipoDestino;
        if (infoEdit.origen === 'labor') exist.origenLabor = infoEdit.origenId;

        var esRecIngAhora = esItemRecurrenteMensualReal(exist, false);
        if (estPrevIngEd.cobrado) {
            var distAplicar = tarjetasDistribucion.length > 0 ? tarjetasDistribucion : (tarjetaIdUnica ? [{ tarjetaId: tarjetaIdUnica, montoUsd: m }] : []);
            if (esRecIngAhora) {
                var regMesIngEd = obtenerORegistrarCobroMesIngresoFinanzas(exist, mesVistaIng);
                regMesIngEd.cobrado = true;
                regMesIngEd.montoCobrado = m;
                regMesIngEd.tarjetasDistribucion = tarjetasDistribucion.slice();
                regMesIngEd.tarjetaId = tarjetaIdUnica;
                aplicarTarjetasMovimientoFinanzas(exist, true, distAplicar, f, mesVistaIng);
                _sincronizarEspejoEstadoHoyItemFinanzas(exist, false);
            } else {
                exist.montoCobrado = m;
                aplicarTarjetasMovimientoFinanzas(exist, true, distAplicar, f);
            }
        }
        exist.fechaActualizacion = nowIng;

        MonarcaDB.save(APP_STATE);
        cerrarModalIngreso();
        renderizarFinanzas(APP_STATE.finanzas);
        return;
    }

    var nuevoIngreso = {
        id: "ING-" + nowIng,
        fuente: f,
        tipo: tipo,
        dia: d,
        fecha: fecha,
        monto: m,
        monedaOrigen: monIn,
        montoOriginalBs: (monIn === 'VES') ? conv.bs : 0,
        tasaTipo: tasaModo,
        tasaUsada: conv.tasaUsada || 0,
        tarjetaId: tarjetaIdUnica,
        tarjetasDistribucion: tarjetasDistribucion,
        personaCobro: (tipo !== 'fija') ? personaCobro : '',
        telefonoCobro: (tipo !== 'fija') ? telefonoCobro : '',
        mensajeCobroPersonalizado: (tipo !== 'fija') ? mensajeCobroPersonalizado : '',
        cobrado: false,
        timestamp: nowIng,
        fechaActualizacion: nowIng
    };

    var infoOrig = clasificarOrigenIngreso(nuevoIngreso);
    nuevoIngreso.tipo = infoOrig.tipoDestino;
    if (infoOrig.origen === 'labor') {
        nuevoIngreso.origenLabor = infoOrig.origenId;
    }

    APP_STATE.finanzas.ingresos.push(nuevoIngreso);

    if (inF) inF.value = "";
    if (inM) inM.value = "";
    if (inPers) inPers.value = "";
    if (inTel) inTel.value = "";
    if (inMsgWa) inMsgWa.value = "";

    MonarcaDB.save(APP_STATE);
    cerrarModalIngreso();
    renderizarFinanzas(APP_STATE.finanzas);

    if (nuevoIngreso.tipo === 'almacen') {
        cambiarTabIngresos('almacen');
    } else if (nuevoIngreso.tipo === 'aleatoria') {
        cambiarTabIngresos('aleatorios');
    } else {
        cambiarTabIngresos('fijos');
    }
}

function aplicarTarjetasMovimientoFinanzas(item, esIngreso, listaDistribucion, conceptoNota, mesClaveOpt) {
    if (!item || !Array.isArray(listaDistribucion) || listaDistribucion.length === 0 || typeof aplicarMovimientoEnTarjeta !== 'function') return [];
    var esRec = (typeof esItemRecurrenteMensualReal === 'function') ? esItemRecurrenteMensualReal(item, !esIngreso) : false;
    var mesKey = (esRec && mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt)) ? mesClaveOpt.slice(0, 7) : '';
    var destReg = item;
    if (mesKey) {
        destReg = esIngreso
            ? obtenerORegistrarCobroMesIngresoFinanzas(item, mesKey)
            : obtenerORegistrarPagoMesGastoFinanzas(item, mesKey);
    }
    var modo = esIngreso ? 'ingreso' : 'retiro';
    var movsAplicados = [];
    var tarjetasDisp = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
    listaDistribucion.forEach(function(row, idx) {
        if (!row || !row.tarjetaId || row.tarjetaId === '__EFECTIVO__') return;
        var monMov = 'USD';
        var valMov = Math.round((Number(row.montoUsd) || 0) * 100) / 100;
        if (item.monedaOrigen === 'VES' && Number(item.montoOriginalBs) > 0 && listaDistribucion.length === 1 && !row.forzarUsd) {
            var trjObj = tarjetasDisp.find(function(x) { return x && x.id === row.tarjetaId; });
            var estTrj = (trjObj && typeof calcularEstadoTarjetaEnVivo === 'function') ? calcularEstadoTarjetaEnVivo(trjObj) : null;
            if (estTrj && estTrj.monedaBase === 'VES') {
                monMov = 'VES';
                valMov = Math.round(Number(item.montoOriginalBs) * 100) / 100;
            }
        }
        if (valMov <= 0) return;
        var refMov = item.id + (mesKey ? (':' + mesKey) : '') + (listaDistribucion.length > 1 ? (':TRJ:' + idx) : '');
        var resMov = aplicarMovimientoEnTarjeta(row.tarjetaId, modo, valMov, monMov, conceptoNota || 'Movimiento Finanzas', refMov);
        if (resMov) {
            movsAplicados.push({
                tarjetaId: row.tarjetaId,
                montoUsd: Math.round((Number(row.montoUsd) || 0) * 100) / 100,
                deltaNativo: resMov.deltaNativo,
                deltaUsdRef: resMov.deltaUsdRef,
                refMovimientoId: refMov
            });
        }
    });
    destReg.tarjetasMovs = movsAplicados;
    if (movsAplicados.length === 1) {
        destReg.tarjetaId = movsAplicados[0].tarjetaId;
        destReg.tarjetaDeltaNativo = movsAplicados[0].deltaNativo;
        destReg.tarjetaDeltaUsdRef = movsAplicados[0].deltaUsdRef;
        if (mesKey) item.tarjetaId = movsAplicados[0].tarjetaId;
    } else if (movsAplicados.length > 1) {
        if (!mesKey) delete item.tarjetaId;
        delete destReg.tarjetaDeltaNativo;
        delete destReg.tarjetaDeltaUsdRef;
    }
    return movsAplicados;
}

function revertirTarjetasMovimientoFinanzas(item, fueIngreso, mesClaveOpt) {
    if (!item || typeof revertirMovimientoEnTarjeta !== 'function') return;
    var esRec = (typeof esItemRecurrenteMensualReal === 'function') ? esItemRecurrenteMensualReal(item, !fueIngreso) : false;
    var srcReg = item;
    if (esRec) {
        var mesKey = (mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt)) ? mesClaveOpt.slice(0, 7) : obtenerMesClaveVistaFinanzas();
        srcReg = fueIngreso
            ? obtenerEstadoCobroIngresoEnMes(item, mesKey)
            : obtenerEstadoPagoGastoEnMes(item, mesKey);
        if (!srcReg || srcReg === item) return;
    }
    if (Array.isArray(srcReg.tarjetasMovs) && srcReg.tarjetasMovs.length > 0) {
        srcReg.tarjetasMovs.forEach(function(mv) {
            if (mv && mv.tarjetaId && mv.deltaNativo) {
                revertirMovimientoEnTarjeta(mv.tarjetaId, fueIngreso, mv.deltaNativo, mv.deltaUsdRef, mv.refMovimientoId || item.id);
            }
        });
        srcReg.tarjetasMovs = [];
        delete srcReg.tarjetaDeltaNativo;
        delete srcReg.tarjetaDeltaUsdRef;
        return;
    }
    if (srcReg.tarjetaId && srcReg.tarjetaDeltaNativo) {
        revertirMovimientoEnTarjeta(srcReg.tarjetaId, fueIngreso, srcReg.tarjetaDeltaNativo, srcReg.tarjetaDeltaUsdRef, item.id);
        delete srcReg.tarjetaDeltaNativo;
        delete srcReg.tarjetaDeltaUsdRef;
    }
}

var MONARCA_CALC_GASTO_MODO = 'items';

function _normalizarNumeroCalcGasto(rawStr) {
    var s = String(rawStr == null ? '' : rawStr).trim();
    if (!s) return NaN;
    s = s.replace(/\s+/g, '');
    if (s.indexOf(',') !== -1 && s.indexOf('.') !== -1) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            s = s.replace(/\./g, '').replace(/,/g, '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (s.indexOf(',') !== -1) {
        s = s.replace(/,/g, '.');
    }
    var n = parseFloat(s);
    return (isNaN(n) || !isFinite(n)) ? NaN : n;
}

function evaluarExpresionAritmeticaSegura(exprRaw) {
    var s = String(exprRaw || '')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-')
        .replace(/bs\.?|usd|\$/gi, '')
        .replace(/\s+/g, '');
    if (!s) return null;

    var tokens = [];
    var i = 0;
    while (i < s.length) {
        var ch = s.charAt(i);
        if ((ch >= '0' && ch <= '9') || ch === '.' || ch === ',') {
            var start = i;
            while (i < s.length) {
                var c2 = s.charAt(i);
                if ((c2 >= '0' && c2 <= '9') || c2 === '.' || c2 === ',') i++;
                else break;
            }
            var numVal = _normalizarNumeroCalcGasto(s.slice(start, i));
            if (isNaN(numVal)) return null;
            tokens.push({ t: 'num', v: numVal });
            continue;
        }
        if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '(' || ch === ')') {
            tokens.push({ t: ch });
            i++;
            continue;
        }
        return null;
    }

    var pos = 0;
    function parseExpr() {
        var left = parseTerm();
        if (left === null) return null;
        while (pos < tokens.length && (tokens[pos].t === '+' || tokens[pos].t === '-')) {
            var op = tokens[pos++].t;
            var right = parseTerm();
            if (right === null) return null;
            left = (op === '+') ? (left + right) : (left - right);
        }
        return left;
    }
    function parseTerm() {
        var left = parseFactor();
        if (left === null) return null;
        while (pos < tokens.length && (tokens[pos].t === '*' || tokens[pos].t === '/')) {
            var op = tokens[pos++].t;
            var right = parseFactor();
            if (right === null) return null;
            if (op === '/') {
                if (Math.abs(right) < 1e-12) return null;
                left = left / right;
            } else {
                left = left * right;
            }
        }
        return left;
    }
    function parseFactor() {
        if (pos >= tokens.length) return null;
        var tok = tokens[pos];
        if (tok.t === '+' || tok.t === '-') {
            pos++;
            var inner = parseFactor();
            if (inner === null) return null;
            return (tok.t === '-') ? -inner : inner;
        }
        if (tok.t === '(') {
            pos++;
            var sub = parseExpr();
            if (sub === null || pos >= tokens.length || tokens[pos].t !== ')') return null;
            pos++;
            return sub;
        }
        if (tok.t === 'num') {
            pos++;
            return tok.v;
        }
        return null;
    }

    var out = parseExpr();
    if (out === null || pos !== tokens.length || !isFinite(out)) return null;
    return Math.round(out * 100) / 100;
}

function toggleMiniCalculadoraModalGasto(forceOpen) {
    var drawer = document.getElementById('panel-calc-modal-gasto');
    var btn = document.getElementById('btn-toggle-calc-modal-gasto');
    if (!drawer) return;
    var abrir = (typeof forceOpen === 'boolean') ? forceOpen : (drawer.style.display === 'none' || !drawer.style.display);
    drawer.style.display = abrir ? 'flex' : 'none';
    if (btn) {
        btn.classList.toggle('is-open', abrir);
        btn.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    }
    if (abrir && MONARCA_CALC_GASTO_MODO === 'items') {
        var lista = document.getElementById('calc-gasto-items-list');
        if (lista && lista.children.length === 0) {
            agregarItemMiniCalcGasto('', '', '', true);
            agregarItemMiniCalcGasto('', '', '', false);
        }
    } else if (abrir && MONARCA_CALC_GASTO_MODO === 'expr') {
        var exprIn = document.getElementById('calc-gasto-expr-input');
        if (exprIn) exprIn.focus();
    }
}

function cambiarModoMiniCalcGasto(modo) {
    MONARCA_CALC_GASTO_MODO = (modo === 'expr') ? 'expr' : 'items';
    var paneItems = document.getElementById('calc-gasto-pane-items');
    var paneExpr = document.getElementById('calc-gasto-pane-expr');
    var btnItems = document.getElementById('btn-calc-mode-items');
    var btnExpr = document.getElementById('btn-calc-mode-expr');

    if (paneItems) paneItems.style.display = (MONARCA_CALC_GASTO_MODO === 'items') ? 'block' : 'none';
    if (paneExpr) paneExpr.style.display = (MONARCA_CALC_GASTO_MODO === 'expr') ? 'block' : 'none';
    if (btnItems) btnItems.classList.toggle('is-active', MONARCA_CALC_GASTO_MODO === 'items');
    if (btnExpr) btnExpr.classList.toggle('is-active', MONARCA_CALC_GASTO_MODO === 'expr');

    if (MONARCA_CALC_GASTO_MODO === 'items') {
        var lista = document.getElementById('calc-gasto-items-list');
        if (lista && lista.children.length === 0) {
            agregarItemMiniCalcGasto('', '', '', true);
            agregarItemMiniCalcGasto('', '', '', false);
        }
        recalcularMiniCalcGastoUI(false);
    } else {
        var exprIn = document.getElementById('calc-gasto-expr-input');
        if (exprIn) exprIn.focus();
        evaluarExprMiniCalcGasto(false);
    }
}

function agregarItemMiniCalcGasto(nombreOpt, montoOpt, monedaOpt, focusName) {
    var lista = document.getElementById('calc-gasto-items-list');
    if (!lista) return;
    var selMonModal = document.getElementById('modal-gasto-moneda');
    var monDefault = (monedaOpt === 'VES' || monedaOpt === 'USD')
        ? monedaOpt
        : (selMonModal && selMonModal.value === 'VES' ? 'VES' : 'USD');

    var row = document.createElement('div');
    row.className = 'fin-calc-item-row';
    var nomVal = nombreOpt ? String(nombreOpt) : '';
    var amtVal = (montoOpt !== undefined && montoOpt !== null && montoOpt !== '' && Number(montoOpt) > 0)
        ? String(montoOpt)
        : '';

    row.innerHTML =
        '<input type="text" class="modal-input fin-calc-item-name" placeholder="Qué es (ej: Cerveza)" value="' + escaparHTML(nomVal) + '" oninput="recalcularMiniCalcGastoUI(true)">' +
        '<input type="number" step="0.01" min="0" inputmode="decimal" class="modal-input fin-calc-item-amt" placeholder="0.00" value="' + escaparHTML(amtVal) + '" oninput="recalcularMiniCalcGastoUI(true)">' +
        '<select class="ideas-select fin-calc-item-mon" aria-label="Moneda del ítem" onchange="recalcularMiniCalcGastoUI(true)">' +
            '<option value="VES"' + (monDefault === 'VES' ? ' selected' : '') + '>Bs.</option>' +
            '<option value="USD"' + (monDefault === 'USD' ? ' selected' : '') + '>$ USD</option>' +
        '</select>' +
        '<button type="button" class="fin-split-del-btn" aria-label="Quitar ítem" title="Quitar ítem" onclick="eliminarItemMiniCalcGasto(this)">✕</button>';

    lista.appendChild(row);
    if (focusName) {
        var firstIn = row.querySelector('.fin-calc-item-name');
        if (firstIn) firstIn.focus();
    }
}

function eliminarItemMiniCalcGasto(btnEl) {
    var lista = document.getElementById('calc-gasto-items-list');
    if (!lista) return;
    var row = btnEl ? btnEl.closest('.fin-calc-item-row') : null;
    if (row) row.remove();
    if (lista.children.length === 0) {
        agregarItemMiniCalcGasto('', '', '', false);
    }
    recalcularMiniCalcGastoUI(true);
}

function leerDesgloseItemsModalGasto() {
    var lista = document.getElementById('calc-gasto-items-list');
    if (!lista) return [];
    var out = [];
    Array.from(lista.querySelectorAll('.fin-calc-item-row')).forEach(function(row) {
        var inNom = row.querySelector('.fin-calc-item-name');
        var inAmt = row.querySelector('.fin-calc-item-amt');
        var selM = row.querySelector('.fin-calc-item-mon');
        var nom = inNom ? inNom.value.trim() : '';
        var amt = inAmt ? (_normalizarNumeroCalcGasto(inAmt.value) || 0) : 0;
        var mon = (selM && selM.value === 'VES') ? 'VES' : 'USD';
        if (amt > 0 || nom) {
            out.push({
                nombre: nom,
                monto: amt > 0 ? Math.round(amt * 100) / 100 : 0,
                moneda: mon
            });
        }
    });
    return out;
}

function poblarDesgloseItemsModalGasto(items) {
    var lista = document.getElementById('calc-gasto-items-list');
    if (!lista) return;
    lista.innerHTML = '';
    if (!Array.isArray(items) || items.length === 0) return;
    items.forEach(function(it) {
        if (!it) return;
        agregarItemMiniCalcGasto(it.nombre || '', it.monto || '', it.moneda || 'USD', false);
    });
    recalcularMiniCalcGastoUI(false);
}

function sincronizarDesgloseAConceptoModalGasto(forzar) {
    var inCp = document.getElementById('modal-gasto-fuente');
    var chkAuto = document.getElementById('calc-gasto-auto-concepto');
    if (!inCp) return;
    if (!forzar && chkAuto && !chkAuto.checked) return;
    var items = leerDesgloseItemsModalGasto().filter(function(it) { return it.monto > 0 || it.nombre; });
    if (items.length === 0) return;

    var partes = items.map(function(it) {
        var monTag = (it.moneda === 'VES') ? 'Bs' : '$';
        var amtStr = it.monto > 0
            ? (it.moneda === 'VES' ? Number(it.monto).toLocaleString('es-VE', { maximumFractionDigits: 2 }) + ' Bs' : '$' + Number(it.monto).toFixed(2))
            : monTag;
        if (it.nombre && it.monto > 0) return it.nombre + ' (' + amtStr + ')';
        return it.nombre || amtStr;
    });
    inCp.value = partes.join(' + ');
}

function recalcularMiniCalcGastoUI(aplicarAMonto) {
    var items = leerDesgloseItemsModalGasto();
    var selMonModal = document.getElementById('modal-gasto-moneda');
    var selTasa = document.getElementById('modal-gasto-tasa-tipo');
    var badge = document.getElementById('calc-gasto-total-live');
    var inM = document.getElementById('modal-gasto-monto');

    var targetMon = (selMonModal && selMonModal.value === 'VES') ? 'VES' : 'USD';
    var tasaModo = selTasa ? selTasa.value : 'bcv';
    var tasaInfo = obtenerTasaConversionFinanzas(tasaModo);
    var conMonto = items.filter(function(it) { return it.monto > 0; });

    var sumaMismaMon = 0;
    var todasMisma = conMonto.length > 0 && conMonto.every(function(it) { return it.moneda === targetMon; });
    var todasVes = conMonto.length > 0 && conMonto.every(function(it) { return it.moneda === 'VES'; });
    var rawTotalUsd = 0;
    var rawTotalBs = 0;

    conMonto.forEach(function(it) {
        if (it.moneda === targetMon) sumaMismaMon += it.monto;
        if (it.moneda === 'VES') rawTotalBs += it.monto;
        else rawTotalUsd += it.monto;
    });

    var convBsGrupo = rawTotalBs > 0
        ? convertirMontoFinanzasAUsd(rawTotalBs, 'VES', tasaModo)
        : { valido: true, usd: 0, bs: 0 };
    var faltaTasa = rawTotalBs > 0 && !convBsGrupo.valido;
    var totalUsd = Math.round((rawTotalUsd + (convBsGrupo.valido ? convBsGrupo.usd : 0)) * 100) / 100;
    var eqBsDesdeUsd = (rawTotalUsd > 0 && tasaInfo.valor > 0) ? (rawTotalUsd * tasaInfo.valor) : 0;
    var totalBs = Math.round((rawTotalBs + eqBsDesdeUsd) * 100) / 100;
    var valorParaModal = 0;

    if (conMonto.length === 0) {
        if (badge) badge.textContent = (targetMon === 'VES') ? 'Total: Bs. 0,00' : 'Total: $0.00';
        return;
    }

    if (todasMisma) {
        valorParaModal = Math.round(sumaMismaMon * 100) / 100;
    } else if (targetMon === 'USD') {
        valorParaModal = totalUsd;
    } else {
        valorParaModal = totalBs;
    }

    if (badge) {
        if (todasVes && targetMon === 'USD') {
            badge.textContent = faltaTasa
                ? ('Suma: ' + formatearTasaBsDisplay(totalBs, 2) + ' (Sin tasa)')
                : ('Suma: ' + formatearTasaBsDisplay(totalBs, 2) + ' ≈ $' + totalUsd.toFixed(2));
        } else if (targetMon === 'VES') {
            badge.textContent = 'Total: ' + formatearTasaBsDisplay(valorParaModal, 2) + (totalUsd > 0 ? (' ≈ $' + totalUsd.toFixed(2)) : '');
        } else {
            badge.textContent = 'Total: $' + valorParaModal.toFixed(2) + (tasaInfo.valor > 0 ? (' · ' + formatearTasaBsDisplay(valorParaModal * tasaInfo.valor, 2)) : '');
        }
    }

    if (aplicarAMonto && inM && valorParaModal > 0 && (!faltaTasa || todasMisma)) {
        inM.value = valorParaModal.toFixed(2);
        sincronizarDesgloseAConceptoModalGasto(false);
        alCambiarMontoGastoModal(inM.value);
    } else if (aplicarAMonto && conMonto.length > 0 && todasVes && !faltaTasa && selMonModal && selMonModal.value === 'USD') {
        if (inM) {
            inM.value = totalUsd.toFixed(2);
            sincronizarDesgloseAConceptoModalGasto(false);
            alCambiarMontoGastoModal(inM.value);
        }
    }
}

function insertarOperadorMiniCalcGasto(op) {
    var exprIn = document.getElementById('calc-gasto-expr-input');
    if (!exprIn) return;
    var cur = exprIn.value || '';
    var start = (typeof exprIn.selectionStart === 'number') ? exprIn.selectionStart : cur.length;
    var end = (typeof exprIn.selectionEnd === 'number') ? exprIn.selectionEnd : cur.length;
    exprIn.value = cur.slice(0, start) + op + cur.slice(end);
    try {
        exprIn.focus();
        exprIn.setSelectionRange(start + op.length, start + op.length);
    } catch (e) {}
    evaluarExprMiniCalcGasto(false);
}

function evaluarExprMiniCalcGasto(aplicarYSaltar) {
    var exprIn = document.getElementById('calc-gasto-expr-input');
    var badge = document.getElementById('calc-gasto-total-live');
    var inM = document.getElementById('modal-gasto-monto');
    var selMon = document.getElementById('modal-gasto-moneda');
    if (!exprIn) return;

    var res = evaluarExpresionAritmeticaSegura(exprIn.value);
    var mon = (selMon && selMon.value === 'VES') ? 'VES' : 'USD';
    if (res === null || res <= 0) {
        if (badge) badge.textContent = exprIn.value.trim() ? 'Expresión incompleta...' : ((mon === 'VES') ? 'Total: Bs. 0,00' : 'Total: $0.00');
        return;
    }

    if (badge) {
        badge.textContent = (mon === 'VES')
            ? ('Total: ' + formatearTasaBsDisplay(res, 2))
            : ('Total: $' + res.toFixed(2));
    }
    if (inM) {
        inM.value = res.toFixed(2);
        alCambiarMontoGastoModal(inM.value);
    }
    if (aplicarYSaltar && exprIn) {
        exprIn.value = res.toFixed(2);
    }
}

function limpiarExprMiniCalcGasto() {
    var exprIn = document.getElementById('calc-gasto-expr-input');
    if (exprIn) {
        exprIn.value = '';
        exprIn.focus();
    }
    evaluarExprMiniCalcGasto(false);
}

function limpiarMiniCalcGasto(ocultarDrawer) {
    var lista = document.getElementById('calc-gasto-items-list');
    var exprIn = document.getElementById('calc-gasto-expr-input');
    var badge = document.getElementById('calc-gasto-total-live');
    var chkAuto = document.getElementById('calc-gasto-auto-concepto');
    if (lista) lista.innerHTML = '';
    if (exprIn) exprIn.value = '';
    if (chkAuto) chkAuto.checked = true;
    if (badge) badge.textContent = 'Total: 0.00';
    if (ocultarDrawer) {
        toggleMiniCalculadoraModalGasto(false);
    } else if (MONARCA_CALC_GASTO_MODO === 'items') {
        agregarItemMiniCalcGasto('', '', '', true);
        agregarItemMiniCalcGasto('', '', '', false);
    }
}

function abrirModalPrestamoGasto() {
    abrirModalGasto('ocasional', null, 'Préstamos');
}

function abrirModalGasto(tipoPorDefecto, fechaOpcional, categoriaInicialOpt) {
    var m = document.getElementById('modal-finanzas-gasto') || document.getElementById('modal-finanza-gasto');
    if (!m) return;

    sanearDatosFinanzasRecurrentesYCategorias(APP_STATE.finanzas || DEFAULT_STATE.finanzas);
    poblarSelectCategoriasGastos();
    if (typeof poblarSelectsTarjetasFinanzas === 'function') poblarSelectsTarjetasFinanzas();
    poblarDatalistPersonasFinanzas();

    var inEdit = document.getElementById('modal-gasto-edit-id');
    var titEl = document.getElementById('modal-gasto-modal-titulo');
    var btnSave = document.getElementById('btn-guardar-modal-gasto');
    var inNom = document.getElementById('modal-gasto-nombre');
    var inCp = document.getElementById('modal-gasto-fuente');
    var inDia = document.getElementById('modal-gasto-dia');
    var inFecha = document.getElementById('modal-gasto-fecha');
    var inM = document.getElementById('modal-gasto-monto');
    var selMon = document.getElementById('modal-gasto-moneda');
    var selTasa = document.getElementById('modal-gasto-tasa-tipo');
    var selCat = document.getElementById('modal-gasto-categoria');
    var selTrjG = document.getElementById('modal-gasto-tarjeta');
    var chkDesc = document.getElementById('modal-gasto-descontar-ahora');
    var inPers = document.getElementById('modal-gasto-prestamo-persona');
    var inTelPers = document.getElementById('modal-gasto-prestamo-telefono');
    var inFechaU = document.getElementById('modal-gasto-prestamo-fecha-unica');
    var listaPartes = document.getElementById('lista-partes-prestamo');

    if (inEdit) inEdit.value = '';
    if (titEl) titEl.textContent = categoriaInicialOpt ? 'REGISTRAR PRÉSTAMO (SALIDA → INGRESO)' : 'AGREGAR NUEVA SALIDA O GASTO';
    if (btnSave) btnSave.textContent = categoriaInicialOpt ? '✓ Guardar Préstamo' : '✓ Guardar Salida';
    if (inNom) inNom.value = '';
    if (inCp) inCp.value = '';
    if (inM) inM.value = '';
    if (selMon) selMon.value = 'USD';
    if (selTasa) selTasa.value = 'bcv';
    if (inDia) inDia.value = '16';
    if (inFecha) inFecha.value = '';
    if (inPers) inPers.value = '';
    if (inTelPers) inTelPers.value = '';
    if (inFechaU) inFechaU.value = '';
    if (listaPartes) listaPartes.innerHTML = '';

    cambiarModoMiniCalcGasto('items');
    limpiarMiniCalcGasto(true);

    var tarjetas = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
    if (selTrjG) {
        selTrjG.value = (tarjetas.length === 1) ? tarjetas[0].id : '';
    }
    if (chkDesc) chkDesc.checked = true;

    if (fechaOpcional && typeof fechaOpcional === 'string' && fechaOpcional.length >= 10) {
        if (inFecha) inFecha.value = fechaOpcional.slice(0, 10);
        var diaP = parseInt(fechaOpcional.slice(8, 10), 10);
        if (inDia && !isNaN(diaP)) inDia.value = diaP;
    }

    if (selCat && categoriaInicialOpt) {
        var catMatch = Array.from(selCat.options).find(function(o) {
            return o.value.toLowerCase() === categoriaInicialOpt.toLowerCase() || esCategoriaPrestamoNombre(o.value);
        });
        if (catMatch) selCat.value = catMatch.value;
    } else if (selCat && selCat.options.length > 0) {
        var nonPresOpt = Array.from(selCat.options).find(function(o) { return !esCategoriaPrestamoNombre(o.value); });
        selCat.value = nonPresOpt ? nonPresOpt.value : selCat.options[0].value;
    }

    seleccionarModalidadPrestamoGasto('unico');
    seleccionarTipoGastoModal(tipoPorDefecto || 'programado');
    alCambiarCategoriaEnModalGasto();
    alCambiarMontoGastoModal(inM ? inM.value : '');
    m.style.display = 'flex';
}

function alCambiarTarjetaEnModalGasto() {
    var selTrj = document.getElementById('modal-gasto-tarjeta');
    var selMon = document.getElementById('modal-gasto-moneda');
    var selTasa = document.getElementById('modal-gasto-tasa-tipo');
    var inM = document.getElementById('modal-gasto-monto');
    if (!selTrj || !selTrj.value || selTrj.value === '__EFECTIVO__') return;
    if (typeof asegurarArrayTarjetasFinanzas !== 'function' || typeof calcularEstadoTarjetaEnVivo !== 'function') return;

    var trj = asegurarArrayTarjetasFinanzas().find(function(x) { return x && x.id === selTrj.value; });
    if (!trj) return;
    var est = calcularEstadoTarjetaEnVivo(trj);
    var sinMonto = !inM || !String(inM.value || '').trim();
    if (sinMonto && selMon) {
        selMon.value = est.monedaBase === 'VES' ? 'VES' : 'USD';
    }
    if (selTasa && est.monedaBase === 'VES' && est.tasaTipo) {
        selTasa.value = (est.tasaTipo === 'paralelo' || est.tasaTipo === 'eur') ? est.tasaTipo : 'bcv';
    }
    if (typeof alCambiarMontoGastoModal === 'function') {
        alCambiarMontoGastoModal(inM ? inM.value : '');
    }
}

function editarGastoFinanzasUI(id) {
    if (!APP_STATE || !APP_STATE.finanzas || !Array.isArray(APP_STATE.finanzas.gastos)) return;
    var g = APP_STATE.finanzas.gastos.find(function(x) { return x && x.id === id; });
    if (!g) return;

    var m = document.getElementById('modal-finanzas-gasto');
    if (!m) return;

    sanearDatosFinanzasRecurrentesYCategorias(APP_STATE.finanzas);
    poblarSelectCategoriasGastos();
    if (typeof poblarSelectsTarjetasFinanzas === 'function') poblarSelectsTarjetasFinanzas();
    poblarDatalistPersonasFinanzas();

    var inEdit = document.getElementById('modal-gasto-edit-id');
    var titEl = document.getElementById('modal-gasto-modal-titulo');
    var btnSave = document.getElementById('btn-guardar-modal-gasto');
    var inNom = document.getElementById('modal-gasto-nombre');
    var inCp = document.getElementById('modal-gasto-fuente');
    var inDia = document.getElementById('modal-gasto-dia');
    var inFecha = document.getElementById('modal-gasto-fecha');
    var inM = document.getElementById('modal-gasto-monto');
    var selMon = document.getElementById('modal-gasto-moneda');
    var selTasa = document.getElementById('modal-gasto-tasa-tipo');
    var selCat = document.getElementById('modal-gasto-categoria');
    var selPilar = document.getElementById('modal-gasto-pilar');
    var selTrjG = document.getElementById('modal-gasto-tarjeta');
    var chkDesc = document.getElementById('modal-gasto-descontar-ahora');
    var inPers = document.getElementById('modal-gasto-prestamo-persona');
    var inTelPers = document.getElementById('modal-gasto-prestamo-telefono');
    var inFechaU = document.getElementById('modal-gasto-prestamo-fecha-unica');
    var listaPartes = document.getElementById('lista-partes-prestamo');

    if (inEdit) inEdit.value = g.id;
    if (titEl) titEl.textContent = g.esPrestamo ? 'EDITAR PRÉSTAMO Y TARJETA' : 'EDITAR SALIDA O GASTO';
    if (btnSave) btnSave.textContent = '✓ Guardar Cambios';
    if (inNom) inNom.value = g.nombre || '';
    if (inCp) inCp.value = g.concepto || '';
    if (selCat && g.categoria) selCat.value = g.categoria;
    if (selPilar) selPilar.value = obtenerPilarGasto(g);
    if (inDia) inDia.value = g.dia || 16;
    if (inFecha) inFecha.value = (g.fecha && String(g.fecha).length >= 10) ? String(g.fecha).slice(0, 10) : '';
    if (selMon) selMon.value = 'USD';
    if (selTasa) selTasa.value = g.tasaTipo || 'bcv';
    if (inM) inM.value = Number(g.monto || 0).toFixed(2);
    var estGasEd = obtenerEstadoPagoGastoEnMes(g, obtenerMesClaveVistaFinanzas());
    if (selTrjG) selTrjG.value = estGasEd.tarjetaId || g.tarjetaId || '';
    if (chkDesc) chkDesc.checked = !!estGasEd.pagado;

    cambiarModoMiniCalcGasto('items');
    if (Array.isArray(g.desgloseItems) && g.desgloseItems.length > 0) {
        poblarDesgloseItemsModalGasto(g.desgloseItems);
        toggleMiniCalculadoraModalGasto(true);
    } else {
        limpiarMiniCalcGasto(true);
    }

    seleccionarTipoGastoModal(g.tipo === 'ocasional' ? 'ocasional' : 'programado');
    var inDirEd = document.getElementById('modal-gasto-prestamo-direccion');
    if (inDirEd) inDirEd.value = g.esPrestamo ? 'otorgado' : 'recibido';
    alCambiarCategoriaEnModalGasto();

    if (g.esPrestamo || esCategoriaPrestamoNombre(g.categoria)) {
        if (inPers) inPers.value = g.personaPrestamo || '';
        if (inTelPers) inTelPers.value = g.telefonoPrestamo || (g.personaPrestamo && typeof buscarTelefonoPersonaEnMonarca === 'function' ? buscarTelefonoPersonaEnMonarca(g.personaPrestamo) : '') || '';
        if (listaPartes) listaPartes.innerHTML = '';
        var modDev = (g.tipoDevolucionPrestamo === 'partes' || (Array.isArray(g.cuotasPrestamo) && g.cuotasPrestamo.length > 1)) ? 'partes' : 'unico';
        seleccionarModalidadPrestamoGasto(modDev);
        if (modDev === 'partes' && Array.isArray(g.cuotasPrestamo)) {
            if (listaPartes) listaPartes.innerHTML = '';
            g.cuotasPrestamo.forEach(function(p) {
                agregarPartePrestamoUI(p.fecha, p.montoUsd, 'USD');
            });
        } else if (inFechaU && Array.isArray(g.cuotasPrestamo) && g.cuotasPrestamo[0]) {
            inFechaU.value = g.cuotasPrestamo[0].fecha || '';
        }
    }

    alCambiarMontoGastoModal(inM ? inM.value : '');
    m.style.display = 'flex';
}

function cerrarModalGasto() {
    var m = document.getElementById('modal-finanzas-gasto') || document.getElementById('modal-finanza-gasto');
    if (m) m.style.display = 'none';
    var box = document.getElementById('contenedor-freno-impulso-modal-gasto');
    if (box) box.style.display = 'none';
}

function confirmarAgregarGasto() {
    var inEdit = document.getElementById('modal-gasto-edit-id');
    var editId = inEdit ? inEdit.value.trim() : '';
    var inC = document.getElementById('modal-gasto-categoria') || document.getElementById('modal-gasto-cat');
    var inNom = document.getElementById('modal-gasto-nombre');
    var inCp = document.getElementById('modal-gasto-fuente') || document.getElementById('modal-gasto-concepto');
    var inD = document.getElementById('modal-gasto-dia');
    var inFecha = document.getElementById('modal-gasto-fecha');
    var inM = document.getElementById('modal-gasto-monto');
    var selMon = document.getElementById('modal-gasto-moneda');
    var selTasa = document.getElementById('modal-gasto-tasa-tipo');
    var inTipo = document.getElementById('modal-gasto-tipo');
    var inPilar = document.getElementById('modal-gasto-pilar');
    var selTrjG = document.getElementById('modal-gasto-tarjeta');
    var chkDesc = document.getElementById('modal-gasto-descontar-ahora');

    var tipo = inTipo ? inTipo.value : 'programado';
    var c = inC ? inC.value : "Otros";
    var inDirSave = document.getElementById('modal-gasto-prestamo-direccion');
    var esPres = esCategoriaPrestamoNombre(c) && inDirSave && inDirSave.value === 'otorgado';
    var nomG = inNom ? inNom.value.trim() : "";
    var cp = inCp ? inCp.value.trim() : "";
    var desgloseItems = leerDesgloseItemsModalGasto().filter(function(it) { return it.monto > 0 || it.nombre; });
    var monIn = selMon ? selMon.value : 'USD';
    var tasaModo = selTasa ? selTasa.value : 'bcv';
    var rawMonto = inM ? (parseFloat(inM.value) || 0) : 0;
    var conv = convertirMontoFinanzasAUsd(rawMonto, monIn, tasaModo);

    if (rawMonto <= 0) {
        alert("Ingresa un monto válido mayor a 0.");
        return;
    }
    if (!conv.valido || conv.usd <= 0) {
        alert("No hay tasa API en caché para convertir Bolívares a $ USD.");
        return;
    }
    var m = conv.usd;
    var pilar = inPilar ? inPilar.value : "gastos";
    var trjGId = selTrjG ? selTrjG.value : '';
    var tarjetasDisponibles = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
    if (tarjetasDisponibles.length > 0 && !trjGId) {
        alert("Selecciona la tarjeta o cuenta de donde sale este dinero.");
        if (selTrjG) selTrjG.focus();
        return;
    }

    var personaPres = '';
    var telPres = '';
    var modDev = 'unico';
    var partesPrestamo = [];
    if (esPres) {
        var inPers = document.getElementById('modal-gasto-prestamo-persona');
        var inTelPers = document.getElementById('modal-gasto-prestamo-telefono');
        personaPres = inPers ? inPers.value.trim() : '';
        telPres = inTelPers ? inTelPers.value.trim() : '';
        if (personaPres && !telPres && typeof buscarTelefonoPersonaEnMonarca === 'function') {
            telPres = buscarTelefonoPersonaEnMonarca(personaPres) || '';
        }
        if (!personaPres) {
            alert("Indica el nombre de la persona a quien le haces el préstamo.");
            if (inPers) inPers.focus();
            return;
        }
        if (!nomG && !cp) {
            nomG = 'Préstamo a ' + personaPres;
        }

        var inMod = document.getElementById('modal-gasto-prestamo-devolucion');
        modDev = (inMod && inMod.value === 'partes') ? 'partes' : 'unico';
        if (modDev === 'partes') {
            partesPrestamo = leerPartesPrestamoDesdeDOM(tasaModo);
            if (partesPrestamo.length === 0) {
                alert("Agrega al menos 1 fecha y monto válido para la devolución por partes.");
                return;
            }
            var sumP = Math.round(partesPrestamo.reduce(function(a, p) { return a + p.montoUsd; }, 0) * 100) / 100;
            if (Math.abs(sumP - m) > 0.05) {
                alert("Las partes a cobrar ($" + sumP.toFixed(2) + ") deben sumar el monto total prestado ($" + m.toFixed(2) + ").");
                return;
            }
        } else {
            var inFU = document.getElementById('modal-gasto-prestamo-fecha-unica');
            var fU = inFU ? String(inFU.value || '').slice(0, 10) : '';
            if (!fU) {
                alert("Selecciona la fecha programada en que " + personaPres + " te pagará el préstamo.");
                if (inFU) inFU.focus();
                return;
            }
            partesPrestamo = [{ fecha: fU, montoUsd: m, monedaOrigen: 'USD', montoOriginal: m }];
        }
    } else if (!nomG && !cp) {
        alert("Completa el nombre o concepto del gasto.");
        if (inNom) inNom.focus();
        return;
    }

    var textoTarjetaMov = nomG || cp || ('Préstamo a ' + personaPres);
    var d = inD ? (Number(inD.value) || 16) : 16;
    var fechaInputVal = (inFecha && inFecha.value) ? String(inFecha.value).slice(0, 10) : "";
    var fecha = (tipo === 'programado') ? fechaInputVal : fechaInputVal;
    var soloUnaVezProg = (tipo === 'programado' && Boolean(fechaInputVal));
    var recurrenteProg = (tipo === 'programado' && !fechaInputVal);
    if (tipo !== 'programado' && !fecha) {
        fecha = (typeof obtenerHoyISOFinanzas === 'function') ? obtenerHoyISOFinanzas() : new Date().toISOString().slice(0, 10);
    }
    if (fecha && fecha.length >= 10) {
        var diaParsedG = parseInt(fecha.slice(8, 10), 10);
        if (!isNaN(diaParsedG)) d = diaParsedG;
    }

    if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
    if (!APP_STATE.finanzas.gastos) APP_STATE.finanzas.gastos = [];
    if (!APP_STATE.finanzas.ingresos) APP_STATE.finanzas.ingresos = [];

    var descontarAhora = chkDesc ? !!chkDesc.checked : true;
    var nowGas = Date.now();
    var targetGasto = null;

    if (editId) {
        targetGasto = APP_STATE.finanzas.gastos.find(function(x) { return x && x.id === editId; });
        if (!targetGasto) return;
        var mesVistaG = obtenerMesClaveVistaFinanzas();
        var eraRecG = esItemRecurrenteMensualReal(targetGasto, true);
        var estPrevG = obtenerEstadoPagoGastoEnMes(targetGasto, mesVistaG);
        if (estPrevG.pagado || (Array.isArray(estPrevG.abonos) && estPrevG.abonos.length > 0)) {
            if (Array.isArray(estPrevG.abonos) && estPrevG.abonos.length > 0) {
                estPrevG.abonos.forEach(function(ab) {
                    if (ab.tarjetaId && ab.deltaNativo && typeof revertirMovimientoEnTarjeta === 'function') {
                        revertirMovimientoEnTarjeta(ab.tarjetaId, false, ab.deltaNativo, ab.deltaUsdRef, ab.id);
                    }
                });
                estPrevG.abonos = [];
            }
            revertirTarjetasMovimientoFinanzas(targetGasto, false, eraRecG ? mesVistaG : null);
        }
        targetGasto.tipo = tipo;
        targetGasto.categoria = c;
        targetGasto.nombre = nomG;
        targetGasto.concepto = cp;
        targetGasto.desgloseItems = desgloseItems;
        targetGasto.dia = d;
        targetGasto.fecha = fecha;
        targetGasto.soloUnaVez = soloUnaVezProg;
        targetGasto.recurrente = recurrenteProg;
        targetGasto.monto = m;
        targetGasto.monedaOrigen = monIn;
        targetGasto.montoOriginalBs = (monIn === 'VES') ? conv.bs : 0;
        targetGasto.tasaTipo = tasaModo;
        targetGasto.tasaUsada = conv.tasaUsada || 0;
        targetGasto.pilar = pilar;
        targetGasto.tarjetaId = trjGId || null;
        targetGasto.esPrestamo = esPres;
        targetGasto.personaPrestamo = personaPres;
        targetGasto.telefonoPrestamo = telPres;
        targetGasto.tipoDevolucionPrestamo = modDev;
        targetGasto.cuotasPrestamo = partesPrestamo;
        var esRecGAhora = esItemRecurrenteMensualReal(targetGasto, true);
        if (esRecGAhora) {
            var regMesEdG = obtenerORegistrarPagoMesGastoFinanzas(targetGasto, mesVistaG);
            regMesEdG.pagado = descontarAhora;
            regMesEdG.montoAbonado = descontarAhora ? m : 0;
            regMesEdG.tarjetaId = trjGId || null;
            if (descontarAhora) {
                regMesEdG.fechaPago = regMesEdG.fechaPago || new Date().toISOString();
                if (trjGId && trjGId !== '__EFECTIVO__') {
                    var movEditRec = aplicarTarjetasMovimientoFinanzas(targetGasto, false, [{ tarjetaId: trjGId, montoUsd: m }], (esPres ? 'Préstamo: ' : 'Gasto: ') + textoTarjetaMov, mesVistaG);
                    if (!movEditRec || movEditRec.length === 0) {
                        regMesEdG.pagado = false;
                        regMesEdG.montoAbonado = 0;
                        regMesEdG.fechaPago = '';
                        alert("Guardado pendiente: no hay tasa API cargada para convertir y descontar de esa tarjeta en Bs.");
                    }
                }
            } else {
                regMesEdG.fechaPago = '';
            }
            _sincronizarEspejoEstadoHoyItemFinanzas(targetGasto, true);
        } else {
            targetGasto.pagado = descontarAhora;
            targetGasto.montoAbonado = descontarAhora ? m : 0;
            if (descontarAhora) {
                targetGasto.fechaPago = targetGasto.fechaPago || new Date().toISOString();
                if (trjGId && trjGId !== '__EFECTIVO__') {
                    var movEdit = aplicarTarjetasMovimientoFinanzas(targetGasto, false, [{ tarjetaId: trjGId, montoUsd: m }], (esPres ? 'Préstamo: ' : 'Gasto: ') + textoTarjetaMov);
                    if (!movEdit || movEdit.length === 0) {
                        targetGasto.pagado = false;
                        targetGasto.montoAbonado = 0;
                        delete targetGasto.fechaPago;
                        alert("Guardado pendiente: no hay tasa API cargada para convertir y descontar de esa tarjeta en Bs.");
                    }
                }
            } else {
                delete targetGasto.fechaPago;
            }
        }
        targetGasto.fechaActualizacion = nowGas;

        if (esPres) {
            // Reemplazar los cobros pendientes anteriores vinculados a este préstamo y conservar los ya cobrados
            var cobradosPrev = APP_STATE.finanzas.ingresos.filter(function(ig) { return ig && ig.prestamoGastoId === targetGasto.id && ig.cobrado; });
            if (cobradosPrev.length === 0) {
                APP_STATE.finanzas.ingresos = APP_STATE.finanzas.ingresos.filter(function(ig) {
                    if (ig && ig.prestamoGastoId === targetGasto.id) {
                        if (typeof registrarTombstone === 'function') registrarTombstone('finanzas_ingresos', ig.id);
                        return false;
                    }
                    return true;
                });
                partesPrestamo.forEach(function(pt, idxP) {
                    APP_STATE.finanzas.ingresos.push({
                        id: 'ING-PREST-' + nowGas + '-' + (idxP + 1),
                        fuente: partesPrestamo.length > 1 ? ('Cobro Préstamo ' + personaPres + ' (Parte ' + (idxP + 1) + '/' + partesPrestamo.length + ')') : ('Cobro Préstamo ' + personaPres),
                        nombrePrestamo: nomG,
                        conceptoDetalle: cp,
                        tipo: 'aleatoria',
                        esCobroPrestamo: true,
                        prestamoGastoId: targetGasto.id,
                        cuotaPrestamoIdx: idxP + 1,
                        personaPrestamo: personaPres,
                        personaCobro: personaPres,
                        telefonoCobro: telPres,
                        dia: parseInt(pt.fecha.slice(8, 10), 10) || 15,
                        fecha: pt.fecha,
                        monto: pt.montoUsd,
                        monedaOrigen: pt.monedaOrigen || 'USD',
                        montoOriginalBs: pt.monedaOrigen === 'VES' ? pt.montoOriginal : 0,
                        tarjetaId: (trjGId && trjGId !== '__EFECTIVO__') ? trjGId : null,
                        cobrado: false,
                        timestamp: nowGas + idxP,
                        fechaActualizacion: nowGas
                    });
                });
            }
        } else {
            // Si antes era un préstamo otorgado y se cambió a "Me prestaron (Yo pago)", eliminar cobros pendientes falsos vinculados
            APP_STATE.finanzas.ingresos = APP_STATE.finanzas.ingresos.filter(function(ig) {
                if (ig && ig.prestamoGastoId === targetGasto.id && !ig.cobrado) {
                    if (typeof registrarTombstone === 'function') registrarTombstone('finanzas_ingresos', ig.id);
                    return false;
                }
                return true;
            });
        }
    } else {
        targetGasto = {
            id: "GAS-" + nowGas,
            tipo: tipo,
            categoria: c,
            nombre: nomG,
            concepto: cp,
            desgloseItems: desgloseItems,
            dia: d,
            fecha: fecha,
            soloUnaVez: soloUnaVezProg,
            recurrente: recurrenteProg,
            monto: m,
            monedaOrigen: monIn,
            montoOriginalBs: (monIn === 'VES') ? conv.bs : 0,
            tasaTipo: tasaModo,
            tasaUsada: conv.tasaUsada || 0,
            pilar: pilar,
            tarjetaId: trjGId || null,
            esPrestamo: esPres,
            personaPrestamo: personaPres,
            telefonoPrestamo: telPres,
            tipoDevolucionPrestamo: modDev,
            cuotasPrestamo: partesPrestamo,
            pagado: descontarAhora,
            montoAbonado: descontarAhora ? m : 0,
            fechaPago: descontarAhora ? new Date().toISOString() : undefined,
            timestamp: nowGas,
            fechaActualizacion: nowGas
        };

        var esRecNewG = esItemRecurrenteMensualReal(targetGasto, true);
        var mesVistaNewG = obtenerMesClaveVistaFinanzas();
        if (esRecNewG) {
            targetGasto.pagosPorMes = {};
            var regNewG = obtenerORegistrarPagoMesGastoFinanzas(targetGasto, mesVistaNewG);
            regNewG.pagado = descontarAhora;
            regNewG.montoAbonado = descontarAhora ? m : 0;
            regNewG.fechaPago = descontarAhora ? (targetGasto.fechaPago || new Date().toISOString()) : '';
            regNewG.tarjetaId = trjGId || null;
            if (descontarAhora && trjGId && trjGId !== '__EFECTIVO__') {
                var movNewRec = aplicarTarjetasMovimientoFinanzas(targetGasto, false, [{ tarjetaId: trjGId, montoUsd: m }], (esPres ? 'Préstamo a ' + personaPres : ('Gasto: ' + textoTarjetaMov)), mesVistaNewG);
                if (!movNewRec || movNewRec.length === 0) {
                    regNewG.pagado = false;
                    regNewG.montoAbonado = 0;
                    regNewG.fechaPago = '';
                    alert("Guardado pendiente: no hay tasa API cargada para convertir y descontar de esa tarjeta en Bs.");
                }
            }
            _sincronizarEspejoEstadoHoyItemFinanzas(targetGasto, true);
        } else if (descontarAhora && trjGId && trjGId !== '__EFECTIVO__') {
            var movNew = aplicarTarjetasMovimientoFinanzas(targetGasto, false, [{ tarjetaId: trjGId, montoUsd: m }], (esPres ? 'Préstamo a ' + personaPres : ('Gasto: ' + textoTarjetaMov)));
            if (!movNew || movNew.length === 0) {
                targetGasto.pagado = false;
                targetGasto.montoAbonado = 0;
                delete targetGasto.fechaPago;
                alert("Guardado pendiente: no hay tasa API cargada para convertir y descontar de esa tarjeta en Bs.");
            }
        }

        APP_STATE.finanzas.gastos.push(targetGasto);

        if (esPres && partesPrestamo.length > 0) {
            partesPrestamo.forEach(function(pt, idxP) {
                APP_STATE.finanzas.ingresos.push({
                    id: 'ING-PREST-' + nowGas + '-' + (idxP + 1),
                    fuente: partesPrestamo.length > 1 ? ('Cobro Préstamo ' + personaPres + ' (Parte ' + (idxP + 1) + '/' + partesPrestamo.length + ')') : ('Cobro Préstamo ' + personaPres),
                    nombrePrestamo: nomG,
                    conceptoDetalle: cp,
                    tipo: 'aleatoria',
                    esCobroPrestamo: true,
                    prestamoGastoId: targetGasto.id,
                    cuotaPrestamoIdx: idxP + 1,
                    personaPrestamo: personaPres,
                    personaCobro: personaPres,
                    telefonoCobro: telPres,
                    dia: parseInt(pt.fecha.slice(8, 10), 10) || 15,
                    fecha: pt.fecha,
                    monto: pt.montoUsd,
                    monedaOrigen: pt.monedaOrigen || 'USD',
                    montoOriginalBs: pt.monedaOrigen === 'VES' ? pt.montoOriginal : 0,
                    tarjetaId: (trjGId && trjGId !== '__EFECTIVO__') ? trjGId : null,
                    cobrado: false,
                    timestamp: nowGas + idxP,
                    fechaActualizacion: nowGas
                });
            });
        }
    }

    if (inNom) inNom.value = "";
    if (inCp) inCp.value = "";
    if (inM) inM.value = "";
    if (selTrjG) selTrjG.value = "";
    limpiarMiniCalcGasto(true);

    MonarcaDB.save(APP_STATE);
    cerrarModalGasto();
    renderizarFinanzas(APP_STATE.finanzas);
}

function pagarGastoUI(id, mesClaveOpt) {
    if (!APP_STATE.finanzas || !APP_STATE.finanzas.gastos) return;
    var mesClave = (mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt)) ? mesClaveOpt.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    var tarjetas = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
    for (var i = 0; i < APP_STATE.finanzas.gastos.length; i++) {
        var g = APP_STATE.finanzas.gastos[i];
        if (g.id === id) {
            var esRecG = esItemRecurrenteMensualReal(g, true);
            var estPagoMes = obtenerEstadoPagoGastoEnMes(g, mesClave);
            var trjPrefG = estPagoMes.tarjetaId || g.tarjetaId || '';
            if (!estPagoMes.pagado && (!trjPrefG || trjPrefG === '') && tarjetas.length > 0) {
                if (typeof abrirModalAbonoPlanificacion === 'function') {
                    var existeEnPlan = (typeof buscarItemPlanificacionPorClave === 'function') ? buscarItemPlanificacionPorClave('gasto', g.id) : null;
                    if (existeEnPlan) {
                        abrirModalAbonoPlanificacion('gasto', g.id, 'completo');
                        return;
                    }
                }
                if (typeof editarGastoFinanzasUI === 'function') {
                    editarGastoFinanzasUI(g.id);
                    var selEdT = document.getElementById('modal-gasto-tarjeta');
                    var chkEdD = document.getElementById('modal-gasto-descontar-ahora');
                    if (chkEdD) chkEdD.checked = true;
                    if (selEdT) selEdT.focus();
                    return;
                }
            }
            var estG = (typeof normalizarAbonosGasto === 'function')
                ? normalizarAbonosGasto(g, mesClave)
                : { restante: Number(g.monto) || 0, abonado: 0 };
            if (!estPagoMes.pagado) {
                var montoRest = estG.restante;
                var regDest = esRecG ? obtenerORegistrarPagoMesGastoFinanzas(g, mesClave) : g;
                var arrAbDest = Array.isArray(regDest.abonos) ? regDest.abonos : [];
                if (arrAbDest.length > 0 && montoRest > 0.009) {
                    var abId = 'PLA-' + Date.now();
                    var movPart = (trjPrefG && trjPrefG !== '__EFECTIVO__' && typeof aplicarMovimientoEnTarjeta === 'function')
                        ? aplicarMovimientoEnTarjeta(trjPrefG, 'retiro', montoRest, 'USD', 'Liquidación gasto: ' + (g.concepto || g.categoria || 'Pago'), abId)
                        : null;
                    arrAbDest.push({
                        id: abId,
                        montoUsd: montoRest,
                        montoBs: movPart ? (movPart.tasaUsada * montoRest) : 0,
                        tasaUsada: movPart ? movPart.tasaUsada : 0,
                        tarjetaId: (trjPrefG && trjPrefG !== '__EFECTIVO__') ? trjPrefG : null,
                        deltaNativo: movPart ? movPart.deltaNativo : 0,
                        deltaUsdRef: movPart ? movPart.deltaUsdRef : 0,
                        nota: 'Liquidación gasto',
                        fecha: new Date().toISOString()
                    });
                    regDest.abonos = arrAbDest;
                    normalizarAbonosGasto(g, mesClave);
                } else {
                    regDest.pagado = true;
                    regDest.montoAbonado = Number(g.monto) || 0;
                    regDest.fechaPago = new Date().toISOString();
                    if (trjPrefG && trjPrefG !== '__EFECTIVO__' && Number(g.monto) > 0 && typeof aplicarMovimientoEnTarjeta === 'function') {
                        aplicarTarjetasMovimientoFinanzas(g, false, [{ tarjetaId: trjPrefG, montoUsd: Number(g.monto) }], 'Gasto: ' + (g.concepto || g.categoria || 'Pago'), esRecG ? mesClave : null);
                    }
                    if (esRecG) _sincronizarEspejoEstadoHoyItemFinanzas(g, true);
                }
                g.fechaActualizacion = Date.now();
            }
            break;
        }
    }
    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
}

function deshacerPagoGastoUI(id, mesClaveOpt) {
    if (!APP_STATE.finanzas || !APP_STATE.finanzas.gastos) return;
    var mesClave = (mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt)) ? mesClaveOpt.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    for (var i = 0; i < APP_STATE.finanzas.gastos.length; i++) {
        var g = APP_STATE.finanzas.gastos[i];
        if (g.id === id) {
            var esRecG = esItemRecurrenteMensualReal(g, true);
            var regDest = esRecG ? obtenerORegistrarPagoMesGastoFinanzas(g, mesClave) : g;
            if (Array.isArray(regDest.abonos) && regDest.abonos.length > 0) {
                regDest.abonos.forEach(function(ab) {
                    if (ab.tarjetaId && ab.deltaNativo && typeof revertirMovimientoEnTarjeta === 'function') {
                        revertirMovimientoEnTarjeta(ab.tarjetaId, false, ab.deltaNativo, ab.deltaUsdRef, ab.id);
                    }
                });
                regDest.abonos = [];
            }
            revertirTarjetasMovimientoFinanzas(g, false, esRecG ? mesClave : null);
            regDest.pagado = false;
            regDest.montoAbonado = 0;
            if (esRecG) {
                regDest.fechaPago = '';
                _sincronizarEspejoEstadoHoyItemFinanzas(g, true);
            } else {
                delete regDest.fechaPago;
            }
            g.fechaActualizacion = Date.now();
            break;
        }
    }
    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
}

function calcularSiguienteFechaQuinceUltimo(fechaActual) {
    var y = fechaActual.getFullYear();
    var m = fechaActual.getMonth();
    var d = fechaActual.getDate();
    var ultimoDiaMes = new Date(y, m + 1, 0).getDate();

    if (d < 15) {
        return new Date(y, m, 15, 12, 0, 0);
    } else if (d < ultimoDiaMes) {
        return new Date(y, m, ultimoDiaMes, 12, 0, 0);
    } else {
        return new Date(y, m + 1, 15, 12, 0, 0);
    }
}

function generarArrayFechasCuotas(fechaInicioStr, numCuotas, tipoFrecuencia, diasFrec) {
    var fechas = [];
    var currDate = fechaInicioStr ? new Date(fechaInicioStr + 'T12:00:00') : new Date();
    if (isNaN(currDate.getTime())) currDate = new Date();

    for (var i = 0; i < numCuotas; i++) {
        if (i === 0) {
            fechas.push(currDate.toISOString().slice(0, 10));
        } else {
            if (tipoFrecuencia === 'quince_ultimo') {
                currDate = calcularSiguienteFechaQuinceUltimo(currDate);
            } else {
                var df = parseInt(diasFrec, 10) || 15;
                currDate = new Date(currDate.getTime() + df * 24 * 60 * 60 * 1000);
            }
            fechas.push(currDate.toISOString().slice(0, 10));
        }
    }
    return fechas;
}

function seleccionarModalidadDeudaModal(modalidad) {
    var esLibre = (modalidad === 'libre');
    var inMod = document.getElementById('modal-deuda-modalidad');
    var btnC = document.getElementById('btn-deuda-mod-cuotas');
    var btnL = document.getElementById('btn-deuda-mod-libre');
    var grpCuotasWrap = document.getElementById('grupo-deuda-cuotas-wrap');
    var grpCrono = document.getElementById('grupo-deuda-cronograma-campos');
    var btnSave = document.getElementById('btn-confirmar-guardar-deuda');

    if (inMod) inMod.value = esLibre ? 'libre' : 'cuotas_fijas';
    if (btnC) btnC.classList.toggle('is-active', !esLibre);
    if (btnL) btnL.classList.toggle('is-active', esLibre);
    if (grpCuotasWrap) grpCuotasWrap.style.display = esLibre ? 'none' : 'block';
    if (grpCrono) grpCrono.style.display = esLibre ? 'none' : 'grid';
    if (btnSave) btnSave.textContent = esLibre ? '✓ Guardar Deuda Flexible' : '✓ Guardar & Crear Cronograma';

    alCambiarValoresModalDeuda();
}

function alCambiarFrecuenciaModalDeuda() {
    var sel = document.getElementById('modal-deuda-frecuencia');
    var grupoCustom = document.getElementById('grupo-deuda-dias-custom');
    var inFecha = document.getElementById('modal-deuda-fecha-inicio');
    if (!sel) return;
    if (sel.value === 'custom') {
        if (grupoCustom) grupoCustom.style.display = 'block';
        var inCustom = document.getElementById('modal-deuda-dias-custom');
        if (inCustom && !inCustom.value) inCustom.value = '15';
    } else {
        if (grupoCustom) grupoCustom.style.display = 'none';
    }

    if (sel.value === 'quince_ultimo' && inFecha) {
        var hoy = new Date();
        var y = hoy.getFullYear();
        var m = hoy.getMonth();
        var d = hoy.getDate();
        var ultDia = new Date(y, m + 1, 0).getDate();
        var sugerida = (d <= 15) ? new Date(y, m, 15, 12, 0, 0) : new Date(y, m, ultDia, 12, 0, 0);
        inFecha.value = sugerida.toISOString().slice(0, 10);
    }

    alCambiarValoresModalDeuda();
}

function alCambiarValoresModalDeuda() {
    var inMod = document.getElementById('modal-deuda-modalidad');
    var esLibre = !!(inMod && inMod.value === 'libre');
    var inTotal = document.getElementById('modal-deuda-precio-total');
    var inIni = document.getElementById('modal-deuda-inicial');
    var inRest = document.getElementById('modal-deuda-restante');
    var inCuotas = document.getElementById('modal-deuda-cuotas');
    var inFrec = document.getElementById('modal-deuda-frecuencia');
    var inCustom = document.getElementById('modal-deuda-dias-custom');
    var inFecha = document.getElementById('modal-deuda-fecha-inicio');
    var selMon = document.getElementById('modal-deuda-moneda');
    var selTasa = document.getElementById('modal-deuda-tasa-tipo');
    var convPrev = document.getElementById('modal-deuda-conv-preview');
    var labelValor = document.getElementById('label-valor-cada-cuota');
    var textDetalle = document.getElementById('texto-detalle-cronograma-deuda');

    var monIn = selMon ? selMon.value : 'USD';
    var tasaModo = selTasa ? selTasa.value : 'bcv';
    if (selTasa) selTasa.style.display = (monIn === 'VES') ? 'block' : 'none';

    var rawTotal = inTotal ? (parseFloat(inTotal.value) || 0) : 0;
    var rawIni = inIni ? (parseFloat(inIni.value) || 0) : 0;
    var convTot = convertirMontoFinanzasAUsd(rawTotal, monIn, tasaModo);
    var convIni = convertirMontoFinanzasAUsd(rawIni, monIn, tasaModo);

    var total = convTot.valido ? convTot.usd : 0;
    var inicial = convIni.valido ? convIni.usd : 0;
    if (inicial > total && total > 0) inicial = total;
    var restante = Math.max(0, Math.round((total - inicial) * 100) / 100);

    if (convPrev) {
        if (monIn === 'VES' && rawTotal > 0) {
            convPrev.style.display = 'block';
            convPrev.innerHTML = convTot.valido
                ? ('Total: <strong style="color:#fbbf24;">$' + total.toFixed(2) + ' USD</strong> · Inicial: <strong style="color:#34d399;">$' + inicial.toFixed(2) + '</strong> (Tasa ' + escaparHTML(convTot.tasaLabel) + ': ' + Number(convTot.tasaUsada).toFixed(2) + ')')
                : '⚠️ Sin tasa API cargada en caché para convertir Bs. a $.';
        } else {
            convPrev.style.display = 'none';
        }
    }

    if (inRest) inRest.value = '$' + restante.toFixed(2);

    if (esLibre) {
        if (labelValor) labelValor.textContent = 'A tu ritmo · Sin cuotas fijas';
        if (textDetalle) {
            textDetalle.innerHTML = total <= 0
                ? 'Ingresa el monto total de la deuda. Podrás abonar cuando quieras sin alertas de vencimiento.'
                : 'Restante flexible: <strong style="color:#67e8f9;">$' + restante.toFixed(2) + '</strong>. Abona en $ o Bs. poco a poco desde el botón <strong>💵 Abonar</strong> (sin fechas fijas ni cobros obligatorios 15 y último).';
        }
        return;
    }

    var numCuotas = inCuotas ? (parseInt(inCuotas.value, 10) || 1) : 1;
    if (numCuotas < 1) numCuotas = 1;

    var montoPorCuota = numCuotas > 0 ? (restante / numCuotas) : 0;
    if (labelValor) labelValor.textContent = '$' + montoPorCuota.toFixed(2) + ' / cuota';

    var tipoFrec = inFrec ? inFrec.value : 'quince_ultimo';
    var diasFrec = 15;
    var textoFrecuencia = '15 y Último de cada mes';

    if (tipoFrec === 'quince_ultimo') {
        diasFrec = 15;
        textoFrecuencia = '🗓️ 15 y Último de cada mes (15 y 30/31)';
    } else if (tipoFrec === 'custom') {
        diasFrec = inCustom ? (parseInt(inCustom.value, 10) || 15) : 15;
        textoFrecuencia = 'cada ' + diasFrec + ' días';
    } else {
        diasFrec = parseInt(tipoFrec, 10) || 15;
        textoFrecuencia = 'cada ' + diasFrec + ' días';
    }

    var fechaIniStr = inFecha ? inFecha.value : '';
    if (!fechaIniStr) {
        if (tipoFrec === 'quince_ultimo') {
            var hoy = new Date();
            var y = hoy.getFullYear();
            var m = hoy.getMonth();
            var d = hoy.getDate();
            var ultDia = new Date(y, m + 1, 0).getDate();
            var sugerida = (d <= 15) ? new Date(y, m, 15, 12, 0, 0) : new Date(y, m, ultDia, 12, 0, 0);
            fechaIniStr = sugerida.toISOString().slice(0, 10);
        } else {
            var dNext = new Date();
            dNext.setDate(dNext.getDate() + diasFrec);
            fechaIniStr = dNext.toISOString().slice(0, 10);
        }
        if (inFecha) inFecha.value = fechaIniStr;
    }

    if (textDetalle) {
        if (total <= 0) {
            textDetalle.textContent = 'Ingresa el precio total y las cuotas para calcular el cronograma.';
        } else {
            textDetalle.innerHTML = 'Plan: <strong>' + numCuotas + ' cuotas de $' + montoPorCuota.toFixed(2) + '</strong> ' +
                '(' + textoFrecuencia + '). Primera cuota: <strong>' + formatearFechaCorta(fechaIniStr) + '</strong>. ' +
                (inicial > 0 ? '<span style="color:#10b981;">(Inicial pagada: $' + inicial.toFixed(2) + ')</span>' : '');
        }
    }
}

function abrirModalDeuda() {
    var m = document.getElementById('modal-finanzas-deuda') || document.getElementById('modal-finanza-deuda');
    if (m) {
        m.style.display = 'flex';
        var inN = document.getElementById('modal-deuda-nombre');
        var inTotal = document.getElementById('modal-deuda-precio-total');
        var inIni = document.getElementById('modal-deuda-inicial');
        var inCuotas = document.getElementById('modal-deuda-cuotas');
        var inFrec = document.getElementById('modal-deuda-frecuencia');
        var inCustom = document.getElementById('modal-deuda-dias-custom');
        var grupoCustom = document.getElementById('grupo-deuda-dias-custom');
        var inFecha = document.getElementById('modal-deuda-fecha-inicio');
        var selMon = document.getElementById('modal-deuda-moneda');
        var selTasa = document.getElementById('modal-deuda-tasa-tipo');

        if (inN) inN.value = '';
        if (inTotal) inTotal.value = '';
        if (inIni) inIni.value = '0.00';
        if (inCuotas) inCuotas.value = '6';
        if (inFrec) inFrec.value = 'quince_ultimo';
        if (grupoCustom) grupoCustom.style.display = 'none';
        if (inCustom) inCustom.value = '';
        if (selMon) selMon.value = 'USD';
        if (selTasa) selTasa.value = 'bcv';

        var hoy = new Date();
        var y = hoy.getFullYear();
        var mMes = hoy.getMonth();
        var d = hoy.getDate();
        var ultDia = new Date(y, mMes + 1, 0).getDate();
        var sugerida = (d <= 15) ? new Date(y, mMes, 15, 12, 0, 0) : new Date(y, mMes, ultDia, 12, 0, 0);
        if (inFecha) inFecha.value = sugerida.toISOString().slice(0, 10);

        seleccionarModalidadDeudaModal('cuotas_fijas');
        setTimeout(function() { if (inN) inN.focus(); }, 120);
    }
}

function cerrarModalDeuda() {
    var m = document.getElementById('modal-finanzas-deuda') || document.getElementById('modal-finanza-deuda');
    if (m) m.style.display = 'none';
}

function confirmarAgregarDeuda() {
    var inMod = document.getElementById('modal-deuda-modalidad');
    var esLibre = !!(inMod && inMod.value === 'libre');
    var inN = document.getElementById('modal-deuda-nombre');
    var inCat = document.getElementById('modal-deuda-categoria');
    var inTotal = document.getElementById('modal-deuda-precio-total');
    var inIni = document.getElementById('modal-deuda-inicial');
    var inCuotas = document.getElementById('modal-deuda-cuotas');
    var inFrec = document.getElementById('modal-deuda-frecuencia');
    var inCustom = document.getElementById('modal-deuda-dias-custom');
    var inFecha = document.getElementById('modal-deuda-fecha-inicio');
    var selMon = document.getElementById('modal-deuda-moneda');
    var selTasa = document.getElementById('modal-deuda-tasa-tipo');

    var nombre = inN ? inN.value.trim() : '';
    var categoria = inCat ? inCat.value : '📦 Otros Compromisos';
    var monIn = selMon ? selMon.value : 'USD';
    var tasaModo = selTasa ? selTasa.value : 'bcv';
    var rawTotal = inTotal ? (parseFloat(inTotal.value) || 0) : 0;
    var rawIni = inIni ? (parseFloat(inIni.value) || 0) : 0;

    if (!nombre) {
        alert('Por favor escribe el nombre de la deuda o crédito.');
        if (inN) inN.focus();
        return;
    }
    if (rawTotal <= 0) {
        alert('Ingresa un monto total válido mayor a 0.');
        if (inTotal) inTotal.focus();
        return;
    }

    var convTot = convertirMontoFinanzasAUsd(rawTotal, monIn, tasaModo);
    var convIni = convertirMontoFinanzasAUsd(rawIni, monIn, tasaModo);
    if (!convTot.valido || convTot.usd <= 0) {
        alert('No hay tasa API en caché para convertir Bolívares a $ USD.');
        return;
    }

    var total = convTot.usd;
    var inicial = Math.min(total, convIni.valido ? convIni.usd : 0);
    var restante = Math.max(0, Math.round((total - inicial) * 100) / 100);

    if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
    if (!APP_STATE.finanzas.deudas) APP_STATE.finanzas.deudas = [];

    var nowDeu = Date.now();
    var nuevaDeuda;

    if (esLibre) {
        nuevaDeuda = {
            id: 'DEU-' + nowDeu,
            nombre: nombre,
            categoria: categoria,
            iconoCategoria: categoria.slice(0, 2),
            esFlexible: true,
            tipoFrecuencia: 'libre',
            diasFrecuencia: 0,
            precioTotal: total,
            pagoInicial: inicial,
            montoRestante: restante,
            cuotasTotal: 0,
            cuotasPagadas: 0,
            montoCuota: 0,
            fechaInicio: '',
            cuotas: [],
            abonosLibres: [],
            monedaOrigen: monIn,
            montoOriginalBs: monIn === 'VES' ? convTot.bs : 0,
            montoTotal: restante,
            dia: 0,
            pagada: restante <= 0,
            timestamp: nowDeu,
            fechaActualizacion: nowDeu
        };
    } else {
        var numCuotas = inCuotas ? (parseInt(inCuotas.value, 10) || 1) : 1;
        if (numCuotas < 1) {
            alert('El número de cuotas debe ser al menos 1.');
            if (inCuotas) inCuotas.focus();
            return;
        }
        var tipoFrec = inFrec ? inFrec.value : 'quince_ultimo';
        var diasFrec = 15;
        if (tipoFrec === 'custom') {
            diasFrec = inCustom ? (parseInt(inCustom.value, 10) || 15) : 15;
        } else if (tipoFrec === 'quince_ultimo') {
            diasFrec = 15;
        } else {
            diasFrec = parseInt(tipoFrec, 10) || 15;
        }
        var fechaInicio = inFecha ? inFecha.value : new Date().toISOString().slice(0, 10);
        var montoPorCuota = Math.round((restante / numCuotas) * 100) / 100;
        var fechasCuotas = generarArrayFechasCuotas(fechaInicio, numCuotas, tipoFrec, diasFrec);
        var cuotas = [];
        for (var i = 1; i <= numCuotas; i++) {
            cuotas.push({
                num: i,
                fecha: fechasCuotas[i - 1] || fechaInicio,
                monto: montoPorCuota,
                pagada: false,
                fechaPago: null
            });
        }
        var baseDate = new Date(fechaInicio + 'T12:00:00');
        nuevaDeuda = {
            id: 'DEU-' + nowDeu,
            nombre: nombre,
            categoria: categoria,
            iconoCategoria: categoria.slice(0, 2),
            esFlexible: false,
            precioTotal: total,
            pagoInicial: inicial,
            montoRestante: restante,
            cuotasTotal: numCuotas,
            cuotasPagadas: 0,
            montoCuota: montoPorCuota,
            tipoFrecuencia: tipoFrec,
            diasFrecuencia: diasFrec,
            fechaInicio: fechaInicio,
            cuotas: cuotas,
            abonosLibres: [],
            monedaOrigen: monIn,
            montoOriginalBs: monIn === 'VES' ? convTot.bs : 0,
            montoTotal: restante,
            dia: isNaN(baseDate.getDate()) ? 15 : baseDate.getDate(),
            pagada: restante <= 0,
            timestamp: nowDeu,
            fechaActualizacion: nowDeu
        };
    }

    APP_STATE.finanzas.deudas.unshift(nuevaDeuda);
    MonarcaDB.save(APP_STATE);
    cerrarModalDeuda();
    renderizarFinanzas(APP_STATE.finanzas);
}

function abrirModalMeta() {
    var m = document.getElementById('modal-finanzas-meta') || document.getElementById('modal-finanza-meta');
    if (m) {
        m.style.display = 'flex';
        actualizarCalculoCuotaMeta();
    }
}

function cerrarModalMeta() {
    var m = document.getElementById('modal-finanzas-meta') || document.getElementById('modal-finanza-meta');
    if (m) m.style.display = 'none';
}

function actualizarCalculoCuotaMeta() {
    var inT = document.getElementById('modal-meta-total');
    var inA = document.getElementById('modal-meta-ahorrado');
    var inM = document.getElementById('modal-meta-meses');

    var t = inT ? (Number(inT.value) || 0) : 0;
    var a = inA ? (Number(inA.value) || 0) : 0;
    var m = inM ? (Number(inM.value) || 1) : 1;

    var falt = Math.max(0, t - a);
    var cuotas = m * 2;
    var cuotaVal = cuotas > 0 ? (falt / cuotas) : 0;

    var elF = document.getElementById('preview-meta-faltante');
    var elC = document.getElementById('preview-meta-cuotas');
    var elV = document.getElementById('preview-meta-cuotavalor');
    if (elF) elF.innerText = '$' + falt.toFixed(2);
    if (elC) elC.innerText = cuotas + ' cuotas (quince y último)';
    if (elV) elV.innerText = '$' + cuotaVal.toFixed(2);
}

function confirmarAgregarMeta() {
    var inN = document.getElementById('modal-meta-nombre');
    var inT = document.getElementById('modal-meta-total');
    var inA = document.getElementById('modal-meta-ahorrado');
    var inM = document.getElementById('modal-meta-meses');

    var n = inN ? inN.value.trim() : "";
    var t = inT ? (Number(inT.value) || 0) : 0;
    var a = inA ? (Number(inA.value) || 0) : 0;
    var m = inM ? (Number(inM.value) || 1) : 1;

    if (!n || t <= 0) {
        alert("Completa el nombre y una meta total válida.");
        return;
    }

    var falt = Math.max(0, t - a);
    var cuotas = m * 2;
    var cuotaVal = cuotas > 0 ? (falt / cuotas) : 0;

    if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
    if (!APP_STATE.finanzas.metas) APP_STATE.finanzas.metas = [];

    var nowMet = Date.now();
    APP_STATE.finanzas.metas.push({
        id: "MET-" + nowMet,
        nombre: n,
        metaTotal: t,
        ahorrado: a,
        faltante: falt,
        meses: m,
        cuotaQuincenal: Math.round(cuotaVal * 100) / 100,
        timestamp: nowMet,
        fechaActualizacion: nowMet
    });

    if (inN) inN.value = "";
    if (inT) inT.value = "";
    if (inA) inA.value = "0";

    MonarcaDB.save(APP_STATE);
    cerrarModalMeta();
    renderizarFinanzas(APP_STATE.finanzas);
}

function abonarCuotaMetaUI(id) {
    if (!APP_STATE.finanzas || !APP_STATE.finanzas.metas) return;
    var meta = null;
    for (var i = 0; i < APP_STATE.finanzas.metas.length; i++) {
        if (APP_STATE.finanzas.metas[i].id === id) {
            meta = APP_STATE.finanzas.metas[i];
            break;
        }
    }
    if (!meta) return;

    var cuota = Number(meta.cuotaQuincenal) || 0;
    if (cuota <= 0) return;

    meta.ahorrado = Math.min(meta.metaTotal, (Number(meta.ahorrado) || 0) + cuota);
    meta.faltante = Math.max(0, meta.metaTotal - meta.ahorrado);
    meta.fechaActualizacion = Date.now();

    if (!APP_STATE.finanzas.aportesMetas) APP_STATE.finanzas.aportesMetas = [];
    var hoy = new Date();
    APP_STATE.finanzas.aportesMetas.push({
        id: "APO-" + Date.now(),
        metaId: meta.id,
        metaNombre: meta.nombre,
        monto: cuota,
        dia: hoy.getDate(),
        fecha: hoy.toISOString().split('T')[0]
    });

    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
}

function actualizarPreviewCobroTarjeta() {
    var prev = document.getElementById('modal-cobro-tarjeta-preview');
    var selTarj = document.getElementById('modal-cobro-ingreso-tarjeta');
    var inReal = document.getElementById('modal-cobro-ingreso-real');
    if (esModoSplitTarjetasActivo('cobro')) {
        actualizarResumenSplitTarjetasUI('cobro');
    }
    if (!prev) return;

    if (esModoSplitTarjetasActivo('cobro')) {
        var filas = leerFilasSplitTarjetasModal('cobro');
        if (filas.length === 0) {
            prev.style.display = 'none';
            return;
        }
        var tarjetas = asegurarArrayTarjetasFinanzas();
        var partesHtml = filas.map(function(r) {
            var tObj = tarjetas.find(function(x) { return x.id === r.tarjetaId; });
            if (!tObj) return '';
            var est = calcularEstadoTarjetaEnVivo(tObj);
            if (est.monedaBase === 'USD') {
                return '• <strong style="color:#fbbf24;">+' + formatearUsdTarjeta(r.montoUsd) + ' USDT</strong> a ' + escaparHTML(construirTituloTarjeta(tObj));
            }
            if (est.tasaActual > 0) {
                return '• <strong style="color:#7dd3fc;">+' + formatearTasaBsDisplay(r.montoUsd * est.tasaActual, 2) + '</strong> (' + formatearUsdTarjeta(r.montoUsd) + ') a ' + escaparHTML(construirTituloTarjeta(tObj));
            }
            return '• +$' + r.montoUsd.toFixed(2) + ' a ' + escaparHTML(construirTituloTarjeta(tObj));
        }).filter(Boolean);
        if (partesHtml.length === 0) {
            prev.style.display = 'none';
            return;
        }
        prev.style.display = 'block';
        prev.innerHTML = partesHtml.join('<br>');
        return;
    }

    if (!selTarj) return;
    var trjId = selTarj.value;
    if (!trjId) {
        prev.style.display = 'none';
        return;
    }

    var t = asegurarArrayTarjetasFinanzas().find(function(x) { return x.id === trjId; });
    if (!t) {
        prev.style.display = 'none';
        return;
    }
    var est = calcularEstadoTarjetaEnVivo(t);
    var montoUsd = Math.max(0, parseFloat(inReal ? inReal.value : '0') || 0);

    prev.style.display = 'block';
    if (est.monedaBase === 'USD') {
        prev.innerHTML = 'Entrarán <strong style="color:#fbbf24;">+' + formatearUsdTarjeta(montoUsd) + ' USDT</strong> directo a ' + escaparHTML(construirTituloTarjeta(t)) + '.';
    } else if (est.tasaActual > 0) {
        var bsAdd = montoUsd * est.tasaActual;
        prev.innerHTML = 'Entrarán <strong style="color:#7dd3fc;">+' + formatearTasaBsDisplay(bsAdd, 2) + '</strong> a tasa ' + escaparHTML(est.tasaLabel) + ' (<strong>' + Number(est.tasaActual).toFixed(2) + '</strong>) en ' + escaparHTML(construirTituloTarjeta(t)) + '.';
    } else {
        prev.innerHTML = '⚠️ No hay tasa API cargada para convertir $ a Bs. Actualiza las tasas primero.';
    }
}

function cobrarIngresoUI(id, mesClaveOpt) {
    if (!APP_STATE.finanzas || !APP_STATE.finanzas.ingresos) return;
    var item = APP_STATE.finanzas.ingresos.find(function(x) { return x.id === id; });
    if (!item) return;

    var mesClave = (mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt)) ? mesClaveOpt.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    var esRecIng = esItemRecurrenteMensualReal(item, false);
    var estMesC = obtenerEstadoCobroIngresoEnMes(item, mesClave);

    var modal = document.getElementById('modal-confirmar-cobro-ingreso');
    if (modal) {
        if (typeof poblarSelectsTarjetasFinanzas === 'function') poblarSelectsTarjetasFinanzas();
        if (modal.dataset) modal.dataset.mesClaveCobro = mesClave;

        var inId = document.getElementById('modal-cobro-ingreso-id');
        var elTitulo = document.getElementById('modal-cobro-ingreso-titulo');
        var elProy = document.getElementById('modal-cobro-ingreso-proyectado');
        var inReal = document.getElementById('modal-cobro-ingreso-real');
        var selTarj = document.getElementById('modal-cobro-ingreso-tarjeta');

        var tit = item.fuente || item.concepto || item.nombre || 'Entrada Fija';
        var mProy = Number(item.monto) || 0;
        var mDefecto = (estMesC.cobrado && estMesC.montoCobrado !== undefined && estMesC.montoCobrado !== null && estMesC.montoCobrado !== "")
            ? Number(estMesC.montoCobrado)
            : mProy;

        if (inId) inId.value = id;
        if (elTitulo) elTitulo.innerText = tit;
        if (elProy) elProy.innerText = '$' + mProy.toFixed(2);
        if (inReal) inReal.value = mDefecto.toFixed(2);

        var tarjetas = asegurarArrayTarjetasFinanzas();
        var distPre = Array.isArray(estMesC.tarjetasMovs) && estMesC.tarjetasMovs.length > 0
            ? estMesC.tarjetasMovs.map(function(r) { return { tarjetaId: r.tarjetaId, montoUsd: r.montoUsd || r.deltaUsdRef || 0 }; })
            : (Array.isArray(item.tarjetasDistribucion) && item.tarjetasDistribucion.length > 0 ? item.tarjetasDistribucion : null);

        if (distPre && distPre.length > 1) {
            establecerModoSplitTarjetasModal('cobro', true, distPre);
        } else {
            establecerModoSplitTarjetasModal('cobro', false);
            var idPre = (distPre && distPre.length === 1) ? distPre[0].tarjetaId : (estMesC.tarjetaId || item.tarjetaId || '');
            if (selTarj) {
                var existeTarj = idPre && tarjetas.some(function(x) { return x.id === idPre; });
                selTarj.value = existeTarj ? idPre : '';
            }
        }
        actualizarPreviewCobroTarjeta();

        modal.style.display = 'flex';
        setTimeout(function() {
            if (inReal) {
                inReal.focus();
                inReal.select();
            }
        }, 80);
        return;
    }

    if (esRecIng) {
        var regFallback = obtenerORegistrarCobroMesIngresoFinanzas(item, mesClave);
        regFallback.cobrado = true;
        regFallback.montoCobrado = Number(item.monto) || 0;
        regFallback.fechaCobro = new Date().toISOString();
        _sincronizarEspejoEstadoHoyItemFinanzas(item, false);
    } else {
        item.cobrado = true;
        item.fechaCobro = new Date().toISOString();
    }
    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
}

var _reversionCobroCallback = null;

function solicitarReversionCobro(mensaje, onConfirmar) {
    _reversionCobroCallback = onConfirmar;
    var m = document.getElementById('modal-confirmar-reversion-cobro');
    if (m) {
        var elTxt = document.getElementById('modal-reversion-cobro-texto');
        if (elTxt && mensaje) elTxt.innerText = mensaje;
        m.style.display = 'flex';
        return;
    }
    if (confirm(mensaje || "¿Estás seguro de que deseas revertir este cobro y devolverlo a estado pendiente?")) {
        if (typeof onConfirmar === 'function') onConfirmar();
    }
}

function cerrarModalReversionCobro() {
    var m = document.getElementById('modal-confirmar-reversion-cobro');
    if (m) m.style.display = 'none';
    _reversionCobroCallback = null;
}

function ejecutarReversionCobroConfirmada() {
    var cb = _reversionCobroCallback;
    cerrarModalReversionCobro();
    if (typeof cb === 'function') {
        cb();
    }
}

function cerrarModalConfirmarCobro() {
    var modal = document.getElementById('modal-confirmar-cobro-ingreso');
    if (modal) modal.style.display = 'none';
}

function ejecutarCobroIngresoReal() {
    var inId = document.getElementById('modal-cobro-ingreso-id');
    var inReal = document.getElementById('modal-cobro-ingreso-real');
    var selTarj = document.getElementById('modal-cobro-ingreso-tarjeta');
    var modalCobroEl = document.getElementById('modal-confirmar-cobro-ingreso');
    if (!inId || !inReal) return;

    var mesClaveCobro = (modalCobroEl && modalCobroEl.dataset && modalCobroEl.dataset.mesClaveCobro && /^\d{4}-\d{2}/.test(modalCobroEl.dataset.mesClaveCobro))
        ? modalCobroEl.dataset.mesClaveCobro.slice(0, 7)
        : obtenerMesClaveVistaFinanzas();

    var id = inId.value;
    var montoVal = parseFloat(inReal.value);
    if (isNaN(montoVal) || montoVal < 0) {
        alert("Por favor ingresa un monto válido mayor o igual a 0.");
        return;
    }
    montoVal = Math.round(montoVal * 100) / 100;

    var distCobro = [];
    var esSplit = esModoSplitTarjetasActivo('cobro');
    if (esSplit) {
        distCobro = leerFilasSplitTarjetasModal('cobro');
        if (distCobro.length === 0) {
            alert("Agrega al menos 1 tarjeta con monto en la división o vuelve a 1 sola tarjeta.");
            return;
        }
        var sumSplitC = Math.round(distCobro.reduce(function(acc, r) { return acc + r.montoUsd; }, 0) * 100) / 100;
        if (Math.abs(sumSplitC - montoVal) > 0.05) {
            alert("La suma asignada a las tarjetas ($" + sumSplitC.toFixed(2) + ") debe coincidir con lo cobrado ($" + montoVal.toFixed(2) + ").");
            return;
        }
    } else {
        var trjId = selTarj ? selTarj.value : '';
        if (trjId && montoVal > 0) {
            distCobro = [{ tarjetaId: trjId, montoUsd: montoVal }];
        }
    }

    // Caso especial: Pago de Sueldo / Bono de Boom Solutions
    if (id.indexOf('BOOM:') === 0) {
        var partes = id.split(':');
        var tipoPago = partes[1];
        var idFinanza = partes[2];

        if (typeof asegurarEstructuraBoom === 'function') asegurarEstructuraBoom();
        var mesKey = (typeof MES_BOOM_ACTUAL !== 'undefined' && MES_BOOM_ACTUAL) ? MES_BOOM_ACTUAL : mesClaveCobro;

        if (APP_STATE.subappBoom && APP_STATE.subappBoom.planificaciones && APP_STATE.subappBoom.planificaciones[mesKey] && APP_STATE.subappBoom.planificaciones[mesKey].pagosCobrados && APP_STATE.subappBoom.planificaciones[mesKey].pagosCobrados[tipoPago]) {
            alert("Este pago fijo de Boom Solutions ya fue confirmado y acreditado en tus cuentas.");
            cerrarModalConfirmarCobro();
            return;
        }

        if (!confirm("¿Estás seguro que este pago ya se encuentra en tus cuentas?\n\nAl confirmar, se sumará $" + montoVal.toFixed(2) + " a tu tarjeta seleccionada y quedará marcado como Cobrado de forma definitiva (no reversible).")) {
            return;
        }

        if (APP_STATE.subappBoom && APP_STATE.subappBoom.planificaciones) {
            var planMes = APP_STATE.subappBoom.planificaciones[mesKey];
            if (planMes) {
                if (!planMes.pagosCobrados) planMes.pagosCobrados = {};
                planMes.pagosCobrados[tipoPago] = true;
                if (!planMes.cobrosConfirmados) planMes.cobrosConfirmados = {};
                planMes.cobrosConfirmados[tipoPago] = Date.now();
                if (!planMes.montosRealesCobrados) planMes.montosRealesCobrados = {};
                planMes.montosRealesCobrados[tipoPago] = montoVal;
            }
        }

        var config = (APP_STATE.subappBoom && APP_STATE.subappBoom.config) || {};
        var montoProy = 0;
        var concepto = '';
        var diaCobro = 1;
        if (tipoPago === 'bono3') {
            montoProy = Number(config.bonoDia3) || 40;
            concepto = "Bono Boom Solutions (Día 3)";
            diaCobro = 3;
        } else if (tipoPago === 'quincena1') {
            montoProy = Number(config.sueldoQuincena1) || 205;
            concepto = "Sueldo Quincena 1 Boom Solutions (Día 15)";
            diaCobro = 15;
        } else if (tipoPago === 'quincena2') {
            montoProy = Number(config.sueldoQuincena2) || 205;
            concepto = "Sueldo Quincena 2 Boom Solutions (Día 30)";
            diaCobro = 30;
        }

        if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
        if (!Array.isArray(APP_STATE.finanzas.ingresos)) APP_STATE.finanzas.ingresos = [];
        asegurarEntradasFijasLaboresEnFinanzas(APP_STATE.finanzas);

        var existe = APP_STATE.finanzas.ingresos.find(function(x) {
            return x && (x.id === idFinanza || _clasificarCorteBoomIngreso(x) === tipoPago);
        });
        var targetBoomItem = existe;

        if (targetBoomItem) {
            revertirTarjetasMovimientoFinanzas(targetBoomItem, true, mesKey);
            targetBoomItem.tipo = 'fija';
            targetBoomItem.categoria = "Sueldos & Pagos Programados";
            targetBoomItem.fuente = concepto;
            targetBoomItem.monto = montoProy;
            targetBoomItem.dia = diaCobro;
            targetBoomItem.origenLabor = "LAB-BOOM";
            targetBoomItem.esLaborProtegida = true;
            targetBoomItem.corteBoom = tipoPago;
            delete targetBoomItem.fecha;
            targetBoomItem.tarjetasDistribucion = distCobro.slice();

            var regBoomMes = obtenerORegistrarCobroMesIngresoFinanzas(targetBoomItem, mesKey);
            regBoomMes.cobrado = true;
            regBoomMes.confirmadoEnCuenta = true;
            regBoomMes.confirmadoAt = Date.now();
            regBoomMes.montoCobrado = montoVal;
            regBoomMes.fechaCobro = new Date().toISOString();
            regBoomMes.tarjetasDistribucion = distCobro.slice();
            if (distCobro.length > 0 && montoVal > 0) {
                aplicarTarjetasMovimientoFinanzas(targetBoomItem, true, distCobro, concepto, mesKey);
            } else {
                regBoomMes.tarjetaId = null;
                regBoomMes.tarjetasMovs = [];
            }
            _sincronizarEspejoEstadoHoyItemFinanzas(targetBoomItem, false);
        } else {
            targetBoomItem = {
                id: 'ING-BOOM-FIJO-' + tipoPago,
                fuente: concepto,
                tipo: 'fija',
                categoria: "Sueldos & Pagos Programados",
                monto: montoProy,
                dia: diaCobro,
                cobrado: false,
                cobrosPorMes: {},
                origenLabor: "LAB-BOOM",
                esLaborProtegida: true,
                corteBoom: tipoPago
            };
            APP_STATE.finanzas.ingresos.push(targetBoomItem);
            targetBoomItem.tarjetasDistribucion = distCobro.slice();
            var regBoomNuevo = obtenerORegistrarCobroMesIngresoFinanzas(targetBoomItem, mesKey);
            regBoomNuevo.cobrado = true;
            regBoomNuevo.confirmadoEnCuenta = true;
            regBoomNuevo.confirmadoAt = Date.now();
            regBoomNuevo.montoCobrado = montoVal;
            regBoomNuevo.fechaCobro = new Date().toISOString();
            regBoomNuevo.tarjetasDistribucion = distCobro.slice();
            if (distCobro.length > 0 && montoVal > 0) {
                aplicarTarjetasMovimientoFinanzas(targetBoomItem, true, distCobro, concepto, mesKey);
            } else {
                regBoomNuevo.tarjetaId = null;
                regBoomNuevo.tarjetasMovs = [];
            }
            _sincronizarEspejoEstadoHoyItemFinanzas(targetBoomItem, false);
        }

        MonarcaDB.save(APP_STATE);
        cerrarModalConfirmarCobro();
        renderizarFinanzas(APP_STATE.finanzas);
        if (typeof renderizarSubAppBoom === 'function') renderizarSubAppBoom();
        return;
    }

    // Caso estándar: Ingreso existente en Finanzas
    if (!APP_STATE.finanzas || !APP_STATE.finanzas.ingresos) return;
    var item = APP_STATE.finanzas.ingresos.find(function(x) { return x.id === id; });
    if (!item) return;

    if (esIngresoFijoDeLabor(item)) {
        var estYaCobradoLab = obtenerEstadoCobroIngresoEnMes(item, mesClaveCobro);
        if (estYaCobradoLab && estYaCobradoLab.cobrado) {
            alert("Este pago fijo de Labor ya fue confirmado y acreditado en tus cuentas.");
            cerrarModalConfirmarCobro();
            return;
        }
        if (!confirm("¿Estás seguro que este pago ya se encuentra en tus cuentas?\n\nAl confirmar, se sumará $" + montoVal.toFixed(2) + " a tu tarjeta seleccionada y quedará marcado como Cobrado de forma definitiva (no reversible).")) {
            return;
        }
    }

    var esRecStd = esItemRecurrenteMensualReal(item, false);
    revertirTarjetasMovimientoFinanzas(item, true, esRecStd ? mesClaveCobro : null);

    item.tarjetasDistribucion = distCobro.slice();
    var titMov = item.fuente || item.concepto || item.nombre || 'Cobro Finanzas';

    if (esRecStd) {
        var regStd = obtenerORegistrarCobroMesIngresoFinanzas(item, mesClaveCobro);
        regStd.cobrado = true;
        regStd.confirmadoEnCuenta = true;
        regStd.confirmadoAt = Date.now();
        regStd.montoCobrado = montoVal;
        regStd.fechaCobro = new Date().toISOString();
        regStd.tarjetasDistribucion = distCobro.slice();
        if (distCobro.length > 0 && montoVal > 0) {
            aplicarTarjetasMovimientoFinanzas(item, true, distCobro, titMov, mesClaveCobro);
        } else {
            regStd.tarjetaId = null;
            regStd.tarjetasMovs = [];
        }
        _sincronizarEspejoEstadoHoyItemFinanzas(item, false);
    } else {
        item.cobrado = true;
        item.montoCobrado = montoVal;
        item.fechaCobro = new Date().toISOString();
        if (distCobro.length > 0 && montoVal > 0) {
            aplicarTarjetasMovimientoFinanzas(item, true, distCobro, titMov);
        } else {
            delete item.tarjetaId;
            item.tarjetasMovs = [];
        }
    }

    // Sincronizar con Boom Solutions si este ingreso corresponde a Boom
    var descBoom = ((item.fuente || item.concepto || item.descripcion || '') + ' ' + (item.categoria || '')).toLowerCase();
    var idStrB = String(item.id || '').toLowerCase();
    if ((idStrB.indexOf('boom') !== -1 || descBoom.indexOf('boom') !== -1 || item.origenLabor === 'LAB-BOOM') && typeof asegurarEstructuraBoom === 'function') {
        asegurarEstructuraBoom();
        if (APP_STATE.subappBoom && APP_STATE.subappBoom.planificaciones) {
            var mesKeySync = esRecStd
                ? mesClaveCobro
                : ((item.fecha && String(item.fecha).length >= 7) ? String(item.fecha).slice(0, 7) : ((typeof MES_BOOM_ACTUAL !== 'undefined' && MES_BOOM_ACTUAL) ? MES_BOOM_ACTUAL : mesClaveCobro));
            var planMesSync = APP_STATE.subappBoom.planificaciones[mesKeySync];
            if (planMesSync) {
                if (!planMesSync.pagosCobrados) planMesSync.pagosCobrados = {};
                if (!planMesSync.montosRealesCobrados) planMesSync.montosRealesCobrados = {};

                var tipoPagoS = 'quincena1';
                var dNum = Number(item.dia);
                if (isNaN(dNum) && item.fecha) {
                    var sp = item.fecha.split('-');
                    if (sp.length === 3) dNum = Number(sp[2]);
                }
                if (descBoom.indexOf('bono') !== -1 || descBoom.indexOf('cesta') !== -1 || dNum <= 5) {
                    tipoPagoS = 'bono3';
                } else if (dNum > 15 || descBoom.indexOf('quincena 2') !== -1 || descBoom.indexOf('quincena2') !== -1) {
                    tipoPagoS = 'quincena2';
                } else {
                    tipoPagoS = 'quincena1';
                }

                planMesSync.pagosCobrados[tipoPagoS] = true;
                if (!planMesSync.cobrosConfirmados) planMesSync.cobrosConfirmados = {};
                planMesSync.cobrosConfirmados[tipoPagoS] = Date.now();
                planMesSync.montosRealesCobrados[tipoPagoS] = montoVal;
            }
        }
    }

    // Sincronizar cuota de venta en Inventario si proviene de una venta a crédito
    if (item.ventaId && item.cuotaId && APP_STATE.inventario && Array.isArray(APP_STATE.inventario.ventas)) {
        var vObj = APP_STATE.inventario.ventas.find(function(v) { return v.id === item.ventaId; });
        if (vObj && Array.isArray(vObj.cuotas)) {
            var cObj = vObj.cuotas.find(function(c) { return c.id === item.cuotaId; });
            if (cObj) {
                cObj.cobrado = true;
                cObj.fechaCobrado = new Date().toISOString();
            }
        }
    }

    MonarcaDB.save(APP_STATE);
    cerrarModalConfirmarCobro();
    renderizarFinanzas(APP_STATE.finanzas);
    if (typeof renderizarVendidosInventario === 'function') renderizarVendidosInventario();
    if (typeof renderizarSubAppBoom === 'function') renderizarSubAppBoom();
}

function deshacerCobroIngresoUI(id, mesClaveOpt) {
    if (APP_STATE && APP_STATE.finanzas && Array.isArray(APP_STATE.finanzas.ingresos)) {
        var itemChkRev = APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === id; });
        if (itemChkRev && esIngresoFijoDeLabor(itemChkRev)) {
            if (typeof mostrarNotificacion === 'function') {
                mostrarNotificacion("🔒 Los cobros fijos de Labores confirmados no se pueden revertir para evitar descuadres.", "warning");
            } else {
                alert("🔒 Los cobros fijos de Labores confirmados no se pueden revertir.");
            }
            return;
        }
    }
    var mesClave = (mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt)) ? mesClaveOpt.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    solicitarReversionCobro("¿Estás seguro de que deseas revertir este cobro y devolverlo a estado pendiente?", function() {
        if (!APP_STATE.finanzas || !APP_STATE.finanzas.ingresos) return;
        for (var i = 0; i < APP_STATE.finanzas.ingresos.length; i++) {
            if (APP_STATE.finanzas.ingresos[i].id === id) {
                var item = APP_STATE.finanzas.ingresos[i];
                var esRecIng = esItemRecurrenteMensualReal(item, false);
                revertirTarjetasMovimientoFinanzas(item, true, esRecIng ? mesClave : null);
                if (esRecIng) {
                    var regCobRev = obtenerORegistrarCobroMesIngresoFinanzas(item, mesClave);
                    regCobRev.cobrado = false;
                    regCobRev.montoCobrado = null;
                    regCobRev.fechaCobro = '';
                    regCobRev.tarjetasMovs = [];
                    _sincronizarEspejoEstadoHoyItemFinanzas(item, false);
                } else {
                    item.cobrado = false;
                    delete item.montoCobrado;
                    delete item.fechaCobro;
                }

                if (item.ventaId && item.cuotaId && APP_STATE.inventario && Array.isArray(APP_STATE.inventario.ventas)) {
                    var vObj = APP_STATE.inventario.ventas.find(function(v) { return v.id === item.ventaId; });
                    if (vObj && Array.isArray(vObj.cuotas)) {
                        var cObj = vObj.cuotas.find(function(c) { return c.id === item.cuotaId; });
                        if (cObj) {
                            cObj.cobrado = false;
                            delete cObj.fechaCobrado;
                        }
                    }
                }

                var descB = ((item.fuente || item.concepto || item.descripcion || '') + ' ' + (item.categoria || '')).toLowerCase();
                var idStrB = String(item.id || '').toLowerCase();
                if ((idStrB.indexOf('boom') !== -1 || descB.indexOf('boom') !== -1 || item.origenLabor === 'LAB-BOOM') && APP_STATE.subappBoom && APP_STATE.subappBoom.planificaciones) {
                    var mesKeyRev = esRecIng
                        ? mesClave
                        : ((item.fecha && String(item.fecha).length >= 7) ? String(item.fecha).slice(0, 7) : ((typeof MES_BOOM_ACTUAL !== 'undefined' && MES_BOOM_ACTUAL) ? MES_BOOM_ACTUAL : mesClave));
                    var planMes = APP_STATE.subappBoom.planificaciones[mesKeyRev];
                    if (planMes) {
                        var tipoPago = 'quincena1';
                        var dNum = Number(item.dia);
                        if (isNaN(dNum) && item.fecha) {
                            var sp = item.fecha.split('-');
                            if (sp.length === 3) dNum = Number(sp[2]);
                        }
                        if (descB.indexOf('bono') !== -1 || descB.indexOf('cesta') !== -1 || dNum <= 5) {
                            tipoPago = 'bono3';
                        } else if (dNum > 15 || descB.indexOf('quincena 2') !== -1 || descB.indexOf('quincena2') !== -1) {
                            tipoPago = 'quincena2';
                        } else {
                            tipoPago = 'quincena1';
                        }
                        if (planMes.pagosCobrados) planMes.pagosCobrados[tipoPago] = false;
                        if (planMes.montosRealesCobrados) delete planMes.montosRealesCobrados[tipoPago];
                    }
                }
                break;
            }
        }
        MonarcaDB.save(APP_STATE);
        renderizarFinanzas(APP_STATE.finanzas);
        if (typeof renderizarVendidosInventario === 'function') renderizarVendidosInventario();
        if (typeof renderizarSubAppBoom === 'function') renderizarSubAppBoom();
    });
}

function normalizarDeuda(d) {
    if (!d) return;
    if (d.precioTotal == null) d.precioTotal = Number(d.montoTotal) || 0;
    if (d.pagoInicial == null) d.pagoInicial = 0;
    if (!d.categoria) d.categoria = '📦 Otros Compromisos';
    if (!d.iconoCategoria) d.iconoCategoria = d.categoria.slice(0, 2);
    if (!Array.isArray(d.abonosLibres)) d.abonosLibres = [];

    var totalAbonosLibres = 0;
    d.abonosLibres.forEach(function(ab) {
        totalAbonosLibres += (Number(ab.montoUsd) || 0);
    });
    totalAbonosLibres = Math.round(totalAbonosLibres * 100) / 100;

    var esFlex = !!(d.esFlexible || d.tipoFrecuencia === 'libre');
    if (esFlex) {
        d.esFlexible = true;
        d.tipoFrecuencia = 'libre';
        d.diasFrecuencia = 0;
        d.cuotasTotal = 0;
        d.cuotasPagadas = d.abonosLibres.length;
        d.montoCuota = 0;
        d.cuotas = [];
        d.montoRestante = Math.max(0, Math.round((Number(d.precioTotal) - Number(d.pagoInicial) - totalAbonosLibres) * 100) / 100);
        if (d.montoRestante <= 0.009) d.montoRestante = 0;
        d.montoTotal = d.montoRestante;
        d.pagada = (d.montoRestante <= 0);
        return;
    }

    if (d.cuotasTotal == null) d.cuotasTotal = (d.cuotas && d.cuotas.length) ? d.cuotas.length : 1;
    if (d.cuotasPagadas == null) {
        if (d.cuotas && Array.isArray(d.cuotas)) {
            d.cuotasPagadas = d.cuotas.filter(function(c) { return c.pagada; }).length;
        } else {
            d.cuotasPagadas = d.pagada ? d.cuotasTotal : 0;
        }
    }
    if (d.montoCuota == null) {
        var baseRest = Math.max(0, Number(d.precioTotal) - Number(d.pagoInicial));
        d.montoCuota = d.cuotasTotal > 0 ? Math.round((baseRest / d.cuotasTotal) * 100) / 100 : baseRest;
    }
    if (d.tipoFrecuencia == null) {
        if (d.diasFrecuencia === 'quince_ultimo') {
            d.tipoFrecuencia = 'quince_ultimo';
            d.diasFrecuencia = 15;
        } else {
            d.tipoFrecuencia = (d.diasFrecuencia == 15 ? '15' : (d.diasFrecuencia == 30 ? '30' : (d.diasFrecuencia == 7 ? '7' : 'custom')));
        }
    }
    if (d.diasFrecuencia == null) d.diasFrecuencia = 15;

    if (!Array.isArray(d.cuotas) || d.cuotas.length === 0) {
        var cuotas = [];
        var fechasCuotas = generarArrayFechasCuotas(d.fechaInicio || new Date().toISOString().slice(0, 10), d.cuotasTotal, d.tipoFrecuencia, d.diasFrecuencia);
        for (var i = 1; i <= d.cuotasTotal; i++) {
            var fCuotaStr = fechasCuotas[i - 1];
            var isPaid = i <= d.cuotasPagadas || !!d.pagada;
            cuotas.push({
                num: i,
                fecha: fCuotaStr,
                monto: Number(d.montoCuota),
                pagada: isPaid,
                pagadoDirecto: isPaid,
                cubiertaPorAbono: false,
                montoAbonado: isPaid ? Number(d.montoCuota) : 0,
                fechaPago: isPaid ? (d.fechaPago || new Date().toISOString()) : null
            });
        }
        d.cuotas = cuotas;
    }

    var sumDirecto = 0;
    (d.cuotas || []).forEach(function(c) {
        if (c.pagada && !c.cubiertaPorAbono) {
            c.pagadoDirecto = true;
            sumDirecto += (Number(c.monto) || Number(d.montoCuota) || 0);
        } else {
            c.pagadoDirecto = false;
        }
    });

    var pool = totalAbonosLibres;
    (d.cuotas || []).forEach(function(c) {
        var montoC = Number(c.monto) || Number(d.montoCuota) || 0;
        if (c.pagadoDirecto) {
            c.montoAbonado = montoC;
            return;
        }
        if (pool >= montoC - 0.009) {
            c.pagada = true;
            c.cubiertaPorAbono = true;
            c.montoAbonado = montoC;
            if (!c.fechaPago && d.abonosLibres.length > 0) {
                c.fechaPago = d.abonosLibres[d.abonosLibres.length - 1].fecha || new Date().toISOString();
            }
            pool = Math.max(0, Math.round((pool - montoC) * 100) / 100);
        } else {
            c.pagada = false;
            c.cubiertaPorAbono = false;
            c.fechaPago = null;
            c.montoAbonado = Math.round(pool * 100) / 100;
            pool = 0;
        }
    });

    var numPagadas = (d.cuotas || []).filter(function(c) { return c.pagada; }).length;
    d.cuotasPagadas = numPagadas;
    d.montoRestante = Math.max(0, Math.round((Number(d.precioTotal) - Number(d.pagoInicial) - sumDirecto - totalAbonosLibres) * 100) / 100);
    if (d.montoRestante <= 0.009) d.montoRestante = 0;
    d.montoTotal = d.montoRestante;
    d.pagada = (d.cuotasPagadas >= d.cuotasTotal || d.montoRestante <= 0);
}

function formatearFechaCorta(fechaStr) {
    if (!fechaStr) return '';
    try {
        var partes = fechaStr.split('-');
        if (partes.length === 3) {
            return partes[2] + '/' + partes[1] + '/' + partes[0];
        }
    } catch(e) {}
    return fechaStr;
}

function pagarCuotaDeudaUI(deudaId, cuotaNum) {
    if (!APP_STATE.finanzas || !APP_STATE.finanzas.deudas) return;
    var deuda = APP_STATE.finanzas.deudas.find(function(d) { return d.id === deudaId; });
    if (!deuda) return;
    normalizarDeuda(deuda);

    var targetCuota = null;
    if (cuotaNum != null) {
        targetCuota = (deuda.cuotas || []).find(function(c) { return c.num === cuotaNum; });
    } else {
        targetCuota = (deuda.cuotas || []).find(function(c) { return !c.pagada; });
    }

    if (!targetCuota || targetCuota.pagada) return;

    var montoC = Number(targetCuota.monto) || Number(deuda.montoCuota) || 0;
    var yaAbonado = Number(targetCuota.montoAbonado) || 0;
    var faltanteC = Math.max(0.01, Math.round((montoC - yaAbonado) * 100) / 100);

    var tarjetas = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
    if (tarjetas.length > 0 && typeof abrirModalAbonoPlanificacion === 'function') {
        abrirModalAbonoPlanificacion('deuda', deudaId, 'abono', {
            montoSugeridoUsd: Math.min(Number(deuda.montoRestante) || faltanteC, faltanteC),
            tituloOverride: 'PAGAR CUOTA #' + targetCuota.num + ' DE ' + (deuda.cuotasTotal || 1),
            notaSugerida: 'Cuota #' + targetCuota.num + ' de ' + (deuda.cuotasTotal || 1)
        });
        return;
    }

    if (yaAbonado > 0.009 && !targetCuota.pagadoDirecto) {
        if (!Array.isArray(deuda.abonosLibres)) deuda.abonosLibres = [];
        deuda.abonosLibres.push({
            id: 'PLA-' + Date.now(),
            montoUsd: faltanteC,
            montoBs: 0,
            tasaUsada: 0,
            tarjetaId: null,
            deltaNativo: 0,
            deltaUsdRef: 0,
            nota: 'Cuota #' + targetCuota.num + ' completada',
            fecha: new Date().toISOString()
        });
    } else {
        targetCuota.pagada = true;
        targetCuota.cubiertaPorAbono = false;
        targetCuota.pagadoDirecto = true;
        targetCuota.fechaPago = new Date().toISOString();
    }

    normalizarDeuda(deuda);
    deuda.fechaActualizacion = Date.now();
    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);

    if (deuda.pagada) {
        alert('🎉 ¡Felicidades! Has liquidado por completo la deuda de "' + deuda.nombre + '".');
    } else {
        alert('💳 Cuota ' + targetCuota.num + ' de ' + deuda.cuotasTotal + ' de "' + deuda.nombre + '" registrada como pagada ($' + montoC.toFixed(2) + ').');
    }
}

function pagarDeudaUI(id) {
    pagarCuotaDeudaUI(id, null);
}

function deshacerCuotaDeudaUI(deudaId) {
    solicitarReversionCobro("¿Estás seguro de que deseas revertir el último pago/abono de esta deuda y devolverlo a estado pendiente?", function() {
        if (!APP_STATE.finanzas || !APP_STATE.finanzas.deudas) return;
        var deuda = APP_STATE.finanzas.deudas.find(function(d) { return d.id === deudaId; });
        if (!deuda) return;
        normalizarDeuda(deuda);

        var pagadas = (deuda.cuotas || []).filter(function(c) { return c.pagada; });
        var ultimaPagada = pagadas.length > 0 ? pagadas[pagadas.length - 1] : null;

        if ((!ultimaPagada || ultimaPagada.cubiertaPorAbono) && Array.isArray(deuda.abonosLibres) && deuda.abonosLibres.length > 0) {
            var ultAb = deuda.abonosLibres.pop();
            if (ultAb && ultAb.tarjetaId && ultAb.deltaNativo && typeof revertirMovimientoEnTarjeta === 'function') {
                revertirMovimientoEnTarjeta(ultAb.tarjetaId, false, ultAb.deltaNativo, ultAb.deltaUsdRef, ultAb.id);
            }
        } else if (ultimaPagada) {
            ultimaPagada.pagada = false;
            ultimaPagada.pagadoDirecto = false;
            ultimaPagada.cubiertaPorAbono = false;
            ultimaPagada.montoAbonado = 0;
            ultimaPagada.fechaPago = null;
        }

        normalizarDeuda(deuda);
        deuda.fechaActualizacion = Date.now();
        MonarcaDB.save(APP_STATE);
        renderizarFinanzas(APP_STATE.finanzas);
    });
}

function deshacerPagoDeudaUI(id) {
    deshacerCuotaDeudaUI(id);
}

function liquidarDeudaCompletaUI(deudaId) {
    if (!APP_STATE.finanzas || !APP_STATE.finanzas.deudas) return;
    var deuda = APP_STATE.finanzas.deudas.find(function(d) { return d.id === deudaId; });
    if (!deuda) return;
    normalizarDeuda(deuda);

    var tarjetas = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
    if (tarjetas.length > 0 && deuda.montoRestante > 0.009 && typeof abrirModalAbonoPlanificacion === 'function') {
        abrirModalAbonoPlanificacion('deuda', deudaId, 'completo', {
            tituloOverride: 'LIQUIDAR DEUDA COMPLETA',
            notaSugerida: 'Liquidación completa'
        });
        return;
    }

    if (!confirm('¿Deseas marcar todas las cuotas pendientes de esta deuda como pagadas?')) return;

    var tieneAbonosParciales = (Array.isArray(deuda.abonosLibres) && deuda.abonosLibres.length > 0)
        || (deuda.cuotas || []).some(function(c) { return !c.pagada && Number(c.montoAbonado) > 0.009; });

    if (tieneAbonosParciales && deuda.montoRestante > 0.009) {
        if (!Array.isArray(deuda.abonosLibres)) deuda.abonosLibres = [];
        deuda.abonosLibres.push({
            id: 'PLA-' + Date.now(),
            montoUsd: deuda.montoRestante,
            montoBs: 0,
            tasaUsada: 0,
            tarjetaId: null,
            deltaNativo: 0,
            deltaUsdRef: 0,
            nota: 'Liquidación completa',
            fecha: new Date().toISOString()
        });
    } else {
        (deuda.cuotas || []).forEach(function(c) {
            c.pagada = true;
            c.cubiertaPorAbono = false;
            c.pagadoDirecto = true;
            if (!c.fechaPago) c.fechaPago = new Date().toISOString();
        });
    }

    normalizarDeuda(deuda);
    deuda.fechaActualizacion = Date.now();
    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
    alert('🎉 Deuda "' + deuda.nombre + '" marcada como 100% liquidada.');
}

function toggleCronogramaDeudaUI(deudaId) {
    var el = document.getElementById('cronograma-deuda-' + deudaId);
    var btn = document.getElementById('btn-toggle-crono-' + deudaId);
    if (!el) return;
    var showLbl = (btn && btn.getAttribute('data-show-lbl')) || '📅 Ver Cronograma de Cuotas ▾';
    var hideLbl = (btn && btn.getAttribute('data-hide-lbl')) || '📅 Ocultar Cronograma ▴';
    if (el.style.display === 'none' || !el.style.display) {
        el.style.display = 'block';
        if (btn) btn.innerHTML = hideLbl;
    } else {
        el.style.display = 'none';
        if (btn) btn.innerHTML = showLbl;
    }
}

function renderizarDeudasYCronograma(f, vq, coincideFn) {
    var totPendientes = 0;
    var totPagadas = 0;
    var deudas = f.deudas || [];
    var tarjetasFin = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];

    // Normalizar todas las deudas
    deudas.forEach(function(d) { normalizarDeuda(d); });

    // 1. Encontrar la próxima cuota a pagar más urgente (excluyendo deudas flexibles sin fecha fija)
    var todasCuotasPendientes = [];
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    deudas.forEach(function(d) {
        if (d.pagada || d.esFlexible || d.tipoFrecuencia === 'libre') return;
        (d.cuotas || []).forEach(function(c) {
            if (!c.pagada) {
                var montoBaseC = Number(c.monto) || Number(d.montoCuota) || 0;
                var montoRestanteC = Math.max(0, Math.round((montoBaseC - (Number(c.montoAbonado) || 0)) * 100) / 100);
                todasCuotasPendientes.push({
                    deudaId: d.id,
                    deudaNombre: d.nombre,
                    categoria: d.categoria || 'Compromiso',
                    icono: d.iconoCategoria || '🛡️',
                    cuotaNum: c.num,
                    totalCuotas: d.cuotasTotal,
                    monto: montoRestanteC,
                    fecha: c.fecha
                });
            }
        });
    });

    todasCuotasPendientes.sort(function(a, b) {
        return new Date(a.fecha + 'T00:00:00').getTime() - new Date(b.fecha + 'T00:00:00').getTime();
    });

    var proximaCuota = todasCuotasPendientes.length > 0 ? todasCuotasPendientes[0] : null;

    // Renderizar Banner Próxima Deuda
    var bannerEl = document.getElementById('banner-proxima-deuda');
    if (bannerEl) {
        if (!proximaCuota) {
            bannerEl.innerHTML = '<div class="banner-proxima-deuda-empty">' +
                '<span style="font-size: 20px;">🛡️</span>' +
                '<div>' +
                    '<div style="font-weight: 700; color: #34d399; font-size: 13.5px;">¡Sin cuotas programadas pendientes!</div>' +
                    '<div style="font-size: 11.5px; color: #94a3b8;">No tienes cuotas fijas por vencer. Tus deudas flexibles se manejan a tu propio ritmo.</div>' +
                '</div>' +
            '</div>';
        } else {
            var fCuota = new Date(proximaCuota.fecha + 'T00:00:00');
            var diffDias = Math.round((fCuota.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
            var badgeTiempo = '';
            var estiloBorde = '';

            if (diffDias < 0) {
                badgeTiempo = '<span class="cuota-badge-vencida">⚠️ Vencida hace ' + Math.abs(diffDias) + (Math.abs(diffDias) === 1 ? ' día' : ' días') + '</span>';
                estiloBorde = 'border-color: rgba(239, 68, 68, 0.5); background: linear-gradient(135deg, rgba(239, 68, 68, 0.16) 0%, rgba(15, 23, 42, 0.95) 100%);';
            } else if (diffDias === 0) {
                badgeTiempo = '<span class="cuota-badge-hoy">Vence Hoy</span>';
                estiloBorde = '';
            } else if (diffDias === 1) {
                badgeTiempo = '<span class="cuota-badge-pronto">Vence mañana</span>';
                estiloBorde = '';
            } else {
                badgeTiempo = '<span class="cuota-badge-normal">Vence en ' + diffDias + ' días (' + formatearFechaCorta(proximaCuota.fecha) + ')</span>';
                estiloBorde = '';
            }

            bannerEl.innerHTML = '<div class="banner-proxima-deuda-card onyx-bpd-card">' +
                '<div class="bpd-header">' +
                    '<span class="bpd-title">PRÓXIMA CUOTA A PAGAR</span>' +
                    badgeTiempo +
                '</div>' +
                '<div class="bpd-body">' +
                    '<div class="bpd-info">' +
                        '<div class="bpd-nombre">' + escaparHTML(proximaCuota.deudaNombre) + '</div>' +
                        '<div class="bpd-sub">' +
                            '<span>' + escaparHTML(String(proximaCuota.categoria || '').replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\s]+/u, '')) + '</span> · ' +
                            '<strong style="color: #e4e4e7;">Cuota ' + proximaCuota.cuotaNum + ' de ' + proximaCuota.totalCuotas + '</strong>' +
                        '</div>' +
                    '</div>' +
                    '<div class="bpd-action">' +
                        '<div class="bpd-monto">$' + proximaCuota.monto.toFixed(2) + '</div>' +
                        '<button type="button" class="btn-pagar-cuota-urgente" onclick="pagarCuotaDeudaUI(\'' + proximaCuota.deudaId + '\', ' + proximaCuota.cuotaNum + ')">' +
                            'Pagar Cuota' +
                        '</button>' +
                    '</div>' +
                '</div>' +
            '</div>';
        }
    }

    // 2. Renderizar Tarjetas de Deudas y Cronogramas / Historial Flexible
    var contDeudas = document.getElementById('lista-deudas-tx');
    if (contDeudas) {
        if (deudas.length === 0) {
            contDeudas.innerHTML = '<div class="finanzas-empty-hint">' +
                'No hay deudas ni créditos registrados. Usa el botón "➕ Nueva Deuda" para registrar compras a crédito, préstamos o deudas flexibles a tu ritmo.' +
            '</div>';
        } else {
            var html = '<div style="display: flex; flex-direction: column; gap: 12px;">';

            deudas.forEach(function(item) {
                var estaPagada = !!item.pagada;
                var esFlexible = !!(item.esFlexible || item.tipoFrecuencia === 'libre');
                var precioTot = Number(item.precioTotal) || 0;
                var ini = Number(item.pagoInicial) || 0;
                var rest = Number(item.montoRestante) || 0;
                var montoCuota = Number(item.montoCuota) || 0;
                var numCuotas = Number(item.cuotasTotal) || 1;
                var cuotasPagadas = Number(item.cuotasPagadas) || 0;
                var abonosLib = Array.isArray(item.abonosLibres) ? item.abonosLibres : [];
                var totalAbonosLibSum = Math.round(abonosLib.reduce(function(acc, ab) { return acc + (Number(ab.montoUsd) || 0); }, 0) * 100) / 100;

                if (estaPagada) {
                    totPagadas += precioTot;
                } else {
                    totPendientes += rest;
                    totPagadas += (precioTot - rest);
                }

                var pagadoTotal = Math.max(0, precioTot - rest);
                var pct = precioTot > 0 ? Math.min(100, Math.round((pagadoTotal / precioTot) * 100)) : (estaPagada ? 100 : 0);

                var badgeEstado = estaPagada
                    ? '<span class="badge-deuda-liquidada">✅ 100% LIQUIDADA</span>'
                    : (esFlexible
                        ? '<span class="badge-deuda-flexible">🌊 A tu ritmo · ' + abonosLib.length + (abonosLib.length === 1 ? ' abono' : ' abonos') + '</span>'
                        : '<span class="badge-deuda-activa">' + cuotasPagadas + ' de ' + numCuotas + ' cuotas</span>');

                var htmlCuotas = '';
                var cuotasVencidasDeuda = 0;

                if (esFlexible) {
                    if (abonosLib.length === 0) {
                        htmlCuotas = '<div style="font-size: 11.5px; color: #94a3b8; padding: 8px 4px;">Aún no registras abonos en esta deuda flexible. Usa el botón <strong>💵 Abonar</strong> para ir pagando a tu ritmo.</div>';
                    } else {
                        htmlCuotas = abonosLib.slice().reverse().map(function(ab) {
                            var fechaAbStr = (ab.fecha && typeof ab.fecha === 'string') ? formatearFechaCorta(ab.fecha.slice(0, 10)) : 'Hoy';
                            var tObjAb = ab.tarjetaId ? tarjetasFin.find(function(x) { return x.id === ab.tarjetaId; }) : null;
                            var trjBadge = tObjAb
                                ? '<span class="badge-tarjeta-mov">💳 ' + escaparHTML(construirTituloTarjeta(tObjAb)) + '</span>'
                                : '<span class="badge-cat" style="background:rgba(148,163,184,0.14); color:#cbd5e1; border:1px solid rgba(148,163,184,0.22);">💵 Caja</span>';
                            var bsInfoAb = (ab.montoBs > 0 && ab.tasaUsada > 0)
                                ? ' <span style="font-size:10.5px; color:#94a3b8;">(Bs. ' + Number(ab.montoBs).toFixed(2) + ')</span>'
                                : '';
                            return '<div class="cronograma-cuota-row cuota-pagada">' +
                                '<div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">' +
                                    '<span style="font-size: 12px; font-weight: 700; color: #cbd5e1;">' + escaparHTML(fechaAbStr) + '</span>' +
                                    '<span style="font-size: 11.5px; color: #94a3b8;">' + escaparHTML(ab.nota || 'Abono') + '</span>' +
                                    trjBadge +
                                '</div>' +
                                '<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">' +
                                    '<span style="font-weight: 800; font-size: 12px; color: #34d399;">$' + Number(ab.montoUsd || 0).toFixed(2) + bsInfoAb + '</span>' +
                                    '<button type="button" class="btn-mover-fecha-fin" style="padding:3px 7px; font-size:10.5px;" onclick="revertirAbonoPlanificacion(\'deuda\', \'' + item.id + '\', \'' + ab.id + '\')" title="Revertir este abono">↩</button>' +
                                '</div>' +
                            '</div>';
                        }).join('');
                    }
                } else {
                    // Generar filas del cronograma fijo
                    (item.cuotas || []).forEach(function(c) {
                        var fC = new Date(c.fecha + 'T00:00:00');
                        var dDiff = Math.round((fC.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
                        var estadoCuota = '';

                        if (c.pagada) {
                            estadoCuota = '<span class="badge-cuota-pagada">✅ Pagada</span>';
                        } else if (c.num === cuotasPagadas + 1) {
                            estadoCuota = '<button type="button" class="btn-pagar-cuota-mini" onclick="pagarCuotaDeudaUI(\'' + item.id + '\', ' + c.num + ')">💳 Pagar Ahora</button>';
                        } else {
                            estadoCuota = '<span class="badge-cuota-pendiente">⏳ Pendiente</span>';
                        }

                        var infoFecha = formatearFechaCorta(c.fecha);
                        var btnMoverCuota = '';
                        if (!c.pagada) {
                            if (dDiff < 0) {
                                cuotasVencidasDeuda++;
                                infoFecha += ' <span style="color:#ef4444; font-size:10.5px; font-weight:700;">(hace ' + Math.abs(dDiff) + 'd)</span>';
                            } else if (dDiff === 0) {
                                infoFecha += ' <span style="color:#f59e0b; font-size:10.5px;">(¡Hoy!)</span>';
                            } else {
                                infoFecha += ' <span style="color:#94a3b8; font-size:10.5px;">(en ' + dDiff + 'd)</span>';
                            }
                            var fechaCStr = (c.fecha || '').slice(0, 10);
                            btnMoverCuota = '<button type="button" class="btn-mover-fecha-fin" style="padding:3px 7px; font-size:10.5px;" onclick="abrirModalMoverFechaFinanza(\'deuda_cuota\', \'' + item.id + '\', \'' + c.num + '\', \'' + fechaCStr.slice(0, 7) + '\', \'' + fechaCStr + '\', false)" title="Reprogramar fecha de cuota">📅 Mover</button>';
                        }

                        htmlCuotas += '<div class="cronograma-cuota-row ' + (c.pagada ? 'cuota-pagada' : (c.num === cuotasPagadas + 1 ? 'cuota-siguiente' : '')) + '">' +
                            '<div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">' +
                                '<span style="font-weight: 800; font-size: 12px; color: #f8fafc;">#' + c.num + '</span>' +
                                '<span style="font-size: 12px; color: #cbd5e1;">' + infoFecha + '</span>' +
                            '</div>' +
                            '<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">' +
                                '<span style="font-weight: 800; font-size: 12px; color: #38bdf8;">$' + Number(c.monto).toFixed(2) + '</span>' +
                                estadoCuota +
                                btnMoverCuota +
                            '</div>' +
                        '</div>';
                    });
                }

                var badgeVencidaDeuda = (!estaPagada && !esFlexible && cuotasVencidasDeuda > 0)
                    ? '<span class="cuota-badge-vencida">' + cuotasVencidasDeuda + ' retrasada' + (cuotasVencidasDeuda === 1 ? '' : 's') + '</span>'
                    : '';

                var textoFrecuenciaItem = 'Cada ' + (item.diasFrecuencia || 15) + ' días';
                if (esFlexible) {
                    textoFrecuenciaItem = 'Sin fecha fija';
                } else if (item.tipoFrecuencia === 'quince_ultimo' || item.diasFrecuencia === 'quince_ultimo') {
                    textoFrecuenciaItem = '15 y Último';
                } else if (item.diasFrecuencia == 30) {
                    textoFrecuenciaItem = 'Mensual (30d)';
                } else if (item.diasFrecuencia == 7) {
                    textoFrecuenciaItem = 'Semanal (7d)';
                }

                var lblToggleShow = esFlexible
                    ? ('Historial de abonos (' + abonosLib.length + ') ▾')
                    : ('Cronograma de cuotas (' + (item.cuotas ? item.cuotas.length : numCuotas) + ') ▾');
                var lblToggleHide = esFlexible
                    ? 'Ocultar abonos ▴'
                    : 'Ocultar cronograma ▴';

                var badgeMonedaOrigDeu = (item.monedaOrigen === 'VES' && item.montoOriginalBs > 0)
                    ? '<span class="deuda-meta-pill is-ves">Bs. ' + Number(item.montoOriginalBs).toFixed(2) + '</span>'
                    : '';

                var primaryActionHtml = '';
                var secondaryBtns = [];
                if (esFlexible) {
                    primaryActionHtml = !estaPagada
                        ? '<button type="button" class="btn-pagar-cuota-action" onclick="abrirModalAbonoPlanificacion(\'deuda\', \'' + item.id + '\', \'abono\')">' +
                            'Abonar a esta deuda' +
                          '</button>'
                        : '<div class="deuda-saldada-banner">✓ Deuda flexible completamente saldada</div>';
                    if (abonosLib.length > 0) {
                        secondaryBtns.push('<button type="button" class="btn-deshacer-cuota-action" onclick="deshacerCuotaDeudaUI(\'' + item.id + '\')" title="Deshacer último abono registrado">↩ Deshacer</button>');
                    }
                    if (!estaPagada && rest > 0) {
                        secondaryBtns.push('<button type="button" class="btn-liquidar-action" onclick="abrirModalAbonoPlanificacion(\'deuda\', \'' + item.id + '\', \'completo\')" title="Liquidar todo el saldo restante">Liquidar ($' + rest.toFixed(2) + ')</button>');
                    }
                } else {
                    primaryActionHtml = !estaPagada
                        ? '<button type="button" class="btn-pagar-cuota-action" onclick="pagarCuotaDeudaUI(\'' + item.id + '\')">' +
                            'Pagar Cuota ' + (cuotasPagadas + 1) + ' · $' + montoCuota.toFixed(2) +
                          '</button>'
                        : '<div class="deuda-saldada-banner">✓ Crédito completamente amortizado</div>';
                    if (cuotasPagadas > 0 || abonosLib.length > 0) {
                        secondaryBtns.push('<button type="button" class="btn-deshacer-cuota-action" onclick="deshacerCuotaDeudaUI(\'' + item.id + '\')" title="Deshacer última cuota o abono pagado">↩ Deshacer</button>');
                    }
                    if (!estaPagada && rest > 0) {
                        secondaryBtns.push('<button type="button" class="btn-liquidar-action" onclick="liquidarDeudaCompletaUI(\'' + item.id + '\')" title="Liquidar todo el saldo restante">Liquidar Todo</button>');
                    }
                }

                var secondaryRowHtml = secondaryBtns.length > 0
                    ? '<div class="deuda-card-secondary-row">' + secondaryBtns.join('') + '</div>'
                    : '';

                html += '<div class="deuda-card-moderna ' + (estaPagada ? 'deuda-liquidada' : '') + '">' +
                    // Fila 1: Icono + Nombre completo + Saldo pendiente destacado + Eliminar
                    '<div class="deuda-card-head-row">' +
                        '<div class="deuda-card-title-group">' +
                            '<span class="deuda-icon-pill">' + (item.iconoCategoria || '🛡️') + '</span>' +
                            '<div class="deuda-card-name">' + escaparHTML(item.nombre) + '</div>' +
                        '</div>' +
                        '<div class="deuda-card-head-right">' +
                            '<span class="deuda-card-saldo-top ' + (estaPagada ? 'is-paid' : '') + '">' + (estaPagada ? '$0.00' : ('$' + rest.toFixed(2))) + '</span>' +
                            '<details class="ep-row-menu">' +
                                '<summary class="ep-row-menu-btn" title="Opciones de deuda">⋯</summary>' +
                                '<div class="ep-row-menu-pop">' +
                                    '<button type="button" class="ep-row-menu-item is-danger" onclick="eliminarRegistroFinanzasUI(\'' + item.id + '\', \'deuda\')">🗑️ Eliminar</button>' +
                                '</div>' +
                            '</details>' +
                        '</div>' +
                    '</div>' +

                    // Fila 2: Chips limpios a todo el ancho (sin aplastarse en columnas angostas)
                    '<div class="deuda-card-meta-row">' +
                        badgeEstado +
                        '<span class="deuda-meta-pill">' + escaparHTML(item.categoria || 'Deuda') + '</span>' +
                        '<span class="deuda-meta-pill">' + textoFrecuenciaItem + '</span>' +
                        badgeMonedaOrigDeu +
                        badgeVencidaDeuda +
                    '</div>' +

                    // Barra de progreso limpia
                    '<div class="deuda-progress-block">' +
                        '<div class="deuda-progress-labels">' +
                            '<span>Pagado <strong style="color: #34d399;">$' + pagadoTotal.toFixed(2) + '</strong> (' + pct + '%)</span>' +
                            '<span>Total <strong>$' + precioTot.toFixed(2) + '</strong></span>' +
                        '</div>' +
                        '<div class="deuda-amort-bar">' +
                            '<div class="deuda-amort-fill" style="width: ' + pct + '%;"></div>' +
                        '</div>' +
                    '</div>' +

                    // Tira compacta de 3 datos clave (sin duplicar números)
                    '<div class="deuda-stats-strip">' +
                        '<div class="deuda-stat-cell">' +
                            '<span class="dmb-lbl">' + (esFlexible ? 'Abonado' : 'Cuota') + '</span>' +
                            '<span class="dmb-val" style="color: #38bdf8;">$' + (esFlexible ? totalAbonosLibSum : montoCuota).toFixed(2) + '</span>' +
                        '</div>' +
                        '<div class="deuda-stat-cell">' +
                            '<span class="dmb-lbl">Inicial</span>' +
                            '<span class="dmb-val" style="color: #34d399;">$' + ini.toFixed(2) + '</span>' +
                        '</div>' +
                        '<div class="deuda-stat-cell">' +
                            '<span class="dmb-lbl">Pendiente</span>' +
                            '<span class="dmb-val" style="color: ' + (estaPagada ? '#34d399' : '#f87171') + ';">$' + rest.toFixed(2) + '</span>' +
                        '</div>' +
                    '</div>' +

                    // Botón y panel del cronograma / historial de abonos
                    '<div style="margin-top: 9px;">' +
                        '<button type="button" id="btn-toggle-crono-' + item.id + '" class="btn-toggle-cronograma" data-show-lbl="' + escaparHTML(lblToggleShow) + '" data-hide-lbl="' + escaparHTML(lblToggleHide) + '" onclick="toggleCronogramaDeudaUI(\'' + item.id + '\')">' +
                            lblToggleShow +
                        '</button>' +
                        '<div id="cronograma-deuda-' + item.id + '" class="cronograma-cuotas-container" style="display: none;">' +
                            htmlCuotas +
                        '</div>' +
                    '</div>' +

                    // Acciones inferiores balanceadas
                    '<div class="deuda-card-actions-v2">' +
                        primaryActionHtml +
                        secondaryRowHtml +
                    '</div>' +
                '</div>';
            });

            html += '</div>';
            contDeudas.innerHTML = html;
        }
    }

    var pagadasPeriodo = 0;
    var pendientesPeriodo = 0;
    var activasCount = 0;
    deudas.forEach(function(d) {
        if (!d.pagada) activasCount++;
        (d.cuotas || []).forEach(function(c) {
            var montoC = Number(c.monto) || Number(d.montoCuota) || 0;
            if (c.pagada && !c.cubiertaPorAbono) {
                var fPagC = (c.fechaPago && typeof c.fechaPago === 'string') ? c.fechaPago.slice(0, 10) : (c.fecha || '');
                if (!coincideFn || coincideFn(null, fPagC)) {
                    pagadasPeriodo += montoC;
                }
            } else if (!c.pagada) {
                var falC = Math.max(0, montoC - (Number(c.montoAbonado) || 0));
                if (!coincideFn || coincideFn(null, c.fecha)) {
                    pendientesPeriodo += falC;
                }
            }
        });
        (d.abonosLibres || []).forEach(function(ab) {
            var fAb = (ab.fecha && typeof ab.fecha === 'string') ? ab.fecha.slice(0, 10) : '';
            if (!coincideFn || coincideFn(null, fAb)) {
                pagadasPeriodo += (Number(ab.montoUsd) || 0);
            }
        });
    });

    var totalDeuEl = document.getElementById('label-total-deudas') || document.getElementById('total-deudas-display');
    if (totalDeuEl) totalDeuEl.innerText = '$' + totPendientes.toFixed(2);
    var resDeuEl = document.getElementById('resumen-total-deudas');
    if (resDeuEl) resDeuEl.innerText = '$' + totPendientes.toFixed(2);

    // 3. Renderizar Total Obligatorio de la Quincena en Curso (excluye deudas flexibles "a tu ritmo")
    var boxQuincenaEl = document.getElementById('box-total-deudas-quincena');
    if (boxQuincenaEl) {
        function _infoQuincenaDeFecha(fechaIso) {
            if (!fechaIso || typeof fechaIso !== 'string' || fechaIso.length < 10) return null;
            var parts = fechaIso.slice(0, 10).split('-');
            var y = parseInt(parts[0], 10);
            var m = parseInt(parts[1], 10);
            var d = parseInt(parts[2], 10);
            if (isNaN(y) || isNaN(m) || isNaN(d) || m < 1 || m > 12) return null;
            var q = (d <= 15) ? 1 : 2;
            var meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
            var ultimoDia = new Date(y, m, 0).getDate();
            var rango = (q === 1) ? ('1–15 ' + meses[m - 1]) : ('16–' + ultimoDia + ' ' + meses[m - 1]);
            var corte = (q === 1) ? ('15 ' + meses[m - 1]) : (ultimoDia + ' ' + meses[m - 1]);
            return {
                key: y + '-' + String(m).padStart(2, '0') + '-Q' + q,
                rango: rango,
                corte: corte,
                etiqueta: 'Quincena ' + rango + ' ' + y
            };
        }

        if (todasCuotasPendientes.length === 0) {
            boxQuincenaEl.innerHTML = '';
        } else {
            var qActiva = _infoQuincenaDeFecha(todasCuotasPendientes[0].fecha);
            var cuotasQuincenaActiva = [];
            var qSiguiente = null;
            var totalQuincenaSiguiente = 0;
            var countQuincenaSiguiente = 0;

            todasCuotasPendientes.forEach(function(item) {
                var qi = _infoQuincenaDeFecha(item.fecha);
                if (!qi || !qActiva) return;
                if (qi.key === qActiva.key) {
                    cuotasQuincenaActiva.push(item);
                } else if (!qSiguiente) {
                    qSiguiente = qi;
                    totalQuincenaSiguiente += item.monto;
                    countQuincenaSiguiente++;
                } else if (qi.key === qSiguiente.key) {
                    totalQuincenaSiguiente += item.monto;
                    countQuincenaSiguiente++;
                }
            });

            var totalQuincenaActiva = cuotasQuincenaActiva.reduce(function(acc, c) { return acc + (Number(c.monto) || 0); }, 0);
            totalQuincenaActiva = Math.round(totalQuincenaActiva * 100) / 100;
            totalQuincenaSiguiente = Math.round(totalQuincenaSiguiente * 100) / 100;

            var desgloseHtml = cuotasQuincenaActiva.map(function(c) {
                return '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:11.5px; color:#cbd5e1; padding:3px 0; border-bottom:1px dashed rgba(255,255,255,0.06);">' +
                    '<span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">• ' + escaparHTML(c.deudaNombre) + ' <span style="color:#94a3b8; font-size:10.5px;">(Cuota ' + c.cuotaNum + '/' + c.totalCuotas + ')</span></span>' +
                    '<strong style="color:#fbbf24; white-space:nowrap; font-variant-numeric:tabular-nums;">$' + c.monto.toFixed(2) + '</strong>' +
                '</div>';
            }).join('');

            var sigHtml = qSiguiente
                ? '<div style="margin-top:8px; padding-top:7px; border-top:1px solid rgba(255,255,255,0.07); display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:11px; color:#94a3b8;">' +
                    '<span>📅 Siguiente (' + escaparHTML(qSiguiente.rango) + ' · ' + countQuincenaSiguiente + (countQuincenaSiguiente === 1 ? ' cuota' : ' cuotas') + '):</span>' +
                    '<strong style="color:#7dd3fc; font-variant-numeric:tabular-nums;">$' + totalQuincenaSiguiente.toFixed(2) + '</strong>' +
                  '</div>'
                : '';

            boxQuincenaEl.innerHTML =
                '<div style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.14) 0%, rgba(15, 23, 42, 0.92) 100%); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 14px; padding: 12px 14px; margin-bottom: 10px;">' +
                    '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">' +
                        '<div style="min-width:0;">' +
                            '<div style="font-size:11px; font-weight:800; color:#fbbf24; text-transform:uppercase; letter-spacing:0.4px;">📆 Total Quincena en Curso (' + escaparHTML(qActiva.rango) + ')</div>' +
                            '<div style="font-size:10.5px; color:#94a3b8; margin-top:2px;">' + cuotasQuincenaActiva.length + (cuotasQuincenaActiva.length === 1 ? ' cuota fija obligatoria' : ' cuotas fijas obligatorias') + ' · Excluye deudas a tu ritmo</div>' +
                        '</div>' +
                        '<div style="font-size:20px; font-weight:900; color:#fbbf24; white-space:nowrap; font-variant-numeric:tabular-nums;">$' + totalQuincenaActiva.toFixed(2) + '</div>' +
                    '</div>' +
                    '<div style="display:flex; flex-direction:column; gap:2px;">' + desgloseHtml + '</div>' +
                    sigHtml +
                '</div>';
        }
    }

    return {
        totPendientes: totPendientes,
        totPagadas: totPagadas,
        pagadasPeriodo: Math.round(pagadasPeriodo * 100) / 100,
        pendientesPeriodo: Math.round(pendientesPeriodo * 100) / 100,
        activasCount: activasCount
    };
}

function cambiarPeriodoFinanzas(periodo, omitirRender) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    var p = periodo || 'mes';
    window.ESTADO_FINANZAS.vistaQuincena = p;
    window.ESTADO_FINANZAS.reglaCorteCobro = 'auto';
    if (p !== 'mes') {
        window.ESTADO_FINANZAS.ultimaSemanaSeleccionada = p;
    }

    var btnMes = document.getElementById('btn-vista-mes');
    var btnSem = document.getElementById('btn-vista-semana-actual');
    if (btnMes) btnMes.classList.toggle('active', p === 'mes');
    if (btnSem) btnSem.classList.toggle('active', p !== 'mes');

    if (!omitirRender) {
        renderizarFinanzas(APP_STATE.finanzas);
    }
}

function navegarSemanaFinanzas(delta) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    var f = obtenerFechaMesFinanzas();
    var anio = f.getFullYear();
    var mes = f.getMonth();
    var semanas = calcularSemanasDelMes(anio, mes);
    if (!semanas.length) return;

    var vq = window.ESTADO_FINANZAS.vistaQuincena || 'mes';
    if (vq === 'mes') {
        var semDest = window.ESTADO_FINANZAS.ultimaSemanaSeleccionada || obtenerSemanaActualParaMes(anio, mes);
        if (!semanas.some(function(s) { return s.clave === semDest; })) {
            semDest = semanas[0].clave;
        }
        cambiarPeriodoFinanzas(semDest);
        return;
    }

    var idx = semanas.findIndex(function(s) { return s.clave === vq; });
    if (idx === -1) idx = 0;
    var nextIdx = idx + (Number(delta) || 0);

    if (nextIdx < 0) {
        window.ESTADO_FINANZAS.mesOffset = (window.ESTADO_FINANZAS.mesOffset || 0) - 1;
        var fPrev = obtenerFechaMesFinanzas();
        var semPrev = calcularSemanasDelMes(fPrev.getFullYear(), fPrev.getMonth());
        var ult = semPrev.length ? semPrev[semPrev.length - 1].clave : 'sem1';
        cambiarPeriodoFinanzas(ult);
        return;
    }

    if (nextIdx >= semanas.length) {
        window.ESTADO_FINANZAS.mesOffset = (window.ESTADO_FINANZAS.mesOffset || 0) + 1;
        var fNext = obtenerFechaMesFinanzas();
        var semNext = calcularSemanasDelMes(fNext.getFullYear(), fNext.getMonth());
        var pri = semNext.length ? semNext[0].clave : 'sem1';
        cambiarPeriodoFinanzas(pri);
        return;
    }

    cambiarPeriodoFinanzas(semanas[nextIdx].clave);
}

function toggleMesCompletoFinanzas() {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    var vq = window.ESTADO_FINANZAS.vistaQuincena || 'mes';
    if (vq === 'mes') {
        var f = obtenerFechaMesFinanzas();
        var semDest = window.ESTADO_FINANZAS.ultimaSemanaSeleccionada || obtenerSemanaActualParaMes(f.getFullYear(), f.getMonth());
        cambiarPeriodoFinanzas(semDest);
    } else {
        cambiarPeriodoFinanzas('mes');
    }
}

if (typeof window !== 'undefined') {
    window.navegarSemanaFinanzas = navegarSemanaFinanzas;
    window.toggleMesCompletoFinanzas = toggleMesCompletoFinanzas;
}

function eliminarRegistroFinanzasUI(id, tipo) {
    if (!APP_STATE.finanzas) return;
    if (tipo === 'ingreso' && Array.isArray(APP_STATE.finanzas.ingresos)) {
        var ingProtChk = APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === id; });
        if (ingProtChk && esIngresoFijoDeLabor(ingProtChk)) {
            if (typeof mostrarNotificacion === 'function') {
                mostrarNotificacion("🔒 Las entradas fijas vinculadas a Labores están protegidas y no se pueden eliminar.", "warning");
            } else {
                alert("🔒 Las entradas fijas vinculadas a Labores están protegidas y no se pueden eliminar.");
            }
            return;
        }
    }
    if (!confirm("¿Eliminar este registro financiero?")) return;

    var coleccionTombstone = "finanzas_" + (tipo === 'ingreso' ? 'ingresos' : (tipo === 'gasto' ? 'gastos' : (tipo === 'deuda' ? 'deudas' : 'metas')));
    if (typeof registrarTombstone === 'function') {
        registrarTombstone(coleccionTombstone, id);
    }

    var mesVistaDel = obtenerMesClaveVistaFinanzas();
    if (tipo === 'ingreso' && APP_STATE.finanzas.ingresos) {
        var ingObj = APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === id; });
        if (ingObj) {
            var esRecDelI = esItemRecurrenteMensualReal(ingObj, false);
            var estDelI = obtenerEstadoCobroIngresoEnMes(ingObj, mesVistaDel);
            if (estDelI.cobrado) {
                revertirTarjetasMovimientoFinanzas(ingObj, true, esRecDelI ? mesVistaDel : null);
            }
        }
        APP_STATE.finanzas.ingresos = APP_STATE.finanzas.ingresos.filter(function(x) { return x.id !== id; });
    } else if (tipo === 'gasto' && APP_STATE.finanzas.gastos) {
        var gasObj = APP_STATE.finanzas.gastos.find(function(x) { return x && x.id === id; });
        if (gasObj) {
            var esRecDelG = esItemRecurrenteMensualReal(gasObj, true);
            var estDelG = obtenerEstadoPagoGastoEnMes(gasObj, mesVistaDel);
            if (Array.isArray(estDelG.abonos) && estDelG.abonos.length > 0) {
                estDelG.abonos.forEach(function(ab) {
                    if (ab && ab.tarjetaId && ab.deltaNativo && typeof revertirMovimientoEnTarjeta === 'function') {
                        revertirMovimientoEnTarjeta(ab.tarjetaId, false, ab.deltaNativo, ab.deltaUsdRef, ab.id);
                    }
                });
            }
            if (estDelG.pagado) {
                revertirTarjetasMovimientoFinanzas(gasObj, false, esRecDelG ? mesVistaDel : null);
            }
            if (gasObj.esPrestamo && Array.isArray(APP_STATE.finanzas.ingresos)) {
                APP_STATE.finanzas.ingresos = APP_STATE.finanzas.ingresos.filter(function(ig) {
                    if (ig && ig.prestamoGastoId === gasObj.id && !ig.cobrado) {
                        if (typeof registrarTombstone === 'function') registrarTombstone('finanzas_ingresos', ig.id);
                        return false;
                    }
                    return true;
                });
            }
        }
        APP_STATE.finanzas.gastos = APP_STATE.finanzas.gastos.filter(function(x) { return x.id !== id; });
    } else if (tipo === 'deuda' && APP_STATE.finanzas.deudas) {
        APP_STATE.finanzas.deudas = APP_STATE.finanzas.deudas.filter(function(x) { return x.id !== id; });
    } else if (tipo === 'meta' && APP_STATE.finanzas.metas) {
        APP_STATE.finanzas.metas = APP_STATE.finanzas.metas.filter(function(x) { return x.id !== id; });
    }

    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
}

function alCambiarDatoGeneralFinanzas() {
    var inNom = document.getElementById('finanzas-input-nombre');
    var inMes = document.getElementById('finanzas-input-mes');
    var inObj = document.getElementById('finanzas-input-objetivo');

    var n = inNom ? inNom.value : "Gabriel Arias";
    var m = inMes ? inMes.value : "";
    var o = inObj ? inObj.value : "";

    if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
    APP_STATE.finanzas.cabecera = { nombre: n, mes: m, objetivo: o };
    MonarcaDB.save(APP_STATE);
}

function cambiarMesFinanzas(delta) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.mesOffset = (window.ESTADO_FINANZAS.mesOffset || 0) + delta;
    window.ESTADO_FINANZAS.reglaCorteCobro = 'auto';
    window.ESTADO_FINANZAS.calDiaSeleccionado = null;
    window.ESTADO_FINANZAS.calUltimoMovimiento = null;

    var fechaMes = obtenerFechaMesFinanzas();
    var anio = fechaMes.getFullYear();
    var mes = fechaMes.getMonth();
    var hoy = new Date();

    if (hoy.getFullYear() === anio && hoy.getMonth() === mes) {
        window.ESTADO_FINANZAS.vistaQuincena = obtenerSemanaActualParaMes(anio, mes);
    } else {
        var semanas = calcularSemanasDelMes(anio, mes);
        var existeSemana = semanas.some(function(s) { return s.clave === window.ESTADO_FINANZAS.vistaQuincena; });
        if (window.ESTADO_FINANZAS.vistaQuincena !== 'mes' && !existeSemana) {
            window.ESTADO_FINANZAS.vistaQuincena = 'sem1';
        }
    }

    renderizarFinanzas(APP_STATE.finanzas);
}

/* ==========================================================================
   MÓDULO: COMPARADOR DE AHORRO Y FRENO DE COMPRAS IMPULSIVAS
   ========================================================================== */

function escaparHTML(texto) {
    if (!texto) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function obtenerComparacionesAhorro() {
    if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
    if (!APP_STATE.finanzas.comparacionesAhorro || !Array.isArray(APP_STATE.finanzas.comparacionesAhorro)) {
        APP_STATE.finanzas.comparacionesAhorro = [];
    }
    return APP_STATE.finanzas.comparacionesAhorro;
}

function inicializarComparacionesAhorroPorDefecto() {
    if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
    if (!APP_STATE.finanzas.comparacionesAhorro || !Array.isArray(APP_STATE.finanzas.comparacionesAhorro)) {
        APP_STATE.finanzas.comparacionesAhorro = [];
    }
    // Si la lista está vacía y nunca se ha inicializado, sugerir artículos de alto valor iniciales
    if (APP_STATE.finanzas.comparacionesAhorro.length === 0 && !localStorage.getItem('monarca_comparaciones_init')) {
        APP_STATE.finanzas.comparacionesAhorro = [
            { id: 'COMP-1', nombre: '1 Libro de Crecimiento Personal', precio: 15, fecha: new Date().toISOString() },
            { id: 'COMP-2', nombre: '1 Mes de Gimnasio / Salud', precio: 25, fecha: new Date().toISOString() },
            { id: 'COMP-3', nombre: 'Curso o Certificación Profesional', precio: 45, fecha: new Date().toISOString() },
            { id: 'COMP-4', nombre: 'Zapatos o Ropa de Alta Calidad', precio: 70, fecha: new Date().toISOString() }
        ];
        localStorage.setItem('monarca_comparaciones_init', 'true');
        MonarcaDB.save(APP_STATE);
    }
}

function abrirModalComparadorAhorro() {
    inicializarComparacionesAhorroPorDefecto();
    var modal = document.getElementById('modal-comparador-ahorro');
    if (!modal) return;
    modal.style.display = 'flex';
    renderizarListaComparadorAhorro();
    var inNom = document.getElementById('input-comparador-nombre');
    if (inNom) {
        inNom.value = '';
        setTimeout(function() { inNom.focus(); }, 120);
    }
    var inPre = document.getElementById('input-comparador-precio');
    if (inPre) inPre.value = '';
}

function cerrarModalComparadorAhorro() {
    var modal = document.getElementById('modal-comparador-ahorro');
    if (modal) modal.style.display = 'none';
}

function renderizarListaComparadorAhorro() {
    var lista = obtenerComparacionesAhorro();
    var contenedor = document.getElementById('lista-items-comparador-ahorro');
    var badgeTotal = document.getElementById('badge-total-comparador-ahorro');
    if (badgeTotal) badgeTotal.textContent = lista.length + (lista.length === 1 ? ' artículo' : ' artículos');
    if (!contenedor) return;

    if (lista.length === 0) {
        contenedor.innerHTML = '<div style="text-align: center; padding: 26px 14px; color: #94a3b8; background: #0c101a; border: 1px dashed rgba(255, 255, 255, 0.12); border-radius: 12px;">' +
            '<div style="font-size: 26px; margin-bottom: 6px;">⚖️</div>' +
            '<div style="font-weight: 700; color: #f8fafc; font-size: 13.5px; margin-bottom: 4px;">Tu lista de comparaciones está vacía</div>' +
            '<div style="font-size: 12px; line-height: 1.4; max-width: 340px; margin: 0 auto; color: #94a3b8;">' +
            'Agrega cosas deseadas con sus precios. Cada vez que vayas a registrar un gasto, el sistema te recordará qué podrías comprar con ese mismo dinero para frenar el impulso.' +
            '</div>' +
        '</div>';
        return;
    }

    var html = '<div style="display: flex; flex-direction: column; gap: 8px;">';
    var ordenados = lista.slice().sort(function(a, b) { return Number(b.precio) - Number(a.precio); });

    ordenados.forEach(function(item) {
        var precioNum = Number(item.precio) || 0;
        html += '<div class="comparacion-item-card">' +
            '<div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;">' +
                '<span style="font-size: 18px; flex-shrink: 0;">🎯</span>' +
                '<div style="min-width: 0; flex: 1;">' +
                    '<div style="font-weight: 700; font-size: 13px; color: #f8fafc; word-break: break-word;">' + escaparHTML(item.nombre) + '</div>' +
                    '<div style="font-size: 11px; color: #94a3b8;">Meta / Alternativa de valor</div>' +
                '</div>' +
            '</div>' +
            '<div style="display: flex; align-items: center; gap: 10px; flex-shrink: 0;">' +
                '<span class="freno-impulso-precio-tag">$' + precioNum.toFixed(2) + '</span>' +
                '<button type="button" class="btn-eliminar-item-comp" onclick="eliminarItemComparacionAhorro(\'' + item.id + '\')" title="Eliminar de la lista">✕</button>' +
            '</div>' +
        '</div>';
    });

    html += '</div>';
    contenedor.innerHTML = html;
}

function agregarItemComparacionAhorro() {
    var inNom = document.getElementById('input-comparador-nombre');
    var inPre = document.getElementById('input-comparador-precio');
    var nom = inNom ? inNom.value.trim() : '';
    var pre = inPre ? parseFloat(inPre.value) : 0;

    if (!nom) {
        alert('Ingresa el nombre del artículo o deseo de valor (ej: "Libro de hábitos", "Curso online", "Zapatillas").');
        if (inNom) inNom.focus();
        return;
    }
    if (isNaN(pre) || pre <= 0) {
        alert('Ingresa un precio válido mayor a 0 (ej: 25.00).');
        if (inPre) inPre.focus();
        return;
    }

    var nuevo = {
        id: 'COMP-' + Date.now(),
        nombre: nom,
        precio: Math.round(pre * 100) / 100,
        fecha: new Date().toISOString()
    };

    var lista = obtenerComparacionesAhorro();
    lista.push(nuevo);
    MonarcaDB.save(APP_STATE);

    if (inNom) inNom.value = '';
    if (inPre) inPre.value = '';
    renderizarListaComparadorAhorro();

    // Actualizar previsualización en caso de que algún modal esté abierto con monto
    var inMontoGasto = document.getElementById('modal-gasto-monto');
    if (inMontoGasto && inMontoGasto.value) alCambiarMontoGastoModal(inMontoGasto.value);
    var inMontoAsist = document.getElementById('asistente-fin-monto');
    if (inMontoAsist && inMontoAsist.value && typeof alCambiarMontoAsistenteFinanza === 'function') {
        alCambiarMontoAsistenteFinanza(inMontoAsist.value);
    }
}

function eliminarItemComparacionAhorro(id) {
    if (!confirm('¿Deseas eliminar este artículo de la lista de comparaciones?')) return;
    var lista = obtenerComparacionesAhorro();
    var idx = lista.findIndex(function(it) { return it.id === id; });
    if (idx !== -1) {
        lista.splice(idx, 1);
        if (typeof registrarTombstone === 'function') registrarTombstone('finanzas_comparacionesAhorro', id);
        MonarcaDB.save(APP_STATE);
        renderizarListaComparadorAhorro();

        var inMontoGasto = document.getElementById('modal-gasto-monto');
        if (inMontoGasto && inMontoGasto.value) alCambiarMontoGastoModal(inMontoGasto.value);
        var inMontoAsist = document.getElementById('asistente-fin-monto');
        if (inMontoAsist && inMontoAsist.value && typeof alCambiarMontoAsistenteFinanza === 'function') {
            alCambiarMontoAsistenteFinanza(inMontoAsist.value);
        }
    }
}

/**
 * Analiza el monto del gasto contra las comparaciones de ahorro del usuario
 * y genera una respuesta reflexiva anti-impulso.
 */
function calcularComparacionFrenoImpulso(monto) {
    var lista = obtenerComparacionesAhorro();
    if (lista.length === 0) {
        return {
            tipo: 'vacio',
            html: '<div class="freno-impulso-box">' +
                '<div class="freno-impulso-hdr">' +
                    '<span class="freno-impulso-tag">💡 FRENO DE IMPULSO</span>' +
                    '<button type="button" class="btn-link-freno-config" onclick="abrirModalComparadorAhorro()">+ Configurar Comparador</button>' +
                '</div>' +
                '<div class="freno-impulso-body">' +
                    '¿Vale la pena gastar <strong>$' + monto.toFixed(2) + '</strong>? ' +
                    '<span style="color: #94a3b8;">Agrega deseos o metas en el <strong>Comparador de Ahorro</strong> para que veas qué podrías comprar en su lugar por este mismo valor.</span>' +
                '</div>' +
            '</div>'
        };
    }

    // 1. Buscar coincidencia exacta
    var exacto = lista.find(function(it) { return Math.abs(Number(it.precio) - monto) < 0.01; });
    if (exacto) {
        return {
            tipo: 'exacto',
            html: '<div class="freno-impulso-box freno-alerta">' +
                '<div class="freno-impulso-hdr">' +
                    '<span class="freno-impulso-tag">🛑 FRENO DE IMPULSO · ¿VALE LA PENA?</span>' +
                    '<button type="button" class="btn-link-freno-config" onclick="abrirModalComparadorAhorro()">Ver Lista</button>' +
                '</div>' +
                '<div class="freno-impulso-body">' +
                    'Por este mismo valor de <strong class="freno-resaltado-monto">$' + monto.toFixed(2) + '</strong> podrías comprar en su lugar:' +
                    '<div class="freno-impulso-destacado">' +
                        '<span class="freno-destacado-icono">🎯</span>' +
                        '<span class="freno-destacado-nombre">' + escaparHTML(exacto.nombre) + '</span>' +
                        '<span class="freno-destacado-precio">$' + Number(exacto.precio).toFixed(2) + '</span>' +
                    '</div>' +
                    '<div class="freno-impulso-consejo">¿Prefieres este gasto pasajero o avanzar en tu adquisición real?</div>' +
                '</div>' +
            '</div>'
        };
    }

    // 2. Si el monto es mayor o igual al precio de algún artículo
    var alcanzables = lista.filter(function(it) { return Number(it.precio) <= monto; })
                           .sort(function(a, b) { return Number(b.precio) - Number(a.precio); });

    if (alcanzables.length > 0) {
        var mejor = alcanzables[0]; // El de mayor valor que puede comprar
        var precioMejor = Number(mejor.precio);
        var cantidad = Math.floor(monto / precioMejor);
        var sobrante = monto - (cantidad * precioMejor);

        var textoCantidad = cantidad === 1 ? '1x ' + escaparHTML(mejor.nombre) : cantidad + 'x ' + escaparHTML(mejor.nombre);
        var detalle = cantidad === 1 
            ? ('$' + precioMejor.toFixed(2) + (sobrante >= 0.5 ? ' <span style="color:#10b981;">(¡y aún te sobrarían $' + sobrante.toFixed(2) + '!)</span>' : ''))
            : ('$' + precioMejor.toFixed(2) + ' c/u' + (sobrante >= 0.5 ? ' <span style="color:#10b981;">(¡y te sobran $' + sobrante.toFixed(2) + '!)</span>' : ''));

        var otroTexto = '';
        if (alcanzables.length > 1 && alcanzables[1].id !== mejor.id) {
            var otro = alcanzables[1];
            var cantOtro = Math.floor(monto / Number(otro.precio));
            otroTexto = '<div class="freno-impulso-alt">O también equivale a: <strong>' + cantOtro + 'x ' + escaparHTML(otro.nombre) + '</strong> ($' + Number(otro.precio).toFixed(2) + ' c/u)</div>';
        }

        return {
            tipo: 'alcanzable',
            html: '<div class="freno-impulso-box freno-alerta">' +
                '<div class="freno-impulso-hdr">' +
                    '<span class="freno-impulso-tag">🛑 FRENO DE IMPULSO · ¿VALE LA PENA?</span>' +
                    '<button type="button" class="btn-link-freno-config" onclick="abrirModalComparadorAhorro()">Ver Lista</button>' +
                '</div>' +
                '<div class="freno-impulso-body">' +
                    'Con estos <strong class="freno-resaltado-monto">$' + monto.toFixed(2) + '</strong> podrías comprar en su lugar:' +
                    '<div class="freno-impulso-destacado">' +
                        '<span class="freno-destacado-icono">🎯</span>' +
                        '<span class="freno-destacado-nombre">' + textoCantidad + '</span>' +
                        '<span class="freno-destacado-precio">' + detalle + '</span>' +
                    '</div>' +
                    otroTexto +
                    '<div class="freno-impulso-consejo">¿Es indispensable este gasto o prefieres guardar el dinero para tus metas?</div>' +
                '</div>' +
            '</div>'
        };
    }

    // 3. Si el monto es menor que todos los artículos de la lista
    var menor = lista.slice().sort(function(a, b) { return Number(a.precio) - Number(b.precio); })[0];
    var precioMenor = Number(menor.precio);
    var pct = Math.min(99, Math.round((monto / precioMenor) * 100));

    return {
        tipo: 'meta-parcial',
        html: '<div class="freno-impulso-box freno-alerta">' +
            '<div class="freno-impulso-hdr">' +
                '<span class="freno-impulso-tag">🛑 FRENO DE IMPULSO · ¿VALE LA PENA?</span>' +
                '<button type="button" class="btn-link-freno-config" onclick="abrirModalComparadorAhorro()">Ver Lista</button>' +
            '</div>' +
            '<div class="freno-impulso-body">' +
                'Con estos <strong class="freno-resaltado-monto">$' + monto.toFixed(2) + '</strong> ya cubrirías el <strong style="color: #38bdf8;">' + pct + '%</strong> de:' +
                '<div class="freno-impulso-destacado">' +
                    '<span class="freno-destacado-icono">🎯</span>' +
                    '<span class="freno-destacado-nombre">' + escaparHTML(menor.nombre) + '</span>' +
                    '<span class="freno-destacado-precio">$' + precioMenor.toFixed(2) + '</span>' +
                '</div>' +
                '<div class="freno-impulso-progreso-bar"><div class="freno-impulso-progreso-fill" style="width: ' + pct + '%;"></div></div>' +
                '<div class="freno-impulso-consejo">Si evitas este gasto menor, ¡estarás mucho más cerca de comprarlo!</div>' +
            '</div>' +
        '</div>'
    };
}

function actualizarComparadorFrenoGasto(val, contenedorId) {
    var contenedor = document.getElementById(contenedorId);
    if (!contenedor) return;

    var monto = parseFloat(val);
    if (isNaN(monto) || monto <= 0) {
        contenedor.style.display = 'none';
        contenedor.innerHTML = '';
        return;
    }

    var res = calcularComparacionFrenoImpulso(monto);
    contenedor.innerHTML = res.html;
    contenedor.style.display = 'block';
}

var _MONARCA_SYNC_CALC_GASTO = false;

function alCambiarMontoGastoModal(val) {
    var inM = document.getElementById('modal-gasto-monto');
    var selMon = document.getElementById('modal-gasto-moneda');
    var selTasa = document.getElementById('modal-gasto-tasa-tipo');
    var prev = document.getElementById('modal-gasto-conv-preview');
    var mon = selMon ? selMon.value : 'USD';
    var tasaModo = selTasa ? selTasa.value : 'bcv';

    var itemsCalc = (typeof leerDesgloseItemsModalGasto === 'function') ? leerDesgloseItemsModalGasto() : [];
    var tieneItemsConMonto = itemsCalc.some(function(it) { return it && it.monto > 0; });
    var tieneItemsVes = itemsCalc.some(function(it) { return it && it.monto > 0 && it.moneda === 'VES'; });

    if (val === undefined && !_MONARCA_SYNC_CALC_GASTO && tieneItemsConMonto && MONARCA_CALC_GASTO_MODO === 'items') {
        _MONARCA_SYNC_CALC_GASTO = true;
        try {
            recalcularMiniCalcGastoUI(true);
        } finally {
            _MONARCA_SYNC_CALC_GASTO = false;
        }
        return;
    }

    var rawVal = (val !== undefined && val !== null && val !== '') ? parseFloat(val) : (inM ? parseFloat(inM.value) : 0);
    if (isNaN(rawVal)) rawVal = 0;
    if (selTasa) selTasa.style.display = (mon === 'VES' || tieneItemsVes) ? 'block' : 'none';

    var conv = convertirMontoFinanzasAUsd(rawVal, mon, tasaModo);
    if (prev) {
        if (rawVal > 0 && mon === 'VES') {
            prev.style.display = 'block';
            prev.innerHTML = conv.valido
                ? ('Equivale a <strong style="color:#f87171;">$' + conv.usd.toFixed(2) + ' USD</strong> (Tasa ' + escaparHTML(conv.tasaLabel) + ': ' + Number(conv.tasaUsada).toFixed(2) + ')')
                : '⚠️ No hay tasa cargada en caché para convertir Bs. a $.';
        } else if (rawVal > 0 && mon === 'USD' && conv.tasaUsada > 0) {
            prev.style.display = 'block';
            prev.innerHTML = 'Se mantiene en <strong style="color:#f87171;">$' + conv.usd.toFixed(2) + ' USD</strong> · Ref. ' + formatearTasaBsDisplay(conv.bs, 2) + ' (' + escaparHTML(conv.tasaLabel) + ').';
        } else {
            prev.style.display = 'none';
        }
    }

    var selCatG = document.getElementById('modal-gasto-categoria');
    var esPresG = selCatG && esCategoriaPrestamoNombre(selCatG.value);
    var usdParaFreno = (!esPresG && conv.valido) ? conv.usd : 0;
    actualizarComparadorFrenoGasto(usdParaFreno, 'contenedor-freno-impulso-modal-gasto');
    if (typeof actualizarResumenPartesPrestamoUI === 'function') {
        actualizarResumenPartesPrestamoUI();
    }
}

/* ==========================================================================
   MÓDULO: CALENDARIO CRONOLÓGICO DE COBROS Y PAGOS (FINANZAS)
   ========================================================================== */

function cambiarSeccionFinanzas(seccion, omitirRender) {
    if (seccion === 'reparticion' && typeof cambiarVista === 'function') {
        cambiarVista('vista-reparticion');
        return;
    }
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    var esAliasCal = (seccion === 'calendario');
    var validos = ['panel', 'movimientos', 'planificacion', 'tarjetas'];
    var destino = esAliasCal ? 'planificacion' : (validos.indexOf(seccion) !== -1 ? seccion : 'panel');
    window.ESTADO_FINANZAS.seccionActiva = destino;
    if (esAliasCal) {
        window.ESTADO_FINANZAS.subtabPlanificacion = 'calendario';
    }

    var tabPanel = document.getElementById('tab-finanzas-panel');
    var tabMov = document.getElementById('tab-finanzas-movimientos');
    var tabPlan = document.getElementById('tab-finanzas-planificacion');
    var tabTarj = document.getElementById('tab-finanzas-tarjetas');

    var vistaPanel = document.getElementById('vista-finanzas-panel');
    var vistaMov = document.getElementById('vista-finanzas-movimientos');
    var vistaPlan = document.getElementById('vista-finanzas-planificacion');
    var vistaTarj = document.getElementById('vista-finanzas-tarjetas');
    var barraPeriodo = document.getElementById('quincena-selector-bar');

    if (tabPanel) tabPanel.classList.toggle('active', destino === 'panel');
    if (tabMov) tabMov.classList.toggle('active', destino === 'movimientos');
    if (tabPlan) tabPlan.classList.toggle('active', destino === 'planificacion');
    if (tabTarj) tabTarj.classList.toggle('active', destino === 'tarjetas');

    var activeTabEl = destino === 'panel' ? tabPanel
        : destino === 'movimientos' ? tabMov
        : destino === 'planificacion' ? tabPlan
        : tabTarj;
    var navRail = document.getElementById('finanzas-secciones-nav');
    if (activeTabEl && navRail && navRail.scrollWidth > navRail.clientWidth) {
        var targetLeft = activeTabEl.offsetLeft - (navRail.clientWidth - activeTabEl.offsetWidth) / 2;
        navRail.scrollLeft = Math.max(0, targetLeft);
    }

    if (vistaPanel) vistaPanel.style.display = destino === 'panel' ? 'block' : 'none';
    if (vistaMov) vistaMov.style.display = destino === 'movimientos' ? 'block' : 'none';
    if (vistaPlan) vistaPlan.style.display = destino === 'planificacion' ? 'block' : 'none';
    if (vistaTarj) vistaTarj.style.display = destino === 'tarjetas' ? 'block' : 'none';

    if (barraPeriodo) {
        barraPeriodo.style.display = (destino === 'panel' || destino === 'movimientos') ? 'flex' : 'none';
    }

    if (destino === 'planificacion') {
        var subDest = window.ESTADO_FINANZAS.subtabPlanificacion || 'cola';
        cambiarSubtabPlanificacionFin(subDest, !!omitirRender);
    } else if (!omitirRender && destino === 'tarjetas' && typeof renderizarTarjetasFinanzas === 'function') {
        renderizarTarjetasFinanzas();
    } else if (!omitirRender && destino === 'panel' && typeof renderizarFinanzas === 'function') {
        renderizarFinanzas(APP_STATE.finanzas);
    }
}

function cambiarSubtabPlanificacionFin(subtab, omitirRender) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    var sub = (subtab === 'deudas' || subtab === 'metas' || subtab === 'calendario') ? subtab : 'cola';
    window.ESTADO_FINANZAS.subtabPlanificacion = sub;

    var btnCola = document.getElementById('subtab-plan-cola');
    var btnDeu = document.getElementById('subtab-plan-deudas');
    var btnMet = document.getElementById('subtab-plan-metas');
    var btnCal = document.getElementById('subtab-plan-calendario');
    var vCola = document.getElementById('plan-subvista-cola');
    var vDeu = document.getElementById('plan-subvista-deudas');
    var vMet = document.getElementById('plan-subvista-metas');
    var vCal = document.getElementById('plan-subvista-calendario');

    if (btnCola) btnCola.classList.toggle('active', sub === 'cola');
    if (btnDeu) btnDeu.classList.toggle('active', sub === 'deudas');
    if (btnMet) btnMet.classList.toggle('active', sub === 'metas');
    if (btnCal) btnCal.classList.toggle('active', sub === 'calendario');
    if (vCola) vCola.style.display = sub === 'cola' ? 'block' : 'none';
    if (vDeu) vDeu.style.display = sub === 'deudas' ? 'block' : 'none';
    if (vMet) vMet.style.display = sub === 'metas' ? 'block' : 'none';
    if (vCal) vCal.style.display = sub === 'calendario' ? 'block' : 'none';

    if (!omitirRender) {
        if (sub === 'cola' && typeof renderizarPlanificacionFinanzas === 'function') {
            renderizarPlanificacionFinanzas();
        } else if (sub === 'calendario' && typeof renderizarCalendarioFinanzas === 'function') {
            renderizarCalendarioFinanzas();
        }
    }
}
if (typeof window !== 'undefined') {
    window.cambiarSeccionFinanzas = cambiarSeccionFinanzas;
    window.cambiarSubtabPlanificacionFin = cambiarSubtabPlanificacionFin;
}

function obtenerClaveFechaISOFinanzas(anio, mes, dia) {
    return anio + '-' + String(mes + 1).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
}

function obtenerHoyISOFinanzas() {
    var d = new Date();
    return obtenerClaveFechaISOFinanzas(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Recolecta todos los cobros (ingresos) y pagos (gastos + cuotas de deudas) aplicables al mes dado.
 */
function resolverOcurrenciasFinanzasMes(fin, anio, mes) {
    var f = fin || (APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    sanearDatosFinanzasRecurrentesYCategorias(f);
    var mesClave = anio + '-' + String(mes + 1).padStart(2, '0');
    var totalDiasMes = new Date(anio, mes + 1, 0).getDate();
    var hoyISO = obtenerHoyISOFinanzas();

    var diasMap = {};
    for (var d = 1; d <= totalDiasMes; d++) {
        diasMap[obtenerClaveFechaISOFinanzas(anio, mes, d)] = {
            fecha: obtenerClaveFechaISOFinanzas(anio, mes, d),
            dia: d,
            cobros: [],
            pagos: [],
            totCobros: 0,
            totPagos: 0,
            pendCobros: 0,
            pendPagos: 0
        };
    }

    function agregarEnDia(fechaISO, entrada) {
        if (!fechaISO || !diasMap[fechaISO]) return;
        var bucket = diasMap[fechaISO];
        if (entrada.clase === 'cobro') {
            bucket.cobros.push(entrada);
            bucket.totCobros += entrada.monto;
            if (!entrada.completado) bucket.pendCobros += entrada.monto;
        } else {
            bucket.pagos.push(entrada);
            bucket.totPagos += entrada.monto;
            if (!entrada.completado) bucket.pendPagos += entrada.monto;
        }
    }

    function expandirItemRecurrenteOFijo(item, esRecurrente, construirEntrada, esGastoFlag) {
        if (esRecurrente) {
            var excMap = (item.excepcionesMes && typeof item.excepcionesMes === 'object') ? item.excepcionesMes : null;
            var movedIntoHere = false;
            if (excMap) {
                Object.keys(excMap).forEach(function(mesOrigKey) {
                    var fechaDest = excMap[mesOrigKey];
                    if (typeof fechaDest === 'string' && fechaDest.slice(0, 7) === mesClave) {
                        movedIntoHere = true;
                        var diaDest = parseInt(fechaDest.slice(8, 10), 10) || 1;
                        agregarEnDia(fechaDest.slice(0, 10), construirEntrada(fechaDest.slice(0, 10), diaDest, true, mesOrigKey));
                    }
                });
            }
            var movedOutOfHere = (excMap && typeof excMap[mesClave] === 'string' && excMap[mesClave].length >= 7 && excMap[mesClave].slice(0, 7) !== mesClave);
            if (!movedIntoHere && !movedOutOfHere && (!excMap || !excMap[mesClave])) {
                var diaBase = Math.min(Math.max(1, parseInt(item.dia, 10) || 15), totalDiasMes);
                var fechaBase = obtenerClaveFechaISOFinanzas(anio, mes, diaBase);
                agregarEnDia(fechaBase, construirEntrada(fechaBase, diaBase, false, mesClave));
            }
        } else {
            var infoNoRec = resolverFechaMovEnMesFinanzas(item, !!esGastoFlag, anio, mes);
            if (infoNoRec.aplica && infoNoRec.fechaISO && infoNoRec.fechaISO.slice(0, 7) === mesClave) {
                var diaEx = parseInt(infoNoRec.fechaISO.slice(8, 10), 10) || 1;
                agregarEnDia(infoNoRec.fechaISO, construirEntrada(infoNoRec.fechaISO, diaEx, false, mesClave));
            }
        }
    }

    // 1. Cobros (Ingresos)
    (f.ingresos || []).forEach(function(item) {
        var info = clasificarOrigenIngreso(item);
        var monto = Number(item.monto) || 0;
        var estCobCal = obtenerEstadoCobroIngresoEnMes(item, mesClave);
        var cobrado = !!estCobCal.cobrado;
        var montoMostrar = (cobrado && estCobCal.montoCobrado !== undefined && estCobCal.montoCobrado !== null && estCobCal.montoCobrado !== "")
            ? Number(estCobCal.montoCobrado)
            : monto;
        var esRecurrente = esItemRecurrenteMensualReal(item, false);

        expandirItemRecurrenteOFijo(item, esRecurrente, function(fechaDest, diaDest, esExcepcion, mesOrigKey) {
            return {
                clase: 'cobro',
                origen: 'ingreso',
                id: item.id,
                cuotaNum: null,
                titulo: item.fuente || item.concepto || item.nombre || item.descripcion || 'Entrada de Ingreso',
                icono: info.icono || '💵',
                categoriaTxt: item.ventaId ? (item.cuotaId ? 'Crédito Almacén' : 'Venta Almacén') : info.nombreOrigen,
                monto: montoMostrar,
                completado: cobrado,
                vencida: !cobrado && fechaDest < hoyISO,
                fecha: fechaDest,
                dia: diaDest,
                diaRegla: Number(item.dia) || diaDest,
                esRecurrente: esRecurrente,
                esExcepcion: esExcepcion,
                mesOrigenRegla: mesOrigKey,
                esCreditoAlmacen: !!(item.ventaId && item.cuotaId)
            };
        }, false);
    });

    // 2. Pagos (Gastos Programados y Ocasionales)
    (f.gastos || []).forEach(function(item) {
        var monto = Number(item.monto) || 0;
        var estPagCal = obtenerEstadoPagoGastoEnMes(item, mesClave);
        var pagado = !!estPagCal.pagado;
        var esRecurrente = esItemRecurrenteMensualReal(item, true);

        expandirItemRecurrenteOFijo(item, esRecurrente, function(fechaDest, diaDest, esExcepcion, mesOrigKey) {
            return {
                clase: 'pago',
                origen: 'gasto',
                id: item.id,
                cuotaNum: null,
                titulo: item.concepto || 'Gasto',
                icono: item.tipo === 'ocasional' ? '⚡' : '💳',
                categoriaTxt: item.categoria || 'Gasto',
                monto: monto,
                completado: pagado,
                vencida: !pagado && fechaDest < hoyISO,
                fecha: fechaDest,
                dia: diaDest,
                diaRegla: Number(item.dia) || diaDest,
                esRecurrente: esRecurrente,
                esExcepcion: esExcepcion,
                mesOrigenRegla: mesOrigKey
            };
        }, true);
    });

    // 3. Pagos de Cuotas de Deudas (omitiendo flexibles a tu ritmo)
    (f.deudas || []).forEach(function(deuda) {
        normalizarDeuda(deuda);
        if (deuda.esFlexible || deuda.tipoFrecuencia === 'libre') return;
        (deuda.cuotas || []).forEach(function(c) {
            if (!c.fecha || typeof c.fecha !== 'string' || c.fecha.slice(0, 7) !== mesClave) return;
            var fechaC = c.fecha.slice(0, 10);
            var diaC = parseInt(fechaC.slice(8, 10), 10) || 1;
            var montoC = Number(c.monto) || Number(deuda.montoCuota) || 0;
            agregarEnDia(fechaC, {
                clase: 'pago',
                origen: 'deuda_cuota',
                id: deuda.id,
                cuotaNum: c.num,
                totalCuotas: deuda.cuotasTotal,
                titulo: deuda.nombre + ' · Cuota #' + c.num + '/' + deuda.cuotasTotal,
                icono: deuda.iconoCategoria || '🛡️',
                categoriaTxt: deuda.categoria || 'Deuda',
                monto: montoC,
                completado: !!c.pagada,
                vencida: !c.pagada && fechaC < hoyISO,
                fecha: fechaC,
                dia: diaC,
                diaRegla: diaC,
                esRecurrente: false,
                esExcepcion: !!c.reprogramada,
                mesOrigenRegla: mesClave
            });
        });
    });

    // Calcular totales y días pico del mes
    var totalCobrosMes = 0;
    var totalPagosMes = 0;
    var countCobrosMes = 0;
    var countPagosMes = 0;
    var totalCobrosPendMes = 0;
    var totalPagosPendMes = 0;
    var countPendientesMes = 0;
    var diasConActividad = [];

    var maxCobroMonto = 0;
    var maxPagoMonto = 0;

    Object.keys(diasMap).sort().forEach(function(key) {
        var b = diasMap[key];
        totalCobrosMes += b.totCobros;
        totalPagosMes += b.totPagos;
        countCobrosMes += b.cobros.length;
        countPagosMes += b.pagos.length;
        totalCobrosPendMes += b.pendCobros;
        totalPagosPendMes += b.pendPagos;

        b.cobros.forEach(function(c) { if (!c.completado) countPendientesMes++; });
        b.pagos.forEach(function(p) { if (!p.completado) countPendientesMes++; });

        if (b.totCobros > maxCobroMonto) maxCobroMonto = b.totCobros;
        if (b.totPagos > maxPagoMonto) maxPagoMonto = b.totPagos;

        if (b.cobros.length > 0 || b.pagos.length > 0) {
            diasConActividad.push(b);
        }
    });

    var peakCobroDia = null;
    if (maxCobroMonto > 0) {
        var ordenCobros = diasConActividad.filter(function(b) { return b.cobros.length > 0; }).slice().sort(function(a, b) {
            return (b.totCobros - a.totCobros) || (b.cobros.length - a.cobros.length) || (a.dia - b.dia);
        });
        if (ordenCobros.length > 0) peakCobroDia = ordenCobros[0];
    }

    var peakPagoDia = null;
    if (maxPagoMonto > 0) {
        var ordenPagos = diasConActividad.filter(function(b) { return b.pagos.length > 0; }).slice().sort(function(a, b) {
            return (b.totPagos - a.totPagos) || (b.pagos.length - a.pagos.length) || (a.dia - b.dia);
        });
        if (ordenPagos.length > 0) peakPagoDia = ordenPagos[0];
    }

    return {
        mesClave: mesClave,
        totalDiasMes: totalDiasMes,
        diasMap: diasMap,
        diasConActividad: diasConActividad,
        totalCobrosMes: totalCobrosMes,
        totalPagosMes: totalPagosMes,
        countCobrosMes: countCobrosMes,
        countPagosMes: countPagosMes,
        totalCobrosPendMes: totalCobrosPendMes,
        totalPagosPendMes: totalPagosPendMes,
        countPendientesMes: countPendientesMes,
        maxCobroMonto: maxCobroMonto,
        maxPagoMonto: maxPagoMonto,
        peakCobroDia: peakCobroDia,
        peakPagoDia: peakPagoDia
    };
}

function actualizarBadgeCalendarioFinanzas(fin, anio, mes) {
    var badge = document.getElementById('badge-cal-fin-pendientes');
    if (!badge) return;
    var resumen = resolverOcurrenciasFinanzasMes(fin, anio, mes);
    if (resumen.countPendientesMes > 0) {
        badge.innerText = resumen.countPendientesMes;
        badge.style.display = 'inline-flex';
    } else {
        badge.style.display = 'none';
    }
}

function filtrarMovimientosBucketFin(bucket, filtro) {
    if (!bucket) return { cobros: [], pagos: [] };
    var cList = bucket.cobros.slice();
    var pList = bucket.pagos.slice();
    if (filtro === 'cobros') pList = [];
    else if (filtro === 'pagos') cList = [];
    else if (filtro === 'pendientes') {
        cList = cList.filter(function(x) { return !x.completado; });
        pList = pList.filter(function(x) { return !x.completado; });
    }
    // Pendientes primero, completados al final
    cList.sort(function(a, b) { return (a.completado === b.completado) ? 0 : (a.completado ? 1 : -1); });
    pList.sort(function(a, b) { return (a.completado === b.completado) ? 0 : (a.completado ? 1 : -1); });
    return { cobros: cList, pagos: pList };
}

function seleccionarDiaCalFinanzas(fechaISO) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.calDiaSeleccionado = fechaISO;
    renderizarCalendarioFinanzas();
}

function cambiarFiltroCalFinanzas(filtro) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.calFiltroTipo = filtro || 'todos';
    renderizarCalendarioFinanzas();
}

function irADiaCalFinanzas(fechaISO) {
    if (!fechaISO || fechaISO.length < 10) return;
    var partes = fechaISO.split('-');
    var anioDest = parseInt(partes[0], 10);
    var mesDest = parseInt(partes[1], 10) - 1;
    var hoy = new Date();
    var diffMeses = (anioDest - hoy.getFullYear()) * 12 + (mesDest - hoy.getMonth());

    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.mesOffset = diffMeses;
    window.ESTADO_FINANZAS.calDiaSeleccionado = fechaISO;
    window.ESTADO_FINANZAS.calUltimoMovimiento = null;
    window.ESTADO_FINANZAS.seccionActiva = 'planificacion';
    window.ESTADO_FINANZAS.subtabPlanificacion = 'calendario';
    cambiarSeccionFinanzas('planificacion', true);
    renderizarFinanzas(APP_STATE.finanzas);
}

function renderizarCalendarioFinanzas() {
    var cont = document.getElementById('contenedor-calendario-finanzas');
    if (!cont) return;

    var fin = (APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    var fechaMes = obtenerFechaMesFinanzas();
    var anio = fechaMes.getFullYear();
    var mes = fechaMes.getMonth();
    var hoyISO = obtenerHoyISOFinanzas();
    var filtro = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.calFiltroTipo) || 'todos';

    var data = resolverOcurrenciasFinanzasMes(fin, anio, mes);

    // Determinar día seleccionado válido dentro del mes activo
    var selISO = window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.calDiaSeleccionado;
    if (!selISO || !data.diasMap[selISO]) {
        if (data.diasMap[hoyISO]) {
            selISO = hoyISO;
        } else if (data.diasConActividad.length > 0) {
            selISO = data.diasConActividad[0].fecha;
        } else {
            selISO = obtenerClaveFechaISOFinanzas(anio, mes, 1);
        }
        if (window.ESTADO_FINANZAS) window.ESTADO_FINANZAS.calDiaSeleccionado = selISO;
    }

    var nombreMesCap = fechaMes.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    nombreMesCap = nombreMesCap.charAt(0).toUpperCase() + nombreMesCap.slice(1);

    // 1. Resumen KPI del Mes + Días Pico clicables
    var picoCobroHtml = data.peakCobroDia
        ? '<button type="button" class="fin-cal-kpi-card is-clickable" onclick="seleccionarDiaCalFinanzas(\'' + data.peakCobroDia.fecha + '\')">' +
              '<span class="fin-cal-kpi-label">Día con Más Cobros</span>' +
              '<span class="fin-cal-kpi-val" style="color: #34d399;">Día ' + data.peakCobroDia.dia + ' · +$' + data.peakCobroDia.totCobros.toFixed(0) + '</span>' +
              '<span class="fin-cal-kpi-sub">' + data.peakCobroDia.cobros.length + (data.peakCobroDia.cobros.length === 1 ? ' cobro' : ' cobros') + ' · Toca para ver</span>' +
          '</button>'
        : '<div class="fin-cal-kpi-card">' +
              '<span class="fin-cal-kpi-label">Día con Más Cobros</span>' +
              '<span class="fin-cal-kpi-val" style="color: #71717a;">Sin datos</span>' +
              '<span class="fin-cal-kpi-sub">Sin cobros este mes</span>' +
          '</div>';

    var picoPagoHtml = data.peakPagoDia
        ? '<button type="button" class="fin-cal-kpi-card is-clickable" onclick="seleccionarDiaCalFinanzas(\'' + data.peakPagoDia.fecha + '\')">' +
              '<span class="fin-cal-kpi-label">Día con Más Pagos</span>' +
              '<span class="fin-cal-kpi-val" style="color: #f87171;">Día ' + data.peakPagoDia.dia + ' · -$' + data.peakPagoDia.totPagos.toFixed(0) + '</span>' +
              '<span class="fin-cal-kpi-sub">' + data.peakPagoDia.pagos.length + (data.peakPagoDia.pagos.length === 1 ? ' pago' : ' pagos') + ' · Toca para ver</span>' +
          '</button>'
        : '<div class="fin-cal-kpi-card">' +
              '<span class="fin-cal-kpi-label">Día con Más Pagos</span>' +
              '<span class="fin-cal-kpi-val" style="color: #71717a;">Sin datos</span>' +
              '<span class="fin-cal-kpi-sub">Sin pagos este mes</span>' +
          '</div>';

    var html = '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">' +
        '<span style="font-size:12.5px; font-weight:800; color:#f4f4f5; letter-spacing:-0.01em;">' + escaparHTML(nombreMesCap) + '</span>' +
        '<button type="button" class="btn-sync-action btn-sync-light onyx-cal-jump-btn" onclick="if(typeof irAFechaEnCalendario===\'function\') irAFechaEnCalendario(\'' + selISO + '\', \'mes\', \'finanzas\')">Cal. Principal →</button>' +
    '</div>' +
    '<div class="fin-cal-summary-grid">' +
        '<div class="fin-cal-kpi-card">' +
            '<span class="fin-cal-kpi-label">Cobros de ' + escaparHTML(nombreMesCap.split(' ')[0]) + '</span>' +
            '<span class="fin-cal-kpi-val" style="color: #34d399;">+$' + data.totalCobrosMes.toFixed(2) + '</span>' +
            '<span class="fin-cal-kpi-sub">' + data.countCobrosMes + ' pautados · Pend: $' + data.totalCobrosPendMes.toFixed(2) + '</span>' +
        '</div>' +
        '<div class="fin-cal-kpi-card">' +
            '<span class="fin-cal-kpi-label">Pagos y Cuotas</span>' +
            '<span class="fin-cal-kpi-val" style="color: #f87171;">-$' + data.totalPagosMes.toFixed(2) + '</span>' +
            '<span class="fin-cal-kpi-sub">' + data.countPagosMes + ' pautados · Pend: $' + data.totalPagosPendMes.toFixed(2) + '</span>' +
        '</div>' +
        picoCobroHtml +
        picoPagoHtml +
    '</div>';

    // 2. Filtros y Leyenda + Cuadrícula del Calendario (Lunes a Domingo)
    var filtrosArr = [
        { id: 'todos', lbl: 'Todos' },
        { id: 'cobros', lbl: 'Solo Cobros' },
        { id: 'pagos', lbl: 'Solo Pagos' },
        { id: 'pendientes', lbl: 'Pendientes (' + data.countPendientesMes + ')' }
    ];

    html += '<div class="fin-cal-board">' +
        '<div class="fin-cal-toolbar">' +
            '<div class="fin-cal-filters">';
    filtrosArr.forEach(function(flt) {
        html += '<button type="button" class="fin-cal-filter-btn ' + (filtro === flt.id ? 'active' : '') + '" onclick="cambiarFiltroCalFinanzas(\'' + flt.id + '\')">' + flt.lbl + '</button>';
    });
    html += '</div>' +
            '<div class="fin-cal-legend">' +
                '<span class="fin-cal-legend-item"><span class="fin-cal-legend-dot" style="background:#34d399;"></span> Cobros</span>' +
                '<span class="fin-cal-legend-item"><span class="fin-cal-legend-dot" style="background:#f87171;"></span> Pagos / Cuotas</span>' +
                '<span class="fin-cal-legend-item"><span class="fin-cal-legend-dot" style="background:#ffffff;"></span> Pico del mes</span>' +
            '</div>' +
        '</div>' +
        '<div class="fin-cal-weekdays">' +
            '<div class="fin-cal-weekday">LUN</div>' +
            '<div class="fin-cal-weekday">MAR</div>' +
            '<div class="fin-cal-weekday">MIÉ</div>' +
            '<div class="fin-cal-weekday">JUE</div>' +
            '<div class="fin-cal-weekday">VIE</div>' +
            '<div class="fin-cal-weekday">SÁB</div>' +
            '<div class="fin-cal-weekday">DOM</div>' +
        '</div>' +
        '<div class="fin-cal-grid">';

    var primerDia = new Date(anio, mes, 1);
    var offsetInicio = (primerDia.getDay() + 6) % 7;
    var totalDiasMesAnterior = new Date(anio, mes, 0).getDate();

    for (var p = offsetInicio - 1; p >= 0; p--) {
        var diaPrev = totalDiasMesAnterior - p;
        html += '<div class="fin-cal-cell is-outside"><div class="fin-cal-cell-top"><span class="fin-cal-day-num">' + diaPrev + '</span></div></div>';
    }

    for (var d = 1; d <= data.totalDiasMes; d++) {
        var fechaCell = obtenerClaveFechaISOFinanzas(anio, mes, d);
        var bucket = data.diasMap[fechaCell];
        var filtrado = filtrarMovimientosBucketFin(bucket, filtro);

        var totC = filtrado.cobros.reduce(function(acc, x) { return acc + x.monto; }, 0);
        var totP = filtrado.pagos.reduce(function(acc, x) { return acc + x.monto; }, 0);

        var esHoy = (fechaCell === hoyISO);
        var esSel = (fechaCell === selISO);
        var esPeakCobro = (filtro !== 'pagos' && data.maxCobroMonto > 0 && Math.abs(bucket.totCobros - data.maxCobroMonto) < 0.01 && bucket.cobros.length > 0);
        var esPeakPago = (filtro !== 'cobros' && data.maxPagoMonto > 0 && Math.abs(bucket.totPagos - data.maxPagoMonto) < 0.01 && bucket.pagos.length > 0);

        var clases = 'fin-cal-cell';
        if (esHoy) clases += ' is-today';
        if (esPeakCobro) clases += ' is-peak-cobro';
        if (esPeakPago) clases += ' is-peak-pago';
        if (esSel) clases += ' is-selected';

        var estrella = '';
        if (esPeakCobro && esPeakPago) estrella = '<span class="fin-cal-peak-dot is-both" title="Pico de cobros y pagos"></span>';
        else if (esPeakCobro) estrella = '<span class="fin-cal-peak-dot is-cobro" title="Día con más cobros del mes"></span>';
        else if (esPeakPago) estrella = '<span class="fin-cal-peak-dot is-pago" title="Día con más pagos del mes"></span>';

        var pillsHtml = '';
        if (filtrado.cobros.length > 0) {
            var heavyC = (filtrado.cobros.length >= 2 || esPeakCobro) ? ' is-heavy' : '';
            pillsHtml += '<div class="fin-cal-pill is-cobro' + heavyC + '" title="' + filtrado.cobros.length + ' cobro(s): +$' + totC.toFixed(2) + '">' +
                '<span>+$' + (totC >= 100 ? Math.round(totC) : totC.toFixed(0)) + '</span>' +
                (filtrado.cobros.length > 1 ? '<span class="fin-cal-count-tag">×' + filtrado.cobros.length + '</span>' : '') +
            '</div>';
        }
        if (filtrado.pagos.length > 0) {
            var heavyP = (filtrado.pagos.length >= 2 || esPeakPago) ? ' is-heavy' : '';
            pillsHtml += '<div class="fin-cal-pill is-pago' + heavyP + '" title="' + filtrado.pagos.length + ' pago(s): -$' + totP.toFixed(2) + '">' +
                '<span>-$' + (totP >= 100 ? Math.round(totP) : totP.toFixed(0)) + '</span>' +
                (filtrado.pagos.length > 1 ? '<span class="fin-cal-count-tag">×' + filtrado.pagos.length + '</span>' : '') +
            '</div>';
        }

        var dotsMobileHtml = '';
        if (filtrado.cobros.length > 0) dotsMobileHtml += '<span class="fin-cal-dot-m is-cobro"></span>';
        if (filtrado.pagos.length > 0) dotsMobileHtml += '<span class="fin-cal-dot-m is-pago"></span>';

        html += '<button type="button" class="' + clases + '" onclick="seleccionarDiaCalFinanzas(\'' + fechaCell + '\')">' +
            '<div class="fin-cal-cell-top"><span class="fin-cal-day-num">' + d + '</span>' + estrella + '</div>' +
            '<div class="fin-cal-pills-wrap">' + pillsHtml + '</div>' +
            (dotsMobileHtml ? '<div class="fin-cal-dots-mobile">' + dotsMobileHtml + '</div>' : '') +
        '</button>';
    }

    var totalCeldas = offsetInicio + data.totalDiasMes;
    var restoCeldas = (7 - (totalCeldas % 7)) % 7;
    for (var s = 1; s <= restoCeldas; s++) {
        html += '<div class="fin-cal-cell is-outside"><div class="fin-cal-cell-top"><span class="fin-cal-day-num">' + s + '</span></div></div>';
    }

    html += '</div></div>';

    // 3. Banner de confirmación de último movimiento reprogramado (permite saltar o seguir moviendo en el día actual)
    var ultMov = window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.calUltimoMovimiento;
    if (ultMov && ultMov.destinoFecha) {
        html += '<div class="fin-cal-move-banner">' +
            '<span>✓ <strong>' + escaparHTML(ultMov.titulo) + '</strong> movido al <strong>' + formatearFechaCorta(ultMov.destinoFecha) + '</strong>.</span>' +
            '<div style="display: flex; gap: 6px; align-items: center;">' +
                '<button type="button" class="btn-mover-fecha-fin" onclick="irADiaCalFinanzas(\'' + ultMov.destinoFecha + '\')">Ir al ' + formatearFechaCorta(ultMov.destinoFecha) + ' →</button>' +
                '<button type="button" class="btn-delete-row" style="width: 24px; height: 24px;" onclick="window.ESTADO_FINANZAS.calUltimoMovimiento=null; renderizarCalendarioFinanzas();" title="Cerrar aviso">✕</button>' +
            '</div>' +
        '</div>';
    }

    // 4. Panel de Detalle del Día Seleccionado
    var bucketSel = data.diasMap[selISO];
    var filtradoSel = filtrarMovimientosBucketFin(bucketSel, filtro);
    var totDiaC = bucketSel ? bucketSel.totCobros : 0;
    var totDiaP = bucketSel ? bucketSel.totPagos : 0;
    var netoDia = totDiaC - totDiaP;

    var fechaObjSel = new Date(selISO + 'T12:00:00');
    var tituloDiaSel = !isNaN(fechaObjSel.getTime())
        ? fechaObjSel.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        : selISO;
    tituloDiaSel = tituloDiaSel.charAt(0).toUpperCase() + tituloDiaSel.slice(1);

    html += '<div class="fin-cal-detail-card" id="fin-cal-dia-detalle">' +
        '<div class="fin-cal-detail-hdr">' +
            '<div>' +
                '<div class="onyx-cal-detail-eyebrow">DETALLE DEL DÍA SELECCIONADO</div>' +
                '<h4 style="margin: 3px 0 0 0; font-size: 16px; font-weight: 800; color: #f4f4f5;">' + escaparHTML(tituloDiaSel) + '</h4>' +
            '</div>' +
            '<div style="display: flex; gap: 6px; flex-wrap: wrap;">' +
                '<button type="button" class="btn-add-finanza onyx-cal-action-btn" onclick="abrirModalIngreso(\'aleatoria\', \'' + selISO + '\')">+ Cobro este día</button>' +
                '<button type="button" class="btn-add-finanza onyx-cal-action-btn" onclick="abrirModalGasto(\'ocasional\', \'' + selISO + '\')">+ Pago este día</button>' +
            '</div>' +
        '</div>' +
        '<div class="fin-cal-day-metrics">' +
            '<span class="fin-cal-day-chip">Cobros: <strong style="color:#34d399;">+$' + totDiaC.toFixed(2) + '</strong> (' + (bucketSel ? bucketSel.cobros.length : 0) + ')</span>' +
            '<span class="fin-cal-day-chip">Pagos: <strong style="color:#f87171;">-$' + totDiaP.toFixed(2) + '</strong> (' + (bucketSel ? bucketSel.pagos.length : 0) + ')</span>' +
            '<span class="fin-cal-day-chip">Neto del día: <strong style="color:' + (netoDia >= 0 ? '#34d399' : '#f4f4f5') + ';">' + (netoDia >= 0 ? '+$' : '-$') + Math.abs(netoDia).toFixed(2) + '</strong></span>' +
        '</div>';

    if (filtradoSel.cobros.length === 0 && filtradoSel.pagos.length === 0) {
        html += '<div class="finanzas-empty-hint" style="margin-bottom: 0;">Sin ' + (filtro === 'todos' ? 'cobros ni pagos' : (filtro === 'cobros' ? 'cobros' : (filtro === 'pagos' ? 'pagos' : 'movimientos pendientes'))) + ' pautados para este día.</div>';
    } else {
        if (filtradoSel.cobros.length > 0) {
            html += '<div class="fin-cal-subhead" style="color: #a1a1aa;"><span>Cobros del Día (' + filtradoSel.cobros.length + ')</span></div>' +
                    '<div class="fin-cal-tx-list">';
            filtradoSel.cobros.forEach(function(item) {
                var ingOrig = (fin && Array.isArray(fin.ingresos))
                    ? fin.ingresos.find(function(x) { return x && x.id === item.id; })
                    : null;
                var btnCobroWaCal = (!item.completado && ingOrig && typeof generarBotonCobroWhatsAppIngresoHTML === 'function')
                    ? generarBotonCobroWhatsAppIngresoHTML(ingOrig, item.fecha, null, hoyISO)
                    : '';
                var esLaborProtCal = !!(ingOrig && esIngresoFijoDeLabor(ingOrig));
                var estadoHtml = item.completado
                    ? (esLaborProtCal
                        ? '<span class="badge-ingreso-cobrado" title="Cobro definitivo confirmado">Cobrado</span>'
                        : '<span class="badge-ingreso-cobrado">Cobrado</span><button type="button" class="btn-cobrar-ingreso btn-deshacer-cobro" onclick="deshacerCobroIngresoUI(\'' + item.id + '\')" title="Revertir cobro">↩</button>')
                    : '<button type="button" class="btn-cobrar-ingreso" onclick="cobrarIngresoUI(\'' + item.id + '\')">Cobrar</button>';
                var notaRec = item.esRecurrente
                    ? (item.esExcepcion ? 'Reprogramado (habitual día ' + item.diaRegla + ')' : 'Fijo mensual (día ' + item.diaRegla + ')')
                    : (item.esCreditoAlmacen ? 'Sincroniza cuota en Almacén' : 'Fecha puntual');

                html += '<div class="finanzas-tx-item onyx-cal-tx-row">' +
                    '<div class="finanzas-tx-main">' +
                        '<div class="finanzas-tx-details">' +
                            '<div class="finanzas-tx-title">' + escaparHTML(item.titulo) + '</div>' +
                            '<div class="finanzas-tx-meta" style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
                                '<span class="badge-cat">' + escaparHTML(String(item.categoriaTxt || '').replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\s]+/u, '')) + '</span>' +
                                '<span style="font-size:11px; color:#71717a;">' + notaRec + '</span>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="finanzas-tx-right" style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:flex-end;">' +
                        '<div class="finanzas-tx-monto monto-positivo">+$' + item.monto.toFixed(2) + '</div>' +
                        estadoHtml +
                        btnCobroWaCal +
                        '<button type="button" class="btn-mover-fecha-fin" onclick="abrirModalMoverFechaFinanza(\'ingreso\', \'' + item.id + '\', \'\', \'' + item.mesOrigenRegla + '\', \'' + item.fecha + '\', ' + (item.esRecurrente ? 'true' : 'false') + ')">Mover Día</button>' +
                    '</div>' +
                '</div>';
            });
            html += '</div>';
        }

        if (filtradoSel.pagos.length > 0) {
            html += '<div class="fin-cal-subhead" style="color: #a1a1aa;"><span>Pagos y Cuotas del Día (' + filtradoSel.pagos.length + ')</span></div>' +
                    '<div class="fin-cal-tx-list">';
            filtradoSel.pagos.forEach(function(item) {
                var estadoPagoHtml = '';
                if (item.origen === 'deuda_cuota') {
                    estadoPagoHtml = item.completado
                        ? '<span class="badge-ingreso-cobrado">Pagada</span><button type="button" class="btn-cobrar-ingreso btn-deshacer-cobro" onclick="deshacerCuotaDeudaUI(\'' + item.id + '\')" title="Deshacer última cuota pagada">↩</button>'
                        : '<button type="button" class="btn-pagar-deuda" onclick="pagarCuotaDeudaUI(\'' + item.id + '\', ' + item.cuotaNum + ')">Pagar</button>';
                } else {
                    estadoPagoHtml = item.completado
                        ? '<span class="badge-ingreso-cobrado">Pagado</span><button type="button" class="btn-cobrar-ingreso btn-deshacer-cobro" onclick="deshacerPagoGastoUI(\'' + item.id + '\')" title="Desmarcar pago">↩</button>'
                        : '<button type="button" class="btn-pagar-deuda" onclick="pagarGastoUI(\'' + item.id + '\')">Pagar</button>';
                }

                var notaPago = item.origen === 'deuda_cuota'
                    ? (item.esExcepcion ? 'Cuota movida manualmente' : 'Cronograma de deuda')
                    : (item.esRecurrente
                        ? (item.esExcepcion ? 'Reprogramado (habitual día ' + item.diaRegla + ')' : 'Fijo mensual (día ' + item.diaRegla + ')')
                        : 'Pago puntual');
                var vencidoTag = item.vencida ? '<span class="cuota-badge-vencida">Vencido</span>' : '';

                html += '<div class="finanzas-tx-item onyx-cal-tx-row">' +
                    '<div class="finanzas-tx-main">' +
                        '<div class="finanzas-tx-details">' +
                            '<div class="finanzas-tx-title">' + escaparHTML(item.titulo) + '</div>' +
                            '<div class="finanzas-tx-meta" style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
                                '<span class="badge-cat">' + escaparHTML(String(item.categoriaTxt || '').replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\s]+/u, '')) + '</span>' +
                                vencidoTag +
                                '<span style="font-size:11px; color:#71717a;">' + notaPago + '</span>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="finanzas-tx-right" style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:flex-end;">' +
                        '<div class="finanzas-tx-monto monto-negativo">-$' + item.monto.toFixed(2) + '</div>' +
                        estadoPagoHtml +
                        '<button type="button" class="btn-mover-fecha-fin" onclick="abrirModalMoverFechaFinanza(\'' + item.origen + '\', \'' + item.id + '\', \'' + (item.cuotaNum != null ? item.cuotaNum : '') + '\', \'' + item.mesOrigenRegla + '\', \'' + item.fecha + '\', ' + (item.esRecurrente ? 'true' : 'false') + ')">Mover Día</button>' +
                    '</div>' +
                '</div>';
            });
            html += '</div>';
        }
    }
    html += '</div>';

    // 5. Orden Cronológico Completo del Mes (solo días con actividad filtrada)
    html += '<div class="fin-cal-detail-card">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">' +
            '<div>' +
                '<div class="onyx-cal-detail-eyebrow">ORDEN CRONOLÓGICO DEL MES</div>' +
                '<div style="font-size: 12px; color: #71717a; margin-top: 2px;">Toca cualquier día con actividad para inspeccionar o mover sus cobros/pagos</div>' +
            '</div>' +
        '</div>' +
        '<div class="fin-cal-chrono-list">';

    var filasCrono = 0;
    data.diasConActividad.forEach(function(b) {
        var fltB = filtrarMovimientosBucketFin(b, filtro);
        if (fltB.cobros.length === 0 && fltB.pagos.length === 0) return;
        filasCrono++;

        var fObj = new Date(b.fecha + 'T12:00:00');
        var diaSemanaCorto = !isNaN(fObj.getTime()) ? fObj.toLocaleDateString('es-ES', { weekday: 'short' }) : '';
        diaSemanaCorto = diaSemanaCorto ? (diaSemanaCorto.charAt(0).toUpperCase() + diaSemanaCorto.slice(1)) : '';

        var sumC = fltB.cobros.reduce(function(acc, x) { return acc + x.monto; }, 0);
        var sumP = fltB.pagos.reduce(function(acc, x) { return acc + x.monto; }, 0);
        var nombresResumen = fltB.cobros.concat(fltB.pagos).slice(0, 3).map(function(it) { return it.titulo; }).join(' · ');
        if (fltB.cobros.length + fltB.pagos.length > 3) nombresResumen += ' ...';

        html += '<button type="button" class="fin-cal-chrono-row ' + (b.fecha === selISO ? 'is-selected' : '') + '" onclick="seleccionarDiaCalFinanzas(\'' + b.fecha + '\')">' +
            '<div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">' +
                '<div style="min-width: 48px; text-align:center; background:#0b0e17; border:1px solid rgba(255,255,255,0.08); border-radius:9px; padding:5px 6px;">' +
                    '<div style="font-size:10px; color:#94a3b8; font-weight:700; text-transform:uppercase;">' + escaparHTML(diaSemanaCorto) + '</div>' +
                    '<div style="font-size:15px; color:#f8fafc; font-weight:800;">' + b.dia + '</div>' +
                '</div>' +
                '<div style="min-width:0; flex:1;">' +
                    '<div style="font-size:12.5px; font-weight:700; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + escaparHTML(nombresResumen) + '</div>' +
                    '<div style="font-size:11px; color:#94a3b8; margin-top:2px;">' +
                        (fltB.cobros.length > 0 ? '<span style="color:#34d399; font-weight:700;">' + fltB.cobros.length + ' cobro' + (fltB.cobros.length === 1 ? '' : 's') + '</span> ' : '') +
                        (fltB.cobros.length > 0 && fltB.pagos.length > 0 ? ' · ' : '') +
                        (fltB.pagos.length > 0 ? '<span style="color:#f87171; font-weight:700;">' + fltB.pagos.length + ' pago' + (fltB.pagos.length === 1 ? '' : 's') + '</span>' : '') +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; align-items:flex-end; gap:2px; flex-shrink:0;">' +
                (sumC > 0 ? '<span style="font-size:12.5px; font-weight:800; color:#34d399;">+$' + sumC.toFixed(2) + '</span>' : '') +
                (sumP > 0 ? '<span style="font-size:12.5px; font-weight:800; color:#f87171;">-$' + sumP.toFixed(2) + '</span>' : '') +
            '</div>' +
        '</button>';
    });

    if (filasCrono === 0) {
        html += '<div class="finanzas-empty-hint" style="margin:0;">No hay movimientos registrados para este mes con el filtro actual.</div>';
    }

    html += '</div></div>';

    cont.innerHTML = html;
}

function abrirModalMoverFechaFinanza(origen, id, cuotaNum, mesClaveOrigen, fechaActualISO, esRecurrente) {
    var fin = (APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    var titulo = '';
    var monto = 0;
    var clase = 'pago';

    if (origen === 'ingreso') {
        var ing = (fin.ingresos || []).find(function(x) { return x.id === id; });
        if (!ing) return;
        titulo = ing.fuente || ing.concepto || ing.nombre || ing.descripcion || 'Cobro';
        monto = Number(ing.monto) || 0;
        clase = 'cobro';
    } else if (origen === 'gasto') {
        var gas = (fin.gastos || []).find(function(x) { return x.id === id; });
        if (!gas) return;
        titulo = gas.concepto || 'Pago';
        monto = Number(gas.monto) || 0;
        clase = 'pago';
    } else if (origen === 'deuda_cuota') {
        var deu = (fin.deudas || []).find(function(x) { return x.id === id; });
        if (!deu) return;
        normalizarDeuda(deu);
        var cuotaObj = (deu.cuotas || []).find(function(c) { return String(c.num) === String(cuotaNum); });
        titulo = deu.nombre + ' · Cuota #' + cuotaNum + '/' + deu.cuotasTotal;
        monto = cuotaObj ? (Number(cuotaObj.monto) || Number(deu.montoCuota) || 0) : (Number(deu.montoCuota) || 0);
        clase = 'pago';
    } else {
        return;
    }

    var modal = document.getElementById('modal-mover-fecha-finanza');
    if (!modal) return;

    document.getElementById('mover-fin-origen').value = origen;
    document.getElementById('mover-fin-id').value = id;
    document.getElementById('mover-fin-cuota-num').value = cuotaNum != null ? String(cuotaNum) : '';
    document.getElementById('mover-fin-mes-clave').value = mesClaveOrigen || '';
    document.getElementById('mover-fin-es-recurrente').value = esRecurrente ? '1' : '0';

    var badgeEl = document.getElementById('mover-fin-badge-tipo');
    var montoEl = document.getElementById('mover-fin-monto');
    var titEl = document.getElementById('mover-fin-titulo');
    var fechaActEl = document.getElementById('mover-fin-fecha-actual');
    var inNueva = document.getElementById('mover-fin-nueva-fecha');
    var grpAlcance = document.getElementById('mover-fin-grupo-alcance');
    var contAtajos = document.getElementById('mover-fin-atajos');

    if (badgeEl) {
        if (clase === 'cobro') {
            badgeEl.innerText = '💰 Cobro / Ingreso';
            badgeEl.style.background = 'rgba(16, 185, 129, 0.18)';
            badgeEl.style.color = '#34d399';
        } else {
            badgeEl.innerText = origen === 'deuda_cuota' ? '🛡️ Cuota de Deuda' : '💳 Pago / Gasto';
            badgeEl.style.background = 'rgba(239, 68, 68, 0.18)';
            badgeEl.style.color = '#f87171';
        }
    }
    if (montoEl) {
        montoEl.innerText = (clase === 'cobro' ? '+$' : '-$') + monto.toFixed(2);
        montoEl.style.color = clase === 'cobro' ? '#34d399' : '#f87171';
    }
    if (titEl) titEl.innerText = titulo;
    if (fechaActEl) fechaActEl.innerText = formatearFechaCorta(fechaActualISO);

    var baseISO = (fechaActualISO && fechaActualISO.length >= 10) ? fechaActualISO.slice(0, 10) : obtenerHoyISOFinanzas();
    if (inNueva) inNueva.value = baseISO;

    if (grpAlcance) {
        grpAlcance.style.display = esRecurrente ? 'block' : 'none';
        var radioSoloMes = grpAlcance.querySelector('input[value="solo_mes"]');
        if (radioSoloMes) radioSoloMes.checked = true;
    }

    // Generar atajos rápidos desde la fecha base del movimiento
    if (contAtajos) {
        var dBase = new Date(baseISO + 'T12:00:00');
        var sumarDias = function(n) {
            var c = new Date(dBase.getTime());
            c.setDate(c.getDate() + n);
            return obtenerClaveFechaISOFinanzas(c.getFullYear(), c.getMonth(), c.getDate());
        };
        var anioB = dBase.getFullYear();
        var mesB = dBase.getMonth();
        var ultDiaB = new Date(anioB, mesB + 1, 0).getDate();
        var proxMes = new Date(anioB, mesB + 1, 1);
        var atajos = [
            { lbl: '+1 día', iso: sumarDias(1) },
            { lbl: '+3 días', iso: sumarDias(3) },
            { lbl: '+7 días', iso: sumarDias(7) },
            { lbl: 'Día 15', iso: obtenerClaveFechaISOFinanzas(anioB, mesB, 15) },
            { lbl: 'Último (' + ultDiaB + ')', iso: obtenerClaveFechaISOFinanzas(anioB, mesB, ultDiaB) },
            { lbl: 'Día 1 próx. mes', iso: obtenerClaveFechaISOFinanzas(proxMes.getFullYear(), proxMes.getMonth(), 1) }
        ];
        var htmlAt = '';
        atajos.forEach(function(a) {
            htmlAt += '<button type="button" class="btn-atajo-fecha-fin" onclick="seleccionarAtajoFechaMoverFin(\'' + a.iso + '\')">' + a.lbl + '</button>';
        });
        contAtajos.innerHTML = htmlAt;
    }

    modal.style.display = 'flex';
}

function seleccionarAtajoFechaMoverFin(fechaISO) {
    var inNueva = document.getElementById('mover-fin-nueva-fecha');
    if (inNueva && fechaISO) inNueva.value = fechaISO;
}

function cerrarModalMoverFechaFinanza() {
    var modal = document.getElementById('modal-mover-fecha-finanza');
    if (modal) modal.style.display = 'none';
}

function calcularDiasDiferenciaISOFinanzas(fechaA, fechaB) {
    if (!fechaA || !fechaB || fechaA.length < 10 || fechaB.length < 10) return 0;
    var a = new Date(fechaA.slice(0, 10) + 'T00:00:00');
    var b = new Date(fechaB.slice(0, 10) + 'T00:00:00');
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0;
    return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function resolverFechaEfectivaMovFinanzas(item, esRecurrente, anio, mes) {
    if (!item) return obtenerHoyISOFinanzas();
    var mesClave = anio + '-' + String(mes + 1).padStart(2, '0');
    var totalDiasMes = new Date(anio, mes + 1, 0).getDate();
    if (esRecurrente) {
        var excMap = (item.excepcionesMes && typeof item.excepcionesMes === 'object') ? item.excepcionesMes : null;
        if (excMap && typeof excMap[mesClave] === 'string' && excMap[mesClave].length >= 10) {
            return excMap[mesClave].slice(0, 10);
        }
        var diaRec = Math.min(Math.max(1, parseInt(item.dia, 10) || 15), totalDiasMes);
        return obtenerClaveFechaISOFinanzas(anio, mes, diaRec);
    }
    if (item.fecha && typeof item.fecha === 'string' && item.fecha.length >= 10) {
        return item.fecha.slice(0, 10);
    }
    var diaFallback = Math.min(Math.max(1, parseInt(item.dia, 10) || 15), totalDiasMes);
    return obtenerClaveFechaISOFinanzas(anio, mes, diaFallback);
}

function obtenerRetrasosFinanzas(fin) {
    var f = fin || (APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    sanearDatosFinanzasRecurrentesYCategorias(f);
    var hoyISO = obtenerHoyISOFinanzas();
    var hoyAnio = parseInt(hoyISO.slice(0, 4), 10);
    var hoyMes = parseInt(hoyISO.slice(5, 7), 10) - 1;
    var hoyMesClave = hoyISO.slice(0, 7);

    var cobros = [];
    var pagos = [];

    // 1. Cobros retrasados (Ingresos fijos del mes vigente, variables o créditos Almacén vencidos sin cobrar)
    (f.ingresos || []).forEach(function(item) {
        if (!item || !item.id) return;
        var info = clasificarOrigenIngreso(item);
        var esRecurrente = esItemRecurrenteMensualReal(item, false);
        var fechaEff = resolverFechaEfectivaMovFinanzas(item, esRecurrente, hoyAnio, hoyMes);
        if (!fechaEff || fechaEff >= hoyISO) return;
        var estCobRet = obtenerEstadoCobroIngresoEnMes(item, fechaEff.slice(0, 7));
        if (estCobRet.cobrado) return;

        var dias = Math.max(1, calcularDiasDiferenciaISOFinanzas(hoyISO, fechaEff));
        cobros.push({
            uid: 'ingreso:' + item.id,
            clase: 'cobro',
            origen: 'ingreso',
            id: item.id,
            cuotaNum: '',
            titulo: item.fuente || item.concepto || item.nombre || item.descripcion || 'Cobro pendiente',
            categoriaTxt: item.ventaId ? (item.cuotaId ? 'Crédito Almacén' : 'Venta Almacén') : (info.nombreOrigen || 'Ingreso'),
            icono: info.icono || '💵',
            monto: Number(item.monto) || 0,
            fechaISO: fechaEff,
            diasRetraso: dias,
            esRecurrente: esRecurrente,
            mesOrigenRegla: fechaEff.slice(0, 7),
            esCreditoAlmacen: !!(item.ventaId && item.cuotaId)
        });
    });

    // 2. Pagos retrasados (Gastos programados u ocasionales vencidos sin pagar)
    (f.gastos || []).forEach(function(item) {
        if (!item || !item.id) return;
        var esRecurrente = esItemRecurrenteMensualReal(item, true);
        var fechaEff = resolverFechaEfectivaMovFinanzas(item, esRecurrente, hoyAnio, hoyMes);
        if (!fechaEff || fechaEff >= hoyISO) return;
        var estPagRet = obtenerEstadoPagoGastoEnMes(item, fechaEff.slice(0, 7));
        if (estPagRet.pagado) return;

        var dias = Math.max(1, calcularDiasDiferenciaISOFinanzas(hoyISO, fechaEff));
        pagos.push({
            uid: 'gasto:' + item.id,
            clase: 'pago',
            origen: 'gasto',
            id: item.id,
            cuotaNum: '',
            titulo: item.concepto || 'Pago pendiente',
            categoriaTxt: item.categoria || (item.tipo === 'ocasional' ? 'Ocasional' : 'Programado'),
            icono: item.tipo === 'ocasional' ? '⚡' : '💳',
            monto: Number(item.monto) || 0,
            fechaISO: fechaEff,
            diasRetraso: dias,
            esRecurrente: esRecurrente,
            mesOrigenRegla: fechaEff.slice(0, 7)
        });
    });

    // 3. Cuotas de deudas retrasadas (omitiendo deudas flexibles a tu ritmo)
    (f.deudas || []).forEach(function(deuda) {
        if (!deuda || !deuda.id || deuda.pagada) return;
        normalizarDeuda(deuda);
        if (deuda.esFlexible || deuda.tipoFrecuencia === 'libre') return;
        (deuda.cuotas || []).forEach(function(c) {
            if (!c || c.pagada || !c.fecha || typeof c.fecha !== 'string') return;
            var fechaC = c.fecha.slice(0, 10);
            if (fechaC >= hoyISO) return;
            var dias = Math.max(1, calcularDiasDiferenciaISOFinanzas(hoyISO, fechaC));
            pagos.push({
                uid: 'deuda_cuota:' + deuda.id + ':' + c.num,
                clase: 'pago',
                origen: 'deuda_cuota',
                id: deuda.id,
                cuotaNum: String(c.num),
                titulo: deuda.nombre + ' · Cuota #' + c.num + '/' + (deuda.cuotasTotal || 1),
                categoriaTxt: deuda.categoria || 'Cuota de Deuda',
                icono: deuda.iconoCategoria || '🛡️',
                monto: Number(c.monto) || Number(deuda.montoCuota) || 0,
                fechaISO: fechaC,
                diasRetraso: dias,
                esRecurrente: false,
                mesOrigenRegla: fechaC.slice(0, 7)
            });
        });
    });

    var ordenarRetrasos = function(a, b) {
        if (b.diasRetraso !== a.diasRetraso) return b.diasRetraso - a.diasRetraso;
        return b.monto - a.monto;
    };
    cobros.sort(ordenarRetrasos);
    pagos.sort(ordenarRetrasos);
    var todos = pagos.concat(cobros).sort(ordenarRetrasos);

    var totalCobrosUsd = cobros.reduce(function(acc, r) { return acc + r.monto; }, 0);
    var totalPagosUsd = pagos.reduce(function(acc, r) { return acc + r.monto; }, 0);

    return {
        hoyISO: hoyISO,
        cobros: cobros,
        pagos: pagos,
        todos: todos,
        countCobros: cobros.length,
        countPagos: pagos.length,
        totalCount: todos.length,
        totalCobrosUsd: totalCobrosUsd,
        totalPagosUsd: totalPagosUsd
    };
}

function aplicarCambioFechaItemFinanzaCore(params) {
    if (!APP_STATE || !APP_STATE.finanzas || !params) return null;
    var origen = params.origen;
    var id = params.id;
    var cuotaNum = params.cuotaNum;
    var mesClaveOrigen = params.mesClaveOrigen || '';
    var esRecurrente = !!params.esRecurrente;
    var nuevaFecha = params.nuevaFecha;
    var alcance = params.alcance || 'solo_mes';

    if (!nuevaFecha || !/^\d{4}-\d{2}-\d{2}$/.test(nuevaFecha)) return null;

    var partes = nuevaFecha.split('-');
    var nuevoAnio = parseInt(partes[0], 10);
    var nuevoMes = parseInt(partes[1], 10) - 1;
    var nuevoDia = parseInt(partes[2], 10);
    var mesDestinoClave = nuevaFecha.slice(0, 7);
    var now = Date.now();
    var tituloMovido = 'Movimiento';

    function mutarRecurrenteOFijo(item) {
        if (esRecurrente) {
            if (alcance === 'siempre') {
                item.dia = nuevoDia;
                if (item.excepcionesMes && mesClaveOrigen) {
                    delete item.excepcionesMes[mesClaveOrigen];
                }
            } else {
                if (!item.excepcionesMes || typeof item.excepcionesMes !== 'object') {
                    item.excepcionesMes = {};
                }
                var claveRef = mesClaveOrigen || mesDestinoClave;
                var totalDiasDest = new Date(nuevoAnio, nuevoMes + 1, 0).getDate();
                var diaOriginalClamped = Math.min(Math.max(1, parseInt(item.dia, 10) || 15), totalDiasDest);
                if (mesDestinoClave === claveRef && nuevoDia === diaOriginalClamped) {
                    delete item.excepcionesMes[claveRef];
                } else {
                    item.excepcionesMes[claveRef] = nuevaFecha;
                }
            }
        } else {
            item.fecha = nuevaFecha;
            item.dia = nuevoDia;
        }
        item.fechaActualizacion = now;
    }

    if (origen === 'ingreso') {
        var ing = (APP_STATE.finanzas.ingresos || []).find(function(x) { return x.id === id; });
        if (!ing) return null;
        tituloMovido = ing.fuente || ing.concepto || ing.nombre || 'Cobro';
        mutarRecurrenteOFijo(ing);

        if (ing.ventaId && ing.cuotaId && APP_STATE.inventario && Array.isArray(APP_STATE.inventario.ventas)) {
            var vObj = APP_STATE.inventario.ventas.find(function(v) { return v.id === ing.ventaId; });
            if (vObj && Array.isArray(vObj.cuotas)) {
                var cObj = vObj.cuotas.find(function(c) { return c.id === ing.cuotaId; });
                if (cObj) {
                    cObj.fecha = nuevaFecha;
                    cObj.dia = nuevoDia;
                }
            }
        }
    } else if (origen === 'gasto') {
        var gas = (APP_STATE.finanzas.gastos || []).find(function(x) { return x.id === id; });
        if (!gas) return null;
        tituloMovido = gas.concepto || 'Pago';
        mutarRecurrenteOFijo(gas);
    } else if (origen === 'deuda_cuota') {
        var deu = (APP_STATE.finanzas.deudas || []).find(function(x) { return x.id === id; });
        if (!deu) return null;
        normalizarDeuda(deu);
        var cuotaTarget = (deu.cuotas || []).find(function(c) { return String(c.num) === String(cuotaNum); });
        if (!cuotaTarget) return null;
        cuotaTarget.fecha = nuevaFecha;
        cuotaTarget.reprogramada = true;
        if (Number(deu.cuotasTotal) === 1 || Number(cuotaNum) === 1) {
            deu.dia = nuevoDia;
        }
        deu.fechaActualizacion = now;
        tituloMovido = deu.nombre + ' · Cuota #' + cuotaNum;
    } else {
        return null;
    }

    return tituloMovido;
}

function ejecutarMoverFechaFinanza() {
    var origen = document.getElementById('mover-fin-origen').value;
    var id = document.getElementById('mover-fin-id').value;
    var cuotaNum = document.getElementById('mover-fin-cuota-num').value;
    var mesClaveOrigen = document.getElementById('mover-fin-mes-clave').value;
    var esRecurrente = document.getElementById('mover-fin-es-recurrente').value === '1';
    var nuevaFecha = document.getElementById('mover-fin-nueva-fecha').value;

    if (!nuevaFecha || !/^\d{4}-\d{2}-\d{2}$/.test(nuevaFecha)) {
        alert("Selecciona una nueva fecha válida.");
        return;
    }

    var radioAlc = document.querySelector('input[name="mover-fin-alcance"]:checked');
    var alcance = radioAlc ? radioAlc.value : 'solo_mes';

    var tituloMovido = aplicarCambioFechaItemFinanzaCore({
        origen: origen,
        id: id,
        cuotaNum: cuotaNum,
        mesClaveOrigen: mesClaveOrigen,
        esRecurrente: esRecurrente,
        nuevaFecha: nuevaFecha,
        alcance: alcance
    });
    if (!tituloMovido) return;

    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.calUltimoMovimiento = {
        titulo: tituloMovido,
        destinoFecha: nuevaFecha
    };

    MonarcaDB.save(APP_STATE);
    cerrarModalMoverFechaFinanza();
    renderizarFinanzas(APP_STATE.finanzas);
    if (typeof renderizarVendidosInventario === 'function') renderizarVendidosInventario();
}

function renderizarBannerAlertaRetrasosFinanzas(fin, infoPrecalc) {
    var cont = document.getElementById('finanzas-alerta-retrasados-banner');
    if (!cont) return;

    var info = infoPrecalc || obtenerRetrasosFinanzas(fin);
    if (!info || info.totalCount === 0) {
        cont.style.display = 'none';
        cont.innerHTML = '';
        return;
    }

    var chipsResumen = [];
    if (info.countPagos > 0) {
        chipsResumen.push('<span class="fin-retraso-chip is-pago">Pagos -$' + info.totalPagosUsd.toFixed(2) + ' (' + info.countPagos + ')</span>');
    }
    if (info.countCobros > 0) {
        chipsResumen.push('<span class="fin-retraso-chip is-cobro">Cobros +$' + info.totalCobrosUsd.toFixed(2) + ' (' + info.countCobros + ')</span>');
    }

    var filasDetalleHtml = info.todos.slice(0, 8).map(function(r) {
        var esCobro = r.clase === 'cobro';
        var signoM = esCobro ? '+$' : '-$';
        var colM = esCobro ? '#6ee7b7' : '#fca5a5';
        return '<div class="fin-retrasos-detalle-row">' +
            '<span class="fin-retrasos-detalle-name">' + escaparHTML(r.titulo) + '</span>' +
            '<span class="fin-retrasos-detalle-meta">' +
                '<span style="color:' + colM + '; font-weight:800;">' + signoM + Number(r.monto || 0).toFixed(2) + '</span>' +
                '<span class="fin-retrasos-dias-pill">' + r.diasRetraso + 'd</span>' +
            '</span>' +
        '</div>';
    }).join('');
    if (info.totalCount > 8) {
        filasDetalleHtml += '<div style="font-size: 11px; color: #94a3b8; text-align: center; padding-top: 4px;">... y ' + (info.totalCount - 8) + ' más en Reprogramar</div>';
    }

    cont.style.display = 'block';
    cont.innerHTML = `
        <div class="fin-retrasos-banner">
            <div class="fin-retrasos-banner-top">
                <div class="fin-retrasos-head-info">
                    <div class="fin-retrasos-title-row">
                        <span class="fin-retrasos-title">Retrasos (${info.totalCount})</span>
                        <div class="fin-retrasos-chips">${chipsResumen.join('')}</div>
                    </div>
                </div>
                <button type="button" id="btn-toggle-retrasos-detalle" class="fin-retrasos-toggle-btn" onclick="toggleDetalleRetrasosBannerFinanzas()">
                    Ver lista ▾
                </button>
            </div>
            <div id="fin-retrasos-detalle-lista" class="fin-retrasos-detalle-lista" style="display: none;">
                ${filasDetalleHtml}
            </div>
            <div class="fin-retrasos-actions">
                <button type="button" id="btn-abrir-reprogramar-retrasados" class="fin-retrasos-btn-main" onclick="abrirModalReprogramarRetrasadosFinanzas('todos')">
                    Reprogramar (${info.totalCount})
                </button>
                ${info.countPagos > 0 && info.countCobros > 0 ? `
                    <button type="button" class="fin-retrasos-btn-pill" onclick="abrirModalReprogramarRetrasadosFinanzas('pagos')">Pagos (${info.countPagos})</button>
                    <button type="button" class="fin-retrasos-btn-pill" onclick="abrirModalReprogramarRetrasadosFinanzas('cobros')">Cobros (${info.countCobros})</button>
                ` : ''}
            </div>
        </div>
    `;
}

function toggleDetalleRetrasosBannerFinanzas() {
    var box = document.getElementById('fin-retrasos-detalle-lista');
    var btn = document.getElementById('btn-toggle-retrasos-detalle');
    if (!box) return;
    var abierto = box.style.display !== 'none';
    box.style.display = abierto ? 'none' : 'flex';
    if (btn) btn.textContent = abierto ? 'Ver lista ▾' : 'Ocultar ▴';
}
if (typeof window !== 'undefined') {
    window.toggleDetalleRetrasosBannerFinanzas = toggleDetalleRetrasosBannerFinanzas;
}

function notificarToastSiHayRetrasosFinanzas() {
    var info = obtenerRetrasosFinanzas();
    if (!info || info.totalCount === 0) {
        window._ULTIMO_AVISO_RETRASOS_FIN_SIG = '';
        return;
    }
    var sig = info.todos.map(function(r) { return r.uid + '@' + r.fechaISO; }).join('|');
    if (window._ULTIMO_AVISO_RETRASOS_FIN_SIG === sig) return;
    window._ULTIMO_AVISO_RETRASOS_FIN_SIG = sig;

    var partes = [];
    if (info.countPagos > 0) partes.push(info.countPagos + ' pago(s)');
    if (info.countCobros > 0) partes.push(info.countCobros + ' cobro(s)');
    var msg = partes.join(' y ') + ' retrasados · Toca para reprogramar';

    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(msg, '🚨');
    }
}

var REPROG_RETRASOS_FILTRO = 'todos';
var REPROG_RETRASOS_SELECCIONADOS = {};
var REPROG_RETRASOS_FECHAS_DRAFT = {};
var REPROG_RETRASOS_FECHAS_EDITADAS = {};

function sumarDiasFechaISOFinanzas(baseISO, diasDelta) {
    var d = new Date((baseISO || obtenerHoyISOFinanzas()).slice(0, 10) + 'T12:00:00');
    d.setDate(d.getDate() + diasDelta);
    return obtenerClaveFechaISOFinanzas(d.getFullYear(), d.getMonth(), d.getDate());
}

function abrirModalReprogramarRetrasadosFinanzas(filtroInicial) {
    var modal = document.getElementById('modal-reprogramar-retrasados-finanzas');
    if (!modal) return;

    var info = obtenerRetrasosFinanzas();
    REPROG_RETRASOS_FILTRO = (filtroInicial === 'pagos' || filtroInicial === 'cobros') ? filtroInicial : 'todos';
    REPROG_RETRASOS_SELECCIONADOS = {};
    REPROG_RETRASOS_FECHAS_DRAFT = {};
    REPROG_RETRASOS_FECHAS_EDITADAS = {};

    var hoyISO = info.hoyISO || obtenerHoyISOFinanzas();
    (info.todos || []).forEach(function(item) {
        REPROG_RETRASOS_SELECCIONADOS[item.uid] = true;
        REPROG_RETRASOS_FECHAS_DRAFT[item.uid] = hoyISO;
    });

    var inLote = document.getElementById('reprog-lote-fecha');
    if (inLote) inLote.value = hoyISO;

    var contAtajos = document.getElementById('reprog-lote-atajos');
    if (contAtajos) {
        var hoyDate = new Date(hoyISO + 'T12:00:00');
        var ultDiaMes = new Date(hoyDate.getFullYear(), hoyDate.getMonth() + 1, 0).getDate();
        var proxMes = new Date(hoyDate.getFullYear(), hoyDate.getMonth() + 1, 1);
        var atajos = [
            { lbl: 'Hoy', iso: hoyISO },
            { lbl: 'Mañana (+1d)', iso: sumarDiasFechaISOFinanzas(hoyISO, 1) },
            { lbl: '+3 días', iso: sumarDiasFechaISOFinanzas(hoyISO, 3) },
            { lbl: '+7 días', iso: sumarDiasFechaISOFinanzas(hoyISO, 7) },
            { lbl: 'Último (' + ultDiaMes + ')', iso: obtenerClaveFechaISOFinanzas(hoyDate.getFullYear(), hoyDate.getMonth(), ultDiaMes) },
            { lbl: 'Día 1 próx. mes', iso: obtenerClaveFechaISOFinanzas(proxMes.getFullYear(), proxMes.getMonth(), 1) }
        ];
        contAtajos.innerHTML = atajos.map(function(a) {
            return '<button type="button" class="btn-atajo-fecha-fin" onclick="seleccionarAtajoLoteRetrasosFin(\'' + a.iso + '\')">' + a.lbl + '</button>';
        }).join('');
    }

    renderizarContenidoModalReprogramarRetrasosFinanzas();
    modal.style.display = 'flex';
}

function cerrarModalReprogramarRetrasadosFinanzas() {
    var modal = document.getElementById('modal-reprogramar-retrasados-finanzas');
    if (modal) modal.style.display = 'none';
}

function refrescarModalReprogramarSiAbiertoFinanzas() {
    var modal = document.getElementById('modal-reprogramar-retrasados-finanzas');
    if (modal && modal.style.display === 'flex') {
        renderizarContenidoModalReprogramarRetrasosFinanzas();
    }
}

function cambiarFiltroModalRetrasosFinanzas(filtro) {
    REPROG_RETRASOS_FILTRO = filtro || 'todos';
    renderizarContenidoModalReprogramarRetrasosFinanzas();
}

function seleccionarAtajoLoteRetrasosFin(fechaISO) {
    var inLote = document.getElementById('reprog-lote-fecha');
    if (inLote && fechaISO) inLote.value = fechaISO;
}

function toggleSeleccionTodosRetrasadosFinanzas(checked) {
    var info = obtenerRetrasosFinanzas();
    var lista = obtenerListaFiltradaRetrasosFinanzas(info);
    lista.forEach(function(item) {
        REPROG_RETRASOS_SELECCIONADOS[item.uid] = !!checked;
    });
    renderizarContenidoModalReprogramarRetrasosFinanzas();
}

function alCambiarCheckItemRetrasoFinanzas(uid, checked) {
    REPROG_RETRASOS_SELECCIONADOS[uid] = !!checked;
    actualizarEstadoBotonLoteRetrasosFinanzas();
}

function alCambiarFechaItemRetrasoFinanzas(uid, valor) {
    if (valor) {
        REPROG_RETRASOS_FECHAS_DRAFT[uid] = valor;
        REPROG_RETRASOS_FECHAS_EDITADAS[uid] = true;
    }
    actualizarEstadoBotonLoteRetrasosFinanzas();
}

function obtenerListaFiltradaRetrasosFinanzas(info) {
    if (!info) return [];
    if (REPROG_RETRASOS_FILTRO === 'pagos') return info.pagos || [];
    if (REPROG_RETRASOS_FILTRO === 'cobros') return info.cobros || [];
    return info.todos || [];
}

function actualizarEstadoBotonLoteRetrasosFinanzas() {
    var info = obtenerRetrasosFinanzas();
    var lista = obtenerListaFiltradaRetrasosFinanzas(info);
    var seleccionados = lista.filter(function(x) { return REPROG_RETRASOS_SELECCIONADOS[x.uid] !== false; }).length;
    var editadasCount = lista.filter(function(x) { return !!REPROG_RETRASOS_FECHAS_EDITADAS[x.uid]; }).length;
    var chkAll = document.getElementById('reprog-lote-select-all');
    var lblAll = document.getElementById('reprog-lote-select-label');
    var btnLote = document.getElementById('btn-reprog-aplicar-todos');
    var btnInd = document.getElementById('btn-reprog-guardar-individuales');

    if (chkAll) chkAll.checked = (lista.length > 0 && seleccionados === lista.length);
    if (lblAll) lblAll.textContent = 'Seleccionar todos (' + seleccionados + '/' + lista.length + ')';
    if (btnLote) {
        btnLote.textContent = '🚀 Reprogramar Marcados (' + seleccionados + ')';
        btnLote.disabled = seleccionados === 0;
    }
    if (btnInd) {
        btnInd.textContent = editadasCount > 0
            ? ('💾 Guardar ' + editadasCount + ' Fecha' + (editadasCount === 1 ? '' : 's') + ' Editada' + (editadasCount === 1 ? '' : 's') + ' (c/u)')
            : '💾 Guardar Fechas Editadas (c/u)';
    }
}

function renderizarContenidoModalReprogramarRetrasosFinanzas() {
    var info = obtenerRetrasosFinanzas();
    var hoyISO = info.hoyISO || obtenerHoyISOFinanzas();
    var resEl = document.getElementById('reprog-ret-resumen');
    var fltEl = document.getElementById('reprog-ret-filtros');
    var listEl = document.getElementById('reprog-ret-lista');
    var loteBox = document.getElementById('reprog-lote-box');
    var btnGuardarInd = document.getElementById('btn-reprog-guardar-individuales');
    if (!listEl) return;

    if (resEl) {
        if (info.totalCount === 0) {
            resEl.style.background = 'rgba(16, 185, 129, 0.12)';
            resEl.style.borderColor = 'rgba(52, 211, 153, 0.35)';
            resEl.style.color = '#a7f3d0';
            resEl.innerHTML = '✅ <strong>¡Todo al día!</strong> Todos tus pagos y cobros están reprogramados o liquidados.';
        } else {
            resEl.style.background = 'rgba(239, 68, 68, 0.1)';
            resEl.style.borderColor = 'rgba(239, 68, 68, 0.28)';
            resEl.style.color = '#fecaca';
            resEl.innerHTML = 'Tienes <strong>' + info.countPagos + ' pago' + (info.countPagos === 1 ? '' : 's') + ' retrasado' + (info.countPagos === 1 ? '' : 's') +
                '</strong> (-$' + info.totalPagosUsd.toFixed(2) + ') y <strong>' + info.countCobros + ' cobro' + (info.countCobros === 1 ? '' : 's') +
                ' retrasado' + (info.countCobros === 1 ? '' : 's') + '</strong> (+$' + info.totalCobrosUsd.toFixed(2) + '). Reprogramalos todos juntos o pon una fecha distinta a cada uno.';
        }
    }

    if (fltEl) {
        var filtros = [
            { id: 'todos', lbl: '📋 Todos (' + info.totalCount + ')' },
            { id: 'pagos', lbl: '💳 Pagos (' + info.countPagos + ')' },
            { id: 'cobros', lbl: '💰 Cobros (' + info.countCobros + ')' }
        ];
        fltEl.innerHTML = filtros.map(function(fl) {
            return '<button type="button" class="trainer-filter-pill ' + (REPROG_RETRASOS_FILTRO === fl.id ? 'active' : '') +
                '" onclick="cambiarFiltroModalRetrasosFinanzas(\'' + fl.id + '\')">' + fl.lbl + '</button>';
        }).join('');
    }

    var lista = obtenerListaFiltradaRetrasosFinanzas(info);
    if (loteBox) loteBox.style.display = lista.length > 0 ? 'block' : 'none';
    if (btnGuardarInd) btnGuardarInd.style.display = lista.length > 0 ? 'inline-flex' : 'none';

    if (lista.length === 0) {
        listEl.innerHTML = '<div class="finanzas-empty-hint" style="margin: 0; padding: 26px 14px;">✅ Sin retrasos en esta categoría.</div>';
        actualizarEstadoBotonLoteRetrasosFinanzas();
        return;
    }

    var html = '';
    lista.forEach(function(item) {
        if (REPROG_RETRASOS_SELECCIONADOS[item.uid] === undefined) {
            REPROG_RETRASOS_SELECCIONADOS[item.uid] = true;
        }
        if (!REPROG_RETRASOS_FECHAS_DRAFT[item.uid]) {
            REPROG_RETRASOS_FECHAS_DRAFT[item.uid] = hoyISO;
        }
        var checked = REPROG_RETRASOS_SELECCIONADOS[item.uid] !== false;
        var draftFecha = REPROG_RETRASOS_FECHAS_DRAFT[item.uid];
        var safeUidAttr = String(item.uid).replace(/'/g, "\\'");
        var safeDomId = String(item.uid).replace(/[^a-zA-Z0-9_-]/g, '_');
        var esCobro = item.clase === 'cobro';
        var tipoBadge = esCobro
            ? '<span style="font-size:10px; font-weight:800; padding:2px 7px; border-radius:999px; background:rgba(245,158,11,0.18); color:#fbbf24; border:1px solid rgba(245,158,11,0.35);">💰 COBRO</span>'
            : '<span style="font-size:10px; font-weight:800; padding:2px 7px; border-radius:999px; background:rgba(239,68,68,0.18); color:#f87171; border:1px solid rgba(239,68,68,0.35);">💳 PAGO</span>';
        var btnLiquidar = '<button type="button" class="fin-reprog-btn-settle" onclick="liquidarDesdeRetrasosFinanzas(\'' + safeUidAttr + '\')">' +
            (esCobro ? '💰 Cobrar' : '💳 Pagar') + '</button>';

        html += `
        <div class="fin-reprog-item-card ${esCobro ? 'is-cobro' : ''}">
            <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;">
                <label style="display: flex; align-items: flex-start; gap: 8px; flex: 1; min-width: 0; cursor: pointer;">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="alCambiarCheckItemRetrasoFinanzas('${safeUidAttr}', this.checked)" style="width: 16px; height: 16px; margin-top: 2px; flex-shrink: 0; accent-color: #38bdf8;">
                    <div style="min-width: 0; flex: 1;">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 3px;">
                            ${tipoBadge}
                            <span class="cuota-badge-vencida">🚨 Hace ${item.diasRetraso}d · ${formatearFechaCorta(item.fechaISO)}</span>
                        </div>
                        <div style="font-size: 13px; font-weight: 800; color: #f8fafc; word-break: break-word;">${escaparHTML(item.titulo)}</div>
                        <div style="font-size: 11px; color: #94a3b8; margin-top: 1px;">${escaparHTML(item.categoriaTxt)}</div>
                    </div>
                </label>
                <div style="font-size: 14px; font-weight: 800; color: ${esCobro ? '#34d399' : '#f87171'}; flex-shrink: 0;">
                    ${esCobro ? '+$' : '-$'}${item.monto.toFixed(2)}
                </div>
            </div>
            <div class="fin-reprog-controls-row">
                <input type="date" id="reprog-fecha-${safeDomId}" data-reprog-uid="${escaparHTML(item.uid)}" class="fin-reprog-date-input" value="${draftFecha}" oninput="alCambiarFechaItemRetrasoFinanzas('${safeUidAttr}', this.value)" onchange="alCambiarFechaItemRetrasoFinanzas('${safeUidAttr}', this.value)">
                <button type="button" class="fin-reprog-btn-single" onclick="reprogramarItemIndividualRetrasosFinanzas('${safeUidAttr}')">📅 Mover</button>
                ${btnLiquidar}
            </div>
        </div>
        `;
    });

    listEl.innerHTML = html;
    actualizarEstadoBotonLoteRetrasosFinanzas();
}

function ejecutarReprogramacionMasivaFinanzas() {
    var inLote = document.getElementById('reprog-lote-fecha');
    var nuevaFecha = inLote ? inLote.value : '';
    if (!nuevaFecha || !/^\d{4}-\d{2}-\d{2}$/.test(nuevaFecha)) {
        alert("Selecciona una fecha válida para reprogramar en lote.");
        return;
    }

    var info = obtenerRetrasosFinanzas();
    var lista = obtenerListaFiltradaRetrasosFinanzas(info).filter(function(item) {
        return REPROG_RETRASOS_SELECCIONADOS[item.uid] !== false;
    });
    if (lista.length === 0) return;

    var movidos = 0;
    lista.forEach(function(item) {
        var res = aplicarCambioFechaItemFinanzaCore({
            origen: item.origen,
            id: item.id,
            cuotaNum: item.cuotaNum,
            mesClaveOrigen: item.mesOrigenRegla,
            esRecurrente: item.esRecurrente,
            nuevaFecha: nuevaFecha,
            alcance: 'solo_mes'
        });
        if (res) {
            movidos++;
            REPROG_RETRASOS_FECHAS_DRAFT[item.uid] = nuevaFecha;
            delete REPROG_RETRASOS_FECHAS_EDITADAS[item.uid];
        }
    });

    if (movidos > 0) {
        MonarcaDB.save(APP_STATE);
        renderizarFinanzas(APP_STATE.finanzas);
        if (typeof renderizarVendidosInventario === 'function') renderizarVendidosInventario();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca(movidos + ' movimientos reprogramados al ' + formatearFechaCorta(nuevaFecha), '📅');
        }
        var postInfo = obtenerRetrasosFinanzas();
        if (postInfo.totalCount === 0) {
            cerrarModalReprogramarRetrasadosFinanzas();
        }
    }
}

function reprogramarItemIndividualRetrasosFinanzas(uid) {
    var info = obtenerRetrasosFinanzas();
    var item = (info.todos || []).find(function(x) { return x.uid === uid; });
    if (!item) return;

    var safeDomId = String(uid).replace(/[^a-zA-Z0-9_-]/g, '_');
    var inFecha = document.getElementById('reprog-fecha-' + safeDomId);
    var nuevaFecha = inFecha ? inFecha.value : (REPROG_RETRASOS_FECHAS_DRAFT[uid] || '');
    if (!nuevaFecha || !/^\d{4}-\d{2}-\d{2}$/.test(nuevaFecha)) {
        alert("Selecciona una fecha válida para este movimiento.");
        return;
    }

    var titulo = aplicarCambioFechaItemFinanzaCore({
        origen: item.origen,
        id: item.id,
        cuotaNum: item.cuotaNum,
        mesClaveOrigen: item.mesOrigenRegla,
        esRecurrente: item.esRecurrente,
        nuevaFecha: nuevaFecha,
        alcance: 'solo_mes'
    });
    if (!titulo) return;

    delete REPROG_RETRASOS_FECHAS_EDITADAS[uid];
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.calUltimoMovimiento = { titulo: titulo, destinoFecha: nuevaFecha };

    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
    if (typeof renderizarVendidosInventario === 'function') renderizarVendidosInventario();
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('"' + titulo + '" movido al ' + formatearFechaCorta(nuevaFecha), '📅');
    }
}

function guardarFechasIndividualesRetrasosFinanzas() {
    var info = obtenerRetrasosFinanzas();
    var hoyISO = info.hoyISO || obtenerHoyISOFinanzas();
    var lista = obtenerListaFiltradaRetrasosFinanzas(info);
    if (lista.length === 0) return;

    var movidos = 0;
    lista.forEach(function(item) {
        var safeDomId = String(item.uid).replace(/[^a-zA-Z0-9_-]/g, '_');
        var inFecha = document.getElementById('reprog-fecha-' + safeDomId);
        var nuevaFecha = inFecha ? inFecha.value : (REPROG_RETRASOS_FECHAS_DRAFT[item.uid] || '');
        if (!nuevaFecha || !/^\d{4}-\d{2}-\d{2}$/.test(nuevaFecha)) return;

        var fueEditado = !!REPROG_RETRASOS_FECHAS_EDITADAS[item.uid] || (nuevaFecha !== hoyISO && nuevaFecha !== item.fechaISO);
        if (!fueEditado) return;

        var res = aplicarCambioFechaItemFinanzaCore({
            origen: item.origen,
            id: item.id,
            cuotaNum: item.cuotaNum,
            mesClaveOrigen: item.mesOrigenRegla,
            esRecurrente: item.esRecurrente,
            nuevaFecha: nuevaFecha,
            alcance: 'solo_mes'
        });
        if (res) {
            movidos++;
            delete REPROG_RETRASOS_FECHAS_EDITADAS[item.uid];
        }
    });

    if (movidos === 0) {
        alert("Cambia al menos una fecha en las tarjetas de abajo (o usa '📅 Mover' en la fila / '🚀 Reprogramar Marcados' arriba).");
        return;
    }

    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
    if (typeof renderizarVendidosInventario === 'function') renderizarVendidosInventario();
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(movidos + ' fecha(s) individual(es) guardada(s)', '💾');
    }
    var postInfo = obtenerRetrasosFinanzas();
    if (postInfo.totalCount === 0) {
        cerrarModalReprogramarRetrasadosFinanzas();
    }
}

function liquidarDesdeRetrasosFinanzas(uid) {
    var info = obtenerRetrasosFinanzas();
    var item = (info.todos || []).find(function(x) { return x.uid === uid; });
    if (!item) return;

    if (item.origen === 'ingreso' && typeof cobrarIngresoUI === 'function') {
        cobrarIngresoUI(item.id);
    } else if (item.origen === 'gasto' && typeof pagarGastoUI === 'function') {
        pagarGastoUI(item.id);
    } else if (item.origen === 'deuda_cuota' && typeof pagarCuotaDeudaUI === 'function') {
        pagarCuotaDeudaUI(item.id, parseInt(item.cuotaNum, 10) || 1);
    }
}

function obtenerAlertasFinanzasRetrasadasActivas() {
    if (!window.APP_STATE || !APP_STATE.finanzas) return [];
    var info = obtenerRetrasosFinanzas(APP_STATE.finanzas) || { totalCount: 0, countPagos: 0, countCobros: 0, pagos: [], cobros: [] };

    var alertas = [];
    if (info.countPagos > 0) {
        var listaP = info.pagos.slice(0, 3).map(function(p) {
            return p.titulo + ' (-$' + p.monto.toFixed(2) + ', ' + p.diasRetraso + 'd)';
        }).join(' · ');
        alertas.push({
            id: 'alerta-fin-retrasos-pagos',
            tipo: 'urgente',
            icono: '🚨',
            badge: 'Pagos Retrasados (' + info.countPagos + ')',
            color: '#ef4444',
            titulo: info.countPagos + ' ' + (info.countPagos === 1 ? 'Pago Retrasado' : 'Pagos Retrasados') + ' (-$' + info.totalPagosUsd.toFixed(2) + ')',
            metaLinea: '📅 Más antiguo: ' + info.pagos[0].fechaISO + ' (' + info.pagos[0].diasRetraso + 'd de atraso)',
            descripcion: listaP + (info.countPagos > 3 ? ' y ' + (info.countPagos - 3) + ' más' : ''),
            acciones: [
                {
                    tipo: 'primary',
                    texto: '📅 Reprogramar Pagos',
                    fn: "cerrarCentroNotificaciones(); if(typeof cambiarVista==='function') cambiarVista('vista-finanzas'); setTimeout(function(){ if(typeof abrirModalReprogramarRetrasadosFinanzas==='function') abrirModalReprogramarRetrasadosFinanzas('pagos'); }, 60);"
                }
            ]
        });
    }

    if (info.countCobros > 0) {
        var listaC = info.cobros.slice(0, 3).map(function(c) {
            return c.titulo + ' (+$' + c.monto.toFixed(2) + ', ' + c.diasRetraso + 'd)';
        }).join(' · ');
        var accionesCobros = [
            {
                tipo: 'primary',
                texto: '📅 Reprogramar Cobros',
                fn: "cerrarCentroNotificaciones(); if(typeof cambiarVista==='function') cambiarVista('vista-finanzas'); setTimeout(function(){ if(typeof abrirModalReprogramarRetrasadosFinanzas==='function') abrirModalReprogramarRetrasadosFinanzas('cobros'); }, 60);"
            }
        ];
        var primerCobroWaVenc = null;
        if (typeof evaluarEstadoCobroWhatsAppIngreso === 'function' && Array.isArray(APP_STATE.finanzas.ingresos)) {
            for (var ci = 0; ci < info.cobros.length; ci++) {
                var cObj = info.cobros[ci];
                var ingRef = APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === cObj.id; });
                if (ingRef && evaluarEstadoCobroWhatsAppIngreso(ingRef, cObj.fechaISO)) {
                    primerCobroWaVenc = ingRef.id;
                    break;
                }
            }
        }
        if (primerCobroWaVenc) {
            accionesCobros.push({
                tipo: 'secondary',
                texto: '💬 Cobrar por WhatsApp',
                fn: "cerrarCentroNotificaciones(); if(typeof cambiarVista==='function') cambiarVista('vista-finanzas'); setTimeout(function(){ if(typeof abrirModalCobroWhatsAppFinanzas==='function') abrirModalCobroWhatsAppFinanzas('" + primerCobroWaVenc + "'); }, 80);"
            });
        }
        alertas.push({
            id: 'alerta-fin-retrasos-cobros',
            tipo: 'urgente',
            icono: '⚠️',
            badge: 'Cobros Retrasados (' + info.countCobros + ')',
            color: '#f59e0b',
            titulo: info.countCobros + ' ' + (info.countCobros === 1 ? 'Cobro Retrasado' : 'Cobros Retrasados') + ' (+$' + info.totalCobrosUsd.toFixed(2) + ')',
            metaLinea: '📅 Más antiguo: ' + info.cobros[0].fechaISO + ' (' + info.cobros[0].diasRetraso + 'd de atraso)',
            descripcion: listaC + (info.countCobros > 3 ? ' y ' + (info.countCobros - 3) + ' más' : ''),
            acciones: accionesCobros
        });
    }

    if (typeof obtenerCobrosProximosWhatsAppFinanzas === 'function') {
        var proximosWa = obtenerCobrosProximosWhatsAppFinanzas(APP_STATE.finanzas);
        if (proximosWa && proximosWa.length > 0) {
            var totalProxUsd = proximosWa.reduce(function(acc, p) { return acc + (Number(p.item.monto) || 0); }, 0);
            var listaProx = proximosWa.slice(0, 3).map(function(p) {
                return (p.datos.personaDisplay || p.item.fuente || 'Cobro') + ' (+$' + (Number(p.item.monto) || 0).toFixed(2) + ', ' + p.estado.etiquetaTiempo + ')';
            }).join(' · ');
            var primeroProx = proximosWa[0];
            var tabDest = primeroProx.tipoDestino === 'almacen' ? 'almacen' : 'aleatorios';
            alertas.push({
                id: 'alerta-fin-cobros-wa-proximos',
                tipo: 'recordatorio',
                icono: '💬',
                badge: 'Cobros Próximos ≤3d (' + proximosWa.length + ')',
                color: '#10b981',
                titulo: proximosWa.length + ' ' + (proximosWa.length === 1 ? 'Cobro Próximo a Recordar' : 'Cobros Próximos a Recordar') + ' (+$' + totalProxUsd.toFixed(2) + ')',
                metaLinea: '⏱️ Más cercano: ' + primeroProx.estado.fechaISO + ' (' + primeroProx.estado.etiquetaTiempo + ')',
                descripcion: listaProx + (proximosWa.length > 3 ? ' y ' + (proximosWa.length - 3) + ' más' : ''),
                acciones: [
                    {
                        tipo: 'primary',
                        texto: '💬 Enviar Recordatorio WA',
                        fn: "cerrarCentroNotificaciones(); if(typeof cambiarVista==='function') cambiarVista('vista-finanzas'); setTimeout(function(){ if(typeof cambiarTabIngresos==='function') cambiarTabIngresos('" + tabDest + "'); if(typeof abrirModalCobroWhatsAppFinanzas==='function') abrirModalCobroWhatsAppFinanzas('" + primeroProx.item.id + "'); }, 80);"
                    }
                ]
            });
        }
    }

    return alertas;
}

if (typeof window !== 'undefined') {
    window.obtenerRetrasosFinanzas = obtenerRetrasosFinanzas;
    window.obtenerAlertasFinanzasRetrasadasActivas = obtenerAlertasFinanzasRetrasadasActivas;
    window.abrirModalReprogramarRetrasadosFinanzas = abrirModalReprogramarRetrasadosFinanzas;
    window.cerrarModalReprogramarRetrasadosFinanzas = cerrarModalReprogramarRetrasadosFinanzas;
    window.cambiarFiltroModalRetrasosFinanzas = cambiarFiltroModalRetrasosFinanzas;
    window.seleccionarAtajoLoteRetrasosFin = seleccionarAtajoLoteRetrasosFin;
    window.toggleSeleccionTodosRetrasadosFinanzas = toggleSeleccionTodosRetrasadosFinanzas;
    window.alCambiarCheckItemRetrasoFinanzas = alCambiarCheckItemRetrasoFinanzas;
    window.alCambiarFechaItemRetrasoFinanzas = alCambiarFechaItemRetrasoFinanzas;
    window.ejecutarReprogramacionMasivaFinanzas = ejecutarReprogramacionMasivaFinanzas;
    window.reprogramarItemIndividualRetrasosFinanzas = reprogramarItemIndividualRetrasosFinanzas;
    window.guardarFechasIndividualesRetrasosFinanzas = guardarFechasIndividualesRetrasosFinanzas;
    window.liquidarDesdeRetrasosFinanzas = liquidarDesdeRetrasosFinanzas;
}

// ==========================================================================
// TASAS OFICIALES DEL DÍA (BCV USD & EURO) · DolarAPI VE CON ACTUALIZACIÓN DIARIA
// ==========================================================================

var MONARCA_TASAS_BCV_API_URL = 'https://ve.dolarapi.com/v1/cotizaciones';
var MONARCA_TASAS_DOLARES_API_URL = 'https://ve.dolarapi.com/v1/dolares';
var MONARCA_TASAS_BCV_STORAGE_KEY = 'MONARCA_TASAS_BCV_V1';
var MONARCA_TASAS_REFRESH_MAX_AGE_MS = 4 * 60 * 60 * 1000;
var _monarcaTasasTimerId = null;

function obtenerFechaClaveHoyTasas() {
    if (typeof obtenerClaveFechaLocal === 'function') {
        return obtenerClaveFechaLocal();
    }
    var h = new Date();
    return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0');
}

function leerCacheTasasBCV() {
    try {
        var raw = localStorage.getItem(MONARCA_TASAS_BCV_STORAGE_KEY);
        if (!raw) return null;
        var obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') return obj;
    } catch (e) {}
    return null;
}

function guardarCacheTasasBCV(payload) {
    try {
        localStorage.setItem(MONARCA_TASAS_BCV_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {}
}

function extraerTasasDeCotizaciones(data, dolaresData) {
    var cotArr = Array.isArray(data) ? data : [];
    var dolArr = Array.isArray(dolaresData) ? dolaresData : [];

    var usdItem = cotArr.find(function(x) {
        return x && String(x.moneda).toUpperCase() === 'USD' && String(x.fuente).toLowerCase() === 'oficial';
    }) || dolArr.find(function(x) {
        return x && String(x.moneda).toUpperCase() === 'USD' && String(x.fuente).toLowerCase() === 'oficial';
    }) || cotArr.find(function(x) {
        return x && String(x.moneda).toUpperCase() === 'USD';
    });

    var eurItem = cotArr.find(function(x) {
        return x && String(x.moneda).toUpperCase() === 'EUR' && String(x.fuente).toLowerCase() === 'oficial';
    }) || cotArr.find(function(x) {
        return x && String(x.moneda).toUpperCase() === 'EUR';
    });

    var parItem = dolArr.find(function(x) {
        return x && String(x.fuente).toLowerCase() === 'paralelo';
    }) || cotArr.find(function(x) {
        return x && String(x.fuente).toLowerCase() === 'paralelo';
    });

    var usdVal = usdItem ? Number(usdItem.promedio || usdItem.venta || usdItem.compra) : NaN;
    var eurVal = eurItem ? Number(eurItem.promedio || eurItem.venta || eurItem.compra) : NaN;
    var parVal = parItem ? Number(parItem.promedio || parItem.venta || parItem.compra) : NaN;

    if ((isNaN(usdVal) || usdVal <= 0) && (isNaN(eurVal) || eurVal <= 0) && (isNaN(parVal) || parVal <= 0)) {
        return null;
    }

    return {
        usd: (!isNaN(usdVal) && usdVal > 0) ? usdVal : null,
        eur: (!isNaN(eurVal) && eurVal > 0) ? eurVal : null,
        paralelo: (!isNaN(parVal) && parVal > 0) ? parVal : null,
        fechaApiUsd: usdItem ? (usdItem.fechaActualizacion || '') : '',
        fechaApiEur: eurItem ? (eurItem.fechaActualizacion || '') : '',
        fechaApiParalelo: parItem ? (parItem.fechaActualizacion || '') : ''
    };
}

function formatearTasaBsDisplay(valor, decimales) {
    var num = Number(valor);
    if (isNaN(num) || num <= 0) return 'Bs. --';
    var dec = typeof decimales === 'number' ? decimales : 2;
    try {
        return 'Bs. ' + num.toLocaleString('es-VE', {
            minimumFractionDigits: dec,
            maximumFractionDigits: dec
        });
    } catch (e) {
        return 'Bs. ' + num.toFixed(dec);
    }
}

function formatearFechaApiCorta(isoStr) {
    if (!isoStr || typeof isoStr !== 'string') return '';
    var ymd = isoStr.slice(0, 10);
    var p = ymd.split('-');
    if (p.length === 3) {
        return p[2] + '/' + p[1] + '/' + p[0];
    }
    return ymd;
}

function convertirMontoConTasas() {
    var inMonto = document.getElementById('finanzas-tasa-calc-monto');
    var selOrigen = document.getElementById('finanzas-tasa-calc-origen');
    var outEl = document.getElementById('finanzas-tasa-calc-resultado');
    if (!outEl) return;

    var cache = leerCacheTasasBCV();
    var usd = cache && Number(cache.usd) > 0 ? Number(cache.usd) : 0;
    var eur = cache && Number(cache.eur) > 0 ? Number(cache.eur) : 0;
    var par = cache && Number(cache.paralelo) > 0 ? Number(cache.paralelo) : 0;

    if (!usd && !eur && !par) {
        outEl.textContent = 'Esperando tasas de DolarAPI...';
        return;
    }

    var monto = inMonto ? parseFloat(inMonto.value) : 0;
    if (isNaN(monto) || monto < 0) monto = 0;
    var origen = selOrigen ? selOrigen.value : 'USD';

    if (origen === 'USD') {
        if (!usd) {
            outEl.textContent = 'Tasa BCV USD no disponible';
            return;
        }
        var bsDesdeUsd = monto * usd;
        var equivEur = eur ? (' · ≈ €' + (bsDesdeUsd / eur).toFixed(2) + ' EUR') : '';
        outEl.innerHTML = 'BCV: <strong style="color:#34d399;">' + formatearTasaBsDisplay(bsDesdeUsd, 2) + '</strong>' + equivEur;
    } else if (origen === 'PARALELO') {
        if (!par) {
            outEl.textContent = 'Tasa Paralelo no disponible';
            return;
        }
        var bsDesdePar = monto * par;
        var equivBcv = usd ? (' · ≈ $' + (bsDesdePar / usd).toFixed(2) + ' BCV') : '';
        outEl.innerHTML = 'Paralelo: <strong style="color:#fbbf24;">' + formatearTasaBsDisplay(bsDesdePar, 2) + '</strong>' + equivBcv;
    } else if (origen === 'EUR') {
        if (!eur) {
            outEl.textContent = 'Tasa Euro no disponible';
            return;
        }
        var bsDesdeEur = monto * eur;
        var equivUsd = usd ? (' · ≈ $' + (bsDesdeEur / usd).toFixed(2) + ' USD') : '';
        outEl.innerHTML = 'Equivale a <strong style="color:#7dd3fc;">' + formatearTasaBsDisplay(bsDesdeEur, 2) + '</strong>' + equivUsd;
    } else {
        var partes = [];
        if (usd) partes.push('<strong style="color:#34d399;">$' + (monto / usd).toFixed(2) + ' BCV</strong>');
        if (par) partes.push('<strong style="color:#fbbf24;">$' + (monto / par).toFixed(2) + ' Par.</strong>');
        if (eur) partes.push('<strong style="color:#7dd3fc;">€' + (monto / eur).toFixed(2) + ' EUR</strong>');
        outEl.innerHTML = 'Equivale a ' + partes.join(' · ');
    }
}

function togglePanelTasasFinanzas(forzarAbrir) {
    var card = document.getElementById('finanzas-tasas-card');
    var btn = document.getElementById('btn-toggle-panel-tasas');
    if (!card) return;
    var abrir = (forzarAbrir === true) ? true : (card.style.display === 'none' || getComputedStyle(card).display === 'none');
    card.style.display = abrir ? 'block' : 'none';
    if (btn) btn.classList.toggle('is-open', abrir);
    if (abrir) {
        try { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    }
}
if (typeof window !== 'undefined') {
    window.togglePanelTasasFinanzas = togglePanelTasasFinanzas;
}

function renderizarTasasBCV(estadoFetch, errorMsg) {
    var valBcv = document.getElementById('finanzas-valor-tasa-bcv');
    var subBcv = document.getElementById('finanzas-sub-tasa-bcv');
    var valEur = document.getElementById('finanzas-valor-tasa-euro');
    var subEur = document.getElementById('finanzas-sub-tasa-euro');
    var valPar = document.getElementById('finanzas-valor-tasa-paralelo');
    var subPar = document.getElementById('finanzas-sub-tasa-paralelo');
    var badge = document.getElementById('finanzas-tasas-estado-badge');
    var fechaEl = document.getElementById('finanzas-tasas-fecha-actualizacion');
    var btnAct = document.getElementById('btn-actualizar-tasas-bcv');
    var miniTicker = document.getElementById('tasas-mini-ticker');
    var btnMini = document.getElementById('btn-actualizar-tasas-bcv-mini');

    var cache = leerCacheTasasBCV();
    var hoyClave = obtenerFechaClaveHoyTasas();

    if (miniTicker) {
        var bcvShort = (cache && cache.usd) ? Number(cache.usd).toFixed(2) : '--';
        var parShort = (cache && cache.paralelo) ? Number(cache.paralelo).toFixed(2) : '--';
        miniTicker.textContent = estadoFetch === 'loading'
            ? 'Actualizando tasas...'
            : ('BCV ' + bcvShort + ' · PAR ' + parShort);
    }
    if (btnMini) {
        btnMini.disabled = (estadoFetch === 'loading');
        var icoSyncMini = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>';
        btnMini.innerHTML = (estadoFetch === 'loading') ? ('<span class="onyx-spin">' + icoSyncMini + '</span>') : icoSyncMini;
    }

    if (!valBcv && !valEur && !valPar && !badge) return;

    if (cache && cache.usd) {
        if (valBcv) valBcv.textContent = formatearTasaBsDisplay(cache.usd, 2);
        if (subBcv) subBcv.textContent = 'Exacta: ' + Number(cache.usd).toFixed(4) + ' Bs/$ · Oficial BCV';
    } else {
        if (valBcv) valBcv.textContent = 'Bs. --';
        if (subBcv) subBcv.textContent = estadoFetch === 'loading' ? 'Consultando ve.dolarapi.com...' : 'Sin datos disponibles';
    }

    if (cache && cache.eur) {
        if (valEur) valEur.textContent = formatearTasaBsDisplay(cache.eur, 2);
        if (subEur) subEur.textContent = 'Exacta: ' + Number(cache.eur).toFixed(4) + ' Bs/€ · Oficial BCV';
    } else {
        if (valEur) valEur.textContent = 'Bs. --';
        if (subEur) subEur.textContent = estadoFetch === 'loading' ? 'Consultando ve.dolarapi.com...' : 'Sin datos disponibles';
    }

    if (cache && cache.paralelo) {
        if (valPar) valPar.textContent = formatearTasaBsDisplay(cache.paralelo, 2);
        if (subPar) subPar.textContent = 'Exacta: ' + Number(cache.paralelo).toFixed(2) + ' Bs/$ · Mercado/USDT';
    } else {
        if (valPar) valPar.textContent = 'Bs. --';
        if (subPar) subPar.textContent = estadoFetch === 'loading' ? 'Consultando ve.dolarapi.com...' : 'Sin datos disponibles';
    }

    if (badge) {
        badge.classList.remove('is-ok', 'is-warn');
        if (estadoFetch === 'loading') {
            badge.textContent = '⏳ Actualizando...';
        } else if (cache && errorMsg) {
            badge.textContent = '⚠️ Offline · Caché guardado';
            badge.classList.add('is-warn');
        } else if (cache && cache.fechaConsultaLocal === hoyClave) {
            badge.textContent = '✓ Actualizado hoy';
            badge.classList.add('is-ok');
        } else if (cache) {
            badge.textContent = '✓ Caché (' + (cache.fechaConsultaLocal || '') + ')';
        } else if (errorMsg) {
            badge.textContent = '⚠️ Error al conectar';
            badge.classList.add('is-warn');
        } else {
            badge.textContent = 'Pendiente';
        }
    }

    if (fechaEl) {
        if (cache) {
            var fechaApi = formatearFechaApiCorta(cache.fechaApiUsd || cache.fechaApiEur);
            var horaSync = '';
            if (cache.consultadoEn) {
                var dSync = new Date(cache.consultadoEn);
                horaSync = String(dSync.getHours()).padStart(2, '0') + ':' + String(dSync.getMinutes()).padStart(2, '0');
            }
            fechaEl.textContent = (fechaApi ? 'BCV: ' + fechaApi : 'BCV') + (horaSync ? ' · Sync ' + horaSync : '');
        } else if (errorMsg) {
            fechaEl.textContent = 'Sin conexión a ve.dolarapi.com';
        }
    }

    if (btnAct) {
        btnAct.disabled = (estadoFetch === 'loading');
        btnAct.textContent = (estadoFetch === 'loading') ? '⏳...' : '🔄 Actualizar';
    }

    convertirMontoConTasas();
    if (typeof renderizarTarjetasFinanzas === 'function') {
        renderizarTarjetasFinanzas();
    }
    if (typeof actualizarResumenTarjetasUI === 'function') {
        actualizarResumenTarjetasUI();
    }
    if (typeof renderizarPlanificacionFinanzas === 'function') {
        renderizarPlanificacionFinanzas();
    }
}

function necesitaActualizarTasasDiarias(cache, hoyClave) {
    if (!cache || (!cache.usd && !cache.eur) || !cache.paralelo) return true;
    if (cache.fechaConsultaLocal !== hoyClave) return true;
    if (!cache.consultadoEn || (Date.now() - cache.consultadoEn) > MONARCA_TASAS_REFRESH_MAX_AGE_MS) return true;
    return false;
}

function actualizarTasasBCV(forzar) {
    var hoyClave = obtenerFechaClaveHoyTasas();
    var cache = leerCacheTasasBCV();

    if (!forzar && !necesitaActualizarTasasDiarias(cache, hoyClave)) {
        renderizarTasasBCV('idle');
        return Promise.resolve(cache);
    }

    if (window._monarcaTasasFetchPromise) {
        return window._monarcaTasasFetchPromise;
    }

    renderizarTasasBCV('loading');

    var pCot = fetch(MONARCA_TASAS_BCV_API_URL, { cache: 'no-store' })
        .then(function(r) { return r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)); });
    var pDol = fetch(MONARCA_TASAS_DOLARES_API_URL, { cache: 'no-store' })
        .then(function(r) { return r.ok ? r.json() : null; })
        .catch(function() { return null; });

    window._monarcaTasasFetchPromise = Promise.all([
        pCot.catch(function(err) { return { __err: err }; }),
        pDol
    ])
        .then(function(res) {
            var cotData = res[0];
            var dolData = res[1];
            if (cotData && cotData.__err && !Array.isArray(dolData)) {
                throw cotData.__err;
            }
            var parsed = extraerTasasDeCotizaciones(
                (cotData && !cotData.__err) ? cotData : [],
                dolData
            );
            if (!parsed) throw new Error('Respuesta sin tasas BCV/Euro válidas');
            var nuevoCache = {
                usd: parsed.usd || (cache && cache.usd) || null,
                eur: parsed.eur || (cache && cache.eur) || null,
                paralelo: parsed.paralelo || (cache && cache.paralelo) || null,
                fechaApiUsd: parsed.fechaApiUsd || (cache && cache.fechaApiUsd) || '',
                fechaApiEur: parsed.fechaApiEur || (cache && cache.fechaApiEur) || '',
                fechaApiParalelo: parsed.fechaApiParalelo || (cache && cache.fechaApiParalelo) || '',
                fechaConsultaLocal: obtenerFechaClaveHoyTasas(),
                consultadoEn: Date.now(),
                fuenteUrl: MONARCA_TASAS_BCV_API_URL
            };
            guardarCacheTasasBCV(nuevoCache);
            renderizarTasasBCV('idle');
            if (forzar && typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca('Tasas BCV, Euro y Paralelo actualizadas', '🏦');
            }
            return nuevoCache;
        })
        .catch(function(err) {
            console.warn('[Tasas BCV DolarAPI]', err && err.message ? err.message : err);
            renderizarTasasBCV('error', (err && err.message) ? err.message : 'Error de red');
            return leerCacheTasasBCV();
        })
        .finally(function() {
            window._monarcaTasasFetchPromise = null;
        });

    return window._monarcaTasasFetchPromise;
}

function iniciarAutoActualizacionTasasBCV() {
    if (_monarcaTasasTimerId) clearInterval(_monarcaTasasTimerId);
    // Sincronización diaria automática en arranque y chequeo cada 30 min ante cambio de día
    setTimeout(function() {
        actualizarTasasBCV(false);
    }, 1500);
    _monarcaTasasTimerId = setInterval(function() {
        actualizarTasasBCV(false);
    }, 30 * 60 * 1000);
}

// ==========================================================================
// MÓDULO: TARJETAS Y CONTROL CAMBIARIO (PROVINCIAL, VENEZUELA, BINANCE, TODOTICKET)
// ==========================================================================

var MONARCA_BANCOS_TARJETAS = {
    provincial: {
        id: 'provincial',
        nombre: 'Provincial',
        bancoPagoNombre: 'BBVA Provincial',
        subtitulo: 'BBVA Provincial · Bolívares (Bs.)',
        monedaBase: 'VES',
        tasaPorDefecto: 'bcv',
        accent: '#3b82f6',
        siglas: 'PRV'
    },
    venezuela: {
        id: 'venezuela',
        nombre: 'Venezuela',
        bancoPagoNombre: 'Banco de Venezuela',
        subtitulo: 'Banco de Venezuela · Bolívares (Bs.)',
        monedaBase: 'VES',
        tasaPorDefecto: 'bcv',
        accent: '#ef4444',
        siglas: 'BDV'
    },
    binance: {
        id: 'binance',
        nombre: 'Binance',
        bancoPagoNombre: 'Binance Pay',
        subtitulo: 'Binance · Dólares / USDT',
        monedaBase: 'USD',
        tasaPorDefecto: 'paralelo',
        accent: '#f59e0b',
        siglas: 'BNB'
    },
    todoticket: {
        id: 'todoticket',
        nombre: 'Todoticket',
        bancoPagoNombre: 'Todoticket',
        subtitulo: 'Todoticket · Bolívares (Bs.)',
        monedaBase: 'VES',
        tasaPorDefecto: 'bcv',
        accent: '#10b981',
        siglas: 'TDT'
    },
    krece: {
        id: 'krece',
        nombre: 'Krece',
        bancoPagoNombre: 'Krece Crédito',
        subtitulo: 'Línea de Crédito · Préstamos y Cuotas ($)',
        monedaBase: 'USD',
        esCredito: true,
        tasaPorDefecto: 'bcv',
        accent: '#06b6d4',
        siglas: 'KRC'
    }
};

function _esTarjetaCreditoKrece(t) {
    return Boolean(t && (t.esCredito === true || String(t.banco || '').toLowerCase() === 'krece'));
}

function calcularEstadoKreceTarjeta(tarjeta) {
    var limite = Math.max(0, Number(tarjeta && tarjeta.limiteCredito) || 60);
    var deudas = (APP_STATE && APP_STATE.finanzas && Array.isArray(APP_STATE.finanzas.deudas))
        ? APP_STATE.finanzas.deudas
        : [];
    var hoyIso = (typeof obtenerClaveFechaLocal === 'function')
        ? obtenerClaveFechaLocal()
        : new Date().toISOString().slice(0, 10);
    var hoyDt = new Date(hoyIso + 'T00:00:00');

    var capitalUsado = 0;
    var totalPorPagar = 0;
    var totalVencido = 0;
    var cuotasVencidasCount = 0;
    var deudasActivas = [];

    deudas.forEach(function(d) {
        if (!d) return;
        var vinculada = (tarjeta && d.tarjetaCreditoId === tarjeta.id) ||
            (d.origenKrece === true && (!d.tarjetaCreditoId || (tarjeta && tarjeta.id === 'TRJ-KRECE-MAIN')));
        if (!vinculada) return;
        if (typeof normalizarDeuda === 'function') normalizarDeuda(d);
        if (d.pagada || (Number(d.montoRestante) || 0) <= 0.009) return;

        var totalD = Math.max(0.01, Number(d.montoTotal) || Number(d.montoRestante) || 0);
        var restD = Math.max(0, Number(d.montoRestante) || 0);
        var capBase = (Number(d.capitalKrece) > 0) ? Number(d.capitalKrece) : totalD;
        var ratioPend = Math.min(1, restD / totalD);
        var capPend = Math.round(capBase * ratioPend * 100) / 100;

        capitalUsado += capPend;
        totalPorPagar += restD;

        var proxFecha = '';
        var tieneVencida = false;
        (d.cuotas || []).forEach(function(c) {
            if (!c || c.pagada) return;
            var fC = String(c.fecha || '');
            var faltaC = Math.max(0, (Number(c.monto) || 0) - (Number(c.montoAbonado) || 0));
            if (fC && fC < hoyIso) {
                tieneVencida = true;
                totalVencido += faltaC;
                cuotasVencidasCount++;
            }
            if (fC && (!proxFecha || fC < proxFecha)) {
                proxFecha = fC;
            }
        });

        var diasFaltan = null;
        if (proxFecha) {
            var dtP = new Date(proxFecha + 'T00:00:00');
            if (!isNaN(dtP.getTime()) && !isNaN(hoyDt.getTime())) {
                diasFaltan = Math.round((dtP.getTime() - hoyDt.getTime()) / 86400000);
            }
        }

        deudasActivas.push({
            id: d.id,
            nombre: d.nombre || 'Préstamo personal',
            montoRestante: Math.round(restD * 100) / 100,
            capitalPendiente: capPend,
            proxFecha: proxFecha,
            diasFaltan: diasFaltan,
            vencida: tieneVencida,
            cuotasPagadas: Number(d.cuotasPagadas) || 0,
            cuotasTotal: Number(d.cuotasTotal) || 1
        });
    });

    deudasActivas.sort(function(a, b) {
        if (a.vencida !== b.vencida) return a.vencida ? -1 : 1;
        return String(a.proxFecha || '9999-99-99').localeCompare(String(b.proxFecha || '9999-99-99'));
    });

    capitalUsado = Math.round(Math.min(limite, capitalUsado) * 100) / 100;
    var disponible = Math.round(Math.max(0, limite - capitalUsado) * 100) / 100;
    var pctUsado = limite > 0 ? Math.min(100, Math.round((capitalUsado / limite) * 100)) : 100;

    return {
        limiteCredito: limite,
        capitalUsado: capitalUsado,
        disponible: disponible,
        pctUsado: pctUsado,
        totalPorPagar: Math.round(totalPorPagar * 100) / 100,
        totalVencido: Math.round(totalVencido * 100) / 100,
        cuotasVencidasCount: cuotasVencidasCount,
        bloqueada: (totalVencido > 0.009 || disponible <= 0.009),
        deudasActivas: deudasActivas
    };
}

function asegurarTarjetaKreceInicial(f) {
    if (!f) return;
    if (f._kreceInicializado) return;
    if (!Array.isArray(f.tarjetas)) f.tarjetas = [];
    if (!Array.isArray(f.deudas)) f.deudas = [];

    var elimTrj = (APP_STATE && APP_STATE._eliminados && Array.isArray(APP_STATE._eliminados.finanzas_tarjetas))
        ? APP_STATE._eliminados.finanzas_tarjetas
        : [];
    if (elimTrj.indexOf('TRJ-KRECE-MAIN') !== -1) {
        f._kreceInicializado = true;
        return;
    }

    var yaTieneKrece = f.tarjetas.some(function(t) { return _esTarjetaCreditoKrece(t); });
    var now = Date.now();
    if (!yaTieneKrece) {
        f.tarjetas.push({
            id: 'TRJ-KRECE-MAIN',
            banco: 'krece',
            alias: 'Línea de Crédito',
            monedaBase: 'USD',
            esCredito: true,
            limiteCredito: 60,
            tasaTipo: 'bcv',
            saldoBs: 0,
            saldoUsd: 0,
            usdReferenciaBase: 0,
            datosPago: { bancoPago: 'Krece Crédito' },
            fechaCreacion: now,
            fechaActualizacion: now,
            historial: []
        });
    }

    var elimDeu = (APP_STATE && APP_STATE._eliminados && Array.isArray(APP_STATE._eliminados.finanzas_deudas))
        ? APP_STATE._eliminados.finanzas_deudas
        : [];

    var prestamosIniciales = [
        { id: 'DEU-KRECE-VENC-1', nombre: 'Krece · Préstamo personal (Vencida #1)', capital: 10, comision: 1, total: 11, fecha: '2026-12-10' },
        { id: 'DEU-KRECE-VENC-2', nombre: 'Krece · Préstamo personal (Vencida #2)', capital: 10, comision: 1, total: 11, fecha: '2026-12-12' },
        { id: 'DEU-KRECE-PROX-1', nombre: 'Krece · Préstamo personal (En 6 días)', capital: 15, comision: 2, total: 17, fecha: '2026-12-21' },
        { id: 'DEU-KRECE-PROX-2', nombre: 'Krece · Préstamo personal (En 7 días · $6)', capital: 5, comision: 1, total: 6, fecha: '2026-12-22' },
        { id: 'DEU-KRECE-PROX-3', nombre: 'Krece · Préstamo personal (En 7 días · $22)', capital: 20, comision: 2, total: 22, fecha: '2026-12-22' }
    ];

    prestamosIniciales.forEach(function(pk, idx) {
        if (elimDeu.indexOf(pk.id) !== -1) return;
        var existeD = f.deudas.some(function(d) { return d && d.id === pk.id; });
        if (existeD) return;
        f.deudas.push({
            id: pk.id,
            nombre: pk.nombre,
            montoTotal: pk.total,
            montoRestante: pk.total,
            cuotasTotal: 1,
            cuotasPagadas: 0,
            montoCuota: pk.total,
            frecuencia: 'quincenal',
            aMiRitmo: false,
            fechaPrimeraCuota: pk.fecha,
            pagada: false,
            origenKrece: true,
            tarjetaCreditoId: 'TRJ-KRECE-MAIN',
            capitalKrece: pk.capital,
            comisionKrece: pk.comision,
            cuotas: [{
                num: 1,
                monto: pk.total,
                fecha: pk.fecha,
                pagada: false,
                montoAbonado: 0,
                fechaPago: null
            }],
            abonosLibres: [],
            fechaCreacion: now + idx,
            fechaActualizacion: now + idx
        });
    });

    f._kreceInicializado = true;
    if (typeof MonarcaDB !== 'undefined' && typeof APP_STATE !== 'undefined' && APP_STATE) {
        MonarcaDB.save(APP_STATE);
    }
}

function asegurarTarjetaBinanceVirtualInicial(f) {
    if (!f) return;
    if (f._binanceVirtualInicializada) return;
    if (!Array.isArray(f.tarjetas)) f.tarjetas = [];

    var elimTrj = (APP_STATE && APP_STATE._eliminados && Array.isArray(APP_STATE._eliminados.finanzas_tarjetas))
        ? APP_STATE._eliminados.finanzas_tarjetas
        : [];
    if (elimTrj.indexOf('TRJ-BINANCE-VIRTUAL') !== -1) {
        f._binanceVirtualInicializada = true;
        return;
    }

    var yaTieneBinance = f.tarjetas.some(function(t) {
        return t && String(t.banco || '').toLowerCase() === 'binance';
    });
    if (!yaTieneBinance) {
        var now = Date.now();
        f.tarjetas.push({
            id: 'TRJ-BINANCE-VIRTUAL',
            banco: 'binance',
            alias: 'Tarjeta Virtual',
            monedaBase: 'USD',
            tasaTipo: 'paralelo',
            saldoBs: 0,
            saldoUsd: 0,
            usdReferenciaBase: 0,
            tasaRegistroInicial: 0,
            datosPago: { bancoPago: 'Binance Virtual Mastercard' },
            fechaCreacion: now,
            fechaActualizacion: now,
            historial: []
        });
    }

    f._binanceVirtualInicializada = true;
    if (typeof MonarcaDB !== 'undefined' && typeof APP_STATE !== 'undefined' && APP_STATE) {
        MonarcaDB.save(APP_STATE);
    }
}

function asegurarArrayTarjetasFinanzas() {
    if (!APP_STATE.finanzas) {
        APP_STATE.finanzas = JSON.parse(JSON.stringify(DEFAULT_STATE.finanzas));
    }
    if (!Array.isArray(APP_STATE.finanzas.tarjetas)) {
        APP_STATE.finanzas.tarjetas = [];
    }
    return APP_STATE.finanzas.tarjetas;
}

function obtenerInfoBancoTarjeta(bancoKey) {
    return MONARCA_BANCOS_TARJETAS[String(bancoKey || '').toLowerCase()] || MONARCA_BANCOS_TARJETAS.provincial;
}

function normalizarDatosPagoTarjeta(t) {
    var d = (t && t.datosPago && typeof t.datosPago === 'object') ? t.datosPago : {};
    var info = obtenerInfoBancoTarjeta(t && t.banco);
    return {
        numeroCuenta: String(d.numeroCuenta || (t && t.numeroCuenta) || '').trim(),
        bancoPago: String(d.bancoPago || (t && t.bancoPago) || info.bancoPagoNombre || info.nombre || '').trim(),
        cedula: String(d.cedula || (t && t.cedula) || '').trim(),
        telefono: String(d.telefono || (t && t.telefono) || '').trim(),
        correo: String(d.correo || (t && t.correo) || '').trim(),
        titular: String(d.titular || (t && t.titular) || '').trim()
    };
}

function tieneDatosPagoConfiguradosTarjeta(t) {
    var dp = normalizarDatosPagoTarjeta(t);
    return Boolean(dp.numeroCuenta || dp.cedula || dp.telefono || dp.correo || dp.titular);
}

function obtenerTasaParaTarjeta(tasaTipo, cacheOpt) {
    var cache = cacheOpt || leerCacheTasasBCV() || {};
    var tipo = tasaTipo || 'bcv';
    var tasaUsdBcv = (Number(cache.usd) > 0) ? Number(cache.usd) : 0;
    var tasaEur = (Number(cache.eur) > 0) ? Number(cache.eur) : 0;
    var tasaPar = (Number(cache.paralelo) > 0) ? Number(cache.paralelo) : 0;

    if (tipo === 'paralelo') {
        if (tasaPar > 0) return { valor: tasaPar, label: 'Paralelo', fallback: false };
        if (tasaUsdBcv > 0) return { valor: tasaUsdBcv, label: 'BCV (resp.)', fallback: true };
        return { valor: 0, label: 'Sin tasa', fallback: true };
    }
    if (tipo === 'eur') {
        if (tasaEur > 0) return { valor: tasaEur, label: 'Euro BCV', fallback: false };
        if (tasaUsdBcv > 0) return { valor: tasaUsdBcv, label: 'BCV (resp.)', fallback: true };
        return { valor: 0, label: 'Sin tasa', fallback: true };
    }
    if (tasaUsdBcv > 0) return { valor: tasaUsdBcv, label: 'BCV USD', fallback: false };
    if (tasaPar > 0) return { valor: tasaPar, label: 'Paralelo (resp.)', fallback: true };
    return { valor: 0, label: 'Sin tasa', fallback: true };
}

function calcularEstadoTarjetaEnVivo(tarjeta, cacheOpt) {
    var info = obtenerInfoBancoTarjeta(tarjeta && tarjeta.banco);
    var monedaBase = info.monedaBase;
    var tasaTipo = (tarjeta && tarjeta.tasaTipo) ? tarjeta.tasaTipo : info.tasaPorDefecto;
    var tasaInfo = obtenerTasaParaTarjeta(tasaTipo, cacheOpt);
    var tasaActual = tasaInfo.valor;

    if (_esTarjetaCreditoKrece(tarjeta) || info.esCredito) {
        var kState = calcularEstadoKreceTarjeta(tarjeta);
        var equivBsK = tasaActual > 0 ? (kState.disponible * tasaActual) : 0;
        return {
            bancoInfo: info,
            esCredito: true,
            krece: kState,
            monedaBase: 'USD',
            tasaTipo: tasaTipo,
            tasaLabel: tasaInfo.label,
            tasaActual: tasaActual,
            saldoBs: 0,
            saldoUsd: kState.disponible,
            valorActualUsd: 0,
            valorActualBs: equivBsK,
            usdReferenciaBase: kState.disponible,
            devaluacionUsd: 0,
            devaluacionPct: 0
        };
    }

    if (monedaBase === 'USD') {
        var saldoUsd = Math.max(0, Number(tarjeta && tarjeta.saldoUsd) || 0);
        var equivBs = tasaActual > 0 ? (saldoUsd * tasaActual) : 0;
        return {
            bancoInfo: info,
            monedaBase: 'USD',
            tasaTipo: tasaTipo,
            tasaLabel: tasaInfo.label,
            tasaActual: tasaActual,
            saldoBs: 0,
            saldoUsd: saldoUsd,
            valorActualUsd: saldoUsd,
            valorActualBs: equivBs,
            usdReferenciaBase: saldoUsd,
            devaluacionUsd: 0,
            devaluacionPct: 0
        };
    }

    var saldoBs = Math.max(0, Number(tarjeta && tarjeta.saldoBs) || 0);
    var refUsd = (tarjeta && tarjeta.usdReferenciaBase != null) ? Math.max(0, Number(tarjeta.usdReferenciaBase) || 0) : 0;
    var valorActualUsd = (tasaActual > 0) ? (saldoBs / tasaActual) : refUsd;
    var devaluacionUsd = (tasaActual > 0 && saldoBs > 0 && refUsd > 0) ? (valorActualUsd - refUsd) : 0;
    var devaluacionPct = (tasaActual > 0 && saldoBs > 0 && refUsd > 0.0001) ? ((valorActualUsd - refUsd) / refUsd) * 100 : 0;

    return {
        bancoInfo: info,
        monedaBase: 'VES',
        tasaTipo: tasaTipo,
        tasaLabel: tasaInfo.label,
        tasaActual: tasaActual,
        saldoBs: saldoBs,
        saldoUsd: valorActualUsd,
        valorActualUsd: valorActualUsd,
        valorActualBs: saldoBs,
        usdReferenciaBase: refUsd,
        devaluacionUsd: devaluacionUsd,
        devaluacionPct: devaluacionPct
    };
}

function formatearUsdTarjeta(val) {
    var num = Number(val) || 0;
    return '$' + num.toFixed(2);
}

function construirTituloTarjeta(tarjeta) {
    var info = obtenerInfoBancoTarjeta(tarjeta && tarjeta.banco);
    var alias = (tarjeta && tarjeta.alias) ? String(tarjeta.alias).trim() : '';
    return alias ? (info.nombre + ' · ' + alias) : info.nombre;
}

function obtenerResumenGlobalTarjetas(cacheOpt) {
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var cache = cacheOpt || leerCacheTasasBCV();
    var totalUsdHoy = 0;
    var totalBsBancos = 0;
    var totalUsdtBinance = 0;
    var totalDevalUsd = 0;

    var cantidadEfectivo = 0;
    tarjetas.forEach(function(t) {
        var est = calcularEstadoTarjetaEnVivo(t, cache);
        if (est.esCredito) return;
        cantidadEfectivo++;
        totalUsdHoy += est.valorActualUsd;
        if (est.monedaBase === 'VES') {
            totalBsBancos += est.saldoBs;
            totalDevalUsd += est.devaluacionUsd;
        } else {
            totalUsdtBinance += est.saldoUsd;
        }
    });

    return {
        cantidad: cantidadEfectivo,
        totalTarjetasInclCredito: tarjetas.length,
        totalUsdHoy: Math.round(totalUsdHoy * 100) / 100,
        totalBsBancos: Math.round(totalBsBancos * 100) / 100,
        totalUsdtBinance: Math.round(totalUsdtBinance * 100) / 100,
        totalDevalUsd: Math.round(totalDevalUsd * 100) / 100
    };
}

function _estaOcultoSaldoCuentasFinanzas() {
    try {
        return localStorage.getItem('monarca_ocultar_saldo_cuentas') === '1';
    } catch (e) {
        return false;
    }
}

function toggleOcultarSaldoCuentasFinanzas() {
    try {
        var next = _estaOcultoSaldoCuentasFinanzas() ? '0' : '1';
        localStorage.setItem('monarca_ocultar_saldo_cuentas', next);
    } catch (e) {}
    renderizarHeroDineroActualCuentas();
}

function renderizarHeroDineroActualCuentas(cacheOpt) {
    var cont = document.getElementById('finanzas-dinero-actual-hero');
    if (!cont) return;

    var tarjetas = asegurarArrayTarjetasFinanzas();
    var cache = cacheOpt || leerCacheTasasBCV();
    var res = obtenerResumenGlobalTarjetas(cache);
    var oculto = _estaOcultoSaldoCuentasFinanzas();

    var totalUsdTxt = oculto ? '$••••' : formatearUsdTarjeta(res.totalUsdHoy);
    var eyeIcon = oculto ? '🙈' : '👁️';
    var eyeTitle = oculto ? 'Mostrar montos en cuentas' : 'Ocultar montos en cuentas';

    var subChips = [];
    if (res.totalBsBancos > 0.005) {
        subChips.push(
            '<span class="fin-saldo-meta-pill is-ves">🏦 ' +
            (oculto ? 'Bs. ••••' : formatearTasaBsDisplay(res.totalBsBancos, 2)) +
            '</span>'
        );
    }
    if (res.totalUsdtBinance > 0.005) {
        subChips.push(
            '<span class="fin-saldo-meta-pill is-usdt">⚡ ' +
            (oculto ? '$•••• USDT' : (formatearUsdTarjeta(res.totalUsdtBinance) + ' USDT')) +
            '</span>'
        );
    }
    if (!oculto && Math.abs(res.totalDevalUsd) >= 0.01) {
        var devCls = res.totalDevalUsd < 0 ? 'is-loss' : 'is-gain';
        var devPref = res.totalDevalUsd < 0 ? '📉 -$' : '📈 +$';
        subChips.push(
            '<span class="fin-saldo-meta-pill ' + devCls + '">' +
            devPref + Math.abs(res.totalDevalUsd).toFixed(2) + ' dev.</span>'
        );
    }
    if (res.cantidad > 0) {
        subChips.push(
            '<span class="fin-saldo-meta-pill is-count">' +
            res.cantidad + (res.cantidad === 1 ? ' cuenta' : ' cuentas') +
            '</span>'
        );
    }

    var cuentasStripHtml = '';
    if (tarjetas.length === 0) {
        cuentasStripHtml = `
            <div class="fin-saldo-empty-bar">
                <span>Aún no registras tus cuentas o billeteras. Agrégalas para ver tu dinero real siempre fijo aquí.</span>
                <button type="button" class="fin-saldo-add-btn" onclick="abrirModalTarjeta()">＋ Agregar Cuenta</button>
            </div>`;
    } else {
        var chipsHtml = tarjetas.map(function(t) {
            var est = calcularEstadoTarjetaEnVivo(t, cache);
            var info = est.bancoInfo;
            var aliasCorto = (t.alias && String(t.alias).trim())
                ? (info.nombre + ' · ' + String(t.alias).trim())
                : info.nombre;
            var montoChip = '';
            if (est.esCredito && est.krece) {
                var kSt = est.krece;
                montoChip = oculto
                    ? 'Crédito ••••'
                    : ('Disp ' + formatearUsdTarjeta(kSt.disponible) + '/' + formatearUsdTarjeta(kSt.limiteCredito) + (kSt.bloqueada ? ' 🔒' : ''));
            } else if (oculto) {
                montoChip = est.monedaBase === 'USD' ? '$••••' : 'Bs. ••••';
            } else if (est.monedaBase === 'USD') {
                montoChip = formatearUsdTarjeta(est.saldoUsd) + ' USDT';
            } else {
                var usdSub = est.tasaActual > 0 ? (' · ' + formatearUsdTarjeta(est.valorActualUsd)) : '';
                montoChip = formatearTasaBsDisplay(est.saldoBs, 2) + usdSub;
            }
            var safeId = escaparHTML(t.id);
            var chipClick = est.esCredito
                ? ("cambiarTabFinanzas('tarjetas')")
                : ("abrirModalMovimientoTarjeta('" + safeId + "', 'ajuste')");
            return `
                <button type="button" class="fin-saldo-cuenta-chip" style="--cuenta-accent: ${info.accent};" onclick="${chipClick}" title="Toca para gestionar ${escaparHTML(aliasCorto)}">
                    <span class="fin-saldo-cuenta-dot"></span>
                    <span class="fin-saldo-cuenta-name">${escaparHTML(aliasCorto)}</span>
                    <span class="fin-saldo-cuenta-val">${escaparHTML(montoChip)}</span>
                </button>`;
        }).join('');

        cuentasStripHtml = `
            <div class="fin-saldo-cuentas-strip">
                ${chipsHtml}
                <button type="button" class="fin-saldo-cuenta-chip is-add" onclick="abrirModalTarjeta()" title="Agregar otra cuenta o tarjeta">＋ Cuenta</button>
            </div>`;
    }

    var bsCompacto = oculto ? 'Bs. ••••' : formatearTasaBsDisplay(res.totalBsBancos, 0);
    var usdtCompacto = oculto ? '$••••' : (formatearUsdTarjeta(res.totalUsdtBinance) + ' USDT');
    var lineaCompacta = 'Saldo real: <strong style="color:#ffffff;">' + totalUsdTxt + '</strong>' +
        (res.totalBsBancos > 0.005 ? (' · <span style="color:#a1a1aa;">' + bsCompacto + '</span>') : '') +
        (res.totalUsdtBinance > 0.005 ? (' · <span style="color:#a1a1aa;">' + usdtCompacto + '</span>') : '');
    var icoWallet = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>';
    var icoEyeSvg = oculto
        ? '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>'
        : '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';

    cont.innerHTML = `
        <details class="fin-saldo-collapsible">
            <summary class="fin-saldo-compact-bar">
                <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1; overflow:hidden;">
                    <span style="color:#a1a1aa; display:inline-flex; flex-shrink:0;">${icoWallet}</span>
                    <span style="font-size:12.5px; color:#a1a1aa; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:tabular-nums;" id="finanzas-saldo-actual-total-usd">${lineaCompacta}</span>
                </div>
                <div style="display:inline-flex; align-items:center; gap:6px; flex-shrink:0;">
                    <button type="button" class="fin-saldo-eye-btn" style="width:28px; height:28px;" onclick="event.preventDefault(); event.stopPropagation(); toggleOcultarSaldoCuentasFinanzas();" title="${eyeTitle}" aria-label="${eyeTitle}">${icoEyeSvg}</button>
                    <span style="color:#71717a; font-size:12px;">▾</span>
                </div>
            </summary>
            <div style="padding-top:10px; margin-top:8px; border-top:1px solid rgba(255,255,255,0.08);">
                ${subChips.length > 0 ? '<div class="fin-saldo-meta-row" style="margin-bottom:8px;">' + subChips.join('') + '</div>' : ''}
                ${cuentasStripHtml}
            </div>
        </details>
    `;
}

function cambiarVistaMovimientosMovil(lado) {
    var l = (lado === 'salidas') ? 'salidas' : 'entradas';
    var detE = document.getElementById('details-finanzas-entradas');
    var detS = document.getElementById('details-finanzas-salidas');
    var bE = document.getElementById('btn-fin-mov-tab-entradas');
    var bS = document.getElementById('btn-fin-mov-tab-salidas');
    if (detE) {
        detE.classList.toggle('is-mobile-active', l === 'entradas');
        if (l === 'entradas') detE.open = true;
    }
    if (detS) {
        detS.classList.toggle('is-mobile-active', l === 'salidas');
        if (l === 'salidas') detS.open = true;
    }
    if (bE) bE.classList.toggle('active', l === 'entradas');
    if (bS) bS.classList.toggle('active', l === 'salidas');
}

function abrirModalRegistrarMovimientoUnificado() {
    var prev = document.getElementById('modal-finanzas-registrar-rapido');
    if (prev) prev.remove();
    var ov = document.createElement('div');
    ov.id = 'modal-finanzas-registrar-rapido';
    ov.className = 'modal-overlay';
    ov.style.cssText = 'display:flex; z-index:100060;';
    ov.onclick = function(e) { if (e.target === ov) ov.remove(); };
    ov.innerHTML = `
        <div class="modal-system-window" style="max-width:400px; width:92%;">
            <div class="modal-system-header">
                <h2 style="margin:0; font-size:14px; font-weight:800; color:#f8fafc;">➕ REGISTRAR MOVIMIENTO</h2>
                <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-finanzas-registrar-rapido').remove()">&times;</button>
            </div>
            <div class="modal-system-body" style="padding:14px 16px; display:flex; flex-direction:column; gap:10px;">
                <div style="font-size:11px; font-weight:800; color:#34d399; text-transform:uppercase;">💵 Entradas (Ingresos)</div>
                <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px;">
                    <button type="button" class="btn-add-finanza" style="justify-content:center; border-color:#10b981; color:#34d399;" onclick="document.getElementById('modal-finanzas-registrar-rapido').remove(); abrirModalIngreso('fija');">📅 Fija</button>
                    <button type="button" class="btn-add-finanza" style="justify-content:center; border-color:#38bdf8; color:#38bdf8;" onclick="document.getElementById('modal-finanzas-registrar-rapido').remove(); abrirModalIngreso('aleatoria');">⚡ Aleatoria</button>
                    <button type="button" class="btn-add-finanza" style="justify-content:center; border-color:#a855f7; color:#c084fc;" onclick="document.getElementById('modal-finanzas-registrar-rapido').remove(); abrirModalIngreso('almacen');">📦 Almacén</button>
                </div>
                <div style="font-size:11px; font-weight:800; color:#f87171; text-transform:uppercase; margin-top:4px;">💳 Salidas (Gastos)</div>
                <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px;">
                    <button type="button" class="btn-add-finanza" style="justify-content:center; border-color:#f59e0b; color:#fbbf24;" onclick="document.getElementById('modal-finanzas-registrar-rapido').remove(); abrirModalGasto('programado');">📅 Prog.</button>
                    <button type="button" class="btn-add-finanza" style="justify-content:center; border-color:#ef4444; color:#f87171;" onclick="document.getElementById('modal-finanzas-registrar-rapido').remove(); abrirModalGasto('ocasional');">⚡ Ocasional</button>
                    <button type="button" class="btn-add-finanza" style="justify-content:center; border-color:#38bdf8; color:#7dd3fc;" onclick="document.getElementById('modal-finanzas-registrar-rapido').remove(); abrirModalPrestamoGasto();">🤝 Préstamo</button>
                </div>
            </div>
        </div>`;
    document.body.appendChild(ov);
}

if (typeof window !== 'undefined') {
    window.cambiarVistaMovimientosMovil = cambiarVistaMovimientosMovil;
    window.abrirModalRegistrarMovimientoUnificado = abrirModalRegistrarMovimientoUnificado;
}

function actualizarResumenTarjetasUI() {
    var cache = leerCacheTasasBCV();
    var res = obtenerResumenGlobalTarjetas(cache);
    var tabBadge = document.getElementById('badge-finanzas-tarjetas-total');
    if (tabBadge) {
        if (res.cantidad > 0) {
            tabBadge.textContent = formatearUsdTarjeta(res.totalUsdHoy);
            tabBadge.style.display = 'inline-flex';
        } else {
            tabBadge.style.display = 'none';
        }
    }

    // El saldo prioritario ahora vive siempre fijo arriba en #finanzas-dinero-actual-hero
    renderizarHeroDineroActualCuentas(cache);

    var chipResumen = document.getElementById('resumen-tarjetas-vinculadas-chip');
    if (chipResumen) {
        chipResumen.style.display = 'none';
    }
}

if (typeof window !== 'undefined') {
    window.renderizarHeroDineroActualCuentas = renderizarHeroDineroActualCuentas;
    window.toggleOcultarSaldoCuentasFinanzas = toggleOcultarSaldoCuentasFinanzas;
}

function poblarSelectsTarjetasFinanzas() {
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var cache = leerCacheTasasBCV();

    function rellenarSelect(selId, etiquetaNula, incluirEfectivo) {
        var sel = document.getElementById(selId);
        if (!sel) return;
        var prev = sel.value;
        var html = '<option value="">' + escaparHTML(etiquetaNula) + '</option>';
        if (incluirEfectivo && tarjetas.length > 0) {
            html += '<option value="__EFECTIVO__">💵 Efectivo / Sin tarjeta</option>';
        }
        tarjetas.forEach(function(t) {
            if (_esTarjetaCreditoKrece(t)) return;
            var est = calcularEstadoTarjetaEnVivo(t, cache);
            var saldoTxt = est.monedaBase === 'USD'
                ? (formatearUsdTarjeta(est.saldoUsd) + ' USDT')
                : (formatearTasaBsDisplay(est.saldoBs, 2) + ' ≈ ' + formatearUsdTarjeta(est.valorActualUsd));
            html += '<option value="' + escaparHTML(t.id) + '">' + escaparHTML(construirTituloTarjeta(t)) + ' (' + saldoTxt + ')</option>';
        });
        sel.innerHTML = html;
        if (prev && ((incluirEfectivo && prev === '__EFECTIVO__') || tarjetas.some(function(t) { return t.id === prev; }))) {
            sel.value = prev;
        }
    }

    rellenarSelect('modal-ingreso-tarjeta', 'Sin tarjeta predeterminada (elegir al cobrar)', false);
    rellenarSelect('modal-cobro-ingreso-tarjeta', 'No asociar a tarjeta (solo registro)', false);
    rellenarSelect('modal-gasto-tarjeta', tarjetas.length > 0 ? '-- Selecciona tarjeta de salida --' : '💵 Efectivo / Sin tarjetas registradas', true);
    rellenarSelect('modal-plan-abono-tarjeta', tarjetas.length > 0 ? '-- Selecciona tarjeta de donde sale --' : '💵 Efectivo / Sin tarjetas registradas', true);

    if (typeof document !== 'undefined' && typeof construirOpcionesTarjetasHTML === 'function') {
        ['lista-ingreso-tarjetas-split', 'lista-cobro-tarjetas-split'].forEach(function(contId) {
            var contEl = document.getElementById(contId);
            if (!contEl) return;
            Array.from(contEl.querySelectorAll('.fin-split-trj-select')).forEach(function(selRow) {
                var valPrev = selRow.value;
                selRow.innerHTML = construirOpcionesTarjetasHTML(valPrev);
            });
        });
    }

    actualizarResumenTarjetasUI();
}

function renderizarTarjetasFinanzas() {
    var cont = document.getElementById('contenedor-tarjetas-finanzas-root');
    poblarSelectsTarjetasFinanzas();
    if (!cont) return;

    var tarjetas = asegurarArrayTarjetasFinanzas();
    var cache = leerCacheTasasBCV();
    var res = obtenerResumenGlobalTarjetas(cache);

    var devalColor = res.totalDevalUsd < -0.01 ? '#f87171' : (res.totalDevalUsd > 0.01 ? '#38bdf8' : '#34d399');
    var devalTexto = (res.totalDevalUsd < 0 ? '-$' : (res.totalDevalUsd > 0 ? '+$' : '$')) + Math.abs(res.totalDevalUsd).toFixed(2);

    var devalPillTop = Math.abs(res.totalDevalUsd) > 0.009
        ? `<div class="onyx-deval-strip" style="color:${devalColor};">
            <span style="color:#a1a1aa;">Devaluación Bs. (vs. tasa al ingresar)</span>
            <strong>${devalTexto}</strong>
           </div>`
        : '';

    var kpiHtml = `
        ${devalPillTop}
        ${tarjetas.filter(function(x) { return x && !_esTarjetaCreditoKrece(x); }).length >= 2 ? `
        <div style="display:flex; justify-content:flex-end; margin: 0 0 12px 0;">
            <button type="button" class="btn-add-finanza onyx-tarjetas-transfer-btn" onclick="abrirModalTransferenciaTarjetas()">
                ⇄ Pasar / Transferir dinero entre tarjetas (incl. Recargar Binance)
            </button>
        </div>` : ''}`;

    if (tarjetas.length === 0) {
        cont.innerHTML = kpiHtml + `
            <div class="finanzas-empty-hint" style="padding: 32px 18px; border-radius: 16px;">
                <div style="font-size: 28px; margin-bottom: 8px;">💳</div>
                <div style="font-size: 15px; font-weight: 800; color: #f8fafc; margin-bottom: 6px;">Sin tarjetas o billeteras registradas</div>
                <div style="font-size: 12.5px; color: #94a3b8; max-width: 400px; margin: 0 auto 14px auto; line-height: 1.45;">
                    Registra tus saldos en <strong>Provincial</strong>, <strong>Venezuela</strong>, <strong>Todoticket</strong> o <strong>Binance</strong>. Los montos en Bolívares se recalculan cada día con la tasa del API para mostrar cuánto valen hoy en dólares.
                </div>
                <button type="button" class="btn-add-finanza" onclick="abrirModalTarjeta()">
                    ➕ Agregar Primera Tarjeta
                </button>
            </div>`;
        return;
    }

    var cardsHtml = tarjetas.map(function(t) {
        var est = calcularEstadoTarjetaEnVivo(t, cache);
        var info = est.bancoInfo;
        var titulo = escaparHTML(construirTituloTarjeta(t));

        if (est.esCredito && est.krece) {
            var ks = est.krece;
            var badgeEstK = ks.bloqueada
                ? '<span style="font-size:10px; font-weight:800; padding:2px 8px; border-radius:999px; background:rgba(239,68,68,0.14); color:#fca5a5; border:1px solid rgba(239,68,68,0.3);">Bloqueada</span>'
                : '<span style="font-size:10px; font-weight:800; padding:2px 8px; border-radius:999px; background:rgba(16,185,129,0.14); color:#34d399; border:1px solid rgba(16,185,129,0.3);">Activa</span>';

            var alertaVencHtml = ks.totalVencido > 0.009
                ? `<div style="margin:8px 0; padding:9px 11px; border-radius:12px; background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.28); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div style="font-size:11.5px; color:#fecaca; font-weight:700;">${ks.cuotasVencidasCount === 1 ? 'Tienes 1 cuota vencida' : ('Tienes ' + ks.cuotasVencidasCount + ' cuotas vencidas')}</div>
                    <div style="font-size:12px; font-weight:800; color:#f87171;">Vencido: ${formatearUsdTarjeta(ks.totalVencido)}</div>
                </div>`
                : '';

            var listaKHtml = '';
            if (ks.deudasActivas.length > 0) {
                listaKHtml = '<div style="margin-top:10px; display:flex; flex-direction:column; gap:6px;">' +
                    '<div style="font-size:10px; font-weight:800; color:#71717a; text-transform:uppercase; letter-spacing:0.06em; display:flex; justify-content:space-between;"><span>Créditos activos (' + ks.deudasActivas.length + ')</span><span>Por pagar: ' + formatearUsdTarjeta(ks.totalPorPagar) + '</span></div>' +
                    ks.deudasActivas.map(function(dk) {
                        var tagPlazo = dk.vencida
                            ? '<span style="color:#f87171; font-weight:700;">Vencida</span>'
                            : (dk.diasFaltan === 0
                                ? '<span style="color:#fbbf24; font-weight:700;">Hoy</span>'
                                : (dk.diasFaltan > 0
                                    ? '<span style="color:#a1a1aa; font-weight:700;">En ' + dk.diasFaltan + (dk.diasFaltan === 1 ? ' día' : ' días') + '</span>'
                                    : '<span style="color:#71717a;">' + escaparHTML(dk.proxFecha || 'Pendiente') + '</span>'));
                        return `<div class="onyx-krece-debt-row ${dk.vencida ? 'is-late' : ''}">
                            <div style="min-width:0; flex:1;">
                                <div style="font-size:11.5px; font-weight:700; color:#f4f4f5; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escaparHTML(dk.nombre)}</div>
                                <div style="font-size:10.5px; color:#71717a;">${tagPlazo} · Restaura +${formatearUsdTarjeta(dk.capitalPendiente)}</div>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                                <strong style="font-size:12.5px; color:${dk.vencida ? '#fca5a5' : '#f4f4f5'}; font-variant-numeric:tabular-nums;">${formatearUsdTarjeta(dk.montoRestante)}</strong>
                                <button type="button" class="btn-tarjeta-datos-copy" onclick="pagarCuotaDeudaUI('${escaparHTML(dk.id)}')" title="Pagar esta cuota y restaurar tu línea Krece">Pagar</button>
                            </div>
                        </div>`;
                    }).join('') +
                '</div>';
            } else {
                listaKHtml = '<div class="tarjeta-deval-pill is-stable" style="margin-top:8px;">Sin cuotas pendientes · Línea completa disponible</div>';
            }

            return `
            <div class="tarjeta-banco-card" style="--banco-accent: ${info.accent}; border-color: rgba(6, 182, 212, 0.35);" data-tarjeta-id="${escaparHTML(t.id)}">
                <div class="tarjeta-banco-top">
                    <div class="tarjeta-banco-ident">
                        <div class="tarjeta-banco-badge" style="background:rgba(6,182,212,0.18); color:#22d3ee; border-color:rgba(6,182,212,0.4);">${info.siglas}</div>
                        <div style="min-width: 0;">
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                <h4 class="tarjeta-banco-nombre">${titulo}</h4>
                                ${badgeEstK}
                            </div>
                            <div class="tarjeta-banco-sub">${escaparHTML(info.subtitulo)}</div>
                        </div>
                    </div>
                    <div style="display: flex; gap: 5px; flex-shrink: 0;">
                        <button type="button" class="rutina-icon-btn edit" title="Editar tarjeta Krece y límite" onclick="abrirModalTarjeta('${escaparHTML(t.id)}')">✎</button>
                        <button type="button" class="rutina-icon-btn delete" title="Eliminar tarjeta" onclick="eliminarTarjetaFinanzas('${escaparHTML(t.id)}')">✕</button>
                    </div>
                </div>

                <div class="tarjeta-saldos-box" style="background: linear-gradient(135deg, rgba(6,182,212,0.1), rgba(15,23,42,0.85));">
                    <div class="tarjeta-saldo-nativo-label">Línea disponible Krece</div>
                    <div class="tarjeta-saldo-nativo" style="color:${ks.disponible > 0 ? '#22d3ee' : '#94a3b8'};">${formatearUsdTarjeta(ks.disponible)}</div>
                    <div style="margin:8px 0 6px 0; height:7px; border-radius:999px; background:rgba(148,163,184,0.18); overflow:hidden;">
                        <div style="height:100%; width:${ks.pctUsado}%; background:${ks.bloqueada ? 'linear-gradient(90deg,#ef4444,#f97316)' : 'linear-gradient(90deg,#06b6d4,#10b981)'}; transition:width 0.3s;"></div>
                    </div>
                    <div class="tarjeta-equiv-row">
                        <span class="tarjeta-equiv-principal" style="color:#cbd5e1;">Usado: <strong>${formatearUsdTarjeta(ks.capitalUsado)}</strong></span>
                        <span class="tarjeta-tasa-aplicada">Límite: ${formatearUsdTarjeta(ks.limiteCredito)}</span>
                    </div>
                </div>

                ${alertaVencHtml}

                <div class="tarjeta-actions-grid" style="margin-top:8px;">
                    <button type="button" class="btn-tarjeta-op ingreso" onclick="abrirModalOperacionKrece('${escaparHTML(t.id)}', 'retiro')" title="Pasar dinero de Krece a una de tus cuentas con comisión y fecha de pago">Retiro</button>
                    <button type="button" class="btn-tarjeta-op ajuste" onclick="abrirModalOperacionKrece('${escaparHTML(t.id)}', 'credito')" title="Registrar una cuota o préstamo Krece como deuda">+ Crédito</button>
                    <button type="button" class="btn-tarjeta-op retiro" onclick="abrirModalOperacionKrece('${escaparHTML(t.id)}', 'limite')" title="Ajustar límite de crédito Krece">Límite</button>
                </div>

                ${listaKHtml}
            </div>`;
        }

        var saldoNativoTexto = (est.monedaBase === 'USD')
            ? (formatearUsdTarjeta(est.saldoUsd) + ' USDT')
            : formatearTasaBsDisplay(est.saldoBs, 2);

        var equivPrincipalTexto = (est.monedaBase === 'USD')
            ? (est.tasaActual > 0 ? ('≈ ' + formatearTasaBsDisplay(est.valorActualBs, 2)) : 'Esperando tasa API...')
            : (est.tasaActual > 0 ? ('≈ ' + formatearUsdTarjeta(est.valorActualUsd) + ' USD hoy') : 'Esperando tasa API...');

        var tasaTag = est.tasaActual > 0
            ? (est.tasaLabel + ': ' + Number(est.tasaActual).toFixed(2) + ' Bs/$')
            : 'Sin conexión API';

        var devalPillHtml = '';
        if (est.monedaBase === 'USD') {
            devalPillHtml = '<div class="tarjeta-deval-pill is-stable">Protegido en USDT (0% devaluación en $)</div>';
        } else if (est.saldoBs <= 0) {
            devalPillHtml = '<div class="tarjeta-deval-pill is-stable">Saldo en Bs. 0,00</div>';
        } else if (Math.abs(est.devaluacionUsd) < 0.01) {
            devalPillHtml = '<div class="tarjeta-deval-pill is-stable">A tasa de referencia (Base: ' + formatearUsdTarjeta(est.usdReferenciaBase) + ')</div>';
        } else if (est.devaluacionUsd < 0) {
            devalPillHtml = '<div class="tarjeta-deval-pill is-loss">Devaluación: -$' + Math.abs(est.devaluacionUsd).toFixed(2) + ' (' + est.devaluacionPct.toFixed(1) + '% vs ' + formatearUsdTarjeta(est.usdReferenciaBase) + ')</div>';
        } else {
            devalPillHtml = '<div class="tarjeta-deval-pill is-gain">Diferencia: +$' + est.devaluacionUsd.toFixed(2) + ' (Base: ' + formatearUsdTarjeta(est.usdReferenciaBase) + ')</div>';
        }

        var allHist = Array.isArray(t.historial) ? t.historial : [];
        var histExpanded = !!(window._TARJETAS_HIST_EXPANDED && window._TARJETAS_HIST_EXPANDED[t.id]);
        var histItems = histExpanded ? allHist : allHist.slice(0, 6);
        var histHtml = '';
        if (histItems.length > 0) {
            histHtml = '<div class="tarjeta-historial-mini" style="' + (histExpanded ? 'max-height:240px; overflow-y:auto;' : '') + '">' + histItems.map(function(h) {
                var sign = h.tipo === 'retiro' ? '-' : (h.tipo === 'ingreso' ? '+' : '⇄ ');
                var col = h.tipo === 'retiro' ? '#f87171' : (h.tipo === 'ingreso' ? '#34d399' : '#7dd3fc');
                var mDisp = (est.monedaBase === 'USD')
                    ? (sign + formatearUsdTarjeta(Math.abs(Number(h.montoUsd) || 0)))
                    : (sign + formatearTasaBsDisplay(Math.abs(Number(h.montoBs) || 0), 2));
                var fechaMini = '';
                if (h.fecha) {
                    var dtH = new Date(h.fecha);
                    if (!isNaN(dtH.getTime())) {
                        fechaMini = '<span style="font-size:9.5px; color:#64748b; margin-right:5px;">' +
                            dtH.toLocaleDateString('es-VE', { day: '2-digit', month: 'short' }) + ' ' +
                            dtH.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }) +
                            '</span>';
                    }
                }
                return '<div class="tarjeta-hist-row"><span class="tarjeta-hist-nota">' + fechaMini + escaparHTML(h.nota || 'Movimiento') + '</span><span class="tarjeta-hist-monto" style="color:' + col + ';">' + mDisp + '</span></div>';
            }).join('') + (allHist.length > 6
                ? ('<button type="button" class="onyx-hist-toggle-btn" onclick="event.stopPropagation(); toggleHistorialCompletoTarjeta(\'' + escaparHTML(t.id) + '\')">' +
                    (histExpanded ? '▴ Mostrar menos' : ('Ver historial completo (' + allHist.length + ' movs)')) +
                    '</button>')
                : '') + '</div>';
        }

        var dp = normalizarDatosPagoTarjeta(t);
        var tieneDp = tieneDatosPagoConfiguradosTarjeta(t);
        var datosPagoHtml = '';
        if (tieneDp) {
            var partesDp = [];
            if (dp.bancoPago) partesDp.push(dp.bancoPago);
            if (dp.numeroCuenta) {
                var ctaCompacta = dp.numeroCuenta.length > 10 ? ('••••' + dp.numeroCuenta.slice(-4)) : dp.numeroCuenta;
                partesDp.push((t.banco === 'binance' ? 'ID: ' : 'Cta: ') + ctaCompacta);
            }
            if (dp.cedula) partesDp.push(dp.cedula);
            if (dp.telefono) partesDp.push(dp.telefono);
            if (dp.correo) partesDp.push(dp.correo);
            datosPagoHtml = `
            <div class="tarjeta-datos-cobro-mini">
                <div class="tarjeta-datos-cobro-txt">${escaparHTML(partesDp.join(' · '))}</div>
                <div style="display: flex; gap: 5px; flex-shrink: 0;">
                    <button type="button" class="btn-tarjeta-datos-copy" onclick="copiarDatosPagoTarjetaFinanzas('${escaparHTML(t.id)}')" title="Copiar datos bancarios / Pago Móvil">Copiar</button>
                    <button type="button" class="btn-tarjeta-datos-copy" onclick="abrirEnvioDatosTarjetaWhatsApp('${escaparHTML(t.id)}')" title="Enviar datos de esta tarjeta por WhatsApp">Enviar</button>
                </div>
            </div>`;
        } else {
            datosPagoHtml = `
            <div class="tarjeta-datos-cobro-mini is-empty">
                <span class="tarjeta-datos-cobro-txt">Sin cuenta / datos de cobro afiliados</span>
                <button type="button" class="btn-tarjeta-datos-copy" onclick="abrirModalTarjeta('${escaparHTML(t.id)}', true)">+ Afiliar datos</button>
            </div>`;
        }

        return `
        <details class="tarjeta-banco-card tarjeta-collapsible-card" style="--banco-accent: ${info.accent};" data-tarjeta-id="${escaparHTML(t.id)}">
            <summary class="tarjeta-collapsible-summary">
                <div class="tarjeta-banco-top" style="margin-bottom: 0; width: 100%;">
                    <div class="tarjeta-banco-ident">
                        <div class="tarjeta-banco-badge">${info.siglas}</div>
                        <div style="min-width: 0;">
                            <h4 class="tarjeta-banco-nombre">${titulo}</h4>
                            <div style="font-size: 14px; font-weight: 900; color: #f4f4f5;">${saldoNativoTexto}</div>
                            <div style="font-size: 11px; color: #71717a;">${equivPrincipalTexto}</div>
                        </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 5px; flex-shrink: 0;">
                        ${est.monedaBase === 'USD'
                            ? `<button type="button" class="btn-tarjeta-datos-copy" onclick="event.preventDefault(); event.stopPropagation(); abrirModalTransferenciaTarjetas('', '${escaparHTML(t.id)}')" title="Recargar Binance">+</button>`
                            : `<button type="button" class="btn-tarjeta-datos-copy" onclick="event.preventDefault(); event.stopPropagation(); abrirModalMovimientoTarjeta('${escaparHTML(t.id)}', 'ingreso')" title="Ingresar / Retirar">±</button>`}
                        <button type="button" class="btn-tarjeta-datos-copy" onclick="event.preventDefault(); event.stopPropagation(); copiarDatosPagoTarjetaFinanzas('${escaparHTML(t.id)}')" title="Copiar datos">Datos</button>
                        <span style="color:#71717a; font-size:13px; padding-left:2px;">▾</span>
                    </div>
                </div>
            </summary>

            <div class="tarjeta-collapsible-body" style="margin-top: 10px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.08);">
                ${devalPillHtml}
                ${datosPagoHtml}

                <div class="tarjeta-actions-grid" style="grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: 8px;">
                    ${est.monedaBase === 'USD'
                        ? `<button type="button" class="btn-tarjeta-op ingreso" onclick="abrirModalTransferenciaTarjetas('', '${escaparHTML(t.id)}')">+ Recargar</button>`
                        : `<button type="button" class="btn-tarjeta-op ingreso" onclick="abrirModalMovimientoTarjeta('${escaparHTML(t.id)}', 'ingreso')">+ Ingresar</button>`}
                    <button type="button" class="btn-tarjeta-op retiro" onclick="abrirModalMovimientoTarjeta('${escaparHTML(t.id)}', 'retiro')">- Retirar</button>
                    <button type="button" class="btn-tarjeta-op ajuste" onclick="abrirModalTransferenciaTarjetas('${escaparHTML(t.id)}', '')">⇄ Pasar</button>
                    <button type="button" class="btn-tarjeta-op ajuste" onclick="abrirModalMovimientoTarjeta('${escaparHTML(t.id)}', 'ajuste')">Ajustar</button>
                </div>

                ${histHtml}

                <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.06);">
                    <button type="button" class="btn-tarjeta-datos-copy" onclick="abrirModalTarjeta('${escaparHTML(t.id)}')">Editar tarjeta</button>
                    <button type="button" class="btn-tarjeta-datos-copy onyx-btn-danger-ghost" onclick="eliminarTarjetaFinanzas('${escaparHTML(t.id)}')">Eliminar</button>
                </div>
            </div>
        </details>`;
    }).join('');

    cont.innerHTML = kpiHtml + '<div class="tarjetas-cards-grid">' + cardsHtml + '</div>';
}

function copiarTextoPortapapelesSeguro(texto) {
    var val = String(texto || '');
    if (!val) return Promise.resolve(false);
    var legacyCopy = function() {
        try {
            var ta = document.createElement('textarea');
            ta.value = val;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.top = '-9999px';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            var ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return Boolean(ok);
        } catch (e) {
            return false;
        }
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(val).then(function() { return true; }).catch(function() {
            return legacyCopy();
        });
    }
    return Promise.resolve(legacyCopy());
}

function copiarDatosPagoTarjetaFinanzas(idTarjeta) {
    var t = asegurarArrayTarjetasFinanzas().find(function(x) { return x && x.id === idTarjeta; });
    if (!t) return;
    var bloque = typeof construirBloquePagoTarjetaWhatsApp === 'function'
        ? construirBloquePagoTarjetaWhatsApp(t, { bancoPago: true, numeroCuenta: true, cedula: true, telefono: true, correo: true, titular: true })
        : '';
    if (!bloque) {
        abrirModalTarjeta(idTarjeta, true);
        return;
    }
    copiarTextoPortapapelesSeguro(bloque).then(function(ok) {
        if (ok && typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Datos de ' + construirTituloTarjeta(t) + ' copiados', '📋');
        }
    });
}

function abrirModalTarjeta(idOpcional, enfocarDatosPago) {
    var modal = document.getElementById('modal-finanzas-tarjeta');
    if (!modal) return;

    var inId = document.getElementById('modal-tarjeta-id');
    var selBanco = document.getElementById('modal-tarjeta-banco');
    var inAlias = document.getElementById('modal-tarjeta-alias');
    var selTasa = document.getElementById('modal-tarjeta-tasa');
    var inSaldo = document.getElementById('modal-tarjeta-saldo');
    var selMonedaIn = document.getElementById('modal-tarjeta-moneda-input');
    var wrapSaldoIni = document.getElementById('grupo-modal-tarjeta-saldo-inicial');
    var titEl = document.getElementById('modal-tarjeta-titulo');

    var inCuenta = document.getElementById('modal-tarjeta-cuenta');
    var inBancoPago = document.getElementById('modal-tarjeta-banco-pago');
    var inCedula = document.getElementById('modal-tarjeta-cedula');
    var inTel = document.getElementById('modal-tarjeta-telefono');
    var inCorreo = document.getElementById('modal-tarjeta-correo');
    var inTitular = document.getElementById('modal-tarjeta-titular');

    if (selBanco) {
        selBanco.innerHTML = ['provincial', 'venezuela', 'binance', 'todoticket', 'krece'].map(function(k) {
            var b = MONARCA_BANCOS_TARJETAS[k];
            var suf = b.esCredito ? ' (Crédito $)' : (b.monedaBase === 'USD' ? ' ($ USDT)' : ' (Bs.)');
            return '<option value="' + b.id + '">' + b.nombre + suf + '</option>';
        }).join('');
    }

    var existente = idOpcional ? asegurarArrayTarjetasFinanzas().find(function(t) { return t.id === idOpcional; }) : null;

    if (existente) {
        var dp = normalizarDatosPagoTarjeta(existente);
        var dGuardado = (existente.datosPago && typeof existente.datosPago === 'object') ? existente.datosPago : {};
        if (titEl) titEl.textContent = 'EDITAR TARJETA';
        if (inId) inId.value = existente.id;
        if (selBanco) selBanco.value = MONARCA_BANCOS_TARJETAS[existente.banco] ? existente.banco : 'provincial';
        if (inAlias) inAlias.value = existente.alias || '';
        if (selTasa) selTasa.value = existente.tasaTipo || obtenerInfoBancoTarjeta(existente.banco).tasaPorDefecto;
        if (wrapSaldoIni) {
            if (_esTarjetaCreditoKrece(existente)) {
                wrapSaldoIni.style.display = 'block';
                if (inSaldo) inSaldo.value = String(Number(existente.limiteCredito) || 60);
            } else {
                wrapSaldoIni.style.display = 'none';
            }
        }
        if (inCuenta) inCuenta.value = dp.numeroCuenta || '';
        if (inBancoPago) {
            inBancoPago.value = dp.bancoPago || '';
            inBancoPago.dataset.customEdited = dGuardado.bancoPago ? '1' : '';
        }
        if (inCedula) inCedula.value = dp.cedula || '';
        if (inTel) inTel.value = dp.telefono || '';
        if (inCorreo) inCorreo.value = dp.correo || '';
        if (inTitular) inTitular.value = dp.titular || '';
    } else {
        if (titEl) titEl.textContent = 'AGREGAR TARJETA O BILLETERA';
        if (inId) inId.value = '';
        if (selBanco) selBanco.value = 'provincial';
        if (inAlias) inAlias.value = '';
        if (selTasa) selTasa.value = 'bcv';
        if (inSaldo) inSaldo.value = '';
        if (selMonedaIn) selMonedaIn.value = 'VES';
        if (wrapSaldoIni) wrapSaldoIni.style.display = 'block';
        if (inCuenta) inCuenta.value = '';
        if (inBancoPago) {
            inBancoPago.value = MONARCA_BANCOS_TARJETAS.provincial.bancoPagoNombre;
            inBancoPago.dataset.customEdited = '';
        }
        if (inCedula) inCedula.value = '';
        if (inTel) inTel.value = '';
        if (inCorreo) inCorreo.value = '';
        if (inTitular) inTitular.value = '';
    }

    alCambiarBancoTarjetaModal(!!existente);
    modal.style.display = 'flex';
    if (enfocarDatosPago) {
        setTimeout(function() {
            var sec = document.getElementById('grupo-modal-tarjeta-datos-pago');
            if (sec && typeof sec.scrollIntoView === 'function') {
                sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            if (inCuenta) inCuenta.focus();
        }, 60);
    }
}

function cerrarModalTarjeta() {
    var m = document.getElementById('modal-finanzas-tarjeta');
    if (m) m.style.display = 'none';
}

function alCambiarBancoTarjetaModal(mantenerTasa) {
    var selBanco = document.getElementById('modal-tarjeta-banco');
    var selTasa = document.getElementById('modal-tarjeta-tasa');
    var selMonedaIn = document.getElementById('modal-tarjeta-moneda-input');
    var lblSaldo = document.getElementById('label-modal-tarjeta-saldo');
    var lblCuenta = document.getElementById('label-modal-tarjeta-cuenta');
    var inCuenta = document.getElementById('modal-tarjeta-cuenta');
    var lblCorreo = document.getElementById('label-modal-tarjeta-correo');
    var inCorreo = document.getElementById('modal-tarjeta-correo');
    var inBancoPago = document.getElementById('modal-tarjeta-banco-pago');
    var info = obtenerInfoBancoTarjeta(selBanco ? selBanco.value : 'provincial');

    if (!mantenerTasa && selTasa) {
        selTasa.value = info.tasaPorDefecto;
    }
    if (selMonedaIn) {
        selMonedaIn.value = info.monedaBase;
    }
    if (lblSaldo) {
        lblSaldo.textContent = info.esCredito
            ? 'Límite de Crédito en ' + info.nombre + ' ($ USD):'
            : (info.monedaBase === 'USD'
                ? 'Saldo Inicial en Binance ($ USDT):'
                : 'Saldo Actual en ' + info.nombre + ':');
    }
    if (lblCuenta && inCuenta) {
        if (info.id === 'binance') {
            lblCuenta.textContent = '⚡ Binance Pay ID / UID (Opcional):';
            inCuenta.placeholder = 'Ej: 123456789 (Binance Pay ID)';
        } else {
            lblCuenta.textContent = '🔢 Número de Cuenta afiliado:';
            inCuenta.placeholder = info.id === 'venezuela' ? 'Ej: 0102-0000-00-0000000000' : 'Ej: 0108-0000-00-0100000000';
        }
    }
    if (lblCorreo && inCorreo) {
        if (info.id === 'binance') {
            lblCorreo.textContent = '✉️ Correo / Usuario Binance:';
            inCorreo.placeholder = 'Ej: tucorreo@gmail.com';
        } else {
            lblCorreo.textContent = '✉️ Correo / Alias (Opcional):';
            inCorreo.placeholder = 'Ej: tucorreo@gmail.com';
        }
    }
    if (inBancoPago && inBancoPago.dataset.customEdited !== '1') {
        inBancoPago.value = info.bancoPagoNombre || info.nombre;
    }
    alCambiarInputPreviewModalTarjeta();
}

function alCambiarInputPreviewModalTarjeta() {
    var prev = document.getElementById('preview-modal-tarjeta-tasa');
    if (!prev) return;
    var selBanco = document.getElementById('modal-tarjeta-banco');
    var selTasa = document.getElementById('modal-tarjeta-tasa');
    var inSaldo = document.getElementById('modal-tarjeta-saldo');
    var selMonedaIn = document.getElementById('modal-tarjeta-moneda-input');

    var info = obtenerInfoBancoTarjeta(selBanco ? selBanco.value : 'provincial');
    var tasaInfo = obtenerTasaParaTarjeta(selTasa ? selTasa.value : info.tasaPorDefecto);
    var monto = Math.max(0, parseFloat(inSaldo ? inSaldo.value : '0') || 0);
    var monedaIn = selMonedaIn ? selMonedaIn.value : info.monedaBase;

    if (info.esCredito) {
        var limPrev = monto > 0 ? monto : 60;
        prev.innerHTML = 'Línea de crédito <strong>Krece</strong> con límite de <strong style="color:#22d3ee;">' + formatearUsdTarjeta(limPrev) + '</strong>. Cada retiro o compra crea su deuda vinculada y al pagarla se restablece tu límite.';
        return;
    }
    if (!tasaInfo.valor) {
        prev.textContent = 'Sin tasa cargada aún. Conecta internet o presiona Actualizar en Tasas.';
        return;
    }
    if (info.monedaBase === 'USD') {
        var bsEquiv = monedaIn === 'USD' ? (monto * tasaInfo.valor) : monto;
        var usdFinal = monedaIn === 'USD' ? monto : (monto / tasaInfo.valor);
        prev.innerHTML = 'Tasa ' + tasaInfo.label + ': <strong>' + Number(tasaInfo.valor).toFixed(2) + ' Bs/$</strong> · Guardará <strong style="color:#fbbf24;">' + formatearUsdTarjeta(usdFinal) + ' USDT</strong> (≈ ' + formatearTasaBsDisplay(bsEquiv, 2) + ')';
    } else {
        var bsFinal = monedaIn === 'USD' ? (monto * tasaInfo.valor) : monto;
        var usdHoy = bsFinal / tasaInfo.valor;
        prev.innerHTML = 'Tasa ' + tasaInfo.label + ': <strong>' + Number(tasaInfo.valor).toFixed(2) + ' Bs/$</strong> · Guardará <strong style="color:#7dd3fc;">' + formatearTasaBsDisplay(bsFinal, 2) + '</strong> (equivale hoy a <strong style="color:#34d399;">' + formatearUsdTarjeta(usdHoy) + '</strong>)';
    }
}

function leerDatosPagoModalTarjeta(info) {
    var val = function(id) {
        var el = document.getElementById(id);
        return el ? String(el.value || '').trim() : '';
    };
    var bancoPago = val('modal-tarjeta-banco-pago') || info.bancoPagoNombre || info.nombre;
    return {
        numeroCuenta: val('modal-tarjeta-cuenta'),
        bancoPago: bancoPago,
        cedula: val('modal-tarjeta-cedula'),
        telefono: val('modal-tarjeta-telefono'),
        correo: val('modal-tarjeta-correo'),
        titular: val('modal-tarjeta-titular')
    };
}

function confirmarGuardarTarjeta() {
    var inId = document.getElementById('modal-tarjeta-id');
    var selBanco = document.getElementById('modal-tarjeta-banco');
    var inAlias = document.getElementById('modal-tarjeta-alias');
    var selTasa = document.getElementById('modal-tarjeta-tasa');
    var inSaldo = document.getElementById('modal-tarjeta-saldo');
    var selMonedaIn = document.getElementById('modal-tarjeta-moneda-input');

    var bancoKey = selBanco ? String(selBanco.value).toLowerCase() : '';
    if (!MONARCA_BANCOS_TARJETAS[bancoKey]) {
        alert('Solo puedes seleccionar Provincial, Venezuela, Binance, Todoticket o Krece.');
        return;
    }

    var info = MONARCA_BANCOS_TARJETAS[bancoKey];
    var alias = inAlias ? inAlias.value.trim() : '';
    var tasaTipo = selTasa ? selTasa.value : info.tasaPorDefecto;
    var datosPago = leerDatosPagoModalTarjeta(info);
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var editId = inId ? inId.value.trim() : '';
    var now = Date.now();
    var tarjetaGuardada = null;

    if (editId) {
        var existing = tarjetas.find(function(t) { return t.id === editId; });
        if (!existing) return;
        existing.banco = bancoKey;
        existing.monedaBase = info.monedaBase;
        existing.esCredito = !!info.esCredito;
        if (info.esCredito) {
            var limEdit = parseFloat(inSaldo ? inSaldo.value : '') || Number(existing.limiteCredito) || 60;
            existing.limiteCredito = Math.max(1, Math.round(limEdit * 100) / 100);
        }
        existing.alias = alias;
        existing.tasaTipo = tasaTipo;
        existing.datosPago = datosPago;
        existing.fechaActualizacion = now;
        tarjetaGuardada = existing;
    } else {
        var montoInput = Math.max(0, parseFloat(inSaldo ? inSaldo.value : '0') || 0);
        var monedaIn = selMonedaIn ? selMonedaIn.value : info.monedaBase;
        var tasaInfo = obtenerTasaParaTarjeta(tasaTipo);
        var tasaVal = tasaInfo.valor;

        if (montoInput > 0 && ((info.monedaBase === 'VES' && monedaIn === 'USD') || (info.monedaBase === 'USD' && monedaIn === 'VES')) && !tasaVal) {
            alert('Se requiere una tasa vigente del API para convertir el monto inicial.');
            return;
        }

        var saldoBs = 0;
        var saldoUsd = 0;
        var usdRef = 0;
        if (info.monedaBase === 'USD') {
            saldoUsd = (monedaIn === 'VES' && tasaVal > 0) ? (montoInput / tasaVal) : montoInput;
            saldoUsd = Math.round(saldoUsd * 100) / 100;
            usdRef = saldoUsd;
        } else {
            saldoBs = (monedaIn === 'USD' && tasaVal > 0) ? (montoInput * tasaVal) : montoInput;
            saldoBs = Math.round(saldoBs * 100) / 100;
            usdRef = tasaVal > 0 ? Math.round((saldoBs / tasaVal) * 100) / 100 : 0;
        }

        tarjetaGuardada = {
            id: 'TRJ-' + now,
            banco: bancoKey,
            alias: alias,
            monedaBase: info.monedaBase,
            esCredito: !!info.esCredito,
            limiteCredito: info.esCredito ? Math.max(1, Math.round((montoInput > 0 ? montoInput : 60) * 100) / 100) : 0,
            tasaTipo: tasaTipo,
            saldoBs: info.esCredito ? 0 : saldoBs,
            saldoUsd: info.esCredito ? 0 : saldoUsd,
            usdReferenciaBase: info.esCredito ? 0 : usdRef,
            tasaRegistroInicial: tasaVal || 0,
            datosPago: datosPago,
            fechaCreacion: now,
            fechaActualizacion: now,
            historial: (!info.esCredito && montoInput > 0) ? [{
                id: 'TMV-' + now,
                tipo: 'ingreso',
                montoBs: saldoBs,
                montoUsd: usdRef,
                tasaUsada: tasaVal || 0,
                nota: 'Saldo inicial registrado',
                fecha: new Date().toISOString()
            }] : []
        };

        tarjetas.push(tarjetaGuardada);
    }

    MonarcaDB.save(APP_STATE);
    cerrarModalTarjeta();
    renderizarTarjetasFinanzas();
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Tarjeta y datos de pago guardados', '💾');
    }
    if (tarjetaGuardada && typeof window.sincronizarTarjetaGuardadaEnModalCobroWA === 'function') {
        window.sincronizarTarjetaGuardadaEnModalCobroWA(tarjetaGuardada.id);
    }
}

function eliminarTarjetaFinanzas(id) {
    if (!confirm('¿Eliminar esta tarjeta? Los movimientos de ingresos y gastos existentes no se borrarán.')) return;
    if (typeof registrarTombstone === 'function') {
        registrarTombstone('finanzas_tarjetas', id);
    }
    var tarjetas = asegurarArrayTarjetasFinanzas();
    APP_STATE.finanzas.tarjetas = tarjetas.filter(function(t) { return t.id !== id; });
    MonarcaDB.save(APP_STATE);
    renderizarTarjetasFinanzas();
}

function abrirModalOperacionKrece(tarjetaId, modo) {
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var tarjeta = tarjetas.find(function(t) { return t && t.id === tarjetaId; });
    if (!tarjeta) return;
    var ks = calcularEstadoKreceTarjeta(tarjeta);
    var modoOp = modo || 'retiro';

    var prev = document.getElementById('modal-krece-operacion');
    if (prev) prev.remove();

    var cuentasDestino = tarjetas.filter(function(t) { return t && !_esTarjetaCreditoKrece(t); });
    var opcionesDestHtml = cuentasDestino.map(function(c) {
        return '<option value="' + escaparHTML(c.id) + '">' + escaparHTML(construirTituloTarjeta(c)) + '</option>';
    }).join('');
    if (!opcionesDestHtml) {
        opcionesDestHtml = '<option value="">Sin cuenta bancaria (solo registrar deuda)</option>';
    }

    var hoyDt = new Date();
    var en15 = new Date(hoyDt.getTime() + 15 * 86400000);
    var fecha15Iso = en15.getFullYear() + '-' + String(en15.getMonth() + 1).padStart(2, '0') + '-' + String(en15.getDate()).padStart(2, '0');

    var tituloMod = modoOp === 'retiro'
        ? '💸 Retiro Krece a mi Cuenta'
        : (modoOp === 'limite' ? '⚙️ Ajustar Límite Krece' : '➕ Registrar Crédito / Cuota Krece');

    var bodyHtml = '';
    if (modoOp === 'limite') {
        bodyHtml = `
            <p style="font-size:12px; color:#94a3b8; margin:0 0 12px 0;">
                Actualiza tu límite de crédito aprobado en Krece. Actualmente usado: <strong style="color:#f8fafc;">${formatearUsdTarjeta(ks.capitalUsado)}</strong>.
            </p>
            <div class="modal-form-group">
                <label for="krece-op-limite">Nuevo Límite de Crédito ($ USD):</label>
                <input type="number" id="krece-op-limite" class="modal-input" min="1" step="0.01" value="${ks.limiteCredito}">
            </div>`;
    } else {
        var esRetiro = (modoOp === 'retiro');
        var avisoDisp = esRetiro
            ? `<div style="margin-bottom:10px; padding:9px 11px; border-radius:10px; background:${ks.disponible > 0 ? 'rgba(6,182,212,0.12)' : 'rgba(239,68,68,0.12)'}; border:1px solid ${ks.disponible > 0 ? 'rgba(6,182,212,0.35)' : 'rgba(239,68,68,0.35)'}; font-size:12px; color:${ks.disponible > 0 ? '#67e8f9' : '#fca5a5'};">
                Línea disponible actual: <strong>${formatearUsdTarjeta(ks.disponible)}</strong> de ${formatearUsdTarjeta(ks.limiteCredito)}${ks.bloqueada ? ' · 🔒 Bloqueada hasta pagar cuotas vencidas / liberar cupo' : ''}
               </div>`
            : `<p style="font-size:12px; color:#94a3b8; margin:0 0 10px 0;">Registra una compra o préstamo Krece para que se sume a tus <strong>Deudas</strong> y se reste automáticamente de tu línea disponible.</p>`;

        bodyHtml = `
            ${avisoDisp}
            <div class="modal-form-group">
                <label for="krece-op-titulo">Descripción:</label>
                <input type="text" id="krece-op-titulo" class="modal-input" value="${esRetiro ? 'Krece · Préstamo personal' : 'Krece · Compra / Préstamo'}">
            </div>
            <div class="modal-form-group">
                <label style="display:block; margin-bottom:5px;">Cuotas (separadas cada 15 días):</label>
                <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:6px; margin-bottom:8px;">
                    <button type="button" class="krc-cuota-pill" data-c="1" onclick="window._setCuotasKreceOp(1)" style="padding:7px 4px; border-radius:9px; border:1px solid rgba(56,189,248,0.45); background:rgba(56,189,248,0.18); color:#e0f2fe; font-size:11.5px; font-weight:800; cursor:pointer;">1 cuota</button>
                    <button type="button" class="krc-cuota-pill" data-c="2" onclick="window._setCuotasKreceOp(2)" style="padding:7px 4px; border-radius:9px; border:1px solid rgba(148,163,184,0.22); background:rgba(15,23,42,0.8); color:#94a3b8; font-size:11.5px; font-weight:800; cursor:pointer;">2 cuotas</button>
                    <button type="button" class="krc-cuota-pill" data-c="3" onclick="window._setCuotasKreceOp(3)" style="padding:7px 4px; border-radius:9px; border:1px solid rgba(148,163,184,0.22); background:rgba(15,23,42,0.8); color:#94a3b8; font-size:11.5px; font-weight:800; cursor:pointer;">⭐ 3 cuotas</button>
                    <input type="number" id="krece-op-cuotas" class="modal-input" min="1" max="12" value="1" style="margin:0; text-align:center; font-weight:800;" oninput="window._setCuotasKreceOp(this.value, true)">
                </div>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <div class="modal-form-group">
                    <label for="krece-op-capital">${esRetiro ? 'Capital a retirar ($):' : 'Capital usado ($):'}</label>
                    <input type="number" id="krece-op-capital" class="modal-input" min="0.5" step="0.01" placeholder="Ej: 70" oninput="window._actualizarPreviewOpKrece('capital')">
                </div>
                <div class="modal-form-group">
                    <label for="krece-op-total">Total a pagar ($):</label>
                    <input type="number" id="krece-op-total" class="modal-input" min="0.5" step="0.01" placeholder="Ej: 73" oninput="window._actualizarPreviewOpKrece('total')">
                </div>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <div class="modal-form-group">
                    <label for="krece-op-comision">Comisión total ($):</label>
                    <input type="number" id="krece-op-comision" class="modal-input" min="0" step="0.01" placeholder="Ej: 3 ($1/cuota)" oninput="window._actualizarPreviewOpKrece('comision')">
                </div>
                <div class="modal-form-group">
                    <label for="krece-op-fecha">1ra cuota (luego c/15d):</label>
                    <input type="date" id="krece-op-fecha" class="modal-input" value="${fecha15Iso}" onchange="window._actualizarPreviewOpKrece('fecha')">
                </div>
            </div>
            ${esRetiro ? `
            <div class="modal-form-group">
                <label for="krece-op-destino">Cuenta donde recibes el dinero:</label>
                <select id="krece-op-destino" class="ideas-select" style="width:100%; background:#0f172a; color:#f8fafc;">
                    ${opcionesDestHtml}
                    <option value="">No depositar en cuenta (solo registrar deuda)</option>
                </select>
            </div>` : ''}
            <div id="krece-op-preview" style="padding:9px 11px; border-radius:10px; background:rgba(15,23,42,0.85); border:1px solid rgba(56,189,248,0.28); font-size:11.5px; color:#cbd5e1; line-height:1.48;">
                Ingresa el capital o el total a pagar y elige 1, 2 o 3 cuotas para ver las fechas exactas cada 15 días.
            </div>`;
    }

    var overlay = document.createElement('div');
    overlay.id = 'modal-krece-operacion';
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex; z-index:100060;';
    overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
    overlay.innerHTML = `
        <div class="modal-system-window" style="max-width:440px; width:94%;">
            <div class="modal-system-header">
                <h2 style="margin:0; font-size:14px; font-weight:800; color:#22d3ee;">${tituloMod}</h2>
                <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-krece-operacion').remove()">&times;</button>
            </div>
            <div class="modal-system-body" style="padding:16px 18px;">
                ${bodyHtml}
                <div style="display:flex; gap:8px; margin-top:14px;">
                    <button type="button" class="btn-system" style="flex:1; justify-content:center; margin:0;" onclick="confirmarOperacionKrece('${escaparHTML(tarjeta.id)}', '${modoOp}')">💾 Confirmar</button>
                    <button type="button" class="btn-back-system" style="margin:0;" onclick="document.getElementById('modal-krece-operacion').remove()">Cancelar</button>
                </div>
            </div>
        </div>`;
    document.body.appendChild(overlay);
}

window._setCuotasKreceOp = function(n, desdeInput) {
    var num = Math.max(1, Math.min(12, parseInt(n, 10) || 1));
    var inCuotas = document.getElementById('krece-op-cuotas');
    if (inCuotas && !desdeInput) inCuotas.value = String(num);
    var modal = document.getElementById('modal-krece-operacion');
    if (modal) {
        modal.querySelectorAll('.krc-cuota-pill').forEach(function(b) {
            var act = Number(b.getAttribute('data-c')) === num;
            b.style.borderColor = act ? 'rgba(56,189,248,0.55)' : 'rgba(148,163,184,0.22)';
            b.style.background = act ? 'rgba(56,189,248,0.2)' : 'rgba(15,23,42,0.8)';
            b.style.color = act ? '#e0f2fe' : '#94a3b8';
        });
    }
    window._actualizarPreviewOpKrece('cuotas');
};

window._actualizarPreviewOpKrece = function(origen) {
    var inCap = document.getElementById('krece-op-capital');
    var inCom = document.getElementById('krece-op-comision');
    var inTot = document.getElementById('krece-op-total');
    var inCuotas = document.getElementById('krece-op-cuotas');
    var inFecha = document.getElementById('krece-op-fecha');
    var prev = document.getElementById('krece-op-preview');
    if (!inCap || !inCom || !prev) return;

    var numC = Math.max(1, Math.min(12, parseInt(inCuotas ? inCuotas.value : '1', 10) || 1));
    var cap = Math.max(0, parseFloat(inCap.value) || 0);
    var com = Math.max(0, parseFloat(inCom.value) || 0);
    var tot = Math.max(0, parseFloat(inTot ? inTot.value : '0') || 0);

    if (origen === 'total') {
        inCom.dataset.manual = '1';
        if (cap <= 0 && tot > 0) {
            cap = tot;
            inCap.value = String(Math.round(cap * 100) / 100);
        }
        com = Math.max(0, Math.round((tot - cap) * 100) / 100);
        inCom.value = String(com);
    } else if (origen === 'comision') {
        inCom.dataset.manual = '1';
        tot = Math.round((cap + com) * 100) / 100;
        if (inTot) inTot.value = tot > 0 ? String(tot) : '';
    } else {
        // Por defecto $1 de comisión por cuota (editable libremente)
        if (inCom.dataset.manual !== '1') {
            com = cap > 0 ? numC : 0;
            inCom.value = cap > 0 ? String(com) : '';
        }
        tot = Math.round((cap + com) * 100) / 100;
        if (inTot) inTot.value = tot > 0 ? String(tot) : '';
    }

    if (tot <= 0) {
        prev.innerHTML = 'Ingresa el capital o el total a pagar y elige 1, 2 o 3 cuotas para ver las fechas exactas cada 15 días.';
        return;
    }

    var cuotaBase = Math.round((tot / numC) * 100) / 100;
    var fechaStr = inFecha ? inFecha.value : '';
    var baseDt = fechaStr ? new Date(fechaStr + 'T00:00:00') : new Date(Date.now() + 15 * 86400000);
    var lineasC = [];
    for (var i = 0; i < numC; i++) {
        var dtC = new Date(baseDt.getTime() + i * 15 * 86400000);
        var mC = (i === numC - 1) ? Math.round((tot - cuotaBase * (numC - 1)) * 100) / 100 : cuotaBase;
        var fTxt = dtC.toLocaleDateString('es-VE', { day: '2-digit', month: 'short' });
        lineasC.push('<span>• Cuota ' + (i + 1) + '/' + numC + ': <strong style="color:#f8fafc;">' + formatearUsdTarjeta(mC) + '</strong> (' + fTxt + ')</span>');
    }

    prev.innerHTML = 'Total a pagar: <strong style="color:#fcd34d;">' + formatearUsdTarjeta(tot) + '</strong> (Capital: ' + formatearUsdTarjeta(cap) + ' + Comisión: ' + formatearUsdTarjeta(com) + ')' +
        '<div style="display:flex; flex-direction:column; gap:2px; margin-top:6px; padding-top:6px; border-top:1px dashed rgba(148,163,184,0.2);">' + lineasC.join('') + '</div>' +
        '<div style="margin-top:5px; font-size:10.5px; color:#6ee7b7;">Al ir pagando cada cuota se restablece tu línea Krece (+' + formatearUsdTarjeta(cap) + ').</div>';
};

function confirmarOperacionKrece(tarjetaId, modoOp) {
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var tarjeta = tarjetas.find(function(t) { return t && t.id === tarjetaId; });
    if (!tarjeta) return;
    var modal = document.getElementById('modal-krece-operacion');

    if (modoOp === 'limite') {
        var inLim = document.getElementById('krece-op-limite');
        var nuevoLim = parseFloat(inLim ? inLim.value : '0') || 0;
        if (nuevoLim < 1) {
            alert('Ingresa un límite válido mayor a $0.');
            return;
        }
        tarjeta.limiteCredito = Math.round(nuevoLim * 100) / 100;
        tarjeta.fechaActualizacion = Date.now();
        MonarcaDB.save(APP_STATE);
        if (modal) modal.remove();
        renderizarFinanzas(APP_STATE.finanzas);
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Límite Krece actualizado a ' + formatearUsdTarjeta(tarjeta.limiteCredito), '💳');
        }
        return;
    }

    var ks = calcularEstadoKreceTarjeta(tarjeta);
    var titulo = (document.getElementById('krece-op-titulo') || {}).value || 'Krece · Préstamo personal';
    var cap = Math.round((parseFloat((document.getElementById('krece-op-capital') || {}).value) || 0) * 100) / 100;
    var totInput = Math.round((parseFloat((document.getElementById('krece-op-total') || {}).value) || 0) * 100) / 100;
    var com = Math.round((parseFloat((document.getElementById('krece-op-comision') || {}).value) || 0) * 100) / 100;
    var fechaStr = (document.getElementById('krece-op-fecha') || {}).value || '';
    var numCuotas = Math.max(1, Math.min(12, parseInt((document.getElementById('krece-op-cuotas') || {}).value, 10) || 1));

    if (cap <= 0 && totInput > 0) {
        cap = Math.max(0, Math.round((totInput - com) * 100) / 100);
    }
    if (cap <= 0) {
        alert('Ingresa un monto de capital o total válido.');
        return;
    }
    if (modoOp === 'retiro' && cap > ks.disponible + 0.009) {
        alert('No tienes línea disponible suficiente en Krece (Disponible: ' + formatearUsdTarjeta(ks.disponible) + '). Paga primero alguna cuota para liberar cupo.');
        return;
    }

    var totalPagar = (totInput > 0 && totInput >= cap) ? totInput : Math.round((cap + com) * 100) / 100;
    com = Math.max(0, Math.round((totalPagar - cap) * 100) / 100);
    var montoCuota = Math.round((totalPagar / numCuotas) * 100) / 100;
    var baseDt = fechaStr ? new Date(fechaStr + 'T00:00:00') : new Date(Date.now() + 15 * 86400000);
    var cuotasArr = [];
    for (var i = 0; i < numCuotas; i++) {
        var dtC = new Date(baseDt.getTime() + i * 15 * 86400000);
        var fIso = dtC.getFullYear() + '-' + String(dtC.getMonth() + 1).padStart(2, '0') + '-' + String(dtC.getDate()).padStart(2, '0');
        var mC = (i === numCuotas - 1) ? Math.round((totalPagar - montoCuota * (numCuotas - 1)) * 100) / 100 : montoCuota;
        cuotasArr.push({ num: i + 1, monto: mC, fecha: fIso, pagada: false, montoAbonado: 0, fechaPago: null });
    }

    if (!Array.isArray(APP_STATE.finanzas.deudas)) APP_STATE.finanzas.deudas = [];
    var now = Date.now();
    APP_STATE.finanzas.deudas.push({
        id: 'DEU-KRECE-' + now,
        nombre: String(titulo).trim() || 'Krece · Préstamo personal',
        montoTotal: totalPagar,
        montoRestante: totalPagar,
        cuotasTotal: numCuotas,
        cuotasPagadas: 0,
        montoCuota: montoCuota,
        frecuencia: 'quincenal',
        aMiRitmo: false,
        fechaPrimeraCuota: cuotasArr[0].fecha,
        pagada: false,
        origenKrece: true,
        tarjetaCreditoId: tarjeta.id,
        capitalKrece: cap,
        comisionKrece: com,
        cuotas: cuotasArr,
        abonosLibres: [],
        fechaCreacion: now,
        fechaActualizacion: now
    });

    // Si es retiro a cuenta bancaria, acreditar el capital a la tarjeta destino seleccionada
    if (modoOp === 'retiro') {
        var selDest = document.getElementById('krece-op-destino');
        var destId = selDest ? selDest.value : '';
        if (destId && typeof aplicarMovimientoEnTarjeta === 'function') {
            aplicarMovimientoEnTarjeta(destId, 'ingreso', cap, 'USD', 'Retiro Krece (' + String(titulo).trim() + ')', 'DEU-KRECE-' + now);
        }
    }

    MonarcaDB.save(APP_STATE);
    if (modal) modal.remove();
    renderizarFinanzas(APP_STATE.finanzas);
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(
            modoOp === 'retiro'
                ? ('Retiro Krece de ' + formatearUsdTarjeta(cap) + ' acreditado · Deuda: ' + formatearUsdTarjeta(totalPagar))
                : ('Crédito Krece de ' + formatearUsdTarjeta(totalPagar) + ' registrado en Deudas'),
            '💳'
        );
    }
}

if (typeof window !== 'undefined') {
    window.calcularEstadoKreceTarjeta = calcularEstadoKreceTarjeta;
    window.abrirModalOperacionKrece = abrirModalOperacionKrece;
    window.confirmarOperacionKrece = confirmarOperacionKrece;
    window.abrirModalTransferenciaTarjetas = abrirModalTransferenciaTarjetas;
    window.confirmarTransferenciaTarjetas = confirmarTransferenciaTarjetas;
}

function abrirModalTransferenciaTarjetas(origenIdOpt, destinoIdOpt) {
    var tarjetas = asegurarArrayTarjetasFinanzas().filter(function(t) { return t && !_esTarjetaCreditoKrece(t); });
    if (tarjetas.length < 2) {
        alert('Necesitas al menos 2 tarjetas o cuentas registradas para transferir entre ellas.');
        return;
    }

    var prev = document.getElementById('modal-transferencia-tarjetas');
    if (prev) prev.remove();

    var cache = leerCacheTasasBCV();
    var tasaBcv = Number(obtenerTasaParaTarjeta('bcv', cache).valor) || 0;
    var tasaPar = Number(obtenerTasaParaTarjeta('paralelo', cache).valor) || tasaBcv;

    var defaultOrig = origenIdOpt || '';
    var defaultDest = destinoIdOpt || '';
    if (!defaultOrig) {
        var firstBs = tarjetas.find(function(t) { return t.id !== defaultDest && obtenerInfoBancoTarjeta(t.banco).monedaBase === 'VES'; });
        defaultOrig = (firstBs ? firstBs.id : tarjetas.find(function(t) { return t.id !== defaultDest; }).id);
    }
    if (!defaultDest || defaultDest === defaultOrig) {
        var otro = tarjetas.find(function(t) { return t.id !== defaultOrig; });
        defaultDest = otro ? otro.id : '';
    }

    function opcionesHtml(selId) {
        return tarjetas.map(function(t) {
            var est = calcularEstadoTarjetaEnVivo(t, cache);
            var salTxt = est.monedaBase === 'USD'
                ? (formatearUsdTarjeta(est.saldoUsd) + ' USDT')
                : (formatearTasaBsDisplay(est.saldoBs, 2) + ' ≈ ' + formatearUsdTarjeta(est.valorActualUsd));
            return '<option value="' + escaparHTML(t.id) + '"' + (t.id === selId ? ' selected' : '') + '>' + escaparHTML(construirTituloTarjeta(t)) + ' (' + salTxt + ')</option>';
        }).join('');
    }

    var overlay = document.createElement('div');
    overlay.id = 'modal-transferencia-tarjetas';
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex; z-index:100065;';
    overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
    overlay.innerHTML = `
        <div class="modal-system-window" style="max-width:460px; width:94%;">
            <div class="modal-system-header">
                <h2 style="margin:0; font-size:14px; font-weight:800; color:#7dd3fc;">⇄ TRANSFERIR ENTRE TARJETAS</h2>
                <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-transferencia-tarjetas').remove()">&times;</button>
            </div>
            <div class="modal-system-body" style="padding:16px 18px;">
                <div class="modal-form-group">
                    <label for="trf-trj-origen">Desde (Tarjeta que descuenta):</label>
                    <select id="trf-trj-origen" class="ideas-select" style="width:100%; background:#0f172a; color:#f8fafc;" onchange="window._actualizarPreviewTransferenciaTarjetas('select')">
                        ${opcionesHtml(defaultOrig)}
                    </select>
                </div>
                <div class="modal-form-group">
                    <label for="trf-trj-destino">Hacia (Tarjeta que recibe):</label>
                    <select id="trf-trj-destino" class="ideas-select" style="width:100%; background:#0f172a; color:#f8fafc;" onchange="window._actualizarPreviewTransferenciaTarjetas('select')">
                        ${opcionesHtml(defaultDest)}
                    </select>
                </div>

                <div style="display:grid; grid-template-columns:2fr 1fr; gap:8px;">
                    <div class="modal-form-group">
                        <label id="trf-lbl-monto" for="trf-trj-monto">Monto que sale:</label>
                        <input type="number" id="trf-trj-monto" class="modal-input" min="0.01" step="0.01" placeholder="Ej: 5000" oninput="window._actualizarPreviewTransferenciaTarjetas('monto')">
                    </div>
                    <div class="modal-form-group">
                        <label for="trf-trj-moneda">Unidad:</label>
                        <select id="trf-trj-moneda" class="ideas-select" style="width:100%; background:#0f172a; color:#f8fafc;" onchange="window._actualizarPreviewTransferenciaTarjetas('moneda')">
                            <option value="VES">Bs.</option>
                            <option value="USD">$ BCV</option>
                        </select>
                    </div>
                </div>

                <div id="trf-bloque-cambio" style="display:none; padding:10px 12px; border-radius:10px; background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.3); margin-bottom:10px;">
                    <div style="font-size:11.5px; font-weight:800; color:#fbbf24; margin-bottom:8px;">⚡ Conversión Bs. ↔ USDT (Binance)</div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        <div class="modal-form-group" style="margin-bottom:0;">
                            <label for="trf-trj-tasa-usdt" style="font-size:11px;">Tasa USDT / P2P (Bs./$):</label>
                            <input type="number" id="trf-trj-tasa-usdt" class="modal-input" min="1" step="0.01" value="${tasaPar > 0 ? tasaPar.toFixed(2) : ''}" oninput="window._actualizarPreviewTransferenciaTarjetas('tasa')">
                        </div>
                        <div class="modal-form-group" style="margin-bottom:0;">
                            <label for="trf-trj-usdt-recibe" style="font-size:11px;">USDT que quedan:</label>
                            <input type="number" id="trf-trj-usdt-recibe" class="modal-input" min="0.01" step="0.01" placeholder="0.00" oninput="window._actualizarPreviewTransferenciaTarjetas('usdt')">
                        </div>
                    </div>
                </div>

                <div id="trf-trj-preview" style="padding:10px 12px; border-radius:10px; background:rgba(15,23,42,0.82); border:1px solid rgba(56,189,248,0.25); font-size:12px; color:#cbd5e1; line-height:1.45; margin-bottom:10px;">
                    Ingresa el monto para ver el cálculo exacto.
                </div>

                <div class="modal-form-group" style="margin-bottom:0;">
                    <label for="trf-trj-nota">Nota (Opcional):</label>
                    <input type="text" id="trf-trj-nota" class="modal-input" placeholder="Ej: Recarga Binance Virtual / Paso a Provincial">
                </div>

                <div style="display:flex; gap:8px; margin-top:14px;">
                    <button type="button" class="btn-system" style="flex:1; justify-content:center; margin:0;" onclick="confirmarTransferenciaTarjetas()">✅ Transferir Ahora</button>
                    <button type="button" class="btn-back-system" style="margin:0;" onclick="document.getElementById('modal-transferencia-tarjetas').remove()">Cancelar</button>
                </div>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    window._actualizarPreviewTransferenciaTarjetas('select');
}

window._actualizarPreviewTransferenciaTarjetas = function(fuente) {
    var selO = document.getElementById('trf-trj-origen');
    var selD = document.getElementById('trf-trj-destino');
    var inM = document.getElementById('trf-trj-monto');
    var selU = document.getElementById('trf-trj-moneda');
    var blkC = document.getElementById('trf-bloque-cambio');
    var inTasa = document.getElementById('trf-trj-tasa-usdt');
    var inUsdt = document.getElementById('trf-trj-usdt-recibe');
    var prev = document.getElementById('trf-trj-preview');
    var lblM = document.getElementById('trf-lbl-monto');
    if (!selO || !selD || !inM || !prev) return;

    var tarjetas = asegurarArrayTarjetasFinanzas();
    var orig = tarjetas.find(function(t) { return t && t.id === selO.value; });
    var dest = tarjetas.find(function(t) { return t && t.id === selD.value; });
    if (!orig || !dest) return;

    if (orig.id === dest.id) {
        prev.innerHTML = '<span style="color:#fca5a5;">⚠️ Selecciona dos tarjetas diferentes.</span>';
        return;
    }

    var monO = obtenerInfoBancoTarjeta(orig.banco).monedaBase;
    var monD = obtenerInfoBancoTarjeta(dest.banco).monedaBase;
    var cache = leerCacheTasasBCV();
    var tasaBcv = Number(obtenerTasaParaTarjeta('bcv', cache).valor) || 0;
    var tasaPar = Number(obtenerTasaParaTarjeta('paralelo', cache).valor) || tasaBcv;

    if (fuente === 'select' && selU) {
        selU.value = (monO === 'USD') ? 'USD' : 'VES';
        if (inTasa && !(parseFloat(inTasa.value) > 0) && tasaPar > 0) {
            inTasa.value = tasaPar.toFixed(2);
        }
    }
    if (lblM) {
        lblM.textContent = (monO === 'USD') ? 'Monto que sale (USDT):' : 'Monto que sale de ' + construirTituloTarjeta(orig) + ':';
    }

    var esConversion = (monO !== monD);
    if (blkC) blkC.style.display = esConversion ? 'block' : 'none';

    var montoRaw = Math.max(0, parseFloat(inM.value) || 0);
    var unit = selU ? selU.value : monO;
    var tasaUsdt = Math.max(0, parseFloat(inTasa ? inTasa.value : '0') || tasaPar || tasaBcv);

    if (monO === 'VES' && monD === 'VES') {
        var bsTrf = (unit === 'USD' && tasaBcv > 0) ? Math.round(montoRaw * tasaBcv * 100) / 100 : Math.round(montoRaw * 100) / 100;
        var usdBcvEq = tasaBcv > 0 ? Math.round((bsTrf / tasaBcv) * 100) / 100 : 0;
        prev.innerHTML =
            '📤 Sale de <strong>' + escaparHTML(construirTituloTarjeta(orig)) + '</strong>: <strong style="color:#f87171;">-' + formatearTasaBsDisplay(bsTrf, 2) + '</strong>' + (usdBcvEq > 0 ? ' (≈ ' + formatearUsdTarjeta(usdBcvEq) + ' BCV)' : '') + '<br>' +
            '📥 Entra a <strong>' + escaparHTML(construirTituloTarjeta(dest)) + '</strong>: <strong style="color:#34d399;">+' + formatearTasaBsDisplay(bsTrf, 2) + '</strong>';
        return;
    }

    if (monO === 'VES' && monD === 'USD') {
        var bsSale = (unit === 'USD' && tasaBcv > 0) ? Math.round(montoRaw * tasaBcv * 100) / 100 : Math.round(montoRaw * 100) / 100;
        var usdEnBcv = tasaBcv > 0 ? Math.round((bsSale / tasaBcv) * 100) / 100 : 0;
        var usdtQuedan = 0;
        if (fuente === 'usdt' && inUsdt) {
            usdtQuedan = Math.max(0, parseFloat(inUsdt.value) || 0);
            if (usdtQuedan > 0 && bsSale > 0 && inTasa) {
                tasaUsdt = Math.round((bsSale / usdtQuedan) * 100) / 100;
                inTasa.value = tasaUsdt.toFixed(2);
            }
        } else {
            usdtQuedan = (tasaUsdt > 0 && bsSale > 0) ? Math.round((bsSale / tasaUsdt) * 100) / 100 : 0;
            if (inUsdt) inUsdt.value = usdtQuedan > 0 ? usdtQuedan.toFixed(2) : '';
        }
        var difCambio = (usdEnBcv > 0 && usdtQuedan > 0) ? Math.round((usdtQuedan - usdEnBcv) * 100) / 100 : 0;
        var difTxt = difCambio !== 0
            ? '<br>📊 Brecha cambiaria (BCV vs USDT): <strong style="color:' + (difCambio < 0 ? '#fbbf24' : '#34d399') + ';">' + (difCambio < 0 ? '-$' : '+$') + Math.abs(difCambio).toFixed(2) + '</strong>'
            : '';
        prev.innerHTML =
            '📤 Se descuenta de <strong>' + escaparHTML(construirTituloTarjeta(orig)) + '</strong>: <strong style="color:#f87171;">-' + formatearTasaBsDisplay(bsSale, 2) + '</strong> (<strong style="color:#7dd3fc;">' + formatearUsdTarjeta(usdEnBcv) + ' a BCV</strong>)<br>' +
            '⚡ Queda en <strong>' + escaparHTML(construirTituloTarjeta(dest)) + '</strong>: <strong style="color:#fbbf24;">+' + formatearUsdTarjeta(usdtQuedan) + ' USDT</strong>' +
            difTxt;
        return;
    }

    if (monO === 'USD' && monD === 'VES') {
        var usdtSale = Math.round(montoRaw * 100) / 100;
        var bsEntra = (tasaUsdt > 0) ? Math.round(usdtSale * tasaUsdt * 100) / 100 : 0;
        var eqBcvD = tasaBcv > 0 ? Math.round((bsEntra / tasaBcv) * 100) / 100 : 0;
        if (inUsdt && fuente !== 'usdt') inUsdt.value = usdtSale > 0 ? usdtSale.toFixed(2) : '';
        prev.innerHTML =
            '📤 Sale de <strong>' + escaparHTML(construirTituloTarjeta(orig)) + '</strong>: <strong style="color:#f87171;">-' + formatearUsdTarjeta(usdtSale) + ' USDT</strong><br>' +
            '📥 Entra a <strong>' + escaparHTML(construirTituloTarjeta(dest)) + '</strong>: <strong style="color:#34d399;">+' + formatearTasaBsDisplay(bsEntra, 2) + '</strong> (≈ ' + formatearUsdTarjeta(eqBcvD) + ' BCV)';
        return;
    }

    // USD -> USD
    var uTrf = Math.round(montoRaw * 100) / 100;
    prev.innerHTML =
        '📤 Sale de <strong>' + escaparHTML(construirTituloTarjeta(orig)) + '</strong>: <strong style="color:#f87171;">-' + formatearUsdTarjeta(uTrf) + ' USDT</strong><br>' +
        '📥 Entra a <strong>' + escaparHTML(construirTituloTarjeta(dest)) + '</strong>: <strong style="color:#34d399;">+' + formatearUsdTarjeta(uTrf) + ' USDT</strong>';
};

function confirmarTransferenciaTarjetas() {
    var selO = document.getElementById('trf-trj-origen');
    var selD = document.getElementById('trf-trj-destino');
    var inM = document.getElementById('trf-trj-monto');
    var selU = document.getElementById('trf-trj-moneda');
    var inTasa = document.getElementById('trf-trj-tasa-usdt');
    var inUsdt = document.getElementById('trf-trj-usdt-recibe');
    var inNota = document.getElementById('trf-trj-nota');
    var modal = document.getElementById('modal-transferencia-tarjetas');
    if (!selO || !selD || !inM) return;

    var tarjetas = asegurarArrayTarjetasFinanzas();
    var orig = tarjetas.find(function(t) { return t && t.id === selO.value; });
    var dest = tarjetas.find(function(t) { return t && t.id === selD.value; });
    if (!orig || !dest || orig.id === dest.id) {
        alert('Selecciona dos tarjetas diferentes.');
        return;
    }

    var montoRaw = Math.max(0, parseFloat(inM.value) || 0);
    if (montoRaw <= 0) {
        alert('Ingresa un monto válido mayor a 0.');
        return;
    }

    var monO = obtenerInfoBancoTarjeta(orig.banco).monedaBase;
    var monD = obtenerInfoBancoTarjeta(dest.banco).monedaBase;
    var unit = selU ? selU.value : monO;
    var cache = leerCacheTasasBCV();
    var tasaBcv = Number(obtenerTasaParaTarjeta('bcv', cache).valor) || 0;
    var tasaPar = Number(obtenerTasaParaTarjeta('paralelo', cache).valor) || tasaBcv;
    var tasaUsdt = Math.max(0, parseFloat(inTasa ? inTasa.value : '0') || tasaPar || tasaBcv);
    var notaBase = inNota && inNota.value.trim() ? inNota.value.trim() : '';
    var now = Date.now();
    var isoNow = new Date().toISOString();

    if (!Array.isArray(orig.historial)) orig.historial = [];
    if (!Array.isArray(dest.historial)) dest.historial = [];

    if (monO === 'VES' && monD === 'VES') {
        var bsTrf = (unit === 'USD' && tasaBcv > 0) ? Math.round(montoRaw * tasaBcv * 100) / 100 : Math.round(montoRaw * 100) / 100;
        var usdEq = tasaBcv > 0 ? Math.round((bsTrf / tasaBcv) * 100) / 100 : 0;
        orig.saldoBs = Math.max(0, Math.round(((Number(orig.saldoBs) || 0) - bsTrf) * 100) / 100);
        orig.usdReferenciaBase = tasaBcv > 0 ? Math.round((orig.saldoBs / tasaBcv) * 100) / 100 : Math.max(0, (Number(orig.usdReferenciaBase) || 0) - usdEq);
        dest.saldoBs = Math.round(((Number(dest.saldoBs) || 0) + bsTrf) * 100) / 100;
        dest.usdReferenciaBase = Math.round(((Number(dest.usdReferenciaBase) || 0) + usdEq) * 100) / 100;

        orig.historial.unshift({ id: 'TRF-O-' + now, tipo: 'retiro', montoBs: bsTrf, montoUsd: usdEq, tasaUsada: tasaBcv, nota: notaBase || ('Paso a ' + construirTituloTarjeta(dest)), fecha: isoNow });
        dest.historial.unshift({ id: 'TRF-D-' + now, tipo: 'ingreso', montoBs: bsTrf, montoUsd: usdEq, tasaUsada: tasaBcv, nota: notaBase || ('Recibido de ' + construirTituloTarjeta(orig)), fecha: isoNow });
    } else if (monO === 'VES' && monD === 'USD') {
        var bsSale = (unit === 'USD' && tasaBcv > 0) ? Math.round(montoRaw * tasaBcv * 100) / 100 : Math.round(montoRaw * 100) / 100;
        var usdBcv = tasaBcv > 0 ? Math.round((bsSale / tasaBcv) * 100) / 100 : 0;
        var usdtIn = Math.max(0, parseFloat(inUsdt ? inUsdt.value : '0') || (tasaUsdt > 0 ? Math.round((bsSale / tasaUsdt) * 100) / 100 : 0));
        if (usdtIn <= 0) {
            alert('Indica la tasa USDT o el monto en USDT que recibes en Binance.');
            return;
        }
        orig.saldoBs = Math.max(0, Math.round(((Number(orig.saldoBs) || 0) - bsSale) * 100) / 100);
        orig.usdReferenciaBase = tasaBcv > 0 ? Math.round((orig.saldoBs / tasaBcv) * 100) / 100 : Math.max(0, (Number(orig.usdReferenciaBase) || 0) - usdBcv);
        dest.saldoUsd = Math.round(((Number(dest.saldoUsd) || 0) + usdtIn) * 100) / 100;
        dest.usdReferenciaBase = dest.saldoUsd;

        var descO = notaBase || ('Recarga ' + construirTituloTarjeta(dest) + ' (+' + formatearUsdTarjeta(usdtIn) + ' USDT · BCV ' + formatearUsdTarjeta(usdBcv) + ')');
        var descD = notaBase || ('Recarga desde ' + construirTituloTarjeta(orig) + ' (-' + formatearTasaBsDisplay(bsSale, 2) + ' / ' + formatearUsdTarjeta(usdBcv) + ' BCV)');
        orig.historial.unshift({ id: 'TRF-O-' + now, tipo: 'retiro', montoBs: bsSale, montoUsd: usdBcv, tasaUsada: tasaBcv, nota: descO, fecha: isoNow });
        dest.historial.unshift({ id: 'TRF-D-' + now, tipo: 'ingreso', montoBs: bsSale, montoUsd: usdtIn, tasaUsada: tasaUsdt, nota: descD, fecha: isoNow });
    } else if (monO === 'USD' && monD === 'VES') {
        var usdtOut = Math.round(montoRaw * 100) / 100;
        var bsIn = tasaUsdt > 0 ? Math.round(usdtOut * tasaUsdt * 100) / 100 : 0;
        if (bsIn <= 0) {
            alert('Indica una tasa de conversión válida.');
            return;
        }
        var usdBcvIn = tasaBcv > 0 ? Math.round((bsIn / tasaBcv) * 100) / 100 : usdtOut;
        orig.saldoUsd = Math.max(0, Math.round(((Number(orig.saldoUsd) || 0) - usdtOut) * 100) / 100);
        orig.usdReferenciaBase = orig.saldoUsd;
        dest.saldoBs = Math.round(((Number(dest.saldoBs) || 0) + bsIn) * 100) / 100;
        dest.usdReferenciaBase = Math.round(((Number(dest.usdReferenciaBase) || 0) + usdBcvIn) * 100) / 100;

        orig.historial.unshift({ id: 'TRF-O-' + now, tipo: 'retiro', montoBs: bsIn, montoUsd: usdtOut, tasaUsada: tasaUsdt, nota: notaBase || ('Paso a ' + construirTituloTarjeta(dest)), fecha: isoNow });
        dest.historial.unshift({ id: 'TRF-D-' + now, tipo: 'ingreso', montoBs: bsIn, montoUsd: usdBcvIn, tasaUsada: tasaUsdt, nota: notaBase || ('Desde ' + construirTituloTarjeta(orig) + ' (-' + formatearUsdTarjeta(usdtOut) + ' USDT)'), fecha: isoNow });
    } else {
        var uVal = Math.round(montoRaw * 100) / 100;
        orig.saldoUsd = Math.max(0, Math.round(((Number(orig.saldoUsd) || 0) - uVal) * 100) / 100);
        orig.usdReferenciaBase = orig.saldoUsd;
        dest.saldoUsd = Math.round(((Number(dest.saldoUsd) || 0) + uVal) * 100) / 100;
        dest.usdReferenciaBase = dest.saldoUsd;
        orig.historial.unshift({ id: 'TRF-O-' + now, tipo: 'retiro', montoBs: 0, montoUsd: uVal, tasaUsada: 0, nota: notaBase || ('Paso a ' + construirTituloTarjeta(dest)), fecha: isoNow });
        dest.historial.unshift({ id: 'TRF-D-' + now, tipo: 'ingreso', montoBs: 0, montoUsd: uVal, tasaUsada: 0, nota: notaBase || ('Desde ' + construirTituloTarjeta(orig)), fecha: isoNow });
    }

    orig.fechaActualizacion = now;
    dest.fechaActualizacion = now;
    MonarcaDB.save(APP_STATE);
    if (modal) modal.remove();
    renderizarFinanzas(APP_STATE.finanzas);
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Transferencia realizada de ' + construirTituloTarjeta(orig) + ' a ' + construirTituloTarjeta(dest), '⇄');
    }
}

function abrirModalMovimientoTarjeta(id, modo) {
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var t = tarjetas.find(function(x) { return x.id === id; });
    if (!t) return;

    var m = document.getElementById('modal-movimiento-tarjeta');
    if (!m) return;

    var info = obtenerInfoBancoTarjeta(t.banco);
    var inId = document.getElementById('modal-mov-tarjeta-id');
    var inModo = document.getElementById('modal-mov-tarjeta-modo');
    var tit = document.getElementById('modal-mov-tarjeta-titulo');
    var sub = document.getElementById('modal-mov-tarjeta-sub');
    var selMon = document.getElementById('modal-mov-tarjeta-moneda');
    var inMonto = document.getElementById('modal-mov-tarjeta-monto');
    var inNota = document.getElementById('modal-mov-tarjeta-nota');

    if (inId) inId.value = id;
    if (inModo) inModo.value = modo || 'ingreso';
    if (tit) {
        tit.textContent = modo === 'retiro'
            ? ('RETIRAR / GASTAR DE ' + info.nombre.toUpperCase())
            : (modo === 'ajuste' ? ('AJUSTAR SALDO EN ' + info.nombre.toUpperCase()) : ('INGRESAR DINERO A ' + info.nombre.toUpperCase()));
    }
    var est = calcularEstadoTarjetaEnVivo(t);
    if (sub) {
        var sTxt = est.monedaBase === 'USD' ? (formatearUsdTarjeta(est.saldoUsd) + ' USDT') : (formatearTasaBsDisplay(est.saldoBs, 2) + ' (' + formatearUsdTarjeta(est.valorActualUsd) + ')');
        sub.textContent = construirTituloTarjeta(t) + ' · Saldo actual: ' + sTxt;
    }
    if (selMon) selMon.value = info.monedaBase;
    if (inMonto) {
        inMonto.value = (modo === 'ajuste') ? (est.monedaBase === 'USD' ? est.saldoUsd : est.saldoBs) : '';
    }
    if (inNota) inNota.value = '';

    alCambiarMontoMovimientoTarjeta();
    m.style.display = 'flex';
}

function cerrarModalMovimientoTarjeta() {
    var m = document.getElementById('modal-movimiento-tarjeta');
    if (m) m.style.display = 'none';
}

function alCambiarMontoMovimientoTarjeta() {
    var prev = document.getElementById('preview-mov-tarjeta-calc');
    if (!prev) return;
    var inId = document.getElementById('modal-mov-tarjeta-id');
    var inModo = document.getElementById('modal-mov-tarjeta-modo');
    var selMon = document.getElementById('modal-mov-tarjeta-moneda');
    var inMonto = document.getElementById('modal-mov-tarjeta-monto');

    var t = asegurarArrayTarjetasFinanzas().find(function(x) { return x.id === (inId ? inId.value : ''); });
    if (!t) return;
    var est = calcularEstadoTarjetaEnVivo(t);
    var monto = Math.max(0, parseFloat(inMonto ? inMonto.value : '0') || 0);
    var mon = selMon ? selMon.value : est.monedaBase;
    var modo = inModo ? inModo.value : 'ingreso';

    if (!est.tasaActual) {
        prev.textContent = 'Sin tasa del API en caché. Presiona Actualizar en Tasas para convertir automáticamente.';
        return;
    }
    var convTxt = (mon === 'USD')
        ? ('Equivale a ' + formatearTasaBsDisplay(monto * est.tasaActual, 2) + ' (Tasa ' + est.tasaLabel + ': ' + Number(est.tasaActual).toFixed(2) + ')')
        : ('Equivale a ' + formatearUsdTarjeta(monto / est.tasaActual) + ' hoy (Tasa ' + est.tasaLabel + ': ' + Number(est.tasaActual).toFixed(2) + ')');

    if (modo === 'ajuste') {
        prev.innerHTML = 'Al ajustar, este saldo quedará como nueva línea base al día de hoy.<br><strong>' + convTxt + '</strong>';
    } else {
        prev.innerHTML = '<strong>' + convTxt + '</strong>';
    }
}

function aplicarMovimientoEnTarjeta(tarjetaId, modo, montoInput, monedaInput, nota, refId) {
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var t = tarjetas.find(function(x) { return x.id === tarjetaId; });
    if (!t) return null;

    var est = calcularEstadoTarjetaEnVivo(t);
    var tasaVal = est.tasaActual;
    var monto = Math.max(0, Number(montoInput) || 0);
    if (isNaN(monto) || (modo !== 'ajuste' && monto <= 0)) return null;

    var moneda = monedaInput || est.monedaBase;
    if (((est.monedaBase === 'VES' && moneda === 'USD') || (est.monedaBase === 'USD' && moneda === 'VES')) && !tasaVal) {
        return null;
    }

    var now = Date.now();
    var deltaNativo = 0;
    var deltaUsdRef = 0;
    var movBs = 0;
    var movUsd = 0;

    // Tarjeta de crédito Krece: al usar/debitar dinero se descuenta de la línea disponible
    // creando automáticamente el crédito activo con plazo de 15 días para pagarlo.
    if (typeof _esTarjetaCreditoKrece === 'function' && _esTarjetaCreditoKrece(t)) {
        movUsd = (moneda === 'VES' && tasaVal > 0) ? (monto / tasaVal) : monto;
        movUsd = Math.round(movUsd * 100) / 100;
        movBs = tasaVal > 0 ? Math.round((movUsd * tasaVal) * 100) / 100 : 0;

        if (modo === 'retiro' && movUsd > 0) {
            if (!APP_STATE.finanzas) APP_STATE.finanzas = {};
            if (!Array.isArray(APP_STATE.finanzas.deudas)) APP_STATE.finanzas.deudas = [];

            var dtVenc15 = new Date(now + 15 * 86400000);
            var fechaVenc15Iso = dtVenc15.getFullYear() + '-' +
                String(dtVenc15.getMonth() + 1).padStart(2, '0') + '-' +
                String(dtVenc15.getDate()).padStart(2, '0');

            var conceptoLimpio = String(nota || 'Uso de línea Krece').replace(/^Gasto:\s*/i, '').trim() || 'Uso de línea Krece';
            var deudaKreceId = 'DEU-KRECE-USO-' + now + '-' + Math.floor(Math.random() * 1000);

            APP_STATE.finanzas.deudas.push({
                id: deudaKreceId,
                refMovimientoId: refId || null,
                nombre: 'Krece · ' + conceptoLimpio,
                montoTotal: movUsd,
                montoRestante: movUsd,
                cuotasTotal: 1,
                cuotasPagadas: 0,
                montoCuota: movUsd,
                frecuencia: 'quincenal',
                aMiRitmo: false,
                fechaPrimeraCuota: fechaVenc15Iso,
                pagada: false,
                origenKrece: true,
                tarjetaCreditoId: t.id,
                capitalKrece: movUsd,
                comisionKrece: 0,
                cuotas: [{
                    num: 1,
                    monto: movUsd,
                    fecha: fechaVenc15Iso,
                    pagada: false,
                    montoAbonado: 0,
                    fechaPago: null
                }],
                abonosLibres: [],
                fechaCreacion: now,
                fechaActualizacion: now
            });

            deltaNativo = movUsd;
            deltaUsdRef = movUsd;
        } else {
            deltaNativo = movUsd;
            deltaUsdRef = movUsd;
        }
    } else if (est.monedaBase === 'USD') {
        movUsd = (moneda === 'VES' && tasaVal > 0) ? (monto / tasaVal) : monto;
        movUsd = Math.round(movUsd * 100) / 100;
        movBs = tasaVal > 0 ? Math.round((movUsd * tasaVal) * 100) / 100 : 0;
        var prevUsd = Number(t.saldoUsd) || 0;
        if (modo === 'retiro') {
            deltaNativo = Math.min(prevUsd, movUsd);
            t.saldoUsd = Math.max(0, Math.round((prevUsd - deltaNativo) * 100) / 100);
        } else if (modo === 'ajuste') {
            deltaNativo = movUsd - prevUsd;
            t.saldoUsd = movUsd;
        } else {
            deltaNativo = movUsd;
            t.saldoUsd = Math.round((prevUsd + movUsd) * 100) / 100;
        }
        t.usdReferenciaBase = t.saldoUsd;
        deltaUsdRef = deltaNativo;
    } else {
        movBs = (moneda === 'USD' && tasaVal > 0) ? (monto * tasaVal) : monto;
        movBs = Math.round(movBs * 100) / 100;
        movUsd = tasaVal > 0 ? Math.round((movBs / tasaVal) * 100) / 100 : 0;
        var prevBs = Number(t.saldoBs) || 0;
        var prevRefUsd = (t.usdReferenciaBase != null) ? Number(t.usdReferenciaBase) : (tasaVal > 0 ? (prevBs / tasaVal) : 0);

        if (modo === 'retiro') {
            deltaNativo = Math.min(prevBs, movBs);
            var ratio = prevBs > 0 ? Math.min(1, deltaNativo / prevBs) : 0;
            deltaUsdRef = Math.round((prevRefUsd * ratio) * 100) / 100;
            t.saldoBs = Math.max(0, Math.round((prevBs - deltaNativo) * 100) / 100);
            t.usdReferenciaBase = (t.saldoBs <= 0.001) ? 0 : Math.max(0, Math.round((prevRefUsd - deltaUsdRef) * 100) / 100);
        } else if (modo === 'ajuste') {
            deltaNativo = movBs - prevBs;
            deltaUsdRef = movUsd - prevRefUsd;
            t.saldoBs = movBs;
            t.usdReferenciaBase = movUsd;
        } else {
            deltaNativo = movBs;
            deltaUsdRef = movUsd;
            t.saldoBs = Math.round((prevBs + movBs) * 100) / 100;
            t.usdReferenciaBase = Math.round((prevRefUsd + movUsd) * 100) / 100;
        }
    }

    if (!Array.isArray(t.historial)) t.historial = [];
    t.historial.unshift({
        id: 'TMV-' + now,
        refMovimientoId: refId || null,
        tipo: modo,
        montoBs: movBs,
        montoUsd: movUsd,
        tasaUsada: tasaVal || 0,
        nota: nota || (modo === 'retiro' ? 'Retiro / Gasto' : (modo === 'ajuste' ? 'Ajuste manual' : 'Ingreso a tarjeta')),
        fecha: new Date().toISOString()
    });
    if (t.historial.length > 80) t.historial = t.historial.slice(0, 80);
    t.fechaActualizacion = now;

    return {
        tarjetaId: t.id,
        monedaBase: est.monedaBase,
        deltaNativo: deltaNativo,
        deltaUsdRef: deltaUsdRef,
        tasaUsada: tasaVal || 0
    };
}

function revertirMovimientoEnTarjeta(tarjetaId, fueIngreso, deltaNativo, deltaUsdRef, refMovimientoId) {
    if (!tarjetaId || !deltaNativo) return;
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var t = tarjetas.find(function(x) { return x.id === tarjetaId; });
    if (!t) return;

    var info = obtenerInfoBancoTarjeta(t.banco);
    var dNat = Number(deltaNativo) || 0;
    var dRef = Number(deltaUsdRef) || 0;

    if (typeof _esTarjetaCreditoKrece === 'function' && _esTarjetaCreditoKrece(t)) {
        if (!fueIngreso && refMovimientoId && APP_STATE && APP_STATE.finanzas && Array.isArray(APP_STATE.finanzas.deudas)) {
            var deudasEliminar = APP_STATE.finanzas.deudas.filter(function(d) {
                return d && d.origenKrece === true && d.refMovimientoId === refMovimientoId && !d.pagada;
            });
            deudasEliminar.forEach(function(d) {
                if (typeof registrarEliminado === 'function') registrarEliminado('finanzas_deudas', d.id);
            });
            APP_STATE.finanzas.deudas = APP_STATE.finanzas.deudas.filter(function(d) {
                return !(d && d.origenKrece === true && d.refMovimientoId === refMovimientoId && !d.pagada);
            });
        }
    } else if (info.monedaBase === 'USD') {
        var curU = Number(t.saldoUsd) || 0;
        t.saldoUsd = Math.max(0, Math.round((fueIngreso ? (curU - dNat) : (curU + dNat)) * 100) / 100);
        t.usdReferenciaBase = t.saldoUsd;
    } else {
        var curB = Number(t.saldoBs) || 0;
        var curRef = Number(t.usdReferenciaBase) || 0;
        t.saldoBs = Math.max(0, Math.round((fueIngreso ? (curB - dNat) : (curB + dNat)) * 100) / 100);
        t.usdReferenciaBase = (t.saldoBs <= 0.001) ? 0 : Math.max(0, Math.round((fueIngreso ? (curRef - dRef) : (curRef + dRef)) * 100) / 100);
    }

    if (refMovimientoId && Array.isArray(t.historial)) {
        t.historial = t.historial.filter(function(h) { return h.refMovimientoId !== refMovimientoId; });
    }
    t.fechaActualizacion = Date.now();
}

function confirmarMovimientoTarjeta() {
    var inId = document.getElementById('modal-mov-tarjeta-id');
    var inModo = document.getElementById('modal-mov-tarjeta-modo');
    var selMon = document.getElementById('modal-mov-tarjeta-moneda');
    var inMonto = document.getElementById('modal-mov-tarjeta-monto');
    var inNota = document.getElementById('modal-mov-tarjeta-nota');

    var id = inId ? inId.value : '';
    var modo = inModo ? inModo.value : 'ingreso';
    var mon = selMon ? selMon.value : 'VES';
    var monto = parseFloat(inMonto ? inMonto.value : '0');
    var nota = inNota ? inNota.value.trim() : '';

    if (isNaN(monto) || (modo !== 'ajuste' && monto <= 0) || monto < 0) {
        alert('Ingresa un monto válido.');
        return;
    }

    var res = aplicarMovimientoEnTarjeta(id, modo, monto, mon, nota);
    if (!res) {
        alert('No se pudo aplicar el movimiento (verifica la tasa o el monto).');
        return;
    }

    MonarcaDB.save(APP_STATE);
    cerrarModalMovimientoTarjeta();
    renderizarTarjetasFinanzas();
}

if (typeof window !== 'undefined') {
    window.MONARCA_BANCOS_TARJETAS = MONARCA_BANCOS_TARJETAS;
    window.abrirModalTarjeta = abrirModalTarjeta;
    window.cerrarModalTarjeta = cerrarModalTarjeta;
    window.alCambiarBancoTarjetaModal = alCambiarBancoTarjetaModal;
    window.alCambiarInputPreviewModalTarjeta = alCambiarInputPreviewModalTarjeta;
    window.confirmarGuardarTarjeta = confirmarGuardarTarjeta;
    window.eliminarTarjetaFinanzas = eliminarTarjetaFinanzas;
    window.abrirModalMovimientoTarjeta = abrirModalMovimientoTarjeta;
    window.cerrarModalMovimientoTarjeta = cerrarModalMovimientoTarjeta;
    window.alCambiarMontoMovimientoTarjeta = alCambiarMontoMovimientoTarjeta;
    window.confirmarMovimientoTarjeta = confirmarMovimientoTarjeta;
    window.renderizarTarjetasFinanzas = renderizarTarjetasFinanzas;
    window.obtenerResumenGlobalTarjetas = obtenerResumenGlobalTarjetas;
    window.addEventListener('DOMContentLoaded', function() {
        iniciarAutoActualizacionTasasBCV();
    });
}

// ============================================================================
// PLANIFICACIÓN DE PAGOS & COMPRAS (COBRADO VS GASTOS PROG., DEUDAS, COMPRAS)
// ============================================================================

function asegurarArrayComprasPlanificacion() {
    if (typeof APP_STATE === 'undefined' || !APP_STATE) return [];
    if (!APP_STATE.finanzas) APP_STATE.finanzas = JSON.parse(JSON.stringify(DEFAULT_STATE.finanzas));
    if (!Array.isArray(APP_STATE.finanzas.planificacionCompras)) APP_STATE.finanzas.planificacionCompras = [];
    return APP_STATE.finanzas.planificacionCompras;
}

function normalizarAbonosGasto(g, mesClaveOpt) {
    if (!g) return { total: 0, abonado: 0, restante: 0 };
    var esRec = esItemRecurrenteMensualReal(g, true);
    var mesClave = (mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt)) ? mesClaveOpt.slice(0, 7) : obtenerMesClaveVistaFinanzas();
    var target = esRec ? obtenerORegistrarPagoMesGastoFinanzas(g, mesClave) : g;
    var total = (esRec && Number(target.montoReal) > 0) ? Number(target.montoReal) : Math.max(0, Number(g.monto) || 0);
    if (!Array.isArray(target.abonos)) target.abonos = [];

    if (target.abonos.length > 0) {
        var sumAb = 0;
        target.abonos.forEach(function(ab) {
            sumAb += (Number(ab.montoUsd) || 0);
        });
        target.montoAbonado = Math.min(total, Math.round(sumAb * 100) / 100);
        if (target.montoAbonado >= total - 0.009 && total > 0) {
            target.pagado = true;
            if (!target.fechaPago) target.fechaPago = new Date().toISOString();
        } else {
            target.pagado = false;
            if (esRec) target.fechaPago = '';
            else delete target.fechaPago;
        }
    } else {
        target.montoAbonado = target.pagado ? total : 0;
    }

    if (esRec) _sincronizarEspejoEstadoHoyItemFinanzas(g, true);

    var restante = Math.max(0, Math.round((total - target.montoAbonado) * 100) / 100);
    return {
        total: Math.round(total * 100) / 100,
        abonado: target.montoAbonado,
        restante: restante
    };
}

function normalizarCompraPlanificada(c) {
    if (!c) return { total: 0, abonado: 0, restante: 0 };
    var total = Math.max(0, Number(c.precioTotal) || 0);
    if (!Array.isArray(c.abonos)) c.abonos = [];

    if (c.abonos.length > 0) {
        var sumAb = 0;
        c.abonos.forEach(function(ab) {
            sumAb += (Number(ab.montoUsd) || 0);
        });
        c.montoAbonado = Math.min(total, Math.round(sumAb * 100) / 100);
        c.comprado = (c.montoAbonado >= total - 0.009 && total > 0);
        if (c.comprado && !c.fechaComprado) {
            c.fechaComprado = new Date().toISOString();
        } else if (!c.comprado) {
            c.fechaComprado = null;
        }
    } else {
        c.montoAbonado = c.comprado ? total : 0;
    }

    var restante = Math.max(0, Math.round((total - c.montoAbonado) * 100) / 100);
    return {
        total: Math.round(total * 100) / 100,
        abonado: c.montoAbonado,
        restante: restante
    };
}

function itemPerteneceAMesActivoPlan(fechaStr, esRecurrente, anioActivo, mesActivo) {
    var mesClave = anioActivo + '-' + String(mesActivo + 1).padStart(2, '0');
    if (fechaStr && typeof fechaStr === 'string' && fechaStr.length >= 7) {
        return fechaStr.slice(0, 7) === mesClave;
    }
    return !!esRecurrente;
}

function obtenerDisponibleParaPlanificacion(fin, cacheOpt) {
    var f = fin || (APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    var cache = cacheOpt || leerCacheTasasBCV();
    var fechaMes = (typeof obtenerFechaMesFinanzas === 'function') ? obtenerFechaMesFinanzas() : new Date();
    var anioActivo = fechaMes.getFullYear();
    var mesActivo = fechaMes.getMonth();
    var mesClave = anioActivo + '-' + String(mesActivo + 1).padStart(2, '0');

    var resTarjetas = obtenerResumenGlobalTarjetas(cache);
    var enTarjetasUsd = Number(resTarjetas.totalUsdHoy) || 0;

    var cobradoMesTotalUsd = 0;
    var cobradoSinTarjetaUsd = 0;
    var pendientePorCobrarMesUsd = 0;

    (f.ingresos || []).forEach(function(item) {
        if (!resolverFechaMovEnMesFinanzas(item, false, anioActivo, mesActivo).aplica) return;
        var m = Number(item.monto) || 0;
        var estCobP = obtenerEstadoCobroIngresoEnMes(item, mesClave);
        if (estCobP.cobrado) {
            var realM = (estCobP.montoCobrado !== undefined && estCobP.montoCobrado !== null && estCobP.montoCobrado !== '')
                ? Number(estCobP.montoCobrado)
                : m;
            cobradoMesTotalUsd += realM;
            var credTarj = 0;
            if (Array.isArray(estCobP.tarjetasMovs) && estCobP.tarjetasMovs.length > 0) {
                estCobP.tarjetasMovs.forEach(function(mv) {
                    credTarj += (Number(mv && (mv.montoUsd || mv.deltaUsdRef)) || 0);
                });
            } else if (estCobP.tarjetaId && estCobP.tarjetaId !== '__EFECTIVO__') {
                credTarj = realM;
            }
            var remSinTarj = Math.max(0, Math.round((realM - credTarj) * 100) / 100);
            cobradoSinTarjetaUsd += remSinTarj;
        } else {
            pendientePorCobrarMesUsd += m;
        }
    });

    var ejecutadoSinTarjetaUsd = 0;
    (f.gastos || []).forEach(function(g) {
        if (!resolverFechaMovEnMesFinanzas(g, true, anioActivo, mesActivo).aplica) return;
        var estPagP = obtenerEstadoPagoGastoEnMes(g, mesClave);
        if (Array.isArray(estPagP.abonos) && estPagP.abonos.length > 0) {
            estPagP.abonos.forEach(function(ab) {
                if ((!ab.tarjetaId || ab.tarjetaId === '__EFECTIVO__') && (!ab.fecha || obtenerMesClaveFechaFinanzas(ab.fecha) === mesClave)) {
                    ejecutadoSinTarjetaUsd += (Number(ab.montoUsd) || 0);
                }
            });
        } else if (estPagP.pagado) {
            var debTarj = 0;
            if (Array.isArray(estPagP.tarjetasMovs) && estPagP.tarjetasMovs.length > 0) {
                estPagP.tarjetasMovs.forEach(function(mv) {
                    debTarj += (Number(mv && (mv.montoUsd || mv.deltaUsdRef)) || 0);
                });
            } else if (estPagP.tarjetaId && estPagP.tarjetaId !== '__EFECTIVO__') {
                debTarj = Number(g.monto) || 0;
            }
            var remGasSinTarj = Math.max(0, Math.round(((Number(g.monto) || 0) - debTarj) * 100) / 100);
            var fP = estPagP.fechaPago || g.fecha || '';
            if (remGasSinTarj > 0 && (!fP || obtenerMesClaveFechaFinanzas(fP) === mesClave)) {
                ejecutadoSinTarjetaUsd += remGasSinTarj;
            }
        }
    });

    (f.deudas || []).forEach(function(d) {
        (d.abonosLibres || []).forEach(function(ab) {
            if (!ab.tarjetaId && (!ab.fecha || String(ab.fecha).slice(0, 7) === mesClave)) {
                ejecutadoSinTarjetaUsd += (Number(ab.montoUsd) || 0);
            }
        });
    });

    (f.planificacionCompras || []).forEach(function(c) {
        (c.abonos || []).forEach(function(ab) {
            if (!ab.tarjetaId && (!ab.fecha || String(ab.fecha).slice(0, 7) === mesClave)) {
                ejecutadoSinTarjetaUsd += (Number(ab.montoUsd) || 0);
            }
        });
    });

    var cajaSinTarjetaUsd = Math.round((cobradoSinTarjetaUsd - ejecutadoSinTarjetaUsd) * 100) / 100;
    var disponibleHoyUsd = Math.max(0, Math.round((enTarjetasUsd + cajaSinTarjetaUsd) * 100) / 100);

    return {
        enTarjetasUsd: Math.round(enTarjetasUsd * 100) / 100,
        cantidadTarjetas: resTarjetas.cantidad || 0,
        cobradoMesTotalUsd: Math.round(cobradoMesTotalUsd * 100) / 100,
        pendientePorCobrarMesUsd: Math.round(pendientePorCobrarMesUsd * 100) / 100,
        cobradoSinTarjetaUsd: Math.round(cobradoSinTarjetaUsd * 100) / 100,
        ejecutadoSinTarjetaUsd: Math.round(ejecutadoSinTarjetaUsd * 100) / 100,
        cajaSinTarjetaUsd: cajaSinTarjetaUsd,
        disponibleHoyUsd: disponibleHoyUsd
    };
}

function obtenerPesoPrioridadPlan(prio) {
    if (prio === 'alta') return 1;
    if (prio === 'baja') return 3;
    return 2;
}

function construirEtiquetaPrioridadPlan(prio) {
    if (prio === 'alta') return { texto: '🔴 Alta', color: '#f87171', bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.3)' };
    if (prio === 'baja') return { texto: '🟢 Baja', color: '#34d399', bg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.28)' };
    return { texto: '🟡 Media', color: '#fbbf24', bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.28)' };
}

function _obtenerTituloDetalleGastoPlan(g) {
    if (!g) return { titulo: 'Gasto programado', sub: 'Gasto Programado' };
    var nombre = String(g.nombre || '').trim();
    var concepto = String(g.concepto || '').trim();
    var desc = String(g.descripcion || '').trim();
    var cat = String(g.categoria || '').trim();
    var titulo = nombre || concepto || desc || cat || 'Gasto programado';
    var partesSub = [];
    if (cat && cat.toLowerCase() !== titulo.toLowerCase()) partesSub.push(cat);
    if (concepto && concepto.toLowerCase() !== titulo.toLowerCase() && concepto.toLowerCase() !== cat.toLowerCase()) {
        partesSub.push(concepto);
    }
    if (!partesSub.length) partesSub.push('Gasto Programado');
    return { titulo: titulo, sub: partesSub.join(' · ') };
}

function _obtenerTituloDetalleIngresoPlan(ing) {
    if (!ing) return { titulo: 'Ingreso por cobrar', sub: 'Cobro' };
    var fuente = String(ing.fuente || '').trim();
    var nombre = String(ing.nombre || '').trim();
    var concepto = String(ing.concepto || '').trim();
    var desc = String(ing.descripcion || '').trim();
    var cat = String(ing.categoria || '').trim();
    var titulo = fuente || nombre || concepto || desc || 'Ingreso por cobrar';
    var partesSub = [];
    if (cat && cat.toLowerCase() !== titulo.toLowerCase()) partesSub.push(cat);
    if (concepto && concepto.toLowerCase() !== titulo.toLowerCase() && concepto.toLowerCase() !== cat.toLowerCase()) {
        partesSub.push(concepto);
    }
    if (!partesSub.length) partesSub.push('Cobro');
    return { titulo: titulo, sub: partesSub.join(' · ') };
}

function irAlOrigenEventoPlanificacion(subtipo, id, deudaId) {
    var st = String(subtipo || '').toLowerCase();
    var targetId = String(id || '').trim();
    var targetDeudaId = String(deudaId || id || '').trim();

    function _resaltarYEnfocar(selector) {
        setTimeout(function() {
            var el = selector ? document.querySelector(selector) : null;
            if (!el) return;
            if (el.tagName && el.tagName.toLowerCase() === 'details') {
                el.open = true;
            }
            try {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } catch (e) {}
            var prevOutline = el.style.outline;
            var prevOffset = el.style.outlineOffset;
            el.style.outline = '1.5px solid #ffffff';
            el.style.outlineOffset = '2px';
            setTimeout(function() {
                el.style.outline = prevOutline || '';
                el.style.outlineOffset = prevOffset || '';
            }, 2200);
        }, 120);
    }

    if (st === 'gasto' || st === 'gasto_proyectado') {
        if (typeof cambiarSeccionFinanzas === 'function') cambiarSeccionFinanzas('movimientos');
        if (typeof cambiarVistaMovimientosMovil === 'function') cambiarVistaMovimientosMovil('salidas');
        if (typeof cambiarFiltroGastosUI === 'function') cambiarFiltroGastosUI('programado');
        if (targetId && targetId.indexOf('proj_') !== 0) {
            _resaltarYEnfocar('details[data-mov-key="gasto:' + targetId.replace(/"/g, '') + '"]');
        }
        return;
    }

    if (st === 'ingreso' || st === 'ingreso_proyectado' || st === 'cobro') {
        if (typeof cambiarSeccionFinanzas === 'function') cambiarSeccionFinanzas('movimientos');
        if (typeof cambiarVistaMovimientosMovil === 'function') cambiarVistaMovimientosMovil('entradas');
        if (st !== 'ingreso_proyectado' && targetId) {
            _resaltarYEnfocar('details[data-mov-key="ingreso:' + targetId.replace(/"/g, '') + '"]');
        }
        return;
    }

    if (st === 'deuda_cuota' || st === 'deuda') {
        if (typeof cambiarSubtabPlanificacionFin === 'function') cambiarSubtabPlanificacionFin('deudas');
        if (targetDeudaId) {
            _resaltarYEnfocar('[data-deuda-id="' + targetDeudaId.replace(/"/g, '') + '"], #deuda-card-' + targetDeudaId.replace(/[^a-zA-Z0-9_-]/g, ''));
        }
        return;
    }

    if (st === 'compra') {
        if (targetId && typeof abrirModalCompraPlanificada === 'function') {
            abrirModalCompraPlanificada(targetId);
        }
    }
}
if (typeof window !== 'undefined') {
    window.irAlOrigenEventoPlanificacion = irAlOrigenEventoPlanificacion;
}

function construirItemsPlanificacion(fin) {
    var f = fin || (APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    var fechaMesPlan = (typeof obtenerFechaMesFinanzas === 'function') ? obtenerFechaMesFinanzas() : new Date();
    var anioPlan = fechaMesPlan.getFullYear();
    var mesIdxPlan = fechaMesPlan.getMonth();
    var mesClavePlan = anioPlan + '-' + String(mesIdxPlan + 1).padStart(2, '0');
    var items = [];

    // 1. Gastos Programados y Ocasionales Pendientes
    (f.gastos || []).forEach(function(g, idx) {
        if (!g) return;
        var esOcasPlan = (g.tipo === 'ocasional');
        if (esOcasPlan) {
            if (g.pagado) return;
        } else {
            if (!resolverFechaMovEnMesFinanzas(g, true, anioPlan, mesIdxPlan).aplica) return;
        }
        var est = normalizarAbonosGasto(g, mesClavePlan);
        var estPagPlan = esOcasPlan
            ? { pagado: !!g.pagado, abonos: Array.isArray(g.abonos) ? g.abonos : [] }
            : obtenerEstadoPagoGastoEnMes(g, mesClavePlan);
        var prio = g.planPrioridad || 'alta';
        var orden = (g.planOrden != null) ? Number(g.planOrden) : (100 + idx);
        var detGasto = _obtenerTituloDetalleGastoPlan(g);
        var fechaSub = g.fecha
            ? ('Fecha: ' + formatearFechaCorta(g.fecha))
            : (esOcasPlan ? 'Pago único' : ('Día ' + (g.dia || 15) + ' de cada mes'));
        items.push({
            uid: 'gasto:' + g.id,
            tipo: 'gasto',
            id: g.id,
            titulo: detGasto.titulo,
            categoria: g.categoria || (esOcasPlan ? 'Gasto Ocasional' : 'Gasto Programado'),
            icono: esOcasPlan ? '⚡' : '📅',
            subDetalle: (esOcasPlan ? 'Ocasional · ' : '') + (detGasto.sub ? (detGasto.sub + ' · ') : '') + fechaSub,
            nota: '',
            prioridad: prio,
            orden: orden,
            totalUsd: est.total,
            abonadoUsd: est.abonado,
            restanteUsd: est.restante,
            completo: !!estPagPlan.pagado,
            abonos: Array.isArray(estPagPlan.abonos) ? estPagPlan.abonos : []
        });
    });

    // 2. Deudas
    (f.deudas || []).forEach(function(d, idx) {
        normalizarDeuda(d);
        var esFlex = !!(d.esFlexible || d.tipoFrecuencia === 'libre');
        var precioTot = Number(d.precioTotal) || 0;
        var rest = Number(d.montoRestante) || 0;
        var abonado = Math.max(0, Math.round((precioTot - rest) * 100) / 100);
        var prio = d.planPrioridad || (esFlex ? 'media' : 'alta');
        var orden = (d.planOrden != null) ? Number(d.planOrden) : (200 + idx);
        var proxCuota = esFlex ? null : (d.cuotas || []).find(function(c) { return !c.pagada; });
        var subD = '';
        if (esFlex) {
            var numAbF = Array.isArray(d.abonosLibres) ? d.abonosLibres.length : 0;
            subD = d.pagada
                ? ('Deuda flexible 100% liquidada (' + numAbF + ' abono' + (numAbF === 1 ? '' : 's') + ')')
                : ('🌊 Deuda flexible a tu ritmo · ' + numAbF + ' abono' + (numAbF === 1 ? '' : 's') + ' registrado' + (numAbF === 1 ? '' : 's'));
        } else {
            subD = d.pagada
                ? ('Crédito 100% liquidado (' + d.cuotasTotal + '/' + d.cuotasTotal + ' cuotas)')
                : ('Cuotas: ' + d.cuotasPagadas + '/' + d.cuotasTotal + (proxCuota ? (' · Próx #' + proxCuota.num + ': $' + Number(proxCuota.monto).toFixed(2) + (proxCuota.fecha ? (' (' + formatearFechaCorta(proxCuota.fecha) + ')') : '')) : ''));
        }

        items.push({
            uid: 'deuda:' + d.id,
            tipo: 'deuda',
            id: d.id,
            titulo: d.nombre || 'Deuda',
            categoria: d.categoria || 'Deuda',
            icono: d.iconoCategoria || '🛡️',
            subDetalle: subD,
            nota: '',
            prioridad: prio,
            orden: orden,
            totalUsd: Math.round(precioTot * 100) / 100,
            abonadoUsd: abonado,
            restanteUsd: Math.round(rest * 100) / 100,
            completo: !!d.pagada,
            abonos: Array.isArray(d.abonosLibres) ? d.abonosLibres : [],
            proxCuotaMonto: proxCuota ? Math.max(0, Math.round((Number(proxCuota.monto) - (Number(proxCuota.montoAbonado) || 0)) * 100) / 100) : 0
        });
    });

    // 3. Compras / Ítems Planeados
    (f.planificacionCompras || []).forEach(function(c, idx) {
        var est = normalizarCompraPlanificada(c);
        var prio = c.prioridad || 'media';
        var orden = (c.orden != null) ? Number(c.orden) : (300 + idx);
        var subC = c.fechaLimite ? ('Meta: ' + formatearFechaCorta(c.fechaLimite)) : 'Compra / meta en planificación';
        items.push({
            uid: 'compra:' + c.id,
            tipo: 'compra',
            id: c.id,
            titulo: c.titulo || 'Compra Planeada',
            categoria: c.categoria || 'Compras',
            icono: c.icono || '🛒',
            subDetalle: subC,
            nota: c.nota || '',
            prioridad: prio,
            orden: orden,
            totalUsd: est.total,
            abonadoUsd: est.abonado,
            restanteUsd: est.restante,
            completo: !!c.comprado,
            abonos: Array.isArray(c.abonos) ? c.abonos : []
        });
    });

    // Ordenar pendientes primero por prioridad y luego orden explícito
    items.sort(function(a, b) {
        if (a.completo !== b.completo) return a.completo ? 1 : -1;
        var pa = obtenerPesoPrioridadPlan(a.prioridad);
        var pb = obtenerPesoPrioridadPlan(b.prioridad);
        if (pa !== pb) return pa - pb;
        return (a.orden || 0) - (b.orden || 0);
    });

    return items;
}

function actualizarBadgePlanificacionFinanzas(fin) {
    var badge = document.getElementById('badge-finanzas-planificacion-pend');
    if (!badge) return;
    var items = construirItemsPlanificacion(fin);
    var pend = items.filter(function(it) { return !it.completo; }).length;
    if (pend > 0) {
        badge.textContent = String(pend);
        badge.style.display = 'inline-flex';
    } else {
        badge.style.display = 'none';
    }
}

function cambiarFiltroPlanificacionUI(filtro) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    window.ESTADO_FINANZAS.filtroPlanificacion = filtro || 'todos';
    renderizarPlanificacionFinanzas();
}

function moverPrioridadItemPlanificacion(tipo, id, delta) {
    var fin = APP_STATE && APP_STATE.finanzas;
    if (!fin) return;
    var pendientes = construirItemsPlanificacion(fin).filter(function(x) { return !x.completo; });
    var idx = pendientes.findIndex(function(x) { return x.tipo === tipo && x.id === id; });
    if (idx === -1) return;
    var targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= pendientes.length) return;

    var actual = pendientes[idx];
    var vecino = pendientes[targetIdx];

    // Alinear prioridad con el vecino y asignar orden secuencial claro a todos los pendientes
    var nuevoPrio = vecino.prioridad;
    var temp = pendientes[idx];
    pendientes[idx] = pendientes[targetIdx];
    pendientes[targetIdx] = temp;

    pendientes.forEach(function(item, i) {
        var nuevoOrden = (i + 1) * 10;
        if (item.tipo === 'gasto') {
            var g = (fin.gastos || []).find(function(x) { return x.id === item.id; });
            if (g) {
                g.planOrden = nuevoOrden;
                if (item.id === id && delta !== 0) g.planPrioridad = nuevoPrio;
                g.fechaActualizacion = Date.now();
            }
        } else if (item.tipo === 'deuda') {
            var d = (fin.deudas || []).find(function(x) { return x.id === item.id; });
            if (d) {
                d.planOrden = nuevoOrden;
                if (item.id === id && delta !== 0) d.planPrioridad = nuevoPrio;
                d.fechaActualizacion = Date.now();
            }
        } else if (item.tipo === 'compra') {
            var c = (fin.planificacionCompras || []).find(function(x) { return x.id === item.id; });
            if (c) {
                c.orden = nuevoOrden;
                if (item.id === id && delta !== 0) c.prioridad = nuevoPrio;
                c.fechaActualizacion = Date.now();
            }
        }
    });

    MonarcaDB.save(APP_STATE);
    renderizarPlanificacionFinanzas();
}

function cambiarRangoGuiaPlanificacionUI(rango) {
    if (!window.ESTADO_FINANZAS) window.ESTADO_FINANZAS = {};
    if (rango !== 'semana' && rango !== 'quincena' && rango !== 'mes' && rango !== 'corrido') rango = 'corrido';
    window.ESTADO_FINANZAS.rangoPlanificacion = rango;
    renderizarPlanificacionFinanzas();
}
if (typeof window !== 'undefined') {
    window.cambiarRangoGuiaPlanificacionUI = cambiarRangoGuiaPlanificacionUI;
}

function _obtenerVentanaRangoPlanificacion(rango, finOpt) {
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    var toIso = function(d) {
        return (typeof obtenerClaveFechaLocal === 'function')
            ? obtenerClaveFechaLocal(d)
            : d.toISOString().slice(0, 10);
    };
    var hoyISO = toIso(hoy);
    var y = hoy.getFullYear();
    var m = hoy.getMonth(); // 0..11
    var dia = hoy.getDate();
    var meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    if (rango === 'semana') {
        var dow = (hoy.getDay() + 6) % 7; // 0=Lun .. 6=Dom
        var iniSem = new Date(y, m, dia - dow);
        var finSem = new Date(y, m, dia - dow + 6);
        return {
            rango: 'semana',
            esCorrido: false,
            hoyISO: hoyISO,
            inicioISO: toIso(iniSem),
            finISO: toIso(finSem),
            etiqueta: 'Semana (' + iniSem.getDate() + ' ' + meses[iniSem.getMonth()] + ' – ' + finSem.getDate() + ' ' + meses[finSem.getMonth()] + ')'
        };
    }

    if (rango === 'mes') {
        var iniMes = new Date(y, m, 1);
        var finMes = new Date(y, m + 1, 0);
        return {
            rango: 'mes',
            esCorrido: false,
            hoyISO: hoyISO,
            inicioISO: toIso(iniMes),
            finISO: toIso(finMes),
            etiqueta: 'Mes completo (' + meses[m] + ' ' + y + ')'
        };
    }

    if (rango === 'quincena') {
        var ultDiaMes = new Date(y, m + 1, 0).getDate();
        var esQ1 = dia <= 15;
        var iniQ = new Date(y, m, esQ1 ? 1 : 16);
        var finQ = new Date(y, m, esQ1 ? 15 : ultDiaMes);
        return {
            rango: 'quincena',
            esCorrido: false,
            hoyISO: hoyISO,
            inicioISO: toIso(iniQ),
            finISO: toIso(finQ),
            etiqueta: 'Quincena (' + (esQ1 ? '1–15 ' : ('16–' + ultDiaMes + ' ')) + meses[m] + ')'
        };
    }

    // Default: 'corrido' — continúa sin cortarse el 31, proyectando de mes en mes (mín. 6 meses, hasta 12 meses si hay cuotas)
    var mesesHorizon = 6;
    if (finOpt) {
        var maxIsoEncontrado = '';
        (finOpt.deudas || []).forEach(function(d) {
            if (!d || d.pagada || d.esFlexible || d.tipoFrecuencia === 'libre') return;
            (d.cuotas || []).forEach(function(c) {
                if (c && !c.pagada && c.fecha && typeof c.fecha === 'string') {
                    var f = c.fecha.trim().slice(0, 10);
                    if (f > maxIsoEncontrado) maxIsoEncontrado = f;
                }
            });
        });
        (finOpt.planificacionCompras || []).forEach(function(cp) {
            if (cp && !cp.completado && cp.fechaObjetivo && typeof cp.fechaObjetivo === 'string') {
                var f2 = cp.fechaObjetivo.trim().slice(0, 10);
                if (f2 > maxIsoEncontrado) maxIsoEncontrado = f2;
            }
        });
        if (maxIsoEncontrado && maxIsoEncontrado > hoyISO) {
            var pMax = maxIsoEncontrado.split('-');
            var yMax = parseInt(pMax[0], 10) || y;
            var mMax = (parseInt(pMax[1], 10) || (m + 1)) - 1;
            var diffMeses = (yMax - y) * 12 + (mMax - m) + 1;
            if (diffMeses > mesesHorizon) mesesHorizon = Math.min(12, diffMeses);
        }
    }

    var mesesProyeccion = [];
    for (var k = 0; k < mesesHorizon; k++) {
        var dtM = new Date(y, m + k, 1);
        mesesProyeccion.push({
            anio: dtM.getFullYear(),
            mes: dtM.getMonth() + 1,
            clave: dtM.getFullYear() + '-' + String(dtM.getMonth() + 1).padStart(2, '0')
        });
    }
    var iniCorrido = new Date(y, m, 1);
    var finCorrido = new Date(y, m + mesesHorizon, 0);
    return {
        rango: 'corrido',
        esCorrido: true,
        hoyISO: hoyISO,
        inicioISO: toIso(iniCorrido),
        finISO: toIso(finCorrido),
        mesesProyeccion: mesesProyeccion,
        etiqueta: 'Corrido (' + meses[m] + ' ' + y + ' → ' + meses[finCorrido.getMonth()] + ' ' + finCorrido.getFullYear() + ')'
    };
}

function _recolectarEventosGuiaPlanificacion(fin, ventana) {
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    var mesRef = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.mesSeleccionado) || ventana.hoyISO.slice(0, 7);
    var partesMes = mesRef.split('-');
    var anioRef = parseInt(partesMes[0], 10) || hoy.getFullYear();
    var numMesRef = parseInt(partesMes[1], 10) || (hoy.getMonth() + 1);

    function _normFecha(fRaw, diaOpt) {
        if (fRaw && typeof fRaw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(fRaw.trim())) {
            return fRaw.trim().slice(0, 10);
        }
        var dNum = parseInt(diaOpt, 10);
        if (!isNaN(dNum) && dNum >= 1 && dNum <= 31) {
            var ultD = new Date(anioRef, numMesRef, 0).getDate();
            var dClamped = Math.min(dNum, ultD);
            return anioRef + '-' + String(numMesRef).padStart(2, '0') + '-' + String(dClamped).padStart(2, '0');
        }
        return '';
    }

    // Incluye retrasados (<= finISO) y los que caen dentro del rango seleccionado
    function _dentroDeVentana(fIso) {
        if (!fIso) return false;
        return fIso <= ventana.finISO;
    }

    var eventos = [];
    var totalPorCobrar = 0;
    var totalPorPagar = 0;
    var countCobros = 0;
    var countPagos = 0;

    // 1. Cobros pendientes (ingresos no cobrados dentro de la ventana o retrasados)
    var mesHoyGuia = ventana.hoyISO.slice(0, 7);
    (fin.ingresos || []).forEach(function(ing) {
        if (!ing) return;
        var esFijoGuia = ing.tipo === 'fija' || Boolean(ing.recurrente);
        var yaCobradoGuia = esFijoGuia && typeof obtenerEstadoCobroIngresoEnMes === 'function'
            ? Boolean(obtenerEstadoCobroIngresoEnMes(ing, mesHoyGuia).cobrado)
            : Boolean(ing.cobrado);
        if (yaCobradoGuia) return;
        var m = Number(ing.monto) || 0;
        if (m <= 0) return;
        var fIso = _normFecha(ing.fecha, ing.dia);
        if (!_dentroDeVentana(fIso)) return;
        var mR = Math.round(m * 100) / 100;
        totalPorCobrar += mR;
        countCobros++;
        eventos.push({
            tipoEvento: 'cobro',
            subtipo: 'ingreso',
            fecha: fIso,
            sinFecha: false,
            monto: mR,
            titulo: _obtenerTituloDetalleIngresoPlan(ing).titulo,
            sub: _obtenerTituloDetalleIngresoPlan(ing).sub,
            id: ing.id
        });
    });

    // 2. Gastos pendientes (Programados fijos + Ocasionales/Únicos con fecha o pendientes)
    var mesHoyGasto = ventana.hoyISO.slice(0, 7);
    (fin.gastos || []).forEach(function(g) {
        if (!g) return;
        var esOcasG = (g.tipo === 'ocasional');
        var diaNumG = parseInt(g.dia, 10);
        var esFijoMensualG = !esOcasG && (g.recurrente !== false) && !g.soloUnaVez && !g.esUnico && (Boolean(g.recurrente) || (diaNumG >= 1 && diaNumG <= 31));
        var estPagG = (esFijoMensualG && typeof obtenerEstadoPagoGastoEnMes === 'function')
            ? obtenerEstadoPagoGastoEnMes(g, mesHoyGasto)
            : { pagado: Boolean(g.pagado), montoAbonado: Number(g.montoAbonado) || 0 };
        if (estPagG && estPagG.pagado) return;
        var totG = Number(g.monto) || 0;
        var abG = Number(estPagG && estPagG.montoAbonado != null ? estPagG.montoAbonado : g.montoAbonado) || 0;
        var restG = Math.max(0, Math.round((totG - abG) * 100) / 100);
        if (restG <= 0.005) return;
        var fIso = _normFecha(g.fecha, g.dia) || (esOcasG ? ventana.hoyISO : '');
        if (!_dentroDeVentana(fIso)) return;
        totalPorPagar += restG;
        countPagos++;
        var detG = _obtenerTituloDetalleGastoPlan(g);
        eventos.push({
            tipoEvento: 'pago',
            subtipo: 'gasto',
            fecha: fIso,
            sinFecha: false,
            monto: restG,
            titulo: detG.titulo,
            sub: esOcasG ? ('Ocasional · ' + (detG.sub || g.categoria || 'Pago único')) : detG.sub,
            id: g.id
        });
    });

    // 3. Cuotas de deudas fijas pendientes dentro de la ventana (excluye flexibles a tu ritmo)
    (fin.deudas || []).forEach(function(d) {
        if (!d || d.pagada || d.esFlexible || d.tipoFrecuencia === 'libre') return;
        if (typeof normalizarDeuda === 'function') normalizarDeuda(d);
        (d.cuotas || []).forEach(function(c) {
            if (!c || c.pagada) return;
            var fIso = _normFecha(c.fecha);
            if (!_dentroDeVentana(fIso)) return;
            var baseC = Number(c.monto) || Number(d.montoCuota) || 0;
            var restC = Math.max(0, Math.round((baseC - (Number(c.montoAbonado) || 0)) * 100) / 100);
            if (restC <= 0.005) return;
            totalPorPagar += restC;
            countPagos++;
            eventos.push({
                tipoEvento: 'pago',
                subtipo: 'deuda_cuota',
                fecha: fIso,
                sinFecha: false,
                monto: restC,
                titulo: d.nombre || 'Cuota de deuda',
                sub: 'Cuota ' + c.num + ' de ' + (d.cuotasTotal || '?'),
                deudaId: d.id,
                cuotaNum: c.num
            });
        });
    });

    // 4. Compras planeadas pendientes con fecha dentro de la ventana
    (fin.planificacionCompras || []).forEach(function(c) {
        if (!c || c.completado) return;
        var totC = Number(c.montoObjetivo) || 0;
        var abC = Number(c.montoAbonado) || 0;
        var restC = Math.max(0, Math.round((totC - abC) * 100) / 100);
        if (restC <= 0.005) return;
        var fIso = _normFecha(c.fechaObjetivo);
        if (!fIso || !_dentroDeVentana(fIso)) return;
        totalPorPagar += restC;
        countPagos++;
        eventos.push({
            tipoEvento: 'pago',
            subtipo: 'compra',
            fecha: fIso,
            sinFecha: false,
            monto: restC,
            titulo: c.nombre || 'Compra planeada',
            sub: 'Compra Planeada',
            id: c.id
        });
    });

    // 5. En modo Corrido, proyectar ingresos fijos y gastos programados recurrentes en los meses siguientes
    if (ventana.esCorrido && Array.isArray(ventana.mesesProyeccion) && ventana.mesesProyeccion.length > 1) {
        var mesActualClave = ventana.hoyISO.slice(0, 7);
        var clavesIngReales = {};
        (fin.ingresos || []).forEach(function(ing) {
            if (!ing) return;
            var fReal = _normFecha(ing.fecha, ing.dia);
            if (!fReal) return;
            var nomNorm = String(ing.fuente || ing.concepto || '').trim().toLowerCase();
            clavesIngReales[fReal.slice(0, 7) + '::' + nomNorm] = true;
        });

        // Tomar plantilla única de ingresos fijos (por fuente + día) para proyectar a meses futuros
        var plantillasIngFijo = {};
        (fin.ingresos || []).forEach(function(ing) {
            if (!ing) return;
            var esFijo = ing.tipo === 'fija' || Boolean(ing.recurrente);
            if (!esFijo) return;
            var mIng = Number(ing.monto) || 0;
            if (mIng <= 0) return;
            var fBase = _normFecha(ing.fecha, ing.dia);
            var diaRegla = parseInt(ing.dia, 10) || (fBase ? parseInt(fBase.slice(8, 10), 10) : 0);
            if (!diaRegla || diaRegla < 1 || diaRegla > 31) return;
            var nomNorm = String(ing.fuente || ing.concepto || 'Ingreso fijo').trim().toLowerCase();
            var pk = nomNorm + '::' + diaRegla;
            if (!plantillasIngFijo[pk] || (fBase && fBase > (plantillasIngFijo[pk].fBase || ''))) {
                plantillasIngFijo[pk] = {
                    titulo: ing.fuente || ing.concepto || 'Ingreso fijo',
                    nomNorm: nomNorm,
                    monto: Math.round(mIng * 100) / 100,
                    diaRegla: diaRegla,
                    fBase: fBase
                };
            }
        });

        Object.keys(plantillasIngFijo).forEach(function(pk) {
            var pl = plantillasIngFijo[pk];
            ventana.mesesProyeccion.forEach(function(mp) {
                if (mp.clave <= mesActualClave) return;
                if (clavesIngReales[mp.clave + '::' + pl.nomNorm]) return;
                var ultD = new Date(mp.anio, mp.mes, 0).getDate();
                var dClamped = Math.min(pl.diaRegla, ultD);
                var fProj = mp.clave + '-' + String(dClamped).padStart(2, '0');
                if (!_dentroDeVentana(fProj)) return;
                totalPorCobrar += pl.monto;
                countCobros++;
                eventos.push({
                    tipoEvento: 'cobro',
                    subtipo: 'ingreso_proyectado',
                    esProyectado: true,
                    fecha: fProj,
                    sinFecha: false,
                    monto: pl.monto,
                    titulo: pl.titulo,
                    sub: 'Cobro fijo proyectado',
                    id: 'proj_ing_' + mp.clave + '_' + pk
                });
            });
        });

        // Proyectar gastos programados / fijos en meses futuros (todos los Programado/Fijo con día 1-31)
        var clavesGastoReales = {};
        (fin.gastos || []).forEach(function(g) {
            if (!g || g.tipo !== 'programado') return;
            var fRealG = _normFecha(g.fecha, g.dia);
            if (!fRealG) return;
            var diaRealG = parseInt(g.dia, 10) || parseInt(fRealG.slice(8, 10), 10) || 0;
            var nomG = _obtenerTituloDetalleGastoPlan(g).titulo.toLowerCase();
            clavesGastoReales[fRealG.slice(0, 7) + '::' + nomG + '::' + diaRealG] = true;
        });

        var plantillasGastoRec = {};
        (fin.gastos || []).forEach(function(g) {
            if (!g || g.tipo !== 'programado') return;
            if (g.recurrente === false || g.soloUnaVez || g.esUnico) return;
            var mG = Number(g.monto) || 0;
            if (mG <= 0) return;
            var fBaseG = _normFecha(g.fecha, g.dia);
            var diaG = parseInt(g.dia, 10) || (fBaseG ? parseInt(fBaseG.slice(8, 10), 10) : 0);
            if (!diaG || diaG < 1 || diaG > 31) return;
            var detG = _obtenerTituloDetalleGastoPlan(g);
            var nomG = detG.titulo.toLowerCase();
            var pkG = nomG + '::' + diaG + '::' + (g.id || '');
            if (!plantillasGastoRec[pkG]) {
                plantillasGastoRec[pkG] = {
                    sourceId: g.id || '',
                    titulo: detG.titulo,
                    sub: detG.sub,
                    nomNorm: nomG,
                    monto: Math.round(mG * 100) / 100,
                    diaRegla: diaG
                };
            }
        });

        Object.keys(plantillasGastoRec).forEach(function(pkG) {
            var plG = plantillasGastoRec[pkG];
            ventana.mesesProyeccion.forEach(function(mp) {
                if (mp.clave <= mesActualClave) return;
                if (clavesGastoReales[mp.clave + '::' + plG.nomNorm + '::' + plG.diaRegla]) return;
                var ultD = new Date(mp.anio, mp.mes, 0).getDate();
                var dClamped = Math.min(plG.diaRegla, ultD);
                var fProjG = mp.clave + '-' + String(dClamped).padStart(2, '0');
                if (!_dentroDeVentana(fProjG)) return;
                totalPorPagar += plG.monto;
                countPagos++;
                eventos.push({
                    tipoEvento: 'pago',
                    subtipo: 'gasto_proyectado',
                    esProyectado: true,
                    fecha: fProjG,
                    sinFecha: false,
                    monto: plG.monto,
                    titulo: plG.titulo,
                    sub: (plG.sub && plG.sub !== 'Gasto Programado') ? (plG.sub + ' · Proyectado') : 'Gasto fijo proyectado',
                    id: plG.sourceId || ('proj_gas_' + mp.clave + '_' + pkG)
                });
            });
        });
    }

    eventos.sort(function(a, b) {
        if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
        if (a.tipoEvento !== b.tipoEvento) return a.tipoEvento === 'cobro' ? -1 : 1;
        return b.monto - a.monto;
    });

    return {
        eventos: eventos,
        totalPorCobrar: Math.round(totalPorCobrar * 100) / 100,
        totalPorPagar: Math.round(totalPorPagar * 100) / 100,
        countCobros: countCobros,
        countPagos: countPagos
    };
}

function _construirGuiaDiariaCobrosYPagosHTML(fin, disp, tasaBcv, ventana, packEventos) {
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    var hoyISO = ventana.hoyISO;
    var manana = new Date(hoy.getTime() + 86400000);
    var mananaISO = (typeof obtenerClaveFechaLocal === 'function')
        ? obtenerClaveFechaLocal(manana)
        : manana.toISOString().slice(0, 10);

    var eventos = packEventos.eventos || [];

    if (eventos.length === 0) {
        return `
        <div class="finanzas-empty-hint" style="margin-top: 8px;">
            <div style="font-size: 28px; margin-bottom: 8px;">📅</div>
            <div style="font-weight: 700; color: #f8fafc; font-size: 14px;">Sin cobros ni pagos pendientes en ${escaparHTML(ventana.etiqueta)}</div>
            <div style="font-size: 12px; color: #94a3b8; margin-top: 6px; line-height: 1.45;">
                Prueba cambiando el rango superior a <strong>Esta Quincena</strong> o <strong>Mes Entero</strong>, o agrega un nuevo cobro o pago.
            </div>
        </div>`;
    }

    // Agrupar por día y calcular saldo proyectado acumulado paso a paso
    var grupos = [];
    var mapaGrupos = {};
    var saldoCorrido = Number(disp && disp.disponibleHoyUsd) || 0;

    eventos.forEach(function(ev) {
        if (ev.tipoEvento === 'cobro') {
            saldoCorrido = Math.round((saldoCorrido + ev.monto) * 100) / 100;
        } else {
            saldoCorrido = Math.round((saldoCorrido - ev.monto) * 100) / 100;
        }
        ev.saldoDespues = saldoCorrido;

        var gKey = ev.sinFecha ? 'SIN_FECHA' : ev.fecha;
        if (!mapaGrupos[gKey]) {
            var lblDia = 'Sin fecha fija';
            var esAtrasado = false;
            var esHoy = false;
            if (!ev.sinFecha) {
                var p = ev.fecha.split('-');
                var meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
                var diasSem = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
                var dt = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
                var fechaCorta = diasSem[dt.getDay()] + ' ' + parseInt(p[2], 10) + ' ' + meses[parseInt(p[1], 10) - 1];
                if (ev.fecha < hoyISO) {
                    lblDia = 'Retrasado · ' + fechaCorta;
                    esAtrasado = true;
                } else if (ev.fecha === hoyISO) {
                    lblDia = 'Hoy · ' + fechaCorta;
                    esHoy = true;
                } else if (ev.fecha === mananaISO) {
                    lblDia = 'Mañana · ' + fechaCorta;
                } else {
                    lblDia = fechaCorta;
                }
            } else {
                lblDia = 'Sin fecha fija (Cuando sobre saldo)';
            }
            mapaGrupos[gKey] = {
                key: gKey,
                label: lblDia,
                esAtrasado: esAtrasado,
                esHoy: esHoy,
                cobrosDia: 0,
                pagosDia: 0,
                saldoFinDia: saldoCorrido,
                items: []
            };
            grupos.push(mapaGrupos[gKey]);
        }
        if (ev.tipoEvento === 'cobro') mapaGrupos[gKey].cobrosDia += ev.monto;
        else mapaGrupos[gKey].pagosDia += ev.monto;
        mapaGrupos[gKey].saldoFinDia = saldoCorrido;
        mapaGrupos[gKey].items.push(ev);
    });

    var prevMesClave = '';
    var saldoMesAnterior = Number(disp && disp.disponibleHoyUsd) || 0;

    return '<div style="display:flex; flex-direction:column; gap:12px; margin-top:6px;">' + grupos.map(function(g) {
        var cardCls = 'onyx-plan-day-card' + (g.esAtrasado ? ' is-late' : (g.esHoy ? ' is-today' : ''));
        var hdrColor = g.esAtrasado ? '#fca5a5' : (g.esHoy ? '#ffffff' : '#e4e4e7');

        var resumenDiaParts = [];
        if (g.cobrosDia > 0) resumenDiaParts.push('<span style="color:#34d399;">+$' + g.cobrosDia.toFixed(2) + '</span>');
        if (g.pagosDia > 0) resumenDiaParts.push('<span style="color:#f87171;">-$' + g.pagosDia.toFixed(2) + '</span>');

        var rowsHtml = g.items.map(function(ev) {
            var esCobro = ev.tipoEvento === 'cobro';
            var montoColor = esCobro ? '#34d399' : '#f4f4f5';
            var sign = esCobro ? '+$' : '-$';
            var saldoTxt = ev.saldoDespues >= 0
                ? ('Queda: <strong style="color:#e4e4e7;">$' + ev.saldoDespues.toFixed(2) + '</strong>')
                : ('Falta: <strong style="color:#f87171;">-$' + Math.abs(ev.saldoDespues).toFixed(2) + '</strong>');

            var btnAccion = '';
            if (ev.esProyectado) {
                btnAccion = '<span class="onyx-plan-proj-pill">Proyectado</span>';
            } else if (esCobro) {
                btnAccion = '<button type="button" class="onyx-plan-act-btn is-cobro" onclick="event.stopPropagation(); cobrarIngresoUI(\'' + escaparHTML(ev.id) + '\')">Cobrar</button>';
            } else if (ev.subtipo === 'deuda_cuota') {
                btnAccion = '<button type="button" class="onyx-plan-act-btn" onclick="event.stopPropagation(); pagarCuotaDeudaUI(\'' + escaparHTML(ev.deudaId) + '\', ' + ev.cuotaNum + ')">Pagar</button>';
            } else if (ev.subtipo === 'gasto') {
                btnAccion = '<button type="button" class="onyx-plan-act-btn" onclick="event.stopPropagation(); abrirModalAbonoPlanificacion(\'gasto\',\'' + escaparHTML(ev.id) + '\',\'completo\')">Pagar</button>';
            } else if (ev.subtipo === 'compra') {
                btnAccion = '<button type="button" class="onyx-plan-act-btn" onclick="event.stopPropagation(); abrirModalAbonoPlanificacion(\'compra\',\'' + escaparHTML(ev.id) + '\',\'abono\')">Abonar</button>';
            }

            var subtipoNav = String(ev.subtipo || (esCobro ? 'ingreso' : 'gasto'));
            var idNav = escaparHTML(String(ev.id || ''));
            var deudaIdNav = escaparHTML(String(ev.deudaId || ''));

            return `
            <div class="onyx-plan-ev-row ${esCobro ? 'is-cobro' : 'is-pago'}" style="cursor:pointer;" onclick="irAlOrigenEventoPlanificacion('${subtipoNav}','${idNav}','${deudaIdNav}')" title="Tocar para ver el detalle en su apartado">
                <div style="min-width:0; flex:1;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span class="onyx-plan-ev-tag ${esCobro ? 'is-cobro' : 'is-pago'}">${esCobro ? 'COBRO' : 'PAGO'}</span>
                        <strong style="font-size:12.5px; color:#f4f4f5; word-break:break-word;">${escaparHTML(ev.titulo)}</strong>
                    </div>
                    <div style="font-size:10.5px; color:#71717a; margin-top:2px;">
                        ${escaparHTML(ev.sub)} · ${saldoTxt} <span style="color:#52525b;">›</span>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; flex-shrink:0;">
                    <strong style="font-size:14px; color:${montoColor}; font-variant-numeric:tabular-nums;">${sign}${ev.monto.toFixed(2)}</strong>
                    ${btnAccion}
                </div>
            </div>`;
        }).join('');

        var mesDividerHtml = '';
        var curMesClave = (g.key && /^\d{4}-\d{2}/.test(g.key)) ? g.key.slice(0, 7) : '';
        if (ventana.esCorrido && curMesClave && curMesClave !== prevMesClave && !g.esAtrasado) {
            var pMes = curMesClave.split('-');
            var dtDiv = new Date(parseInt(pMes[0], 10), parseInt(pMes[1], 10) - 1, 1);
            var nomMesDiv = dtDiv.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
            nomMesDiv = nomMesDiv.charAt(0).toUpperCase() + nomMesDiv.slice(1);
            var saldoArrastreHtml = prevMesClave
                ? '<span class="onyx-plan-month-carry">Arrastra: <strong style="color:' + (saldoMesAnterior >= 0 ? '#34d399' : '#f87171') + ';">' + (saldoMesAnterior >= 0 ? '$' : '-$') + Math.abs(saldoMesAnterior).toFixed(2) + '</strong></span>'
                : '';
            mesDividerHtml = '<div class="onyx-plan-month-divider"><span>' + escaparHTML(nomMesDiv) + '</span>' + saldoArrastreHtml + '</div>';
            prevMesClave = curMesClave;
        }
        saldoMesAnterior = g.saldoFinDia;

        return mesDividerHtml + `
        <div class="${cardCls}">
            <div class="onyx-plan-day-head">
                <strong style="font-size:11px; color:${hdrColor}; text-transform:uppercase; letter-spacing:0.06em;">${g.label}</strong>
                <div style="display:flex; align-items:center; gap:8px; font-size:11px; font-weight:800; font-variant-numeric:tabular-nums;">
                    ${resumenDiaParts.join(' · ')}
                    <span style="color:#52525b;">|</span>
                    <span style="color:${g.saldoFinDia >= 0 ? '#34d399' : '#f87171'};">Saldo: ${g.saldoFinDia >= 0 ? '$' : '-$'}${Math.abs(g.saldoFinDia).toFixed(2)}</span>
                </div>
            </div>
            <div style="padding:8px; display:flex; flex-direction:column; gap:6px;">
                ${rowsHtml}
            </div>
        </div>`;
    }).join('') + '</div>';
}

function renderizarPlanificacionFinanzas() {
    var cont = document.getElementById('contenedor-planificacion-finanzas-root');
    var fin = (APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    if (typeof asegurarEntradasFijasLaboresEnFinanzas === 'function') {
        asegurarEntradasFijasLaboresEnFinanzas(fin);
    }
    actualizarBadgePlanificacionFinanzas(fin);
    if (!cont) return;

    var cache = leerCacheTasasBCV();
    var tasaBcv = Number(cache && cache.usd) || 0;
    var disp = obtenerDisponibleParaPlanificacion(fin, cache);
    var todosItems = construirItemsPlanificacion(fin);

    var totalPlanUsd = 0;
    var totalAbonadoUsd = 0;
    var totalFaltaUsd = 0;
    var poolSim = disp.disponibleHoyUsd;
    var countCubribles = 0;

    todosItems.forEach(function(it) {
        totalPlanUsd += it.totalUsd;
        totalAbonadoUsd += it.abonadoUsd;
        totalFaltaUsd += it.restanteUsd;

        if (it.completo) {
            it.alcance = { estado: 'completo', montoCubrible: 0, restanteDespues: poolSim };
        } else if (poolSim >= it.restanteUsd - 0.009 && it.restanteUsd > 0) {
            var sobraDespues = Math.max(0, Math.round((poolSim - it.restanteUsd) * 100) / 100);
            it.alcance = { estado: 'completo_disponible', montoCubrible: it.restanteUsd, restanteDespues: sobraDespues };
            poolSim = sobraDespues;
            countCubribles++;
        } else if (poolSim > 0.009) {
            it.alcance = { estado: 'parcial', montoCubrible: Math.round(poolSim * 100) / 100, falta: Math.round((it.restanteUsd - poolSim) * 100) / 100 };
            poolSim = 0;
            countCubribles++;
        } else {
            it.alcance = { estado: 'espera', montoCubrible: 0, falta: it.restanteUsd };
        }
    });

    totalPlanUsd = Math.round(totalPlanUsd * 100) / 100;
    totalAbonadoUsd = Math.round(totalAbonadoUsd * 100) / 100;
    totalFaltaUsd = Math.round(totalFaltaUsd * 100) / 100;
    var pctGlobal = totalPlanUsd > 0 ? Math.min(100, Math.round((totalAbonadoUsd / totalPlanUsd) * 100)) : 0;

    var rangoAct = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.rangoPlanificacion) || 'corrido';
    var ventanaRango = _obtenerVentanaRangoPlanificacion(rangoAct, fin);
    var packGuia = _recolectarEventosGuiaPlanificacion(fin, ventanaRango);

    var balancePeriodo = Math.round((disp.disponibleHoyUsd + packGuia.totalPorCobrar - packGuia.totalPorPagar) * 100) / 100;
    var balColor = balancePeriodo >= 0 ? '#34d399' : '#fca5a5';
    var balLabel = balancePeriodo >= 0 ? 'Sobrante Proyectado' : 'Déficit del Período';
    var balValorTxt = balancePeriodo >= 0 ? ('+$' + balancePeriodo.toFixed(2)) : ('-$' + Math.abs(balancePeriodo).toFixed(2));
    var balSubTxt = balancePeriodo >= 0
        ? 'Disponible + Cobros cubren los pagos'
        : ('Faltan $' + Math.abs(balancePeriodo).toFixed(2) + ' para cubrir pagos');

    var dispSubParts = [];
    if (disp.cantidadTarjetas > 0) dispSubParts.push('Tarjetas: ' + formatearUsdTarjeta(disp.enTarjetasUsd));
    if (Math.abs(disp.cajaSinTarjetaUsd) > 0.005) dispSubParts.push('Caja: ' + (disp.cajaSinTarjetaUsd >= 0 ? '$' : '-$') + Math.abs(disp.cajaSinTarjetaUsd).toFixed(2));
    if (dispSubParts.length === 0) dispSubParts.push('Marca cobros o agrega saldo en Tarjetas');

    var rangoSelectorHtml = `
        <div class="onyx-plan-rango-bar">
            <button type="button" class="onyx-plan-rango-btn ${rangoAct === 'semana' ? 'is-active' : ''}" onclick="cambiarRangoGuiaPlanificacionUI('semana')">Semana</button>
            <button type="button" class="onyx-plan-rango-btn ${rangoAct === 'quincena' ? 'is-active' : ''}" onclick="cambiarRangoGuiaPlanificacionUI('quincena')">Quincena</button>
            <button type="button" class="onyx-plan-rango-btn ${rangoAct === 'mes' ? 'is-active' : ''}" onclick="cambiarRangoGuiaPlanificacionUI('mes')">Mes</button>
            <button type="button" class="onyx-plan-rango-btn ${rangoAct === 'corrido' ? 'is-active' : ''}" onclick="cambiarRangoGuiaPlanificacionUI('corrido')">Corrido</button>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
            <span style="font-size:11px; font-weight:600; color:#a1a1aa;">
                Mostrando: <strong style="color:#f4f4f5;">${escaparHTML(ventanaRango.etiqueta)}</strong> (+ retrasados)
            </span>
            <button type="button" class="onyx-plan-ia-btn" onclick="abrirConsejeroFinancieroIA()">
                <span>✦</span> Asistente Financiero IA
            </button>
        </div>`;

    var kpiHtml = rangoSelectorHtml + `
        <div class="plan-kpi-grid">
            <div class="plan-kpi-box" style="border-top: 2px solid #38bdf8;">
                <div class="plan-kpi-label">Disponible Hoy</div>
                <div class="plan-kpi-value" style="color: #7dd3fc;">$${disp.disponibleHoyUsd.toFixed(2)}</div>
                <div class="plan-kpi-sub">${dispSubParts.join(' · ')}</div>
            </div>
            <div class="plan-kpi-box" style="border-top: 2px solid #10b981;">
                <div class="plan-kpi-label">Por Cobrar</div>
                <div class="plan-kpi-value" style="color: #34d399;">+$${packGuia.totalPorCobrar.toFixed(2)}</div>
                <div class="plan-kpi-sub">${packGuia.countCobros} ${packGuia.countCobros === 1 ? 'cobro pendiente' : 'cobros pendientes'}</div>
            </div>
            <div class="plan-kpi-box" style="border-top: 2px solid #f59e0b;">
                <div class="plan-kpi-label">Por Pagar</div>
                <div class="plan-kpi-value" style="color: #fbbf24;">-$${packGuia.totalPorPagar.toFixed(2)}</div>
                <div class="plan-kpi-sub">${packGuia.countPagos} ${packGuia.countPagos === 1 ? 'pago' : 'pagos'}${tasaBcv > 0 ? (' · ≈ ' + formatearTasaBsDisplay(packGuia.totalPorPagar * tasaBcv, 0)) : ''}</div>
            </div>
            <div class="plan-kpi-box" style="border-top: 2px solid ${balColor};">
                <div class="plan-kpi-label">${balLabel}</div>
                <div class="plan-kpi-value" style="color: ${balColor};">${balValorTxt}</div>
                <div class="plan-kpi-sub">${balSubTxt}</div>
            </div>
        </div>`;

    var filtroAct = (window.ESTADO_FINANZAS && window.ESTADO_FINANZAS.filtroPlanificacion) || 'guia';
    var filtrosDef = [
        { k: 'guia', lbl: 'Guía por Días (' + packGuia.eventos.length + ')' },
        { k: 'todos', lbl: 'Cola Total (' + todosItems.filter(function(x) { return !x.completo; }).length + ')' },
        { k: 'cubribles', lbl: 'Alcanza Hoy (' + countCubribles + ')' },
        { k: 'gasto', lbl: 'Gastos Prog.' },
        { k: 'deuda', lbl: 'Deudas' },
        { k: 'compra', lbl: 'Compras' },
        { k: 'completados', lbl: 'Completados (' + todosItems.filter(function(x) { return x.completo; }).length + ')' }
    ];

    var filtrosHtml = '<div class="plan-filtros-bar">' + filtrosDef.map(function(fDef) {
        return '<button type="button" class="plan-filtro-pill ' + (filtroAct === fDef.k ? 'active' : '') + '" onclick="cambiarFiltroPlanificacionUI(\'' + fDef.k + '\')">' + fDef.lbl + '</button>';
    }).join('') + '</div>';

    if (filtroAct === 'guia') {
        cont.innerHTML = kpiHtml + filtrosHtml + _construirGuiaDiariaCobrosYPagosHTML(fin, disp, tasaBcv, ventanaRango, packGuia);
        return;
    }

    var listaFiltrada = todosItems.filter(function(it) {
        if (filtroAct === 'completados') return it.completo;
        if (filtroAct === 'todos') return !it.completo;
        if (filtroAct === 'cubribles') return !it.completo && (it.alcance.estado === 'completo_disponible' || it.alcance.estado === 'parcial');
        return !it.completo && it.tipo === filtroAct;
    });

    if (listaFiltrada.length === 0) {
        var emptyHtml = `
            <div class="finanzas-empty-hint" style="margin-top: 8px;">
                <div style="font-size: 28px; margin-bottom: 8px;">📋</div>
                <div style="font-weight: 700; color: #f8fafc; font-size: 14px;">${filtroAct === 'completados' ? 'Aún no has completado pagos o compras en tu planificación' : 'Sin ítems pendientes en este filtro'}</div>
                <div style="font-size: 12px; color: #94a3b8; margin-top: 6px; line-height: 1.45;">
                    Agrega una <strong>🛒 Compra / Plan</strong>, un <strong>📅 Gasto Programado</strong> o una <strong>🛡️ Deuda</strong> con los botones superiores para planificar tus pagos con lo que vayas cobrando.
                </div>
            </div>`;
        cont.innerHTML = kpiHtml + filtrosHtml + emptyHtml;
        return;
    }

    var cardsHtml = listaFiltrada.map(function(it) {
        var pct = it.totalUsd > 0 ? Math.min(100, Math.round((it.abonadoUsd / it.totalUsd) * 100)) : (it.completo ? 100 : 0);
        var tipoBadge = it.tipo === 'gasto'
            ? '<span class="plan-tipo-pill tipo-gasto">📅 Gasto Prog.</span>'
            : (it.tipo === 'deuda'
                ? '<span class="plan-tipo-pill tipo-deuda">🛡️ Deuda</span>'
                : '<span class="plan-tipo-pill tipo-compra">🛒 Compra Planeada</span>');
        var prioBadge = construirEtiquetaPrioridadPlan(it.prioridad);
        var prioHtml = `<span style="padding:3px 8px;border-radius:9999px;font-size:10.5px;font-weight:700;background:${prioBadge.bg};color:${prioBadge.color};border:1px solid ${prioBadge.border};">${prioBadge.texto}</span>`;

        var cardCls = 'plan-item-card' + (it.completo ? ' plan-completo' : (it.alcance.estado === 'completo_disponible' ? ' plan-cubrible' : ''));

        var alcanceHtml = '';
        if (it.completo) {
            alcanceHtml = `<div class="plan-alcance-banner alc-completo"><span>✅ ${it.tipo === 'compra' ? '¡Comprado al 100%!' : '¡Pagado / Liquidado al 100%!'}</span><span>$0.00 restante</span></div>`;
        } else if (it.alcance.estado === 'completo_disponible') {
            alcanceHtml = `<div class="plan-alcance-banner alc-completo"><span>🟢 Te alcanza completo hoy ($${it.restanteUsd.toFixed(2)})</span><span>Quedaría $${it.alcance.restanteDespues.toFixed(2)}</span></div>`;
        } else if (it.alcance.estado === 'parcial') {
            alcanceHtml = `<div class="plan-alcance-banner alc-parcial"><span>🟡 Puedes abonar $${it.alcance.montoCubrible.toFixed(2)} ahora</span><span>Faltaría $${it.alcance.falta.toFixed(2)}</span></div>`;
        } else {
            alcanceHtml = `<div class="plan-alcance-banner alc-espera"><span>⏳ Esperando próximo cobro</span><span>Falta $${it.restanteUsd.toFixed(2)}</span></div>`;
        }

        var bsRestTxt = tasaBcv > 0 ? ('<div style="font-size:10px;color:#64748b;">≈ ' + formatearTasaBsDisplay(it.restanteUsd * tasaBcv, 2) + '</div>') : '';

        var controlsPrio = '';
        if (!it.completo) {
            controlsPrio += `<button type="button" class="plan-mini-btn" title="Subir prioridad" onclick="moverPrioridadItemPlanificacion('${it.tipo}','${it.id}',-1)">▲</button>`;
            controlsPrio += `<button type="button" class="plan-mini-btn" title="Bajar prioridad" onclick="moverPrioridadItemPlanificacion('${it.tipo}','${it.id}',1)">▼</button>`;
        }
        if (it.tipo === 'compra') {
            controlsPrio += `<button type="button" class="plan-mini-btn" title="Editar compra" onclick="abrirModalCompraPlanificada('${it.id}')">✎</button>`;
            controlsPrio += `<button type="button" class="plan-mini-btn" style="color:#f87171;border-color:rgba(248,113,113,0.3);" title="Eliminar" onclick="eliminarCompraPlanificada('${it.id}')">✕</button>`;
        }

        var btnsHtml = '';
        if (!it.completo) {
            var lblFull = it.tipo === 'compra'
                ? ('🛒 Comprar ($' + it.restanteUsd.toFixed(2) + ')')
                : ('✅ Pagar Todo ($' + it.restanteUsd.toFixed(2) + ')');
            btnsHtml = `
                <div class="plan-actions-row">
                    <button type="button" class="plan-action-btn btn-abonar" onclick="abrirModalAbonoPlanificacion('${it.tipo}','${it.id}','abono')">💵 Abonar</button>
                    <button type="button" class="plan-action-btn btn-pagar-todo" onclick="abrirModalAbonoPlanificacion('${it.tipo}','${it.id}','completo')">${lblFull}</button>
                </div>`;
        }

        var histHtml = '';
        if (Array.isArray(it.abonos) && it.abonos.length > 0) {
            var ultAbonos = it.abonos.slice().reverse().slice(0, 4);
            histHtml = '<div class="plan-abonos-hist">' + ultAbonos.map(function(ab) {
                var trjObj = ab.tarjetaId ? asegurarArrayTarjetasFinanzas().find(function(x) { return x.id === ab.tarjetaId; }) : null;
                var srcTxt = trjObj ? (' · ' + escaparHTML(obtenerInfoBancoTarjeta(trjObj.banco).nombre)) : ' · Caja';
                var fTxt = ab.fecha ? formatearFechaCorta(String(ab.fecha).slice(0, 10)) : '';
                return `<div class="plan-abono-row">
                    <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escaparHTML(ab.nota || 'Abono')}${srcTxt} (${fTxt})</span>
                    <div style="display:flex;align-items:center;gap:6px;">
                        <strong style="color:#34d399;white-space:nowrap;">$${(Number(ab.montoUsd) || 0).toFixed(2)}</strong>
                        <button type="button" class="plan-undo-mini-btn" title="Deshacer este abono" onclick="revertirAbonoPlanificacion('${it.tipo}','${it.id}','${ab.id}')">↩</button>
                    </div>
                </div>`;
            }).join('') + '</div>';
        }

        var mesDividerHtml = '';
        var curMesClave = (g.key && /^\d{4}-\d{2}/.test(g.key)) ? g.key.slice(0, 7) : '';
        if (ventana.esCorrido && curMesClave && curMesClave !== prevMesClave && !g.esAtrasado) {
            var pMes = curMesClave.split('-');
            var dtDiv = new Date(parseInt(pMes[0], 10), parseInt(pMes[1], 10) - 1, 1);
            var nomMesDiv = dtDiv.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
            nomMesDiv = nomMesDiv.charAt(0).toUpperCase() + nomMesDiv.slice(1);
            var saldoArrastreHtml = prevMesClave
                ? '<span class="onyx-plan-month-carry">Arrastra: <strong style="color:' + (saldoMesAnterior >= 0 ? '#34d399' : '#f87171') + ';">' + (saldoMesAnterior >= 0 ? '$' : '-$') + Math.abs(saldoMesAnterior).toFixed(2) + '</strong></span>'
                : '';
            mesDividerHtml = '<div class="onyx-plan-month-divider"><span>' + escaparHTML(nomMesDiv) + '</span>' + saldoArrastreHtml + '</div>';
            prevMesClave = curMesClave;
        }
        saldoMesAnterior = g.saldoFinDia;

        return mesDividerHtml + `
        <div class="${cardCls}">
            <div class="plan-item-header" style="cursor:pointer;" onclick="irAlOrigenEventoPlanificacion('${it.tipo}','${it.id}','${it.id}')" title="Tocar para ver en su apartado">
                <div class="plan-item-title-wrap">
                    <div class="plan-item-title">${it.icono} ${escaparHTML(it.titulo)}</div>
                    <div class="plan-item-badges">
                        ${tipoBadge}
                        ${prioHtml}
                        <span style="font-size:11px;color:#94a3b8;">${escaparHTML(it.subDetalle)}</span>
                    </div>
                    ${it.nota ? ('<div style="font-size:11px;color:#64748b;margin-top:4px;">📝 ' + escaparHTML(it.nota) + '</div>') : ''}
                </div>
                <div class="plan-prio-controls">${controlsPrio}</div>
            </div>

            <div class="plan-amounts-row">
                <div class="plan-amt-cell">
                    <div class="plan-amt-lbl">Total</div>
                    <div class="plan-amt-val" style="color:#f8fafc;">$${it.totalUsd.toFixed(2)}</div>
                </div>
                <div class="plan-amt-cell">
                    <div class="plan-amt-lbl">Abonado</div>
                    <div class="plan-amt-val" style="color:#34d399;">$${it.abonadoUsd.toFixed(2)}</div>
                </div>
                <div class="plan-amt-cell">
                    <div class="plan-amt-lbl">Falta</div>
                    <div class="plan-amt-val" style="color:${it.restanteUsd > 0 ? '#fbbf24' : '#34d399'};">$${it.restanteUsd.toFixed(2)}</div>
                    ${bsRestTxt}
                </div>
            </div>

            <div class="plan-progress-track">
                <div class="plan-progress-fill" style="width:${pct}%;background:${it.completo ? '#10b981' : 'linear-gradient(90deg,#38bdf8,#a855f7)'};"></div>
            </div>

            ${alcanceHtml}
            ${btnsHtml}
            ${histHtml}
        </div>`;
    }).join('');

    cont.innerHTML = kpiHtml + filtrosHtml + '<div class="plan-items-list">' + cardsHtml + '</div>';
}

function poblarSelectCategoriasCompraPlan() {
    var sel = document.getElementById('modal-plan-compra-categoria');
    if (!sel) return;
    var base = ['Compras', 'Moto & Transporte', 'Inversión & Trabajo', 'Vivienda', 'Servicios', 'Salud', 'Otros'];
    var cats = (APP_STATE && APP_STATE.finanzas && Array.isArray(APP_STATE.finanzas.categoriasGastos))
        ? APP_STATE.finanzas.categoriasGastos.map(function(c) { return c.nombre; })
        : [];
    var unicas = Array.from(new Set(base.concat(cats)));
    sel.innerHTML = unicas.map(function(nombre) {
        return '<option value="' + escaparHTML(nombre) + '">' + escaparHTML(nombre) + '</option>';
    }).join('');
}

var _planSugerenciasCache = [];

function abrirModalCompraPlanificada(idOpcional) {
    var modal = document.getElementById('modal-planificacion-compra');
    if (!modal) return;
    poblarSelectCategoriasCompraPlan();

    var inId = document.getElementById('modal-plan-compra-id');
    var titEl = document.getElementById('modal-plan-compra-titulo-el');
    var inNom = document.getElementById('modal-plan-compra-nombre');
    var inMon = document.getElementById('modal-plan-compra-monto');
    var selPrio = document.getElementById('modal-plan-compra-prioridad');
    var selCat = document.getElementById('modal-plan-compra-categoria');
    var inFec = document.getElementById('modal-plan-compra-fecha');
    var inNot = document.getElementById('modal-plan-compra-nota');
    var impWrap = document.getElementById('modal-plan-compra-import-wrap');
    var impChips = document.getElementById('modal-plan-compra-import-chips');

    var lista = asegurarArrayComprasPlanificacion();
    var ex = idOpcional ? lista.find(function(x) { return x.id === idOpcional; }) : null;

    if (ex) {
        if (titEl) titEl.textContent = 'EDITAR COMPRA / ÍTEM PLANEADO';
        if (inId) inId.value = ex.id;
        if (inNom) inNom.value = ex.titulo || '';
        if (inMon) inMon.value = Number(ex.precioTotal || 0).toFixed(2);
        if (selPrio) selPrio.value = ex.prioridad || 'media';
        if (selCat) selCat.value = ex.categoria || 'Compras';
        if (inFec) inFec.value = ex.fechaLimite || '';
        if (inNot) inNot.value = ex.nota || '';
        if (impWrap) impWrap.style.display = 'none';
    } else {
        if (titEl) titEl.textContent = 'NUEVA COMPRA / ÍTEM PLANEADO';
        if (inId) inId.value = '';
        if (inNom) inNom.value = '';
        if (inMon) inMon.value = '';
        if (selPrio) selPrio.value = 'media';
        if (selCat) selCat.value = 'Compras';
        if (inFec) inFec.value = '';
        if (inNot) inNot.value = '';

        _planSugerenciasCache = [];
        var f = (APP_STATE && APP_STATE.finanzas) || {};
        (f.comparacionesAhorro || []).forEach(function(item) {
            if (item && item.nombre && Number(item.precio) > 0) {
                _planSugerenciasCache.push({ nombre: item.nombre, monto: Number(item.precio), cat: 'Compras' });
            }
        });
        (f.metas || []).forEach(function(m) {
            var falt = Math.max(0, (Number(m.metaTotal) || 0) - (Number(m.ahorrado) || 0));
            if (m && m.nombre && falt > 0) {
                _planSugerenciasCache.push({ nombre: m.nombre, monto: Math.round(falt * 100) / 100, cat: 'Inversión & Trabajo' });
            }
        });
        if (impWrap && impChips) {
            if (_planSugerenciasCache.length > 0) {
                impWrap.style.display = 'block';
                impChips.innerHTML = _planSugerenciasCache.slice(0, 6).map(function(s, i) {
                    return '<button type="button" class="plan-filtro-pill" style="padding:4px 9px;font-size:11px;" onclick="rellenarCompraDesdeSugerencia(' + i + ')">+ ' + escaparHTML(s.nombre) + ' ($' + s.monto.toFixed(2) + ')</button>';
                }).join('');
            } else {
                impWrap.style.display = 'none';
            }
        }
    }

    modal.style.display = 'flex';
}

function rellenarCompraDesdeSugerencia(idx) {
    var s = _planSugerenciasCache[idx];
    if (!s) return;
    var inNom = document.getElementById('modal-plan-compra-nombre');
    var inMon = document.getElementById('modal-plan-compra-monto');
    var selCat = document.getElementById('modal-plan-compra-categoria');
    if (inNom) inNom.value = s.nombre;
    if (inMon) inMon.value = Number(s.monto).toFixed(2);
    if (selCat && s.cat) selCat.value = s.cat;
}

function cerrarModalCompraPlanificada() {
    var m = document.getElementById('modal-planificacion-compra');
    if (m) m.style.display = 'none';
}

function confirmarGuardarCompraPlanificada() {
    var inId = document.getElementById('modal-plan-compra-id');
    var inNom = document.getElementById('modal-plan-compra-nombre');
    var inMon = document.getElementById('modal-plan-compra-monto');
    var selPrio = document.getElementById('modal-plan-compra-prioridad');
    var selCat = document.getElementById('modal-plan-compra-categoria');
    var inFec = document.getElementById('modal-plan-compra-fecha');
    var inNot = document.getElementById('modal-plan-compra-nota');

    var titulo = inNom ? inNom.value.trim() : '';
    var precio = parseFloat(inMon ? inMon.value : '0');
    if (!titulo || isNaN(precio) || precio <= 0) {
        alert('Ingresa el nombre y un precio o monto objetivo mayor a 0.');
        return;
    }
    precio = Math.round(precio * 100) / 100;

    var lista = asegurarArrayComprasPlanificacion();
    var editId = inId ? inId.value.trim() : '';
    var now = Date.now();

    if (editId) {
        var ex = lista.find(function(x) { return x.id === editId; });
        if (!ex) return;
        ex.titulo = titulo;
        ex.precioTotal = precio;
        ex.prioridad = selPrio ? selPrio.value : 'media';
        ex.categoria = selCat ? selCat.value : 'Compras';
        ex.fechaLimite = inFec ? inFec.value : '';
        ex.nota = inNot ? inNot.value.trim() : '';
        normalizarCompraPlanificada(ex);
        ex.fechaActualizacion = now;
    } else {
        lista.push({
            id: 'PLC-' + now,
            titulo: titulo,
            categoria: selCat ? selCat.value : 'Compras',
            icono: '🛒',
            precioTotal: precio,
            prioridad: selPrio ? selPrio.value : 'media',
            orden: (lista.length + 1) * 10 + 300,
            fechaLimite: inFec ? inFec.value : '',
            nota: inNot ? inNot.value.trim() : '',
            abonos: [],
            montoAbonado: 0,
            comprado: false,
            fechaComprado: null,
            timestamp: now,
            fechaActualizacion: now
        });
    }

    MonarcaDB.save(APP_STATE);
    cerrarModalCompraPlanificada();
    renderizarPlanificacionFinanzas();
}

function eliminarCompraPlanificada(id) {
    if (!confirm('¿Eliminar esta compra de tu planificación?')) return;
    if (typeof registrarTombstone === 'function') {
        registrarTombstone('finanzas_planificacionCompras', id);
    }
    var lista = asegurarArrayComprasPlanificacion();
    APP_STATE.finanzas.planificacionCompras = lista.filter(function(c) { return c.id !== id; });
    MonarcaDB.save(APP_STATE);
    renderizarPlanificacionFinanzas();
}

function buscarItemPlanificacionPorClave(tipo, id) {
    var fin = (APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    return construirItemsPlanificacion(fin).find(function(x) { return x.tipo === tipo && x.id === id; }) || null;
}

function abrirModalAbonoPlanificacion(tipo, id, modo, opts) {
    opts = opts || {};
    var item = buscarItemPlanificacionPorClave(tipo, id);
    if (!item || item.restanteUsd <= 0) return;

    var modal = document.getElementById('modal-planificacion-abono');
    if (!modal) return;
    if (typeof poblarSelectsTarjetasFinanzas === 'function') poblarSelectsTarjetasFinanzas();

    var inTipo = document.getElementById('modal-plan-abono-tipo');
    var inId = document.getElementById('modal-plan-abono-id');
    var inModo = document.getElementById('modal-plan-abono-modo');
    var tit = document.getElementById('modal-plan-abono-titulo-modal');
    var resEl = document.getElementById('modal-plan-abono-resumen');
    var inMonto = document.getElementById('modal-plan-abono-monto');
    var selMon = document.getElementById('modal-plan-abono-moneda');
    var selTarj = document.getElementById('modal-plan-abono-tarjeta');
    var inNota = document.getElementById('modal-plan-abono-nota');
    var btnConf = document.getElementById('btn-confirmar-plan-abono');

    if (inTipo) inTipo.value = tipo;
    if (inId) inId.value = id;
    if (inModo) inModo.value = modo || 'abono';

    var montoSug = (opts.montoSugeridoUsd != null && Number(opts.montoSugeridoUsd) > 0)
        ? Math.min(item.restanteUsd, Math.round(Number(opts.montoSugeridoUsd) * 100) / 100)
        : ((modo === 'completo') ? item.restanteUsd : ((item.tipo === 'deuda' && item.proxCuotaMonto > 0) ? Math.min(item.restanteUsd, item.proxCuotaMonto) : item.restanteUsd));

    if (tit) {
        tit.textContent = opts.tituloOverride
            ? String(opts.tituloOverride)
            : (modo === 'completo'
                ? (tipo === 'compra' ? 'COMPRAR ÍTEM PLANEADO' : (tipo === 'deuda' ? 'LIQUIDAR DEUDA PENDIENTE' : 'PAGAR TOTAL PENDIENTE'))
                : (tipo === 'deuda' ? 'ABONAR / PAGAR DEUDA' : 'ABONAR A PLANIFICACIÓN'));
    }
    if (btnConf) {
        btnConf.textContent = modo === 'completo'
            ? (tipo === 'compra' ? '✓ Confirmar Compra ($' + item.restanteUsd.toFixed(2) + ')' : '✓ Pagar y Descontar ($' + item.restanteUsd.toFixed(2) + ')')
            : '✓ Confirmar y Descontar';
    }
    if (resEl) {
        resEl.innerHTML = '<strong>' + item.icono + ' ' + escaparHTML(item.titulo) + '</strong><br>' +
            'Total: <strong>$' + item.totalUsd.toFixed(2) + '</strong> · Abonado: <strong style="color:#34d399;">$' + item.abonadoUsd.toFixed(2) + '</strong> · Restante: <strong style="color:#fbbf24;">$' + item.restanteUsd.toFixed(2) + '</strong>';
    }
    if (selMon) selMon.value = 'USD';
    if (inMonto) {
        inMonto.value = Number(montoSug).toFixed(2);
    }

    var wrapReal = document.getElementById('wrap-modal-plan-abono-monto-real');
    var chkReal = document.getElementById('modal-plan-abono-monto-real');
    var soportaMontoReal = (tipo === 'gasto' || tipo === 'compra');
    if (wrapReal) wrapReal.style.display = soportaMontoReal ? 'flex' : 'none';
    if (chkReal) chkReal.checked = Boolean(soportaMontoReal && modo === 'completo');

    var tarjetas = asegurarArrayTarjetasFinanzas();
    if (selTarj) {
        var linkedGastoTarj = (tipo === 'gasto' && (APP_STATE.finanzas.gastos || []).find(function(g) { return g.id === id; }));
        var linkedId = linkedGastoTarj && linkedGastoTarj.tarjetaId ? linkedGastoTarj.tarjetaId : '';
        if (linkedId && (linkedId === '__EFECTIVO__' || tarjetas.some(function(t) { return t.id === linkedId; }))) {
            selTarj.value = linkedId;
        } else if (tarjetas.length === 1) {
            selTarj.value = tarjetas[0].id;
        } else {
            selTarj.value = '';
        }
    }
    if (inNota) inNota.value = opts.notaSugerida ? String(opts.notaSugerida) : '';

    alCambiarInputAbonoPlanificacion();
    modal.style.display = 'flex';
    if (selTarj && tarjetas.length > 1 && !selTarj.value) {
        setTimeout(function() { try { selTarj.focus(); } catch (e) {} }, 60);
    }
}

function cerrarModalAbonoPlanificacion() {
    var m = document.getElementById('modal-planificacion-abono');
    if (m) m.style.display = 'none';
}

function autocompletarMontoAbonoPlan(factor) {
    var inTipo = document.getElementById('modal-plan-abono-tipo');
    var inId = document.getElementById('modal-plan-abono-id');
    var selMon = document.getElementById('modal-plan-abono-moneda');
    var inMonto = document.getElementById('modal-plan-abono-monto');
    var selTarj = document.getElementById('modal-plan-abono-tarjeta');
    var item = buscarItemPlanificacionPorClave(inTipo ? inTipo.value : '', inId ? inId.value : '');
    if (!item || !inMonto) return;

    var usdCalc = Math.max(0.01, Math.round((item.restanteUsd * (Number(factor) || 1)) * 100) / 100);
    var mon = selMon ? selMon.value : 'USD';
    if (mon === 'VES') {
        var trjId = selTarj ? selTarj.value : '';
        var tasa = obtenerTasaReferenciaAbonoPlan(trjId).valor;
        if (tasa > 0) {
            inMonto.value = (usdCalc * tasa).toFixed(2);
        } else {
            inMonto.value = usdCalc.toFixed(2);
            if (selMon) selMon.value = 'USD';
        }
    } else {
        inMonto.value = usdCalc.toFixed(2);
    }
    alCambiarInputAbonoPlanificacion();
}

function obtenerTasaReferenciaAbonoPlan(tarjetaId) {
    var cache = leerCacheTasasBCV();
    if (tarjetaId && tarjetaId !== '__EFECTIVO__') {
        var t = asegurarArrayTarjetasFinanzas().find(function(x) { return x.id === tarjetaId; });
        if (t) return obtenerTasaParaTarjeta(t.tasaTipo, cache);
    }
    return obtenerTasaParaTarjeta('bcv', cache);
}

function alCambiarInputAbonoPlanificacion() {
    var prev = document.getElementById('preview-modal-plan-abono');
    if (!prev) return;

    var inTipo = document.getElementById('modal-plan-abono-tipo');
    var inId = document.getElementById('modal-plan-abono-id');
    var inMonto = document.getElementById('modal-plan-abono-monto');
    var selMon = document.getElementById('modal-plan-abono-moneda');
    var selTarj = document.getElementById('modal-plan-abono-tarjeta');
    var chkReal = document.getElementById('modal-plan-abono-monto-real');
    var btnConf = document.getElementById('btn-confirmar-plan-abono');

    var tipo = inTipo ? inTipo.value : '';
    var item = buscarItemPlanificacionPorClave(tipo, inId ? inId.value : '');
    if (!item) return;

    var montoIn = Math.max(0, parseFloat(inMonto ? inMonto.value : '0') || 0);
    var mon = selMon ? selMon.value : 'USD';
    var trjId = selTarj ? selTarj.value : '';
    var esMontoRealFinal = Boolean(chkReal && chkReal.checked && (tipo === 'gasto' || tipo === 'compra'));
    var tasaInfo = obtenerTasaReferenciaAbonoPlan(trjId);

    var usdEq = (mon === 'VES' && tasaInfo.valor > 0) ? (montoIn / tasaInfo.valor) : montoIn;
    usdEq = Math.round(usdEq * 100) / 100;

    if (mon === 'VES' && !tasaInfo.valor) {
        prev.textContent = '⚠️ Sin tasa API en caché para convertir Bs. a $. Cambia a $ USD o actualiza las tasas.';
        return;
    }

    var usdAplicado = esMontoRealFinal ? usdEq : Math.min(item.restanteUsd, usdEq);
    var nuevoTotalReal = Math.round((item.abonadoUsd + usdAplicado) * 100) / 100;
    var nuevoRest = esMontoRealFinal ? 0 : Math.max(0, Math.round((item.restanteUsd - usdAplicado) * 100) / 100);
    var msgTasa = tasaInfo.valor > 0
        ? (' (' + formatearTasaBsDisplay(mon === 'VES' ? montoIn : (usdAplicado * tasaInfo.valor), 2) + ' a ' + escaparHTML(tasaInfo.label) + ' ' + Number(tasaInfo.valor).toFixed(2) + ')')
        : '';

    if (btnConf && usdAplicado > 0) {
        if (esMontoRealFinal) {
            btnConf.textContent = (tipo === 'compra' ? '✓ Comprar Real ($' : '✓ Pagar Real ($') + usdAplicado.toFixed(2) + ')';
        } else {
            btnConf.textContent = '✓ Abonar y Descontar ($' + usdAplicado.toFixed(2) + ')';
        }
    }

    var tarjetasDisp = asegurarArrayTarjetasFinanzas();
    var trjMsg = '';
    if (trjId === '__EFECTIVO__') {
        trjMsg = '<br><span style="color:#cbd5e1;">💵 Se registrará pagado en <strong>Efectivo / Caja</strong> (sin tocar saldo de tus tarjetas).</span>';
    } else if (trjId) {
        var t = tarjetasDisp.find(function(x) { return x.id === trjId; });
        if (t) {
            var est = calcularEstadoTarjetaEnVivo(t);
            var nomTrj = escaparHTML(construirTituloTarjeta(t));
            if (est.monedaBase === 'USD') {
                var quedaU = Math.max(0, Math.round((est.saldoUsd - usdAplicado) * 100) / 100);
                var avisoU = usdAplicado > est.saldoUsd + 0.01 ? (' · <span style="color:#fbbf24;">⚠️ Saldo actual: $' + est.saldoUsd.toFixed(2) + '</span>') : (' · Quedará <strong style="color:#e2e8f0;">$' + quedaU.toFixed(2) + ' USDT</strong>');
                trjMsg = '<br>Saldrán <strong style="color:#f87171;">-$' + usdAplicado.toFixed(2) + ' USDT</strong> de ' + nomTrj + avisoU;
            } else {
                var bsSale = (mon === 'VES' && (esMontoRealFinal || usdEq <= item.restanteUsd + 0.005)) ? Math.round(montoIn * 100) / 100 : Math.round((usdAplicado * est.tasaActual) * 100) / 100;
                var quedaB = Math.max(0, Math.round((est.saldoBs - bsSale) * 100) / 100);
                var avisoB = bsSale > est.saldoBs + 0.01 ? (' · <span style="color:#fbbf24;">⚠️ Saldo actual: ' + formatearTasaBsDisplay(est.saldoBs, 2) + '</span>') : (' · Quedará <strong style="color:#e2e8f0;">' + formatearTasaBsDisplay(quedaB, 2) + '</strong>');
                trjMsg = '<br>Saldrán <strong style="color:#f87171;">-' + formatearTasaBsDisplay(bsSale, 2) + '</strong> de ' + nomTrj + avisoB;
            }
        }
    } else if (tarjetasDisp.length > 0) {
        trjMsg = '<br><span style="color:#fbbf24; font-weight:700;">⚠️ Elige arriba de qué tarjeta/cuenta se descuenta el dinero (o Efectivo).</span>';
    }

    if (esMontoRealFinal) {
        var diffTxt = Math.abs(nuevoTotalReal - item.totalUsd) > 0.009
            ? (' · Ajusta estimado $' + item.totalUsd.toFixed(2) + ' → <strong>$' + nuevoTotalReal.toFixed(2) + '</strong>')
            : '';
        prev.innerHTML = 'Pago real final: <strong style="color:#34d399;">$' + usdAplicado.toFixed(2) + '</strong>' + msgTasa +
            diffTxt + ' · <strong style="color:#6ee7b7;">Quedará PAGADO ✓</strong>' + trjMsg;
    } else {
        prev.innerHTML = 'Abono: <strong style="color:#34d399;">$' + usdAplicado.toFixed(2) + '</strong>' + msgTasa +
            ' · Quedará pendiente: <strong>$' + nuevoRest.toFixed(2) + '</strong>' + trjMsg;
    }
}

function confirmarAbonoPlanificacion() {
    var inTipo = document.getElementById('modal-plan-abono-tipo');
    var inId = document.getElementById('modal-plan-abono-id');
    var inMonto = document.getElementById('modal-plan-abono-monto');
    var selMon = document.getElementById('modal-plan-abono-moneda');
    var selTarj = document.getElementById('modal-plan-abono-tarjeta');
    var inNota = document.getElementById('modal-plan-abono-nota');

    var tipo = inTipo ? inTipo.value : '';
    var id = inId ? inId.value : '';
    var mon = selMon ? selMon.value : 'USD';
    var trjId = selTarj ? selTarj.value : '';
    var montoIn = parseFloat(inMonto ? inMonto.value : '0');
    var nota = inNota ? inNota.value.trim() : '';

    var item = buscarItemPlanificacionPorClave(tipo, id);
    if (!item) return;

    if (isNaN(montoIn) || montoIn <= 0) {
        alert('Ingresa un monto mayor a 0.');
        if (inMonto) inMonto.focus();
        return;
    }

    var tarjetasDisp = asegurarArrayTarjetasFinanzas();
    if (tarjetasDisp.length > 0 && !trjId) {
        alert('Selecciona de qué tarjeta o cuenta se descuenta este pago/abono (o elige Efectivo / Sin tarjeta).');
        if (selTarj) selTarj.focus();
        return;
    }

    var tasaInfo = obtenerTasaReferenciaAbonoPlan(trjId);
    if (mon === 'VES' && !tasaInfo.valor) {
        alert('Se requiere una tasa vigente del API para registrar pagos en Bolívares.');
        return;
    }

    var chkReal = document.getElementById('modal-plan-abono-monto-real');
    var esMontoRealFinal = Boolean(chkReal && chkReal.checked && (tipo === 'gasto' || tipo === 'compra'));

    var usdEq = (mon === 'VES') ? (montoIn / tasaInfo.valor) : montoIn;
    var usdEqRed = Math.round(usdEq * 100) / 100;
    var usdAplicado = esMontoRealFinal ? usdEqRed : Math.min(item.restanteUsd, usdEqRed);
    if (usdAplicado <= 0) {
        alert('Este ítem ya está cubierto en su totalidad.');
        return;
    }

    var now = Date.now();
    var abonoId = 'PLA-' + now;
    var movCard = null;
    var realTrjId = (trjId && trjId !== '__EFECTIVO__') ? trjId : '';
    var trjObj = realTrjId ? tarjetasDisp.find(function(x) { return x.id === realTrjId; }) : null;
    if (realTrjId && typeof aplicarMovimientoEnTarjeta === 'function') {
        var estTrj = trjObj ? calcularEstadoTarjetaEnVivo(trjObj) : null;
        var usarVesDirecto = (mon === 'VES' && estTrj && estTrj.monedaBase === 'VES' && (esMontoRealFinal || usdEq <= item.restanteUsd + 0.005));
        var valMov = usarVesDirecto ? Math.round(montoIn * 100) / 100 : usdAplicado;
        var monMov = usarVesDirecto ? 'VES' : 'USD';
        var prefNota = tipo === 'compra' ? 'Compra: ' : (tipo === 'deuda' ? 'Pago deuda: ' : (esMontoRealFinal ? 'Pago real: ' : 'Abono: '));
        movCard = aplicarMovimientoEnTarjeta(realTrjId, 'retiro', valMov, monMov, prefNota + item.titulo, abonoId);
        if (!movCard) {
            alert('No se pudo descontar de la tarjeta seleccionada (verifica la tasa de cambio o el saldo).');
            return;
        }
    }

    var tasaUsada = movCard ? movCard.tasaUsada : (tasaInfo.valor || 0);
    var bsRegistrado = (mon === 'VES' && movCard && movCard.monedaBase === 'VES')
        ? Math.round(montoIn * 100) / 100
        : (tasaUsada > 0 ? Math.round((usdAplicado * tasaUsada) * 100) / 100 : 0);

    var abonoObj = {
        id: abonoId,
        montoUsd: usdAplicado,
        montoBs: bsRegistrado,
        tasaUsada: tasaUsada,
        tasaLabel: tasaInfo.label || 'BCV USD',
        tarjetaId: realTrjId || null,
        deltaNativo: movCard ? movCard.deltaNativo : 0,
        deltaUsdRef: movCard ? movCard.deltaUsdRef : 0,
        nota: nota || (esMontoRealFinal ? 'Pago real final' : (usdAplicado >= item.restanteUsd - 0.009 ? (tipo === 'compra' ? 'Compra realizada' : 'Pago total') : 'Abono parcial')),
        fecha: new Date().toISOString()
    };

    var fin = APP_STATE.finanzas;
    var mesPlanAb = obtenerMesClaveVistaFinanzas();
    if (tipo === 'gasto') {
        var g = (fin.gastos || []).find(function(x) { return x.id === id; });
        if (!g) return;
        var esRecAbG = esItemRecurrenteMensualReal(g, true);
        var targetAbG = esRecAbG ? obtenerORegistrarPagoMesGastoFinanzas(g, mesPlanAb) : g;
        if (!Array.isArray(targetAbG.abonos)) targetAbG.abonos = [];
        targetAbG.abonos.push(abonoObj);
        if (esMontoRealFinal) {
            var totalRealG = Math.round((item.abonadoUsd + usdAplicado) * 100) / 100;
            if (esRecAbG) {
                targetAbG.montoReal = totalRealG;
            } else {
                g.monto = totalRealG;
            }
        }
        normalizarAbonosGasto(g, mesPlanAb);
        g.fechaActualizacion = now;
    } else if (tipo === 'deuda') {
        var d = (fin.deudas || []).find(function(x) { return x.id === id; });
        if (!d) return;
        if (!Array.isArray(d.abonosLibres)) d.abonosLibres = [];
        d.abonosLibres.push(abonoObj);
        normalizarDeuda(d);
        d.fechaActualizacion = now;
    } else if (tipo === 'compra') {
        var c = (fin.planificacionCompras || []).find(function(x) { return x.id === id; });
        if (!c) return;
        if (!Array.isArray(c.abonos)) c.abonos = [];
        c.abonos.push(abonoObj);
        if (esMontoRealFinal) {
            c.monto = Math.round((item.abonadoUsd + usdAplicado) * 100) / 100;
        }
        normalizarCompraPlanificada(c);
        c.fechaActualizacion = now;
    }

    MonarcaDB.save(APP_STATE);
    cerrarModalAbonoPlanificacion();
    renderizarFinanzas(APP_STATE.finanzas);
    if (typeof renderizarPulsoDiarioHome === 'function') renderizarPulsoDiarioHome();

    if (typeof mostrarToastMonarca === 'function') {
        var descTxt = trjObj ? (' · descontado de ' + construirTituloTarjeta(trjObj)) : ' (Efectivo/Caja)';
        mostrarToastMonarca('Pago/abono $' + usdAplicado.toFixed(2) + descTxt, '💳');
    }
}

function revertirAbonoPlanificacion(tipo, id, abonoId) {
    if (!APP_STATE || !APP_STATE.finanzas) return;
    var fin = APP_STATE.finanzas;
    var obj = null;
    var arr = null;
    var mesPlanRev = obtenerMesClaveVistaFinanzas();

    if (tipo === 'gasto') {
        obj = (fin.gastos || []).find(function(x) { return x.id === id; });
        if (obj && esItemRecurrenteMensualReal(obj, true)) {
            arr = obtenerORegistrarPagoMesGastoFinanzas(obj, mesPlanRev).abonos;
        } else {
            arr = obj && obj.abonos;
        }
    } else if (tipo === 'deuda') {
        obj = (fin.deudas || []).find(function(x) { return x.id === id; });
        arr = obj && obj.abonosLibres;
    } else if (tipo === 'compra') {
        obj = (fin.planificacionCompras || []).find(function(x) { return x.id === id; });
        arr = obj && obj.abonos;
    }
    if (!obj || !Array.isArray(arr)) return;

    var ab = arr.find(function(x) { return x.id === abonoId; });
    if (!ab) return;

    if (ab.tarjetaId && ab.deltaNativo && typeof revertirMovimientoEnTarjeta === 'function') {
        revertirMovimientoEnTarjeta(ab.tarjetaId, false, ab.deltaNativo, ab.deltaUsdRef, ab.id);
    }

    var filtrado = arr.filter(function(x) { return x.id !== abonoId; });
    if (tipo === 'gasto') {
        if (esItemRecurrenteMensualReal(obj, true)) {
            var regRev = obtenerORegistrarPagoMesGastoFinanzas(obj, mesPlanRev);
            regRev.abonos = filtrado;
            if (filtrado.length === 0) delete regRev.montoReal;
        } else {
            obj.abonos = filtrado;
        }
        normalizarAbonosGasto(obj, mesPlanRev);
    } else if (tipo === 'deuda') {
        obj.abonosLibres = filtrado;
        normalizarDeuda(obj);
    } else if (tipo === 'compra') {
        obj.abonos = filtrado;
        normalizarCompraPlanificada(obj);
    }
    obj.fechaActualizacion = Date.now();

    MonarcaDB.save(APP_STATE);
    renderizarFinanzas(APP_STATE.finanzas);
}

if (typeof window !== 'undefined') {
    window.obtenerMesClaveVistaFinanzas = obtenerMesClaveVistaFinanzas;
    window.obtenerMesClaveFechaFinanzas = obtenerMesClaveFechaFinanzas;
    window.esItemRecurrenteMensualReal = esItemRecurrenteMensualReal;
    window.resolverFechaMovEnMesFinanzas = resolverFechaMovEnMesFinanzas;
    window.obtenerEstadoCobroIngresoEnMes = obtenerEstadoCobroIngresoEnMes;
    window.obtenerORegistrarCobroMesIngresoFinanzas = obtenerORegistrarCobroMesIngresoFinanzas;
    window.obtenerEstadoPagoGastoEnMes = obtenerEstadoPagoGastoEnMes;
    window.obtenerORegistrarPagoMesGastoFinanzas = obtenerORegistrarPagoMesGastoFinanzas;
    window.sanearDatosFinanzasRecurrentesYCategorias = sanearDatosFinanzasRecurrentesYCategorias;
    window._sincronizarEspejoEstadoHoyItemFinanzas = _sincronizarEspejoEstadoHoyItemFinanzas;
    window._inferirMesItemNoRecurrenteFinanzas = _inferirMesItemNoRecurrenteFinanzas;
    window.renderizarPlanificacionFinanzas = renderizarPlanificacionFinanzas;
    window.cambiarFiltroPlanificacionUI = cambiarFiltroPlanificacionUI;
    window.moverPrioridadItemPlanificacion = moverPrioridadItemPlanificacion;
    window.abrirModalCompraPlanificada = abrirModalCompraPlanificada;
    window.rellenarCompraDesdeSugerencia = rellenarCompraDesdeSugerencia;
    window.cerrarModalCompraPlanificada = cerrarModalCompraPlanificada;
    window.confirmarGuardarCompraPlanificada = confirmarGuardarCompraPlanificada;
    window.eliminarCompraPlanificada = eliminarCompraPlanificada;
    window.abrirModalAbonoPlanificacion = abrirModalAbonoPlanificacion;
    window.cerrarModalAbonoPlanificacion = cerrarModalAbonoPlanificacion;
    window.autocompletarMontoAbonoPlan = autocompletarMontoAbonoPlan;
    window.alCambiarInputAbonoPlanificacion = alCambiarInputAbonoPlanificacion;
    window.confirmarAbonoPlanificacion = confirmarAbonoPlanificacion;
    window.revertirAbonoPlanificacion = revertirAbonoPlanificacion;
    window.abrirModalPrestamoGasto = abrirModalPrestamoGasto;
    window.editarIngresoFinanzasUI = editarIngresoFinanzasUI;
    window.editarGastoFinanzasUI = editarGastoFinanzasUI;
    window.establecerModoSplitTarjetasModal = establecerModoSplitTarjetasModal;
    window.toggleModoSplitTarjetasModal = toggleModoSplitTarjetasModal;
    window.agregarFilaSplitTarjetaModal = agregarFilaSplitTarjetaModal;
    window.eliminarFilaSplitTarjetaModal = eliminarFilaSplitTarjetaModal;
    window.alCambiarSplitTarjetasUI = alCambiarSplitTarjetasUI;
    window.actualizarResumenSplitTarjetasUI = actualizarResumenSplitTarjetasUI;
    window.actualizarPreviewMonedaIngreso = actualizarPreviewMonedaIngreso;
    window.actualizarPreviewCobroTarjeta = actualizarPreviewCobroTarjeta;
    window.seleccionarModalidadPrestamoGasto = seleccionarModalidadPrestamoGasto;
    window.agregarPartePrestamoUI = agregarPartePrestamoUI;
    window.eliminarPartePrestamoUI = eliminarPartePrestamoUI;
    window.repartirEquitativoPartesPrestamo = repartirEquitativoPartesPrestamo;
    window.actualizarResumenPartesPrestamoUI = actualizarResumenPartesPrestamoUI;
    window.seleccionarModalidadDeudaModal = seleccionarModalidadDeudaModal;
    window.alCambiarMontoGastoModal = alCambiarMontoGastoModal;
    window.alCambiarValoresModalDeuda = alCambiarValoresModalDeuda;
    window.evaluarExpresionAritmeticaSegura = evaluarExpresionAritmeticaSegura;
    window.toggleMiniCalculadoraModalGasto = toggleMiniCalculadoraModalGasto;
    window.cambiarModoMiniCalcGasto = cambiarModoMiniCalcGasto;
    window.agregarItemMiniCalcGasto = agregarItemMiniCalcGasto;
    window.eliminarItemMiniCalcGasto = eliminarItemMiniCalcGasto;
    window.recalcularMiniCalcGastoUI = recalcularMiniCalcGastoUI;
    window.sincronizarDesgloseAConceptoModalGasto = sincronizarDesgloseAConceptoModalGasto;
    window.insertarOperadorMiniCalcGasto = insertarOperadorMiniCalcGasto;
    window.evaluarExprMiniCalcGasto = evaluarExprMiniCalcGasto;
    window.limpiarExprMiniCalcGasto = limpiarExprMiniCalcGasto;
    window.limpiarMiniCalcGasto = limpiarMiniCalcGasto;
}

// ==========================================================================
// RECORDATORIO AMABLE DE COBRO POR WHATSAPP (ALEATORIOS Y ALMACÉN · 3 DÍAS ANTES)
// ==========================================================================

function limpiarTelefonoWhatsAppFinanzas(tel) {
    var digits = String(tel || '').replace(/[^\d]/g, '');
    return digits.length >= 7 ? digits : '';
}

function formatearFechaLegibleCobroWA(fechaISO) {
    if (!fechaISO || String(fechaISO).length < 10) return 'la fecha acordada';
    var parts = String(fechaISO).slice(0, 10).split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10) - 1;
    var d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d)) return String(fechaISO).slice(0, 10);
    var dt = new Date(y, m, d);
    if (isNaN(dt.getTime())) return String(fechaISO).slice(0, 10);
    var dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    var meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return dias[dt.getDay()] + ' ' + d + ' de ' + meses[dt.getMonth()];
}

function buscarTelefonoPersonaEnMonarca(nombrePersona) {
    var target = String(nombrePersona || '').trim().toLowerCase();
    if (!target || typeof window.APP_STATE !== 'object' || !APP_STATE) return '';

    var matchNombre = function(cand) {
        return String(cand || '').trim().toLowerCase() === target;
    };

    var fin = APP_STATE.finanzas || {};
    var ings = Array.isArray(fin.ingresos) ? fin.ingresos : [];
    for (var i = 0; i < ings.length; i++) {
        var ig = ings[i];
        if (!ig || !ig.telefonoCobro) continue;
        if (matchNombre(ig.personaCobro) || matchNombre(ig.personaPrestamo) || matchNombre(ig.cliente)) {
            return String(ig.telefonoCobro).trim();
        }
    }

    var gsts = Array.isArray(fin.gastos) ? fin.gastos : [];
    for (var g = 0; g < gsts.length; g++) {
        var gt = gsts[g];
        if (gt && gt.telefonoPrestamo && matchNombre(gt.personaPrestamo)) {
            return String(gt.telefonoPrestamo).trim();
        }
    }

    var ventas = (APP_STATE.inventario && Array.isArray(APP_STATE.inventario.ventas)) ? APP_STATE.inventario.ventas : [];
    for (var v = 0; v < ventas.length; v++) {
        if (ventas[v] && ventas[v].telefonoCliente && matchNombre(ventas[v].cliente)) {
            return String(ventas[v].telefonoCliente).trim();
        }
    }

    var clientesBarb = (APP_STATE.subappBarberia && Array.isArray(APP_STATE.subappBarberia.clientes)) ? APP_STATE.subappBarberia.clientes : [];
    for (var b = 0; b < clientesBarb.length; b++) {
        if (clientesBarb[b] && clientesBarb[b].telefono && matchNombre(clientesBarb[b].nombre)) {
            return String(clientesBarb[b].telefono).trim();
        }
    }

    var alumnosTr = (APP_STATE.subappTrainer && Array.isArray(APP_STATE.subappTrainer.alumnos)) ? APP_STATE.subappTrainer.alumnos : [];
    for (var a = 0; a < alumnosTr.length; a++) {
        if (alumnosTr[a] && alumnosTr[a].telefono && matchNombre(alumnosTr[a].nombre)) {
            return String(alumnosTr[a].telefono).trim();
        }
    }

    var personasAg = Array.isArray(APP_STATE.agendaPersonas) ? APP_STATE.agendaPersonas : [];
    for (var p = 0; p < personasAg.length; p++) {
        var pa = personasAg[p];
        var telAg = pa ? (pa.telefono || pa.whatsapp || '') : '';
        if (pa && telAg && matchNombre(pa.nombre)) {
            return String(telAg).trim();
        }
    }

    return '';
}

function resolverDatosCobroPersonaIngreso(item) {
    if (!item || typeof item !== 'object') {
        return { personaRaw: '', personaDisplay: '', telefonoRaw: '', conceptoDisplay: 'este cobro', esPrestamo: false, esCuotaAlmacen: false };
    }
    var fin = (typeof APP_STATE === 'object' && APP_STATE && APP_STATE.finanzas) ? APP_STATE.finanzas : {};
    var inv = (typeof APP_STATE === 'object' && APP_STATE && APP_STATE.inventario) ? APP_STATE.inventario : {};

    var ventaPadre = item.ventaId && Array.isArray(inv.ventas)
        ? inv.ventas.find(function(v) { return v && v.id === item.ventaId; })
        : null;
    var gastoPadre = item.prestamoGastoId && Array.isArray(fin.gastos)
        ? fin.gastos.find(function(g) { return g && g.id === item.prestamoGastoId; })
        : null;

    var esPrestamo = !!(item.esCobroPrestamo || item.prestamoGastoId);
    var esCuotaAlmacen = !!(item.ventaId || item.cuotaId || item.tipo === 'credito' || item.tipo === 'almacen');

    var personaRaw = String(
        item.personaCobro ||
        item.personaPrestamo ||
        item.cliente ||
        (ventaPadre && ventaPadre.cliente) ||
        (gastoPadre && gastoPadre.personaPrestamo) ||
        ''
    ).trim();

    var fuenteStr = String(item.fuente || item.concepto || item.nombre || item.descripcion || '').trim();
    if (!personaRaw && fuenteStr) {
        var mPres = fuenteStr.match(/^Cobro Pr[eé]stamo\s+(.+?)(?:\s*\(Parte\s*\d+\/\d+\))?$/i);
        if (mPres && mPres[1]) {
            personaRaw = mPres[1].trim();
        } else if (esCuotaAlmacen) {
            var mCli = fuenteStr.match(/\s+-\s+([^-\n]+)$/);
            if (mCli && mCli[1]) personaRaw = mCli[1].trim();
        }
    }

    var telefonoRaw = String(
        item.telefonoCobro ||
        (ventaPadre && ventaPadre.telefonoCliente) ||
        (gastoPadre && gastoPadre.telefonoPrestamo) ||
        (personaRaw ? buscarTelefonoPersonaEnMonarca(personaRaw) : '') ||
        ''
    ).trim();

    var conceptoDisplay = _limpiarConceptoCobroWA(fuenteStr || 'este pago pendiente', esPrestamo);
    if (esPrestamo) {
        var mParte = fuenteStr.match(/\bParte\s*(\d+)\s*\/\s*(\d+)/i);
        conceptoDisplay = 'el préstamo' + (mParte ? (', parte ' + mParte[1] + ' de ' + mParte[2]) : '');
    } else if (ventaPadre && ventaPadre.productoNombre) {
        var varLimpio = _limpiarVarianteCobroWA(ventaPadre.varianteDetalle || '');
        var mCuota = fuenteStr.match(/\bCuota\s*(\d+)\s*\/\s*(\d+)/i);
        conceptoDisplay = String(ventaPadre.productoNombre).trim() +
            (varLimpio ? (' ' + varLimpio) : '') +
            (mCuota ? (', cuota ' + mCuota[1] + ' de ' + mCuota[2]) : '');
    } else if (personaRaw && fuenteStr) {
        var sinPers = fuenteStr.replace(new RegExp('\\s*-\\s*' + personaRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'), '').trim();
        conceptoDisplay = _limpiarConceptoCobroWA(sinPers || fuenteStr, false);
    }

    return {
        personaRaw: personaRaw,
        personaDisplay: personaRaw,
        telefonoRaw: telefonoRaw,
        conceptoDisplay: conceptoDisplay || 'este pago pendiente',
        esPrestamo: esPrestamo,
        esCuotaAlmacen: esCuotaAlmacen
    };
}

function _limpiarVarianteCobroWA(rawVar) {
    var v = String(rawVar || '').replace(/[()]/g, ' ').replace(/\s*·\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (!v) return '';
    return v.replace(/^Talla\b/i, 'talla').replace(/\bColor:\s*/gi, '').trim();
}

function _limpiarConceptoCobroWA(rawConcepto, esPrestamo) {
    var s = String(rawConcepto || '').trim();
    if (!s) return '';
    s = s.replace(/^Cr[ée]dito:\s*/i, '');
    s = s.replace(/\s*\(\s*Pago Diferido\s*\)/gi, '');
    s = s.replace(/\s*\(\s*Cuota\s*(\d+)\s*\/\s*(\d+)\s*\)/gi, ', cuota $1 de $2');
    s = s.replace(/\s*\(\s*Cuota\s*(\d+)\s*\)/gi, ', cuota $1');
    s = s.replace(/\s*\(\s*Parte\s*(\d+)\s*\/\s*(\d+)\s*\)/gi, ', parte $1 de $2');
    s = s.replace(/\s*\(\s*([^)]+)\s*\)/g, function(_, inside) {
        var cleanIn = _limpiarVarianteCobroWA(inside);
        return cleanIn ? (' ' + cleanIn) : '';
    });
    s = s.replace(/\s*,\s*,+/g, ', ').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '');
    if (esPrestamo && !/^el pr[eé]stamo/i.test(s)) {
        return 'el préstamo ' + s;
    }
    return s;
}

function _limpiarBancoPagoCobroWA(rawBanco) {
    var b = String(rawBanco || '').trim();
    if (!b) return '';
    b = b.replace(/\s*\(\s*\d{4}\s*\)/g, '');
    b = b.replace(/\s*\(([^)]+)\)/g, ' $1');
    return b.replace(/\s+/g, ' ').trim();
}

function _formatearMontoNaturalCobroWA(montoUsd, item, incluirBs) {
    var m = Number(montoUsd) || 0;
    if (m <= 0) return '';
    var entero = Math.abs(m - Math.round(m)) < 0.001;
    var montoStr = entero ? ('$' + Math.round(m)) : ('$' + m.toFixed(2));
    var bsTxt = '';
    if (item && item.monedaOrigen === 'VES' && Number(item.montoOriginalBs) > 0) {
        bsTxt = 'Bs. ' + Number(item.montoOriginalBs).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return montoStr + ', que son ' + bsTxt;
    }
    if (incluirBs) {
        var tasa = 0;
        if (typeof leerCacheTasasBCV === 'function') {
            var cache = leerCacheTasasBCV() || {};
            tasa = Number(cache.usd) || 0;
        }
        if (tasa > 0) {
            bsTxt = 'Bs. ' + (m * tasa).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            return montoStr + ', o ' + bsTxt + ' al BCV';
        }
    }
    return montoStr;
}

function _esMensajePlantillaViejaCobroWA(txt) {
    var s = String(txt || '').trim();
    if (!s) return false;
    return /C[ée]dula\s*\/\s*RIF:/i.test(s) ||
        /Paso por aqu[ií] para hacerte un recordatorio amable sobre/i.test(s) ||
        /Quedo atento\(a\)/i.test(s) ||
        /\(\s*en\s+\d+\s+d[ií]as\s*\)/i.test(s) ||
        /\$\d+(?:\.\d{2})?\s*USD/i.test(s);
}

function evaluarEstadoCobroWhatsAppIngreso(item, fechaEffIng, infoOrigen, hoyISO, mesClaveOpt) {
    if (!item) return null;
    var hoy = (hoyISO && String(hoyISO).length >= 10) ? String(hoyISO).slice(0, 10) : obtenerHoyISOFinanzas();
    var mKeyWa = (mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt))
        ? mesClaveOpt.slice(0, 7)
        : ((fechaEffIng && String(fechaEffIng).length >= 7) ? String(fechaEffIng).slice(0, 7) : hoy.slice(0, 7));
    if (obtenerEstadoCobroIngresoEnMes(item, mKeyWa).cobrado) return null;
    var info = infoOrigen || clasificarOrigenIngreso(item);
    if (!info || (info.tipoDestino !== 'aleatoria' && info.tipoDestino !== 'almacen')) return null;

    var hoyAnio = parseInt(hoy.slice(0, 4), 10);
    var hoyMes = parseInt(hoy.slice(5, 7), 10) - 1;
    var esRec = esItemRecurrenteMensualReal(item, false);

    var fechaTarget = (fechaEffIng && String(fechaEffIng).length >= 10)
        ? String(fechaEffIng).slice(0, 10)
        : resolverFechaEfectivaMovFinanzas(item, esRec, hoyAnio, hoyMes);
    if (!fechaTarget || fechaTarget.length < 10) return null;

    var diasFaltantes = calcularDiasDiferenciaISOFinanzas(fechaTarget, hoy);
    if (diasFaltantes > 3) return null;

    var etiquetaTiempo = '';
    var badgeCorto = '';
    if (diasFaltantes === 3) {
        etiquetaTiempo = 'En 3 días';
        badgeCorto = 'En 3d';
    } else if (diasFaltantes === 2) {
        etiquetaTiempo = 'En 2 días';
        badgeCorto = 'En 2d';
    } else if (diasFaltantes === 1) {
        etiquetaTiempo = 'Mañana';
        badgeCorto = 'Mañana';
    } else if (diasFaltantes === 0) {
        etiquetaTiempo = 'Hoy';
        badgeCorto = 'Hoy';
    } else {
        var diasAtras = Math.abs(diasFaltantes);
        etiquetaTiempo = 'Hace ' + diasAtras + 'd';
        badgeCorto = '-' + diasAtras + 'd';
    }

    return {
        activo: true,
        diasFaltantes: diasFaltantes,
        fechaISO: fechaTarget,
        etiquetaTiempo: etiquetaTiempo,
        badgeCorto: badgeCorto,
        esAtrasado: diasFaltantes < 0,
        yaRecordadoHoy: item.ultimoRecordatorioWaISO === hoy,
        tipoDestino: info.tipoDestino
    };
}

var FINANZAS_COBRO_WA_ESTADO = {
    tarjetaId: '',
    contextoDirecto: null,
    incluirBs: false,
    camposVisibles: false,
    montoActualUsd: 0,
    campos: {
        bancoPago: false,
        cedula: false,
        telefono: false,
        numeroCuenta: false,
        correo: false,
        titular: false
    }
};

function _clonarCamposPagoCobroWA(src) {
    var s = (src && typeof src === 'object') ? src : {};
    return {
        bancoPago: Boolean(s.bancoPago),
        cedula: Boolean(s.cedula),
        telefono: Boolean(s.telefono),
        numeroCuenta: Boolean(s.numeroCuenta),
        correo: Boolean(s.correo),
        titular: Boolean(s.titular)
    };
}

function _resolverTarjetaPorIdCobroWA(tarjetaId) {
    if (!tarjetaId) return null;
    return asegurarArrayTarjetasFinanzas().find(function(t) { return t && t.id === tarjetaId; }) || null;
}

function construirCamposPorDefectoTarjetaCobroWA(tarjeta, preferenciaPrevia) {
    var base = _clonarCamposPagoCobroWA(null);
    if (!tarjeta) return base;
    var dp = normalizarDatosPagoTarjeta(tarjeta);
    var tienePrev = Boolean(
        preferenciaPrevia &&
        typeof preferenciaPrevia === 'object' &&
        ['bancoPago', 'cedula', 'telefono', 'numeroCuenta', 'correo', 'titular'].some(function(k) {
            return Boolean(preferenciaPrevia[k]) && Boolean(dp[k]);
        })
    );
    if (tienePrev) {
        Object.keys(base).forEach(function(k) {
            base[k] = Boolean(preferenciaPrevia[k]) && Boolean(dp[k]);
        });
        return base;
    }

    if (tarjeta.banco === 'binance') {
        base.correo = Boolean(dp.correo);
        base.numeroCuenta = Boolean(dp.numeroCuenta);
        base.titular = Boolean(dp.titular && !dp.correo && !dp.numeroCuenta);
        return base;
    }

    if (dp.telefono || dp.cedula) {
        base.bancoPago = Boolean(dp.bancoPago);
        base.cedula = Boolean(dp.cedula);
        base.telefono = Boolean(dp.telefono);
        if (dp.numeroCuenta && !dp.telefono) {
            base.numeroCuenta = true;
        }
        return base;
    }

    if (dp.numeroCuenta) {
        base.bancoPago = Boolean(dp.bancoPago);
        base.numeroCuenta = true;
        base.cedula = Boolean(dp.cedula);
        base.titular = Boolean(dp.titular);
        return base;
    }

    if (dp.correo) base.correo = true;
    if (dp.titular) base.titular = true;
    return base;
}

function construirBloquePagoTarjetaWhatsApp(tarjeta, camposOpt) {
    if (!tarjeta) return '';
    var dp = normalizarDatosPagoTarjeta(tarjeta);
    var c = camposOpt ? _clonarCamposPagoCobroWA(camposOpt) : construirCamposPorDefectoTarjetaCobroWA(tarjeta, null);
    var lineas = [];

    var bancoLimpio = _limpiarBancoPagoCobroWA(dp.bancoPago);
    if (c.bancoPago && bancoLimpio) lineas.push('• Banco: ' + bancoLimpio);
    if (c.numeroCuenta && dp.numeroCuenta) {
        var lblCuenta = (tarjeta.banco === 'binance') ? 'Pay ID Binance' : 'Cuenta';
        lineas.push('• ' + lblCuenta + ': ' + dp.numeroCuenta);
    }
    if (c.cedula && dp.cedula) lineas.push('• Cédula: ' + dp.cedula);
    if (c.telefono && dp.telefono) lineas.push('• Teléfono: ' + dp.telefono);
    if (c.correo && dp.correo) {
        var lblCorreo = (tarjeta.banco === 'binance') ? 'Correo Binance' : 'Correo';
        lineas.push('• ' + lblCorreo + ': ' + dp.correo);
    }
    if (c.titular && dp.titular) lineas.push('• Titular: ' + dp.titular);

    if (lineas.length === 0) return '';

    var titulo = '💳 Datos de pago:';
    if (c.telefono && !c.numeroCuenta && !c.correo) {
        titulo = '💳 Datos para Pago Móvil:';
    } else if (c.numeroCuenta && !c.telefono && tarjeta.banco !== 'binance') {
        titulo = '💳 Datos para transferencia:';
    } else if (tarjeta.banco === 'binance' && (c.correo || c.numeroCuenta) && !c.telefono) {
        titulo = '💳 Datos Binance:';
    }

    return titulo + '\n' + lineas.join('\n');
}

function aplicarBloquePagoEnTextoCobroWA(textoActual, bloquePago) {
    var base = String(textoActual || '')
        .replace(/\n{0,2}💳\s*Datos (?:para Pago M[óo]vil|para transferencia|para Transferencia|Binance|de pago):[\s\S]*$/i, '')
        .trimEnd();
    if (!bloquePago) return base;
    return base ? (base + '\n\n' + bloquePago) : bloquePago;
}

function construirMensajeCobroWhatsAppFinanzas(item, tono, opts) {
    if (!item) return '';
    opts = opts || {};
    var incluirBs = Boolean(opts.incluirBs);
    var tonoSel = (tono === 'cercano' || tono === 'formal' || tono === 'solo_datos') ? tono : 'cordial';

    if (item.modoDirecto) {
        var personaDir = String(typeof opts.personaOverride === 'string' ? opts.personaOverride : (item.persona || '')).trim();
        var saludoDir = personaDir ? (' ' + personaDir) : '';
        var montoDir = Number(item.monto) || 0;
        var conceptoDir = _limpiarConceptoCobroWA(String(item.concepto || '').trim(), false);
        var cuerpoDir = '';

        if (tonoSel === 'solo_datos') {
            if (montoDir > 0) {
                var montoSoloTxt = _formatearMontoNaturalCobroWA(montoDir, item, incluirBs);
                cuerpoDir = '¡Hola' + saludoDir + '! Por aquí te dejo los datos' +
                    (conceptoDir ? (' para lo de ' + conceptoDir) : '') +
                    ', son ' + montoSoloTxt + '.';
            } else {
                cuerpoDir = '¡Hola' + saludoDir + '! Te dejo por aquí mis datos de pago:';
            }
        } else if (montoDir > 0) {
            var montoDirTxt = _formatearMontoNaturalCobroWA(montoDir, item, incluirBs);
            var fechaDirTxt = (item.fechaISO && String(item.fechaISO).length >= 10)
                ? (' para el ' + formatearFechaLegibleCobroWA(String(item.fechaISO).slice(0, 10)))
                : '';
            var refDir = conceptoDir ? ('lo de ' + conceptoDir + ', de ' + montoDirTxt) : montoDirTxt;
            if (tonoSel === 'cercano') {
                cuerpoDir = '¡Hey' + saludoDir + '! 👋 ¿Todo bien? Te paso por aquí los datos de ' + refDir + fechaDirTxt + '. Apenas lo hagas me mandas el capture, ¡un abrazo!';
            } else if (tonoSel === 'formal') {
                cuerpoDir = 'Hola' + saludoDir + ', feliz día. Te comparto los datos para el pago correspondiente a ' + refDir + fechaDirTxt + '. Quedo atento por aquí apenas lo envíes, muchas gracias.';
            } else {
                cuerpoDir = '¡Hola' + saludoDir + '! ¿Cómo estás? 😊 Te dejo por aquí los datos para lo de ' + refDir + fechaDirTxt + '. Apenas lo hagas me avisas por favor. ¡Muchas gracias!';
            }
        } else {
            if (tonoSel === 'cercano') {
                cuerpoDir = '¡Hey' + saludoDir + '! 👋 Te dejo por aquí mis datos de pago para cuando los necesites. ¡Un abrazo!';
            } else if (tonoSel === 'formal') {
                cuerpoDir = 'Hola' + saludoDir + ', muy buen día. Te comparto mis datos bancarios para cuando realices el pago. Quedo atento por este medio, muchas gracias.';
            } else {
                cuerpoDir = '¡Hola' + saludoDir + '! ¿Cómo estás? 😊 Te dejo por aquí mis datos para realizar el pago. Apenas lo hagas me avisas por este medio. ¡Muchas gracias!';
            }
        }

        var tarjetaDirObj = opts.tarjeta || _resolverTarjetaPorIdCobroWA(opts.tarjetaId);
        if (tarjetaDirObj) {
            var bloqueDir = construirBloquePagoTarjetaWhatsApp(tarjetaDirObj, opts.camposPago);
            if (bloqueDir) cuerpoDir += '\n\n' + bloqueDir;
        }
        return cuerpoDir;
    }

    var hoyISO = obtenerHoyISOFinanzas();
    var infoOrig = clasificarOrigenIngreso(item);
    var esRec = esItemRecurrenteMensualReal(item, false);
    var hoyAnio = parseInt(hoyISO.slice(0, 4), 10);
    var hoyMes = parseInt(hoyISO.slice(5, 7), 10) - 1;
    var fechaISO = (opts.fechaISO && String(opts.fechaISO).length >= 10)
        ? String(opts.fechaISO).slice(0, 10)
        : resolverFechaEfectivaMovFinanzas(item, esRec, hoyAnio, hoyMes);
    var estado = evaluarEstadoCobroWhatsAppIngreso(item, fechaISO, infoOrig, hoyISO);
    var dias = estado ? estado.diasFaltantes : calcularDiasDiferenciaISOFinanzas(fechaISO, hoyISO);

    var datos = resolverDatosCobroPersonaIngreso(item);
    var persona = (typeof opts.personaOverride === 'string' ? opts.personaOverride : datos.personaDisplay).trim();
    var saludoPersona = persona ? (' ' + persona) : '';

    var montoUsd = Number(item.monto) || 0;
    var montoTxt = _formatearMontoNaturalCobroWA(montoUsd, item, incluirBs);

    var fechaLegible = formatearFechaLegibleCobroWA(fechaISO);
    var fraseFecha = 'este ' + fechaLegible;
    if (dias === 0) {
        fraseFecha = 'hoy ' + fechaLegible;
    } else if (dias === 1) {
        fraseFecha = 'mañana ' + fechaLegible;
    } else if (dias > 1) {
        fraseFecha = 'el ' + fechaLegible;
    } else if (dias === -1) {
        fraseFecha = 'ayer ' + fechaLegible;
    } else if (dias < -1) {
        fraseFecha = 'el ' + fechaLegible;
    }

    if (!tono && item.tonoCobroWaPreferido) {
        tonoSel = item.tonoCobroWaPreferido;
    }
    var concepto = datos.conceptoDisplay || 'este pago pendiente';

    var cuerpo = '';
    if (tonoSel === 'solo_datos') {
        cuerpo = '¡Hola' + saludoPersona + '! Por aquí te dejo los datos para lo de ' + concepto + ', son ' + montoTxt + ' para ' + fraseFecha + '.';
    } else if (tonoSel === 'cercano') {
        if (dias < 0) {
            cuerpo = '¡Hey' + saludoPersona + '! 👋 ¿Cómo va todo? Te paso el dato por aquí para cuadrar lo de ' + concepto + ', de ' + montoTxt + ' que había quedado para ' + fraseFecha + '. Apenas puedas me avisas sin problema.';
        } else {
            cuerpo = '¡Hey' + saludoPersona + '! 👋 ¿Todo bien? Te escribo rapidito por lo de ' + concepto + ', que son ' + montoTxt + ' para ' + fraseFecha + '. Apenas lo envíes me pasas el capture por aquí, ¡un abrazo!';
        }
    } else if (tonoSel === 'formal') {
        if (dias < 0) {
            cuerpo = 'Hola' + saludoPersona + ', buen día. Te saludo para recordar el pago pendiente de ' + concepto + ' por ' + montoTxt + ', pautado para ' + fraseFecha + '. Quedo atento por este medio apenas puedas completarlo, muchas gracias.';
        } else {
            cuerpo = 'Hola' + saludoPersona + ', muy buen día. Te comparto los datos para realizar el pago de ' + concepto + ' por ' + montoTxt + ', acordado para ' + fraseFecha + '. Quedo atento por aquí apenas lo envíes, muchas gracias.';
        }
    } else {
        if (dias < 0) {
            cuerpo = '¡Hola' + saludoPersona + '! ¿Cómo estás? 😊 Te escribo por lo de ' + concepto + ', que son ' + montoTxt + ' de ' + fraseFecha + '. Cuando tengas un chance me comentas cómo vamos con eso. ¡Muchas gracias!';
        } else {
            cuerpo = '¡Hola' + saludoPersona + '! ¿Cómo estás? 😊 Te escribo rapidito por lo de ' + concepto + ', son ' + montoTxt + ' para ' + fraseFecha + '. Apenas puedas me avisas por aquí. ¡Gracias y feliz día!';
        }
    }

    var tarjetaObj = opts.tarjeta || _resolverTarjetaPorIdCobroWA(opts.tarjetaId);
    if (tarjetaObj) {
        var bloquePago = construirBloquePagoTarjetaWhatsApp(tarjetaObj, opts.camposPago);
        if (bloquePago) {
            cuerpo += '\n\n' + bloquePago;
        }
    }
    return cuerpo;
}

function generarBotonCobroWhatsAppIngresoHTML(item, fechaEffIng, infoOrigen, hoyISO, mesClaveOpt) {
    if (!item || !item.id) return '';
    var hoyWa = (hoyISO && String(hoyISO).length >= 10) ? String(hoyISO).slice(0, 10) : obtenerHoyISOFinanzas();
    var mKeyBtn = (mesClaveOpt && /^\d{4}-\d{2}/.test(mesClaveOpt))
        ? mesClaveOpt.slice(0, 7)
        : ((fechaEffIng && String(fechaEffIng).length >= 7) ? String(fechaEffIng).slice(0, 7) : hoyWa.slice(0, 7));
    if (obtenerEstadoCobroIngresoEnMes(item, mKeyBtn).cobrado) return '';
    var estado = evaluarEstadoCobroWhatsAppIngreso(item, fechaEffIng, infoOrigen, hoyWa, mKeyBtn);

    if (estado && estado.activo) {
        var clsExtra = estado.yaRecordadoHoy ? ' is-sent-today' : (estado.esAtrasado ? ' is-overdue' : '');
        var textoBtn = estado.yaRecordadoHoy ? '✓ Recordado' : '💬 Cobrar WA';
        var badgeTxt = estado.yaRecordadoHoy ? 'Hoy' : estado.badgeCorto;
        var titleAttr = estado.yaRecordadoHoy
            ? ('Ya abriste el recordatorio hoy (' + estado.etiquetaTiempo + '). Haz clic para verlo o reenviarlo.')
            : ('Ventana activa (' + estado.etiquetaTiempo + '). Haz clic para enviar recordatorio y tus datos de pago por WhatsApp.');

        return '<button type="button" class="btn-cobro-wa-fin' + clsExtra + '" onclick="abrirModalCobroWhatsAppFinanzas(\'' + escaparHTML(item.id) + '\')" title="' + escaparHTML(titleAttr) + '">' +
            '<span>' + textoBtn + '</span>' +
            '<span class="fin-wa-pill-dias">' + escaparHTML(badgeTxt) + '</span>' +
        '</button>';
    }

    return '<button type="button" class="btn-cobro-wa-fin is-scheduled" onclick="abrirModalCobroWhatsAppFinanzas(\'' + escaparHTML(item.id) + '\')" title="Preparar cobro por WhatsApp con datos de tarjeta">' +
        '<span>💬 WA</span>' +
    '</button>';
}

function obtenerCobrosProximosWhatsAppFinanzas(fin) {
    var f = fin || (typeof APP_STATE === 'object' && APP_STATE && APP_STATE.finanzas) || DEFAULT_STATE.finanzas;
    var hoyISO = obtenerHoyISOFinanzas();
    var hoyAnio = parseInt(hoyISO.slice(0, 4), 10);
    var hoyMes = parseInt(hoyISO.slice(5, 7), 10) - 1;
    var hoyMesClave = hoyISO.slice(0, 7);
    var lista = [];

    (f.ingresos || []).forEach(function(item) {
        if (!item || !item.id) return;
        if (obtenerEstadoCobroIngresoEnMes(item, hoyMesClave).cobrado) return;
        var info = clasificarOrigenIngreso(item);
        if (info.tipoDestino !== 'aleatoria' && info.tipoDestino !== 'almacen') return;
        var esRec = esItemRecurrenteMensualReal(item, false);
        var fechaEff = resolverFechaEfectivaMovFinanzas(item, esRec, hoyAnio, hoyMes);
        var estado = evaluarEstadoCobroWhatsAppIngreso(item, fechaEff, info, hoyISO, hoyMesClave);
        if (!estado || estado.diasFaltantes < 0 || estado.diasFaltantes > 3) return;
        lista.push({
            item: item,
            estado: estado,
            tipoDestino: info.tipoDestino,
            datos: resolverDatosCobroPersonaIngreso(item)
        });
    });

    lista.sort(function(a, b) { return a.estado.diasFaltantes - b.estado.diasFaltantes; });
    return lista;
}

function ajustarAlturaTextareaWaCobro() {
    var ta = document.getElementById('modal-cobro-wa-textarea');
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.max(125, Math.min(340, ta.scrollHeight + 4)) + 'px';
}

function poblarSelectTarjetasCobroWA(preferidaId) {
    var sel = document.getElementById('modal-cobro-wa-tarjeta');
    if (!sel) return '';
    var tarjetas = asegurarArrayTarjetasFinanzas();
    var html = '<option value="">Sin adjuntar datos de pago</option>';
    tarjetas.forEach(function(t) {
        var tieneDp = tieneDatosPagoConfiguradosTarjeta(t);
        var tag = tieneDp ? ' · ✓' : ' · sin datos';
        html += '<option value="' + escaparHTML(t.id) + '">' + escaparHTML(construirTituloTarjeta(t) + tag) + '</option>';
    });
    sel.innerHTML = html;

    var elegida = '';
    if (preferidaId && tarjetas.some(function(t) { return t.id === preferidaId; })) {
        elegida = preferidaId;
    }
    sel.value = elegida;
    FINANZAS_COBRO_WA_ESTADO.tarjetaId = elegida;
    return elegida;
}

function togglePanelCamposCobroWA() {
    FINANZAS_COBRO_WA_ESTADO.camposVisibles = !FINANZAS_COBRO_WA_ESTADO.camposVisibles;
    renderizarEstadoMetodosPagoCobroWA();
}

function toggleIncluirBsCobroWA() {
    FINANZAS_COBRO_WA_ESTADO.incluirBs = !FINANZAS_COBRO_WA_ESTADO.incluirBs;
    _actualizarBotonBsCobroWA();
    regenerarMensajeCobroWhatsApp(true);
}

function _actualizarBotonBsCobroWA() {
    var btnBs = document.getElementById('btn-cobro-wa-incluir-bs');
    if (!btnBs) return;
    var monto = Number(FINANZAS_COBRO_WA_ESTADO.montoActualUsd) || 0;
    var tasa = (typeof leerCacheTasasBCV === 'function') ? (Number((leerCacheTasasBCV() || {}).usd) || 0) : 0;
    if (monto <= 0 || tasa <= 0) {
        btnBs.style.display = 'none';
        return;
    }
    btnBs.style.display = 'inline-flex';
    btnBs.classList.toggle('is-active', Boolean(FINANZAS_COBRO_WA_ESTADO.incluirBs));
    var bsVal = (monto * tasa).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    btnBs.textContent = FINANZAS_COBRO_WA_ESTADO.incluirBs ? ('✓ Bs. ' + bsVal) : ('💱 + Bs. ' + bsVal);
}

function renderizarEstadoMetodosPagoCobroWA() {
    var wrap = document.getElementById('modal-cobro-wa-metodos-wrap');
    var camposRow = document.getElementById('modal-cobro-wa-campos-row');
    var btnCampos = document.getElementById('btn-cobro-wa-toggle-campos');
    var previewEl = document.getElementById('modal-cobro-wa-datos-preview');
    var btnEdit = document.getElementById('btn-cobro-wa-editar-tarjeta');
    var t = _resolverTarjetaPorIdCobroWA(FINANZAS_COBRO_WA_ESTADO.tarjetaId);

    if (!t) {
        if (wrap) wrap.style.display = 'none';
        if (btnCampos) btnCampos.style.display = 'none';
        if (btnEdit) {
            btnEdit.textContent = asegurarArrayTarjetasFinanzas().length > 0 ? '⚙️ Configurar' : '➕ Tarjeta';
        }
        return;
    }

    if (wrap) wrap.style.display = 'block';
    if (btnEdit) btnEdit.textContent = '✏️ Editar';

    var dp = normalizarDatosPagoTarjeta(t);
    var c = FINANZAS_COBRO_WA_ESTADO.campos;

    var esPagoMovilActivo = Boolean(c.telefono && (c.bancoPago || c.cedula) && !c.numeroCuenta && !c.correo);
    var esTransferActivo = Boolean(c.numeroCuenta && !c.telefono && t.banco !== 'binance');
    var esBinanceActivo = Boolean((c.correo || (t.banco === 'binance' && c.numeroCuenta)) && !c.telefono);

    document.querySelectorAll('#modal-cobro-wa-metodos-row .fin-wa-metodo-pill[data-metodo-cobro-wa]').forEach(function(b) {
        var m = b.getAttribute('data-metodo-cobro-wa');
        var act = (m === 'pago_movil' && esPagoMovilActivo) ||
            (m === 'transferencia' && esTransferActivo) ||
            (m === 'binance' && esBinanceActivo);
        b.classList.toggle('is-active', act);
    });

    var activosCount = 0;
    document.querySelectorAll('#modal-cobro-wa-campos-row .fin-wa-campo-chip[data-campo-cobro-wa]').forEach(function(chip) {
        var campo = chip.getAttribute('data-campo-cobro-wa');
        var tieneValor = Boolean(dp[campo]);
        var activo = Boolean(c[campo]) && tieneValor;
        if (activo) activosCount++;
        chip.classList.toggle('is-active', activo);
        chip.classList.toggle('is-empty', !tieneValor);
        chip.title = tieneValor
            ? (dp[campo] + ' (toca para incluir u omitir)')
            : 'Sin configurar en esta tarjeta · toca para agregar';
    });

    var faltanDatos = !tieneDatosPagoConfiguradosTarjeta(t);
    if (btnCampos) {
        btnCampos.style.display = faltanDatos ? 'none' : 'inline-flex';
        btnCampos.classList.toggle('is-active', Boolean(FINANZAS_COBRO_WA_ESTADO.camposVisibles));
        btnCampos.textContent = '🎛️ Campos · ' + activosCount;
    }
    if (camposRow) {
        camposRow.style.display = (!faltanDatos && FINANZAS_COBRO_WA_ESTADO.camposVisibles) ? 'flex' : 'none';
    }

    if (previewEl) {
        if (faltanDatos) {
            previewEl.style.display = 'block';
            previewEl.className = 'fin-wa-datos-preview is-missing';
            previewEl.innerHTML = 'Esta tarjeta aún no tiene cuenta, cédula ni teléfono. <button type="button" onclick="editarTarjetaSeleccionadaDesdeCobroWA()" style="background:none;border:none;color:#fde68a;font-weight:800;text-decoration:underline;cursor:pointer;padding:0;font-size:11px;">Completar ahora →</button>';
        } else {
            previewEl.style.display = 'none';
        }
    }
}

function sincronizarBloquePagoEnTextareaCobroWA() {
    var ta = document.getElementById('modal-cobro-wa-textarea');
    if (!ta) return;
    var t = _resolverTarjetaPorIdCobroWA(FINANZAS_COBRO_WA_ESTADO.tarjetaId);
    var bloque = t ? construirBloquePagoTarjetaWhatsApp(t, FINANZAS_COBRO_WA_ESTADO.campos) : '';
    ta.value = aplicarBloquePagoEnTextoCobroWA(ta.value, bloque);
    ajustarAlturaTextareaWaCobro();
}

function alCambiarTarjetaCobroWA() {
    var sel = document.getElementById('modal-cobro-wa-tarjeta');
    var tarjetaId = sel ? String(sel.value || '').trim() : '';
    FINANZAS_COBRO_WA_ESTADO.tarjetaId = tarjetaId;
    var t = _resolverTarjetaPorIdCobroWA(tarjetaId);
    FINANZAS_COBRO_WA_ESTADO.campos = construirCamposPorDefectoTarjetaCobroWA(t, null);
    renderizarEstadoMetodosPagoCobroWA();
    sincronizarBloquePagoEnTextareaCobroWA();
}

function seleccionarMetodoPagoCobroWA(metodo) {
    var t = _resolverTarjetaPorIdCobroWA(FINANZAS_COBRO_WA_ESTADO.tarjetaId);
    if (!t) return;
    var dp = normalizarDatosPagoTarjeta(t);

    if (metodo === 'pago_movil') {
        if (!dp.telefono && !dp.cedula) {
            if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('Completa tu cédula y teléfono en la tarjeta', '⚠️');
            abrirModalTarjeta(t.id, true);
            return;
        }
        FINANZAS_COBRO_WA_ESTADO.campos = {
            bancoPago: Boolean(dp.bancoPago),
            cedula: Boolean(dp.cedula),
            telefono: Boolean(dp.telefono),
            numeroCuenta: false,
            correo: false,
            titular: false
        };
    } else if (metodo === 'transferencia') {
        if (!dp.numeroCuenta) {
            if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('Agrega primero el número de cuenta afiliado a esta tarjeta', '⚠️');
            abrirModalTarjeta(t.id, true);
            return;
        }
        FINANZAS_COBRO_WA_ESTADO.campos = {
            bancoPago: Boolean(dp.bancoPago),
            cedula: Boolean(dp.cedula),
            telefono: false,
            numeroCuenta: true,
            correo: false,
            titular: Boolean(dp.titular)
        };
    } else if (metodo === 'binance') {
        if (!dp.correo && !(t.banco === 'binance' && dp.numeroCuenta)) {
            if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('Agrega primero el correo o Binance Pay ID en la tarjeta', '⚠️');
            abrirModalTarjeta(t.id, true);
            return;
        }
        FINANZAS_COBRO_WA_ESTADO.campos = {
            bancoPago: false,
            cedula: false,
            telefono: false,
            numeroCuenta: Boolean(t.banco === 'binance' && dp.numeroCuenta),
            correo: Boolean(dp.correo),
            titular: Boolean(dp.titular)
        };
    }

    renderizarEstadoMetodosPagoCobroWA();
    sincronizarBloquePagoEnTextareaCobroWA();
}

function toggleCampoPagoCobroWA(campo) {
    var t = _resolverTarjetaPorIdCobroWA(FINANZAS_COBRO_WA_ESTADO.tarjetaId);
    if (!t || !campo) return;
    var dp = normalizarDatosPagoTarjeta(t);
    if (!dp[campo]) {
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Ese dato aún no está guardado en ' + construirTituloTarjeta(t) + ' · agrégalo aquí', '✏️');
        }
        abrirModalTarjeta(t.id, true);
        return;
    }
    FINANZAS_COBRO_WA_ESTADO.campos[campo] = !Boolean(FINANZAS_COBRO_WA_ESTADO.campos[campo]);
    renderizarEstadoMetodosPagoCobroWA();
    sincronizarBloquePagoEnTextareaCobroWA();
}

function editarTarjetaSeleccionadaDesdeCobroWA() {
    var tid = FINANZAS_COBRO_WA_ESTADO.tarjetaId;
    if (tid && _resolverTarjetaPorIdCobroWA(tid)) {
        abrirModalTarjeta(tid, true);
        return;
    }
    var tarjetas = asegurarArrayTarjetasFinanzas();
    if (tarjetas.length > 0) {
        abrirModalTarjeta(tarjetas[0].id, true);
    } else {
        abrirModalTarjeta(null, true);
    }
}

function sincronizarTarjetaGuardadaEnModalCobroWA(tarjetaId) {
    var modal = document.getElementById('modal-enviar-cobro-whatsapp-finanzas');
    if (!modal || modal.style.display !== 'flex') return;
    var tid = poblarSelectTarjetasCobroWA(tarjetaId);
    var t = _resolverTarjetaPorIdCobroWA(tid);
    FINANZAS_COBRO_WA_ESTADO.campos = construirCamposPorDefectoTarjetaCobroWA(t, FINANZAS_COBRO_WA_ESTADO.campos);
    renderizarEstadoMetodosPagoCobroWA();
    sincronizarBloquePagoEnTextareaCobroWA();
}

function abrirModalCobroWhatsAppFinanzas(ingresoIdOConfig) {
    var modal = document.getElementById('modal-enviar-cobro-whatsapp-finanzas');
    if (!modal) return;
    if (typeof poblarDatalistPersonasFinanzas === 'function') poblarDatalistPersonasFinanzas();

    var esConfigDirecto = !!(ingresoIdOConfig && typeof ingresoIdOConfig === 'object');
    var item = null;
    if (!esConfigDirecto) {
        var ingresoId = String(ingresoIdOConfig || '').trim();
        if (!ingresoId || !APP_STATE || !APP_STATE.finanzas || !Array.isArray(APP_STATE.finanzas.ingresos)) return;
        item = APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === ingresoId; });
        if (!item) return;
    }

    var inId = document.getElementById('modal-cobro-wa-ingreso-id');
    var inPers = document.getElementById('modal-cobro-wa-persona');
    var inTel = document.getElementById('modal-cobro-wa-telefono');
    var inTono = document.getElementById('modal-cobro-wa-tono');
    var resumenEl = document.getElementById('modal-cobro-wa-resumen-ctx');
    var badgeEl = document.getElementById('modal-cobro-wa-card-badge');
    var ta = document.getElementById('modal-cobro-wa-textarea');
    var btnCopy = document.getElementById('btn-cobro-wa-card-copy');
    var cardEl = document.getElementById('card-cobro-wa-msg');

    FINANZAS_COBRO_WA_ESTADO.camposVisibles = false;
    var tonoDef = 'cordial';
    var fechaEff = obtenerHoyISOFinanzas();
    var personaRaw = '';
    var personaDisplay = '';
    var telefonoRaw = '';
    var prefTarjetaId = '';
    var camposPrevios = null;
    var ctxObj = null;

    if (esConfigDirecto) {
        FINANZAS_COBRO_WA_ESTADO.contextoDirecto = {
            modoDirecto: true,
            persona: String(ingresoIdOConfig.persona || '').trim(),
            telefono: String(ingresoIdOConfig.telefono || '').trim(),
            concepto: String(ingresoIdOConfig.concepto || '').trim(),
            monto: Number(ingresoIdOConfig.monto) || 0,
            fechaISO: String(ingresoIdOConfig.fechaISO || '').trim()
        };
        ctxObj = FINANZAS_COBRO_WA_ESTADO.contextoDirecto;
        FINANZAS_COBRO_WA_ESTADO.montoActualUsd = ctxObj.monto;
        FINANZAS_COBRO_WA_ESTADO.incluirBs = Boolean(ingresoIdOConfig.incluirBs);
        personaRaw = ctxObj.persona;
        personaDisplay = ctxObj.persona;
        telefonoRaw = ctxObj.telefono || (personaRaw ? buscarTelefonoPersonaEnMonarca(personaRaw) : '');
        prefTarjetaId = String(ingresoIdOConfig.tarjetaId || (APP_STATE && APP_STATE.finanzas && APP_STATE.finanzas.ultimaTarjetaCobroWaId) || '');
        if (!prefTarjetaId) {
            var listaTrj = asegurarArrayTarjetasFinanzas();
            var firstConDatos = listaTrj.find(function(t) { return tieneDatosPagoConfiguradosTarjeta(t); });
            if (firstConDatos) prefTarjetaId = firstConDatos.id;
        }
        if (inId) inId.value = '';
    } else {
        FINANZAS_COBRO_WA_ESTADO.contextoDirecto = null;
        var infoOrig = clasificarOrigenIngreso(item);
        var hoyISO = obtenerHoyISOFinanzas();
        var hoyAnio = parseInt(hoyISO.slice(0, 4), 10);
        var hoyMes = parseInt(hoyISO.slice(5, 7), 10) - 1;
        fechaEff = resolverFechaEfectivaMovFinanzas(item, esItemRecurrenteMensualReal(item, false), hoyAnio, hoyMes);
        var estado = evaluarEstadoCobroWhatsAppIngreso(item, fechaEff, infoOrig, hoyISO);
        var datos = resolverDatosCobroPersonaIngreso(item);
        FINANZAS_COBRO_WA_ESTADO.montoActualUsd = Number(item.monto) || 0;
        FINANZAS_COBRO_WA_ESTADO.incluirBs = Boolean(item.incluirBsCobroWa);
        tonoDef = item.tonoCobroWaPreferido || 'cordial';
        personaRaw = datos.personaRaw || '';
        personaDisplay = datos.personaDisplay || '';
        telefonoRaw = datos.telefonoRaw || '';
        prefTarjetaId = item.tarjetaCobroWaId || (APP_STATE && APP_STATE.finanzas && APP_STATE.finanzas.ultimaTarjetaCobroWaId) || '';
        if (!prefTarjetaId) {
            var listaTrjIng = asegurarArrayTarjetasFinanzas();
            var firstConDatosIng = listaTrjIng.find(function(t) { return tieneDatosPagoConfiguradosTarjeta(t); });
            if (firstConDatosIng) prefTarjetaId = firstConDatosIng.id;
        }
        camposPrevios = item.camposPagoCobroWa || null;
        if (inId) inId.value = item.id;
        ctxObj = { infoOrig: infoOrig, estado: estado, datos: datos };
    }

    if (inPers) inPers.value = personaRaw;
    if (inTel) inTel.value = telefonoRaw;
    if (inTono) inTono.value = tonoDef;

    if (cardEl) cardEl.classList.remove('is-copied');
    if (btnCopy) {
        btnCopy.classList.remove('is-copied');
        btnCopy.textContent = '📋 Copiar';
    }

    var elegidaId = poblarSelectTarjetasCobroWA(prefTarjetaId);
    var tarjetaSel = _resolverTarjetaPorIdCobroWA(elegidaId);
    FINANZAS_COBRO_WA_ESTADO.campos = construirCamposPorDefectoTarjetaCobroWA(tarjetaSel, camposPrevios);
    if (esConfigDirecto && ingresoIdOConfig.metodoPago && typeof seleccionarMetodoPagoCobroWA === 'function' && tarjetaSel) {
        var metSolicitado = String(ingresoIdOConfig.metodoPago);
        renderizarEstadoMetodosPagoCobroWA();
        seleccionarMetodoPagoCobroWA(metSolicitado);
    } else {
        renderizarEstadoMetodosPagoCobroWA();
    }
    _actualizarBotonBsCobroWA();

    if (esConfigDirecto) {
        var titTarj = tarjetaSel ? construirTituloTarjeta(tarjetaSel) : 'Datos de pago';
        var mStrDir = ctxObj.monto > 0 ? (' · ' + _formatearMontoNaturalCobroWA(ctxObj.monto, ctxObj, false)) : '';
        if (resumenEl) {
            resumenEl.textContent = (personaDisplay ? (personaDisplay + ' · ') : '') + (_limpiarConceptoCobroWA(ctxObj.concepto, false) || titTarj) + mStrDir;
        }
        if (badgeEl) {
            badgeEl.textContent = ctxObj.monto > 0 ? '💳 Cobro directo' : '💳 Mis datos';
        }
    } else {
        var montoStr = _formatearMontoNaturalCobroWA(Number(item.monto) || 0, item, false) || '$0';
        var etiquetaT = ctxObj.estado ? ctxObj.estado.etiquetaTiempo : formatearFechaLegibleCobroWA(fechaEff);
        if (resumenEl) {
            resumenEl.textContent = (personaDisplay || ctxObj.datos.conceptoDisplay || 'Cobro') + ' · ' + montoStr + ' · ' + formatearFechaLegibleCobroWA(fechaEff);
        }
        if (badgeEl) {
            badgeEl.textContent = (ctxObj.infoOrig.tipoDestino === 'almacen' ? '🏪 Almacén · ' : (ctxObj.infoOrig.tipoDestino === 'aleatoria' ? '⚡ Aleatorio · ' : '💵 Fijo · ')) + etiquetaT;
        }
    }

    document.querySelectorAll('#modal-enviar-cobro-whatsapp-finanzas .fin-wa-tone-btn[data-tono-wa]').forEach(function(b) {
        b.classList.toggle('is-active', b.getAttribute('data-tono-wa') === tonoDef);
    });

    if (ta) {
        var msgCustomPrev = (!esConfigDirecto && item.mensajeCobroPersonalizado) ? String(item.mensajeCobroPersonalizado).trim() : '';
        if (msgCustomPrev && !_esMensajePlantillaViejaCobroWA(msgCustomPrev)) {
            ta.value = msgCustomPrev;
            if (tarjetaSel) {
                var bloque = construirBloquePagoTarjetaWhatsApp(tarjetaSel, FINANZAS_COBRO_WA_ESTADO.campos);
                if (bloque && !/💳\s*Datos/i.test(ta.value)) {
                    ta.value = aplicarBloquePagoEnTextoCobroWA(ta.value, bloque);
                }
            }
        } else {
            ta.value = construirMensajeCobroWhatsAppFinanzas(esConfigDirecto ? ctxObj : item, tonoDef, {
                fechaISO: esConfigDirecto ? ctxObj.fechaISO : fechaEff,
                personaOverride: personaRaw,
                tarjeta: tarjetaSel,
                camposPago: FINANZAS_COBRO_WA_ESTADO.campos,
                incluirBs: FINANZAS_COBRO_WA_ESTADO.incluirBs
            });
        }
    }

    modal.style.display = 'flex';
    document.body.classList.add('modal-open');
    setTimeout(ajustarAlturaTextareaWaCobro, 30);
}

function abrirEnvioDatosTarjetaWhatsApp(tarjetaId, opts) {
    opts = opts || {};
    var t = _resolverTarjetaPorIdCobroWA(tarjetaId);
    if (!t) {
        abrirModalTarjeta(null, true);
        return;
    }
    if (!tieneDatosPagoConfiguradosTarjeta(t)) {
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Completa primero tu cuenta, cédula o teléfono en ' + construirTituloTarjeta(t), '✏️');
        }
        abrirModalTarjeta(t.id, true);
        return;
    }
    abrirModalCobroWhatsAppFinanzas({
        modo: 'directo',
        tarjetaId: t.id,
        metodoPago: opts.metodoPago || '',
        persona: opts.persona || '',
        telefono: opts.telefono || '',
        concepto: opts.concepto || '',
        monto: opts.monto || 0,
        fechaISO: opts.fechaISO || ''
    });
}

function cerrarModalCobroWhatsAppFinanzas() {
    var modal = document.getElementById('modal-enviar-cobro-whatsapp-finanzas');
    if (modal) modal.style.display = 'none';
    document.body.classList.remove('modal-open');
}

function seleccionarTonoCobroWhatsApp(tono) {
    var t = (tono === 'cercano' || tono === 'formal' || tono === 'solo_datos') ? tono : 'cordial';
    var inTono = document.getElementById('modal-cobro-wa-tono');
    if (inTono) inTono.value = t;
    document.querySelectorAll('#modal-enviar-cobro-whatsapp-finanzas .fin-wa-tone-btn[data-tono-wa]').forEach(function(b) {
        b.classList.toggle('is-active', b.getAttribute('data-tono-wa') === t);
    });
    regenerarMensajeCobroWhatsApp(true);
}

function _sincronizarTelefonoAgendaPersonaSiFalta(nombrePersona, telefono) {
    var nom = String(nombrePersona || '').trim().toLowerCase();
    var tel = String(telefono || '').trim();
    if (!nom || !tel || !APP_STATE || !Array.isArray(APP_STATE.agendaPersonas)) return;
    APP_STATE.agendaPersonas.forEach(function(p) {
        if (!p || !p.nombre) return;
        if (String(p.nombre).trim().toLowerCase() === nom && !String(p.telefono || p.whatsapp || '').trim()) {
            p.telefono = tel;
            p.fechaActualizacion = Date.now();
        }
    });
}

function regenerarMensajeCobroWhatsApp(forzarSobrePersonalizado) {
    var inId = document.getElementById('modal-cobro-wa-ingreso-id');
    var id = inId ? inId.value.trim() : '';
    var item = (id && APP_STATE && APP_STATE.finanzas && Array.isArray(APP_STATE.finanzas.ingresos))
        ? APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === id; })
        : null;
    var ctxDir = !item ? FINANZAS_COBRO_WA_ESTADO.contextoDirecto : null;
    if (!item && !ctxDir) return;

    var inPers = document.getElementById('modal-cobro-wa-persona');
    var inTel = document.getElementById('modal-cobro-wa-telefono');
    var inTono = document.getElementById('modal-cobro-wa-tono');
    var ta = document.getElementById('modal-cobro-wa-textarea');
    var personaVal = inPers ? inPers.value.trim() : '';

    if (inTel && !inTel.value.trim() && personaVal) {
        var telAuto = buscarTelefonoPersonaEnMonarca(personaVal);
        if (telAuto) inTel.value = telAuto;
    }

    if (item && !forzarSobrePersonalizado && item.mensajeCobroPersonalizado && String(item.mensajeCobroPersonalizado).trim() && !_esMensajePlantillaViejaCobroWA(item.mensajeCobroPersonalizado)) {
        return;
    }

    var tono = inTono ? inTono.value : 'cordial';
    var tarjetaSel = _resolverTarjetaPorIdCobroWA(FINANZAS_COBRO_WA_ESTADO.tarjetaId);
    if (ta) {
        ta.value = construirMensajeCobroWhatsAppFinanzas(item || ctxDir, tono, {
            personaOverride: personaVal,
            tarjeta: tarjetaSel,
            camposPago: FINANZAS_COBRO_WA_ESTADO.campos,
            incluirBs: FINANZAS_COBRO_WA_ESTADO.incluirBs
        });
        ajustarAlturaTextareaWaCobro();
    }
}

function guardarDatosYMensajeCobroWhatsApp(silencioso) {
    var inId = document.getElementById('modal-cobro-wa-ingreso-id');
    var id = inId ? inId.value.trim() : '';
    var inPers = document.getElementById('modal-cobro-wa-persona');
    var inTel = document.getElementById('modal-cobro-wa-telefono');
    var inTono = document.getElementById('modal-cobro-wa-tono');
    var ta = document.getElementById('modal-cobro-wa-textarea');

    var persona = inPers ? inPers.value.trim() : '';
    var tel = inTel ? inTel.value.trim() : '';
    var tono = inTono ? inTono.value : 'cordial';
    var msg = ta ? ta.value.trim() : '';

    if (!id) {
        if (APP_STATE && APP_STATE.finanzas && FINANZAS_COBRO_WA_ESTADO.tarjetaId) {
            APP_STATE.finanzas.ultimaTarjetaCobroWaId = FINANZAS_COBRO_WA_ESTADO.tarjetaId;
        }
        _sincronizarTelefonoAgendaPersonaSiFalta(persona, tel);
        if (typeof MonarcaDB !== 'undefined' && typeof MonarcaDB.save === 'function') {
            MonarcaDB.save(APP_STATE);
        }
        if (!silencioso && typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Datos de contacto y método guardados', '💾');
        }
        return FINANZAS_COBRO_WA_ESTADO.contextoDirecto || null;
    }

    if (!APP_STATE || !APP_STATE.finanzas || !Array.isArray(APP_STATE.finanzas.ingresos)) return null;
    var item = APP_STATE.finanzas.ingresos.find(function(x) { return x && x.id === id; });
    if (!item) return null;

    if (persona) {
        item.personaCobro = persona;
        if (item.esCobroPrestamo) item.personaPrestamo = persona;
    }
    if (tel !== item.telefonoCobro) {
        item.telefonoCobro = tel;
    }
    item.tonoCobroWaPreferido = tono;
    item.incluirBsCobroWa = Boolean(FINANZAS_COBRO_WA_ESTADO.incluirBs);
    item.tarjetaCobroWaId = FINANZAS_COBRO_WA_ESTADO.tarjetaId || '';
    item.camposPagoCobroWa = _clonarCamposPagoCobroWA(FINANZAS_COBRO_WA_ESTADO.campos);
    if (item.tarjetaCobroWaId) {
        APP_STATE.finanzas.ultimaTarjetaCobroWaId = item.tarjetaCobroWaId;
    }
    if (msg) {
        item.mensajeCobroPersonalizado = msg;
    }
    item.fechaActualizacion = Date.now();

    _sincronizarTelefonoAgendaPersonaSiFalta(persona, tel);

    if (item.prestamoGastoId && Array.isArray(APP_STATE.finanzas.gastos) && tel) {
        var gPres = APP_STATE.finanzas.gastos.find(function(g) { return g && g.id === item.prestamoGastoId; });
        if (gPres) {
            gPres.telefonoPrestamo = tel;
            gPres.fechaActualizacion = Date.now();
        }
    }
    if (item.ventaId && APP_STATE.inventario && Array.isArray(APP_STATE.inventario.ventas) && tel) {
        var vObj = APP_STATE.inventario.ventas.find(function(v) { return v && v.id === item.ventaId; });
        if (vObj) vObj.telefonoCliente = tel;
    }

    if (typeof MonarcaDB !== 'undefined' && typeof MonarcaDB.save === 'function') {
        MonarcaDB.save(APP_STATE);
    }

    if (!silencioso && typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Contacto y mensaje de cobro guardados', '💾');
    }
    return item;
}

function copiarMensajeCobroWhatsAppFinanzas() {
    var ta = document.getElementById('modal-cobro-wa-textarea');
    var txt = ta ? ta.value.trim() : '';
    if (!txt) {
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('Escribe un mensaje antes de copiar', '⚠️');
        return;
    }
    guardarDatosYMensajeCobroWhatsApp(true);

    var doneUI = function() {
        var cardEl = document.getElementById('card-cobro-wa-msg');
        var btnCopy = document.getElementById('btn-cobro-wa-card-copy');
        if (cardEl) cardEl.classList.add('is-copied');
        if (btnCopy) {
            btnCopy.classList.add('is-copied');
            btnCopy.textContent = '✓ Copiado';
        }
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Mensaje copiado al portapapeles', '📋');
        }
    };

    copiarTextoPortapapelesSeguro(txt).then(function(ok) {
        if (!ok && ta) {
            ta.select();
            try { document.execCommand('copy'); } catch (e) {}
        }
        doneUI();
    });
}

function enviarCobroPorWhatsAppFinanzas() {
    var ta = document.getElementById('modal-cobro-wa-textarea');
    var inTel = document.getElementById('modal-cobro-wa-telefono');
    var msg = ta ? ta.value.trim() : '';
    if (!msg) {
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('El mensaje no puede estar vacío', '⚠️');
        return;
    }

    var item = guardarDatosYMensajeCobroWhatsApp(true);
    var hoyISO = obtenerHoyISOFinanzas();
    if (item && !item.modoDirecto && item.id) {
        item.ultimoRecordatorioWaISO = hoyISO;
        item.fechaActualizacion = Date.now();
        if (typeof MonarcaDB !== 'undefined' && typeof MonarcaDB.save === 'function') {
            MonarcaDB.save(APP_STATE);
        }
    }

    var telLimpio = limpiarTelefonoWhatsAppFinanzas(inTel ? inTel.value : '');
    var baseUrl = telLimpio ? ('https://wa.me/' + telLimpio) : 'https://wa.me/';
    var url = baseUrl + '?text=' + encodeURIComponent(msg);

    copiarTextoPortapapelesSeguro(msg);

    window.open(url, '_blank', 'noopener');
    cerrarModalCobroWhatsAppFinanzas();
    if (typeof renderizarFinanzas === 'function' && APP_STATE && APP_STATE.finanzas) {
        renderizarFinanzas(APP_STATE.finanzas);
    }
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(telLimpio ? 'Abriendo chat de WhatsApp con tu mensaje' : 'Abriendo WhatsApp para elegir contacto', '💬');
    }
}

async function pulirMensajeCobroConIAFinanzas() {
    if (typeof window.pulirTextoRapidoGeminiIA !== 'function') {
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('El módulo de Emily IA no está cargado', '⚠️');
        return;
    }
    var btn = document.getElementById('btn-cobro-wa-pulir-ia');
    var ta = document.getElementById('modal-cobro-wa-textarea');
    var inPers = document.getElementById('modal-cobro-wa-persona');
    var inTono = document.getElementById('modal-cobro-wa-tono');
    var resumenEl = document.getElementById('modal-cobro-wa-resumen-ctx');

    var baseTxt = ta ? ta.value.trim() : '';
    if (!baseTxt) return;
    var tono = inTono ? inTono.value : 'cordial';
    var persona = inPers ? inPers.value.trim() : '';
    var ctx = resumenEl ? resumenEl.textContent : '';

    var txtOrigBtn = btn ? btn.textContent : '✨ Emily IA';
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ Pulir...';
    }

    try {
        var sys = 'Eres experta en mensajes naturales y cotidianos de WhatsApp en español venezolano/latino. Devuelve ÚNICAMENTE el mensaje listo para enviar, sin comillas ni explicaciones. Reglas estrictas: NUNCA uses paréntesis ni corchetes en el texto, escribe "Cédula:" y nunca "Cédula / RIF:", evita expresiones robóticas como "USD", "atento(a)" o "(en X días)".';
        var prompt = 'Haz más natural, humano y directo este mensaje de WhatsApp manteniendo exactamente los montos, fecha, concepto, datos bancarios y el estilo "' + tono + '"' +
            (persona ? (' para "' + persona + '"') : '') +
            (ctx ? (', contexto: ' + ctx) : '') +
            ':\n\n' + baseTxt;

        var mejorado = await window.pulirTextoRapidoGeminiIA(sys, prompt);
        if (mejorado && ta) {
            ta.value = mejorado.replace(/^["']|["']$/g, '').trim();
            ajustarAlturaTextareaWaCobro();
            if (typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca('Mensaje mejorado con Emily IA', '✨');
            }
        }
    } catch (err) {
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca((err && err.message) ? err.message : 'No se pudo conectar con Emily IA', '⚠️');
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = txtOrigBtn;
        }
    }
}

if (typeof window !== 'undefined') {
    window.normalizarDatosPagoTarjeta = normalizarDatosPagoTarjeta;
    window.tieneDatosPagoConfiguradosTarjeta = tieneDatosPagoConfiguradosTarjeta;
    window.copiarTextoPortapapelesSeguro = copiarTextoPortapapelesSeguro;
    window.copiarDatosPagoTarjetaFinanzas = copiarDatosPagoTarjetaFinanzas;
    window.abrirEnvioDatosTarjetaWhatsApp = abrirEnvioDatosTarjetaWhatsApp;
    window.construirBloquePagoTarjetaWhatsApp = construirBloquePagoTarjetaWhatsApp;
    window.aplicarBloquePagoEnTextoCobroWA = aplicarBloquePagoEnTextoCobroWA;
    window.alCambiarTarjetaCobroWA = alCambiarTarjetaCobroWA;
    window.seleccionarMetodoPagoCobroWA = seleccionarMetodoPagoCobroWA;
    window.toggleCampoPagoCobroWA = toggleCampoPagoCobroWA;
    window.togglePanelCamposCobroWA = togglePanelCamposCobroWA;
    window.toggleIncluirBsCobroWA = toggleIncluirBsCobroWA;
    window.editarTarjetaSeleccionadaDesdeCobroWA = editarTarjetaSeleccionadaDesdeCobroWA;
    window.sincronizarTarjetaGuardadaEnModalCobroWA = sincronizarTarjetaGuardadaEnModalCobroWA;
    window.limpiarTelefonoWhatsAppFinanzas = limpiarTelefonoWhatsAppFinanzas;
    window.buscarTelefonoPersonaEnMonarca = buscarTelefonoPersonaEnMonarca;
    window.resolverDatosCobroPersonaIngreso = resolverDatosCobroPersonaIngreso;
    window.evaluarEstadoCobroWhatsAppIngreso = evaluarEstadoCobroWhatsAppIngreso;
    window.construirMensajeCobroWhatsAppFinanzas = construirMensajeCobroWhatsAppFinanzas;
    window.generarBotonCobroWhatsAppIngresoHTML = generarBotonCobroWhatsAppIngresoHTML;
    window.obtenerCobrosProximosWhatsAppFinanzas = obtenerCobrosProximosWhatsAppFinanzas;
    window.ajustarAlturaTextareaWaCobro = ajustarAlturaTextareaWaCobro;
    window.abrirModalCobroWhatsAppFinanzas = abrirModalCobroWhatsAppFinanzas;
    window.cerrarModalCobroWhatsAppFinanzas = cerrarModalCobroWhatsAppFinanzas;
    window.seleccionarTonoCobroWhatsApp = seleccionarTonoCobroWhatsApp;
    window.regenerarMensajeCobroWhatsApp = regenerarMensajeCobroWhatsApp;
    window.guardarDatosYMensajeCobroWhatsApp = guardarDatosYMensajeCobroWhatsApp;
    window.copiarMensajeCobroWhatsAppFinanzas = copiarMensajeCobroWhatsAppFinanzas;
    window.enviarCobroPorWhatsAppFinanzas = enviarCobroPorWhatsAppFinanzas;
    window.pulirMensajeCobroConIAFinanzas = pulirMensajeCobroConIAFinanzas;
}

// ============================================================================
// HISTORIAL EXPANDIBLE DE TARJETAS + CONSEJERO FINANCIERO IA (v12.22)
// ============================================================================

window._TARJETAS_HIST_EXPANDED = window._TARJETAS_HIST_EXPANDED || {};
function toggleHistorialCompletoTarjeta(tarjetaId) {
    if (!tarjetaId) return;
    window._TARJETAS_HIST_EXPANDED[tarjetaId] = !window._TARJETAS_HIST_EXPANDED[tarjetaId];
    if (typeof renderizarTarjetasFinanzas === 'function') renderizarTarjetasFinanzas();
}
window.toggleHistorialCompletoTarjeta = toggleHistorialCompletoTarjeta;

var _FIN_IA_MSGS = [];
var _FIN_IA_LOADING = false;

function _construirContextoRealFinanzasIA() {
    var fin = (APP_STATE && APP_STATE.finanzas) ? APP_STATE.finanzas : {};
    var cache = (typeof leerCacheTasasBCV === 'function') ? (leerCacheTasasBCV() || {}) : {};
    var tasaBcv = Number(cache.usd || cache.bcv || 0);
    var tarjetas = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];

    var cuentasTxt = tarjetas.map(function(t) {
        var est = (typeof calcularEstadoTarjetaEnVivo === 'function') ? calcularEstadoTarjetaEnVivo(t, cache) : {};
        var nom = (typeof construirTituloTarjeta === 'function') ? construirTituloTarjeta(t) : (t.alias || t.banco || 'Cuenta');
        if (est.monedaBase === 'USD') {
            return '- ' + nom + ': $' + (Number(est.saldoUsd) || 0).toFixed(2) + ' USDT';
        }
        return '- ' + nom + ': Bs. ' + (Number(est.saldoBs) || 0).toFixed(2) + ' (≈ $' + (Number(est.valorActualUsd) || 0).toFixed(2) + ' USD)';
    });

    var cobrosPend = (fin.ingresos || []).filter(function(i) { return i && !i.cobrado; }).map(function(i) {
        return '- ' + (i.fuente || 'Ingreso') + ': +$' + (Number(i.monto) || 0).toFixed(2) + ' (' + (i.fecha || ('Día ' + (i.dia || '?'))) + ')';
    });

    var pagosPend = (fin.gastos || []).filter(function(g) { return g && !g.pagado; }).map(function(g) {
        var rest = Math.max(0, (Number(g.monto) || 0) - (Number(g.montoAbonado) || 0));
        return '- ' + (_obtenerTituloDetalleGastoPlan(g).titulo) + ': -$' + rest.toFixed(2) + ' (' + (g.fecha || ('Día ' + (g.dia || '?'))) + ')';
    });

    var deudasAct = (fin.deudas || []).filter(function(d) { return d && !d.pagada; }).map(function(d) {
        var prox = Array.isArray(d.cuotas) ? d.cuotas.find(function(c) { return c && !c.pagada; }) : null;
        return '- ' + (d.nombre || 'Deuda') + ': restante $' + (Number(d.montoRestante) || 0).toFixed(2) +
            (prox ? (' (Próx cuota: $' + Number(prox.monto).toFixed(2) + ' el ' + (prox.fecha || '?') + ')') : ' (a tu ritmo)');
    });

    var hoyStr = new Date().toISOString().split('T')[0];
    var ctx = 'Fecha de hoy: ' + hoyStr + '\n' +
        'Tasa BCV actual: ' + (tasaBcv > 0 ? (tasaBcv.toFixed(2) + ' Bs/$') : 'No disponible') + '\n\n' +
        'CUENTAS Y TARJETAS EN TIEMPO REAL:\n' + (cuentasTxt.length ? cuentasTxt.join('\n') : '- Sin tarjetas registradas') + '\n\n' +
        'COBROS PENDIENTES:\n' + (cobrosPend.length ? cobrosPend.join('\n') : '- Ninguno') + '\n\n' +
        'PAGOS PROGRAMADOS PENDIENTES:\n' + (pagosPend.length ? pagosPend.join('\n') : '- Ninguno') + '\n\n' +
        'DEUDAS Y CUOTAS ACTIVAS:\n' + (deudasAct.length ? deudasAct.join('\n') : '- Ninguna') + '\n\n' +
        'CONVERSACIÓN:\n' + _FIN_IA_MSGS.slice(-10).map(function(m) {
            return (m.role === 'user' ? 'USUARIO: ' : 'CONSEJERO: ') + m.text;
        }).join('\n');
    return ctx;
}

function _renderChatConsejeroFinanzasIA() {
    var body = document.getElementById('fin-ia-chat-body');
    var st = document.getElementById('fin-ia-status');
    var btn = document.getElementById('fin-ia-btn-send');
    if (body) {
        var html = _FIN_IA_MSGS.map(function(m) {
            var safe = escaparHTML(m.text || '')
                .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
                .replace(/\n/g, '<br>');
            return '<div class="pl-ai-msg ' + (m.role === 'user' ? 'is-user' : 'is-ai') + '"><div class="pl-ai-bubble">' + safe + '</div></div>';
        }).join('');
        if (_FIN_IA_LOADING) {
            html += '<div class="pl-ai-msg is-ai"><div class="pl-ai-bubble pl-ai-typing">✦ Analizando tus cuentas, cobros y deudas...</div></div>';
        }
        body.innerHTML = html;
        body.scrollTop = body.scrollHeight;
    }
    if (st) st.textContent = _FIN_IA_LOADING ? 'Consultando a Gemini...' : '';
    if (btn) btn.disabled = _FIN_IA_LOADING;
}

function abrirConsejeroFinancieroIA() {
    if (typeof window.abrirAsistenteAppIA === 'function') {
        window.abrirAsistenteAppIA('finanzas');
        return;
    }
    var modal = document.getElementById('modal-consejero-finanzas-ia');
    if (!modal) return;
    if (_FIN_IA_MSGS.length === 0) {
        _FIN_IA_MSGS = [{
            role: 'assistant',
            text: 'Hola, soy tu **Asistente Financiero IA** conectado en vivo a tus tarjetas, tasa BCV, cobros, deudas y sincronizado con Gemini.\n\nToca una consulta rápida arriba o pregúntame cómo mover tu dinero hoy de la forma más inteligente.'
        }];
    }
    _renderChatConsejeroFinanzasIA();
    modal.style.display = 'flex';
}

function cerrarConsejeroFinancieroIA() {
    var modal = document.getElementById('modal-consejero-finanzas-ia');
    if (modal) modal.style.display = 'none';
}

function enviarConsultaRapidaFinanzasIA(texto) {
    var inp = document.getElementById('fin-ia-input');
    if (inp) inp.value = texto;
    enviarMensajeConsejeroFinanzasIA();
}

async function enviarMensajeConsejeroFinanzasIA() {
    if (_FIN_IA_LOADING) return;
    var inp = document.getElementById('fin-ia-input');
    var txt = inp ? inp.value.trim() : '';
    if (!txt) return;

    var key = (typeof obtenerApiKeyGeminiIA === 'function') ? obtenerApiKeyGeminiIA() : '';
    if (!key) {
        alert('Primero configura tu API Key gratuita de Google Gemini en Ajustes de IA.');
        return;
    }

    _FIN_IA_MSGS.push({ role: 'user', text: txt });
    if (inp) inp.value = '';
    _FIN_IA_LOADING = true;
    _renderChatConsejeroFinanzasIA();

    var sys = 'Eres el Asistente Financiero IA de Sistema Monarca (contexto Venezuela: Bolívares a tasa BCV, Binance USDT, tarjetas bancarias y créditos Krece). ' +
        'Analiza los números EXACTOS de las cuentas, cobros pendientes, pagos programados y deudas del usuario.\n' +
        'Responde en español, con montos concretos, orden de prioridad claro (qué pagar primero, cuánto dejar en Bs. para liquidez inmediata y cuánto proteger en USDT/ahorro) en máximo 180 palabras usando viñetas limpias.';
    var promptCtx = _construirContextoRealFinanzasIA();
    var modCfg = (APP_STATE && APP_STATE.iaConfig && APP_STATE.iaConfig.modelo) ? APP_STATE.iaConfig.modelo : 'gemini-2.5-flash';
    var modelos = [modCfg, 'gemini-2.5-flash', 'gemini-3.8-flash'].filter(function(v, i, a) { return v && a.indexOf(v) === i; });

    var respuesta = '';
    var errUlt = null;
    for (var i = 0; i < modelos.length && !respuesta; i++) {
        var mod = modelos[i];
        try {
            var r1 = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(mod) + ':generateContent?key=' + encodeURIComponent(key), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: sys }] },
                    contents: [{ role: 'user', parts: [{ text: promptCtx }] }],
                    generationConfig: { temperature: 0.3, maxOutputTokens: 1024 }
                })
            });
            if (r1.ok) {
                var j1 = await r1.json();
                if (j1 && j1.candidates && j1.candidates[0] && j1.candidates[0].content && Array.isArray(j1.candidates[0].content.parts)) {
                    respuesta = j1.candidates[0].content.parts.map(function(p) { return p.text || ''; }).join('\n').trim();
                }
            } else {
                errUlt = new Error('HTTP ' + r1.status);
            }
        } catch (e) {
            errUlt = e;
        }
    }

    _FIN_IA_MSGS.push({
        role: 'assistant',
        text: respuesta || ('⚠️ No se pudo conectar con Gemini (' + (errUlt && errUlt.message ? errUlt.message : 'red') + '). Verifica tu conexión o API Key.')
    });
    _FIN_IA_LOADING = false;
    _renderChatConsejeroFinanzasIA();
}

window.abrirConsejeroFinancieroIA = abrirConsejeroFinancieroIA;
window.cerrarConsejeroFinancieroIA = cerrarConsejeroFinancieroIA;
window.enviarConsultaRapidaFinanzasIA = enviarConsultaRapidaFinanzasIA;
window.enviarMensajeConsejeroFinanzasIA = enviarMensajeConsejeroFinanzasIA;


