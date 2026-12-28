/**
 * SISTEMA MONARCA · MÓDULO DE PERFIL DE USUARIO & CENTRO DE SINCRONIZACIÓN
 * Estadísticas de Jugador, Sincronización Multi-Dispositivo (Laptop ↔ Teléfono) y Respaldos.
 */

var PERFIL_MONITOR_TIMER = null;

function cargarPerfil() {
    renderizarPerfil(APP_STATE.perfil);
}

function escapeHtmlPerfil(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatearTiempoMonitorPerfil(ms) {
    if (typeof window.formatearDuracionCortaAutoPC === 'function') {
        return window.formatearDuracionCortaAutoPC(ms);
    }
    var seg = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    if (seg < 60) return seg + 's';
    var min = Math.floor(seg / 60);
    var remS = seg % 60;
    if (min < 60) return min + 'm ' + (remS > 0 ? remS + 's' : '');
    var hrs = Math.floor(min / 60);
    return hrs + 'h ' + (min % 60) + 'm';
}

var AUTOPC_SUBTAB_ACTIVA = 'en_cola';

function detenerTimerMonitorAutoPCPerfil() {
    if (PERFIL_MONITOR_TIMER) {
        clearInterval(PERFIL_MONITOR_TIMER);
        PERFIL_MONITOR_TIMER = null;
    }
}

function iniciarTimerMonitorAutoPCPerfil() {
    detenerTimerMonitorAutoPCPerfil();
    PERFIL_MONITOR_TIMER = setInterval(function() {
        if (window.VISTA_ACTUAL === 'vista-perfil' || window.VISTA_ACTUAL === 'vista-autopc') {
            actualizarTarjetaMonitorAutoPCPerfil();
        } else {
            detenerTimerMonitorAutoPCPerfil();
        }
    }, 1500);
}

function abrirPanelAutoPC() {
    if (typeof cambiarVista === 'function') {
        cambiarVista('vista-autopc');
    } else if (typeof cargarVistaAutoPC === 'function') {
        cargarVistaAutoPC();
    }
}

function volverDesdeAutoPC() {
    if (typeof retrocederNavegacionMonarca === 'function') {
        retrocederNavegacionMonarca();
    } else if (typeof cambiarVista === 'function') {
        cambiarVista('vista-home');
    }
}

function _obtenerResumenAutoPCSeguro() {
    if (typeof window.obtenerResumenMonitoreoAutoPC === 'function') {
        return window.obtenerResumenMonitoreoAutoPC();
    }
    return {
        nivel: 'idle',
        badgeTexto: 'Sin datos de Auto-PC',
        resumenTexto: 'Conecta Auto-PC para monitorear solicitudes en tiempo real.',
        proyecto: '',
        engineState: '',
        antigravityVisible: null,
        heartbeatAgeMs: null,
        enCursoAgeMs: 0,
        antigravity: null,
        planPendiente: null,
        ultimaRespuesta: null,
        telemetria: null,
        cola: { running: 0, pending: 0, offlinePending: 0, done: 0, totalActive: 0, phonePendingCount: 0, pcPendingCount: null },
        desfasePendientes: false,
        enColaLista: [],
        enCursoLista: [],
        listasLista: [],
        solicitudActual: null,
        recientes: [],
        alertaStuck: ''
    };
}

function renderizarTarjetaResumenAutoPCEnPerfil() {
    var resumen = _obtenerResumenAutoPCSeguro();
    var running = Number(resumen.cola && resumen.cola.running) || 0;
    var pending = Number(resumen.cola && resumen.cola.pending) || 0;
    var done = Number(resumen.cola && resumen.cola.done) || 0;
    var plan = resumen.planPendiente;
    var desfase = Boolean(resumen.desfasePendientes);
    var hbTxt = (resumen.heartbeatAgeMs !== null && resumen.heartbeatAgeMs !== undefined)
        ? ('Latido PC hace ' + formatearTiempoMonitorPerfil(resumen.heartbeatAgeMs))
        : 'Sin latido directo aún';

    var icoMonitor = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>';
    var icoClock = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 14"></polyline></svg>';
    var icoRun = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
    var icoDone = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    var icoFile = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>';
    var icoSync = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>';

    var bannerExtra = '';
    if (plan && !plan.decisionEnviada) {
        bannerExtra = `<div class="perfil-autopc-summary-alert is-plan">${icoFile}<span>Implementation Plan esperando tu aprobación · Toca para abrir</span></div>`;
    } else if (desfase) {
        bannerExtra = `<div class="perfil-autopc-summary-alert is-sync">${icoSync}<span>Tienes solicitudes pendientes sin sincronizar en PC · Toca para reiniciar</span></div>`;
    }

    return `
    <div class="perfil-autopc-summary-head">
        <div class="perfil-autopc-title-wrap">
            <div class="perfil-autopc-title-row">
                <span class="perfil-autopc-dot nivel-${escapeHtmlPerfil(resumen.nivel)}"></span>
                <h3 class="perfil-autopc-summary-title">${icoMonitor}<span>Auto-PC · Antigravity</span></h3>
            </div>
            <span class="perfil-autopc-hb">${escapeHtmlPerfil(hbTxt)}${resumen.proyecto ? (' · ' + escapeHtmlPerfil(resumen.proyecto)) : ''}</span>
        </div>
        <span class="perfil-autopc-status-pill nivel-${escapeHtmlPerfil(resumen.nivel)}">${escapeHtmlPerfil(resumen.badgeTexto)}</span>
    </div>

    ${bannerExtra}

    <div class="perfil-autopc-summary-foot">
        <div class="perfil-autopc-summary-counts">
            <span class="autopc-mini-kpi is-pending${pending > 0 ? ' has-value' : ''}">${icoClock}<strong>${pending}</strong> En cola</span>
            <span class="autopc-mini-kpi is-running${running > 0 ? ' has-value' : ''}">${icoRun}<strong>${running}</strong> En curso</span>
            <span class="autopc-mini-kpi is-done">${icoDone}<strong>${done}</strong> Listas</span>
        </div>
        <span class="perfil-row-chevron" aria-hidden="true">›</span>
    </div>`;
}

async function enviarComandoRemotoAutoPCPerfil(action) {
    if (!window.MonarcaMQTT || typeof window.MonarcaMQTT.enviarComandoPC !== 'function') {
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Módulo MQTT no cargado todavía.', '⚠️');
        }
        return;
    }
    var st = window.MonarcaMQTT.getStatus();
    if (!st.connected) {
        if (typeof window.abrirModalConfigMQTT === 'function') {
            window.abrirModalConfigMQTT();
        }
        return;
    }
    var ok = await window.MonarcaMQTT.enviarComandoPC(action);
    var labels = {
        start: '▶ Orden Iniciar / Reanudar enviada a Auto-PC',
        pause: '⏸ Orden Pausar enviada a Auto-PC',
        stop: '⏹ Orden Detener enviada a Auto-PC',
        sync_now: '🔄 Orden Sincronizar enviada a Auto-PC'
    };
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(
            ok ? (labels[action] || ('⚡ Comando ' + action + ' enviado')) : 'No se pudo enviar la orden por MQTT.',
            ok ? '⚡' : '⚠️'
        );
    }
}

function aplicarReordenDOMColaAutoPC(orderedIds, movedId, direction, triggerBtn) {
    var list = document.getElementById('autopc-en-cola-list');
    var statusEl = document.getElementById('autopc-reorder-status');
    var total = Array.isArray(orderedIds) ? orderedIds.length : 0;
    var cleanMovedId = String(movedId || '').trim();
    var newPos = Math.max(0, (Array.isArray(orderedIds) ? orderedIds.indexOf(cleanMovedId) : -1));

    if (list && Array.isArray(orderedIds) && orderedIds.length > 0) {
        var nodesById = {};
        Array.prototype.forEach.call(list.children, function(child) {
            var cid = child && child.getAttribute ? child.getAttribute('data-autopc-id') : '';
            if (cid) nodesById[cid] = child;
        });

        var orderedNodes = [];
        orderedIds.forEach(function(oid) {
            var node = nodesById[String(oid)];
            if (node) orderedNodes.push(node);
        });

        if (orderedNodes.length === list.children.length && orderedNodes.length > 0) {
            var updateDom = function() {
                var canMoveBefore = (
                    typeof Element !== 'undefined' &&
                    Object.prototype.hasOwnProperty.call(Element.prototype, 'moveBefore') &&
                    typeof list.moveBefore === 'function'
                );
                orderedNodes.forEach(function(node) {
                    if (canMoveBefore) list.moveBefore(node, null);
                    else list.append(node);
                });
                orderedNodes.forEach(function(node, posIdx) {
                    var badge = node.querySelector('.perfil-autopc-row-badge');
                    if (badge) {
                        var isOffline = badge.classList.contains('is-offline');
                        badge.textContent = '#' + (posIdx + 1) + ' ' + (isOffline ? '📶 Por subir' : '⏳ En cola');
                    }
                    var btnTop = node.querySelector('[data-reorder-action="top"]');
                    var btnUp = node.querySelector('[data-reorder-action="up"]');
                    var btnDown = node.querySelector('[data-reorder-action="down"]');
                    var posNum = posIdx + 1;
                    if (btnTop) {
                        btnTop.disabled = (posIdx === 0);
                        btnTop.setAttribute('aria-label', 'Mover solicitud #' + posNum + ' al primer puesto de la cola');
                    }
                    if (btnUp) {
                        btnUp.disabled = (posIdx === 0);
                        btnUp.setAttribute('aria-label', 'Subir solicitud #' + posNum + ' en la cola');
                    }
                    if (btnDown) {
                        btnDown.disabled = (posIdx >= orderedNodes.length - 1);
                        btnDown.setAttribute('aria-label', 'Bajar solicitud #' + posNum + ' en la cola');
                    }
                });
            };

            if (typeof list.startViewTransition === 'function') {
                list.startViewTransition(updateDom);
            } else if (typeof document !== 'undefined' && typeof document.startViewTransition === 'function') {
                document.startViewTransition(updateDom);
            } else {
                updateDom();
            }

            if (triggerBtn && triggerBtn.isConnected) {
                if (!triggerBtn.disabled) {
                    try { triggerBtn.focus({ preventScroll: true }); } catch (e1) {}
                } else {
                    var movedNode = nodesById[cleanMovedId];
                    var altBtn = movedNode && (
                        movedNode.querySelector('.btn-autopc-row-reorder:not(:disabled)') ||
                        movedNode.querySelector('.btn-autopc-row-cancel')
                    );
                    if (altBtn) {
                        try { altBtn.focus({ preventScroll: true }); } catch (e2) {}
                    }
                }
            }
        }
    }

    if (statusEl && cleanMovedId) {
        statusEl.textContent = 'Solicitud movida a la posición ' + (newPos + 1) + ' de ' + total + ' en cola.';
    }
}

function moverSolicitudColaDesdeAutoPC(ideaId, direction, triggerBtn) {
    if (typeof window.moverSolicitudColaAutoPC === 'function') {
        window.moverSolicitudColaAutoPC(ideaId, direction, triggerBtn);
    }
}

function cancelarSolicitudDesdeAutoPC(ideaId) {
    if (typeof window.cancelarIdeaAutoPC === 'function') {
        window.cancelarIdeaAutoPC(ideaId);
    }
    actualizarTarjetaMonitorAutoPCPerfil();
}

function obtenerTextoEstadoFilaMonitor(st) {
    if (st === 'awaiting_plan') return { icon: '📋', label: 'Plan pendiente', cls: 'is-plan' };
    if (st === 'running') return { icon: '⚙️', label: 'En curso', cls: 'is-running' };
    if (st === 'pending') return { icon: '⏳', label: 'En cola', cls: 'is-pending' };
    if (st === 'offline') return { icon: '📶', label: 'Por subir', cls: 'is-offline' };
    return { icon: '✅', label: 'Lista', cls: 'is-done' };
}

function obtenerFaseIndiceAntigravity(phaseCode) {
    if (phaseCode === 'completed') return 4;
    if (phaseCode === 'deploying' || phaseCode === 'waiting_ci') return 3;
    if (phaseCode === 'testing') return 2;
    if (phaseCode === 'editing') return 1;
    return 0;
}

function toggleResumenRecienteMonitorPerfil(itemId) {
    var el = document.getElementById('perfil-autopc-resumen-' + itemId);
    var btn = document.getElementById('perfil-autopc-resumen-btn-' + itemId);
    if (!el) return;
    var abierto = el.style.display === 'block';
    el.style.display = abierto ? 'none' : 'block';
    if (btn) btn.classList.toggle('is-open', !abierto);
}

function enviarAprobacionPlanPerfil() {
    if (typeof window.enviarDecisionPlanDesdePerfil === 'function') {
        window.enviarDecisionPlanDesdePerfil('approve', '');
    }
}

function enviarRespuestaPlanPerfil() {
    var input = document.getElementById('perfil-autopc-plan-reply-input');
    var txt = input ? String(input.value || '').trim() : '';
    if (typeof window.enviarDecisionPlanDesdePerfil === 'function') {
        window.enviarDecisionPlanDesdePerfil('reply', txt).then(function(ok) {
            if (ok && input) input.value = '';
        });
    }
}

function reenviarDecisionPlanPerfil(modo) {
    if (typeof window.reintentarDecisionPlanDesdePerfil === 'function') {
        window.reintentarDecisionPlanDesdePerfil(modo || 'resend');
    }
}

function cambiarSubtabAutoPC(tabKey, enfocarTab) {
    var clean = (tabKey === 'en_curso' || tabKey === 'listas') ? tabKey : 'en_cola';
    AUTOPC_SUBTAB_ACTIVA = clean;

    var tabs = ['en_cola', 'en_curso', 'listas'];
    tabs.forEach(function(k) {
        var btn = document.getElementById('autopc-tab-btn-' + k);
        var panel = document.getElementById('autopc-panel-' + k);
        var active = (k === clean);
        if (btn) {
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
            btn.setAttribute('tabindex', active ? '0' : '-1');
            btn.classList.toggle('is-active', active);
            if (active && typeof btn.scrollIntoView === 'function') {
                try { btn.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (ig) {}
            }
            if (active && enfocarTab) {
                try { btn.focus(); } catch (igF) {}
            }
        }
        if (panel) {
            panel.hidden = !active;
        }
    });
}

function manejarTecladoTabsAutoPC(e) {
    var order = ['en_cola', 'en_curso', 'listas'];
    var curIdx = order.indexOf(AUTOPC_SUBTAB_ACTIVA);
    if (curIdx < 0) curIdx = 0;
    var nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % order.length;
    else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + order.length) % order.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = order.length - 1;
    if (nextIdx !== null) {
        e.preventDefault();
        cambiarSubtabAutoPC(order[nextIdx], true);
    }
}

function _renderizarBloquePlanPendientePerfil(plan) {
    if (!plan) return '';
    var fmtHtml = function(txt) {
        if (!txt) return '';
        if (typeof window.formatearResumenAntigravityHtml === 'function') {
            return window.formatearResumenAntigravityHtml(txt);
        }
        return '<p class="ag-md-p">' + escapeHtmlPerfil(txt).replace(/\n/g, '<br>') + '</p>';
    };

    var planTimeTxt = '';
    if (plan.planUpdatedAt) {
        try {
            var d = new Date(Number(plan.planUpdatedAt));
            planTimeTxt = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        } catch (e) {}
    }

    var msgHtml = plan.planMessage
        ? `<div class="perfil-ag-plan-msg">
               <div class="perfil-ag-plan-section-lbl">💬 Mensaje de Antigravity</div>
               <div class="perfil-ag-plan-msg-body">${fmtHtml(plan.planMessage)}</div>
           </div>`
        : '';

    var mdHtml = plan.planMarkdown
        ? `<div class="perfil-ag-plan-md-wrap">
               <div class="perfil-ag-plan-section-lbl">📄 implementation_plan.md</div>
               <div id="perfil-autopc-plan-reader" class="perfil-ag-plan-reader">${fmtHtml(plan.planMarkdown)}</div>
           </div>`
        : `<div class="perfil-ag-plan-msg-body" style="color: #cbd5e1; font-size: 12px;">Antigravity solicitó revisión del Implementation Plan y Auto-PC detuvo la cola hasta recibir tu decisión.</div>`;

    var desyncWarnHtml = plan.mqttDesincronizado
        ? `<div class="perfil-ag-plan-warn-pill">⚠️ Canal MQTT local distinto al de Auto-PC · usando Nube Firestore / LAN</div>`
        : '';

    var accionesHtml = '';
    if (plan.decisionEnviada) {
        var canales = [];
        if (plan.decisionViaLan) canales.push('🏠 Wi-Fi LAN');
        if (plan.decisionViaMqtt) canales.push('⚡ MQTT');
        if (plan.decisionViaCloud) canales.push('☁️ Firestore');
        var canalStr = canales.length > 0 ? (' · ' + canales.join(' + ')) : '';

        if (plan.decisionConsumida) {
            accionesHtml = `
            <div class="perfil-ag-plan-sent-note is-confirmed">
                <strong>✅ Confirmado por Auto-PC${escapeHtmlPerfil(canalStr)}</strong>
                ${plan.decisionTexto ? `<div class="perfil-ag-plan-sent-quote">"${escapeHtmlPerfil(plan.decisionTexto)}"</div>` : ''}
                <span>Auto-PC ya inyectó tu respuesta en Antigravity y está retomando el trabajo.</span>
            </div>`;
        } else if (plan.decisionDemorada) {
            accionesHtml = `
            <div class="perfil-ag-plan-sent-note is-delayed">
                <strong>⏳ Auto-PC aún no confirma la recepción${escapeHtmlPerfil(canalStr)}</strong>
                ${plan.decisionTexto ? `<div class="perfil-ag-plan-sent-quote">"${escapeHtmlPerfil(plan.decisionTexto)}"</div>` : ''}
                <span>Verifica que Auto-PC esté abierto en la PC (sin ventana bloqueada o versión antigua) y reintenta si sigue detenido.</span>
                <div class="perfil-ag-plan-retry-row">
                    <button type="button" class="btn-perfil-plan-retry" onclick="reenviarDecisionPlanPerfil('resend')">
                        🔄 Reintentar envío
                    </button>
                    <button type="button" class="btn-perfil-plan-edit" onclick="reenviarDecisionPlanPerfil('edit')">
                        ✏️ Cambiar respuesta
                    </button>
                </div>
            </div>`;
        } else {
            var decLabel = plan.decisionAction === 'reply'
                ? '📨 Indicaciones enviadas a Auto-PC'
                : '✅ Aprobación enviada a Auto-PC';
            accionesHtml = `
            <div class="perfil-ag-plan-sent-note">
                <strong>${decLabel}${escapeHtmlPerfil(canalStr)}</strong>
                ${plan.decisionTexto ? `<div class="perfil-ag-plan-sent-quote">"${escapeHtmlPerfil(plan.decisionTexto)}"</div>` : ''}
                <span>Esperando confirmación de Auto-PC para reanudar Antigravity...</span>
                <div class="perfil-ag-plan-retry-row">
                    <button type="button" class="btn-perfil-plan-edit" onclick="reenviarDecisionPlanPerfil('edit')">
                        ✏️ Cambiar respuesta
                    </button>
                </div>
            </div>`;
        }
    } else {
        accionesHtml = `
        <div class="perfil-ag-plan-actions">
            <button type="button" class="btn-perfil-plan-approve" onclick="enviarAprobacionPlanPerfil()">
                ✅ Aprobar Plan (Proceed)
            </button>
            <div class="perfil-ag-plan-reply-box">
                <label for="perfil-autopc-plan-reply-input" class="perfil-ag-plan-reply-lbl">
                    ✏️ O escribe ajustes / indicaciones para Antigravity:
                </label>
                <textarea id="perfil-autopc-plan-reply-input" class="perfil-ag-plan-reply-input" rows="2" maxlength="1200"
                    placeholder="Ej: Sí, hazlo pero también cambia X, o descarta la parte Y..."></textarea>
                <button type="button" class="btn-perfil-plan-reply" onclick="enviarRespuestaPlanPerfil()">
                    📨 Enviar indicaciones a Antigravity
                </button>
            </div>
        </div>`;
    }

    return `
    <div id="perfil-autopc-plan-box" class="perfil-ag-plan-card">
        <div class="perfil-ag-plan-head">
            <div class="perfil-ag-plan-title-row">
                <span class="perfil-ag-plan-badge">📋 IMPLEMENTATION PLAN</span>
                <span class="perfil-ag-plan-hold-pill">⏸ Cola detenida hasta tu decisión</span>
            </div>
            ${planTimeTxt ? `<span class="perfil-ag-plan-time">🕒 ${escapeHtmlPerfil(planTimeTxt)}</span>` : ''}
        </div>
        <div class="perfil-ag-plan-req">
            <span class="perfil-ag-plan-req-lbl">Solicitud:</span>
            <span class="perfil-ag-plan-req-txt">${escapeHtmlPerfil(plan.requestText || 'Solicitud activa')}</span>
        </div>
        ${msgHtml}
        ${mdHtml}
        ${desyncWarnHtml}
        ${accionesHtml}
    </div>`;
}

