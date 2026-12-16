// ==========================================================================
// PLANES ESTRATÉGICOS & DIAGRAMAS DE FLUJO CON IA (v12.02)
// ==========================================================================
// Gestión multi-plan con estética de diagrama de flujo interactivo, vista
// día a día, checklists por fase, reglas de oro, recalculador de fechas y
// asistente IA integrado (Google Gemini Interactions API) para diseñar y
// ajustar planes paso a paso sin que se escape ningún detalle.

(function() {
    'use strict';

    var PLANES_MESES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    var PLANES_MESES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    var PLANES_UI = {
        activePlanId: null,
        currentView: 'flow', // 'flow' | 'days'
        activeDrawerPhaseId: null,
        dayFilter: 'all',    // 'all' | 'pending' | 'completed'
        phaseFilter: 'all',
        aiModalOpen: false,
        aiMode: 'create',    // 'create' | 'edit'
        aiMessages: [],      // [{ role: 'user'|'assistant', text: '...' }]
        aiLoading: false,
        aiDraftPlan: null
    };

    // ==========================================================================
    // 1. UTILIDADES DE FECHA Y ESCAPADO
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
        var y = d.getFullYear();
        var m = String(d.getMonth() + 1).padStart(2, '0');
        var day = String(d.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + day;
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

    function formatearFechaLarga(d) {
        if (!d || isNaN(d.getTime())) return '';
        return d.getDate() + ' de ' + PLANES_MESES_LARGO[d.getMonth()] + ' de ' + d.getFullYear();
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

    // ==========================================================================
    // 2. PLAN PRECARGADO: RUTA A LA MONETIZACIÓN YOUTUBE (50 DÍAS)
    // ==========================================================================

    function crearPlanYoutubeSemilla() {
        return {
            id: 'plan-yt-monetizacion-50d',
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
                    id: 'fase-1',
                    phaseNumber: 1,
                    dateRange: '12 – 14 Dic',
                    daysLabel: 'Días 1 – 3',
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
                    id: 'fase-2',
                    phaseNumber: 2,
                    dateRange: '15 – 16 Dic',
                    daysLabel: 'Días 4 – 5',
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
                    id: 'fase-3',
                    phaseNumber: 3,
                    dateRange: '17 – 23 Dic',
                    daysLabel: 'Días 6 – 12',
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
                    id: 'fase-4',
                    phaseNumber: 4,
                    dateRange: '24 – 31 Dic',
                    daysLabel: 'Días 13 – 20',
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
                    id: 'fase-5',
                    phaseNumber: 5,
                    dateRange: '1 – 10 Ene',
                    daysLabel: 'Días 21 – 30',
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
                    id: 'fase-6',
                    phaseNumber: 6,
                    dateRange: '11 – 24 Ene',
                    daysLabel: 'Días 31 – 44',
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
                    id: 'fase-7',
                    phaseNumber: 7,
                    dateRange: '25 – 30 Ene',
                    daysLabel: 'Días 45 – 50',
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
                    id: 'fase-8',
                    phaseNumber: 8,
                    dateRange: '31 Ene 2027',
                    daysLabel: 'Día 51 · Límite',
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
                id: 'post-meta',
                phaseNumber: 'BONUS',
                dateRange: 'Febrero 2027',
                daysLabel: 'Post-Meta',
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
    // 3. ESTADO EN APP_STATE + RECALCULADOR AUTOMÁTICO DE FECHAS
    // ==========================================================================

    function asegurarEstadoPlanes() {
        if (typeof window.APP_STATE !== 'object' || !window.APP_STATE) return;
        if (!Array.isArray(APP_STATE.planes)) {
            APP_STATE.planes = [];
        }
        if (!APP_STATE._eliminados) APP_STATE._eliminados = {};
        if (!Array.isArray(APP_STATE._eliminados.planes)) APP_STATE._eliminados.planes = [];

        // Precargar el plan de YouTube si aún no existe y no fue eliminado manualmente
        var yaExisteYT = APP_STATE.planes.some(function(p) { return p && p.id === 'plan-yt-monetizacion-50d'; });
        var eliminadoYT = APP_STATE._eliminados.planes.indexOf('plan-yt-monetizacion-50d') !== -1;
        if (!yaExisteYT && !eliminadoYT && APP_STATE.planes.length === 0) {
            APP_STATE.planes.push(crearPlanYoutubeSemilla());
            guardarPlanes();
        }

        if (!PLANES_UI.activePlanId || !APP_STATE.planes.some(function(p) { return p && p.id === PLANES_UI.activePlanId; })) {
            PLANES_UI.activePlanId = APP_STATE.planes.length > 0 ? APP_STATE.planes[0].id : null;
        }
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
        return APP_STATE.planes[0] || null;
    }

    function normalizarYRecalcularFechasPlan(plan, nuevaFechaInicioISO) {
        if (!plan || !Array.isArray(plan.phases)) return plan;
        var baseISO = nuevaFechaInicioISO || plan.startDate || hoyISOPlanes();
        var baseDate = parseISOFechaLocal(baseISO) || parseISOFechaLocal(hoyISOPlanes());
        plan.startDate = formatearFechaISO(baseDate);

        var dayCounter = 0;
        var ultimaFecha = baseDate;

        plan.phases.forEach(function(phase, pIdx) {
            phase.id = phase.id || ('fase-' + (pIdx + 1));
            phase.phaseNumber = pIdx + 1;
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
                phase.dateRange = phase.dateRange || 'Sin días';
                phase.daysLabel = phase.daysLabel || 'Flexible';
            }
        });

        plan.endDate = formatearFechaISO(ultimaFecha);
        plan.badge = 'Plan Estratégico · ' + formatearRangoFechas(baseDate, ultimaFecha);
        if (!plan.highlight && dayCounter > 0) {
            plan.highlight = dayCounter + (dayCounter === 1 ? ' Día' : ' Días');
        }
        if (!plan.completedDays || typeof plan.completedDays !== 'object') plan.completedDays = {};
        if (!plan.completedActions || typeof plan.completedActions !== 'object') plan.completedActions = {};
        if (!Array.isArray(plan.rules)) plan.rules = [];
        plan.updatedAt = Date.now();
        return plan;
    }

    // ==========================================================================
    // 4. CÁLCULO DE MÉTRICAS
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
                done: doneA,
                total: totalA,
                unit: totalA === 1 ? 'paso' : 'pasos',
                status: stA,
                pct: totalA > 0 ? Math.round((doneA / totalA) * 100) : 0
            };
        }

        var total = phase.days.length;
        var done = phase.days.filter(function(d) { return !!compDays[d.id]; }).length;
        var status = 'Pendiente';
        if (done === total && total > 0) status = 'Completado';
        else if (done > 0) status = 'En curso';
        return {
            done: done,
            total: total,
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
        return {
            doneDays: doneDays,
            totalDays: totalDays,
            donePhases: donePhases,
            totalPhases: plan.phases.length,
            pct: pct
        };
    }

    function getAllDrawerItemsPlan(plan) {
        if (!plan) return [];
        var list = Array.isArray(plan.phases) ? plan.phases.slice() : [];
        if (plan.bonusPhase && plan.bonusPhase.title) {
            list.push(plan.bonusPhase);
        }
        return list;
    }

    // ==========================================================================
    // 5. RENDERIZADO PRINCIPAL DE #vista-planes
    // ==========================================================================

    function cargarVistaPlanes() {
        asegurarEstadoPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
    }

    function renderizarSelectorPlanes() {
        var bar = document.getElementById('planes-selector-strip');
        if (!bar) return;

        var planes = APP_STATE.planes || [];
        if (planes.length === 0) {
            bar.innerHTML = '';
            return;
        }

        var html = '';
        planes.forEach(function(p) {
            var st = getPlanGlobalStats(p);
            var isAct = p.id === PLANES_UI.activePlanId;
            html += `
                <button type="button" class="pl-plan-pill ${isAct ? 'is-active' : ''}" onclick="seleccionarPlanActivo('${escPl(p.id)}')">
                    <span class="pl-plan-pill-dot ${st.pct === 100 ? 'is-done' : (st.pct > 0 ? 'is-progress' : '')}"></span>
                    <span class="pl-plan-pill-title">${escPl(p.title)}${p.highlight ? ': ' + escPl(p.highlight) : ''}</span>
                    <span class="pl-plan-pill-pct">${st.pct}%</span>
                </button>
            `;
        });
        bar.innerHTML = html;
    }

    function renderizarPlanActivo() {
        var host = document.getElementById('planes-main-content');
        if (!host) return;

        var plan = obtenerPlanActivo();
        if (!plan) {
            host.innerHTML = `
                <div class="pl-empty-card">
                    <div class="pl-empty-ico">🗺️</div>
                    <h3>Aún no tienes planes creados</h3>
                    <p>Cuéntale a la IA qué meta quieres lograr y tus fechas: ella te entrevistará para que no se escape ningún detalle y generará tu diagrama de flujo día por día.</p>
                    <div class="pl-empty-actions">
                        <button type="button" class="pl-btn-ai" onclick="abrirAsistenteIAPlanes('create')">✦ Crear Plan con IA</button>
                        <button type="button" class="pl-btn-ghost" onclick="abrirModalPlanManual()">+ Crear Manual</button>
                    </div>
                </div>
            `;
            return;
        }

        var stats = getPlanGlobalStats(plan);
        var dIni = parseISOFechaLocal(plan.startDate);
        var inicioLabel = dIni ? formatearFechaCorta(dIni, true) : (plan.startDate || 'Inicio');
        var tieneReglas = Array.isArray(plan.rules) && plan.rules.length > 0;

        host.innerHTML = `
            <header class="pl-hero-card">
                <div class="pl-hero-top">
                    <div class="pl-hero-info">
                        <div class="pl-badge-pill">
                            <span class="pl-pulse-dot"></span>
                            <span>${escPl(plan.badge || 'Plan Estratégico')}</span>
                        </div>
                        <h1 class="pl-hero-title">
                            ${escPl(plan.title)}${plan.highlight ? ': <span class="pl-hero-highlight">' + escPl(plan.highlight) + '</span>' : ''}
                        </h1>
                        ${plan.subtitle ? `<p class="pl-hero-subtitle">${escPl(plan.subtitle)}</p>` : ''}
                    </div>

                    <div class="pl-hero-actions">
                        <button type="button" class="pl-btn-ai-soft" onclick="abrirAsistenteIAPlanes('edit')" title="Pide a la IA modificar fases, agregar días o ajustar detalles">
                            <span>✦</span> Ajustar con IA
                        </button>
                        ${tieneReglas ? `
                        <button type="button" class="pl-btn-amber" onclick="abrirRulesDrawerPlanes()">
                            <span>📘</span> ${escPl(plan.rulesTitle || 'Reglas de Oro')}
                        </button>` : ''}
                        <details class="ep-row-menu pl-hero-menu">
                            <summary title="Más opciones del plan">⋮</summary>
                            <div class="ep-row-menu-pop">
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirModalRecalcularFechasPlan()">📅 Recalcular fechas</button>
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirModalEditarFasePlan(null)">➕ Agregar fase manual</button>
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirModalReiniciarPlan()">🔄 Reiniciar progreso</button>
                                <button type="button" class="is-danger" onclick="this.closest('details').removeAttribute('open'); eliminarPlanActivoConfirm()">🗑️ Eliminar plan</button>
                            </div>
                        </details>
                    </div>
                </div>

                <!-- Barra de Progreso Global -->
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

                <!-- Selector de Vistas -->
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
                        ℹ️ Toca cualquier fase del flujo para abrir su panel detallado.
                    </div>
                </div>
            </header>

            <!-- CONTENEDOR DE FLUJO -->
            <div id="pl-view-flow" class="${PLANES_UI.currentView === 'flow' ? '' : 'pl-hidden'}">
                ${renderFlowchartHTML(plan, inicioLabel)}
            </div>

            <!-- CONTENEDOR DÍA A DÍA -->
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

        // 1. Nodo INICIO
        html += `
            <div class="pl-flow-start-wrap">
                <div class="pl-start-pill">
                    <span class="pl-start-ping"></span>
                    <span>INICIO: ${escPl(inicioLabel)}</span>
                </div>
                ${renderConnectorHTML('pl-line-blue')}
            </div>
        `;

        // 2. Fases secuenciales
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

        // 3. Nodo Post-Meta (Bonus) si existe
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
    // 6. DRAWERS LATERALES (DETALLE DE FASE Y REGLAS DE ORO)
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

                ${actionsHtml ? `
                <div class="pl-drawer-section">
                    <div class="pl-drawer-sec-head">
                        <h3>✅ Acciones Clave de la Fase</h3>
                    </div>
                    <div class="pl-check-list">${actionsHtml}</div>
                </div>` : ''}

                ${daysHtml}

                ${phase.tips ? `
                <div class="pl-drawer-tip">
                    <div class="pl-drawer-tip-lbl">💡 Consejo Técnico</div>
                    <p>${escPl(phase.tips)}</p>
                </div>` : ''}

                ${phase.phaseNumber !== 'BONUS' ? `
                <div class="pl-drawer-edit-row">
                    <button type="button" class="pl-btn-ghost-sm" onclick="abrirModalEditarFasePlan('${escPl(phase.id)}')">✏️ Editar esta fase</button>
                </div>` : ''}
            `;
        }

        if (btnPrev) {
            btnPrev.disabled = idx === 0;
            btnPrev.onclick = function() {
                if (idx > 0) abrirPhaseDrawerPlanes(allItems[idx - 1].id);
            };
        }
        if (btnNext) {
            btnNext.disabled = idx === allItems.length - 1;
            btnNext.onclick = function() {
                if (idx < allItems.length - 1) abrirPhaseDrawerPlanes(allItems[idx + 1].id);
            };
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
                bodyEl.innerHTML = '<div class="pl-days-empty">Este plan aún no tiene reglas de oro registradas. Puedes pedirle a la IA que las genere con "Ajustar con IA".</div>';
            } else {
                bodyEl.innerHTML = rules.map(function(r) {
                    var accent = r.accent || 'blue';
                    var items = Array.isArray(r.items) ? r.items : (r.text ? [r.text] : []);
                    return `
                        <div class="pl-rule-card is-${escPl(accent)}">
                            <h3><span>${escPl(r.icon || '⭐')}</span> ${escPl(r.title || 'Regla')}</h3>
                            <ul>
                                ${items.map(function(it) { return '<li>' + escPl(it) + '</li>'; }).join('')}
                            </ul>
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
    // 7. INTERACCIONES (CHECKBOXES, TABS, CAMBIO DE PLAN, REINICIO, FECHAS)
    // ==========================================================================

    function seleccionarPlanActivo(planId) {
        PLANES_UI.activePlanId = planId;
        PLANES_UI.phaseFilter = 'all';
        PLANES_UI.dayFilter = 'all';
        cerrarDrawersPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
    }

    function cambiarSubvistaPlanes(sub) {
        PLANES_UI.currentView = sub === 'days' ? 'days' : 'flow';
        renderizarPlanActivo();
    }

    function setFiltroDiasPlan(f) {
        PLANES_UI.dayFilter = f || 'all';
        renderizarPlanActivo();
    }

    function setFiltroFasePlan(f) {
        PLANES_UI.phaseFilter = f || 'all';
        renderizarPlanActivo();
    }

    function toggleDiaPlan(dayId) {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        if (!plan.completedDays) plan.completedDays = {};
        plan.completedDays[dayId] = !plan.completedDays[dayId];
        plan.updatedAt = Date.now();
        guardarPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
        if (PLANES_UI.activeDrawerPhaseId) {
            abrirPhaseDrawerPlanes(PLANES_UI.activeDrawerPhaseId);
        }
    }

    function toggleAccionPlan(actionId) {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        if (!plan.completedActions) plan.completedActions = {};
        plan.completedActions[actionId] = !plan.completedActions[actionId];
        plan.updatedAt = Date.now();
        guardarPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
        if (PLANES_UI.activeDrawerPhaseId) {
            abrirPhaseDrawerPlanes(PLANES_UI.activeDrawerPhaseId);
        }
    }

    function abrirModalReiniciarPlan() {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        if (!confirm('¿Reiniciar todo el progreso (días y acciones marcadas) de "' + plan.title + '"?')) return;
        plan.completedDays = {};
        plan.completedActions = {};
        plan.updatedAt = Date.now();
        guardarPlanes();
        cerrarDrawersPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
    }

    function eliminarPlanActivoConfirm() {
        var plan = obtenerPlanActivo();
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
        PLANES_UI.activePlanId = APP_STATE.planes.length > 0 ? APP_STATE.planes[0].id : null;
        guardarPlanes();
        cerrarDrawersPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
    }

    function abrirModalRecalcularFechasPlan() {
        var plan = obtenerPlanActivo();
        if (!plan) return;
        var nueva = prompt('Nueva fecha de inicio para "' + plan.title + '" (formato YYYY-MM-DD):', plan.startDate || hoyISOPlanes());
        if (!nueva) return;
        if (!parseISOFechaLocal(nueva)) {
            alert('Fecha inválida. Usa el formato AAAA-MM-DD (ejemplo: 2026-12-16).');
            return;
        }
        normalizarYRecalcularFechasPlan(plan, nueva.trim());
        guardarPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('📅 Fechas recalculadas desde ' + nueva.trim());
        }
    }

    // ==========================================================================
    // 8. ASISTENTE IA DE PLANES (CREAR Y AJUSTAR CON GEMINI API)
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
        PLANES_UI.aiDraftPlan = null;

        var planActual = obtenerPlanActivo();
        var titleEl = document.getElementById('pl-ai-modal-title');
        var subEl = document.getElementById('pl-ai-modal-sub');
        var iniInput = document.getElementById('pl-ai-fecha-inicio');
        var finInput = document.getElementById('pl-ai-fecha-fin');

        if (PLANES_UI.aiMode === 'edit' && planActual) {
            if (titleEl) titleEl.textContent = '✦ Ajustar Plan con IA';
            if (subEl) subEl.textContent = 'Editando: ' + planActual.title + ' · Cuéntame qué quieres cambiar, agregar o reprogramar.';
            if (iniInput) iniInput.value = planActual.startDate || hoyISOPlanes();
            if (finInput) finInput.value = planActual.endDate || '';
            PLANES_UI.aiMessages = [{
                role: 'assistant',
                text: 'Tengo cargado tu plan **"' + planActual.title + '"** (' + (planActual.phases ? planActual.phases.length : 0) + ' fases).\n\n¿Qué quieres ajustar? Por ejemplo:\n• *"Agrega una fase de promoción de 5 días"*\n• *"Cambia la fecha de inicio al 20 de diciembre y redistribuye"*\n• *"Haz las tareas de la Fase 2 más detalladas"*'
            }];
        } else {
            if (titleEl) titleEl.textContent = '✦ Arquitecto de Planes IA';
            if (subEl) subEl.textContent = 'Cuéntame tu meta y fechas: te haré preguntas clave para que no se escape ningún detalle y armaré tu diagrama de flujo día por día.';
            var hoy = hoyISOPlanes();
            if (iniInput) iniInput.value = hoy;
            if (finInput) finInput.value = formatearFechaISO(sumarDiasFecha(parseISOFechaLocal(hoy), 29));
            PLANES_UI.aiMessages = [{
                role: 'assistant',
                text: '¡Listo para diseñar tu nuevo plan estratégico! 🚀\n\nCuéntame **qué quieres lograr**, cuánto tiempo diario tienes disponible y cualquier restricción o recurso importante.\n\n1. Primero puedes **conversar conmigo** para que te haga preguntas clave y no se escape ningún detalle.\n2. Cuando estés listo, pulsa **⚡ Generar Diagrama del Plan** y lo construiré con fechas exactas y checklist día a día.'
            }];
        }

        renderizarModalIAPlanes();
        var modal = document.getElementById('modal-ia-planes');
        if (modal) modal.style.display = 'flex';
    }

    function cerrarAsistenteIAPlanes() {
        PLANES_UI.aiModalOpen = false;
        var modal = document.getElementById('modal-ia-planes');
        if (modal) modal.style.display = 'none';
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

        var cfg = obtenerEndpointYKeyGeminiPlanes();
        if (keyAlert) {
            keyAlert.style.display = cfg.key ? 'none' : 'flex';
        }

        if (chatEl) {
            var html = PLANES_UI.aiMessages.map(function(m) {
                return `
                    <div class="pl-ai-msg ${m.role === 'user' ? 'is-user' : 'is-ai'}">
                        <div class="pl-ai-bubble">${formatearTextoChatPlanes(m.text)}</div>
                    </div>
                `;
            }).join('');

            if (PLANES_UI.aiLoading) {
                html += `
                    <div class="pl-ai-msg is-ai">
                        <div class="pl-ai-bubble pl-ai-typing">✦ Analizando detalles y estructurando tu plan...</div>
                    </div>
                `;
            }

            if (PLANES_UI.aiDraftPlan) {
                var d = PLANES_UI.aiDraftPlan;
                var totalD = (d.phases || []).reduce(function(a, p) { return a + ((p.days && p.days.length) || 0); }, 0);
                html += `
                    <div class="pl-ai-preview-card">
                        <div class="pl-ai-preview-head">
                            <span>✅ Plan estructurado listo</span>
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
        if (statusEl) {
            statusEl.textContent = PLANES_UI.aiLoading ? 'Conectando con Gemini...' : '';
        }
    }

    async function llamarGeminiPlanes(systemInstruction, promptText) {
        var cfg = obtenerEndpointYKeyGeminiPlanes();
        if (!cfg.key) {
            throw new Error('Primero configura tu API Key gratuita de Google Gemini.');
        }

        var resp = await fetch(cfg.endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': cfg.key
            },
            body: JSON.stringify({
                model: cfg.modelo,
                system_instruction: systemInstruction,
                input: promptText,
                store: false
            })
        });

        if (!resp.ok) {
            var errTxt = '';
            try { errTxt = await resp.text(); } catch (e) {}
            if (typeof formatearErrorGeminiIA === 'function') {
                throw new Error(formatearErrorGeminiIA(resp.status, errTxt, cfg.modelo));
            }
            throw new Error('Error Gemini (' + resp.status + '): ' + errTxt.slice(0, 180));
        }

        var json = await resp.json();
        if (typeof extraerTextoDeInteractionJson === 'function') {
            return extraerTextoDeInteractionJson(json);
        }
        // Fallback extractor
        if (json && Array.isArray(json.outputs)) {
            var out = [];
            json.outputs.forEach(function(o) {
                if (o && typeof o.text === 'string') out.push(o.text);
                else if (o && Array.isArray(o.parts)) {
                    o.parts.forEach(function(pt) { if (pt && pt.text) out.push(pt.text); });
                }
            });
            return out.join('\n').trim();
        }
        return '';
    }

    function construirResumenConversacionIA() {
        var ini = (document.getElementById('pl-ai-fecha-inicio') || {}).value || hoyISOPlanes();
        var fin = (document.getElementById('pl-ai-fecha-fin') || {}).value || '';
        var dIni = parseISOFechaLocal(ini);
        var dFin = parseISOFechaLocal(fin);
        var diasCalc = (dIni && dFin && dFin >= dIni) ? (Math.round((dFin - dIni) / 86400000) + 1) : null;

        var ctx = 'Fecha de hoy: ' + hoyISOPlanes() + '\n';
        ctx += 'Fecha de inicio elegida: ' + ini + '\n';
        if (fin) ctx += 'Fecha límite elegida: ' + fin + (diasCalc ? ' (exactamente ' + diasCalc + ' días calendario inclusive)' : '') + '\n';

        if (PLANES_UI.aiMode === 'edit') {
            var planActual = obtenerPlanActivo();
            if (planActual) {
                var copiaCompacta = {
                    title: planActual.title,
                    highlight: planActual.highlight,
                    subtitle: planActual.subtitle,
                    startDate: planActual.startDate,
                    endDate: planActual.endDate,
                    rulesTitle: planActual.rulesTitle,
                    rules: planActual.rules,
                    phases: planActual.phases,
                    bonusPhase: planActual.bonusPhase || null
                };
                ctx += '\nPLAN ACTUAL A MODIFICAR (JSON):\n' + JSON.stringify(copiaCompacta) + '\n';
            }
        }

        ctx += '\nCONVERSACIÓN CON EL USUARIO:\n';
        PLANES_UI.aiMessages.forEach(function(m) {
            ctx += (m.role === 'user' ? 'USUARIO: ' : 'ASISTENTE: ') + m.text + '\n';
        });
        return ctx;
    }

    async function enviarMensajeIAPlanes() {
        var inputEl = document.getElementById('pl-ai-input');
        var texto = inputEl ? inputEl.value.trim() : '';
        if (!texto || PLANES_UI.aiLoading) return;

        PLANES_UI.aiMessages.push({ role: 'user', text: texto });
        if (inputEl) inputEl.value = '';
        PLANES_UI.aiLoading = true;
        renderizarModalIAPlanes();

        var sys = 'Eres el Arquitecto Estratégico de Planes de Sistema Monarca. ' +
            'Tu trabajo en esta fase de entrevista es ayudar al usuario a que NO se le escape ningún detalle antes de generar su diagrama de flujo día por día. ' +
            'Sé directo, práctico y conciso (máximo 120 palabras). ' +
            '1) Confirma brevemente lo que entendiste (meta, fechas y duración). ' +
            '2) Haz 3 a 4 preguntas cortas y muy específicas sobre detalles faltantes (tiempo diario, presupuesto/herramientas, entregables o bloqueos). ' +
            '3) Indica al final que puede responder o pulsar "⚡ Generar Diagrama del Plan" cuando quiera construirlo.';

        try {
            var resp = await llamarGeminiPlanes(sys, construirResumenConversacionIA());
            PLANES_UI.aiMessages.push({ role: 'assistant', text: resp || 'Perfecto. Cuando quieras, pulsa ⚡ Generar Diagrama del Plan.' });
        } catch (err) {
            PLANES_UI.aiMessages.push({ role: 'assistant', text: '⚠️ ' + (err && err.message ? err.message : 'No se pudo conectar con la IA.') });
        } finally {
            PLANES_UI.aiLoading = false;
            renderizarModalIAPlanes();
        }
    }

    function extraerJsonDeRespuestaIA(rawText) {
        if (!rawText) return null;
        var limpio = String(rawText).trim();
        var fenceMatch = limpio.match(/```(?:json)?\s*([\s\S]*?)```/i);
        if (fenceMatch && fenceMatch[1]) {
            limpio = fenceMatch[1].trim();
        }
        var firstBrace = limpio.indexOf('{');
        var lastBrace = limpio.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            limpio = limpio.slice(firstBrace, lastBrace + 1);
        }
        return JSON.parse(limpio);
    }

    async function generarPlanConIA() {
        if (PLANES_UI.aiLoading) return;
        var inputEl = document.getElementById('pl-ai-input');
        var textoExtra = inputEl ? inputEl.value.trim() : '';
        if (textoExtra) {
            PLANES_UI.aiMessages.push({ role: 'user', text: textoExtra });
            if (inputEl) inputEl.value = '';
        }

        var hayMsgUsuario = PLANES_UI.aiMessages.some(function(m) { return m.role === 'user'; });
        if (!hayMsgUsuario && PLANES_UI.aiMode === 'create') {
            alert('Cuéntame primero qué plan quieres crear en el cuadro de texto.');
            return;
        }

        PLANES_UI.aiLoading = true;
        PLANES_UI.aiDraftPlan = null;
        renderizarModalIAPlanes();

        var ini = (document.getElementById('pl-ai-fecha-inicio') || {}).value || hoyISOPlanes();
        var fin = (document.getElementById('pl-ai-fecha-fin') || {}).value || '';
        var dIni = parseISOFechaLocal(ini) || parseISOFechaLocal(hoyISOPlanes());
        var dFin = parseISOFechaLocal(fin);
        var diasObjetivo = (dIni && dFin && dFin >= dIni) ? (Math.round((dFin - dIni) / 86400000) + 1) : 14;
        if (diasObjetivo > 90) diasObjetivo = 90;

        var sys = 'Eres un Arquitecto Estratégico experto en diseñar planes de acción detallados en formato JSON estricto.\n' +
            'Devuelve EXCLUSIVAMENTE un objeto JSON válido (sin texto antes ni después) con esta estructura exacta:\n' +
            '{\n' +
            '  "title": "Nombre corto del plan",\n' +
            '  "highlight": "' + diasObjetivo + ' Días",\n' +
            '  "subtitle": "Resumen de la meta principal y fechas",\n' +
            '  "startDate": "' + formatearFechaISO(dIni) + '",\n' +
            '  "rulesTitle": "Reglas de Oro del Plan",\n' +
            '  "rules": [\n' +
            '    { "icon": "🎯", "title": "Título de regla", "accent": "blue|cyan|emerald|amber", "items": ["Punto 1", "Punto 2"] }\n' +
            '  ],\n' +
            '  "phases": [\n' +
            '    {\n' +
            '      "title": "Nombre de fase",\n' +
            '      "shortSummary": "Resumen de 1 línea",\n' +
            '      "measurableGoal": "Entregable medible concreto al terminar la fase",\n' +
            '      "accent": "blue|amber|emerald",\n' +
            '      "actions": ["Acción clave 1", "Acción clave 2", "Acción clave 3"],\n' +
            '      "tips": "Consejo técnico práctico",\n' +
            '      "days": [\n' +
            '        { "task": "Tarea concreta y accionable del día" }\n' +
            '      ]\n' +
            '    }\n' +
            '  ],\n' +
            '  "bonusPhase": {\n' +
            '    "title": "Post-Meta: ...",\n' +
            '    "dateRange": "Post-Meta",\n' +
            '    "shortSummary": "Qué sigue después de cumplir la meta",\n' +
            '    "measurableGoal": "Siguiente nivel",\n' +
            '    "footerTag": "✨ Siguiente etapa",\n' +
            '    "actions": ["Paso 1", "Paso 2"],\n' +
            '    "tips": "Consejo de continuidad"\n' +
            '  }\n' +
            '}\n' +
            'REGLAS CRÍTICAS:\n' +
            '- La suma TOTAL de elementos en `days` a través de todas las `phases` debe ser EXACTAMENTE ' + diasObjetivo + ' días.\n' +
            '- Crea entre 3 y 8 fases bien balanceadas, donde la penúltima fase tenga accent "amber" (empuje/auditoría) y la última tenga accent "emerald" (meta final).\n' +
            '- Cada día debe tener una tarea clara, realista y específica (nada de rellenos vacíos).';

        try {
            var raw = await llamarGeminiPlanes(sys, construirResumenConversacionIA() + '\n\nGENERA AHORA EL JSON COMPLETO DEL PLAN.');
            var parsed = extraerJsonDeRespuestaIA(raw);
            if (!parsed || !Array.isArray(parsed.phases) || parsed.phases.length === 0) {
                throw new Error('La IA no devolvió fases válidas. Intenta de nuevo agregando un poco más de detalle.');
            }

            // Construir objeto final y normalizar fechas exactas
            var nuevoPlan = {
                id: (PLANES_UI.aiMode === 'edit' && obtenerPlanActivo()) ? obtenerPlanActivo().id : genIdPlan('plan'),
                title: String(parsed.title || 'Nuevo Plan Estratégico').trim(),
                highlight: String(parsed.highlight || '').trim(),
                subtitle: String(parsed.subtitle || '').trim(),
                startDate: parsed.startDate || formatearFechaISO(dIni),
                rulesTitle: String(parsed.rulesTitle || 'Reglas de Oro').trim(),
                rules: Array.isArray(parsed.rules) ? parsed.rules : [],
                phases: parsed.phases.map(function(p, i) {
                    var pid = 'fase-' + (i + 1);
                    return {
                        id: pid,
                        phaseNumber: i + 1,
                        title: String(p.title || ('Fase ' + (i + 1))).trim(),
                        shortSummary: String(p.shortSummary || '').trim(),
                        measurableGoal: String(p.measurableGoal || '').trim(),
                        accent: p.accent || (i === parsed.phases.length - 1 ? 'emerald' : 'blue'),
                        actions: (Array.isArray(p.actions) ? p.actions : []).map(function(a, ai) {
                            return { id: pid + '-a' + (ai + 1), text: typeof a === 'string' ? a : String((a && a.text) || '') };
                        }),
                        tips: String(p.tips || '').trim(),
                        days: (Array.isArray(p.days) ? p.days : []).map(function(dy) {
                            return { task: typeof dy === 'string' ? dy : String((dy && dy.task) || 'Avance programado') };
                        })
                    };
                }),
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
                } : null,
                completedDays: (PLANES_UI.aiMode === 'edit' && obtenerPlanActivo()) ? Object.assign({}, obtenerPlanActivo().completedDays || {}) : {},
                completedActions: (PLANES_UI.aiMode === 'edit' && obtenerPlanActivo()) ? Object.assign({}, obtenerPlanActivo().completedActions || {}) : {},
                createdAt: (PLANES_UI.aiMode === 'edit' && obtenerPlanActivo()) ? (obtenerPlanActivo().createdAt || Date.now()) : Date.now(),
                updatedAt: Date.now()
            };

            normalizarYRecalcularFechasPlan(nuevoPlan, nuevoPlan.startDate);
            PLANES_UI.aiDraftPlan = nuevoPlan;
            PLANES_UI.aiMessages.push({
                role: 'assistant',
                text: '¡Listo! Estructuré **"' + nuevoPlan.title + '"** con **' + nuevoPlan.phases.length + ' fases** y fechas exactas del calendario. Revísalo abajo y pulsa el botón para guardarlo en tu tablero.'
            });
        } catch (err) {
            PLANES_UI.aiMessages.push({
                role: 'assistant',
                text: '⚠️ ' + (err && err.message ? err.message : 'Error generando el plan.')
            });
        } finally {
            PLANES_UI.aiLoading = false;
            renderizarModalIAPlanes();
        }
    }

    function aplicarBorradorIAPlan() {
        if (!PLANES_UI.aiDraftPlan) return;
        asegurarEstadoPlanes();
        var draft = PLANES_UI.aiDraftPlan;

        var idxExist = APP_STATE.planes.findIndex(function(p) { return p && p.id === draft.id; });
        if (idxExist !== -1) {
            APP_STATE.planes[idxExist] = draft;
        } else {
            APP_STATE.planes.unshift(draft);
        }

        PLANES_UI.activePlanId = draft.id;
        PLANES_UI.currentView = 'flow';
        PLANES_UI.phaseFilter = 'all';
        PLANES_UI.dayFilter = 'all';
        PLANES_UI.aiDraftPlan = null;

        guardarPlanes();
        cerrarAsistenteIAPlanes();
        cerrarDrawersPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();

        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('🗺️ Plan guardado y listo para ejecutar');
        }
    }

    // ==========================================================================
    // 9. CREACIÓN / EDICIÓN MANUAL RÁPIDA (PLAN Y FASES)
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
            title: titulo.trim(),
            highlight: numDias + ' Días',
            subtitle: 'Plan creado manualmente · Puedes usar "✦ Ajustar con IA" en cualquier momento para desglosarlo.',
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
                tips: 'Usa el botón "✦ Ajustar con IA" si quieres que la IA divida este plan en varias fases estratégicas.',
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
        guardarPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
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
        if (!titulo) {
            alert('Escribe un título para la fase.');
            return;
        }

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
        renderizarSelectorPlanes();
        renderizarPlanActivo();
        if (PLANES_UI.activeDrawerPhaseId === target.id) {
            abrirPhaseDrawerPlanes(target.id);
        }
    }

    function eliminarFaseEditadaPlan() {
        var plan = obtenerPlanActivo();
        if (!plan || plan.phases.length <= 1) return;
        var pid = document.getElementById('pl-edit-fase-id').value.trim();
        if (!pid) return;
        if (!confirm('¿Eliminar esta fase del plan?')) return;
        plan.phases = plan.phases.filter(function(p) { return p && p.id !== pid; });
        normalizarYRecalcularFechasPlan(plan, plan.startDate);
        guardarPlanes();
        cerrarModalEditarFasePlan();
        cerrarDrawersPlanes();
        renderizarSelectorPlanes();
        renderizarPlanActivo();
    }

    // Tecla ESC para cerrar drawers/modales de Planes
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            var vista = document.getElementById('vista-planes');
            if (vista && vista.classList.contains('active')) {
                cerrarDrawersPlanes();
                cerrarModalEditarFasePlan();
            }
        }
    });

    // Exportar funciones al ámbito global
    window.cargarVistaPlanes = cargarVistaPlanes;
    window.seleccionarPlanActivo = seleccionarPlanActivo;
    window.cambiarSubvistaPlanes = cambiarSubvistaPlanes;
    window.setFiltroDiasPlan = setFiltroDiasPlan;
    window.setFiltroFasePlan = setFiltroFasePlan;
    window.toggleDiaPlan = toggleDiaPlan;
    window.toggleAccionPlan = toggleAccionPlan;
    window.abrirPhaseDrawerPlanes = abrirPhaseDrawerPlanes;
    window.abrirRulesDrawerPlanes = abrirRulesDrawerPlanes;
    window.cerrarDrawersPlanes = cerrarDrawersPlanes;
    window.abrirModalReiniciarPlan = abrirModalReiniciarPlan;
    window.eliminarPlanActivoConfirm = eliminarPlanActivoConfirm;
    window.abrirModalRecalcularFechasPlan = abrirModalRecalcularFechasPlan;
    window.abrirAsistenteIAPlanes = abrirAsistenteIAPlanes;
    window.cerrarAsistenteIAPlanes = cerrarAsistenteIAPlanes;
    window.enviarMensajeIAPlanes = enviarMensajeIAPlanes;
    window.generarPlanConIA = generarPlanConIA;
    window.aplicarBorradorIAPlan = aplicarBorradorIAPlan;
    window.abrirModalPlanManual = abrirModalPlanManual;
    window.abrirModalEditarFasePlan = abrirModalEditarFasePlan;
    window.cerrarModalEditarFasePlan = cerrarModalEditarFasePlan;
    window.guardarFaseEditadaPlan = guardarFaseEditadaPlan;
    window.eliminarFaseEditadaPlan = eliminarFaseEditadaPlan;
})();
