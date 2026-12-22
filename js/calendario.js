// ==========================================================================
// MÓDULO: CALENDARIO INTEGRAL · 4 APARTADOS CONECTADOS A PERSONAS
// 1. Recordatorios (con disparo exacto visual/sonoro y Centro de Notificaciones)
// 2. Eventos (duración -> hora fin automática, multi-personas/grupos, choques)
// 3. Días Destacados (todo el día 00:00–23:59, repetición anual, banners)
// 4. Cronograma Semanal (rutina base horaria + prioridad visual de Eventos)
// ==========================================================================

var CALENDARIO_ESTADO = {
    anio: new Date().getFullYear(),
    mes: new Date().getMonth(),
    diaSeleccionado: new Date().getDate(),
    seccionActiva: 'mes', // 'mes' | 'semana' | 'recordatorios' | 'eventos' | 'destacados' | 'cronograma'
    filtroCapa: 'todas', // 'todas' | 'personal' | 'labores' | 'finanzas' | 'quests'
    filtroRecordatorios: 'pendientes',
    filtroEventos: 'proximos',
    modalTipo: 'recordatorio',
    alertaCola: [],
    alertaActivaId: null,
    motorInterval: null,
    personaIdsSeleccionadosModal: [],
    grupoIdsSeleccionadosModal: [],
    cierreCola: [],
    cierreActivoKey: null,
    cierreItemsMap: {},
    editingCroBaseSig: null,
    silencioEstadoNativo: { active: false, windowKey: '', titulo: '', modoAplicado: '', dndPolicyGranted: true, endMs: 0 },
    silencioCheckAt: 0,
    ultimoSilencioToastKey: '',
    buscadorDuracionMin: 60,
    buscadorFranja: 'todas',
    buscadorFechaBase: '',
    confirmarForzadoSig: ''
};

var CAL_LABORES_META_FALLBACK = {
    'LAB-BOOM': { id: 'LAB-BOOM', nombre: 'Boom Solutions', icono: '🚀', color: '#6366f1' },
    'LAB-BARBER': { id: 'LAB-BARBER', nombre: 'Barbería', icono: '💈', color: '#10b981' },
    'LAB-TRAINER': { id: 'LAB-TRAINER', nombre: 'Personal Trainer', icono: '🏋️', color: '#f59e0b' },
    'LAB-REPOSTERIA': { id: 'LAB-REPOSTERIA', nombre: 'Repostería', icono: '🍨', color: '#ec4899' }
};

function normalizarMetaLaborCalendario(laborId) {
    if (!laborId) return null;
    if (typeof LABORES_OFICIALES !== 'undefined' && Array.isArray(LABORES_OFICIALES)) {
        var found = LABORES_OFICIALES.find(function(l) { return l.id === laborId; });
        if (found) return { id: found.id, nombre: found.nombre, icono: found.icono || '💼', color: found.color || '#6366f1' };
    }
    return CAL_LABORES_META_FALLBACK[laborId] || null;
}

function _calNormTxt(str) {
    var s = String(str || '').toLowerCase().trim();
    try {
        s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (e) {}
    return s;
}

function _calRedondearHoras(num, fallback) {
    var n = parseFloat(num);
    if (isNaN(n) || n <= 0) return fallback || 1;
    var r = Math.round(n * 4) / 4;
    return Math.max(0.25, Math.min(24, r));
}

function buscarSkillCal(skillId, nombreHint) {
    var skills = (window.APP_STATE && Array.isArray(APP_STATE.habilidades)) ? APP_STATE.habilidades : [];
    if (skills.length === 0) return null;
    if (skillId) {
        var byId = skills.find(function(s) { return s && String(s.id) === String(skillId); });
        if (byId) return byId;
    }
    if (nombreHint) {
        var normH = _calNormTxt(nombreHint);
        if (!normH) return null;
        var exact = skills.find(function(s) { return s && _calNormTxt(s.nombre) === normH; });
        if (exact) return exact;
        var sorted = skills.slice().sort(function(a, b) {
            return String((b && b.nombre) || '').length - String((a && a.nombre) || '').length;
        });
        for (var i = 0; i < sorted.length; i++) {
            var sk = sorted[i];
            if (!sk || !sk.nombre) continue;
            var sn = _calNormTxt(sk.nombre);
            if (sn.length < 3) continue;
            if (normH.indexOf(sn) !== -1) return sk;
        }
    }
    return null;
}

function _calCalcularHorasSugeridasBloque(horaInicio, horaFin, duracionMinOpt, laborId) {
    if (laborId === 'LAB-BOOM') {
        var hrsConfig = (window.APP_STATE && APP_STATE.subappBoom && APP_STATE.subappBoom.config && Number(APP_STATE.subappBoom.config.horasJornadaNormal)) || 8.0;
        var durM = Number(duracionMinOpt) || 0;
        if (!durM && horaInicio && horaFin) {
            var ms1 = parseHoraAMinutos(horaInicio);
            var ms2 = parseHoraAMinutos(horaFin);
            if (ms1 !== null && ms2 !== null && ms2 > ms1) durM = ms2 - ms1;
        }
        if (durM === 0 || (durM >= 480 && durM <= 540)) return hrsConfig;
        return _calRedondearHoras(durM / 60, hrsConfig);
    }
    var mins = Number(duracionMinOpt) || 0;
    if (!mins && horaInicio && horaFin) {
        var a = parseHoraAMinutos(horaInicio);
        var b = parseHoraAMinutos(horaFin);
        if (a !== null && b !== null) {
            mins = b > a ? (b - a) : ((1440 - a) + b);
        }
    }
    if (!(mins > 0)) return 1.0;
    return _calRedondearHoras(mins / 60, 1.0);
}

function normalizarSeriePreAvisosCal(raw, defaultBoomActive) {
    var baseActivo = Boolean(defaultBoomActive);
    if (!raw || typeof raw !== 'object') {
        return {
            activo: baseActivo,
            anticipacionMin: 60,
            cantidad: 6,
            intervaloMin: 10,
            vozHora: true
        };
    }
    var ant = parseInt(raw.anticipacionMin, 10);
    if (isNaN(ant) || ant < 5) ant = 60;
    ant = Math.min(240, ant);
    var cant = parseInt(raw.cantidad, 10);
    if (isNaN(cant) || cant < 1) cant = 6;
    cant = Math.min(12, cant);
    var inter = parseInt(raw.intervaloMin, 10);
    if (isNaN(inter) || inter < 1) inter = 10;
    inter = Math.min(60, inter);
    return {
        activo: typeof raw.activo === 'boolean' ? raw.activo : baseActivo,
        anticipacionMin: ant,
        cantidad: cant,
        intervaloMin: inter,
        vozHora: raw.vozHora !== false
    };
}

function construirTextoVozHoraMonarca(dateOrMs, tituloOpt, minsRestantesOpt) {
    var dt = (dateOrMs instanceof Date) ? dateOrMs : new Date(Number(dateOrMs) || Date.now());
    if (isNaN(dt.getTime())) dt = new Date();
    var h24 = dt.getHours();
    var mm = dt.getMinutes();
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    var prefijo = h12 === 1 ? 'Es la 1' : ('Son las ' + h12);
    var minTxt = mm === 0 ? ' en punto' : (' y ' + mm);
    var periodo = h24 < 12 ? ' de la mañana' : (h24 < 19 ? ' de la tarde' : ' de la noche');
    var base = prefijo + minTxt + periodo + '.';
    var tit = String(tituloOpt || '').trim();
    if (tit) {
        var minsR = parseInt(minsRestantesOpt, 10);
        if (!isNaN(minsR) && minsR > 0) {
            base += ' ' + tit + ' en ' + minsR + ' minutos.';
        } else {
            base += ' Hora de ' + tit + '.';
        }
    }
    return base;
}

var _CAL_VOZ_GUARD_LS_KEY = 'monarca_cal_voz_guard_v1';
var _MONARCA_VOZ_EMITIDA_MEM = {};
var _MONARCA_VOZ_CAL_TIMER = null;
var _MONARCA_TTS_SAFE_TIMER = null;
var _MONARCA_ULTIMA_VOZ_TS = 0;

function _esBoomCronogramaBloque(b) {
    if (!b) return false;
    return b.laborId === 'LAB-BOOM' || /\bboom\b/i.test(String(b.titulo || ''));
}

function _esFechaEnVacacionesBoomCal(fechaStr) {
    try {
        var cfg = (window.APP_STATE && window.APP_STATE.subappBoom && window.APP_STATE.subappBoom.config) || null;
        if (!cfg || !cfg.vacacionesActivas) return false;
        var hasta = String(cfg.vacacionesHasta || '').trim();
        if (!hasta || !fechaStr) return true;
        return String(fechaStr) <= hasta;
    } catch (e) {
        return false;
    }
}

function _estanAvisosBoomPausadosCal(fechaStr) {
    if (_esFechaEnVacacionesBoomCal(fechaStr)) return true;
    try {
        var cfg = (window.APP_STATE && window.APP_STATE.subappBoom && window.APP_STATE.subappBoom.config) || null;
        return Boolean(cfg && cfg.avisosBoomSilenciados);
    } catch (e) {
        return false;
    }
}

function _marcarYConsultarVozSerieGuardCal(stepKey, ahoraMs, ttlMs) {
    var ttl = ttlMs || 21600000;
    if (!stepKey) return false;
    var ahora = ahoraMs || Date.now();
    if (_MONARCA_VOZ_EMITIDA_MEM[stepKey] && (ahora - _MONARCA_VOZ_EMITIDA_MEM[stepKey]) < ttl) {
        return true;
    }
    try {
        var raw = localStorage.getItem(_CAL_VOZ_GUARD_LS_KEY);
        var map = raw ? JSON.parse(raw) : {};
        if (map && typeof map === 'object' && map[stepKey] && (ahora - Number(map[stepKey])) < ttl) {
            _MONARCA_VOZ_EMITIDA_MEM[stepKey] = Number(map[stepKey]);
            return true;
        }
    } catch (e) {}
    return false;
}

function _registrarVozSerieGuardCal(stepKey, ahoraMs) {
    if (!stepKey) return;
    var ahora = ahoraMs || Date.now();
    _MONARCA_VOZ_EMITIDA_MEM[stepKey] = ahora;
    try {
        var raw = localStorage.getItem(_CAL_VOZ_GUARD_LS_KEY);
        var map = (raw ? JSON.parse(raw) : {}) || {};
        if (typeof map !== 'object') map = {};
        var cutoff = ahora - 172800000;
        Object.keys(map).forEach(function(k) {
            if (Number(map[k]) < cutoff) delete map[k];
        });
        map[stepKey] = ahora;
        localStorage.setItem(_CAL_VOZ_GUARD_LS_KEY, JSON.stringify(map));
    } catch (e) {}
}

function detenerVozYAlertasCalendario(mostrarToastOpt) {
    try {
        window._MONARCA_AUDIO_MUTED_UNTIL = Date.now() + 2500;
        if (_MONARCA_VOZ_CAL_TIMER) {
            clearTimeout(_MONARCA_VOZ_CAL_TIMER);
            _MONARCA_VOZ_CAL_TIMER = null;
        }
        if (window._MONARCA_SOUND_CAL_TIMER) {
            clearTimeout(window._MONARCA_SOUND_CAL_TIMER);
            window._MONARCA_SOUND_CAL_TIMER = null;
        }
        if (_MONARCA_TTS_SAFE_TIMER) {
            clearTimeout(_MONARCA_TTS_SAFE_TIMER);
            _MONARCA_TTS_SAFE_TIMER = null;
        }
        if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.speechSynthesis.cancel === 'function') {
            window.speechSynthesis.cancel();
        }
        var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
        var monarcaAlarm = plugins ? plugins.MonarcaAlarm : null;
        if (monarcaAlarm && typeof monarcaAlarm.detenerVozCalendario === 'function') {
            monarcaAlarm.detenerVozCalendario().catch(function() {});
        }
    } catch (e) {}
    if (mostrarToastOpt && typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Voz y avisos de horario silenciados', '🔇');
    }
}

function toggleVacacionesBoomCalendario(activarOpt, opts) {
    var opciones = (opts && typeof opts === 'object') ? opts : {};
    if (!window.APP_STATE) window.APP_STATE = {};
    if (typeof window.asegurarEstructuraBoom === 'function') {
        try { window.asegurarEstructuraBoom(); } catch (eEB) {}
    }
    if (!APP_STATE.subappBoom || typeof APP_STATE.subappBoom !== 'object') APP_STATE.subappBoom = {};
    if (!APP_STATE.subappBoom.config || typeof APP_STATE.subappBoom.config !== 'object') APP_STATE.subappBoom.config = {};
    var cfg = APP_STATE.subappBoom.config;

    if (opciones.soloAvisos) {
        cfg.avisosBoomSilenciados = (typeof activarOpt === 'boolean') ? activarOpt : !cfg.avisosBoomSilenciados;
    } else {
        cfg.vacacionesActivas = (typeof activarOpt === 'boolean') ? activarOpt : !cfg.vacacionesActivas;
        if ('hasta' in opciones) {
            cfg.vacacionesHasta = String(opciones.hasta || '').trim();
        }
    }
    cfg.configUpdatedAt = Date.now();

    var pausedNow = Boolean(cfg.vacacionesActivas || cfg.avisosBoomSilenciados);
    if (pausedNow) {
        detenerVozYAlertasCalendario(false);
        try {
            var boomCroTokens = {};
            (Array.isArray(APP_STATE.cronogramaSemanal) ? APP_STATE.cronogramaSemanal : []).forEach(function(b) {
                if (_esBoomCronogramaBloque(b) && b.id) {
                    var safeBId = String(b.id).replace(/[^A-Za-z0-9_-]/g, '_');
                    boomCroTokens['alerta-cal-cro-' + b.id] = true;
                    boomCroTokens['alerta-cal-serie-CRO_' + safeBId] = true;
                }
            });
            var esBoomNotifKey = function(dk) {
                var s = String(dk || '');
                if (s.indexOf('alerta-cal-boom-') === 0) return true;
                if (s.indexOf('alerta-cal-serie-') === 0 && s.toUpperCase().indexOf('BOOM') !== -1) return true;
                return Object.keys(boomCroTokens).some(function(pref) { return s.indexOf(pref) === 0; });
            };
            if (typeof window.limpiarNotificacionesTelefonoPorFiltro === 'function') {
                window.limpiarNotificacionesTelefonoPorFiltro(esBoomNotifKey);
            } else {
                var regTel = JSON.parse(localStorage.getItem('monarca_notifs_telefono_despachadas_v1') || '{}');
                var keysMap = (regTel && regTel.keys) ? regTel.keys : {};
                var cancelIds = [];
                Object.keys(keysMap).forEach(function(dk) {
                    if (esBoomNotifKey(dk)) {
                        var recM = keysMap[dk];
                        if (recM && recM.idNum) cancelIds.push({ id: Number(recM.idNum) });
                        delete keysMap[dk];
                    }
                });
                localStorage.setItem('monarca_notifs_telefono_despachadas_v1', JSON.stringify(regTel));
                var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
                var ln = plugins ? plugins.LocalNotifications : null;
                if (cancelIds.length > 0 && ln && typeof ln.cancel === 'function') {
                    ln.cancel({ notifications: cancelIds }).catch(function() {});
                }
            }
        } catch (eCleanBoom) {}
    }

    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    if (typeof programarAlarmasCalendarioNativas === 'function') {
        try { programarAlarmasCalendarioNativas(); } catch (eProg) {}
    }
    if (typeof renderizarCalendario === 'function') {
        try { renderizarCalendario(); } catch (eRC) {}
    }
    if (typeof window.renderizarSubAppBoom === 'function') {
        try { window.renderizarSubAppBoom(); } catch (eRB) {}
    }
    if (typeof window.renderizarLabores === 'function') {
        try { window.renderizarLabores(); } catch (eRL) {}
    }
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof renderizarCentroNotificaciones === 'function') {
        var modalN = document.getElementById('modal-centro-notificaciones');
        if (modalN && modalN.style.display === 'flex') renderizarCentroNotificaciones();
    }

    if (!opciones.silencioso && typeof mostrarToastMonarca === 'function') {
        if (opciones.soloAvisos) {
            mostrarToastMonarca(cfg.avisosBoomSilenciados ? 'Avisos y voz de Boom silenciados' : 'Avisos de Boom reactivados', cfg.avisosBoomSilenciados ? '🔇' : '🔔');
        } else {
            mostrarToastMonarca(cfg.vacacionesActivas ? 'Modo Vacaciones Boom activado (sin turnos ni avisos)' : 'Vacaciones Boom desactivadas (horario reanudado)', cfg.vacacionesActivas ? '🏖️' : '🚀');
        }
    }
    return cfg;
}

function anunciarVozHoraMonarca(textoVoz, tonoFallback, opts) {
    var texto = String(textoVoz || '').trim();
    if (!texto) return false;
    var cfgOpts = (opts && typeof opts === 'object') ? opts : {};
    var esPrueba = Boolean(cfgOpts.esPrueba);
    var guardKey = String(cfgOpts.guardKey || '').trim();
    var fireAtMs = Number(cfgOpts.fireAtMs) || 0;
    var ahora = Date.now();

    if (!esPrueba) {
        if (window._MONARCA_AUDIO_MUTED_UNTIL && ahora < window._MONARCA_AUDIO_MUTED_UNTIL) return false;
        if (fireAtMs > 0 && (ahora - fireAtMs) > 150000) return false;
        if (guardKey && _marcarYConsultarVozSerieGuardCal(guardKey, ahora, 21600000)) return false;
        if ((ahora - _MONARCA_ULTIMA_VOZ_TS) < 2500) return false;
        _MONARCA_ULTIMA_VOZ_TS = ahora;
        if (guardKey) _registrarVozSerieGuardCal(guardKey, ahora);
    }

    try {
        var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
        var monarcaAlarm = plugins ? plugins.MonarcaAlarm : null;
        if (monarcaAlarm && typeof monarcaAlarm.hablarTexto === 'function') {
            monarcaAlarm.hablarTexto({
                texto: texto,
                guardKey: guardKey,
                esPrueba: esPrueba,
                fireAtMs: fireAtMs
            }).catch(function() {});
            return true;
        }
    } catch (eN) {}

    if (_MONARCA_VOZ_CAL_TIMER) {
        clearTimeout(_MONARCA_VOZ_CAL_TIMER);
        _MONARCA_VOZ_CAL_TIMER = null;
    }
    if (_MONARCA_TTS_SAFE_TIMER) {
        clearTimeout(_MONARCA_TTS_SAFE_TIMER);
        _MONARCA_TTS_SAFE_TIMER = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.speechSynthesis.cancel === 'function') {
        try { window.speechSynthesis.cancel(); } catch (eC) {}
    }

    reproducirSonidoCalendario(tonoFallback || 'tono_zen');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function') {
        _MONARCA_VOZ_CAL_TIMER = setTimeout(function() {
            _MONARCA_VOZ_CAL_TIMER = null;
            try {
                if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
                    window.speechSynthesis.cancel();
                }
                var utt = new SpeechSynthesisUtterance(texto);
                window._MONARCA_LAST_UTT = utt;
                var voices = (typeof window.speechSynthesis.getVoices === 'function') ? (window.speechSynthesis.getVoices() || []) : [];
                var esVoice = voices.find(function(v) { return v && v.lang && /^es[-_](us|419|mx|ve|es)/i.test(v.lang); })
                    || voices.find(function(v) { return v && v.lang && v.lang.toLowerCase().indexOf('es') === 0; });
                if (esVoice) {
                    utt.voice = esVoice;
                    utt.lang = esVoice.lang;
                } else {
                    utt.lang = 'es-US';
                }
                utt.rate = 1.0;
                utt.pitch = 1.02;
                utt.volume = 1.0;
                var limpiarTimerTts = function() {
                    if (_MONARCA_TTS_SAFE_TIMER) {
                        clearTimeout(_MONARCA_TTS_SAFE_TIMER);
                        _MONARCA_TTS_SAFE_TIMER = null;
                    }
                    if (window._MONARCA_LAST_UTT === utt) window._MONARCA_LAST_UTT = null;
                };
                utt.onend = limpiarTimerTts;
                utt.onerror = limpiarTimerTts;
                _MONARCA_TTS_SAFE_TIMER = setTimeout(function() {
                    _MONARCA_TTS_SAFE_TIMER = null;
                    try { window.speechSynthesis.cancel(); } catch (eSt) {}
                }, 10000);
                window.speechSynthesis.speak(utt);
            } catch (eW) {}
        }, 420);
        return true;
    }
    return false;
}

function _calcularPasosSeriePreAvisos(fechaStr, startMs, serieRaw, uidPrefix, titulo, esBoomFallback) {
    var serie = normalizarSeriePreAvisosCal(serieRaw, Boolean(esBoomFallback));
    if (!serie.activo || isNaN(startMs)) return [];
    var pasos = [];
    var firstMs = startMs - (serie.anticipacionMin * 60000);
    for (var i = 0; i < serie.cantidad; i++) {
        var stepMs = firstMs + (i * serie.intervaloMin * 60000);
        if (stepMs > startMs) break;
        var dt = new Date(stepMs);
        var hhmm = formatearMinutosAHora(dt.getHours() * 60 + dt.getMinutes());
        var minsRest = Math.max(0, Math.round((startMs - stepMs) / 60000));
        var safeUid = String(uidPrefix || 'BLQ').replace(/[^A-Za-z0-9_-]/g, '_');
        var stepKey = String(uidPrefix || 'BLQ') + '@' + fechaStr + '@S' + i + '@' + hhmm;
        var alertId = 'alerta-cal-serie-' + safeUid + '-' + fechaStr + '-S' + i;
        var voiceText = serie.vozHora ? construirTextoVozHoraMonarca(dt, titulo, minsRest) : '';
        pasos.push({
            idx: i,
            timestamp: stepMs,
            hhmm: hhmm,
            minsRestantes: minsRest,
            stepKey: stepKey,
            alertId: alertId,
            vozHora: serie.vozHora,
            voiceText: voiceText,
            title: '⏰ ' + hhmm + ' · ' + (titulo || 'Recordatorio'),
            body: minsRest > 0
                ? ('Faltan ' + minsRest + ' min para iniciar' + (serie.vozHora ? ' · 🔊 Con voz' : ''))
                : ('Inicia ahora' + (serie.vozHora ? ' · 🔊 Con voz' : ''))
        });
    }
    return pasos;
}

function inferirAutomatizacionPorTituloCal(titulo, horaInicio, horaFin, duracionMinOpt) {
    var tNorm = _calNormTxt(titulo);
    var res = {
        matched: false,
        silenciarTelefono: false,
        modoSilencio: 'silent',
        vincularTipo: '',
        skillId: '',
        skillNombre: '',
        laborId: '',
        preguntarAlTerminar: false,
        horasAlFinalizar: _calCalcularHorasSugeridasBloque(horaInicio, horaFin, duracionMinOpt, ''),
        seriePreAvisos: normalizarSeriePreAvisosCal(null, false)
    };
    if (!tNorm) return res;

    if (/\bboom\b/.test(tNorm) || tNorm.indexOf('boom solutions') !== -1) {
        res.matched = true;
        res.silenciarTelefono = true;
        res.modoSilencio = 'silent';
        res.vincularTipo = 'labor';
        res.laborId = 'LAB-BOOM';
        res.preguntarAlTerminar = true;
        res.horasAlFinalizar = _calCalcularHorasSugeridasBloque(horaInicio, horaFin, duracionMinOpt, 'LAB-BOOM');
        res.seriePreAvisos = normalizarSeriePreAvisosCal(null, true);
        return res;
    }

    if (tNorm.indexOf('personal trainer') !== -1 || /\btrainer\b/.test(tNorm) || tNorm.indexOf('entrenamiento personal') !== -1) {
        res.matched = true;
        res.vincularTipo = 'labor';
        res.laborId = 'LAB-TRAINER';
        res.preguntarAlTerminar = true;
        res.horasAlFinalizar = _calCalcularHorasSugeridasBloque(horaInicio, horaFin, duracionMinOpt, 'LAB-TRAINER');
        return res;
    }

    var skMatch = buscarSkillCal('', titulo);
    if (skMatch) {
        res.matched = true;
        res.vincularTipo = 'skill';
        res.skillId = String(skMatch.id);
        res.skillNombre = String(skMatch.nombre || '');
        res.preguntarAlTerminar = true;
        res.horasAlFinalizar = _calCalcularHorasSugeridasBloque(horaInicio, horaFin, duracionMinOpt, '');
        return res;
    }

    if (/barber[ia]*/.test(tNorm)) {
        res.matched = true;
        res.vincularTipo = 'labor';
        res.laborId = 'LAB-BARBER';
        res.preguntarAlTerminar = true;
        res.horasAlFinalizar = _calCalcularHorasSugeridasBloque(horaInicio, horaFin, duracionMinOpt, 'LAB-BARBER');
        return res;
    }

    return res;
}

function sanitizarAutomatizacionesCalendario() {
    if (!window.APP_STATE) return false;
    var huboCambios = false;
    var migrarItem = function(obj, durMinOpt) {
        if (!obj || typeof obj !== 'object') return;
        var hIni = obj.horaInicio || obj.hora || '';
        var hFin = obj.horaFin || '';
        var inf = (!obj.automatizacionConfigurada || !obj.seriePreAvisosConfigurada)
            ? inferirAutomatizacionPorTituloCal(obj.titulo || '', hIni, hFin, durMinOpt)
            : null;

        if (!obj.automatizacionConfigurada) {
            if (obj.laborId) {
                obj.laborId = String(obj.laborId);
                if (typeof obj.preguntarAlTerminar === 'undefined') obj.preguntarAlTerminar = true;
                if (obj.laborId === 'LAB-BOOM' && typeof obj.silenciarTelefono === 'undefined') {
                    obj.silenciarTelefono = true;
                    obj.modoSilencio = obj.modoSilencio || 'silent';
                }
                if (!(Number(obj.horasAlFinalizar) > 0)) {
                    obj.horasAlFinalizar = _calCalcularHorasSugeridasBloque(hIni, hFin, durMinOpt, obj.laborId);
                }
            } else if (obj.skillId) {
                obj.skillId = String(obj.skillId);
                if (typeof obj.preguntarAlTerminar === 'undefined') obj.preguntarAlTerminar = true;
                if (!(Number(obj.horasAlFinalizar) > 0)) {
                    obj.horasAlFinalizar = _calCalcularHorasSugeridasBloque(hIni, hFin, durMinOpt, '');
                }
            } else if (inf && inf.matched) {
                if (typeof obj.silenciarTelefono === 'undefined') obj.silenciarTelefono = inf.silenciarTelefono;
                if (!obj.modoSilencio) obj.modoSilencio = inf.modoSilencio || 'silent';
                if (inf.skillId) {
                    obj.skillId = inf.skillId;
                    obj.skillNombre = inf.skillNombre;
                }
                if (inf.laborId) obj.laborId = inf.laborId;
                if (typeof obj.preguntarAlTerminar === 'undefined') obj.preguntarAlTerminar = inf.preguntarAlTerminar;
                if (!(Number(obj.horasAlFinalizar) > 0)) obj.horasAlFinalizar = inf.horasAlFinalizar;
            } else {
                obj.silenciarTelefono = !!obj.silenciarTelefono;
                obj.modoSilencio = obj.modoSilencio || 'silent';
                obj.preguntarAlTerminar = !!obj.preguntarAlTerminar;
            }
            obj.automatizacionConfigurada = true;
            huboCambios = true;
        }

        if (!obj.seriePreAvisosConfigurada) {
            var esBoomItem = (obj.laborId === 'LAB-BOOM') || Boolean(inf && inf.laborId === 'LAB-BOOM');
            obj.seriePreAvisos = normalizarSeriePreAvisosCal(obj.seriePreAvisos, esBoomItem);
            obj.seriePreAvisosConfigurada = true;
            huboCambios = true;
        } else if (obj.seriePreAvisos) {
            obj.seriePreAvisos = normalizarSeriePreAvisosCal(obj.seriePreAvisos, false);
        }
    };

    if (Array.isArray(APP_STATE.cronogramaSemanal)) {
        APP_STATE.cronogramaSemanal.forEach(function(b) {
            migrarItem(b, null);
        });
    }
    if (Array.isArray(APP_STATE.calendario)) {
        APP_STATE.calendario.forEach(function(it) {
            if (it && (it.tipo === 'evento' || !it.tipo)) {
                migrarItem(it, it.duracionMinutos);
            }
        });
    }

    if (huboCambios && typeof MonarcaDB !== 'undefined' && MonarcaDB.save) {
        try { MonarcaDB.save(APP_STATE); } catch (e) {}
    }
    return huboCambios;
}

function _renderBadgesAutomatizacionCal(obj) {
    if (!obj || typeof obj !== 'object') return '';
    var pills = [];
    if (obj.silenciarTelefono) {
        var vib = obj.modoSilencio === 'vibrate';
        pills.push('<span class="cal-pill-badge cal-pill-silence">' + (vib ? '📳 Vibración auto' : '🔇 Silencio auto') + '</span>');
    }
    if (obj.seriePreAvisos && obj.seriePreAvisos.activo) {
        var sCfg = normalizarSeriePreAvisosCal(obj.seriePreAvisos, false);
        var icoSer = sCfg.vozHora ? '🗣️ ' : '⏰ ';
        pills.push('<span class="cal-pill-badge cal-pill-voice-series">' + icoSer + sCfg.cantidad + '× c/' + sCfg.intervaloMin + 'm (-' + sCfg.anticipacionMin + 'm)</span>');
    }
    if (obj.skillId) {
        var sk = buscarSkillCal(obj.skillId, obj.skillNombre);
        var skNom = sk ? sk.nombre : (obj.skillNombre || 'Skill');
        var hrsS = Number(obj.horasAlFinalizar) || _calCalcularHorasSugeridasBloque(obj.horaInicio, obj.horaFin, obj.duracionMinutos, '');
        pills.push('<span class="cal-pill-badge cal-pill-skill">⚡ Skill: ' + calEscHtml(skNom) + ' (+' + hrsS + 'h)</span>');
    } else if (obj.laborId) {
        var labM = normalizarMetaLaborCalendario(obj.laborId);
        var hrsL = Number(obj.horasAlFinalizar) || _calCalcularHorasSugeridasBloque(obj.horaInicio, obj.horaFin, obj.duracionMinutos, obj.laborId);
        if (labM) {
            pills.push('<span class="cal-pill-badge cal-pill-labor">' + labM.icono + ' ' + calEscHtml(labM.nombre) + ' (' + hrsL + 'h)</span>');
        }
    } else if (obj.preguntarAlTerminar) {
        pills.push('<span class="cal-pill-badge" style="background:rgba(16,185,129,0.14); color:#6ee7b7;">✅ Check al fin</span>');
    }
    return pills.join(' ');
}

function capaCalendarioVisible(capa) {
    var activa = CALENDARIO_ESTADO.filtroCapa || 'todas';
    return activa === 'todas' || activa === capa;
}

function cambiarFiltroCapaCalendario(capa) {
    CALENDARIO_ESTADO.filtroCapa = capa || 'todas';
    renderizarCalendario();
}

var MESES_NOMBRES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

var DIAS_SEMANA_NOMBRES = [
    "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
];

var DIAS_SEMANA_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

// ==========================================================================
// UTILIDADES DE FECHA, HORA Y SEGURIDAD HTML
// ==========================================================================

function calEscHtml(str) {
    if (typeof window.monarcaEscHtml === 'function') return window.monarcaEscHtml(str);
    if (str === null || typeof str === 'undefined') return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatearClaveFecha(anio, mes, dia) {
    var mStr = (mes + 1 < 10) ? "0" + (mes + 1) : String(mes + 1);
    var dStr = (dia < 10) ? "0" + dia : String(dia);
    return anio + "-" + mStr + "-" + dStr;
}

function parsearClaveFechaLocal(fechaStr) {
    if (!fechaStr || typeof fechaStr !== 'string') return null;
    var p = fechaStr.split('-');
    if (p.length !== 3) return null;
    var y = parseInt(p[0], 10);
    var m = parseInt(p[1], 10) - 1;
    var d = parseInt(p[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
    return new Date(y, m, d, 0, 0, 0, 0);
}

function sumarDiasAFechaStr(fechaStr, dias) {
    var f = parsearClaveFechaLocal(fechaStr);
    if (!f) return fechaStr;
    f.setDate(f.getDate() + dias);
    return formatearClaveFecha(f.getFullYear(), f.getMonth(), f.getDate());
}

function obtenerIndiceDiaSemana(fechaStr) {
    var f = parsearClaveFechaLocal(fechaStr);
    if (!f) return 0;
    return (f.getDay() + 6) % 7; // 0 = Lunes ... 6 = Domingo
}

function obtenerLunesDeFecha(fechaStr) {
    var idx = obtenerIndiceDiaSemana(fechaStr);
    return sumarDiasAFechaStr(fechaStr, -idx);
}

function parseHoraAMinutos(horaStr) {
    if (!horaStr || typeof horaStr !== 'string') return null;
    var parts = horaStr.trim().split(':');
    if (parts.length < 2) return null;
    var h = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
}

function formatearMinutosAHora(totalMin) {
    var norm = ((totalMin % 1440) + 1440) % 1440;
    var h = Math.floor(norm / 60);
    var m = norm % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}

function obtenerFechaHoraMs(fechaStr, horaStr) {
    var f = parsearClaveFechaLocal(fechaStr);
    if (!f) return NaN;
    var mins = parseHoraAMinutos(horaStr);
    if (mins === null) return NaN;
    f.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
    return f.getTime();
}

function calcularHoraFinDesdeDuracion(horaInicioStr, duracionValor, duracionUnidad) {
    var startMin = parseHoraAMinutos(horaInicioStr);
    if (startMin === null) return null;
    var val = Number(duracionValor);
    if (isNaN(val) || val <= 0) return null;
    var duracionMinutos = duracionUnidad === 'horas' ? Math.round(val * 60) : Math.round(val);
    if (duracionMinutos < 1) duracionMinutos = 1;
    var endMinRaw = startMin + duracionMinutos;
    return {
        startMin: startMin,
        endMinRaw: endMinRaw,
        duracionMinutos: duracionMinutos,
        horaFin: formatearMinutosAHora(endMinRaw),
        cruzaMedianoche: endMinRaw >= 1440
    };
}

function formatearDuracionLegible(mins) {
    var total = parseInt(mins, 10) || 0;
    if (total <= 0) return '';
    var h = Math.floor(total / 60);
    var m = total % 60;
    if (h > 0 && m > 0) return h + 'h ' + m + 'min';
    if (h > 0) return h + (h === 1 ? ' hora' : ' horas');
    return m + ' min';
}

function formatearFechaLegibleCorta(fechaStr) {
    var f = parsearClaveFechaLocal(fechaStr);
    if (!f) return fechaStr || '';
    var idx = (f.getDay() + 6) % 7;
    return DIAS_SEMANA_CORTOS[idx] + ' ' + f.getDate() + ' ' + MESES_NOMBRES[f.getMonth()].slice(0, 3) + ' ' + f.getFullYear();
}

function intervalosSolapan(aStart, aEnd, bStart, bEnd) {
    return aStart < bEnd && bStart < aEnd;
}

function esAnioBisiesto(anio) {
    return (anio % 4 === 0 && anio % 100 !== 0) || (anio % 400 === 0);
}

var CAL_AVISO_PREVIO_DEFAULT_MIN = 30;

function obtenerMinutosAvisoPrevioEvento(item) {
    if (!item || typeof item !== 'object') return CAL_AVISO_PREVIO_DEFAULT_MIN;
    if (item.avisoPrevioMin === 0 || item.avisoPrevioMin === '0') return 0;
    var val = parseInt(item.avisoPrevioMin, 10);
    if (isNaN(val) || val < 0) return CAL_AVISO_PREVIO_DEFAULT_MIN;
    // Eventos antiguos guardados con el viejo predeterminado 15 sin personalización explícita pasan a 30 min (media hora)
    if (!item.avisoPersonalizado && val === 15) return CAL_AVISO_PREVIO_DEFAULT_MIN;
    return val;
}

function obtenerMinutosAvisoPrevioCronograma(bloque) {
    if (!bloque || typeof bloque !== 'object') return CAL_AVISO_PREVIO_DEFAULT_MIN;
    if (bloque.avisoPrevioMin === 0 || bloque.avisoPrevioMin === '0') return 0;
    var val = parseInt(bloque.avisoPrevioMin, 10);
    if (isNaN(val) || val < 0) return CAL_AVISO_PREVIO_DEFAULT_MIN;
    return val;
}

function formatearTextoAnticipacionMin(mins) {
    var m = parseInt(mins, 10) || 0;
    if (m === 30) return 'media hora';
    if (m === 60) return '1 hora';
    return m + ' min';
}

function formatearAvisoAnticipadoEvento(startMs, ahoraMs, esHorario) {
    var diffMs = startMs - ahoraMs;
    var faltanMin = Math.ceil(diffMs / 60000);
    var enCurso = diffMs <= 0;
    var prefijoTitulo = '';
    var badgeTiempo = '';

    if (enCurso) {
        var pasadosMin = Math.floor(Math.abs(diffMs) / 60000);
        prefijoTitulo = pasadosMin <= 3 ? '¡Inicia ahora!:' : 'En curso:';
        badgeTiempo = esHorario ? 'Horario · En curso' : 'Evento en Curso';
    } else if (faltanMin >= 28 && faltanMin <= 31) {
        prefijoTitulo = esHorario ? 'En media hora en tu horario:' : 'En media hora tienes:';
        badgeTiempo = esHorario ? 'Horario · En 30 min' : 'En 30 min';
    } else if (faltanMin >= 58 && faltanMin <= 61) {
        prefijoTitulo = esHorario ? 'En 1 hora en tu horario:' : 'En 1 hora tienes:';
        badgeTiempo = esHorario ? 'Horario · En 1 h' : 'En 1 hora';
    } else if (faltanMin <= 1) {
        prefijoTitulo = esHorario ? 'En 1 min en tu horario:' : 'En 1 min tienes:';
        badgeTiempo = esHorario ? 'Horario · Ya inicia' : 'Ya inicia';
    } else {
        prefijoTitulo = esHorario ? ('En ' + faltanMin + ' min en tu horario:') : ('En ' + faltanMin + ' min tienes:');
        badgeTiempo = (esHorario ? 'Horario · En ' : 'En ') + faltanMin + ' min';
    }

    return {
        enCurso: enCurso,
        faltanMin: Math.max(0, faltanMin),
        prefijoTitulo: prefijoTitulo,
        badgeTiempo: badgeTiempo
    };
}

function _obtenerClaveHoyCalendario() {
    if (typeof obtenerClaveFechaLocal === 'function') {
        return obtenerClaveFechaLocal();
    }
    var h = new Date();
    return formatearClaveFecha(h.getFullYear(), h.getMonth(), h.getDate());
}

function normalizarItemCalendario(item) {
    if (!item || typeof item !== 'object') return null;
    var copy = Object.assign({}, item);
    var tipo = copy.tipo;
    if (!tipo) {
        // Compatibilidad automática con registros previos del calendario
        tipo = 'evento';
        copy.tipo = 'evento';
        copy.horaInicio = copy.horaInicio || copy.hora || '';
        copy.descripcion = copy.descripcion || copy.notas || '';
        if (copy.horaInicio && !copy.duracionMinutos) {
            copy.duracionMinutos = 60;
        }
    }
    if (tipo === 'evento') {
        var hIni = copy.horaInicio || copy.hora || '';
        copy.horaInicio = hIni;
        var dur = parseInt(copy.duracionMinutos, 10) || (hIni ? 60 : 0);
        copy.duracionMinutos = dur;
        copy.avisoPrevioMin = obtenerMinutosAvisoPrevioEvento(copy);
        if (hIni && dur > 0) {
            var calc = calcularHoraFinDesdeDuracion(hIni, dur, 'min');
            if (calc) {
                copy.horaFin = calc.horaFin;
                copy.cruzaMedianoche = calc.cruzaMedianoche;
                copy._startMin = calc.startMin;
                copy._endMinRaw = calc.endMinRaw;
            }
        }
        copy.personaIds = Array.isArray(copy.personaIds) ? copy.personaIds : [];
        copy.grupoIds = Array.isArray(copy.grupoIds) ? copy.grupoIds : [];
        copy.silenciarTelefono = !!copy.silenciarTelefono;
        copy.modoSilencio = copy.modoSilencio === 'vibrate' ? 'vibrate' : 'silent';
        copy.skillId = copy.skillId ? String(copy.skillId) : '';
        copy.skillNombre = copy.skillNombre ? String(copy.skillNombre) : '';
        copy.preguntarAlTerminar = typeof copy.preguntarAlTerminar === 'boolean'
            ? copy.preguntarAlTerminar
            : Boolean(copy.skillId || copy.laborId);
        copy.horasAlFinalizar = (Number(copy.horasAlFinalizar) > 0)
            ? Number(copy.horasAlFinalizar)
            : _calCalcularHorasSugeridasBloque(copy.horaInicio, copy.horaFin, copy.duracionMinutos, copy.laborId || '');
        copy.seriePreAvisos = normalizarSeriePreAvisosCal(copy.seriePreAvisos, copy.laborId === 'LAB-BOOM' && !copy.seriePreAvisosConfigurada);
    }
    copy.laborId = copy.laborId ? String(copy.laborId) : '';
    return copy;
}

// ==========================================================================
// CONEXIÓN EN VIVO CON PERSONAS Y GRUPOS
// ==========================================================================

function obtenerPersonasDisponibles() {
    if (!window.APP_STATE || !Array.isArray(APP_STATE.agendaPersonas)) return [];
    return APP_STATE.agendaPersonas;
}

function obtenerGruposPersonasDisponibles() {
    if (!window.APP_STATE || !Array.isArray(APP_STATE.gruposPersonas)) return [];
    return APP_STATE.gruposPersonas;
}

function resolverPersonaPorId(personaId, nombreRespaldo) {
    if (!personaId) return null;
    var encontrada = obtenerPersonasDisponibles().find(function(p) {
        return String(p.id) === String(personaId);
    });
    if (encontrada) {
        return { id: encontrada.id, nombre: encontrada.nombre, rol: encontrada.rol || '', ubicacion: encontrada.ubicacionCategoria || '' };
    }
    if (nombreRespaldo) {
        return { id: personaId, nombre: nombreRespaldo, rol: '', ubicacion: '' };
    }
    return null;
}

function resolverBadgesVinculadosEvento(personaIds, grupoIds) {
    var badges = [];
    var personas = obtenerPersonasDisponibles();
    var grupos = obtenerGruposPersonasDisponibles();

    (grupoIds || []).forEach(function(gid) {
        var g = grupos.find(function(gr) { return String(gr.id) === String(gid); });
        if (g) {
            var count = Array.isArray(g.personaIds) ? g.personaIds.filter(function(pid) {
                return personas.some(function(p) { return String(p.id) === String(pid); });
            }).length : 0;
            badges.push({
                tipo: 'grupo',
                icono: g.icono || '👥',
                nombre: g.nombre + ' (' + count + ')',
                color: g.color || '#6366f1'
            });
        }
    });

    (personaIds || []).forEach(function(pid) {
        var p = personas.find(function(per) { return String(per.id) === String(pid); });
        if (p) {
            badges.push({
                tipo: 'persona',
                icono: '👤',
                nombre: p.nombre,
                color: '#38bdf8'
            });
        }
    });

    return badges;
}

function renderizarHtmlBadgesPersonas(badges) {
    if (!badges || badges.length === 0) return '';
    return '<div class="cal-linked-people-row">' +
        badges.map(function(b) {
            return '<span class="cal-person-chip ' + (b.tipo === 'grupo' ? 'is-group' : '') + '" style="border-color: ' + (b.color || '#38bdf8') + '40;">' +
                calEscHtml(b.icono) + ' ' + calEscHtml(b.nombre) +
            '</span>';
        }).join('') +
    '</div>';
}

// ==========================================================================
// CONSULTAS Y DETECCIÓN DE CONFLICTOS / REPETICIONES ANUALES
// ==========================================================================

function obtenerItemsCalendarioNormalizados() {
    if (!window.APP_STATE || !Array.isArray(APP_STATE.calendario)) return [];
    return APP_STATE.calendario.map(normalizarItemCalendario).filter(Boolean);
}

function obtenerDestacadosParaFecha(fechaStr) {
    if (!fechaStr || fechaStr.length !== 10) return [];
    var anioVista = parseInt(fechaStr.slice(0, 4), 10);
    var mmddVista = fechaStr.slice(5, 10);

    return obtenerItemsCalendarioNormalizados().filter(function(item) {
        if (item.tipo !== 'destacado' || !item.fecha) return false;
        if (item.fecha === fechaStr) return true;
        if (!item.repetirAnualmente) return false;

        var anioOrigen = parseInt(item.fecha.slice(0, 4), 10);
        if (isNaN(anioOrigen) || anioVista < anioOrigen) return false;

        var mmddOrigen = item.fecha.slice(5, 10);
        if (mmddOrigen === mmddVista) return true;
        // Manejo de 29 de febrero en años no bisiestos
        if (mmddOrigen === '02-29' && !esAnioBisiesto(anioVista) && mmddVista === '02-28') return true;
        return false;
    }).map(function(item) {
        var anioOrigen = parseInt(item.fecha.slice(0, 4), 10);
        var copy = Object.assign({}, item);
        copy.aniosTranscurridos = (!isNaN(anioOrigen) && anioVista > anioOrigen) ? (anioVista - anioOrigen) : 0;
        return copy;
    });
}

function obtenerRecordatoriosParaFecha(fechaStr) {
    return obtenerItemsCalendarioNormalizados().filter(function(item) {
        return item.tipo === 'recordatorio' && item.fecha === fechaStr;
    }).sort(function(a, b) {
        return String(a.hora || '99:99').localeCompare(String(b.hora || '99:99'));
    });
}

function obtenerEventosParaFecha(fechaStr) {
    return obtenerItemsCalendarioNormalizados().filter(function(item) {
        return item.tipo === 'evento' && item.fecha === fechaStr;
    }).sort(function(a, b) {
        return String(a.horaInicio || '99:99').localeCompare(String(b.horaInicio || '99:99'));
    });
}

function obtenerCronogramaParaDiaSemana(diaIdx) {
    if (!window.APP_STATE || !Array.isArray(APP_STATE.cronogramaSemanal)) return [];
    return APP_STATE.cronogramaSemanal.filter(function(b) {
        return Number(b.diaSemana) === Number(diaIdx);
    }).sort(function(a, b) {
        return String(a.horaInicio || '').localeCompare(String(b.horaInicio || ''));
    });
}

/**
 * Fusiona intervalos horarios [start, end] solapados o adyacentes en minutos del día
 * para evitar doble conteo cuando Boom, Cronograma o Eventos coinciden en la misma franja.
 */
function _fusionarIntervalosMinCalendario(intervalos) {
    if (!Array.isArray(intervalos) || intervalos.length === 0) return [];
    var limpios = [];
    intervalos.forEach(function(it) {
        if (!it) return;
        var s = Number(Array.isArray(it) ? it[0] : it.start);
        var e = Number(Array.isArray(it) ? it[1] : it.end);
        if (isNaN(s) || isNaN(e) || e <= s) return;
        limpios.push({ start: s, end: e });
    });
    limpios.sort(function(a, b) {
        return a.start - b.start || a.end - b.end;
    });
    var merged = [];
    limpios.forEach(function(curr) {
        if (merged.length === 0 || curr.start > merged[merged.length - 1].end) {
            merged.push({ start: curr.start, end: curr.end });
        } else if (curr.end > merged[merged.length - 1].end) {
            merged[merged.length - 1].end = curr.end;
        }
    });
    return merged;
}

/**
 * Obtiene la ventana activa (despierto -> hora habitual de dormir) en minutos del día
 * usando APP_STATE.sueno y Quests matutinas, con respaldo seguro 06:00–22:00 (16h = 960 min).
 */
function _obtenerVentanaActivaDiaCalendario(fechaStr) {
    var sueno = (window.APP_STATE && APP_STATE.sueno && typeof APP_STATE.sueno === 'object') ? APP_STATE.sueno : {};
    var fallbackMin = parseHoraAMinutos(sueno.horaDespertarFallback || '06:00');
    if (fallbackMin === null) fallbackMin = 360;

    var wakeMin = fallbackMin;
    if (sueno.modoReferencia !== 'manual' && window.APP_STATE && Array.isArray(APP_STATE.questsDiarios)) {
        var earliestQuest = null;
        APP_STATE.questsDiarios.forEach(function(q) {
            if (!q || q.tipoTiempo !== 'programada' || !q.horaActivacion) return;
            var qm = parseHoraAMinutos(String(q.horaActivacion).slice(0, 5));
            if (qm !== null && qm >= 240 && qm <= 690) {
                if (earliestQuest === null || qm < earliestQuest) earliestQuest = qm;
            }
        });
        if (earliestQuest !== null) wakeMin = earliestQuest;
    }

    wakeMin = Math.max(240, Math.min(720, wakeMin));
    var metaHoras = Math.min(12, Math.max(4, Number(sueno.metaHoras) || 8));
    var metaSuenoMin = Math.round(metaHoras * 60);
    var bedRaw = wakeMin + 1440 - metaSuenoMin;
    var bedMin = Math.min(1440, Math.max(wakeMin + 360, bedRaw));

    return {
        fecha: fechaStr || '',
        inicioMin: wakeMin,
        finMin: bedMin,
        horaInicio: formatearMinutosAHora(wakeMin),
        horaFin: bedMin >= 1440 ? '24:00' : formatearMinutosAHora(bedMin),
        capacidadMin: Math.max(240, bedMin - wakeMin),
        metaHorasSueno: metaHoras
    };
}

/**
 * Recolecta todos los bloques horarios comprometidos en una fecha concreta:
 * Eventos pendientes, turno Boom Solutions (08:00–16:30), Cronograma semanal (no flexible),
 * Quests diarias programadas y sesiones/cortes con hora explícita.
 */
function _obtenerBloquesOcupadosDiaCalendario(fechaStr, excludeId, opts) {
    opts = opts || {};
    var bloques = [];
    if (!fechaStr || fechaStr.length !== 10) return bloques;
    var hoyClave = opts.hoyClave || _obtenerClaveHoyCalendario();
    var diaIdx = obtenerIndiceDiaSemana(fechaStr);

    // 1. Eventos agendados pendientes
    obtenerEventosParaFecha(fechaStr).forEach(function(ev) {
        if (!ev || ev.completado) return;
        if (excludeId && String(ev.id) === String(excludeId)) return;
        if (typeof ev._startMin !== 'number' || typeof ev._endMinRaw !== 'number') return;
        var eEnd = Math.min(1440, ev._endMinRaw);
        if (eEnd > ev._startMin) {
            bloques.push({
                kind: 'evento',
                id: ev.id,
                titulo: ev.titulo || 'Evento',
                startMin: Math.max(0, ev._startMin),
                endMin: eEnd
            });
        }
    });

    // 2. Turno Boom Solutions (08:00–16:30) si corresponde, no está cumplido y no está en Vacaciones
    var enVacBoomDia = _esFechaEnVacacionesBoomCal(fechaStr);
    if (!enVacBoomDia) {
        var boomData = obtenerInfoBoomParaDiaCal(fechaStr, opts.mesCacheBoom);
        var bdi = boomData && boomData.diaInfo ? boomData.diaInfo : null;
        if (bdi && (bdi.tipo === 'laborable' || bdi.tipo === 'sabado_trabajo') && !bdi.cumplido) {
            bloques.push({
                kind: 'boom',
                id: 'BOOM-' + fechaStr,
                titulo: 'Turno Boom Solutions',
                tipoDiaBoom: bdi.tipo,
                startMin: 480,
                endMin: 990
            });
        }
    }

    // 3. Cronograma semanal base (omitir bloques flexibles o Boom en vacaciones)
    obtenerCronogramaParaDiaSemana(diaIdx).forEach(function(b) {
        if (!b || b.flexible) return;
        if (enVacBoomDia && _esBoomCronogramaBloque(b)) return;
        var rStart = parseHoraAMinutos(b.horaInicio);
        var rEnd = parseHoraAMinutos(b.horaFin);
        if (rStart === null || rEnd === null || rEnd <= rStart) return;
        bloques.push({
            kind: 'rutina',
            id: b.id || '',
            titulo: b.titulo || 'Rutina semanal',
            startMin: rStart,
            endMin: Math.min(1440, rEnd)
        });
    });

    // 4. Quests diarios con hora exacta programada (bloque ligero de 25 min mientras sigan pendientes)
    obtenerQuestsProgramadasParaFecha(fechaStr, hoyClave).forEach(function(q) {
        if (!q || q.completado || !q.hora) return;
        var qStart = parseHoraAMinutos(q.hora);
        if (qStart === null) return;
        var qDur = Math.max(15, parseInt(q.duracionMinutos, 10) || 25);
        bloques.push({
            kind: 'quest',
            id: q.id || '',
            titulo: q.titulo || 'Quest programada',
            startMin: qStart,
            endMin: Math.min(1440, qStart + qDur)
        });
    });

    // 5. Cortes o sesiones registradas explícitamente con hora en la fecha
    var cys = obtenerCortesYSesionesDiaCal(fechaStr);
    (cys.cortes || []).concat(cys.sesiones || []).forEach(function(cs) {
        if (!cs) return;
        var hRaw = cs.horaInicio || cs.hora || '';
        var csStart = parseHoraAMinutos(String(hRaw).slice(0, 5));
        if (csStart === null) return;
        var csDur = Math.max(20, parseInt(cs.duracionMinutos, 10) || 45);
        bloques.push({
            kind: 'labor_hora',
            id: cs.id || '',
            titulo: cs.clienteNombre || cs.alumnoNombre || cs.titulo || 'Sesión agendada',
            startMin: csStart,
            endMin: Math.min(1440, csStart + csDur)
        });
    });

    return bloques;
}

function _obtenerMinInicioEfectivoCalendario(fechaStr, ventanaInicioMin, opts) {
    opts = opts || {};
    var hoyClave = opts.hoyClave || _obtenerClaveHoyCalendario();
    if (!fechaStr || fechaStr < hoyClave) return 1440;
    if (fechaStr > hoyClave) return ventanaInicioMin;
    var nowMs = (typeof opts.nowMs === 'number' && !isNaN(opts.nowMs))
        ? opts.nowMs
        : (typeof window._MONARCA_CAL_NOW_TEST_MS === 'number' ? window._MONARCA_CAL_NOW_TEST_MS : Date.now());
    var dt = new Date(nowMs);
    var ahoraMin = dt.getHours() * 60 + dt.getMinutes();
    var slotAhora = Math.min(1440, Math.ceil((ahoraMin + 5) / 15) * 15);
    return Math.max(ventanaInicioMin, slotAhora);
}

/**
 * Analiza la ocupación total real de un día y determina si está Libre, Cargado o FULL,
 * además de enumerar todos los huecos continuos donde cabe el evento solicitado.
 */
function analizarDisponibilidadDiaCalendario(fechaStr, duracionMinutos, excludeId, opts) {
    opts = opts || {};
    var durReq = Math.max(5, parseInt(duracionMinutos, 10) || 60);
    var hoyClave = opts.hoyClave || _obtenerClaveHoyCalendario();
    var ventana = _obtenerVentanaActivaDiaCalendario(fechaStr);
    var bloques = _obtenerBloquesOcupadosDiaCalendario(fechaStr, excludeId, Object.assign({}, opts, { hoyClave: hoyClave }));

    // Intervalos fusionados sobre la ventana activa completa (para calcular carga real %)
    var intervalosVentana = [];
    var fuentes = { eventos: 0, boom: false, rutinas: 0, quests: 0, otros: 0 };
    bloques.forEach(function(b) {
        if (b.kind === 'evento') fuentes.eventos++;
        else if (b.kind === 'boom') fuentes.boom = true;
        else if (b.kind === 'rutina') fuentes.rutinas++;
        else if (b.kind === 'quest') fuentes.quests++;
        else fuentes.otros++;

        var s = Math.max(ventana.inicioMin, b.startMin);
        var e = Math.min(ventana.finMin, b.endMin);
        if (e > s) intervalosVentana.push({ start: s, end: e });
    });

    var fusionadosVentana = _fusionarIntervalosMinCalendario(intervalosVentana);
    var ocupadoMin = 0;
    fusionadosVentana.forEach(function(iv) { ocupadoMin += (iv.end - iv.start); });
    var pct = Math.min(100, Math.max(0, Math.round((ocupadoMin / ventana.capacidadMin) * 100)));

    // Calcular huecos continuos disponibles desde el inicio efectivo (para hoy omite horas ya pasadas)
    var esHoy = (fechaStr === hoyClave);
    var esPasado = Boolean(fechaStr && fechaStr < hoyClave);
    var minInicioEf = _obtenerMinInicioEfectivoCalendario(fechaStr, ventana.inicioMin, Object.assign({}, opts, { hoyClave: hoyClave }));

    var huecosTodos = [];
    if (!esPasado && minInicioEf < ventana.finMin) {
        var intervalosRest = [];
        fusionadosVentana.forEach(function(iv) {
            var s = Math.max(minInicioEf, iv.start);
            var e = Math.min(ventana.finMin, iv.end);
            if (e > s) intervalosRest.push({ start: s, end: e });
        });
        var cursor = minInicioEf;
        intervalosRest.forEach(function(iv) {
            if (iv.start > cursor) {
                var d = iv.start - cursor;
                if (d >= 5) {
                    huecosTodos.push({
                        startMin: cursor,
                        endMin: iv.start,
                        horaInicio: formatearMinutosAHora(cursor),
                        horaFin: formatearMinutosAHora(iv.start),
                        duracionMin: d
                    });
                }
            }
            if (iv.end > cursor) cursor = iv.end;
        });
        if (ventana.finMin > cursor) {
            var dFin = ventana.finMin - cursor;
            if (dFin >= 5) {
                huecosTodos.push({
                    startMin: cursor,
                    endMin: ventana.finMin,
                    horaInicio: formatearMinutosAHora(cursor),
                    horaFin: formatearMinutosAHora(ventana.finMin),
                    duracionMin: dFin
                });
            }
        }
    }

    var huecosQueCaben = huecosTodos.filter(function(h) { return h.duracionMin >= durReq; });
    var mayorHuecoMin = huecosTodos.reduce(function(m, h) { return Math.max(m, h.duracionMin); }, 0);
    var libreRestanteMin = huecosTodos.reduce(function(acc, h) { return acc + h.duracionMin; }, 0);
    var libreTotalMin = Math.max(0, ventana.capacidadMin - ocupadoMin);

    var cabeEvento = huecosQueCaben.length > 0;
    var saturadoPorCarga = pct >= 85;
    var estaFull = !esPasado && (saturadoPorCarga || !cabeEvento);

    var razonFull = '';
    if (estaFull) {
        if (saturadoPorCarga && !cabeEvento) razonFull = 'saturado_y_no_cabe';
        else if (saturadoPorCarga) razonFull = 'saturado';
        else razonFull = 'no_cabe';
    }

    var estado = 'libre';
    var etiquetaEstado = 'Libre';
    if (esPasado) {
        estado = 'pasado';
        etiquetaEstado = 'Pasado';
    } else if (estaFull) {
        estado = 'full';
        etiquetaEstado = 'Día Full';
    } else if (pct >= 65 || libreRestanteMin <= Math.max(90, Math.round(durReq * 1.5))) {
        estado = 'cargado';
        etiquetaEstado = 'Cargado';
    }

    return {
        fecha: fechaStr,
        esHoy: esHoy,
        esPasado: esPasado,
        duracionSolicitadaMin: durReq,
        ventana: ventana,
        bloques: bloques,
        intervalosFusionados: fusionadosVentana,
        ocupadoMin: ocupadoMin,
        libreTotalMin: libreTotalMin,
        libreRestanteMin: libreRestanteMin,
        porcentajeOcupacion: pct,
        huecosLibres: huecosQueCaben,
        huecosTodos: huecosTodos,
        mayorHuecoMin: mayorHuecoMin,
        cabeEvento: cabeEvento,
        estaFull: estaFull,
        razonFull: razonFull,
        estado: estado,
        etiquetaEstado: etiquetaEstado,
        resumenFuentes: fuentes
    };
}

/**
 * Busca los mejores espacios disponibles en los próximos días (y/o el mismo día si no está full)
 * para acomodar un evento de `duracionMinutos` sin choques horarios.
 */
function buscarMejoresEspaciosCalendario(fechaReferenciaStr, horaPreferidaStr, duracionMinutos, excludeId, opts) {
    opts = opts || {};
    var durReq = Math.max(5, parseInt(duracionMinutos, 10) || 60);
    var hoyClave = opts.hoyClave || _obtenerClaveHoyCalendario();
    var maxDias = Math.min(45, Math.max(3, parseInt(opts.maxDias, 10) || 21));
    var maxResultados = Math.min(12, Math.max(1, parseInt(opts.maxResultados, 10) || 6));
    var franja = String(opts.franja || 'todas');
    var inicioBusqueda = (fechaReferenciaStr && fechaReferenciaStr >= hoyClave) ? fechaReferenciaStr : hoyClave;
    var horaPrefMin = parseHoraAMinutos(horaPreferidaStr);

    var franjaMin = 0;
    var franjaMax = 1440;
    if (franja === 'manana') { franjaMin = 360; franjaMax = 720; }
    else if (franja === 'tarde') { franjaMin = 720; franjaMax = 1080; }
    else if (franja === 'noche') { franjaMin = 1080; franjaMax = 1410; }

    var candidatos = [];
    var vistos = {};
    var mesCacheBoom = opts.mesCacheBoom || {};

    for (var d = 0; d < maxDias; d++) {
        var fStr = sumarDiasAFechaStr(inicioBusqueda, d);
        var disp = analizarDisponibilidadDiaCalendario(fStr, durReq, excludeId, {
            hoyClave: hoyClave,
            nowMs: opts.nowMs,
            mesCacheBoom: mesCacheBoom
        });
        if (!disp || disp.esPasado || disp.huecosLibres.length === 0) continue;

        var esMismoDia = Boolean(fechaReferenciaStr && fStr === fechaReferenciaStr);
        var slotsEnDia = [];

        disp.huecosLibres.forEach(function(h) {
            var gStart = Math.max(h.startMin, franjaMin);
            var gEnd = Math.min(h.endMin, franjaMax);
            if ((gEnd - gStart) < durReq) return;

            var propuestos = [];
            if (horaPrefMin !== null && horaPrefMin >= gStart && (horaPrefMin + durReq) <= gEnd) {
                propuestos.push(horaPrefMin);
            }
            propuestos.push(gStart);

            propuestos.forEach(function(iniMin) {
                var finMin = iniMin + durReq;
                var hIniStr = formatearMinutosAHora(iniMin);
                var key = fStr + '|' + hIniStr;
                if (vistos[key]) return;
                vistos[key] = true;

                var mismaHora = (horaPrefMin !== null && iniMin === horaPrefMin);
                // Puntuación más baja = mejor recomendación
                var score = 0;
                // Priorizar días que NO están full (<=84%); solo recurrir a días full como último respaldo
                if (disp.estaFull) score += 5000;
                else if (disp.estado === 'cargado') score += 450;

                // Balancear proximidad temporal con carga: saltar días Full/Cargados y elegir el día Libre más próximo
                score += (d * 95);
                if (esMismoDia && !disp.estaFull) score -= 120;
                if (mismaHora) score -= 90;
                else if (horaPrefMin !== null) score += Math.round(Math.abs(iniMin - horaPrefMin) * 0.25);

                score += Math.round(disp.porcentajeOcupacion * 1.2);

                slotsEnDia.push({
                    fecha: fStr,
                    fechaLegible: formatearFechaLegibleCorta(fStr),
                    horaInicio: hIniStr,
                    horaFin: formatearMinutosAHora(finMin),
                    duracionMinutos: durReq,
                    esMismoDia: esMismoDia,
                    mismaHoraDeseada: mismaHora,
                    porcentajeOcupacionDia: disp.porcentajeOcupacion,
                    libreRestanteMinDia: disp.libreRestanteMin,
                    estadoDia: disp.estado,
                    diaFull: disp.estaFull,
                    score: score
                });
            });
        });

        // Guardar máximo 2 mejores opciones por día para ofrecer variedad real entre días
        slotsEnDia.sort(function(a, b) { return a.score - b.score || a.horaInicio.localeCompare(b.horaInicio); });
        for (var j = 0; j < Math.min(2, slotsEnDia.length); j++) {
            candidatos.push(slotsEnDia[j]);
        }
    }

    candidatos.sort(function(a, b) {
        return a.score - b.score || a.fecha.localeCompare(b.fecha) || a.horaInicio.localeCompare(b.horaInicio);
    });

    var noFull = candidatos.filter(function(c) { return !c.diaFull; });
    var poolFinal = noFull.length > 0 ? noFull : candidatos;
    return poolFinal.slice(0, maxResultados);
}

function detectarChoquesEvento(fechaStr, horaInicioStr, duracionMinutos, excludeId, opts) {
    var result = {
        eventosSolapados: [],
        rutinasDesplazadas: [],
        boomSolapado: null,
        fueraDeSueno: null,
        disponibilidadDia: null,
        tieneBloqueo: false
    };
    if (!fechaStr || !horaInicioStr) return result;

    var calc = calcularHoraFinDesdeDuracion(horaInicioStr, duracionMinutos, 'min');
    if (!calc) return result;
    var aStart = calc.startMin;
    var aEnd = calc.endMinRaw;

    // 1. Verificar choques contra otros Eventos pendientes en la misma fecha
    obtenerEventosParaFecha(fechaStr).forEach(function(ev) {
        if (!ev || ev.completado) return;
        if (excludeId && String(ev.id) === String(excludeId)) return;
        if (typeof ev._startMin !== 'number' || typeof ev._endMinRaw !== 'number') return;
        if (intervalosSolapan(aStart, aEnd, ev._startMin, ev._endMinRaw)) {
            result.eventosSolapados.push(ev);
        }
    });

    // 2. Verificar superposición informativa contra Cronograma Semanal de ese día
    var enVacBoomEv = _esFechaEnVacacionesBoomCal(fechaStr);
    var diaIdx = obtenerIndiceDiaSemana(fechaStr);
    obtenerCronogramaParaDiaSemana(diaIdx).forEach(function(b) {
        if (!b || b.flexible) return;
        if (enVacBoomEv && _esBoomCronogramaBloque(b)) return;
        var rStart = parseHoraAMinutos(b.horaInicio);
        var rEnd = parseHoraAMinutos(b.horaFin);
        if (rStart === null || rEnd === null || rEnd <= rStart) return;
        if (intervalosSolapan(aStart, aEnd, rStart, rEnd)) {
            result.rutinasDesplazadas.push(b);
        }
    });

    // 3. Verificar choque contra turno Boom Solutions (08:00–16:30) si no está en Vacaciones
    if (!enVacBoomEv) {
        var boomData = obtenerInfoBoomParaDiaCal(fechaStr);
        var bdi = boomData && boomData.diaInfo ? boomData.diaInfo : null;
        if (bdi && (bdi.tipo === 'laborable' || bdi.tipo === 'sabado_trabajo') && !bdi.cumplido) {
            if (intervalosSolapan(aStart, aEnd, 480, 990)) {
                result.boomSolapado = {
                    titulo: 'Turno Boom Solutions',
                    horaInicio: '08:00',
                    horaFin: '16:30',
                    tipo: bdi.tipo
                };
            }
        }
    }

    // 4. Evaluar carga total del día y ventana de descanso/sueño
    var disp = analizarDisponibilidadDiaCalendario(fechaStr, calc.duracionMinutos, excludeId, opts);
    result.disponibilidadDia = disp;
    if (disp && disp.ventana) {
        if (aStart < disp.ventana.inicioMin || aEnd > disp.ventana.finMin) {
            result.fueraDeSueno = {
                horaDespertar: disp.ventana.horaInicio,
                horaDormir: disp.ventana.horaFin
            };
        }
    }

    result.tieneBloqueo = Boolean(
        result.eventosSolapados.length > 0 ||
        result.boomSolapado ||
        (disp && disp.estaFull)
    );

    return result;
}

// ==========================================================================
// NAVEGACIÓN PRINCIPAL DEL MÓDULO CALENDARIO
// ==========================================================================

function cambiarSeccionCalendario(seccion) {
    CALENDARIO_ESTADO.seccionActiva = seccion || 'mes';
    renderizarCalendario();
}

function seleccionarOtroMesDia(anioVal, mesVal, diaVal) {
    CALENDARIO_ESTADO.anio = anioVal;
    CALENDARIO_ESTADO.mes = mesVal;
    CALENDARIO_ESTADO.diaSeleccionado = diaVal;
    renderizarCalendario();
}

function seleccionarDiaCalendario(dia) {
    CALENDARIO_ESTADO.diaSeleccionado = dia;
    renderizarCalendario();
}

function cambiarMesCalendario(delta) {
    CALENDARIO_ESTADO.mes += delta;
    if (CALENDARIO_ESTADO.mes < 0) {
        CALENDARIO_ESTADO.mes = 11;
        CALENDARIO_ESTADO.anio--;
    } else if (CALENDARIO_ESTADO.mes > 11) {
        CALENDARIO_ESTADO.mes = 0;
        CALENDARIO_ESTADO.anio++;
    }
    var maxDias = new Date(CALENDARIO_ESTADO.anio, CALENDARIO_ESTADO.mes + 1, 0).getDate();
    if (CALENDARIO_ESTADO.diaSeleccionado > maxDias) {
        CALENDARIO_ESTADO.diaSeleccionado = maxDias;
    }
    renderizarCalendario();
}

function cambiarSemanaCalendario(deltaSemanas) {
    var claveActual = formatearClaveFecha(CALENDARIO_ESTADO.anio, CALENDARIO_ESTADO.mes, CALENDARIO_ESTADO.diaSeleccionado);
    var nuevaClave = sumarDiasAFechaStr(claveActual, deltaSemanas * 7);
    var f = parsearClaveFechaLocal(nuevaClave);
    if (f) {
        CALENDARIO_ESTADO.anio = f.getFullYear();
        CALENDARIO_ESTADO.mes = f.getMonth();
        CALENDARIO_ESTADO.diaSeleccionado = f.getDate();
    }
    renderizarCalendario();
}

function irAHoyCalendario() {
    var hoy = new Date();
    CALENDARIO_ESTADO.anio = hoy.getFullYear();
    CALENDARIO_ESTADO.mes = hoy.getMonth();
    CALENDARIO_ESTADO.diaSeleccionado = hoy.getDate();
    renderizarCalendario();
}

// ==========================================================================
// EXTRACTORES UNIFICADOS (LABORES, QUESTS DIARIOS, PERSONAS, FINANZAS)
// ==========================================================================

function obtenerInfoBoomParaDiaCal(fechaStr, mesCacheBoom) {
    if (!fechaStr || fechaStr.length < 10) return null;
    var mesClave = fechaStr.slice(0, 7);
    var estadoMes = (mesCacheBoom && mesCacheBoom[mesClave])
        ? mesCacheBoom[mesClave]
        : (typeof obtenerEstadoMesBoomParaCalendario === 'function' ? obtenerEstadoMesBoomParaCalendario(mesClave) : null);
    if (!estadoMes || !estadoMes.planMes) {
        var bm = window.APP_STATE && APP_STATE.subappBoom;
        if (bm && bm.planificaciones && bm.planificaciones[mesClave]) {
            estadoMes = { planMes: bm.planificaciones[mesClave], config: bm.config || {} };
        }
    }
    if (!estadoMes || !estadoMes.planMes) return null;
    if (mesCacheBoom) mesCacheBoom[mesClave] = estadoMes;

    var planMes = estadoMes.planMes;
    var cfg = estadoMes.config || {};
    var diaInfo = (planMes.dias && planMes.dias[fechaStr]) ? planMes.dias[fechaStr] : null;

    var diaNum = parseInt(fechaStr.slice(8, 10), 10);
    var totalDiasMes = new Date(parseInt(fechaStr.slice(0, 4), 10), parseInt(fechaStr.slice(5, 7), 10), 0).getDate();
    var diaPagoQ2 = Math.min(30, totalDiasMes);
    var pagoBoom = null;
    var cobrados = planMes.pagosCobrados || {};
    if (diaNum === 3) {
        pagoBoom = { tipo: 'bono3', titulo: 'Bono Mensual Boom', monto: Number(cfg.bonoDia3) || 40, cobrado: !!cobrados.bono3 };
    } else if (diaNum === 15) {
        pagoBoom = { tipo: 'quincena1', titulo: 'Sueldo Quincena 1 Boom', monto: Number(cfg.sueldoQuincena1) || 205, cobrado: !!cobrados.quincena1 };
    } else if (diaNum === diaPagoQ2) {
        pagoBoom = { tipo: 'quincena2', titulo: 'Sueldo Quincena 2 Boom', monto: Number(cfg.sueldoQuincena2) || 205, cobrado: !!cobrados.quincena2 };
    }

    return {
        mesClave: mesClave,
        diaInfo: diaInfo,
        pagoBoom: pagoBoom,
        enVacaciones: _esFechaEnVacacionesBoomCal(fechaStr)
    };
}

function obtenerCortesYSesionesDiaCal(fechaStr) {
    var cortes = [];
    var sesiones = [];
    var registrosExtra = [];
    var st = window.APP_STATE || {};

    if (st.subappBarberia && Array.isArray(st.subappBarberia.cortes)) {
        cortes = st.subappBarberia.cortes.filter(function(c) {
            return String(c.fecha || '').slice(0, 10) === fechaStr;
        });
    }
    if (st.subappTrainer && Array.isArray(st.subappTrainer.sesiones)) {
        sesiones = st.subappTrainer.sesiones.filter(function(s) {
            return String(s.fecha || '').slice(0, 10) === fechaStr;
        });
    }
    if (Array.isArray(st.registrosLabores)) {
        var idBoomDia = 'REG-BOOM-' + fechaStr;
        registrosExtra = st.registrosLabores.filter(function(r) {
            return String(r.fecha || '').slice(0, 10) === fechaStr && r.id !== idBoomDia;
        });
    }

    return {
        cortes: cortes,
        sesiones: sesiones,
        registrosExtra: registrosExtra
    };
}

function obtenerQuestsProgramadasParaFecha(fechaStr, hoyClave) {
    var quests = (window.APP_STATE && Array.isArray(APP_STATE.questsDiarios)) ? APP_STATE.questsDiarios : [];
    var esHoy = (fechaStr === hoyClave);
    var result = [];
    quests.forEach(function(q) {
        if (!q || q.tipoTiempo !== 'programada' || !q.horaActivacion) return;
        var mHora = String(q.horaActivacion).trim().slice(0, 5);
        if (!/^\d{2}:\d{2}$/.test(mHora)) return;
        var completadoEnFecha = false;
        if (q.estado === 'completada') {
            if (q.ultimaActivacionFecha === fechaStr) completadoEnFecha = true;
            else if (esHoy && (!q.ultimaActivacionFecha || q.ultimaActivacionFecha === hoyClave)) completadoEnFecha = true;
        }
        result.push({
            id: q.id,
            titulo: q.titulo || 'Quest Diaria',
            hora: mHora,
            atributo: q.atributo || 'FUE',
            xp: Number(q.xp) || 0,
            completado: completadoEnFecha,
            pendienteActiva: q.estado === 'pendiente'
        });
    });
    result.sort(function(a, b) {
        return a.hora.localeCompare(b.hora) || a.titulo.localeCompare(b.titulo);
    });
    return result;
}

function obtenerPersonasAgendadasParaFecha(fechaStr) {
    var personas = obtenerPersonasDisponibles();
    return personas.filter(function(p) {
        return String(p.fechaObjetivo || '').slice(0, 10) === fechaStr;
    });
}

function construirFinanzasMesCacheCal(anio, mes) {
    if (typeof resolverOcurrenciasFinanzasMes === 'function' && window.APP_STATE && APP_STATE.finanzas) {
        return resolverOcurrenciasFinanzasMes(APP_STATE.finanzas, anio, mes);
    }
    return null;
}

function obtenerFinanzasUnificadasParaDia(anio, mes, diaSel, fechaStr, cacheMesOpt) {
    var entradas = [];
    var fin = window.APP_STATE && APP_STATE.finanzas;
    var cache = cacheMesOpt || construirFinanzasMesCacheCal(anio, mes);

    if (cache && cache.diasMap && cache.diasMap[fechaStr]) {
        var bucket = cache.diasMap[fechaStr];
        (bucket.cobros || []).forEach(function(c) {
            entradas.push({
                clase: 'cobro',
                tipo: c.categoriaTxt || 'Cobro',
                titulo: c.titulo,
                monto: Number(c.monto) || 0,
                completado: !!c.completado,
                vencida: !!c.vencida,
                icon: c.icono || '💰'
            });
        });
        (bucket.pagos || []).forEach(function(p) {
            entradas.push({
                clase: 'pago',
                tipo: p.categoriaTxt || (p.origen === 'deuda_cuota' ? 'Cuota Deuda' : 'Pago'),
                titulo: p.titulo,
                monto: Number(p.monto) || 0,
                completado: !!p.completado,
                vencida: !!p.vencida,
                icon: p.icono || '💳'
            });
        });
    } else if (fin) {
        (fin.ingresos || []).forEach(function(i) {
            if (Number(i.dia) === diaSel) {
                entradas.push({ clase: 'cobro', tipo: 'Ingreso', titulo: i.fuente || i.descripcion || 'Ingreso', monto: Number(i.monto) || 0, completado: !!i.cobrado, icon: '💰' });
            }
        });
        (fin.gastos || []).forEach(function(g) {
            if (Number(g.dia) === diaSel) {
                entradas.push({ clase: 'pago', tipo: 'Gasto', titulo: g.concepto || 'Gasto', monto: Number(g.monto) || 0, completado: !!g.pagado, icon: '💸' });
            }
        });
        (fin.deudas || []).forEach(function(deu) {
            if (Number(deu.dia) === diaSel) {
                entradas.push({ clase: 'pago', tipo: 'Deuda', titulo: 'Vencimiento: ' + deu.nombre, monto: Number(deu.montoCuota || deu.montoTotal) || 0, completado: !!deu.pagada, icon: '💳' });
            }
        });
    }

    if (fin && Array.isArray(fin.planificacionCompras)) {
        fin.planificacionCompras.forEach(function(comp) {
            if (String(comp.fechaLimite || '').slice(0, 10) === fechaStr) {
                entradas.push({
                    clase: 'compra',
                    tipo: 'Meta Compra',
                    titulo: comp.titulo || 'Compra Planeada',
                    monto: Number(comp.montoTotal || comp.precioTotal || comp.montoEstimado) || 0,
                    completado: !!comp.comprado,
                    icon: comp.icono || '🛒'
                });
            }
        });
    }

    return entradas;
}

function irAFechaEnCalendario(fechaStr, seccionOpcional, capaOpcional) {
    var f = parsearClaveFechaLocal(fechaStr);
    if (f) {
        CALENDARIO_ESTADO.anio = f.getFullYear();
        CALENDARIO_ESTADO.mes = f.getMonth();
        CALENDARIO_ESTADO.diaSeleccionado = f.getDate();
    }
    if (capaOpcional) {
        CALENDARIO_ESTADO.filtroCapa = capaOpcional;
    }
    if (seccionOpcional) {
        CALENDARIO_ESTADO.seccionActiva = seccionOpcional;
    } else if (CALENDARIO_ESTADO.seccionActiva !== 'mes' && CALENDARIO_ESTADO.seccionActiva !== 'semana') {
        CALENDARIO_ESTADO.seccionActiva = 'mes';
    }
    if (window.VISTA_ACTUAL !== 'vista-calendario' && typeof cambiarVista === 'function') {
        cambiarVista('vista-calendario');
    } else {
        renderizarCalendario();
    }
}

// ==========================================================================
// RENDERIZADOR PRINCIPAL DEL CALENDARIO INTEGRAL
// ==========================================================================

function renderizarCalendario() {
    var cont = document.getElementById('contenedor-calendario');
    if (!cont) return;

    if (!window.APP_STATE) window.APP_STATE = {};
    if (!Array.isArray(APP_STATE.calendario)) APP_STATE.calendario = [];
    if (!Array.isArray(APP_STATE.cronogramaSemanal)) APP_STATE.cronogramaSemanal = [];
    if (!Array.isArray(APP_STATE.agendaPersonas)) APP_STATE.agendaPersonas = [];
    if (!Array.isArray(APP_STATE.gruposPersonas)) APP_STATE.gruposPersonas = [];
    sanitizarAutomatizacionesCalendario();

    var todosItems = obtenerItemsCalendarioNormalizados();
    var recPendCount = todosItems.filter(function(i) { return i.tipo === 'recordatorio' && !i.completado; }).length;
    var hoyClave = (typeof obtenerClaveFechaLocal === 'function')
        ? obtenerClaveFechaLocal()
        : formatearClaveFecha(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    var evProxCount = todosItems.filter(function(i) { return i.tipo === 'evento' && i.fecha >= hoyClave && !i.completado; }).length;
    var destCount = todosItems.filter(function(i) { return i.tipo === 'destacado'; }).length;
    var croCount = APP_STATE.cronogramaSemanal.length;

    var sec = CALENDARIO_ESTADO.seccionActiva || 'mes';
    var capa = CALENDARIO_ESTADO.filtroCapa || 'todas';
    var claveSel = formatearClaveFecha(CALENDARIO_ESTADO.anio, CALENDARIO_ESTADO.mes, CALENDARIO_ESTADO.diaSeleccionado);

    var silBannerHtml = '';
    var silInfo = typeof obtenerInfoBannerSilencioCal === 'function' ? obtenerInfoBannerSilencioCal(hoyClave) : null;
    if (silInfo && silInfo.activo) {
        silBannerHtml = '<div class="cal-active-silence-banner">' +
            '<div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">' +
                '<span class="cal-silence-pulse-dot">' + (silInfo.modo === 'vibrate' ? '📳' : '🔇') + '</span>' +
                '<div style="min-width:0;">' +
                    '<div style="font-size:12.5px; font-weight:800; color:#f8fafc;">Modo Enfoque Activo · ' + calEscHtml(silInfo.titulo) + '</div>' +
                    '<div style="font-size:11px; color:#c4b5fd;">' + (silInfo.esNativo ? (silInfo.modo === 'vibrate' ? 'Vibración automática' : 'Silencio total automático') : 'Bloque con silencio automático') + (silInfo.hastaStr ? (' hasta las ' + calEscHtml(silInfo.hastaStr)) : '') + '</div>' +
                '</div>' +
            '</div>' +
            (silInfo.esNativo ? '<button type="button" class="cal-mini-link-btn" style="background:rgba(16,185,129,0.18); border-color:rgba(16,185,129,0.4); color:#6ee7b7;" onclick="restaurarSonidoSistemaMonarca()">🔊 Restaurar sonido</button>' : '') +
        '</div>';
    }

    var vacBoomAct = _esFechaEnVacacionesBoomCal(hoyClave);
    var soloAvisosSil = Boolean(APP_STATE.subappBoom && APP_STATE.subappBoom.config && APP_STATE.subappBoom.config.avisosBoomSilenciados);
    var vacCfgCal = (APP_STATE.subappBoom && APP_STATE.subappBoom.config) || {};
    var vacBannerHtml = '';
    if (vacBoomAct || soloAvisosSil) {
        vacBannerHtml = '<div class="cal-vacation-card" style="margin-bottom:10px;">' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:12.5px; font-weight:800; color:#fde68a;">' + (vacBoomAct ? ('🏖️ Vacaciones Boom Solutions Activas' + (vacCfgCal.vacacionesHasta ? (' (hasta ' + calEscHtml(vacCfgCal.vacacionesHasta) + ')') : '')) : '🔇 Avisos y Voz de Boom Silenciados') + '</div>' +
                '<div style="font-size:11px; color:#cbd5e1; margin-top:2px;">' + (vacBoomAct ? 'Los turnos 08:00–16:30, choques y notificaciones por voz de Boom están deshabilitados.' : 'Tu turno sigue en el horario, pero los avisos y anuncios por voz de Boom no sonarán.') + '</div>' +
            '</div>' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                '<button type="button" class="cal-mini-link-btn" style="background:rgba(16,185,129,0.18); border-color:rgba(16,185,129,0.4); color:#6ee7b7;" onclick="' + (vacBoomAct ? 'toggleVacacionesBoomCalendario(false)' : 'toggleVacacionesBoomCalendario(false, { soloAvisos: true })') + '">▶️ Reanudar</button>' +
                '<button type="button" class="cal-mini-link-btn" onclick="detenerVozYAlertasCalendario(true)" title="Detener cualquier voz o tono en curso">⏹️ Silenciar ahora</button>' +
            '</div>' +
        '</div>';
    }

    var html = silBannerHtml + vacBannerHtml + '<div class="card cal-shell-card" style="margin-bottom: 18px;">' +
        '<div class="cal-module-header">' +
            '<div style="display:flex; align-items:center; gap:12px;">' +
                '<div class="cal-hero-icon">📅</div>' +
                '<div>' +
                    '<h2 style="margin:0; font-size:19px; font-weight:800; color:#f8fafc; letter-spacing:-0.3px;">Calendario & Agenda Unificada</h2>' +
                    '<p style="margin:2px 0 0 0; font-size:12px; color:#94a3b8;">Recordatorios, Eventos, Labores (Boom, Barbería, Trainer), Quests Diarios, Personas y Finanzas en un solo lugar.</p>' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">' +
                '<button type="button" class="cal-vacation-chip ' + (vacBoomAct ? 'is-active' : '') + '" onclick="toggleVacacionesBoomCalendario()" title="Activa o desactiva Vacaciones Boom Solutions (pausa turnos y avisos por voz)">' + (vacBoomAct ? '🏖️ En Vacaciones (Activas)' : '🏖️ Vacaciones Boom') + '</button>' +
                '<button type="button" class="btn-system" style="padding: 9px 16px; margin: 0; font-size: 13px;" onclick="abrirModalNuevoEvento(\'' + claveSel + '\')">+ Programar en Calendario</button>' +
            '</div>' +
        '</div>' +

        '<div class="cal-section-tabs" role="tablist">' +
            '<button type="button" class="cal-section-tab ' + (sec === 'mes' ? 'active' : '') + '" onclick="cambiarSeccionCalendario(\'mes\')">📅 Mes</button>' +
            '<button type="button" class="cal-section-tab ' + (sec === 'semana' ? 'active' : '') + '" onclick="cambiarSeccionCalendario(\'semana\')">🗓️ Semana (Horarios)</button>' +
            '<button type="button" class="cal-section-tab ' + (sec === 'recordatorios' ? 'active' : '') + '" onclick="cambiarSeccionCalendario(\'recordatorios\')">🔔 Recordatorios' + (recPendCount > 0 ? '<span class="cal-tab-count">' + recPendCount + '</span>' : '') + '</button>' +
            '<button type="button" class="cal-section-tab ' + (sec === 'eventos' ? 'active' : '') + '" onclick="cambiarSeccionCalendario(\'eventos\')">📆 Eventos' + (evProxCount > 0 ? '<span class="cal-tab-count">' + evProxCount + '</span>' : '') + '</button>' +
            '<button type="button" class="cal-section-tab ' + (sec === 'destacados' ? 'active' : '') + '" onclick="cambiarSeccionCalendario(\'destacados\')">⭐ Días Destacados' + (destCount > 0 ? '<span class="cal-tab-count">' + destCount + '</span>' : '') + '</button>' +
            '<button type="button" class="cal-section-tab ' + (sec === 'cronograma' ? 'active' : '') + '" onclick="cambiarSeccionCalendario(\'cronograma\')">🕒 Cronograma' + (croCount > 0 ? '<span class="cal-tab-count">' + croCount + '</span>' : '') + '</button>' +
        '</div>' +

        ((sec === 'mes' || sec === 'semana') ? (
        '<div class="cal-layer-filters" role="group" aria-label="Filtrar capas del calendario">' +
            '<span class="cal-layer-label">Capas:</span>' +
            '<button type="button" class="cal-layer-pill ' + (capa === 'todas' ? 'active' : '') + '" onclick="cambiarFiltroCapaCalendario(\'todas\')">🌐 Todas</button>' +
            '<button type="button" class="cal-layer-pill ' + (capa === 'personal' ? 'active' : '') + '" onclick="cambiarFiltroCapaCalendario(\'personal\')">👤 Personal & Rutina</button>' +
            '<button type="button" class="cal-layer-pill ' + (capa === 'labores' ? 'active' : '') + '" onclick="cambiarFiltroCapaCalendario(\'labores\')">💼 Labores</button>' +
            '<button type="button" class="cal-layer-pill ' + (capa === 'quests' ? 'active' : '') + '" onclick="cambiarFiltroCapaCalendario(\'quests\')">⚔️ Quests</button>' +
            '<button type="button" class="cal-layer-pill ' + (capa === 'finanzas' ? 'active' : '') + '" onclick="cambiarFiltroCapaCalendario(\'finanzas\')">💰 Finanzas</button>' +
        '</div>'
        ) : '') +
    '</div>';

    if (sec === 'mes') {
        html += renderizarVistaMesCalendario(claveSel, hoyClave);
    } else if (sec === 'semana') {
        html += renderizarVistaSemanaCalendario(claveSel, hoyClave);
    } else if (sec === 'recordatorios') {
        html += renderizarApartadoRecordatorios(hoyClave);
    } else if (sec === 'eventos') {
        html += renderizarApartadoEventos(hoyClave);
    } else if (sec === 'destacados') {
        html += renderizarApartadoDestacados(hoyClave);
    } else if (sec === 'cronograma') {
        html += renderizarApartadoCronograma();
    }

    cont.innerHTML = html;

    // En la vista semanal horaria, enfocar el scroll cerca de las 06:00 si es la carga inicial
    if (sec === 'semana') {
        var wrap = document.getElementById('cal-weekly-scroll-area');
        if (wrap && !wrap.dataset.scrolled) {
            wrap.scrollTop = 6 * 56; // 06:00 AM (56px/hora)
            wrap.dataset.scrolled = '1';
        }
    }
}

// ==========================================================================
// VISTA 1: CALENDARIO MENSUAL + DETALLE DEL DÍA SELECCIONADO
// ==========================================================================

function renderizarVistaMesCalendario(claveFechaSel, hoyClave) {
    var anio = CALENDARIO_ESTADO.anio;
    var mes = CALENDARIO_ESTADO.mes;
    var diaSel = CALENDARIO_ESTADO.diaSeleccionado;
    var capa = CALENDARIO_ESTADO.filtroCapa || 'todas';
    var mostrarPersonal = capaCalendarioVisible('personal');
    var mostrarLabores = capaCalendarioVisible('labores');
    var mostrarQuests = capaCalendarioVisible('quests');
    var mostrarFinanzas = capaCalendarioVisible('finanzas');

    var finMesCache = construirFinanzasMesCacheCal(anio, mes);
    var boomMesCache = {};

    var primerDiaMes = new Date(anio, mes, 1);
    var totalDiasMes = new Date(anio, mes + 1, 0).getDate();
    var diaSemanaInicio = (primerDiaMes.getDay() + 6) % 7;

    var html = '<div class="card cal-month-card" style="margin-bottom: 18px;">' +
        '<div class="calendar-top-bar">' +
            '<div class="calendar-nav-controls">' +
                '<button type="button" class="calendar-nav-btn" onclick="cambiarMesCalendario(-1)" title="Mes anterior">&#10094;</button>' +
                '<div class="calendar-title-display">' + MESES_NOMBRES[mes] + ' ' + anio + '</div>' +
                '<button type="button" class="calendar-nav-btn" onclick="cambiarMesCalendario(1)" title="Mes siguiente">&#10095;</button>' +
                '<button type="button" class="calendar-btn-today" onclick="irAHoyCalendario()" style="margin-left: 6px;">Hoy</button>' +
            '</div>' +
            '<button type="button" class="btn-sync-action btn-sync-light" onclick="cambiarSeccionCalendario(\'semana\')" style="font-size: 12px;">🗓️ Ver Cuadrícula Horaria</button>' +
        '</div>' +
        '<div class="calendar-weekdays-row">' +
            '<div class="calendar-weekday-cell">Lun</div><div class="calendar-weekday-cell">Mar</div><div class="calendar-weekday-cell">Mié</div>' +
            '<div class="calendar-weekday-cell">Jue</div><div class="calendar-weekday-cell">Vie</div><div class="calendar-weekday-cell">Sáb</div><div class="calendar-weekday-cell">Dom</div>' +
        '</div>' +
        '<div class="calendar-grid-cells">';

    var diasMesAnterior = new Date(anio, mes, 0).getDate();
    for (var p = diaSemanaInicio - 1; p >= 0; p--) {
        var prevDia = diasMesAnterior - p;
        var prevMesIdx = mes === 0 ? 11 : mes - 1;
        var prevAnioVal = mes === 0 ? anio - 1 : anio;
        html += '<div class="calendar-day-cell other-month" onclick="seleccionarOtroMesDia(' + prevAnioVal + ', ' + prevMesIdx + ', ' + prevDia + ')">' +
            '<span class="calendar-day-num">' + prevDia + '</span>' +
        '</div>';
    }

    for (var d = 1; d <= totalDiasMes; d++) {
        var claveFecha = formatearClaveFecha(anio, mes, d);
        var esHoy = (claveFecha === hoyClave);
        var esSeleccionado = (d === diaSel);

        var destacadosDia = mostrarPersonal ? obtenerDestacadosParaFecha(claveFecha) : [];
        var rawRecDia = obtenerRecordatoriosParaFecha(claveFecha);
        var rawEvDia = obtenerEventosParaFecha(claveFecha);
        var recordatoriosDia = (capa === 'labores')
            ? rawRecDia.filter(function(r) { return !!r.laborId; })
            : (mostrarPersonal ? rawRecDia : []);
        var eventosDia = (capa === 'labores')
            ? rawEvDia.filter(function(e) { return !!e.laborId; })
            : (mostrarPersonal ? rawEvDia : []);

        var diaIdx = obtenerIndiceDiaSemana(claveFecha);
        var rutinaDiaCount = mostrarPersonal ? obtenerCronogramaParaDiaSemana(diaIdx).length : 0;

        var boomInfo = (mostrarLabores || mostrarFinanzas) ? obtenerInfoBoomParaDiaCal(claveFecha, boomMesCache) : null;
        var csDia = mostrarLabores ? obtenerCortesYSesionesDiaCal(claveFecha) : { cortes: [], sesiones: [], registrosExtra: [] };
        var questsDia = mostrarQuests ? obtenerQuestsProgramadasParaFecha(claveFecha, hoyClave) : [];
        var personasDia = mostrarPersonal ? obtenerPersonasAgendadasParaFecha(claveFecha) : [];
        var finanzasDia = mostrarFinanzas ? obtenerFinanzasUnificadasParaDia(anio, mes, d, claveFecha, finMesCache) : [];

        var hasLaborDot = mostrarLabores && (
            (boomInfo && !boomInfo.enVacaciones && boomInfo.diaInfo && boomInfo.diaInfo.tipo !== 'domingo_libre') ||
            csDia.cortes.length > 0 ||
            csDia.sesiones.length > 0 ||
            csDia.registrosExtra.length > 0 ||
            (capa === 'labores' && (eventosDia.length > 0 || recordatoriosDia.length > 0))
        );
        var hasFinanceDot = mostrarFinanzas && (finanzasDia.length > 0 || !!(boomInfo && boomInfo.pagoBoom));

        var regDia = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[claveFecha]) ? APP_STATE.registroDiarioCalendario[claveFecha] : null;
        if (!regDia && esHoy && typeof calcularMetricasPurasSinActualizar === 'function') {
            regDia = calcularMetricasPurasSinActualizar();
        }
        var pctGeneral = regDia ? Math.round(Number(regDia.general) || 0) : 0;
        var badgeClass = 'badge-cero';
        if (pctGeneral >= 75) badgeClass = 'badge-alto';
        else if (pctGeneral >= 35) badgeClass = 'badge-medio';
        else if (pctGeneral > 0) badgeClass = 'badge-leve';

        var classes = 'calendar-day-cell';
        if (esHoy) classes += ' is-today';
        if (esSeleccionado) classes += ' is-selected';
        if (destacadosDia.length > 0) classes += ' is-destacado';

        var recPend = recordatoriosDia.filter(function(r) { return !r.completado; }).length;
        var destMini = destacadosDia.length > 0
            ? '<div class="cal-cell-dest-pill" title="' + calEscHtml(destacadosDia[0].titulo) + '">⭐ ' + calEscHtml(destacadosDia[0].titulo) + '</div>'
            : '';

        var laborMini = '';
        if (mostrarLabores) {
            if (boomInfo && boomInfo.diaInfo && boomInfo.diaInfo.tipo !== 'domingo_libre') {
                var bd = boomInfo.diaInfo;
                if (boomInfo.enVacaciones) laborMini = '<div class="cal-cell-labor-tag is-free" title="Boom Solutions: En Vacaciones">🏖️ Vac</div>';
                else if (bd.cumplido) laborMini = '<div class="cal-cell-labor-tag is-done" title="Boom Solutions: Jornada 8h cumplida">✓ 8h</div>';
                else if (bd.tipo === 'sabado_libre') laborMini = '<div class="cal-cell-labor-tag is-free" title="Boom Solutions: Sábado libre">🏖️ Lib</div>';
                else if (bd.tipo === 'sabado_trabajo') laborMini = '<div class="cal-cell-labor-tag is-sab" title="Boom Solutions: Sábado de trabajo 8h">⚡ 8h</div>';
                else laborMini = '<div class="cal-cell-labor-tag is-work" title="Boom Solutions: Turno 8:00–16:30">💼 8h</div>';
            } else if (csDia.cortes.length > 0) {
                laborMini = '<div class="cal-cell-labor-tag is-barber" title="Barbería: ' + csDia.cortes.length + ' corte(s)">💈 ×' + csDia.cortes.length + '</div>';
            } else if (csDia.sesiones.length > 0) {
                laborMini = '<div class="cal-cell-labor-tag is-trainer" title="Trainer: ' + csDia.sesiones.length + ' sesión(es)">🏋️ ×' + csDia.sesiones.length + '</div>';
            }
        }

        html += '<div class="' + classes + '" onclick="seleccionarDiaCalendario(' + d + ')">' +
            '<span class="calendar-day-num">' + d + '</span>' +
            '<span class="calendar-wear-badge ' + badgeClass + '">' + pctGeneral + '%</span>' +
            destMini +
            laborMini +
            '<div class="calendar-dots-container">' +
                (eventosDia.length > 0 ? '<span class="calendar-dot dot-event" title="' + eventosDia.length + ' evento(s)"></span>' : '') +
                (recPend > 0 ? '<span class="calendar-dot dot-reminder" title="' + recPend + ' recordatorio(s) pendiente(s)"></span>' : '') +
                (destacadosDia.length > 0 ? '<span class="calendar-dot dot-destacado" title="Día destacado"></span>' : '') +
                (rutinaDiaCount > 0 ? '<span class="calendar-dot dot-routine" title="' + rutinaDiaCount + ' bloque(s) de rutina semanal"></span>' : '') +
                (hasLaborDot ? '<span class="calendar-dot dot-labor" title="Labores / Jornada"></span>' : '') +
                (questsDia.length > 0 ? '<span class="calendar-dot dot-quest" title="' + questsDia.length + ' Quest(s) programada(s)"></span>' : '') +
                (personasDia.length > 0 ? '<span class="calendar-dot dot-persona" title="' + personasDia.length + ' Persona(s) agendada(s)"></span>' : '') +
                (hasFinanceDot ? '<span class="calendar-dot dot-finance" title="Movimiento financiero"></span>' : '') +
            '</div>' +
        '</div>';
    }

    var celdasUsadas = diaSemanaInicio + totalDiasMes;
    var celdasRestantes = (7 - (celdasUsadas % 7)) % 7;
    for (var n = 1; n <= celdasRestantes; n++) {
        var nextMesIdx = mes === 11 ? 0 : mes + 1;
        var nextAnioVal = mes === 11 ? anio + 1 : anio;
        html += '<div class="calendar-day-cell other-month" onclick="seleccionarOtroMesDia(' + nextAnioVal + ', ' + nextMesIdx + ', ' + n + ')">' +
            '<span class="calendar-day-num">' + n + '</span>' +
        '</div>';
    }

    html += '</div>' +
        '<div class="calendar-legend-bar">' +
            '<div class="calendar-legend-item"><span class="calendar-dot dot-event"></span><span>Eventos</span></div>' +
            '<div class="calendar-legend-item"><span class="calendar-dot dot-reminder"></span><span>Recordatorios</span></div>' +
            '<div class="calendar-legend-item"><span class="calendar-dot dot-destacado"></span><span>Destacados</span></div>' +
            '<div class="calendar-legend-item"><span class="calendar-dot dot-routine"></span><span>Rutina</span></div>' +
            '<div class="calendar-legend-item"><span class="calendar-dot dot-labor"></span><span>Labores</span></div>' +
            '<div class="calendar-legend-item"><span class="calendar-dot dot-quest"></span><span>Quests</span></div>' +
            '<div class="calendar-legend-item"><span class="calendar-dot dot-persona"></span><span>Personas</span></div>' +
            '<div class="calendar-legend-item"><span class="calendar-dot dot-finance"></span><span>Finanzas</span></div>' +
        '</div>' +
    '</div>';

    html += renderizarPanelDetalleDia(claveFechaSel, hoyClave, finMesCache, boomMesCache);
    return html;
}

function renderizarPanelDetalleDia(claveFechaSel, hoyClave, finMesCacheOpt, boomMesCacheOpt) {
    var fechaObj = parsearClaveFechaLocal(claveFechaSel) || new Date();
    var diaSel = fechaObj.getDate();
    var anioSel = fechaObj.getFullYear();
    var mesSel = fechaObj.getMonth();
    var diaIdx = (fechaObj.getDay() + 6) % 7;
    var fechaTextoCompleto = DIAS_SEMANA_NOMBRES[diaIdx] + ", " + diaSel + " de " + MESES_NOMBRES[mesSel] + " de " + anioSel;
    var esHoySel = (claveFechaSel === hoyClave);

    var capa = CALENDARIO_ESTADO.filtroCapa || 'todas';
    var mostrarPersonal = capaCalendarioVisible('personal');
    var mostrarLabores = capaCalendarioVisible('labores');
    var mostrarQuests = capaCalendarioVisible('quests');
    var mostrarFinanzas = capaCalendarioVisible('finanzas');

    var destacadosDia = mostrarPersonal ? obtenerDestacadosParaFecha(claveFechaSel) : [];
    var rawRecDia = obtenerRecordatoriosParaFecha(claveFechaSel);
    var rawEvDia = obtenerEventosParaFecha(claveFechaSel);
    var recordatoriosDia = (capa === 'labores')
        ? rawRecDia.filter(function(r) { return !!r.laborId; })
        : (mostrarPersonal ? rawRecDia : []);
    var eventosDia = (capa === 'labores')
        ? rawEvDia.filter(function(e) { return !!e.laborId; })
        : (mostrarPersonal ? rawEvDia : []);
    var cronogramaDia = mostrarPersonal ? obtenerCronogramaParaDiaSemana(diaIdx) : [];

    // Detectar qué bloques de rutina semanal tienen superposición con Eventos en esta fecha exacta
    var cronogramaConEstado = cronogramaDia.map(function(b) {
        var rStart = parseHoraAMinutos(b.horaInicio);
        var rEnd = parseHoraAMinutos(b.horaFin);
        var desplazadoPor = [];
        if (rStart !== null && rEnd !== null) {
            eventosDia.forEach(function(ev) {
                if (typeof ev._startMin === 'number' && typeof ev._endMinRaw === 'number' && intervalosSolapan(rStart, rEnd, ev._startMin, ev._endMinRaw)) {
                    desplazadoPor.push(ev.titulo);
                }
            });
        }
        return { bloque: b, desplazadoPor: desplazadoPor };
    });

    var boomInfo = (mostrarLabores || mostrarFinanzas) ? obtenerInfoBoomParaDiaCal(claveFechaSel, boomMesCacheOpt) : null;
    var csDia = mostrarLabores ? obtenerCortesYSesionesDiaCal(claveFechaSel) : { cortes: [], sesiones: [], registrosExtra: [] };
    var questsDia = mostrarQuests ? obtenerQuestsProgramadasParaFecha(claveFechaSel, hoyClave) : [];
    var personasDia = mostrarPersonal ? obtenerPersonasAgendadasParaFecha(claveFechaSel) : [];
    var finanzasDia = mostrarFinanzas ? obtenerFinanzasUnificadasParaDia(anioSel, mesSel, diaSel, claveFechaSel, finMesCacheOpt) : [];

    var html = '<div class="card cal-detail-card">' +
        '<div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 16px;">' +
            '<div>' +
                '<span style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">DETALLE UNIFICADO DE JORNADA</span>' +
                '<h3 style="margin: 2px 0 0 0; font-size: 17.5px; color: #f8fafc;">' + calEscHtml(fechaTextoCompleto) + '</h3>' +
            '</div>' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                '<button type="button" class="btn-sync-action btn-sync-light" style="font-size:11.5px;" onclick="abrirModalNuevoEvento(\'' + claveFechaSel + '\', \'recordatorio\')">🔔 + Recordatorio</button>' +
                '<button type="button" class="btn-sync-action btn-sync-light" style="font-size:11.5px;" onclick="abrirModalNuevoEvento(\'' + claveFechaSel + '\', \'evento\')">📆 + Evento</button>' +
                '<button type="button" class="btn-sync-action btn-sync-light" style="font-size:11.5px;" onclick="abrirModalNuevoEvento(\'' + claveFechaSel + '\', \'destacado\')">⭐ + Destacado</button>' +
            '</div>' +
        '</div>';

    // 1. BANNERS SUPERIORES DE DÍAS DESTACADOS
    if (destacadosDia.length > 0) {
        html += '<div class="cal-destacado-banners-stack">';
        destacadosDia.forEach(function(dest) {
            var per = resolverPersonaPorId(dest.personaId, dest.personaNombre);
            var col = dest.color || '#f59e0b';
            html += '<div class="cal-destacado-top-banner" style="border-left: 4px solid ' + col + '; background: linear-gradient(135deg, ' + col + '22, rgba(15, 23, 42, 0.92));">' +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">' +
                        '<span class="cal-pill-badge" style="background:' + col + '33; color:#fde68a; border:1px solid ' + col + '66;">⭐ DÍA DESTACADO · TODO EL DÍA</span>' +
                        (dest.repetirAnualmente ? '<span class="cal-pill-badge" style="background:rgba(139,92,246,0.2); color:#ddd6fe;">🔁 Anual' + (dest.aniosTranscurridos > 0 ? ' · Año +' + dest.aniosTranscurridos : '') + '</span>' : '') +
                        (per ? '<span class="cal-person-chip">👤 ' + calEscHtml(per.nombre) + '</span>' : '') +
                    '</div>' +
                    '<div style="font-size:15px; font-weight:800; color:#f8fafc;">' + calEscHtml(dest.titulo) + '</div>' +
                    (dest.descripcion ? '<p style="margin:4px 0 0 0; font-size:12px; color:#cbd5e1;">' + calEscHtml(dest.descripcion) + '</p>' : '') +
                '</div>' +
                '<div style="display:flex; gap:4px;">' +
                    '<button type="button" class="cal-icon-btn" onclick="abrirModalNuevoEvento(\'' + claveFechaSel + '\', \'destacado\', \'' + calEscHtml(dest.id) + '\')" title="Editar">✏️</button>' +
                    '<button type="button" class="cal-icon-btn danger" onclick="eliminarEventoCalendario(\'' + calEscHtml(dest.id) + '\')" title="Eliminar">🗑️</button>' +
                '</div>' +
            '</div>';
        });
        html += '</div>';
    }

    // 2. RECORDATORIOS DEL DÍA
    if (mostrarPersonal || recordatoriosDia.length > 0) {
        html += '<div class="cal-day-section-block">' +
            '<div class="cal-day-section-title"><span>🔔 Recordatorios del Día (' + recordatoriosDia.length + ')</span></div>';
        if (recordatoriosDia.length > 0) {
            html += '<div class="calendar-events-container" style="margin-top:8px;">';
            recordatoriosDia.forEach(function(rec) {
                html += renderizarTarjetaRecordatorio(rec, true);
            });
            html += '</div>';
        } else {
            html += '<div class="cal-empty-mini">Sin recordatorios' + (capa === 'labores' ? ' vinculados a Labores' : '') + ' en esta fecha.</div>';
        }
        html += '</div>';
    }

    // 3. EVENTOS PROGRAMADOS DEL DÍA
    if (mostrarPersonal || eventosDia.length > 0) {
        html += '<div class="cal-day-section-block">' +
            '<div class="cal-day-section-title"><span>📆 Eventos Programados (' + eventosDia.length + ')</span></div>';
        if (eventosDia.length > 0) {
            html += '<div class="calendar-events-container" style="margin-top:8px;">';
            eventosDia.forEach(function(ev) {
                html += renderizarTarjetaEvento(ev, eventosDia);
            });
            html += '</div>';
        } else {
            html += '<div class="cal-empty-mini">Sin eventos programados' + (capa === 'labores' ? ' vinculados a Labores' : '') + ' en esta fecha.</div>';
        }
        html += '</div>';
    }

    // 4. CRONOGRAMA SEMANAL APLICADO A ESTE DÍA
    if (cronogramaConEstado.length > 0) {
        var cierreMapDia = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[claveFechaSel] && APP_STATE.registroDiarioCalendario[claveFechaSel].bloquesCierre)
            ? APP_STATE.registroDiarioCalendario[claveFechaSel].bloquesCierre
            : {};
        html += '<div class="cal-day-section-block">' +
            '<div class="cal-day-section-title"><span>🕒 Cronograma Base (' + DIAS_SEMANA_NOMBRES[diaIdx] + ')</span></div>' +
            '<div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">';
        cronogramaConEstado.forEach(function(entry) {
            var b = entry.bloque;
            var col = b.color || '#6366f1';
            var desplazado = entry.desplazadoPor.length > 0;
            var autoBadges = _renderBadgesAutomatizacionCal(b);
            var cKey = 'CRO:' + String(b.id);
            var cierreSt = cierreMapDia[cKey];
            var cerradoHecho = Boolean(cierreSt && cierreSt.estado === 'confirmado');
            var puedeCerrarManual = !desplazado && !cerradoHecho && (esHoySel || claveFechaSel < hoyClave) && (b.skillId || b.laborId || b.preguntarAlTerminar);
            html += '<div class="cal-routine-day-row ' + (desplazado ? 'is-overridden' : '') + ' ' + (cerradoHecho ? 'is-completed' : '') + '" style="border-left: 3px solid ' + col + ';">' +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
                        '<span style="font-size:12px; font-weight:700; color:#cbd5e1;">🕒 ' + calEscHtml(b.horaInicio) + ' – ' + calEscHtml(b.horaFin) + '</span>' +
                        '<span class="cal-pill-badge" style="background:' + col + '25; color:#e2e8f0;">' + calEscHtml(b.etiqueta || 'Rutina') + '</span>' +
                        autoBadges +
                        (cerradoHecho ? '<span class="cal-pill-badge" style="background:rgba(16,185,129,0.2); color:#34d399;">✓ Registrado (' + (Number(cierreSt.horasRegistradas) || 1) + 'h)</span>' : '') +
                        (desplazado ? '<span class="cal-pill-badge" style="background:rgba(245,158,11,0.2); color:#fbbf24;">Prioridad Evento: ' + calEscHtml(entry.desplazadoPor.join(', ')) + '</span>' : '') +
                    '</div>' +
                    '<div style="font-size:13.5px; font-weight:700; color:#f8fafc; margin-top:3px;">' + calEscHtml(b.titulo) + '</div>' +
                '</div>' +
                '<div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">' +
                    (puedeCerrarManual ? '<button type="button" class="cal-btn-complete-mini" onclick="abrirModalCierreManualCal(\'' + calEscHtml(cKey) + '\', \'' + calEscHtml(claveFechaSel) + '\')" title="Registrar cumplimiento / horas">✓ Registrar</button>' : '') +
                    '<button type="button" class="cal-icon-btn" onclick="abrirModalNuevoEvento(null, \'cronograma\', \'' + calEscHtml(b.id) + '\')" title="Editar bloque semanal">✏️</button>' +
                '</div>' +
            '</div>';
        });
        html += '</div></div>';
    }

    // 5. LABORES & JORNADAS DEL DÍA (BOOM SOLUTIONS, BARBERÍA, TRAINER)
    if (mostrarLabores) {
        var boomDia = boomInfo ? boomInfo.diaInfo : null;
        var boomEnVacDia = Boolean(boomInfo && boomInfo.enVacaciones);
        var mesClaveSel = claveFechaSel.slice(0, 7);
        html += '<div class="cal-day-section-block">' +
            '<div class="cal-day-section-title" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">' +
                '<span>💼 Labores & Jornadas</span>' +
                '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                    '<button type="button" class="cal-mini-link-btn" onclick="abrirModalNuevoEvento(\'' + claveFechaSel + '\', \'evento\', null, \'09:00\', \'LAB-BARBER\')">+ Cita Barbería</button>' +
                    '<button type="button" class="cal-mini-link-btn" onclick="abrirModalNuevoEvento(\'' + claveFechaSel + '\', \'evento\', null, \'09:00\', \'LAB-TRAINER\')">+ Sesión Trainer</button>' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">';

        if (boomDia) {
            var esDescansoBoom = boomEnVacDia || (boomDia.tipo === 'domingo_libre' || boomDia.tipo === 'sabado_libre');
            var labelBoom = 'Jornada Laboral Boom Solutions · 8:00 AM – 4:30 PM (8.0 hrs)';
            var pillBoomTxt = '💼 8.0h Programada';
            var pillBoomBg = 'rgba(99,102,241,0.18)';
            var pillBoomCol = '#a5b4fc';
            if (boomEnVacDia && boomDia.tipo !== 'domingo_libre') {
                labelBoom = 'Boom Solutions en Vacaciones · Sin jornada ni avisos';
                pillBoomTxt = '🏖️ Vacaciones';
                pillBoomBg = 'rgba(245,158,11,0.20)';
                pillBoomCol = '#fcd34d';
            } else if (boomDia.tipo === 'sabado_libre') {
                labelBoom = 'Sábado Libre Asignado (Boom Solutions)';
                pillBoomTxt = '🏖️ Sábado Libre';
                pillBoomBg = 'rgba(16,185,129,0.18)';
                pillBoomCol = '#6ee7b7';
            } else if (boomDia.tipo === 'domingo_libre') {
                labelBoom = 'Domingo de Descanso (Boom Solutions)';
                pillBoomTxt = '🌴 Descanso';
                pillBoomBg = 'rgba(100,116,139,0.18)';
                pillBoomCol = '#cbd5e1';
            } else if (boomDia.tipo === 'sabado_trabajo') {
                labelBoom = 'Sábado de Trabajo Boom Solutions · 8:00 AM – 4:30 PM (8.0 hrs)';
                pillBoomTxt = boomDia.cumplido ? '✓ Sábado 8.0h Cumplido' : '⚡ Sábado Laboral';
                pillBoomBg = boomDia.cumplido ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.18)';
                pillBoomCol = boomDia.cumplido ? '#34d399' : '#fcd34d';
            } else if (boomDia.cumplido) {
                pillBoomTxt = '✓ 8.0h Cumplida (+80 EXP)';
                pillBoomBg = 'rgba(16,185,129,0.22)';
                pillBoomCol = '#34d399';
            }

            var vacToggleBtn = '<button type="button" class="cal-btn-complete-mini" style="' + (boomEnVacDia ? 'background:rgba(16,185,129,0.2); border-color:rgba(16,185,129,0.4); color:#6ee7b7;' : 'background:rgba(245,158,11,0.18); border-color:rgba(245,158,11,0.4); color:#fcd34d;') + '" onclick="toggleVacacionesBoomCalendario()">' + (boomEnVacDia ? '▶️ Reanudar Boom' : '🏖️ Vacaciones') + '</button>';

            html += '<div class="cal-labor-day-card" style="border-left: 3px solid ' + (boomEnVacDia ? '#f59e0b' : (boomDia.cumplido ? '#10b981' : (boomDia.tipo === 'sabado_trabajo' ? '#f59e0b' : '#6366f1'))) + ';">' +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">' +
                        '<span class="cal-pill-badge" style="background:' + pillBoomBg + '; color:' + pillBoomCol + ';">🚀 ' + pillBoomTxt + '</span>' +
                    '</div>' +
                    '<div style="font-size:13.5px; font-weight:700; color:#f8fafc;">' + labelBoom + '</div>' +
                '</div>' +
                '<div style="display:flex; gap:6px; flex-wrap:wrap; flex-shrink:0;">' +
                    vacToggleBtn +
                    (!esDescansoBoom ? '<button type="button" class="cal-btn-complete-mini" style="' + (boomDia.cumplido ? 'background:rgba(16,185,129,0.25); color:#6ee7b7;' : 'background:rgba(99,102,241,0.22); border-color:rgba(129,140,248,0.45); color:#c7d2fe;') + '" onclick="if(typeof toggleCumplidoDiaBoomDesdeCalendario===\'function\') toggleCumplidoDiaBoomDesdeCalendario(\'' + claveFechaSel + '\')">' + (boomDia.cumplido ? '✓ Cumplida (Revertir)' : '✓ Marcar 8.0h') + '</button>' : '') +
                    '<button type="button" class="cal-icon-btn" onclick="if(typeof abrirConfigSabadosBoomDesdeCalendario===\'function\') abrirConfigSabadosBoomDesdeCalendario(\'' + mesClaveSel + '\')" title="Ajustar Sábados Libres y Sueldos Boom">⚙️</button>' +
                '</div>' +
            '</div>';
        }

        if (csDia.cortes.length > 0) {
            csDia.cortes.forEach(function(c) {
                var durC = Number(c.duracionMinutos) || 0;
                var cobroC = Number(c.cobro) || 0;
                html += '<div class="cal-labor-day-card" style="border-left: 3px solid #10b981;">' +
                    '<div style="flex:1; min-width:0;">' +
                        '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px;">' +
                            '<span class="cal-pill-badge" style="background:rgba(16,185,129,0.18); color:#6ee7b7;">💈 Barbería</span>' +
                            (durC > 0 ? '<span class="cal-pill-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">⏱️ ' + durC + ' min</span>' : '') +
                            (cobroC > 0 ? '<span class="cal-pill-badge" style="background:rgba(16,185,129,0.14); color:#34d399;">$' + cobroC.toFixed(2) + '</span>' : '') +
                        '</div>' +
                        '<div style="font-size:13.5px; font-weight:700; color:#f8fafc;">' + calEscHtml(c.clienteNombre || 'Cliente') + (c.estiloNombre ? ' · ' + calEscHtml(c.estiloNombre) : '') + '</div>' +
                    '</div>' +
                    '<button type="button" class="cal-mini-link-btn" onclick="if(typeof abrirSubAppLabor===\'function\') abrirSubAppLabor(\'LAB-BARBER\')">Abrir 💈</button>' +
                '</div>';
            });
        }

        if (csDia.sesiones.length > 0) {
            csDia.sesiones.forEach(function(s) {
                var durS = Number(s.duracionMinutos) || 0;
                var cobroS = Number(s.cobro) || 0;
                html += '<div class="cal-labor-day-card" style="border-left: 3px solid #f59e0b;">' +
                    '<div style="flex:1; min-width:0;">' +
                        '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px;">' +
                            '<span class="cal-pill-badge" style="background:rgba(245,158,11,0.18); color:#fcd34d;">🏋️ Personal Trainer</span>' +
                            (durS > 0 ? '<span class="cal-pill-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">⏱️ ' + durS + ' min</span>' : '') +
                            (cobroS > 0 ? '<span class="cal-pill-badge" style="background:rgba(16,185,129,0.14); color:#34d399;">$' + cobroS.toFixed(2) + '</span>' : '') +
                        '</div>' +
                        '<div style="font-size:13.5px; font-weight:700; color:#f8fafc;">' + calEscHtml(s.alumnoNombre || 'Alumno') + (s.enfoqueNombre ? ' · ' + calEscHtml(s.enfoqueNombre) : '') + '</div>' +
                    '</div>' +
                    '<button type="button" class="cal-mini-link-btn" onclick="if(typeof abrirSubAppLabor===\'function\') abrirSubAppLabor(\'LAB-TRAINER\')">Abrir 🏋️</button>' +
                '</div>';
            });
        }

        if (csDia.registrosExtra.length > 0) {
            csDia.registrosExtra.forEach(function(regL) {
                var metaLab = normalizarMetaLaborCalendario(regL.laborId);
                html += '<div class="cal-labor-day-card" style="border-left: 3px solid ' + (metaLab ? metaLab.color : '#818cf8') + ';">' +
                    '<div style="flex:1; min-width:0;">' +
                        '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px;">' +
                            '<span class="cal-pill-badge" style="background:rgba(129,140,248,0.18); color:#c7d2fe;">' + (metaLab ? metaLab.icono + ' ' + calEscHtml(metaLab.nombre) : '💼 Registro Labor') + '</span>' +
                            (Number(regL.horas) > 0 ? '<span class="cal-pill-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">⏱️ ' + Number(regL.horas).toFixed(1) + 'h</span>' : '') +
                        '</div>' +
                        '<div style="font-size:13px; font-weight:600; color:#e2e8f0;">' + calEscHtml(regL.descripcion || regL.notas || 'Actividad laboral registrada') + '</div>' +
                    '</div>' +
                '</div>';
            });
        }

        html += '</div></div>';
    }

    // 6. QUESTS DIARIOS PROGRAMADAS POR HORA
    if (mostrarQuests && questsDia.length > 0) {
        html += '<div class="cal-day-section-block">' +
            '<div class="cal-day-section-title" style="display:flex; justify-content:space-between; align-items:center;">' +
                '<span>⚔️ Quests Diarios Programadas (' + questsDia.length + ')</span>' +
                '<button type="button" class="cal-mini-link-btn" onclick="if(typeof cambiarVista===\'function\') cambiarVista(\'vista-quests-diarios\')">Ir a Quests →</button>' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">';
        questsDia.forEach(function(q) {
            html += '<div class="cal-unified-row ' + (q.completado ? 'is-completed' : '') + '" style="border-left: 3px solid #2dd4bf;">' +
                '<div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">' +
                    '<span style="font-size:12px; font-weight:800; color:#5eead4; flex-shrink:0;">🕒 ' + calEscHtml(q.hora) + '</span>' +
                    '<span style="font-size:13px; font-weight:700; color:#f8fafc; overflow:hidden; text-overflow:ellipsis;">' + calEscHtml(q.titulo) + '</span>' +
                '</div>' +
                '<div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">' +
                    (q.xp > 0 ? '<span class="cal-pill-badge" style="background:rgba(45,212,191,0.16); color:#5eead4;">+' + q.xp + ' XP</span>' : '') +
                    '<span class="calendar-event-cat-badge">' + (q.completado ? '✓ Hecho' : 'Programada') + '</span>' +
                '</div>' +
            '</div>';
        });
        html += '</div></div>';
    }

    // 7. PERSONAS AGENDADAS EN ESTA FECHA
    if (mostrarPersonal && personasDia.length > 0) {
        html += '<div class="cal-day-section-block">' +
            '<div class="cal-day-section-title" style="display:flex; justify-content:space-between; align-items:center;">' +
                '<span>👥 Personas con Fecha Objetivo (' + personasDia.length + ')</span>' +
                '<button type="button" class="cal-mini-link-btn" onclick="if(typeof cambiarVista===\'function\') cambiarVista(\'vista-personas\')">Ver Personas →</button>' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">';
        personasDia.forEach(function(p) {
            html += '<div class="cal-unified-row" style="border-left: 3px solid #f472b6;">' +
                '<div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">' +
                    '<span>👤</span>' +
                    '<div style="min-width:0;">' +
                        '<div style="font-size:13px; font-weight:700; color:#f8fafc;">' + calEscHtml(p.nombre) + '</div>' +
                        '<div style="font-size:11px; color:#94a3b8;">' + calEscHtml(p.rol || 'Contacto') + (p.ubicacionCategoria ? ' · 📍 ' + calEscHtml(p.ubicacionCategoria) : '') + '</div>' +
                    '</div>' +
                '</div>' +
                '<span class="cal-pill-badge" style="background:rgba(244,114,182,0.18); color:#f9a8d4;">' + calEscHtml(p.estado || 'Agendado') + '</span>' +
            '</div>';
        });
        html += '</div></div>';
    }

    // 8. MÉTRICAS DEL AVATAR (DESGASTE Y RENDIMIENTO)
    if (mostrarPersonal) {
        var regSel = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[claveFechaSel]) ? APP_STATE.registroDiarioCalendario[claveFechaSel] : null;
        if (!regSel && esHoySel && typeof calcularMetricasPurasSinActualizar === 'function') {
            regSel = calcularMetricasPurasSinActualizar();
        }
        var generalVal = regSel ? (Math.round(Number(regSel.general)) || 0) : 0;
        var cuerpoVal = regSel ? (Math.round(Number(regSel.cuerpo)) || 0) : 0;
        var menteVal = regSel ? (Math.round(Number(regSel.mente)) || 0) : 0;
        var estadoJornada = esHoySel ? "⚡ Jornada en curso (Hoy)" : (regSel ? "✓ Jornada archivada" : "Sin registro");

        html += '<div class="calendar-day-metrics-card" style="margin-top: 16px;">' +
            '<div class="metrics-card-header">' +
                '<div>' +
                    '<span class="metrics-card-label">BALANCE DEL AVATAR · DESGASTE Y RENDIMIENTO</span>' +
                    '<div style="font-size: 11.5px; color: #94a3b8; margin-top: 2px;">' +
                        (esHoySel ? 'Monitoreo dinámico del día de hoy. Se archiva a medianoche.' : 'Registro final alcanzado al término de esta jornada.') +
                    '</div>' +
                '</div>' +
                '<div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">' +
                    '<span class="metrics-card-status">' + estadoJornada + '</span>' +
                    (esHoySel ? '<button type="button" class="btn-sync-action btn-sync-light" onclick="reiniciarJornadaDiariaManual()" style="font-size: 11px; padding: 5px 10px;">🔄 Cerrar & Reiniciar (0%)</button>' : '') +
                '</div>' +
            '</div>' +
            '<div class="metrics-card-grid">' +
                '<div class="metric-box"><span class="metric-label">Desgaste General</span><span class="metric-val">' + generalVal + '%</span><div class="metric-bar-bg"><div class="metric-bar-fill" style="width: ' + generalVal + '%;"></div></div></div>' +
                '<div class="metric-box"><span class="metric-label">Carga Física</span><span class="metric-val">' + cuerpoVal + '%</span><div class="metric-bar-bg"><div class="metric-bar-fill" style="width: ' + cuerpoVal + '%;"></div></div></div>' +
                '<div class="metric-box"><span class="metric-label">Carga Neural</span><span class="metric-val">' + menteVal + '%</span><div class="metric-bar-bg"><div class="metric-bar-fill" style="width: ' + menteVal + '%;"></div></div></div>' +
            '</div>' +
        '</div>';
    }

    // 9. FINANZAS UNIFICADAS DEL DÍA + PAGOS DE BOOM
    var pagoBoomDia = (mostrarFinanzas || mostrarLabores) && boomInfo ? boomInfo.pagoBoom : null;
    if (mostrarFinanzas && (finanzasDia.length > 0 || pagoBoomDia)) {
        html += '<div style="margin-top: 16px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
                '<span style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">💰 SISTEMA FINANCIERO & COBROS · DÍA ' + diaSel + '</span>' +
                '<button type="button" class="cal-mini-link-btn" onclick="if(typeof cambiarVista===\'function\') cambiarVista(\'vista-finanzas\')">Ir a Finanzas →</button>' +
            '</div>' +
            '<div style="display: flex; flex-direction: column; gap: 6px;">';

        if (pagoBoomDia) {
            html += '<div class="calendar-system-activity-item" style="border-left: 3px solid ' + (pagoBoomDia.cobrado ? '#10b981' : '#f59e0b') + '; border-style: solid;">' +
                '<div style="display: flex; align-items: center; gap: 8px;"><span>🚀</span><span>' + calEscHtml(pagoBoomDia.titulo) + ' (+$' + pagoBoomDia.monto.toFixed(2) + ')</span></div>' +
                '<div style="display:flex; align-items:center; gap:6px;">' +
                    '<span class="cal-pill-badge" style="background:' + (pagoBoomDia.cobrado ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)') + '; color:' + (pagoBoomDia.cobrado ? '#34d399' : '#fbbf24') + ';">' + (pagoBoomDia.cobrado ? '✓ COBRADO' : '⏳ PENDIENTE') + '</span>' +
                    '<button type="button" class="cal-mini-link-btn" onclick="if(typeof abrirSubAppLabor===\'function\') abrirSubAppLabor(\'LAB-BOOM\')">Boom →</button>' +
                '</div>' +
            '</div>';
        }

        finanzasDia.forEach(function(item) {
            var sign = item.clase === 'cobro' ? '+$' : (item.clase === 'pago' ? '-$' : '$');
            var colFin = item.clase === 'cobro' ? '#34d399' : (item.clase === 'pago' ? '#f87171' : '#fbbf24');
            html += '<div class="calendar-system-activity-item">' +
                '<div style="display: flex; align-items: center; gap: 8px; min-width:0; flex:1;"><span>' + item.icon + '</span><span style="overflow:hidden; text-overflow:ellipsis;">' + calEscHtml(item.titulo) + ' (<strong style="color:' + colFin + ';">' + sign + item.monto.toFixed(2) + '</strong>)</span></div>' +
                '<div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">' +
                    (item.completado ? '<span class="cal-pill-badge" style="background:rgba(16,185,129,0.18); color:#34d399;">✓</span>' : (item.vencida ? '<span class="cal-pill-badge" style="background:rgba(239,68,68,0.2); color:#fca5a5;">Vencida</span>' : '')) +
                    '<span class="calendar-event-cat-badge">' + calEscHtml(item.tipo) + '</span>' +
                '</div>' +
            '</div>';
        });
        html += '</div></div>';
    }

    html += '</div>';
    return html;
}

// ==========================================================================
// TARJETAS REUTILIZABLES DE RECORDATORIO Y EVENTO
// ==========================================================================

function renderizarTarjetaRecordatorio(rec, compacto) {
    var per = resolverPersonaPorId(rec.personaId, rec.personaNombre);
    var labMetaR = normalizarMetaLaborCalendario(rec.laborId);
    var ahora = Date.now();
    var targetMs = obtenerFechaHoraMs(rec.fecha, rec.hora);
    var dueMs = (rec.pospuestoHasta && rec.pospuestoHasta > targetMs) ? rec.pospuestoHasta : targetMs;
    var vencido = !rec.completado && !isNaN(dueMs) && ahora >= dueMs;

    return '<div class="calendar-event-card cal-type-reminder ' + (rec.completado ? 'is-completed' : '') + ' ' + (vencido ? 'is-overdue' : '') + '">' +
        '<div style="display:flex; align-items:flex-start; gap:12px; flex:1; min-width:0;">' +
            '<input type="checkbox" ' + (rec.completado ? 'checked' : '') + ' style="margin-top:4px; cursor:pointer; width:17px; height:17px; accent-color:#10b981;" onchange="toggleCompletarEventoCalendario(\'' + calEscHtml(rec.id) + '\')" title="Marcar completado">' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">' +
                    '<span class="cal-pill-badge" style="background:rgba(245,158,11,0.16); color:#fbbf24;">🔔 Recordatorio</span>' +
                    (labMetaR ? '<span class="cal-pill-badge" style="background:' + labMetaR.color + '22; color:#e2e8f0; border:1px solid ' + labMetaR.color + '44;">' + labMetaR.icono + ' ' + calEscHtml(labMetaR.nombre) + '</span>' : '') +
                    '<span style="font-size:12px; font-weight:700; color:#e2e8f0;">🕒 ' + calEscHtml(rec.hora || '--:--') + (compacto ? '' : ' · ' + formatearFechaLegibleCorta(rec.fecha)) + '</span>' +
                    (vencido ? '<span class="cal-pill-badge" style="background:rgba(239,68,68,0.22); color:#fca5a5;">EN HORA / ACTIVO</span>' : '') +
                    (rec.completado ? '<span class="cal-pill-badge" style="background:rgba(16,185,129,0.2); color:#34d399;">✓ Completado</span>' : '') +
                '</div>' +
                '<div class="calendar-event-title-text" style="font-size:14.5px; font-weight:700; color:#f8fafc;">' + calEscHtml(rec.titulo) + '</div>' +
                (per ? '<div style="margin-top:4px;"><span class="cal-person-chip">👤 ' + calEscHtml(per.nombre) + '</span></div>' : '') +
                (rec.descripcion ? '<p style="margin:5px 0 0 0; font-size:12px; color:#94a3b8; line-height:1.4;">' + calEscHtml(rec.descripcion) + '</p>' : '') +
            '</div>' +
        '</div>' +
        '<div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">' +
            (!rec.completado ? '<button type="button" class="cal-btn-complete-mini" onclick="toggleCompletarEventoCalendario(\'' + calEscHtml(rec.id) + '\')" title="Marcar Completado">✓ Completar</button>' : '') +
            '<button type="button" class="cal-icon-btn" onclick="abrirModalNuevoEvento(\'' + calEscHtml(rec.fecha) + '\', \'recordatorio\', \'' + calEscHtml(rec.id) + '\')" title="Editar">✏️</button>' +
            '<button type="button" class="cal-icon-btn danger" onclick="eliminarEventoCalendario(\'' + calEscHtml(rec.id) + '\')" title="Eliminar">🗑️</button>' +
        '</div>' +
    '</div>';
}

function renderizarTarjetaEvento(ev, eventosMismoDia) {
    var col = ev.color || '#38bdf8';
    var horarioTexto = ev.horaInicio
        ? ('🕒 ' + calEscHtml(ev.horaInicio) + (ev.horaFin ? ' – ' + calEscHtml(ev.horaFin) + (ev.cruzaMedianoche ? ' (+1d)' : '') : ''))
        : '🕒 Todo el día';
    var durText = ev.duracionMinutos ? (' · ' + formatearDuracionLegible(ev.duracionMinutos)) : '';
    var badges = resolverBadgesVinculadosEvento(ev.personaIds, ev.grupoIds);
    var autoBadgesEv = _renderBadgesAutomatizacionCal(ev);
    var puedeRegistrarEv = !ev.completado && Boolean(ev.skillId || ev.laborId || ev.preguntarAlTerminar);

    var solapados = [];
    if (Array.isArray(eventosMismoDia) && typeof ev._startMin === 'number' && typeof ev._endMinRaw === 'number') {
        eventosMismoDia.forEach(function(otro) {
            if (String(otro.id) !== String(ev.id) && typeof otro._startMin === 'number' && typeof otro._endMinRaw === 'number') {
                if (intervalosSolapan(ev._startMin, ev._endMinRaw, otro._startMin, otro._endMinRaw)) {
                    solapados.push(otro.titulo);
                }
            }
        });
    }

    return '<div class="calendar-event-card cal-type-event ' + (ev.completado ? 'is-completed' : '') + '" style="border-left: 3px solid ' + col + ';">' +
        '<div style="display:flex; align-items:flex-start; gap:12px; flex:1; min-width:0;">' +
            '<input type="checkbox" ' + (ev.completado ? 'checked' : '') + ' style="margin-top:4px; cursor:pointer; width:17px; height:17px; accent-color:#38bdf8;" onchange="toggleCompletarEventoCalendario(\'' + calEscHtml(ev.id) + '\')" title="Marcar evento realizado">' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">' +
                    '<span class="cal-pill-badge" style="background:' + col + '26; color:#e0f2fe;">📆 Evento</span>' +
                    autoBadgesEv +
                    '<span style="font-size:12px; font-weight:700; color:#e2e8f0;">' + horarioTexto + calEscHtml(durText) + '</span>' +
                    (ev.avisoPrevioMin > 0 ? '<span class="cal-pill-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">🔔 ' + ev.avisoPrevioMin + 'm antes</span>' : '') +
                    (solapados.length > 0 ? '<span class="cal-pill-badge" style="background:rgba(239,68,68,0.22); color:#fca5a5;">⚠️ Solapa con: ' + calEscHtml(solapados[0]) + '</span>' : '') +
                '</div>' +
                '<div class="calendar-event-title-text" style="font-size:14.5px; font-weight:700; color:#f8fafc;">' + calEscHtml(ev.titulo) + '</div>' +
                renderizarHtmlBadgesPersonas(badges) +
                (ev.descripcion ? '<p style="margin:5px 0 0 0; font-size:12px; color:#94a3b8; line-height:1.4;">' + calEscHtml(ev.descripcion) + '</p>' : '') +
            '</div>' +
        '</div>' +
        '<div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">' +
            (puedeRegistrarEv ? '<button type="button" class="cal-btn-complete-mini" onclick="abrirModalCierreManualCal(\'EVE:' + calEscHtml(ev.id) + '\', \'' + calEscHtml(ev.fecha) + '\')" title="Registrar cumplimiento / horas">✓ Registrar</button>' : '') +
            '<button type="button" class="cal-icon-btn" onclick="abrirModalNuevoEvento(\'' + calEscHtml(ev.fecha) + '\', \'evento\', \'' + calEscHtml(ev.id) + '\')" title="Editar">✏️</button>' +
            '<button type="button" class="cal-icon-btn danger" onclick="eliminarEventoCalendario(\'' + calEscHtml(ev.id) + '\')" title="Eliminar">🗑️</button>' +
        '</div>' +
    '</div>';
}

// ==========================================================================
// VISTA 2: CUADRÍCULA SEMANAL POR HORAS (CRONOGRAMA BASE + PRIORIDAD DE EVENTOS)
// ==========================================================================

function renderizarVistaSemanaCalendario(claveFechaSel, hoyClave) {
    var lunesClave = obtenerLunesDeFecha(claveFechaSel);
    var domingoClave = sumarDiasAFechaStr(lunesClave, 6);
    var lunesObj = parsearClaveFechaLocal(lunesClave);
    var domObj = parsearClaveFechaLocal(domingoClave);
    var rangoTexto = (lunesObj ? lunesObj.getDate() + ' ' + MESES_NOMBRES[lunesObj.getMonth()].slice(0, 3) : lunesClave) +
        ' – ' +
        (domObj ? domObj.getDate() + ' ' + MESES_NOMBRES[domObj.getMonth()].slice(0, 3) + ' ' + domObj.getFullYear() : domingoClave);

    var capa = CALENDARIO_ESTADO.filtroCapa || 'todas';
    var mostrarPersonal = capaCalendarioVisible('personal');
    var mostrarLabores = capaCalendarioVisible('labores');
    var mostrarQuests = capaCalendarioVisible('quests');
    var boomMesCache = {};

    var HOUR_HEIGHT = 56; // px por hora -> 24 * 56 = 1344px total

    var html = '<div class="card cal-weekly-card">' +
        '<div class="calendar-top-bar">' +
            '<div class="calendar-nav-controls">' +
                '<button type="button" class="calendar-nav-btn" onclick="cambiarSemanaCalendario(-1)" title="Semana anterior">&#10094;</button>' +
                '<div class="calendar-title-display" style="min-width:210px;">Semana: ' + calEscHtml(rangoTexto) + '</div>' +
                '<button type="button" class="calendar-nav-btn" onclick="cambiarSemanaCalendario(1)" title="Semana siguiente">&#10095;</button>' +
                '<button type="button" class="calendar-btn-today" onclick="irAHoyCalendario()" style="margin-left: 6px;">Hoy</button>' +
            '</div>' +
            '<div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">' +
                '<span class="cal-pill-badge" style="background:rgba(56,189,248,0.16); color:#7dd3fc;">📆 Evento (Prioridad)</span>' +
                '<span class="cal-pill-badge" style="background:rgba(99,102,241,0.18); color:#c7d2fe;">💼 Turno / Rutina</span>' +
                '<span class="cal-pill-badge" style="background:rgba(45,212,191,0.16); color:#5eead4;">⚔️ Quests</span>' +
                '<button type="button" class="btn-sync-action btn-sync-light" onclick="abrirModalNuevoEvento(null, \'cronograma\')" style="font-size:12px;">+ Bloque Rutina</button>' +
            '</div>' +
        '</div>' +

        '<div class="cal-weekly-outer">' +
            '<div class="cal-weekly-header-row">' +
                '<div class="cal-weekly-corner">Hora</div>';

    var diasSemanaFechas = [];
    var weekDataByDay = [];
    for (var i = 0; i < 7; i++) {
        var fStr = sumarDiasAFechaStr(lunesClave, i);
        diasSemanaFechas.push(fStr);
        var fDate = parsearClaveFechaLocal(fStr);
        var esHoy = (fStr === hoyClave);
        var dests = mostrarPersonal ? obtenerDestacadosParaFecha(fStr) : [];
        var destBanner = dests.map(function(dt) {
            return '<div class="cal-week-dest-chip" style="border-color:' + (dt.color || '#f59e0b') + '; background:' + (dt.color || '#f59e0b') + '26;" onclick="irAFechaEnCalendario(\'' + fStr + '\', \'mes\')" title="' + calEscHtml(dt.titulo) + '">⭐ ' + calEscHtml(dt.titulo) + '</div>';
        }).join('');

        var boomDayData = mostrarLabores ? obtenerInfoBoomParaDiaCal(fStr, boomMesCache) : null;
        var csDayData = mostrarLabores ? obtenerCortesYSesionesDiaCal(fStr) : { cortes: [], sesiones: [], registrosExtra: [] };
        weekDataByDay.push({ boom: boomDayData, cs: csDayData });

        var laborChip = '';
        if (mostrarLabores) {
            var chips = [];
            if (boomDayData && boomDayData.diaInfo) {
                var bdi = boomDayData.diaInfo;
                if (boomDayData.enVacaciones && bdi.tipo !== 'domingo_libre') chips.push('🏖️ Vac Boom');
                else if (bdi.tipo === 'sabado_libre') chips.push('🏖️ Sáb Libre');
                else if (bdi.tipo !== 'domingo_libre') chips.push(bdi.cumplido ? '✓ Boom 8h' : '💼 Boom 8h');
            }
            if (csDayData.cortes.length > 0) chips.push('💈 ×' + csDayData.cortes.length);
            if (csDayData.sesiones.length > 0) chips.push('🏋️ ×' + csDayData.sesiones.length);
            if (chips.length > 0) {
                laborChip = '<div class="cal-week-dest-chip" style="border-color:#6366f1; background:rgba(99,102,241,0.18); color:#c7d2fe;" onclick="irAFechaEnCalendario(\'' + fStr + '\', \'mes\', \'labores\')" title="Ver labores de este día">' + calEscHtml(chips.join(' · ')) + '</div>';
            }
        }

        html += '<div class="cal-weekly-day-head ' + (esHoy ? 'is-today' : '') + '">' +
            '<div class="cal-weekly-day-label" onclick="irAFechaEnCalendario(\'' + fStr + '\', \'mes\')" title="Ver detalle del día">' +
                '<span>' + DIAS_SEMANA_CORTOS[i] + '</span> ' +
                '<strong class="cal-weekly-day-num">' + (fDate ? fDate.getDate() : '') + '</strong>' +
            '</div>' +
            destBanner +
            laborChip +
        '</div>';
    }

    html += '</div>' +
        '<div id="cal-weekly-scroll-area" class="cal-weekly-scroll">' +
            '<div class="cal-weekly-body" style="height:' + (24 * HOUR_HEIGHT) + 'px;">' +
                '<div class="cal-weekly-hours-col">';

    for (var h = 0; h < 24; h++) {
        var hLbl = (h < 10 ? '0' : '') + h + ':00';
        html += '<div class="cal-weekly-hour-label" style="height:' + HOUR_HEIGHT + 'px;">' + hLbl + '</div>';
    }
    html += '</div>';

    // Columnas Lun-Dom con bloques horarios absolutos
    diasSemanaFechas.forEach(function(fStr, diaIdx) {
        var esHoyCol = (fStr === hoyClave);
        var rawEv = obtenerEventosParaFecha(fStr);
        var rawRec = obtenerRecordatoriosParaFecha(fStr);
        var eventosDia = (capa === 'labores')
            ? rawEv.filter(function(e) { return !!e.laborId; })
            : (mostrarPersonal ? rawEv : []);
        var recordatoriosDia = (capa === 'labores')
            ? rawRec.filter(function(r) { return !!r.laborId; })
            : (mostrarPersonal ? rawRec : []);
        var rutinasDia = mostrarPersonal ? obtenerCronogramaParaDiaSemana(diaIdx) : [];
        var questsDia = mostrarQuests ? obtenerQuestsProgramadasParaFecha(fStr, hoyClave) : [];
        var boomDiaObj = weekDataByDay[diaIdx] ? weekDataByDay[diaIdx].boom : null;
        var boomDiaInfo = boomDiaObj ? boomDiaObj.diaInfo : null;
        var boomVacCol = _esFechaEnVacacionesBoomCal(fStr) || Boolean(boomDiaObj && boomDiaObj.enVacaciones);

        html += '<div class="cal-weekly-day-col ' + (esHoyCol ? 'is-today' : '') + '" style="height:' + (24 * HOUR_HEIGHT) + 'px;">';

        // Líneas horarias interactivas (tocar una hora vacía abre modal para ese día y hora)
        for (var hr = 0; hr < 24; hr++) {
            var hrStr = (hr < 10 ? '0' : '') + hr + ':00';
            html += '<div class="cal-weekly-slot-line" style="top:' + (hr * HOUR_HEIGHT) + 'px; height:' + HOUR_HEIGHT + 'px;" onclick="abrirModalNuevoEvento(\'' + fStr + '\', \'evento\', null, \'' + hrStr + '\')" title="Tocar para programar a las ' + hrStr + '"></div>';
        }

        // 0. Bloque de turno laboral Boom Solutions (08:00 - 16:30 = 480..990 min)
        var tieneTurnoBoom = !!(mostrarLabores && !boomVacCol && boomDiaInfo && (boomDiaInfo.tipo === 'laborable' || boomDiaInfo.tipo === 'sabado_trabajo'));
        if (tieneTurnoBoom) {
            var bStart = 480;
            var bEnd = 990;
            var bTopPx = (bStart / 60) * HOUR_HEIGHT;
            var bHeightPx = ((bEnd - bStart) / 60) * HOUR_HEIGHT - 2;
            var evSobreBoom = eventosDia.some(function(ev) {
                return typeof ev._startMin === 'number' && typeof ev._endMinRaw === 'number' && intervalosSolapan(bStart, bEnd, ev._startMin, ev._endMinRaw);
            });
            var colBoom = boomDiaInfo.cumplido ? '#10b981' : (boomDiaInfo.tipo === 'sabado_trabajo' ? '#f59e0b' : '#6366f1');
            html += '<div class="cal-week-block is-labor ' + (evSobreBoom ? 'is-overridden' : '') + '" ' +
                'style="top:' + bTopPx + 'px; height:' + bHeightPx + 'px; border-left: 3px solid ' + colBoom + '; background:' + colBoom + '1c;" ' +
                'onclick="event.stopPropagation(); irAFechaEnCalendario(\'' + fStr + '\', \'mes\', \'labores\')" ' +
                'title="Boom Solutions 08:00–16:30 (' + (boomDiaInfo.cumplido ? 'Cumplida' : 'Pendiente') + ') · Toca para marcar o ver detalle">' +
                '<div class="cal-week-block-time">08:00–16:30</div>' +
                '<div class="cal-week-block-title">🚀 Boom Solutions ' + (boomDiaInfo.cumplido ? '(✓ 8h)' : '(8.0h)') + '</div>' +
            '</div>';
        }

        // 1. Pintar bloques del Cronograma Semanal Base
        rutinasDia.forEach(function(b) {
            if (boomVacCol && _esBoomCronogramaBloque(b)) return;
            var rStart = parseHoraAMinutos(b.horaInicio);
            var rEnd = parseHoraAMinutos(b.horaFin);
            if (rStart === null || rEnd === null || rEnd <= rStart) return;

            var topPx = (rStart / 60) * HOUR_HEIGHT;
            var heightPx = Math.max(22, ((rEnd - rStart) / 60) * HOUR_HEIGHT - 2);
            var col = b.color || '#6366f1';

            // Detectar si un evento concreto de ESTA fecha solapa con esta rutina
            var eventoPrioritario = eventosDia.find(function(ev) {
                return typeof ev._startMin === 'number' && typeof ev._endMinRaw === 'number' && intervalosSolapan(rStart, rEnd, ev._startMin, ev._endMinRaw);
            });

            var icStr = (b.silenciarTelefono ? ' 🔇' : '') + (b.skillId ? ' ⚡' : (b.laborId ? ' 💼' : ''));
            html += '<div class="cal-week-block is-routine ' + (eventoPrioritario ? 'is-overridden' : '') + '" ' +
                'style="top:' + topPx + 'px; height:' + heightPx + 'px; border-left: 3px solid ' + col + '; background:' + col + (eventoPrioritario ? '18' : '30') + ';" ' +
                'onclick="event.stopPropagation(); abrirModalNuevoEvento(null, \'cronograma\', \'' + calEscHtml(b.id) + '\')" ' +
                'title="' + calEscHtml(b.titulo) + ' (' + calEscHtml(b.horaInicio) + '–' + calEscHtml(b.horaFin) + ')' + (eventoPrioritario ? ' · Desplazada este día por evento' : '') + '">' +
                '<div class="cal-week-block-time">' + calEscHtml(b.horaInicio) + '–' + calEscHtml(b.horaFin) + icStr + (eventoPrioritario ? ' · <span style="color:#fbbf24;">Desplazada</span>' : '') + '</div>' +
                '<div class="cal-week-block-title">' + calEscHtml(b.titulo) + '</div>' +
            '</div>';
        });

        // 2. Pintar Eventos con PRIORIDAD VISUAL en primer plano (y desplazamiento lateral si solapa con rutina/turno/evento)
        eventosDia.forEach(function(ev, idxEv) {
            if (typeof ev._startMin !== 'number' || typeof ev._endMinRaw !== 'number') return;
            var clampedEnd = Math.min(1440, ev._endMinRaw);
            var durVisible = Math.max(25, clampedEnd - ev._startMin);
            var topPx = (ev._startMin / 60) * HOUR_HEIGHT;
            var heightPx = Math.max(26, (durVisible / 60) * HOUR_HEIGHT - 2);
            var col = ev.color || '#38bdf8';

            var tocaRutina = rutinasDia.some(function(b) {
                var rStart = parseHoraAMinutos(b.horaInicio);
                var rEnd = parseHoraAMinutos(b.horaFin);
                return rStart !== null && rEnd !== null && intervalosSolapan(ev._startMin, clampedEnd, rStart, rEnd);
            });
            var tocaBoom = tieneTurnoBoom && intervalosSolapan(ev._startMin, clampedEnd, 480, 990);
            var chocaOtroEvento = eventosDia.some(function(o, oIdx) {
                return oIdx < idxEv && typeof o._startMin === 'number' && typeof o._endMinRaw === 'number' && intervalosSolapan(ev._startMin, clampedEnd, o._startMin, o._endMinRaw);
            });

            var leftPct = chocaOtroEvento ? '14%' : ((tocaRutina || tocaBoom) ? '8%' : '3%');
            var rightPct = '3%';
            var evIc = (ev.silenciarTelefono ? ' 🔇' : '') + (ev.skillId ? ' ⚡' : (ev.laborId ? ' 💼' : ''));

            html += '<div class="cal-week-block is-event ' + (tocaRutina ? 'has-priority' : '') + ' ' + (ev.completado ? 'is-completed' : '') + '" ' +
                'style="top:' + topPx + 'px; height:' + heightPx + 'px; left:' + leftPct + '; right:' + rightPct + '; border-left: 3px solid ' + col + '; background: linear-gradient(135deg, ' + col + '44, rgba(15,23,42,0.95));" ' +
                'onclick="event.stopPropagation(); abrirModalNuevoEvento(\'' + fStr + '\', \'evento\', \'' + calEscHtml(ev.id) + '\')" ' +
                'title="Evento: ' + calEscHtml(ev.titulo) + ' (' + calEscHtml(ev.horaInicio) + '–' + calEscHtml(ev.horaFin || '') + ')">' +
                '<div class="cal-week-block-time">' +
                    '📆 ' + calEscHtml(ev.horaInicio) + (ev.horaFin ? '–' + calEscHtml(ev.horaFin) : '') + evIc +
                    (tocaRutina ? ' <span class="cal-priority-mini-tag">PRIORIDAD</span>' : '') +
                '</div>' +
                '<div class="cal-week-block-title">' + calEscHtml(ev.titulo) + '</div>' +
            '</div>';
        });

        // 3. Pintar Recordatorios como pines exactos
        recordatoriosDia.forEach(function(rec) {
            var rMin = parseHoraAMinutos(rec.hora);
            if (rMin === null) return;
            var topPx = (rMin / 60) * HOUR_HEIGHT;
            html += '<div class="cal-week-reminder-pin ' + (rec.completado ? 'is-completed' : '') + '" ' +
                'style="top:' + topPx + 'px;" ' +
                'onclick="event.stopPropagation(); abrirModalNuevoEvento(\'' + fStr + '\', \'recordatorio\', \'' + calEscHtml(rec.id) + '\')" ' +
                'title="Recordatorio ' + calEscHtml(rec.hora) + ': ' + calEscHtml(rec.titulo) + '">' +
                '🔔 ' + calEscHtml(rec.hora) + ' · ' + calEscHtml(rec.titulo) +
            '</div>';
        });

        // 4. Pintar Quests Diarios Programadas como pines exactos
        questsDia.forEach(function(q) {
            var qMin = parseHoraAMinutos(q.hora);
            if (qMin === null) return;
            var topPx = (qMin / 60) * HOUR_HEIGHT;
            html += '<div class="cal-week-quest-pin ' + (q.completado ? 'is-completed' : '') + '" ' +
                'style="top:' + topPx + 'px;" ' +
                'onclick="event.stopPropagation(); if(typeof cambiarVista===\'function\') cambiarVista(\'vista-quests-diarios\')" ' +
                'title="Quest Programada ' + calEscHtml(q.hora) + ': ' + calEscHtml(q.titulo) + '">' +
                '⚔️ ' + calEscHtml(q.hora) + ' · ' + calEscHtml(q.titulo) +
            '</div>';
        });

        html += '</div>';
    });

    html += '</div></div></div></div>';
    return html;
}

// ==========================================================================
// APARTADO 1 DEDICADO: RECORDATORIOS
// ==========================================================================

function renderizarApartadoRecordatorios() {
    var items = obtenerItemsCalendarioNormalizados().filter(function(i) { return i.tipo === 'recordatorio'; });
    items.sort(function(a, b) {
        if (Boolean(a.completado) !== Boolean(b.completado)) return a.completado ? 1 : -1;
        return (a.fecha + ' ' + (a.hora || '')).localeCompare(b.fecha + ' ' + (b.hora || ''));
    });

    var filtro = CALENDARIO_ESTADO.filtroRecordatorios || 'pendientes';
    var filtrados = items.filter(function(r) {
        if (filtro === 'pendientes') return !r.completado;
        if (filtro === 'completados') return !!r.completado;
        return true;
    });

    var html = '<div class="card">' +
        '<div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:14px;">' +
            '<div>' +
                '<h3 style="margin:0; font-size:17px; color:#f8fafc;">🔔 Recordatorios Programados</h3>' +
                '<p style="margin:3px 0 0 0; font-size:12px; color:#94a3b8;">Disparan alerta visual y sonora al llegar su hora exacta y alimentan la campana hasta completarlos.</p>' +
            '</div>' +
            '<button type="button" class="btn-system" style="margin:0; padding:8px 14px; font-size:12.5px;" onclick="abrirModalNuevoEvento(null, \'recordatorio\')">+ Nuevo Recordatorio</button>' +
        '</div>' +
        '<div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">' +
            '<button type="button" class="btn-tab-ubi ' + (filtro === 'pendientes' ? 'active' : '') + '" onclick="CALENDARIO_ESTADO.filtroRecordatorios=\'pendientes\'; renderizarCalendario();">Pendientes</button>' +
            '<button type="button" class="btn-tab-ubi ' + (filtro === 'completados' ? 'active' : '') + '" onclick="CALENDARIO_ESTADO.filtroRecordatorios=\'completados\'; renderizarCalendario();">Completados</button>' +
            '<button type="button" class="btn-tab-ubi ' + (filtro === 'todos' ? 'active' : '') + '" onclick="CALENDARIO_ESTADO.filtroRecordatorios=\'todos\'; renderizarCalendario();">Todos (' + items.length + ')</button>' +
        '</div>';

    if (filtrados.length === 0) {
        html += '<div class="cal-empty-state">' +
            '<div style="font-size:32px; margin-bottom:6px;">🔔</div>' +
            '<div style="font-weight:700; color:#f8fafc;">No hay recordatorios en esta vista</div>' +
            '<p style="color:#94a3b8; font-size:12.5px;">Crea recordatorios con fecha, hora exacta y persona opcional desde Personas.</p>' +
        '</div>';
    } else {
        html += '<div class="calendar-events-container">' +
            filtrados.map(function(r) { return renderizarTarjetaRecordatorio(r, false); }).join('') +
        '</div>';
    }
    html += '</div>';
    return html;
}

// ==========================================================================
// APARTADO 2 DEDICADO: EVENTOS
// ==========================================================================

function renderizarApartadoEventos(hoyClave) {
    var items = obtenerItemsCalendarioNormalizados().filter(function(i) { return i.tipo === 'evento'; });
    items.sort(function(a, b) {
        return (a.fecha + ' ' + (a.horaInicio || '')).localeCompare(b.fecha + ' ' + (b.horaInicio || ''));
    });

    var filtro = CALENDARIO_ESTADO.filtroEventos || 'proximos';
    var filtrados = items.filter(function(ev) {
        if (filtro === 'proximos') return (ev.fecha || '') >= hoyClave;
        if (filtro === 'pasados') return (ev.fecha || '') < hoyClave;
        return true;
    });

    var porFecha = {};
    items.forEach(function(e) {
        if (!porFecha[e.fecha]) porFecha[e.fecha] = [];
        porFecha[e.fecha].push(e);
    });

    // Organizador inteligente de capacidad (7 días + mejores huecos)
    var durReq = Math.max(15, parseInt(CALENDARIO_ESTADO.buscadorDuracionMin, 10) || 60);
    var franja = CALENDARIO_ESTADO.buscadorFranja || 'todas';
    var mesCacheBoom = {};
    var analisisSemana = [];
    for (var d = 0; d < 7; d++) {
        var fDia = sumarDiasAFechaStr(hoyClave, d);
        var dispDia = analizarDisponibilidadDiaCalendario(fDia, durReq, '', { hoyClave: hoyClave, mesCacheBoom: mesCacheBoom });
        var idxDia = obtenerIndiceDiaSemana(fDia);
        var mNum = parseInt(fDia.slice(5, 7), 10) || 1;
        var labelDia = d === 0 ? 'Hoy' : (DIAS_SEMANA_CORTOS[idxDia] || '');
        var fechaShort = fDia.slice(8, 10) + ' ' + ((typeof MESES_NOMBRES !== 'undefined' && MESES_NOMBRES[mNum - 1]) ? MESES_NOMBRES[mNum - 1].slice(0, 3) : '');
        var primerHueco = (dispDia.huecosLibres && dispDia.huecosLibres.length > 0) ? dispDia.huecosLibres[0].horaInicio : '09:00';
        analisisSemana.push({
            fecha: fDia,
            labelDia: labelDia,
            fechaShort: fechaShort,
            disp: dispDia,
            primerHueco: primerHueco
        });
    }

    var mejoresHuecos = buscarMejoresEspaciosCalendario(hoyClave, '', durReq, '', {
        franja: franja,
        maxResultados: 4,
        hoyClave: hoyClave,
        mesCacheBoom: mesCacheBoom
    });

    var durOpciones = [
        { min: 30, label: '30m' },
        { min: 60, label: '1h' },
        { min: 90, label: '1.5h' },
        { min: 120, label: '2h' },
        { min: 180, label: '3h' }
    ];
    var franjaOpciones = [
        { val: 'todas', label: 'Cualquier hora' },
        { val: 'manana', label: '🌅 Mañana' },
        { val: 'tarde', label: '☀️ Tarde' },
        { val: 'noche', label: '🌙 Noche' }
    ];

    var htmlPlanner = '<div class="cal-events-planner-box">' +
        '<div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">' +
            '<div>' +
                '<div style="font-size:13.5px; font-weight:800; color:#e0f2fe;">🧭 Organizador y Buscador de Espacios Libres</div>' +
                '<div style="font-size:11.5px; color:#94a3b8; margin-top:2px;">Analiza Boom Solutions, Cronograma, Quests y Eventos para avisar qué días están Full y ubicar huecos reales.</div>' +
            '</div>' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
                durOpciones.map(function(op) {
                    return '<button type="button" class="btn-tab-ubi ' + (durReq === op.min ? 'active' : '') + '" style="padding:4px 9px; font-size:11px;" onclick="CALENDARIO_ESTADO.buscadorDuracionMin=' + op.min + '; renderizarCalendario();">' + op.label + '</button>';
                }).join('') +
                '<select class="modal-input" style="padding:4px 8px; font-size:11.5px; width:auto;" onchange="CALENDARIO_ESTADO.buscadorFranja=this.value; renderizarCalendario();">' +
                    franjaOpciones.map(function(fr) {
                        return '<option value="' + fr.val + '" ' + (franja === fr.val ? 'selected' : '') + '>' + fr.label + '</option>';
                    }).join('') +
                '</select>' +
            '</div>' +
        '</div>' +
        '<div class="cal-day-cap-strip">' +
            analisisSemana.map(function(item) {
                var st = item.disp.estado;
                var ico = st === 'full' ? '🔴' : (st === 'cargado' ? '🟡' : '🟢');
                var pie = item.disp.estaFull ? 'FULL' : (formatearDuracionLegible(item.disp.libreRestanteMin) + ' lib.');
                return '<button type="button" class="cal-day-cap-pill is-' + st + '" onclick="abrirModalNuevoEvento(\'' + item.fecha + '\', \'evento\', null, \'' + item.primerHueco + '\', \'\', { duracionMinutos: ' + durReq + ' })" title="Toca para agendar en ' + calEscHtml(item.labelDia + ' ' + item.fechaShort) + '">' +
                    '<span style="font-size:11px; font-weight:800; color:#f8fafc;">' + calEscHtml(item.labelDia) + '</span>' +
                    '<span style="font-size:10px; color:#94a3b8;">' + calEscHtml(item.fechaShort) + '</span>' +
                    '<span style="font-size:11.5px; font-weight:800;">' + ico + ' ' + item.disp.porcentajeOcupacion + '%</span>' +
                    '<span style="font-size:10px; color:' + (item.disp.estaFull ? '#fca5a5' : '#6ee7b7') + ';">' + calEscHtml(pie) + '</span>' +
                '</button>';
            }).join('') +
        '</div>';

    if (mejoresHuecos.length > 0) {
        htmlPlanner += '<div style="display:flex; flex-direction:column; gap:6px; margin-top:6px;">' +
            '<div style="font-size:11px; font-weight:700; color:#94a3b8;">✨ Mejores espacios sugeridos para ' + calEscHtml(formatearDuracionLegible(durReq)) + ':</div>' +
            mejoresHuecos.map(function(slot) {
                var badgeCarga = slot.diaFull
                    ? '<span style="color:#fca5a5;">Día lleno</span>'
                    : '<span style="color:#6ee7b7;">' + slot.porcentajeOcupacionDia + '% ocupado</span>';
                return '<div class="cal-free-slot-row">' +
                    '<div style="font-size:12px; color:#e2e8f0;">' +
                        '<strong>' + (slot.esMismoDia ? 'Hoy · ' : '') + calEscHtml(slot.fechaLegible) + '</strong> · ' +
                        '<span style="color:#38bdf8; font-weight:800;">' + calEscHtml(slot.horaInicio) + '–' + calEscHtml(slot.horaFin) + '</span> ' +
                        '<span style="font-size:11px; color:#94a3b8;">(' + badgeCarga + ')</span>' +
                    '</div>' +
                    '<button type="button" class="cal-slot-suggestion-chip is-best" onclick="abrirModalNuevoEvento(\'' + slot.fecha + '\', \'evento\', null, \'' + slot.horaInicio + '\', \'\', { duracionMinutos: ' + durReq + ' })">+ Agendar aquí</button>' +
                '</div>';
            }).join('') +
        '</div>';
    } else {
        htmlPlanner += '<div class="cal-conflict-banner is-full" style="margin-top:6px; margin-bottom:0;">🚫 No se encontró un hueco libre continuo de <strong>' + calEscHtml(formatearDuracionLegible(durReq)) + '</strong> en esa franja durante los próximos 21 días. Prueba otra duración o franja horaria.</div>';
    }
    htmlPlanner += '</div>';

    var html = '<div class="card">' +
        '<div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:14px;">' +
            '<div>' +
                '<h3 style="margin:0; font-size:17px; color:#f8fafc;">📆 Eventos & Bloques Agendados</h3>' +
                '<p style="margin:3px 0 0 0; font-size:12px; color:#94a3b8;">Detección automática de Día Full, búsqueda de espacios libres en otros días y control de choques horarios.</p>' +
            '</div>' +
            '<button type="button" class="btn-system" style="margin:0; padding:8px 14px; font-size:12.5px;" onclick="abrirModalNuevoEvento(null, \'evento\')">+ Nuevo Evento</button>' +
        '</div>' +
        htmlPlanner +
        '<div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">' +
            '<button type="button" class="btn-tab-ubi ' + (filtro === 'proximos' ? 'active' : '') + '" onclick="CALENDARIO_ESTADO.filtroEventos=\'proximos\'; renderizarCalendario();">Próximos y Hoy</button>' +
            '<button type="button" class="btn-tab-ubi ' + (filtro === 'pasados' ? 'active' : '') + '" onclick="CALENDARIO_ESTADO.filtroEventos=\'pasados\'; renderizarCalendario();">Anteriores</button>' +
            '<button type="button" class="btn-tab-ubi ' + (filtro === 'todos' ? 'active' : '') + '" onclick="CALENDARIO_ESTADO.filtroEventos=\'todos\'; renderizarCalendario();">Todos (' + items.length + ')</button>' +
        '</div>';

    if (filtrados.length === 0) {
        html += '<div class="cal-empty-state">' +
            '<div style="font-size:32px; margin-bottom:6px;">📆</div>' +
            '<div style="font-weight:700; color:#f8fafc;">Sin eventos en este filtro</div>' +
            '<p style="color:#94a3b8; font-size:12.5px;">Programa reuniones, sesiones o salidas vinculando contactos y grupos desde Personas.</p>' +
        '</div>';
    } else {
        html += '<div class="calendar-events-container">' +
            filtrados.map(function(ev) {
                return '<div style="margin-bottom:2px;">' +
                    '<div style="font-size:11px; font-weight:700; color:#64748b; margin-bottom:4px; cursor:pointer;" onclick="irAFechaEnCalendario(\'' + calEscHtml(ev.fecha) + '\', \'mes\')">📅 ' + formatearFechaLegibleCorta(ev.fecha) + ' →</div>' +
                    renderizarTarjetaEvento(ev, porFecha[ev.fecha] || []) +
                '</div>';
            }).join('') +
        '</div>';
    }
    html += '</div>';
    return html;
}

// ==========================================================================
// APARTADO 3 DEDICADO: DÍAS DESTACADOS
// ==========================================================================

function renderizarApartadoDestacados() {
    var items = obtenerItemsCalendarioNormalizados().filter(function(i) { return i.tipo === 'destacado'; });
    items.sort(function(a, b) {
        return String(a.fecha || '').slice(5).localeCompare(String(b.fecha || '').slice(5));
    });

    var html = '<div class="card">' +
        '<div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:14px;">' +
            '<div>' +
                '<h3 style="margin:0; font-size:17px; color:#f8fafc;">⭐ Días Destacados & Fechas Especiales</h3>' +
                '<p style="margin:3px 0 0 0; font-size:12px; color:#94a3b8;">Abarcan todo el día (00:00–23:59) sin bloquear horas ni generar choques. Pueden repetirse automáticamente cada año.</p>' +
            '</div>' +
            '<button type="button" class="btn-system" style="margin:0; padding:8px 14px; font-size:12.5px;" onclick="abrirModalNuevoEvento(null, \'destacado\')">+ Nuevo Día Destacado</button>' +
        '</div>';

    if (items.length === 0) {
        html += '<div class="cal-empty-state">' +
            '<div style="font-size:32px; margin-bottom:6px;">⭐</div>' +
            '<div style="font-weight:700; color:#f8fafc;">Aún no tienes Días Destacados</div>' +
            '<p style="color:#94a3b8; font-size:12.5px;">Guarda cumpleaños, aniversarios o fechas memorables y vincúlalas a tus contactos de Personas.</p>' +
        '</div>';
    } else {
        html += '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px;">';
        items.forEach(function(dest) {
            var col = dest.color || '#f59e0b';
            var per = resolverPersonaPorId(dest.personaId, dest.personaNombre);
            html += '<div class="cal-destacado-top-banner" style="border-left:4px solid ' + col + '; background: linear-gradient(135deg, ' + col + '1e, rgba(15,23,42,0.92)); flex-direction:column; align-items:stretch;">' +
                '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">' +
                    '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                        '<span class="cal-pill-badge" style="background:' + col + '30; color:#fde68a;">📅 ' + formatearFechaLegibleCorta(dest.fecha) + '</span>' +
                        (dest.repetirAnualmente ? '<span class="cal-pill-badge" style="background:rgba(139,92,246,0.2); color:#ddd6fe;">🔁 Anual</span>' : '<span class="cal-pill-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">Fecha única</span>') +
                    '</div>' +
                    '<div style="display:flex; gap:4px;">' +
                        '<button type="button" class="cal-icon-btn" onclick="abrirModalNuevoEvento(\'' + calEscHtml(dest.fecha) + '\', \'destacado\', \'' + calEscHtml(dest.id) + '\')" title="Editar">✏️</button>' +
                        '<button type="button" class="cal-icon-btn danger" onclick="eliminarEventoCalendario(\'' + calEscHtml(dest.id) + '\')" title="Eliminar">🗑️</button>' +
                    '</div>' +
                '</div>' +
                '<div style="font-size:15px; font-weight:800; color:#f8fafc; margin-top:6px;">⭐ ' + calEscHtml(dest.titulo) + '</div>' +
                (per ? '<div style="margin-top:6px;"><span class="cal-person-chip">👤 ' + calEscHtml(per.nombre) + '</span></div>' : '') +
                (dest.descripcion ? '<p style="margin:6px 0 0 0; font-size:12px; color:#cbd5e1;">' + calEscHtml(dest.descripcion) + '</p>' : '') +
                '<div style="margin-top:10px; display:flex; justify-content:flex-end;">' +
                    '<button type="button" class="btn-sheet-action" style="font-size:11px; padding:4px 10px;" onclick="irAFechaEnCalendario(\'' + calEscHtml(dest.fecha) + '\', \'mes\')">Ver en Mes →</button>' +
                '</div>' +
            '</div>';
        });
        html += '</div>';
    }
    html += '</div>';
    return html;
}

// ==========================================================================
// APARTADO 4 DEDICADO: CRONOGRAMA SEMANAL (RUTINA BASE)
// ==========================================================================

function renderizarApartadoCronograma() {
    var bloques = Array.isArray(APP_STATE.cronogramaSemanal) ? APP_STATE.cronogramaSemanal : [];
    var hoyCl = _obtenerClaveHoyCalendario();
    var vacBoomHoy = _esFechaEnVacacionesBoomCal(hoyCl);
    var cfgBoom = (APP_STATE.subappBoom && APP_STATE.subappBoom.config) || {};
    var hastaTxt = cfgBoom.vacacionesHasta ? (' hasta el ' + calEscHtml(cfgBoom.vacacionesHasta)) : '';
    var vacBanner = vacBoomHoy
        ? '<div class="cal-vacation-card" style="margin-bottom:12px;">' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:12.5px; font-weight:800; color:#fde68a;">🏖️ Vacaciones Boom Solutions activas' + hastaTxt + '</div>' +
                '<div style="font-size:11px; color:#cbd5e1; margin-top:2px;">Los bloques y avisos de Boom Solutions están pausados y dejan libre tu agenda.</div>' +
            '</div>' +
            '<button type="button" class="cal-mini-link-btn" style="background:rgba(16,185,129,0.18); border-color:rgba(16,185,129,0.4); color:#6ee7b7;" onclick="toggleVacacionesBoomCalendario(false)">▶️ Reanudar Boom</button>' +
          '</div>'
        : '';

    var html = '<div class="card">' +
        '<div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:16px;">' +
            '<div>' +
                '<h3 style="margin:0; font-size:17px; color:#f8fafc;">🕒 Cronograma Semanal (Rutina Base)</h3>' +
                '<p style="margin:3px 0 0 0; font-size:12px; color:#94a3b8;">Plantilla recurrente de Lunes a Domingo. Si un Evento puntual coincide en una fecha, el Evento tiene prioridad visual sin borrar tu rutina futura.</p>' +
            '</div>' +
            '<div style="display:flex; gap:8px; flex-wrap:wrap;">' +
                '<button type="button" class="btn-sync-action btn-sync-light" onclick="toggleVacacionesBoomCalendario()">' + (vacBoomHoy ? '▶️ Quitar Vacaciones Boom' : '🏖️ Vacaciones Boom') + '</button>' +
                '<button type="button" class="btn-sync-action btn-sync-light" onclick="cambiarSeccionCalendario(\'semana\')">🗓️ Ver en Cuadrícula Horaria</button>' +
                '<button type="button" class="btn-system" style="margin:0; padding:8px 14px; font-size:12.5px;" onclick="abrirModalNuevoEvento(null, \'cronograma\')">+ Agregar Bloque Base</button>' +
            '</div>' +
        '</div>' +
        vacBanner +
        '<div class="cal-cronograma-week-grid">';

    for (var d = 0; d < 7; d++) {
        var delDia = obtenerCronogramaParaDiaSemana(d);
        html += '<div class="cal-cronograma-day-col">' +
            '<div class="cal-cronograma-day-header">' +
                '<strong>' + DIAS_SEMANA_NOMBRES[d] + '</strong>' +
                '<span style="font-size:11px; color:#94a3b8;">' + delDia.length + ' bloque(s)</span>' +
            '</div>';
        if (delDia.length === 0) {
            html += '<div class="cal-empty-mini" style="margin:6px 0;">Sin bloques asignados</div>';
        } else {
            html += '<div style="display:flex; flex-direction:column; gap:6px; margin-top:6px;">';
            delDia.forEach(function(b) {
                var col = b.color || '#6366f1';
                var esBoomCro = _esBoomCronogramaBloque(b);
                var avMin = (esBoomCro && _estanAvisosBoomPausadosCal(hoyCl)) ? 0 : obtenerMinutosAvisoPrevioCronograma(b);
                var avTag = avMin > 0 ? (' · <span style="color:#7dd3fc;">🔔 ' + avMin + 'm antes</span>') : '';
                var autoBadgesCro = _renderBadgesAutomatizacionCal(b);
                var vacTagCro = (esBoomCro && vacBoomHoy)
                    ? '<span class="cal-pill-badge" style="background:rgba(245,158,11,0.18); color:#fcd34d; margin-left:4px;">🏖️ Pausado por Vacaciones</span>'
                    : '';
                html += '<div class="cal-cronograma-block-card" style="border-left:3px solid ' + col + ';' + ((esBoomCro && vacBoomHoy) ? ' opacity:0.62;' : '') + '">' +
                    '<div style="flex:1; min-width:0;">' +
                        '<div style="font-size:11px; font-weight:700; color:#94a3b8;">' + calEscHtml(b.horaInicio) + ' – ' + calEscHtml(b.horaFin) + ' · <span style="color:' + col + ';">' + calEscHtml(b.etiqueta || 'Rutina') + '</span>' + avTag + vacTagCro + '</div>' +
                        '<div style="font-size:13px; font-weight:700; color:#f8fafc; margin-top:2px;">' + calEscHtml(b.titulo) + '</div>' +
                        (autoBadgesCro ? '<div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:5px;">' + autoBadgesCro + '</div>' : '') +
                    '</div>' +
                    '<div style="display:flex; gap:4px;">' +
                        '<button type="button" class="cal-icon-btn" onclick="abrirModalNuevoEvento(null, \'cronograma\', \'' + calEscHtml(b.id) + '\')" title="Editar">✏️</button>' +
                        '<button type="button" class="cal-icon-btn danger" onclick="eliminarBloqueCronograma(\'' + calEscHtml(b.id) + '\')" title="Eliminar">🗑️</button>' +
                    '</div>' +
                '</div>';
            });
            html += '</div>';
        }
        html += '</div>';
    }

    html += '</div></div>';
    return html;
}

// ==========================================================================
// MODAL UNIFICADO DE CREACIÓN Y EDICIÓN (4 APARTADOS + PERSONAS + GRUPOS)
// ==========================================================================

function generarHtmlOpcionesPersonasCalendario() {
    var personas = obtenerPersonasDisponibles();
    return '<option value="">— Ninguna persona vinculada —</option>' +
        personas.map(function(p) {
            var meta = p.ubicacionCategoria ? ' (' + p.ubicacionCategoria + ')' : '';
            return '<option value="' + calEscHtml(p.id) + '">' + calEscHtml(p.nombre + meta) + '</option>';
        }).join('');
}

function refrescarSelectoresPersonasCalendario() {
    var opcionesBase = generarHtmlOpcionesPersonasCalendario();

    ['cal-rec-persona', 'cal-dest-persona', 'asistente-rec-persona'].forEach(function(selectId) {
        var sel = document.getElementById(selectId);
        if (sel) {
            var valPrev = sel.value;
            sel.innerHTML = opcionesBase;
            if (valPrev) sel.value = valPrev;
        }
    });

    renderizarMultiSelectorPersonasEvento();
}

function renderizarMultiSelectorPersonasEvento() {
    var cont = document.getElementById('cal-ev-personas-multiselect');
    if (!cont) return;

    var inFiltro = document.getElementById('cal-ev-personas-buscar');
    var term = inFiltro ? inFiltro.value.trim().toLowerCase() : '';

    var grupos = obtenerGruposPersonasDisponibles();
    var personas = obtenerPersonasDisponibles();
    var selGrupos = CALENDARIO_ESTADO.grupoIdsSeleccionadosModal.map(String);
    var selPersonas = CALENDARIO_ESTADO.personaIdsSeleccionadosModal.map(String);

    var html = '';

    var gruposFiltrados = grupos.filter(function(g) {
        return !term || String(g.nombre || '').toLowerCase().indexOf(term) !== -1;
    });
    var personasFiltradas = personas.filter(function(p) {
        if (!term) return true;
        return String(p.nombre || '').toLowerCase().indexOf(term) !== -1 ||
               String(p.rol || '').toLowerCase().indexOf(term) !== -1 ||
               String(p.ubicacionCategoria || '').toLowerCase().indexOf(term) !== -1;
    });

    if (grupos.length === 0 && personas.length === 0) {
        cont.innerHTML = '<div style="font-size:12px; color:#94a3b8; padding:10px; text-align:center;">No hay contactos ni grupos en <strong>Personas</strong> todavía.</div>';
        actualizarContadorVinculadosModal();
        return;
    }

    if (gruposFiltrados.length > 0) {
        html += '<div class="cal-multiselect-group-header">Grupos de Personas (' + gruposFiltrados.length + ')</div>';
        gruposFiltrados.forEach(function(g) {
            var checked = selGrupos.indexOf(String(g.id)) !== -1 ? 'checked' : '';
            var memCount = Array.isArray(g.personaIds) ? g.personaIds.length : 0;
            html += '<label class="grupo-miembro-check-row">' +
                '<input type="checkbox" class="cal-ev-check-grupo" value="' + calEscHtml(g.id) + '" ' + checked + ' onchange="toggleSeleccionGrupoModalEvento(this.value, this.checked)">' +
                '<span style="flex:1; min-width:0;">' +
                    '<strong style="color:#f8fafc; font-size:12.5px;">' + calEscHtml(g.icono || '👥') + ' ' + calEscHtml(g.nombre) + '</strong>' +
                    ' <span style="font-size:11px; color:#a5b4fc;">(' + memCount + ' personas)</span>' +
                '</span>' +
            '</label>';
        });
    }

    if (personasFiltradas.length > 0) {
        html += '<div class="cal-multiselect-group-header">Contactos Individuales (' + personasFiltradas.length + ')</div>';
        personasFiltradas.forEach(function(p) {
            var checked = selPersonas.indexOf(String(p.id)) !== -1 ? 'checked' : '';
            html += '<label class="grupo-miembro-check-row">' +
                '<input type="checkbox" class="cal-ev-check-persona" value="' + calEscHtml(p.id) + '" ' + checked + ' onchange="toggleSeleccionPersonaModalEvento(this.value, this.checked)">' +
                '<span style="flex:1; min-width:0;">' +
                    '<strong style="color:#f8fafc; font-size:12.5px;">👤 ' + calEscHtml(p.nombre) + '</strong>' +
                    (p.rol ? ' <span style="font-size:11px; color:#94a3b8;">· ' + calEscHtml(p.rol) + '</span>' : '') +
                '</span>' +
            '</label>';
        });
    }

    if (!html) {
        html = '<div style="font-size:12px; color:#94a3b8; padding:10px; text-align:center;">Sin coincidencias para "' + calEscHtml(term) + '".</div>';
    }

    cont.innerHTML = html;
    actualizarContadorVinculadosModal();
}

function toggleSeleccionPersonaModalEvento(personaId, checked) {
    var list = CALENDARIO_ESTADO.personaIdsSeleccionadosModal.map(String);
    var key = String(personaId);
    if (checked && list.indexOf(key) === -1) list.push(key);
    if (!checked) list = list.filter(function(id) { return id !== key; });
    CALENDARIO_ESTADO.personaIdsSeleccionadosModal = list;
    actualizarContadorVinculadosModal();
}

function toggleSeleccionGrupoModalEvento(grupoId, checked) {
    var list = CALENDARIO_ESTADO.grupoIdsSeleccionadosModal.map(String);
    var key = String(grupoId);
    if (checked && list.indexOf(key) === -1) list.push(key);
    if (!checked) list = list.filter(function(id) { return id !== key; });
    CALENDARIO_ESTADO.grupoIdsSeleccionadosModal = list;
    actualizarContadorVinculadosModal();
}

function actualizarContadorVinculadosModal() {
    var lbl = document.getElementById('cal-ev-vinculados-count');
    if (!lbl) return;
    var gLen = CALENDARIO_ESTADO.grupoIdsSeleccionadosModal.length;
    var pLen = CALENDARIO_ESTADO.personaIdsSeleccionadosModal.length;
    var parts = [];
    if (gLen > 0) parts.push(gLen + (gLen === 1 ? ' grupo' : ' grupos'));
    if (pLen > 0) parts.push(pLen + (pLen === 1 ? ' persona' : ' personas'));
    lbl.textContent = parts.length > 0 ? parts.join(' + ') : '0 seleccionados';
}

function filtrarOpcionesPersonasModalEvento() {
    renderizarMultiSelectorPersonasEvento();
}

function seleccionarTipoModalCalendario(tipo) {
    CALENDARIO_ESTADO.modalTipo = tipo || 'recordatorio';
    var tipos = ['recordatorio', 'evento', 'destacado', 'cronograma'];
    tipos.forEach(function(t) {
        var btn = document.getElementById('tab-cal-modal-' + t);
        var pane = document.getElementById('cal-pane-' + t);
        if (btn) btn.classList.toggle('active', t === CALENDARIO_ESTADO.modalTipo);
        if (pane) pane.style.display = (t === CALENDARIO_ESTADO.modalTipo) ? 'block' : 'none';
    });

    var editId = document.getElementById('cal-modal-edit-id');
    var esEdicion = editId && editId.value.trim() !== '';
    var icons = { recordatorio: '🔔', evento: '📆', destacado: '⭐', cronograma: '🕒' };
    var labels = {
        recordatorio: esEdicion ? 'EDITAR RECORDATORIO' : 'NUEVO RECORDATORIO',
        evento: esEdicion ? 'EDITAR EVENTO' : 'NUEVO EVENTO',
        destacado: esEdicion ? 'EDITAR DÍA DESTACADO' : 'NUEVO DÍA DESTACADO',
        cronograma: esEdicion ? 'EDITAR RUTINA SEMANAL' : 'NUEVO BLOQUE SEMANAL'
    };
    var icoEl = document.getElementById('cal-modal-header-icon');
    var titEl = document.getElementById('cal-modal-header-title');
    if (icoEl) icoEl.textContent = icons[CALENDARIO_ESTADO.modalTipo] || '📅';
    if (titEl) titEl.textContent = labels[CALENDARIO_ESTADO.modalTipo] || 'PROGRAMAR EN CALENDARIO';

    if (CALENDARIO_ESTADO.modalTipo === 'evento') {
        recalcularFinEventoYConflictos();
    }
}

function _esEventoBoomEnModalCal() {
    var titEl = document.getElementById('cal-ev-titulo');
    var selTipo = document.getElementById('cal-ev-vincular-tipo');
    var selLab = document.getElementById('cal-ev-labor');
    var tit = titEl ? titEl.value.trim() : '';
    var esLabBoom = Boolean(selTipo && selTipo.value === 'labor' && selLab && selLab.value === 'LAB-BOOM');
    return esLabBoom || /\bboom\b/i.test(tit);
}

function _renderizarCargaYAlertasEventoModal(params) {
    var fechaStr = params.fechaStr || '';
    var inicioStr = params.inicioStr || '';
    var calc = params.calc || null;
    var excludeId = params.excludeId || '';
    var desdeGuardado = !!params.desdeGuardado;

    var cargaCard = document.getElementById('cal-ev-carga-dia-card');
    var alertaBox = document.getElementById('cal-ev-conflicto-alerta');
    var chkAuto = document.getElementById('cal-ev-auto-reubicar');
    var autoReubicar = !!(chkAuto && chkAuto.checked);
    var esEventoBoom = _esEventoBoomEnModalCal();

    if (!fechaStr || !calc) {
        if (cargaCard) { cargaCard.style.display = 'none'; cargaCard.innerHTML = ''; }
        if (alertaBox) { alertaBox.style.display = 'none'; alertaBox.innerHTML = ''; }
        return null;
    }

    var choques = detectarChoquesEvento(fechaStr, inicioStr, calc.duracionMinutos, excludeId);
    var disp = choques.disponibilidadDia;
    var sigActual = fechaStr + '|' + inicioStr + '|' + calc.duracionMinutos;
    if (!desdeGuardado && CALENDARIO_ESTADO.confirmarForzadoSig && CALENDARIO_ESTADO.confirmarForzadoSig !== sigActual) {
        CALENDARIO_ESTADO.confirmarForzadoSig = '';
    }

    // 1. Card visual de carga real del día
    if (cargaCard && disp) {
        var titDia = disp.esHoy ? 'Carga de Hoy' : ('Carga · ' + formatearFechaLegibleCorta(fechaStr));
        var libreTxt = disp.esPasado
            ? 'Fecha pasada'
            : (disp.libreRestanteMin > 0 ? (formatearDuracionLegible(disp.libreRestanteMin) + ' libres') : 'Sin margen libre');
        var fuenteBadges = [];
        if (disp.resumenFuentes.boom) fuenteBadges.push('🚀 Boom 08:00–16:30');
        if (disp.resumenFuentes.eventos > 0) fuenteBadges.push('📆 ' + disp.resumenFuentes.eventos + ' evento(s)');
        if (disp.resumenFuentes.rutinas > 0) fuenteBadges.push('🕒 ' + disp.resumenFuentes.rutinas + ' rutina(s)');
        if (disp.resumenFuentes.quests > 0) fuenteBadges.push('⚔️ ' + disp.resumenFuentes.quests + ' quest(s)');
        var badgeIcon = disp.estado === 'full' ? '🔴' : (disp.estado === 'cargado' ? '🟡' : '🟢');

        cargaCard.innerHTML =
            '<div class="cal-day-load-head">' +
                '<span>📊 ' + calEscHtml(titDia) + ' <span style="color:#94a3b8; font-weight:600;">(' + calEscHtml(disp.ventana.horaInicio + '–' + disp.ventana.horaFin) + ')</span></span>' +
                '<span class="cal-day-load-badge is-' + disp.estado + '">' + badgeIcon + ' ' + calEscHtml(disp.etiquetaEstado) + ' · ' + disp.porcentajeOcupacion + '%</span>' +
            '</div>' +
            '<div class="cal-day-load-track"><div class="cal-day-load-fill is-' + disp.estado + '" style="width:' + disp.porcentajeOcupacion + '%;"></div></div>' +
            '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-top:6px; font-size:11px; color:#94a3b8;">' +
                '<span>Ocupado: <strong style="color:#e2e8f0;">' + calEscHtml(formatearDuracionLegible(disp.ocupadoMin) || '0 min') + '</strong> · Disponible: <strong style="color:' + (disp.estaFull ? '#fca5a5' : '#6ee7b7') + ';">' + calEscHtml(libreTxt) + '</strong></span>' +
                (fuenteBadges.length > 0 ? '<span style="color:#64748b;">' + calEscHtml(fuenteBadges.join(' · ')) + '</span>' : '') +
            '</div>';
        cargaCard.style.display = 'block';
    }

    // 2. Alertas inteligentes (Día Full, Choques, Boom, Descanso, Rutina) + Sugerencias 1-toque
    var hayChoqueEvento = choques.eventosSolapados.length > 0;
    var hayChoqueBoom = Boolean(choques.boomSolapado && !esEventoBoom);
    var hayDiaFull = Boolean(disp && disp.estaFull);
    var requiereAlternativa = hayDiaFull || hayChoqueEvento || hayChoqueBoom;

    var sugerencias = [];
    if (alertaBox) {
        var msgs = [];

        if (hayDiaFull) {
            var textoFull = '';
            if (disp.razonFull === 'saturado_y_no_cabe') {
                textoFull = '<strong>🚫 Día FULL (' + disp.porcentajeOcupacion + '% ocupado):</strong> este día ya está saturado y no queda ningún hueco libre continuo de <strong>' + calEscHtml(formatearDuracionLegible(calc.duracionMinutos)) + '</strong>. Te conviene agendarlo para otro día.';
            } else if (disp.razonFull === 'saturado') {
                textoFull = '<strong>🚫 Día FULL (' + disp.porcentajeOcupacion + '% ocupado):</strong> ya tienes casi todo tu día consumido (solo quedan ' + calEscHtml(formatearDuracionLegible(disp.libreRestanteMin)) + ' libres). Conviene pasarlo a un día con más espacio.';
            } else {
                var maxTxt = disp.mayorHuecoMin > 0 ? ('el mayor hueco continuo restante es de ' + formatearDuracionLegible(disp.mayorHuecoMin)) : 'no quedan huecos útiles restantes en ese día';
                textoFull = '<strong>🚫 Día sin espacio para ' + calEscHtml(formatearDuracionLegible(calc.duracionMinutos)) + ':</strong> ' + calEscHtml(maxTxt) + '. Conviene agendarlo para otro día.';
            }
            msgs.push('<div class="cal-conflict-banner is-full">' + textoFull + '</div>');
        }

        if (hayChoqueEvento) {
            var nombresEv = choques.eventosSolapados.map(function(e) {
                return '"' + calEscHtml(e.titulo) + '" (' + calEscHtml(e.horaInicio) + '–' + calEscHtml(e.horaFin || '') + ')';
            }).join(', ');
            msgs.push('<div class="cal-conflict-banner is-error">⚠️ <strong>Conflicto con otro Evento:</strong> se solapa con ' + nombresEv + '.</div>');
        }

        if (hayChoqueBoom) {
            msgs.push('<div class="cal-conflict-banner is-warn">💼 <strong>Turno Boom Solutions:</strong> entre 08:00 y 16:30 estás en horario laboral. Elige después de las 16:30 o en otro día libre.</div>');
        }

        if (choques.fueraDeSueno) {
            msgs.push('<div class="cal-conflict-banner is-warn">😴 <strong>Fuera de tu jornada habitual:</strong> tu ventana activa configurada es ' + calEscHtml(choques.fueraDeSueno.horaDespertar + '–' + choques.fueraDeSueno.horaDormir) + '.</div>');
        }

        if (choques.rutinasDesplazadas.length > 0) {
            var nombresRut = choques.rutinasDesplazadas.map(function(r) {
                return '"' + calEscHtml(r.titulo) + '" (' + calEscHtml(r.horaInicio) + '–' + calEscHtml(r.horaFin) + ')';
            }).join(', ');
            msgs.push('<div class="cal-conflict-banner is-info">ℹ️ <strong>Prioridad sobre Cronograma Base:</strong> coincide con ' + nombresRut + '. El Evento tendrá prioridad visual ese día sin alterar tu rutina semanal.</div>');
        }

        if (requiereAlternativa) {
            sugerencias = buscarMejoresEspaciosCalendario(fechaStr, inicioStr, calc.duracionMinutos, excludeId, { maxResultados: 4 });
            var htmlChips = '';
            if (sugerencias.length > 0) {
                var mejor = sugerencias[0];
                var autoGuardarChip = desdeGuardado ? 'true' : 'false';
                var verboChip = desdeGuardado ? 'Agendar en' : 'Pasar a';
                htmlChips += '<div class="cal-slot-suggestions-wrap">' +
                    '<div style="font-size:11.5px; font-weight:700; color:' + (desdeGuardado ? '#fde68a' : '#cbd5e1') + ';">' +
                        (desdeGuardado ? '📌 Elige cómo resolverlo con 1 toque:' : '✨ Espacios libres recomendados (toca para acomodar):') +
                    '</div>' +
                    '<div class="cal-slot-chips-row">' +
                        sugerencias.map(function(s, idx) {
                            var esMejor = idx === 0;
                            var prefDia = s.esMismoDia ? 'Hoy' : s.fechaLegible;
                            var etiqueta = (esMejor ? ('✨ ' + verboChip + ' ') : '📅 ') + prefDia + ' · ' + s.horaInicio + '–' + s.horaFin + ' (' + s.porcentajeOcupacionDia + '%)';
                            return '<button type="button" class="cal-slot-suggestion-chip ' + (esMejor ? 'is-best' : '') + '" onclick="aplicarHuecoSugeridoEnModalEvento(\'' + s.fecha + '\', \'' + s.horaInicio + '\', ' + autoGuardarChip + ')">' + calEscHtml(etiqueta) + '</button>';
                        }).join('');
                if (desdeGuardado) {
                    htmlChips += '<button type="button" class="cal-slot-suggestion-chip is-force" onclick="confirmarForzarEventoModal(\'' + calEscHtml(sigActual) + '\')">⚠️ Agendar aquí de todas formas</button>';
                }
                htmlChips += '</div>';
                if (autoReubicar && !desdeGuardado) {
                    htmlChips += '<div style="font-size:11px; color:#a5b4fc;">✨ Auto-organizar activo: al guardar se agendará automáticamente en <strong>' + calEscHtml((mejor.esMismoDia ? 'Hoy' : mejor.fechaLegible) + ' · ' + mejor.horaInicio + '–' + mejor.horaFin) + '</strong>.</div>';
                }
                htmlChips += '</div>';
            } else {
                htmlChips += '<div class="cal-conflict-banner is-warn" style="margin-top:6px;">No se encontró un hueco libre continuo en los próximos 21 días para esta duración.' +
                    (desdeGuardado ? ' <button type="button" class="cal-slot-suggestion-chip is-force" style="margin-left:6px;" onclick="confirmarForzarEventoModal(\'' + calEscHtml(sigActual) + '\')">⚠️ Guardar de todas formas</button>' : '') +
                    '</div>';
            }
            msgs.push(htmlChips);
        }

        if (msgs.length > 0) {
            alertaBox.innerHTML = msgs.join('');
            alertaBox.style.display = 'block';
        } else {
            alertaBox.style.display = 'none';
            alertaBox.innerHTML = '';
        }
    }

    return {
        choques: choques,
        disponibilidadDia: disp,
        hayDiaFull: hayDiaFull,
        hayChoqueEvento: hayChoqueEvento,
        hayChoqueBoom: hayChoqueBoom,
        requiereAlternativa: requiereAlternativa,
        sugerencias: sugerencias,
        sigActual: sigActual
    };
}

function recalcularFinEventoYConflictos(opts) {
    var inFecha = document.getElementById('cal-ev-fecha');
    var inInicio = document.getElementById('cal-ev-inicio');
    var inDurVal = document.getElementById('cal-ev-duracion-val');
    var inDurUnit = document.getElementById('cal-ev-duracion-unit');
    var preview = document.getElementById('cal-ev-hora-fin-preview');
    var inEditId = document.getElementById('cal-modal-edit-id');

    var fechaStr = inFecha ? inFecha.value : '';
    var inicioStr = inInicio ? inInicio.value : '';
    var val = inDurVal ? inDurVal.value : '';
    var unit = inDurUnit ? inDurUnit.value : 'min';

    var calc = calcularHoraFinDesdeDuracion(inicioStr, val, unit);
    if (preview) {
        if (calc) {
            preview.textContent = '⏱️ Finaliza: ' + calc.horaFin + (calc.cruzaMedianoche ? ' (+1 día)' : '');
            preview.classList.add('is-valid');
        } else {
            preview.textContent = '⏱️ Hora inválida';
            preview.classList.remove('is-valid');
        }
    }

    var excludeId = inEditId ? inEditId.value.trim() : '';
    return _renderizarCargaYAlertasEventoModal({
        fechaStr: fechaStr,
        inicioStr: inicioStr,
        calc: calc,
        excludeId: excludeId,
        desdeGuardado: Boolean(opts && opts.desdeGuardado)
    });
}

function aplicarHuecoSugeridoEnModalEvento(fechaStr, horaInicioStr, autoGuardar) {
    var inFecha = document.getElementById('cal-ev-fecha');
    var inInicio = document.getElementById('cal-ev-inicio');
    if (!inFecha || !inInicio || !fechaStr || !horaInicioStr) return false;

    inFecha.value = fechaStr;
    inInicio.value = horaInicioStr;
    CALENDARIO_ESTADO.confirmarForzadoSig = '';

    if (typeof actualizarPreviewSerieModalCal === 'function') actualizarPreviewSerieModalCal('ev');
    recalcularFinEventoYConflictos();

    if (autoGuardar) {
        return guardarNuevoEvento({ forzar: false });
    }
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('🗓️ Movido a ' + formatearFechaLegibleCorta(fechaStr) + ' · ' + horaInicioStr, '✨');
    }
    return true;
}

function autoAcomodarEventoEnModal(autoGuardar) {
    var inFecha = document.getElementById('cal-ev-fecha');
    var inInicio = document.getElementById('cal-ev-inicio');
    var inDurVal = document.getElementById('cal-ev-duracion-val');
    var inDurUnit = document.getElementById('cal-ev-duracion-unit');
    var inEditId = document.getElementById('cal-modal-edit-id');

    var fechaStr = inFecha ? inFecha.value : '';
    var inicioStr = inInicio ? inInicio.value : '09:00';
    var calc = calcularHoraFinDesdeDuracion(inicioStr, inDurVal ? inDurVal.value : 60, inDurUnit ? inDurUnit.value : 'min');
    var durMin = calc ? calc.duracionMinutos : 60;
    var excludeId = inEditId ? inEditId.value.trim() : '';

    var sugs = buscarMejoresEspaciosCalendario(fechaStr, inicioStr, durMin, excludeId, { maxResultados: 3 });
    if (sugs.length === 0) {
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('No hay espacios libres continuos de ' + formatearDuracionLegible(durMin) + ' en los próximos 21 días.', '⚠️');
        }
        return null;
    }
    var mejor = sugs[0];
    aplicarHuecoSugeridoEnModalEvento(mejor.fecha, mejor.horaInicio, !!autoGuardar);
    return mejor;
}

function confirmarForzarEventoModal(sig) {
    CALENDARIO_ESTADO.confirmarForzadoSig = String(sig || '');
    return guardarNuevoEvento({ forzar: true });
}

function poblarSelectoresAutomatizacionCalendario() {
    var skills = (window.APP_STATE && Array.isArray(APP_STATE.habilidades)) ? APP_STATE.habilidades : [];
    var htmlSkills = skills.length > 0
        ? skills.map(function(sk) {
            var hrs = (typeof formatearHorasSkill === 'function') ? formatearHorasSkill(sk.horasTotales) : (Number(sk.horasTotales) || 0).toFixed(1);
            return '<option value="' + calEscHtml(sk.id) + '">' + calEscHtml((sk.icono || '⚡') + ' ' + sk.nombre + ' (' + hrs + 'h)') + '</option>';
        }).join('')
        : '<option value="">— Crea habilidades primero en Progreso &gt; Skills —</option>';

    ['cal-ev-skill', 'cal-cro-skill'].forEach(function(selId) {
        var el = document.getElementById(selId);
        if (el) {
            var prev = el.value;
            el.innerHTML = htmlSkills;
            if (prev) el.value = prev;
        }
    });

    var laboresList = (typeof LABORES_OFICIALES !== 'undefined' && Array.isArray(LABORES_OFICIALES) && LABORES_OFICIALES.length > 0)
        ? LABORES_OFICIALES
        : [CAL_LABORES_META_FALLBACK['LAB-BOOM'], CAL_LABORES_META_FALLBACK['LAB-BARBER'], CAL_LABORES_META_FALLBACK['LAB-TRAINER']];
    var htmlLabs = laboresList.map(function(l) {
        return '<option value="' + calEscHtml(l.id) + '">' + calEscHtml((l.icono || '💼') + ' ' + l.nombre) + '</option>';
    }).join('');

    ['cal-ev-labor', 'cal-cro-labor'].forEach(function(selId) {
        var el = document.getElementById(selId);
        if (el) {
            var prev = el.value;
            el.innerHTML = htmlLabs;
            if (prev) el.value = prev;
        }
    });

    if (typeof refrescarEstadoSilencioNativoCal === 'function') {
        refrescarEstadoSilencioNativoCal(true);
    }
}

function actualizarPreviewSerieModalCal(prefix) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var chkSerie = document.getElementById('cal-' + p + '-serie-activo');
    var wrap = document.getElementById('cal-' + p + '-serie-wrap');
    var elPrev = document.getElementById('cal-' + p + '-serie-preview');
    var on = !!(chkSerie && chkSerie.checked);
    if (wrap) wrap.style.display = on ? 'block' : 'none';
    if (!on || !elPrev) return;

    var inIni = document.getElementById('cal-' + p + '-inicio');
    var hIni = (inIni && inIni.value) ? inIni.value : '08:00';
    var minIni = parseHoraAMinutos(hIni);
    if (minIni === null) minIni = 480;
    var hoyCl = _obtenerClaveHoyCalendario();
    var startMs = obtenerFechaHoraMs(hoyCl, formatearMinutosAHora(minIni));
    var serieCfg = _leerSerieModalCal(p);
    var tit = (document.getElementById('cal-' + p + '-titulo') || {}).value || 'tu horario';
    var pasos = _calcularPasosSeriePreAvisos(hoyCl, startMs, serieCfg, 'PREV', tit, false);
    if (pasos.length === 0) {
        elPrev.textContent = 'Ajusta la anticipación o intervalo para generar avisos antes de las ' + hIni + '.';
        return;
    }
    var horasStr = pasos.map(function(s) { return s.hhmm; }).join(' · ');
    var ejemploVoz = pasos[1] ? pasos[1].voiceText : pasos[0].voiceText;
    elPrev.innerHTML = '⏰ <strong>' + pasos.length + ' avisos</strong> para inicio <strong>' + calEscHtml(formatearMinutosAHora(minIni)) + '</strong>: <span style="color:#f8fafc;">' + calEscHtml(horasStr) + '</span>' +
        (serieCfg.vozHora ? ('<br>🗣️ Ej. voz: <em>«' + calEscHtml(ejemploVoz) + '»</em>') : '');
}

function _leerSerieModalCal(prefix) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var chkSerie = document.getElementById('cal-' + p + '-serie-activo');
    var inAnt = document.getElementById('cal-' + p + '-serie-anticipacion');
    var inCant = document.getElementById('cal-' + p + '-serie-cantidad');
    var inInt = document.getElementById('cal-' + p + '-serie-intervalo');
    var chkVoz = document.getElementById('cal-' + p + '-serie-voz');
    return normalizarSeriePreAvisosCal({
        activo: !!(chkSerie && chkSerie.checked),
        anticipacionMin: inAnt ? parseInt(inAnt.value, 10) : 60,
        cantidad: inCant ? parseInt(inCant.value, 10) : 6,
        intervaloMin: inInt ? parseInt(inInt.value, 10) : 10,
        vozHora: chkVoz ? !!chkVoz.checked : true
    }, false);
}

function onCambioSeriePreAvisosModalCal(prefix, desdeUsuario) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var chkSerie = document.getElementById('cal-' + p + '-serie-activo');
    if (desdeUsuario && chkSerie) chkSerie.dataset.manual = '1';
    actualizarPreviewSerieModalCal(p);
}

function probarVozSerieModalCal(prefix) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var inIni = document.getElementById('cal-' + p + '-inicio');
    var hIni = (inIni && inIni.value) ? inIni.value : '08:00';
    var minIni = parseHoraAMinutos(hIni);
    if (minIni === null) minIni = 480;
    var hoyCl = _obtenerClaveHoyCalendario();
    var startMs = obtenerFechaHoraMs(hoyCl, formatearMinutosAHora(minIni));
    var serieCfg = _leerSerieModalCal(p);
    var tit = ((document.getElementById('cal-' + p + '-titulo') || {}).value || '').trim() || 'Boom Solutions';
    var pasos = _calcularPasosSeriePreAvisos(hoyCl, startMs, Object.assign({}, serieCfg, { activo: true }), 'TEST', tit, false);
    var sample = pasos[1] || pasos[0];
    var frase = (sample && sample.voiceText) ? sample.voiceText : construirTextoVozHoraMonarca(new Date(), tit, 50);
    anunciarVozHoraMonarca(frase, 'tono_zen', { esPrueba: true });
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('🔊 ' + frase, '🗣️');
    }
}

function actualizarUIPanelAutomatizacionCal(prefix) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var chkSil = document.getElementById('cal-' + p + '-silenciar');
    var wrapSilModo = document.getElementById('cal-' + p + '-silencio-modo-wrap');
    var selSilModo = document.getElementById('cal-' + p + '-silencio-modo');
    var dndWarn = document.getElementById('cal-' + p + '-dnd-warn');
    var selTipo = document.getElementById('cal-' + p + '-vincular-tipo');
    var wrapSkill = document.getElementById('cal-' + p + '-skill-wrap');
    var wrapLabor = document.getElementById('cal-' + p + '-labor-wrap');
    var selLabor = document.getElementById('cal-' + p + '-labor');
    var selSkill = document.getElementById('cal-' + p + '-skill');
    var chkFin = document.getElementById('cal-' + p + '-preguntar-fin');
    var wrapHoras = document.getElementById('cal-' + p + '-horas-wrap');
    var hintEl = document.getElementById('cal-' + p + '-horas-hint');

    if (chkSil && document.activeElement === chkSil) {
        chkSil.dataset.manual = '1';
    }

    var silOn = !!(chkSil && chkSil.checked);
    if (wrapSilModo) wrapSilModo.style.display = silOn ? 'block' : 'none';

    var esNativoAndroid = Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    var modoVal = selSilModo ? selSilModo.value : 'silent';
    var dndOk = !CALENDARIO_ESTADO.silencioEstadoNativo || CALENDARIO_ESTADO.silencioEstadoNativo.dndPolicyGranted !== false;
    if (dndWarn) {
        dndWarn.style.display = (silOn && esNativoAndroid && modoVal === 'silent' && !dndOk) ? 'flex' : 'none';
    }

    var vincTipo = selTipo ? selTipo.value : '';
    if (wrapSkill) wrapSkill.style.display = vincTipo === 'skill' ? 'block' : 'none';
    if (wrapLabor) wrapLabor.style.display = vincTipo === 'labor' ? 'block' : 'none';

    var finOn = !!(chkFin && chkFin.checked);
    if (wrapHoras) wrapHoras.style.display = finOn ? 'block' : 'none';

    if (hintEl) {
        if (vincTipo === 'skill') {
            var skTxt = (selSkill && selSkill.options[selSkill.selectedIndex]) ? selSkill.options[selSkill.selectedIndex].text.replace(/\s*\([^)]*\)$/, '') : 'esta habilidad';
            hintEl.textContent = 'Al terminar preguntará "¿Lo hiciste?" para sumar estas horas directamente a «' + skTxt + '» en Skills.';
        } else if (vincTipo === 'labor') {
            var labIdV = selLabor ? selLabor.value : '';
            if (labIdV === 'LAB-BOOM') {
                hintEl.textContent = 'Al salir (ej. 4:30 PM) abrirá el panel de jornada de Boom Solutions (8.0h netas) sin duplicar si ya marcaste el día.';
            } else {
                var labM = normalizarMetaLaborCalendario(labIdV);
                hintEl.textContent = 'Al terminar abrirá el panel para confirmar horas trabajadas y honorarios opcionales en «' + (labM ? labM.nombre : 'Labores') + '».';
            }
        } else {
            hintEl.textContent = 'Al finalizar este bloque preguntará "¿Lo hiciste hoy?" para llevar control de cumplimiento (+10 EXP).';
        }
    }
    actualizarPreviewSerieModalCal(p);
}

function recalcularHorasSugeridasModalCal(prefix, forzar) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var inHoras = document.getElementById('cal-' + p + '-horas');
    if (!inHoras) return;
    if (!forzar && inHoras.dataset.manual === '1') return;

    var selTipo = document.getElementById('cal-' + p + '-vincular-tipo');
    var selLabor = document.getElementById('cal-' + p + '-labor');
    var laborId = (selTipo && selTipo.value === 'labor' && selLabor) ? selLabor.value : '';

    var sug = 1.0;
    if (p === 'ev') {
        var hIni = (document.getElementById('cal-ev-inicio') || {}).value || '';
        var durVal = (document.getElementById('cal-ev-duracion-val') || {}).value || '60';
        var durUnit = (document.getElementById('cal-ev-duracion-unit') || {}).value || 'min';
        var calc = calcularHoraFinDesdeDuracion(hIni, durVal, durUnit);
        sug = _calCalcularHorasSugeridasBloque(hIni, calc ? calc.horaFin : '', calc ? calc.duracionMinutos : 60, laborId);
    } else {
        var cIni = (document.getElementById('cal-cro-inicio') || {}).value || '';
        var cFin = (document.getElementById('cal-cro-fin') || {}).value || '';
        sug = _calCalcularHorasSugeridasBloque(cIni, cFin, 0, laborId);
    }
    inHoras.value = sug;
}

function _aplicarDefaultsBoomEnModalCal(prefix, esBoom) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var chkSil = document.getElementById('cal-' + p + '-silenciar');
    var chkSerie = document.getElementById('cal-' + p + '-serie-activo');
    var inAnt = document.getElementById('cal-' + p + '-serie-anticipacion');
    var inCant = document.getElementById('cal-' + p + '-serie-cantidad');
    var inInt = document.getElementById('cal-' + p + '-serie-intervalo');
    var chkVoz = document.getElementById('cal-' + p + '-serie-voz');

    if (chkSil && chkSil.dataset.manual !== '1') {
        chkSil.checked = Boolean(esBoom);
    }
    if (chkSerie && chkSerie.dataset.manual !== '1') {
        chkSerie.checked = Boolean(esBoom);
        if (esBoom) {
            if (inAnt) inAnt.value = '60';
            if (inCant) inCant.value = '6';
            if (inInt) inInt.value = '10';
            if (chkVoz) chkVoz.checked = true;
        }
    }
}

function onCambioTipoVinculoCal(prefix, desdeUsuario) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var selTipo = document.getElementById('cal-' + p + '-vincular-tipo');
    var selLabor = document.getElementById('cal-' + p + '-labor');
    var chkFin = document.getElementById('cal-' + p + '-preguntar-fin');

    if (desdeUsuario && selTipo) {
        selTipo.dataset.manual = '1';
    }
    var val = selTipo ? selTipo.value : '';
    if (desdeUsuario && (val === 'skill' || val === 'labor') && chkFin) {
        chkFin.checked = true;
    }
    if (desdeUsuario) {
        var esBoom = (val === 'labor' && selLabor && selLabor.value === 'LAB-BOOM');
        _aplicarDefaultsBoomEnModalCal(p, esBoom);
    }
    recalcularHorasSugeridasModalCal(p, false);
    actualizarUIPanelAutomatizacionCal(p);
}

function onCambioLaborSeleccionadaCal(prefix, desdeUsuario) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var selLabor = document.getElementById('cal-' + p + '-labor');
    var selTipo = document.getElementById('cal-' + p + '-vincular-tipo');
    var esBoom = Boolean(selTipo && selTipo.value === 'labor' && selLabor && selLabor.value === 'LAB-BOOM');
    if (desdeUsuario) {
        _aplicarDefaultsBoomEnModalCal(p, esBoom);
    }
    recalcularHorasSugeridasModalCal(p, true);
    actualizarUIPanelAutomatizacionCal(p);
}

function onInputTituloBloqueCal(prefix) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var editId = (document.getElementById('cal-modal-edit-id') || {}).value || '';
    if (String(editId).trim()) return;

    var inTit = document.getElementById('cal-' + p + '-titulo');
    var titulo = inTit ? inTit.value : '';
    var hIni = '';
    var hFin = '';
    var durM = 0;
    if (p === 'ev') {
        hIni = (document.getElementById('cal-ev-inicio') || {}).value || '';
        var c = calcularHoraFinDesdeDuracion(hIni, (document.getElementById('cal-ev-duracion-val') || {}).value, (document.getElementById('cal-ev-duracion-unit') || {}).value);
        if (c) { hFin = c.horaFin; durM = c.duracionMinutos; }
    } else {
        hIni = (document.getElementById('cal-cro-inicio') || {}).value || '';
        hFin = (document.getElementById('cal-cro-fin') || {}).value || '';
    }

    var inf = inferirAutomatizacionPorTituloCal(titulo, hIni, hFin, durM);
    var selTipo = document.getElementById('cal-' + p + '-vincular-tipo');
    var selSkill = document.getElementById('cal-' + p + '-skill');
    var selLabor = document.getElementById('cal-' + p + '-labor');
    var chkFin = document.getElementById('cal-' + p + '-preguntar-fin');

    if (selTipo && selTipo.dataset.manual !== '1') {
        if (inf.matched) {
            selTipo.value = inf.vincularTipo;
            if (inf.vincularTipo === 'skill' && selSkill && inf.skillId) selSkill.value = inf.skillId;
            if (inf.vincularTipo === 'labor' && selLabor && inf.laborId) selLabor.value = inf.laborId;
            if (chkFin) chkFin.checked = true;
        } else {
            selTipo.value = '';
        }
    }
    var esBoomInf = Boolean(inf.matched && inf.laborId === 'LAB-BOOM') ||
        Boolean(selTipo && selTipo.value === 'labor' && selLabor && selLabor.value === 'LAB-BOOM');
    _aplicarDefaultsBoomEnModalCal(p, esBoomInf);

    recalcularHorasSugeridasModalCal(p, false);
    actualizarUIPanelAutomatizacionCal(p);
}

function _aplicarConfigAutoAModalCal(prefix, cfg, editMode) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var chkSil = document.getElementById('cal-' + p + '-silenciar');
    var selSilModo = document.getElementById('cal-' + p + '-silencio-modo');
    var selTipo = document.getElementById('cal-' + p + '-vincular-tipo');
    var selSkill = document.getElementById('cal-' + p + '-skill');
    var selLabor = document.getElementById('cal-' + p + '-labor');
    var chkFin = document.getElementById('cal-' + p + '-preguntar-fin');
    var inHoras = document.getElementById('cal-' + p + '-horas');
    var chkSerie = document.getElementById('cal-' + p + '-serie-activo');
    var inAnt = document.getElementById('cal-' + p + '-serie-anticipacion');
    var inCant = document.getElementById('cal-' + p + '-serie-cantidad');
    var inInt = document.getElementById('cal-' + p + '-serie-intervalo');
    var chkVoz = document.getElementById('cal-' + p + '-serie-voz');

    if (chkSil) {
        chkSil.checked = !!(cfg && cfg.silenciarTelefono);
        chkSil.dataset.manual = editMode ? '1' : '';
    }
    if (selSilModo) selSilModo.value = (cfg && cfg.modoSilencio === 'vibrate') ? 'vibrate' : 'silent';

    var vincTipo = '';
    if (cfg && cfg.skillId) vincTipo = 'skill';
    else if (cfg && cfg.laborId) vincTipo = 'labor';

    if (selTipo) {
        selTipo.value = vincTipo;
        selTipo.dataset.manual = (editMode || vincTipo) ? '1' : '';
    }
    if (selSkill && cfg && cfg.skillId) {
        var skObj = buscarSkillCal(cfg.skillId, cfg.skillNombre);
        if (skObj) selSkill.value = String(skObj.id);
    }
    if (selLabor && cfg && cfg.laborId) {
        selLabor.value = String(cfg.laborId);
    }
    if (chkFin) {
        chkFin.checked = cfg ? Boolean(cfg.preguntarAlTerminar) : true;
    }
    if (inHoras) {
        if (cfg && Number(cfg.horasAlFinalizar) > 0) {
            inHoras.value = Number(cfg.horasAlFinalizar);
            inHoras.dataset.manual = editMode ? '1' : '';
        } else {
            inHoras.dataset.manual = '';
            recalcularHorasSugeridasModalCal(p, true);
        }
    }

    var esBoomCfg = Boolean(cfg && cfg.laborId === 'LAB-BOOM');
    var sObj = (cfg && cfg.seriePreAvisos)
        ? normalizarSeriePreAvisosCal(cfg.seriePreAvisos, esBoomCfg)
        : normalizarSeriePreAvisosCal(null, esBoomCfg);
    if (chkSerie) {
        chkSerie.checked = !!sObj.activo;
        chkSerie.dataset.manual = editMode ? '1' : '';
    }
    if (inAnt) inAnt.value = String(sObj.anticipacionMin);
    if (inCant) inCant.value = String(sObj.cantidad);
    if (inInt) inInt.value = String(sObj.intervaloMin);
    if (chkVoz) chkVoz.checked = sObj.vozHora !== false;

    actualizarUIPanelAutomatizacionCal(p);
}

function _leerConfigAutoModalCal(prefix, horaIni, horaFin, durMin) {
    var p = prefix === 'ev' ? 'ev' : 'cro';
    var chkSil = document.getElementById('cal-' + p + '-silenciar');
    var selSilModo = document.getElementById('cal-' + p + '-silencio-modo');
    var selTipo = document.getElementById('cal-' + p + '-vincular-tipo');
    var selSkill = document.getElementById('cal-' + p + '-skill');
    var selLabor = document.getElementById('cal-' + p + '-labor');
    var chkFin = document.getElementById('cal-' + p + '-preguntar-fin');
    var inHoras = document.getElementById('cal-' + p + '-horas');

    var vincTipo = selTipo ? selTipo.value : '';
    var skillId = '';
    var skillNombre = '';
    var laborId = '';

    if (vincTipo === 'skill' && selSkill && selSkill.value) {
        skillId = String(selSkill.value);
        var skObj = buscarSkillCal(skillId, '');
        skillNombre = skObj ? String(skObj.nombre || '') : '';
    } else if (vincTipo === 'labor' && selLabor && selLabor.value) {
        laborId = String(selLabor.value);
    }

    var hrsVal = inHoras ? parseFloat(inHoras.value) : NaN;
    var horasFin = (!isNaN(hrsVal) && hrsVal > 0)
        ? Math.round(hrsVal * 100) / 100
        : _calCalcularHorasSugeridasBloque(horaIni, horaFin, durMin, laborId);

    return {
        silenciarTelefono: !!(chkSil && chkSil.checked),
        modoSilencio: (selSilModo && selSilModo.value === 'vibrate') ? 'vibrate' : 'silent',
        skillId: skillId,
        skillNombre: skillNombre,
        laborId: laborId,
        preguntarAlTerminar: !!(chkFin && chkFin.checked),
        horasAlFinalizar: horasFin,
        automatizacionConfigurada: true,
        seriePreAvisos: _leerSerieModalCal(p),
        seriePreAvisosConfigurada: true
    };
}

function abrirAjusteDndMonarca() {
    var plugins = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
    if (plugins && plugins.MonarcaAlarm && typeof plugins.MonarcaAlarm.abrirAjuste === 'function') {
        plugins.MonarcaAlarm.abrirAjuste({ tipo: 'dndPolicy' }).catch(function() {});
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('En Ajustes, activa "Emily" en Acceso a No Molestar.', '🔇');
        }
    } else if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Este permiso se configura en el APK Android.', '📱');
    }
}

function abrirModalNuevoEvento(fechaPredefinida, tipoInicial, editId, horaPredefinida, laborPredefinida, extrasObj) {
    var modal = document.getElementById('modal-nuevo-evento');
    if (!modal) return;

    sanitizarAutomatizacionesCalendario();
    poblarSelectoresAutomatizacionCalendario();

    var fechaBase = fechaPredefinida || formatearClaveFecha(CALENDARIO_ESTADO.anio, CALENDARIO_ESTADO.mes, CALENDARIO_ESTADO.diaSeleccionado);
    var horaDefault = horaPredefinida || '09:00';
    var laborDefault = laborPredefinida ? String(laborPredefinida) : '';
    var editInput = document.getElementById('cal-modal-edit-id');
    if (editInput) editInput.value = editId ? String(editId) : '';
    CALENDARIO_ESTADO.editingCroBaseSig = null;

    var tabsBar = document.getElementById('cal-modal-tabs-bar');
    if (tabsBar) tabsBar.style.display = editId ? 'none' : 'flex';

    // Reset estados iniciales
    CALENDARIO_ESTADO.personaIdsSeleccionadosModal = [];
    CALENDARIO_ESTADO.grupoIdsSeleccionadosModal = [];
    CALENDARIO_ESTADO.confirmarForzadoSig = '';
    var inBuscar = document.getElementById('cal-ev-personas-buscar');
    if (inBuscar) inBuscar.value = '';

    // Limpiar campos Recordatorio
    document.getElementById('cal-rec-titulo').value = '';
    document.getElementById('cal-rec-desc').value = '';
    document.getElementById('cal-rec-fecha').value = fechaBase;
    document.getElementById('cal-rec-hora').value = horaDefault;
    var elRecLab = document.getElementById('cal-rec-labor');
    if (elRecLab) elRecLab.value = laborDefault;

    // Limpiar campos Evento
    document.getElementById('cal-ev-titulo').value = '';
    document.getElementById('cal-ev-desc').value = '';
    document.getElementById('cal-ev-fecha').value = fechaBase;
    document.getElementById('cal-ev-inicio').value = horaDefault;
    document.getElementById('cal-ev-duracion-val').value = 60;
    document.getElementById('cal-ev-duracion-unit').value = 'min';
    document.getElementById('cal-ev-aviso').value = '30';
    document.getElementById('cal-ev-color').value = '#38bdf8';
    var chkAutoReub = document.getElementById('cal-ev-auto-reubicar');
    if (chkAutoReub) chkAutoReub.checked = Boolean(extrasObj && extrasObj.autoReubicar);
    _aplicarConfigAutoAModalCal('ev', {
        silenciarTelefono: laborDefault === 'LAB-BOOM',
        modoSilencio: 'silent',
        laborId: laborDefault,
        preguntarAlTerminar: true,
        horasAlFinalizar: laborDefault === 'LAB-BOOM' ? 8.0 : 1.0,
        seriePreAvisos: normalizarSeriePreAvisosCal(null, laborDefault === 'LAB-BOOM')
    }, false);

    // Limpiar campos Destacado
    document.getElementById('cal-dest-titulo').value = '';
    document.getElementById('cal-dest-desc').value = '';
    document.getElementById('cal-dest-fecha').value = fechaBase;
    document.getElementById('cal-dest-repetir').checked = true;
    document.getElementById('cal-dest-color').value = '#f59e0b';

    // Limpiar campos Cronograma
    document.getElementById('cal-cro-titulo').value = '';
    document.getElementById('cal-cro-inicio').value = horaDefault;
    document.getElementById('cal-cro-fin').value = formatearMinutosAHora((parseHoraAMinutos(horaDefault) || 540) + 60);
    document.getElementById('cal-cro-etiqueta').value = 'Rutina';
    document.getElementById('cal-cro-color').value = '#6366f1';
    var elCroAviso = document.getElementById('cal-cro-aviso');
    if (elCroAviso) elCroAviso.value = '30';
    _aplicarConfigAutoAModalCal('cro', {
        silenciarTelefono: false,
        modoSilencio: 'silent',
        laborId: '',
        skillId: '',
        preguntarAlTerminar: true,
        horasAlFinalizar: 1.0
    }, false);

    var wrapHermanos = document.getElementById('cal-cro-aplicar-hermanos-wrap');
    if (wrapHermanos) wrapHermanos.style.display = 'none';

    var diaSelSemana = obtenerIndiceDiaSemana(fechaBase);
    var selCroDia = document.getElementById('cal-cro-dia');
    var wrapCroMulti = document.getElementById('cal-cro-dias-multi-wrap');
    var checksDia = document.querySelectorAll('.check-cal-cro-dia');
    checksDia.forEach(function(ch) {
        ch.checked = (Number(ch.value) === diaSelSemana);
    });
    if (selCroDia) {
        selCroDia.value = String(diaSelSemana);
        selCroDia.style.display = editId ? 'block' : 'none';
    }
    if (wrapCroMulti) {
        wrapCroMulti.style.display = editId ? 'none' : 'flex';
    }

    var tipoDestino = tipoInicial || (CALENDARIO_ESTADO.seccionActiva === 'eventos' ? 'evento' : (CALENDARIO_ESTADO.seccionActiva === 'destacados' ? 'destacado' : (CALENDARIO_ESTADO.seccionActiva === 'cronograma' ? 'cronograma' : 'recordatorio')));

    // Precargar datos si viene prellenado desde otro módulo (ej: Personas o Buscador de Huecos)
    if (!editId && extrasObj && typeof extrasObj === 'object') {
        if (extrasObj.duracionMinutos) {
            var durExt = Math.max(5, parseInt(extrasObj.duracionMinutos, 10) || 60);
            if (durExt >= 60 && durExt % 60 === 0) {
                document.getElementById('cal-ev-duracion-val').value = durExt / 60;
                document.getElementById('cal-ev-duracion-unit').value = 'horas';
            } else {
                document.getElementById('cal-ev-duracion-val').value = durExt;
                document.getElementById('cal-ev-duracion-unit').value = 'min';
            }
            if (typeof recalcularHorasSugeridasModalCal === 'function') recalcularHorasSugeridasModalCal('ev', false);
        }
        if (extrasObj.titulo) {
            document.getElementById('cal-ev-titulo').value = String(extrasObj.titulo);
            document.getElementById('cal-rec-titulo').value = String(extrasObj.titulo);
            document.getElementById('cal-dest-titulo').value = String(extrasObj.titulo);
            onInputTituloBloqueCal('ev');
        }
        if (extrasObj.descripcion) {
            document.getElementById('cal-ev-desc').value = String(extrasObj.descripcion);
            document.getElementById('cal-rec-desc').value = String(extrasObj.descripcion);
            document.getElementById('cal-dest-desc').value = String(extrasObj.descripcion);
        }
        if (Array.isArray(extrasObj.personaIds)) {
            CALENDARIO_ESTADO.personaIdsSeleccionadosModal = extrasObj.personaIds.map(String);
        } else if (extrasObj.personaId) {
            CALENDARIO_ESTADO.personaIdsSeleccionadosModal = [String(extrasObj.personaId)];
        }
    }

    // Precargar datos si es edición
    if (editId) {
        if (tipoInicial === 'cronograma') {
            var bloque = (APP_STATE.cronogramaSemanal || []).find(function(b) { return String(b.id) === String(editId); });
            if (bloque) {
                tipoDestino = 'cronograma';
                document.getElementById('cal-cro-titulo').value = bloque.titulo || '';
                document.getElementById('cal-cro-inicio').value = bloque.horaInicio || '09:00';
                document.getElementById('cal-cro-fin').value = bloque.horaFin || '10:00';
                document.getElementById('cal-cro-etiqueta').value = bloque.etiqueta || 'Rutina';
                document.getElementById('cal-cro-color').value = bloque.color || '#6366f1';
                if (elCroAviso) elCroAviso.value = String(obtenerMinutosAvisoPrevioCronograma(bloque));
                if (selCroDia) selCroDia.value = String(bloque.diaSemana || 0);
                _aplicarConfigAutoAModalCal('cro', bloque, true);

                var sigNormTit = _calNormTxt(bloque.titulo || '');
                var hermanos = (APP_STATE.cronogramaSemanal || []).filter(function(other) {
                    return other && String(other.id) !== String(bloque.id) &&
                        _calNormTxt(other.titulo || '') === sigNormTit &&
                        String(other.horaInicio || '') === String(bloque.horaInicio || '') &&
                        String(other.horaFin || '') === String(bloque.horaFin || '');
                });
                if (hermanos.length > 0 && wrapHermanos) {
                    CALENDARIO_ESTADO.editingCroBaseSig = {
                        titulo: sigNormTit,
                        horaInicio: String(bloque.horaInicio || ''),
                        horaFin: String(bloque.horaFin || '')
                    };
                    var diasTxt = hermanos.map(function(h) { return DIAS_SEMANA_CORTOS[Number(h.diaSemana)] || ''; }).filter(Boolean).join(', ');
                    var lblHerm = document.getElementById('cal-cro-aplicar-hermanos-lbl');
                    var chkHerm = document.getElementById('cal-cro-aplicar-hermanos');
                    if (lblHerm) {
                        lblHerm.textContent = 'Aplicar cambios también a los otros ' + hermanos.length + ' días de «' + bloque.titulo + '» (' + diasTxt + ')';
                    }
                    if (chkHerm) chkHerm.checked = true;
                    wrapHermanos.style.display = 'block';
                }
            }
        } else {
            var rawItem = (APP_STATE.calendario || []).find(function(c) { return String(c.id) === String(editId); });
            var item = normalizarItemCalendario(rawItem);
            if (item) {
                tipoDestino = item.tipo;
                if (item.tipo === 'recordatorio') {
                    document.getElementById('cal-rec-titulo').value = item.titulo || '';
                    document.getElementById('cal-rec-desc').value = item.descripcion || '';
                    document.getElementById('cal-rec-fecha').value = item.fecha || fechaBase;
                    document.getElementById('cal-rec-hora').value = item.hora || horaDefault;
                    if (elRecLab) elRecLab.value = item.laborId || '';
                } else if (item.tipo === 'evento') {
                    document.getElementById('cal-ev-titulo').value = item.titulo || '';
                    document.getElementById('cal-ev-desc').value = item.descripcion || '';
                    document.getElementById('cal-ev-fecha').value = item.fecha || fechaBase;
                    document.getElementById('cal-ev-inicio').value = item.horaInicio || horaDefault;
                    var durMin = item.duracionMinutos || 60;
                    if (durMin >= 60 && durMin % 60 === 0) {
                        document.getElementById('cal-ev-duracion-val').value = durMin / 60;
                        document.getElementById('cal-ev-duracion-unit').value = 'horas';
                    } else {
                        document.getElementById('cal-ev-duracion-val').value = durMin;
                        document.getElementById('cal-ev-duracion-unit').value = 'min';
                    }
                    document.getElementById('cal-ev-aviso').value = String(obtenerMinutosAvisoPrevioEvento(item));
                    document.getElementById('cal-ev-color').value = item.color || '#38bdf8';
                    CALENDARIO_ESTADO.personaIdsSeleccionadosModal = (item.personaIds || []).map(String);
                    CALENDARIO_ESTADO.grupoIdsSeleccionadosModal = (item.grupoIds || []).map(String);
                    _aplicarConfigAutoAModalCal('ev', item, true);
                } else if (item.tipo === 'destacado') {
                    document.getElementById('cal-dest-titulo').value = item.titulo || '';
                    document.getElementById('cal-dest-desc').value = item.descripcion || '';
                    document.getElementById('cal-dest-fecha').value = item.fecha || fechaBase;
                    document.getElementById('cal-dest-repetir').checked = !!item.repetirAnualmente;
                    document.getElementById('cal-dest-color').value = item.color || '#f59e0b';
                }
            }
        }
    }

    refrescarSelectoresPersonasCalendario();

    // Asignar valores seleccionados de <select> de personas después de poblar opciones
    if (editId && tipoDestino !== 'cronograma') {
        var rawIt = (APP_STATE.calendario || []).find(function(c) { return String(c.id) === String(editId); });
        if (rawIt) {
            if (tipoDestino === 'recordatorio' && rawIt.personaId) {
                document.getElementById('cal-rec-persona').value = rawIt.personaId;
            } else if (tipoDestino === 'destacado' && rawIt.personaId) {
                document.getElementById('cal-dest-persona').value = rawIt.personaId;
            }
        }
    } else if (!editId && extrasObj && extrasObj.personaId) {
        var elRecPer = document.getElementById('cal-rec-persona');
        var elDestPer = document.getElementById('cal-dest-persona');
        if (elRecPer) elRecPer.value = String(extrasObj.personaId);
        if (elDestPer) elDestPer.value = String(extrasObj.personaId);
    }

    seleccionarTipoModalCalendario(tipoDestino);
    modal.style.display = 'flex';
}

function cerrarModalNuevoEvento() {
    var modal = document.getElementById('modal-nuevo-evento');
    if (modal) modal.style.display = 'none';
}

/**
 * Marca automáticamente como 'Agendado' a los contactos vinculados que sigan en 'Pendiente'.
 */
function _marcarPersonasVinculadasComoAgendadas(personaIdsLista, grupoIdsLista, fechaActualizacionMs) {
    if (!APP_STATE || !Array.isArray(APP_STATE.agendaPersonas)) return false;
    var idsSet = new Set((Array.isArray(personaIdsLista) ? personaIdsLista : []).filter(Boolean).map(String));
    if (Array.isArray(grupoIdsLista) && grupoIdsLista.length > 0 && Array.isArray(APP_STATE.gruposPersonas)) {
        var gSet = new Set(grupoIdsLista.filter(Boolean).map(String));
        APP_STATE.gruposPersonas.forEach(function(g) {
            if (g && gSet.has(String(g.id)) && Array.isArray(g.personaIds)) {
                g.personaIds.forEach(function(pid) { if (pid) idsSet.add(String(pid)); });
            }
        });
    }
    if (idsSet.size === 0) return false;
    var ts = Number(fechaActualizacionMs) || Date.now();
    var cambio = false;
    APP_STATE.agendaPersonas.forEach(function(per) {
        if (per && idsSet.has(String(per.id)) && (!per.estado || per.estado === 'Pendiente')) {
            per.estado = 'Agendado';
            per.fechaActualizacion = ts;
            cambio = true;
        }
    });
    return cambio;
}

/**
 * Crea o actualiza un recordatorio de Calendario desde cualquier flujo (modal de Calendario o Captura Rápida)
 * y sincroniza BD, vista, badges y alarmas nativas.
 */
function crearGuardarRecordatorioCalendario(opts) {
    if (!opts) return null;
    if (!APP_STATE.calendario) APP_STATE.calendario = [];

    var titulo = String(opts.titulo || '').trim();
    var desc = String(opts.descripcion || '').trim();
    var fecha = String(opts.fecha || '').trim();
    var hora = String(opts.hora || '').trim();
    var personaId = String(opts.personaId || '').trim();
    var laborId = String(opts.laborId || '').trim();
    var editId = opts.editId ? String(opts.editId).trim() : '';
    var ahora = Date.now();

    if (!titulo || !fecha || !hora) return null;

    var per = resolverPersonaPorId(personaId);
    var fechaDate = parsearClaveFechaLocal(fecha);
    if (fechaDate) {
        CALENDARIO_ESTADO.anio = fechaDate.getFullYear();
        CALENDARIO_ESTADO.mes = fechaDate.getMonth();
        CALENDARIO_ESTADO.diaSeleccionado = fechaDate.getDate();
    }

    var recordatorioGuardado = null;
    if (editId) {
        var idx = APP_STATE.calendario.findIndex(function(c) { return String(c.id) === editId; });
        if (idx !== -1) {
            var ex = APP_STATE.calendario[idx];
            var cambioHorario = (ex.fecha !== fecha || ex.hora !== hora);
            recordatorioGuardado = Object.assign({}, ex, {
                tipo: 'recordatorio',
                titulo: titulo,
                descripcion: desc,
                fecha: fecha,
                hora: hora,
                personaId: personaId || '',
                personaNombre: per ? per.nombre : '',
                laborId: laborId,
                pospuestoHasta: cambioHorario ? null : (ex.pospuestoHasta || null),
                notificadoParaTs: cambioHorario ? null : (ex.notificadoParaTs || null),
                fechaActualizacion: ahora
            });
            APP_STATE.calendario[idx] = recordatorioGuardado;
        }
    } else {
        recordatorioGuardado = {
            id: 'REC-' + ahora + '-' + Math.random().toString(36).substr(2, 4),
            tipo: 'recordatorio',
            titulo: titulo,
            descripcion: desc,
            fecha: fecha,
            hora: hora,
            personaId: personaId || '',
            personaNombre: per ? per.nombre : '',
            laborId: laborId,
            completado: false,
            fechaCompletada: null,
            pospuestoHasta: null,
            notificadoParaTs: null,
            notificadoEn: null,
            timestamp: ahora,
            fechaActualizacion: ahora
        };
        APP_STATE.calendario.push(recordatorioGuardado);
    }

    if (personaId) {
        _marcarPersonasVinculadasComoAgendadas([personaId], [], ahora);
    }

    if (!opts.omitirSideEffects) {
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        if (typeof renderizarCalendario === 'function') renderizarCalendario();
        if (typeof renderizarAgendaPersonas === 'function') renderizarAgendaPersonas();
        if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
        if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
        if (typeof verificarDisparadoresCalendario === 'function') verificarDisparadoresCalendario();
    }

    return recordatorioGuardado;
}

function guardarNuevoEvento(opts) {
    opts = opts || {};
    if (!APP_STATE.calendario) APP_STATE.calendario = [];
    if (!APP_STATE.cronogramaSemanal) APP_STATE.cronogramaSemanal = [];

    var tipo = CALENDARIO_ESTADO.modalTipo || 'recordatorio';
    var editId = document.getElementById('cal-modal-edit-id').value.trim();
    var ahora = Date.now();

    var toastCustomMsg = '';
    var evReubicadoInfo = null;

    if (tipo === 'recordatorio') {
        var titulo = document.getElementById('cal-rec-titulo').value.trim();
        var desc = document.getElementById('cal-rec-desc').value.trim();
        var fecha = document.getElementById('cal-rec-fecha').value;
        var hora = document.getElementById('cal-rec-hora').value;
        var personaId = document.getElementById('cal-rec-persona').value;
        var recLaborEl = document.getElementById('cal-rec-labor');
        var recLaborId = recLaborEl ? recLaborEl.value : '';

        if (!titulo) { alert('Ingresa el nombre del recordatorio.'); return { ok: false, reason: 'missing_title' }; }
        if (!fecha || !hora) { alert('Selecciona fecha y hora exacta para el recordatorio.'); return { ok: false, reason: 'missing_datetime' }; }

        crearGuardarRecordatorioCalendario({
            titulo: titulo,
            descripcion: desc,
            fecha: fecha,
            hora: hora,
            personaId: personaId,
            laborId: recLaborId,
            editId: editId,
            omitirSideEffects: true
        });
    } else if (tipo === 'evento') {
        var evTitulo = document.getElementById('cal-ev-titulo').value.trim();
        var evDesc = document.getElementById('cal-ev-desc').value.trim();
        var evFecha = document.getElementById('cal-ev-fecha').value;
        var evInicio = document.getElementById('cal-ev-inicio').value;
        var evDurVal = document.getElementById('cal-ev-duracion-val').value;
        var evDurUnit = document.getElementById('cal-ev-duracion-unit').value;
        var evAviso = parseInt(document.getElementById('cal-ev-aviso').value, 10) || 0;
        var evColor = document.getElementById('cal-ev-color').value || '#38bdf8';

        if (!evTitulo) { alert('Ingresa el nombre del evento.'); return { ok: false, reason: 'missing_title' }; }
        if (!evFecha || !evInicio) { alert('Selecciona la fecha y hora de inicio del evento.'); return { ok: false, reason: 'missing_datetime' }; }

        var calc = calcularHoraFinDesdeDuracion(evInicio, evDurVal, evDurUnit);
        if (!calc) { alert('Ingresa una duración válida mayor a 0.'); return { ok: false, reason: 'invalid_duration' }; }

        var cfgEv = _leerConfigAutoModalCal('ev', evInicio, calc.horaFin, calc.duracionMinutos);

        var chkAutoEv = document.getElementById('cal-ev-auto-reubicar');
        var autoReubicarEv = (opts.autoReubicar !== undefined) ? !!opts.autoReubicar : !!(chkAutoEv && chkAutoEv.checked);
        var choques = detectarChoquesEvento(evFecha, evInicio, calc.duracionMinutos, editId);
        var dispEv = choques.disponibilidadDia;
        var esEvBoom = (cfgEv.laborId === 'LAB-BOOM' || /\bboom\b/i.test(evTitulo));
        var hayChoqueEv = choques.eventosSolapados.length > 0;
        var hayChoqueBoomEv = Boolean(choques.boomSolapado && !esEvBoom);
        var hayDiaFullEv = Boolean(dispEv && dispEv.estaFull);
        var sigEv = evFecha + '|' + evInicio + '|' + calc.duracionMinutos;
        var confirmadoForzado = Boolean(opts.forzar) || (CALENDARIO_ESTADO.confirmarForzadoSig === sigEv);

        if (!confirmadoForzado && (hayDiaFullEv || hayChoqueEv || hayChoqueBoomEv)) {
            if (autoReubicarEv) {
                var alterns = buscarMejoresEspaciosCalendario(evFecha, evInicio, calc.duracionMinutos, editId, { maxResultados: 3 });
                if (alterns.length > 0) {
                    var mejorAlt = alterns[0];
                    evReubicadoInfo = {
                        fechaOriginal: evFecha,
                        horaOriginal: evInicio,
                        fechaNueva: mejorAlt.fecha,
                        horaNueva: mejorAlt.horaInicio,
                        motivo: hayDiaFullEv ? 'dia_full' : 'choque'
                    };
                    evFecha = mejorAlt.fecha;
                    evInicio = mejorAlt.horaInicio;
                    var inFEl = document.getElementById('cal-ev-fecha');
                    var inIEl = document.getElementById('cal-ev-inicio');
                    if (inFEl) inFEl.value = evFecha;
                    if (inIEl) inIEl.value = evInicio;
                    calc = calcularHoraFinDesdeDuracion(evInicio, calc.duracionMinutos, 'min') || calc;
                    cfgEv = _leerConfigAutoModalCal('ev', evInicio, calc.horaFin, calc.duracionMinutos);
                    toastCustomMsg = '✨ Auto-organizado al próximo espacio libre: ' + formatearFechaLegibleCorta(evFecha) + ' · ' + evInicio + '–' + calc.horaFin;
                } else {
                    recalcularFinEventoYConflictos({ desdeGuardado: true });
                    return { ok: false, blocked: true, reason: 'sin_espacios' };
                }
            } else {
                var estadoPanel = recalcularFinEventoYConflictos({ desdeGuardado: true });
                var alertaDom = document.getElementById('cal-ev-conflicto-alerta');
                if (alertaDom && typeof alertaDom.scrollIntoView === 'function') {
                    alertaDom.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
                if (typeof mostrarToastMonarca === 'function') {
                    mostrarToastMonarca(hayDiaFullEv ? '🚫 Ese día ya está Full. Elige una alternativa sugerida o confirma abajo.' : '⚠️ Hay conflicto de horario. Elige un hueco libre o confirma abajo.', '🚫');
                }
                return {
                    ok: false,
                    blocked: true,
                    reason: hayDiaFullEv ? 'dia_full' : 'choque',
                    sugerencias: estadoPanel ? estadoPanel.sugerencias : []
                };
            }
        }

        CALENDARIO_ESTADO.confirmarForzadoSig = '';

        var fEvDate = parsearClaveFechaLocal(evFecha);
        if (fEvDate) {
            CALENDARIO_ESTADO.anio = fEvDate.getFullYear();
            CALENDARIO_ESTADO.mes = fEvDate.getMonth();
            CALENDARIO_ESTADO.diaSeleccionado = fEvDate.getDate();
        }

        var personaIds = CALENDARIO_ESTADO.personaIdsSeleccionadosModal.slice();
        var grupoIds = CALENDARIO_ESTADO.grupoIdsSeleccionadosModal.slice();

        if (editId) {
            var idxEv = APP_STATE.calendario.findIndex(function(c) { return String(c.id) === String(editId); });
            if (idxEv !== -1) {
                var oldEv = APP_STATE.calendario[idxEv];
                APP_STATE.calendario[idxEv] = Object.assign({}, oldEv, {
                    tipo: 'evento',
                    titulo: evTitulo,
                    descripcion: evDesc,
                    fecha: evFecha,
                    horaInicio: evInicio,
                    hora: evInicio,
                    horaFin: calc.horaFin,
                    duracionMinutos: calc.duracionMinutos,
                    cruzaMedianoche: calc.cruzaMedianoche,
                    personaIds: personaIds,
                    grupoIds: grupoIds,
                    avisoPrevioMin: evAviso,
                    avisoPersonalizado: true,
                    avisoDisparadoParaTs: (oldEv.fecha !== evFecha || oldEv.horaInicio !== evInicio || obtenerMinutosAvisoPrevioEvento(oldEv) !== evAviso) ? null : oldEv.avisoDisparadoParaTs,
                    avisoDescartado: (oldEv.fecha !== evFecha || oldEv.horaInicio !== evInicio || obtenerMinutosAvisoPrevioEvento(oldEv) !== evAviso) ? false : !!oldEv.avisoDescartado,
                    color: evColor,
                    fechaActualizacion: ahora
                }, cfgEv);
            }
        } else {
            APP_STATE.calendario.push(Object.assign({
                id: 'EVE-' + ahora + '-' + Math.random().toString(36).substr(2, 4),
                tipo: 'evento',
                titulo: evTitulo,
                descripcion: evDesc,
                fecha: evFecha,
                horaInicio: evInicio,
                hora: evInicio,
                horaFin: calc.horaFin,
                duracionMinutos: calc.duracionMinutos,
                cruzaMedianoche: calc.cruzaMedianoche,
                personaIds: personaIds,
                grupoIds: grupoIds,
                avisoPrevioMin: evAviso,
                avisoPersonalizado: true,
                avisoDisparadoParaTs: null,
                avisoDisparadoEn: null,
                avisoDescartado: false,
                color: evColor,
                completado: false,
                timestamp: ahora,
                fechaActualizacion: ahora
            }, cfgEv));
        }
        _marcarPersonasVinculadasComoAgendadas(personaIds, grupoIds, ahora);
    } else if (tipo === 'destacado') {
        var dTitulo = document.getElementById('cal-dest-titulo').value.trim();
        var dDesc = document.getElementById('cal-dest-desc').value.trim();
        var dFecha = document.getElementById('cal-dest-fecha').value;
        var dPersonaId = document.getElementById('cal-dest-persona').value;
        var dRepetir = !!document.getElementById('cal-dest-repetir').checked;
        var dColor = document.getElementById('cal-dest-color').value || '#f59e0b';

        if (!dTitulo) { alert('Ingresa el nombre del Día Destacado.'); return; }
        if (!dFecha) { alert('Selecciona la fecha del Día Destacado.'); return; }

        var dPer = resolverPersonaPorId(dPersonaId);
        var fDestDate = parsearClaveFechaLocal(dFecha);
        if (fDestDate) {
            CALENDARIO_ESTADO.anio = fDestDate.getFullYear();
            CALENDARIO_ESTADO.mes = fDestDate.getMonth();
            CALENDARIO_ESTADO.diaSeleccionado = fDestDate.getDate();
        }

        if (editId) {
            var idxD = APP_STATE.calendario.findIndex(function(c) { return String(c.id) === String(editId); });
            if (idxD !== -1) {
                APP_STATE.calendario[idxD] = Object.assign({}, APP_STATE.calendario[idxD], {
                    tipo: 'destacado',
                    titulo: dTitulo,
                    descripcion: dDesc,
                    fecha: dFecha,
                    mesDia: dFecha.slice(5, 10),
                    personaId: dPersonaId || '',
                    personaNombre: dPer ? dPer.nombre : '',
                    repetirAnualmente: dRepetir,
                    color: dColor,
                    fechaActualizacion: ahora
                });
            }
        } else {
            APP_STATE.calendario.push({
                id: 'DST-' + ahora + '-' + Math.random().toString(36).substr(2, 4),
                tipo: 'destacado',
                titulo: dTitulo,
                descripcion: dDesc,
                fecha: dFecha,
                mesDia: dFecha.slice(5, 10),
                personaId: dPersonaId || '',
                personaNombre: dPer ? dPer.nombre : '',
                repetirAnualmente: dRepetir,
                color: dColor,
                timestamp: ahora,
                fechaActualizacion: ahora
            });
        }
        if (dPersonaId) {
            _marcarPersonasVinculadasComoAgendadas([dPersonaId], [], ahora);
        }
    } else if (tipo === 'cronograma') {
        var cTitulo = document.getElementById('cal-cro-titulo').value.trim();
        var cInicio = document.getElementById('cal-cro-inicio').value;
        var cFin = document.getElementById('cal-cro-fin').value;
        var cEtiqueta = document.getElementById('cal-cro-etiqueta').value || 'Rutina';
        var cColor = document.getElementById('cal-cro-color').value || '#6366f1';
        var cAvisoEl = document.getElementById('cal-cro-aviso');
        var cAvisoRaw = cAvisoEl ? parseInt(cAvisoEl.value, 10) : CAL_AVISO_PREVIO_DEFAULT_MIN;
        var cAviso = isNaN(cAvisoRaw) ? CAL_AVISO_PREVIO_DEFAULT_MIN : cAvisoRaw;

        if (!cTitulo) { alert('Ingresa el nombre de la actividad del cronograma.'); return; }
        var mIni = parseHoraAMinutos(cInicio);
        var mFin = parseHoraAMinutos(cFin);
        if (mIni === null || mFin === null || mFin <= mIni) {
            alert('Verifica el horario: la hora de finalización debe ser posterior a la hora de inicio.');
            return;
        }

        var cfgCro = _leerConfigAutoModalCal('cro', cInicio, cFin, mFin - mIni);

        if (editId) {
            var diaUnico = parseInt(document.getElementById('cal-cro-dia').value, 10);
            var idxC = APP_STATE.cronogramaSemanal.findIndex(function(b) { return String(b.id) === String(editId); });
            if (idxC !== -1) {
                var oldCro = APP_STATE.cronogramaSemanal[idxC];
                var cambioHoraCro = (oldCro.horaInicio !== cInicio || Number(oldCro.diaSemana) !== (isNaN(diaUnico) ? 0 : diaUnico) || obtenerMinutosAvisoPrevioCronograma(oldCro) !== cAviso);
                APP_STATE.cronogramaSemanal[idxC] = Object.assign({}, oldCro, {
                    diaSemana: isNaN(diaUnico) ? 0 : diaUnico,
                    horaInicio: cInicio,
                    horaFin: cFin,
                    titulo: cTitulo,
                    etiqueta: cEtiqueta,
                    color: cColor,
                    avisoPrevioMin: cAviso,
                    avisoDisparadoFecha: cambioHoraCro ? null : (oldCro.avisoDisparadoFecha || null),
                    avisoOkeyFecha: cambioHoraCro ? null : (oldCro.avisoOkeyFecha || null),
                    fechaActualizacion: ahora
                }, cfgCro);

                var chkHermanos = document.getElementById('cal-cro-aplicar-hermanos');
                var wrapHermanosEl = document.getElementById('cal-cro-aplicar-hermanos-wrap');
                var baseSig = CALENDARIO_ESTADO.editingCroBaseSig;
                if (chkHermanos && chkHermanos.checked && wrapHermanosEl && wrapHermanosEl.style.display !== 'none' && baseSig) {
                    var countHermActualizados = 0;
                    APP_STATE.cronogramaSemanal.forEach(function(sib, sIdx) {
                        if (!sib || String(sib.id) === String(editId)) return;
                        if (_calNormTxt(sib.titulo || '') === baseSig.titulo &&
                            String(sib.horaInicio || '') === baseSig.horaInicio &&
                            String(sib.horaFin || '') === baseSig.horaFin) {
                            var cambioSib = (sib.horaInicio !== cInicio || obtenerMinutosAvisoPrevioCronograma(sib) !== cAviso);
                            APP_STATE.cronogramaSemanal[sIdx] = Object.assign({}, sib, {
                                horaInicio: cInicio,
                                horaFin: cFin,
                                titulo: cTitulo,
                                etiqueta: cEtiqueta,
                                color: cColor,
                                avisoPrevioMin: cAviso,
                                avisoDisparadoFecha: cambioSib ? null : (sib.avisoDisparadoFecha || null),
                                avisoOkeyFecha: cambioSib ? null : (sib.avisoOkeyFecha || null),
                                fechaActualizacion: ahora
                            }, cfgCro);
                            countHermActualizados++;
                        }
                    });
                    if (countHermActualizados > 0) {
                        toastCustomMsg = 'Actualizados ' + (countHermActualizados + 1) + ' días de «' + cTitulo + '»';
                    }
                }
            }
            CALENDARIO_ESTADO.editingCroBaseSig = null;
        } else {
            var diasSel = [];
            document.querySelectorAll('.check-cal-cro-dia:checked').forEach(function(ch) {
                var val = parseInt(ch.value, 10);
                if (!isNaN(val)) diasSel.push(val);
            });
            if (diasSel.length === 0) {
                alert('Selecciona al menos un día de la semana para el cronograma.');
                return;
            }
            diasSel.forEach(function(dNum, seq) {
                APP_STATE.cronogramaSemanal.push(Object.assign({
                    id: 'CRO-' + ahora + '-' + dNum + '-' + seq + '-' + Math.random().toString(36).substr(2, 3),
                    diaSemana: dNum,
                    horaInicio: cInicio,
                    horaFin: cFin,
                    titulo: cTitulo,
                    etiqueta: cEtiqueta,
                    color: cColor,
                    avisoPrevioMin: cAviso,
                    avisoDisparadoFecha: null,
                    avisoOkeyFecha: null,
                    timestamp: ahora,
                    fechaActualizacion: ahora
                }, cfgCro));
            });
        }
    }

    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    cerrarModalNuevoEvento();
    renderizarCalendario();
    if (typeof renderizarAgendaPersonas === 'function') renderizarAgendaPersonas();
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
    verificarDisparadoresCalendario();
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca(toastCustomMsg || (editId ? 'Calendario actualizado' : 'Guardado en Calendario'), '📅');
    }
    return { ok: true, reubicado: evReubicadoInfo };
}

// ==========================================================================
// ACCIONES SOBRE ELEMENTOS DEL CALENDARIO
// ==========================================================================

function toggleCompletarEventoCalendario(id) {
    if (!APP_STATE.calendario) return;
    var item = APP_STATE.calendario.find(function(c) { return String(c.id) === String(id); });
    if (!item) return;

    item.completado = !item.completado;
    item.fechaCompletada = item.completado ? Date.now() : null;
    item.fechaActualizacion = Date.now();
    if (item.completado && typeof sumarExp === 'function') {
        sumarExp(15);
    }
    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);

    if (CALENDARIO_ESTADO.alertaActivaId && String(CALENDARIO_ESTADO.alertaActivaId) === String(id)) {
        cerrarPopupRecordatorioActual(true);
    }

    if (item.completado && typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-rec-' + id);
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-ev-' + id);
    }

    renderizarCalendario();
    if (typeof renderizarAgendaPersonas === 'function') renderizarAgendaPersonas();
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
    var modalNotif = document.getElementById('modal-centro-notificaciones');
    if (modalNotif && modalNotif.style.display === 'flex' && typeof renderizarCentroNotificaciones === 'function') {
        renderizarCentroNotificaciones();
    }
}

function eliminarEventoCalendario(id) {
    if (!confirm('¿Deseas eliminar este elemento del calendario?')) return;
    if (!APP_STATE.calendario) return;
    if (typeof registrarTombstone === 'function') {
        registrarTombstone('calendario', id);
    }
    APP_STATE.calendario = APP_STATE.calendario.filter(function(item) {
        return String(item.id) !== String(id);
    });
    if (typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-rec-' + id);
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-ev-' + id);
    }
    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    renderizarCalendario();
    if (typeof renderizarAgendaPersonas === 'function') renderizarAgendaPersonas();
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
}

function eliminarBloqueCronograma(id) {
    if (!confirm('¿Eliminar este bloque de tu cronograma semanal base?')) return;
    if (!APP_STATE.cronogramaSemanal) return;
    if (typeof registrarTombstone === 'function') {
        registrarTombstone('cronogramaSemanal', id);
    }
    APP_STATE.cronogramaSemanal = APP_STATE.cronogramaSemanal.filter(function(b) {
        return String(b.id) !== String(id);
    });
    if (typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        var hoyCl = _obtenerClaveHoyCalendario();
        var mananaCl = sumarDiasAFechaStr(hoyCl, 1);
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-cro-' + id + '-' + hoyCl);
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-cro-' + id + '-' + mananaCl);
    }
    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    renderizarCalendario();
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
}

// ==========================================================================
// MOTOR EN VIVO DE RECORDATORIOS Y AVISOS DE EVENTOS + NOTIFICACIONES
// ==========================================================================

function iniciarMotorRecordatoriosCalendario() {
    if (CALENDARIO_ESTADO.motorInterval) {
        clearInterval(CALENDARIO_ESTADO.motorInterval);
    }
    verificarDisparadoresCalendario();
    CALENDARIO_ESTADO.motorInterval = setInterval(function() {
        verificarDisparadoresCalendario();
    }, 5000);
}

function _obtenerOcurrenciasHorarioParaFecha(fechaStr) {
    if (!window.APP_STATE || !fechaStr) return [];
    sanitizarAutomatizacionesCalendario();
    var diaIdx = obtenerIndiceDiaSemana(fechaStr);
    var eventosDia = obtenerEventosParaFecha(fechaStr).filter(function(ev) { return !ev.completado; });
    var bloques = obtenerCronogramaParaDiaSemana(diaIdx);
    var lista = [];
    var tieneBloqueBoom08 = false;
    var enVacacionesBoom = _esFechaEnVacacionesBoomCal(fechaStr);
    var avisosBoomPausados = _estanAvisosBoomPausadosCal(fechaStr);
    var boomDataDia = obtenerInfoBoomParaDiaCal(fechaStr);
    var boomCumplidoDia = Boolean(boomDataDia && boomDataDia.diaInfo && boomDataDia.diaInfo.cumplido);

    bloques.forEach(function(b) {
        if (!b || !b.horaInicio || !b.horaFin) return;
        var esBloqueBoom = _esBoomCronogramaBloque(b);
        if (esBloqueBoom && enVacacionesBoom) return;

        var rStart = parseHoraAMinutos(b.horaInicio);
        var rEnd = parseHoraAMinutos(b.horaFin);
        if (rStart === null || rEnd === null || rEnd <= rStart) return;
        if (esBloqueBoom && rStart >= 450 && rStart <= 510) {
            tieneBloqueBoom08 = true;
        }
        var desplazado = eventosDia.some(function(ev) {
            return typeof ev._startMin === 'number' && typeof ev._endMinRaw === 'number' && intervalosSolapan(rStart, rEnd, ev._startMin, ev._endMinRaw);
        });
        if (desplazado) return;

        var avisoMin = (esBloqueBoom && avisosBoomPausados) ? 0 : obtenerMinutosAvisoPrevioCronograma(b);
        var startMs = obtenerFechaHoraMs(fechaStr, b.horaInicio);
        var endMs = obtenerFechaHoraMs(fechaStr, b.horaFin);
        var alertMs = avisoMin > 0 ? (startMs - (avisoMin * 60000)) : NaN;
        var hrsFinB = (Number(b.horasAlFinalizar) > 0)
            ? Number(b.horasAlFinalizar)
            : _calCalcularHorasSugeridasBloque(b.horaInicio, b.horaFin, 0, b.laborId || '');
        var serieBloque = normalizarSeriePreAvisosCal(b.seriePreAvisos, b.laborId === 'LAB-BOOM' && !b.seriePreAvisosConfigurada);
        if (esBloqueBoom && avisosBoomPausados) {
            serieBloque = Object.assign({}, serieBloque, { activo: false });
        }
        lista.push({
            esBoom: false,
            bloqueRef: b,
            id: String(b.id),
            fecha: fechaStr,
            diaIdx: diaIdx,
            titulo: b.titulo || 'Actividad de horario',
            etiqueta: b.etiqueta || 'Horario',
            horaInicio: b.horaInicio,
            horaFin: b.horaFin,
            color: b.color || '#6366f1',
            avisoMin: avisoMin,
            startMs: startMs,
            endMs: endMs,
            alertMs: alertMs,
            yaOkey: String(b.avisoOkeyFecha || '') === fechaStr,
            yaDisparado: String(b.avisoDisparadoFecha || '') === fechaStr,
            silenciarTelefono: !!b.silenciarTelefono,
            modoSilencio: b.modoSilencio === 'vibrate' ? 'vibrate' : 'silent',
            skillId: b.skillId ? String(b.skillId) : '',
            skillNombre: b.skillNombre ? String(b.skillNombre) : '',
            laborId: b.laborId ? String(b.laborId) : '',
            preguntarAlTerminar: typeof b.preguntarAlTerminar === 'boolean'
                ? b.preguntarAlTerminar
                : Boolean(b.skillId || b.laborId),
            horasAlFinalizar: hrsFinB,
            boomCumplidoDia: (b.laborId === 'LAB-BOOM') ? boomCumplidoDia : false,
            seriePreAvisos: serieBloque
        });
    });

    // Turno laboral Boom Solutions (08:00-16:30) si corresponde ese día y no hay ya un bloque Boom ni Vacaciones activas
    if (!tieneBloqueBoom08 && !enVacacionesBoom) {
        var bdi = boomDataDia && boomDataDia.diaInfo ? boomDataDia.diaInfo : null;
        if (bdi && (bdi.tipo === 'laborable' || bdi.tipo === 'sabado_trabajo') && !bdi.cumplido) {
            var evCubreInicioBoom = eventosDia.some(function(ev) {
                return typeof ev._startMin === 'number' && typeof ev._endMinRaw === 'number' && ev._startMin <= 480 && ev._endMinRaw > 480;
            });
            if (!evCubreInicioBoom) {
                var regDia = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[fechaStr])
                    ? APP_STATE.registroDiarioCalendario[fechaStr]
                    : null;
                var boomStartMs = obtenerFechaHoraMs(fechaStr, '08:00');
                var boomEndMs = obtenerFechaHoraMs(fechaStr, '16:30');
                var boomAvisoMin = avisosBoomPausados ? 0 : CAL_AVISO_PREVIO_DEFAULT_MIN;
                var hrsCfgBoom = (APP_STATE.subappBoom && APP_STATE.subappBoom.config && Number(APP_STATE.subappBoom.config.horasJornadaNormal)) || 8.0;
                var serieBoomCfg = (APP_STATE.subappBoom && APP_STATE.subappBoom.config && APP_STATE.subappBoom.config.seriePreAvisos)
                    ? APP_STATE.subappBoom.config.seriePreAvisos
                    : null;
                var serieBoomFinal = normalizarSeriePreAvisosCal(serieBoomCfg, true);
                if (avisosBoomPausados) {
                    serieBoomFinal = Object.assign({}, serieBoomFinal, { activo: false });
                }
                lista.push({
                    esBoom: true,
                    bloqueRef: null,
                    id: 'BOOM',
                    fecha: fechaStr,
                    diaIdx: diaIdx,
                    titulo: 'Turno Boom Solutions',
                    etiqueta: 'Trabajo',
                    horaInicio: '08:00',
                    horaFin: '16:30',
                    color: '#6366f1',
                    avisoMin: boomAvisoMin,
                    startMs: boomStartMs,
                    endMs: boomEndMs,
                    alertMs: boomAvisoMin > 0 ? (boomStartMs - (boomAvisoMin * 60000)) : NaN,
                    yaOkey: Boolean(regDia && regDia.boomAvisoOkey),
                    yaDisparado: Boolean(regDia && regDia.boomAvisoDisparado),
                    silenciarTelefono: true,
                    modoSilencio: 'silent',
                    skillId: '',
                    skillNombre: '',
                    laborId: 'LAB-BOOM',
                    preguntarAlTerminar: true,
                    horasAlFinalizar: hrsCfgBoom,
                    boomCumplidoDia: !!bdi.cumplido,
                    seriePreAvisos: serieBoomFinal
                });
            }
        }
    }

    return lista;
}

function _buscarVentanaSilencioLocalCal(hoyClave, ahoraOpt) {
    var ahora = typeof ahoraOpt === 'number' ? ahoraOpt : Date.now();
    var lista = [];

    _obtenerOcurrenciasHorarioParaFecha(hoyClave).forEach(function(oc) {
        if (!oc || !oc.silenciarTelefono || isNaN(oc.startMs) || isNaN(oc.endMs)) return;
        if (oc.startMs <= ahora && ahora < oc.endMs) {
            lista.push({
                key: (oc.esBoom ? 'SIL_BOOM_' : ('SIL_CRO_' + oc.id + '_')) + hoyClave,
                titulo: oc.titulo,
                modo: oc.modoSilencio === 'vibrate' ? 'vibrate' : 'silent',
                startMs: oc.startMs,
                endMs: oc.endMs
            });
        }
    });

    obtenerEventosParaFecha(hoyClave).forEach(function(ev) {
        if (!ev || ev.completado || !ev.silenciarTelefono || !ev.horaInicio) return;
        var stMs = obtenerFechaHoraMs(hoyClave, ev.horaInicio);
        var enMs = stMs + ((parseInt(ev.duracionMinutos, 10) || 60) * 60000);
        if (!isNaN(stMs) && stMs <= ahora && ahora < enMs) {
            lista.push({
                key: 'SIL_EVE_' + ev.id + '_' + hoyClave,
                titulo: ev.titulo,
                modo: ev.modoSilencio === 'vibrate' ? 'vibrate' : 'silent',
                startMs: stMs,
                endMs: enMs
            });
        }
    });

    return lista.length > 0 ? lista[0] : null;
}

function obtenerInfoBannerSilencioCal(hoyClave) {
    var st = CALENDARIO_ESTADO.silencioEstadoNativo || {};
    var ahora = Date.now();
    if (st.active && (!st.endMs || st.endMs > ahora)) {
        var dtEnd = st.endMs ? new Date(Number(st.endMs)) : null;
        var hEndStr = dtEnd ? formatearMinutosAHora(dtEnd.getHours() * 60 + dtEnd.getMinutes()) : '';
        return {
            activo: true,
            esNativo: true,
            titulo: st.titulo || 'Modo Enfoque',
            modo: st.modoAplicado || 'silent',
            hastaStr: hEndStr
        };
    }
    var winLoc = _buscarVentanaSilencioLocalCal(hoyClave || _obtenerClaveHoyCalendario(), ahora);
    if (winLoc) {
        var dtL = new Date(winLoc.endMs);
        return {
            activo: true,
            esNativo: Boolean(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.MonarcaAlarm),
            titulo: winLoc.titulo,
            modo: winLoc.modo,
            hastaStr: formatearMinutosAHora(dtL.getHours() * 60 + dtL.getMinutes())
        };
    }
    return { activo: false };
}

function refrescarEstadoSilencioNativoCal(omitirRender) {
    var plugins = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
    var monarcaAlarm = plugins ? plugins.MonarcaAlarm : null;
    if (!monarcaAlarm || typeof monarcaAlarm.estadoSilencioSistema !== 'function') return Promise.resolve(null);

    CALENDARIO_ESTADO.silencioCheckAt = Date.now();
    var prevActivo = Boolean(CALENDARIO_ESTADO.silencioEstadoNativo && CALENDARIO_ESTADO.silencioEstadoNativo.active);
    var prevTitulo = (CALENDARIO_ESTADO.silencioEstadoNativo && CALENDARIO_ESTADO.silencioEstadoNativo.titulo) || '';

    return monarcaAlarm.estadoSilencioSistema().then(function(res) {
        if (!res) return null;
        CALENDARIO_ESTADO.silencioEstadoNativo = res;

        if (!prevActivo && res.active && CALENDARIO_ESTADO.ultimoSilencioToastKey !== res.windowKey) {
            CALENDARIO_ESTADO.ultimoSilencioToastKey = res.windowKey || '';
            if (typeof mostrarToastMonarca === 'function') {
                var modoLabel = res.modoAplicado === 'vibrate' ? 'Vibración' : 'Silencio total';
                mostrarToastMonarca(modoLabel + ' activado por «' + (res.titulo || 'Bloque') + '»', '🔇');
            }
        } else if (prevActivo && !res.active && prevTitulo) {
            if (typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca('Sonido restaurado al finalizar «' + prevTitulo + '»', '🔊');
            }
        }

        if (!omitirRender && window.VISTA_ACTUAL === 'vista-calendario') {
            renderizarCalendario();
        }
        var modalEv = document.getElementById('modal-nuevo-evento');
        if (modalEv && modalEv.style.display === 'flex') {
            actualizarUIPanelAutomatizacionCal(CALENDARIO_ESTADO.modalTipo === 'evento' ? 'ev' : 'cro');
        }
        return res;
    }).catch(function() { return null; });
}

function restaurarSonidoSistemaMonarca() {
    var plugins = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
    var monarcaAlarm = plugins ? plugins.MonarcaAlarm : null;
    if (!monarcaAlarm || typeof monarcaAlarm.restaurarSonidoSistema !== 'function') return;
    monarcaAlarm.restaurarSonidoSistema().then(function() {
        CALENDARIO_ESTADO.silencioEstadoNativo.active = false;
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Sonido normal del teléfono restaurado', '🔊');
        }
        if (window.VISTA_ACTUAL === 'vista-calendario') renderizarCalendario();
    }).catch(function() {});
}

function sincronizarSilencioCalendarioEnVivo(hoyClave, ahora) {
    var plugins = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
    var monarcaAlarm = plugins ? plugins.MonarcaAlarm : null;
    if (!monarcaAlarm || typeof monarcaAlarm.estadoSilencioSistema !== 'function') return;

    var winAct = _buscarVentanaSilencioLocalCal(hoyClave, ahora);
    var st = CALENDARIO_ESTADO.silencioEstadoNativo || {};
    var necesitaCheck = (Boolean(winAct) !== Boolean(st.active)) ||
        (winAct && st.windowKey !== winAct.key && st.suppressedKey !== winAct.key) ||
        (ahora - (CALENDARIO_ESTADO.silencioCheckAt || 0) >= 60000);

    if (necesitaCheck) {
        refrescarEstadoSilencioNativoCal(false);
    }
}

function _construirDescriptoresCierreParaFecha(fechaStr) {
    if (!window.APP_STATE || !fechaStr) return [];
    var lista = [];
    var boomInfo = obtenerInfoBoomParaDiaCal(fechaStr);
    var boomDia = boomInfo && boomInfo.diaInfo ? boomInfo.diaInfo : null;

    _obtenerOcurrenciasHorarioParaFecha(fechaStr).forEach(function(oc) {
        if (!oc || !oc.preguntarAlTerminar || isNaN(oc.endMs)) return;
        var esLaborBoom = oc.esBoom || oc.laborId === 'LAB-BOOM';
        if (esLaborBoom && boomDia && (boomDia.tipo === 'domingo_libre' || boomDia.tipo === 'sabado_libre')) {
            return;
        }
        var cKey = oc.esBoom ? 'BOOM:BOOM' : ('CRO:' + String(oc.id));
        var yaCumplidoBoom = esLaborBoom && Boolean(boomDia && boomDia.cumplido);
        lista.push({
            uid: fechaStr + '|' + cKey,
            cKey: cKey,
            fecha: fechaStr,
            tipoItem: oc.esBoom ? 'boom' : 'cronograma',
            titulo: oc.titulo,
            horaInicio: oc.horaInicio,
            horaFin: oc.horaFin,
            color: oc.color || '#6366f1',
            startMs: oc.startMs,
            endMs: oc.endMs,
            skillId: oc.skillId || '',
            skillNombre: oc.skillNombre || '',
            laborId: oc.laborId || '',
            horasSugeridas: Number(oc.horasAlFinalizar) || _calCalcularHorasSugeridasBloque(oc.horaInicio, oc.horaFin, 0, oc.laborId || ''),
            yaCompletado: yaCumplidoBoom
        });
    });

    obtenerEventosParaFecha(fechaStr).forEach(function(ev) {
        if (!ev || ev.completado || !ev.preguntarAlTerminar || !ev.horaInicio) return;
        var stMs = obtenerFechaHoraMs(fechaStr, ev.horaInicio);
        var durMs = (parseInt(ev.duracionMinutos, 10) || 60) * 60000;
        var enMs = stMs + durMs;
        if (isNaN(enMs)) return;
        var esBoomEv = ev.laborId === 'LAB-BOOM';
        var yaCumplidoEv = esBoomEv && Boolean(boomDia && boomDia.cumplido);
        var hFinTxt = ev.horaFin || formatearMinutosAHora((parseHoraAMinutos(ev.horaInicio) || 0) + (ev.duracionMinutos || 60));
        var cKeyEv = 'EVE:' + String(ev.id);
        lista.push({
            uid: fechaStr + '|' + cKeyEv,
            cKey: cKeyEv,
            evId: String(ev.id),
            fecha: fechaStr,
            tipoItem: 'evento',
            titulo: ev.titulo,
            horaInicio: ev.horaInicio,
            horaFin: hFinTxt,
            color: ev.color || '#38bdf8',
            startMs: stMs,
            endMs: enMs,
            skillId: ev.skillId || '',
            skillNombre: ev.skillNombre || '',
            laborId: ev.laborId || '',
            horasSugeridas: Number(ev.horasAlFinalizar) || _calCalcularHorasSugeridasBloque(ev.horaInicio, hFinTxt, ev.duracionMinutos, ev.laborId || ''),
            yaCompletado: yaCumplidoEv
        });
    });

    return lista;
}

function _hayModalBloqueanteAbiertoCal() {
    var ids = ['modal-nuevo-evento', 'modal-alerta-quest-activada', 'modal-permisos-sistema', 'modal-registro-sueno', 'modal-resumen-rutina', 'modal-motivo-abandono', 'modal-registro-jornada-labor'];
    for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (el && el.style && el.style.display === 'flex') return true;
    }
    return false;
}

function evaluarCierresPendientesCalendario(prioritarioKeyOpt, fechaPrioritariaOpt) {
    if (!window.APP_STATE) return;
    var ahora = Date.now();
    var hoyClave = _obtenerClaveHoyCalendario();
    if (!APP_STATE.registroDiarioCalendario) APP_STATE.registroDiarioCalendario = {};

    if (prioritarioKeyOpt) {
        var fTarget = fechaPrioritariaOpt || hoyClave;
        var listP = _construirDescriptoresCierreParaFecha(fTarget);
        var matchP = listP.find(function(d) { return d.cKey === prioritarioKeyOpt; });
        if (matchP) {
            CALENDARIO_ESTADO.cierreItemsMap[matchP.uid] = matchP;
            CALENDARIO_ESTADO.cierreCola = CALENDARIO_ESTADO.cierreCola.filter(function(u) { return u !== matchP.uid; });
            if (CALENDARIO_ESTADO.cierreActivoKey !== matchP.uid) {
                CALENDARIO_ESTADO.cierreCola.unshift(matchP.uid);
                mostrarSiguienteModalCierreCalendario(true);
            }
            return;
        }
    }

    var regHoy = APP_STATE.registroDiarioCalendario[hoyClave] || {};
    var cierreMap = regHoy.bloquesCierre || {};
    var candidatos = _construirDescriptoresCierreParaFecha(hoyClave);

    candidatos.forEach(function(d) {
        if (!d || d.yaCompletado) return;
        if (ahora < d.endMs || ahora > (d.endMs + 14 * 3600000)) return;
        var st = cierreMap[d.cKey];
        if (st) {
            if (st.estado === 'confirmado' || st.estado === 'omitido') return;
            if (st.estado === 'pospuesto' && Number(st.pospuestoHasta) > ahora) return;
        }
        CALENDARIO_ESTADO.cierreItemsMap[d.uid] = d;
        if (CALENDARIO_ESTADO.cierreActivoKey !== d.uid && CALENDARIO_ESTADO.cierreCola.indexOf(d.uid) === -1) {
            CALENDARIO_ESTADO.cierreCola.push(d.uid);
        }
    });

    if (!CALENDARIO_ESTADO.cierreActivoKey && CALENDARIO_ESTADO.cierreCola.length > 0 && !_hayModalBloqueanteAbiertoCal()) {
        mostrarSiguienteModalCierreCalendario(false);
    }
}

function abrirModalCierreManualCal(cKey, fechaStrOpt) {
    var fTarget = fechaStrOpt || _obtenerClaveHoyCalendario();
    var descs = _construirDescriptoresCierreParaFecha(fTarget);
    var desc = descs.find(function(d) { return d.cKey === cKey; });
    if (!desc) {
        // Si preguntarAlTerminar estaba desactivado manualmente, construir descriptor temporal para registro manual
        if (cKey.indexOf('CRO:') === 0) {
            var idCro = cKey.slice(4);
            var b = (APP_STATE.cronogramaSemanal || []).find(function(x) { return x && String(x.id) === idCro; });
            if (b) {
                desc = {
                    uid: fTarget + '|' + cKey,
                    cKey: cKey,
                    fecha: fTarget,
                    tipoItem: 'cronograma',
                    titulo: b.titulo,
                    horaInicio: b.horaInicio,
                    horaFin: b.horaFin,
                    color: b.color || '#6366f1',
                    skillId: b.skillId || '',
                    skillNombre: b.skillNombre || '',
                    laborId: b.laborId || '',
                    horasSugeridas: Number(b.horasAlFinalizar) || _calCalcularHorasSugeridasBloque(b.horaInicio, b.horaFin, 0, b.laborId || '')
                };
            }
        } else if (cKey.indexOf('EVE:') === 0) {
            var idEv = cKey.slice(4);
            var ev = normalizarItemCalendario((APP_STATE.calendario || []).find(function(x) { return x && String(x.id) === idEv; }));
            if (ev) {
                desc = {
                    uid: fTarget + '|' + cKey,
                    cKey: cKey,
                    evId: idEv,
                    fecha: fTarget,
                    tipoItem: 'evento',
                    titulo: ev.titulo,
                    horaInicio: ev.horaInicio || ev.hora || '',
                    horaFin: ev.horaFin || '',
                    color: ev.color || '#38bdf8',
                    skillId: ev.skillId || '',
                    skillNombre: ev.skillNombre || '',
                    laborId: ev.laborId || '',
                    horasSugeridas: Number(ev.horasAlFinalizar) || _calCalcularHorasSugeridasBloque(ev.horaInicio, ev.horaFin, ev.duracionMinutos, ev.laborId || '')
                };
            }
        }
    }
    if (!desc) return;
    CALENDARIO_ESTADO.cierreItemsMap[desc.uid] = desc;
    CALENDARIO_ESTADO.cierreCola = CALENDARIO_ESTADO.cierreCola.filter(function(u) { return u !== desc.uid; });
    CALENDARIO_ESTADO.cierreCola.unshift(desc.uid);
    mostrarSiguienteModalCierreCalendario(true);
}

function mostrarSiguienteModalCierreCalendario(forzar) {
    var modal = document.getElementById('modal-cierre-bloque-calendario');
    if (!modal) return;
    if (!forzar && modal.style.display === 'flex' && CALENDARIO_ESTADO.cierreActivoKey) return;

    while (CALENDARIO_ESTADO.cierreCola.length > 0) {
        var uid = CALENDARIO_ESTADO.cierreCola.shift();
        var desc = CALENDARIO_ESTADO.cierreItemsMap[uid];
        if (!desc) continue;

        CALENDARIO_ESTADO.cierreActivoKey = uid;
        var elIco = document.getElementById('cal-cierre-header-ico');
        var elEye = document.getElementById('cal-cierre-eyebrow');
        var elTit = document.getElementById('cal-cierre-header-title');
        var elCola = document.getElementById('cal-cierre-cola-badge');
        var elCtx = document.getElementById('cal-cierre-context-card');
        var elPreg = document.getElementById('cal-cierre-pregunta');
        var elHrsPanel = document.getElementById('cal-cierre-horas-panel');
        var elHrsLbl = document.getElementById('cal-cierre-horas-label');
        var inHrs = document.getElementById('cal-cierre-horas-input');
        var elPresets = document.getElementById('cal-cierre-horas-presets');
        var elLabExtra = document.getElementById('cal-cierre-labor-extra');
        var elHonLbl = document.getElementById('cal-cierre-honorarios-label');
        var inHon = document.getElementById('cal-cierre-honorarios-input');
        var inNotas = document.getElementById('cal-cierre-notas-input');

        var skObj = desc.skillId ? buscarSkillCal(desc.skillId, desc.skillNombre) : null;
        var labMeta = desc.laborId ? normalizarMetaLaborCalendario(desc.laborId) : null;

        if (elTit) elTit.textContent = desc.titulo || 'Actividad del Día';
        if (elCola) {
            if (CALENDARIO_ESTADO.cierreCola.length > 0) {
                elCola.textContent = '+' + CALENDARIO_ESTADO.cierreCola.length + ' pendiente(s)';
                elCola.style.display = 'inline-block';
            } else {
                elCola.style.display = 'none';
            }
        }
        if (elCtx) {
            var targetBadge = '';
            if (skObj) targetBadge = '<span class="cal-pill-badge cal-pill-skill">' + calEscHtml(skObj.icono || '⚡') + ' Skill: ' + calEscHtml(skObj.nombre) + '</span>';
            else if (labMeta) targetBadge = '<span class="cal-pill-badge cal-pill-labor">' + labMeta.icono + ' ' + calEscHtml(labMeta.nombre) + '</span>';
            elCtx.innerHTML = '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
                '<span style="font-size:12px; font-weight:700; color:#e2e8f0;">🕒 ' + calEscHtml(desc.horaInicio) + (desc.horaFin ? ' – ' + calEscHtml(desc.horaFin) : '') + ' · ' + formatearFechaLegibleCorta(desc.fecha) + '</span>' +
                targetBadge +
            '</div>';
        }

        if (inHrs) inHrs.value = Number(desc.horasSugeridas) || 1;
        if (inHon) inHon.value = '';
        if (inNotas) inNotas.value = '';

        var presetsList = [0.5, 1, 1.5, 2, 3];
        if (labMeta) {
            if (elIco) elIco.textContent = labMeta.icono || '💼';
            if (elEye) elEye.textContent = 'PANEL DE HORAS TRABAJADAS · ' + labMeta.nombre.toUpperCase();
            if (desc.laborId === 'LAB-BOOM') {
                presetsList = [4, 6, 8, 9, 10];
                if (elPreg) elPreg.textContent = '¿Terminaste tu jornada en Boom Solutions? Confirma tus horas de trabajo:';
                if (elHonLbl) elHonLbl.textContent = 'Bono / Extra adicional generado hoy ($ opcional):';
                if (inNotas) inNotas.placeholder = 'Ej: Turno completado, soporte, inventario...';
            } else {
                presetsList = [0.5, 1, 1.5, 2, 3, 4];
                if (elPreg) elPreg.textContent = '¿Finalizaste «' + desc.titulo + '»? Registra tus horas e ingreso de ' + labMeta.nombre + ':';
                if (elHonLbl) elHonLbl.textContent = 'Honorarios / Cobro de esta jornada ($ opcional):';
                if (inNotas) inNotas.placeholder = 'Ej: Sesión completada con alumno/cliente...';
            }
            if (elHrsPanel) elHrsPanel.style.display = 'block';
            if (elHrsLbl) elHrsLbl.textContent = 'Horas trabajadas:';
            if (elLabExtra) elLabExtra.style.display = 'block';
        } else if (skObj) {
            if (elIco) elIco.textContent = skObj.icono || '⚡';
            if (elEye) elEye.textContent = 'CLASE / PRÁCTICA FINALIZADA · SKILLS';
            if (elPreg) elPreg.textContent = '¿Lo hiciste hoy? Sumarás estas horas a «' + skObj.nombre + '»:';
            if (elHrsPanel) elHrsPanel.style.display = 'block';
            if (elHrsLbl) elHrsLbl.textContent = 'Horas a agregar a Skills:';
            if (elLabExtra) elLabExtra.style.display = 'none';
        } else {
            if (elIco) elIco.textContent = '✅';
            if (elEye) elEye.textContent = 'BLOQUE HORARIO FINALIZADO';
            if (elPreg) elPreg.textContent = '¿Hiciste «' + desc.titulo + '» en el horario programado?';
            if (elHrsPanel) elHrsPanel.style.display = 'none';
            if (elLabExtra) elLabExtra.style.display = 'none';
        }

        if (elPresets) {
            elPresets.innerHTML = presetsList.map(function(val) {
                return '<button type="button" class="cal-cierre-preset-btn" onclick="var i=document.getElementById(\'cal-cierre-horas-input\'); if(i){i.value=' + val + '; actualizarPreviewCierreBloqueCal();}">' + val + 'h</button>';
            }).join('');
        }

        actualizarPreviewCierreBloqueCal();
        reproducirSonidoCalendario('tono_zen');
        modal.style.display = 'flex';
        break;
    }
}

function actualizarPreviewCierreBloqueCal() {
    var uid = CALENDARIO_ESTADO.cierreActivoKey;
    var desc = uid ? CALENDARIO_ESTADO.cierreItemsMap[uid] : null;
    var inHrs = document.getElementById('cal-cierre-horas-input');
    var elPrev = document.getElementById('cal-cierre-impacto-preview');
    var btnConfirm = document.getElementById('btn-cal-cierre-confirmar');
    if (!desc) return;

    var hrs = inHrs ? parseFloat(inHrs.value) : (desc.horasSugeridas || 1);
    if (isNaN(hrs) || hrs <= 0) hrs = 0;

    var skObj = desc.skillId ? buscarSkillCal(desc.skillId, desc.skillNombre) : null;
    var labMeta = desc.laborId ? normalizarMetaLaborCalendario(desc.laborId) : null;

    if (skObj) {
        var curH = Number(skObj.horasTotales) || 0;
        var nextH = Math.round((curH + hrs) * 100) / 100;
        var xpS = Math.max(1, Math.round(hrs * 10));
        if (elPrev) elPrev.textContent = curH.toFixed(1) + 'h → ' + nextH.toFixed(1) + 'h (+' + xpS + ' EXP)';
        if (btnConfirm) btnConfirm.textContent = '⚡ Sí, lo hice (+' + hrs + 'h a ' + skObj.nombre + ')';
    } else if (labMeta) {
        var xpL = Math.max(10, Math.round(hrs * 10));
        if (elPrev) elPrev.textContent = '+' + hrs + 'h en ' + labMeta.nombre + ' (+' + xpL + ' EXP)';
        if (btnConfirm) btnConfirm.textContent = labMeta.icono + ' Registrar ' + hrs + 'h en ' + labMeta.nombre;
    } else {
        if (elPrev) elPrev.textContent = '+10 EXP de cumplimiento';
        if (btnConfirm) btnConfirm.textContent = '✅ Sí, lo hice (+10 EXP)';
    }
}

function _guardarRegistroCierreCalendario(fechaStr, cKey, payload) {
    if (!APP_STATE.registroDiarioCalendario) APP_STATE.registroDiarioCalendario = {};
    if (!APP_STATE.registroDiarioCalendario[fechaStr]) APP_STATE.registroDiarioCalendario[fechaStr] = {};
    if (!APP_STATE.registroDiarioCalendario[fechaStr].bloquesCierre) APP_STATE.registroDiarioCalendario[fechaStr].bloquesCierre = {};
    APP_STATE.registroDiarioCalendario[fechaStr].bloquesCierre[cKey] = payload;
}

function _cerrarModalCierreYAvanzar() {
    var modal = document.getElementById('modal-cierre-bloque-calendario');
    if (modal) modal.style.display = 'none';
    CALENDARIO_ESTADO.cierreActivoKey = null;
    if (CALENDARIO_ESTADO.cierreCola.length > 0) {
        setTimeout(function() { mostrarSiguienteModalCierreCalendario(false); }, 180);
    }
}

function confirmarCierreBloqueCalendario() {
    var uid = CALENDARIO_ESTADO.cierreActivoKey;
    var desc = uid ? CALENDARIO_ESTADO.cierreItemsMap[uid] : null;
    if (!desc) { _cerrarModalCierreYAvanzar(); return; }

    var inHrs = document.getElementById('cal-cierre-horas-input');
    var inHon = document.getElementById('cal-cierre-honorarios-input');
    var inNotas = document.getElementById('cal-cierre-notas-input');

    var hrs = inHrs ? parseFloat(inHrs.value) : (desc.horasSugeridas || 1);
    if (isNaN(hrs) || hrs <= 0) hrs = desc.horasSugeridas || 1;
    hrs = Math.round(hrs * 100) / 100;
    var hon = inHon ? Math.max(0, parseFloat(inHon.value) || 0) : 0;
    var notas = inNotas ? inNotas.value.trim() : '';
    var ahora = Date.now();
    var fechaStr = desc.fecha || _obtenerClaveHoyCalendario();
    var regLabId = null;

    var skObj = desc.skillId ? buscarSkillCal(desc.skillId, desc.skillNombre) : null;
    var labMeta = desc.laborId ? normalizarMetaLaborCalendario(desc.laborId) : null;

    if (skObj) {
        if (typeof sumarHorasHabilidad === 'function') {
            sumarHorasHabilidad(skObj.id, hrs, { minutos: Math.max(1, Math.round(hrs * 60)), origen: 'calendario' });
        } else {
            skObj.horasTotales = Math.round(((Number(skObj.horasTotales) || 0) + hrs) * 100) / 100;
            if (typeof sumarExp === 'function') sumarExp(Math.max(1, Math.round(hrs * 10)));
        }
    } else if (labMeta) {
        if (!Array.isArray(APP_STATE.registrosLabores)) APP_STATE.registrosLabores = [];
        if (desc.laborId === 'LAB-BOOM') {
            var mesClave = fechaStr.slice(0, 7);
            if (typeof obtenerEstadoMesBoomParaCalendario === 'function') {
                var estBoom = obtenerEstadoMesBoomParaCalendario(mesClave);
                if (estBoom && estBoom.planMes && estBoom.planMes.dias && estBoom.planMes.dias[fechaStr]) {
                    estBoom.planMes.dias[fechaStr].cumplido = true;
                    estBoom.planMes.dias[fechaStr].horas = hrs;
                }
            }
            var idBoom = 'REG-BOOM-' + fechaStr;
            var exBoom = APP_STATE.registrosLabores.find(function(r) {
                return r && (r.id === idBoom || (r.laborId === 'LAB-BOOM' && r.fecha === fechaStr));
            });
            var descTxt = notas || ('Jornada laboral Boom Solutions (' + desc.horaInicio + '–' + desc.horaFin + ')');
            if (exBoom) {
                exBoom.horas = hrs;
                exBoom.horasTrabajadas = hrs;
                exBoom.honorarios = (Number(exBoom.honorarios) || 0) + hon;
                exBoom.ingresoCalculado = exBoom.honorarios;
                exBoom.descripcion = descTxt;
                exBoom.notas = descTxt;
                regLabId = exBoom.id;
            } else {
                APP_STATE.registrosLabores.unshift({
                    id: idBoom,
                    laborId: 'LAB-BOOM',
                    fecha: fechaStr,
                    horas: hrs,
                    horasTrabajadas: hrs,
                    honorarios: hon,
                    ingresoCalculado: hon,
                    descripcion: descTxt,
                    notas: descTxt,
                    timestamp: ahora
                });
                regLabId = idBoom;
                if (typeof sumarExp === 'function') sumarExp(Math.max(10, Math.round(hrs * 10)));
            }
        } else {
            var safeK = String(desc.cKey).replace(/[^a-zA-Z0-9_-]/g, '');
            var idLabC = 'REG-CAL-' + safeK + '-' + fechaStr;
            var descLabC = notas || (desc.titulo + ' (' + desc.horaInicio + (desc.horaFin ? '–' + desc.horaFin : '') + ')');
            var exLabC = APP_STATE.registrosLabores.find(function(r) { return r && r.id === idLabC; });
            if (exLabC) {
                exLabC.horas = hrs;
                exLabC.horasTrabajadas = hrs;
                exLabC.honorarios = (Number(exLabC.honorarios) || 0) + hon;
                exLabC.ingresoCalculado = exLabC.honorarios;
                exLabC.descripcion = descLabC;
                exLabC.notas = descLabC;
                regLabId = exLabC.id;
            } else {
                APP_STATE.registrosLabores.unshift({
                    id: idLabC,
                    laborId: desc.laborId,
                    fecha: fechaStr,
                    horas: hrs,
                    horasTrabajadas: hrs,
                    honorarios: hon,
                    ingresoCalculado: hon,
                    descripcion: descLabC,
                    notas: descLabC,
                    timestamp: ahora
                });
                regLabId = idLabC;
                if (typeof sumarExp === 'function') sumarExp(Math.max(10, Math.round(hrs * 10)));
            }
        }

        if (hon > 0 && APP_STATE.finanzas) {
            if (!Array.isArray(APP_STATE.finanzas.ingresos)) APP_STATE.finanzas.ingresos = [];
            var diaN = parseInt(fechaStr.slice(8, 10), 10) || new Date().getDate();
            APP_STATE.finanzas.ingresos.push({
                id: 'ING-LAB-' + regLabId + '-' + ahora,
                fuente: 'Labor: ' + labMeta.nombre + (notas ? ' - ' + notas : ' (' + desc.titulo + ')'),
                tipo: 'labor',
                categoria: 'Labores & Servicios',
                monto: hon,
                fecha: fechaStr,
                dia: diaN,
                cobrado: true,
                laborId: regLabId,
                timestamp: ahora,
                fechaActualizacion: ahora
            });
            if (typeof renderizarFinanzasSiActivo === 'function') renderizarFinanzasSiActivo();
        }
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca(labMeta.icono + ' Registradas ' + hrs + 'h en ' + labMeta.nombre, '💼');
        }
    } else {
        if (typeof sumarExp === 'function') sumarExp(10);
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('✓ «' + desc.titulo + '» completado (+10 EXP)', '✅');
        }
    }

    if (desc.evId && Array.isArray(APP_STATE.calendario)) {
        var evObj = APP_STATE.calendario.find(function(c) { return c && String(c.id) === String(desc.evId); });
        if (evObj) {
            evObj.completado = true;
            evObj.fechaCompletada = ahora;
            evObj.fechaActualizacion = ahora;
        }
    }

    _guardarRegistroCierreCalendario(fechaStr, desc.cKey, {
        estado: 'confirmado',
        horasRegistradas: hrs,
        honorarios: hon,
        registroLaborId: regLabId,
        skillId: skObj ? skObj.id : '',
        ts: ahora
    });

    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    _cerrarModalCierreYAvanzar();
    renderizarCalendario();
    if (document.getElementById('subapp-boom-content') && typeof renderizarSubAppBoom === 'function') renderizarSubAppBoom();
    if (typeof renderizarLabores === 'function') renderizarLabores();
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
}

function posponerCierreBloqueCalendario(minutos) {
    var uid = CALENDARIO_ESTADO.cierreActivoKey;
    var desc = uid ? CALENDARIO_ESTADO.cierreItemsMap[uid] : null;
    var mins = parseInt(minutos, 10) || 30;
    if (desc) {
        _guardarRegistroCierreCalendario(desc.fecha || _obtenerClaveHoyCalendario(), desc.cKey, {
            estado: 'pospuesto',
            pospuestoHasta: Date.now() + (mins * 60000),
            ts: Date.now()
        });
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        if (typeof mostrarToastMonarca === 'function') {
            var txtPos = mins >= 60
                ? ((mins % 60 === 0 ? (mins / 60) : (mins / 60).toFixed(1)) + (mins === 60 ? ' hora' : ' horas'))
                : (mins + ' min');
            mostrarToastMonarca('Se volverá a preguntar en ' + txtPos, '⏰');
        }
    }
    _cerrarModalCierreYAvanzar();
}

function omitirCierreBloqueCalendario(silencioso) {
    var uid = CALENDARIO_ESTADO.cierreActivoKey;
    var desc = uid ? CALENDARIO_ESTADO.cierreItemsMap[uid] : null;
    if (desc) {
        _guardarRegistroCierreCalendario(desc.fecha || _obtenerClaveHoyCalendario(), desc.cKey, {
            estado: 'omitido',
            ts: Date.now()
        });
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        if (!silencioso && typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('Sin registro hoy para «' + desc.titulo + '»', '📝');
        }
    }
    _cerrarModalCierreYAvanzar();
    renderizarCalendario();
}

function verificarDisparadoresCalendario() {
    if (!window.APP_STATE) return;
    if (!Array.isArray(APP_STATE.calendario)) APP_STATE.calendario = [];
    sanitizarAutomatizacionesCalendario();
    var ahora = Date.now();
    var huboCambios = false;
    var yaHabloEnEsteTick = false;
    var nuevosRecordatoriosDisparados = [];

    var procesarPasosSerie = function(pasosList, fechaC, targetStartMs, serieCfg, tituloItem, serOkeyMap, serDispMap, usaNat, esBoomOpt) {
        if (!Array.isArray(pasosList) || pasosList.length === 0 || isNaN(targetStartMs)) return;
        var intervalMinS = (serieCfg && parseInt(serieCfg.intervaloMin, 10)) || 10;
        var graceMs = Math.min(120000, Math.max(45000, intervalMinS * 30000));
        pasosList.forEach(function(st) {
            if (!st || (serOkeyMap && serOkeyMap[st.stepKey]) || (serDispMap && serDispMap[st.stepKey])) return;
            if (ahora < st.timestamp) return;

            var stepWindowEndMs = (st.timestamp < targetStartMs)
                ? Math.min(st.timestamp + graceMs, targetStartMs - 1000)
                : (targetStartMs + graceMs);

            if (!APP_STATE.registroDiarioCalendario) APP_STATE.registroDiarioCalendario = {};
            if (!APP_STATE.registroDiarioCalendario[fechaC]) APP_STATE.registroDiarioCalendario[fechaC] = {};
            if (!APP_STATE.registroDiarioCalendario[fechaC].serieDisparados) APP_STATE.registroDiarioCalendario[fechaC].serieDisparados = {};

            // Si el paso ya expiró (ej. se abre la app a las 12:45/01:40 PM y el paso era de las 07:xx AM), cerrar en silencio sin voz, timbre ni toast
            if (ahora > stepWindowEndMs) {
                APP_STATE.registroDiarioCalendario[fechaC].serieDisparados[st.stepKey] = ahora;
                if (serDispMap) serDispMap[st.stepKey] = ahora;
                _registrarVozSerieGuardCal(st.stepKey, ahora);
                huboCambios = true;
                return;
            }

            if (usaNat && (ahora - st.timestamp) < 6000) return;

            APP_STATE.registroDiarioCalendario[fechaC].serieDisparados[st.stepKey] = ahora;
            if (serDispMap) serDispMap[st.stepKey] = ahora;
            huboCambios = true;

            if (_marcarYConsultarVozSerieGuardCal(st.stepKey, ahora, 21600000)) return;

            if (st.vozHora) {
                if (!yaHabloEnEsteTick) {
                    yaHabloEnEsteTick = true;
                    var minsRestVivos = Math.max(0, Math.round((targetStartMs - ahora) / 60000));
                    var textoVozVivo = construirTextoVozHoraMonarca(new Date(ahora), tituloItem, minsRestVivos);
                    anunciarVozHoraMonarca(textoVozVivo, 'tono_zen', {
                        guardKey: st.stepKey,
                        fireAtMs: st.timestamp,
                        esPrueba: false
                    });
                } else {
                    _registrarVozSerieGuardCal(st.stepKey, ahora);
                }
            } else {
                _registrarVozSerieGuardCal(st.stepKey, ahora);
                reproducirSonidoCalendario('tono_zen');
            }

            if (typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca(st.title + ' · ' + st.body, st.vozHora ? '🗣️' : (esBoomOpt ? '🚀' : '⏰'));
            }
        });
    };

    var usaNatGlobal = Boolean(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.MonarcaAlarm && typeof window.Capacitor.Plugins.MonarcaAlarm.sincronizarCalendarioNativo === 'function');

    APP_STATE.calendario.forEach(function(item) {
        if (!item) return;

        // 1. Disparo exacto de Recordatorios + Re-notificación automática cada 1 hora si sigue pendiente
        if (item.tipo === 'recordatorio' && !item.completado && item.fecha && item.hora) {
            var targetMs = obtenerFechaHoraMs(item.fecha, item.hora);
            if (!isNaN(targetMs)) {
                var dueMs = (item.pospuestoHasta && item.pospuestoHasta > targetMs) ? item.pospuestoHasta : targetMs;
                var primerDisparo = (!item.notificadoParaTs || item.notificadoParaTs < dueMs);
                var ultimaNotif = Number(item.notificadoEn) || 0;
                var tocaReAviso1h = (!primerDisparo && ultimaNotif > 0 && (ahora - ultimaNotif) >= 3600000);
                if (ahora >= dueMs && (primerDisparo || tocaReAviso1h)) {
                    item.notificadoParaTs = dueMs;
                    item.notificadoEn = ahora;
                    item.fechaActualizacion = ahora;
                    huboCambios = true;
                    nuevosRecordatoriosDisparados.push(item);
                }
            }
        }

        // 2. Serie de pre-avisos escalonados con voz + Aviso previo de Eventos
        var regDiaEvDisp = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[item.fecha]) || {};
        var serDispMapEv = regDiaEvDisp.serieDisparados || {};
        var serOkeyMapEv = regDiaEvDisp.serieOkey || {};
        var evStartMsS = (item.tipo === 'evento' && !item.completado && item.fecha && (item.horaInicio || item.hora))
            ? obtenerFechaHoraMs(item.fecha, item.horaInicio || item.hora)
            : NaN;
        var pasosEv = (!isNaN(evStartMsS))
            ? _calcularPasosSeriePreAvisos(item.fecha, evStartMsS, item.seriePreAvisos, 'EV:' + item.id, item.titulo, false)
            : [];

        if (pasosEv.length > 0) {
            procesarPasosSerie(pasosEv, item.fecha, evStartMsS, item.seriePreAvisos, item.titulo, serOkeyMapEv, serDispMapEv, usaNatGlobal, false);
        }

        var avisoEvMin = (item.tipo === 'evento') ? obtenerMinutosAvisoPrevioEvento(item) : 0;
        if (item.tipo === 'evento' && !item.completado && !item.avisoDescartado && avisoEvMin > 0 && item.fecha && (item.horaInicio || item.hora)) {
            var hIni = item.horaInicio || item.hora;
            var startMs = evStartMsS;
            var durMs = (parseInt(item.duracionMinutos, 10) || 60) * 60000;
            var endMs = startMs + durMs;
            var alertMs = startMs - (avisoEvMin * 60000);
            var cubiertoPorSerieEv = pasosEv.some(function(s) { return !isNaN(alertMs) && Math.abs(s.timestamp - alertMs) <= 60000; });
            if (!cubiertoPorSerieEv && !isNaN(startMs) && ahora >= alertMs && (!item.avisoDisparadoParaTs || item.avisoDisparadoParaTs < alertMs)) {
                var evPreGraceEnd = Math.min(endMs, startMs + (15 * 60000));
                if (ahora <= evPreGraceEnd) {
                    item.avisoDisparadoParaTs = alertMs;
                    item.avisoDisparadoEn = ahora;
                    item.fechaActualizacion = ahora;
                    huboCambios = true;
                    reproducirSonidoCalendario('tono_zen');
                    if (typeof mostrarToastMonarca === 'function') {
                        var infoEv = formatearAvisoAnticipadoEvento(startMs, ahora, false);
                        mostrarToastMonarca(infoEv.prefijoTitulo + ' ' + item.titulo + ' (' + hIni + ')', '📆');
                    }
                } else if (ahora > evPreGraceEnd) {
                    item.avisoDisparadoParaTs = alertMs;
                    item.avisoDisparadoEn = ahora;
                    item.fechaActualizacion = ahora;
                    huboCambios = true;
                }
            }
        }
    });

    // 3. Aviso previo y Serie con Voz de Bloques del Horario Semanal y Turno Boom
    var hoyClave = _obtenerClaveHoyCalendario();
    var mananaClave = sumarDiasAFechaStr(hoyClave, 1);
    [hoyClave, mananaClave].forEach(function(fStr) {
        var regDiaH = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[fStr]) || {};
        var serDispMapH = regDiaH.serieDisparados || {};
        var serOkeyMapH = regDiaH.serieOkey || {};
        _obtenerOcurrenciasHorarioParaFecha(fStr).forEach(function(oc) {
            if (!oc || isNaN(oc.startMs) || isNaN(oc.endMs)) return;

            var uidPrefH = oc.esBoom ? 'BOOM:BOOM' : ('CRO:' + oc.id);
            var pasosHor = _calcularPasosSeriePreAvisos(fStr, oc.startMs, oc.seriePreAvisos, uidPrefH, oc.titulo, oc.esBoom);
            if (pasosHor.length > 0 && !oc.boomCumplidoDia) {
                procesarPasosSerie(pasosHor, fStr, oc.startMs, oc.seriePreAvisos, oc.titulo, serOkeyMapH, serDispMapH, usaNatGlobal, oc.esBoom);
            }

            if (oc.yaOkey || oc.yaDisparado || oc.avisoMin <= 0 || isNaN(oc.alertMs)) return;
            var cubiertoPorSerieH = pasosHor.some(function(s) { return Math.abs(s.timestamp - oc.alertMs) <= 60000; });
            if (cubiertoPorSerieH) return;
            if (ahora >= oc.alertMs) {
                var horPreGraceEnd = Math.min(oc.endMs, oc.startMs + (15 * 60000));
                if (oc.esBoom) {
                    if (!APP_STATE.registroDiarioCalendario) APP_STATE.registroDiarioCalendario = {};
                    if (!APP_STATE.registroDiarioCalendario[fStr]) APP_STATE.registroDiarioCalendario[fStr] = {};
                    APP_STATE.registroDiarioCalendario[fStr].boomAvisoDisparado = true;
                } else if (oc.bloqueRef) {
                    oc.bloqueRef.avisoDisparadoFecha = fStr;
                    oc.bloqueRef.fechaActualizacion = ahora;
                }
                huboCambios = true;
                if (ahora <= horPreGraceEnd) {
                    reproducirSonidoCalendario('tono_zen');
                    if (typeof mostrarToastMonarca === 'function') {
                        var infoHor = formatearAvisoAnticipadoEvento(oc.startMs, ahora, true);
                        mostrarToastMonarca(infoHor.prefijoTitulo + ' ' + oc.titulo + ' (' + oc.horaInicio + ')', oc.esBoom ? '🚀' : '🗓️');
                    }
                }
            }
        });
    });

    if (huboCambios) {
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
        var modalNotif = document.getElementById('modal-centro-notificaciones');
        if (modalNotif && modalNotif.style.display === 'flex' && typeof renderizarCentroNotificaciones === 'function') {
            renderizarCentroNotificaciones();
        }
        if (window.VISTA_ACTUAL === 'vista-calendario') {
            renderizarCalendario();
        }
    }

    if (nuevosRecordatoriosDisparados.length > 0) {
        nuevosRecordatoriosDisparados.forEach(function(rec) {
            if (CALENDARIO_ESTADO.alertaCola.indexOf(String(rec.id)) === -1 && String(CALENDARIO_ESTADO.alertaActivaId) !== String(rec.id)) {
                CALENDARIO_ESTADO.alertaCola.push(String(rec.id));
            }
        });
        mostrarSiguientePopupRecordatorio();
    }

    sincronizarSilencioCalendarioEnVivo(hoyClave, ahora);
    evaluarCierresPendientesCalendario();

    if (typeof window.verificarCicloSuenoEnVivo === 'function') {
        try { window.verificarCicloSuenoEnVivo(); } catch (eSuenoCal) {}
    }
}

function reproducirChimeNotificacionEjecutivo() {
    try {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        if (!window._MONARCA_NOTIF_AUDIO_CTX) {
            window._MONARCA_NOTIF_AUDIO_CTX = new AudioCtx();
        }
        var ctx = window._MONARCA_NOTIF_AUDIO_CTX;
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
            ctx.resume().catch(function() {});
        }
        var now = ctx.currentTime;

        // Dos notas cristalinas suaves (E5 -> B5) con envolvente exponencial limpia sin clicks
        var notas = [
            { freq: 659.25, inicio: 0.00, dur: 0.22, gain: 0.095 },
            { freq: 987.77, inicio: 0.11, dur: 0.30, gain: 0.085 }
        ];
        notas.forEach(function(n) {
            var osc = ctx.createOscillator();
            var amp = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(n.freq, now + n.inicio);

            amp.gain.setValueAtTime(0.0001, now + n.inicio);
            amp.gain.linearRampToValueAtTime(n.gain, now + n.inicio + 0.018);
            amp.gain.exponentialRampToValueAtTime(0.0001, now + n.inicio + n.dur);

            osc.connect(amp);
            amp.connect(ctx.destination);
            osc.start(now + n.inicio);
            osc.stop(now + n.inicio + n.dur + 0.02);
        });
        return true;
    } catch (e) {
        return false;
    }
}

function reproducirSonidoCalendario(tipo) {
    try {
        var ahora = Date.now();
        if (window._MONARCA_AUDIO_MUTED_UNTIL && ahora < window._MONARCA_AUDIO_MUTED_UNTIL) return;
        // Cooldown estricto de 3.5s: evita que múltiples notificaciones encimen sonidos uno sobre otro
        if (window._MONARCA_LAST_NOTIF_SOUND_MS && (ahora - window._MONARCA_LAST_NOTIF_SOUND_MS) < 3500) {
            return;
        }
        window._MONARCA_LAST_NOTIF_SOUND_MS = ahora;

        if (window._MONARCA_SOUND_CAL_TIMER) {
            clearTimeout(window._MONARCA_SOUND_CAL_TIMER);
            window._MONARCA_SOUND_CAL_TIMER = null;
        }
        if (!reproducirChimeNotificacionEjecutivo()) {
            if (typeof reproducirGolpeAlarmaSintetizada === 'function') {
                reproducirGolpeAlarmaSintetizada(tipo || 'tono_zen');
            }
        }
    } catch (e) {}
}

function mostrarSiguientePopupRecordatorio() {
    var toast = document.getElementById('cal-floating-reminder-toast');
    if (!toast) return;
    if (toast.style.display === 'flex' && CALENDARIO_ESTADO.alertaActivaId) {
        var badgeCola = document.getElementById('cal-alerta-cola-badge');
        if (badgeCola && CALENDARIO_ESTADO.alertaCola.length > 0) {
            badgeCola.textContent = '+' + CALENDARIO_ESTADO.alertaCola.length + ' más';
            badgeCola.style.display = 'inline-block';
        }
        return;
    }

    while (CALENDARIO_ESTADO.alertaCola.length > 0) {
        var nextId = CALENDARIO_ESTADO.alertaCola.shift();
        var rec = (APP_STATE.calendario || []).find(function(c) {
            return String(c.id) === String(nextId) && c.tipo === 'recordatorio' && !c.completado;
        });
        if (!rec) continue;

        CALENDARIO_ESTADO.alertaActivaId = rec.id;
        var horaEl = document.getElementById('cal-alerta-hora-badge');
        var titEl = document.getElementById('cal-alerta-titulo');
        var perEl = document.getElementById('cal-alerta-persona');
        var descEl = document.getElementById('cal-alerta-desc');
        var colaEl = document.getElementById('cal-alerta-cola-badge');

        if (horaEl) horaEl.textContent = (rec.hora || '--:--') + ' · ' + formatearFechaLegibleCorta(rec.fecha);
        if (titEl) titEl.textContent = rec.titulo || 'Recordatorio';
        var per = resolverPersonaPorId(rec.personaId, rec.personaNombre);
        if (perEl) {
            if (per) {
                perEl.textContent = 'Persona: ' + per.nombre;
                perEl.style.display = 'block';
            } else {
                perEl.style.display = 'none';
            }
        }
        if (descEl) {
            if (rec.descripcion && rec.descripcion.trim()) {
                descEl.textContent = rec.descripcion.trim();
                descEl.style.display = 'block';
            } else {
                descEl.textContent = '';
                descEl.style.display = 'none';
            }
        }
        if (colaEl) {
            if (CALENDARIO_ESTADO.alertaCola.length > 0) {
                colaEl.textContent = '+' + CALENDARIO_ESTADO.alertaCola.length + ' en cola';
                colaEl.style.display = 'inline-block';
            } else {
                colaEl.style.display = 'none';
            }
        }

        reproducirSonidoCalendario('tono_digital');
        toast.style.display = 'flex';
        toast.classList.remove('is-hiding');
        toast.classList.add('is-visible');
        break;
    }
}

function cerrarPopupRecordatorioActual(abrirSiguiente) {
    var toast = document.getElementById('cal-floating-reminder-toast');
    if (toast) {
        toast.classList.remove('is-visible');
        toast.style.display = 'none';
    }
    CALENDARIO_ESTADO.alertaActivaId = null;
    if (abrirSiguiente && CALENDARIO_ESTADO.alertaCola.length > 0) {
        setTimeout(mostrarSiguientePopupRecordatorio, 150);
    }
}

function descartarBannerRecordatorioActual() {
    // Oculta únicamente la tarjeta flotante visual: NO completa ni elimina el recordatorio,
    // de modo que sigue figurando en Notificaciones del Sistema y en la campana del HUD.
    cerrarPopupRecordatorioActual(true);
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Aviso minimizado · Pendiente en Notificaciones', '✓');
    }
}

function completarRecordatorioDesdePopup() {
    var id = CALENDARIO_ESTADO.alertaActivaId;
    if (!id) {
        cerrarPopupRecordatorioActual(true);
        return;
    }
    toggleCompletarEventoCalendario(id);
}

function posponerRecordatorioDesdePopup(minutos) {
    var id = CALENDARIO_ESTADO.alertaActivaId;
    var mins = parseInt(minutos, 10) || 10;
    if (id && Array.isArray(APP_STATE.calendario)) {
        var rec = APP_STATE.calendario.find(function(c) { return String(c.id) === String(id); });
        if (rec) {
            rec.pospuestoHasta = Date.now() + mins * 60000;
            rec.fechaActualizacion = Date.now();
            if (typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
                window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-rec-' + id);
            }
            if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
            if (typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca('Recordatorio pospuesto ' + mins + ' min', '⏰');
            }
        }
    }
    cerrarPopupRecordatorioActual(true);
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
}

function verRecordatorioDesdePopup() {
    var id = CALENDARIO_ESTADO.alertaActivaId;
    var rec = id && Array.isArray(APP_STATE.calendario)
        ? APP_STATE.calendario.find(function(c) { return String(c.id) === String(id); })
        : null;
    cerrarPopupRecordatorioActual(false);
    if (rec && rec.fecha) {
        irAFechaEnCalendario(rec.fecha, 'mes');
    } else {
        cambiarVista('vista-calendario');
    }
}

// ==========================================================================
// INTEGRACIÓN DIRECTA CON CENTRO DE ALERTAS & NOTIFICACIONES (js/core.js)
// ==========================================================================

function obtenerAlertasCalendarioActivas() {
    if (!window.APP_STATE) return [];
    var ahora = Date.now();
    var alertas = [];
    var calLista = Array.isArray(APP_STATE.calendario) ? APP_STATE.calendario : [];

    calLista.forEach(function(raw) {
        var item = normalizarItemCalendario(raw);
        if (!item) return;

        // 1. Recordatorios cuya hora exacta ya llegó y no han sido confirmados ni completados
        if (item.tipo === 'recordatorio' && !item.completado && item.fecha && item.hora) {
            var targetMs = obtenerFechaHoraMs(item.fecha, item.hora);
            var dueMs = (item.pospuestoHasta && item.pospuestoHasta > targetMs) ? item.pospuestoHasta : targetMs;
            var yaOkey = item.avisoOkeyDueMs && Number(item.avisoOkeyDueMs) >= dueMs;
            if (!isNaN(dueMs) && ahora >= dueMs && !yaOkey) {
                var per = resolverPersonaPorId(item.personaId, item.personaNombre);
                var safeId = String(item.id).replace(/'/g, "\\'");
                var safeFecha = String(item.fecha).replace(/'/g, "\\'");
                alertas.push({
                    id: 'alerta-cal-rec-' + item.id,
                    calId: item.id,
                    tipo: 'urgente',
                    icono: '🔔',
                    badge: (item.pospuestoHasta && item.pospuestoHasta > targetMs) ? 'Recordatorio Pospuesto' : 'Recordatorio',
                    color: '#f59e0b',
                    titulo: item.titulo || 'Recordatorio',
                    metaLinea: '🕒 ' + item.hora + ' · ' + formatearFechaLegibleCorta(item.fecha) + (per ? ' · 👤 ' + per.nombre : ''),
                    descripcion: item.descripcion || '',
                    acciones: [
                        { tipo: 'primary', texto: '✓ Okey', fn: "confirmarOkeyRecordatorioCalendario('" + safeId + "', " + dueMs + ")" },
                        { tipo: 'secondary', texto: '✓ Completar', fn: "completarRecordatorioDesdeNotificacion('" + safeId + "')" },
                        { tipo: 'secondary', texto: '📅 Ver', fn: "cerrarCentroNotificaciones(); irAFechaEnCalendario('" + safeFecha + "', 'mes')" }
                    ],
                    _sortTs: dueMs,
                    _dispatchKey: 'alerta-cal-rec-' + item.id + '@' + dueMs,
                    _phoneMeta: {
                        monarcaAlertId: 'alerta-cal-rec-' + item.id,
                        monarcaAlertTipo: 'cal-rec',
                        calId: String(item.id),
                        dueMs: dueMs
                    }
                });
            }
        }

        var pushSerieAlertas = function(pasosList, fechaC, serOkeyMap, horaIniStr, horaFinStr, colorHex, vistaDest, eventStartMsOpt) {
            var safeF = String(fechaC).replace(/'/g, "\\'");
            var evRefStart = Number(eventStartMsOpt);
            pasosList.forEach(function(st) {
                var capStart = !isNaN(evRefStart) ? (evRefStart + (15 * 60000)) : (st.timestamp + ((st.minsRestantes + 15) * 60000));
                var endWin = Math.min(capStart, st.timestamp + (20 * 60000));
                if (ahora >= st.timestamp && ahora <= endWin && !(serOkeyMap && serOkeyMap[st.stepKey])) {
                    var safeStep = String(st.stepKey).replace(/'/g, "\\'");
                    var safeAId = String(st.alertId).replace(/'/g, "\\'");
                    alertas.push({
                        id: st.alertId,
                        tipo: 'horario',
                        icono: st.vozHora ? '🗣️' : '⏰',
                        badge: st.minsRestantes > 0 ? ('En ' + st.minsRestantes + 'm') : '¡Hora!',
                        color: colorHex || '#38bdf8',
                        titulo: st.title,
                        metaLinea: '🕒 ' + horaIniStr + (horaFinStr ? '–' + horaFinStr : '') + ' · ' + formatearFechaLegibleCorta(fechaC),
                        descripcion: st.body,
                        acciones: [
                            { tipo: 'primary', texto: '✓ Okey', fn: "confirmarOkeySeriePreAvisoCal('" + safeStep + "', '" + safeF + "', '" + safeAId + "')" },
                            { tipo: 'secondary', texto: '📅 Ver', fn: "cerrarCentroNotificaciones(); irAFechaEnCalendario('" + safeF + "', '" + vistaDest + "')" }
                        ],
                        _sortTs: st.timestamp,
                        _dispatchKey: st.alertId + '@' + st.timestamp,
                        _phoneMeta: {
                            monarcaAlertId: st.alertId,
                            monarcaAlertTipo: 'cal-serie',
                            serieStepKey: st.stepKey,
                            fechaClave: fechaC,
                            cycleKey: st.stepKey,
                            voiceText: st.voiceText || ''
                        }
                    });
                }
            });
        };

        // 2. Serie escalonada con voz + Avisos previos de Eventos próximos o en curso (predeterminado 30 min antes)
        var regDiaEvA = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[item.fecha]) || {};
        var evStartMsA = (item.tipo === 'evento' && !item.completado && item.fecha && item.horaInicio)
            ? obtenerFechaHoraMs(item.fecha, item.horaInicio)
            : NaN;
        var pasosEvA = (!isNaN(evStartMsA))
            ? _calcularPasosSeriePreAvisos(item.fecha, evStartMsA, item.seriePreAvisos, 'EV:' + item.id, item.titulo, false)
            : [];
        if (pasosEvA.length > 0) {
            pushSerieAlertas(pasosEvA, item.fecha, regDiaEvA.serieOkey || {}, item.horaInicio, item.horaFin || '', item.color || '#38bdf8', 'mes', evStartMsA);
        }

        var avisoEvMin = (item.tipo === 'evento') ? obtenerMinutosAvisoPrevioEvento(item) : 0;
        if (item.tipo === 'evento' && !item.completado && !item.avisoDescartado && avisoEvMin > 0 && item.fecha && item.horaInicio) {
            var startMs = obtenerFechaHoraMs(item.fecha, item.horaInicio);
            var endMs = startMs + ((item.duracionMinutos || 60) * 60000);
            var alertMs = startMs - (avisoEvMin * 60000);
            var cubiertoEvA = pasosEvA.some(function(s) { return !isNaN(alertMs) && Math.abs(s.timestamp - alertMs) <= 60000; });
            if (!cubiertoEvA && !isNaN(startMs) && ahora >= alertMs && ahora <= endMs) {
                var badges = resolverBadgesVinculadosEvento(item.personaIds, item.grupoIds);
                var vincTexto = badges.length > 0 ? (' · ' + badges.map(function(b) { return b.icono + ' ' + b.nombre; }).join(', ')) : '';
                var safeEvId = String(item.id).replace(/'/g, "\\'");
                var safeEvFecha = String(item.fecha).replace(/'/g, "\\'");
                var tiempoInfo = formatearAvisoAnticipadoEvento(startMs, ahora, false);
                var descEv = item.descripcion
                    ? item.descripcion
                    : (tiempoInfo.enCurso
                        ? ('Tu evento programado está en curso (' + item.horaInicio + (item.horaFin ? '–' + item.horaFin : '') + ').')
                        : ('Prepárate: inicia a las ' + item.horaInicio + (item.horaFin ? ' hasta las ' + item.horaFin : '') + '.'));
                alertas.push({
                    id: 'alerta-cal-ev-' + item.id,
                    calId: item.id,
                    tipo: 'info',
                    icono: '📆',
                    badge: tiempoInfo.badgeTiempo,
                    color: item.color || '#38bdf8',
                    titulo: tiempoInfo.prefijoTitulo + ' ' + (item.titulo || 'Evento'),
                    metaLinea: '🕒 ' + item.horaInicio + (item.horaFin ? '–' + item.horaFin : '') + ' · ' + formatearFechaLegibleCorta(item.fecha) + vincTexto,
                    descripcion: descEv,
                    acciones: [
                        { tipo: 'primary', texto: '✓ Okey', fn: "descartarAvisoEventoCalendario('" + safeEvId + "')" },
                        { tipo: 'secondary', texto: '📅 Ver', fn: "cerrarCentroNotificaciones(); irAFechaEnCalendario('" + safeEvFecha + "', 'mes')" }
                    ],
                    _sortTs: startMs,
                    _dispatchKey: 'alerta-cal-ev-' + item.id + '@' + alertMs,
                    _phoneMeta: {
                        monarcaAlertId: 'alerta-cal-ev-' + item.id,
                        monarcaAlertTipo: 'cal-ev',
                        calId: String(item.id),
                        alertMs: alertMs
                    }
                });
            }
        }
    });

    // 3. Avisos previos y Serie con Voz de tu Horario Semanal (Cronograma Base) y Turno Boom
    var hoyClave = _obtenerClaveHoyCalendario();
    var mananaClave = sumarDiasAFechaStr(hoyClave, 1);
    [hoyClave, mananaClave].forEach(function(fStr) {
        var regDiaHA = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[fStr]) || {};
        var serOkeyHA = regDiaHA.serieOkey || {};
        _obtenerOcurrenciasHorarioParaFecha(fStr).forEach(function(oc) {
            if (!oc || isNaN(oc.startMs)) return;

            var uidPrefHA = oc.esBoom ? 'BOOM:BOOM' : ('CRO:' + oc.id);
            var pasosHA = (!oc.boomCumplidoDia)
                ? _calcularPasosSeriePreAvisos(fStr, oc.startMs, oc.seriePreAvisos, uidPrefHA, oc.titulo, oc.esBoom)
                : [];
            if (pasosHA.length > 0) {
                var safeFStrH = String(fStr).replace(/'/g, "\\'");
                pasosHA.forEach(function(st) {
                    var endWinH = Math.min(oc.startMs + (15 * 60000), st.timestamp + (20 * 60000));
                    if (ahora >= st.timestamp && ahora <= endWinH && !serOkeyHA[st.stepKey]) {
                        var safeStepH = String(st.stepKey).replace(/'/g, "\\'");
                        var safeAIdH = String(st.alertId).replace(/'/g, "\\'");
                        alertas.push({
                            id: st.alertId,
                            tipo: 'horario',
                            icono: st.vozHora ? '🗣️' : '⏰',
                            badge: st.minsRestantes > 0 ? ('En ' + st.minsRestantes + 'm') : '¡Hora!',
                            color: oc.color || '#38bdf8',
                            titulo: st.title,
                            metaLinea: '🕒 ' + oc.horaInicio + '–' + oc.horaFin + ' · ' + formatearFechaLegibleCorta(fStr),
                            descripcion: st.body,
                            acciones: [
                                { tipo: 'primary', texto: '✓ Okey', fn: "confirmarOkeySeriePreAvisoCal('" + safeStepH + "', '" + safeFStrH + "', '" + safeAIdH + "')" },
                                { tipo: 'secondary', texto: '🗓️ Ver Horario', fn: "cerrarCentroNotificaciones(); irAFechaEnCalendario('" + safeFStrH + "', 'semana')" }
                            ],
                            _sortTs: st.timestamp,
                            _dispatchKey: st.alertId + '@' + st.timestamp,
                            _phoneMeta: {
                                monarcaAlertId: st.alertId,
                                monarcaAlertTipo: 'cal-serie',
                                serieStepKey: st.stepKey,
                                fechaClave: fStr,
                                cycleKey: st.stepKey,
                                voiceText: st.voiceText || ''
                            }
                        });
                    }
                });
            }

            if (oc.yaOkey || oc.avisoMin <= 0 || isNaN(oc.alertMs)) return;
            var cubiertoHA = pasosHA.some(function(s) { return Math.abs(s.timestamp - oc.alertMs) <= 60000; });
            if (cubiertoHA) return;
            if (ahora >= oc.alertMs && ahora <= oc.endMs) {
                var tiempoHor = formatearAvisoAnticipadoEvento(oc.startMs, ahora, true);
                var safeFStr = String(fStr).replace(/'/g, "\\'");
                if (oc.esBoom) {
                    var boomAlertId = 'alerta-cal-boom-' + fStr;
                    alertas.push({
                        id: boomAlertId,
                        calBoomFecha: fStr,
                        tipo: 'horario',
                        icono: '🚀',
                        badge: tiempoHor.badgeTiempo,
                        color: '#6366f1',
                        titulo: tiempoHor.prefijoTitulo + ' ' + oc.titulo,
                        metaLinea: '💼 Horario Laboral · 🕒 ' + oc.horaInicio + '–' + oc.horaFin + ' · ' + formatearFechaLegibleCorta(fStr),
                        descripcion: tiempoHor.enCurso
                            ? 'Tu turno laboral en Boom Solutions ya inició.'
                            : 'Tu jornada de 8.0h en Boom Solutions comienza a las ' + oc.horaInicio + '.',
                        acciones: [
                            { tipo: 'primary', texto: '✓ Okey', fn: "confirmarOkeyAvisoBoom('" + safeFStr + "')" },
                            { tipo: 'secondary', texto: '🗓️ Ver Horario', fn: "cerrarCentroNotificaciones(); irAFechaEnCalendario('" + safeFStr + "', 'semana')" }
                        ],
                        _sortTs: oc.startMs,
                        _dispatchKey: boomAlertId + '@' + oc.alertMs,
                        _phoneMeta: {
                            monarcaAlertId: boomAlertId,
                            monarcaAlertTipo: 'cal-boom',
                            fechaClave: fStr,
                            alertMs: oc.alertMs
                        }
                    });
                } else {
                    var croAlertId = 'alerta-cal-cro-' + oc.id + '-' + fStr;
                    var safeCroId = String(oc.id).replace(/'/g, "\\'");
                    alertas.push({
                        id: croAlertId,
                        calCroId: String(oc.id),
                        calCroFecha: fStr,
                        tipo: 'horario',
                        icono: '🗓️',
                        badge: tiempoHor.badgeTiempo,
                        color: oc.color || '#818cf8',
                        titulo: tiempoHor.prefijoTitulo + ' ' + oc.titulo,
                        metaLinea: '🕒 ' + oc.horaInicio + '–' + oc.horaFin + ' · ' + (oc.etiqueta || 'Horario') + ' · ' + DIAS_SEMANA_NOMBRES[oc.diaIdx],
                        descripcion: tiempoHor.enCurso
                            ? ('Bloque de tu horario en curso hasta las ' + oc.horaFin + '.')
                            : ('Tienes este evento de tu horario a las ' + oc.horaInicio + ' (hasta las ' + oc.horaFin + ').'),
                        acciones: [
                            { tipo: 'primary', texto: '✓ Okey', fn: "confirmarOkeyAvisoCronograma('" + safeCroId + "', '" + safeFStr + "')" },
                            { tipo: 'secondary', texto: '🗓️ Ver Horario', fn: "cerrarCentroNotificaciones(); irAFechaEnCalendario('" + safeFStr + "', 'semana')" }
                        ],
                        _sortTs: oc.startMs,
                        _dispatchKey: croAlertId + '@' + oc.alertMs,
                        _phoneMeta: {
                            monarcaAlertId: croAlertId,
                            monarcaAlertTipo: 'cal-cro',
                            calCroId: String(oc.id),
                            fechaClave: fStr,
                            alertMs: oc.alertMs
                        }
                    });
                }
            }
        });
    });

    alertas.sort(function(a, b) {
        return (a._sortTs || 0) - (b._sortTs || 0);
    });
    return alertas;
}

function obtenerProximosRecordatoriosHoy() {
    if (!window.APP_STATE) return [];
    var hoy = _obtenerClaveHoyCalendario();
    var ahora = Date.now();
    var lista = [];

    // 1. Recordatorios pendientes más tarde hoy
    obtenerRecordatoriosParaFecha(hoy).forEach(function(r) {
        if (r.completado) return;
        var targetMs = obtenerFechaHoraMs(r.fecha, r.hora);
        var dueMs = (r.pospuestoHasta && r.pospuestoHasta > targetMs) ? r.pospuestoHasta : targetMs;
        if (!isNaN(dueMs) && dueMs > ahora) {
            var per = resolverPersonaPorId(r.personaId, r.personaNombre);
            lista.push({
                id: r.id,
                tipo: 'recordatorio',
                icono: '🔔',
                hora: r.hora,
                titulo: r.titulo,
                personaNombre: per ? per.nombre : '',
                etiquetaAviso: 'Hora exacta',
                _sortTs: dueMs
            });
        }
    });

    // 2. Eventos de hoy cuyo aviso previo aún no se activa
    obtenerEventosParaFecha(hoy).forEach(function(ev) {
        if (ev.completado || ev.avisoDescartado || !ev.horaInicio) return;
        var startMs = obtenerFechaHoraMs(ev.fecha, ev.horaInicio);
        var avisoMin = obtenerMinutosAvisoPrevioEvento(ev);
        var alertMs = avisoMin > 0 ? (startMs - avisoMin * 60000) : startMs;
        if (!isNaN(startMs) && alertMs > ahora) {
            lista.push({
                id: ev.id,
                tipo: 'evento',
                icono: '📆',
                hora: ev.horaInicio + (ev.horaFin ? '–' + ev.horaFin : ''),
                titulo: ev.titulo,
                personaNombre: '',
                etiquetaAviso: avisoMin > 0 ? ('⏰ Aviso ' + avisoMin + 'm antes') : 'Sin aviso',
                _sortTs: startMs
            });
        }
    });

    // 3. Bloques de tu Horario Semanal y Boom que siguen más tarde hoy
    _obtenerOcurrenciasHorarioParaFecha(hoy).forEach(function(oc) {
        if (!oc || oc.yaOkey || isNaN(oc.startMs)) return;
        var umbral = (oc.avisoMin > 0 && !isNaN(oc.alertMs)) ? oc.alertMs : oc.startMs;
        if (umbral > ahora) {
            lista.push({
                id: oc.id,
                tipo: 'horario',
                icono: oc.esBoom ? '🚀' : '🗓️',
                hora: oc.horaInicio + '–' + oc.horaFin,
                titulo: oc.titulo,
                personaNombre: oc.etiqueta ? ('Tu horario · ' + oc.etiqueta) : 'Tu horario',
                etiquetaAviso: oc.avisoMin > 0 ? ('⏰ Aviso ' + oc.avisoMin + 'm antes') : 'Sin aviso',
                _sortTs: oc.startMs
            });
        }
    });

    lista.sort(function(a, b) {
        return (a._sortTs || 0) - (b._sortTs || 0);
    });
    return lista;
}

function confirmarOkeyRecordatorioCalendario(id, dueMsOpcional) {
    if (!window.APP_STATE || !Array.isArray(APP_STATE.calendario)) return;
    var rec = APP_STATE.calendario.find(function(c) { return c && String(c.id) === String(id); });
    if (rec) {
        var targetMs = obtenerFechaHoraMs(rec.fecha, rec.hora);
        var dueMs = (rec.pospuestoHasta && rec.pospuestoHasta > targetMs) ? rec.pospuestoHasta : targetMs;
        var ackMs = Number(dueMsOpcional) || dueMs || Date.now();
        rec.avisoOkeyDueMs = Math.max(Number(rec.avisoOkeyDueMs) || 0, ackMs);
        rec.fechaActualizacion = Date.now();
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    }
    if (CALENDARIO_ESTADO.alertaActivaId && String(CALENDARIO_ESTADO.alertaActivaId) === String(id)) {
        cerrarPopupRecordatorioActual(true);
    }
    if (typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-rec-' + id);
    }
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof renderizarCentroNotificaciones === 'function') renderizarCentroNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Recordatorio confirmado con ✓ Okey', '✅');
    }
}

function completarRecordatorioDesdeNotificacion(id) {
    toggleCompletarEventoCalendario(id);
    if (typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-rec-' + id);
    }
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Recordatorio completado', '✅');
    }
}

function descartarAvisoEventoCalendario(id) {
    if (!Array.isArray(APP_STATE.calendario)) return;
    var ev = APP_STATE.calendario.find(function(c) { return String(c.id) === String(id); });
    if (ev) {
        ev.avisoDescartado = true;
        ev.fechaActualizacion = Date.now();
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    }
    if (typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-ev-' + id);
    }
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof renderizarCentroNotificaciones === 'function') renderizarCentroNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
}

function confirmarOkeyAvisoCronograma(bloqueId, fechaClave) {
    var fClave = String(fechaClave || _obtenerClaveHoyCalendario());
    if (window.APP_STATE && Array.isArray(APP_STATE.cronogramaSemanal)) {
        var b = APP_STATE.cronogramaSemanal.find(function(item) { return item && String(item.id) === String(bloqueId); });
        if (b) {
            b.avisoOkeyFecha = fClave;
            b.avisoDisparadoFecha = fClave;
            b.fechaActualizacion = Date.now();
            if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        }
    }
    if (typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-cro-' + bloqueId + '-' + fClave);
    }
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof renderizarCentroNotificaciones === 'function') renderizarCentroNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
}

function confirmarOkeyAvisoBoom(fechaClave) {
    var fClave = String(fechaClave || _obtenerClaveHoyCalendario());
    detenerVozYAlertasCalendario(false);
    if (window.APP_STATE) {
        if (!APP_STATE.registroDiarioCalendario) APP_STATE.registroDiarioCalendario = {};
        if (!APP_STATE.registroDiarioCalendario[fClave]) APP_STATE.registroDiarioCalendario[fClave] = {};
        APP_STATE.registroDiarioCalendario[fClave].boomAvisoOkey = true;
        APP_STATE.registroDiarioCalendario[fClave].boomAvisoDisparado = true;
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    }
    if (typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        window.cancelarNotificacionTelefonoPorAlerta('alerta-cal-boom-' + fClave);
    }
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof renderizarCentroNotificaciones === 'function') renderizarCentroNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
}

function confirmarOkeySeriePreAvisoCal(stepKey, fechaClave, alertIdOpt) {
    var fClave = String(fechaClave || _obtenerClaveHoyCalendario());
    var sKey = String(stepKey || '');
    detenerVozYAlertasCalendario(false);
    if (window.APP_STATE && sKey) {
        if (!APP_STATE.registroDiarioCalendario) APP_STATE.registroDiarioCalendario = {};
        if (!APP_STATE.registroDiarioCalendario[fClave]) APP_STATE.registroDiarioCalendario[fClave] = {};
        if (!APP_STATE.registroDiarioCalendario[fClave].serieOkey) APP_STATE.registroDiarioCalendario[fClave].serieOkey = {};
        if (!APP_STATE.registroDiarioCalendario[fClave].serieDisparados) APP_STATE.registroDiarioCalendario[fClave].serieDisparados = {};
        APP_STATE.registroDiarioCalendario[fClave].serieOkey[sKey] = true;
        APP_STATE.registroDiarioCalendario[fClave].serieDisparados[sKey] = Date.now();
        if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    }
    if (alertIdOpt && typeof window.cancelarNotificacionTelefonoPorAlerta === 'function') {
        window.cancelarNotificacionTelefonoPorAlerta(String(alertIdOpt));
    }
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof renderizarCentroNotificaciones === 'function') renderizarCentroNotificaciones();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
}

function programarAlarmasCalendarioNativas() {
    try {
        if (!window.APP_STATE) return;
        sanitizarAutomatizacionesCalendario();
        if (typeof window.verificarCicloSuenoEnVivo === 'function') {
            try { window.verificarCicloSuenoEnVivo(); } catch (eS1) {}
        }

        var plugins = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
        var monarcaAlarm = plugins ? plugins.MonarcaAlarm : null;
        var ln = plugins ? plugins.LocalNotifications : null;
        var usaNativeStore = Boolean(monarcaAlarm && typeof monarcaAlarm.sincronizarCalendarioNativo === 'function');

        if (!usaNativeStore && typeof window.programarAlarmaHoraDormirNativa === 'function') {
            try { window.programarAlarmaHoraDormirNativa(); } catch (eS2) {}
        }

        if (!usaNativeStore && (!ln || typeof ln.schedule !== 'function')) return;

        var ahora = Date.now();
        var hoyClave = _obtenerClaveHoyCalendario();
        var nativeNotifs = [];
        var nativeSilenceWindows = [];
        var lnNotifs = [];
        var futurasMeta = [];
        var calLista = Array.isArray(APP_STATE.calendario) ? APP_STATE.calendario : [];

        var programarPasosSerie = function(pasosList, fechaC, croIdOpt, calIdOpt, incluirEnLn) {
            var regDiaS = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[fechaC]) || {};
            var serOkeyS = regDiaS.serieOkey || {};
            pasosList.forEach(function(st) {
                if (st.timestamp <= ahora + 2500 || serOkeyS[st.stepKey]) return;
                var numSId = (typeof window.obtenerIdNumericoNotifMonarca === 'function')
                    ? window.obtenerIdNumericoNotifMonarca(st.alertId)
                    : (110000 + Math.abs(st.alertId.split('').reduce(function(acc, ch) { return ((acc * 31) + ch.charCodeAt(0)) % 9000; }, 0)));
                var dispatchSKey = st.alertId + '@' + st.timestamp;
                nativeNotifs.push({
                    key: st.alertId,
                    intId: numSId,
                    kind: 'alert',
                    timestamp: st.timestamp,
                    title: st.title,
                    body: st.body,
                    alertId: st.alertId,
                    alertTipo: 'cal-serie',
                    calId: calIdOpt || '',
                    croId: croIdOpt || '',
                    fecha: fechaC,
                    cycleKey: st.stepKey,
                    voiceText: st.voiceText || ''
                });
                if (incluirEnLn) {
                    lnNotifs.push({
                        id: numSId,
                        title: st.title,
                        body: st.body,
                        schedule: { at: new Date(st.timestamp), allowWhileIdle: true },
                        channelId: 'monarca_alerts_channel',
                        actionTypeId: 'MONARCA_ALERT_OKEY',
                        autoCancel: true,
                        extra: {
                            monarcaAlertId: st.alertId,
                            monarcaAlertTipo: 'cal-serie',
                            serieStepKey: st.stepKey,
                            fechaClave: fechaC,
                            cycleKey: st.stepKey,
                            voiceText: st.voiceText || '',
                            dispatchKey: dispatchSKey
                        }
                    });
                    futurasMeta.push({ dispatchKey: dispatchSKey, idNum: numSId, futureAt: st.timestamp });
                }
            });
        };

        // 0. Alarma nocturna exacta de Sueño (-8h respecto a primera quest / rutina) vía AlarmManager
        if (usaNativeStore && typeof window.obtenerDescriptorAlarmaHoraDormir === 'function') {
            var sleepDesc = window.obtenerDescriptorAlarmaHoraDormir();
            if (sleepDesc && !isNaN(sleepDesc.timestamp) && sleepDesc.timestamp > ahora + 2500) {
                nativeNotifs.push({
                    key: sleepDesc.key,
                    intId: sleepDesc.idNum || 92100,
                    kind: 'sleep',
                    timestamp: sleepDesc.timestamp,
                    title: sleepDesc.title,
                    body: sleepDesc.body,
                    alertId: 'alerta-sueno-hora-dormir',
                    alertTipo: 'sueno',
                    calId: '',
                    croId: '',
                    fecha: hoyClave,
                    cycleKey: sleepDesc.cycleKey || '',
                    voiceText: ''
                });
            }
        }

        // 1. Recordatorios y Eventos del Calendario
        calLista.forEach(function(raw) {
            var item = normalizarItemCalendario(raw);
            if (!item || item.completado) return;

            if (item.tipo === 'recordatorio' && item.fecha && item.hora) {
                var targetMs = obtenerFechaHoraMs(item.fecha, item.hora);
                var dueMs = (item.pospuestoHasta && item.pospuestoHasta > targetMs) ? item.pospuestoHasta : targetMs;
                var yaOkey = item.avisoOkeyDueMs && Number(item.avisoOkeyDueMs) >= dueMs;
                if (!isNaN(dueMs) && dueMs > ahora + 2500 && !yaOkey) {
                    var per = resolverPersonaPorId(item.personaId, item.personaNombre);
                    var alertRecId = 'alerta-cal-rec-' + item.id;
                    var numRecId = (typeof window.obtenerIdNumericoNotifMonarca === 'function')
                        ? window.obtenerIdNumericoNotifMonarca(alertRecId)
                        : (70000 + Math.abs(String(item.id).split('').reduce(function(acc, ch) { return ((acc * 31) + ch.charCodeAt(0)) % 10000; }, 0)));
                    var dispatchRecKey = alertRecId + '@' + dueMs;
                    var recTitle = '🔔 ' + (item.titulo || 'Recordatorio');
                    var recBody = ((item.hora || '') + (per ? ' · 👤 ' + per.nombre : '') + (item.descripcion ? ' — ' + item.descripcion : '')).trim() || 'Recordatorio Monarca · Pulsa ✓ Okey';

                    nativeNotifs.push({
                        key: 'cal_rec_' + item.id,
                        intId: numRecId,
                        kind: 'alert',
                        timestamp: dueMs,
                        title: recTitle,
                        body: recBody,
                        alertId: alertRecId,
                        alertTipo: 'cal-rec',
                        calId: String(item.id),
                        croId: '',
                        fecha: item.fecha,
                        cycleKey: '',
                        voiceText: ''
                    });

                    lnNotifs.push({
                        id: numRecId,
                        title: recTitle,
                        body: recBody,
                        schedule: { at: new Date(dueMs), allowWhileIdle: true },
                        channelId: 'monarca_alerts_channel',
                        actionTypeId: 'MONARCA_ALERT_OKEY',
                        autoCancel: true,
                        extra: {
                            monarcaAlertId: alertRecId,
                            monarcaAlertTipo: 'cal-rec',
                            calId: String(item.id),
                            dueMs: dueMs,
                            dispatchKey: dispatchRecKey
                        }
                    });
                    futurasMeta.push({ dispatchKey: dispatchRecKey, idNum: numRecId, futureAt: dueMs });
                }
            } else if (item.tipo === 'evento' && item.fecha && (item.horaInicio || item.hora)) {
                var hIni = item.horaInicio || item.hora;
                var startMs = obtenerFechaHoraMs(item.fecha, hIni);
                var durMs = (parseInt(item.duracionMinutos, 10) || 60) * 60000;
                var endMs = startMs + durMs;
                if (isNaN(startMs) || isNaN(endMs)) return;

                var pasosEvProg = _calcularPasosSeriePreAvisos(item.fecha, startMs, item.seriePreAvisos, 'EV:' + item.id, item.titulo, false);
                if (pasosEvProg.length > 0) {
                    programarPasosSerie(pasosEvProg, item.fecha, '', String(item.id), true);
                }

                var avisoMin = obtenerMinutosAvisoPrevioEvento(item);
                var alertMs = startMs - (avisoMin * 60000);
                var cubiertoEvProg = pasosEvProg.some(function(s) { return !isNaN(alertMs) && Math.abs(s.timestamp - alertMs) <= 60000; });
                if (!cubiertoEvProg && !item.avisoDescartado && avisoMin > 0 && alertMs > ahora + 2500) {
                    var alertEvId = 'alerta-cal-ev-' + item.id;
                    var numEvId = (typeof window.obtenerIdNumericoNotifMonarca === 'function')
                        ? window.obtenerIdNumericoNotifMonarca(alertEvId)
                        : (80000 + Math.abs(String(item.id).split('').reduce(function(acc, ch) { return ((acc * 31) + ch.charCodeAt(0)) % 10000; }, 0)));
                    var dispatchEvKey = alertEvId + '@' + alertMs;
                    var antTxt = formatearTextoAnticipacionMin(avisoMin);
                    var evTitle = '⏰ En ' + antTxt + ': ' + (item.titulo || 'Evento');
                    var evBody = 'Tienes "' + (item.titulo || 'Evento') + '" a las ' + hIni + (item.horaFin ? '–' + item.horaFin : '') + (item.descripcion ? ' · ' + item.descripcion : '');

                    nativeNotifs.push({
                        key: 'cal_ev_' + item.id,
                        intId: numEvId,
                        kind: 'alert',
                        timestamp: alertMs,
                        title: evTitle,
                        body: evBody,
                        alertId: alertEvId,
                        alertTipo: 'cal-ev',
                        calId: String(item.id),
                        croId: '',
                        fecha: item.fecha,
                        cycleKey: '',
                        voiceText: ''
                    });

                    lnNotifs.push({
                        id: numEvId,
                        title: evTitle,
                        body: evBody,
                        schedule: { at: new Date(alertMs), allowWhileIdle: true },
                        channelId: 'monarca_alerts_channel',
                        actionTypeId: 'MONARCA_ALERT_OKEY',
                        autoCancel: true,
                        extra: {
                            monarcaAlertId: alertEvId,
                            monarcaAlertTipo: 'cal-ev',
                            calId: String(item.id),
                            alertMs: alertMs,
                            dispatchKey: dispatchEvKey
                        }
                    });
                    futurasMeta.push({ dispatchKey: dispatchEvKey, idNum: numEvId, futureAt: alertMs });
                }

                // Aviso al terminar el evento (para registrar en Skills / Labores / check "¿Lo hiciste?")
                if (item.preguntarAlTerminar && endMs > ahora + 2500) {
                    var regDiaEv = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[item.fecha]) || {};
                    var cierreStEv = regDiaEv.bloquesCierre && regDiaEv.bloquesCierre['EVE:' + item.id];
                    if (!cierreStEv || (cierreStEv.estado !== 'confirmado' && cierreStEv.estado !== 'omitido')) {
                        var bodyEndEv = item.skillId
                            ? ('¿Lo hiciste? Toca para agregar +' + (item.horasAlFinalizar || 1) + 'h a tu Skill.')
                            : (item.laborId ? 'Toca para registrar tus horas trabajadas en Labores.' : '¿Completaste este evento? Toca para confirmar.');
                        nativeNotifs.push({
                            key: 'cal_end_eve_' + item.id,
                            kind: 'block_end',
                            timestamp: endMs,
                            title: '🏁 Finalizó: ' + (item.titulo || 'Evento'),
                            body: bodyEndEv,
                            alertId: 'EVE:' + String(item.id),
                            alertTipo: 'block_end',
                            calId: String(item.id),
                            croId: '',
                            fecha: item.fecha,
                            cycleKey: '',
                            voiceText: ''
                        });
                    }
                }

                // Ventana de silencio automático durante el evento
                if (item.silenciarTelefono && endMs > ahora) {
                    nativeSilenceWindows.push({
                        key: 'SIL_EVE_' + item.id + '_' + item.fecha,
                        titulo: item.titulo || 'Evento',
                        modo: item.modoSilencio === 'vibrate' ? 'vibrate' : 'silent',
                        startMs: startMs,
                        endMs: endMs
                    });
                }
            }
        });

        // 2. Bloques de Horario Semanal y Boom Solutions para hoy y los próximos 3 días
        var diasVentana = [
            hoyClave,
            sumarDiasAFechaStr(hoyClave, 1),
            sumarDiasAFechaStr(hoyClave, 2),
            sumarDiasAFechaStr(hoyClave, 3)
        ];

        diasVentana.forEach(function(fStr, dayIdxOffset) {
            var regDiaF = (APP_STATE.registroDiarioCalendario && APP_STATE.registroDiarioCalendario[fStr]) || {};
            var cierreMapF = regDiaF.bloquesCierre || {};

            _obtenerOcurrenciasHorarioParaFecha(fStr).forEach(function(oc) {
                if (!oc || isNaN(oc.startMs) || isNaN(oc.endMs)) return;

                var uidPrefProg = oc.esBoom ? 'BOOM:BOOM' : ('CRO:' + oc.id);
                var pasosHorProg = (!oc.boomCumplidoDia)
                    ? _calcularPasosSeriePreAvisos(fStr, oc.startMs, oc.seriePreAvisos, uidPrefProg, oc.titulo, oc.esBoom)
                    : [];
                if (pasosHorProg.length > 0) {
                    programarPasosSerie(pasosHorProg, fStr, oc.esBoom ? '' : String(oc.id), '', dayIdxOffset <= 1);
                }

                // Aviso 30m antes (nativo 4 días, LocalNotifications fallback hoy y mañana) si no lo cubre la serie
                var cubiertoHorProg = pasosHorProg.some(function(s) { return !isNaN(oc.alertMs) && Math.abs(s.timestamp - oc.alertMs) <= 60000; });
                if (!cubiertoHorProg && !oc.yaOkey && oc.avisoMin > 0 && !isNaN(oc.alertMs) && oc.alertMs > ahora + 2500) {
                    var antHorTxt = formatearTextoAnticipacionMin(oc.avisoMin);
                    var alertHorId = oc.esBoom
                        ? ('alerta-cal-boom-' + fStr)
                        : ('alerta-cal-cro-' + oc.id + '-' + fStr);
                    var numHorId = (typeof window.obtenerIdNumericoNotifMonarca === 'function')
                        ? window.obtenerIdNumericoNotifMonarca(alertHorId)
                        : (90000 + Math.abs(alertHorId.split('').reduce(function(acc, ch) { return ((acc * 31) + ch.charCodeAt(0)) % 9000; }, 0)));
                    var dispatchHorKey = alertHorId + '@' + oc.alertMs;
                    var horTitle = (oc.esBoom ? '🚀 En ' : '🗓️ En ') + antHorTxt + ': ' + oc.titulo;
                    var horBody = 'En tu horario (' + oc.horaInicio + '–' + oc.horaFin + ') · ' + (oc.etiqueta || 'Rutina');

                    nativeNotifs.push({
                        key: (oc.esBoom ? 'cal_boom_' : ('cal_cro_' + oc.id + '_')) + fStr,
                        intId: numHorId,
                        kind: 'alert',
                        timestamp: oc.alertMs,
                        title: horTitle,
                        body: horBody,
                        alertId: alertHorId,
                        alertTipo: oc.esBoom ? 'cal-boom' : 'cal-cro',
                        calId: '',
                        croId: oc.esBoom ? '' : String(oc.id),
                        fecha: fStr,
                        cycleKey: '',
                        voiceText: ''
                    });

                    if (dayIdxOffset <= 1) {
                        lnNotifs.push({
                            id: numHorId,
                            title: horTitle,
                            body: horBody,
                            schedule: { at: new Date(oc.alertMs), allowWhileIdle: true },
                            channelId: 'monarca_alerts_channel',
                            actionTypeId: 'MONARCA_ALERT_OKEY',
                            autoCancel: true,
                            extra: {
                                monarcaAlertId: alertHorId,
                                monarcaAlertTipo: oc.esBoom ? 'cal-boom' : 'cal-cro',
                                calCroId: oc.esBoom ? null : String(oc.id),
                                fechaClave: fStr,
                                alertMs: oc.alertMs,
                                dispatchKey: dispatchHorKey
                            }
                        });
                        futurasMeta.push({ dispatchKey: dispatchHorKey, idNum: numHorId, futureAt: oc.alertMs });
                    }
                }

                // Alarma exacta de finalización de bloque (¿Lo hiciste? / Panel horas trabajadas)
                if (oc.preguntarAlTerminar && !oc.boomCumplidoDia && oc.endMs > ahora + 2500) {
                    var cKeyHor = oc.esBoom ? 'BOOM:BOOM' : ('CRO:' + String(oc.id));
                    var stCierre = cierreMapF[cKeyHor];
                    if (!stCierre || (stCierre.estado !== 'confirmado' && stCierre.estado !== 'omitido')) {
                        var bodyEndCro = oc.skillId
                            ? ('¿Lo hiciste? Toca para agregar +' + (oc.horasAlFinalizar || 1) + 'h a tu Skill.')
                            : (oc.laborId ? 'Toca para abrir tu panel de horas trabajadas.' : '¿Completaste esta actividad? Toca para confirmar.');
                        nativeNotifs.push({
                            key: (oc.esBoom ? 'cal_end_boom_' : ('cal_end_cro_' + oc.id + '_')) + fStr,
                            kind: 'block_end',
                            timestamp: oc.endMs,
                            title: '🏁 Finalizó: ' + oc.titulo,
                            body: bodyEndCro,
                            alertId: cKeyHor,
                            alertTipo: 'block_end',
                            calId: '',
                            croId: oc.esBoom ? '' : String(oc.id),
                            fecha: fStr,
                            cycleKey: '',
                            voiceText: ''
                        });
                    }
                }

                // Ventana de silencio automático
                if (oc.silenciarTelefono && oc.endMs > ahora) {
                    nativeSilenceWindows.push({
                        key: (oc.esBoom ? 'SIL_BOOM_' : ('SIL_CRO_' + oc.id + '_')) + fStr,
                        titulo: oc.titulo,
                        modo: oc.modoSilencio === 'vibrate' ? 'vibrate' : 'silent',
                        startMs: oc.startMs,
                        endMs: oc.endMs
                    });
                }
            });
        });

        if (usaNativeStore) {
            nativeNotifs.sort(function(a, b) { return a.timestamp - b.timestamp; });
            nativeSilenceWindows.sort(function(a, b) { return a.startMs - b.startMs; });

            monarcaAlarm.sincronizarCalendarioNativo({
                notifs: nativeNotifs.slice(0, 120),
                silenceWindows: nativeSilenceWindows.slice(0, 40)
            }).then(function(res) {
                if (res && typeof res.activeSilence === 'boolean') {
                    CALENDARIO_ESTADO.silencioEstadoNativo = Object.assign({}, CALENDARIO_ESTADO.silencioEstadoNativo, {
                        active: res.activeSilence,
                        titulo: res.activeTitulo || '',
                        modoAplicado: res.modoAplicado || '',
                        dndPolicyGranted: res.dndPolicyGranted !== false
                    });
                }
            }).catch(function() {});

            // Cancelar futuras programaciones equivalentes en LocalNotifications para no duplicar en Android
            if (typeof window.limpiarNotificacionesTelefonoPorFiltro === 'function') {
                window.limpiarNotificacionesTelefonoPorFiltro(function(dk, recM) {
                    return Boolean(recM && recM.futureAt && (dk.indexOf('alerta-cal-') === 0 || dk.indexOf('alerta-sueno-') === 0));
                });
            } else if (ln && typeof ln.cancel === 'function') {
                try {
                    var regTel = JSON.parse(localStorage.getItem('monarca_notifs_telefono_despachadas_v1') || '{}');
                    var keysMap = regTel.keys || {};
                    var cancelIds = [];
                    Object.keys(keysMap).forEach(function(dk) {
                        var recM = keysMap[dk];
                        if (recM && recM.futureAt && (dk.indexOf('alerta-cal-') === 0 || dk.indexOf('alerta-sueno-') === 0)) {
                            cancelIds.push({ id: Number(recM.idNum) });
                            delete keysMap[dk];
                        }
                    });
                    localStorage.setItem('monarca_notifs_telefono_despachadas_v1', JSON.stringify(regTel));
                    if (cancelIds.length > 0) {
                        ln.cancel({ notifications: cancelIds }).catch(function() {});
                    }
                } catch (eClean) {}
            }
            return;
        }

        if (lnNotifs.length > 0 && ln && typeof ln.schedule === 'function') {
            var prepProm = (typeof window.asegurarCanalYAccionesNotifMonarca === 'function')
                ? window.asegurarCanalYAccionesNotifMonarca()
                : Promise.resolve(true);
            prepProm.then(function() {
                return ln.schedule({ notifications: lnNotifs });
            }).then(function() {
                if (typeof window.registrarNotifProgramadaTelefono === 'function') {
                    futurasMeta.forEach(function(m) {
                        window.registrarNotifProgramadaTelefono(m.dispatchKey, m.idNum, m.futureAt);
                    });
                }
            }).catch(function() {});
        }
    } catch(e) {}
}

var _MONARCA_CAL_ACCIONES_PROMISE = null;
function procesarAccionesCalendarioNativas() {
    if (_MONARCA_CAL_ACCIONES_PROMISE) return _MONARCA_CAL_ACCIONES_PROMISE;
    var plugins = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
    var monarcaAlarm = plugins ? plugins.MonarcaAlarm : null;
    if (!monarcaAlarm || typeof monarcaAlarm.consumirAccionesCalendario !== 'function') {
        return Promise.resolve([]);
    }

    _MONARCA_CAL_ACCIONES_PROMISE = monarcaAlarm.consumirAccionesCalendario().then(function(res) {
        var acciones = (res && Array.isArray(res.acciones)) ? res.acciones : [];
        var huboSerieFired = false;
        acciones.forEach(function(act) {
            if (!act || !act.tipo) return;
            var key = String(act.key || '');
            var fecha = String(act.fecha || '');
            var cycleKey = String(act.cycleKey || '');

            if (act.tipo === 'serie_fired' && cycleKey && window.APP_STATE) {
                var fSer = fecha || _obtenerClaveHoyCalendario();
                if (!APP_STATE.registroDiarioCalendario) APP_STATE.registroDiarioCalendario = {};
                if (!APP_STATE.registroDiarioCalendario[fSer]) APP_STATE.registroDiarioCalendario[fSer] = {};
                if (!APP_STATE.registroDiarioCalendario[fSer].serieDisparados) APP_STATE.registroDiarioCalendario[fSer].serieDisparados = {};
                APP_STATE.registroDiarioCalendario[fSer].serieDisparados[cycleKey] = Number(act.timestamp) || Date.now();
                huboSerieFired = true;
            } else if (act.tipo === 'alert_okey' && key) {
                if (typeof window.confirmarAlertaOkeySistema === 'function') {
                    window.confirmarAlertaOkeySistema({
                        monarcaAlertId: key,
                        fechaClave: fecha,
                        cycleKey: cycleKey
                    });
                }
            } else if (act.tipo === 'sleep') {
                if (typeof cambiarVista === 'function') cambiarVista('vista-estado-personal');
                setTimeout(function() {
                    if (typeof window.cambiarSeccionEstadoPersonal === 'function') {
                        window.cambiarSeccionEstadoPersonal('descanso');
                    }
                }, 90);
            } else if (act.tipo === 'block_end') {
                if (key) {
                    evaluarCierresPendientesCalendario(key, fecha || _obtenerClaveHoyCalendario());
                } else {
                    evaluarCierresPendientesCalendario();
                }
            } else if (act.tipo === 'open_alert') {
                if (typeof abrirCentroNotificaciones === 'function') {
                    abrirCentroNotificaciones();
                }
            }
        });
        if (huboSerieFired && typeof MonarcaDB !== 'undefined' && MonarcaDB.save) {
            MonarcaDB.save(APP_STATE);
        }
        return acciones;
    }).catch(function() {
        return [];
    }).finally(function() {
        _MONARCA_CAL_ACCIONES_PROMISE = null;
    });

    return _MONARCA_CAL_ACCIONES_PROMISE;
}

if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', function() {
        var plugins = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
        var monarcaAlarm = plugins ? plugins.MonarcaAlarm : null;
        if (monarcaAlarm && typeof monarcaAlarm.addListener === 'function') {
            try {
                monarcaAlarm.addListener('calendarAction', function() {
                    procesarAccionesCalendarioNativas();
                });
            } catch (eL) {}
        }
        setTimeout(function() {
            procesarAccionesCalendarioNativas();
            refrescarEstadoSilencioNativoCal(true);
        }, 500);
    });

    var _alVolverCalendario = function() {
        procesarAccionesCalendarioNativas();
        refrescarEstadoSilencioNativoCal(false);
        verificarDisparadoresCalendario();
    };
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) _alVolverCalendario();
    });
    window.addEventListener('focus', _alVolverCalendario);
}

window.crearGuardarRecordatorioCalendario = crearGuardarRecordatorioCalendario;
window.refrescarSelectoresPersonasCalendario = refrescarSelectoresPersonasCalendario;
window.confirmarOkeyRecordatorioCalendario = confirmarOkeyRecordatorioCalendario;
window.descartarAvisoEventoCalendario = descartarAvisoEventoCalendario;
window.confirmarOkeyAvisoCronograma = confirmarOkeyAvisoCronograma;
window.confirmarOkeyAvisoBoom = confirmarOkeyAvisoBoom;
window.confirmarOkeySeriePreAvisoCal = confirmarOkeySeriePreAvisoCal;
window.obtenerAlertasCalendarioActivas = obtenerAlertasCalendarioActivas;
window.obtenerProximosRecordatoriosHoy = obtenerProximosRecordatoriosHoy;
window.verificarDisparadoresCalendario = verificarDisparadoresCalendario;
window.programarAlarmasCalendarioNativas = programarAlarmasCalendarioNativas;
window.sanitizarAutomatizacionesCalendario = sanitizarAutomatizacionesCalendario;
window.poblarSelectoresAutomatizacionCalendario = poblarSelectoresAutomatizacionCalendario;
window.actualizarUIPanelAutomatizacionCal = actualizarUIPanelAutomatizacionCal;
window.onCambioTipoVinculoCal = onCambioTipoVinculoCal;
window.onCambioLaborSeleccionadaCal = onCambioLaborSeleccionadaCal;
window.onCambioSeriePreAvisosModalCal = onCambioSeriePreAvisosModalCal;
window.actualizarPreviewSerieModalCal = actualizarPreviewSerieModalCal;
window.probarVozSerieModalCal = probarVozSerieModalCal;
window.construirTextoVozHoraMonarca = construirTextoVozHoraMonarca;
window.anunciarVozHoraMonarca = anunciarVozHoraMonarca;
window.normalizarSeriePreAvisosCal = normalizarSeriePreAvisosCal;
window.onInputTituloBloqueCal = onInputTituloBloqueCal;
window.recalcularHorasSugeridasModalCal = recalcularHorasSugeridasModalCal;
window.abrirAjusteDndMonarca = abrirAjusteDndMonarca;
window.restaurarSonidoSistemaMonarca = restaurarSonidoSistemaMonarca;
window.evaluarCierresPendientesCalendario = evaluarCierresPendientesCalendario;
window.abrirModalCierreManualCal = abrirModalCierreManualCal;
window.actualizarPreviewCierreBloqueCal = actualizarPreviewCierreBloqueCal;
window.confirmarCierreBloqueCalendario = confirmarCierreBloqueCalendario;
window.posponerCierreBloqueCalendario = posponerCierreBloqueCalendario;
window.omitirCierreBloqueCalendario = omitirCierreBloqueCalendario;
window.procesarAccionesCalendarioNativas = procesarAccionesCalendarioNativas;
window.toggleVacacionesBoomCalendario = toggleVacacionesBoomCalendario;
window.detenerVozYAlertasCalendario = detenerVozYAlertasCalendario;
window._esFechaEnVacacionesBoomCal = _esFechaEnVacacionesBoomCal;
window._estanAvisosBoomPausadosCal = _estanAvisosBoomPausadosCal;

/**
 * Devuelve los candidatos matutinos (03:00 a 13:00) de una fecha dada desde Recordatorios, Eventos y Horario Semanal/Boom.
 */
function obtenerCandidatosMatutinosCalendario(fechaStr) {
    var lista = [];
    if (!window.APP_STATE || !fechaStr) return lista;
    try {
        var normH = function(str) {
            if (!str) return null;
            var p = String(str).trim().split(':');
            if (p.length < 2) return null;
            var hh = parseInt(p[0], 10);
            var mm = parseInt(p[1], 10);
            if (isNaN(hh) || isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
            var mins = hh * 60 + mm;
            if (mins < 180 || mins > 780) return null;
            return {
                hora: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'),
                min: mins
            };
        };

        obtenerRecordatoriosParaFecha(fechaStr).forEach(function(r) {
            if (!r || r.completado || !r.hora) return;
            var hObj = normH(r.hora);
            if (!hObj) return;
            lista.push({
                origen: 'recordatorio',
                icono: '🔔',
                titulo: r.titulo || 'Recordatorio matutino',
                hora: hObj.hora,
                min: hObj.min
            });
        });

        obtenerEventosParaFecha(fechaStr).forEach(function(ev) {
            if (!ev || ev.completado) return;
            var hIni = ev.horaInicio || ev.hora;
            var hObj = normH(hIni);
            if (!hObj) return;
            lista.push({
                origen: 'evento',
                icono: '📆',
                titulo: ev.titulo || 'Evento matutino',
                hora: hObj.hora,
                min: hObj.min
            });
        });

        _obtenerOcurrenciasHorarioParaFecha(fechaStr).forEach(function(oc) {
            if (!oc || !oc.horaInicio) return;
            var hObj = normH(oc.horaInicio);
            if (!hObj) return;
            lista.push({
                origen: oc.esBoom ? 'boom' : 'horario',
                icono: oc.esBoom ? '🚀' : '🗓️',
                titulo: oc.titulo || 'Actividad matutina',
                hora: hObj.hora,
                min: hObj.min
            });
        });
    } catch (e) {}
    return lista;
}

window.obtenerCandidatosMatutinosCalendario = obtenerCandidatosMatutinosCalendario;
window.analizarDisponibilidadDiaCalendario = analizarDisponibilidadDiaCalendario;
window.buscarMejoresEspaciosCalendario = buscarMejoresEspaciosCalendario;
window.detectarChoquesEvento = detectarChoquesEvento;
window.aplicarHuecoSugeridoEnModalEvento = aplicarHuecoSugeridoEnModalEvento;
window.autoAcomodarEventoEnModal = autoAcomodarEventoEnModal;
window.confirmarForzarEventoModal = confirmarForzarEventoModal;
window.guardarNuevoEvento = guardarNuevoEvento;
window.abrirModalNuevoEvento = abrirModalNuevoEvento;