function _renderizarBloqueUltimaRespuestaPerfil(ultima) {
    if (!ultima || !ultima.respuesta) return '';
    var fmtHtml = (typeof window.formatearResumenAntigravityHtml === 'function')
        ? window.formatearResumenAntigravityHtml(ultima.respuesta)
        : ('<p class="ag-md-p">' + escapeHtmlPerfil(ultima.respuesta).replace(/\n/g, '<br>') + '</p>');

    var ageTxt = (ultima.ageMs !== null && ultima.ageMs !== undefined)
        ? ('Hace ' + formatearTiempoMonitorPerfil(ultima.ageMs))
        : '';

    var filesHtml = '';
    if (Array.isArray(ultima.archivos) && ultima.archivos.length > 0) {
        filesHtml = `<div class="perfil-ag-files-row">` +
            ultima.archivos.slice(0, 8).map(function(f) {
                return `<span class="perfil-ag-file-chip">📄 ${escapeHtmlPerfil(f)}</span>`;
            }).join('') +
        `</div>`;
    }

    var icoMsg = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
    var icoCopy = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';

    return `
    <div class="perfil-ag-last-response-card">
        <div class="perfil-ag-last-response-head">
            <div class="perfil-ag-last-response-title">
                <span class="onyx-inline-title" style="font-size:12px;">${icoMsg}<span>Última Respuesta de Antigravity</span></span>
                ${ultima.version ? `<span class="perfil-autopc-chip is-version" style="padding: 2px 8px; font-size: 10.5px;">${escapeHtmlPerfil(ultima.version)}</span>` : ''}
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
                ${ageTxt ? `<span class="perfil-ag-last-response-age">${escapeHtmlPerfil(ageTxt)}</span>` : ''}
                <button type="button" class="onyx-autopc-mini-btn" onclick="copiarUltimaRespuestaAutoPC()">${icoCopy}<span>Copiar</span></button>
            </div>
        </div>
        ${ultima.requestText ? `<div class="perfil-ag-last-response-req">Solicitud: <strong>${escapeHtmlPerfil(ultima.requestText)}</strong></div>` : ''}
        <div id="perfil-autopc-last-response-body" class="perfil-ag-last-response-body">${fmtHtml}</div>
        ${filesHtml}
    </div>`;
}

window.copiarUltimaRespuestaAutoPC = function() {
    var el = document.getElementById('perfil-autopc-last-response-body');
    var txt = el ? (el.innerText || el.textContent || '').trim() : '';
    if (!txt) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function() {
            if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('📋 Respuesta de Antigravity copiada', '📋');
        });
    }
};

function _renderizarFilaSubtabAutoPC(item, tipoPanel, idx, totalEnPanel) {
    var meta = obtenerTextoEstadoFilaMonitor(item.status);
    var tiempoItem = item.ageMs !== null && item.ageMs !== undefined
        ? formatearTiempoMonitorPerfil(item.ageMs)
        : '';
    var safeId = String(item.id || '').replace(/[^a-zA-Z0-9_-]/g, '_');
    var escId = escapeHtmlPerfil(String(item.id || ''));
    var imgsCnt = Number(item.imagenesCount) || 0;
    var imgChip = imgsCnt > 0
        ? `<span class="autopc-queue-meta-pill is-img">🖼️ ${imgsCnt}</span>`
        : '';
    var subChip = item.subcategoria
        ? `<span class="autopc-queue-meta-pill">${escapeHtmlPerfil(item.subcategoria)}</span>`
        : '';
    var desfaseChip = (tipoPanel === 'en_cola' && item.desfasePC)
        ? `<span class="autopc-queue-meta-pill is-desync" title="En tu teléfono figura pendiente pero no ha llegado a la cola activa de Auto-PC">⚠️ Por sincronizar con PC</span>`
        : '';

    var tieneResumen = tipoPanel === 'listas' && item.resumenAntigravity;
    var resumenBtn = tieneResumen
        ? `<button type="button" id="perfil-autopc-resumen-btn-${safeId}" class="perfil-autopc-row-sum-btn" onclick="toggleResumenRecienteMonitorPerfil('${safeId}')">💬 Ver respuesta ▾</button>`
        : '';
    var resumenBody = tieneResumen
        ? `<div id="perfil-autopc-resumen-${safeId}" class="perfil-autopc-row-sum-body" style="display: none;">
               ${typeof window.formatearResumenAntigravityHtml === 'function'
                   ? window.formatearResumenAntigravityHtml(item.resumenAntigravity)
                   : escapeHtmlPerfil(item.resumenAntigravity)}
           </div>`
        : '';
    var totalCola = Number(totalEnPanel) || 0;
    var posNum = idx + 1;
    var reorderBtns = '';
    if (tipoPanel === 'en_cola' && item.id && totalCola > 1) {
        reorderBtns = `
            <button type="button" class="btn-autopc-row-reorder is-top" data-reorder-action="top" onclick="moverSolicitudColaDesdeAutoPC('${escId}', 'top', this)" ${idx === 0 ? 'disabled' : ''} aria-label="Mover solicitud #${posNum} al primer puesto de la cola" title="Priorizar de primero en Auto-PC">⇈ 1°</button>
            <button type="button" class="btn-autopc-row-reorder is-up" data-reorder-action="up" onclick="moverSolicitudColaDesdeAutoPC('${escId}', 'up', this)" ${idx === 0 ? 'disabled' : ''} aria-label="Subir solicitud #${posNum} en la cola" title="Subir una posición">▲</button>
            <button type="button" class="btn-autopc-row-reorder is-down" data-reorder-action="down" onclick="moverSolicitudColaDesdeAutoPC('${escId}', 'down', this)" ${idx >= totalCola - 1 ? 'disabled' : ''} aria-label="Bajar solicitud #${posNum} en la cola" title="Bajar una posición">▼</button>`;
    }
    var actionBtn = '';
    if (tipoPanel === 'en_cola' && item.id) {
        actionBtn = `<button type="button" class="btn-autopc-row-cancel" onclick="cancelarSolicitudDesdeAutoPC('${escId}')" aria-label="Quitar solicitud #${posNum} de la cola" title="Quitar de la cola de Auto-PC">✕ Quitar</button>`;
    }

    var rowAttrs = tipoPanel === 'en_cola' ? ` data-autopc-id="${escId}"` : '';
    var rowCls = tipoPanel === 'en_cola' ? 'perfil-autopc-row-wrap is-detailed autopc-reorderable-item' : 'perfil-autopc-row-wrap is-detailed';

    return `
    <div class="${rowCls}"${rowAttrs}>
        <div class="perfil-autopc-row is-detailed">
            <div class="autopc-row-main">
                <div class="autopc-row-top">
                    <span class="perfil-autopc-row-badge ${meta.cls}">${tipoPanel === 'en_cola' ? ('#' + posNum + ' ') : ''}${meta.icon} ${meta.label}</span>
                    ${subChip}${imgChip}${desfaseChip}
                    ${tiempoItem ? `<span class="perfil-autopc-row-time">${escapeHtmlPerfil(tiempoItem)}</span>` : ''}
                </div>
                <div class="autopc-row-title">${escapeHtmlPerfil(item.texto)}</div>
            </div>
            ${(resumenBtn || reorderBtns || actionBtn) ? `<div class="autopc-row-actions">${reorderBtns}${resumenBtn}${actionBtn}</div>` : ''}
        </div>
        ${resumenBody}
    </div>`;
}

function renderizarContenidoMonitorAutoPCPerfil() {
    var resumen = _obtenerResumenAutoPCSeguro();
    var ag = resumen.antigravity || null;
    var tel = resumen.telemetria || null;

    var hbParts = [];
    if (resumen.heartbeatAgeMs !== null && resumen.heartbeatAgeMs !== undefined) {
        hbParts.push('Latido PC hace ' + formatearTiempoMonitorPerfil(resumen.heartbeatAgeMs));
    } else {
        hbParts.push('Sin latido directo aún');
    }
    if (ag && ag.lastStepAgeMs !== null && ag.lastStepAgeMs !== undefined) {
        hbParts.push('Último paso AG hace ' + formatearTiempoMonitorPerfil(ag.lastStepAgeMs));
    }
    var hbTxt = hbParts.join(' · ');

    var icoMonPc = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>';
    var icoRefreshPc = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>';
    var icoPausePc = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
    var icoPlayPc = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
    var icoStopPc = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"></rect></svg>';
    var icoGearPc = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>';
    var icoClockPc = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 14"></polyline></svg>';
    var icoCheckPc = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    var icoAlertPc = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';

    var mqttSt = resumen.mqtt || (window.MonarcaMQTT && typeof window.MonarcaMQTT.getStatus === 'function' ? window.MonarcaMQTT.getStatus() : null);
    var mqttChip = '';
    if (resumen.mqttDesincronizado) {
        mqttChip = `<button type="button" class="perfil-autopc-chip is-warn is-clickable" onclick="abrirModalConfigMQTT()" title="Tu teléfono está en otro canal MQTT que Auto-PC">${icoAlertPc}<span>Canal MQTT desfasado</span></button>`;
    } else if (mqttSt && mqttSt.connected) {
        var mqttLabel = mqttSt.pcOnline === true
            ? ('MQTT en vivo' + (mqttSt.lastLatencyMs ? (' · ' + mqttSt.lastLatencyMs + 'ms') : (mqttSt.encrypted ? ' · E2E' : '')))
            : (mqttSt.pcOnline === false ? 'MQTT · PC cerrada' : 'MQTT conectado');
        var mqttCls = mqttSt.pcOnline === false ? 'is-warn' : 'is-mqtt-live';
        mqttChip = `<button type="button" class="perfil-autopc-chip ${mqttCls} is-clickable" onclick="abrirModalConfigMQTT()" title="Estado y ajustes del canal MQTT"><span class="onyx-autopc-dot"></span><span>${escapeHtmlPerfil(mqttLabel)}</span></button>`;
    } else if (mqttSt && mqttSt.connecting) {
        mqttChip = `<button type="button" class="perfil-autopc-chip is-warn is-clickable" onclick="abrirModalConfigMQTT()">MQTT conectando...</button>`;
    } else {
        mqttChip = `<button type="button" class="perfil-autopc-chip is-clickable" onclick="abrirModalConfigMQTT()">${icoGearPc}<span>Conectar MQTT</span></button>`;
    }

    var proyectoChip = resumen.proyecto
        ? `<span class="perfil-autopc-chip">${icoMonPc}<span>${escapeHtmlPerfil(resumen.proyecto)}</span></span>`
        : '';

    var agChip = '';
    if (resumen.antigravityVisible === true) {
        agChip = `<span class="perfil-autopc-chip is-ok"><span class="onyx-autopc-dot"></span><span>Antigravity conectado</span></span>`;
    } else if (resumen.antigravityVisible === false && resumen.antigravityMinimized && resumen.nivel !== 'offline') {
        agChip = `<span class="perfil-autopc-chip is-minimized">${icoPausePc}<span>Antigravity minimizado</span></span>`;
    } else if (resumen.antigravityVisible === false && resumen.nivel !== 'offline') {
        agChip = `<span class="perfil-autopc-chip is-warn">${icoAlertPc}<span>Sin ventana Antigravity</span></span>`;
    }

    var verChip = (ag && ag.versionDetected)
        ? `<span class="perfil-autopc-chip is-version">${escapeHtmlPerfil(ag.versionDetected)}</span>`
        : '';

    var typingChip = '';
    if (tel && tel.typingMode) {
        var tModeLow = String(tel.typingMode).toLowerCase();
        var tCps = Number(tel.typingCharsPerSec) || 45;
        typingChip = tModeLow === 'typewriter'
            ? `<span class="perfil-autopc-chip">${tCps} car/s${tel.inputCalibrated ? ' · Casilla fijada' : ''}</span>`
            : `<span class="perfil-autopc-chip">Pegar (Ctrl+V)${tel.inputCalibrated ? ' · Casilla fijada' : ''}</span>`;
    }

    var alertaHtml = resumen.alertaStuck
        ? `<div class="perfil-autopc-alert">${icoAlertPc}<span>${escapeHtmlPerfil(resumen.alertaStuck)}</span></div>`
        : '';

    var desfaseBannerHtml = '';
    if (resumen.desfasePendientes) {
        var pcCnt = (resumen.cola && resumen.cola.pcPendingCount !== null && resumen.cola.pcPendingCount !== undefined)
            ? resumen.cola.pcPendingCount
            : 0;
        var phCnt = (resumen.cola && resumen.cola.phonePendingCount) || 0;
        desfaseBannerHtml = `
        <div class="autopc-desync-banner">
            <div style="min-width: 0; flex: 1;">
                <strong>🔄 Desfase detectado entre tu teléfono (${phCnt}) y Auto-PC (${pcCnt})</strong>
                <p>Pulsa <b>Reiniciar programación</b> para verificar cuáles pendientes faltan en PC, enviárselas al instante y arrancar Antigravity.</p>
            </div>
        </div>`;
    }

    var recState = window.AUTOPC_RECONCILE_STATE || null;
    var recBusy = Boolean(recState && recState.running);
    var recFeedbackHtml = '';
    if (recState && recState.running) {
        recFeedbackHtml = `<div class="autopc-reconcile-banner is-busy">⏳ ${escapeHtmlPerfil(recState.stage || 'Sincronizando cola con Auto-PC...')}</div>`;
    } else if (recState && recState.error && (Date.now() - (Number(recState.updatedAt) || 0)) < 45000) {
        recFeedbackHtml = `<div class="autopc-reconcile-banner is-error">⚠️ ${escapeHtmlPerfil(recState.error)}</div>`;
    } else if (recState && recState.result && recState.result.ok && (Date.now() - (Number(recState.updatedAt) || 0)) < 45000) {
        var rr = recState.result;
        var rParts = [];
        rParts.push('Verificadas: ' + (rr.checkedCount || 0));
        if (rr.doneConfirmedCount > 0) rParts.push('✅ ' + rr.doneConfirmedCount + ' ya lista(s)');
        rParts.push('⏳ ' + (rr.totalPendingPc || 0) + ' en cola PC');
        if (rr.autoStarted) rParts.push('▶ Antigravity activo');
        recFeedbackHtml = `<div class="autopc-reconcile-banner is-ok">${escapeHtmlPerfil(rParts.join(' · '))}</div>`;
    }

    var planPendienteHtml = _renderizarBloquePlanPendientePerfil(resumen.planPendiente);
    var ultimaRespuestaHtml = _renderizarBloqueUltimaRespuestaPerfil(resumen.ultimaRespuesta);

    var agLivePanelHtml = '';
    var hayTrabajoActivoReal = Boolean(
        resumen.nivel === 'working' ||
        (resumen.solicitudActual && resumen.solicitudActual.status === 'running')
    );
    if (ag && !resumen.planPendiente && hayTrabajoActivoReal) {
        var faseIdx = obtenerFaseIndiceAntigravity(ag.phaseCode);
        var pct = Math.max(5, Math.min(100, Number(ag.progressPct) || 15));
        var hitos = [
            { idx: 0, lbl: 'Analizar' },
            { idx: 1, lbl: 'Programar' },
            { idx: 2, lbl: 'Probar' },
            { idx: 3, lbl: 'Publicar' }
        ];
        var hitosHtml = hitos.map(function(h) {
            var cls = faseIdx > h.idx ? 'is-done' : (faseIdx === h.idx ? 'is-active' : '');
            return `<span class="perfil-ag-step-pill ${cls}">${faseIdx > h.idx ? '✓ ' : ''}${h.lbl}</span>`;
        }).join('');

        var filesHtml = '';
        if (Array.isArray(ag.filesTouched) && ag.filesTouched.length > 0) {
            filesHtml = `<div class="perfil-ag-files-row">` +
                ag.filesTouched.map(function(f) {
                    return `<span class="perfil-ag-file-chip">📄 ${escapeHtmlPerfil(f)}</span>`;
                }).join('') +
            `</div>`;
        }

        var bitacoraHtml = '';
        if (Array.isArray(ag.recentSteps) && ag.recentSteps.length > 0) {
            bitacoraHtml = `
            <details class="perfil-ag-steps-details">
                <summary class="perfil-ag-steps-summary">
                    <span>📋 Bitácora en vivo de Antigravity (${ag.stepsCount || ag.recentSteps.length} pasos)</span>
                    <span class="perfil-ag-chev">▾</span>
                </summary>
                <div class="perfil-ag-steps-list">
                    ${ag.recentSteps.slice().reverse().map(function(stepTxt, idxR) {
                        return `<div class="perfil-ag-step-line ${idxR === 0 ? 'is-latest' : ''}">${escapeHtmlPerfil(stepTxt)}</div>`;
                    }).join('')}
                </div>
            </details>`;
        }

        agLivePanelHtml = `
        <div class="perfil-ag-live-panel">
            <div class="perfil-ag-phase-row">
                <span class="perfil-ag-phase-badge">${escapeHtmlPerfil(ag.phaseLabel || '⚙️ Trabajando en Antigravity')}</span>
                <span class="perfil-ag-pct">${pct}% · ${Number(ag.stepsCount) || 0} pasos</span>
            </div>
            <div class="perfil-ag-progress-track">
                <div class="perfil-ag-progress-fill ${ag.phaseCode === 'completed' ? 'is-done' : ''}" style="width: ${pct}%;"></div>
            </div>
            <div class="perfil-ag-milestones">${hitosHtml}</div>
            ${ag.currentAction ? `
                <div class="perfil-ag-action-now">
                    <span class="perfil-ag-action-dot"></span>
                    <span class="perfil-ag-action-txt">${escapeHtmlPerfil(ag.currentAction)}</span>
                </div>
            ` : ''}
            ${filesHtml}
            ${bitacoraHtml}
        </div>`;
    }

    var quotaBarHtml = (typeof renderizarBarraTokensAntigravity === 'function')
        ? renderizarBarraTokensAntigravity(resumen.telemetria, resumen.listas ? resumen.listas.length : 0)
        : '';

    var actualHtml = '';
    if (!resumen.planPendiente) {
        if (resumen.solicitudActual) {
            var tiempoAct = resumen.solicitudActual.elapsedMs > 0
                ? `<span class="perfil-autopc-timer">⏱️ ${formatearTiempoMonitorPerfil(resumen.solicitudActual.elapsedMs)}</span>`
                : '';
            var tagEstadoAct = resumen.solicitudActual.status === 'running' ? 'TRABAJANDO AHORA' : 'SIGUIENTE EN COLA';
            actualHtml = `
            <div class="perfil-autopc-current">
                <div class="perfil-autopc-current-top">
                    <span class="perfil-autopc-current-label">${tagEstadoAct}</span>
                    ${tiempoAct}
                </div>
                <div class="perfil-autopc-current-text">${escapeHtmlPerfil(resumen.solicitudActual.texto)}</div>
                ${agLivePanelHtml || `<div class="perfil-autopc-current-detail">${escapeHtmlPerfil(resumen.resumenTexto)}</div>`}
            </div>`;
        } else {
            actualHtml = `
            <div class="perfil-autopc-current is-empty">
                <div class="perfil-autopc-current-detail">${escapeHtmlPerfil(resumen.resumenTexto)}</div>
            </div>`;
        }
    }

    var engUp = String(resumen.engineState || '').toUpperCase();
    var isRunningPc = engUp === 'RUNNING';
    var isPausedPc = engUp === 'PAUSED';
    var pcConectadoMqtt = Boolean(mqttSt && mqttSt.connected && mqttSt.pcOnline !== false && resumen.nivel !== 'offline');

    var controlsHtml = `
    <div class="perfil-mqtt-controls" aria-label="Control remoto Auto-PC">
        <button type="button" id="btn-autopc-reiniciar-prog" class="btn-perfil-mqtt-cmd is-restart ${recBusy ? 'is-loading' : ''}" ${recBusy ? 'disabled' : ''} onclick="if(typeof reiniciarProgramacionAutoPC==='function') reiniciarProgramacionAutoPC();" title="Verifica con Auto-PC cuáles pendientes siguen sin hacerse, actualiza su cola e inicia Antigravity automáticamente">
            ${recBusy ? ('<span class="onyx-spin">' + icoRefreshPc + '</span><span>Verificando...</span>') : (icoRefreshPc + '<span>Reiniciar programación</span>')}
        </button>
        ${pcConectadoMqtt ? (isRunningPc
            ? `<button type="button" class="btn-perfil-mqtt-cmd is-amber" onclick="enviarComandoRemotoAutoPCPerfil('pause')">${icoPausePc}<span>Pausar</span></button>`
            : `<button type="button" class="btn-perfil-mqtt-cmd is-emerald" onclick="enviarComandoRemotoAutoPCPerfil('start')">${icoPlayPc}<span>${isPausedPc ? 'Reanudar' : 'Iniciar'}</span></button>`) : ''}
        ${pcConectadoMqtt ? `<button type="button" class="btn-perfil-mqtt-cmd is-rose" onclick="enviarComandoRemotoAutoPCPerfil('stop')">${icoStopPc}<span>Detener</span></button>` : ''}
        <button type="button" class="btn-perfil-mqtt-cmd" onclick="abrirModalConfigMQTT()" title="Ajustes MQTT">${icoGearPc}<span>MQTT</span></button>
    </div>`;

    var enColaLista = Array.isArray(resumen.enColaLista) ? resumen.enColaLista : [];
    var enCursoLista = Array.isArray(resumen.enCursoLista) ? resumen.enCursoLista : [];
    var listasLista = Array.isArray(resumen.listasLista) ? resumen.listasLista : [];

    var countPending = Math.max(Number(resumen.cola.pending) || 0, enColaLista.length);
    var countRunning = Math.max(Number(resumen.cola.running) || 0, enCursoLista.length);
    var countDone = Math.max(Number(resumen.cola.done) || 0, listasLista.length);
    var offlineNote = (resumen.cola && resumen.cola.offlinePending > 0)
        ? ` · ${resumen.cola.offlinePending} offline`
        : '';

    var curTab = (AUTOPC_SUBTAB_ACTIVA === 'en_curso' || AUTOPC_SUBTAB_ACTIVA === 'listas') ? AUTOPC_SUBTAB_ACTIVA : 'en_cola';

    var enColaHtml = enColaLista.length > 0
        ? enColaLista.map(function(item, i) { return _renderizarFilaSubtabAutoPC(item, 'en_cola', i, enColaLista.length); }).join('')
        : `<div class="autopc-subtab-empty">No hay solicitudes pendientes en cola ahora mismo.</div>`;

    var enCursoHtml = enCursoLista.length > 0
        ? enCursoLista.map(function(item, i) { return _renderizarFilaSubtabAutoPC(item, 'en_curso', i, enCursoLista.length); }).join('')
        : `<div class="autopc-subtab-empty">No hay ninguna solicitud ejecutándose en Antigravity en este momento.</div>`;

    var listasHtml = listasLista.length > 0
        ? listasLista.slice(0, 20).map(function(item, i) { return _renderizarFilaSubtabAutoPC(item, 'listas', i, Math.min(20, listasLista.length)); }).join('')
        : `<div class="autopc-subtab-empty">Aún no hay solicitudes completadas recientemente.</div>`;

    return `
        <div class="perfil-autopc-header">
            <div class="perfil-autopc-title-wrap">
                <div class="perfil-autopc-title-row">
                    <span class="perfil-autopc-dot nivel-${escapeHtmlPerfil(resumen.nivel)}"></span>
                    <h2 class="onyx-inline-title" style="margin: 0; font-size: 16.5px; color: #ffffff; font-weight: 800;">${icoMonPc}<span>Auto-PC · Antigravity</span></h2>
                </div>
                <span class="perfil-autopc-hb">${escapeHtmlPerfil(hbTxt)}</span>
            </div>
            <span class="perfil-autopc-status-pill nivel-${escapeHtmlPerfil(resumen.nivel)}">${escapeHtmlPerfil(resumen.badgeTexto)}</span>
        </div>

        ${(mqttChip || proyectoChip || agChip || verChip || typingChip) ? `<div class="perfil-autopc-chips">${mqttChip}${proyectoChip}${agChip}${verChip}${typingChip}</div>` : ''}
        ${controlsHtml}
        ${recFeedbackHtml}
        ${desfaseBannerHtml}
        ${alertaHtml}
        ${planPendienteHtml}
        ${actualHtml}
        ${quotaBarHtml}

        <div class="perfil-autopc-kpis">
            <div class="perfil-autopc-kpi is-pending">
                <span class="perfil-autopc-kpi-val">${countPending}</span>
                <span class="perfil-autopc-kpi-lbl">${icoClockPc}<span>En cola${escapeHtmlPerfil(offlineNote)}</span></span>
            </div>
            <div class="perfil-autopc-kpi is-running">
                <span class="perfil-autopc-kpi-val">${countRunning}</span>
                <span class="perfil-autopc-kpi-lbl">${icoPlayPc}<span>En curso</span></span>
            </div>
            <div class="perfil-autopc-kpi is-done">
                <span class="perfil-autopc-kpi-val">${countDone}</span>
                <span class="perfil-autopc-kpi-lbl">${icoCheckPc}<span>Listas</span></span>
            </div>
        </div>

        <!-- SUB-APARTADOS CON PESTAÑAS HORIZONTALES -->
        <div class="autopc-subtabs-wrap">
            <div class="autopc-subtabs-bar" role="tablist" aria-label="Estados de la cola de Auto-PC" onkeydown="manejarTecladoTabsAutoPC(event)">
                <button type="button" id="autopc-tab-btn-en_cola" class="autopc-subtab-btn ${curTab === 'en_cola' ? 'is-active' : ''}" role="tab" aria-selected="${curTab === 'en_cola' ? 'true' : 'false'}" tabindex="${curTab === 'en_cola' ? '0' : '-1'}" onclick="cambiarSubtabAutoPC('en_cola')">
                    ${icoClockPc}<span>En cola (${enColaLista.length})</span>
                </button>
                <button type="button" id="autopc-tab-btn-en_curso" class="autopc-subtab-btn ${curTab === 'en_curso' ? 'is-active' : ''}" role="tab" aria-selected="${curTab === 'en_curso' ? 'true' : 'false'}" tabindex="${curTab === 'en_curso' ? '0' : '-1'}" onclick="cambiarSubtabAutoPC('en_curso')">
                    ${icoPlayPc}<span>En curso (${enCursoLista.length})</span>
                </button>
                <button type="button" id="autopc-tab-btn-listas" class="autopc-subtab-btn ${curTab === 'listas' ? 'is-active' : ''}" role="tab" aria-selected="${curTab === 'listas' ? 'true' : 'false'}" tabindex="${curTab === 'listas' ? '0' : '-1'}" onclick="cambiarSubtabAutoPC('listas')">
                    ${icoCheckPc}<span>Listas (${listasLista.length})</span>
                </button>
            </div>

            <div class="autopc-subtabs-panels">
                <section id="autopc-panel-en_cola" class="autopc-subtab-panel" role="tabpanel" aria-labelledby="autopc-tab-btn-en_cola" ${curTab === 'en_cola' ? '' : 'hidden'}>
                    <div id="autopc-en-cola-list" class="perfil-autopc-list">${enColaHtml}</div>
                </section>
                <section id="autopc-panel-en_curso" class="autopc-subtab-panel" role="tabpanel" aria-labelledby="autopc-tab-btn-en_curso" ${curTab === 'en_curso' ? '' : 'hidden'}>
                    ${enCursoLista.length > 0 ? '<div style="display:flex; justify-content:flex-end; margin-bottom:8px;"><button type="button" class="onyx-autopc-mini-btn is-warn" onclick="limpiarSolicitudesPegadasAutoPC()">Limpiar pegadas</button></div>' : ''}
                    <div class="perfil-autopc-list">${enCursoHtml}</div>
                </section>
                <section id="autopc-panel-listas" class="autopc-subtab-panel" role="tabpanel" aria-labelledby="autopc-tab-btn-listas" ${curTab === 'listas' ? '' : 'hidden'}>
                    <div class="perfil-autopc-list">${listasHtml}</div>
                </section>
            </div>
        </div>

        ${ultimaRespuestaHtml}

        <div class="perfil-autopc-footer">
            <button type="button" class="btn-perfil-autopc-link" onclick="cambiarVista('vista-ideas'); if(typeof abrirDetalleCategoriaIdeas === 'function') abrirDetalleCategoriaIdeas('✨ Emily');">
                💡 Ver cola en Ideas
            </button>
            <button type="button" class="btn-perfil-autopc-link is-done-link" onclick="if(typeof verSolicitudAutoPCEnOperatividad === 'function') verSolicitudAutoPCEnOperatividad();">
                📋 Operatividad &amp; Hechas
            </button>
        </div>
    `;
}

