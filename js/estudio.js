// ==========================================================================
// CENTRO DE ESTUDIO, PRÁCTICA CON SKILLS Y APUNTES ACTIVOS (v12.06)
// ==========================================================================
// Conecta Conocimiento con Skills (APP_STATE.habilidades & historialSkills):
// - Sesiones de práctica en vivo (Libre, Pomodoro 25m, Bloque 45m) con objetivo
//   y bitácora que suman automáticamente horas y EXP a la Skill vinculada.
// - Apuntes estructurados (Método Cornell + Pregunta Active Recall + Ejercicio)
//   vinculados a cualquier Skill (ej: Cuatro), editables y filtrables por Skill.
// - Modo Repaso Activo (Flashcards) con repaso espaciado (1d / 4d / 14d).

(function() {
    'use strict';

    var ESTUDIO_TIMER_KEY = 'monarca_estudio_timer_v1';
    var ESTUDIO_INTERVAL_ID = null;

    var ESTUDIO_UI = {
        skillActivaId: '',
        filtroSkillApuntes: 'todas',
        flashcardLista: [],
        flashcardIdx: 0,
        flashcardRevelada: false
    };

    function escEst(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function hoyISOEstudio() {
        if (typeof obtenerClaveFechaLocal === 'function') return obtenerClaveFechaLocal();
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function sumarDiasISOEstudio(dias) {
        var d = new Date(Date.now() + (Number(dias) || 0) * 86400000);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function asegurarEstadoEstudio() {
        if (!window.APP_STATE) window.APP_STATE = {};
        if (!Array.isArray(APP_STATE.habilidades)) APP_STATE.habilidades = [];
        if (!Array.isArray(APP_STATE.conocimientos)) APP_STATE.conocimientos = [];
        if (!Array.isArray(APP_STATE.sesionesEstudio)) APP_STATE.sesionesEstudio = [];

        var skills = APP_STATE.habilidades;
        if (!ESTUDIO_UI.skillActivaId || !skills.some(function(s) { return s && String(s.id) === String(ESTUDIO_UI.skillActivaId); })) {
            ESTUDIO_UI.skillActivaId = skills.length > 0 ? String(skills[0].id) : '';
        }
    }

    function obtenerSkillPorIdEstudio(skillId) {
        asegurarEstadoEstudio();
        return (APP_STATE.habilidades || []).find(function(s) { return s && String(s.id) === String(skillId); }) || null;
    }

    // ==========================================================================
    // 1. CRONÓMETRO PERSISTENTE DE SESIÓN DE ESTUDIO
    // ==========================================================================

    function cargarTimerEstudio() {
        try {
            var raw = localStorage.getItem(ESTUDIO_TIMER_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) { return null; }
    }

    function guardarTimerEstudio(obj) {
        try {
            if (!obj) localStorage.removeItem(ESTUDIO_TIMER_KEY);
            else localStorage.setItem(ESTUDIO_TIMER_KEY, JSON.stringify(obj));
        } catch (e) {}
    }

    function obtenerSegundosTimerEstudio(st) {
        if (!st) return 0;
        var base = Math.max(0, Number(st.acumuladoSeg) || 0);
        if (st.corriendo && st.inicioMs) {
            base += Math.max(0, Math.floor((Date.now() - Number(st.inicioMs)) / 1000));
        }
        return base;
    }

    function formatearRelojEstudio(seg) {
        var s = Math.max(0, Math.floor(Number(seg) || 0));
        var h = Math.floor(s / 3600);
        var m = Math.floor((s % 3600) / 60);
        var r = s % 60;
        if (h > 0) return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
        return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    }

    function asegurarIntervaloTimerEstudio() {
        if (ESTUDIO_INTERVAL_ID) clearInterval(ESTUDIO_INTERVAL_ID);
        var st = cargarTimerEstudio();
        if (!st || !st.corriendo) return;
        ESTUDIO_INTERVAL_ID = setInterval(function() {
            var cur = cargarTimerEstudio();
            if (!cur || !cur.corriendo) {
                clearInterval(ESTUDIO_INTERVAL_ID);
                ESTUDIO_INTERVAL_ID = null;
                return;
            }
            var seg = obtenerSegundosTimerEstudio(cur);
            var elClock = document.getElementById('est-timer-display');
            if (elClock) {
                if (cur.metaSeg > 0) {
                    var rest = Math.max(0, cur.metaSeg - seg);
                    elClock.textContent = formatearRelojEstudio(rest);
                    if (rest === 0 && !cur.avisoSonado) {
                        cur.avisoSonado = true;
                        guardarTimerEstudio(cur);
                        if (typeof mostrarToastMonarca === 'function') {
                            mostrarToastMonarca('🔔 ¡Bloque de estudio completado! Guarda tu sesión cuando estés listo.');
                        }
                    }
                } else {
                    elClock.textContent = formatearRelojEstudio(seg);
                }
            }
        }, 1000);
    }

    function iniciarSesionEstudio(modo) {
        asegurarEstadoEstudio();
        var skillId = ESTUDIO_UI.skillActivaId;
        if (!skillId) {
            alert('Primero selecciona o crea una Skill (ej: Cuatro) para vincular tu sesión de estudio.');
            return;
        }
        var metaSeg = modo === 'pomodoro' ? 25 * 60 : (modo === 'bloque45' ? 45 * 60 : 0);
        var objIn = document.getElementById('est-sesion-objetivo');
        var notIn = document.getElementById('est-sesion-notas');

        var st = {
            skillId: skillId,
            modo: modo || 'libre',
            metaSeg: metaSeg,
            acumuladoSeg: 0,
            inicioMs: Date.now(),
            corriendo: true,
            avisoSonado: false,
            objetivo: objIn ? objIn.value.trim() : '',
            notas: notIn ? notIn.value.trim() : ''
        };
        guardarTimerEstudio(st);
        asegurarIntervaloTimerEstudio();
        renderizarPanelSesionesEstudio();
    }

    function pausarReanudarSesionEstudio() {
        var st = cargarTimerEstudio();
        if (!st) return;
        var objIn = document.getElementById('est-sesion-objetivo');
        var notIn = document.getElementById('est-sesion-notas');
        if (objIn) st.objetivo = objIn.value;
        if (notIn) st.notas = notIn.value;

        if (st.corriendo) {
            st.acumuladoSeg = obtenerSegundosTimerEstudio(st);
            st.corriendo = false;
            st.inicioMs = null;
        } else {
            st.corriendo = true;
            st.inicioMs = Date.now();
        }
        guardarTimerEstudio(st);
        asegurarIntervaloTimerEstudio();
        renderizarPanelSesionesEstudio();
    }

    function descartarSesionEstudio() {
        if (!confirm('¿Descartar esta sesión en curso sin guardar el tiempo?')) return;
        guardarTimerEstudio(null);
        if (ESTUDIO_INTERVAL_ID) { clearInterval(ESTUDIO_INTERVAL_ID); ESTUDIO_INTERVAL_ID = null; }
        renderizarPanelSesionesEstudio();
    }

    function finalizarYGuardarSesionEstudio() {
        var st = cargarTimerEstudio();
        if (!st) return;

        var objIn = document.getElementById('est-sesion-objetivo');
        var notIn = document.getElementById('est-sesion-notas');
        var objetivo = objIn ? objIn.value.trim() : (st.objetivo || '');
        var notas = notIn ? notIn.value.trim() : (st.notas || '');

        var segTotal = obtenerSegundosTimerEstudio(st);
        var minReales = Math.max(1, Math.round(segTotal / 60));
        var horasReales = Math.round((minReales / 60) * 100) / 100;
        if (horasReales < 0.02) horasReales = 0.02;

        var skill = obtenerSkillPorIdEstudio(st.skillId);
        guardarTimerEstudio(null);
        if (ESTUDIO_INTERVAL_ID) { clearInterval(ESTUDIO_INTERVAL_ID); ESTUDIO_INTERVAL_ID = null; }

        // 1. Sumar tiempo real directamente a la Skill en Progresión
        if (skill && typeof sumarHorasHabilidad === 'function') {
            sumarHorasHabilidad(skill.id, horasReales, {
                minutos: minReales,
                origen: 'sesion_estudio',
                nota: objetivo || ('Sesión de estudio: ' + skill.nombre)
            });
        }

        // 2. Guardar bitácora detallada de la sesión
        asegurarEstadoEstudio();
        var now = Date.now();
        APP_STATE.sesionesEstudio.unshift({
            id: 'SES-' + now,
            skillId: skill ? String(skill.id) : '',
            skillNombre: skill ? skill.nombre : 'Estudio General',
            modo: st.modo || 'libre',
            minutos: minReales,
            horas: horasReales,
            objetivo: objetivo || 'Práctica enfocada',
            notas: notas,
            fechaISO: hoyISOEstudio(),
            timestamp: now
        });
        if (APP_STATE.sesionesEstudio.length > 60) {
            APP_STATE.sesionesEstudio = APP_STATE.sesionesEstudio.slice(0, 60);
        }

        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        renderizarPanelSesionesEstudio();

        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('🎯 Sesión guardada: +' + minReales + ' min sumados a ' + (skill ? skill.nombre : 'Estudio'));
        }
    }

    function registrarTiempoRapidoEstudio(minutos) {
        asegurarEstadoEstudio();
        var skill = obtenerSkillPorIdEstudio(ESTUDIO_UI.skillActivaId);
        if (!skill) {
            alert('Selecciona o crea primero una Skill.');
            return;
        }
        var min = Math.max(1, Number(minutos) || 15);
        var horas = Math.round((min / 60) * 100) / 100;
        var objIn = document.getElementById('est-sesion-objetivo');
        var notIn = document.getElementById('est-sesion-notas');
        var objetivo = objIn ? objIn.value.trim() : '';
        var notas = notIn ? notIn.value.trim() : '';

        if (typeof sumarHorasHabilidad === 'function') {
            sumarHorasHabilidad(skill.id, horas, {
                minutos: min,
                origen: 'sesion_estudio_rapida',
                nota: objetivo || ('Práctica rápida ' + min + 'm')
            });
        }

        var now = Date.now();
        APP_STATE.sesionesEstudio.unshift({
            id: 'SES-' + now,
            skillId: String(skill.id),
            skillNombre: skill.nombre,
            modo: 'rapida',
            minutos: min,
            horas: horas,
            objetivo: objetivo || ('Práctica de ' + min + ' min'),
            notas: notas,
            fechaISO: hoyISOEstudio(),
            timestamp: now
        });
        if (objIn) objIn.value = '';
        if (notIn) notIn.value = '';
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        renderizarPanelSesionesEstudio();
    }

    function crearSkillRapidaDesdeEstudio() {
        var nombre = prompt('Nombre de la nueva Skill que vas a estudiar (ej: Tocar Cuatro, Inglés, Guitarra):');
        if (!nombre || !nombre.trim()) return;
        asegurarEstadoEstudio();
        var now = Date.now();
        var nueva = {
            id: 'SKL-' + now,
            nombre: nombre.trim(),
            horas: 0,
            categoria: 'Música & Arte',
            metaDiariaMin: 30,
            fechaCreacion: now,
            fechaActualizacion: now
        };
        APP_STATE.habilidades.push(nueva);
        ESTUDIO_UI.skillActivaId = String(nueva.id);
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        if (typeof renderizarHabilidades === 'function') renderizarHabilidades(APP_STATE.habilidades);
        renderizarPanelSesionesEstudio();
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('⚡ Skill "' + nueva.nombre + '" creada y vinculada');
    }

    function seleccionarSkillEstudio(skillId) {
        ESTUDIO_UI.skillActivaId = String(skillId || '');
        renderizarPanelSesionesEstudio();
    }

    // ==========================================================================
    // 2. RENDER DEL PANEL DE SESIONES & PRÁCTICA
    // ==========================================================================

    function renderizarPanelSesionesEstudio() {
        asegurarEstadoEstudio();
        var cont = document.getElementById('subvista-conocimiento-sesiones');
        if (!cont) return;

        var skills = APP_STATE.habilidades || [];
        var timer = cargarTimerEstudio();
        if (timer && timer.skillId) {
            ESTUDIO_UI.skillActivaId = String(timer.skillId);
        }
        var skill = obtenerSkillPorIdEstudio(ESTUDIO_UI.skillActivaId);

        // Selector de Skills
        var skillsBarHtml = `
            <div class="est-skill-selector-bar">
                <div class="est-skill-pills">
                    ${skills.map(function(s) {
                        var active = String(s.id) === String(ESTUDIO_UI.skillActivaId);
                        var hrs = Number(s.horas) || 0;
                        return `<button type="button" class="est-skill-pill ${active ? 'is-active' : ''}" onclick="seleccionarSkillEstudio('${escEst(s.id)}')">
                            <span>⚡ ${escEst(s.nombre)}</span>
                            <span class="est-skill-hrs">${hrs.toFixed(1)}h</span>
                        </button>`;
                    }).join('')}
                    <button type="button" class="est-skill-pill is-add" onclick="crearSkillRapidaDesdeEstudio()">+ Nueva Skill</button>
                </div>
            </div>
        `;

        if (!skill) {
            cont.innerHTML = skillsBarHtml + `
                <div class="est-empty-box">
                    <div style="font-size:38px; margin-bottom:8px;">🎸</div>
                    <h3>Crea tu primera Skill para iniciar sesiones</h3>
                    <p>Por ejemplo: <strong>Tocar Cuatro</strong>. Así cada minuto que practiques aquí sumará horas, rango y EXP directamente en tu perfil de Skills.</p>
                    <button type="button" class="est-btn-primary" onclick="crearSkillRapidaDesdeEstudio()">⚡ + Crear Skill (Ej: Tocar Cuatro)</button>
                </div>
            `;
            return;
        }

        var rangoInfo = (typeof calcularRangoYProgreso === 'function')
            ? calcularRangoYProgreso(skill.horas || 0)
            : { rango: 'Rango E', porcentaje: 0 };
        var horasHoy = (typeof calcularHorasHoySkill === 'function') ? calcularHorasHoySkill(skill.id, skill.nombre) : 0;
        var apuntesSkill = (APP_STATE.conocimientos || []).filter(function(c) {
            return c && String(c.skillId || '') === String(skill.id);
        });

        var segActual = timer ? obtenerSegundosTimerEstudio(timer) : 0;
        var relojTxt = timer
            ? (timer.metaSeg > 0 ? formatearRelojEstudio(Math.max(0, timer.metaSeg - segActual)) : formatearRelojEstudio(segActual))
            : '00:00';

        var sesionesSkill = (APP_STATE.sesionesEstudio || []).filter(function(s) {
            return s && String(s.skillId) === String(skill.id);
        }).slice(0, 6);

        cont.innerHTML = `
            ${skillsBarHtml}

            <!-- Tarjeta Resumen de Skill Conectada -->
            <div class="est-skill-hero">
                <div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <h3 style="margin:0; font-size:18px; font-weight:800; color:#ffffff;">${escEst(skill.nombre)}</h3>
                        <span class="est-rank-pill">${escEst(rangoInfo.rango || 'Rango E')}</span>
                    </div>
                    <div style="font-size:12px; color:#94a3b8; margin-top:4px;">
                        Total: <strong style="color:#7dd3fc;">${(Number(skill.horas) || 0).toFixed(2)}h</strong> · Hoy: <strong style="color:#34d399;">${Math.round(horasHoy * 60)}m</strong> · ${apuntesSkill.length} apuntes vinculados
                    </div>
                </div>
                <button type="button" class="est-btn-ghost" onclick="abrirModalConocimientoParaSkill('${escEst(skill.id)}')">+ Apunte de ${escEst(skill.nombre)}</button>
            </div>

            <!-- Cronómetro de Sesión de Estudio -->
            <div class="est-timer-card ${timer ? 'is-running' : ''}">
                <div class="est-timer-top">
                    <span class="est-timer-mode-lbl">${timer ? (timer.corriendo ? '🔴 SESIÓN EN VIVO' : '⏸️ EN PAUSA') : '⏱️ SESIÓN DE ESTUDIO & PRÁCTICA'}</span>
                    <div id="est-timer-display" class="est-timer-clock">${relojTxt}</div>
                </div>

                <div class="est-timer-inputs">
                    <input type="text" id="est-sesion-objetivo" class="modal-input" placeholder="🎯 Objetivo de hoy (ej: Practicar cambio de acordes Re → La7 y ritmo de vals)..." value="${escEst(timer ? (timer.objetivo || '') : '')}" />
                    <textarea id="est-sesion-notas" class="modal-input" rows="2" placeholder="📝 Notas rápidas de la práctica (qué salió bien, qué cuesta, BPM, dónde te quedaste)...">${escEst(timer ? (timer.notas || '') : '')}</textarea>
                </div>

                ${timer ? `
                    <div class="est-timer-actions">
                        <button type="button" class="est-btn-ghost" onclick="pausarReanudarSesionEstudio()">${timer.corriendo ? '⏸️ Pausar' : '▶️ Reanudar'}</button>
                        <button type="button" class="est-btn-success" onclick="finalizarYGuardarSesionEstudio()">✅ Finalizar y Sumar a Skill</button>
                        <button type="button" class="est-btn-danger" onclick="descartarSesionEstudio()" title="Descartar">✕</button>
                    </div>
                ` : `
                    <div class="est-timer-actions">
                        <button type="button" class="est-btn-primary" onclick="iniciarSesionEstudio('libre')">▶️ Práctica Libre</button>
                        <button type="button" class="est-btn-ghost" onclick="iniciarSesionEstudio('pomodoro')">🍅 Pomodoro 25m</button>
                        <button type="button" class="est-btn-ghost" onclick="iniciarSesionEstudio('bloque45')">⚡ Bloque 45m</button>
                    </div>
                    <div class="est-quick-row">
                        <span style="font-size:11.5px; color:#94a3b8;">¿Ya practicaste sin cronómetro?</span>
                        <div style="display:flex; gap:6px;">
                            <button type="button" class="est-quick-btn" onclick="registrarTiempoRapidoEstudio(15)">+15m</button>
                            <button type="button" class="est-quick-btn" onclick="registrarTiempoRapidoEstudio(30)">+30m</button>
                            <button type="button" class="est-quick-btn" onclick="registrarTiempoRapidoEstudio(60)">+1h</button>
                        </div>
                    </div>
                `}
            </div>

            <!-- Apuntes de esta Skill a la mano mientras practicas -->
            <div class="est-subcard">
                <div class="est-subcard-head">
                    <h4>📚 Apuntes & Técnicas de ${escEst(skill.nombre)} (${apuntesSkill.length})</h4>
                    <div style="display:flex; gap:6px;">
                        ${apuntesSkill.length > 0 ? `<button type="button" class="est-quick-btn" onclick="iniciarRepasoActivoFlashcards('${escEst(skill.id)}')">🧠 Repasar</button>` : ''}
                        <button type="button" class="est-quick-btn" onclick="abrirModalConocimientoParaSkill('${escEst(skill.id)}')">+ Nuevo</button>
                    </div>
                </div>
                ${apuntesSkill.length === 0 ? `
                    <div style="font-size:12.5px; color:#94a3b8; padding:10px 0;">
                        Aún no tienes apuntes vinculados a <strong>${escEst(skill.nombre)}</strong>. Guarda aquí acordes, rasgueos, fórmulas o pasos clave para tenerlos siempre visibles al practicar.
                    </div>
                ` : `
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        ${apuntesSkill.map(function(ap) {
                            return `
                                <div class="est-mini-note">
                                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                                        <strong style="font-size:13.5px; color:#f8fafc;">${escEst(ap.titulo)}</strong>
                                        <button type="button" class="est-quick-btn" onclick="abrirModalEditarConocimientoEstudio('${escEst(ap.id)}')">✏️</button>
                                    </div>
                                    <div style="font-size:12.5px; color:#cbd5e1; white-space:pre-line; margin-top:4px; line-height:1.45;">${escEst(ap.resumenPuntosClave)}</div>
                                    ${ap.ejercicioPractico ? `<div class="est-ej-pill">🎯 Ejercicio: ${escEst(ap.ejercicioPractico)}</div>` : ''}
                                </div>
                            `;
                        }).join('')}
                    </div>
                `}
            </div>

            <!-- Bitácora de Últimas Sesiones -->
            ${sesionesSkill.length > 0 ? `
                <div class="est-subcard">
                    <div class="est-subcard-head">
                        <h4>🗓️ Bitácora de Práctica (${sesionesSkill.length})</h4>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:7px;">
                        ${sesionesSkill.map(function(s) {
                            return `
                                <div class="est-log-row">
                                    <div style="flex:1; min-width:0;">
                                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                            <span class="est-log-time">+${s.minutos}m</span>
                                            <strong style="font-size:13px; color:#f8fafc;">${escEst(s.objetivo)}</strong>
                                            <span style="font-size:11px; color:#64748b;">· ${escEst(s.fechaISO)}</span>
                                        </div>
                                        ${s.notas ? `<div style="font-size:12px; color:#94a3b8; margin-top:3px;">${escEst(s.notas)}</div>` : ''}
                                    </div>
                                    ${s.notas ? `<button type="button" class="est-quick-btn" onclick="convertirSesionEnApunte('${escEst(s.id)}')" title="Convertir esta nota en un apunte permanente">📚 Apunte</button>` : ''}
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            ` : ''}
        `;

        if (timer && timer.corriendo) {
            asegurarIntervaloTimerEstudio();
        }
    }

    function convertirSesionEnApunte(sesionId) {
        asegurarEstadoEstudio();
        var ses = (APP_STATE.sesionesEstudio || []).find(function(s) { return s && s.id === sesionId; });
        if (!ses) return;
        abrirModalConocimientoParaSkill(ses.skillId, ses.objetivo, ses.notas);
    }

    // ==========================================================================
    // 3. MODAL MEJORADO DE APUNTES (VINCULADO A SKILL + CORNELL + EDITAR)
    // ==========================================================================

    function poblarSelectSkillsConocimiento(selectedSkillId) {
        asegurarEstadoEstudio();
        var sel = document.getElementById('input-con-skill');
        if (!sel) return;
        var html = '<option value="">Sin vincular a Skill</option>';
        (APP_STATE.habilidades || []).forEach(function(s) {
            html += '<option value="' + escEst(s.id) + '"' + (String(s.id) === String(selectedSkillId || '') ? ' selected' : '') + '>⚡ ' + escEst(s.nombre) + '</option>';
        });
        sel.innerHTML = html;
    }

    function abrirModalConocimientoParaSkill(skillId, tituloPre, puntosPre) {
        if (typeof abrirModalNuevoConocimiento === 'function') abrirModalNuevoConocimiento();
        var inEdit = document.getElementById('input-con-edit-id');
        if (inEdit) inEdit.value = '';
        poblarSelectSkillsConocimiento(skillId || ESTUDIO_UI.skillActivaId);
        var inTit = document.getElementById('input-con-titulo');
        var inPts = document.getElementById('input-con-puntos');
        var inPreg = document.getElementById('input-con-pregunta');
        var inEj = document.getElementById('input-con-ejercicio');
        if (inTit && tituloPre) inTit.value = tituloPre;
        if (inPts && puntosPre) inPts.value = puntosPre;
        if (inPreg) inPreg.value = '';
        if (inEj) inEj.value = '';
    }

    function abrirModalEditarConocimientoEstudio(conId) {
        asegurarEstadoEstudio();
        var c = (APP_STATE.conocimientos || []).find(function(x) { return x && x.id === conId; });
        if (!c) return;
        if (typeof abrirModalNuevoConocimiento === 'function') abrirModalNuevoConocimiento();
        var inEdit = document.getElementById('input-con-edit-id');
        var inTit = document.getElementById('input-con-titulo');
        var inArea = document.getElementById('input-con-area');
        var inOrigen = document.getElementById('input-con-origen');
        var inPuntos = document.getElementById('input-con-puntos');
        var inDom = document.getElementById('input-con-dominio');
        var inPreg = document.getElementById('input-con-pregunta');
        var inEj = document.getElementById('input-con-ejercicio');

        if (inEdit) inEdit.value = c.id;
        if (inTit) inTit.value = c.titulo || '';
        if (inArea && c.area) inArea.value = c.area;
        if (inOrigen) inOrigen.value = c.actividadOrigen || '';
        if (inPuntos) inPuntos.value = c.resumenPuntosClave || '';
        if (inDom && c.nivelDominio) inDom.value = c.nivelDominio;
        if (inPreg) inPreg.value = c.preguntaRepaso || '';
        if (inEj) inEj.value = c.ejercicioPractico || '';
        poblarSelectSkillsConocimiento(c.skillId || '');
    }

    function guardarConocimientoMejorado() {
        var inEdit = document.getElementById('input-con-edit-id');
        var editId = inEdit ? inEdit.value.trim() : '';
        var inTit = document.getElementById('input-con-titulo');
        var inArea = document.getElementById('input-con-area');
        var inOrigen = document.getElementById('input-con-origen');
        var inPuntos = document.getElementById('input-con-puntos');
        var inDominio = document.getElementById('input-con-dominio');
        var inSkill = document.getElementById('input-con-skill');
        var inPreg = document.getElementById('input-con-pregunta');
        var inEj = document.getElementById('input-con-ejercicio');

        var titulo = inTit ? inTit.value.trim() : '';
        var area = inArea ? inArea.value : 'Música & Instrumentos';
        var origen = inOrigen ? inOrigen.value.trim() : '';
        var puntos = inPuntos ? inPuntos.value.trim() : '';
        var dominio = inDominio ? inDominio.value : 'En Práctica';
        var skillId = inSkill ? inSkill.value : '';
        var skillObj = skillId ? obtenerSkillPorIdEstudio(skillId) : null;
        var pregunta = inPreg ? inPreg.value.trim() : '';
        var ejercicio = inEj ? inEj.value.trim() : '';

        if (!titulo) { alert('Por favor ingresa el título de la técnica o apunte.'); return; }
        if (!puntos) { alert('Por favor ingresa los puntos clave o explicación.'); return; }

        asegurarEstadoEstudio();
        if (editId) {
            var exist = APP_STATE.conocimientos.find(function(x) { return x && x.id === editId; });
            if (exist) {
                exist.titulo = titulo;
                exist.area = area;
                exist.actividadOrigen = origen || exist.actividadOrigen || 'Sesión de estudio';
                exist.resumenPuntosClave = puntos;
                exist.nivelDominio = dominio;
                exist.skillId = skillObj ? String(skillObj.id) : '';
                exist.skillNombre = skillObj ? skillObj.nombre : '';
                exist.preguntaRepaso = pregunta;
                exist.ejercicioPractico = ejercicio;
                exist.fechaActualizacion = Date.now();
            }
        } else {
            APP_STATE.conocimientos.unshift({
                id: 'CON-' + Date.now(),
                titulo: titulo,
                area: area,
                actividadOrigen: origen || (skillObj ? ('Práctica de ' + skillObj.nombre) : 'Sesión de estudio'),
                resumenPuntosClave: puntos,
                nivelDominio: dominio,
                skillId: skillObj ? String(skillObj.id) : '',
                skillNombre: skillObj ? skillObj.nombre : '',
                preguntaRepaso: pregunta,
                ejercicioPractico: ejercicio,
                proximoRepasoISO: sumarDiasISOEstudio(1),
                fecha: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }),
                timestamp: Date.now(),
                semanasRepasadas: 0,
                revisadoEstaSemana: true
            });
            if (typeof sumarExp === 'function') sumarExp(25);
        }

        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        if (typeof cerrarModalNuevoConocimiento === 'function') cerrarModalNuevoConocimiento();
        if (typeof renderizarConocimientos === 'function') renderizarConocimientos(window.FILTRO_AREA_CONOCIMIENTO || 'Todas');
        renderizarPanelSesionesEstudio();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca(editId ? '✏️ Apunte actualizado' : '📚 Apunte guardado (+25 EXP)');
        }
    }

    // ==========================================================================
    // 4. MODO REPASO ACTIVO (FLASHCARDS + REPASO ESPACIADO 1d / 4d / 14d)
    // ==========================================================================

    function iniciarRepasoActivoFlashcards(skillIdOpt) {
        asegurarEstadoEstudio();
        var hoy = hoyISOEstudio();
        var lista = (APP_STATE.conocimientos || []).filter(function(c) {
            if (!c) return false;
            if (skillIdOpt && String(c.skillId || '') !== String(skillIdOpt)) return false;
            return true;
        });

        if (lista.length === 0) {
            alert('No hay apuntes disponibles para repasar todavía.');
            return;
        }

        // Priorizar los que ya les toca repaso (proximoRepasoISO <= hoy)
        lista.sort(function(a, b) {
            var aDue = (!a.proximoRepasoISO || a.proximoRepasoISO <= hoy) ? 0 : 1;
            var bDue = (!b.proximoRepasoISO || b.proximoRepasoISO <= hoy) ? 0 : 1;
            return aDue - bDue;
        });

        ESTUDIO_UI.flashcardLista = lista;
        ESTUDIO_UI.flashcardIdx = 0;
        ESTUDIO_UI.flashcardRevelada = false;
        renderModalFlashcardsEstudio();
    }

    function renderModalFlashcardsEstudio() {
        var prev = document.getElementById('modal-estudio-flashcards');
        if (prev) prev.remove();

        var lista = ESTUDIO_UI.flashcardLista;
        var idx = ESTUDIO_UI.flashcardIdx;
        if (!lista || idx >= lista.length) {
            if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('🧠 ¡Repaso activo completado!');
            if (typeof renderizarConocimientos === 'function') renderizarConocimientos(window.FILTRO_AREA_CONOCIMIENTO || 'Todas');
            return;
        }

        var c = lista[idx];
        var preguntaTxt = c.preguntaRepaso || ('¿Qué recuerdas sobre: "' + c.titulo + '"?');

        var wrap = document.createElement('div');
        wrap.id = 'modal-estudio-flashcards';
        wrap.className = 'modal-overlay';
        wrap.style.display = 'flex';
        wrap.onclick = function(e) { if (e.target === wrap) wrap.remove(); };
        wrap.innerHTML = `
            <div class="modal-system-window" style="max-width:500px; width:94%;">
                <div class="modal-system-header">
                    <span style="font-weight:800; font-size:13.5px;">🧠 Repaso Activo (${idx + 1} / ${lista.length})</span>
                    <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-estudio-flashcards').remove()">&times;</button>
                </div>
                <div class="modal-body-scroll" style="padding:18px; display:flex; flex-direction:column; gap:14px;">
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        ${c.skillNombre ? '<span class="est-rank-pill">⚡ ' + escEst(c.skillNombre) + '</span>' : ''}
                        <span style="font-size:11px; color:#94a3b8; background:rgba(255,255,255,0.06); padding:3px 8px; border-radius:999px;">${escEst(c.area || 'Conocimiento')}</span>
                    </div>

                    <div class="est-flash-q">
                        <div style="font-size:11px; font-weight:800; color:#7dd3fc; text-transform:uppercase; margin-bottom:6px;">Intenta recordarlo antes de revelar</div>
                        <div style="font-size:17px; font-weight:800; color:#ffffff; line-height:1.35;">${escEst(preguntaTxt)}</div>
                    </div>

                    ${ESTUDIO_UI.flashcardRevelada ? `
                        <div class="est-flash-a">
                            <div style="font-size:13px; color:#e2e8f0; white-space:pre-line; line-height:1.5;">${escEst(c.resumenPuntosClave)}</div>
                            ${c.ejercicioPractico ? '<div class="est-ej-pill" style="margin-top:10px;">🎯 Ejercicio: ' + escEst(c.ejercicioPractico) + '</div>' : ''}
                        </div>
                        <div style="font-size:11.5px; color:#94a3b8; text-align:center;">¿Qué tan bien lo recordaste?</div>
                        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
                            <button type="button" class="est-btn-danger" style="padding:10px 6px;" onclick="calificarFlashcardEstudio(1, 'En Práctica')">😓 Difícil<br><small>1 día</small></button>
                            <button type="button" class="est-btn-primary" style="padding:10px 6px;" onclick="calificarFlashcardEstudio(4, 'En Práctica')">👍 Bien<br><small>4 días</small></button>
                            <button type="button" class="est-btn-success" style="padding:10px 6px;" onclick="calificarFlashcardEstudio(14, 'Dominado')">🔥 Dominado<br><small>14 días</small></button>
                        </div>
                    ` : `
                        <button type="button" class="est-btn-primary" style="width:100%; padding:12px;" onclick="revelarFlashcardEstudio()">👁️ Mostrar Respuesta</button>
                    `}
                </div>
            </div>
        `;
        document.body.appendChild(wrap);
    }

    function revelarFlashcardEstudio() {
        ESTUDIO_UI.flashcardRevelada = true;
        renderModalFlashcardsEstudio();
    }

    function calificarFlashcardEstudio(diasSiguiente, nuevoDominio) {
        var c = ESTUDIO_UI.flashcardLista[ESTUDIO_UI.flashcardIdx];
        if (c) {
            c.revisadoEstaSemana = true;
            c.semanasRepasadas = (Number(c.semanasRepasadas) || 0) + 1;
            c.proximoRepasoISO = sumarDiasISOEstudio(diasSiguiente);
            c.nivelDominio = nuevoDominio || c.nivelDominio;
            c.fechaActualizacion = Date.now();
            if (typeof sumarExp === 'function') sumarExp(15);
            if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        }
        ESTUDIO_UI.flashcardIdx++;
        ESTUDIO_UI.flashcardRevelada = false;
        renderModalFlashcardsEstudio();
    }

    function abrirEstudioDesdeSkill(skillId) {
        ESTUDIO_UI.skillActivaId = String(skillId || '');
        if (typeof cambiarVista === 'function') cambiarVista('vista-conocimiento');
        if (typeof cambiarTabConocimiento === 'function') cambiarTabConocimiento('sesiones');
    }

    // Exportar globales
    window.renderizarPanelSesionesEstudio = renderizarPanelSesionesEstudio;
    window.iniciarSesionEstudio = iniciarSesionEstudio;
    window.pausarReanudarSesionEstudio = pausarReanudarSesionEstudio;
    window.descartarSesionEstudio = descartarSesionEstudio;
    window.finalizarYGuardarSesionEstudio = finalizarYGuardarSesionEstudio;
    window.registrarTiempoRapidoEstudio = registrarTiempoRapidoEstudio;
    window.crearSkillRapidaDesdeEstudio = crearSkillRapidaDesdeEstudio;
    window.seleccionarSkillEstudio = seleccionarSkillEstudio;
    window.convertirSesionEnApunte = convertirSesionEnApunte;
    window.poblarSelectSkillsConocimiento = poblarSelectSkillsConocimiento;
    window.abrirModalConocimientoParaSkill = abrirModalConocimientoParaSkill;
    window.abrirModalEditarConocimientoEstudio = abrirModalEditarConocimientoEstudio;
    window.guardarConocimientoMejorado = guardarConocimientoMejorado;
    window.iniciarRepasoActivoFlashcards = iniciarRepasoActivoFlashcards;
    window.revelarFlashcardEstudio = revelarFlashcardEstudio;
    window.calificarFlashcardEstudio = calificarFlashcardEstudio;
    window.abrirEstudioDesdeSkill = abrirEstudioDesdeSkill;
})();
