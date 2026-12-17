// ==========================================================================
// RED UNIFICADA DE CONSEJEROS IA + INTERFAZ ESTILO GEMINI (v12.23)
// ==========================================================================
// - 1 Consejero IA especializado por cada app de Sistema Monarca, conectado
//   en tiempo real a los datos vivos de APP_STATE.
// - Apartado "✦ Consejeros" integrado dentro de #vista-ia (Chat | Consejeros)
//   + Hoja inferior "+" estilo Gemini para adjuntos y consejeros.
// - Inyección automática del botón "✦ Consejero" en cada app principal.
// - Memoria compartida (APP_STATE.consejerosHistorial) para trabajar en conjunto.

(function() {
    'use strict';

    var CONSEJEROS_CATALOGO = [
        {
            id: 'planes',
            nombre: 'Consejero de Planes',
            app: 'Planes',
            icono: '🗺️',
            color: '#38bdf8',
            vista: 'vista-planes',
            rol: 'Estratega de metas, fases y ejecución diaria.',
            prompts: [
                '¿Qué es lo más importante que debo ejecutar hoy en mis planes?',
                'Revisa si tengo tareas atrasadas en mis planes y cómo ponerme al día.',
                '¿Cómo coordino mis planes activos sin sobrecargarme?'
            ]
        },
        {
            id: 'finanzas',
            nombre: 'Consejero Financiero',
            app: 'Finanzas',
            icono: '💰',
            color: '#10b981',
            vista: 'vista-finanzas',
            rol: 'Estratega de flujo de caja, tasa BCV, Binance USDT, Krece y deudas.',
            prompts: [
                '¿Cómo debo mover y proteger mi dinero hoy entre Bs. y USDT?',
                '¿Qué deudas o pagos programados debo priorizar esta quincena?',
                'Evalúa mi balance actual y dime cuánto puedo invertir o ahorrar.'
            ]
        },
        {
            id: 'labores',
            nombre: 'Consejero de Labores',
            app: 'Labores',
            icono: '💼',
            color: '#6366f1',
            vista: 'vista-labores',
            rol: 'Optimizador de trabajos, horarios, ingresos por hora y negocios (Boom, Barbería, Trainer, Helados, Trading).',
            prompts: [
                '¿En qué labor estoy generando mejor retorno por hora y cómo escalarla?',
                'Ayúdame a organizar mis trabajos aleatorios y horarios sin quemarme.',
                'Dame 3 ideas concretas para aumentar mis ingresos esta semana con mis labores actuales.'
            ]
        },
        {
            id: 'ejercicios',
            nombre: 'Consejero de Entrenamiento',
            app: 'Entrenamiento',
            icono: '🏋️',
            color: '#f59e0b',
            vista: 'vista-ejercicios',
            rol: 'Coach de hipertrofia, sobrecarga progresiva y recuperación muscular.',
            prompts: [
                'Según mis rutinas y fatiga actual, ¿qué me conviene entrenar hoy?',
                '¿Cómo aplico sobrecarga progresiva en mi próxima sesión sin lesionarme?',
                'Optimiza el orden y descanso de mi rutina actual.'
            ]
        },
        {
            id: 'progresion',
            nombre: 'Consejero de Hábitos & Skills',
            app: 'Acciones y Desarrollo',
            icono: '⚔️',
            color: '#a855f7',
            vista: 'vista-acciones-progresion',
            rol: 'Mentor de disciplina, hábitos diarios, checklists y evolución de habilidades.',
            prompts: [
                '¿Qué hábitos o penitencias debo atacar primero hoy para no perder racha?',
                '¿Cómo distribuir mi tiempo esta semana para subir de rango mis Skills?',
                'Ayúdame a simplificar mis rutinas para cumplir el 100% todos los días.'
            ]
        },
        {
            id: 'conocimiento',
            nombre: 'Consejero de Estudio',
            app: 'Conocimiento & Estudio',
            icono: '📚',
            color: '#06b6d4',
            vista: 'vista-conocimiento',
            rol: 'Tutor académico, técnicas de retención activa, Pomodoro, preguntas pendientes y libros.',
            prompts: [
                'Ayúdame a responder mis preguntas pendientes de estudio con claridad.',
                'Diseña un bloque Pomodoro óptimo para estudiar mis temas actuales.',
                '¿Qué conocimientos debería repasar hoy para fijarlos a largo plazo?'
            ]
        },
        {
            id: 'inventario',
            nombre: 'Consejero de Almacén & Ventas',
            app: 'Almacén & Ventas',
            icono: '📦',
            color: '#ec4899',
            vista: 'vista-inventario',
            rol: 'Gestor de stock, cobranza de créditos vencidos y reinversión de ventas.',
            prompts: [
                '¿Qué cobros a crédito tengo pendientes o vencidos y cómo cobrarlos hoy?',
                '¿Cómo reinvierto lo recaudado para rotar más rápido mi inventario?',
                'Analiza el estado actual de mi almacén y ventas.'
            ]
        },
        {
            id: 'estado',
            nombre: 'Consejero de Energía & Salud',
            app: 'Estado Personal',
            icono: '🧠',
            color: '#f43f5e',
            vista: 'vista-estado-personal',
            rol: 'Especialista en sueño, hidratación, recuperación física y claridad mental.',
            prompts: [
                'Evalúa mi nivel de desgaste, sueño e hidratación hoy y dime qué ajustar.',
                '¿Qué hago ahora mismo para recuperar energía mental rápido?',
                'Plan de recuperación para rendir al máximo mañana.'
            ]
        },
        {
            id: 'ideas',
            nombre: 'Consejero de Ideas & Proyectos',
            app: 'Banco de Ideas',
            icono: '💡',
            color: '#eab308',
            vista: 'vista-ideas',
            rol: 'Curador de ideas, priorización de proyectos y cola de desarrollo.',
            prompts: [
                '¿Cuáles de mis ideas pendientes tienen mayor impacto y debería priorizar?',
                'Ayúdame a convertir mi mejor idea en un plan ejecutable.',
                'Limpia y organiza mis prioridades entre ideas y desarrollo.'
            ]
        },
        {
            id: 'calendario',
            nombre: 'Consejero de Agenda',
            app: 'Calendario',
            icono: '📅',
            color: '#14b8a6',
            vista: 'vista-calendario',
            rol: 'Asistente ejecutivo de agenda, recordatorios y gestión del tiempo.',
            prompts: [
                'Resume mis recordatorios y compromisos próximos en orden de urgencia.',
                '¿Cómo organizo mi bloque de hoy para cumplir todo sin retrasos?',
                'Detecta si tengo pendientes vencidos que deba reprogramar.'
            ]
        }
    ];

    var CONS_UI = {
        activeId: null,
        loading: false,
        iaSubTab: 'chat' // 'chat' | 'consejeros'
    };

    function escC(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function asegurarEstadoConsejeros() {
        if (typeof APP_STATE === 'undefined' || !APP_STATE) return;
        if (!APP_STATE.consejerosHistorial || typeof APP_STATE.consejerosHistorial !== 'object') {
            APP_STATE.consejerosHistorial = {};
        }
    }

    function guardarEstadoConsejeros() {
        if (typeof MonarcaDB !== 'undefined' && typeof APP_STATE !== 'undefined') {
            MonarcaDB.save(APP_STATE);
        }
    }

    // ==========================================================================
    // 1. CONTEXTO EN TIEMPO REAL POR CADA APP
    // ==========================================================================

    function obtenerResumenCortoApp(id) {
        if (typeof APP_STATE === 'undefined' || !APP_STATE) return 'Sin datos';
        if (id === 'planes') {
            var nP = (APP_STATE.planes || []).length;
            return nP + (nP === 1 ? ' plan activo' : ' planes activos');
        }
        if (id === 'finanzas') {
            var fin = APP_STATE.finanzas || {};
            var nDeu = (fin.deudas || []).filter(function(d) { return d && !d.pagada; }).length;
            var nCob = (fin.ingresos || []).filter(function(i) { return i && !i.cobrado; }).length;
            return nCob + ' cobros · ' + nDeu + ' deudas';
        }
        if (id === 'labores') {
            var nAle = (APP_STATE.trabajosAleatorios || []).filter(function(t) { return t && !t.completado; }).length;
            return '6 módulos · ' + nAle + ' eventuales';
        }
        if (id === 'ejercicios') {
            return (APP_STATE.rutinas || []).length + ' rutinas';
        }
        if (id === 'progresion') {
            var qPend = (APP_STATE.questsDiarios || []).filter(function(q) { return q && q.estado !== 'completada'; }).length;
            return qPend + ' hábitos pend · ' + (APP_STATE.skills || []).length + ' skills';
        }
        if (id === 'conocimiento') {
            var pPend = (APP_STATE.conocimientoPreguntas || []).filter(function(p) { return p && !p.respondida; }).length;
            return pPend + ' preguntas · ' + (APP_STATE.librosEstudio || []).length + ' libros';
        }
        if (id === 'inventario') {
            var inv = APP_STATE.inventario || {};
            return (inv.productos || []).length + ' prod · ' + (inv.ventas || []).length + ' ventas';
        }
        if (id === 'estado') {
            var fat = APP_STATE.fatiga || {};
            return 'Físico ' + (Number(fat.fisico) || 0) + '% · Mente ' + (Number(fat.mente) || 0) + '%';
        }
        if (id === 'ideas') {
            var idPend = (APP_STATE.ideas || []).filter(function(i) { return i && !i.hecha; }).length;
            return idPend + ' ideas activas';
        }
        if (id === 'calendario') {
            var recP = (APP_STATE.calendario || []).filter(function(r) { return r && !r.completado; }).length;
            return recP + ' recordatorios';
        }
        return 'Conectado';
    }

    function construirContextoEnVivoConsejero(id) {
        var hoy = new Date().toISOString().split('T')[0];
        var s = 'Fecha de hoy: ' + hoy + '\nUsuario: ' + ((APP_STATE.perfil && APP_STATE.perfil.nombre) || 'Gabriel Enrique') + '\n';

        if (id === 'planes') {
            s += 'PLANES ACTIVOS:\n';
            (APP_STATE.planes || []).forEach(function(p) {
                if (!p) return;
                var pts = Array.isArray(p.puntosClave) && p.puntosClave.length ? (' | Puntos: ' + p.puntosClave.join('; ')) : '';
                s += '- ' + p.title + ' (' + (p.startDate || '?') + ' a ' + (p.endDate || '?') + ')' + pts + '\n';
            });
        } else if (id === 'finanzas') {
            if (typeof _construirContextoRealFinanzasIA === 'function') {
                return _construirContextoRealFinanzasIA();
            }
            var fin = APP_STATE.finanzas || {};
            s += 'Tarjetas: ' + (fin.tarjetas || []).length + ', Gastos pend: ' + (fin.gastos || []).filter(function(g) { return g && !g.pagado; }).length + '\n';
        } else if (id === 'labores') {
            var ale = (APP_STATE.trabajosAleatorios || []).filter(function(t) { return t && !t.completado; });
            s += 'LABORES: Boom Solutions, Barbería, Personal Trainer, Helados, Trading, Trabajos Aleatorios.\n';
            s += 'Trabajos aleatorios activos: ' + (ale.length ? ale.map(function(t) { return t.nombre + ' ($' + (t.pago || 0) + ')'; }).join(', ') : 'ninguno') + '\n';
            s += 'Recetas helados: ' + ((APP_STATE.helados && APP_STATE.helados.recetas) ? APP_STATE.helados.recetas.length : 0) + '\n';
        } else if (id === 'ejercicios') {
            s += 'RUTINAS DE ENTRENAMIENTO:\n';
            (APP_STATE.rutinas || []).forEach(function(r) {
                if (r) s += '- ' + r.nombre + ' (' + ((r.ejercicios && r.ejercicios.length) || 0) + ' ejercicios)\n';
            });
            var fatE = APP_STATE.fatiga || {};
            s += 'Desgaste físico: ' + (fatE.fisico || 0) + '%, Mente: ' + (fatE.mente || 0) + '%\n';
        } else if (id === 'progresion') {
            s += 'HÁBITOS & MISIONES:\n';
            (APP_STATE.questsDiarios || []).forEach(function(q) {
                if (q) s += '- [' + (q.estado || 'pendiente') + '] ' + q.titulo + '\n';
            });
            s += 'SKILLS:\n';
            (APP_STATE.skills || []).forEach(function(sk) {
                if (sk) s += '- ' + sk.nombre + ' (' + (Number(sk.horas) || 0).toFixed(1) + 'h)\n';
            });
        } else if (id === 'conocimiento') {
            var pregs = (APP_STATE.conocimientoPreguntas || []).filter(function(p) { return p && !p.respondida; }).slice(0, 10);
            s += 'PREGUNTAS PENDIENTES:\n' + (pregs.length ? pregs.map(function(p) { return '- [' + p.areaNombre + '] ' + p.pregunta; }).join('\n') : '- Ninguna') + '\n';
            s += 'LIBROS / CURSOS: ' + ((APP_STATE.librosEstudio || []).map(function(l) { return l.titulo; }).join(', ') || 'ninguno') + '\n';
            s += 'CONOCIMIENTOS REGISTRADOS: ' + (APP_STATE.conocimientos || []).length + '\n';
        } else if (id === 'inventario') {
            var inv = APP_STATE.inventario || {};
            var prods = inv.productos || [];
            var ventas = inv.ventas || [];
            s += 'Productos en almacén: ' + prods.length + ', Ventas registradas: ' + ventas.length + '\n';
        } else if (id === 'estado') {
            var f = APP_STATE.fatiga || {};
            var hid = APP_STATE.hidratacion || {};
            s += 'Desgaste físico: ' + (f.fisico || 0) + '%, Mental: ' + (f.mente || 0) + '%, Hidratación hoy: ' + (hid.mlHoy || 0) + 'ml\n';
        } else if (id === 'ideas') {
            var ideasP = (APP_STATE.ideas || []).filter(function(i) { return i && !i.hecha; }).slice(0, 12);
            s += 'IDEAS PENDIENTES:\n' + (ideasP.length ? ideasP.map(function(i) { return '- [' + (i.categoria || '') + '] ' + String(i.texto || '').slice(0, 90); }).join('\n') : '- Ninguna') + '\n';
        } else if (id === 'calendario') {
            var recs = (APP_STATE.calendario || []).filter(function(r) { return r && !r.completado; }).slice(0, 12);
            s += 'RECORDATORIOS PRÓXIMOS:\n' + (recs.length ? recs.map(function(r) { return '- ' + (r.fecha || '?') + ' ' + (r.hora || '') + ': ' + r.titulo; }).join('\n') : '- Ninguno') + '\n';
        }

        return s;
    }

    // ==========================================================================
    // 2. HUB DE CONSEJEROS DENTRO DE #vista-ia (ESTILO GEMINI)
    // ==========================================================================

    function cambiarSubTabVistaIA(tab) {
        CONS_UI.iaSubTab = (tab === 'consejeros') ? 'consejeros' : 'chat';
        var feed = document.getElementById('ia-messages-feed');
        var comp = document.querySelector('#vista-ia .ia-composer-wrap');
        var hub = document.getElementById('ia-consejeros-hub-panel');
        var bChat = document.getElementById('ia-subtab-btn-chat');
        var bCons = document.getElementById('ia-subtab-btn-consejeros');

        if (bChat) bChat.classList.toggle('is-active', CONS_UI.iaSubTab === 'chat');
        if (bCons) bCons.classList.toggle('is-active', CONS_UI.iaSubTab === 'consejeros');

        if (CONS_UI.iaSubTab === 'consejeros') {
            if (feed) feed.style.display = 'none';
            if (comp) comp.style.display = 'none';
            if (hub) {
                hub.style.display = 'block';
                renderizarHubConsejerosEnIA();
            }
        } else {
            if (feed) feed.style.display = '';
            if (comp) comp.style.display = '';
            if (hub) hub.style.display = 'none';
        }
    }

    function renderizarHubConsejerosEnIA() {
        var host = document.getElementById('ia-consejeros-hub-panel');
        if (!host) return;
        asegurarEstadoConsejeros();

        host.innerHTML = `
            <div class="cons-hub-hero">
                <div class="cons-gemini-star">✦</div>
                <h2>Red de Consejeros IA</h2>
                <p>Cada app tiene su propio consejero conectado a tus datos reales y sincronizado con Gemini.</p>
            </div>

            <div class="cons-hub-grid">
                ${CONSEJEROS_CATALOGO.map(function(c) {
                    var hist = APP_STATE.consejerosHistorial[c.id] || [];
                    var ultCount = hist.filter(function(m) { return m.role === 'user'; }).length;
                    var resumenApp = obtenerResumenCortoApp(c.id);
                    return `
                        <article class="cons-hub-card" style="--cons-accent: ${c.color};" onclick="abrirConsejeroAppIA('${c.id}')">
                            <div class="cons-hub-card-top">
                                <span class="cons-hub-ico">${c.icono}</span>
                                <span class="cons-hub-pill">${ultCount > 0 ? ('💬 ' + ultCount) : '✦ Activo'}</span>
                            </div>
                            <div class="cons-hub-name">${escC(c.nombre)}</div>
                            <div class="cons-hub-meta">${escC(resumenApp)}</div>
                            <div class="cons-hub-foot">
                                <span>${escC(c.app)}</span>
                                <span style="color:${c.color}; font-weight:800;">Abrir →</span>
                            </div>
                        </article>`;
                }).join('')}
            </div>
        `;
    }

    // Hoja inferior "+" estilo Gemini dentro de #vista-ia
    function toggleSheetMasIA(forzarEstado) {
        var sheet = document.getElementById('ia-gemini-plus-sheet');
        var back = document.getElementById('ia-gemini-plus-backdrop');
        if (!sheet || !back) return;
        var abrir = (typeof forzarEstado === 'boolean') ? forzarEstado : (sheet.style.display !== 'block');
        sheet.style.display = abrir ? 'block' : 'none';
        back.style.display = abrir ? 'block' : 'none';
    }

    function lanzarConsejeroDesdeSheetIA(consejeroId) {
        toggleSheetMasIA(false);
        abrirConsejeroAppIA(consejeroId);
    }

    // ==========================================================================
    // 3. MODAL UNIVERSAL DE CONSEJERO POR APP
    // ==========================================================================

    function abrirConsejeroAppIA(consejeroId) {
        // Si es Finanzas y ya existe el modal dedicado con contexto financiero completo, usarlo o el universal
        if (consejeroId === 'finanzas' && typeof abrirConsejeroFinancieroIA === 'function') {
            abrirConsejeroFinancieroIA();
            return;
        }
        // Si es Planes y estamos dentro de un plan activo, abrir su consejero en tiempo real
        if (consejeroId === 'planes' && document.getElementById('vista-planes') && document.getElementById('vista-planes').classList.contains('active') && typeof abrirAsistenteIAPlanes === 'function') {
            abrirAsistenteIAPlanes('edit');
            return;
        }

        asegurarEstadoConsejeros();
        var def = CONSEJEROS_CATALOGO.find(function(c) { return c.id === consejeroId; }) || CONSEJEROS_CATALOGO[0];
        CONS_UI.activeId = def.id;
        CONS_UI.loading = false;

        if (!Array.isArray(APP_STATE.consejerosHistorial[def.id]) || APP_STATE.consejerosHistorial[def.id].length === 0) {
            APP_STATE.consejerosHistorial[def.id] = [{
                role: 'assistant',
                text: 'Hola Gabriel, soy tu **' + def.nombre + '** (' + def.icono + ' ' + def.app + ').\n\nEstoy conectado en vivo a tus datos de **' + def.app + '** (' + obtenerResumenCortoApp(def.id) + '). Elige una consulta rápida arriba o dime qué necesitas optimizar hoy.'
            }];
        }

        var modal = document.getElementById('modal-consejero-universal-ia');
        if (!modal) return;
        document.getElementById('cons-uni-title').textContent = def.icono + ' ' + def.nombre;
        document.getElementById('cons-uni-sub').textContent = def.rol + ' · ' + obtenerResumenCortoApp(def.id);

        var chips = document.getElementById('cons-uni-quick-chips');
        if (chips) {
            chips.innerHTML = (def.prompts || []).map(function(pr) {
                return '<button type="button" class="cp-filter-chip" onclick="enviarConsultaRapidaConsejeroUniversal(\'' + escC(pr).replace(/'/g, '&#39;') + '\')">' + escC(pr) + '</button>';
            }).join('');
        }

        renderizarChatConsejeroUniversal();
        modal.style.display = 'flex';
    }

    function cerrarConsejeroUniversalIA() {
        var modal = document.getElementById('modal-consejero-universal-ia');
        if (modal) modal.style.display = 'none';
        if (CONS_UI.iaSubTab === 'consejeros') renderizarHubConsejerosEnIA();
    }

    function limpiarChatConsejeroUniversal() {
        if (!CONS_UI.activeId) return;
        asegurarEstadoConsejeros();
        APP_STATE.consejerosHistorial[CONS_UI.activeId] = [];
        guardarEstadoConsejeros();
        abrirConsejeroAppIA(CONS_UI.activeId);
    }

    function renderizarChatConsejeroUniversal() {
        var body = document.getElementById('cons-uni-chat-body');
        var st = document.getElementById('cons-uni-status');
        var btn = document.getElementById('cons-uni-btn-send');
        var msgs = (CONS_UI.activeId && APP_STATE.consejerosHistorial[CONS_UI.activeId]) || [];

        if (body) {
            var html = msgs.map(function(m) {
                var safe = escC(m.text || '')
                    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
                    .replace(/\n/g, '<br>');
                return '<div class="pl-ai-msg ' + (m.role === 'user' ? 'is-user' : 'is-ai') + '"><div class="pl-ai-bubble">' + safe + '</div></div>';
            }).join('');
            if (CONS_UI.loading) {
                html += '<div class="pl-ai-msg is-ai"><div class="pl-ai-bubble pl-ai-typing">✦ Analizando tus datos en vivo...</div></div>';
            }
            body.innerHTML = html;
            body.scrollTop = body.scrollHeight;
        }
        if (st) st.textContent = CONS_UI.loading ? 'Conectando con Gemini...' : '';
        if (btn) btn.disabled = CONS_UI.loading;
    }

    function enviarConsultaRapidaConsejeroUniversal(texto) {
        var inp = document.getElementById('cons-uni-input');
        if (inp) inp.value = texto;
        enviarMensajeConsejeroUniversal();
    }

    async function enviarMensajeConsejeroUniversal() {
        if (CONS_UI.loading || !CONS_UI.activeId) return;
        var inp = document.getElementById('cons-uni-input');
        var txt = inp ? inp.value.trim() : '';
        if (!txt) return;

        var key = (typeof obtenerApiKeyGeminiIA === 'function') ? obtenerApiKeyGeminiIA() : '';
        if (!key) {
            alert('Configura primero tu API Key gratuita de Google Gemini en la app de IA.');
            return;
        }

        asegurarEstadoConsejeros();
        var def = CONSEJEROS_CATALOGO.find(function(c) { return c.id === CONS_UI.activeId; }) || CONSEJEROS_CATALOGO[0];
        var msgs = APP_STATE.consejerosHistorial[def.id] || [];
        msgs.push({ role: 'user', text: txt });
        APP_STATE.consejerosHistorial[def.id] = msgs.slice(-30);
        if (inp) inp.value = '';
        CONS_UI.loading = true;
        guardarEstadoConsejeros();
        renderizarChatConsejeroUniversal();

        var sys = 'Eres el ' + def.nombre + ' de Sistema Monarca (Emily). Rol: ' + def.rol + '\n' +
            'Tienes acceso en tiempo real a los datos de la app "' + def.app + '" del usuario.\n' +
            'Responde en español, con recomendaciones concretas, accionables y precisas (máximo 180 palabras, usando viñetas limpias).';

        var ctx = construirContextoEnVivoConsejero(def.id) + '\nCONVERSACIÓN:\n' +
            msgs.slice(-10).map(function(m) { return (m.role === 'user' ? 'USUARIO: ' : 'CONSEJERO: ') + m.text; }).join('\n');

        var modCfg = (APP_STATE && APP_STATE.iaConfig && APP_STATE.iaConfig.modelo) ? APP_STATE.iaConfig.modelo : 'gemini-2.5-flash';
        var modelos = [modCfg, 'gemini-2.5-flash', 'gemini-3.8-flash'].filter(function(v, i, a) { return v && a.indexOf(v) === i; });

        var respuesta = '';
        var errUlt = null;
        for (var i = 0; i < modelos.length && !respuesta; i++) {
            try {
                var r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelos[i]) + ':generateContent?key=' + encodeURIComponent(key), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        systemInstruction: { parts: [{ text: sys }] },
                        contents: [{ role: 'user', parts: [{ text: ctx }] }],
                        generationConfig: { temperature: 0.35, maxOutputTokens: 1024 }
                    })
                });
                if (r.ok) {
                    var j = await r.json();
                    if (j && j.candidates && j.candidates[0] && j.candidates[0].content && Array.isArray(j.candidates[0].content.parts)) {
                        respuesta = j.candidates[0].content.parts.map(function(p) { return p.text || ''; }).join('\n').trim();
                    }
                } else {
                    errUlt = new Error('HTTP ' + r.status);
                }
            } catch (e) {
                errUlt = e;
            }
        }

        APP_STATE.consejerosHistorial[def.id].push({
            role: 'assistant',
            text: respuesta || ('⚠️ No se pudo conectar con Gemini (' + (errUlt && errUlt.message ? errUlt.message : 'red') + ').')
        });
        APP_STATE.consejerosHistorial[def.id] = APP_STATE.consejerosHistorial[def.id].slice(-30);
        CONS_UI.loading = false;
        guardarEstadoConsejeros();
        renderizarChatConsejeroUniversal();
    }

    // ==========================================================================
    // 4. INYECCIÓN AUTOMÁTICA DEL BOTÓN "✦ Consejero" EN CADA APP
    // ==========================================================================

    function inyectarBotonesConsejeroEnApps() {
        var mapa = [
            { sel: '#vista-labores .btn-back-system', id: 'labores', wrap: true },
            { sel: '#vista-ejercicios .cp-ctx-top-row, #vista-ejercicios .btn-back-system', id: 'ejercicios', wrap: false },
            { sel: '#vista-acciones-progresion .ad-compact-header', id: 'progresion', wrap: false },
            { sel: '#vista-conocimiento .ad-compact-header', id: 'conocimiento', wrap: false },
            { sel: '#vista-estado-personal .btn-back-system', id: 'estado', wrap: true },
            { sel: '#vista-inventario .btn-back-system', id: 'inventario', wrap: true },
            { sel: '#vista-ideas .btn-back-system', id: 'ideas', wrap: true },
            { sel: '#vista-calendario .btn-back-system', id: 'calendario', wrap: true }
        ];
        mapa.forEach(function(m) {
            var el = document.querySelector(m.sel);
            if (!el) return;
            var hostCheck = m.wrap ? el.parentNode : el;
            if (!hostCheck || hostCheck.querySelector('.cons-app-quick-btn')) return;

            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cons-app-quick-btn';
            btn.textContent = '✦ Consejero';
            btn.title = 'Abrir Consejero IA conectado a esta app';
            btn.onclick = function(ev) {
                ev.stopPropagation();
                abrirConsejeroAppIA(m.id);
            };

            if (m.wrap && el.parentNode) {
                var row = document.createElement('div');
                row.className = 'cp-ctx-top-row';
                el.parentNode.insertBefore(row, el);
                row.appendChild(el);
                row.appendChild(btn);
            } else {
                el.appendChild(btn);
            }
        });
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function() { setTimeout(inyectarBotonesConsejeroEnApps, 300); });
        } else {
            setTimeout(inyectarBotonesConsejeroEnApps, 350);
        }
    }

    // Exportar globales
    window.CONSEJEROS_CATALOGO = CONSEJEROS_CATALOGO;
    window.cambiarSubTabVistaIA = cambiarSubTabVistaIA;
    window.renderizarHubConsejerosEnIA = renderizarHubConsejerosEnIA;
    window.toggleSheetMasIA = toggleSheetMasIA;
    window.lanzarConsejeroDesdeSheetIA = lanzarConsejeroDesdeSheetIA;
    window.abrirConsejeroAppIA = abrirConsejeroAppIA;
    window.cerrarConsejeroUniversalIA = cerrarConsejeroUniversalIA;
    window.limpiarChatConsejeroUniversal = limpiarChatConsejeroUniversal;
    window.enviarConsultaRapidaConsejeroUniversal = enviarConsultaRapidaConsejeroUniversal;
    window.enviarMensajeConsejeroUniversal = enviarMensajeConsejeroUniversal;
})();