function actualizarTarjetaMonitorAutoPCPerfil() {
    var resumenTop = _obtenerResumenAutoPCSeguro();
    var topPill = document.getElementById('top-autopc-live-pill');
    var topPillTxt = document.getElementById('top-autopc-pill-txt');
    if (topPill) {
        var activoTop = Boolean(
            (resumenTop.heartbeatAgeMs !== null && resumenTop.heartbeatAgeMs !== undefined && resumenTop.heartbeatAgeMs <= 210000) ||
            (resumenTop.cola && (Number(resumenTop.cola.running) > 0 || Number(resumenTop.cola.pending) > 0))
        );
        topPill.style.display = activoTop ? 'inline-flex' : 'none';
        if (activoTop && topPillTxt) {
            var runN = Number(resumenTop.cola && resumenTop.cola.running) || 0;
            var penN = Number(resumenTop.cola && resumenTop.cola.pending) || 0;
            topPillTxt.textContent = runN > 0 ? ('PC · ' + runN + ' activa') : (penN > 0 ? ('PC · ' + penN + ' cola') : 'PC vivo');
        }
    }

    ['perfil-autopc-summary-card', 'home-autopc-summary-card'].forEach(function(cid) {
        var summaryCard = document.getElementById(cid);
        if (summaryCard) {
            var nextSummaryHtml = renderizarTarjetaResumenAutoPCEnPerfil();
            if (nextSummaryHtml !== summaryCard._lastMonitorHtml) {
                summaryCard._lastMonitorHtml = nextSummaryHtml;
                summaryCard.innerHTML = nextSummaryHtml;
            }
        }
    });

    var card = document.getElementById('autopc-live-monitor-card') || document.getElementById('perfil-autopc-monitor-card');
    if (!card) return;

    // Actualizar silenciosamente el archivo de resumen de 3 días (Hoy / Ayer / Antier)
    if (typeof actualizarTarjetaResumenDiarioAutoPC === 'function') {
        try { actualizarTarjetaResumenDiarioAutoPC(); } catch (eRD) {}
    }

    var nextCardHtml = renderizarContenidoMonitorAutoPCPerfil();
    if (nextCardHtml === card._lastMonitorHtml) {
        return;
    }

    // Preservar estado abierto de <details>, resúmenes expandidos, textarea de respuesta, foco de reorden y scroll
    var det = card.querySelector('.perfil-ag-steps-details');
    var detAbierto = !!(det && det.open);
    var abiertosIds = [];
    card.querySelectorAll('.perfil-autopc-row-sum-body').forEach(function(b) {
        if (b.style.display === 'block' && b.id) abiertosIds.push(b.id);
    });

    var activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    var focusedReorder = null;
    if (activeEl && card.contains(activeEl) && activeEl.getAttribute) {
        var rAct = activeEl.getAttribute('data-reorder-action');
        var rRow = activeEl.closest ? activeEl.closest('[data-autopc-id]') : null;
        if (rAct && rRow) {
            focusedReorder = {
                id: rRow.getAttribute('data-autopc-id') || '',
                action: rAct
            };
        }
    }

    var replyInput = document.getElementById('perfil-autopc-plan-reply-input');
    var replyVal = replyInput ? replyInput.value : '';
    var replyFocused = Boolean(replyInput && activeEl === replyInput);
    var replySelStart = replyFocused && typeof replyInput.selectionStart === 'number' ? replyInput.selectionStart : null;
    var replySelEnd = replyFocused && typeof replyInput.selectionEnd === 'number' ? replyInput.selectionEnd : null;

    var planReader = document.getElementById('perfil-autopc-plan-reader');
    var planScrollTop = planReader ? planReader.scrollTop : 0;

    var lastRespBody = document.getElementById('perfil-autopc-last-response-body');
    var lastRespScrollTop = lastRespBody ? lastRespBody.scrollTop : 0;

    var tabBar = card.querySelector('.autopc-subtabs-bar');
    var tabScrollLeft = tabBar ? tabBar.scrollLeft : 0;

    card._lastMonitorHtml = nextCardHtml;
    card.innerHTML = nextCardHtml;

    if (detAbierto) {
        var detNuevo = card.querySelector('.perfil-ag-steps-details');
        if (detNuevo) detNuevo.open = true;
    }
    abiertosIds.forEach(function(bid) {
        var bNew = document.getElementById(bid);
        if (bNew) bNew.style.display = 'block';
        var btnId = bid.replace('perfil-autopc-resumen-', 'perfil-autopc-resumen-btn-');
        var btnNew = document.getElementById(btnId);
        if (btnNew) btnNew.classList.add('is-open');
    });

    var newReplyInput = document.getElementById('perfil-autopc-plan-reply-input');
    if (newReplyInput && replyVal) {
        newReplyInput.value = replyVal;
    }
    if (newReplyInput && replyFocused) {
        try {
            newReplyInput.focus({ preventScroll: true });
            if (replySelStart !== null && replySelEnd !== null) {
                newReplyInput.setSelectionRange(replySelStart, replySelEnd);
            }
        } catch (e) {}
    } else if (focusedReorder && focusedReorder.id) {
        var safeRowTarget = card.querySelector('.perfil-autopc-row-wrap[data-autopc-id="' + focusedReorder.id.replace(/"/g, '\\"') + '"]');
        var focusTarget = safeRowTarget && (
            safeRowTarget.querySelector('[data-reorder-action="' + focusedReorder.action + '"]:not(:disabled)') ||
            safeRowTarget.querySelector('.btn-autopc-row-reorder:not(:disabled)')
        );
        if (focusTarget) {
            try { focusTarget.focus({ preventScroll: true }); } catch (e3) {}
        }
    }

    var newPlanReader = document.getElementById('perfil-autopc-plan-reader');
    if (newPlanReader && planScrollTop > 0) {
        newPlanReader.scrollTop = planScrollTop;
    }

    var newLastRespBody = document.getElementById('perfil-autopc-last-response-body');
    if (newLastRespBody && lastRespScrollTop > 0) {
        newLastRespBody.scrollTop = lastRespScrollTop;
    }

    var newTabBar = card.querySelector('.autopc-subtabs-bar');
    if (newTabBar && tabScrollLeft > 0) {
        newTabBar.scrollLeft = tabScrollLeft;
    }
}

function renderizarContenidoModoProgramacionAutoPCPerfil() {
    var modoActual = (typeof window.obtenerModoProgramacionAutoPC === 'function')
        ? window.obtenerModoProgramacionAutoPC()
        : 'asistido';
    var esAuto = modoActual === 'automatico';
    var resumenTel = _obtenerResumenAutoPCSeguro();
    var modoPcWire = resumenTel && resumenTel.telemetria && resumenTel.telemetria.executionMode
        ? String(resumenTel.telemetria.executionMode).toLowerCase()
        : '';
    var pcConcuerda = Boolean(
        !modoPcWire ||
        (esAuto && modoPcWire === 'automatic') ||
        (!esAuto && modoPcWire === 'assisted')
    );

    var telPc = (resumenTel && resumenTel.telemetria) ? resumenTel.telemetria : {};
    var alarmPcKnown = (typeof telPc.alarmEnabled === 'boolean');
    var alarmLocalPref = (function() {
        try {
            var v = localStorage.getItem('monarca_autopc_alarm_mode');
            if (v === 'off') return false;
            if (v === 'on') return true;
        } catch (e) {}
        return true;
    })();
    var pendingAlarm = window._AUTOPC_ALARM_PENDING || null;
    var hasFreshPending = Boolean(pendingAlarm && (Date.now() - Number(pendingAlarm.ts || 0)) < 12000);
    if (hasFreshPending && alarmPcKnown && telPc.alarmEnabled === pendingAlarm.val) {
        window._AUTOPC_ALARM_PENDING = null;
        hasFreshPending = false;
    }
    var alarmActiva = hasFreshPending
        ? Boolean(pendingAlarm.val)
        : (alarmPcKnown ? telPc.alarmEnabled : alarmLocalPref);
    var alarmSonando = Boolean(telPc.alarmRinging);
    var alarmSyncTxt = hasFreshPending
        ? ' · Sync PC...'
        : (alarmPcKnown ? ' · PC ✓' : '');

    return `
        <div class="perfil-autopc-mode-head">
            <div>
                <h3 style="margin: 0; font-size: 14px; color: #fafafa; font-weight: 700;">Modo de Programación Antigravity</h3>
                <p class="perfil-autopc-mode-sub">Define cómo trabaja Auto-PC y tu teléfono al enviar solicitudes.</p>
            </div>
            <span class="perfil-autopc-mode-badge ${esAuto ? 'is-auto' : 'is-assisted'}">
                ${esAuto ? 'Automático' : 'Asistido'}${modoPcWire ? (pcConcuerda ? ' · PC ✓' : ' · Sync PC...') : ''}
            </span>
        </div>

        <div class="perfil-autopc-mode-grid">
            <button type="button" id="btn-perfil-modo-automatico"
                class="perfil-autopc-mode-opt ${esAuto ? 'is-active is-auto' : ''}"
                onclick="seleccionarModoProgramacionAutoPCPerfil('automatico')">
                <div class="perfil-autopc-mode-opt-top">
                    <span>Automático</span>
                    ${esAuto ? '<span class="perfil-autopc-mode-check">ACTIVO</span>' : ''}
                </div>
                <small>Agrega al final de cada mensaje: <em>«No hagas implementation plan, lleva a cabo la solicitud de manera correcta.»</em> Antigravity ejecuta sin pausar.</small>
            </button>

            <button type="button" id="btn-perfil-modo-asistido"
                class="perfil-autopc-mode-opt ${!esAuto ? 'is-active is-assisted' : ''}"
                onclick="seleccionarModoProgramacionAutoPCPerfil('asistido')">
                <div class="perfil-autopc-mode-opt-top">
                    <span>Asistido</span>
                    ${!esAuto ? '<span class="perfil-autopc-mode-check">ACTIVO</span>' : ''}
                </div>
                <small>Permite Implementation Plan; Auto-PC se pausa realmente y te envía notificación urgente al teléfono esperando tu respuesta.</small>
            </button>
        </div>

        <div class="perfil-autopc-mode-head" style="margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.07);">
            <div>
                <h3 style="margin: 0; font-size: 14px; color: #fafafa; font-weight: 700;">Alarma Sonora en Auto-PC</h3>
                <p class="perfil-autopc-mode-sub">Cambia a Sin Alarma cuando programes a distancia para evitar que suene en la PC.</p>
            </div>
            <span class="perfil-autopc-mode-badge ${alarmActiva ? 'is-auto' : 'is-assisted'}">
                ${alarmActiva ? 'Modo Alarma' : 'Sin Alarma'}${alarmSyncTxt}
            </span>
        </div>

        ${alarmSonando ? `
        <div style="margin: 8px 0; padding: 9px 11px; border-radius: 10px; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.32); display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
            <span style="font-size: 12px; font-weight: 700; color: #fde68a;">La alarma está sonando ahora en tu PC</span>
            <button type="button" onclick="apagarAlarmaRemotaAutoPC()" style="padding: 6px 11px; border-radius: 8px; border: none; background: #ffffff; color: #09090b; font-size: 11.5px; font-weight: 700; cursor: pointer;">
                Apagar ahora
            </button>
        </div>` : ''}

        <div class="perfil-autopc-mode-grid">
            <button type="button"
                class="perfil-autopc-mode-opt ${alarmActiva ? 'is-active is-auto' : ''}"
                onclick="seleccionarModoAlarmaAutoPCPerfil(true)">
                <div class="perfil-autopc-mode-opt-top">
                    <span>Modo Alarma</span>
                    ${alarmActiva ? '<span class="perfil-autopc-mode-check">ACTIVO</span>' : ''}
                </div>
                <small>Suena un aviso suave en tu PC cuando finaliza una solicitud hasta que vuelvas y la apagues.</small>
            </button>

            <button type="button"
                class="perfil-autopc-mode-opt ${!alarmActiva ? 'is-active is-assisted' : ''}"
                onclick="seleccionarModoAlarmaAutoPCPerfil(false)">
                <div class="perfil-autopc-mode-opt-top">
                    <span>Sin Alarma</span>
                    ${!alarmActiva ? '<span class="perfil-autopc-mode-check">ACTIVO</span>' : ''}
                </div>
                <small>Silencio total en tu PC (y apaga cualquier alarma que esté sonando). Ideal para programar a distancia.</small>
            </button>
        </div>

        ${renderizarBloqueEnergiaAutoPCPerfil(telPc)}
    `;
}

function renderizarBloqueEnergiaAutoPCPerfil(tel) {
    var pg = (tel && tel.powerGuard && typeof tel.powerGuard === 'object') ? tel.powerGuard : {};
    var pgEnabled = (typeof pg.enabled === 'boolean') ? pg.enabled : (localStorage.getItem('monarca_autopc_pg_on') !== 'off');
    var offMin = Number(pg.offlineMinutesLimit) || Number(localStorage.getItem('monarca_autopc_pg_min')) || 5;
    var bat = (pg.battery && typeof pg.battery === 'object') ? pg.battery : null;
    var batTxt = 'Sin lectura aún';
    if (bat && bat.supported) {
        batTxt = (bat.onAc ? 'Enchufada' : 'En batería') + (bat.hasBattery ? (' · ' + bat.percent + '%') : '');
    }
    var alertTelOn = localStorage.getItem('monarca_autopc_outage_alert') !== 'off';
    var manualBatWork = Boolean(pg.manualBatteryWork);
    var unattPct = Number(pg.unattendedBatteryPct) || 80;
    var estadoLuzBadge = '';
    if (bat && bat.supported && !bat.onAc) {
        if (manualBatWork) {
            estadoLuzBadge = '<div style="margin:6px 0 8px 0; padding:8px 10px; border-radius:9px; background:#141419; border:1px solid rgba(255,255,255,0.12); color:#e4e4e7; font-size:12px; font-weight:600;">Trabajando manualmente en batería (' + bat.percent + '%). Protección corte de luz (≤' + unattPct + '%) en pausa mientras sigas activo.</div>';
        } else {
            estadoLuzBadge = '<div style="margin:6px 0 8px 0; padding:8px 10px; border-radius:9px; background:rgba(244,63,94,0.12); border:1px solid rgba(244,63,94,0.32); color:#fecdd3; font-size:12px; font-weight:700;">Corte de luz detectado · Sin usuario en la PC · Batería ' + bat.percent + '% (se apagará al bajar de ' + unattPct + '% o tras ' + offMin + ' min sin internet).</div>';
        }
    } else if (window._AUTOPC_OUTAGE_STATE && window._AUTOPC_OUTAGE_STATE.alertedSilence) {
        estadoLuzBadge = '<div style="margin:6px 0 8px 0; padding:8px 10px; border-radius:9px; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.32); color:#fde68a; font-size:12px; font-weight:700;">Auto-PC perdió conexión súbitamente estando enchufada (posible corte de luz o internet). Si no vuelve en ' + offMin + ' min, se apagará sola.</div>';
    }

    return `
        <div class="perfil-autopc-mode-head" style="margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.07);">
            <div>
                <h3 style="margin: 0; font-size: 14px; color: #fafafa; font-weight: 700;">Energía y Protección de Laptop</h3>
                <p class="perfil-autopc-mode-sub">Apaga o suspende tu laptop a distancia y recibe alerta si se va la luz o el internet.</p>
            </div>
            <span class="perfil-autopc-mode-badge is-auto">${batTxt}</span>
        </div>

        ${estadoLuzBadge}

        <div class="pc-power-btn-grid">
            <button type="button" class="pc-power-btn is-danger" onclick="apagarPCRemotoAutoPC()">Apagar PC</button>
            <button type="button" class="pc-power-btn" onclick="suspenderPCRemotoAutoPC()">Suspender</button>
            <button type="button" class="pc-power-btn" onclick="cancelarApagadoPCRemotoAutoPC()">Cancelar</button>
        </div>

        <div class="pc-power-guard-box">
            <label style="display: flex; align-items: center; gap: 8px; font-size: 12px; color: #e4e4e7; font-weight: 600; cursor: pointer;">
                <input type="checkbox" ${pgEnabled ? 'checked' : ''} onchange="configurarProteccionEnergiaAutoPC(this.checked, null)" style="width: 15px; height: 15px; accent-color: #ffffff;">
                <span>Apagar PC si pierde internet</span>
            </label>
            <select onchange="configurarProteccionEnergiaAutoPC(null, this.value)" style="background: #060608; border: 1px solid rgba(255,255,255,0.12); color: #fafafa; border-radius: 8px; padding: 5px 8px; font-size: 11.5px; font-weight: 600;">
                <option value="3" ${offMin === 3 ? 'selected' : ''}>3 min</option>
                <option value="5" ${offMin === 5 ? 'selected' : ''}>5 min</option>
                <option value="10" ${offMin === 10 ? 'selected' : ''}>10 min</option>
                <option value="15" ${offMin === 15 ? 'selected' : ''}>15 min</option>
            </select>
            <label style="width: 100%; display: flex; align-items: center; gap: 8px; font-size: 12px; color: #d4d4d8; font-weight: 600; cursor: pointer; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.06);">
                <input type="checkbox" ${alertTelOn ? 'checked' : ''} onchange="toggleAlertaCorteLuzTelefono(this.checked)" style="width: 15px; height: 15px; accent-color: #ffffff;">
                <span>Notificarme en mi teléfono si se va la luz / internet en casa</span>
            </label>
            <div style="width: 100%; font-size: 11px; color: #71717a; line-height: 1.45;">
                <strong style="color:#a1a1aa;">Protección inteligente activa:</strong> si se va la luz estando lejos (sin actividad manual), Auto-PC apaga tu laptop limpia al bajar de <strong>${unattPct}%</strong> o tras <strong>${offMin} min</strong> sin internet. Si la desconectas en casa para trabajar tú manualmente, detecta tu teclado/mouse y <strong>no</strong> la apaga al ${unattPct}%.
            </div>
        </div>
    `;
}

function toggleAlertaCorteLuzTelefono(enabled) {
    try { localStorage.setItem('monarca_autopc_outage_alert', enabled ? 'on' : 'off'); } catch (e) {}
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(enabled ? '🔔 Alerta de corte de luz activada en este teléfono' : '🔕 Alerta de corte de luz desactivada', enabled ? '⚡' : '🔕');
    }
}

window._AUTOPC_OUTAGE_STATE = (function() {
    var def = {
        wasOnlineEnchufada: false,
        lastOnlineMs: 0,
        lastBatteryPct: 100,
        plannedAction: false,
        alertedPowerLost: false,
        alertedSilence: false
    };
    try {
        var raw = localStorage.getItem('monarca_autopc_outage_state');
        if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') return Object.assign(def, parsed);
        }
    } catch (e) {}
    return def;
})();

