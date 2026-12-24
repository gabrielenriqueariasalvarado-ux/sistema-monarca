/**
 * SISTEMA MONARCA · RENDICIÓN DE CUENTAS MATUTINA / ARQUEO DIARIO (v12.77)
 * Verifica cada mañana si el saldo real de tus cuentas coincide con Emily.
 * Si hay diferencia (más o menos dinero), exige/registra el motivo, ajusta el saldo
 * real de la cuenta y crea el movimiento de cuadre automáticamente.
 */

(function (global) {
    'use strict';

    function _esc(s) {
        if (typeof global.escaparHTML === 'function') return global.escaparHTML(s);
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function _r2(n) {
        return Math.round((Number(n) || 0) * 100) / 100;
    }

    function _hoyISO() {
        if (typeof global.obtenerClaveFechaLocal === 'function') return global.obtenerClaveFechaLocal();
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function _asegurarArqueos() {
        if (!global.APP_STATE) global.APP_STATE = {};
        if (!global.APP_STATE.finanzas) global.APP_STATE.finanzas = {};
        if (!Array.isArray(global.APP_STATE.finanzas.arqueosMatutinos)) {
            global.APP_STATE.finanzas.arqueosMatutinos = [];
        }
        return global.APP_STATE.finanzas.arqueosMatutinos;
    }

    function _obtenerCuentasArqueo() {
        var tarjetas = (typeof global.asegurarArrayTarjetasFinanzas === 'function')
            ? global.asegurarArrayTarjetasFinanzas()
            : ((global.APP_STATE && global.APP_STATE.finanzas && global.APP_STATE.finanzas.tarjetas) || []);
        var cache = (typeof global.leerCacheTasasBCV === 'function') ? global.leerCacheTasasBCV() : {};

        return tarjetas.filter(function (t) {
            if (!t) return false;
            // Excluir líneas de crédito Krece del arqueo de efectivo/cuentas
            if (typeof global._esTarjetaCreditoKrece === 'function' && global._esTarjetaCreditoKrece(t)) return false;
            return true;
        }).map(function (t) {
            var est = (typeof global.calcularEstadoTarjetaEnVivo === 'function')
                ? global.calcularEstadoTarjetaEnVivo(t, cache)
                : { monedaBase: t.monedaBase || 'USD', saldoBs: Number(t.saldoBs) || 0, valorActualUsd: Number(t.saldoUsd) || 0, tasaActual: Number(cache && cache.usd) || 1 };
            var nom = (typeof global.construirTituloTarjeta === 'function')
                ? global.construirTituloTarjeta(t)
                : (t.alias || t.banco || 'Cuenta');
            var esVes = est.monedaBase === 'VES';
            var saldoSistema = esVes ? _r2(est.saldoBs) : _r2(est.valorActualUsd);
            var tasa = Number(est.tasaActual) || Number(cache && cache.usd) || 1;
            return {
                id: t.id,
                nombre: nom,
                monedaBase: est.monedaBase || 'USD',
                esVes: esVes,
                saldoSistema: saldoSistema,
                tasa: tasa > 0 ? tasa : 1
            };
        });
    }

    function _fmtMoneda(val, monedaBase) {
        var v = _r2(val);
        if (monedaBase === 'VES') {
            return 'Bs. ' + v.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }
        return '$' + v.toFixed(2) + (monedaBase === 'USDT' ? ' USDT' : '');
    }

    function _calcularRachaArqueos(lista) {
        if (!Array.isArray(lista) || !lista.length) return 0;
        var setFechas = {};
        lista.forEach(function (a) { if (a && a.fechaISO) setFechas[a.fechaISO] = true; });
        var racha = 0;
        var d = new Date();
        for (var i = 0; i < 60; i++) {
            var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
            if (setFechas[iso]) {
                racha++;
                d.setDate(d.getDate() - 1);
            } else {
                if (i === 0) {
                    d.setDate(d.getDate() - 1);
                    continue;
                }
                break;
            }
        }
        return racha;
    }

    // =========================================================================
    // BANNER EN FINANZAS -> RESUMEN
    // =========================================================================
    function renderizarBannerArqueoMatutino() {
        var host = document.getElementById('contenedor-arqueo-matutino-banner');
        if (!host) return;
        var lista = _asegurarArqueos();
        var hoy = _hoyISO();
        var deHoy = lista.find(function (a) { return a && a.fechaISO === hoy; });
        var racha = _calcularRachaArqueos(lista);

        if (!deHoy) {
            host.innerHTML =
                '<div class="arq-banner is-pending">' +
                    '<div class="arq-banner-left">' +
                        '<div class="arq-banner-title">Rendición de cuentas matutina</div>' +
                        '<div class="arq-banner-sub">Verifica si tus cuentas reales coinciden con Emily hoy' + (racha > 0 ? (' · Racha: ' + racha + 'd') : '') + '</div>' +
                    '</div>' +
                    '<button type="button" class="arq-banner-cta" onclick="abrirModalArqueoMatutino()">Rendir cuentas</button>' +
                '</div>';
            return;
        }

        var esCuad = deHoy.estado === 'cuadrado';
        var diffUsd = _r2(deHoy.diferenciaTotalUsd || 0);
        var resumenTxt = esCuad
            ? 'Todas tus cuentas cuadraron al centavo'
            : ((diffUsd < 0 ? 'Faltó -$' : 'Sobró +$') + Math.abs(diffUsd).toFixed(2) + ' · ' + _esc(deHoy.resumenMotivos || 'Ajustado'));

        host.innerHTML =
            '<div class="arq-banner ' + (esCuad ? 'is-ok' : 'is-adj') + '">' +
                '<div class="arq-banner-left">' +
                    '<div class="arq-banner-title">Rendición de hoy: ' + (esCuad ? 'Cuadrado ✓' : 'Rendido y ajustado') + (racha > 1 ? (' · ' + racha + 'd') : '') + '</div>' +
                    '<div class="arq-banner-sub">' + resumenTxt + '</div>' +
                '</div>' +
                '<button type="button" class="arq-banner-ghost" onclick="abrirModalArqueoMatutino()">Revisar</button>' +
            '</div>';
    }

    // =========================================================================
    // MODAL DE RENDICIÓN DE CUENTAS MATUTINA
    // =========================================================================
    function _asegurarModalDOM() {
        var modal = document.getElementById('modal-arqueo-matutino');
        if (modal) return modal;
        modal = document.createElement('div');
        modal.id = 'modal-arqueo-matutino';
        modal.className = 'modal-overlay';
        modal.style.display = 'none';
        modal.innerHTML =
            '<div class="modal-system-window arq-modal-win">' +
                '<div class="modal-system-header">' +
                    '<span style="font-weight:800; font-size:13.5px; color:#ffffff; letter-spacing:0.02em;">Rendición de Cuentas Matutina</span>' +
                    '<button type="button" class="modal-close-btn" onclick="cerrarModalArqueoMatutino()">&times;</button>' +
                '</div>' +
                '<div id="modal-arqueo-matutino-body" style="padding:14px 16px 18px; max-height:78vh; overflow-y:auto;"></div>' +
            '</div>';
        modal.addEventListener('click', function (e) {
            if (e.target === modal) cerrarModalArqueoMatutino();
        });
        document.body.appendChild(modal);
        return modal;
    }

    function abrirModalArqueoMatutino() {
        var modal = _asegurarModalDOM();
        var body = document.getElementById('modal-arqueo-matutino-body');
        if (!body) return;

        var cuentas = _obtenerCuentasArqueo();
        var historial = _asegurarArqueos().slice(0, 7);
        var hoy = _hoyISO();

        var html = '<div class="arq-intro">Compara el saldo que muestra <strong>Emily</strong> contra el saldo real en tu banco o billetera hoy (' + _esc(hoy) + '). Si hay diferencia, anota el motivo para no perder el control.</div>';

        if (!cuentas.length) {
            html += '<div class="arq-empty">No tienes tarjetas o cuentas bancarias registradas todavía. Agrega una en la pestaña Tarjetas.</div>';
        } else {
            html += '<div id="arq-cuentas-list" class="arq-cuentas-list">' +
                cuentas.map(function (c) {
                    return '<div class="arq-acct-card" data-tid="' + _esc(c.id) + '" data-sys="' + c.saldoSistema + '" data-mon="' + _esc(c.monedaBase) + '" data-tasa="' + c.tasa + '" data-nom="' + _esc(c.nombre) + '">' +
                        '<div class="arq-acct-top">' +
                            '<div>' +
                                '<div class="arq-acct-name">' + _esc(c.nombre) + '</div>' +
                                '<div class="arq-acct-sys">En Emily: <strong>' + _esc(_fmtMoneda(c.saldoSistema, c.monedaBase)) + '</strong></div>' +
                            '</div>' +
                            '<span class="arq-diff-pill is-ok" id="arq-diff-' + _esc(c.id) + '">Cuadrado ✓</span>' +
                        '</div>' +
                        '<div class="arq-input-row">' +
                            '<label class="arq-input-lbl">Saldo real hoy (' + (c.esVes ? 'Bs.' : '$') + '):</label>' +
                            '<input type="number" step="0.01" inputmode="decimal" class="arq-input" id="arq-real-' + _esc(c.id) + '" value="' + c.saldoSistema.toFixed(2) + '" oninput="ArqueoMatutino.recalcular(\'' + _esc(c.id) + '\')">' +
                        '</div>' +
                        '<div class="arq-motivo-wrap" id="arq-motivo-wrap-' + _esc(c.id) + '" style="display:none;">' +
                            '<input type="text" class="arq-input" id="arq-motivo-' + _esc(c.id) + '" placeholder="¿Por qué hay diferencia? (ej. comisión, café olvidado, vuelto)">' +
                            '<div class="arq-motivo-chips" id="arq-chips-' + _esc(c.id) + '"></div>' +
                        '</div>' +
                    '</div>';
                }).join('') +
            '</div>';

            html += '<label class="arq-check-row">' +
                '<input type="checkbox" id="arq-chk-auto-ajustar" checked>' +
                '<span>Si hay diferencia, actualizar saldo de la cuenta y registrar el movimiento automáticamente</span>' +
            '</label>';

            html += '<button type="button" class="arq-submit-btn" onclick="ArqueoMatutino.guardar()">Guardar Rendición de Hoy</button>';
        }

        // Historial reciente
        if (historial.length) {
            html += '<div class="arq-hist-section">' +
                '<div class="arq-hist-head">Últimas rendiciones (' + historial.length + ')</div>' +
                historial.map(function (h) {
                    var ok = h.estado === 'cuadrado';
                    var dUsd = _r2(h.diferenciaTotalUsd || 0);
                    return '<div class="arq-hist-row">' +
                        '<div>' +
                            '<div class="arq-hist-date">' + _esc(h.fechaISO) + '</div>' +
                            '<div class="arq-hist-sub">' + _esc(ok ? 'Todas las cuentas cuadradas' : (h.resumenMotivos || 'Con ajuste')) + '</div>' +
                        '</div>' +
                        '<span class="arq-diff-pill ' + (ok ? 'is-ok' : (dUsd < 0 ? 'is-neg' : 'is-pos')) + '">' +
                            (ok ? 'Cuadrado ✓' : ((dUsd < 0 ? '-$' : '+$') + Math.abs(dUsd).toFixed(2))) +
                        '</span>' +
                    '</div>';
                }).join('') +
            '</div>';
        }

        body.innerHTML = html;
        modal.style.display = 'flex';
    }

    function cerrarModalArqueoMatutino() {
        var modal = document.getElementById('modal-arqueo-matutino');
        if (modal) modal.style.display = 'none';
    }

    function recalcularCuentaArqueo(tid) {
        var card = document.querySelector('.arq-acct-card[data-tid="' + tid.replace(/"/g, '') + '"]');
        if (!card) return;
        var sys = Number(card.getAttribute('data-sys')) || 0;
        var mon = card.getAttribute('data-mon') || 'USD';
        var tasa = Number(card.getAttribute('data-tasa')) || 1;
        var inp = document.getElementById('arq-real-' + tid);
        var pill = document.getElementById('arq-diff-' + tid);
        var mWrap = document.getElementById('arq-motivo-wrap-' + tid);
        var chipsEl = document.getElementById('arq-chips-' + tid);
        if (!inp || !pill || !mWrap) return;

        var realVal = Number(String(inp.value || '').replace(',', '.'));
        if (isNaN(realVal)) realVal = sys;
        var diff = _r2(realVal - sys);
        var diffUsd = mon === 'VES' ? _r2(diff / tasa) : diff;

        if (Math.abs(diff) < 0.01) {
            pill.className = 'arq-diff-pill is-ok';
            pill.textContent = 'Cuadrado ✓';
            mWrap.style.display = 'none';
            return;
        }

        mWrap.style.display = 'block';
        var chips = diff < 0
            ? ['Comisión bancaria', 'Gasto olvidado', 'Efectivo / Vuelto', 'Redondeo']
            : ['Pago recibido', 'Reintegro', 'Vuelto / Redondeo', 'Ingreso extra'];

        if (diff < 0) {
            pill.className = 'arq-diff-pill is-neg';
            pill.textContent = 'Falta ' + _fmtMoneda(Math.abs(diff), mon) + (mon === 'VES' ? (' (~$' + Math.abs(diffUsd).toFixed(2) + ')') : '');
        } else {
            pill.className = 'arq-diff-pill is-pos';
            pill.textContent = 'Sobra ' + _fmtMoneda(Math.abs(diff), mon) + (mon === 'VES' ? (' (~$' + Math.abs(diffUsd).toFixed(2) + ')') : '');
        }

        if (chipsEl) {
            chipsEl.innerHTML = chips.map(function (txt) {
                return '<button type="button" class="arq-motivo-chip" onclick="ArqueoMatutino.ponerMotivo(\'' + _esc(tid) + '\',\'' + _esc(txt) + '\')">' + _esc(txt) + '</button>';
            }).join('');
        }
    }

    function ponerMotivoArqueo(tid, texto) {
        var inp = document.getElementById('arq-motivo-' + tid);
        if (inp) inp.value = texto;
    }

    function guardarArqueoMatutino() {
        var cards = Array.from(document.querySelectorAll('#arq-cuentas-list .arq-acct-card'));
        if (!cards.length) return;

        var chkAuto = document.getElementById('arq-chk-auto-ajustar');
        var autoAjustar = !chkAuto || chkAuto.checked;
        var hoy = _hoyISO();
        var diferencias = [];
        var diffTotalUsd = 0;
        var motivosList = [];

        for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            var tid = card.getAttribute('data-tid');
            var nom = card.getAttribute('data-nom') || 'Cuenta';
            var sys = Number(card.getAttribute('data-sys')) || 0;
            var mon = card.getAttribute('data-mon') || 'USD';
            var tasa = Number(card.getAttribute('data-tasa')) || 1;
            var inp = document.getElementById('arq-real-' + tid);
            var realVal = inp ? Number(String(inp.value || '').replace(',', '.')) : sys;
            if (isNaN(realVal)) realVal = sys;
            realVal = _r2(realVal);

            var diff = _r2(realVal - sys);
            if (Math.abs(diff) >= 0.01) {
                var mInp = document.getElementById('arq-motivo-' + tid);
                var motivo = mInp ? String(mInp.value || '').trim() : '';
                if (!motivo) {
                    if (mInp) mInp.focus();
                    if (typeof global.mostrarNotificacionSistema === 'function') {
                        global.mostrarNotificacionSistema('Indica el motivo de la diferencia en ' + nom, 'warning');
                    } else {
                        alert('Indica el motivo de la diferencia en ' + nom);
                    }
                    return;
                }
                var diffUsd = mon === 'VES' ? _r2(diff / tasa) : diff;
                diffTotalUsd = _r2(diffTotalUsd + diffUsd);
                motivosList.push(nom + ': ' + motivo);
                diferencias.push({
                    tarjetaId: tid,
                    nombre: nom,
                    monedaBase: mon,
                    saldoSistema: sys,
                    saldoReal: realVal,
                    diffNativo: diff,
                    diffUsd: diffUsd,
                    motivo: motivo
                });
            }
        }

        // Aplicar ajustes en cuentas y registrar movimientos de cuadre si corresponde
        if (autoAjustar && diferencias.length > 0) {
            if (!Array.isArray(global.APP_STATE.finanzas.gastos)) global.APP_STATE.finanzas.gastos = [];
            if (!Array.isArray(global.APP_STATE.finanzas.ingresos)) global.APP_STATE.finanzas.ingresos = [];

            diferencias.forEach(function (d) {
                if (typeof global.aplicarMovimientoEnTarjeta === 'function') {
                    global.aplicarMovimientoEnTarjeta(
                        d.tarjetaId,
                        'ajuste',
                        d.saldoReal,
                        d.monedaBase,
                        'Rendición matutina: ' + d.motivo
                    );
                }
                var absUsd = Math.abs(d.diffUsd);
                if (absUsd >= 0.01) {
                    if (d.diffUsd < 0) {
                        global.APP_STATE.finanzas.gastos.push({
                            id: 'gas_arq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                            tipo: 'ocasional',
                            categoria: 'Ajustes & Comisiones',
                            nombre: 'Arqueo: ' + d.motivo,
                            concepto: 'Diferencia matutina en ' + d.nombre + ' (' + _fmtMoneda(d.diffNativo, d.monedaBase) + ')',
                            monto: absUsd,
                            pilar: 'necesidad',
                            fecha: hoy,
                            pagado: true,
                            tarjetaId: d.tarjetaId
                        });
                    } else {
                        global.APP_STATE.finanzas.ingresos.push({
                            id: 'ing_arq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                            tipo: 'aleatoria',
                            categoria: 'Ajuste / Reintegro',
                            fuente: 'Arqueo: ' + d.motivo,
                            concepto: 'Sobrante matutino en ' + d.nombre + ' (+' + _fmtMoneda(d.diffNativo, d.monedaBase) + ')',
                            monto: absUsd,
                            fecha: hoy,
                            cobrado: true,
                            tarjetaId: d.tarjetaId
                        });
                    }
                }
            });
        }

        // Guardar / actualizar el registro de hoy
        var lista = _asegurarArqueos();
        var registro = {
            fechaISO: hoy,
            ts: Date.now(),
            estado: diferencias.length === 0 ? 'cuadrado' : 'ajustado',
            diferenciaTotalUsd: diffTotalUsd,
            resumenMotivos: motivosList.join(' · '),
            diferencias: diferencias
        };
        var idxHoy = lista.findIndex(function (a) { return a && a.fechaISO === hoy; });
        if (idxHoy !== -1) lista[idxHoy] = registro;
        else lista.unshift(registro);
        if (lista.length > 60) lista.length = 60;

        if (typeof global.guardarDatosLocales === 'function') global.guardarDatosLocales();
        if (typeof global.renderizarFinanzas === 'function') global.renderizarFinanzas(global.APP_STATE.finanzas);
        if (typeof global.renderizarTarjetasFinanzas === 'function') global.renderizarTarjetasFinanzas();
        renderizarBannerArqueoMatutino();
        cerrarModalArqueoMatutino();

        if (typeof global.mostrarNotificacionSistema === 'function') {
            global.mostrarNotificacionSistema(
                diferencias.length === 0
                    ? 'Rendición matutina guardada: todo cuadrado ✓'
                    : 'Rendición guardada y ' + diferencias.length + ' cuenta(s) ajustada(s)',
                'success'
            );
        }
    }

    global.renderizarBannerArqueoMatutino = renderizarBannerArqueoMatutino;
    global.abrirModalArqueoMatutino = abrirModalArqueoMatutino;
    global.cerrarModalArqueoMatutino = cerrarModalArqueoMatutino;
    global.ArqueoMatutino = {
        abrir: abrirModalArqueoMatutino,
        cerrar: cerrarModalArqueoMatutino,
        recalcular: recalcularCuentaArqueo,
        ponerMotivo: ponerMotivoArqueo,
        guardar: guardarArqueoMatutino
    };
})(window);
