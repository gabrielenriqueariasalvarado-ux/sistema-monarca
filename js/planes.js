// ==========================================================================
// PLANES ESTRATÉGICOS · HUB POR CATEGORÍAS, BORRADORES Y ARQUITECTO IA (v12.04)
// ==========================================================================
// - Hub inicial organizado por subcategorías (Mis Planes) y pestaña de Borradores.
// - Autoguardado de borradores con recolección automática de puntos clave.
// - Arquitecto IA (Google Gemini Interactions API) con entrevista, extracción de
//   puntos, generador JSON robusto con reparador y recalculador exacto de fechas.
// - Diagrama de flujo animado por fases, Vista Día a Día, Drawers y Reglas de Oro.

(function() {
    'use strict';

    var PLANES_MESES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    var PLANES_DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

    function limpiarPrefijoFaseTitulo(titulo) {
        return String(titulo || '').replace(/^(?:fase\s*\d+\s*[:\-–.]\s*)+/i, '').trim();
    }

    function obtenerDiaSemanaISO(isoStr) {
        var d = parseISOFechaLocal(isoStr);
        if (!d) return '';
        var idx = d.getDay();
        var nom = PLANES_DIAS_SEMANA[idx] || '';
        return (idx === 0 || idx === 6) ? (nom + ' · FIN DE SEMANA') : (nom + ' · DÍA HÁBIL');
    }

    function recolectarEnfoqueHoyPlanes() {
        var hoy = hoyISOPlanes();
        var planes = APP_STATE.planes || [];
        var itemsHoy = [];
        var itemsAtrasados = [];

        planes.forEach(function(p) {
            if (!p || !Array.isArray(p.phases)) return;
            var cDays = p.completedDays || {};
            p.phases.forEach(function(ph) {
                (ph.days || []).forEach(function(dy) {
                    if (!dy || !dy.dateISO) return;
                    var hecho = !!cDays[dy.id];
                    if (dy.dateISO === hoy) {
                        itemsHoy.push({
                            planId: p.id,
                            planTitle: p.title || 'Plan',
                            phaseTitle: limpiarPrefijoFaseTitulo(ph.title) || ('Fase ' + ph.phaseNumber),
                            dayId: dy.id,
                            dayNum: dy.dayNum,
                            date: dy.date,
                            task: dy.task,
                            hecho: hecho,
                            atrasado: false
                        });
                    } else if (dy.dateISO < hoy && !hecho) {
                        itemsAtrasados.push({
                            planId: p.id,
                            planTitle: p.title || 'Plan',
                            phaseTitle: limpiarPrefijoFaseTitulo(ph.title) || ('Fase ' + ph.phaseNumber),
                            dayId: dy.id,
                            dayNum: dy.dayNum,
                            date: dy.date,
                            task: dy.task,
                            hecho: false,
                            atrasado: true
                        });
                    }
                });
            });
        });

        return { hoy: itemsHoy, atrasados: itemsAtrasados };
    }

    function toggleDiaDesdeEnfoqueHoy(planId, dayId) {
        var p = (APP_STATE.planes || []).find(function(x) { return x && x.id === planId; });
        if (!p) return;
        if (!p.completedDays) p.completedDays = {};
        if (p.completedDays[dayId]) delete p.completedDays[dayId];
        else p.completedDays[dayId] = true;
        p.updatedAt = Date.now();
        guardarPlanes();
        renderizarVistaPlanes();
        if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    }

    function obtenerAlertasFocoActivas() {
        try {
            var enf = recolectarEnfoqueHoyPlanes();
            var alertas = [];
            (enf.hoy || []).forEach(function(it) {
                if (!it || it.hecho) return;
                alertas.push({
                    id: 'alerta-foco-' + it.planId + '-' + it.dayId,
                    categoria: 'Foco · Hoy',
                    severidad: 'media',
                    icono: '◉',
                    titulo: it.task || 'Tarea de hoy',
                    detalle: (it.planTitle || 'Plan') + ' · Día ' + (it.dayNum || ''),
                    accionTexto: 'Ir a Foco',
                    alHacerClick: function() {
                        if (typeof cambiarVista === 'function') cambiarVista('vista-planes');
                        if (typeof abrirPlanDesdeHub === 'function') abrirPlanDesdeHub(it.planId);
                    }
                });
            });
            (enf.atrasados || []).slice(0, 8).forEach(function(it) {
                if (!it || it.hecho) return;
                alertas.push({
                    id: 'alerta-foco-' + it.planId + '-' + it.dayId,
                    categoria: 'Foco · Atrasado',
                    severidad: 'alta',
                    icono: '!',
                    titulo: it.task || 'Tarea atrasada',
                    detalle: (it.planTitle || 'Plan') + ' · Atrasado (' + (it.date || '') + ')',
                    accionTexto: 'Ir a Foco',
                    alHacerClick: function() {
                        if (typeof cambiarVista === 'function') cambiarVista('vista-planes');
                        if (typeof abrirPlanDesdeHub === 'function') abrirPlanDesdeHub(it.planId);
                    }
                });
            });
            return alertas;
        } catch (e) {
            return [];
        }
    }
    if (typeof window !== 'undefined') {
        window.obtenerAlertasFocoActivas = obtenerAlertasFocoActivas;
    }

    function abrirConsejeroPlanDirecto(planId) {
        PLANES_UI.activePlanId = planId;
        PLANES_UI.screen = 'detail';
        renderizarVistaPlanes();
        abrirAsistenteIAPlanes('edit');
    }

    function renderizarTarjetaEnfoqueHoyHTML() {
        var enf = recolectarEnfoqueHoyPlanes();
        var lista = enf.hoy.concat(enf.atrasados.slice(0, 4));
        if (lista.length === 0) return '';

        var pendientesHoy = enf.hoy.filter(function(x) { return !x.hecho; }).length;
        var totalPend = pendientesHoy + enf.atrasados.length;
        var hoyObj = parseISOFechaLocal(hoyISOPlanes());
        var hoyLabel = hoyObj ? (PLANES_DIAS_SEMANA[hoyObj.getDay()] + ' ' + formatearFechaCorta(hoyObj, false)) : 'Hoy';

        return `
            <section class="pl-today-focus-card">
                <div class="pl-today-focus-head">
                    <div>
                        <div class="pl-today-focus-title">Tu Enfoque de Hoy · ${escPl(hoyLabel)}</div>
                        <div class="pl-today-focus-sub">
                            ${totalPend > 0
                                ? ('Tienes <strong>' + totalPend + '</strong> ' + (totalPend === 1 ? 'tarea pendiente' : 'tareas pendientes') + ' en tus planes activos')
                                : 'Todo lo programado para hoy está completado ✓'}
                        </div>
                    </div>
                </div>
                <div class="pl-today-focus-list">
                    ${lista.map(function(it) {
                        return `
                            <div class="pl-today-item ${it.hecho ? 'is-done' : ''} ${it.atrasado ? 'is-overdue' : ''}">
                                <label class="pl-today-check-wrap">
                                    <input type="checkbox" ${it.hecho ? 'checked' : ''} onchange="toggleDiaDesdeEnfoqueHoy('${escPl(it.planId)}','${escPl(it.dayId)}')" />
                                    <div class="pl-today-item-body">
                                        <div class="pl-today-item-meta">
                                            <span class="pl-today-pill ${it.atrasado ? 'is-overdue' : 'is-today'}">${it.atrasado ? ('Atrasado · ' + escPl(it.date)) : ('HOY · Día ' + it.dayNum)}</span>
                                            <span class="pl-today-plan-name" onclick="event.preventDefault(); abrirPlanDesdeHub('${escPl(it.planId)}')">${escPl(it.planTitle)}</span>
                                        </div>
                                        <div class="pl-today-item-task">${escPl(it.task)}</div>
                                    </div>
                                </label>
                                <button type="button" class="pl-today-adv-btn" onclick="abrirConsejeroPlanDirecto('${escPl(it.planId)}')" title="Hablar con el Asistente IA de este plan">✦</button>
                            </div>
                        `;
                    }).join('')}
                </div>
            </section>
        `;
    }

    function notificarRecordatorioDiarioPlanes() {
        try {
            var hoy = hoyISOPlanes();
            if (localStorage.getItem('monarca_planes_reminded_day') === hoy) return;
            var enf = recolectarEnfoqueHoyPlanes();
            var pend = enf.hoy.filter(function(x) { return !x.hecho; }).length + enf.atrasados.length;
            if (pend > 0) {
                localStorage.setItem('monarca_planes_reminded_day', hoy);
                if (typeof mostrarToastMonarca === 'function') {
                    mostrarToastMonarca('🎯 Planes: tienes ' + pend + (pend === 1 ? ' tarea pendiente' : ' tareas pendientes') + ' para hoy', '🗺️');
                }
            }
        } catch (e) {}
    }

    var PLANES_CATEGORIAS = [
        { id: 'contenido', nombre: 'Contenido & Redes', icono: '🎬' },
        { id: 'negocios', nombre: 'Negocios & Ingresos', icono: '📈' },
        { id: 'proyectos', nombre: 'Proyectos & Apps', icono: '💻' },
        { id: 'finanzas', nombre: 'Finanzas & Metas', icono: '💰' },
        { id: 'personal', nombre: 'Desarrollo Personal', icono: '🧠' },
        { id: 'general', nombre: 'General', icono: '🗺️' }
    ];

    var PLANES_UI = {
        screen: 'hub',          // 'hub' | 'detail'
        hubTab: 'planes',       // 'planes' | 'borradores'
        hubCategory: 'todas',   // 'todas' | categoriaId
        activePlanId: null,
        currentView: 'flow',    // 'flow' | 'days'
        activeDrawerPhaseId: null,
        dayFilter: 'all',       // 'all' | 'pending' | 'completed'
        phaseFilter: 'all',
        // Estado del Arquitecto IA / Borrador activo
        aiModalOpen: false,
        aiMode: 'create',       // 'create' | 'edit'
        aiDraftId: null,        // ID en APP_STATE.planesBorradores
        aiMessages: [],         // [{ role: 'user'|'assistant', text: '...' }]
        aiPuntos: [],           // ['Punto clave 1', ...]
        aiLoading: false,
        aiGeneratedPlan: null,
        aiPuntosExpanded: true,
        aiMetaExpanded: true,
        aiAutoUpdate: true
    };

    // ==========================================================================
    // 1. UTILIDADES
    // ==========================================================================

    function escPl(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function hoyISOPlanes() {
        var d = new Date();
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }

    function parseISOFechaLocal(isoStr) {
        if (!isoStr || typeof isoStr !== 'string') return null;
        var m = isoStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return null;
        var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
        return isNaN(d.getTime()) ? null : d;
    }

    function sumarDiasFecha(dateObj, dias) {
        var d = new Date(dateObj.getTime());
        d.setDate(d.getDate() + Number(dias || 0));
        return d;
    }

    function formatearFechaISO(d) {
        if (!d || isNaN(d.getTime())) return '';
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function formatearFechaCorta(d, incluirAnio) {
        if (!d || isNaN(d.getTime())) return '';
        return d.getDate() + ' ' + PLANES_MESES_CORTO[d.getMonth()] + (incluirAnio ? ' ' + d.getFullYear() : '');
    }

    function formatearRangoFechas(dIni, dFin) {
        if (!dIni) return '';
        if (!dFin || formatearFechaISO(dIni) === formatearFechaISO(dFin)) {
            return formatearFechaCorta(dIni, true);
        }
        if (dIni.getFullYear() === dFin.getFullYear() && dIni.getMonth() === dFin.getMonth()) {
            return dIni.getDate() + ' – ' + dFin.getDate() + ' ' + PLANES_MESES_CORTO[dIni.getMonth()];
        }
        if (dIni.getFullYear() === dFin.getFullYear()) {
            return formatearFechaCorta(dIni, false) + ' – ' + formatearFechaCorta(dFin, false);
        }
        return formatearFechaCorta(dIni, true) + ' – ' + formatearFechaCorta(dFin, true);
    }

    function genIdPlan(prefix) {
        return (prefix || 'pl') + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    }

    function obtenerInfoCategoriaPlan(catId) {
        var key = String(catId || 'general').toLowerCase();
        for (var i = 0; i < PLANES_CATEGORIAS.length; i++) {
            if (PLANES_CATEGORIAS[i].id === key) return PLANES_CATEGORIAS[i];
        }
        return PLANES_CATEGORIAS[PLANES_CATEGORIAS.length - 1];
    }

    // ==========================================================================
    // 2. PLAN SEMILLA PRECARGADO (YOUTUBE 50 DÍAS)
    // ==========================================================================

    function crearPlanYoutubeSemilla() {
        return {
            id: 'plan-yt-monetizacion-50d',
            category: 'contenido',
            title: 'Ruta a la Monetización YouTube',
            highlight: '50 Días',
            badge: 'Plan Estratégico · 12 Dic 2026 – 31 Ene 2027',
            subtitle: 'Del 12 de diciembre de 2026 al 31 de enero de 2027 · Meta: 1,000 suscriptores y 4,000 horas (antes de que se duplique a 8,000h el 1 de febrero).',
            startDate: '2026-12-12',
            endDate: '2027-01-31',
            rulesTitle: 'Reglas de Oro y Cobro (VE)',
            rules: [
                {
                    icon: '🎬',
                    title: 'Estructura de Videos Largos (8 – 12 min)',
                    accent: 'blue',
                    items: [
                        '0:00 – 0:45 (Gancho): Plantea el misterio o pregunta central de golpe, sin saludos ni intros largas.',
                        '0:45 – 8:00+ (Desarrollo): Divide en microcapítulos con cambios visuales frecuentes para mantener retención >40%.',
                        'Cierre: Resuelve el misterio y deja una pregunta directa para disparar comentarios.'
                    ]
                },
                {
                    icon: '⚡',
                    title: 'Flujo Modular (1 a 3)',
                    accent: 'cyan',
                    items: [
                        'De 1 guion madre largo (8–12 min, que suma para las 4,000 horas) extraes 2 Shorts/TikToks (que traen suscriptores y alcance rápido).',
                        'Recuerda que las horas de videos largos y las vistas de Shorts no se suman entre sí.'
                    ]
                },
                {
                    icon: '🛡️',
                    title: 'Blindaje contra Rechazo por IA',
                    accent: 'emerald',
                    items: [
                        'Protagonista 3D original con dinamismo (evita imágenes estáticas).',
                        'Guion con narrativa propia (no repetitivo ni en serie).',
                        'Música 100% libre de derechos (Biblioteca de Audio de YouTube).',
                        'Marca la etiqueta de contenido alterado cuando recrees escenas realistas.'
                    ]
                },
                {
                    icon: '💵',
                    title: 'Cobro desde Venezuela y Formulario Fiscal',
                    accent: 'amber',
                    items: [
                        'Formulario Fiscal EE. UU. (W-8BEN): Obligatorio al aprobar. Evita la retención del 24% sobre todas tus ganancias mundiales.',
                        'Verificación PIN AdSense: Al llegar a $10 USD, tras agotar reintentos postales, Google habilita verificación manual con tu cédula.',
                        'Retiro en USDT / PayPal ($100+): Usa plataformas para creadores como MC Pay o MilX para cobrar en USDT sin pasar por bolívares.',
                        'Vía Bancaria Directa ($100+): Transferencia SWIFT de AdSense al Banco Mercantil (liquidado en bolívares a tasa BCV).'
                    ]
                }
            ],
            phases: [
                {
                    id: 'fase-1', phaseNumber: 1, dateRange: '12 – 14 Dic', daysLabel: 'Días 1 – 3',
                    title: 'Setup Técnico',
                    shortSummary: 'Separar cuentas, activar Gemini Pro en Antigravity y preparar 2 canales.',
                    measurableGoal: 'Infraestructura lista sin tocar tu cuenta personal de programación.',
                    accent: 'blue',
                    actions: [
                        { id: 'f1-a1', text: 'Crear cuenta de Google exclusiva para tu operación de contenido.' },
                        { id: 'f1-a2', text: 'Activar nueva suscripción de Gemini Pro en esa cuenta dedicada.' },
                        { id: 'f1-a3', text: 'Configurar perfil separado en Antigravity en tu PC para no mezclar tokens.' },
                        { id: 'f1-a4', text: 'Crear 2 canales: Canal 1 en inglés (EE. UU./UK/Canadá, RPM 3x-5x mayor) y Canal 2 en español neutro (o segundo nicho en inglés).' },
                        { id: 'f1-a5', text: 'Activar verificación en 2 pasos (2FA) y funciones avanzadas en YouTube Studio.' }
                    ],
                    tips: 'Mantener separada tu cuenta de programación evita quedarte sin tokens a mitad de un proyecto y protege tu historial de trabajo.',
                    days: [
                        { id: 'd1', dayNum: 1, dateISO: '2026-12-12', date: '12 Dic 2026', task: 'Crear cuenta Google dedicada y activar Gemini Pro.' },
                        { id: 'd2', dayNum: 2, dateISO: '2026-12-13', date: '13 Dic 2026', task: 'Configurar perfil en Antigravity y crear los 2 canales con verificación en 2 pasos (2FA).' },
                        { id: 'd3', dayNum: 3, dateISO: '2026-12-14', date: '14 Dic 2026', task: 'Activar funciones avanzadas, descripciones base y validar flujo de renderizado sin mezclar tokens.' }
                    ]
                },
                {
                    id: 'fase-2', phaseNumber: 2, dateRange: '15 – 16 Dic', daysLabel: 'Días 4 – 5',
                    title: 'Identidad y Plantilla',
                    shortSummary: 'Definir protagonista 3D original, voz y sistema modular de producción.',
                    measurableGoal: '1 video piloto largo (8–12 min) y 2 Shorts renderizados.',
                    accent: 'blue',
                    actions: [
                        { id: 'f2-a1', text: 'Diseñar el arquetipo del personaje 3D original (evitando el stickman genérico).' },
                        { id: 'f2-a2', text: 'Definir tono de voz con IA consistente y expresivo.' },
                        { id: 'f2-a3', text: 'Crear plantilla modular de escenas y miniaturas limpias de alto CTR.' },
                        { id: 'f2-a4', text: 'Validar el flujo modular 1 a 3: de 1 guion madre largo salen 2 Shorts/TikToks.' }
                    ],
                    tips: 'Un buen sistema modular hoy te ahorrará horas cada día en enero. Mide exactamente cuánto tarda tu PC en renderizar 10 minutos.',
                    days: [
                        { id: 'd4', dayNum: 4, dateISO: '2026-12-15', date: '15 Dic 2026', task: 'Definir personaje 3D original, estilo visual, voz y plantilla de miniaturas.' },
                        { id: 'd5', dayNum: 5, dateISO: '2026-12-16', date: '16 Dic 2026', task: 'Producir y renderizar 1 video piloto (8–12 min) + 2 Shorts derivados para medir tiempos reales.' }
                    ]
                },
                {
                    id: 'fase-3', phaseNumber: 3, dateRange: '17 – 23 Dic', daysLabel: 'Días 6 – 12',
                    title: 'Lanzamiento Inicial',
                    shortSummary: 'Publicar 1 video largo + 2 Shorts diarios por canal probando 3 subnichos.',
                    measurableGoal: '7 videos largos y 14 Shorts publicados por canal.',
                    accent: 'blue',
                    actions: [
                        { id: 'f3-a1', text: 'Publicar diariamente 1 video de 8–12 min + 2 Shorts por canal (replicando Shorts en TikTok).' },
                        { id: 'f3-a2', text: 'Testear 3 subnichos: misterios históricos, enigmas científicos y casos inexplicables.' },
                        { id: 'f3-a3', text: 'Aplicar estructura de 3 actos: gancho 0:00–0:45 sin intros, microcapítulos dinámicos y cierre con pregunta.' }
                    ],
                    tips: 'No te obsesiones con las vistas de los primeros 5 días; estás alimentando al algoritmo para que entienda a quién mostrarle tus videos.',
                    days: [
                        { id: 'd6', dayNum: 6, dateISO: '2026-12-17', date: '17 Dic 2026', task: 'Publicar 1 largo + 2 Shorts + réplica TikTok (Subnicho 1: Misterios históricos).' },
                        { id: 'd7', dayNum: 7, dateISO: '2026-12-18', date: '18 Dic 2026', task: 'Publicar 1 largo + 2 Shorts + réplica TikTok (Subnicho 2: Enigmas científicos).' },
                        { id: 'd8', dayNum: 8, dateISO: '2026-12-19', date: '19 Dic 2026', task: 'Publicar 1 largo + 2 Shorts + réplica TikTok (Subnicho 3: Casos inexplicables).' },
                        { id: 'd9', dayNum: 9, dateISO: '2026-12-20', date: '20 Dic 2026', task: 'Publicar 1 largo + 2 Shorts + réplica TikTok (Rotación: Misterios históricos).' },
                        { id: 'd10', dayNum: 10, dateISO: '2026-12-21', date: '21 Dic 2026', task: 'Publicar 1 largo + 2 Shorts + réplica TikTok (Rotación: Enigmas científicos).' },
                        { id: 'd11', dayNum: 11, dateISO: '2026-12-22', date: '22 Dic 2026', task: 'Publicar 1 largo + 2 Shorts + réplica TikTok (Rotación: Casos inexplicables).' },
                        { id: 'd12', dayNum: 12, dateISO: '2026-12-23', date: '23 Dic 2026', task: 'Publicar 1 largo + 2 Shorts + cierre de primera semana (7 largos / 14 Shorts).' }
                    ]
                },
                {
                    id: 'fase-4', phaseNumber: 4, dateRange: '24 – 31 Dic', daysLabel: 'Días 13 – 20',
                    title: 'Aceleración y Datos',
                    shortSummary: 'Mantener ritmo diario y detectar miniaturas >5% CTR y temas con alta retención.',
                    measurableGoal: 'Primeros 15 videos largos en vivo y subnicho ganador identificado.',
                    accent: 'blue',
                    actions: [
                        { id: 'f4-a1', text: 'Mantener la publicación diaria constante sin interrupciones en fechas festivas.' },
                        { id: 'f4-a2', text: 'Auditar en YouTube Studio qué miniaturas superan el 5% de CTR.' },
                        { id: 'f4-a3', text: 'Revisar la retención después del minuto 1 (objetivo >40% promedio).' },
                        { id: 'f4-a4', text: 'Descartar los temas con baja retención y duplicar los formatos ganadores.' }
                    ],
                    tips: 'A finales de diciembre el consumo de YouTube sube muchísimo. Mantener la constancia mientras otros creadores descansan te da ventaja.',
                    days: [
                        { id: 'd13', dayNum: 13, dateISO: '2026-12-24', date: '24 Dic 2026', task: 'Publicar 1 video largo + 2 Shorts (programado para Nochebuena).' },
                        { id: 'd14', dayNum: 14, dateISO: '2026-12-25', date: '25 Dic 2026', task: 'Publicar 1 video largo + 2 Shorts (aprovechar tráfico festivo).' },
                        { id: 'd15', dayNum: 15, dateISO: '2026-12-26', date: '26 Dic 2026', task: 'Publicar 1 video largo + 2 Shorts ajustando ganchos iniciales.' },
                        { id: 'd16', dayNum: 16, dateISO: '2026-12-27', date: '27 Dic 2026', task: 'Publicar + Revisión de métricas: detectar miniaturas >5% CTR y retención >40%.' },
                        { id: 'd17', dayNum: 17, dateISO: '2026-12-28', date: '28 Dic 2026', task: 'Publicar 1 video largo + 2 Shorts enfocados en los 2 mejores subnichos.' },
                        { id: 'd18', dayNum: 18, dateISO: '2026-12-29', date: '29 Dic 2026', task: 'Publicar 1 video largo + 2 Shorts probando variación de miniatura ganadora.' },
                        { id: 'd19', dayNum: 19, dateISO: '2026-12-30', date: '30 Dic 2026', task: 'Publicar 1 video largo + 2 Shorts reforzando el ritmo visual.' },
                        { id: 'd20', dayNum: 20, dateISO: '2026-12-31', date: '31 Dic 2026', task: 'Cierre de año: 15+ videos largos publicados y subnicho ganador elegido.' }
                    ]
                },
                {
                    id: 'fase-5', phaseNumber: 5, dateRange: '1 – 10 Ene', daysLabel: 'Días 21 – 30',
                    title: 'Volumen Fuerte',
                    shortSummary: 'Escalar a 2 videos largos diarios en el canal líder si el flujo IA lo permite.',
                    measurableGoal: 'Superar los 500 suscriptores y 1,500–2,000 horas acumuladas.',
                    accent: 'blue',
                    actions: [
                        { id: 'f5-a1', text: 'Subir a 2 videos largos diarios en el canal con mejor tracción.' },
                        { id: 'f5-a2', text: 'Asegurar música 100% libre de derechos (Biblioteca de Audio de YouTube).' },
                        { id: 'f5-a3', text: 'Marcar etiqueta de contenido alterado cuando aplique en YouTube Studio.' },
                        { id: 'f5-a4', text: 'Blindar originalidad evitando escenas estáticas o guiones repetitivos.' }
                    ],
                    tips: 'Si un video despega en impresiones, revisa los comentarios para sacar ideas directas de temas relacionados.',
                    days: [
                        { id: 'd21', dayNum: 21, dateISO: '2027-01-01', date: '1 Ene 2027', task: 'Inicio de volumen fuerte: 2 videos largos en el canal líder.' },
                        { id: 'd22', dayNum: 22, dateISO: '2027-01-02', date: '2 Ene 2027', task: 'Publicar 2 videos largos + 2 Shorts derivados.' },
                        { id: 'd23', dayNum: 23, dateISO: '2027-01-03', date: '3 Ene 2027', task: 'Publicar 2 videos largos + verificar cero reclamos de audio.' },
                        { id: 'd24', dayNum: 24, dateISO: '2027-01-04', date: '4 Ene 2027', task: 'Publicar 2 videos largos + 2 Shorts derivados.' },
                        { id: 'd25', dayNum: 25, dateISO: '2027-01-05', date: '5 Ene 2027', task: 'Publicar + Revisión intermedia de horas de reproducción y suscriptores.' },
                        { id: 'd26', dayNum: 26, dateISO: '2027-01-06', date: '6 Ene 2027', task: 'Publicar 2 videos largos optimizando retención del minuto 1 al 5.' },
                        { id: 'd27', dayNum: 27, dateISO: '2027-01-07', date: '7 Ene 2027', task: 'Publicar 2 videos largos + 2 Shorts derivados.' },
                        { id: 'd28', dayNum: 28, dateISO: '2027-01-08', date: '8 Ene 2027', task: 'Publicar 2 videos largos + 2 Shorts derivados.' },
                        { id: 'd29', dayNum: 29, dateISO: '2027-01-09', date: '9 Ene 2027', task: 'Publicar 2 videos largos + revisar etiquetas de contenido alterado.' },
                        { id: 'd30', dayNum: 30, dateISO: '2027-01-10', date: '10 Ene 2027', task: 'Revisión de meta: confirmar 500+ suscriptores y 1,500–2,000 horas.' }
                    ]
                },
                {
                    id: 'fase-6', phaseNumber: 6, dateRange: '11 – 24 Ene', daysLabel: 'Días 31 – 44',
                    title: 'Enfoque Total en el Ganador',
                    shortSummary: 'Pausar el canal más lento y meter 100% de tokens y esfuerzo al canal líder.',
                    measurableGoal: 'Acercarse a 1,000 suscriptores y 3,500+ horas de reproducción.',
                    accent: 'blue',
                    actions: [
                        { id: 'f6-a1', text: 'Pausar temporalmente el canal con menor crecimiento.' },
                        { id: 'f6-a2', text: 'Concentrar el 100% de los tokens de Antigravity/Gemini en el canal ganador.' },
                        { id: 'f6-a3', text: 'Producir secuelas y variaciones de tus 3 videos más vistos.' },
                        { id: 'f6-a4', text: 'Optimizar títulos y miniaturas de videos anteriores que no despegaron.' }
                    ],
                    tips: 'Una sola secuela de un video que ya funcionó tiene muchísima más probabilidad de viralizarse que un tema completamente nuevo.',
                    days: [
                        { id: 'd31', dayNum: 31, dateISO: '2027-01-11', date: '11 Ene 2027', task: 'Pausar canal secundario y concentrar 100% en el canal ganador.' },
                        { id: 'd32', dayNum: 32, dateISO: '2027-01-12', date: '12 Ene 2027', task: 'Producir y publicar secuela directa de tu video #1 más visto.' },
                        { id: 'd33', dayNum: 33, dateISO: '2027-01-13', date: '13 Ene 2027', task: 'Producir y publicar secuela directa de tu video #2 más visto.' },
                        { id: 'd34', dayNum: 34, dateISO: '2027-01-14', date: '14 Ene 2027', task: 'Producir y publicar secuela directa de tu video #3 más visto.' },
                        { id: 'd35', dayNum: 35, dateISO: '2027-01-15', date: '15 Ene 2027', task: 'Publicar largo + optimizar títulos y miniaturas de 3 videos viejos con bajo CTR.' },
                        { id: 'd36', dayNum: 36, dateISO: '2027-01-16', date: '16 Ene 2027', task: 'Publicar 1–2 videos largos enfocados en el formato ganador.' },
                        { id: 'd37', dayNum: 37, dateISO: '2027-01-17', date: '17 Ene 2027', task: 'Publicar 1–2 videos largos + 2 Shorts apuntando a videos largos.' },
                        { id: 'd38', dayNum: 38, dateISO: '2027-01-18', date: '18 Ene 2027', task: 'Publicar 1–2 videos largos (formato compilación de misterios).' },
                        { id: 'd39', dayNum: 39, dateISO: '2027-01-19', date: '19 Ene 2027', task: 'Publicar 1–2 videos largos + revisar avance de horas.' },
                        { id: 'd40', dayNum: 40, dateISO: '2027-01-20', date: '20 Ene 2027', task: 'Publicar 1–2 videos largos + optimizar miniaturas con CTR <4%.' },
                        { id: 'd41', dayNum: 41, dateISO: '2027-01-21', date: '21 Ene 2027', task: 'Publicar 1–2 videos largos de 10–12 minutos.' },
                        { id: 'd42', dayNum: 42, dateISO: '2027-01-22', date: '22 Ene 2027', task: 'Publicar 1–2 videos largos + Shorts de empuje para suscriptores.' },
                        { id: 'd43', dayNum: 43, dateISO: '2027-01-23', date: '23 Ene 2027', task: 'Publicar 1–2 videos largos con ganchos reforzados.' },
                        { id: 'd44', dayNum: 44, dateISO: '2027-01-24', date: '24 Ene 2027', task: 'Cierre de fase: verificar cercanía a 1,000 suscriptores y 3,500+ horas.' }
                    ]
                },
                {
                    id: 'fase-7', phaseNumber: 7, dateRange: '25 – 30 Ene', daysLabel: 'Días 45 – 50',
                    title: 'Auditoría y Empuje Final',
                    shortSummary: 'Publicar los temas más fuertes (10–12 min) y limpiar el canal antes de la revisión.',
                    measurableGoal: 'Alcanzar 1,000 suscriptores y 4,000 horas públicas.',
                    accent: 'amber',
                    actions: [
                        { id: 'f7-a1', text: 'Publicar tus mejores historias de 10–12 min para maximizar minutos vistos.' },
                        { id: 'f7-a2', text: 'Auditar todo el canal: cero reclamos de copyright y cero faltas activas.' },
                        { id: 'f7-a3', text: 'Verificar que todos los videos aporten originalidad real para pasar la revisión humana de YouTube.' }
                    ],
                    tips: 'Recuerda que las horas de reproducción en la pestaña "Ingresos" de YouTube Studio pueden tardar hasta 48 horas en actualizarse.',
                    days: [
                        { id: 'd45', dayNum: 45, dateISO: '2027-01-25', date: '25 Ene 2027', task: 'Publicar tema estrella #1 de 10–12 minutos.' },
                        { id: 'd46', dayNum: 46, dateISO: '2027-01-26', date: '26 Ene 2027', task: 'Publicar tema estrella #2 de 10–12 minutos.' },
                        { id: 'd47', dayNum: 47, dateISO: '2027-01-27', date: '27 Ene 2027', task: 'Publicar tema estrella #3 + revisar horas acumuladas.' },
                        { id: 'd48', dayNum: 48, dateISO: '2027-01-28', date: '28 Ene 2027', task: 'Auditoría de copyright, música y etiquetas de contenido alterado.' },
                        { id: 'd49', dayNum: 49, dateISO: '2027-01-29', date: '29 Ene 2027', task: 'Limpiar o poner en privado cualquier video que parezca repetitivo.' },
                        { id: 'd50', dayNum: 50, dateISO: '2027-01-30', date: '30 Ene 2027', task: 'Preparación final: verificar 1,000 suscriptores y 4,000 horas listas.' }
                    ]
                },
                {
                    id: 'fase-8', phaseNumber: 8, dateRange: '31 Ene 2027', daysLabel: 'Día 51 · Límite',
                    title: 'META FINAL: Solicitud YPP',
                    shortSummary: 'Enviar solicitud al Programa de Socios antes de las 7:59 p. m. hora Venezuela (23:59 UTC).',
                    measurableGoal: 'Solicitud enviada bajo el umbral de 4,000 horas antes del cambio del 1 de febrero.',
                    accent: 'emerald',
                    actions: [
                        { id: 'f8-a1', text: 'Confirmar que las 4,000 horas y 1,000 suscriptores figuren actualizados en YouTube Studio.' },
                        { id: 'f8-a2', text: 'Enviar solicitud formal al Programa de Socios de YouTube (YPP) antes de las 7:59 p. m. VET (23:59 UTC).' }
                    ],
                    tips: '¡No lo dejes para última hora! Enviar la solicitud en la mañana o tarde del 31 de enero garantiza entrar bajo el requisito de 4,000 horas.',
                    days: [
                        { id: 'd51', dayNum: 51, dateISO: '2027-01-31', date: '31 Ene 2027', task: 'ENVIAR SOLICITUD YPP antes de las 7:59 p. m. VET (23:59 UTC).' }
                    ]
                }
            ],
            bonusPhase: {
                id: 'post-meta', phaseNumber: 'BONUS', dateRange: 'Febrero 2027', daysLabel: 'Post-Meta',
                title: 'Post-Meta: AdSense y Cobro en Venezuela',
                shortSummary: 'Activar pagos, formulario fiscal EE. UU. y elegir cobro en USDT o Mercantil.',
                measurableGoal: 'Primer retiro de $100+ USD recibido sin bloqueos.',
                footerTag: '💰 AdSense · W-8BEN · USDT / Mercantil',
                accent: 'violet',
                actions: [
                    { id: 'fb-a1', text: 'Vincular tu cuenta de Google AdSense al canal aprobado.' },
                    { id: 'fb-a2', text: 'Llenar el formulario fiscal de EE. UU. (W-8BEN) para evitar retención del 24% mundial.' },
                    { id: 'fb-a3', text: 'Verificar dirección: esperar reintentos del PIN postal y completar verificación manual con tu cédula.' },
                    { id: 'fb-a4', text: 'Al acumular $100 USD, cobrar en USDT/PayPal vía MC Pay / MilX o por transferencia SWIFT al Banco Mercantil (tasa BCV).' }
                ],
                tips: 'Una vez aprobado, mantén el ritmo de publicación y considera abrir un canal hermano traduciendo tus mejores guiones.',
                days: []
            },
            completedDays: {},
            completedActions: {},
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
    }

    // ==========================================================================
    // 3. ESTADO EN APP_STATE + RECALCULADOR DE FECHAS
    // ==========================================================================

    function asegurarEstadoPlanes() {
        if (typeof window.APP_STATE !== 'object' || !window.APP_STATE) return;
        if (!Array.isArray(APP_STATE.planes)) APP_STATE.planes = [];
        if (!Array.isArray(APP_STATE.planesBorradores)) APP_STATE.planesBorradores = [];
        if (!APP_STATE._eliminados) APP_STATE._eliminados = {};
        if (!Array.isArray(APP_STATE._eliminados.planes)) APP_STATE._eliminados.planes = [];
        if (!Array.isArray(APP_STATE._eliminados.planesBorradores)) APP_STATE._eliminados.planesBorradores = [];

        // Precargar plan YouTube si no existe y no fue eliminado
        var yaExisteYT = APP_STATE.planes.some(function(p) { return p && p.id === 'plan-yt-monetizacion-50d'; });
        var eliminadoYT = APP_STATE._eliminados.planes.indexOf('plan-yt-monetizacion-50d') !== -1;
        if (!yaExisteYT && !eliminadoYT && APP_STATE.planes.length === 0) {
            APP_STATE.planes.push(crearPlanYoutubeSemilla());
            guardarPlanes();
        }

        // Asegurar categoría en planes antiguos
        APP_STATE.planes.forEach(function(p) {
            if (p && !p.category) {
                p.category = (p.id === 'plan-yt-monetizacion-50d') ? 'contenido' : 'general';
            }
        });
    }

    function guardarPlanes() {
        if (typeof MonarcaDB !== 'undefined' && typeof MonarcaDB.save === 'function') {
            MonarcaDB.save(APP_STATE);
        }
    }

    function obtenerPlanActivo() {
        asegurarEstadoPlanes();
        if (!PLANES_UI.activePlanId) return null;
        for (var i = 0; i < APP_STATE.planes.length; i++) {
            if (APP_STATE.planes[i] && APP_STATE.planes[i].id === PLANES_UI.activePlanId) {
                return APP_STATE.planes[i];
            }
        }
        return null;
    }

    function normalizarYRecalcularFechasPlan(plan, nuevaFechaInicioISO) {
        if (!plan || !Array.isArray(plan.phases)) return plan;
        var baseISO = nuevaFechaInicioISO || plan.startDate || hoyISOPlanes();
        var baseDate = parseISOFechaLocal(baseISO) || parseISOFechaLocal(hoyISOPlanes());
        plan.startDate = formatearFechaISO(baseDate);
        if (!plan.category) plan.category = 'general';

        var dayCounter = 0;
        var ultimaFecha = baseDate;

        plan.phases.forEach(function(phase, pIdx) {
            phase.id = phase.id || ('fase-' + (pIdx + 1));
            phase.phaseNumber = pIdx + 1;
            phase.title = limpiarPrefijoFaseTitulo(phase.title) || ('Etapa ' + (pIdx + 1));
            if (!Array.isArray(phase.actions)) phase.actions = [];
            phase.actions.forEach(function(a, aIdx) {
                if (typeof a === 'string') {
                    phase.actions[aIdx] = { id: phase.id + '-a' + (aIdx + 1), text: a };
                } else if (a && !a.id) {
                    a.id = phase.id + '-a' + (aIdx + 1);
                }
            });

            if (!Array.isArray(phase.days)) phase.days = [];
            var phaseStartDate = null;
            var phaseEndDate = null;
            var phaseFirstDayNum = 0;
            var phaseLastDayNum = 0;

            phase.days.forEach(function(d, dIdx) {
                if (typeof d === 'string') {
                    d = { task: d };
                    phase.days[dIdx] = d;
                }
                dayCounter++;
                var fechaDia = sumarDiasFecha(baseDate, dayCounter - 1);
                d.id = d.id || ('d' + dayCounter);
                d.dayNum = dayCounter;
                d.dateISO = formatearFechaISO(fechaDia);
                d.date = formatearFechaCorta(fechaDia, true);
                if (!phaseStartDate) {
                    phaseStartDate = fechaDia;
                    phaseFirstDayNum = dayCounter;
                }
                phaseEndDate = fechaDia;
                phaseLastDayNum = dayCounter;
                ultimaFecha = fechaDia;
            });

            if (phaseStartDate && phaseEndDate) {
                phase.dateRange = formatearRangoFechas(phaseStartDate, phaseEndDate);
                if (phaseFirstDayNum === phaseLastDayNum) {
                    phase.daysLabel = 'Día ' + phaseFirstDayNum + (pIdx === plan.phases.length - 1 ? ' · Límite' : '');
                } else {
                    phase.daysLabel = 'Días ' + phaseFirstDayNum + ' – ' + phaseLastDayNum;
                }
            } else {
                phase.dateRange = phase.dateRange || 'Flexible';
                phase.daysLabel = phase.daysLabel || 'Sin días';
            }
        });

        plan.endDate = formatearFechaISO(ultimaFecha);
        plan.badge = 'Plan Estratégico · ' + formatearRangoFechas(baseDate, ultimaFecha);
        if (dayCounter > 0) {
            plan.highlight = dayCounter + (dayCounter === 1 ? ' Día' : ' Días');
        }
        if (!plan.completedDays || typeof plan.completedDays !== 'object') plan.completedDays = {};
        if (!plan.completedActions || typeof plan.completedActions !== 'object') plan.completedActions = {};
        if (!Array.isArray(plan.rules)) plan.rules = [];
        plan.updatedAt = Date.now();
        return plan;
    }

    // ==========================================================================
    // 4. MÉTRICAS
    // ==========================================================================

    function getPhaseStatsPlan(plan, phase) {
        if (!phase) return { done: 0, total: 0, unit: 'pasos', status: 'Pendiente', pct: 0 };
        var compDays = (plan && plan.completedDays) || {};
        var compActs = (plan && plan.completedActions) || {};

        if (!phase.days || phase.days.length === 0) {
            var totalA = Array.isArray(phase.actions) ? phase.actions.length : 0;
            var doneA = totalA ? phase.actions.filter(function(a) { return !!compActs[a.id]; }).length : 0;
            var stA = doneA === 0 ? 'Pendiente' : (doneA === totalA ? 'Completado' : 'En curso');
            return {
                done: doneA, total: totalA,
                unit: totalA === 1 ? 'paso' : 'pasos',
                status: stA,
                pct: totalA > 0 ? Math.round((doneA / totalA) * 100) : 0
            };
        }

        var total = phase.days.length;
        var done = phase.days.filter(function(d) { return !!compDays[d.id]; }).length;
        var status = done === total && total > 0 ? 'Completado' : (done > 0 ? 'En curso' : 'Pendiente');
        return {
            done: done, total: total,
            unit: total === 1 ? 'día' : 'días',
            status: status,
            pct: total > 0 ? Math.round((done / total) * 100) : 0
        };
    }

    function getPlanGlobalStats(plan) {
        if (!plan || !Array.isArray(plan.phases)) {
            return { doneDays: 0, totalDays: 0, donePhases: 0, totalPhases: 0, pct: 0 };
        }
        var compDays = plan.completedDays || {};
        var totalDays = 0;
        var doneDays = 0;
        var donePhases = 0;

        plan.phases.forEach(function(p) {
            var dList = Array.isArray(p.days) ? p.days : [];
            totalDays += dList.length;
            doneDays += dList.filter(function(d) { return !!compDays[d.id]; }).length;
            if (getPhaseStatsPlan(plan, p).status === 'Completado') donePhases++;
        });

        var pct = totalDays > 0 ? Math.round((doneDays / totalDays) * 100) : 0;
        return { doneDays: doneDays, totalDays: totalDays, donePhases: donePhases, totalPhases: plan.phases.length, pct: pct };
    }

    function getAllDrawerItemsPlan(plan) {
        if (!plan) return [];
        var list = Array.isArray(plan.phases) ? plan.phases.slice() : [];
        if (plan.bonusPhase && plan.bonusPhase.title) list.push(plan.bonusPhase);
        return list;
    }

    // ==========================================================================
    // 5. RENDERIZADO PRINCIPAL: HUB POR SUBCATEGORÍAS + BORRADORES + DETALLE
    // ==========================================================================

    function cargarVistaPlanes() {
        asegurarEstadoPlanes();
        if (PLANES_UI.screen === 'detail' && !obtenerPlanActivo()) {
            PLANES_UI.screen = 'hub';
        }
        renderizarVistaPlanes();
    }

    function renderizarVistaPlanes() {
        var topLeft = document.getElementById('pl-topbar-left');
        var host = document.getElementById('planes-main-content');
        if (!host) return;

        if (PLANES_UI.screen === 'detail') {
            var plan = obtenerPlanActivo();
            if (!plan) {
                PLANES_UI.screen = 'hub';
                renderizarVistaPlanes();
                return;
            }
            if (topLeft) {
                topLeft.innerHTML = `
                    <button type="button" class="ad-compact-back" onclick="volverAlHubPlanes()" aria-label="Volver a Planes">◀</button>
                    <span class="ad-compact-title">🗺️ Todos los Planes</span>
                `;
            }
            renderizarDetallePlan(host, plan);
        } else {
            if (topLeft) {
                topLeft.innerHTML = `
                    <button type="button" class="ad-compact-back" onclick="cambiarVista('vista-menu')" aria-label="Volver al menú">◀</button>
                    <span class="ad-compact-title">🎯 Foco</span>
                `;
            }
            renderizarHubPlanes(host);
        }
    }

    function renderizarHubPlanes(host) {
        var planes = APP_STATE.planes || [];
        var borradores = APP_STATE.planesBorradores || [];

        // Tabs del Hub: Mis Planes vs Borradores
        var tabsHtml = `
            <div class="pl-hub-tabs">
                <button type="button" class="pl-hub-tab ${PLANES_UI.hubTab === 'planes' ? 'is-active' : ''}" onclick="cambiarTabHubPlanes('planes')">
                    <span>Mis Planes</span>
                    <span class="pl-hub-count">${planes.length}</span>
                </button>
                <button type="button" class="pl-hub-tab ${PLANES_UI.hubTab === 'borradores' ? 'is-active' : ''}" onclick="cambiarTabHubPlanes('borradores')">
                    <span>Borradores</span>
                    <span class="pl-hub-count ${borradores.length > 0 ? 'is-amber' : ''}">${borradores.length}</span>
                </button>
            </div>
        `;

        if (PLANES_UI.hubTab === 'borradores') {
            host.innerHTML = tabsHtml + renderizarGridBorradoresHTML(borradores);
            return;
        }

        var enfoqueHoyHtml = renderizarTarjetaEnfoqueHoyHTML();
        notificarRecordatorioDiarioPlanes();

        // Filtro por subcategorías
        var countsByCat = {};
        planes.forEach(function(p) {
            var c = (p && p.category) || 'general';
            countsByCat[c] = (countsByCat[c] || 0) + 1;
        });

        var catStripHtml = `
            <div class="pl-cat-strip">
                <button type="button" class="pl-cat-chip ${PLANES_UI.hubCategory === 'todas' ? 'is-active' : ''}" onclick="filtrarCategoriaHubPlanes('todas')">
                    Todas <span>(${planes.length})</span>
                </button>
                ${PLANES_CATEGORIAS.map(function(cat) {
                    var cnt = countsByCat[cat.id] || 0;
                    return `
                        <button type="button" class="pl-cat-chip ${PLANES_UI.hubCategory === cat.id ? 'is-active' : ''}" onclick="filtrarCategoriaHubPlanes('${cat.id}')">
                            ${escPl(cat.nombre)} ${cnt > 0 ? '<span>(' + cnt + ')</span>' : ''}
                        </button>
                    `;
                }).join('')}
            </div>
        `;

        var filtrados = planes.filter(function(p) {
            if (!p) return false;
            if (PLANES_UI.hubCategory === 'todas') return true;
            return (p.category || 'general') === PLANES_UI.hubCategory;
        });

        var cardsHtml = '';
        if (filtrados.length === 0) {
            cardsHtml = `
                <div class="pl-empty-card">
                    <div class="pl-empty-ico">🗺️</div>
                    <h3>${PLANES_UI.hubCategory === 'todas' ? 'Aún no tienes planes activos' : 'Sin planes en esta categoría'}</h3>
                    <p>Cuéntale tu idea a la IA y ella recolectará cada punto clave en un borrador hasta armar tu diagrama de flujo día por día.</p>
                    <div class="pl-empty-actions">
                        <button type="button" class="pl-btn-ai" onclick="abrirAsistenteIAPlanes('create')">✦ Crear Plan con IA</button>
                        <button type="button" class="pl-btn-ghost" onclick="abrirModalPlanManual()">+ Crear Manual</button>
                    </div>
                </div>
            `;
        } else {
            cardsHtml = '<div class="pl-hub-grid">' + filtrados.map(function(p) {
                var st = getPlanGlobalStats(p);
                var catInfo = obtenerInfoCategoriaPlan(p.category);
                var dIni = parseISOFechaLocal(p.startDate);
                var dFin = parseISOFechaLocal(p.endDate);
                var rangoTxt = dIni ? formatearRangoFechas(dIni, dFin) : (p.badge || 'Sin fecha');
                return `
                    <article class="pl-hub-card" onclick="abrirPlanDesdeHub('${escPl(p.id)}')">
                        <div class="pl-node-topbar ${st.pct === 100 ? 'is-completed' : ''}" style="width:${st.pct}%"></div>
                        <div class="pl-hub-card-top">
                            <span class="pl-cat-badge">${escPl(catInfo.nombre)}</span>
                            <div class="pl-hub-card-right" onclick="event.stopPropagation()">
                                <span class="pl-hub-pct ${st.pct === 100 ? 'is-done' : ''}">${st.pct}%</span>
                                <details class="ep-row-menu">
                                    <summary title="Opciones">⋮</summary>
                                    <div class="ep-row-menu-pop">
                                        <button type="button" onclick="this.closest('details').removeAttribute('open'); cambiarCategoriaPlan('${escPl(p.id)}')">🏷️ Cambiar categoría</button>
                                        <button type="button" class="is-danger" onclick="this.closest('details').removeAttribute('open'); eliminarPlanPorId('${escPl(p.id)}')">🗑️ Eliminar plan</button>
                                    </div>
                                </details>
                            </div>
                        </div>

                        <h3 class="pl-hub-card-title">${escPl(p.title)}${p.highlight ? ': <span class="pl-hero-highlight">' + escPl(p.highlight) + '</span>' : ''}</h3>
                        <p class="pl-hub-card-sub">${escPl(p.subtitle || '')}</p>

                        <div class="pl-hub-card-bar">
                            <div class="pl-progress-track" style="height:8px;">
                                <div class="pl-progress-fill" style="width:${st.pct}%"></div>
                            </div>
                        </div>

                        <div class="pl-hub-card-foot">
                            <div class="pl-hub-card-meta">
                                <span>📅 ${escPl(rangoTxt)}</span>
                                <span>• ${st.doneDays}/${st.totalDays} días</span>
                                <span>• ${st.donePhases}/${st.totalPhases} fases</span>
                            </div>
                            <span class="pl-node-cta">Entrar →</span>
                        </div>
                    </article>
                `;
            }).join('') + '</div>';
        }

        host.innerHTML = tabsHtml + enfoqueHoyHtml + catStripHtml + cardsHtml;
    }

    function renderizarGridBorradoresHTML(borradores) {
        if (!borradores || borradores.length === 0) {
            return `
                <div class="pl-empty-card">
                    <div class="pl-empty-ico">📝</div>
                    <h3>No tienes borradores pendientes</h3>
                    <p>Cuando empieces a diseñar un plan con la IA y lo dejes a medias, se guardará aquí automáticamente junto con todos los puntos clave que hayan recolectado.</p>
                    <div class="pl-empty-actions">
                        <button type="button" class="pl-btn-ai" onclick="abrirAsistenteIAPlanes('create')">✦ Empezar nuevo borrador con IA</button>
                    </div>
                </div>
            `;
        }

        var ordenados = borradores.slice().sort(function(a, b) {
            return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
        });

        return '<div class="pl-hub-grid">' + ordenados.map(function(b) {
            var catInfo = obtenerInfoCategoriaPlan(b.category);
            var puntos = Array.isArray(b.puntos) ? b.puntos : [];
            var msgsCount = Array.isArray(b.messages) ? b.messages.filter(function(m) { return m.role === 'user'; }).length : 0;
            var fechaEd = b.updatedAt ? new Date(b.updatedAt).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' }) : '';

            return `
                <article class="pl-draft-card">
                    <div class="pl-hub-card-top">
                        <span class="pl-cat-badge is-amber">📝 Borrador · ${catInfo.icono} ${escPl(catInfo.nombre)}</span>
                        <span class="pl-phase-dates">${escPl(fechaEd)}</span>
                    </div>

                    <h3 class="pl-hub-card-title">${escPl(b.title || 'Plan sin título')}</h3>
                    <div class="pl-hub-card-meta" style="margin-top:4px;">
                        <span>📅 ${escPl(b.startDate || 'Sin inicio')}${b.endDate ? ' → ' + escPl(b.endDate) : ''}</span>
                        <span>• 💬 ${msgsCount} resp.</span>
                    </div>

                    <div class="pl-draft-puntos-box">
                        <div class="pl-draft-puntos-lbl">📌 Puntos recolectados (${puntos.length})</div>
                        ${puntos.length > 0 ? `
                            <ul class="pl-draft-puntos-list">
                                ${puntos.slice(0, 4).map(function(pt) { return '<li>' + escPl(pt) + '</li>'; }).join('')}
                                ${puntos.length > 4 ? '<li class="is-more">+ ' + (puntos.length - 4) + ' puntos más...</li>' : ''}
                            </ul>
                        ` : '<div class="pl-draft-puntos-empty">Sin puntos clave todavía — retoma para afinar con la IA.</div>'}
                    </div>

                    <div class="pl-draft-actions">
                        <button type="button" class="pl-btn-ai" style="flex:1;" onclick="retomarBorradorPlan('${escPl(b.id)}')">✦ Retomar borrador</button>
                        <button type="button" class="pl-btn-danger-sm" onclick="eliminarBorradorPlan('${escPl(b.id)}')" title="Eliminar borrador">🗑️</button>
                    </div>
                </article>
            `;
        }).join('') + '</div>';
    }

    // ==========================================================================
    // 6. DETALLE DEL PLAN (DIAGRAMA DE FLUJO + DÍA A DÍA)
    // ==========================================================================

    function renderizarDetallePlan(host, plan) {
        var stats = getPlanGlobalStats(plan);
        var catInfo = obtenerInfoCategoriaPlan(plan.category);
        var dIni = parseISOFechaLocal(plan.startDate);
        var inicioLabel = dIni ? formatearFechaCorta(dIni, true) : (plan.startDate || 'Inicio');
        var tieneReglas = Array.isArray(plan.rules) && plan.rules.length > 0;
        var puntosPlan = Array.isArray(plan.puntosClave) ? plan.puntosClave : [];

        host.innerHTML = `
            <header class="pl-hero-card">
                <div class="pl-hero-top">
                    <div class="pl-hero-info">
                        <div class="pl-hero-badges-row">
                            <span class="pl-cat-badge">${catInfo.icono} ${escPl(catInfo.nombre)}</span>
                            <div class="pl-badge-pill" style="margin-bottom:0;">
                                <span class="pl-pulse-dot"></span>
                                <span>${escPl(plan.badge || 'Plan Estratégico')}</span>
                            </div>
                        </div>
                        <h1 class="pl-hero-title">
                            ${escPl(plan.title)}${plan.highlight ? ': <span class="pl-hero-highlight">' + escPl(plan.highlight) + '</span>' : ''}
                        </h1>
                        ${plan.subtitle ? `<p class="pl-hero-subtitle">${escPl(plan.subtitle)}</p>` : ''}
                    </div>

                    <div class="pl-hero-actions">
                        <button type="button" class="pl-btn-ai-soft" onclick="abrirAsistenteIAPlanes('edit')" title="Conversa con tu Consejero IA para adaptar el plan en tiempo real">
                            <span>✦</span> Consejero IA
                        </button>
                        ${tieneReglas ? `
                        <button type="button" class="pl-btn-amber" onclick="abrirRulesDrawerPlanes()">
                            <span>📘</span> ${escPl(plan.rulesTitle || 'Reglas de Oro')}
                        </button>` : ''}
                        <details class="ep-row-menu pl-hero-menu">
                            <summary title="Más opciones del plan">⋮</summary>
                            <div class="ep-row-menu-pop">
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirModalRecalcularFechasPlan()">📅 Recalcular fechas</button>
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); cambiarCategoriaPlan('${escPl(plan.id)}')">🏷️ Cambiar categoría</button>
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirModalEditarFasePlan(null)">➕ Agregar fase manual</button>
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirModalReiniciarPlan()">🔄 Reiniciar progreso</button>
                                <button type="button" class="is-danger" onclick="this.closest('details').removeAttribute('open'); eliminarPlanPorId('${escPl(plan.id)}')">🗑️ Eliminar plan</button>
                            </div>
                        </details>
                    </div>
                </div>

                <div class="pl-progress-wrap">
                    <div class="pl-progress-meta">
                        <div class="pl-progress-nums">
                            <span>Progreso global: <strong class="pl-txt-emerald">${stats.doneDays} / ${stats.totalDays} días</strong></span>
                            <span class="pl-sep">•</span>
                            <span>Fases: <strong class="pl-txt-blue">${stats.donePhases} / ${stats.totalPhases}</strong></span>
                        </div>
                        <span class="pl-progress-pct">${stats.pct}%</span>
                    </div>
                    <div class="pl-progress-track">
                        <div class="pl-progress-fill" style="width: ${stats.pct}%"></div>
                    </div>
                </div>

                ${puntosPlan.length > 0 ? `
                <div class="pl-hero-puntos-strip">
                    <div class="pl-hero-puntos-head">
                        <span>📌 Puntos a tomar en cuenta (${puntosPlan.length})</span>
                        <button type="button" class="pl-btn-link-xs" onclick="abrirAsistenteIAPlanes('edit')" style="color:#fcd34d;">Editar con Consejero →</button>
                    </div>
                    <div class="pl-hero-puntos-list">
                        ${puntosPlan.map(function(pt) {
                            return '<span class="pl-hero-punto-pill">' + escPl(pt) + '</span>';
                        }).join('')}
                    </div>
                </div>` : ''}

                <div class="pl-view-bar">
                    <div class="pl-tabs">
                        <button type="button" class="pl-tab-btn ${PLANES_UI.currentView === 'flow' ? 'is-active' : ''}" onclick="cambiarSubvistaPlanes('flow')">
                            🔀 Diagrama de Flujo
                        </button>
                        <button type="button" class="pl-tab-btn ${PLANES_UI.currentView === 'days' ? 'is-active' : ''}" onclick="cambiarSubvistaPlanes('days')">
                            📅 Día a Día (${stats.totalDays})
                        </button>
                    </div>
                    <div class="pl-view-hint">
                        ℹ️ Toca cualquier fase para abrir su checklist detallado.
                    </div>
                </div>
            </header>

            <div id="pl-view-flow" class="${PLANES_UI.currentView === 'flow' ? '' : 'pl-hidden'}">
                ${renderFlowchartHTML(plan, inicioLabel)}
            </div>

            <div id="pl-view-days" class="${PLANES_UI.currentView === 'days' ? '' : 'pl-hidden'}">
                ${renderDaysViewHTML(plan)}
            </div>
        `;
    }

    function renderConnectorHTML(lineClass) {
        return `
            <div class="pl-connector">
                <div class="pl-connector-line ${lineClass}"></div>
                <svg class="pl-connector-arrow" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd" />
                </svg>
            </div>
        `;
    }

    function renderFlowchartHTML(plan, inicioLabel) {
        var html = '<div class="pl-flow-wrap">';

        html += `
            <div class="pl-flow-start-wrap">
                <div class="pl-start-pill">
                    <span class="pl-start-ping"></span>
                    <span>INICIO: ${escPl(inicioLabel)}</span>
                </div>
                ${renderConnectorHTML('pl-line-blue')}
            </div>
        `;

        var phases = Array.isArray(plan.phases) ? plan.phases : [];
        phases.forEach(function(phase, idx) {
            var st = getPhaseStatsPlan(plan, phase);
            var isCompleted = st.status === 'Completado';
            var isInProgress = st.status === 'En curso';
            var isFinal = idx === phases.length - 1;

            var cardStateClass = '';
            var badgeStateClass = 'is-pending';
            if (isCompleted) {
                cardStateClass = 'is-completed';
                badgeStateClass = 'is-completed';
            } else if (isInProgress) {
                cardStateClass = 'is-progress';
                badgeStateClass = 'is-progress';
            } else if (phase.accent === 'amber') {
                cardStateClass = 'is-amber';
            } else if (phase.accent === 'emerald' || isFinal) {
                cardStateClass = 'is-final';
            }

            html += `
                <div class="pl-node-shell">
                    <button type="button" class="pl-node-card ${cardStateClass}" onclick="abrirPhaseDrawerPlanes('${escPl(phase.id)}')">
                        <div class="pl-node-topbar ${isCompleted ? 'is-completed' : ''}" style="width: ${st.pct}%"></div>
                        <div class="pl-node-head">
                            <div class="pl-node-meta">
                                <span class="pl-phase-tag ${isFinal ? 'is-final' : ''}">Fase ${phase.phaseNumber}</span>
                                <span class="pl-phase-dates">${escPl(phase.dateRange)} · ${escPl(phase.daysLabel)}</span>
                            </div>
                            <span class="pl-status-pill ${badgeStateClass}">
                                <span class="pl-status-dot"></span>
                                ${escPl(st.status)} (${st.done}/${st.total} ${escPl(st.unit)})
                            </span>
                        </div>
                        <h2 class="pl-node-title">${escPl(phase.title)}</h2>
                        <p class="pl-node-summary">${escPl(phase.shortSummary || '')}</p>
                        <div class="pl-node-foot">
                            <div class="pl-goal-pill">
                                <span class="pl-goal-lbl">🎯 Meta:</span>
                                <span class="pl-goal-txt">${escPl(phase.measurableGoal || 'Completar todos los hitos de la fase')}</span>
                            </div>
                            <span class="pl-node-cta">Desplegar detalles →</span>
                        </div>
                    </button>
                </div>
            `;

            var haySiguiente = idx < phases.length - 1 || (plan.bonusPhase && plan.bonusPhase.title);
            if (haySiguiente) {
                var lineCls = isCompleted ? 'pl-line-completed' : (phase.accent === 'amber' ? 'pl-line-amber' : 'pl-line-blue');
                html += renderConnectorHTML(lineCls);
            }
        });

        if (plan.bonusPhase && plan.bonusPhase.title) {
            var bp = plan.bonusPhase;
            var bSt = getPhaseStatsPlan(plan, bp);
            html += `
                <div class="pl-node-shell">
                    <button type="button" class="pl-node-card is-bonus" onclick="abrirPhaseDrawerPlanes('${escPl(bp.id || 'post-meta')}')">
                        <div class="pl-node-topbar is-bonus" style="width: ${bSt.pct}%"></div>
                        <div class="pl-node-head">
                            <div class="pl-node-meta">
                                <span class="pl-phase-tag is-bonus">POST-META</span>
                                <span class="pl-phase-dates">${escPl(bp.dateRange || 'Post-Meta')}</span>
                            </div>
                            <span class="pl-status-pill is-bonus">${bSt.done}/${bSt.total} ${escPl(bSt.unit)}</span>
                        </div>
                        <h2 class="pl-node-title">${escPl(bp.title)}</h2>
                        <p class="pl-node-summary">${escPl(bp.shortSummary || '')}</p>
                        <div class="pl-node-foot">
                            <span class="pl-bonus-foot-txt">${escPl(bp.footerTag || '✨ Continuidad y escalado')}</span>
                            <span class="pl-node-cta is-bonus">Desplegar detalles →</span>
                        </div>
                    </button>
                </div>
            `;
        }

        html += '</div>';
        return html;
    }

    function renderDaysViewHTML(plan) {
        var phases = Array.isArray(plan.phases) ? plan.phases : [];
        var compDays = plan.completedDays || {};
        var hoyStr = hoyISOPlanes();

        var filterOpts = '<option value="all">Todas las fases (1 – ' + phases.length + ')</option>';
        phases.forEach(function(p) {
            filterOpts += '<option value="' + escPl(p.id) + '"' + (PLANES_UI.phaseFilter === p.id ? ' selected' : '') + '>Fase ' + p.phaseNumber + ': ' + escPl(p.title) + ' (' + escPl(p.dateRange) + ')</option>';
        });

        var itemsHtml = '';
        var visibleCount = 0;

        phases.forEach(function(phase) {
            if (PLANES_UI.phaseFilter !== 'all' && PLANES_UI.phaseFilter !== phase.id) return;
            (phase.days || []).forEach(function(day) {
                var isDone = !!compDays[day.id];
                if (PLANES_UI.dayFilter === 'pending' && isDone) return;
                if (PLANES_UI.dayFilter === 'completed' && !isDone) return;
                visibleCount++;
                var esHoy = day.dateISO && day.dateISO === hoyStr;

                itemsHtml += `
                    <div class="pl-day-row ${isDone ? 'is-done' : ''} ${esHoy ? 'is-today' : ''}">
                        <label class="pl-day-label">
                            <input type="checkbox" ${isDone ? 'checked' : ''} onchange="toggleDiaPlan('${escPl(day.id)}')" class="pl-checkbox" />
                            <div class="pl-day-body">
                                <div class="pl-day-meta">
                                    <span class="pl-day-num">Día ${day.dayNum}</span>
                                    <span class="pl-day-date">${escPl(day.date)}</span>
                                    ${esHoy ? '<span class="pl-today-tag">HOY</span>' : ''}
                                    <span class="pl-day-phase">• Fase ${phase.phaseNumber}: ${escPl(phase.title)}</span>
                                </div>
                                <p class="pl-day-task">${escPl(day.task)}</p>
                            </div>
                        </label>
                        <button type="button" class="pl-day-open-btn" onclick="abrirPhaseDrawerPlanes('${escPl(phase.id)}')">Ver fase</button>
                    </div>
                `;
            });
        });

        if (visibleCount === 0) {
            itemsHtml = '<div class="pl-days-empty">No hay días que coincidan con este filtro.</div>';
        }

        return `
            <div class="pl-days-toolbar">
                <div class="pl-days-filter-pills">
                    <button type="button" class="pl-filter-pill ${PLANES_UI.dayFilter === 'all' ? 'is-active' : ''}" onclick="setFiltroDiasPlan('all')">Todos</button>
                    <button type="button" class="pl-filter-pill ${PLANES_UI.dayFilter === 'pending' ? 'is-active' : ''}" onclick="setFiltroDiasPlan('pending')">Pendientes</button>
                    <button type="button" class="pl-filter-pill ${PLANES_UI.dayFilter === 'completed' ? 'is-active' : ''}" onclick="setFiltroDiasPlan('completed')">Completados</button>
                </div>
                <select class="pl-phase-select" onchange="setFiltroFasePlan(this.value)">
                    ${filterOpts}
                </select>
            </div>
            <div class="pl-days-list">${itemsHtml}</div>
        `;
    }

    // ==========================================================================
    // 7. DRAWERS LATERALES
    // ==========================================================================

    function abrirPhaseDrawerPlanes(phaseId) {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        var allItems = getAllDrawerItemsPlan(plan);
        var idx = allItems.findIndex(function(p) { return p && (p.id === phaseId || (phaseId === 'post-meta' && p.phaseNumber === 'BONUS')); });
        if (idx === -1) return;

        PLANES_UI.activeDrawerPhaseId = allItems[idx].id || 'post-meta';
        var phase = allItems[idx];
        var st = getPhaseStatsPlan(plan, phase);
        var compDays = plan.completedDays || {};
        var compActs = plan.completedActions || {};

        var headerEl = document.getElementById('pl-drawer-header');
        var bodyEl = document.getElementById('pl-drawer-body');
        var btnPrev = document.getElementById('pl-btn-prev-phase');
        var btnNext = document.getElementById('pl-btn-next-phase');

        if (headerEl) {
            headerEl.innerHTML = `
                <div class="pl-node-meta" style="margin-bottom:6px;">
                    <span class="pl-phase-tag ${phase.phaseNumber === 'BONUS' ? 'is-bonus' : ''}">
                        ${phase.phaseNumber === 'BONUS' ? 'POST-META' : 'Fase ' + phase.phaseNumber}
                    </span>
                    <span class="pl-phase-dates">${escPl(phase.dateRange || '')}${phase.daysLabel ? ' · ' + escPl(phase.daysLabel) : ''}</span>
                </div>
                <h2 class="pl-drawer-title">${escPl(phase.title)}</h2>
            `;
        }

        if (bodyEl) {
            var actionsHtml = (phase.actions || []).map(function(action) {
                var checked = !!compActs[action.id];
                return `
                    <label class="pl-check-item ${checked ? 'is-done' : ''}">
                        <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleAccionPlan('${escPl(action.id)}')" class="pl-checkbox" />
                        <span>${escPl(action.text)}</span>
                    </label>
                `;
            }).join('');

            var daysHtml = '';
            if (Array.isArray(phase.days) && phase.days.length > 0) {
                daysHtml = `
                    <div class="pl-drawer-section">
                        <div class="pl-drawer-sec-head">
                            <h3>📅 Seguimiento Día por Día</h3>
                            <span class="pl-txt-emerald">${st.done} / ${st.total} completados</span>
                        </div>
                        <div class="pl-check-list">
                            ${phase.days.map(function(day) {
                                var checked = !!compDays[day.id];
                                return `
                                    <label class="pl-check-item ${checked ? 'is-done' : ''}">
                                        <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleDiaPlan('${escPl(day.id)}')" class="pl-checkbox" />
                                        <div style="flex:1;">
                                            <div class="pl-day-meta" style="margin-bottom:2px;">
                                                <span class="pl-day-num">Día ${day.dayNum}</span>
                                                <span class="pl-day-date">· ${escPl(day.date)}</span>
                                            </div>
                                            <div class="pl-day-task">${escPl(day.task)}</div>
                                        </div>
                                    </label>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            bodyEl.innerHTML = `
                <div class="pl-drawer-goal">
                    <div class="pl-drawer-goal-lbl">🎯 Objetivo Medible</div>
                    <p>${escPl(phase.measurableGoal || 'Completar los entregables de esta fase.')}</p>
                </div>
                ${actionsHtml ? `<div class="pl-drawer-section"><div class="pl-drawer-sec-head"><h3>✅ Acciones Clave de la Fase</h3></div><div class="pl-check-list">${actionsHtml}</div></div>` : ''}
                ${daysHtml}
                ${phase.tips ? `<div class="pl-drawer-tip"><div class="pl-drawer-tip-lbl">💡 Consejo Técnico</div><p>${escPl(phase.tips)}</p></div>` : ''}
                ${phase.phaseNumber !== 'BONUS' ? `<div class="pl-drawer-edit-row"><button type="button" class="pl-btn-ghost-sm" onclick="abrirModalEditarFasePlan('${escPl(phase.id)}')">✏️ Editar esta fase</button></div>` : ''}
            `;
        }

        if (btnPrev) {
            btnPrev.disabled = idx === 0;
            btnPrev.onclick = function() { if (idx > 0) abrirPhaseDrawerPlanes(allItems[idx - 1].id); };
        }
        if (btnNext) {
            btnNext.disabled = idx === allItems.length - 1;
            btnNext.onclick = function() { if (idx < allItems.length - 1) abrirPhaseDrawerPlanes(allItems[idx + 1].id); };
        }

        cerrarDrawersPlanes(true);
        mostrarBackdropPlanes(true);
        var drawer = document.getElementById('pl-phase-drawer');
        if (drawer) drawer.classList.add('is-open');
    }

    function abrirRulesDrawerPlanes() {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        var titleEl = document.getElementById('pl-rules-drawer-title');
        var bodyEl = document.getElementById('pl-rules-drawer-body');
        if (titleEl) titleEl.textContent = plan.rulesTitle || 'Reglas de Oro';

        if (bodyEl) {
            var rules = Array.isArray(plan.rules) ? plan.rules : [];
            if (rules.length === 0) {
                bodyEl.innerHTML = '<div class="pl-days-empty">Este plan aún no tiene reglas de oro. Usa "Ajustar con IA" para crearlas.</div>';
            } else {
                bodyEl.innerHTML = rules.map(function(r) {
                    var accent = r.accent || 'blue';
                    var items = Array.isArray(r.items) ? r.items : (r.text ? [r.text] : []);
                    return `
                        <div class="pl-rule-card is-${escPl(accent)}">
                            <h3><span>${escPl(r.icon || '⭐')}</span> ${escPl(r.title || 'Regla')}</h3>
                            <ul>${items.map(function(it) { return '<li>' + escPl(it) + '</li>'; }).join('')}</ul>
                        </div>
                    `;
                }).join('');
            }
        }

        cerrarDrawersPlanes(true);
        mostrarBackdropPlanes(true);
        var drawer = document.getElementById('pl-rules-drawer');
        if (drawer) drawer.classList.add('is-open');
    }

    function cerrarDrawersPlanes(soloOcultar) {
        if (!soloOcultar) {
            PLANES_UI.activeDrawerPhaseId = null;
            mostrarBackdropPlanes(false);
        }
        var d1 = document.getElementById('pl-phase-drawer');
        var d2 = document.getElementById('pl-rules-drawer');
        if (d1) d1.classList.remove('is-open');
        if (d2) d2.classList.remove('is-open');
    }

    function mostrarBackdropPlanes(show) {
        var bd = document.getElementById('pl-drawer-backdrop');
        if (!bd) return;
        if (show) bd.classList.add('is-open');
        else bd.classList.remove('is-open');
    }

    // ==========================================================================
    // 8. NAVEGACIÓN DEL HUB Y ACCIONES DEL PLAN
    // ==========================================================================

    function cambiarTabHubPlanes(tab) {
        PLANES_UI.hubTab = tab === 'borradores' ? 'borradores' : 'planes';
        renderizarVistaPlanes();
    }

    function filtrarCategoriaHubPlanes(catId) {
        PLANES_UI.hubCategory = catId || 'todas';
        renderizarVistaPlanes();
    }

    function abrirPlanDesdeHub(planId) {
        PLANES_UI.activePlanId = planId;
        PLANES_UI.screen = 'detail';
        PLANES_UI.currentView = 'flow';
        PLANES_UI.phaseFilter = 'all';
        PLANES_UI.dayFilter = 'all';
        cerrarDrawersPlanes();
        renderizarVistaPlanes();
    }

    function volverAlHubPlanes() {
        PLANES_UI.screen = 'hub';
        cerrarDrawersPlanes();
        renderizarVistaPlanes();
    }

    function cambiarSubvistaPlanes(sub) {
        PLANES_UI.currentView = sub === 'days' ? 'days' : 'flow';
        renderizarVistaPlanes();
    }

    function setFiltroDiasPlan(f) {
        PLANES_UI.dayFilter = f || 'all';
        renderizarVistaPlanes();
    }

    function setFiltroFasePlan(f) {
        PLANES_UI.phaseFilter = f || 'all';
        renderizarVistaPlanes();
    }

    function toggleDiaPlan(dayId) {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        if (!plan.completedDays) plan.completedDays = {};
        plan.completedDays[dayId] = !plan.completedDays[dayId];
        plan.updatedAt = Date.now();
        guardarPlanes();
        renderizarVistaPlanes();
        if (PLANES_UI.activeDrawerPhaseId) abrirPhaseDrawerPlanes(PLANES_UI.activeDrawerPhaseId);
    }

    function toggleAccionPlan(actionId) {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        if (!plan.completedActions) plan.completedActions = {};
        plan.completedActions[actionId] = !plan.completedActions[actionId];
        plan.updatedAt = Date.now();
        guardarPlanes();
        renderizarVistaPlanes();
        if (PLANES_UI.activeDrawerPhaseId) abrirPhaseDrawerPlanes(PLANES_UI.activeDrawerPhaseId);
    }

    function cambiarCategoriaPlan(planId) {
        asegurarEstadoPlanes();
        var plan = APP_STATE.planes.find(function(p) { return p && p.id === planId; });
        if (!plan) return;
        var lista = PLANES_CATEGORIAS.map(function(c, i) { return (i + 1) + '. ' + c.nombre + ' (' + c.id + ')'; }).join('\n');
        var resp = prompt('Elige la categoría para "' + plan.title + '" (escribe el número 1-' + PLANES_CATEGORIAS.length + '):\n\n' + lista, '1');
        if (!resp) return;
        var num = parseInt(resp, 10);
        if (num >= 1 && num <= PLANES_CATEGORIAS.length) {
            plan.category = PLANES_CATEGORIAS[num - 1].id;
            plan.updatedAt = Date.now();
            guardarPlanes();
            renderizarVistaPlanes();
        }
    }

    function abrirModalReiniciarPlan() {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        if (!confirm('¿Reiniciar todo el progreso de "' + plan.title + '"?')) return;
        plan.completedDays = {};
        plan.completedActions = {};
        plan.updatedAt = Date.now();
        guardarPlanes();
        cerrarDrawersPlanes();
        renderizarVistaPlanes();
    }

    function eliminarPlanPorId(planId) {
        asegurarEstadoPlanes();
        var plan = APP_STATE.planes.find(function(p) { return p && p.id === planId; });
        if (!plan) return;
        if (!confirm('¿Eliminar permanentemente el plan "' + plan.title + '"?')) return;
        if (typeof registrarEliminado === 'function') {
            registrarEliminado('planes', plan.id);
        } else {
            if (!APP_STATE._eliminados) APP_STATE._eliminados = {};
            if (!Array.isArray(APP_STATE._eliminados.planes)) APP_STATE._eliminados.planes = [];
            APP_STATE._eliminados.planes.push(String(plan.id));
        }
        APP_STATE.planes = APP_STATE.planes.filter(function(p) { return p && p.id !== plan.id; });
        if (PLANES_UI.activePlanId === plan.id) {
            PLANES_UI.activePlanId = null;
            PLANES_UI.screen = 'hub';
        }
        guardarPlanes();
        cerrarDrawersPlanes();
        renderizarVistaPlanes();
    }

    function abrirModalRecalcularFechasPlan() {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        var nueva = prompt('Nueva fecha de inicio para "' + plan.title + '" (AAAA-MM-DD):', plan.startDate || hoyISOPlanes());
        if (!nueva) return;
        if (!parseISOFechaLocal(nueva)) {
            alert('Fecha inválida. Usa el formato AAAA-MM-DD (ejemplo: 2026-12-16).');
            return;
        }
        normalizarYRecalcularFechasPlan(plan, nueva.trim());
        guardarPlanes();
        renderizarVistaPlanes();
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('📅 Fechas recalculadas desde ' + nueva.trim());
    }

    // ==========================================================================
    // 9. GESTIÓN DE BORRADORES PERSISTENTES + PUNTOS CLAVE
    // ==========================================================================

    function sincronizarBorradorActualEnEstado() {
        asegurarEstadoPlanes();

        var tituloIn = (document.getElementById('pl-ai-borrador-titulo') || {}).value || '';
        var catIn = (document.getElementById('pl-ai-categoria') || {}).value || 'general';
        var iniIn = (document.getElementById('pl-ai-fecha-inicio') || {}).value || hoyISOPlanes();
        var finIn = (document.getElementById('pl-ai-fecha-fin') || {}).value || '';

        // En modo Consejero ('edit'), persistir puntos clave e historial directamente en el plan activo
        if (PLANES_UI.aiMode === 'edit') {
            var planActivo = obtenerPlanActivo();
            if (!planActivo) return;
            planActivo.puntosClave = (PLANES_UI.aiPuntos || []).slice();
            planActivo.consejeroHistorial = (PLANES_UI.aiMessages || []).slice(-40);
            if (tituloIn.trim()) planActivo.title = tituloIn.trim();
            if (catIn) planActivo.category = catIn;
            planActivo.updatedAt = Date.now();
            guardarPlanes();
            return;
        }

        var hayContenidoReal = PLANES_UI.aiMessages.some(function(m) { return m.role === 'user'; }) ||
            PLANES_UI.aiPuntos.length > 0 ||
            tituloIn.trim().length > 0;

        if (!hayContenidoReal) return;

        if (!PLANES_UI.aiDraftId) {
            PLANES_UI.aiDraftId = genIdPlan('borr');
        }

        // Si no tiene título, derivarlo del primer mensaje del usuario
        var tituloFinal = tituloIn.trim();
        if (!tituloFinal) {
            var primerMsg = PLANES_UI.aiMessages.find(function(m) { return m.role === 'user'; });
            if (primerMsg && primerMsg.text) {
                tituloFinal = primerMsg.text.replace(/\s+/g, ' ').trim().slice(0, 52);
            } else {
                tituloFinal = 'Borrador de Plan';
            }
        }

        var draftObj = {
            id: PLANES_UI.aiDraftId,
            title: tituloFinal,
            category: catIn,
            startDate: iniIn,
            endDate: finIn,
            puntos: PLANES_UI.aiPuntos.slice(),
            messages: PLANES_UI.aiMessages.slice(),
            updatedAt: Date.now()
        };

        var idx = APP_STATE.planesBorradores.findIndex(function(b) { return b && b.id === draftObj.id; });
        if (idx !== -1) {
            draftObj.createdAt = APP_STATE.planesBorradores[idx].createdAt || Date.now();
            APP_STATE.planesBorradores[idx] = draftObj;
        } else {
            draftObj.createdAt = Date.now();
            APP_STATE.planesBorradores.unshift(draftObj);
        }
        guardarPlanes();
    }

    function retomarBorradorPlan(draftId) {
        asegurarEstadoPlanes();
        var borr = APP_STATE.planesBorradores.find(function(b) { return b && b.id === draftId; });
        if (!borr) return;

        PLANES_UI.aiMode = 'create';
        PLANES_UI.aiModalOpen = true;
        PLANES_UI.aiLoading = false;
        PLANES_UI.aiGeneratedPlan = null;
        PLANES_UI.aiDraftId = borr.id;
        PLANES_UI.aiPuntos = Array.isArray(borr.puntos) ? borr.puntos.slice() : [];
        PLANES_UI.aiMessages = Array.isArray(borr.messages) && borr.messages.length > 0 ? borr.messages.slice() : [{
            role: 'assistant',
            text: 'Retomando tu borrador **"' + (borr.title || 'Plan') + '"**. Ya tengo tus puntos recolectados arriba. Puedes seguir afinando detalles o pulsar **⚡ Generar Diagrama del Plan**.'
        }];

        var titleEl = document.getElementById('pl-ai-modal-title');
        var subEl = document.getElementById('pl-ai-modal-sub');
        if (titleEl) titleEl.textContent = '✦ Retomar Borrador con IA';
        if (subEl) subEl.textContent = 'Todo se guarda automáticamente en Borradores aunque cierres esta ventana.';

        var inTit = document.getElementById('pl-ai-borrador-titulo');
        var selCat = document.getElementById('pl-ai-categoria');
        var iniInput = document.getElementById('pl-ai-fecha-inicio');
        var finInput = document.getElementById('pl-ai-fecha-fin');
        if (inTit) inTit.value = borr.title || '';
        if (selCat) selCat.value = borr.category || 'general';
        if (iniInput) iniInput.value = borr.startDate || hoyISOPlanes();
        if (finInput) finInput.value = borr.endDate || '';

        renderizarModalIAPlanes();
        var modal = document.getElementById('modal-ia-planes');
        if (modal) modal.style.display = 'flex';
    }

    function eliminarBorradorPlan(draftId, sinConfirm) {
        asegurarEstadoPlanes();
        if (!sinConfirm && !confirm('¿Eliminar este borrador?')) return;
        if (typeof registrarEliminado === 'function') {
            registrarEliminado('planesBorradores', draftId);
        } else {
            if (!APP_STATE._eliminados) APP_STATE._eliminados = {};
            if (!Array.isArray(APP_STATE._eliminados.planesBorradores)) APP_STATE._eliminados.planesBorradores = [];
            APP_STATE._eliminados.planesBorradores.push(String(draftId));
        }
        APP_STATE.planesBorradores = APP_STATE.planesBorradores.filter(function(b) { return b && b.id !== draftId; });
        guardarPlanes();
        renderizarVistaPlanes();
    }

    function agregarPuntoManualBorrador() {
        var inp = document.getElementById('pl-ai-punto-input');
        var val = inp ? inp.value.trim() : '';
        if (!val) return;
        if (PLANES_UI.aiPuntos.indexOf(val) === -1) {
            PLANES_UI.aiPuntos.push(val);
        }
        if (inp) inp.value = '';
        sincronizarBorradorActualEnEstado();
        renderizarModalIAPlanes();
    }

    function quitarPuntoBorrador(idx) {
        PLANES_UI.aiPuntos.splice(idx, 1);
        sincronizarBorradorActualEnEstado();
        renderizarModalIAPlanes();
    }

    function togglePanelPuntosIA() {
        PLANES_UI.aiPuntosExpanded = !PLANES_UI.aiPuntosExpanded;
        renderizarModalIAPlanes();
    }

    function toggleMetaIAPlanes() {
        PLANES_UI.aiMetaExpanded = !PLANES_UI.aiMetaExpanded;
        renderizarModalIAPlanes();
    }

    function toggleAutoUpdateConsejeroIA(checked) {
        PLANES_UI.aiAutoUpdate = !!checked;
    }

    function limpiarHistorialConsejeroIA() {
        var planActual = obtenerPlanActivo();
        if (PLANES_UI.aiMode !== 'edit' || !planActual) return;
        var st = getPlanGlobalStats(planActual);
        PLANES_UI.aiMessages = [{
            role: 'assistant',
            text: 'Conversación reiniciada. Sigo teniendo todos tus **' + (PLANES_UI.aiPuntos.length) + ' puntos clave** y el progreso actual de **"' + planActual.title + '"** (' + st.doneDays + '/' + st.totalDays + ' días completados).\n\nCuéntame qué está pasando ahora y ajustaré tus acciones futuras al instante.'
        }];
        PLANES_UI.aiGeneratedPlan = null;
        sincronizarBorradorActualEnEstado();
        renderizarModalIAPlanes();
    }

    function guardarBorradorYSalir() {
        sincronizarBorradorActualEnEstado();
        cerrarAsistenteIAPlanes(true);
        PLANES_UI.screen = 'hub';
        PLANES_UI.hubTab = 'borradores';
        renderizarVistaPlanes();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('📝 Borrador guardado con ' + PLANES_UI.aiPuntos.length + ' puntos clave');
        }
    }

    // ==========================================================================
    // 10. ASISTENTE IA DE PLANES (ROBUSTO CON GEMINI API)
    // ==========================================================================

    function obtenerEndpointYKeyGeminiPlanes() {
        var key = (typeof obtenerApiKeyGeminiIA === 'function') ? obtenerApiKeyGeminiIA() : '';
        var modelo = (APP_STATE && APP_STATE.iaConfig && APP_STATE.iaConfig.modelo) ? APP_STATE.iaConfig.modelo : 'gemini-3.8-flash';
        var endpoint = (typeof MONARCA_IA_ENDPOINT === 'string' && MONARCA_IA_ENDPOINT)
            ? MONARCA_IA_ENDPOINT
            : 'https://generativelanguage.googleapis.com/v1beta/interactions';
        return { key: key, modelo: modelo, endpoint: endpoint };
    }

    function abrirAsistenteIAPlanes(modo) {
        PLANES_UI.aiMode = (modo === 'edit' && obtenerPlanActivo()) ? 'edit' : 'create';
        PLANES_UI.aiModalOpen = true;
        PLANES_UI.aiLoading = false;
        PLANES_UI.aiGeneratedPlan = null;
        PLANES_UI.aiDraftId = null;
        PLANES_UI.aiPuntos = [];

        var planActual = obtenerPlanActivo();
        var titleEl = document.getElementById('pl-ai-modal-title');
        var subEl = document.getElementById('pl-ai-modal-sub');
        var inTit = document.getElementById('pl-ai-borrador-titulo');
        var selCat = document.getElementById('pl-ai-categoria');
        var iniInput = document.getElementById('pl-ai-fecha-inicio');
        var finInput = document.getElementById('pl-ai-fecha-fin');

        if (PLANES_UI.aiMode === 'edit' && planActual) {
            PLANES_UI.aiMetaExpanded = false;
            PLANES_UI.aiPuntosExpanded = true;
            PLANES_UI.aiAutoUpdate = true;
            PLANES_UI.aiPuntos = Array.isArray(planActual.puntosClave) ? planActual.puntosClave.slice() : [];
            if (titleEl) titleEl.textContent = '🎯 Asistente de Foco IA';
            if (subEl) subEl.textContent = 'Plan activo: ' + planActual.title + ' · Cuéntame qué pasa y adaptaré tus acciones futuras en tiempo real.';
            if (inTit) inTit.value = planActual.title || '';
            if (selCat) selCat.value = planActual.category || 'general';
            if (iniInput) iniInput.value = planActual.startDate || hoyISOPlanes();
            if (finInput) finInput.value = planActual.endDate || '';

            if (Array.isArray(planActual.consejeroHistorial) && planActual.consejeroHistorial.length > 0) {
                PLANES_UI.aiMessages = planActual.consejeroHistorial.slice();
            } else {
                var stEdit = getPlanGlobalStats(planActual);
                PLANES_UI.aiMessages = [{
                    role: 'assistant',
                    text: 'Soy tu **Asistente de Foco IA** para **"' + planActual.title + '"** (' + stEdit.doneDays + '/' + stEdit.totalDays + ' días · ' + (planActual.phases ? planActual.phases.length : 0) + ' fases).\n\nCuéntame qué está pasando, cualquier imprevisto o regla nueva (ej: *"no me dejó hacer videollamada, debo ir presencial un solo día"*):\n• Lo anotaré automáticamente en **📌 Puntos a tomar en cuenta**.\n• Reorganizaré tus **acciones y días futuros en tiempo real** sin borrar lo que ya completaste.'
                }];
            }
        } else {
            PLANES_UI.aiMetaExpanded = true;
            PLANES_UI.aiPuntosExpanded = true;
            if (titleEl) titleEl.textContent = '✦ Nuevo Plan con IA (Autoguardado)';
            if (subEl) subEl.textContent = 'Si cierras antes de terminar, queda en Borradores con todos los puntos recolectados.';
            var hoy = hoyISOPlanes();
            if (inTit) inTit.value = '';
            if (selCat) selCat.value = (PLANES_UI.hubCategory && PLANES_UI.hubCategory !== 'todas') ? PLANES_UI.hubCategory : 'general';
            if (iniInput) iniInput.value = hoy;
            if (finInput) finInput.value = formatearFechaISO(sumarDiasFecha(parseISOFechaLocal(hoy), 20));
            PLANES_UI.aiMessages = [{
                role: 'assistant',
                text: '¡Vamos a construir tu plan paso a paso! 🚀\n\nCuéntame **qué quieres lograr**, cuánto tiempo diario tienes y cualquier detalle clave.\n\n• Iré **recolectando automáticamente los puntos a tomar en cuenta** arriba.\n• Si no terminas ahora, se guarda solo en **📝 Borradores**.\n• Cuando estés listo, pulsa **⚡ Generar Diagrama del Plan**.'
            }];
        }

        renderizarModalIAPlanes();
        var modal = document.getElementById('modal-ia-planes');
        if (modal) modal.style.display = 'flex';
    }

    function cerrarAsistenteIAPlanes(yaGuardado) {
        if (!yaGuardado) {
            sincronizarBorradorActualEnEstado();
        }
        PLANES_UI.aiModalOpen = false;
        var modal = document.getElementById('modal-ia-planes');
        if (modal) modal.style.display = 'none';
        renderizarVistaPlanes();
    }

    function formatearTextoChatPlanes(txt) {
        var safe = escPl(txt || '');
        safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        safe = safe.replace(/\*([^*]+)\*/g, '<em>$1</em>');
        safe = safe.replace(/\n/g, '<br>');
        return safe;
    }

    function renderizarModalIAPlanes() {
        var chatEl = document.getElementById('pl-ai-chat-body');
        var statusEl = document.getElementById('pl-ai-status');
        var btnSend = document.getElementById('pl-ai-btn-send');
        var btnGen = document.getElementById('pl-ai-btn-generate');
        var keyAlert = document.getElementById('pl-ai-key-alert');
        var puntosBox = document.getElementById('pl-ai-puntos-wrap');
        var btnBorr = document.getElementById('pl-ai-btn-save-draft-exit');
        var metaGrid = document.getElementById('pl-ai-meta-grid');
        var metaSum = document.getElementById('pl-ai-meta-summary');
        var metaChev = document.getElementById('pl-ai-meta-chevron');
        var advisorBar = document.getElementById('pl-ai-advisor-bar');
        var autoChk = document.getElementById('pl-ai-auto-update-chk');
        var inputEl = document.getElementById('pl-ai-input');

        var cfg = obtenerEndpointYKeyGeminiPlanes();
        var isEdit = PLANES_UI.aiMode === 'edit';
        if (keyAlert) keyAlert.style.display = cfg.key ? 'none' : 'flex';
        if (btnBorr) btnBorr.style.display = isEdit ? 'none' : 'inline-flex';
        if (advisorBar) advisorBar.style.display = isEdit ? 'flex' : 'none';
        if (autoChk) autoChk.checked = !!PLANES_UI.aiAutoUpdate;
        if (btnSend) btnSend.textContent = isEdit ? '💬 Consultar' : '💬 Afinar';
        if (btnGen) btnGen.textContent = isEdit ? '⚡ Reestructurar' : '⚡ Generar Plan';
        if (inputEl) {
            inputEl.placeholder = isEdit
                ? 'Cuéntame qué pasó, un imprevisto o un cambio de estrategia (ej: necesito hacer todo presencial un solo día)...'
                : 'Cuéntame tu meta, recursos, tiempo diario o responde las preguntas de la IA...';
        }

        if (metaGrid) metaGrid.style.display = PLANES_UI.aiMetaExpanded ? 'grid' : 'none';
        if (metaChev) metaChev.textContent = PLANES_UI.aiMetaExpanded ? '▴' : '▾';
        if (metaSum) {
            var iniVal = (document.getElementById('pl-ai-fecha-inicio') || {}).value || '';
            var finVal = (document.getElementById('pl-ai-fecha-fin') || {}).value || '';
            var titVal = ((document.getElementById('pl-ai-borrador-titulo') || {}).value || '').trim();
            metaSum.textContent = '⚙️ ' + (titVal ? titVal.slice(0, 28) + (titVal.length > 28 ? '…' : '') : 'Datos y fechas') + (iniVal ? (' · ' + iniVal + (finVal ? ' → ' + finVal : '')) : '');
        }

        // Renderizar caja de puntos recolectados
        if (puntosBox) {
            var pts = PLANES_UI.aiPuntos || [];
            puntosBox.innerHTML = `
                <div class="pl-puntos-header" onclick="togglePanelPuntosIA()">
                    <span>📌 Puntos a tomar en cuenta <strong>(${pts.length})</strong></span>
                    <span>${PLANES_UI.aiPuntosExpanded ? '▴' : '▾'}</span>
                </div>
                ${PLANES_UI.aiPuntosExpanded ? `
                    <div class="pl-puntos-body">
                        <div class="pl-puntos-chips">
                            ${pts.length === 0
                                ? '<span class="pl-puntos-empty">Se irán recolectando automáticamente mientras hablas con la IA (o agrégalos abajo).</span>'
                                : pts.map(function(pt, i) {
                                    return '<span class="pl-punto-chip">' + escPl(pt) + '<button type="button" onclick="quitarPuntoBorrador(' + i + ')" title="Quitar">&times;</button></span>';
                                }).join('')
                            }
                        </div>
                        <div class="pl-punto-add-row">
                            <input type="text" id="pl-ai-punto-input" placeholder="+ Agregar punto manualmente (ej: Solo tengo 2h al día)..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); agregarPuntoManualBorrador(); }" />
                            <button type="button" class="pl-btn-ghost-sm" onclick="agregarPuntoManualBorrador()">+ Añadir</button>
                        </div>
                    </div>
                ` : ''}
            `;
        }

        if (chatEl) {
            var html = PLANES_UI.aiMessages.map(function(m) {
                var liveBadge = m.planUpdated ? (
                    '<div class="pl-ai-live-badge">' +
                        '<span>✅ Plan actualizado en tiempo real' + (m.planUpdateNote ? ' · ' + escPl(m.planUpdateNote) : '') + '</span>' +
                        '<button type="button" onclick="cerrarAsistenteIAPlanes(true)">👁️ Ver plan</button>' +
                    '</div>'
                ) : '';
                return '<div class="pl-ai-msg ' + (m.role === 'user' ? 'is-user' : 'is-ai') + '"><div class="pl-ai-bubble">' + formatearTextoChatPlanes(m.text) + liveBadge + '</div></div>';
            }).join('');

            if (PLANES_UI.aiLoading) {
                var loadTxt = (PLANES_UI.aiMode === 'edit')
                    ? '✦ Analizando tu situación y actualizando acciones futuras...'
                    : '✦ Analizando tus puntos y estructurando el diagrama...';
                html += '<div class="pl-ai-msg is-ai"><div class="pl-ai-bubble pl-ai-typing">' + loadTxt + '</div></div>';
            }

            if (PLANES_UI.aiGeneratedPlan) {
                var d = PLANES_UI.aiGeneratedPlan;
                var totalD = (d.phases || []).reduce(function(a, p) { return a + ((p.days && p.days.length) || 0); }, 0);
                html += `
                    <div class="pl-ai-preview-card">
                        <div class="pl-ai-preview-head">
                            <span>✅ Diagrama estructurado listo</span>
                            <span>${(d.phases || []).length} fases · ${totalD} días</span>
                        </div>
                        <h4>${escPl(d.title)}${d.highlight ? ': ' + escPl(d.highlight) : ''}</h4>
                        <p>${escPl(d.badge || '')}</p>
                        <div class="pl-ai-preview-phases">
                            ${(d.phases || []).map(function(p) {
                                return '<div class="pl-ai-preview-chip"><strong>F' + p.phaseNumber + '</strong> ' + escPl(p.title) + ' <span>(' + escPl(p.dateRange) + ')</span></div>';
                            }).join('')}
                        </div>
                        <button type="button" class="pl-btn-save-draft" onclick="aplicarBorradorIAPlan()">
                            🚀 ${PLANES_UI.aiMode === 'edit' ? 'Aplicar cambios al Plan' : 'Guardar y Abrir Diagrama de Flujo'}
                        </button>
                    </div>
                `;
            }

            chatEl.innerHTML = html;
            chatEl.scrollTop = chatEl.scrollHeight;
        }

        if (btnSend) btnSend.disabled = PLANES_UI.aiLoading;
        if (btnGen) btnGen.disabled = PLANES_UI.aiLoading;
        if (statusEl) statusEl.textContent = PLANES_UI.aiLoading ? 'Conectando con Gemini...' : '';
    }

    async function fetchConTimeoutPlanes(url, options, timeoutMs) {
        var controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var timer = null;
        if (controller) {
            options = Object.assign({}, options, { signal: controller.signal });
            timer = setTimeout(function() { controller.abort(); }, timeoutMs || 45000);
        }
        try {
            return await fetch(url, options);
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    async function llamarGeminiPlanes(systemInstruction, promptText, maxTokens) {
        var cfg = obtenerEndpointYKeyGeminiPlanes();
        if (!cfg.key) {
            throw new Error('Primero configura tu API Key gratuita de Google Gemini.');
        }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            throw new Error('Sin conexión a internet. Tu mensaje y puntos quedaron guardados.');
        }

        var modelosRaw = [cfg.modelo, 'gemini-2.5-flash', 'gemini-3.8-flash'];
        var modelosAProbar = [];
        modelosRaw.forEach(function(m) {
            if (m && modelosAProbar.indexOf(m) === -1) modelosAProbar.push(m);
        });

        var ultimoError = null;
        for (var i = 0; i < modelosAProbar.length; i++) {
            var mod = modelosAProbar[i];

            // 1) Intento principal: Gemini Interactions API (sin generation_config ni headers extra que rompen CORS)
            try {
                var bodyInter = {
                    model: mod,
                    system_instruction: systemInstruction,
                    input: promptText,
                    store: false
                };

                var resp = await fetchConTimeoutPlanes(cfg.endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': cfg.key
                    },
                    body: JSON.stringify(bodyInter)
                }, 45000);

                if (resp.ok) {
                    var json = await resp.json();
                    var texto = '';
                    if (typeof extraerTextoDeInteractionJson === 'function') {
                        texto = extraerTextoDeInteractionJson(json);
                    } else if (json && Array.isArray(json.outputs)) {
                        var out = [];
                        json.outputs.forEach(function(o) {
                            if (o && typeof o.text === 'string') out.push(o.text);
                            else if (o && Array.isArray(o.parts)) {
                                o.parts.forEach(function(pt) { if (pt && pt.text) out.push(pt.text); });
                            }
                        });
                        texto = out.join('\n').trim();
                    }
                    if (texto) return texto;
                } else {
                    var errTxt = '';
                    try { errTxt = await resp.text(); } catch (e) {}
                    var msgErr = (typeof formatearErrorGeminiIA === 'function')
                        ? formatearErrorGeminiIA(resp.status, errTxt, mod)
                        : ('Error Gemini (' + resp.status + '): ' + errTxt.slice(0, 180));
                    ultimoError = new Error(msgErr);
                }
            } catch (netErr1) {
                ultimoError = netErr1;
            }

            // 2) Fallback automático: Gemini generateContent API (muy estable en móvil y sin preflight extra)
            try {
                var gcUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(mod) + ':generateContent?key=' + encodeURIComponent(cfg.key);
                var gcBody = {
                    systemInstruction: { parts: [{ text: systemInstruction }] },
                    contents: [{ role: 'user', parts: [{ text: promptText }] }],
                    generationConfig: {
                        temperature: 0.35,
                        maxOutputTokens: maxTokens || 4096
                    }
                };
                var gcResp = await fetchConTimeoutPlanes(gcUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(gcBody)
                }, 45000);

                if (gcResp.ok) {
                    var gcJson = await gcResp.json();
                    var gcText = '';
                    if (gcJson && Array.isArray(gcJson.candidates) && gcJson.candidates[0] && gcJson.candidates[0].content && Array.isArray(gcJson.candidates[0].content.parts)) {
                        gcText = gcJson.candidates[0].content.parts.map(function(pt) { return pt.text || ''; }).join('\n').trim();
                    }
                    if (gcText) return gcText;
                } else {
                    var gcErrTxt = '';
                    try { gcErrTxt = await gcResp.text(); } catch (e) {}
                    var gcMsg = (typeof formatearErrorGeminiIA === 'function')
                        ? formatearErrorGeminiIA(gcResp.status, gcErrTxt, mod)
                        : ('Error Gemini (' + gcResp.status + '): ' + gcErrTxt.slice(0, 180));
                    ultimoError = new Error(gcMsg);
                }
            } catch (netErr2) {
                ultimoError = netErr2;
            }
        }
        throw ultimoError || new Error('No se recibió respuesta de Gemini. Verifica tu conexión o tu API Key.');
    }

    function construirResumenConversacionIA() {
        var tit = (document.getElementById('pl-ai-borrador-titulo') || {}).value || '';
        var cat = (document.getElementById('pl-ai-categoria') || {}).value || 'general';
        var ini = (document.getElementById('pl-ai-fecha-inicio') || {}).value || hoyISOPlanes();
        var fin = (document.getElementById('pl-ai-fecha-fin') || {}).value || '';
        var dIni = parseISOFechaLocal(ini);
        var dFin = parseISOFechaLocal(fin);
        var diasCalc = (dIni && dFin && dFin >= dIni) ? (Math.round((dFin - dIni) / 86400000) + 1) : null;

        var ctx = 'Fecha de hoy: ' + hoyISOPlanes() + ' (' + obtenerDiaSemanaISO(hoyISOPlanes()) + ')\n';
        if (tit.trim()) ctx += 'Título del plan: ' + tit.trim() + '\n';
        ctx += 'Categoría: ' + obtenerInfoCategoriaPlan(cat).nombre + '\n';
        ctx += 'Fecha de inicio: ' + ini + ' (' + obtenerDiaSemanaISO(ini) + ')\n';
        if (fin) ctx += 'Fecha límite: ' + fin + ' (' + obtenerDiaSemanaISO(fin) + ')' + (diasCalc ? ' · ' + diasCalc + ' días calendario inclusive' : '') + '\n';

        // Calendario exacto con día de la semana para que el Consejero no agende bancos/oficinas en fin de semana
        if (dIni && diasCalc && diasCalc >= 1 && diasCalc <= 35) {
            var calLines = [];
            for (var ci = 0; ci < diasCalc; ci++) {
                var cd = sumarDiasFecha(dIni, ci);
                var cIso = formatearFechaISO(cd);
                calLines.push('Día ' + (ci + 1) + ': ' + cIso + ' (' + obtenerDiaSemanaISO(cIso) + ')');
            }
            ctx += '\nCALENDARIO REAL DEL PLAN:\n' + calLines.join('\n') + '\n';
        }

        if (PLANES_UI.aiPuntos.length > 0) {
            ctx += '\nPUNTOS A TOMAR EN CUENTA (REGLAS OBLIGATORIAS DEL USUARIO):\n- ' + PLANES_UI.aiPuntos.join('\n- ') + '\n';
        }

        // Memoria cruzada: otros planes activos del usuario para no chocar compromisos
        var planActualRef = (PLANES_UI.aiMode === 'edit') ? obtenerPlanActivo() : null;
        var otrosPlanes = (APP_STATE.planes || []).filter(function(p) {
            return p && (!planActualRef || p.id !== planActualRef.id);
        });
        if (otrosPlanes.length > 0) {
            ctx += '\nOTROS PLANES ACTIVOS DEL USUARIO (REFERENCIA PARA RECORDAR SU CARGA):\n';
            otrosPlanes.slice(0, 5).forEach(function(op) {
                var stOp = getPlanGlobalStats(op);
                ctx += '- "' + op.title + '" (' + (op.startDate || '?') + ' a ' + (op.endDate || '?') + ', ' + stOp.pct + '% completado)\n';
            });
        }

        if (PLANES_UI.aiMode === 'edit') {
            var planActual = planActualRef;
            if (planActual) {
                var cDays = planActual.completedDays || {};
                var cActs = planActual.completedActions || {};
                var fasesConEstado = (planActual.phases || []).map(function(ph) {
                    return {
                        id: ph.id,
                        phaseNumber: ph.phaseNumber,
                        title: limpiarPrefijoFaseTitulo(ph.title),
                        shortSummary: ph.shortSummary,
                        measurableGoal: ph.measurableGoal,
                        accent: ph.accent,
                        tips: ph.tips,
                        actions: (ph.actions || []).map(function(a) {
                            return {
                                id: a.id,
                                text: a.text,
                                estado: cActs[a.id] ? 'COMPLETADA' : 'PENDIENTE'
                            };
                        }),
                        days: (ph.days || []).map(function(dy) {
                            return {
                                id: dy.id,
                                dayNum: dy.dayNum,
                                date: dy.date,
                                diaSemana: dy.dateISO ? obtenerDiaSemanaISO(dy.dateISO) : '',
                                task: dy.task,
                                estado: cDays[dy.id] ? 'COMPLETADO' : 'PENDIENTE'
                            };
                        })
                    };
                });
                ctx += '\nPLAN ACTIVO EN CURSO (CON PROGRESO REAL DEL USUARIO):\n' + JSON.stringify({
                    title: planActual.title,
                    subtitle: planActual.subtitle,
                    startDate: planActual.startDate,
                    endDate: planActual.endDate,
                    rulesTitle: planActual.rulesTitle,
                    rules: planActual.rules,
                    phases: fasesConEstado,
                    bonusPhase: planActual.bonusPhase || null
                }) + '\n';
            }
        }

        ctx += '\nCONVERSACIÓN RECIENTE:\n';
        var ultimosMsgs = PLANES_UI.aiMessages.slice(-16);
        ultimosMsgs.forEach(function(m) {
            ctx += (m.role === 'user' ? 'USUARIO: ' : 'CONSEJERO: ') + m.text + '\n';
        });
        return ctx;
    }

    function normalizarTextoMatchPlan(t) {
        return String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
    }

    function preservarProgresoCompletadoEnPlan(planBase, nuevoPlan) {
        if (!planBase || !nuevoPlan) return;
        var prevDaysMap = planBase.completedDays || {};
        var prevActsMap = planBase.completedActions || {};

        // Recolectar textos normalizados que ya estaban completados
        var completedDayTexts = {};
        var completedActTexts = {};
        (planBase.phases || []).forEach(function(ph) {
            (ph.days || []).forEach(function(d) {
                if (prevDaysMap[d.id]) completedDayTexts[normalizarTextoMatchPlan(d.task)] = true;
            });
            (ph.actions || []).forEach(function(a) {
                if (prevActsMap[a.id]) completedActTexts[normalizarTextoMatchPlan(a.text)] = true;
            });
        });

        var newCompletedDays = {};
        var newCompletedActs = {};

        (nuevoPlan.phases || []).forEach(function(ph) {
            (ph.days || []).forEach(function(d) {
                if ((d.id && prevDaysMap[d.id]) || completedDayTexts[normalizarTextoMatchPlan(d.task)]) {
                    newCompletedDays[d.id] = true;
                }
            });
            (ph.actions || []).forEach(function(a) {
                if ((a.id && prevActsMap[a.id]) || completedActTexts[normalizarTextoMatchPlan(a.text)]) {
                    newCompletedActs[a.id] = true;
                }
            });
        });

        nuevoPlan.completedDays = newCompletedDays;
        nuevoPlan.completedActions = newCompletedActs;
    }

    function construirPlanNormalizadoDesdeJson(parsed, planBase, dIni, diasObjetivo, cat) {
        var phasesNorm = parsed.phases.map(function(p, i) {
            var pid = (p && p.id && typeof p.id === 'string') ? p.id : ('fase-' + (i + 1));
            return {
                id: pid,
                phaseNumber: i + 1,
                title: limpiarPrefijoFaseTitulo(p.title) || ('Etapa ' + (i + 1)),
                shortSummary: String(p.shortSummary || '').trim(),
                measurableGoal: String(p.measurableGoal || '').trim(),
                accent: p.accent || (i === parsed.phases.length - 1 ? 'emerald' : 'blue'),
                actions: (Array.isArray(p.actions) ? p.actions : []).map(function(a, ai) {
                    var aid = (a && typeof a === 'object' && a.id) ? String(a.id) : (pid + '-a' + (ai + 1));
                    var atxt = typeof a === 'string' ? a : String((a && a.text) || '');
                    return { id: aid, text: atxt };
                }).filter(function(a) { return a.text.trim(); }),
                tips: String(p.tips || '').trim(),
                days: (Array.isArray(p.days) ? p.days : []).map(function(dy) {
                    if (typeof dy === 'string') return { task: dy };
                    return {
                        id: (dy && dy.id) ? String(dy.id) : undefined,
                        task: String((dy && dy.task) || 'Avance programado')
                    };
                }).filter(function(d) { return d.task.trim(); })
            };
        });

        if (diasObjetivo && diasObjetivo > 0) {
            ajustarDiasAlObjetivo(phasesNorm, diasObjetivo);
        }

        var totalDiasFinal = phasesNorm.reduce(function(acc, ph) { return acc + ((ph.days && ph.days.length) || 0); }, 0);
        var nuevoPlan = {
            id: planBase ? planBase.id : genIdPlan('plan'),
            category: cat || (planBase ? planBase.category : 'general'),
            title: String(parsed.title || (planBase && planBase.title) || (document.getElementById('pl-ai-borrador-titulo') || {}).value || 'Nuevo Plan Estratégico').trim(),
            highlight: totalDiasFinal + (totalDiasFinal === 1 ? ' Día' : ' Días'),
            subtitle: String(parsed.subtitle || (planBase && planBase.subtitle) || '').trim(),
            startDate: formatearFechaISO(dIni),
            rulesTitle: String(parsed.rulesTitle || (planBase && planBase.rulesTitle) || 'Reglas de Oro').trim(),
            rules: Array.isArray(parsed.rules) && parsed.rules.length > 0 ? parsed.rules : (planBase && Array.isArray(planBase.rules) ? planBase.rules : []),
            phases: phasesNorm,
            bonusPhase: (parsed.bonusPhase && parsed.bonusPhase.title) ? {
                id: 'post-meta',
                phaseNumber: 'BONUS',
                dateRange: String(parsed.bonusPhase.dateRange || 'Post-Meta'),
                daysLabel: 'Post-Meta',
                title: String(parsed.bonusPhase.title),
                shortSummary: String(parsed.bonusPhase.shortSummary || ''),
                measurableGoal: String(parsed.bonusPhase.measurableGoal || ''),
                footerTag: String(parsed.bonusPhase.footerTag || '✨ Continuidad'),
                accent: 'violet',
                actions: (Array.isArray(parsed.bonusPhase.actions) ? parsed.bonusPhase.actions : []).map(function(a, ai) {
                    return { id: 'fb-a' + (ai + 1), text: typeof a === 'string' ? a : String((a && a.text) || '') };
                }),
                tips: String(parsed.bonusPhase.tips || ''),
                days: []
            } : (planBase ? (planBase.bonusPhase || null) : null),
            puntosClave: (PLANES_UI.aiPuntos || []).slice(),
            consejeroHistorial: (PLANES_UI.aiMessages || []).slice(-40),
            completedDays: {},
            completedActions: {},
            createdAt: planBase ? (planBase.createdAt || Date.now()) : Date.now(),
            updatedAt: Date.now()
        };

        normalizarYRecalcularFechasPlan(nuevoPlan, nuevoPlan.startDate);
        if (planBase) {
            preservarProgresoCompletadoEnPlan(planBase, nuevoPlan);
        }
        return nuevoPlan;
    }

    function aplicarActualizacionDirectaConsejero(parsedPlan) {
        if (!parsedPlan || !Array.isArray(parsedPlan.phases) || parsedPlan.phases.length === 0) return null;
        var planBase = obtenerPlanActivo();
        if (!planBase) return null;

        var ini = (document.getElementById('pl-ai-fecha-inicio') || {}).value || planBase.startDate || hoyISOPlanes();
        var fin = (document.getElementById('pl-ai-fecha-fin') || {}).value || planBase.endDate || '';
        var cat = (document.getElementById('pl-ai-categoria') || {}).value || planBase.category || 'general';
        var dIni = parseISOFechaLocal(ini) || parseISOFechaLocal(hoyISOPlanes());
        var dFin = parseISOFechaLocal(fin);
        var diasCalc = (dIni && dFin && dFin >= dIni) ? (Math.round((dFin - dIni) / 86400000) + 1) : null;
        var diasParsed = parsedPlan.phases.reduce(function(acc, p) { return acc + (Array.isArray(p.days) ? p.days.length : 0); }, 0);
        var diasObj = (diasParsed >= 1 && diasParsed <= 60) ? diasParsed : (diasCalc || 7);

        var actualizado = construirPlanNormalizadoDesdeJson(parsedPlan, planBase, dIni, diasObj, cat);
        var idx = APP_STATE.planes.findIndex(function(p) { return p && p.id === planBase.id; });
        if (idx !== -1) {
            APP_STATE.planes[idx] = actualizado;
        }
        // Actualizar fecha límite en los inputs si cambió la duración
        var finEl = document.getElementById('pl-ai-fecha-fin');
        if (finEl && actualizado.endDate) finEl.value = actualizado.endDate;

        guardarPlanes();
        renderizarVistaPlanes();
        return actualizado;
    }

    function extraerYGuardarPuntosDeRespuesta(rawResp) {
        var textoLimpio = String(rawResp || '');
        var match = textoLimpio.match(/\[PUNTOS\]([\s\S]*?)\[\/PUNTOS\]/i);
        if (match && match[1]) {
            var lineas = match[1].split('\n').map(function(l) {
                return l.replace(/^[\s\-•*0-9.)]+/, '').trim();
            }).filter(function(l) { return l.length > 2; });
            lineas.forEach(function(pt) {
                var ya = PLANES_UI.aiPuntos.some(function(ex) {
                    return ex.toLowerCase() === pt.toLowerCase();
                });
                if (!ya) PLANES_UI.aiPuntos.push(pt);
            });
            textoLimpio = textoLimpio.replace(match[0], '').trim();
        }
        return textoLimpio;
    }

    function extraerBloquePlanActualizado(rawResp) {
        var texto = String(rawResp || '');
        var match = texto.match(/\[PLAN_ACTUALIZADO\]([\s\S]*?)\[\/PLAN_ACTUALIZADO\]/i);
        if (!match || !match[1]) return { texto: texto, parsedPlan: null };
        var parsed = repararYParsearJsonPlan(match[1]);
        var limpio = texto.replace(match[0], '').trim();
        return { texto: limpio, parsedPlan: parsed };
    }

    async function enviarMensajeIAPlanes() {
        var inputEl = document.getElementById('pl-ai-input');
        var texto = inputEl ? inputEl.value.trim() : '';
        if (!texto || PLANES_UI.aiLoading) return;

        PLANES_UI.aiMessages.push({ role: 'user', text: texto });
        if (inputEl) inputEl.value = '';
        PLANES_UI.aiLoading = true;
        sincronizarBorradorActualEnEstado();
        renderizarModalIAPlanes();

        var isEdit = PLANES_UI.aiMode === 'edit' && !!obtenerPlanActivo();
        var sys = '';
        var maxTok = 1024;

        if (isEdit) {
            maxTok = PLANES_UI.aiAutoUpdate ? 6144 : 1536;
            sys = 'Eres el Consejero Estratégico en Tiempo Real de Sistema Monarca. ' +
                'Acompañas al usuario mientras ejecuta su plan activo, escuchas lo que está sucediendo (obstáculos, cambios de horario, bloqueos, avances) y adaptas la estrategia con precisión.\n' +
                'Formato de respuesta OBLIGATORIO:\n' +
                '1) Responde como consejero claro y directo (máx 130 palabras): valida lo que pasó, dale el mejor consejo práctico y explica qué se ajustó en las acciones futuras.\n' +
                '2) Agrega SIEMPRE un bloque con los puntos nuevos, restricciones o reglas que el usuario acaba de revelar (ej: "No permite videollamada en BDV, requiere ir presencial", "Agrupar todas las diligencias presenciales en un solo día específico"):\n' +
                '[PUNTOS]\n- Punto concreto 1\n- Punto concreto 2\n[/PUNTOS]\n';

            if (PLANES_UI.aiAutoUpdate) {
                sys += '3) SI la situación del usuario requiere modificar, reagrupar o reprogramar fases, acciones o días futuros del plan, agrega AL FINAL el bloque con el JSON completo actualizado del plan:\n' +
                    '[PLAN_ACTUALIZADO]\n{"title":"...","subtitle":"...","phases":[{"id":"fase-1","title":"Título sin prefijo Fase N","shortSummary":"...","measurableGoal":"...","accent":"blue","actions":[{"id":"fase-1-a1","text":"..."}],"tips":"...","days":[{"id":"d1","task":"..."}]}]}\n[/PLAN_ACTUALIZADO]\n' +
                    'REGLAS CRÍTICAS DE PRECISIÓN AL EDITAR EL PLAN:\n' +
                    '- CONSERVA INTACTOS únicamente los días y acciones marcados como "estado":"COMPLETADO" o "COMPLETADA".\n' +
                    '- ELIMINA O REEMPLAZA CUALQUIER CONTRADICCIÓN en subtítulos, resúmenes, acciones PENDIENTES, días PENDIENTES y tips: si el usuario dijo que algo falló o no aplica (ej. videollamada, llamada que ya falló), NO dejes esa tarea en ningún día ni acción pendiente; reemplázala por el paso real que sí corresponde.\n' +
                    '- Si el usuario pide agrupar diligencias/salidas en un SOLO día específico, mueve TODAS las tareas presenciales de cualquier otro día hacia ese único día hábil (Lunes-Viernes) y deja los demás días estrictamente con trámites digitales/preparatorios.\n' +
                    '- SINCRONIZA ACCIONES Y DÍAS: las `actions` de cada fase deben corresponder con precisión a los `days` de esa misma fase en orden lógico, sin tareas huérfanas ni pasos contradictorios.\n' +
                    '- RESPETA EL CALENDARIO REAL: nunca programes visitas a bancos/oficinas en Sábado o Domingo.\n' +
                    '- NO pongas "Fase 1:" dentro de `title` (la interfaz ya muestra el número de fase).\n' +
                    '- Mantén tareas concretas y cortas (máx 16 palabras por día) y JSON válido sin saltos de línea dentro de strings.\n' +
                    '- Si el usuario solo hace una pregunta rápida sin pedir ni requerir cambios al plan, puedes omitir [PLAN_ACTUALIZADO].';
            }
        } else {
            sys = 'Eres el Arquitecto Estratégico de Planes de Sistema Monarca. ' +
                'Tu objetivo es entrevistar al usuario para que NO se le escape ningún detalle antes de generar el diagrama de flujo.\n' +
                'Formato de respuesta OBLIGATORIO:\n' +
                '1) Responde en máximo 110 palabras: resume brevemente lo entendido y haz 2 a 4 preguntas muy concretas sobre lo que falta definir (tiempo diario, recursos, restricciones, entregables o presupuesto).\n' +
                '2) Al final de tu respuesta, agrega SIEMPRE un bloque con los puntos nuevos concretos que el usuario acaba de aportar (1 punto corto por línea, máximo 5 puntos nuevos):\n' +
                '[PUNTOS]\n- Punto concreto 1\n- Punto concreto 2\n[/PUNTOS]';
        }

        try {
            var resp = await llamarGeminiPlanes(sys, construirResumenConversacionIA(), maxTok);
            var extrPlan = extraerBloquePlanActualizado(resp);
            var visible = extraerYGuardarPuntosDeRespuesta(extrPlan.texto);

            // Si la IA no devolvió el bloque [PUNTOS], guardar un resumen corto del aporte del usuario
            if (resp.indexOf('[PUNTOS]') === -1 && texto.length >= 6) {
                var resumenLocal = texto.replace(/\s+/g, ' ').trim().slice(0, 95);
                var yaExiste = PLANES_UI.aiPuntos.some(function(p) { return p.toLowerCase() === resumenLocal.toLowerCase(); });
                if (!yaExiste) PLANES_UI.aiPuntos.push(resumenLocal);
            }

            var planActualizado = null;
            if (isEdit && extrPlan.parsedPlan) {
                planActualizado = aplicarActualizacionDirectaConsejero(extrPlan.parsedPlan);
            }

            var msgObj = {
                role: 'assistant',
                text: visible || (planActualizado ? 'Listo, actualicé tu plan con los nuevos puntos clave.' : 'Anotado en tus puntos clave.')
            };
            if (planActualizado) {
                var totalDUp = (planActualizado.phases || []).reduce(function(a, p) { return a + ((p.days && p.days.length) || 0); }, 0);
                msgObj.planUpdated = true;
                msgObj.planUpdateNote = (planActualizado.phases || []).length + ' fases · ' + totalDUp + ' días';
                if (typeof mostrarToastMonarca === 'function') {
                    mostrarToastMonarca('⚡ Plan actualizado en tiempo real por tu Asistente IA');
                }
            }
            PLANES_UI.aiMessages.push(msgObj);
        } catch (err) {
            var fallbackPt = texto.replace(/\s+/g, ' ').trim().slice(0, 95);
            if (fallbackPt && !PLANES_UI.aiPuntos.some(function(p) { return p.toLowerCase() === fallbackPt.toLowerCase(); })) {
                PLANES_UI.aiPuntos.push(fallbackPt);
            }
            var destinoTxt = isEdit ? 'los **Puntos a tomar en cuenta** de este plan' : '**Borradores** y en los **Puntos a tomar en cuenta**';
            PLANES_UI.aiMessages.push({
                role: 'assistant',
                text: '⚠️ ' + (err && err.message ? err.message : 'Error de conexión con Gemini.') + '\n\nTu aporte quedó guardado en ' + destinoTxt + '.'
            });
        } finally {
            PLANES_UI.aiLoading = false;
            sincronizarBorradorActualEnEstado();
            renderizarModalIAPlanes();
        }
    }

    function repararYParsearJsonPlan(rawText) {
        if (!rawText) return null;
        var s = String(rawText).trim();
        var fenceMatch = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
        if (fenceMatch && fenceMatch[1]) s = fenceMatch[1].trim();
        var firstBrace = s.indexOf('{');
        var lastBrace = s.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            s = s.slice(firstBrace, lastBrace + 1);
        }
        // Limpiar comas sobrantes antes de } o ]
        s = s.replace(/,\s*([}\]])/g, '$1');
        try {
            return JSON.parse(s);
        } catch (e1) {
            // Intentar reparar saltos de línea no escapados dentro de comillas
            var fixed = s.replace(/\r?\n/g, ' ');
            fixed = fixed.replace(/,\s*([}\]])/g, '$1');
            try {
                return JSON.parse(fixed);
            } catch (e2) {
                return null;
            }
        }
    }

    function ajustarDiasAlObjetivo(phases, diasObjetivo) {
        if (!Array.isArray(phases) || phases.length === 0) return phases;
        // Asegurar que cada fase tenga al menos 1 día
        phases.forEach(function(p) {
            if (!Array.isArray(p.days) || p.days.length === 0) {
                p.days = [{ task: 'Ejecutar acciones clave de ' + (p.title || 'esta fase') }];
            }
        });

        var totalActual = phases.reduce(function(acc, p) { return acc + p.days.length; }, 0);
        if (totalActual === diasObjetivo) return phases;

        // Si faltan días, distribuirlos proporcionalmente en las fases centrales
        var guard = 0;
        while (totalActual < diasObjetivo && guard < 120) {
            guard++;
            var idxTarget = phases.length > 2 ? (guard % (phases.length - 1)) : 0;
            var ph = phases[idxTarget];
            var baseTask = (ph.actions && ph.actions[0] && ph.actions[0].text)
                ? ('Avance: ' + ph.actions[0].text)
                : ('Continuar ejecución de ' + ph.title);
            ph.days.push({ task: baseTask });
            totalActual++;
        }

        // Si sobran días, recortar desde las fases con más días (manteniendo al menos 1 día por fase)
        guard = 0;
        while (totalActual > diasObjetivo && guard < 120) {
            guard++;
            var maxIdx = -1;
            var maxLen = 1;
            for (var i = 0; i < phases.length; i++) {
                if (phases[i].days.length > maxLen) {
                    maxLen = phases[i].days.length;
                    maxIdx = i;
                }
            }
            if (maxIdx === -1) break;
            phases[maxIdx].days.pop();
            totalActual--;
        }
        return phases;
    }

    async function generarPlanConIA() {
        if (PLANES_UI.aiLoading) return;
        var inputEl = document.getElementById('pl-ai-input');
        var textoExtra = inputEl ? inputEl.value.trim() : '';
        if (textoExtra) {
            PLANES_UI.aiMessages.push({ role: 'user', text: textoExtra });
            if (inputEl) inputEl.value = '';
        }

        var hayInfo = PLANES_UI.aiMessages.some(function(m) { return m.role === 'user'; }) ||
            PLANES_UI.aiPuntos.length > 0 ||
            ((document.getElementById('pl-ai-borrador-titulo') || {}).value || '').trim().length > 0;

        if (!hayInfo && PLANES_UI.aiMode === 'create') {
            alert('Escribe primero de qué trata tu plan o agrega algunos puntos clave.');
            return;
        }

        PLANES_UI.aiLoading = true;
        PLANES_UI.aiGeneratedPlan = null;
        sincronizarBorradorActualEnEstado();
        renderizarModalIAPlanes();

        var ini = (document.getElementById('pl-ai-fecha-inicio') || {}).value || hoyISOPlanes();
        var fin = (document.getElementById('pl-ai-fecha-fin') || {}).value || '';
        var cat = (document.getElementById('pl-ai-categoria') || {}).value || 'general';
        var dIni = parseISOFechaLocal(ini) || parseISOFechaLocal(hoyISOPlanes());
        var dFin = parseISOFechaLocal(fin);
        var diasObjetivo = (dIni && dFin && dFin >= dIni) ? (Math.round((dFin - dIni) / 86400000) + 1) : 14;
        if (diasObjetivo < 1) diasObjetivo = 7;
        if (diasObjetivo > 60) diasObjetivo = 60;

        var sys = 'Eres un Arquitecto Estratégico que responde EXCLUSIVAMENTE con JSON válido (sin markdown ni texto extra).\n' +
            'Construye un plan completo integrando TODOS los puntos clave recolectados del usuario.\n' +
            'Estructura EXACTA:\n' +
            '{"title":"Nombre claro","subtitle":"Meta principal y alcance","rulesTitle":"Reglas de Oro","rules":[{"icon":"🎯","title":"Regla","accent":"blue","items":["Item 1","Item 2"]}],"phases":[{"title":"Fase","shortSummary":"Resumen corto","measurableGoal":"Entregable medible","accent":"blue","actions":["Acción 1","Acción 2","Acción 3"],"tips":"Consejo práctico","days":["Tarea día 1","Tarea día 2"]}],"bonusPhase":{"title":"Post-Meta","shortSummary":"Siguiente etapa","measurableGoal":"Escalado","footerTag":"✨ Siguiente nivel","actions":["Paso 1","Paso 2"],"tips":"Consejo"}}\n' +
            'REGLAS ESTRICTAS:\n' +
            '1) Usa entre 3 y 7 fases lógicas. Penúltima fase con accent "amber", última fase con accent "emerald".\n' +
            '2) En `days` devuelve un arreglo de strings cortos (máx 14 palabras por día) cuya suma TOTAL en todas las fases sea EXACTAMENTE ' + diasObjetivo + ' días.\n' +
            '3) Incluye 2 a 4 reglas de oro muy útiles en `rules`. NO incluyas "Fase 1:" dentro de `title`.\n' +
            '4) Respeta el CALENDARIO REAL (Lunes-Viernes para bancos/oficinas; fines de semana solo tareas digitales o en casa) y asegúrate de que las `actions` de cada fase coincidan exactamente con sus `days` sin contradicciones.\n' +
            '5) NO incluyas saltos de línea dentro de strings JSON ni comentarios.' +
            (PLANES_UI.aiMode === 'edit' ? '\n6) En el PLAN ACTIVO EN CURSO, CONSERVA INTACTOS solo los días/acciones COMPLETADOS y ELIMINA o REEMPLAZA toda tarea, acción, subtítulo o tip PENDIENTE que contradiga los PUNTOS A TOMAR EN CUENTA (por ejemplo, métodos descartados o salidas duplicadas en días distintos).' : '');

        try {
            var raw = await llamarGeminiPlanes(sys, construirResumenConversacionIA() + '\n\nDEVUELVE AHORA SOLO EL JSON DEL PLAN DE ' + diasObjetivo + ' DÍAS.', 8192);
            var parsed = repararYParsearJsonPlan(raw);

            if (!parsed || !Array.isArray(parsed.phases) || parsed.phases.length === 0) {
                throw new Error('La respuesta de la IA llegó incompleta. Intenta de nuevo o acorta el rango de días.');
            }

            var planBase = (PLANES_UI.aiMode === 'edit' && obtenerPlanActivo()) ? obtenerPlanActivo() : null;
            var nuevoPlan = construirPlanNormalizadoDesdeJson(parsed, planBase, dIni, diasObjetivo, cat);
            PLANES_UI.aiGeneratedPlan = nuevoPlan;
            PLANES_UI.aiMessages.push({
                role: 'assistant',
                text: '¡Listo! Armé **"' + nuevoPlan.title + '"** con **' + nuevoPlan.phases.length + ' fases** y **' + diasObjetivo + ' días exactos** integrando tus puntos clave' + (planBase ? ' y conservando tu progreso completado' : '') + '. Pulsa el botón verde abajo para aplicarlo.'
            });
        } catch (err) {
            PLANES_UI.aiMessages.push({
                role: 'assistant',
                text: '⚠️ ' + (err && err.message ? err.message : 'Error generando el plan.') + '\n\nNo te preocupes: tu borrador y tus puntos clave siguen a salvo en **📝 Borradores**.'
            });
        } finally {
            PLANES_UI.aiLoading = false;
            sincronizarBorradorActualEnEstado();
            renderizarModalIAPlanes();
        }
    }

    function aplicarBorradorIAPlan() {
        if (!PLANES_UI.aiGeneratedPlan) return;
        asegurarEstadoPlanes();
        var planListo = PLANES_UI.aiGeneratedPlan;
        planListo.puntosClave = (PLANES_UI.aiPuntos || []).slice();
        planListo.consejeroHistorial = (PLANES_UI.aiMessages || []).slice(-40);

        var idxExist = APP_STATE.planes.findIndex(function(p) { return p && p.id === planListo.id; });
        if (idxExist !== -1) {
            APP_STATE.planes[idxExist] = planListo;
        } else {
            APP_STATE.planes.unshift(planListo);
        }

        // Si provenía de un borrador, eliminarlo de Borradores porque ya se publicó
        if (PLANES_UI.aiDraftId) {
            var dId = PLANES_UI.aiDraftId;
            PLANES_UI.aiDraftId = null;
            if (typeof registrarEliminado === 'function') registrarEliminado('planesBorradores', dId);
            APP_STATE.planesBorradores = APP_STATE.planesBorradores.filter(function(b) { return b && b.id !== dId; });
        }

        PLANES_UI.activePlanId = planListo.id;
        PLANES_UI.screen = 'detail';
        PLANES_UI.currentView = 'flow';
        PLANES_UI.phaseFilter = 'all';
        PLANES_UI.dayFilter = 'all';
        PLANES_UI.aiGeneratedPlan = null;

        guardarPlanes();
        cerrarAsistenteIAPlanes(true);
        cerrarDrawersPlanes();
        renderizarVistaPlanes();

        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('🗺️ Plan guardado en ' + obtenerInfoCategoriaPlan(planListo.category).nombre);
        }
    }

    // ==========================================================================
    // 11. CREACIÓN / EDICIÓN MANUAL
    // ==========================================================================

    function abrirModalPlanManual() {
        var titulo = prompt('Nombre del nuevo plan (ej: Lanzar Tienda Online):');
        if (!titulo || !titulo.trim()) return;
        var fechaIni = prompt('Fecha de inicio (AAAA-MM-DD):', hoyISOPlanes());
        if (!fechaIni || !parseISOFechaLocal(fechaIni)) fechaIni = hoyISOPlanes();
        var numDiasRaw = prompt('¿Cuántos días durará inicialmente? (ej: 14):', '14');
        var numDias = Math.max(1, Math.min(90, parseInt(numDiasRaw, 10) || 7));

        var daysArr = [];
        for (var i = 1; i <= numDias; i++) {
            daysArr.push({ task: 'Tarea del día ' + i + ' (toca "Editar esta fase" para personalizar)' });
        }

        var nuevo = {
            id: genIdPlan('plan'),
            category: (PLANES_UI.hubCategory && PLANES_UI.hubCategory !== 'todas') ? PLANES_UI.hubCategory : 'general',
            title: titulo.trim(),
            highlight: numDias + ' Días',
            subtitle: 'Plan creado manualmente · Puedes usar "✦ Ajustar con IA" en cualquier momento.',
            startDate: fechaIni.trim(),
            rulesTitle: 'Reglas de Oro',
            rules: [],
            phases: [{
                id: 'fase-1',
                phaseNumber: 1,
                title: 'Fase 1: Ejecución Inicial',
                shortSummary: 'Primer bloque de trabajo del plan.',
                measurableGoal: 'Completar la primera etapa del objetivo.',
                accent: 'blue',
                actions: [
                    { id: 'fase-1-a1', text: 'Definir entregable principal de esta fase.' },
                    { id: 'fase-1-a2', text: 'Ejecutar el plan diario sin interrupciones.' }
                ],
                tips: 'Usa "✦ Ajustar con IA" si quieres que la IA lo divida en varias fases estratégicas.',
                days: daysArr
            }],
            bonusPhase: null,
            completedDays: {},
            completedActions: {},
            createdAt: Date.now(),
            updatedAt: Date.now()
        };

        normalizarYRecalcularFechasPlan(nuevo, nuevo.startDate);
        asegurarEstadoPlanes();
        APP_STATE.planes.unshift(nuevo);
        PLANES_UI.activePlanId = nuevo.id;
        PLANES_UI.screen = 'detail';
        guardarPlanes();
        renderizarVistaPlanes();
    }

    function abrirModalEditarFasePlan(phaseId) {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        var modal = document.getElementById('modal-editar-fase-plan');
        if (!modal) return;

        var phase = phaseId ? (plan.phases || []).find(function(p) { return p && p.id === phaseId; }) : null;
        document.getElementById('pl-edit-fase-id').value = phase ? phase.id : '';
        document.getElementById('pl-edit-fase-modal-title').textContent = phase ? ('Editar Fase ' + phase.phaseNumber) : 'Nueva Fase Manual';
        document.getElementById('pl-edit-fase-titulo').value = phase ? (phase.title || '') : '';
        document.getElementById('pl-edit-fase-resumen').value = phase ? (phase.shortSummary || '') : '';
        document.getElementById('pl-edit-fase-meta').value = phase ? (phase.measurableGoal || '') : '';
        document.getElementById('pl-edit-fase-tip').value = phase ? (phase.tips || '') : '';
        document.getElementById('pl-edit-fase-accent').value = phase ? (phase.accent || 'blue') : 'blue';
        document.getElementById('pl-edit-fase-acciones').value = phase ? (phase.actions || []).map(function(a) { return a.text; }).join('\n') : '';
        document.getElementById('pl-edit-fase-dias').value = phase ? (phase.days || []).map(function(d) { return d.task; }).join('\n') : '';

        var btnDel = document.getElementById('pl-btn-eliminar-fase');
        if (btnDel) btnDel.style.display = (phase && plan.phases.length > 1) ? 'inline-flex' : 'none';

        modal.style.display = 'flex';
    }

    function cerrarModalEditarFasePlan() {
        var modal = document.getElementById('modal-editar-fase-plan');
        if (modal) modal.style.display = 'none';
    }

    function guardarFaseEditadaPlan() {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        var pid = document.getElementById('pl-edit-fase-id').value.trim();
        var titulo = document.getElementById('pl-edit-fase-titulo').value.trim();
        if (!titulo) { alert('Escribe un título para la fase.'); return; }

        var resumen = document.getElementById('pl-edit-fase-resumen').value.trim();
        var meta = document.getElementById('pl-edit-fase-meta').value.trim();
        var tip = document.getElementById('pl-edit-fase-tip').value.trim();
        var accent = document.getElementById('pl-edit-fase-accent').value || 'blue';
        var accLines = document.getElementById('pl-edit-fase-acciones').value.split('\n').map(function(s) { return s.trim(); }).filter(Boolean);
        var dayLines = document.getElementById('pl-edit-fase-dias').value.split('\n').map(function(s) { return s.trim(); }).filter(Boolean);

        var target = pid ? plan.phases.find(function(p) { return p && p.id === pid; }) : null;
        if (!target) {
            target = { id: genIdPlan('fase'), phaseNumber: plan.phases.length + 1, actions: [], days: [] };
            plan.phases.push(target);
        }

        target.title = titulo;
        target.shortSummary = resumen;
        target.measurableGoal = meta;
        target.tips = tip;
        target.accent = accent;
        target.actions = accLines.map(function(txt, idx) {
            var prev = target.actions && target.actions[idx];
            return { id: (prev && prev.id) ? prev.id : (target.id + '-a' + (idx + 1)), text: txt };
        });
        target.days = dayLines.map(function(txt, idx) {
            var prev = target.days && target.days[idx];
            return { id: (prev && prev.id) ? prev.id : genIdPlan('d'), task: txt };
        });

        normalizarYRecalcularFechasPlan(plan, plan.startDate);
        guardarPlanes();
        cerrarModalEditarFasePlan();
        renderizarVistaPlanes();
        if (PLANES_UI.activeDrawerPhaseId === target.id) abrirPhaseDrawerPlanes(target.id);
    }

    function eliminarFaseEditadaPlan() {
        var plan = obtenerPlanActivo();
        if (!plan || plan.phases.length <= 1) return;
        var pid = document.getElementById('pl-edit-fase-id').value.trim();
        if (!pid || !confirm('¿Eliminar esta fase del plan?')) return;
        plan.phases = plan.phases.filter(function(p) { return p && p.id !== pid; });
        normalizarYRecalcularFechasPlan(plan, plan.startDate);
        guardarPlanes();
        cerrarModalEditarFasePlan();
        cerrarDrawersPlanes();
        renderizarVistaPlanes();
    }

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            var vista = document.getElementById('vista-planes');
            if (vista && vista.classList.contains('active')) {
                cerrarDrawersPlanes();
                cerrarModalEditarFasePlan();
            }
        }
    });

    // Exportar globales
    window.cargarVistaPlanes = cargarVistaPlanes;
    window.cambiarTabHubPlanes = cambiarTabHubPlanes;
    window.filtrarCategoriaHubPlanes = filtrarCategoriaHubPlanes;
    window.abrirPlanDesdeHub = abrirPlanDesdeHub;
    window.volverAlHubPlanes = volverAlHubPlanes;
    window.cambiarSubvistaPlanes = cambiarSubvistaPlanes;
    window.setFiltroDiasPlan = setFiltroDiasPlan;
    window.setFiltroFasePlan = setFiltroFasePlan;
    window.toggleDiaPlan = toggleDiaPlan;
    window.toggleDiaDesdeEnfoqueHoy = toggleDiaDesdeEnfoqueHoy;
    window.abrirConsejeroPlanDirecto = abrirConsejeroPlanDirecto;
    window.toggleAccionPlan = toggleAccionPlan;
    window.cambiarCategoriaPlan = cambiarCategoriaPlan;
    window.abrirPhaseDrawerPlanes = abrirPhaseDrawerPlanes;
    window.abrirRulesDrawerPlanes = abrirRulesDrawerPlanes;
    window.cerrarDrawersPlanes = cerrarDrawersPlanes;
    window.abrirModalReiniciarPlan = abrirModalReiniciarPlan;
    window.eliminarPlanPorId = eliminarPlanPorId;
    window.abrirModalRecalcularFechasPlan = abrirModalRecalcularFechasPlan;
    window.abrirAsistenteIAPlanes = abrirAsistenteIAPlanes;
    window.cerrarAsistenteIAPlanes = cerrarAsistenteIAPlanes;
    window.enviarMensajeIAPlanes = enviarMensajeIAPlanes;
    window.generarPlanConIA = generarPlanConIA;
    window.aplicarBorradorIAPlan = aplicarBorradorIAPlan;
    window.retomarBorradorPlan = retomarBorradorPlan;
    window.eliminarBorradorPlan = eliminarBorradorPlan;
    window.agregarPuntoManualBorrador = agregarPuntoManualBorrador;
    window.quitarPuntoBorrador = quitarPuntoBorrador;
    window.togglePanelPuntosIA = togglePanelPuntosIA;
    window.toggleMetaIAPlanes = toggleMetaIAPlanes;
    window.toggleAutoUpdateConsejeroIA = toggleAutoUpdateConsejeroIA;
    window.limpiarHistorialConsejeroIA = limpiarHistorialConsejeroIA;
    window.guardarBorradorYSalir = guardarBorradorYSalir;
    window.sincronizarBorradorActualEnEstado = sincronizarBorradorActualEnEstado;
    window.abrirModalPlanManual = abrirModalPlanManual;
    window.abrirModalEditarFasePlan = abrirModalEditarFasePlan;
    window.cerrarModalEditarFasePlan = cerrarModalEditarFasePlan;
    window.guardarFaseEditadaPlan = guardarFaseEditadaPlan;
    window.eliminarFaseEditadaPlan = eliminarFaseEditadaPlan;
})();