function _guardarEstadoCorteLuzAutoPC() {
    try {
        localStorage.setItem('monarca_autopc_outage_state', JSON.stringify(window._AUTOPC_OUTAGE_STATE || {}));
    } catch (e) {}
}

function _notificarAlertaLuzTelefono(titulo, cuerpo) {
    try {
        if (navigator.vibrate) navigator.vibrate([260, 120, 260, 120, 320]);
    } catch (e) {}
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(titulo + ' · ' + cuerpo, '⚡');
    }
    try {
        if ('Notification' in window && Notification.permission === 'granted') {
            if (navigator.serviceWorker && navigator.serviceWorker.ready) {
                navigator.serviceWorker.ready.then(function(reg) {
                    if (reg && reg.showNotification) {
                        reg.showNotification(titulo, { body: cuerpo, icon: 'icons/icon-192.png', tag: 'monarca-corte-luz', renotify: true });
                    }
                }).catch(function() {});
            } else {
                new Notification(titulo, { body: cuerpo, icon: 'icons/icon-192.png' });
            }
        }
    } catch (e) {}
}

function manejarEventoEnergiaAutoPC(ev) {
    if (!ev || localStorage.getItem('monarca_autopc_outage_alert') === 'off') return;
    var st = window._AUTOPC_OUTAGE_STATE;
    if (ev.type === 'power_lost') {
        if (ev.manualBatteryWork) return;
        if (!st.alertedPowerLost) {
            st.alertedPowerLost = true;
            _guardarEstadoCorteLuzAutoPC();
            var pct = ev.batteryPercent != null ? ev.batteryPercent : st.lastBatteryPct;
            var lim = ev.offlineMinutesLimit || 5;
            var unatt = ev.unattendedBatteryPct || 80;
            _notificarAlertaLuzTelefono(
                '⚡ ¡SE FUE LA LUZ EN CASA!',
                'Tu laptop pasó a batería (' + pct + '%) sin usuario activo. Auto-PC la apagará limpia si baja de ' + unatt + '% o tras ' + lim + ' min sin internet.'
            );
        }
    } else if (ev.type === 'power_restored') {
        if (st.alertedPowerLost || st.alertedSilence) {
            st.alertedPowerLost = false;
            st.alertedSilence = false;
            _guardarEstadoCorteLuzAutoPC();
            _notificarAlertaLuzTelefono(
                '✅ ¡Volvió la luz en casa!',
                'Tu laptop está enchufada nuevamente (' + (ev.batteryPercent || 100) + '%).'
            );
        }
    }
}
window.manejarEventoEnergiaAutoPC = manejarEventoEnergiaAutoPC;

function vigilarCorteLuzAutoPC() {
    if (localStorage.getItem('monarca_autopc_outage_alert') === 'off') return;
    var tel = (window.MonarcaMqttAutoPC && typeof window.MonarcaMqttAutoPC.obtenerTelemetria === 'function')
        ? window.MonarcaMqttAutoPC.obtenerTelemetria()
        : (window.AUTOPC_TELEMETRIA || null);

    var st = window._AUTOPC_OUTAGE_STATE;
    var now = Date.now();
    var tsTel = tel ? Number(tel.timestamp || tel.updatedAt || tel.lastHeartbeatMs || 0) : Number(st.lastOnlineMs || 0);
    var edadSeg = tsTel > 0 ? Math.floor((now - tsTel) / 1000) : 9999;
    var online = Boolean(tel && tel.online !== false && edadSeg < 90);
    var pg = (tel && tel.powerGuard && typeof tel.powerGuard === 'object') ? tel.powerGuard : {};
    var bat = (pg.battery && typeof pg.battery === 'object') ? pg.battery : null;
    var offMin = Number(pg.offlineMinutesLimit) || Number(localStorage.getItem('monarca_autopc_pg_min')) || 5;

    if (tel && tel.plannedPowerAction) {
        st.plannedAction = true;
        st.wasOnlineEnchufada = false;
        _guardarEstadoCorteLuzAutoPC();
        return;
    }

    if (online) {
        st.lastOnlineMs = now;
        st.plannedAction = false;
        if (bat && bat.supported) {
            st.lastBatteryPct = Number(bat.percent) || 100;
            if (bat.onAc) {
                if (st.alertedPowerLost || st.alertedSilence) {
                    st.alertedPowerLost = false;
                    st.alertedSilence = false;
                    _notificarAlertaLuzTelefono('✅ ¡Volvió la luz / internet en casa!', 'Tu laptop está enchufada y conectada nuevamente.');
                }
                st.wasOnlineEnchufada = true;
            } else if (pg.manualBatteryWork) {
                st.wasOnlineEnchufada = false;
            } else if (!st.alertedPowerLost) {
                st.alertedPowerLost = true;
                var unattLim = Number(pg.unattendedBatteryPct) || 80;
                _notificarAlertaLuzTelefono(
                    '⚡ ¡CORTE DE LUZ CONFIRMADO EN CASA!',
                    'Tu laptop pasó a batería (' + st.lastBatteryPct + '%) sin usuario activo. Auto-PC la apagará limpia si baja de ' + unattLim + '% o queda ' + offMin + ' min sin internet.'
                );
            }
        }
        _guardarEstadoCorteLuzAutoPC();
    } else if (st.wasOnlineEnchufada && !st.plannedAction && !st.alertedSilence && edadSeg >= 95 && edadSeg < 3600) {
        st.alertedSilence = true;
        _guardarEstadoCorteLuzAutoPC();
        _notificarAlertaLuzTelefono(
            '⚡ ¡SE FUE LA LUZ / INTERNET EN CASA!',
            'Tu laptop estaba enchufada (' + st.lastBatteryPct + '%) y dejó de responder hace ' + Math.max(2, Math.round(edadSeg / 60)) + ' min. Auto-PC la apagará sola en local a los ' + offMin + ' min o al bajar de 80%.'
        );
    }
}

if (!window._AUTOPC_OUTAGE_INTERVAL) {
    window._AUTOPC_OUTAGE_INTERVAL = setInterval(vigilarCorteLuzAutoPC, 20000);
}

function apagarPCRemotoAutoPC() {
    if (!confirm('⏻ ¿Apagar tu laptop remotamente ahora?\n\nAuto-PC guardará todo y dará 30 segundos de gracia (puedes pulsar "🛑 Cancelar" si cambias de opinión).')) return;
    if (window.MonarcaMqttAutoPC && typeof window.MonarcaMqttAutoPC.enviarComandoPC === 'function') {
        window.MonarcaMqttAutoPC.enviarComandoPC('pc_shutdown', { delaySec: 30 });
    }
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('⏻ Orden de apagado enviada a tu laptop (30s de gracia)', '⏻');
    }
}

function suspenderPCRemotoAutoPC() {
    if (!confirm('🌙 ¿Poner tu laptop en modo Suspender ahora para ahorrar batería y desgaste?')) return;
    if (window.MonarcaMqttAutoPC && typeof window.MonarcaMqttAutoPC.enviarComandoPC === 'function') {
        window.MonarcaMqttAutoPC.enviarComandoPC('pc_sleep', {});
    }
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('🌙 Orden de suspensión enviada a tu laptop', '🌙');
    }
}

function cancelarApagadoPCRemotoAutoPC() {
    if (window.MonarcaMqttAutoPC && typeof window.MonarcaMqttAutoPC.enviarComandoPC === 'function') {
        window.MonarcaMqttAutoPC.enviarComandoPC('pc_cancel_shutdown', {});
    }
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('🛑 Señal de cancelación de apagado enviada', '🛑');
    }
}

function configurarProteccionEnergiaAutoPC(enabledOpt, minutesOpt) {
    var payload = {};
    if (typeof enabledOpt === 'boolean') {
        payload.enabled = enabledOpt;
        try { localStorage.setItem('monarca_autopc_pg_on', enabledOpt ? 'on' : 'off'); } catch (e) {}
    }
    if (minutesOpt !== null && minutesOpt !== undefined) {
        var mins = Math.max(1, parseInt(minutesOpt, 10) || 5);
        payload.offlineMinutes = mins;
        try { localStorage.setItem('monarca_autopc_pg_min', String(mins)); } catch (e) {}
    }
    if (window.MonarcaMqttAutoPC && typeof window.MonarcaMqttAutoPC.enviarComandoPC === 'function') {
        window.MonarcaMqttAutoPC.enviarComandoPC('set_power_guard', payload);
    }
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('🔌 Protección de energía actualizada en Auto-PC', '🔌');
    }
}

function seleccionarModoAlarmaAutoPCPerfil(enabled) {
    var val = !!enabled;
    try {
        localStorage.setItem('monarca_autopc_alarm_mode', val ? 'on' : 'off');
    } catch (e) {}
    window._AUTOPC_ALARM_PENDING = { val: val, ts: Date.now() };

    var modeCard = document.getElementById('autopc-modo-programacion-card') || document.getElementById('perfil-autopc-modo-card');
    if (modeCard) {
        modeCard.innerHTML = renderizarContenidoModoProgramacionAutoPCPerfil();
    }

    var mqtt = window.MonarcaMqttAutoPC;
    if (mqtt && typeof mqtt.enviarComandoPC === 'function') {
        Promise.resolve(mqtt.enviarComandoPC('set_alarm_mode', { enabled: val })).then(function(sent) {
            if (sent) {
                if (typeof mostrarToastMonarca === 'function') {
                    mostrarToastMonarca(val ? 'Modo Alarma activado en Auto-PC' : 'Modo Sin Alarma activado en Auto-PC', val ? '🔔' : '🔕');
                }
                return;
            }
            if (typeof mqtt.conectar === 'function') {
                try { mqtt.conectar(); } catch (e) {}
                setTimeout(function() {
                    Promise.resolve(mqtt.enviarComandoPC('set_alarm_mode', { enabled: val })).then(function(retryOk) {
                        if (typeof mostrarToastMonarca === 'function') {
                            if (retryOk) {
                                mostrarToastMonarca(val ? 'Modo Alarma activado en Auto-PC' : 'Modo Sin Alarma activado en Auto-PC', val ? '🔔' : '🔕');
                            } else {
                                mostrarToastMonarca('Auto-PC sin conexión MQTT ahora. Verifica que Auto-PC esté abierto.', '⚠️');
                            }
                        }
                    }).catch(function() {});
                }, 1500);
            } else if (typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca('Auto-PC sin conexión MQTT ahora. Verifica que Auto-PC esté abierto.', '⚠️');
            }
        }).catch(function() {
            if (typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca('No se pudo enviar el cambio de alarma a Auto-PC.', '⚠️');
            }
        });
    } else if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(val ? 'Modo Alarma guardado localmente' : 'Modo Sin Alarma guardado localmente', val ? '🔔' : '🔕');
    }
}

function apagarAlarmaRemotaAutoPC() {
    if (window.MonarcaMqttAutoPC && typeof window.MonarcaMqttAutoPC.enviarComandoPC === 'function') {
        window.MonarcaMqttAutoPC.enviarComandoPC('dismiss_alarm', {});
    }
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Señal enviada para apagar alarma en PC', '🔕');
    }
}

function seleccionarModoProgramacionAutoPCPerfil(nuevoModo) {
    if (typeof window.cambiarModoProgramacionAutoPC === 'function') {
        window.cambiarModoProgramacionAutoPC(nuevoModo, { origen: 'autopc' });
    }
    var modeCard = document.getElementById('autopc-modo-programacion-card') || document.getElementById('perfil-autopc-modo-card');
    if (modeCard) {
        modeCard.innerHTML = renderizarContenidoModoProgramacionAutoPCPerfil();
    }
    actualizarTarjetaMonitorAutoPCPerfil();
}

// ============================================================================
// RESUMEN DEL DÍA DE HOY (HOY · AYER · ANTIER) — AUTO-PC / ANTIGRAVITY (v12.16)
// ============================================================================
var AUTOPC_RESUMEN_DIARIO_KEY = 'monarca_autopc_resumen_dias_v1';
var AUTOPC_RESUMEN_DIA_TAB = 'hoy'; // 'hoy' | 'ayer' | 'antier'
var AUTOPC_RESUMEN_IA_CARGANDO = false;

function _fechaISOLocalOffsetDias(offsetDias) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + (offsetDias || 0));
    return d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0');
}

function _tsAFechaISOLocal(ts) {
    if (!ts) return '';
    var d;
    if (typeof ts === 'string' && isNaN(Number(ts))) {
        d = new Date(ts);
    } else {
        var n = Number(ts || 0);
        if (!n || n <= 0) return '';
        if (n < 1e12) n = n * 1000;
        d = new Date(n);
    }
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0');
}

function _formatearFechaBonitaResumen(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    if (p.length !== 3) return iso;
    var meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    var mIdx = Math.max(0, Math.min(11, (parseInt(p[1], 10) || 1) - 1));
    return parseInt(p[2], 10) + ' ' + meses[mIdx] + ' ' + p[0];
}

