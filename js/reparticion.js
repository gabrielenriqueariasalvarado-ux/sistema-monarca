/**
 * SISTEMA MONARCA · MÓDULO DE REPARTICIÓN DE GASTOS EN SALIDAS (v12.75)
 * División equitativa estilo Splitwise adaptada a Venezuela:
 * - Multimoneda ($ / Bs) con tasa fija de sesión (autocompletada con BCV)
 * - Balance Neto por persona + Banner "A quién le toca pagar la próxima ronda"
 * - Registro rápido <5s: Todos | Selectivo | Personal
 * - Algoritmo de simplificación de deudas (mínimas transferencias) + Pago Móvil
 * - Exportar resumen limpio para WhatsApp + Link compartido en vivo (sala.html)
 */

(function (global) {
    'use strict';

    var FS_SALAS_BASE = 'https://firestore.googleapis.com/v1/projects/sistema-ba326/databases/(default)/documents/salas_reparticion';

    var REP_UI = {
        salidaActivaId: null,
        monedaInput: 'USD',
        pagadoPorId: null,
        modoDivision: 'todos', // 'todos' | 'selectivo' | 'personal'
        selectivoIds: [],
        mostrarFormNueva: false,
        mostrarAgregarPart: false,
        syncTimer: null,
        ultimoSyncMs: 0
    };

    function _esc(s) {
        if (typeof global.escaparHTML === 'function') return global.escaparHTML(s);
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function _r2(n) {
        return Math.round((Number(n) || 0) * 100) / 100;
    }

    function _fmtBs(n) {
        var val = Number(n) || 0;
        return 'Bs. ' + val.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function _obtenerTasaDefault() {
        try {
            if (typeof global.leerCacheTasasBCV === 'function') {
                var c = global.leerCacheTasasBCV();
                if (c && Number(c.usd) > 0) return _r2(c.usd);
            }
        } catch (e) {}
        return 100;
    }

    function _asegurarSalidas() {
        if (!global.APP_STATE) global.APP_STATE = {};
        if (!global.APP_STATE.finanzas) global.APP_STATE.finanzas = {};
        if (!Array.isArray(global.APP_STATE.finanzas.salidasReparticion)) {
            global.APP_STATE.finanzas.salidasReparticion = [];
        }
        return global.APP_STATE.finanzas.salidasReparticion;
    }

    function _guardarEstado() {
        if (typeof global.guardarDatosLocales === 'function') {
            global.guardarDatosLocales();
        }
    }

    function _obtenerSalidaActiva() {
        var lista = _asegurarSalidas();
        if (!lista.length) return null;
        var found = REP_UI.salidaActivaId
            ? lista.find(function (s) { return s && s.id === REP_UI.salidaActivaId; })
            : null;
        if (!found) {
            found = lista.find(function (s) { return s && !s.cerrada; }) || lista[0];
            REP_UI.salidaActivaId = found ? found.id : null;
        }
        return found;
    }

    // =========================================================================
    // MOTOR MATEMÁTICO: BALANCE NETO + SIMPLIFICACIÓN DE DEUDAS (GREEDY)
    // =========================================================================
    function calcularBalancesSalida(salida) {
        var parts = Array.isArray(salida && salida.participantes) ? salida.participantes : [];
        var gastos = Array.isArray(salida && salida.gastos) ? salida.gastos : [];
        var tasa = Number(salida && salida.tasaBs) > 0 ? Number(salida.tasaBs) : 1;

        var mapa = {};
        parts.forEach(function (p) {
            mapa[p.id] = {
                id: p.id,
                nombre: p.nombre || 'Amigo',
                pagoMovil: String(p.pagoMovil || '').trim(),
                pagadoUsd: 0,
                consumoUsd: 0,
                personalUsd: 0,
                balanceUsd: 0
            };
        });

        var totalGrupoUsd = 0;
        var totalPersonalUsd = 0;

        gastos.forEach(function (g) {
            if (!g) return;
            var montoOrig = Number(g.montoOriginal != null ? g.montoOriginal : g.montoUsd) || 0;
            var mon = String(g.moneda || 'USD').toUpperCase();
            var usd = (g.montoUsd != null && Number(g.montoUsd) > 0)
                ? Number(g.montoUsd)
                : (mon === 'VES' ? (montoOrig / tasa) : montoOrig);
            usd = _r2(usd);
            if (usd <= 0) return;

            var pagador = mapa[g.pagadoPor];
            if (!pagador) return;

            if (g.modo === 'personal') {
                pagador.personalUsd = _r2(pagador.personalUsd + usd);
                totalPersonalUsd = _r2(totalPersonalUsd + usd);
                return;
            }

            var entre = (Array.isArray(g.entreIds) && g.entreIds.length > 0)
                ? g.entreIds.filter(function (id) { return !!mapa[id]; })
                : parts.map(function (p) { return p.id; });
            if (!entre.length) return;

            totalGrupoUsd = _r2(totalGrupoUsd + usd);
            pagador.pagadoUsd = _r2(pagador.pagadoUsd + usd);
            var cuota = usd / entre.length;
            entre.forEach(function (pid) {
                mapa[pid].consumoUsd = _r2(mapa[pid].consumoUsd + cuota);
            });
        });

        var balances = parts.map(function (p) {
            var r = mapa[p.id];
            r.balanceUsd = _r2(r.pagadoUsd - r.consumoUsd);
            return r;
        });

        // A quién le toca pagar la próxima ronda (el más negativo)
        var siguientePagador = null;
        balances.forEach(function (b) {
            if (b.balanceUsd < -0.05) {
                if (!siguientePagador || b.balanceUsd < siguientePagador.balanceUsd) {
                    siguientePagador = b;
                }
            }
        });

        // Algoritmo de simplificación de deudas (mínimo número de transferencias)
        var deudores = [];
        var acreedores = [];
        balances.forEach(function (b) {
            if (b.balanceUsd < -0.01) {
                deudores.push({ id: b.id, nombre: b.nombre, monto: Math.abs(b.balanceUsd) });
            } else if (b.balanceUsd > 0.01) {
                acreedores.push({ id: b.id, nombre: b.nombre, pagoMovil: b.pagoMovil, monto: b.balanceUsd });
            }
        });

        deudores.sort(function (a, b) { return b.monto - a.monto; });
        acreedores.sort(function (a, b) { return b.monto - a.monto; });

        var transferencias = [];
        var i = 0, j = 0;
        while (i < deudores.length && j < acreedores.length) {
            var d = deudores[i];
            var a = acreedores[j];
            var cant = _r2(Math.min(d.monto, a.monto));
            if (cant >= 0.01) {
                var key = d.id + '->' + a.id;
                var cierreObj = (salida.pagosCierre && salida.pagosCierre[key]) || null;
                transferencias.push({
                    key: key,
                    deId: d.id,
                    deNombre: d.nombre,
                    paraId: a.id,
                    paraNombre: a.nombre,
                    paraPagoMovil: a.pagoMovil || '',
                    montoUsd: cant,
                    montoBs: _r2(cant * tasa),
                    pagado: Boolean(cierreObj && cierreObj.pagado)
                });
            }
            d.monto = _r2(d.monto - cant);
            a.monto = _r2(a.monto - cant);
            if (d.monto <= 0.01) i++;
            if (a.monto <= 0.01) j++;
        }

        return {
            tasaBs: tasa,
            totalGrupoUsd: totalGrupoUsd,
            totalPersonalUsd: totalPersonalUsd,
            balances: balances,
            siguientePagador: siguientePagador,
            transferencias: transferencias
        };
    }

    // =========================================================================
    // SINCRONIZACIÓN EN TIEMPO REAL CON FIRESTORE (SALA COMPARTIDA SIN REGISTRO)
    // =========================================================================
    async function subirSalaAFirestore(salida) {
        if (!salida) return null;
        if (!salida.salaPublicaId) {
            salida.salaPublicaId = 'sal_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
            _guardarEstado();
        }
        var payloadJson = JSON.stringify({
            id: salida.id,
            salaPublicaId: salida.salaPublicaId,
            nombre: salida.nombre,
            tasaBs: salida.tasaBs,
            fecha: salida.fecha,
            cerrada: !!salida.cerrada,
            participantes: salida.participantes || [],
            gastos: salida.gastos || [],
            pagosCierre: salida.pagosCierre || {},
            updatedAt: Date.now()
        });
        var body = {
            fields: {
                payloadJson: { stringValue: payloadJson },
                updatedAt: { integerValue: String(Date.now()) }
            }
        };
        var resp = await fetch(FS_SALAS_BASE + '/' + encodeURIComponent(salida.salaPublicaId), {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return salida.salaPublicaId;
    }

    async function descargarSalaDesdeFirestore(salida) {
        if (!salida || !salida.salaPublicaId) return false;
        try {
            var resp = await fetch(FS_SALAS_BASE + '/' + encodeURIComponent(salida.salaPublicaId));
            if (!resp.ok) return false;
            var docJson = await resp.json();
            var raw = docJson && docJson.fields && docJson.fields.payloadJson && docJson.fields.payloadJson.stringValue;
            if (!raw) return false;
            var rem = JSON.parse(raw);
            if (!rem || typeof rem !== 'object') return false;

            // Fusionar participantes y gastos por ID sin borrar los locales
            var partMap = {};
            (salida.participantes || []).forEach(function (p) { partMap[p.id] = p; });
            (rem.participantes || []).forEach(function (p) { if (p && p.id && !partMap[p.id]) partMap[p.id] = p; });
            salida.participantes = Object.keys(partMap).map(function (k) { return partMap[k]; });

            var gasMap = {};
            (salida.gastos || []).forEach(function (g) { gasMap[g.id] = g; });
            var cambio = false;
            (rem.gastos || []).forEach(function (g) {
                if (g && g.id && !gasMap[g.id]) {
                    gasMap[g.id] = g;
                    cambio = true;
                }
            });
            salida.gastos = Object.keys(gasMap).map(function (k) { return gasMap[k]; })
                .sort(function (a, b) { return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0); });

            if (rem.pagosCierre && typeof rem.pagosCierre === 'object') {
                salida.pagosCierre = Object.assign({}, salida.pagosCierre || {}, rem.pagosCierre);
            }
            if (cambio) {
                _guardarEstado();
                renderizarReparticionFinanzas();
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    function _syncSiPublica(salida) {
        if (salida && salida.salaPublicaId) {
            subirSalaAFirestore(salida).catch(function () {});
        }
    }

    // =========================================================================
    // ACCIONES DE USUARIO
    // =========================================================================
    function toggleFormNuevaSalidaRep() {
        REP_UI.mostrarFormNueva = !REP_UI.mostrarFormNueva;
        renderizarReparticionFinanzas();
    }

    function crearNuevaSalidaRep() {
        var inNom = document.getElementById('rep-new-nombre');
        var inTasa = document.getElementById('rep-new-tasa');
        var inAmigos = document.getElementById('rep-new-amigos');

        var nombre = inNom ? String(inNom.value || '').trim() : '';
        if (!nombre) nombre = 'Salida ' + new Date().toLocaleDateString('es-VE', { weekday: 'short', day: '2-digit', month: 'short' });
        var tasa = inTasa ? Number(inTasa.value) : 0;
        if (!tasa || tasa <= 0) tasa = _obtenerTasaDefault();

        var miNombre = (global.APP_STATE && global.APP_STATE.jugador && global.APP_STATE.jugador.titulo)
            ? String(global.APP_STATE.jugador.titulo).split(' ')[0]
            : 'Gabriel';

        var participantes = [{ id: 'p_yo', nombre: miNombre, pagoMovil: '' }];
        var rawAmigos = inAmigos ? String(inAmigos.value || '').trim() : '';
        if (rawAmigos) {
            rawAmigos.split(',').forEach(function (n, idx) {
                var clean = n.trim();
                if (!clean) return;
                participantes.push({
                    id: 'p_' + Date.now().toString(36) + '_' + idx,
                    nombre: clean,
                    pagoMovil: ''
                });
            });
        }

        var nueva = {
            id: 'sal_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            nombre: nombre,
            tasaBs: _r2(tasa),
            fecha: new Date().toISOString().slice(0, 10),
            cerrada: false,
            salaPublicaId: '',
            participantes: participantes,
            gastos: [],
            pagosCierre: {}
        };

        var lista = _asegurarSalidas();
        lista.unshift(nueva);
        REP_UI.salidaActivaId = nueva.id;
        REP_UI.pagadoPorId = 'p_yo';
        REP_UI.modoDivision = 'todos';
        REP_UI.selectivoIds = participantes.map(function (p) { return p.id; });
        REP_UI.mostrarFormNueva = false;

        _guardarEstado();
        renderizarReparticionFinanzas();
    }

    function seleccionarSalidaRep(id) {
        REP_UI.salidaActivaId = id;
        var sal = _obtenerSalidaActiva();
        if (sal && sal.participantes && sal.participantes.length) {
            REP_UI.pagadoPorId = sal.participantes[0].id;
            REP_UI.selectivoIds = sal.participantes.map(function (p) { return p.id; });
        }
        renderizarReparticionFinanzas();
        if (sal && sal.salaPublicaId) descargarSalaDesdeFirestore(sal);
    }

    function eliminarSalidaRep(id) {
        if (!confirm('¿Eliminar esta salida de repartición?')) return;
        var lista = _asegurarSalidas();
        var idx = lista.findIndex(function (s) { return s && s.id === id; });
        if (idx !== -1) lista.splice(idx, 1);
        if (REP_UI.salidaActivaId === id) REP_UI.salidaActivaId = lista[0] ? lista[0].id : null;
        _guardarEstado();
        renderizarReparticionFinanzas();
    }

    function actualizarTasaSalidaRep() {
        var sal = _obtenerSalidaActiva();
        if (!sal) return;
        var val = prompt('Tasa fija de esta salida (Bs por $1):', String(sal.tasaBs || _obtenerTasaDefault()));
        if (val === null) return;
        var num = Number(String(val).replace(',', '.'));
        if (!num || num <= 0) return;
        sal.tasaBs = _r2(num);
        // Recalcular gastos registrados en Bs con la nueva tasa de sesión
        (sal.gastos || []).forEach(function (g) {
            if (g && String(g.moneda).toUpperCase() === 'VES') {
                g.montoUsd = _r2((Number(g.montoOriginal) || 0) / sal.tasaBs);
            }
        });
        _guardarEstado();
        _syncSiPublica(sal);
        renderizarReparticionFinanzas();
    }

    function agregarParticipanteRep() {
        var sal = _obtenerSalidaActiva();
        if (!sal) return;
        var inNom = document.getElementById('rep-add-part-nombre');
        var inPm = document.getElementById('rep-add-part-pm');
        var nom = inNom ? String(inNom.value || '').trim() : '';
        if (!nom) return;
        // Congelar participantes en gastos previos antes de agregar al nuevo participante
        // para que nunca se le dividan consumos registrados antes de su llegada
        var idsPrevios = (sal.participantes || []).map(function (x) { return x.id; });
        (sal.gastos || []).forEach(function (g) {
            if (g && g.modo !== 'personal' && (!Array.isArray(g.entreIds) || g.entreIds.length === 0)) {
                g.entreIds = idsPrevios.slice();
            }
        });
        var p = {
            id: 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
            nombre: nom,
            pagoMovil: inPm ? String(inPm.value || '').trim() : ''
        };
        sal.participantes.push(p);
        REP_UI.selectivoIds.push(p.id);
        REP_UI.mostrarAgregarPart = false;
        _guardarEstado();
        _syncSiPublica(sal);
        renderizarReparticionFinanzas();
    }

    function editarPagoMovilPartRep(partId) {
        var sal = _obtenerSalidaActiva();
        if (!sal) return;
        var p = (sal.participantes || []).find(function (x) { return x.id === partId; });
        if (!p) return;
        var pm = prompt('Datos de Pago Móvil de ' + p.nombre + ' (ej. 0414-1234567 · V-12345678 · Banesco):', p.pagoMovil || '');
        if (pm === null) return;
        p.pagoMovil = String(pm).trim();
        _guardarEstado();
        _syncSiPublica(sal);
        renderizarReparticionFinanzas();
    }

    function setMonedaRep(mon) {
        REP_UI.monedaInput = mon === 'VES' ? 'VES' : 'USD';
        var bUsd = document.getElementById('rep-mon-usd');
        var bVes = document.getElementById('rep-mon-ves');
        if (bUsd) bUsd.classList.toggle('is-active', REP_UI.monedaInput === 'USD');
        if (bVes) bVes.classList.toggle('is-active', REP_UI.monedaInput === 'VES');
        actualizarPreviewConversionRep();
    }

    function actualizarPreviewConversionRep() {
        var sal = _obtenerSalidaActiva();
        var inp = document.getElementById('rep-gasto-monto');
        var out = document.getElementById('rep-gasto-conv');
        if (!sal || !inp || !out) return;
        var v = Number(String(inp.value || '').replace(',', '.')) || 0;
        var tasa = Number(sal.tasaBs) || 1;
        if (v <= 0) {
            out.textContent = 'Tasa sesión: ' + _fmtBs(tasa) + ' / $';
            return;
        }
        if (REP_UI.monedaInput === 'VES') {
            out.textContent = '≈ $' + _r2(v / tasa).toFixed(2) + ' USD (a ' + _fmtBs(tasa) + ')';
        } else {
            out.textContent = '≈ ' + _fmtBs(v * tasa) + ' (a ' + _fmtBs(tasa) + ')';
        }
    }

    function setPagadorRep(pid) {
        REP_UI.pagadoPorId = pid;
        document.querySelectorAll('.rep-payer-chip').forEach(function (el) {
            el.classList.toggle('is-active', el.getAttribute('data-pid') === pid);
        });
    }

    function setModoDivRep(modo) {
        REP_UI.modoDivision = modo;
        document.querySelectorAll('.rep-modo-btn').forEach(function (el) {
            el.classList.toggle('is-active', el.getAttribute('data-modo') === modo);
        });
        var boxSel = document.getElementById('rep-selectivo-box');
        if (boxSel) boxSel.style.display = (modo === 'selectivo') ? 'flex' : 'none';
    }

    function toggleSelectivoPartRep(pid) {
        var idx = REP_UI.selectivoIds.indexOf(pid);
        if (idx === -1) REP_UI.selectivoIds.push(pid);
        else if (REP_UI.selectivoIds.length > 1) REP_UI.selectivoIds.splice(idx, 1);
        document.querySelectorAll('.rep-sel-chip').forEach(function (el) {
            el.classList.toggle('is-active', REP_UI.selectivoIds.indexOf(el.getAttribute('data-pid')) !== -1);
        });
    }

    function setConceptoRapidoRep(txt) {
        var inp = document.getElementById('rep-gasto-concepto');
        if (inp) {
            inp.value = txt;
            var m = document.getElementById('rep-gasto-monto');
            if (m) m.focus();
        }
    }

    function agregarGastoSalidaRep() {
        var sal = _obtenerSalidaActiva();
        if (!sal) return;
        var inCon = document.getElementById('rep-gasto-concepto');
        var inMon = document.getElementById('rep-gasto-monto');
        var concepto = inCon ? String(inCon.value || '').trim() : '';
        var montoOrig = inMon ? Number(String(inMon.value || '').replace(',', '.')) : 0;
        if (!montoOrig || montoOrig <= 0) {
            if (inMon) inMon.focus();
            return;
        }
        if (!concepto) concepto = 'Ronda / Gasto';

        var pagadorId = REP_UI.pagadoPorId || (sal.participantes[0] && sal.participantes[0].id);
        var tasa = Number(sal.tasaBs) || 1;
        var montoUsd = REP_UI.monedaInput === 'VES' ? _r2(montoOrig / tasa) : _r2(montoOrig);
        var entreIds = REP_UI.modoDivision === 'personal'
            ? [pagadorId]
            : (REP_UI.modoDivision === 'selectivo' && REP_UI.selectivoIds.length > 0
                ? REP_UI.selectivoIds.slice()
                : sal.participantes.map(function (p) { return p.id; }));

        var gasto = {
            id: 'rg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            concepto: concepto,
            montoOriginal: _r2(montoOrig),
            moneda: REP_UI.monedaInput,
            montoUsd: montoUsd,
            pagadoPor: pagadorId,
            modo: REP_UI.modoDivision,
            entreIds: entreIds,
            createdAt: Date.now()
        };

        sal.gastos.unshift(gasto);
        _guardarEstado();
        _syncSiPublica(sal);
        renderizarReparticionFinanzas();
    }

    function eliminarGastoSalidaRep(gastoId) {
        var sal = _obtenerSalidaActiva();
        if (!sal) return;
        sal.gastos = (sal.gastos || []).filter(function (g) { return g && g.id !== gastoId; });
        _guardarEstado();
        _syncSiPublica(sal);
        renderizarReparticionFinanzas();
    }

    function togglePagoCierreRep(key) {
        var sal = _obtenerSalidaActiva();
        if (!sal) return;
        if (!sal.pagosCierre) sal.pagosCierre = {};
        var actual = Boolean(sal.pagosCierre[key] && sal.pagosCierre[key].pagado);
        sal.pagosCierre[key] = { pagado: !actual, fecha: Date.now() };
        _guardarEstado();
        _syncSiPublica(sal);
        renderizarReparticionFinanzas();
    }

    function construirTextoWhatsAppRep(salida) {
        var res = calcularBalancesSalida(salida);
        var lines = [];
        lines.push('RESUMEN DE SALIDA: ' + (salida.nombre || 'Salida'));
        lines.push('Fecha: ' + (salida.fecha || '') + ' | Tasa: ' + _fmtBs(res.tasaBs) + ' / $');
        lines.push('Total compartido: $' + res.totalGrupoUsd.toFixed(2) + ' (' + _fmtBs(res.totalGrupoUsd * res.tasaBs) + ')');
        lines.push('');

        if ((salida.gastos || []).length > 0) {
            lines.push('GASTOS:');
            var partById = {};
            (salida.participantes || []).forEach(function (p) { partById[p.id] = p.nombre; });
            salida.gastos.slice().reverse().forEach(function (g) {
                if (g.modo === 'personal') return;
                var quien = partById[g.pagadoPor] || 'Alguien';
                var monTxt = g.moneda === 'VES'
                    ? (_fmtBs(g.montoOriginal) + ' / $' + Number(g.montoUsd).toFixed(2))
                    : ('$' + Number(g.montoUsd).toFixed(2));
                var divTxt = g.modo === 'selectivo'
                    ? ('entre ' + (g.entreIds || []).map(function (id) { return partById[id] || ''; }).filter(Boolean).join(', '))
                    : 'entre todos';
                lines.push('- ' + g.concepto + ': ' + monTxt + ' (pago ' + quien + ', ' + divTxt + ')');
            });
            lines.push('');
        }

        lines.push('LIQUIDACION (MINIMAS TRANSFERENCIAS):');
        if (res.transferencias.length === 0) {
            lines.push('- Todos estan cuadrados en $0.00.');
        } else {
            res.transferencias.forEach(function (t) {
                var est = t.pagado ? ' [PAGADO]' : '';
                lines.push('- ' + t.deNombre + ' le pasa $' + t.montoUsd.toFixed(2) + ' (' + _fmtBs(t.montoBs) + ') a ' + t.paraNombre + est);
                if (t.paraPagoMovil) {
                    lines.push('  Pago Movil ' + t.paraNombre + ': ' + t.paraPagoMovil);
                }
            });
        }
        return lines.join('\n');
    }

    function copiarResumenWhatsAppRep(abrirWA) {
        var sal = _obtenerSalidaActiva();
        if (!sal) return;
        var txt = construirTextoWhatsAppRep(sal);
        if (abrirWA) {
            window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
                if (typeof global.mostrarNotificacionSistema === 'function') {
                    global.mostrarNotificacionSistema('Resumen limpio copiado para WhatsApp', 'success');
                }
            });
        } else {
            prompt('Copia el resumen:', txt);
        }
    }

    function copiarTextoSimpleRep(txt, etiqueta) {
        if (!txt) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
                if (typeof global.mostrarNotificacionSistema === 'function') {
                    global.mostrarNotificacionSistema((etiqueta || 'Dato') + ' copiado', 'success');
                }
            });
        } else {
            prompt(etiqueta || 'Copiar:', txt);
        }
    }

    async function compartirSalaLinkRep() {
        var sal = _obtenerSalidaActiva();
        if (!sal) return;
        try {
            var pubId = await subirSalaAFirestore(sal);
            var baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
            var link = baseUrl + 'sala.html?id=' + encodeURIComponent(pubId);
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(link);
            }
            renderizarReparticionFinanzas();
            if (typeof global.mostrarNotificacionSistema === 'function') {
                global.mostrarNotificacionSistema('Link en vivo copiado. Compártelo por WhatsApp.', 'success');
            }
        } catch (err) {
            alert('No se pudo publicar la sala en vivo: ' + (err.message || err));
        }
    }

    async function sincronizarSalaAhoraRep() {
        var sal = _obtenerSalidaActiva();
        if (!sal || !sal.salaPublicaId) return;
        await descargarSalaDesdeFirestore(sal);
        renderizarReparticionFinanzas();
    }

    // =========================================================================
    // RENDERIZADO PRINCIPAL ONYX OLED EXECUTIVE
    // =========================================================================
    function renderizarReparticionFinanzas() {
        var root = document.getElementById('contenedor-reparticion-finanzas-root');
        if (!root) return;

        var lista = _asegurarSalidas();
        var sal = _obtenerSalidaActiva();

        if (sal && (!REP_UI.pagadoPorId || !sal.participantes.some(function (p) { return p.id === REP_UI.pagadoPorId; }))) {
            REP_UI.pagadoPorId = sal.participantes[0] ? sal.participantes[0].id : null;
        }
        if (sal && (!REP_UI.selectivoIds.length)) {
            REP_UI.selectivoIds = (sal.participantes || []).map(function (p) { return p.id; });
        }

        var html = '';

        // 1. Barra superior: selector de salida + "+ Nueva Salida"
        html += '<div class="rep-topbar">' +
            '<div class="rep-salas-pills">' +
                lista.map(function (s) {
                    var act = sal && sal.id === s.id;
                    return '<button type="button" class="rep-sala-pill' + (act ? ' is-active' : '') + '" onclick="ReparticionFin.seleccionar(\'' + _esc(s.id) + '\')">' + _esc(s.nombre) + '</button>';
                }).join('') +
            '</div>' +
            '<button type="button" class="onyx-ep-primary-btn" onclick="ReparticionFin.toggleNueva()">+ Salida</button>' +
        '</div>';

        // Formulario de Nueva Salida (desplegable)
        if (REP_UI.mostrarFormNueva || !sal) {
            html += '<div class="rep-card">' +
                '<div class="rep-card-title">Nueva Salida / Sala</div>' +
                '<div class="rep-form-grid">' +
                    '<input type="text" id="rep-new-nombre" class="rep-input" placeholder="Nombre (ej. Salida Sábado, Parrilla)">' +
                    '<input type="number" id="rep-new-tasa" class="rep-input" step="0.01" value="' + _obtenerTasaDefault() + '" placeholder="Tasa Bs/$">' +
                '</div>' +
                '<input type="text" id="rep-new-amigos" class="rep-input" style="margin-top:8px;" placeholder="Amigos separados por coma (ej. Gerardo, Luis, María)">' +
                '<div style="display:flex; justify-content:flex-end; gap:8px; margin-top:10px;">' +
                    (sal ? '<button type="button" class="rep-btn-ghost" onclick="ReparticionFin.toggleNueva()">Cancelar</button>' : '') +
                    '<button type="button" class="onyx-ep-primary-btn" onclick="ReparticionFin.crearSalida()">Crear Salida</button>' +
                '</div>' +
            '</div>';
            if (!sal) {
                root.innerHTML = html;
                return;
            }
        }

        var calc = calcularBalancesSalida(sal);
        var partMap = {};
        (sal.participantes || []).forEach(function (p) { partMap[p.id] = p; });

        // 2. Cabecera de la salida activa (Tasa, Compartir link, Sincronizar, Borrar)
        html += '<div class="rep-session-bar">' +
            '<div style="min-width:0;">' +
                '<div class="rep-session-name">' + _esc(sal.nombre) + '</div>' +
                '<div class="rep-session-meta">' +
                    '<button type="button" class="rep-inline-link" onclick="ReparticionFin.editarTasa()">Tasa: ' + _fmtBs(calc.tasaBs) + ' / $</button>' +
                    ' · Total grupo: <strong>$' + calc.totalGrupoUsd.toFixed(2) + '</strong>' +
                    (calc.totalPersonalUsd > 0 ? (' · Personal: $' + calc.totalPersonalUsd.toFixed(2)) : '') +
                '</div>' +
            '</div>' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                '<button type="button" class="rep-btn-ghost" onclick="ReparticionFin.compartirSala()" title="Copiar link en vivo sin registro">' + (sal.salaPublicaId ? 'Link en vivo' : 'Compartir') + '</button>' +
                (sal.salaPublicaId ? '<button type="button" class="rep-btn-ghost" onclick="ReparticionFin.sincronizarSala()" title="Traer gastos nuevos de tus amigos">↻</button>' : '') +
                '<button type="button" class="rep-btn-ghost is-danger" onclick="ReparticionFin.eliminarSalida(\'' + _esc(sal.id) + '\')" title="Eliminar salida">✕</button>' +
            '</div>' +
        '</div>';

        // 3. Banner inteligente: "A quién le toca pagar la próxima ronda"
        if (calc.siguientePagador) {
            var sp = calc.siguientePagador;
            html += '<div class="rep-next-banner">' +
                '<span class="rep-next-kicker">PRÓXIMA RONDA LE TOCA A</span>' +
                '<div class="rep-next-main">' +
                    '<strong>' + _esc(sp.nombre) + '</strong>' +
                    '<span>va -$' + Math.abs(sp.balanceUsd).toFixed(2) + ' abajo (' + _fmtBs(Math.abs(sp.balanceUsd) * calc.tasaBs) + ')</span>' +
                '</div>' +
            '</div>';
        } else if ((sal.gastos || []).length > 0) {
            html += '<div class="rep-next-banner is-even">' +
                '<span class="rep-next-kicker">BALANCE DEL GRUPO</span>' +
                '<div class="rep-next-main"><strong>Todos cuadrados en $0.00</strong><span>Cualquiera puede abrir la próxima ronda</span></div>' +
            '</div>';
        }

        // 4. Registro rápido (< 5 segundos)
        html += '<div class="rep-card">' +
            '<div class="rep-card-head">' +
                '<span class="rep-card-title">Anotar gasto rápido</span>' +
                '<div class="rep-quick-tags">' +
                    ['Tobo', 'Comida', 'Refresco', 'Delivery', 'Taxi'].map(function (q) {
                        return '<button type="button" class="rep-mini-tag" onclick="ReparticionFin.conceptoRapido(\'' + q + '\')">' + q + '</button>';
                    }).join('') +
                '</div>' +
            '</div>' +
            '<div class="rep-amount-row">' +
                '<input type="text" id="rep-gasto-concepto" class="rep-input" style="flex:1.4;" placeholder="Qué fue (ej. Tobo Solera)">' +
                '<input type="number" id="rep-gasto-monto" class="rep-input" style="flex:0.85;" step="0.01" inputmode="decimal" placeholder="Monto" oninput="ReparticionFin.actualizarConv()">' +
                '<div class="rep-mon-switch">' +
                    '<button type="button" id="rep-mon-usd" class="rep-mon-btn' + (REP_UI.monedaInput === 'USD' ? ' is-active' : '') + '" onclick="ReparticionFin.setMoneda(\'USD\')">$</button>' +
                    '<button type="button" id="rep-mon-ves" class="rep-mon-btn' + (REP_UI.monedaInput === 'VES' ? ' is-active' : '') + '" onclick="ReparticionFin.setMoneda(\'VES\')">Bs</button>' +
                '</div>' +
            '</div>' +
            '<div id="rep-gasto-conv" class="rep-conv-hint">Tasa sesión: ' + _fmtBs(calc.tasaBs) + ' / $</div>' +

            '<div class="rep-field-lbl">Pagó:</div>' +
            '<div class="rep-chips-row">' +
                (sal.participantes || []).map(function (p) {
                    var on = REP_UI.pagadoPorId === p.id;
                    return '<button type="button" class="rep-chip rep-payer-chip' + (on ? ' is-active' : '') + '" data-pid="' + _esc(p.id) + '" onclick="ReparticionFin.setPagador(\'' + _esc(p.id) + '\')">' + _esc(p.nombre) + '</button>';
                }).join('') +
                '<button type="button" class="rep-chip is-add" onclick="ReparticionFin.toggleAgregarPart()">+ Amigo</button>' +
            '</div>' +

            (REP_UI.mostrarAgregarPart
                ? '<div class="rep-add-part-box">' +
                    '<input type="text" id="rep-add-part-nombre" class="rep-input" placeholder="Nombre del amigo">' +
                    '<input type="text" id="rep-add-part-pm" class="rep-input" placeholder="Pago Móvil (opcional)">' +
                    '<button type="button" class="onyx-ep-primary-btn" onclick="ReparticionFin.agregarPart()">Guardar</button>' +
                  '</div>'
                : '') +

            '<div class="rep-field-lbl">División:</div>' +
            '<div class="rep-modo-bar">' +
                '<button type="button" class="rep-modo-btn' + (REP_UI.modoDivision === 'todos' ? ' is-active' : '') + '" data-modo="todos" onclick="ReparticionFin.setModo(\'todos\')">Todos</button>' +
                '<button type="button" class="rep-modo-btn' + (REP_UI.modoDivision === 'selectivo' ? ' is-active' : '') + '" data-modo="selectivo" onclick="ReparticionFin.setModo(\'selectivo\')">Selectivo</button>' +
                '<button type="button" class="rep-modo-btn' + (REP_UI.modoDivision === 'personal' ? ' is-active' : '') + '" data-modo="personal" onclick="ReparticionFin.setModo(\'personal\')">Personal</button>' +
            '</div>' +

            '<div id="rep-selectivo-box" class="rep-chips-row" style="margin-top:8px; display:' + (REP_UI.modoDivision === 'selectivo' ? 'flex' : 'none') + ';">' +
                (sal.participantes || []).map(function (p) {
                    var sel = REP_UI.selectivoIds.indexOf(p.id) !== -1;
                    return '<button type="button" class="rep-chip rep-sel-chip' + (sel ? ' is-active' : '') + '" data-pid="' + _esc(p.id) + '" onclick="ReparticionFin.toggleSelectivo(\'' + _esc(p.id) + '\')">' + _esc(p.nombre) + '</button>';
                }).join('') +
            '</div>' +

            '<button type="button" class="rep-submit-btn" onclick="ReparticionFin.agregarGasto()">+ Anotar Gasto</button>' +
        '</div>';

        // 5. Liquidación (Mínimas transferencias + Pago Móvil + Exportar WA)
        html += '<div class="rep-card">' +
            '<div class="rep-card-head">' +
                '<span class="rep-card-title">Liquidación (' + calc.transferencias.length + ')</span>' +
                '<div style="display:flex; gap:6px;">' +
                    '<button type="button" class="rep-btn-ghost" onclick="ReparticionFin.copiarWA(false)">Copiar WA</button>' +
                    '<button type="button" class="onyx-ep-primary-btn" style="padding:5px 11px; font-size:11.5px;" onclick="ReparticionFin.copiarWA(true)">Enviar WA</button>' +
                '</div>' +
            '</div>';

        if (!calc.transferencias.length) {
            html += '<div class="rep-empty-note">Sin deudas pendientes entre los participantes.</div>';
        } else {
            html += '<div class="rep-liq-list">' +
                calc.transferencias.map(function (t) {
                    return '<div class="rep-liq-row' + (t.pagado ? ' is-paid' : '') + '">' +
                        '<div style="min-width:0; flex:1;">' +
                            '<div class="rep-liq-main"><strong>' + _esc(t.deNombre) + '</strong> → <strong>' + _esc(t.paraNombre) + '</strong></div>' +
                            '<div class="rep-liq-sub">$' + t.montoUsd.toFixed(2) + ' · ' + _fmtBs(t.montoBs) + (t.paraPagoMovil ? (' · PM: ' + _esc(t.paraPagoMovil)) : '') + '</div>' +
                        '</div>' +
                        '<div style="display:flex; gap:6px; flex-shrink:0;">' +
                            (t.paraPagoMovil ? '<button type="button" class="rep-btn-ghost" onclick="ReparticionFin.copiarDato(\'' + _esc(t.paraPagoMovil).replace(/'/g, '&#39;') + '\', \'Pago Móvil\')">PM</button>' : '') +
                            '<button type="button" class="rep-liq-check' + (t.pagado ? ' is-paid' : '') + '" onclick="ReparticionFin.toggleCierre(\'' + _esc(t.key) + '\')">' + (t.pagado ? 'Pagado ✓' : 'Marcar') + '</button>' +
                        '</div>' +
                    '</div>';
                }).join('') +
            '</div>';
        }
        html += '</div>';

        // 6. Balance neto por persona (tocar para guardar Pago Móvil)
        html += '<div class="rep-card">' +
            '<div class="rep-card-head"><span class="rep-card-title">Balance por persona</span><span class="rep-hint-sm">Toca para editar Pago Móvil</span></div>' +
            '<div class="rep-bal-grid">' +
                calc.balances.map(function (b) {
                    var cls = b.balanceUsd > 0.01 ? 'is-pos' : (b.balanceUsd < -0.01 ? 'is-neg' : 'is-zero');
                    var sign = b.balanceUsd > 0.01 ? '+$' : (b.balanceUsd < -0.01 ? '-$' : '$');
                    return '<button type="button" class="rep-bal-card ' + cls + '" onclick="ReparticionFin.editarPM(\'' + _esc(b.id) + '\')">' +
                        '<div class="rep-bal-name">' + _esc(b.nombre) + '</div>' +
                        '<div class="rep-bal-val">' + sign + Math.abs(b.balanceUsd).toFixed(2) + '</div>' +
                        '<div class="rep-bal-sub">Puso $' + b.pagadoUsd.toFixed(2) + ' · Cons. $' + b.consumoUsd.toFixed(2) + (b.personalUsd > 0 ? (' · Pers. $' + b.personalUsd.toFixed(2)) : '') + '</div>' +
                    '</button>';
                }).join('') +
            '</div>' +
        '</div>';

        // 7. Historial de gastos de la salida
        html += '<div class="rep-card">' +
            '<div class="rep-card-head"><span class="rep-card-title">Gastos registrados (' + (sal.gastos || []).length + ')</span></div>';
        if (!(sal.gastos || []).length) {
            html += '<div class="rep-empty-note">Aún no hay gastos en esta salida. Anota el primero arriba en menos de 5 segundos.</div>';
        } else {
            html += '<div class="rep-gastos-list">' +
                sal.gastos.map(function (g) {
                    var pagNom = (partMap[g.pagadoPor] && partMap[g.pagadoPor].nombre) || 'Alguien';
                    var entreValidos = (Array.isArray(g.entreIds) && g.entreIds.length > 0)
                        ? g.entreIds.map(function (id) { return (partMap[id] && partMap[id].nombre) || ''; }).filter(Boolean)
                        : (sal.participantes || []).map(function (p) { return p.nombre; });
                    var divLabel = g.modo === 'personal'
                        ? 'Personal (no afecta al grupo)'
                        : (entreValidos.length === (sal.participantes || []).length
                            ? ('Entre todos (' + entreValidos.length + ')')
                            : ('Entre ' + entreValidos.length + ': ' + entreValidos.join(', ')));
                    var origTxt = g.moneda === 'VES' ? (_fmtBs(g.montoOriginal) + ' · ') : '';
                    return '<div class="rep-gasto-row">' +
                        '<div style="min-width:0; flex:1;">' +
                            '<div class="rep-gasto-title">' + _esc(g.concepto) + '</div>' +
                            '<div class="rep-gasto-sub">Pagó ' + _esc(pagNom) + ' · ' + _esc(divLabel) + '</div>' +
                        '</div>' +
                        '<div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">' +
                            '<div style="text-align:right;">' +
                                '<div class="rep-gasto-usd">$' + Number(g.montoUsd || 0).toFixed(2) + '</div>' +
                                (origTxt ? '<div class="rep-gasto-bs">' + _fmtBs(g.montoOriginal) + '</div>' : '') +
                            '</div>' +
                            '<button type="button" class="rep-del-mini" onclick="ReparticionFin.eliminarGasto(\'' + _esc(g.id) + '\')" title="Quitar gasto">✕</button>' +
                        '</div>' +
                    '</div>';
                }).join('') +
            '</div>';
        }
        html += '</div>';

        root.innerHTML = html;
    }

    global.renderizarReparticionFinanzas = renderizarReparticionFinanzas;
    global.ReparticionFin = {
        render: renderizarReparticionFinanzas,
        toggleNueva: toggleFormNuevaSalidaRep,
        crearSalida: crearNuevaSalidaRep,
        seleccionar: seleccionarSalidaRep,
        eliminarSalida: eliminarSalidaRep,
        editarTasa: actualizarTasaSalidaRep,
        toggleAgregarPart: function () { REP_UI.mostrarAgregarPart = !REP_UI.mostrarAgregarPart; renderizarReparticionFinanzas(); },
        agregarPart: agregarParticipanteRep,
        editarPM: editarPagoMovilPartRep,
        setMoneda: setMonedaRep,
        actualizarConv: actualizarPreviewConversionRep,
        setPagador: setPagadorRep,
        setModo: setModoDivRep,
        toggleSelectivo: toggleSelectivoPartRep,
        conceptoRapido: setConceptoRapidoRep,
        agregarGasto: agregarGastoSalidaRep,
        eliminarGasto: eliminarGastoSalidaRep,
        toggleCierre: togglePagoCierreRep,
        copiarWA: copiarResumenWhatsAppRep,
        copiarDato: copiarTextoSimpleRep,
        compartirSala: compartirSalaLinkRep,
        sincronizarSala: sincronizarSalaAhoraRep
    };
})(window);
