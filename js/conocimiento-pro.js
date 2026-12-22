// ==========================================================================
// CONOCIMIENTO & ESTUDIO PRO (v12.21)
// ==========================================================================
// 1. Áreas Conectadas: une Labores, Skills, Hábitos y Rutinas de Ejercicio
//    con sus propias Preguntas, Conocimientos y Pomodoro por categoría.
// 2. Libro de Carrera / Cursos (aparte): estantería de carreras/cursos con
//    materias/capítulos redactables, banco de preguntas con respuesta oculta
//    (Active Recall) y Pomodoro por capítulo.
// 3. Captura Contextual desde cualquier sub-app (Labores, Rutinas, Hábitos):
//    crea una pregunta o conocimiento enlazado automáticamente a esa categoría.

(function() {
    'use strict';

    var CON_PRO_UI = {
        areaFiltroTipo: 'todas', // 'todas' | 'labor' | 'skill' | 'habito' | 'rutina'
        areaActivaKey: null,     // e.g. 'labor::Barbería'
        areaSubTab: 'preguntas', // 'preguntas' | 'conocimientos'
        // Libros de Carrera / Cursos
        libroActivoId: null,
        capituloActivoId: null,
        respuestasVisibles: {},  // { pregId: true }
        // Pomodoro compartido por categoría o capítulo
        pomo: {
            activo: false,
            pausado: false,
            contextoTipo: '',    // 'area' | 'capitulo'
            contextoKey: '',     // areaKey o 'libroId::capId'
            contextoNombre: '',
            skillId: null,
            minutosMeta: 25,
            segundosRestantes: 1500,
            ultimoTickMs: 0
        },
        pomoInterval: null
    };

    var LABORES_BASE = [
        { nombre: 'Boom Solutions', icono: '🚀' },
        { nombre: 'Barbería', icono: '💈' },
        { nombre: 'Personal Trainer', icono: '🏋️' },
        { nombre: 'Helados', icono: '🍨' },
        { nombre: 'Trading', icono: '📈' },
        { nombre: 'Influencer', icono: '🎬' },
        { nombre: 'Trabajos Aleatorios', icono: '⚡' }
    ];

    function escCP(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function asegurarEstadoConocimientoPro() {
        if (typeof APP_STATE === 'undefined' || !APP_STATE) return;
        if (!Array.isArray(APP_STATE.conocimientos)) APP_STATE.conocimientos = [];
        if (!Array.isArray(APP_STATE.conocimientoPreguntas)) APP_STATE.conocimientoPreguntas = [];
        if (!Array.isArray(APP_STATE.conocimientoAreasCustom)) APP_STATE.conocimientoAreasCustom = [];
        if (!Array.isArray(APP_STATE.conocimientoPomodoros)) APP_STATE.conocimientoPomodoros = [];
        if (!Array.isArray(APP_STATE.librosEstudio)) APP_STATE.librosEstudio = [];
    }

    function guardarEstadoCP() {
        if (typeof MonarcaDB !== 'undefined' && typeof APP_STATE !== 'undefined') {
            MonarcaDB.save(APP_STATE);
        }
    }

    function normalizarKeyArea(tipo, nombre) {
        var t = String(tipo || 'labor').toLowerCase().trim();
        var n = String(nombre || 'General').trim();
        return t + '::' + n.toLowerCase();
    }

    // ==========================================================================
    // 1. CATÁLOGO VIVO DE ÁREAS (LABORES, SKILLS, HÁBITOS, RUTINAS)
    // ==========================================================================

    function obtenerCatalogoAreasConectadas() {
        asegurarEstadoConocimientoPro();
        var mapa = {};
        var lista = [];

        function registrar(tipo, nombre, icono, extra) {
            var nom = String(nombre || '').trim();
            if (!nom) return;
            var key = normalizarKeyArea(tipo, nom);
            if (mapa[key]) return;
            var item = Object.assign({
                key: key,
                tipo: tipo,
                nombre: nom,
                icono: icono || '📌'
            }, extra || {});
            mapa[key] = item;
            lista.push(item);
        }

        // 1) Labores
        LABORES_BASE.forEach(function(lb) {
            registrar('labor', lb.nombre, lb.icono);
        });

        // 2) Skills reales del usuario
        (APP_STATE.skills || []).forEach(function(sk) {
            if (!sk || !sk.nombre) return;
            registrar('skill', sk.nombre, '⚡', { skillId: sk.id });
        });

        // 3) Hábitos & Misiones reales
        (APP_STATE.questsDiarios || []).forEach(function(q) {
            if (!q || !q.titulo) return;
            var ic = q.checklistTipo === 'limpieza' ? '🧹' : (q.checklistTipo === 'estudio' ? '📚' : '⚔️');
            registrar('habito', q.titulo, ic, { questId: q.id });
        });

        // 4) Rutinas de ejercicio reales
        (APP_STATE.rutinas || []).forEach(function(r) {
            if (!r || !r.nombre) return;
            registrar('rutina', r.nombre, '🏋️', { rutinaId: r.id || r.codigo });
        });

        // 5) Categorías personalizadas creadas automáticamente desde captura contextual
        (APP_STATE.conocimientoAreasCustom || []).forEach(function(ca) {
            if (!ca || !ca.nombre) return;
            registrar(ca.tipo || 'labor', ca.nombre, ca.icono || '📌');
        });

        // Contar preguntas, conocimientos y minutos Pomodoro por área
        lista.forEach(function(ar) {
            ar.preguntas = (APP_STATE.conocimientoPreguntas || []).filter(function(p) {
                return p && p.areaKey === ar.key;
            });
            ar.conocimientos = (APP_STATE.conocimientos || []).filter(function(c) {
                if (!c) return false;
                if (c.areaKey === ar.key) return true;
                if (ar.skillId && c.skillId && String(c.skillId) === String(ar.skillId)) return true;
                var nomLow = ar.nombre.toLowerCase();
                if (c.origen && String(c.origen).toLowerCase().indexOf(nomLow) !== -1) return true;
                if (c.area && String(c.area).toLowerCase().indexOf(nomLow) !== -1) return true;
                return false;
            });
            ar.minutosPomo = (APP_STATE.conocimientoPomodoros || []).reduce(function(acc, pm) {
                return acc + ((pm && pm.contextoKey === ar.key) ? (Number(pm.minutos) || 0) : 0);
            }, 0);
        });

        return lista;
    }

    function obtenerLabelTipoArea(tipo) {
        if (tipo === 'labor') return 'Labor';
        if (tipo === 'skill') return 'Skill';
        if (tipo === 'habito') return 'Hábito';
        if (tipo === 'rutina') return 'Rutina';
        return 'Área';
    }

    function obtenerSvgTipoArea(tipo) {
        if (tipo === 'labor') return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>';
        if (tipo === 'skill') return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
        if (tipo === 'habito') return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
        if (tipo === 'rutina') return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>';
        return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle></svg>';
    }

    // ==========================================================================
    // 2. POMODORO INTEGRADO (POR ÁREA O POR CAPÍTULO DE LIBRO)
    // ==========================================================================

    function formatearRelojPomo(seg) {
        var s = Math.max(0, Math.floor(Number(seg) || 0));
        var m = Math.floor(s / 60);
        var r = s % 60;
        return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    }

    function asegurarIntervaloPomoCP() {
        if (CON_PRO_UI.pomoInterval) return;
        CON_PRO_UI.pomoInterval = setInterval(function() {
            var p = CON_PRO_UI.pomo;
            if (!p.activo || p.pausado) return;
            var now = Date.now();
            var diff = Math.floor((now - p.ultimoTickMs) / 1000);
            if (diff < 1) return;
            p.ultimoTickMs = now;
            p.segundosRestantes = Math.max(0, p.segundosRestantes - diff);

            var relojEl = document.getElementById('cp-pomo-reloj-vivo');
            if (relojEl) relojEl.textContent = formatearRelojPomo(p.segundosRestantes);

            if (p.segundosRestantes <= 0) {
                finalizarPomodoroCP(true);
            }
        }, 1000);
    }

    function iniciarPomodoroCP(contextoTipo, contextoKey, contextoNombre, minutos, skillIdOpt) {
        var mins = Math.max(1, parseInt(minutos, 10) || 25);
        CON_PRO_UI.pomo = {
            activo: true,
            pausado: false,
            contextoTipo: contextoTipo,
            contextoKey: contextoKey,
            contextoNombre: contextoNombre,
            skillId: skillIdOpt || null,
            minutosMeta: mins,
            segundosRestantes: mins * 60,
            ultimoTickMs: Date.now()
        };
        asegurarIntervaloPomoCP();
        if (contextoTipo === 'libro') renderizarSubvistaLibrosConocimiento();
        else renderizarSubvistaAreasConocimiento();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('🍅 Pomodoro ' + mins + ' min iniciado: ' + contextoNombre, '🍅');
        }
    }

    function togglePausaPomodoroCP() {
        var p = CON_PRO_UI.pomo;
        if (!p.activo) return;
        p.pausado = !p.pausado;
        p.ultimoTickMs = Date.now();
        if (p.contextoTipo === 'libro') renderizarSubvistaLibrosConocimiento();
        else renderizarSubvistaAreasConocimiento();
    }

    function cancelarPomodoroCP() {
        CON_PRO_UI.pomo.activo = false;
        CON_PRO_UI.pomo.pausado = false;
        if (CON_PRO_UI.pomo.contextoTipo === 'libro') renderizarSubvistaLibrosConocimiento();
        else renderizarSubvistaAreasConocimiento();
    }

    function finalizarPomodoroCP(completadoAuto) {
        var p = CON_PRO_UI.pomo;
        if (!p.activo) return;
        asegurarEstadoConocimientoPro();

        var segTrabajados = Math.max(60, (p.minutosMeta * 60) - p.segundosRestantes);
        var minReales = Math.max(1, Math.round(segTrabajados / 60));

        APP_STATE.conocimientoPomodoros.unshift({
            id: 'POMO-' + Date.now(),
            contextoTipo: p.contextoTipo,
            contextoKey: p.contextoKey,
            contextoNombre: p.contextoNombre,
            minutos: minReales,
            fecha: new Date().toISOString().split('T')[0],
            timestamp: Date.now()
        });

        // Si es un capítulo de libro, sumar minutos al capítulo
        if (p.contextoTipo === 'libro' && p.contextoKey.indexOf('::') !== -1) {
            var parts = p.contextoKey.split('::');
            var lib = (APP_STATE.librosEstudio || []).find(function(l) { return l && l.id === parts[0]; });
            var cap = lib && Array.isArray(lib.capitulos) ? lib.capitulos.find(function(c) { return c && c.id === parts[1]; }) : null;
            if (cap) cap.minutosEstudiados = (Number(cap.minutosEstudiados) || 0) + minReales;
        }

        // Si es una Skill, sumar horas reales a la Skill
        if (p.skillId && typeof sumarHorasASkill === 'function') {
            try { sumarHorasASkill(p.skillId, minReales / 60); } catch (e) {}
        }

        var expGanada = Math.max(10, Math.min(45, Math.round(minReales * 1.2)));
        if (typeof sumarExp === 'function') sumarExp(expGanada);

        var tipoRender = p.contextoTipo;
        var nomRender = p.contextoNombre;
        p.activo = false;
        p.pausado = false;
        guardarEstadoCP();

        if (tipoRender === 'libro') renderizarSubvistaLibrosConocimiento();
        else renderizarSubvistaAreasConocimiento();

        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca((completadoAuto ? '🎉 ¡Pomodoro completado! ' : '✅ Sesión guardada: ') + minReales + ' min en ' + nomRender + ' (+' + expGanada + ' EXP)', '🍅');
        }
    }

    function renderizarWidgetPomodoroCP(contextoTipo, contextoKey, contextoNombre, minutosAcum, skillIdOpt) {
        var p = CON_PRO_UI.pomo;
        var esEste = p.activo && p.contextoKey === contextoKey;

        if (esEste) {
            return `
                <div class="cp-pomo-card is-running">
                    <div class="cp-pomo-top">
                        <span class="cp-pomo-badge">${p.pausado ? '⏸️ EN PAUSA' : '🍅 POMODORO EN VIVO'}</span>
                        <span id="cp-pomo-reloj-vivo" class="cp-pomo-clock">${formatearRelojPomo(p.segundosRestantes)}</span>
                    </div>
                    <div class="cp-pomo-actions">
                        <button type="button" class="cp-btn-ghost" onclick="togglePausaPomodoroCP()">${p.pausado ? '▶ Reanudar' : '⏸ Pausar'}</button>
                        <button type="button" class="cp-btn-success" onclick="finalizarPomodoroCP(false)">✓ Guardar y Sumar</button>
                        <button type="button" class="cp-btn-danger-ico" onclick="cancelarPomodoroCP()" title="Cancelar">✕</button>
                    </div>
                </div>`;
        }

        return `
            <div class="cp-pomo-card">
                <div class="cp-pomo-top">
                    <span class="cp-pomo-title">🍅 Estudiar con Pomodoro</span>
                    <span class="cp-pomo-acum">${Number(minutosAcum) || 0} min acumulados</span>
                </div>
                <div class="cp-pomo-presets">
                    <button type="button" class="cp-pomo-pill" onclick="iniciarPomodoroCP('${escCP(contextoTipo)}','${escCP(contextoKey)}','${escCP(contextoNombre)}',15,${skillIdOpt ? ("'" + escCP(skillIdOpt) + "'") : 'null'})">15m</button>
                    <button type="button" class="cp-pomo-pill is-main" onclick="iniciarPomodoroCP('${escCP(contextoTipo)}','${escCP(contextoKey)}','${escCP(contextoNombre)}',25,${skillIdOpt ? ("'" + escCP(skillIdOpt) + "'") : 'null'})">🍅 25m Clásico</button>
                    <button type="button" class="cp-pomo-pill" onclick="iniciarPomodoroCP('${escCP(contextoTipo)}','${escCP(contextoKey)}','${escCP(contextoNombre)}',50,${skillIdOpt ? ("'" + escCP(skillIdOpt) + "'") : 'null'})">50m Profundo</button>
                </div>
            </div>`;
    }

    // ==========================================================================
    // 3. SUBVISTA: ÁREAS CONECTADAS (PREGUNTAS + CONOCIMIENTOS + POMODORO)
    // ==========================================================================

    function filtrarTipoAreaConocimiento(tipo) {
        CON_PRO_UI.areaFiltroTipo = tipo || 'todas';
        CON_PRO_UI.areaActivaKey = null;
        renderizarSubvistaAreasConocimiento();
    }

    function abrirAreaConocimiento(areaKey) {
        CON_PRO_UI.areaActivaKey = areaKey;
        CON_PRO_UI.areaSubTab = 'preguntas';
        renderizarSubvistaAreasConocimiento();
    }

    function volverAListaAreasConocimiento() {
        CON_PRO_UI.areaActivaKey = null;
        renderizarSubvistaAreasConocimiento();
    }

    function cambiarSubTabAreaConocimiento(sub) {
        CON_PRO_UI.areaSubTab = (sub === 'conocimientos') ? 'conocimientos' : 'preguntas';
        renderizarSubvistaAreasConocimiento();
    }

    function responderPreguntaArea(pregId) {
        asegurarEstadoConocimientoPro();
        var pr = APP_STATE.conocimientoPreguntas.find(function(x) { return x && x.id === pregId; });
        if (!pr) return;
        var resp = prompt('Respuesta o solución para:\n"' + pr.pregunta + '"', pr.respuesta || '');
        if (resp === null) return;
        pr.respuesta = resp.trim();
        pr.respondida = pr.respuesta.length > 0;
        pr.updatedAt = Date.now();
        guardarEstadoCP();
        if (pr.respondida && typeof sumarExp === 'function') sumarExp(10);
        renderizarSubvistaAreasConocimiento();
    }

    function eliminarPreguntaArea(pregId) {
        if (!confirm('¿Eliminar esta pregunta?')) return;
        asegurarEstadoConocimientoPro();
        APP_STATE.conocimientoPreguntas = APP_STATE.conocimientoPreguntas.filter(function(x) { return x && x.id !== pregId; });
        guardarEstadoCP();
        renderizarSubvistaAreasConocimiento();
    }

    function renderizarSubvistaAreasConocimiento() {
        var host = document.getElementById('subvista-conocimiento-areas');
        if (!host) return;
        var areas = obtenerCatalogoAreasConectadas();

        // Vista Detalle de un Área específica
        if (CON_PRO_UI.areaActivaKey) {
            var ar = areas.find(function(a) { return a.key === CON_PRO_UI.areaActivaKey; });
            if (!ar) {
                CON_PRO_UI.areaActivaKey = null;
                renderizarSubvistaAreasConocimiento();
                return;
            }

            var pregs = ar.preguntas || [];
            var cons = ar.conocimientos || [];
            var sub = CON_PRO_UI.areaSubTab;

            var contenidoTab = '';
            if (sub === 'preguntas') {
                if (pregs.length === 0) {
                    contenidoTab = `
                        <div class="cp-empty-box">
                            <div style="font-size:26px; margin-bottom:6px;">❓</div>
                            <div>Aún no tienes preguntas en <strong>${escCP(ar.nombre)}</strong>.</div>
                            <button type="button" class="cp-btn-primary" style="margin-top:10px;" onclick="abrirModalConocimientoContextual('${escCP(ar.tipo)}','${escCP(ar.nombre)}','pregunta')">+ Agregar Primera Pregunta</button>
                        </div>`;
                } else {
                    contenidoTab = '<div class="cp-list">' + pregs.map(function(pr) {
                        var ok = !!pr.respondida;
                        return `
                            <div class="cp-item-card ${ok ? 'is-answered' : ''}">
                                <div class="cp-item-head">
                                    <span class="cp-status-pill ${ok ? 'is-ok' : 'is-pend'}">${ok ? '✅ Respondida' : '⏳ Pendiente'}</span>
                                    <div style="display:flex; gap:6px;">
                                        ${!ok ? `<button type="button" class="cp-btn-xs" style="border-color:rgba(56,189,248,0.45); color:#7dd3fc; background:rgba(56,189,248,0.12);" onclick="responderPreguntaConIA('${escCP(pr.id)}')" title="Generar respuesta clara con IA">✦ IA</button>` : ''}
                                        <button type="button" class="cp-btn-xs" onclick="responderPreguntaArea('${escCP(pr.id)}')">${ok ? '✏️ Editar' : '💬 Responder'}</button>
                                        <button type="button" class="cp-btn-xs is-danger" onclick="eliminarPreguntaArea('${escCP(pr.id)}')">🗑️</button>
                                    </div>
                                </div>
                                <div class="cp-item-q">❓ ${escCP(pr.pregunta)}</div>
                                ${pr.respuesta ? `<div class="cp-item-a">💡 ${escCP(pr.respuesta)}</div>` : ''}
                            </div>`;
                    }).join('') + '</div>';
                }
            } else {
                if (cons.length === 0) {
                    contenidoTab = `
                        <div class="cp-empty-box">
                            <div style="font-size:26px; margin-bottom:6px;">💡</div>
                            <div>Aún no has guardado conocimientos en <strong>${escCP(ar.nombre)}</strong>.</div>
                            <button type="button" class="cp-btn-primary" style="margin-top:10px;" onclick="abrirModalConocimientoContextual('${escCP(ar.tipo)}','${escCP(ar.nombre)}','conocimiento')">+ Registrar Conocimiento</button>
                        </div>`;
                } else {
                    contenidoTab = '<div class="cp-list">' + cons.map(function(c) {
                        return `
                            <div class="cp-item-card">
                                <div class="cp-item-head">
                                    <span class="cp-status-pill is-info">💡 ${escCP(c.dominio || 'Aprendido')}</span>
                                    <span style="font-size:10.5px; color:#64748b;">${escCP(c.fecha || '')}</span>
                                </div>
                                <div class="cp-item-q">${escCP(c.titulo)}</div>
                                ${c.puntosClave ? `<div class="cp-item-a">${escCP(c.puntosClave)}</div>` : ''}
                            </div>`;
                    }).join('') + '</div>';
                }
            }

            host.innerHTML = `
                <div class="cp-detail-header">
                    <button type="button" class="cp-back-btn" onclick="volverAListaAreasConocimiento()">◀ Áreas</button>
                    <div style="flex:1; min-width:0;">
                        <div class="cp-detail-title">${ar.icono} ${escCP(ar.nombre)}</div>
                        <div class="cp-detail-sub">${obtenerLabelTipoArea(ar.tipo)} · ${pregs.length} preguntas · ${cons.length} conocimientos</div>
                    </div>
                    <button type="button" class="cp-btn-primary-sm" onclick="abrirModalConocimientoContextual('${escCP(ar.tipo)}','${escCP(ar.nombre)}','${sub === 'preguntas' ? 'pregunta' : 'conocimiento'}')">+ Nuevo</button>
                </div>

                ${renderizarWidgetPomodoroCP('area', ar.key, ar.nombre, ar.minutosPomo, ar.skillId || null)}

                <div class="cp-subtabs">
                    <button type="button" class="cp-subtab ${sub === 'preguntas' ? 'is-active' : ''}" onclick="cambiarSubTabAreaConocimiento('preguntas')">❓ Preguntas (${pregs.length})</button>
                    <button type="button" class="cp-subtab ${sub === 'conocimientos' ? 'is-active' : ''}" onclick="cambiarSubTabAreaConocimiento('conocimientos')">💡 Conocimiento (${cons.length})</button>
                </div>

                ${contenidoTab}
            `;
            return;
        }

        // Vista Hub de Áreas conectadas
        var f = CON_PRO_UI.areaFiltroTipo;
        var filtradas = areas.filter(function(a) { return f === 'todas' || a.tipo === f; });

        host.innerHTML = `
            <div class="cp-banner-card">
                <div>
                    <h3 style="margin:0; font-size:15px; color:#ffffff; font-weight:800;">Conocimiento Conectado a tu Vida</h3>
                    <p style="margin:3px 0 0 0; font-size:12px; color:#71717a;">Cada Labor, Skill, Hábito y Rutina tiene sus propias <strong style="color:#e4e4e7;">Preguntas</strong>, <strong style="color:#e4e4e7;">Conocimientos</strong> y <strong style="color:#e4e4e7;">Pomodoro</strong>.</p>
                </div>
            </div>

            <div class="cp-filter-strip">
                <button type="button" class="cp-filter-chip ${f === 'todas' ? 'is-active' : ''}" onclick="filtrarTipoAreaConocimiento('todas')">Todas (${areas.length})</button>
                <button type="button" class="cp-filter-chip ${f === 'labor' ? 'is-active' : ''}" onclick="filtrarTipoAreaConocimiento('labor')">Labores</button>
                <button type="button" class="cp-filter-chip ${f === 'skill' ? 'is-active' : ''}" onclick="filtrarTipoAreaConocimiento('skill')">Skills</button>
                <button type="button" class="cp-filter-chip ${f === 'habito' ? 'is-active' : ''}" onclick="filtrarTipoAreaConocimiento('habito')">Hábitos</button>
                <button type="button" class="cp-filter-chip ${f === 'rutina' ? 'is-active' : ''}" onclick="filtrarTipoAreaConocimiento('rutina')">Rutinas</button>
            </div>

            <div class="cp-areas-grid">
                ${filtradas.map(function(ar) {
                    var pendP = ar.preguntas.filter(function(p) { return !p.respondida; }).length;
                    return `
                        <article class="cp-area-card" onclick="abrirAreaConocimiento('${escCP(ar.key)}')">
                            <div class="cp-area-card-top">
                                <span class="cp-area-ico">${obtenerSvgTipoArea(ar.tipo)}</span>
                                <span class="cp-area-type-pill">${obtenerLabelTipoArea(ar.tipo)}</span>
                            </div>
                            <div class="cp-area-name">${escCP(ar.nombre)}</div>
                            <div class="cp-area-stats">
                                <span>${ar.preguntas.length} preg.${pendP > 0 ? ' <strong style="color:#fbbf24;">(' + pendP + ' pend)</strong>' : ''}</span>
                                <span>· ${ar.conocimientos.length} notas</span>
                                ${ar.minutosPomo > 0 ? '<span>· ' + ar.minutosPomo + 'm</span>' : ''}
                            </div>
                        </article>`;
                }).join('')}
            </div>
        `;
    }

    // ==========================================================================
    // 4. SUBVISTA: LIBRO DE CARRERAS, MATERIAS Y CURSOS (APARTE)
    // ==========================================================================

    function crearNuevoLibroEstudio() {
        var tit = prompt('Nombre de la Carrera, Curso o Materia (ej: Ingeniería en Sistemas, Curso de Trading, Cuatro):');
        if (!tit || !tit.trim()) return;
        var tipo = prompt('Tipo: escribe "carrera", "curso" o "materia":', 'curso') || 'curso';
        var desc = prompt('Descripción breve o meta (opcional):', '') || '';
        asegurarEstadoConocimientoPro();
        var nuevo = {
            id: 'LIB-' + Date.now(),
            titulo: tit.trim(),
            tipo: tipo.trim().toLowerCase(),
            icono: tipo.toLowerCase().indexOf('carr') !== -1 ? '🎓' : (tipo.toLowerCase().indexOf('mat') !== -1 ? '📘' : '📖'),
            descripcion: desc.trim(),
            capitulos: [],
            createdAt: Date.now()
        };
        APP_STATE.librosEstudio.unshift(nuevo);
        guardarEstadoCP();
        CON_PRO_UI.libroActivoId = nuevo.id;
        CON_PRO_UI.capituloActivoId = null;
        renderizarSubvistaLibrosConocimiento();
    }

    function eliminarLibroEstudio(libroId) {
        if (!confirm('¿Eliminar este libro y todos sus capítulos?')) return;
        asegurarEstadoConocimientoPro();
        APP_STATE.librosEstudio = APP_STATE.librosEstudio.filter(function(l) { return l && l.id !== libroId; });
        CON_PRO_UI.libroActivoId = null;
        CON_PRO_UI.capituloActivoId = null;
        guardarEstadoCP();
        renderizarSubvistaLibrosConocimiento();
    }

    function abrirLibroEstudio(libroId) {
        CON_PRO_UI.libroActivoId = libroId;
        CON_PRO_UI.capituloActivoId = null;
        renderizarSubvistaLibrosConocimiento();
    }

    function crearCapituloLibroEstudio(libroId) {
        asegurarEstadoConocimientoPro();
        var lib = APP_STATE.librosEstudio.find(function(l) { return l && l.id === libroId; });
        if (!lib) return;
        var tit = prompt('Título de la Materia / Capítulo / Tema:');
        if (!tit || !tit.trim()) return;
        if (!Array.isArray(lib.capitulos)) lib.capitulos = [];
        var cap = {
            id: 'CAP-' + Date.now(),
            titulo: tit.trim(),
            contenido: '',
            preguntas: [],
            minutosEstudiados: 0,
            updatedAt: Date.now()
        };
        lib.capitulos.push(cap);
        guardarEstadoCP();
        CON_PRO_UI.capituloActivoId = cap.id;
        renderizarSubvistaLibrosConocimiento();
    }

    function abrirCapituloLibroEstudio(libroId, capId) {
        CON_PRO_UI.libroActivoId = libroId;
        CON_PRO_UI.capituloActivoId = capId;
        renderizarSubvistaLibrosConocimiento();
    }

    function guardarContenidoCapituloLibro(libroId, capId) {
        asegurarEstadoConocimientoPro();
        var lib = APP_STATE.librosEstudio.find(function(l) { return l && l.id === libroId; });
        var cap = lib && Array.isArray(lib.capitulos) ? lib.capitulos.find(function(c) { return c && c.id === capId; }) : null;
        if (!cap) return;
        var ta = document.getElementById('cp-cap-editor-textarea');
        if (ta) cap.contenido = ta.value;
        cap.updatedAt = Date.now();
        guardarEstadoCP();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('💾 Capítulo guardado en tu libro', '📖');
        }
    }

    function agregarPreguntaCapituloLibro(libroId, capId) {
        asegurarEstadoConocimientoPro();
        var lib = APP_STATE.librosEstudio.find(function(l) { return l && l.id === libroId; });
        var cap = lib && Array.isArray(lib.capitulos) ? lib.capitulos.find(function(c) { return c && c.id === capId; }) : null;
        if (!cap) return;
        var q = prompt('Escribe la pregunta de estudio o examen:');
        if (!q || !q.trim()) return;
        var r = prompt('Respuesta (déjalo vacío si aún la vas a investigar):', '') || '';
        if (!Array.isArray(cap.preguntas)) cap.preguntas = [];
        cap.preguntas.unshift({
            id: 'CPQ-' + Date.now(),
            pregunta: q.trim(),
            respuesta: r.trim(),
            dominada: false
        });
        cap.updatedAt = Date.now();
        guardarEstadoCP();
        renderizarSubvistaLibrosConocimiento();
    }

    function toggleVerRespuestaCap(pregId) {
        CON_PRO_UI.respuestasVisibles[pregId] = !CON_PRO_UI.respuestasVisibles[pregId];
        renderizarSubvistaLibrosConocimiento();
    }

    function editarRespuestaCap(libroId, capId, pregId) {
        asegurarEstadoConocimientoPro();
        var lib = APP_STATE.librosEstudio.find(function(l) { return l && l.id === libroId; });
        var cap = lib && Array.isArray(lib.capitulos) ? lib.capitulos.find(function(c) { return c && c.id === capId; }) : null;
        var pr = cap && Array.isArray(cap.preguntas) ? cap.preguntas.find(function(p) { return p && p.id === pregId; }) : null;
        if (!pr) return;
        var r = prompt('Respuesta para:\n"' + pr.pregunta + '"', pr.respuesta || '');
        if (r === null) return;
        pr.respuesta = r.trim();
        guardarEstadoCP();
        renderizarSubvistaLibrosConocimiento();
    }

    function toggleDominadaPreguntaCap(libroId, capId, pregId) {
        asegurarEstadoConocimientoPro();
        var lib = APP_STATE.librosEstudio.find(function(l) { return l && l.id === libroId; });
        var cap = lib && Array.isArray(lib.capitulos) ? lib.capitulos.find(function(c) { return c && c.id === capId; }) : null;
        var pr = cap && Array.isArray(cap.preguntas) ? cap.preguntas.find(function(p) { return p && p.id === pregId; }) : null;
        if (!pr) return;
        pr.dominada = !pr.dominada;
        guardarEstadoCP();
        if (pr.dominada && typeof sumarExp === 'function') sumarExp(10);
        renderizarSubvistaLibrosConocimiento();
    }

    function renderizarSubvistaLibrosConocimiento() {
        var host = document.getElementById('subvista-conocimiento-libros');
        if (!host) return;
        asegurarEstadoConocimientoPro();
        var libros = APP_STATE.librosEstudio || [];

        // Nivel 3: Editor de Capítulo (Cuaderno + Preguntas + Pomodoro)
        if (CON_PRO_UI.libroActivoId && CON_PRO_UI.capituloActivoId) {
            var lib3 = libros.find(function(l) { return l && l.id === CON_PRO_UI.libroActivoId; });
            var cap3 = lib3 && Array.isArray(lib3.capitulos) ? lib3.capitulos.find(function(c) { return c && c.id === CON_PRO_UI.capituloActivoId; }) : null;
            if (!lib3 || !cap3) {
                CON_PRO_UI.capituloActivoId = null;
                renderizarSubvistaLibrosConocimiento();
                return;
            }
            var pregsCap = Array.isArray(cap3.preguntas) ? cap3.preguntas : [];
            var pomoKey = lib3.id + '::' + cap3.id;

            host.innerHTML = `
                <div class="cp-detail-header">
                    <button type="button" class="cp-back-btn" onclick="abrirLibroEstudio('${escCP(lib3.id)}')">◀ ${escCP(lib3.titulo)}</button>
                    <div style="flex:1; min-width:0;">
                        <div class="cp-detail-title">📄 ${escCP(cap3.titulo)}</div>
                        <div class="cp-detail-sub">${pregsCap.length} preguntas · 🍅 ${Number(cap3.minutosEstudiados) || 0} min estudiados</div>
                    </div>
                </div>

                ${renderizarWidgetPomodoroCP('libro', pomoKey, lib3.titulo + ' · ' + cap3.titulo, cap3.minutosEstudiados || 0, null)}

                <div class="cp-book-editor-card">
                    <div class="cp-book-editor-head">
                        <span>📝 Redacción y Apuntes del Capítulo</span>
                        <button type="button" class="cp-btn-success" onclick="guardarContenidoCapituloLibro('${escCP(lib3.id)}','${escCP(cap3.id)}')">💾 Guardar</button>
                    </div>
                    <textarea id="cp-cap-editor-textarea" class="cp-book-textarea" rows="8" placeholder="Redacta aquí tus apuntes, resúmenes, fórmulas, definiciones o mejoras del tema...">${escCP(cap3.contenido || '')}</textarea>
                </div>

                <div class="cp-book-editor-card">
                    <div class="cp-book-editor-head">
                        <span>❓ Preguntas de Estudio (${pregsCap.length})</span>
                        <button type="button" class="cp-btn-primary-sm" onclick="agregarPreguntaCapituloLibro('${escCP(lib3.id)}','${escCP(cap3.id)}')">+ Pregunta</button>
                    </div>
                    ${pregsCap.length === 0
                        ? '<div class="cp-empty-box" style="padding:14px;">Agrega preguntas clave de este tema para practicar con respuesta oculta.</div>'
                        : '<div class="cp-list">' + pregsCap.map(function(pr) {
                            var vis = !!CON_PRO_UI.respuestasVisibles[pr.id];
                            return `
                                <div class="cp-item-card ${pr.dominada ? 'is-answered' : ''}">
                                    <div class="cp-item-q">❓ ${escCP(pr.pregunta)}</div>
                                    ${pr.respuesta
                                        ? (vis
                                            ? `<div class="cp-item-a">💡 ${escCP(pr.respuesta)}</div>`
                                            : `<div style="margin-top:6px;"><button type="button" class="cp-btn-xs" onclick="toggleVerRespuestaCap('${escCP(pr.id)}')">👁️ Ver respuesta</button></div>`)
                                        : '<div style="font-size:11px; color:#94a3b8; margin-top:4px;">Sin respuesta aún</div>'}
                                    <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
                                        ${vis ? `<button type="button" class="cp-btn-xs" onclick="toggleVerRespuestaCap('${escCP(pr.id)}')">🙈 Ocultar</button>` : ''}
                                        <button type="button" class="cp-btn-xs" onclick="editarRespuestaCap('${escCP(lib3.id)}','${escCP(cap3.id)}','${escCP(pr.id)}')">✏️ Respuesta</button>
                                        <button type="button" class="cp-btn-xs ${pr.dominada ? 'is-ok' : ''}" onclick="toggleDominadaPreguntaCap('${escCP(lib3.id)}','${escCP(cap3.id)}','${escCP(pr.id)}')">${pr.dominada ? '✅ Dominada' : '☆ Marcar dominada'}</button>
                                    </div>
                                </div>`;
                        }).join('') + '</div>'}
                </div>
            `;
            return;
        }

        // Nivel 2: Índice de Capítulos / Materias dentro de un Libro
        if (CON_PRO_UI.libroActivoId) {
            var lib2 = libros.find(function(l) { return l && l.id === CON_PRO_UI.libroActivoId; });
            if (!lib2) {
                CON_PRO_UI.libroActivoId = null;
                renderizarSubvistaLibrosConocimiento();
                return;
            }
            var caps = Array.isArray(lib2.capitulos) ? lib2.capitulos : [];
            host.innerHTML = `
                <div class="cp-detail-header">
                    <button type="button" class="cp-back-btn" onclick="abrirLibroEstudio(null)">◀ Libros</button>
                    <div style="flex:1; min-width:0;">
                        <div class="cp-detail-title">${lib2.icono || '📖'} ${escCP(lib2.titulo)}</div>
                        <div class="cp-detail-sub">${escCP(lib2.descripcion || ('Libro de ' + (lib2.tipo || 'estudio')))}</div>
                    </div>
                    <button type="button" class="cp-btn-primary-sm" onclick="crearCapituloLibroEstudio('${escCP(lib2.id)}')">+ Capítulo</button>
                </div>

                ${caps.length === 0
                    ? `<div class="cp-empty-box">
                        <div style="font-size:28px; margin-bottom:6px;">📑</div>
                        <div>Este libro aún no tiene capítulos ni materias.</div>
                        <button type="button" class="cp-btn-primary" style="margin-top:10px;" onclick="crearCapituloLibroEstudio('${escCP(lib2.id)}')">+ Crear Primer Capítulo</button>
                    </div>`
                    : '<div class="cp-list">' + caps.map(function(cap, idx) {
                        var nPregs = Array.isArray(cap.preguntas) ? cap.preguntas.length : 0;
                        var nDom = Array.isArray(cap.preguntas) ? cap.preguntas.filter(function(p) { return p && p.dominada; }).length : 0;
                        return `
                            <article class="cp-chapter-card" onclick="abrirCapituloLibroEstudio('${escCP(lib2.id)}','${escCP(cap.id)}')">
                                <div class="cp-chapter-num">Cap. ${idx + 1}</div>
                                <div style="flex:1; min-width:0;">
                                    <div class="cp-chapter-title">${escCP(cap.titulo)}</div>
                                    <div class="cp-chapter-meta">❓ ${nDom}/${nPregs} preguntas · 🍅 ${Number(cap.minutosEstudiados) || 0}m · ${cap.contenido ? (cap.contenido.length + ' car.') : 'Sin redactar'}</div>
                                </div>
                                <span style="color:#64748b; font-weight:800;">›</span>
                            </article>`;
                    }).join('') + '</div>'}

                <div style="margin-top:14px; text-align:right;">
                    <button type="button" class="cp-btn-xs is-danger" onclick="eliminarLibroEstudio('${escCP(lib2.id)}')">🗑️ Eliminar Libro</button>
                </div>
            `;
            return;
        }

        // Nivel 1: Estantería de Libros / Carreras / Cursos
        var svgLibro = '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>';
        host.innerHTML = `
            <div class="cp-banner-card">
                <div style="flex:1;">
                    <h3 style="margin:0; font-size:15px; color:#ffffff; font-weight:800;">Libros de Carreras, Materias & Cursos</h3>
                    <p style="margin:3px 0 0 0; font-size:12px; color:#71717a;">Espacio académico aparte para redactar tus materias, practicar preguntas y estudiar con Pomodoro.</p>
                </div>
                <button type="button" class="cp-btn-primary-sm" onclick="crearNuevoLibroEstudio()">+ Nuevo Libro</button>
            </div>

            ${libros.length === 0
                ? `<div class="cp-empty-box">
                    <div class="onyx-con-empty-ico" aria-hidden="true">${svgLibro}</div>
                    <div style="font-weight:700; color:#f4f4f5; margin-bottom:4px;">Tu estantería académica está vacía</div>
                    <div>Crea un libro para tu carrera, un curso online o una materia y empieza a redactar capítulos y preguntas.</div>
                    <button type="button" class="cp-btn-primary" style="margin-top:12px;" onclick="crearNuevoLibroEstudio()">+ Crear Mi Primer Libro</button>
                </div>`
                : '<div class="cp-areas-grid">' + libros.map(function(lib) {
                    var capsCount = Array.isArray(lib.capitulos) ? lib.capitulos.length : 0;
                    var totalMin = (lib.capitulos || []).reduce(function(a, c) { return a + (Number(c && c.minutosEstudiados) || 0); }, 0);
                    return `
                        <article class="cp-area-card is-book" onclick="abrirLibroEstudio('${escCP(lib.id)}')">
                            <div class="cp-area-card-top">
                                <span class="cp-area-ico">${svgLibro}</span>
                                <span class="cp-area-type-pill">${escCP((lib.tipo || 'curso').toUpperCase())}</span>
                            </div>
                            <div class="cp-area-name">${escCP(lib.titulo)}</div>
                            <div class="cp-area-stats">
                                <span>${capsCount} cap.</span>
                                <span>· ${totalMin}m</span>
                            </div>
                        </article>`;
                }).join('') + '</div>'}
        `;
    }

    // ==========================================================================
    // 5. CAPTURA CONTEXTUAL DESDE CUALQUIER APP / SUB-APP
    // ==========================================================================

    function abrirModalConocimientoContextual(origenTipo, origenNombre, modoInicial) {
        asegurarEstadoConocimientoPro();
        var tipo = String(origenTipo || 'labor').toLowerCase();
        var nom = String(origenNombre || 'General').trim();
        var modo = (modoInicial === 'conocimiento') ? 'conocimiento' : 'pregunta';

        // Si la categoría no existe todavía, registrarla automáticamente
        var key = normalizarKeyArea(tipo, nom);
        var existe = obtenerCatalogoAreasConectadas().some(function(a) { return a.key === key; });
        if (!existe) {
            APP_STATE.conocimientoAreasCustom.push({
                tipo: tipo,
                nombre: nom,
                icono: tipo === 'labor' ? '💼' : (tipo === 'rutina' ? '🏋️' : '📌')
            });
            guardarEstadoCP();
        }

        var modal = document.getElementById('modal-conocimiento-contextual');
        if (!modal) return;
        document.getElementById('cp-ctx-tipo-area').value = tipo;
        document.getElementById('cp-ctx-nombre-area').value = nom;
        document.getElementById('cp-ctx-badge-area').textContent = obtenerLabelTipoArea(tipo) + ' · ' + nom;
        document.getElementById('cp-ctx-titulo').value = '';
        document.getElementById('cp-ctx-detalle').value = '';
        seleccionarModoCapturaContextualCP(modo);
        modal.style.display = 'flex';
        setTimeout(function() {
            var inp = document.getElementById('cp-ctx-titulo');
            if (inp) inp.focus();
        }, 80);
    }

    function seleccionarModoCapturaContextualCP(modo) {
        var m = (modo === 'conocimiento') ? 'conocimiento' : 'pregunta';
        document.getElementById('cp-ctx-modo').value = m;
        var bP = document.getElementById('cp-ctx-btn-pregunta');
        var bC = document.getElementById('cp-ctx-btn-conocimiento');
        var lbl1 = document.getElementById('cp-ctx-lbl-titulo');
        var lbl2 = document.getElementById('cp-ctx-lbl-detalle');
        var inp1 = document.getElementById('cp-ctx-titulo');
        var inp2 = document.getElementById('cp-ctx-detalle');

        if (bP) bP.classList.toggle('is-active', m === 'pregunta');
        if (bC) bC.classList.toggle('is-active', m === 'conocimiento');
        if (lbl1) lbl1.textContent = (m === 'pregunta') ? '❓ Pregunta sobre este tema:' : '💡 Título del Conocimiento / Técnica:';
        if (lbl2) lbl2.textContent = (m === 'pregunta') ? '💬 Respuesta (opcional, puedes responderla luego):' : '📝 Qué aprendiste / Puntos clave:';
        if (inp1) inp1.placeholder = (m === 'pregunta') ? 'Ej: ¿Cómo optimizar el fade en cabello liso?' : 'Ej: Técnica para calcular margen real en P2P';
        if (inp2) inp2.placeholder = (m === 'pregunta') ? 'Déjalo vacío si aún lo vas a investigar...' : 'Anota los pasos clave o el aprendizaje...';
    }

    function cerrarModalConocimientoContextual() {
        var modal = document.getElementById('modal-conocimiento-contextual');
        if (modal) modal.style.display = 'none';
    }

    function guardarCapturaConocimientoContextual() {
        asegurarEstadoConocimientoPro();
        var tipo = document.getElementById('cp-ctx-tipo-area').value || 'labor';
        var nom = document.getElementById('cp-ctx-nombre-area').value || 'General';
        var modo = document.getElementById('cp-ctx-modo').value || 'pregunta';
        var titulo = (document.getElementById('cp-ctx-titulo').value || '').trim();
        var detalle = (document.getElementById('cp-ctx-detalle').value || '').trim();

        if (!titulo) {
            alert(modo === 'pregunta' ? 'Escribe tu pregunta.' : 'Escribe el título del conocimiento.');
            return;
        }

        var key = normalizarKeyArea(tipo, nom);
        var hoy = new Date().toISOString().split('T')[0];

        if (modo === 'pregunta') {
            APP_STATE.conocimientoPreguntas.unshift({
                id: 'PRG-' + Date.now(),
                areaKey: key,
                areaTipo: tipo,
                areaNombre: nom,
                pregunta: titulo,
                respuesta: detalle,
                respondida: detalle.length > 0,
                fecha: hoy,
                timestamp: Date.now()
            });
        } else {
            APP_STATE.conocimientos.unshift({
                id: 'CON-' + Date.now(),
                areaKey: key,
                area: nom,
                origen: obtenerLabelTipoArea(tipo) + ': ' + nom,
                titulo: titulo,
                puntosClave: detalle || titulo,
                dominio: 'En Práctica',
                repasadoSemana: false,
                semanasActivas: 1,
                fecha: hoy,
                timestamp: Date.now()
            });
        }

        if (typeof sumarExp === 'function') sumarExp(10);
        guardarEstadoCP();
        cerrarModalConocimientoContextual();

        // Refrescar si estamos dentro de Conocimiento
        renderizarSubvistaAreasConocimiento();
        if (typeof renderizarConocimientos === 'function') renderizarConocimientos();

        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca((modo === 'pregunta' ? '❓ Pregunta guardada en ' : '💡 Conocimiento guardado en ') + nom + ' (+10 EXP)', '📚');
        }
    }

    // Inyectar botón compacto "📚 Saber" en TODAS las apps de Sistema Monarca (v12.34)
    function inyectarBotonesContextualesSaber() {
        var destinos = [
            { view: 'vista-planes', targetSel: '#vista-planes .pl-top-actions', tipo: 'plan', nombre: 'Foco' },
            { view: 'vista-finanzas', targetSel: '#vista-finanzas .ad-compact-header', tipo: 'finanzas', nombre: 'Finanzas' },
            { view: 'vista-acciones-progresion', targetSel: '#vista-acciones-progresion .ad-compact-header', tipo: 'habito', nombre: 'Hábitos y Disciplina' },
            { view: 'vista-estado-personal', targetSel: '#vista-estado-personal .ad-compact-header', tipo: 'salud', nombre: 'Estado Personal' },
            { view: 'vista-perfil', targetSel: '#vista-perfil .ad-compact-header', tipo: 'perfil', nombre: 'Perfil y Sistema' },
            { view: 'vista-autopc', tipo: 'sistema', nombre: 'Auto-PC y Antigravity' },
            { view: 'vista-papeles', tipo: 'perfil', nombre: 'Papeles y Documentos' },
            { view: 'vista-puente-archivos', tipo: 'perfil', nombre: 'Puente PC y Teléfono' },
            { view: 'vista-ejercicios', tipo: 'rutina', nombre: 'Entrenamiento y Rutinas' },
            { view: 'vista-labores', tipo: 'labor', nombre: 'Labores' },
            { view: 'vista-subapp-boom', tipo: 'labor', nombre: 'Boom Solutions' },
            { view: 'vista-subapp-barberia', tipo: 'labor', nombre: 'Barbería' },
            { view: 'vista-subapp-trainer', tipo: 'labor', nombre: 'Personal Trainer' },
            { view: 'vista-subapp-reposteria', targetSel: '#vista-subapp-reposteria .ad-compact-header', tipo: 'labor', nombre: 'Helados' },
            { view: 'vista-subapp-trading', targetSel: '#vista-subapp-trading .ad-compact-header', tipo: 'labor', nombre: 'Trading' },
            { view: 'vista-subapp-influencer', targetSel: '#vista-subapp-influencer .ad-compact-header', tipo: 'labor', nombre: 'Influencer' },
            { view: 'vista-subapp-aleatorios', tipo: 'labor', nombre: 'Trabajos Aleatorios' },
            { view: 'vista-inventario', tipo: 'inventario', nombre: 'Almacén y Ventas' },
            { view: 'vista-ideas', tipo: 'ideas', nombre: 'Banco de Ideas' },
            { view: 'vista-calendario', tipo: 'agenda', nombre: 'Calendario y Agenda' },
            { view: 'vista-personas', tipo: 'personas', nombre: 'Personas' },
            { view: 'vista-reproductor', tipo: 'musica', nombre: 'Reproductor y Música' },
            { view: 'vista-curriculum', tipo: 'carrera', nombre: 'Currículum' }
        ];

        destinos.forEach(function(d) {
            var viewEl = document.getElementById(d.view);
            if (!viewEl) return;
            if (viewEl.querySelector('.cp-ctx-quick-btn')) return;

            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cp-ctx-quick-btn';
            btn.innerHTML = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg><span>Saber</span>';
            btn.title = 'Guardar pregunta o conocimiento enlazado a ' + d.nombre;
            btn.onclick = function(ev) {
                ev.stopPropagation();
                abrirModalConocimientoContextual(d.tipo, d.nombre, 'pregunta');
            };

            // Si tiene targetSel explícito (.ad-compact-header o .pl-top-actions), insertarlo antes del Asistente si ya existe
            if (d.targetSel) {
                var target = document.querySelector(d.targetSel);
                if (target) {
                    var asistBtn = target.querySelector('.cons-app-quick-btn');
                    if (asistBtn) {
                        asistBtn.classList.remove('is-right-aligned');
                        btn.classList.add('is-right-aligned');
                        target.insertBefore(btn, asistBtn);
                    } else {
                        if (target.classList.contains('ad-compact-header')) btn.classList.add('is-right-aligned');
                        target.appendChild(btn);
                    }
                    return;
                }
            }

            // Si ya existe .cp-ctx-top-row o .ad-compact-header directa
            var existingRow = viewEl.querySelector(':scope > .cp-ctx-top-row, :scope > .ad-compact-header');
            if (existingRow) {
                var asistInRow = existingRow.querySelector('.cons-app-quick-btn');
                if (asistInRow) {
                    asistInRow.classList.remove('is-right-aligned');
                    btn.classList.add('is-right-aligned');
                    existingRow.insertBefore(btn, asistInRow);
                } else {
                    btn.classList.add('is-right-aligned');
                    existingRow.appendChild(btn);
                }
                return;
            }

            // Si tiene .btn-back-system, envolver en .cp-ctx-top-row
            var backBtn = viewEl.querySelector(':scope > .btn-back-system, .btn-back-system');
            if (backBtn && backBtn.parentNode) {
                var row = document.createElement('div');
                row.className = 'cp-ctx-top-row';
                backBtn.parentNode.insertBefore(row, backBtn);
                row.appendChild(backBtn);
                btn.classList.add('is-right-aligned');
                row.appendChild(btn);
            }
        });
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', inyectarBotonesContextualesSaber);
        } else {
            setTimeout(inyectarBotonesContextualesSaber, 200);
        }
    }

    async function responderPreguntaConIA(id) {
        asegurarEstadoConocimientoPro();
        var pr = (APP_STATE.conocimientoPreguntas || []).find(function(x) { return x && x.id === id; });
        if (!pr) return;
        var key = (typeof obtenerApiKeyGeminiIA === 'function') ? obtenerApiKeyGeminiIA() : '';
        if (!key) {
            alert('Configura primero tu API Key gratuita en tu Asistente 360°.');
            return;
        }
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('✦ Generando respuesta clara con tu Asistente de Estudio...', '📚');
        }
        try {
            var modCfg = (APP_STATE && APP_STATE.iaConfig && APP_STATE.iaConfig.modelo) ? APP_STATE.iaConfig.modelo : 'gemini-2.5-flash';
            var r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modCfg) + ':generateContent?key=' + encodeURIComponent(key), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: 'Eres un tutor claro y conciso. Responde la pregunta de estudio en español en máximo 110 palabras, directo al grano y fácil de memorizar.' }] },
                    contents: [{ role: 'user', parts: [{ text: 'Área: ' + (pr.areaNombre || 'General') + '\nPregunta: ' + pr.pregunta }] }],
                    generationConfig: { temperature: 0.3, maxOutputTokens: 400 }
                })
            });
            if (!r.ok) throw new Error('HTTP ' + r.status);
            var j = await r.json();
            var ans = (j && j.candidates && j.candidates[0] && j.candidates[0].content && Array.isArray(j.candidates[0].content.parts))
                ? j.candidates[0].content.parts.map(function(p) { return p.text || ''; }).join('\n').trim()
                : '';
            if (!ans) throw new Error('Respuesta vacía');
            pr.respuesta = ans;
            pr.respondida = true;
            pr.respondidaEn = Date.now();
            guardarEstadoCP();
            renderizarSubvistaAreasConocimiento();
            if (typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca('✅ Pregunta respondida con IA y guardada', '📚');
            }
        } catch (err) {
            alert('No se pudo responder con IA: ' + (err && err.message ? err.message : 'red'));
        }
    }

    // ==========================================================================
    // SUBVISTA: LECCIONES APRENDIDAS & REGLAS DE VIDA (v12.49)
    // ==========================================================================
    var LEC_UI = {
        formOpen: false,
        editId: null,
        filtroCat: 'todas',
        filtroEstado: 'todas', // 'todas' | 'pendientes' | 'clave' | 'aplicadas'
        busqueda: '',
        destacadaId: null
    };

    var LEC_CATS = [
        { id: 'vida', label: 'Vida' },
        { id: 'finanzas', label: 'Finanzas' },
        { id: 'negocios', label: 'Trabajo / Negocios' },
        { id: 'disciplina', label: 'Disciplina' },
        { id: 'relaciones', label: 'Relaciones' },
        { id: 'entrenamiento', label: 'Entrenamiento' },
        { id: 'estudio', label: 'Estudio' }
    ];

    function asegurarLecciones() {
        if (typeof APP_STATE === 'undefined' || !APP_STATE) return [];
        if (!Array.isArray(APP_STATE.leccionesAprendidas)) APP_STATE.leccionesAprendidas = [];
        return APP_STATE.leccionesAprendidas;
    }

    function _labelCatLeccion(catId) {
        var f = LEC_CATS.find(function(c) { return c.id === catId; });
        return f ? f.label : '🧭 Vida';
    }

    function renderizarSubvistaLeccionesConocimiento() {
        var host = document.getElementById('subvista-conocimiento-lecciones');
        if (!host) return;
        var lista = asegurarLecciones();
        var editObj = LEC_UI.editId ? lista.find(function(x) { return x && x.id === LEC_UI.editId; }) : null;

        var totalClave = lista.filter(function(x) { return x && x.importancia === 'clave'; }).length;
        var totalAplicadas = lista.filter(function(x) { return x && x.aplicada; }).length;
        var totalPendientes = lista.length - totalAplicadas;

        // Tarjeta de Recordatorio Activo (prioriza pendientes / clave para mantenerlas frescas)
        var spotlightHtml = '';
        if (lista.length > 0 && !LEC_UI.formOpen) {
            var poolDest = lista.filter(function(x) { return x && !x.aplicada; });
            if (poolDest.length === 0) poolDest = lista.filter(Boolean);
            var dest = LEC_UI.destacadaId
                ? lista.find(function(x) { return x && x.id === LEC_UI.destacadaId; })
                : null;
            if (!dest && poolDest.length > 0) {
                var clavePend = poolDest.filter(function(x) { return x.importancia === 'clave'; });
                var basePool = clavePend.length > 0 ? clavePend : poolDest;
                var seedDia = Math.floor(Date.now() / 86400000);
                dest = basePool[seedDia % basePool.length];
                LEC_UI.destacadaId = dest.id;
            }
            if (dest) {
                spotlightHtml = `
                    <div class="lec-spotlight-card">
                        <div class="lec-spotlight-head">
                            <span class="lec-spotlight-tag">✨ RECORDATORIO ACTIVO · ${_labelCatLeccion(dest.categoria)}</span>
                            <div class="lec-spotlight-btns">
                                ${lista.length > 1 ? '<button type="button" class="cp-btn-xs" onclick="rotarLeccionDestacada()">🎲 Otra</button>' : ''}
                                <button type="button" class="cp-btn-xs" onclick="toggleAplicadaLeccion(\'' + escCP(dest.id) + '\')">${dest.aplicada ? '↩ Pendiente' : '✅ Aplicada'}</button>
                            </div>
                        </div>
                        <div class="lec-spotlight-title">${escCP(dest.titulo || 'Lección')}</div>
                        <div class="lec-spotlight-body">${escCP(dest.leccion || '').replace(/\n/g, '<br>')}</div>
                    </div>
                `;
            }
        }

        var filtradas = lista.filter(function(x) {
            if (!x) return false;
            if (LEC_UI.filtroCat !== 'todas' && x.categoria !== LEC_UI.filtroCat) return false;
            if (LEC_UI.filtroEstado === 'pendientes' && x.aplicada) return false;
            if (LEC_UI.filtroEstado === 'aplicadas' && !x.aplicada) return false;
            if (LEC_UI.filtroEstado === 'clave' && x.importancia !== 'clave') return false;
            if (LEC_UI.busqueda) {
                var hay = (String(x.titulo || '') + ' ' + String(x.leccion || '') + ' ' + String(x.situacion || '')).toLowerCase();
                if (hay.indexOf(LEC_UI.busqueda) === -1) return false;
            }
            return true;
        }).sort(function(a, b) {
            var pa = a.importancia === 'clave' ? 2 : (a.importancia === 'importante' ? 1 : 0);
            var pb = b.importancia === 'clave' ? 2 : (b.importancia === 'importante' ? 1 : 0);
            if (pb !== pa) return pb - pa;
            return (Number(b.fecha) || 0) - (Number(a.fecha) || 0);
        });

        var formHtml = LEC_UI.formOpen ? `
            <div class="lec-form-card">
                <div class="lec-form-title">${editObj ? '✏️ Editar Lección' : '🧭 Nueva Lección Aprendida'}</div>
                <input type="text" id="lec-in-titulo" class="modal-input" placeholder="Título breve (ej: Nunca gastar antes de cobrar)" value="${escCP(editObj ? editObj.titulo : '')}">
                <div class="lec-form-row">
                    <select id="lec-in-cat" class="modal-input">
                        ${LEC_CATS.map(function(c) {
                            var sel = (editObj ? editObj.categoria : 'vida') === c.id ? 'selected' : '';
                            return '<option value="' + c.id + '" ' + sel + '>' + c.label + '</option>';
                        }).join('')}
                    </select>
                    <select id="lec-in-imp" class="modal-input">
                        <option value="clave" ${(editObj && editObj.importancia === 'clave') ? 'selected' : ''}>🔥 Clave (Regla de oro)</option>
                        <option value="importante" ${(!editObj || editObj.importancia === 'importante') ? 'selected' : ''}>⭐ Importante</option>
                        <option value="recordar" ${(editObj && editObj.importancia === 'recordar') ? 'selected' : ''}>💡 Recordar</option>
                    </select>
                </div>
                <textarea id="lec-in-leccion" class="modal-input" rows="3" placeholder="¿Qué aprendiste o qué regla aplicarás de ahora en adelante?">${escCP(editObj ? editObj.leccion : '')}</textarea>
                <textarea id="lec-in-situacion" class="modal-input" rows="2" placeholder="¿Qué pasó / contexto? (opcional)">${escCP(editObj ? editObj.situacion : '')}</textarea>
                <div class="lec-form-actions">
                    <button type="button" class="cp-btn-xs" onclick="cancelarFormLeccion()">Cancelar</button>
                    <button type="button" class="cp-btn-primary" onclick="guardarLeccionConocimiento()">${editObj ? '💾 Guardar cambios' : '🧭 Guardar Lección'}</button>
                </div>
            </div>
        ` : '';

        var cardsHtml = filtradas.length === 0
            ? `<div class="cp-empty-box">
                <div class="onyx-con-empty-ico" aria-hidden="true"><svg class="onyx-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg></div>
                <div><strong>${lista.length === 0 ? 'Tu bitácora de Lecciones está lista' : 'Sin lecciones en este filtro'}</strong></div>
                <div style="margin-top:4px; color:#71717a; font-size:12px;">Guarda aquí aprendizajes clave, errores que no quieres repetir y reglas personales para consultarlas siempre.</div>
                ${lista.length === 0 ? '<button type="button" class="cp-btn-primary" style="margin-top:12px;" onclick="abrirFormNuevaLeccion()">+ Registrar Primera Lección</button>' : ''}
               </div>`
            : '<div class="lec-list">' + filtradas.map(function(l) {
                var impBadge = l.importancia === 'clave'
                    ? '<span class="lec-imp-pill is-clave">🔥 Clave</span>'
                    : (l.importancia === 'importante'
                        ? '<span class="lec-imp-pill is-imp">⭐ Importante</span>'
                        : '<span class="lec-imp-pill">💡 Recordar</span>');
                var fechaStr = l.fecha ? new Date(l.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
                return `
                    <article class="lec-card ${l.aplicada ? 'is-applied' : ''} ${l.importancia === 'clave' ? 'is-clave-card' : ''}">
                        <div class="lec-card-head">
                            <div class="lec-card-badges">
                                <span class="lec-cat-pill">${_labelCatLeccion(l.categoria)}</span>
                                ${impBadge}
                                ${l.aplicada ? '<span class="lec-ok-pill">✅ Aplicada</span>' : ''}
                            </div>
                            <span class="lec-date">${escCP(fechaStr)}</span>
                        </div>
                        <h4 class="lec-card-title">${escCP(l.titulo || 'Lección')}</h4>
                        <div class="lec-card-rule">${escCP(l.leccion || '').replace(/\n/g, '<br>')}</div>
                        ${l.situacion ? `<details class="lec-sit-details"><summary>Ver contexto / qué pasó</summary><p>${escCP(l.situacion).replace(/\n/g, '<br>')}</p></details>` : ''}
                        <div class="lec-card-actions">
                            <button type="button" class="cp-btn-xs" onclick="toggleAplicadaLeccion('${escCP(l.id)}')">${l.aplicada ? '↩ Pendiente' : '✅ Aplicada'}</button>
                            <button type="button" class="cp-btn-xs" onclick="copiarLeccionPorId('${escCP(l.id)}')">📋 Copiar</button>
                            <button type="button" class="cp-btn-xs" onclick="editarLeccionPorId('${escCP(l.id)}')">✏️</button>
                            <button type="button" class="cp-btn-xs is-danger" onclick="eliminarLeccionPorId('${escCP(l.id)}')">🗑️</button>
                        </div>
                    </article>`;
            }).join('') + '</div>';

        var prevSearchEl = document.getElementById('lec-search-input');
        var hadSearchFocus = prevSearchEl && document.activeElement === prevSearchEl;
        var prevCaret = hadSearchFocus && typeof prevSearchEl.selectionStart === 'number'
            ? prevSearchEl.selectionStart
            : null;

        host.innerHTML = `
            <div class="lec-hero-bar">
                <div>
                    <h3 style="margin:0; font-size:15.5px; color:#ffffff; font-weight:800;">Lecciones Aprendidas</h3>
                    <div style="font-size:11.5px; color:#71717a; margin-top:2px;">${lista.length} registradas · ${totalClave} clave · ${totalAplicadas} aplicadas</div>
                </div>
                <button type="button" class="cp-btn-primary" onclick="abrirFormNuevaLeccion()">+ Nueva</button>
            </div>

            ${spotlightHtml}

            ${formHtml}

            <div class="lec-state-row">
                <button type="button" class="lec-filter-pill ${LEC_UI.filtroEstado === 'todas' ? 'is-active' : ''}" onclick="filtrarLeccionesEstado('todas')">Todas (${lista.length})</button>
                <button type="button" class="lec-filter-pill ${LEC_UI.filtroEstado === 'pendientes' ? 'is-active' : ''}" onclick="filtrarLeccionesEstado('pendientes')">Pendientes (${totalPendientes})</button>
                <button type="button" class="lec-filter-pill ${LEC_UI.filtroEstado === 'clave' ? 'is-active' : ''}" onclick="filtrarLeccionesEstado('clave')">Clave (${totalClave})</button>
                <button type="button" class="lec-filter-pill ${LEC_UI.filtroEstado === 'aplicadas' ? 'is-active' : ''}" onclick="filtrarLeccionesEstado('aplicadas')">Aplicadas (${totalAplicadas})</button>
            </div>

            <div class="lec-filters-row">
                <button type="button" class="lec-filter-pill ${LEC_UI.filtroCat === 'todas' ? 'is-active' : ''}" onclick="filtrarLeccionesCat('todas')">Todas las áreas</button>
                ${LEC_CATS.map(function(c) {
                    return '<button type="button" class="lec-filter-pill ' + (LEC_UI.filtroCat === c.id ? 'is-active' : '') + '" onclick="filtrarLeccionesCat(\'' + c.id + '\')">' + c.label + '</button>';
                }).join('')}
            </div>

            <div class="lec-search-wrap lec-search-box">
                <input type="text" id="lec-search-input" class="modal-input" placeholder="Buscar lección o palabra clave..." value="${escCP(LEC_UI.busqueda)}" oninput="buscarLeccionesTexto(this.value)">
                ${LEC_UI.busqueda ? '<button type="button" class="lec-search-clear" title="Limpiar búsqueda" onclick="limpiarBusquedaLecciones()">✕</button>' : ''}
            </div>

            ${cardsHtml}
        `;

        if (hadSearchFocus) {
            var nextSearchEl = document.getElementById('lec-search-input');
            if (nextSearchEl) {
                nextSearchEl.focus();
                var pos = prevCaret !== null ? Math.min(prevCaret, nextSearchEl.value.length) : nextSearchEl.value.length;
                try { nextSearchEl.setSelectionRange(pos, pos); } catch (e) {}
            }
        }
    }

    function abrirFormNuevaLeccion() {
        LEC_UI.editId = null;
        LEC_UI.formOpen = true;
        renderizarSubvistaLeccionesConocimiento();
    }

    function cancelarFormLeccion() {
        LEC_UI.editId = null;
        LEC_UI.formOpen = false;
        renderizarSubvistaLeccionesConocimiento();
    }

    function guardarLeccionConocimiento() {
        var titEl = document.getElementById('lec-in-titulo');
        var catEl = document.getElementById('lec-in-cat');
        var impEl = document.getElementById('lec-in-imp');
        var lecEl = document.getElementById('lec-in-leccion');
        var sitEl = document.getElementById('lec-in-situacion');

        var titulo = titEl ? titEl.value.trim() : '';
        var leccion = lecEl ? lecEl.value.trim() : '';
        var situacion = sitEl ? sitEl.value.trim() : '';
        var categoria = catEl ? catEl.value : 'vida';
        var importancia = impEl ? impEl.value : 'importante';

        if (!leccion && !titulo) {
            alert('Escribe al menos el título o lo que aprendiste.');
            return;
        }
        var lista = asegurarLecciones();
        if (LEC_UI.editId) {
            var ex = lista.find(function(x) { return x && x.id === LEC_UI.editId; });
            if (ex) {
                ex.titulo = titulo || leccion.slice(0, 60);
                ex.leccion = leccion || titulo;
                ex.situacion = situacion;
                ex.categoria = categoria;
                ex.importancia = importancia;
                ex.actualizadaEn = Date.now();
            }
        } else {
            lista.unshift({
                id: 'lec_' + Date.now() + '_' + Math.floor(Math.random() * 9999),
                titulo: titulo || leccion.slice(0, 60),
                leccion: leccion || titulo,
                situacion: situacion,
                categoria: categoria,
                importancia: importancia,
                aplicada: false,
                fecha: Date.now()
            });
        }
        LEC_UI.formOpen = false;
        LEC_UI.editId = null;
        guardarEstadoCP();
        renderizarSubvistaLeccionesConocimiento();
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('🧭 Lección guardada', '🧭');
    }

    function editarLeccionPorId(id) {
        LEC_UI.editId = id;
        LEC_UI.formOpen = true;
        renderizarSubvistaLeccionesConocimiento();
    }

    function toggleAplicadaLeccion(id) {
        var lista = asegurarLecciones();
        var ex = lista.find(function(x) { return x && x.id === id; });
        if (!ex) return;
        ex.aplicada = !ex.aplicada;
        guardarEstadoCP();
        renderizarSubvistaLeccionesConocimiento();
    }

    function copiarLeccionPorId(id) {
        var lista = asegurarLecciones();
        var ex = lista.find(function(x) { return x && x.id === id; });
        if (!ex) return;
        var txt = '🧭 ' + (ex.titulo || 'Lección') + '\n' + (ex.leccion || '') + (ex.situacion ? ('\nContexto: ' + ex.situacion) : '');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function() {
                if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('📋 Lección copiada', '📋');
            });
        }
    }

    function eliminarLeccionPorId(id) {
        if (!confirm('¿Eliminar esta lección?')) return;
        var lista = asegurarLecciones();
        var idx = lista.findIndex(function(x) { return x && x.id === id; });
        if (idx !== -1) lista.splice(idx, 1);
        guardarEstadoCP();
        renderizarSubvistaLeccionesConocimiento();
    }

    function filtrarLeccionesCat(cat) {
        LEC_UI.filtroCat = cat || 'todas';
        renderizarSubvistaLeccionesConocimiento();
    }

    function filtrarLeccionesEstado(est) {
        LEC_UI.filtroEstado = est || 'todas';
        renderizarSubvistaLeccionesConocimiento();
    }

    function rotarLeccionDestacada() {
        var lista = asegurarLecciones().filter(Boolean);
        if (lista.length <= 1) return;
        var otras = lista.filter(function(x) { return x.id !== LEC_UI.destacadaId; });
        var elegida = otras[Math.floor(Math.random() * otras.length)] || lista[0];
        LEC_UI.destacadaId = elegida.id;
        renderizarSubvistaLeccionesConocimiento();
    }

    function buscarLeccionesTexto(q) {
        LEC_UI.busqueda = String(q || '').toLowerCase();
        renderizarSubvistaLeccionesConocimiento();
    }

    function limpiarBusquedaLecciones() {
        LEC_UI.busqueda = '';
        renderizarSubvistaLeccionesConocimiento();
        var el = document.getElementById('lec-search-input');
        if (el) el.focus();
    }

    // Exportar globales
    window.renderizarSubvistaLeccionesConocimiento = renderizarSubvistaLeccionesConocimiento;
    window.abrirFormNuevaLeccion = abrirFormNuevaLeccion;
    window.cancelarFormLeccion = cancelarFormLeccion;
    window.guardarLeccionConocimiento = guardarLeccionConocimiento;
    window.editarLeccionPorId = editarLeccionPorId;
    window.toggleAplicadaLeccion = toggleAplicadaLeccion;
    window.copiarLeccionPorId = copiarLeccionPorId;
    window.eliminarLeccionPorId = eliminarLeccionPorId;
    window.filtrarLeccionesCat = filtrarLeccionesCat;
    window.filtrarLeccionesEstado = filtrarLeccionesEstado;
    window.rotarLeccionDestacada = rotarLeccionDestacada;
    window.buscarLeccionesTexto = buscarLeccionesTexto;
    window.limpiarBusquedaLecciones = limpiarBusquedaLecciones;
    window.responderPreguntaConIA = responderPreguntaConIA;
    window.renderizarSubvistaAreasConocimiento = renderizarSubvistaAreasConocimiento;
    window.renderizarSubvistaLibrosConocimiento = renderizarSubvistaLibrosConocimiento;
    window.filtrarTipoAreaConocimiento = filtrarTipoAreaConocimiento;
    window.abrirAreaConocimiento = abrirAreaConocimiento;
    window.volverAListaAreasConocimiento = volverAListaAreasConocimiento;
    window.cambiarSubTabAreaConocimiento = cambiarSubTabAreaConocimiento;
    window.responderPreguntaArea = responderPreguntaArea;
    window.eliminarPreguntaArea = eliminarPreguntaArea;
    window.iniciarPomodoroCP = iniciarPomodoroCP;
    window.togglePausaPomodoroCP = togglePausaPomodoroCP;
    window.cancelarPomodoroCP = cancelarPomodoroCP;
    window.finalizarPomodoroCP = finalizarPomodoroCP;
    window.crearNuevoLibroEstudio = crearNuevoLibroEstudio;
    window.eliminarLibroEstudio = eliminarLibroEstudio;
    window.abrirLibroEstudio = abrirLibroEstudio;
    window.crearCapituloLibroEstudio = crearCapituloLibroEstudio;
    window.abrirCapituloLibroEstudio = abrirCapituloLibroEstudio;
    window.guardarContenidoCapituloLibro = guardarContenidoCapituloLibro;
    window.agregarPreguntaCapituloLibro = agregarPreguntaCapituloLibro;
    window.toggleVerRespuestaCap = toggleVerRespuestaCap;
    window.editarRespuestaCap = editarRespuestaCap;
    window.toggleDominadaPreguntaCap = toggleDominadaPreguntaCap;
    window.abrirModalConocimientoContextual = abrirModalConocimientoContextual;
    window.seleccionarModoCapturaContextualCP = seleccionarModoCapturaContextualCP;
    window.cerrarModalConocimientoContextual = cerrarModalConocimientoContextual;
    window.guardarCapturaConocimientoContextual = guardarCapturaConocimientoContextual;
})();