function _limpiarPromptSolicitudAutoPC(txt) {
    return String(txt || '')
        .replace(/No hagas implementation plan[\s\S]*$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function _extraerResumenCortoAG(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    var limpio = s
        .replace(/```[\s\S]*?```/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^[#>*\s]+/gm, '')
        .replace(/\*\*/g, '')
        .replace(/`/g, '')
        .trim();
    var lineas = limpio.split('\n').map(function(l) { return l.trim(); }).filter(function(l) {
        return l.length > 8 && !/^verificaci[oó]n$/i.test(l);
    });
    var extracto = lineas.slice(0, 2).join(' · ');
    if (extracto.length > 220) extracto = extracto.slice(0, 217) + '...';
    return extracto;
}

function _sincronizarArchivoResumenDiarioAutoPC() {
    var hoyISO = _fechaISOLocalOffsetDias(0);
    var ayerISO = _fechaISOLocalOffsetDias(-1);
    var antierISO = _fechaISOLocalOffsetDias(-2);
    var validos = {};
    validos[hoyISO] = true;
    validos[ayerISO] = true;
    validos[antierISO] = true;

    var store = {};
    try {
        var raw = localStorage.getItem(AUTOPC_RESUMEN_DIARIO_KEY);
        if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') store = parsed;
        }
    } catch (e) {}

    // Purgar automáticamente cualquier día anterior a antier
    Object.keys(store).forEach(function(k) {
        if (!validos[k]) delete store[k];
    });
    [hoyISO, ayerISO, antierISO].forEach(function(iso) {
        if (!store[iso] || typeof store[iso] !== 'object') {
            store[iso] = { fecha: iso, items: [], aiDigest: '', aiDigestCount: 0 };
        }
        if (!Array.isArray(store[iso].items)) store[iso].items = [];
    });

    // Fusionar con las solicitudes completadas ('listasLista') de Auto-PC / Antigravity
    var resumen = _obtenerResumenAutoPCSeguro();
    var listas = (resumen && Array.isArray(resumen.listasLista))
        ? resumen.listasLista.slice()
        : ((resumen && Array.isArray(resumen.listas)) ? resumen.listas.slice() : []);

    // Respaldo adicional desde APP_STATE.ideas por si alguna completada aún no está en listasLista
    if (typeof APP_STATE !== 'undefined' && APP_STATE && Array.isArray(APP_STATE.ideas)) {
        var idsYa = {};
        listas.forEach(function(x) { if (x && x.id) idsYa[String(x.id)] = true; });
        APP_STATE.ideas.forEach(function(idea) {
            if (!idea || !idea.id || idsYa[String(idea.id)]) return;
            if (idea.completadaPorAutoPC || idea.autopcStatus === 'done') {
                listas.push({
                    id: String(idea.id),
                    texto: idea.textoPrompt || idea.texto || 'Solicitud Antigravity',
                    subcategoria: idea.subcategoria || 'General',
                    resumenAntigravity: idea.resumenAntigravity || '',
                    resumenArchivos: Array.isArray(idea.resumenArchivos) ? idea.resumenArchivos : [],
                    resumenVersion: idea.resumenVersion || '',
                    updatedAt: idea.fechaCompletado || idea.timestampHecha || idea.fechaActualizacion || idea.timestamp || 0,
                    createdAt: idea.timestamp || 0
                });
            }
        });
    }

    listas.forEach(function(it) {
        if (!it || !it.id) return;
        var rawTs = it.updatedAt || it.fechaCompletado || it.timestampHecha || it.createdAt || 0;
        var tsNum = (typeof rawTs === 'string' && isNaN(Number(rawTs))) ? Date.parse(rawTs) : Number(rawTs || 0);
        if (tsNum > 0 && tsNum < 1e12) tsNum = tsNum * 1000;
        var iso = _tsAFechaISOLocal(tsNum);
        if (!iso || !validos[iso]) return;

        var bucket = store[iso].items;
        var entry = {
            id: String(it.id),
            texto: _limpiarPromptSolicitudAutoPC(it.texto || 'Solicitud Antigravity'),
            subcategoria: String(it.subcategoria || 'General'),
            resumenAntigravity: String(it.resumenAntigravity || '').trim(),
            resumenArchivos: Array.isArray(it.resumenArchivos) ? it.resumenArchivos.slice(0, 12) : [],
            resumenVersion: String(it.resumenVersion || '').trim(),
            ts: tsNum
        };
        var idx = bucket.findIndex(function(x) { return x && x.id === entry.id; });
        if (idx !== -1) {
            // Conservar el resumen más completo si ya existía
            if (!entry.resumenAntigravity && bucket[idx].resumenAntigravity) {
                entry.resumenAntigravity = bucket[idx].resumenAntigravity;
            }
            if ((!entry.resumenArchivos || !entry.resumenArchivos.length) && Array.isArray(bucket[idx].resumenArchivos)) {
                entry.resumenArchivos = bucket[idx].resumenArchivos;
            }
            if (!entry.resumenVersion && bucket[idx].resumenVersion) {
                entry.resumenVersion = bucket[idx].resumenVersion;
            }
            bucket[idx] = entry;
        } else {
            bucket.push(entry);
        }
    });

    // Ordenar cronológicamente (más reciente arriba)
    [hoyISO, ayerISO, antierISO].forEach(function(iso) {
        store[iso].items.sort(function(a, b) { return (Number(b.ts) || 0) - (Number(a.ts) || 0); });
    });

    try {
        localStorage.setItem(AUTOPC_RESUMEN_DIARIO_KEY, JSON.stringify(store));
    } catch (e2) {}

    return { store: store, hoyISO: hoyISO, ayerISO: ayerISO, antierISO: antierISO };
}

var AUTOPC_QUOTA_LOCAL_KEY = 'monarca_autopc_ag_quota_v1';

function _leerQuotaLocalAntigravity() {
    try {
        var raw = localStorage.getItem(AUTOPC_QUOTA_LOCAL_KEY);
        if (raw) {
            var p = JSON.parse(raw);
            if (p && typeof p === 'object') return p;
        }
    } catch (e) {}
    return null;
}

function calibrarTokensAntigravityManual() {
    var cur = _leerQuotaLocalAntigravity();
    var sugerido = cur && typeof cur.percent === 'number' ? String(cur.percent) : '100';
    var inp = prompt('¿Qué porcentaje de tokens te queda ahora en Antigravity? (0 a 100):', sugerido);
    if (inp === null) return;
    var val = Math.max(0, Math.min(100, parseInt(String(inp).replace(/[^0-9]/g, ''), 10)));
    if (isNaN(val)) {
        alert('Ingresa un número entre 0 y 100.');
        return;
    }
    var res = _obtenerResumenAutoPCSeguro();
    var doneNow = (res && Array.isArray(res.listasLista))
        ? res.listasLista.length
        : ((res && res.cola && Number(res.cola.done)) || 0);
    try {
        localStorage.setItem(AUTOPC_QUOTA_LOCAL_KEY, JSON.stringify({
            percent: val,
            doneAtCalib: doneNow,
            pctPerReq: (cur && Number(cur.pctPerReq)) || 2,
            updatedAt: Date.now()
        }));
    } catch (e) {}
    actualizarTarjetaMonitorAutoPCPerfil();
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('⚡ Tokens Antigravity calibrados al ' + val + '%', '⚡');
    }
}
window.calibrarTokensAntigravityManual = calibrarTokensAntigravityManual;

function renderizarBarraTokensAntigravity(tel, doneCountNow) {
    var liveQ = (tel && tel.agQuota && typeof tel.agQuota === 'object' && typeof tel.agQuota.percent === 'number')
        ? tel.agQuota
        : null;
    var localQ = _leerQuotaLocalAntigravity();

    var pct = null;
    var origenTxt = '';
    var resetTxt = '';
    var esEnVivo = false;

    if (liveQ && (!localQ || (Number(liveQ.updatedAt) || 0) >= (Number(localQ.updatedAt) || 0))) {
        pct = Math.max(0, Math.min(100, Math.round(Number(liveQ.percent))));
        esEnVivo = true;
        origenTxt = '🟢 Lectura automática (Auto-PC)';
        resetTxt = liveQ.resetHint ? (' · ' + liveQ.resetHint) : '';
    } else if (localQ && typeof localQ.percent === 'number') {
        var deltaDone = Math.max(0, (Number(doneCountNow) || 0) - (Number(localQ.doneAtCalib) || 0));
        var costo = Number(localQ.pctPerReq) || 2;
        pct = Math.max(0, Math.min(100, Math.round(localQ.percent - deltaDone * costo)));
        origenTxt = deltaDone > 0
            ? ('📊 Estimado (-' + (deltaDone * costo) + '% en ' + deltaDone + ' sol.)')
            : '📊 Calibrado manualmente';
    }

    var colorBar = '#10b981';
    var colorTxt = '#6ee7b7';
    if (pct !== null) {
        if (pct <= 15) { colorBar = '#ef4444'; colorTxt = '#fca5a5'; }
        else if (pct <= 40) { colorBar = '#f59e0b'; colorTxt = '#fcd34d'; }
    }

    var icoZapTok = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
    var icoEditTok = '<svg class="onyx-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>';
    var barFinalCol = pct !== null ? (pct <= 15 ? '#ef4444' : (pct <= 40 ? '#f59e0b' : '#ffffff')) : '#ffffff';

    return `
        <div class="onyx-autopc-tokens-card">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 7px;">
                <div style="display: flex; align-items: center; gap: 6px;">
                    <span class="onyx-inline-title" style="font-size: 12px;">${icoZapTok}<span>Tokens Antigravity</span></span>
                    <span style="font-size: 11.5px; font-weight: 700; color: ${pct !== null ? colorTxt : '#71717a'}; font-variant-numeric: tabular-nums;">
                        ${pct !== null ? (pct + '% restante') : 'Sin lectura'}
                    </span>
                </div>
                <button type="button" class="onyx-autopc-mini-btn" onclick="calibrarTokensAntigravityManual()">
                    ${icoEditTok}<span>Fijar %</span>
                </button>
            </div>
            <div style="width: 100%; height: 5px; border-radius: 999px; background: rgba(255, 255, 255, 0.08); overflow: hidden;">
                <div style="height: 100%; width: ${pct !== null ? pct : 0}%; background: ${barFinalCol}; border-radius: 999px; transition: width 0.35s ease;"></div>
            </div>
            <div style="margin-top: 6px; font-size: 10.5px; color: #71717a; line-height: 1.4;">
                ${pct !== null
                    ? (escapeHtmlPerfil(origenTxt + resetTxt) + (esEnVivo ? '' : ' · Se sincroniza solo al ver la cuota en Antigravity'))
                    : 'Auto-PC lee el % automáticamente cada 30s sin gastar tokens (si está oculto en Settings, ábrelo 2s o toca <strong>Fijar %</strong>).'}
            </div>
        </div>
    `;
}

function seleccionarTabResumenDiarioAutoPC(tab) {
    if (tab !== 'hoy' && tab !== 'ayer' && tab !== 'antier') tab = 'hoy';
    AUTOPC_RESUMEN_DIA_TAB = tab;
    var card = document.getElementById('autopc-resumen-diario-card');
    if (card) {
        card.innerHTML = renderizarResumenDiarioAutoPC();
    }
}

function toggleDetalleItemResumenDiario(idx) {
    var el = document.getElementById('autopc-rd-det-' + idx);
    if (!el) return;
    el.style.display = (el.style.display === 'block') ? 'none' : 'block';
}

function copiarResumenDiarioAutoPC() {
    var data = _sincronizarArchivoResumenDiarioAutoPC();
    var iso = AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? data.ayerISO : (AUTOPC_RESUMEN_DIA_TAB === 'antier' ? data.antierISO : data.hoyISO);
    var rec = data.store[iso] || { items: [], aiDigest: '' };
    var label = AUTOPC_RESUMEN_DIA_TAB === 'hoy' ? 'Hoy' : (AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? 'Ayer' : 'Antier');
    var lineas = ['📋 Resumen Antigravity — ' + label + ' (' + _formatearFechaBonitaResumen(iso) + ') · ' + rec.items.length + ' cambios'];
    if (rec.aiDigest) {
        lineas.push('', '✦ Síntesis IA:', rec.aiDigest);
    }
    lineas.push('');
    rec.items.forEach(function(it, i) {
        var hora = it.ts ? new Date(it.ts).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }) : '';
        var ver = it.resumenVersion ? (' [' + it.resumenVersion + ']') : '';
        lineas.push((i + 1) + '. ' + (hora ? '[' + hora + '] ' : '') + it.texto.slice(0, 120) + ver);
        var corto = _extraerResumenCortoAG(it.resumenAntigravity);
        if (corto) lineas.push('   → ' + corto);
    });
    var txtFinal = lineas.join('\n');
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txtFinal);
        }
    } catch (e) {}
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('📋 Resumen de ' + label + ' copiado al portapapeles', '📋');
    }
}

async function generarSintesisIAResumenDiario() {
    if (AUTOPC_RESUMEN_IA_CARGANDO) return;
    var key = (typeof obtenerApiKeyGeminiIA === 'function') ? obtenerApiKeyGeminiIA() : '';
    if (!key) {
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('🔑 Configura tu API Key de Gemini para sintetizar con IA', '🔑');
        }
        return;
    }

    var data = _sincronizarArchivoResumenDiarioAutoPC();
    var iso = AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? data.ayerISO : (AUTOPC_RESUMEN_DIA_TAB === 'antier' ? data.antierISO : data.hoyISO);
    var rec = data.store[iso];
    if (!rec || !rec.items || rec.items.length === 0) return;

    AUTOPC_RESUMEN_IA_CARGANDO = true;
    var card = document.getElementById('autopc-resumen-diario-card');
    if (card) card.innerHTML = renderizarResumenDiarioAutoPC();

    var prompt = 'Resume en español, de forma ejecutiva y muy clara (en viñetas con emojis, máximo 180 palabras), TODOS los cambios realizados hoy junto a Antigravity para que el usuario los repase rápido sin olvidar nada:\n\n';
    rec.items.slice(0, 25).forEach(function(it, i) {
        prompt += (i + 1) + ') Pedido: ' + it.texto.slice(0, 220) + '\n';
        if (it.resumenVersion) prompt += '   Versión: ' + it.resumenVersion + '\n';
        if (it.resumenAntigravity) prompt += '   Resultado: ' + _extraerResumenCortoAG(it.resumenAntigravity) + '\n';
    });

    try {
        var mod = (APP_STATE && APP_STATE.iaConfig && APP_STATE.iaConfig.modelo) ? APP_STATE.iaConfig.modelo : 'gemini-2.5-flash';
        var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(mod) + ':generateContent?key=' + encodeURIComponent(key);
        var resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.3, maxOutputTokens: 700 }
            })
        });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        var json = await resp.json();
        var txt = '';
        if (json && json.candidates && json.candidates[0] && json.candidates[0].content && Array.isArray(json.candidates[0].content.parts)) {
            txt = json.candidates[0].content.parts.map(function(p) { return p.text || ''; }).join('\n').trim();
        }
        if (txt) {
            rec.aiDigest = txt;
            rec.aiDigestCount = rec.items.length;
            try { localStorage.setItem(AUTOPC_RESUMEN_DIARIO_KEY, JSON.stringify(data.store)); } catch (eS) {}
        }
    } catch (err) {
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('⚠️ No se pudo sintetizar con IA ahora', '⚠️');
        }
    } finally {
        AUTOPC_RESUMEN_IA_CARGANDO = false;
        var card2 = document.getElementById('autopc-resumen-diario-card');
        if (card2) card2.innerHTML = renderizarResumenDiarioAutoPC();
    }
}

function renderizarResumenDiarioAutoPC() {
    var data = _sincronizarArchivoResumenDiarioAutoPC();
    var hoyRec = data.store[data.hoyISO] || { items: [] };
    var ayerRec = data.store[data.ayerISO] || { items: [] };
    var antierRec = data.store[data.antierISO] || { items: [] };

    var isoSel = AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? data.ayerISO : (AUTOPC_RESUMEN_DIA_TAB === 'antier' ? data.antierISO : data.hoyISO);
    var recSel = data.store[isoSel] || { items: [], aiDigest: '' };
    var items = recSel.items || [];
    var labelSel = AUTOPC_RESUMEN_DIA_TAB === 'hoy' ? 'Hoy' : (AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? 'Ayer' : 'Antier');

    // Recolectar versiones únicas del día
    var versiones = [];
    items.forEach(function(it) {
        if (it.resumenVersion && versiones.indexOf(it.resumenVersion) === -1) versiones.push(it.resumenVersion);
    });

    var aiDigestHtml = '';
    if (recSel.aiDigest) {
        var aiFmt = (typeof window.formatearResumenAntigravityHtml === 'function')
            ? window.formatearResumenAntigravityHtml(recSel.aiDigest)
            : escapeHtmlPerfil(recSel.aiDigest).replace(/\n/g, '<br>');
        aiDigestHtml = `
            <div style="margin: 10px 0; padding: 10px 12px; border-radius: 11px; background: rgba(56, 189, 248, 0.08); border: 1px solid rgba(56, 189, 248, 0.28);">
                <div style="font-size: 11px; font-weight: 800; color: #7dd3fc; margin-bottom: 5px;">✦ SÍNTESIS EJECUTIVA (${labelSel.toUpperCase()})</div>
                <div style="font-size: 12px; color: #e2e8f0; line-height: 1.5;">${aiFmt}</div>
            </div>`;
    }

    var listaHtml = '';
    if (items.length === 0) {
        listaHtml = `
            <div style="padding: 16px 12px; text-align: center; border-radius: 11px; background: rgba(9, 13, 22, 0.55); border: 1px dashed rgba(148, 163, 184, 0.22); color: #94a3b8; font-size: 12px; line-height: 1.5;">
                ${AUTOPC_RESUMEN_DIA_TAB === 'hoy'
                    ? 'Aún no hay solicitudes completadas hoy. A medida que Antigravity termine cambios hoy, aparecerán resumidos aquí y mañana pasarán automáticamente a <strong>Ayer</strong>.'
                    : 'No hubo cambios registrados con Antigravity en <strong>' + labelSel + '</strong> (' + _formatearFechaBonitaResumen(isoSel) + ').'}
            </div>`;
    } else {
        listaHtml = '<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px;">' + items.map(function(it, idx) {
            var hora = it.ts ? new Date(it.ts).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }) : '';
            var tituloCorto = it.texto.length > 105 ? (it.texto.slice(0, 102) + '...') : it.texto;
            var cortoAg = _extraerResumenCortoAG(it.resumenAntigravity);
            var fullHtml = it.resumenAntigravity
                ? ((typeof window.formatearResumenAntigravityHtml === 'function')
                    ? window.formatearResumenAntigravityHtml(it.resumenAntigravity)
                    : escapeHtmlPerfil(it.resumenAntigravity).replace(/\n/g, '<br>'))
                : '';
            var archivosHtml = (it.resumenArchivos && it.resumenArchivos.length > 0)
                ? '<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:6px;">' + it.resumenArchivos.slice(0, 6).map(function(f) {
                    return '<span style="font-size:10px; padding:2px 6px; border-radius:5px; background:rgba(15,23,42,0.9); border:1px solid rgba(148,163,184,0.2); color:#93c5fd;">' + escapeHtmlPerfil(f) + '</span>';
                }).join('') + '</div>'
                : '';

            return `
                <div style="background: rgba(9, 13, 22, 0.72); border: 1px solid rgba(148, 163, 184, 0.16); border-radius: 11px; padding: 10px 11px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; margin-bottom: 5px;">
                        <div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap;">
                            <span style="font-size: 10.5px; font-weight: 800; color: #34d399; background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(16, 185, 129, 0.3); padding: 2px 7px; border-radius: 999px;">#${items.length - idx}</span>
                            ${it.resumenVersion ? '<span style="font-size: 10.5px; font-weight: 800; color: #c4b5fd; background: rgba(139, 92, 246, 0.16); border: 1px solid rgba(139, 92, 246, 0.32); padding: 2px 7px; border-radius: 999px;">' + escapeHtmlPerfil(it.resumenVersion) + '</span>' : ''}
                            <span style="font-size: 10.5px; color: #94a3b8; font-weight: 600;">${escapeHtmlPerfil(it.subcategoria)}</span>
                        </div>
                        <span style="font-size: 10.5px; color: #64748b; font-weight: 700;">${escapeHtmlPerfil(hora)}</span>
                    </div>
                    <div style="font-size: 12.5px; font-weight: 700; color: #f8fafc; line-height: 1.38;">${escapeHtmlPerfil(tituloCorto)}</div>
                    ${cortoAg ? '<div style="margin-top: 5px; font-size: 11.5px; color: #cbd5e1; line-height: 1.42; border-left: 2px solid rgba(56, 189, 248, 0.45); padding-left: 8px;">' + escapeHtmlPerfil(cortoAg) + '</div>' : ''}
                    ${archivosHtml}
                    ${fullHtml ? `
                        <button type="button" onclick="toggleDetalleItemResumenDiario(${idx})" style="margin-top: 7px; background: transparent; border: none; color: #7dd3fc; font-size: 11px; font-weight: 700; padding: 0; cursor: pointer;">
                            Ver detalle completo ▾
                        </button>
                        <div id="autopc-rd-det-${idx}" style="display: none; margin-top: 8px; padding-top: 8px; border-top: 1px dashed rgba(148, 163, 184, 0.18); font-size: 12px; color: #e2e8f0; line-height: 1.5;">
                            ${fullHtml}
                        </div>` : ''}
                </div>`;
        }).join('') + '</div>';
    }

    return `
        <div class="perfil-autopc-mode-head">
            <div>
                <h3 style="margin: 0; font-size: 14.5px; color: #f8fafc; font-weight: 800;">📋 Resumen del Día de Hoy</h3>
                <p class="perfil-autopc-mode-sub">Cambios completados con Antigravity · Se reinicia cada día y conserva Hoy, Ayer y Antier.</p>
            </div>
            <span class="perfil-autopc-mode-badge is-auto">${items.length} ${items.length === 1 ? 'cambio' : 'cambios'}</span>
        </div>

        <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 10px 0 8px 0;">
            <button type="button" onclick="seleccionarTabResumenDiarioAutoPC('hoy')" style="padding: 8px 6px; border-radius: 10px; font-size: 11.5px; font-weight: 800; cursor: pointer; border: 1px solid ${AUTOPC_RESUMEN_DIA_TAB === 'hoy' ? 'rgba(56,189,248,0.55)' : 'rgba(148,163,184,0.18)'}; background: ${AUTOPC_RESUMEN_DIA_TAB === 'hoy' ? 'rgba(56,189,248,0.18)' : 'rgba(15,23,42,0.7)'}; color: ${AUTOPC_RESUMEN_DIA_TAB === 'hoy' ? '#e0f2fe' : '#94a3b8'};">
                Hoy (${hoyRec.items.length})
            </button>
            <button type="button" onclick="seleccionarTabResumenDiarioAutoPC('ayer')" style="padding: 8px 6px; border-radius: 10px; font-size: 11.5px; font-weight: 800; cursor: pointer; border: 1px solid ${AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? 'rgba(56,189,248,0.55)' : 'rgba(148,163,184,0.18)'}; background: ${AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? 'rgba(56,189,248,0.18)' : 'rgba(15,23,42,0.7)'}; color: ${AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? '#e0f2fe' : '#94a3b8'};">
                Ayer (${ayerRec.items.length})
            </button>
            <button type="button" onclick="seleccionarTabResumenDiarioAutoPC('antier')" style="padding: 8px 6px; border-radius: 10px; font-size: 11.5px; font-weight: 800; cursor: pointer; border: 1px solid ${AUTOPC_RESUMEN_DIA_TAB === 'antier' ? 'rgba(56,189,248,0.55)' : 'rgba(148,163,184,0.18)'}; background: ${AUTOPC_RESUMEN_DIA_TAB === 'antier' ? 'rgba(56,189,248,0.18)' : 'rgba(15,23,42,0.7)'}; color: ${AUTOPC_RESUMEN_DIA_TAB === 'antier' ? '#e0f2fe' : '#94a3b8'};">
                Antier (${antierRec.items.length})
            </button>
        </div>

        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 6px;">
            <span style="font-size: 11.5px; color: #94a3b8; font-weight: 700;">📅 ${labelSel} · ${_formatearFechaBonitaResumen(isoSel)}${versiones.length ? ' · ' + escapeHtmlPerfil(versiones.slice(0, 4).join(', ')) : ''}</span>
            ${items.length > 0 ? `
                <div style="display: flex; gap: 6px;">
                    <button type="button" onclick="generarSintesisIAResumenDiario()" ${AUTOPC_RESUMEN_IA_CARGANDO ? 'disabled' : ''} style="padding: 5px 9px; border-radius: 8px; border: 1px solid rgba(56,189,248,0.4); background: rgba(56,189,248,0.14); color: #7dd3fc; font-size: 11px; font-weight: 800; cursor: pointer;">
                        ${AUTOPC_RESUMEN_IA_CARGANDO ? '✦ Resumiendo...' : '✦ Resumen IA'}
                    </button>
                    <button type="button" onclick="copiarResumenDiarioAutoPC()" style="padding: 5px 9px; border-radius: 8px; border: 1px solid rgba(148,163,184,0.28); background: rgba(30,41,59,0.7); color: #e2e8f0; font-size: 11px; font-weight: 700; cursor: pointer;">
                        📋 Copiar
                    </button>
                </div>` : ''}
        </div>

        ${aiDigestHtml}
        ${listaHtml}
    `;
}

function actualizarTarjetaResumenDiarioAutoPC() {
    var card = document.getElementById('autopc-resumen-diario-card');
    var data = _sincronizarArchivoResumenDiarioAutoPC();
    if (!card) return;
    var isoSel = AUTOPC_RESUMEN_DIA_TAB === 'ayer' ? data.ayerISO : (AUTOPC_RESUMEN_DIA_TAB === 'antier' ? data.antierISO : data.hoyISO);
    var recSel = data.store[isoSel] || { items: [] };
    var firma = data.hoyISO + '|' + AUTOPC_RESUMEN_DIA_TAB + '|' +
        (data.store[data.hoyISO] ? data.store[data.hoyISO].items.length : 0) + '|' +
        (data.store[data.ayerISO] ? data.store[data.ayerISO].items.length : 0) + '|' +
        (data.store[data.antierISO] ? data.store[data.antierISO].items.length : 0) + '|' +
        (recSel.items[0] ? (recSel.items[0].id + ':' + (recSel.items[0].resumenAntigravity || '').length) : '');
    if (card._lastResumenFirma === firma) return;
    card._lastResumenFirma = firma;
    card.innerHTML = renderizarResumenDiarioAutoPC();
}

window.seleccionarTabResumenDiarioAutoPC = seleccionarTabResumenDiarioAutoPC;
window.toggleDetalleItemResumenDiario = toggleDetalleItemResumenDiario;
window.copiarResumenDiarioAutoPC = copiarResumenDiarioAutoPC;
window.generarSintesisIAResumenDiario = generarSintesisIAResumenDiario;

var PC_APP_TAB_ACTIVA = 'cola'; // 'cola' | 'cmd' | 'monitoreo' | 'control'

function cambiarTabAppPC(tab) {
    var prevTab = PC_APP_TAB_ACTIVA;
    PC_APP_TAB_ACTIVA = (tab === 'cmd' || tab === 'monitoreo' || tab === 'control') ? tab : 'cola';
    ['cola', 'cmd', 'monitoreo', 'control'].forEach(function (k) {
        var btn = document.getElementById('pc-tab-btn-' + k);
        var pane = document.getElementById('pc-tab-pane-' + k);
        if (btn) btn.classList.toggle('is-active', PC_APP_TAB_ACTIVA === k);
        if (pane) pane.style.display = (PC_APP_TAB_ACTIVA === k) ? 'block' : 'none';
    });
    if (prevTab === 'cmd' && PC_APP_TAB_ACTIVA !== 'cmd' && window.PCCmd && typeof window.PCCmd.alSalir === 'function') {
        window.PCCmd.alSalir();
    }
    if (PC_APP_TAB_ACTIVA === 'cmd' && typeof renderizarPanelCmdPC === 'function') {
        renderizarPanelCmdPC();
        if (prevTab !== 'cmd' && window.PCCmd && typeof window.PCCmd.alEntrar === 'function') {
            window.PCCmd.alEntrar();
        }
    }
    if (PC_APP_TAB_ACTIVA === 'monitoreo' && typeof renderizarPanelMonitoreoPC === 'function') {
        renderizarPanelMonitoreoPC();
        if (window.PCMonitoreo && typeof window.PCMonitoreo.refrescar === 'function') {
            window.PCMonitoreo.refrescar();
        }
    }
    if (PC_APP_TAB_ACTIVA === 'control' && typeof renderizarPanelGuardianPC === 'function') {
        renderizarPanelGuardianPC();
        if (window.PCGuardian && typeof window.PCGuardian.refrescar === 'function') {
            window.PCGuardian.refrescar();
        }
    }
}
window.cambiarTabAppPC = cambiarTabAppPC;

function renderizarVistaAutoPC() {
    var cont = document.getElementById('contenedor-vista-autopc');
    if (!cont) return;

    var monitorHtml = '';
    var resumenHtml = '';
    var modoHtml = '';
    try { monitorHtml = renderizarContenidoMonitorAutoPCPerfil(); } catch (e1) { console.error('[Auto-PC Monitor]', e1); }
    try { resumenHtml = renderizarResumenDiarioAutoPC(); } catch (e2) { console.error('[Auto-PC Resumen]', e2); }
    try { modoHtml = renderizarContenidoModoProgramacionAutoPCPerfil(); } catch (e3) { console.error('[Auto-PC Modo]', e3); }

    cont.innerHTML = `
    <div class="pc-tabs-bar" role="tablist">
        <button type="button" id="pc-tab-btn-cola" class="pc-tab-btn ${PC_APP_TAB_ACTIVA === 'cola' ? 'is-active' : ''}" onclick="cambiarTabAppPC('cola')">Antigravity</button>
        <button type="button" id="pc-tab-btn-cmd" class="pc-tab-btn ${PC_APP_TAB_ACTIVA === 'cmd' ? 'is-active' : ''}" onclick="cambiarTabAppPC('cmd')">CMD</button>
        <button type="button" id="pc-tab-btn-monitoreo" class="pc-tab-btn ${PC_APP_TAB_ACTIVA === 'monitoreo' ? 'is-active' : ''}" onclick="cambiarTabAppPC('monitoreo')">Monitoreo</button>
        <button type="button" id="pc-tab-btn-control" class="pc-tab-btn ${PC_APP_TAB_ACTIVA === 'control' ? 'is-active' : ''}" onclick="cambiarTabAppPC('control')">Control &amp; Energía</button>
    </div>

    <div id="pc-tab-pane-cola" style="display: ${PC_APP_TAB_ACTIVA === 'cola' ? 'block' : 'none'};">
        <div id="contenedor-ag-proyectos-root"></div>
        <div id="autopc-live-monitor-card" class="perfil-autopc-card">
            ${monitorHtml}
        </div>
        <div id="autopc-resumen-diario-card" class="perfil-autopc-mode-card">
            ${resumenHtml}
        </div>
    </div>

    <div id="pc-tab-pane-cmd" style="display: ${PC_APP_TAB_ACTIVA === 'cmd' ? 'block' : 'none'};">
        <div id="contenedor-pc-cmd-root"></div>
    </div>

    <div id="pc-tab-pane-monitoreo" style="display: ${PC_APP_TAB_ACTIVA === 'monitoreo' ? 'block' : 'none'};">
        <div id="contenedor-pc-monitoreo-root"></div>
    </div>

    <div id="pc-tab-pane-control" style="display: ${PC_APP_TAB_ACTIVA === 'control' ? 'block' : 'none'};">
        <div id="contenedor-pc-guardian-root"></div>
        <div id="autopc-modo-programacion-card" class="perfil-autopc-mode-card">
            ${modoHtml}
        </div>
    </div>`;

    if (typeof renderizarSelectorProyectosAG === 'function') {
        renderizarSelectorProyectosAG();
        if (window.PCMonitoreo && typeof window.PCMonitoreo.cargarProyectos === 'function') {
            window.PCMonitoreo.cargarProyectos();
        }
    }
    if (typeof renderizarPanelGuardianPC === 'function') {
        renderizarPanelGuardianPC();
        if (window.PCGuardian && typeof window.PCGuardian.refrescar === 'function') {
            window.PCGuardian.refrescar();
        }
    }
    if (typeof renderizarPanelCmdPC === 'function') {
        renderizarPanelCmdPC();
        if (PC_APP_TAB_ACTIVA === 'cmd' && window.PCCmd && typeof window.PCCmd.alEntrar === 'function') {
            window.PCCmd.alEntrar();
        }
    }
    if (typeof renderizarPanelMonitoreoPC === 'function') {
        renderizarPanelMonitoreoPC();
        if (PC_APP_TAB_ACTIVA === 'monitoreo' && window.PCMonitoreo && typeof window.PCMonitoreo.refrescar === 'function') {
            window.PCMonitoreo.refrescar();
        }
    }
    iniciarTimerMonitorAutoPCPerfil();
}

function cargarVistaAutoPC() {
    renderizarVistaAutoPC();
}

var PERFIL_TAB_ACTIVA = 'jugador';
var PERFIL_SYNC_METODO_ACTIVO = '';

function cambiarTabPerfil(tab) {
    PERFIL_TAB_ACTIVA = (tab === 'sistema') ? 'sistema' : 'jugador';
    var pJug = document.getElementById('perfil-tab-panel-jugador');
    var pSis = document.getElementById('perfil-tab-panel-sistema');
    var bJug = document.getElementById('btn-perfil-tab-jugador');
    var bSis = document.getElementById('btn-perfil-tab-sistema');
    if (pJug) pJug.style.display = (PERFIL_TAB_ACTIVA === 'jugador') ? 'block' : 'none';
    if (pSis) pSis.style.display = (PERFIL_TAB_ACTIVA === 'sistema') ? 'block' : 'none';
    if (bJug) bJug.classList.toggle('active', PERFIL_TAB_ACTIVA === 'jugador');
    if (bSis) bSis.classList.toggle('active', PERFIL_TAB_ACTIVA === 'sistema');
}

function abrirAjustesSistemaPerfil() {
    PERFIL_TAB_ACTIVA = 'sistema';
    if (typeof cambiarVista === 'function') {
        cambiarVista('vista-perfil');
    } else {
        renderizarPerfil(APP_STATE.perfil);
    }
    cambiarTabPerfil('sistema');
}

function seleccionarMetodoRespaldoPerfil(metodo) {
    PERFIL_SYNC_METODO_ACTIVO = (PERFIL_SYNC_METODO_ACTIVO === metodo) ? '' : metodo;
    var box = document.getElementById('perfil-sync-metodo-detalle');
    ['codigo', 'compartir', 'json'].forEach(function(m) {
        var b = document.getElementById('btn-sync-quick-' + m);
        if (b) b.classList.toggle('active', PERFIL_SYNC_METODO_ACTIVO === m);
    });
    if (!box) return;
    if (!PERFIL_SYNC_METODO_ACTIVO) {
        box.style.display = 'none';
        box.innerHTML = '';
        return;
    }
    box.style.display = 'block';
    if (PERFIL_SYNC_METODO_ACTIVO === 'codigo') {
        box.innerHTML = `
            <p class="sync-method-desc" style="margin:0 0 10px 0;">Copia una clave con todos tus datos en 1 clic para enviártela por WhatsApp o notas y pegarla en otro dispositivo.</p>
            <div class="sync-method-actions">
                <button type="button" class="btn-sync-action btn-sync-dark" onclick="copiarCodigoSincronizacion()">📋 Copiar Código</button>
                <button type="button" class="btn-sync-action btn-sync-light" onclick="abrirModalSincronizarCodigo()">📥 Pegar y Sincronizar</button>
            </div>`;
    } else if (PERFIL_SYNC_METODO_ACTIVO === 'compartir') {
        box.innerHTML = `
            <p class="sync-method-desc" style="margin:0 0 10px 0;">Abre la hoja nativa de compartir para mandar tu respaldo directo a WhatsApp, Telegram o Google Drive.</p>
            <div class="sync-method-actions">
                <button type="button" class="btn-sync-action btn-sync-light" onclick="MonarcaDB.shareBackup()">📤 Compartir Respaldo</button>
            </div>`;
    } else if (PERFIL_SYNC_METODO_ACTIVO === 'json') {
        box.innerHTML = `
            <p class="sync-method-desc" style="margin:0 0 10px 0;">Descarga una copia completa en archivo .JSON o importa una copia guardada previamente.</p>
            <div class="sync-method-actions">
                <button type="button" class="btn-sync-action btn-sync-light" onclick="MonarcaDB.exportBackup()">💾 Descargar JSON</button>
                <label class="btn-sync-action btn-sync-light" style="cursor: pointer; margin-bottom: 0;">
                    📂 Cargar Archivo
                    <input type="file" accept=".json" style="display: none;" onchange="if(this.files[0]) MonarcaDB.importBackup(this.files[0])">
                </label>
            </div>`;
    }
}

if (typeof window !== 'undefined') {
    window.cambiarTabPerfil = cambiarTabPerfil;
    window.abrirAjustesSistemaPerfil = abrirAjustesSistemaPerfil;
    window.seleccionarMetodoRespaldoPerfil = seleccionarMetodoRespaldoPerfil;
}

function renderizarPerfil(perfil) {
    var p = perfil || APP_STATE.perfil || { str: 10, int: 10, vit: 10, mp: 100 };
    var j = APP_STATE.jugador || { titulo: "Gabriel Arias", nivel: 1, exp: 0, expMax: 100 };
    var nivelVal = Number(j.nivel) || 1;
    var expVal = Number(j.exp) || 0;
    var expMaxVal = Math.max(100, Number(j.expMax) || (nivelVal * 100));
    var expPct = Math.min(100, Math.max(0, Math.round((expVal / expMaxVal) * 100)));
    var strVal = Number(p.str) || 10;
    var intVal = Number(p.int) || 10;
    var vitVal = Number(p.vit) || 10;
    var mpVal = Number(p.mp) || 100;
    var tabAct = PERFIL_TAB_ACTIVA === 'sistema' ? 'sistema' : 'jugador';

    var icoUser = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';
    var icoSliders = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>';
    var icoSpark = '<svg class="onyx-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"></path></svg>';
    var icoShield = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>';
    var icoAct = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>';
    var icoBook = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>';
    var icoMoon = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
    var icoZap = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
    var icoLock = '<svg class="onyx-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
    var icoSync = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>';
    var icoCode = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>';
    var icoShare = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>';
    var icoFile = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>';
    var icoAlert = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
    var icoTrash = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>';

    var html = `
    <!-- PESTAÑAS CLARAS: JUGADOR | SISTEMA -->
    <div class="perfil-tabs-bar">
        <button type="button" id="btn-perfil-tab-jugador" class="perfil-tab-btn ${tabAct === 'jugador' ? 'active' : ''}" onclick="cambiarTabPerfil('jugador')">
            ${icoUser}<span>Jugador</span>
        </button>
        <button type="button" id="btn-perfil-tab-sistema" class="perfil-tab-btn ${tabAct === 'sistema' ? 'active' : ''}" onclick="cambiarTabPerfil('sistema')">
            ${icoSliders}<span>Sistema</span>
        </button>
    </div>

    <!-- ================= PESTAÑA 1: JUGADOR ================= -->
    <div id="perfil-tab-panel-jugador" style="display: ${tabAct === 'jugador' ? 'block' : 'none'};">
        <!-- FICHA DE IDENTIDAD (RANGO Y BARRA DE EXP) -->
        <div class="perfil-identity-card">
            <div class="onyx-perfil-id-top">
                <div class="onyx-perfil-id-left">
                    <div class="perfil-identity-avatar">${icoSpark}</div>
                    <div style="min-width:0;">
                        <div class="onyx-perfil-name">${escapeHtmlPerfil(j.titulo || 'Gabriel Arias')}</div>
                        <div class="onyx-perfil-rank">Rango Monarca · Nivel ${nivelVal}</div>
                    </div>
                </div>
                <span class="perfil-level-pill">Nv. ${nivelVal}</span>
            </div>
            <div class="onyx-perfil-exp-row">
                <span>Experiencia (EXP)</span>
                <span class="onyx-perfil-exp-val">${expVal} / ${expMaxVal} EXP (${expPct}%)</span>
            </div>
            <div class="onyx-perfil-exp-track">
                <div class="onyx-perfil-exp-fill" style="width:${expPct}%;"></div>
            </div>
        </div>

        <!-- ATRIBUTOS PRINCIPALES EN CUADRÍCULA 2x2 -->
        <div class="perfil-stats-card" style="margin-bottom: 14px;">
            <div class="perfil-stats-header" style="margin-bottom: 12px;">
                <h3 class="onyx-perfil-section-title">${icoShield}<span>Atributos Principales</span></h3>
            </div>
            <div class="perfil-stats-grid-2x2">
                <div class="perfil-stat-tile">
                    <div class="perfil-stat-tile-top">
                        <span class="perfil-stat-tag">STR · Fuerza</span>
                        <strong class="perfil-stat-val">${strVal}</strong>
                    </div>
                    <div class="perfil-stat-bar"><div style="width:${Math.min(100, strVal)}%;"></div></div>
                    <div class="perfil-stat-origin">${icoAct}<span>Entrenamiento</span></div>
                </div>
                <div class="perfil-stat-tile">
                    <div class="perfil-stat-tile-top">
                        <span class="perfil-stat-tag">INT · Mente</span>
                        <strong class="perfil-stat-val">${intVal}</strong>
                    </div>
                    <div class="perfil-stat-bar"><div style="width:${Math.min(100, intVal)}%;"></div></div>
                    <div class="perfil-stat-origin">${icoBook}<span>Skills &amp; Estudio</span></div>
                </div>
                <div class="perfil-stat-tile">
                    <div class="perfil-stat-tile-top">
                        <span class="perfil-stat-tag">VIT · Vitalidad</span>
                        <strong class="perfil-stat-val">${vitVal}</strong>
                    </div>
                    <div class="perfil-stat-bar"><div style="width:${Math.min(100, vitVal)}%;"></div></div>
                    <div class="perfil-stat-origin">${icoMoon}<span>Sueño &amp; Salud</span></div>
                </div>
                <div class="perfil-stat-tile">
                    <div class="perfil-stat-tile-top">
                        <span class="perfil-stat-tag">MP · Energía</span>
                        <strong class="perfil-stat-val">${mpVal}</strong>
                    </div>
                    <div class="perfil-stat-bar"><div style="width:${Math.min(100, Math.round(mpVal / 3))}%;"></div></div>
                    <div class="perfil-stat-origin">${icoZap}<span>Disciplina &amp; Quests</span></div>
                </div>
            </div>
        </div>

        <!-- PAPELES Y DOCUMENTOS (TARJETA COMPLETA TOCABLE CON CHEVRON ›) -->
        ${renderizarTarjetaResumenPapelesEnPerfil()}
        ${renderizarTarjetaPuenteArchivosEnPerfil()}
    </div>

    <!-- ================= PESTAÑA 2: SISTEMA ================= -->
    <div id="perfil-tab-panel-sistema" style="display: ${tabAct === 'sistema' ? 'block' : 'none'};">
        <!-- PERMISOS DEL DISPOSITIVO (TARJETA COMPLETA TOCABLE CON CHEVRON ›) -->
        <div id="perfil-permisos-card" class="perfil-permisos-card perfil-tappable-card" style="cursor: pointer; margin-bottom: 12px;" onclick="if(typeof abrirModalPermisosSistema==='function') abrirModalPermisosSistema(false);">
            <div class="perfil-permisos-left">
                <div class="perfil-permisos-icon">${icoLock}</div>
                <div style="min-width: 0; flex: 1;">
                    <div class="perfil-permisos-title-row">
                        <h3 class="perfil-permisos-title">Permisos del Dispositivo</h3>
                        <span id="perfil-permisos-badge" class="perfil-permisos-badge is-pending">Verificando...</span>
                    </div>
                    <p id="perfil-permisos-desc" class="perfil-permisos-desc">
                        Notificaciones, música, cámara, ubicación y almacenamiento.
                    </p>
                </div>
            </div>
            <span class="perfil-row-chevron" aria-hidden="true">›</span>
        </div>

        <!-- RESPALDO MANUAL COLAPSADO POR DEFECTO -->
        <details class="ep-history-details onyx-perfil-details" style="margin-bottom: 12px;">
            <summary class="ep-history-summary">
                <span class="onyx-inline-title">${icoSync}<span>Respaldo manual (Laptop ↔ Teléfono)</span></span>
                <span style="font-size: 11px; color: #71717a;">Opciones ▾</span>
            </summary>
            <div style="margin-top: 10px;">
                <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-bottom: 8px;">
                    <button type="button" id="btn-sync-quick-codigo" class="perfil-sync-quick-btn" onclick="seleccionarMetodoRespaldoPerfil('codigo')">${icoCode}<span>Código</span></button>
                    <button type="button" id="btn-sync-quick-compartir" class="perfil-sync-quick-btn" onclick="seleccionarMetodoRespaldoPerfil('compartir')">${icoShare}<span>Compartir</span></button>
                    <button type="button" id="btn-sync-quick-json" class="perfil-sync-quick-btn" onclick="seleccionarMetodoRespaldoPerfil('json')">${icoFile}<span>JSON</span></button>
                </div>
                <div id="perfil-sync-metodo-detalle" style="display: none; padding: 10px 12px; border-radius: 12px; background: #0c0c0f; border: 1px solid rgba(255,255,255,0.085);"></div>
            </div>
        </details>

        <!-- ZONA DE PELIGRO COLAPSADA PARA EVITAR TOQUES ACCIDENTALES -->
        <details class="ep-history-details onyx-perfil-danger">
            <summary class="ep-history-summary" style="color: #fca5a5;">
                <span class="onyx-inline-title" style="color:#fca5a5;">${icoAlert}<span>Zona de peligro</span></span>
                <span style="font-size: 11px; color: #f87171;">Desplegar ▾</span>
            </summary>
            <div class="sync-danger-zone" style="margin-top: 10px; padding: 10px 0 0 0; border-top: 1px solid rgba(239,68,68,0.18);">
                <div style="min-width: 0; flex: 1;">
                    <strong class="sync-danger-title">Restablecer de Fábrica</strong>
                    <span class="sync-danger-sub">Elimina todos los datos locales y deja la app limpia desde cero.</span>
                </div>
                <button type="button" class="btn-sync-danger" onclick="MonarcaDB.resetDefault()">
                    ${icoTrash}<span>Restablecer</span>
                </button>
            </div>
        </details>
    </div>`;

    var cont = document.getElementById('contenedor-perfil');
    if (cont) cont.innerHTML = html;
    iniciarTimerMonitorAutoPCPerfil();
    if (window.MonarcaPermisos && typeof window.MonarcaPermisos.actualizarResumenPerfil === 'function') {
        window.MonarcaPermisos.actualizarResumenPerfil();
    }
    if (typeof verificarAlertasPapelesProximos === 'function') {
        verificarAlertasPapelesProximos();
    }
}

// ==========================================================================
// APARTADO EN PERFIL: PAPELES & DOCUMENTOS CON ALERTAS DE CADUCIDAD (v11.82)
// ==========================================================================

var FILTRO_PAPELES_ACTIVO = 'todos'; // 'todos' | 'alertas' | 'vigentes'
var FORM_PAPEL_ABIERTO = false;
var ID_PAPEL_EN_EDICION = null;

var _CATEGORIAS_PAPELES = {
    identidad: { icon: '🪪', label: 'Identidad', color: '#38bdf8' },
    vehiculo: { icon: '🚗', label: 'Vehículo / Licencias', color: '#f59e0b' },
    salud: { icon: '🏥', label: 'Salud / Certificados', color: '#10b981' },
    legal: { icon: '🏛️', label: 'Legal / Impuestos', color: '#a855f7' },
    otros: { icon: '📄', label: 'Otros', color: '#94a3b8' }
};

function asegurarArrayPapelesDocumentos() {
    if (!window.APP_STATE) return [];
    if (!Array.isArray(APP_STATE.papelesDocumentos)) {
        APP_STATE.papelesDocumentos = [];
    }
    return APP_STATE.papelesDocumentos;
}

function _escHtmlPapel(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function evaluarEstadoCaducidadPapel(doc) {
    if (!doc || !doc.fechaCaducidad) {
        return { estado: 'sin_fecha', diffDias: null, etiqueta: '∞ Sin caducidad', color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.28)', orden: 4 };
    }
    var parts = String(doc.fechaCaducidad).slice(0, 10).split('-');
    if (parts.length !== 3) {
        return { estado: 'sin_fecha', diffDias: null, etiqueta: '∞ Sin caducidad', color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.28)', orden: 4 };
    }
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    var fCad = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    fCad.setHours(0, 0, 0, 0);
    if (isNaN(fCad.getTime())) {
        return { estado: 'sin_fecha', diffDias: null, etiqueta: '∞ Sin caducidad', color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.28)', orden: 4 };
    }

    var diffDias = Math.round((fCad.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
    var diasAviso = Math.max(1, parseInt(doc.diasAviso, 10) || 30);

    if (diffDias < 0) {
        var dAbs = Math.abs(diffDias);
        return {
            estado: 'vencido',
            diffDias: diffDias,
            etiqueta: '🚨 Venció hace ' + dAbs + (dAbs === 1 ? ' día' : ' días'),
            color: '#fca5a5',
            bg: 'rgba(239, 68, 68, 0.16)',
            border: 'rgba(239, 68, 68, 0.45)',
            orden: 0
        };
    }
    if (diffDias === 0) {
        return {
            estado: 'por_vencer',
            diffDias: 0,
            etiqueta: '🔔 ¡Vence hoy!',
            color: '#fde68a',
            bg: 'rgba(245, 158, 11, 0.2)',
            border: 'rgba(245, 158, 11, 0.55)',
            orden: 1
        };
    }
    if (diffDias <= diasAviso) {
        return {
            estado: 'por_vencer',
            diffDias: diffDias,
            etiqueta: '⚠️ Vence en ' + diffDias + (diffDias === 1 ? ' día' : ' días'),
            color: '#fde68a',
            bg: 'rgba(245, 158, 11, 0.15)',
            border: 'rgba(245, 158, 11, 0.45)',
            orden: 2
        };
    }
    return {
        estado: 'vigente',
        diffDias: diffDias,
        etiqueta: '✓ Vigente (' + diffDias + ' días)',
        color: '#6ee7b7',
        bg: 'rgba(16, 185, 129, 0.14)',
        border: 'rgba(16, 185, 129, 0.35)',
        orden: 3
    };
}

function obtenerResumenAlertasPapeles() {
    var docs = asegurarArrayPapelesDocumentos();
    var vencidos = 0;
    var porVencer = 0;
    var vigentes = 0;
    var alertas = [];
    docs.forEach(function(d) {
        var ev = evaluarEstadoCaducidadPapel(d);
        if (ev.estado === 'vencido') {
            vencidos++;
            alertas.push({ doc: d, ev: ev });
        } else if (ev.estado === 'por_vencer') {
            porVencer++;
            alertas.push({ doc: d, ev: ev });
        } else {
            vigentes++;
        }
    });
    alertas.sort(function(a, b) { return (a.ev.diffDias || 0) - (b.ev.diffDias || 0); });
    return { total: docs.length, vencidos: vencidos, porVencer: porVencer, vigentes: vigentes, alertas: alertas };
}

function renderizarTarjetaResumenPapelesEnPerfil() {
    var res = obtenerResumenAlertasPapeles();
    var badgeTxt = 'Sin registrar';
    var badgeCls = 'is-neutral';
    var cardCls = '';
    var descTxt = 'Registra tu cédula, licencias, trimestres y documentos para recibir avisos antes de que caduquen.';

    if (res.vencidos > 0) {
        badgeTxt = res.vencidos + (res.vencidos === 1 ? ' vencido' : ' vencidos');
        badgeCls = 'is-danger';
        cardCls = ' is-alert-danger';
        descTxt = res.alertas[0].doc.nombre + ' (' + res.alertas[0].ev.etiqueta.replace(/^[^\w\d]+/, '') + '). Toca para gestionar.';
    } else if (res.porVencer > 0) {
        badgeTxt = res.porVencer + ' por vencer';
        badgeCls = 'is-warn';
        cardCls = ' is-alert-warn';
        descTxt = 'Próximo: ' + res.alertas[0].doc.nombre + ' (' + res.alertas[0].ev.etiqueta.replace(/^[^\w\d]+/, '') + ').';
    } else if (res.total > 0) {
        badgeTxt = res.total + ' al día';
        badgeCls = 'is-ok';
        descTxt = 'Todos tus documentos registrados están vigentes y monitoreados.';
    }

    var icoDoc = '<svg class="onyx-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>';

    return `
    <div id="perfil-papeles-card" class="perfil-permisos-card onyx-perfil-row-card${cardCls}" style="cursor: pointer;" onclick="if(!event.target.closest('button')) abrirVistaPapeles();">
        <div class="perfil-permisos-left">
            <div class="perfil-permisos-icon">${icoDoc}</div>
            <div style="min-width: 0; flex: 1;">
                <div class="perfil-permisos-title-row">
                    <h3 class="perfil-permisos-title">Papeles &amp; Documentos</h3>
                    <span class="perfil-permisos-badge onyx-pill ${badgeCls}"><span class="onyx-pill-dot"></span>${badgeTxt}</span>
                </div>
                <p class="perfil-permisos-desc">${_escHtmlPapel(descTxt)}</p>
            </div>
        </div>
        <span class="perfil-row-chevron" aria-hidden="true">›</span>
    </div>`;
}

function renderizarTarjetaPuenteArchivosEnPerfil() {
    var cnt = (typeof window.obtenerConteoPuenteArchivos === 'function') ? window.obtenerConteoPuenteArchivos() : 0;
    var badgeTxt = cnt > 0 ? (cnt + (cnt === 1 ? ' elemento' : ' elementos')) : 'PC ↔ Móvil';
    var icoBridge = '<svg class="onyx-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>';

    return `
    <div id="perfil-puente-archivos-card" class="perfil-permisos-card onyx-perfil-row-card" style="cursor: pointer;" onclick="if(typeof abrirVistaPuenteArchivos === 'function') abrirVistaPuenteArchivos();">
        <div class="perfil-permisos-left">
            <div class="perfil-permisos-icon">${icoBridge}</div>
            <div style="min-width: 0; flex: 1;">
                <div class="perfil-permisos-title-row">
                    <h3 class="perfil-permisos-title">Puente PC ↔ Teléfono</h3>
                    <span id="perfil-puente-badge-count" class="perfil-permisos-badge onyx-pill is-neutral">${badgeTxt}</span>
                </div>
                <p class="perfil-permisos-desc">Envía o guarda mensajes, fotos, audios, videos y documentos entre tu PC y tu teléfono en tiempo real.</p>
            </div>
        </div>
        <span class="perfil-row-chevron" aria-hidden="true">›</span>
    </div>`;
}

function abrirVistaPapeles() {
    if (typeof cambiarVista === 'function') {
        cambiarVista('vista-papeles');
    }
}

function cargarVistaPapeles() {
    asegurarArrayPapelesDocumentos();
    renderizarVistaPapeles();
}

function toggleFormularioPapel(forzar) {
    FORM_PAPEL_ABIERTO = (typeof forzar === 'boolean') ? forzar : !FORM_PAPEL_ABIERTO;
    if (!FORM_PAPEL_ABIERTO) ID_PAPEL_EN_EDICION = null;
    renderizarVistaPapeles();
}

function aplicarPresetPapel(nombre, categoria, diasAviso) {
    var inNom = document.getElementById('papel-input-nombre');
    var inCat = document.getElementById('papel-input-categoria');
    var inAviso = document.getElementById('papel-input-aviso');
    if (inNom) inNom.value = nombre || '';
    if (inCat && categoria) inCat.value = categoria;
    if (inAviso && diasAviso) inAviso.value = diasAviso;
    var inFecha = document.getElementById('papel-input-fecha');
    if (inFecha) inFecha.focus();
}

function cambiarFiltroPapeles(f) {
    if (f !== 'todos' && f !== 'alertas' && f !== 'vigentes') f = 'todos';
    FILTRO_PAPELES_ACTIVO = f;
    renderizarVistaPapeles();
}

function guardarPapelDocumento() {
    var docs = asegurarArrayPapelesDocumentos();
    var inNom = document.getElementById('papel-input-nombre');
    var inCat = document.getElementById('papel-input-categoria');
    var inNum = document.getElementById('papel-input-numero');
    var inFecha = document.getElementById('papel-input-fecha');
    var inAviso = document.getElementById('papel-input-aviso');
    var inNotas = document.getElementById('papel-input-notas');

    var nombre = inNom ? inNom.value.trim() : '';
    if (!nombre) {
        alert('Escribe el nombre del documento (ej: Cédula, Licencia, Trimestres).');
        if (inNom) inNom.focus();
        return;
    }

    var categoria = (inCat && _CATEGORIAS_PAPELES[inCat.value]) ? inCat.value : 'identidad';
    var numero = inNum ? inNum.value.trim() : '';
    var fechaCaducidad = inFecha ? inFecha.value.trim() : '';
    var diasAviso = inAviso ? Math.max(1, parseInt(inAviso.value, 10) || 30) : 30;
    var notas = inNotas ? inNotas.value.trim() : '';
    var now = Date.now();

    if (ID_PAPEL_EN_EDICION) {
        var idx = docs.findIndex(function(d) { return d && String(d.id) === String(ID_PAPEL_EN_EDICION); });
        if (idx !== -1) {
            docs[idx].nombre = nombre;
            docs[idx].categoria = categoria;
            docs[idx].numero = numero;
            docs[idx].fechaCaducidad = fechaCaducidad;
            docs[idx].diasAviso = diasAviso;
            docs[idx].notas = notas;
            docs[idx].fechaActualizacion = now;
        }
    } else {
        docs.unshift({
            id: 'DOC-' + now + '-' + Math.random().toString(36).slice(2, 6),
            nombre: nombre,
            categoria: categoria,
            numero: numero,
            fechaCaducidad: fechaCaducidad,
            diasAviso: diasAviso,
            notas: notas,
            fechaCreacion: now,
            fechaActualizacion: now
        });
    }

    if (typeof MonarcaDB !== 'undefined' && MonarcaDB.save) {
        MonarcaDB.save(APP_STATE);
    }
    ID_PAPEL_EN_EDICION = null;
    FORM_PAPEL_ABIERTO = false;
    renderizarVistaPapeles();
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Documento guardado en Papeles', '🪪');
    }
}

function editarPapelDocumento(id) {
    var docs = asegurarArrayPapelesDocumentos();
    var doc = docs.find(function(d) { return d && String(d.id) === String(id); });
    if (!doc) return;

    ID_PAPEL_EN_EDICION = doc.id;
    FORM_PAPEL_ABIERTO = true;
    renderizarVistaPapeles();

    var inNom = document.getElementById('papel-input-nombre');
    var inCat = document.getElementById('papel-input-categoria');
    var inNum = document.getElementById('papel-input-numero');
    var inFecha = document.getElementById('papel-input-fecha');
    var inAviso = document.getElementById('papel-input-aviso');
    var inNotas = document.getElementById('papel-input-notas');
    if (inNom) inNom.value = doc.nombre || '';
    if (inCat) inCat.value = doc.categoria || 'identidad';
    if (inNum) inNum.value = doc.numero || '';
    if (inFecha) inFecha.value = doc.fechaCaducidad || '';
    if (inAviso) inAviso.value = doc.diasAviso || 30;
    if (inNotas) inNotas.value = doc.notas || '';

    var formBox = document.getElementById('papel-form-box');
    if (formBox && formBox.scrollIntoView) formBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function eliminarPapelDocumento(id) {
    var docs = asegurarArrayPapelesDocumentos();
    var idx = docs.findIndex(function(d) { return d && String(d.id) === String(id); });
    if (idx === -1) return;
    if (!confirm('¿Eliminar "' + (docs[idx].nombre || 'este documento') + '" de tus Papeles?')) return;
    docs.splice(idx, 1);
    if (typeof MonarcaDB !== 'undefined' && MonarcaDB.save) {
        MonarcaDB.save(APP_STATE);
    }
    renderizarVistaPapeles();
}

function copiarNumeroPapelPorId(id) {
    var docs = asegurarArrayPapelesDocumentos();
    var doc = docs.find(function(d) { return d && String(d.id) === String(id); });
    var val = doc && doc.numero ? String(doc.numero) : '';
    if (!val) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(function() {
            if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('Número copiado: ' + val, '📋');
        }).catch(function() {});
    }
}

function verificarAlertasPapelesProximos() {
    var res = obtenerResumenAlertasPapeles();
    if (!res.alertas || res.alertas.length === 0) return;
    var hoyKey = (typeof obtenerClaveFechaLocal === 'function') ? obtenerClaveFechaLocal() : new Date().toISOString().slice(0, 10);
    var storageKey = 'monarca_papeles_alerta_notificada_dia';
    try {
        if (localStorage.getItem(storageKey) === hoyKey) return;
        localStorage.setItem(storageKey, hoyKey);
    } catch (e) {}
    var primero = res.alertas[0];
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Papeles: ' + primero.doc.nombre + ' · ' + primero.ev.etiqueta.replace(/^[🚨⚠️🔔]\s*/, ''), '🪪');
    }
}

function renderizarVistaPapeles() {
    var cont = document.getElementById('contenedor-vista-papeles');
    if (!cont) return;

    var docs = asegurarArrayPapelesDocumentos();
    var res = obtenerResumenAlertasPapeles();

    var docsEvaluados = docs.map(function(d) {
        return { doc: d, ev: evaluarEstadoCaducidadPapel(d) };
    }).sort(function(a, b) {
        if (a.ev.orden !== b.ev.orden) return a.ev.orden - b.ev.orden;
        var da = (a.ev.diffDias == null) ? 999999 : a.ev.diffDias;
        var db = (b.ev.diffDias == null) ? 999999 : b.ev.diffDias;
        return da - db;
    });

    var filtrados = docsEvaluados.filter(function(item) {
        if (FILTRO_PAPELES_ACTIVO === 'alertas') return item.ev.estado === 'vencido' || item.ev.estado === 'por_vencer';
        if (FILTRO_PAPELES_ACTIVO === 'vigentes') return item.ev.estado === 'vigente' || item.ev.estado === 'sin_fecha';
        return true;
    });

    var alertasBannerHtml = '';
    if (res.alertas.length > 0) {
        var listaAl = res.alertas.slice(0, 4).map(function(a) {
            return `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:11.5px; padding:4px 0; border-bottom:1px dashed rgba(255,255,255,0.08);">
                <span style="color:#f8fafc; font-weight:700;">• ${_escHtmlPapel(a.doc.nombre)}</span>
                <span style="color:${a.ev.color}; font-weight:800; white-space:nowrap;">${a.ev.etiqueta}</span>
            </div>`;
        }).join('');
        alertasBannerHtml = `
        <div style="background: linear-gradient(135deg, rgba(239,68,68,0.14) 0%, rgba(245,158,11,0.12) 100%); border: 1px solid rgba(245,158,11,0.45); border-radius: 13px; padding: 12px 13px; margin-bottom: 14px;">
            <div style="font-size:11.5px; font-weight:800; color:#fde68a; text-transform:uppercase; letter-spacing:0.35px; margin-bottom:6px;">
                🔔 Avisos de Renovación (${res.alertas.length})
            </div>
            ${listaAl}
        </div>`;
    }

    var formHtml = '';
    if (FORM_PAPEL_ABIERTO) {
        formHtml = `
        <div id="papel-form-box" style="background: rgba(15,23,42,0.82); border: 1px solid rgba(56,189,248,0.38); border-radius: 14px; padding: 14px; margin-bottom: 14px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <strong style="color:#38bdf8; font-size:13px;">${ID_PAPEL_EN_EDICION ? '✎ Editar Documento' : '🪪 Registrar Nuevo Papel / Documento'}</strong>
                <button type="button" onclick="toggleFormularioPapel(false)" style="background:transparent; border:none; color:#94a3b8; font-size:12px; font-weight:700; cursor:pointer;">✕ Cerrar</button>
            </div>

            ${!ID_PAPEL_EN_EDICION ? `
            <div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:10px;">
                <button type="button" onclick="aplicarPresetPapel('Cédula de Identidad', 'identidad', 60)" style="padding:4px 8px; border-radius:7px; border:1px solid rgba(56,189,248,0.3); background:rgba(56,189,248,0.1); color:#bae6fd; font-size:11px; font-weight:700; cursor:pointer;">🪪 Cédula</button>
                <button type="button" onclick="aplicarPresetPapel('Licencia de Conducir', 'vehiculo', 45)" style="padding:4px 8px; border-radius:7px; border:1px solid rgba(245,158,11,0.3); background:rgba(245,158,11,0.1); color:#fde68a; font-size:11px; font-weight:700; cursor:pointer;">🚗 Licencia</button>
                <button type="button" onclick="aplicarPresetPapel('Trimestres del Vehículo', 'vehiculo', 15)" style="padding:4px 8px; border-radius:7px; border:1px solid rgba(245,158,11,0.3); background:rgba(245,158,11,0.1); color:#fde68a; font-size:11px; font-weight:700; cursor:pointer;">🧾 Trimestres</button>
                <button type="button" onclick="aplicarPresetPapel('Seguro RCV', 'vehiculo', 30)" style="padding:4px 8px; border-radius:7px; border:1px solid rgba(245,158,11,0.3); background:rgba(245,158,11,0.1); color:#fde68a; font-size:11px; font-weight:700; cursor:pointer;">🛡️ RCV</button>
                <button type="button" onclick="aplicarPresetPapel('Pasaporte', 'identidad', 90)" style="padding:4px 8px; border-radius:7px; border:1px solid rgba(56,189,248,0.3); background:rgba(56,189,248,0.1); color:#bae6fd; font-size:11px; font-weight:700; cursor:pointer;">🛂 Pasaporte</button>
                <button type="button" onclick="aplicarPresetPapel('RIF', 'legal', 30)" style="padding:4px 8px; border-radius:7px; border:1px solid rgba(168,85,247,0.3); background:rgba(168,85,247,0.1); color:#e9d5ff; font-size:11px; font-weight:700; cursor:pointer;">🏛️ RIF</button>
            </div>` : ''}

            <div style="display:flex; flex-direction:column; gap:10px;">
                <div>
                    <label style="display:block; font-size:11px; font-weight:700; color:#cbd5e1; margin-bottom:4px;">Documento / Papel *</label>
                    <input type="text" id="papel-input-nombre" class="modal-input" placeholder="Ej: Cédula, Licencia 3er grado, Trimestres...">
                </div>

                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:8px;">
                    <div>
                        <label style="display:block; font-size:11px; font-weight:700; color:#cbd5e1; margin-bottom:4px;">Categoría</label>
                        <select id="papel-input-categoria" class="modal-input" style="background:#0f131d;">
                            <option value="identidad">🪪 Identidad</option>
                            <option value="vehiculo">🚗 Vehículo / Licencias</option>
                            <option value="salud">🏥 Salud / Certificados</option>
                            <option value="legal">🏛️ Legal / Impuestos</option>
                            <option value="otros">📄 Otros</option>
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:11px; font-weight:700; color:#cbd5e1; margin-bottom:4px;">Número / Serial (opcional)</label>
                        <input type="text" id="papel-input-numero" class="modal-input" placeholder="Ej: V-28.123.456">
                    </div>
                </div>

                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:8px;">
                    <div>
                        <label style="display:block; font-size:11px; font-weight:700; color:#cbd5e1; margin-bottom:4px;">Fecha de caducidad</label>
                        <input type="date" id="papel-input-fecha" class="modal-input" style="color-scheme: dark;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11px; font-weight:700; color:#cbd5e1; margin-bottom:4px;">Avisar días antes</label>
                        <input type="number" id="papel-input-aviso" class="modal-input" value="30" min="1" max="365">
                    </div>
                </div>

                <div>
                    <label style="display:block; font-size:11px; font-weight:700; color:#cbd5e1; margin-bottom:4px;">Notas / Dónde está guardado</label>
                    <textarea id="papel-input-notas" class="modal-input" rows="2" placeholder="Ej: Carpeta azul, renovar en SAIME/INTT, costo aproximado..."></textarea>
                </div>

                <div style="display:flex; gap:8px; margin-top:2px;">
                    <button type="button" onclick="guardarPapelDocumento()" style="flex:1; padding:10px 14px; border-radius:9px; border:none; background:linear-gradient(135deg, #38bdf8 0%, #0284c7 100%); color:#0f172a; font-weight:800; font-size:13px; cursor:pointer;">
                        💾 ${ID_PAPEL_EN_EDICION ? 'Guardar Cambios' : 'Guardar Papel'}
                    </button>
                    <button type="button" onclick="toggleFormularioPapel(false)" style="padding:10px 14px; border-radius:9px; border:1px solid rgba(255,255,255,0.14); background:rgba(255,255,255,0.05); color:#cbd5e1; font-weight:700; font-size:12.5px; cursor:pointer;">
                        Cancelar
                    </button>
                </div>
            </div>
        </div>`;
    }

    var cardsHtml = '';
    if (filtrados.length === 0) {
        cardsHtml = `
        <div style="text-align:center; padding:28px 16px; background:rgba(15,23,42,0.5); border:1px dashed rgba(56,189,248,0.28); border-radius:14px;">
            <div style="font-size:28px; margin-bottom:6px;">🪪</div>
            <div style="font-size:14px; font-weight:800; color:#f8fafc; margin-bottom:4px;">Sin documentos en esta vista</div>
            <div style="font-size:12px; color:#94a3b8; margin-bottom:12px;">Registra tu cédula, licencias, trimestres, pasaporte o cualquier papel con fecha de vencimiento para que Emily te avise con tiempo.</div>
            <button type="button" onclick="toggleFormularioPapel(true)" style="padding:8px 14px; border-radius:8px; border:1px solid rgba(56,189,248,0.45); background:rgba(56,189,248,0.14); color:#7dd3fc; font-weight:800; font-size:12px; cursor:pointer;">
                ＋ Registrar primer documento
            </button>
        </div>`;
    } else {
        cardsHtml = filtrados.map(function(item) {
            var d = item.doc;
            var ev = item.ev;
            var cat = _CATEGORIAS_PAPELES[d.categoria] || _CATEGORIAS_PAPELES.otros;
            var fechaFmt = d.fechaCaducidad ? d.fechaCaducidad.split('-').reverse().join('/') : 'Sin fecha límite';
            return `
            <div style="background:rgba(15,23,42,0.74); border:1px solid ${ev.border}; border-left:3px solid ${ev.color}; border-radius:13px; padding:12px 13px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px;">
                    <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <span style="font-size:15px;">${cat.icon}</span>
                            <strong style="font-size:14.5px; color:#f8fafc; word-break:break-word;">${_escHtmlPapel(d.nombre)}</strong>
                        </div>
                        <div style="font-size:11px; color:#94a3b8; margin-top:2px;">${cat.label}${d.numero ? (' · <strong style="color:#cbd5e1;">' + _escHtmlPapel(d.numero) + '</strong>') : ''}</div>
                    </div>
                    <span style="font-size:10.5px; font-weight:800; padding:3px 8px; border-radius:999px; background:${ev.bg}; color:${ev.color}; border:1px solid ${ev.border}; white-space:nowrap;">${ev.etiqueta}</span>
                </div>

                <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:${d.notas ? '8px' : '10px'}; font-size:11px;">
                    <span style="padding:3px 8px; border-radius:7px; background:rgba(255,255,255,0.05); color:#e2e8f0; border:1px solid rgba(255,255,255,0.09);">📅 Caduca: <strong>${fechaFmt}</strong></span>
                    ${d.fechaCaducidad ? `<span style="padding:3px 8px; border-radius:7px; background:rgba(56,189,248,0.1); color:#7dd3fc; border:1px solid rgba(56,189,248,0.22);">🔔 Aviso: ${d.diasAviso || 30}d antes</span>` : ''}
                </div>

                ${d.notas ? `<div style="font-size:11.5px; color:#94a3b8; margin-bottom:10px; line-height:1.4;">📝 ${_escHtmlPapel(d.notas)}</div>` : ''}

                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${d.numero ? `<button type="button" onclick="copiarNumeroPapelPorId('${d.id}')" style="padding:6px 10px; border-radius:8px; border:1px solid rgba(16,185,129,0.35); background:rgba(16,185,129,0.12); color:#6ee7b7; font-size:11px; font-weight:700; cursor:pointer;">📋 N°</button>` : ''}
                    <button type="button" onclick="copiarFichaPapelPorId('${d.id}')" style="padding:6px 10px; border-radius:8px; border:1px solid rgba(148,163,184,0.28); background:rgba(255,255,255,0.05); color:#e2e8f0; font-size:11px; font-weight:700; cursor:pointer;" title="Copiar ficha completa">📄 Ficha</button>
                    <button type="button" onclick="editarPapelDocumento('${d.id}')" style="flex:1; min-width:96px; padding:6px 10px; border-radius:8px; border:1px solid rgba(56,189,248,0.35); background:rgba(56,189,248,0.12); color:#7dd3fc; font-size:11.5px; font-weight:700; cursor:pointer;">
                        ✎ Editar
                    </button>
                    <button type="button" onclick="eliminarPapelDocumento('${d.id}')" style="padding:6px 10px; border-radius:8px; border:1px solid rgba(239,68,68,0.32); background:rgba(239,68,68,0.1); color:#fca5a5; font-size:11.5px; font-weight:700; cursor:pointer;">
                        ✕
                    </button>
                </div>
            </div>`;
        }).join('');
    }

    cont.innerHTML = `
    <div class="card" style="border-top: 3px solid #38bdf8;">
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:14px; padding-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.08);">
            <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1 1 200px;">
                <div style="width:44px; height:44px; border-radius:11px; background:rgba(56,189,248,0.14); border:1px solid rgba(56,189,248,0.35); display:flex; align-items:center; justify-content:center; font-size:23px; flex-shrink:0;">🪪</div>
                <div style="min-width:0;">
                    <h2 style="margin:0; font-size:18px; font-weight:800; color:#f8fafc;">Papeles &amp; Documentos</h2>
                    <span style="font-size:11.5px; color:#94a3b8;">Cédula, licencias, trimestres y recordatorios de caducidad</span>
                </div>
            </div>
            <button type="button" onclick="toggleFormularioPapel()" style="padding:8px 14px; border-radius:9px; border:none; background:linear-gradient(135deg, #38bdf8 0%, #0284c7 100%); color:#0f172a; font-weight:800; font-size:12px; cursor:pointer;">
                ＋ Nuevo Papel
            </button>
        </div>

        <div style="display:grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap:8px; margin-bottom:14px;">
            <div style="background:rgba(9,13,22,0.75); border:1px solid rgba(255,255,255,0.08); border-top:2px solid #38bdf8; border-radius:11px; padding:9px 8px; text-align:center;">
                <div style="font-size:10px; font-weight:700; color:#94a3b8; text-transform:uppercase;">Total</div>
                <div style="font-size:18px; font-weight:900; color:#f8fafc;">${res.total}</div>
            </div>
            <div style="background:rgba(9,13,22,0.75); border:1px solid rgba(255,255,255,0.08); border-top:2px solid #f59e0b; border-radius:11px; padding:9px 8px; text-align:center;">
                <div style="font-size:10px; font-weight:700; color:#94a3b8; text-transform:uppercase;">Por Vencer</div>
                <div style="font-size:18px; font-weight:900; color:#fbbf24;">${res.porVencer}</div>
            </div>
            <div style="background:rgba(9,13,22,0.75); border:1px solid rgba(255,255,255,0.08); border-top:2px solid #ef4444; border-radius:11px; padding:9px 8px; text-align:center;">
                <div style="font-size:10px; font-weight:700; color:#94a3b8; text-transform:uppercase;">Vencidos</div>
                <div style="font-size:18px; font-weight:900; color:#fca5a5;">${res.vencidos}</div>
            </div>
        </div>

        ${alertasBannerHtml}
        ${formHtml}

        <div style="display:flex; gap:6px; margin-bottom:12px; flex-wrap:wrap;">
            <button type="button" onclick="cambiarFiltroPapeles('todos')" style="padding:6px 12px; border-radius:999px; border:1px solid ${FILTRO_PAPELES_ACTIVO === 'todos' ? 'rgba(56,189,248,0.5)' : 'rgba(255,255,255,0.1)'}; background:${FILTRO_PAPELES_ACTIVO === 'todos' ? 'rgba(56,189,248,0.16)' : 'rgba(255,255,255,0.04)'}; color:${FILTRO_PAPELES_ACTIVO === 'todos' ? '#bae6fd' : '#94a3b8'}; font-size:11.5px; font-weight:700; cursor:pointer;">Todos (${res.total})</button>
            <button type="button" onclick="cambiarFiltroPapeles('alertas')" style="padding:6px 12px; border-radius:999px; border:1px solid ${FILTRO_PAPELES_ACTIVO === 'alertas' ? 'rgba(245,158,11,0.55)' : 'rgba(255,255,255,0.1)'}; background:${FILTRO_PAPELES_ACTIVO === 'alertas' ? 'rgba(245,158,11,0.18)' : 'rgba(255,255,255,0.04)'}; color:${FILTRO_PAPELES_ACTIVO === 'alertas' ? '#fde68a' : '#94a3b8'}; font-size:11.5px; font-weight:700; cursor:pointer;">Alertas (${res.alertas.length})</button>
            <button type="button" onclick="cambiarFiltroPapeles('vigentes')" style="padding:6px 12px; border-radius:999px; border:1px solid ${FILTRO_PAPELES_ACTIVO === 'vigentes' ? 'rgba(16,185,129,0.5)' : 'rgba(255,255,255,0.1)'}; background:${FILTRO_PAPELES_ACTIVO === 'vigentes' ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.04)'}; color:${FILTRO_PAPELES_ACTIVO === 'vigentes' ? '#6ee7b7' : '#94a3b8'}; font-size:11.5px; font-weight:700; cursor:pointer;">Vigentes (${res.vigentes})</button>
        </div>

        ${cardsHtml}
    </div>`;
}

if (typeof window !== 'undefined') {
    window.abrirVistaPapeles = abrirVistaPapeles;
    window.cargarVistaPapeles = cargarVistaPapeles;
    window.renderizarVistaPapeles = renderizarVistaPapeles;
    window.toggleFormularioPapel = toggleFormularioPapel;
    window.aplicarPresetPapel = aplicarPresetPapel;
    window.cambiarFiltroPapeles = cambiarFiltroPapeles;
    window.guardarPapelDocumento = guardarPapelDocumento;
    window.editarPapelDocumento = editarPapelDocumento;
    window.eliminarPapelDocumento = eliminarPapelDocumento;
    window.copiarFichaPapelPorId = function(id) {
        var docs = asegurarArrayPapelesDocumentos();
        var d = docs.find(function(x) { return x && x.id === id; });
        if (!d) return;
        var partes = [d.nombre || 'Documento'];
        if (d.numero) partes.push('N°: ' + d.numero);
        if (d.fechaCaducidad) partes.push('Caduca: ' + d.fechaCaducidad);
        if (d.notas) partes.push('Notas: ' + d.notas);
        var txt = partes.join(' · ');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function() {
                if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('📄 Ficha copiada al portapapeles', '📄');
            });
        }
    };
    window.copiarNumeroPapelPorId = copiarNumeroPapelPorId;
    window.verificarAlertasPapelesProximos = verificarAlertasPapelesProximos;
}

// --- FUNCIONES DEL CENTRO DE SINCRONIZACIÓN ---

function copiarCodigoSincronizacion() {
    var codigo = MonarcaDB.generateSyncCode();
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(codigo).then(function() {
            alert("📋 ¡Código de sincronización copiado al portapapeles!\n\nAhora ve a tu WhatsApp o Telegram, envíatelo a ti mismo y en tu teléfono abre la app y selecciona '📥 Pegar y Sincronizar'.");
        }).catch(function() {
            mostrarPromptCodigo(codigo);
        });
    } else {
        mostrarPromptCodigo(codigo);
    }
}

function mostrarPromptCodigo(codigo) {
    prompt("Copia este código de sincronización para llevar tus datos a tu teléfono:", codigo);
}

function abrirModalSincronizarCodigo() {
    var inTexto = document.getElementById('modal-sync-input-codigo');
    if (inTexto) inTexto.value = "";
    var prev = document.getElementById('modal-sync-preview-box');
    if (prev) prev.innerHTML = '<span style="color:#9ca3af; font-size:12px;">Pega tu código arriba para ver los datos a restaurar.</span>';
    var btn = document.getElementById('btn-confirmar-sync-codigo');
    if (btn) btn.disabled = true;

    var m = document.getElementById('modal-sincronizar-codigo');
    if (m) m.style.display = 'flex';
}

function cerrarModalSincronizarCodigo() {
    var m = document.getElementById('modal-sincronizar-codigo');
    if (m) m.style.display = 'none';
}

async function pegarDesdePortapapelesSync() {
    var inTexto = document.getElementById('modal-sync-input-codigo');
    try {
        if (navigator.clipboard && navigator.clipboard.readText) {
            var clipText = await navigator.clipboard.readText();
            if (clipText && inTexto) {
                inTexto.value = clipText.trim();
                analizarCodigoSincronizacion(clipText.trim());
                return;
            }
        }
    } catch(err) {
        console.warn("Clipboard access denied:", err);
    }
    if (inTexto) inTexto.focus();
}

function analizarCodigoSincronizacion(codigo) {
    var prev = document.getElementById('modal-sync-preview-box');
    var btn = document.getElementById('btn-confirmar-sync-codigo');
    if (!prev) return;

    if (!codigo || codigo.trim() === '') {
        prev.innerHTML = '<span style="color:#9ca3af; font-size:12px;">Pega tu código arriba para ver los datos a restaurar.</span>';
        if (btn) btn.disabled = true;
        return;
    }

    try {
        var data = MonarcaDB.decodeSyncCode(codigo);
        if (data && typeof data === 'object') {
            var nNom = data.jugador ? data.jugador.titulo : "Gabriel Arias";
            var nNiv = data.jugador ? data.jugador.nivel : 1;
            var nMis = data.misiones ? data.misiones.length : 0;
            var nHab = data.habilidades ? data.habilidades.length : 0;
            var nIng = (data.finanzas && data.finanzas.ingresos) ? data.finanzas.ingresos.length : 0;
            var nGas = (data.finanzas && data.finanzas.gastos) ? data.finanzas.gastos.length : 0;
            var nIde = data.ideas ? data.ideas.length : 0;
            var nRut = data.rutinas ? data.rutinas.length : 0;
            var nEj = data.ejercicios ? data.ejercicios.length : 0;

            prev.innerHTML = `
            <div style="color: #a7f3d0; background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(52, 211, 153, 0.35); border-radius: 10px; padding: 10px 14px; font-size: 12.5px;">
                <div style="font-weight: 700; margin-bottom: 4px; display: flex; align-items: center; gap: 6px; color: #6ee7b7;">
                    <span>✓</span> Respaldo verificado con éxito
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; color: #d1fae5; margin-top: 6px;">
                    <div>• 👤 Jugador: <strong>${nNom} (Nivel ${nNiv})</strong></div>
                    <div>• ⚡ Misiones: <strong>${nMis} hábitos</strong></div>
                    <div>• 🔮 Habilidades: <strong>${nHab} activas</strong></div>
                    <div>• 💰 Finanzas: <strong>${nIng} ingresos / ${nGas} gastos</strong></div>
                    <div>• 💡 Ideas: <strong>${nIde} guardadas</strong></div>
                    <div>• 🏋️‍♂️ Condición: <strong>${nRut} rutinas, ${nEj} ejercicios</strong></div>
                </div>
            </div>`;

            if (btn) {
                btn.disabled = false;
                btn.onclick = function() {
                    MonarcaDB.applySyncData(data);
                };
            }
        }
    } catch(err) {
        prev.innerHTML = `
        <div style="color: #fecaca; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(248, 113, 113, 0.35); border-radius: 10px; padding: 10px 14px; font-size: 12px;">
            ⚠️ El código ingresado no tiene un formato válido o está incompleto.
        </div>`;
        if (btn) btn.disabled = true;
    }
}

function actualizarModoProgramacionPerfilUI() {
    var modeCard = document.getElementById('autopc-modo-programacion-card') || document.getElementById('perfil-autopc-modo-card');
    if (modeCard) {
        modeCard.innerHTML = renderizarContenidoModoProgramacionAutoPCPerfil();
    }
    var summaryCard = document.getElementById('perfil-autopc-summary-card');
    if (summaryCard) {
        summaryCard.innerHTML = renderizarTarjetaResumenAutoPCEnPerfil();
    }
}

if (typeof window !== 'undefined') {
    window.abrirPanelAutoPC = abrirPanelAutoPC;
    window.volverDesdeAutoPC = volverDesdeAutoPC;
    window.cargarVistaAutoPC = cargarVistaAutoPC;
    window.renderizarVistaAutoPC = renderizarVistaAutoPC;
    window.cambiarSubtabAutoPC = cambiarSubtabAutoPC;
    window.manejarTecladoTabsAutoPC = manejarTecladoTabsAutoPC;
    window.aplicarReordenDOMColaAutoPC = aplicarReordenDOMColaAutoPC;
    window.moverSolicitudColaDesdeAutoPC = moverSolicitudColaDesdeAutoPC;
    window.cancelarSolicitudDesdeAutoPC = cancelarSolicitudDesdeAutoPC;
    window.toggleResumenRecienteMonitorPerfil = toggleResumenRecienteMonitorPerfil;
    window.enviarAprobacionPlanPerfil = enviarAprobacionPlanPerfil;
    window.enviarRespuestaPlanPerfil = enviarRespuestaPlanPerfil;
    window.reenviarDecisionPlanPerfil = reenviarDecisionPlanPerfil;
    window.renderizarContenidoModoProgramacionAutoPCPerfil = renderizarContenidoModoProgramacionAutoPCPerfil;
    window.seleccionarModoProgramacionAutoPCPerfil = seleccionarModoProgramacionAutoPCPerfil;
    window.actualizarModoProgramacionPerfilUI = actualizarModoProgramacionPerfilUI;
    window.actualizarTarjetaMonitorAutoPCPerfil = actualizarTarjetaMonitorAutoPCPerfil;
}

