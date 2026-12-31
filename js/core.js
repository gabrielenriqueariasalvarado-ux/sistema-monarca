/**
 * SISTEMA MONARCA · MÓDULO CENTRAL (CORE)
 * Base de datos LocalStorage, Sistema de Niveles/EXP y Enrutador de Navegación.
 */

/**
 * SISTEMA MONARCA · MOTOR DE APLICACIÓN PWA (OFFLINE & LOCALSTORAGE)
 * Aplicación Web Progresiva Independiente de Google Apps Script.
 * Almacenamiento 100% Local, Rápido y Reactivo.
 */

// ==========================================================================
// 1. CAPA DE PERSISTENCIA LOCAL (LOCALSTORAGE)
// ==========================================================================

const MONARCA_STORAGE_KEY = 'sistema_monarca_db_v1';

/**
 * Obtiene la clave de fecha en formato YYYY-MM-DD según la zona horaria local del usuario.
 * Evita desfasajes causados por UTC en toISOString().
 */
function obtenerClaveFechaLocal(fecha) {
    var d = fecha ? (fecha instanceof Date ? fecha : new Date(fecha)) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var dia = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + dia;
}

const DEFAULT_STATE = {
    jugador: {
        titulo: "Gabriel Arias",
        nivel: 1,
        exp: 0,
        expMax: 100
    },
    perfil: {
        str: 10,
        int: 10,
        vit: 10,
        mp: 100
    },
    misiones: [],
    questsDiarios: [],
    habilidades: [],
    fatiga: {
        promedioHoy: 0,
        ultimoCierre: "Inicio del sistema",
        mente: 0,
        delt_ant: 0, delt_lat: 0, delt_post: 0, manguito: 0,
        pect_mayor: 0, pect_menor: 0,
        biceps: 0, triceps: 0, antebrazos: 0,
        trapecios: 0, dorsales: 0, lumbares: 0,
        core: 0,
        gluteos: 0, cadera: 0,
        cuadriceps: 0, isquios: 0,
        pantorrillas: 0
    },
    registroDiarioCalendario: {},
    gym: [],
    historialDuracionesRutinas: [],
    rutinas: [],
    splitPersonal: null,
    rutinaCalentamiento: [],
    rutinaPlaylistDefaultId: null,
    reproductorPlaylists: [],
    reproductorPlayStats: {},
    ejercicios: [],
    salud: [],
    menteAtributos: {
        memoria: 0,
        procesamiento: 0,
        conocimiento: 0,
        pensamiento_lateral: 0,
        diseno_expresion: 0,
        enfoque: 0,
        gratificacion: 0,
        resiliencia: 0,
        microexpresiones: 0,
        persuasion: 0,
        control_emocional: 0,
        inteligencia_social: 0
    },
    ejerciciosMentales: [],
    fatigaMentalDiaria: {
        nivel: 0,
        ultimoDia: obtenerClaveFechaLocal(),
        estado: "Mente Despejada",
        historial: []
    },
    musculosMentales: {
        enfoque: { nivel: 1, exp: 0, nombre: "Enfoque & Concentración", icono: "🎯", descripcion: "Lóbulo frontal, atención sostenida, Deep Work y bloqueo de distracciones." },
        inteligencia: { nivel: 1, exp: 0, nombre: "Lógica & Inteligencia", icono: "⚡", descripcion: "Razonamiento deductivo, modelado analítico y resolución algorítmica." },
        memoria: { nivel: 1, exp: 0, nombre: "Memoria & Retención", icono: "🧠", descripcion: "Memoria de trabajo, retención de datos, asimilación y mnemotecnia." },
        creatividad: { nivel: 1, exp: 0, nombre: "Creatividad & Divergencia", icono: "🎨", descripcion: "Pensamiento lateral, originalidad e invención de soluciones disruptivas." },
        disciplina: { nivel: 1, exp: 0, nombre: "Disciplina & Voluntad", icono: "🛡️", descripcion: "Veto de impulsos, persistencia, tolerancia a la fricción y estoicismo." },
        velocidad: { nivel: 1, exp: 0, nombre: "Velocidad de Procesamiento", icono: "🚀", descripcion: "Reflejos cognitivos, agilidad mental y toma de decisiones rápida." },
        calma: { nivel: 1, exp: 0, nombre: "Calma & Resiliencia", icono: "🌊", descripcion: "Regulación emocional, serenidad bajo presión y descompresión neural." },
        estrategia: { nivel: 1, exp: 0, nombre: "Estrategia & Claridad", icono: "♟️", descripcion: "Visión táctica, planificación de segundo orden y anticipación." },
        descanso: { nivel: 1, exp: 0, nombre: "Descanso & Regeneración", icono: "🌙", descripcion: "Recuperación neural profunda, desconexión y descompresión del sistema nervioso." },
        anulacion: { nivel: 1, exp: 0, nombre: "Anulación de Gratificación", icono: "🛑", descripcion: "Supresión de impulsos, control de gratificación inmediata y dominio propio." }
    },
    ejerciciosCerebrales: [],
    conocimientos: [],
    vocabulario: [],
    categoriasLabores: [
        { id: "LAB-BOOM", nombre: "Boom Solutions", icono: "🚀", descripcion: "Agencia de software, desarrollo web y soluciones digitales.", color: "#6366f1" },
        { id: "LAB-BARBER", nombre: "Barbería", icono: "💈", descripcion: "Corte de cabello masculino, degradados, afeitado y estética capilar.", color: "#38bdf8" },
        { id: "LAB-TRAINER", nombre: "Personal Trainer", icono: "🏋️‍♂️", descripcion: "Entrenamientos personalizados, asesoría física y técnica deportiva.", color: "#10b981" },
        { id: "LAB-REPOSTERIA", nombre: "Repostería", icono: "🍨", descripcion: "Helados artesanales, postres y productos dulces conectados con Almacén.", color: "#ec4899" }
    ],
    registrosLabores: [],
    subappBoom: {
        config: {
            sueldoQuincena1: 0,
            sueldoQuincena2: 0,
            bonoDia3: 0,
            horarioInicio: "08:00",
            horarioFin: "16:30",
            breakMinutos: 30,
            horasJornadaNormal: 8.0,
            horasJornadaSabado: 8.0,
            vacacionesActivas: false,
            vacacionesHasta: "",
            avisosBoomSilenciados: false,
            configUpdatedAt: 0
        },
        planificaciones: {}
    },
    subappBarberia: {
        timerActivo: null,
        tiempoPromedioMetaMin: 30,
        clientes: [],
        cortes: [],
        tiposCorte: [
            { id: "ESTILO-1", nombre: "Fade Medio", precio: 10, tiempoMin: 30, descripcion: "Degradado medio clásico afeitado o con máquina rasuradora." },
            { id: "ESTILO-2", nombre: "Degradado + Barba", precio: 12, tiempoMin: 40, descripcion: "Corte degradado con perfilado y arreglo completo de barba." },
            { id: "ESTILO-3", nombre: "Corte Clásico a Tijera", precio: 10, tiempoMin: 30, descripcion: "Tijera en laterales y parte superior, peinado formal/ejecutivo." },
            { id: "ESTILO-4", nombre: "High Fade / Fade Alto", precio: 10, tiempoMin: 30, descripcion: "Degradado alto bien marcado desde la sien." },
            { id: "ESTILO-5", nombre: "Low Fade / Fade Bajo", precio: 10, tiempoMin: 35, descripcion: "Degradado bajo pegado a la oreja y nuca." },
            { id: "ESTILO-6", nombre: "Taper Fade", precio: 10, tiempoMin: 30, descripcion: "Desvanecido sutil únicamente en patillas y nuca." },
            { id: "ESTILO-7", nombre: "Perfilado & Barba", precio: 6, tiempoMin: 20, descripcion: "Delineado de contornos con navaja y perfilado de barba." }
        ]
    },
    subappTrainer: {
        timerActivo: null,
        sesionesActivas: [],
        tiempoPromedioMetaMin: 60,
        alumnos: [],
        sesiones: [],
        rutinasEnfoques: []
    },
    subappReposteria: {
        enPlaneacion: true,
        notasPlaneacion: '',
        notasUpdatedAt: 0,
        ideas: []
    },
    agendaPersonas: [],
    gruposPersonas: [],
    ubicacionesAgenda: [
        "💈 Barbería",
        "🏋️ Gimnasio",
        "💼 Oficina / Coworking",
        "☕ Café / Restaurante",
        "🏠 Casa",
        "🛣️ En la Calle",
        "🌐 Virtual / Discord / Llamada"
    ],
    ruletaSemanal: {
        comidas: [],
        vestimenta: [],
        musica: [],
        seleccionActiva: {
            comida: "Sin opciones registradas",
            vestimenta: "Sin opciones registradas",
            musica: "Sin opciones registradas",
            fechaGiro: "Pendiente"
        },
        historialGiros: []
    },
    finanzas: {
        cabecera: {
            nombre: "Gabriel Arias",
            mes: "",
            objetivo: ""
        },
        categoriasGastos: [
            { id: "CAT-VIVIENDA", nombre: "Vivienda", icono: "🏠", color: "#3b82f6" },
            { id: "CAT-ALIMENTACION", nombre: "Alimentación", icono: "🛒", color: "#10b981" },
            { id: "CAT-MOTO", nombre: "Moto & Transporte", icono: "🏍️", color: "#f59e0b" },
            { id: "CAT-SERVICIOS", nombre: "Servicios", icono: "💡", color: "#06b6d4" },
            { id: "CAT-SALUD", nombre: "Salud", icono: "🏥", color: "#ec4899" },
            { id: "CAT-ENTRETENIMIENTO", nombre: "Entretenimiento & Ocio", icono: "🎮", color: "#8b5cf6" },
            { id: "CAT-INVERSION", nombre: "Inversión & Trabajo", icono: "💼", color: "#6366f1" },
            { id: "CAT-PRESTAMOS", nombre: "Préstamos", icono: "🤝", color: "#38bdf8" },
            { id: "CAT-OTROS", nombre: "Otros", icono: "📦", color: "#64748b" }
        ],
        ingresos: [],
        gastos: [],
        deudas: [],
        metas: [],
        aportesMetas: [],
        comparacionesAhorro: [],
        tarjetas: [],
        planificacionCompras: []
    },
    ideas: [],
    notificacionesAutoPC: [],
    calendario: [],
    cronogramaSemanal: [],
    inventario: {
        productos: [],
        categorias: [],
        ventas: []
    },
    iaConversaciones: [],
    iaConfig: {
        modelo: 'gemini-3.8-flash',
        instruccionesSistema: '',
        contextoMonarcaDefault: true,
        soloLecturaHerramientas: false,
        googleSearch: false,
        sincronizarApiKeyNube: false,
        apiKeyCloud: ''
    },
    relacionesIntimas: [],
    _eliminados: {
        productos: [],
        categorias: [],
        ventas: [],
        questsDiarios: [],
        misiones: [],
        habilidades: [],
        ideas: [],
        notificacionesAutoPC: [],
        agendaPersonas: [],
        gruposPersonas: [],
        ejercicios: [],
        rutinas: [],
        historialDuracionesRutinas: [],
        ejerciciosMentales: [],
        ejerciciosCerebrales: [],
        conocimientos: [],
        vocabulario: [],
        registrosLabores: [],
        calendario: [],
        cronogramaSemanal: [],
        reproductorPlaylists: [],
        iaConversaciones: [],
        relacionesIntimas: [],
        finanzas_ingresos: [],
        finanzas_gastos: [],
        finanzas_categoriasGastos: [],
        finanzas_deudas: [],
        finanzas_metas: [],
        finanzas_comparacionesAhorro: [],
        finanzas_tarjetas: [],
        finanzas_planificacionCompras: []
    },
    v2_clean_defaults: true,
    v3_clean_rutinas: true
};

/**
 * Registra una lápida de borrado (tombstone) para evitar que elementos eliminados
 * resuciten al sincronizar entre diferentes dispositivos.
 */
function registrarTombstone(coleccion, id) {
    if (!id) return;
    if (typeof APP_STATE === 'undefined' || !APP_STATE) return;
    if (!APP_STATE._eliminados) APP_STATE._eliminados = {};
    if (!Array.isArray(APP_STATE._eliminados[coleccion])) APP_STATE._eliminados[coleccion] = [];
    var strId = String(id);
    if (!APP_STATE._eliminados[coleccion].includes(strId)) {
        APP_STATE._eliminados[coleccion].push(strId);
    }
}

const MonarcaDB = {
    get: function() {
        try {
            var raw = localStorage.getItem(MONARCA_STORAGE_KEY);
            if (!raw) {
                this.save(DEFAULT_STATE, false);
                return JSON.parse(JSON.stringify(DEFAULT_STATE));
            }
            var data = JSON.parse(raw);
            // Asegurar que existan todas las estructuras esperadas
            if (!data.jugador) data.jugador = DEFAULT_STATE.jugador;
            if (!data.perfil) data.perfil = DEFAULT_STATE.perfil;
            if (!data._eliminados) {
                data._eliminados = JSON.parse(JSON.stringify(DEFAULT_STATE._eliminados));
            } else {
                Object.keys(DEFAULT_STATE._eliminados).forEach(function(col) {
                    if (!Array.isArray(data._eliminados[col])) data._eliminados[col] = [];
                });
            }
            // Purga automática de misiones y habilidades quemadas (estáticas) para modo dinámico
            if (!data.v2_clean_defaults) {
                if (!Array.isArray(data.misiones) || data.misiones.length === 0) data.misiones = [];
                if (!Array.isArray(data.habilidades) || data.habilidades.length === 0) data.habilidades = [];
                data.v2_clean_defaults = true;
                this.save(data, false);
            }
            if (!data.misiones) data.misiones = [];
            if (!data.habilidades) data.habilidades = [];
            // Limpieza y soporte de ejercicios y rutinas dinámicas
            if (!data.v3_clean_rutinas) {
                if (!Array.isArray(data.rutinas) || data.rutinas.length === 0) data.rutinas = [];
                if (!Array.isArray(data.ejercicios) || data.ejercicios.length === 0) data.ejercicios = [];
                data.v3_clean_rutinas = true;
                this.save(data, false);
            }
            if (!data.ejercicios || !Array.isArray(data.ejercicios)) data.ejercicios = [];
            if (!data.rutinas || !Array.isArray(data.rutinas)) data.rutinas = [];
            if (!data.rutinaCalentamiento || !Array.isArray(data.rutinaCalentamiento)) data.rutinaCalentamiento = [];
            if (typeof data.rutinaPlaylistDefaultId === 'undefined') data.rutinaPlaylistDefaultId = null;
            if (!data.questsDiarios || !Array.isArray(data.questsDiarios)) data.questsDiarios = [];
            if (!data.fatiga) data.fatiga = JSON.parse(JSON.stringify(DEFAULT_STATE.fatiga));
            if (!data.gym || !Array.isArray(data.gym)) data.gym = [];
            if (!data.salud) data.salud = [];
            if (!data.menteAtributos) {
                data.menteAtributos = JSON.parse(JSON.stringify(DEFAULT_STATE.menteAtributos));
            }
            if (!data.ejerciciosMentales || !Array.isArray(data.ejerciciosMentales)) {
                data.ejerciciosMentales = [];
            }
            if (!data.fatigaMentalDiaria) {
                data.fatigaMentalDiaria = JSON.parse(JSON.stringify(DEFAULT_STATE.fatigaMentalDiaria));
            }
            if (!data.musculosMentales) {
                data.musculosMentales = JSON.parse(JSON.stringify(DEFAULT_STATE.musculosMentales));
            }
            if (!data.ejerciciosCerebrales || !Array.isArray(data.ejerciciosCerebrales)) {
                data.ejerciciosCerebrales = [];
            }
            if (!data.conocimientos || !Array.isArray(data.conocimientos)) {
                data.conocimientos = [];
            }
            if (!data.vocabulario || !Array.isArray(data.vocabulario)) {
                data.vocabulario = [];
            }
            if (!data.categoriasLabores || !Array.isArray(data.categoriasLabores)) {
                data.categoriasLabores = JSON.parse(JSON.stringify(DEFAULT_STATE.categoriasLabores));
            }
            if (!data.registrosLabores || !Array.isArray(data.registrosLabores)) {
                data.registrosLabores = [];
            }
            if (!data.agendaPersonas || !Array.isArray(data.agendaPersonas)) {
                data.agendaPersonas = [];
            }
            if (!data.gruposPersonas || !Array.isArray(data.gruposPersonas)) {
                data.gruposPersonas = [];
            }
            if (!data.ubicacionesAgenda || !Array.isArray(data.ubicacionesAgenda)) {
                data.ubicacionesAgenda = JSON.parse(JSON.stringify(DEFAULT_STATE.ubicacionesAgenda));
            }
            if (!data.ruletaSemanal) {
                data.ruletaSemanal = JSON.parse(JSON.stringify(DEFAULT_STATE.ruletaSemanal));
            } else {
                if (!data.ruletaSemanal.comidas || !Array.isArray(data.ruletaSemanal.comidas)) data.ruletaSemanal.comidas = [];
                if (!data.ruletaSemanal.vestimenta || !Array.isArray(data.ruletaSemanal.vestimenta)) data.ruletaSemanal.vestimenta = [];
                if (!data.ruletaSemanal.musica || !Array.isArray(data.ruletaSemanal.musica)) data.ruletaSemanal.musica = [];
                if (!data.ruletaSemanal.seleccionActiva) data.ruletaSemanal.seleccionActiva = { comida: "Sin opciones registradas", vestimenta: "Sin opciones registradas", musica: "Sin opciones registradas", fechaGiro: "Pendiente" };
                if (!data.ruletaSemanal.historialGiros || !Array.isArray(data.ruletaSemanal.historialGiros)) data.ruletaSemanal.historialGiros = [];
            }
            if (!data.finanzas) {
                data.finanzas = JSON.parse(JSON.stringify(DEFAULT_STATE.finanzas));
            } else {
                if (!data.finanzas.cabecera) data.finanzas.cabecera = { nombre: data.jugador ? data.jugador.titulo : "Gabriel Arias", mes: "", objetivo: "" };
                if (!data.finanzas.ingresos || !Array.isArray(data.finanzas.ingresos)) data.finanzas.ingresos = [];
                if (!data.finanzas.gastos || !Array.isArray(data.finanzas.gastos)) data.finanzas.gastos = [];
                if (!data.finanzas.categoriasGastos || !Array.isArray(data.finanzas.categoriasGastos) || data.finanzas.categoriasGastos.length === 0) {
                    data.finanzas.categoriasGastos = JSON.parse(JSON.stringify(DEFAULT_STATE.finanzas.categoriasGastos));
                }
                if (!data.finanzas.deudas || !Array.isArray(data.finanzas.deudas)) data.finanzas.deudas = [];
                if (!data.finanzas.metas || !Array.isArray(data.finanzas.metas)) data.finanzas.metas = [];
                if (!data.finanzas.comparacionesAhorro || !Array.isArray(data.finanzas.comparacionesAhorro)) data.finanzas.comparacionesAhorro = [];
                if (!data.finanzas.tarjetas || !Array.isArray(data.finanzas.tarjetas)) data.finanzas.tarjetas = [];
                if (!data.finanzas.planificacionCompras || !Array.isArray(data.finanzas.planificacionCompras)) data.finanzas.planificacionCompras = [];
            }
            if (!data.calendario || !Array.isArray(data.calendario)) data.calendario = [];
            if (!data.cronogramaSemanal || !Array.isArray(data.cronogramaSemanal)) data.cronogramaSemanal = [];
            if (!data.registroDiarioCalendario) data.registroDiarioCalendario = {};
            if (!data.ideas || !Array.isArray(data.ideas)) {
                data.ideas = [];
            } else {
                // Reparar subcategorías huérfanas si existieran
                data.ideas.forEach(function(i) {
                    if (!i.categoria) i.categoria = "💡 Ideas & Proyectos";
                    if (i.categoria === "💭 Ideas y Pensamientos") i.categoria = "💡 Ideas & Proyectos";
                    if (i.categoria === "🛒 Compras") i.categoria = "🛒 Compras & Deseos";
                    if (i.categoria === "📊 Planes y Monitoreo de Ejecución") i.categoria = "📊 Planes & Metas";
                    if (i.categoria === "🧠 Cosas por Aprender") i.categoria = "📚 Base de Conocimientos";
                    if (i.categoria === "✅ Tareas Pendientes") i.categoria = "✅ Tareas Operativas";
                    if (i.subcategoria === "Sistemas & Apps") i.subcategoria = "💼 Trabajo, Programación y Proyectos Profesionales";
                    if (i.subcategoria === "Accesorios Moto") i.subcategoria = "👕 Ropa y Accesorios";
                    if (i.subcategoria === "Desarrollo Web") i.subcategoria = "💻 Programación y Tecnología";
                    if (!i.timestamp) i.timestamp = Date.now();
                });
            }
            if (!data.inventario) {
                data.inventario = {
                    productos: [],
                    categorias: [],
                    ventas: []
                };
            } else {
                if (!data.inventario.productos || !Array.isArray(data.inventario.productos)) data.inventario.productos = [];
                if (!data.inventario.categorias || !Array.isArray(data.inventario.categorias)) data.inventario.categorias = [];
                if (!data.inventario.ventas || !Array.isArray(data.inventario.ventas)) data.inventario.ventas = [];
            }
            if (!data.subappBoom) {
                data.subappBoom = JSON.parse(JSON.stringify(DEFAULT_STATE.subappBoom));
            }
            if (!data.subappBarberia) {
                data.subappBarberia = JSON.parse(JSON.stringify(DEFAULT_STATE.subappBarberia));
            } else {
                if (!Array.isArray(data.subappBarberia.clientes)) data.subappBarberia.clientes = [];
                if (!Array.isArray(data.subappBarberia.cortes)) data.subappBarberia.cortes = [];
                if (typeof data.subappBarberia.tiempoPromedioMetaMin !== 'number') data.subappBarberia.tiempoPromedioMetaMin = 30;
                if (!Array.isArray(data.subappBarberia.tiposCorte) || data.subappBarberia.tiposCorte.length === 0) {
                    data.subappBarberia.tiposCorte = JSON.parse(JSON.stringify(DEFAULT_STATE.subappBarberia.tiposCorte));
                }
            }
            if (!data.subappTrainer) {
                data.subappTrainer = JSON.parse(JSON.stringify(DEFAULT_STATE.subappTrainer));
            } else {
                if (!Array.isArray(data.subappTrainer.alumnos)) data.subappTrainer.alumnos = [];
                if (!Array.isArray(data.subappTrainer.sesiones)) data.subappTrainer.sesiones = [];
                if (!Array.isArray(data.subappTrainer.sesionesActivas)) data.subappTrainer.sesionesActivas = [];
                if (typeof data.subappTrainer.tiempoPromedioMetaMin !== 'number') data.subappTrainer.tiempoPromedioMetaMin = 60;
                if (!Array.isArray(data.subappTrainer.rutinasEnfoques)) {
                    data.subappTrainer.rutinasEnfoques = [];
                }
            }
            if (!data.subappReposteria || typeof data.subappReposteria !== 'object') {
                data.subappReposteria = JSON.parse(JSON.stringify(DEFAULT_STATE.subappReposteria));
            } else {
                if (typeof data.subappReposteria.enPlaneacion !== 'boolean') data.subappReposteria.enPlaneacion = true;
                if (typeof data.subappReposteria.notasPlaneacion !== 'string') data.subappReposteria.notasPlaneacion = '';
                if (!Array.isArray(data.subappReposteria.ideas)) data.subappReposteria.ideas = [];
            }
            if (!data.reproductorPlaylists || !Array.isArray(data.reproductorPlaylists)) {
                data.reproductorPlaylists = [];
            }
            if (!data.reproductorPlayStats || typeof data.reproductorPlayStats !== 'object') {
                data.reproductorPlayStats = {};
            }
            return data;
        } catch (e) {
            console.error("Error al leer de localStorage:", e);
            return JSON.parse(JSON.stringify(DEFAULT_STATE));
        }
    },
    safeSetRaw: function(key, rawValue) {
        try {
            localStorage.setItem(key, rawValue);
            return true;
        } catch (err) {
            console.warn("[MonarcaDB] Cuota localStorage alcanzada al guardar '" + key + "'. Liberando copias antiguas...", err);
            try {
                // 1. Intentar reducir el historial de backups manteniendo solo el más reciente (o vaciarlo si hace falta)
                var rawHist = localStorage.getItem('sistema_monarca_historial_backups');
                if (rawHist) {
                    try {
                        var arr = JSON.parse(rawHist);
                        if (Array.isArray(arr) && arr.length > 1) {
                            localStorage.setItem('sistema_monarca_historial_backups', JSON.stringify(arr.slice(0, 1)));
                        } else {
                            localStorage.removeItem('sistema_monarca_historial_backups');
                        }
                    } catch (parseErr) {
                        localStorage.removeItem('sistema_monarca_historial_backups');
                    }
                    try {
                        localStorage.setItem(key, rawValue);
                        return true;
                    } catch (eRetry1) {}
                }
                // 2. Si aún falta espacio, eliminar historial completo y backup de emergencia redundante
                localStorage.removeItem('sistema_monarca_historial_backups');
                localStorage.removeItem('sistema_monarca_backup_emergencia');
                localStorage.setItem(key, rawValue);
                return true;
            } catch (errFinal) {
                console.error("[MonarcaDB] Error crítico guardando en localStorage tras liberar backups:", errFinal);
                if (!window._MONARCA_QUOTA_ALERT_SHOWN || (Date.now() - window._MONARCA_QUOTA_ALERT_SHOWN > 30000)) {
                    window._MONARCA_QUOTA_ALERT_SHOWN = Date.now();
                    try {
                        var mb = ((rawValue ? rawValue.length : 0) * 2 / (1024 * 1024)).toFixed(2);
                        alert("⚠️ Aviso de Almacenamiento Local: no se pudo guardar en localStorage (" + mb + " MB). El cambio intentará respaldarse en Firebase Cloud.");
                    } catch (ignored) {}
                }
                return false;
            }
        }
    },
    save: function(state, esAccionUsuario) {
        try {
            if (!state) return;
            if (window._isSyncingFromRemote) {
                // Durante la recepción de un snapshot remoto, actualizar solo almacenamiento local sin disparar eco a nube
                this.safeSetRaw(MONARCA_STORAGE_KEY, JSON.stringify(state));
                return;
            }
            if (esAccionUsuario !== false) {
                state._ultimaActualizacion = Date.now();
                try {
                    localStorage.setItem('sistema_monarca_sync_pendiente', String(state._ultimaActualizacion));
                } catch (ignored) {}
            }
            this.safeSetRaw(MONARCA_STORAGE_KEY, JSON.stringify(state));

            // Sincronización en tiempo real hacia Firebase Firestore (solo para acciones del usuario)
            if (esAccionUsuario !== false && window.MonarcaCloud && typeof window.MonarcaCloud.guardarEnNube === 'function') {
                window.MonarcaCloud.guardarEnNube(state);
            }
        } catch (e) {
            console.error("Error al guardar en localStorage:", e);
        }
    },
    exportBackup: function() {
        var now = new Date();
        var fechaStr = now.getFullYear() + "-" + 
            String(now.getMonth() + 1).padStart(2, '0') + "-" + 
            String(now.getDate()).padStart(2, '0') + "_" + 
            String(now.getHours()).padStart(2, '0') + "h" + 
            String(now.getMinutes()).padStart(2, '0');
        var fileName = "sistema_monarca_backup_" + fechaStr + ".json";
        var jsonText = JSON.stringify(APP_STATE, null, 2);
        
        var blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", url);
        downloadAnchor.setAttribute("download", fileName);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
    },

    shareBackup: async function() {
        var now = new Date();
        var fechaStr = now.getFullYear() + "-" + 
            String(now.getMonth() + 1).padStart(2, '0') + "-" + 
            String(now.getDate()).padStart(2, '0') + "_" + 
            String(now.getHours()).padStart(2, '0') + "h" + 
            String(now.getMinutes()).padStart(2, '0');
        var fileName = "sistema_monarca_backup_" + fechaStr + ".json";
        var jsonText = JSON.stringify(APP_STATE, null, 2);
        var blob = new Blob([jsonText], { type: "application/json" });
        var file = new File([blob], fileName, { type: "application/json" });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    title: "Respaldo Sistema Monarca",
                    text: "Datos actualizados de Sistema Monarca (" + fechaStr + ")",
                    files: [file]
                });
                return true;
            } catch (err) {
                if (err.name !== 'AbortError') {
                    console.warn("Share failed, falling back to download:", err);
                    MonarcaDB.exportBackup();
                }
                return false;
            }
        } else {
            // Fallback: descarga directa y sugerencia de envío
            MonarcaDB.exportBackup();
            alert("Descargando archivo JSON... Puedes enviártelo a tu teléfono por WhatsApp, Telegram o Google Drive.");
            return false;
        }
    },

    generateSyncCode: function() {
        try {
            var rawStr = JSON.stringify(APP_STATE);
            // Codificación UTF-8 segura en Base64
            var utf8Bytes = encodeURIComponent(rawStr).replace(/%([0-9A-F]{2})/g, function(match, p1) {
                return String.fromCharCode('0x' + p1);
            });
            var b64 = btoa(utf8Bytes);
            return "MONARCA_SYNC_" + b64;
        } catch (e) {
            console.error("Error generando código de sincronización:", e);
            return JSON.stringify(APP_STATE);
        }
    },

    decodeSyncCode: function(codigo) {
        if (!codigo || typeof codigo !== 'string') {
            throw new Error("El código de sincronización está vacío.");
        }
        var str = codigo.trim();
        if (str.startsWith("MONARCA_SYNC_")) {
            str = str.replace("MONARCA_SYNC_", "");
            var decodedBytes = atob(str);
            var jsonStr = decodeURIComponent(Array.prototype.map.call(decodedBytes, function(c) {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            return JSON.parse(jsonStr);
        } else {
            return JSON.parse(str);
        }
    },

    applySyncData: function(data) {
        if (!data || typeof data !== 'object') {
            throw new Error("Estructura de datos inválida.");
        }
        // Validar que tenga al menos uno de los campos nucleares
        if (!data.jugador && !data.finanzas && !data.ideas && !data.misiones) {
            throw new Error("Los datos no corresponden a una copia válida de Sistema Monarca.");
        }

        APP_STATE = data;
        MonarcaDB.save(APP_STATE);
        alert("🎉 ¡Sincronización completada con éxito! Tus datos se han actualizado.");
        location.reload();
    },

    importBackup: function(file) {
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(e) {
            try {
                var imported = JSON.parse(e.target.result);
                if (imported && (imported.jugador || imported.finanzas || imported.ideas || imported.misiones)) {
                    var nJugador = imported.jugador ? (imported.jugador.titulo + " (Nivel " + imported.jugador.nivel + ")") : "Sin perfil";
                    var nFinanzas = (imported.finanzas && imported.finanzas.ingresos) ? imported.finanzas.ingresos.length : 0;
                    var nIdeas = imported.ideas ? imported.ideas.length : 0;
                    var nMis = imported.misiones ? imported.misiones.length : 0;

                    var msg = "¿Confirmas restaurar este respaldo?\n\n" +
                              "• Jugador: " + nJugador + "\n" +
                              "• Misiones: " + nMis + "\n" +
                              "• Finanzas: " + nFinanzas + " ingresos\n" +
                              "• Ideas: " + nIdeas + "\n\n" +
                              "Tus datos actuales en este dispositivo se reemplazarán con los de este archivo.";
                    
                    if (confirm(msg)) {
                        APP_STATE = imported;
                        MonarcaDB.save(APP_STATE);
                        alert("¡Copia de seguridad restaurada con éxito!");
                        location.reload();
                    }
                } else {
                    alert("El archivo seleccionado no tiene un formato válido de Sistema Monarca.");
                }
            } catch (err) {
                alert("Error al importar archivo: " + err.message);
            }
        };
        reader.readAsText(file);
    },

    resetDefault: function() {
        if (confirm("⚠️ ¿Estás seguro de que deseas restablecer de fábrica el sistema?\n\nEsta acción eliminará todos los datos de prueba y ejemplos por defecto (contactos, ruleta, ideas, finanzas, tareas y entrenamientos), dejando el sistema 100% limpio para que configures únicamente tus propias opciones.")) {
            localStorage.removeItem(MONARCA_STORAGE_KEY);
            APP_STATE = JSON.parse(JSON.stringify(DEFAULT_STATE));
            MonarcaDB.save(APP_STATE);
            alert("✓ Sistema restablecido de fábrica con éxito. Todas las áreas han quedado 100% limpias.");
            location.reload();
        }
    }
};

// Estado global de la aplicación en memoria
var APP_STATE = MonarcaDB.get();

// ==========================================================================
// 2. INICIALIZACIÓN Y NAVEGACIÓN
// ==========================================================================

window.addEventListener('DOMContentLoaded', function() {
    inicializarSistema();
});

function inicializarSistema(omitirLecturaLocal) {
    if (!omitirLecturaLocal || !window.APP_STATE) {
        APP_STATE = MonarcaDB.get();
    }
    if (typeof actualizarDesgasteDiarioAutomatico === 'function') {
        actualizarDesgasteDiarioAutomatico();
    } else {
        verificarRecuperacionMentalDiaria();
    }
    renderizarJugador(APP_STATE.jugador);
    if (typeof cargarEstadoPersonal === 'function') {
        cargarEstadoPersonal();
    } else if (typeof renderizarBarrasFatiga === 'function') {
        renderizarBarrasFatiga(APP_STATE.fatiga);
    }
    if (typeof renderizarDesgloseCuerpoAnatomico === 'function') renderizarDesgloseCuerpoAnatomico();
    if (typeof renderizarDesgloseMenteCognitiva === 'function') renderizarDesgloseMenteCognitiva();
    if (typeof inicializarBancoDeIdeas === 'function') inicializarBancoDeIdeas();
    if (typeof actualizarSelectoresPlaylistRutinas === 'function') actualizarSelectoresPlaylistRutinas();
    if (typeof iniciarMotorRecordatoriosCalendario === 'function') iniciarMotorRecordatoriosCalendario();
    if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
    if (typeof window.programarAlarmaHoraDormirNativa === 'function') window.programarAlarmaHoraDormirNativa();
    if (typeof renderizarVistaHome === 'function') renderizarVistaHome();

    // Historial inicial para soporte del botón atrás en móvil / PWA
    var vistaInicial = (omitirLecturaLocal && window.VISTA_ACTUAL) ? window.VISTA_ACTUAL : 'vista-home';
    try {
        if (!history.state || !history.state.vista) {
            history.replaceState({ vista: vistaInicial }, '', '#' + vistaInicial);
        }
    } catch(e) {}
    window.VISTA_ACTUAL = vistaInicial;
}

window.VISTA_ACTUAL = 'vista-home';

function cambiarVista(vistaId, noPushState, opts) {
    if (!vistaId) return;
    opts = opts || {};

    // Redirecciones de conveniencia hacia pestañas internas
    if (vistaId === 'vista-misiones') {
        cambiarVista('vista-acciones-progresion', noPushState, opts);
        if (window.VISTA_ACTUAL === 'vista-acciones-progresion' && typeof cambiarTabAccionesDesarrollo === 'function') cambiarTabAccionesDesarrollo('habitos', opts);
        return;
    }
    if (vistaId === 'vista-quests-diarios') {
        cambiarVista('vista-acciones-progresion', noPushState, opts);
        if (window.VISTA_ACTUAL === 'vista-acciones-progresion' && typeof cambiarTabAccionesDesarrollo === 'function') cambiarTabAccionesDesarrollo('quests', opts);
        return;
    }
    if (vistaId === 'vista-habilidades') {
        cambiarVista('vista-acciones-progresion', noPushState, opts);
        if (window.VISTA_ACTUAL === 'vista-acciones-progresion' && typeof cambiarTabAccionesDesarrollo === 'function') cambiarTabAccionesDesarrollo('skills', opts);
        return;
    }
    if (vistaId === 'vista-mente' || vistaId === 'vista-gimnasio-mental') {
        cambiarVista('vista-estado-personal', noPushState, opts);
        return;
    }
    if (vistaId === 'vista-banco-mental') {
        cambiarVista('vista-ejercicios', noPushState, opts);
        if (window.VISTA_ACTUAL === 'vista-ejercicios' && typeof cambiarCategoriaEjercicios === 'function') cambiarCategoriaEjercicios('banco-mental');
        return;
    }
    if (vistaId === 'vista-gym') {
        cambiarVista('vista-ejercicios', noPushState, opts);
        if (window.VISTA_ACTUAL === 'vista-ejercicios' && typeof cambiarCategoriaEjercicios === 'function') cambiarCategoriaEjercicios('rutinas');
        return;
    }

    var vistaAnterior = window.VISTA_ACTUAL || 'vista-home';

    // Guardián de salida de rutina activa incompleta (v11.09 / v11.25): pregunta motivo y muestra % + penitencia EXP
    if (
        vistaAnterior === 'vista-detalle-rutina-dinamica' &&
        vistaId !== 'vista-detalle-rutina-dinamica' &&
        !opts.forzarSalidaRutina &&
        typeof window.interceptarSalidaRutinaIncompleta === 'function'
    ) {
        if (window.interceptarSalidaRutinaIncompleta(vistaId, !!noPushState)) {
            return;
        }
    }

    // Guardián de salida de Quest Diaria Obligatoria activa (v11.25)
    var saliendoDeVistaQuests = (
        vistaAnterior === 'vista-quests-diarios' ||
        (vistaAnterior === 'vista-acciones-progresion' && (!window.TAB_ACCIONES_DESARROLLO_ACTIVA || window.TAB_ACCIONES_DESARROLLO_ACTIVA === 'habitos'))
    );
    if (
        saliendoDeVistaQuests &&
        vistaId !== vistaAnterior &&
        vistaId !== 'vista-detalle-rutina-dinamica' &&
        !opts.forzarSalidaQuest &&
        typeof window.interceptarSalidaQuestObligatoria === 'function'
    ) {
        if (window.interceptarSalidaQuestObligatoria(vistaId, !!noPushState)) {
            return;
        }
    }

    window.VISTA_ACTUAL = vistaId;

    // Manejo de historial para soporte nativo del botón de retroceso (Android / Gesture navigation)
    if (!noPushState && vistaId !== vistaAnterior) {
        try {
            history.pushState({ vista: vistaId }, '', '#' + vistaId);
        } catch(e) {}
    }

    var tabs = document.getElementsByClassName('tab-content');
    for (var i = 0; i < tabs.length; i++) {
        tabs[i].classList.remove('active');
    }
    
    var vistaActiva = document.getElementById(vistaId);
    if (vistaActiva) {
        vistaActiva.classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Sincronizar estado visual de la barra HUD inferior flotante
    try {
        var hudItems = document.querySelectorAll('.monarca-bottom-hud .bottom-hud-item');
        hudItems.forEach(function(item) {
            var dataHud = item.getAttribute('data-hud');
            var oc = item.getAttribute('onclick') || '';
            if (vistaId === 'vista-home' && (dataHud === 'home' || oc.indexOf('abrirSeccionHome') !== -1 || oc.indexOf("'vista-home'") !== -1)) {
                item.classList.add('active');
            } else if (vistaId === 'vista-menu' && (dataHud === 'apps' || oc.indexOf("'vista-menu'") !== -1)) {
                item.classList.add('active');
            } else if ((vistaId === 'vista-perfil' || vistaId === 'vista-autopc') && (dataHud === 'perfil' || oc.indexOf("'vista-perfil'") !== -1)) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
        if (typeof actualizarBadgeNotificaciones === 'function') {
            actualizarBadgeNotificaciones();
        }
    } catch(e) {}

    if (vistaId !== 'vista-home' && typeof detenerRelojHome === 'function') {
        detenerRelojHome();
    }
    if (vistaId !== 'vista-autopc' && window.PCCmd && typeof window.PCCmd.alSalir === 'function') {
        window.PCCmd.alSalir();
    }
    if (vistaId !== 'vista-perfil' && vistaId !== 'vista-autopc' && typeof detenerTimerMonitorAutoPCPerfil === 'function') {
        detenerTimerMonitorAutoPCPerfil();
    }

    switch(vistaId) {
        case 'vista-home':
            if (typeof renderizarVistaHome === 'function') renderizarVistaHome();
            break;
        case 'vista-menu':
            renderizarJugador(APP_STATE.jugador);
            break;
        case 'vista-perfil':
            cargarPerfil();
            break;
        case 'vista-autopc':
            if (typeof cargarVistaAutoPC === 'function') cargarVistaAutoPC();
            else cargarPerfil();
            break;
        case 'vista-papeles':
            if (typeof cargarVistaPapeles === 'function') cargarVistaPapeles();
            else cargarPerfil();
            break;
        case 'vista-acciones-progresion':
            if (typeof cambiarTabAccionesDesarrollo === 'function') {
                var tabAD = (window.TAB_ACCIONES_DESARROLLO_ACTIVA && window.TAB_ACCIONES_DESARROLLO_ACTIVA !== 'conocimiento') ? window.TAB_ACCIONES_DESARROLLO_ACTIVA : 'quests';
                cambiarTabAccionesDesarrollo(tabAD);
            }
            break;
        case 'vista-ejercicios':
            cargarEjercicios();
            break;
        case 'vista-estado-personal':
            cargarEstadoPersonal();
            break;
        case 'vista-finanzas':
            cargarFinanzas();
            break;
        case 'vista-ideas':
            cargarIdeas();
            break;
        case 'vista-conocimiento':
            if (typeof cargarConocimientos === 'function') cargarConocimientos();
            break;
        case 'vista-labores':
            if (typeof cargarLabores === 'function') cargarLabores();
            break;
        case 'vista-subapp-boom':
            if (typeof cargarSubAppBoom === 'function') cargarSubAppBoom();
            break;
        case 'vista-subapp-barberia':
            if (typeof cargarSubAppBarberia === 'function') cargarSubAppBarberia();
            break;
        case 'vista-subapp-trainer':
            if (typeof cargarSubAppTrainer === 'function') cargarSubAppTrainer();
            break;
        case 'vista-subapp-reposteria':
            if (typeof cargarSubAppReposteria === 'function') cargarSubAppReposteria();
            break;
        case 'vista-subapp-aleatorios':
            if (typeof cargarSubAppTrabajosAleatorios === 'function') cargarSubAppTrabajosAleatorios();
            break;
        case 'vista-subapp-trading':
            if (typeof cargarSubAppTrading === 'function') cargarSubAppTrading();
            break;
        case 'vista-personas':
            if (typeof cargarAgendaPersonas === 'function') cargarAgendaPersonas();
            break;
        case 'vista-ruleta':
            if (typeof cargarRuletaSemanal === 'function') cargarRuletaSemanal();
            break;
        case 'vista-calendario':
            renderizarCalendario();
            break;
        case 'vista-inventario':
            if (typeof cargarInventario === 'function') cargarInventario();
            break;
        case 'vista-ia':
            if (typeof cargarVistaIA === 'function') cargarVistaIA();
            break;
        case 'vista-yo':
            break;
        case 'vista-curriculum':
            break;
        case 'vista-planes':
            if (typeof cargarVistaPlanes === 'function') cargarVistaPlanes();
            break;
        case 'vista-reparticion':
            if (typeof renderizarReparticionFinanzas === 'function') renderizarReparticionFinanzas();
            break;
    }
}

// ==========================================================================
// GESTOR DE RETROCESO INTELIGENTE (GESTOS ANDROID, PWA Y CAPACITOR v10.28)
// ==========================================================================

var MONARCA_ULTIMO_BACK_TIMESTAMP = 0;

function mostrarToastRetrocesoSalir() {
    var toast = document.getElementById('monarca-toast-back-exit');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'monarca-toast-back-exit';
        toast.style.cssText = 'position:fixed;bottom:85px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.95);color:#f8fafc;padding:10px 18px;border-radius:24px;border:1px solid rgba(255,255,255,0.18);font-size:12.5px;font-weight:700;z-index:99999;box-shadow:0 8px 24px rgba(0,0,0,0.6);pointer-events:none;transition:opacity 0.25s ease;display:flex;align-items:center;gap:8px;';
        toast.innerHTML = '<span>🔙</span> <span>Toca atrás otra vez para salir</span>';
        document.body.appendChild(toast);
    }
    toast.style.opacity = '1';
    toast.style.display = 'flex';
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(function() {
        toast.style.opacity = '0';
        setTimeout(function() { toast.style.display = 'none'; }, 260);
    }, 2200);
}

function retrocederNavegacionMonarca() {
    // 1. Cerrar modales abiertos prioritariamente (protegiendo alertas de quests obligatorias v11.25)
    var modalQuestAlerta = document.getElementById('modal-alerta-quest-activada');
    if (
        modalQuestAlerta &&
        modalQuestAlerta.style &&
        modalQuestAlerta.style.display &&
        modalQuestAlerta.style.display !== 'none' &&
        typeof window.manejarIntentoSalidaAlertaQuestObligatoria === 'function'
    ) {
        if (window.manejarIntentoSalidaAlertaQuestObligatoria()) {
            try {
                history.pushState({ vista: window.VISTA_ACTUAL || 'vista-home' }, '', '#' + (window.VISTA_ACTUAL || 'vista-home'));
            } catch(e) {}
            return true;
        }
    }

    // Cerrar drawer de conversaciones IA en móvil si está abierto (v11.27)
    if (window.VISTA_ACTUAL === 'vista-ia' && window.IA_RUNTIME && window.IA_RUNTIME.drawerAbierto && typeof toggleDrawerConversacionesIA === 'function') {
        toggleDrawerConversacionesIA(false);
        try {
            history.pushState({ vista: 'vista-ia' }, '', '#vista-ia');
        } catch(e) {}
        return true;
    }

    var modales = document.querySelectorAll('.modal-overlay, #modal-jarvis-voz, #modal-asistente-rapido, #modal-alerta-quest-activada, #modal-calentamiento-sesion');
    for (var i = 0; i < modales.length; i++) {
        var m = modales[i];
        if (m && m.style && m.style.display && m.style.display !== 'none') {
            if (m.id === 'modal-permisos-sistema' && typeof cerrarModalPermisosSistema === 'function') {
                cerrarModalPermisosSistema('back');
            } else {
                m.style.display = 'none';
            }
            if (typeof detenerEscuchaJarvis === 'function') {
                try { detenerEscuchaJarvis(); } catch(e) {}
            }
            try {
                history.pushState({ vista: window.VISTA_ACTUAL || 'vista-home' }, '', '#' + (window.VISTA_ACTUAL || 'vista-home'));
            } catch(e) {}
            return true;
        }
    }

    var vistaActual = window.VISTA_ACTUAL || 'vista-home';

    // 2. Si está en el detalle de la rutina dinámica, regresar al hub de ejercicios sin destruir la sesión
    if (vistaActual === 'vista-detalle-rutina-dinamica') {
        if (typeof guardarEstadoSesionActivaEnStorage === 'function') {
            try { guardarEstadoSesionActivaEnStorage(); } catch(e) {}
        }
        cambiarVista('vista-ejercicios');
        return true;
    }

    if (vistaActual === 'vista-autopc' || vistaActual === 'vista-papeles') {
        cambiarVista('vista-perfil');
        return true;
    }

    if (vistaActual === 'vista-subapp-reposteria' || vistaActual === 'vista-subapp-aleatorios' || vistaActual === 'vista-subapp-trading') {
        if (typeof cerrarWebSocketTrading === 'function') cerrarWebSocketTrading();
        cambiarVista('vista-labores');
        return true;
    }

    // 3. Si está en cualquier módulo, volver a Apps; si está en Apps, volver a Home
    if (vistaActual === 'vista-menu') {
        cambiarVista('vista-home');
        return true;
    }
    if (vistaActual !== 'vista-home') {
        cambiarVista('vista-menu');
        return true;
    }

    // 4. Si ya está en vista-home: prevenir cierre accidental mediante doble confirmación (2.2s)
    var ahora = Date.now();
    if (ahora - MONARCA_ULTIMO_BACK_TIMESTAMP < 2200) {
        // Segundo toque consecutivo: permitir salir de la app
        if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
            try { window.Capacitor.Plugins.App.exitApp(); } catch(e) {}
        }
        return false;
    } else {
        MONARCA_ULTIMO_BACK_TIMESTAMP = ahora;
        mostrarToastRetrocesoSalir();
        try {
            history.pushState({ vista: 'vista-home' }, '', '#vista-home');
        } catch(e) {}
        return true;
    }
}

// Escuchador popstate de gestos del sistema y flecha atrás en navegador / PWA
window.addEventListener('popstate', function(event) {
    retrocederNavegacionMonarca();
});

// Soporte nativo para botón atrás de Android vía Capacitor
if (typeof window !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
        try {
            if (!history.state) {
                history.replaceState({ vista: 'vista-home' }, '', '#vista-home');
                history.pushState({ vista: window.VISTA_ACTUAL || 'vista-home' }, '', '#' + (window.VISTA_ACTUAL || 'vista-home'));
            }
        } catch(e) {}

        if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
            try {
                window.Capacitor.Plugins.App.addListener('backButton', function(canGoBack) {
                    retrocederNavegacionMonarca();
                });
            } catch(e) {
                console.warn("[Capacitor BackButton]", e);
            }
        }
    });
}


function verificarRecuperacionMentalDiaria() {
    if (typeof actualizarDesgasteDiarioAutomatico === 'function') {
        actualizarDesgasteDiarioAutomatico();
        return;
    }

    if (!APP_STATE.fatigaMentalDiaria) {
        APP_STATE.fatigaMentalDiaria = JSON.parse(JSON.stringify(DEFAULT_STATE.fatigaMentalDiaria));
    }
    var fMental = APP_STATE.fatigaMentalDiaria;
    var hoyStr = obtenerClaveFechaLocal();
    if (fMental.ultimoDia !== hoyStr) {
        if (!fMental.historial) fMental.historial = [];
        fMental.historial.unshift({
            fecha: fMental.ultimoDia || "Ayer",
            nivelCierre: fMental.nivel || 0,
            estadoCierre: fMental.estado || "Mente Despejada"
        });
        if (fMental.historial.length > 14) fMental.historial.pop();

        // Amanece en 0% como requiere la mecánica de nuevo día
        fMental.nivel = 0;
        fMental.ultimoDia = hoyStr;
        fMental.estado = "Mente Despejada (0% Desgaste)";
        MonarcaDB.save(APP_STATE);
    }
}

// ==========================================================================
// 3. JUGADOR, EXP Y NIVEL
// ==========================================================================

function renderizarJugador(datos) {
    if (!datos) datos = APP_STATE.jugador || DEFAULT_STATE.jugador;
    var tituloElem = document.getElementById('player-title');
    var nivelElem = document.getElementById('player-level');
    var verMenuElem = document.getElementById('menu-app-version');
    var titulo = datos.titulo || "Gabriel Arias";
    if (tituloElem) tituloElem.innerText = titulo;
    if (nivelElem) nivelElem.innerText = "Nivel: " + (datos.nivel || 1) + " · Progreso EXP: " + (datos.exp || 0) + " / " + (datos.expMax || 100);
    if (verMenuElem && typeof MONARCA_APP_VERSION !== 'undefined') {
        verMenuElem.textContent = 'v' + String(MONARCA_APP_VERSION).replace(/^v/i, '');
    }
    if (typeof renderizarPulsoDiarioHome === 'function') {
        var vh = document.getElementById('vista-home');
        if (vh && vh.classList.contains('active')) {
            renderizarPulsoDiarioHome();
        }
    }
}

function sumarExp(cantidad) {
    if (!APP_STATE.jugador) APP_STATE.jugador = { titulo: "Gabriel Arias", nivel: 1, exp: 0, expMax: 100 };
    APP_STATE.jugador.exp = (APP_STATE.jugador.exp || 0) + cantidad;
    var subioNivel = false;
    while (APP_STATE.jugador.exp >= APP_STATE.jugador.expMax) {
        APP_STATE.jugador.exp -= APP_STATE.jugador.expMax;
        APP_STATE.jugador.nivel = (APP_STATE.jugador.nivel || 1) + 1;
        APP_STATE.jugador.expMax = Math.round(APP_STATE.jugador.expMax * 1.25);
        if (!APP_STATE.perfil) APP_STATE.perfil = { str: 10, int: 10, vit: 10, mp: 100 };
        APP_STATE.perfil.str = (APP_STATE.perfil.str || 10) + 1;
        APP_STATE.perfil.int = (APP_STATE.perfil.int || 10) + 1;
        APP_STATE.perfil.vit = (APP_STATE.perfil.vit || 10) + 1;
        APP_STATE.perfil.mp = (APP_STATE.perfil.mp || 100) + 10;
        subioNivel = true;
    }
    APP_STATE.jugador.expActualizadaEn = Date.now();
    MonarcaDB.save(APP_STATE);
    renderizarJugador(APP_STATE.jugador);
    if (subioNivel) {
        setTimeout(function() {
            alert("🎉 ¡SUBISTE DE NIVEL! Ahora eres Nivel " + APP_STATE.jugador.nivel + ". ¡Tus atributos han aumentado!");
        }, 150);
    }
}

function restarExp(cantidad) {
    if (!APP_STATE.jugador) APP_STATE.jugador = { titulo: "Gabriel Arias", nivel: 1, exp: 0, expMax: 100 };
    var expActual = Number(APP_STATE.jugador.exp) || 0;
    var deducir = Math.max(0, Number(cantidad) || 0);
    APP_STATE.jugador.exp = Math.max(0, expActual - deducir);
    APP_STATE.jugador.expActualizadaEn = Date.now();
    MonarcaDB.save(APP_STATE);
    renderizarJugador(APP_STATE.jugador);
    return {
        antes: expActual,
        despues: APP_STATE.jugador.exp,
        deducidoReal: Math.max(0, expActual - APP_STATE.jugador.exp),
        penalizacionSolicitada: deducir
    };
}

// ==========================================================================
// 4. ASISTENTE FLOTANTE DE CAPTURA RÁPIDA (ACCESO GLOBAL)
// ==========================================================================

var TAB_ASISTENTE_ACTIVO = 'finanza';
var MONARCA_ASISTENTE_FIN_PREFS_KEY = 'monarca_asistente_fin_prefs';
var MONARCA_ASISTENTE_CAT_MANUAL = false;
var MONARCA_ASISTENTE_FIN_MODO_OP = 'ahora'; // 'ahora' | 'programar' | 'pendientes'
var MONARCA_ASISTENTE_PEND_SEL = null;       // { fuente: 'gasto'|'compra'|'ingreso', id: '...' }

function _obtenerPrefsAsistenteFinanza() {
    var def = { moneda: 'VES', tasaTipo: 'bcv', tarjetaId: '' };
    try {
        if (typeof localStorage === 'undefined') return def;
        var raw = localStorage.getItem(MONARCA_ASISTENTE_FIN_PREFS_KEY);
        if (!raw) return def;
        var parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return def;
        return {
            moneda: (parsed.moneda === 'USD') ? 'USD' : 'VES',
            tasaTipo: (parsed.tasaTipo === 'paralelo' || parsed.tasaTipo === 'eur') ? parsed.tasaTipo : 'bcv',
            tarjetaId: String(parsed.tarjetaId || '')
        };
    } catch (e) {
        return def;
    }
}

function _guardarPrefsAsistenteFinanza(patch) {
    try {
        if (typeof localStorage === 'undefined') return;
        var next = Object.assign(_obtenerPrefsAsistenteFinanza(), patch || {});
        localStorage.setItem(MONARCA_ASISTENTE_FIN_PREFS_KEY, JSON.stringify(next));
    } catch (e) {}
}

function _obtenerConversionAsistenteFinanza(rawVal, mon, tasaModo) {
    var monto = Math.max(0, Number(rawVal) || 0);
    var m = (mon === 'USD') ? 'USD' : 'VES';
    var tModo = (tasaModo === 'paralelo' || tasaModo === 'eur') ? tasaModo : 'bcv';
    if (typeof convertirMontoFinanzasAUsd === 'function') {
        return convertirMontoFinanzasAUsd(monto, m, tModo);
    }
    if (m === 'USD') {
        return { valido: true, usd: Math.round(monto * 100) / 100, bs: 0, tasaUsada: 0, tasaLabel: 'USD', monedaOrigen: 'USD' };
    }
    return { valido: false, usd: 0, bs: Math.round(monto * 100) / 100, tasaUsada: 0, tasaLabel: 'Sin tasa', monedaOrigen: 'VES' };
}

function _escaparHtmlAsistente(str) {
    if (typeof escaparHTML === 'function') return escaparHTML(str);
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function _formatearBsAsistente(val) {
    if (typeof formatearTasaBsDisplay === 'function') {
        return formatearTasaBsDisplay(val, 2);
    }
    return 'Bs. ' + (Number(val) || 0).toFixed(2);
}

function _refrescarChipsCategoriaAsistente(selectedCat) {
    var box = document.getElementById('asistente-fin-cat-chips');
    if (!box) return;
    Array.from(box.querySelectorAll('.asistente-quick-chip')).forEach(function(btn) {
        var cVal = btn.getAttribute('data-cat') || '';
        btn.classList.toggle('is-active', cVal === selectedCat);
    });
}

function poblarCategoriasAsistenteFinanza(preferirAlimentacion) {
    var select = document.getElementById('asistente-fin-categoria');
    var chipsBox = document.getElementById('asistente-fin-cat-chips');
    if (!select) return;

    var fin = APP_STATE.finanzas || DEFAULT_STATE.finanzas;
    var cats = (fin && fin.categoriasGastos && fin.categoriasGastos.length > 0)
        ? fin.categoriasGastos
        : DEFAULT_STATE.finanzas.categoriasGastos;

    var actual = select.value;
    var html = '';
    var chipsHtml = '';

    cats.forEach(function(cat) {
        var icon = _escaparHtmlAsistente(cat.icono || "🏷️");
        var nombre = String(cat.nombre || '');
        var nombreEsc = _escaparHtmlAsistente(nombre);
        html += '<option value="' + nombreEsc + '">' + icon + ' ' + nombreEsc + '</option>';
        if (nombre.toLowerCase().indexOf('prestam') === -1 && nombre.toLowerCase().indexOf('préstam') === -1) {
            chipsHtml += '<button type="button" class="asistente-quick-chip" data-cat="' + nombreEsc + '" onclick="seleccionarChipCategoriaAsistenteFinanza(this.getAttribute(\'data-cat\'))">' + icon + ' ' + nombreEsc + '</button>';
        }
    });

    select.innerHTML = html;
    if (chipsBox) chipsBox.innerHTML = chipsHtml;

    if (preferirAlimentacion || !actual) {
        var alim = cats.find(function(c) {
            return c && String(c.nombre || '').toLowerCase().indexOf('aliment') !== -1;
        });
        if (alim) {
            select.value = alim.nombre;
        } else if (actual) {
            select.value = actual;
        }
    } else if (actual) {
        select.value = actual;
    }
    alCambiarCategoriaAsistenteFinanza(false);
}

function seleccionarChipCategoriaAsistenteFinanza(catNombre) {
    var select = document.getElementById('asistente-fin-categoria');
    if (!select || !catNombre) return;
    select.value = catNombre;
    alCambiarCategoriaAsistenteFinanza(true);
}

function _actualizarBadgeSaldoTarjetaAsistente() {
    var pill = document.getElementById('asistente-fin-tarjeta-saldo-pill');
    var sel = document.getElementById('asistente-fin-tarjeta');
    if (!pill || !sel) return;
    var val = sel.value || '';
    if (!val || val === '__EFECTIVO__' || typeof asegurarArrayTarjetasFinanzas !== 'function' || typeof calcularEstadoTarjetaEnVivo !== 'function') {
        pill.style.display = 'none';
        pill.textContent = '';
        return;
    }
    var trj = asegurarArrayTarjetasFinanzas().find(function(x) { return x && x.id === val; });
    if (!trj) {
        pill.style.display = 'none';
        pill.textContent = '';
        return;
    }
    var est = calcularEstadoTarjetaEnVivo(trj);
    pill.style.display = 'inline-flex';
    pill.textContent = est.monedaBase === 'USD'
        ? ('$' + (Number(est.saldoUsd) || 0).toFixed(2) + ' USDT')
        : (_formatearBsAsistente(est.saldoBs) + ' · $' + (Number(est.valorActualUsd) || 0).toFixed(2));
}

function poblarTarjetasAsistenteFinanza() {
    var sel = document.getElementById('asistente-fin-tarjeta');
    if (!sel) return;

    var tarjetas = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
    var cache = (typeof leerCacheTasasBCV === 'function') ? (leerCacheTasasBCV() || {}) : {};
    var prev = sel.value || _obtenerPrefsAsistenteFinanza().tarjetaId || '';

    var html = '<option value="">' + (tarjetas.length > 0 ? '-- Selecciona tarjeta / cuenta --' : '💵 Efectivo / Sin tarjeta') + '</option>';
    if (tarjetas.length > 0) {
        html += '<option value="__EFECTIVO__">💵 Efectivo / Sin tarjeta</option>';
    }
    tarjetas.forEach(function(t) {
        var est = (typeof calcularEstadoTarjetaEnVivo === 'function') ? calcularEstadoTarjetaEnVivo(t, cache) : { monedaBase: 'USD', saldoUsd: 0, saldoBs: 0, valorActualUsd: 0 };
        var titulo = _escaparHtmlAsistente((typeof construirTituloTarjeta === 'function') ? construirTituloTarjeta(t) : (t.alias || t.banco || 'Tarjeta'));
        var saldoTxt = est.monedaBase === 'USD'
            ? ('$' + (Number(est.saldoUsd) || 0).toFixed(2) + ' USDT')
            : (_formatearBsAsistente(est.saldoBs) + ' · $' + (Number(est.valorActualUsd) || 0).toFixed(2));
        var idEsc = _escaparHtmlAsistente(t.id || '');
        html += '<option value="' + idEsc + '">' + titulo + ' (' + _escaparHtmlAsistente(saldoTxt) + ')</option>';
    });
    sel.innerHTML = html;

    if (prev && (prev === '__EFECTIVO__' || tarjetas.some(function(t) { return t && t.id === prev; }))) {
        sel.value = prev;
    } else if (tarjetas.length === 1) {
        sel.value = tarjetas[0].id;
    }
    _actualizarBadgeSaldoTarjetaAsistente();
}

function seleccionarMonedaAsistenteFinanza(mon, omitirGuardar) {
    var m = (mon === 'USD') ? 'USD' : 'VES';
    var inMon = document.getElementById('asistente-fin-moneda');
    var btnVes = document.getElementById('btn-asistente-mon-ves');
    var btnUsd = document.getElementById('btn-asistente-mon-usd');
    var selTasa = document.getElementById('asistente-fin-tasa-tipo');
    var pref = document.getElementById('asistente-fin-monto-prefijo');
    var inM = document.getElementById('asistente-fin-monto');

    if (inMon) inMon.value = m;
    if (btnVes) {
        btnVes.classList.toggle('is-active', m === 'VES');
        btnVes.setAttribute('aria-pressed', m === 'VES' ? 'true' : 'false');
    }
    if (btnUsd) {
        btnUsd.classList.toggle('is-active', m === 'USD');
        btnUsd.setAttribute('aria-pressed', m === 'USD' ? 'true' : 'false');
    }
    if (pref) {
        pref.textContent = (m === 'VES') ? 'Bs.' : '$';
        pref.style.color = (m === 'VES') ? '#38bdf8' : '#34d399';
    }
    if (inM) inM.placeholder = '0.00';
    if (selTasa) selTasa.style.display = 'block';

    if (!omitirGuardar) {
        _guardarPrefsAsistenteFinanza({ moneda: m });
    }
    alCambiarMontoAsistenteFinanza(inM ? inM.value : '');
}

function alCambiarTarjetaAsistenteFinanza() {
    var sel = document.getElementById('asistente-fin-tarjeta');
    if (!sel) return;
    var val = sel.value || '';
    _guardarPrefsAsistenteFinanza({ tarjetaId: val });
    _actualizarBadgeSaldoTarjetaAsistente();

    var inM = document.getElementById('asistente-fin-monto');
    var selTasa = document.getElementById('asistente-fin-tasa-tipo');
    var sinMonto = !inM || !String(inM.value || '').trim();

    if (val && val !== '__EFECTIVO__' && typeof asegurarArrayTarjetasFinanzas === 'function' && typeof calcularEstadoTarjetaEnVivo === 'function') {
        var trj = asegurarArrayTarjetasFinanzas().find(function(x) { return x && x.id === val; });
        if (trj) {
            var est = calcularEstadoTarjetaEnVivo(trj);
            if (est.monedaBase === 'VES' && selTasa && est.tasaTipo) {
                selTasa.value = (est.tasaTipo === 'paralelo' || est.tasaTipo === 'eur') ? est.tasaTipo : 'bcv';
            }
            if (sinMonto) {
                seleccionarMonedaAsistenteFinanza(est.monedaBase === 'USD' ? 'USD' : 'VES');
                return;
            }
        }
    }
    alCambiarMontoAsistenteFinanza(inM ? inM.value : '');
}

function _detectarCategoriaPorConceptoAsistente(texto) {
    var txt = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!txt) return '';
    var reglas = [
        { kw: ['comida', 'almuerzo', 'cena', 'desayuno', 'hamburguesa', 'perro', 'pizza', 'arepa', 'empanada', 'pan', 'pollo', 'carne', 'queso', 'mercado', 'super', 'bodega', 'cafe', 'jugo', 'refresco', 'helado', 'dulce', 'restaurante', 'agua', 'fruta', 'verdura', 'harina', 'arroz', 'pasta', 'huevo'], target: 'aliment' },
        { kw: ['gasolina', 'moto', 'caucho', 'aceite', 'repuesto', 'taller', 'pasaje', 'taxi', 'uber', 'ridery', 'yummy', 'peaje', 'transporte', 'flete'], target: 'moto' },
        { kw: ['medicina', 'farmacia', 'pastilla', 'doctor', 'medico', 'consulta', 'examen', 'salud', 'clinica'], target: 'salud' },
        { kw: ['internet', 'saldo', 'recarga', 'datos', 'luz', 'electric', 'netflix', 'spotify', 'plan', 'cantv', 'digitel', 'movistar', 'movilnet', 'cable'], target: 'servicio' },
        { kw: ['cine', 'juego', 'cerveza', 'salida', 'fiesta', 'bar', 'trago', 'ocio', 'billar', 'videojuego'], target: 'entreten' },
        { kw: ['alquiler', 'condominio', 'casa', 'vivienda', 'hogar', 'mueble'], target: 'viviend' },
        { kw: ['prestamo', 'preste', 'emprest'], target: 'prestam' }
    ];
    for (var i = 0; i < reglas.length; i++) {
        var r = reglas[i];
        if (r.kw.some(function(w) { return txt.indexOf(w) !== -1; })) {
            return r.target;
        }
    }
    return '';
}

function alCambiarConceptoAsistenteFinanza(val) {
    var inTipo = document.getElementById('asistente-fin-tipo');
    if (!inTipo || inTipo.value !== 'gasto' || MONARCA_ASISTENTE_CAT_MANUAL) return;
    var targetMatch = _detectarCategoriaPorConceptoAsistente(val);
    if (!targetMatch) return;
    var select = document.getElementById('asistente-fin-categoria');
    if (!select) return;
    var found = Array.from(select.options).find(function(opt) {
        var v = String(opt.value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return v.indexOf(targetMatch) !== -1;
    });
    if (found && select.value !== found.value) {
        select.value = found.value;
        alCambiarCategoriaAsistenteFinanza(false);
    }
}

function aplicarAtajoConceptoAsistenteFinanza(concepto, catHint) {
    var inCon = document.getElementById('asistente-fin-concepto');
    var select = document.getElementById('asistente-fin-categoria');
    var inMon = document.getElementById('asistente-fin-monto');
    if (inCon) inCon.value = concepto;

    if (select && catHint) {
        var hintNorm = String(catHint).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        var opt = Array.from(select.options).find(function(o) {
            return String(o.value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').indexOf(hintNorm) !== -1;
        });
        if (opt) {
            select.value = opt.value;
            alCambiarCategoriaAsistenteFinanza(true);
        }
    }
    if (inMon && !String(inMon.value || '').trim()) {
        inMon.focus();
    }
}

function seleccionarTipoAsistenteFinanza(tipo) {
    var inTipo = document.getElementById('asistente-fin-tipo');
    var v = (tipo === 'ingreso') ? 'ingreso' : 'gasto';
    if (inTipo) inTipo.value = v;
    alCambiarTipoAsistenteFinanza();
}

function _obtenerListaPendientesAsistenteFinanza(esGasto) {
    var fin = APP_STATE && APP_STATE.finanzas ? APP_STATE.finanzas : {};
    var out = [];
    if (esGasto) {
        (fin.gastos || []).forEach(function(g) {
            if (!g || g.pagado) return;
            var tot = Number(g.monto) || 0;
            var ab = Number(g.montoAbonado) || 0;
            var rest = Math.max(0, Math.round((tot - ab) * 100) / 100);
            if (rest <= 0 && tot > 0) rest = tot;
            out.push({
                fuente: 'gasto',
                id: String(g.id),
                titulo: g.concepto || g.categoria || 'Pago pendiente',
                subtitulo: (g.fecha ? ('📅 ' + g.fecha) : (g.dia ? ('📅 Día ' + g.dia) : 'Programado')) + (g.categoria ? (' · ' + g.categoria) : ''),
                montoUsd: rest || tot
            });
        });
        (fin.comprasPlanificadas || []).forEach(function(c) {
            if (!c || c.pagado) return;
            var totC = Number(c.costoTotal || c.monto) || 0;
            var abC = Number(c.montoAbonado) || 0;
            var restC = Math.max(0, Math.round((totC - abC) * 100) / 100);
            out.push({
                fuente: 'compra',
                id: String(c.id),
                titulo: c.nombre || c.concepto || 'Deuda pendiente',
                subtitulo: '💳 Deuda / Cuota' + (c.fechaLimite ? (' · ' + c.fechaLimite) : ''),
                montoUsd: restC || totC
            });
        });
    } else {
        (fin.ingresos || []).forEach(function(ing) {
            if (!ing || ing.cobrado) return;
            var totI = Number(ing.monto) || 0;
            var cobI = Number(ing.montoCobrado) || 0;
            var restI = Math.max(0, Math.round((totI - cobI) * 100) / 100);
            if (restI <= 0 && totI > 0) restI = totI;
            out.push({
                fuente: 'ingreso',
                id: String(ing.id),
                titulo: ing.fuente || 'Cobro pendiente',
                subtitulo: (ing.fecha ? ('📅 ' + ing.fecha) : (ing.dia ? ('📅 Día ' + ing.dia) : 'Pendiente')) + (ing.tipo === 'fija' ? ' · Fijo' : ''),
                montoUsd: restI || totI
            });
        });
    }
    return out;
}

function renderizarListaPendientesAsistenteFinanza() {
    var inTipo = document.getElementById('asistente-fin-tipo');
    var esGasto = !inTipo || inTipo.value === 'gasto';
    var lista = _obtenerListaPendientesAsistenteFinanza(esGasto);

    var badge = document.getElementById('asist-pend-count-badge');
    if (badge) badge.textContent = String(lista.length);

    var cont = document.getElementById('asistente-fin-pendientes-lista');
    var tit = document.getElementById('asistente-fin-pendientes-titulo');
    if (tit) tit.textContent = esGasto ? '🧾 Selecciona un pago pendiente' : '💰 Selecciona un cobro pendiente';
    if (!cont) return;

    if (lista.length === 0) {
        MONARCA_ASISTENTE_PEND_SEL = null;
        cont.innerHTML = '<div class="asistente-pend-empty">' +
            (esGasto ? 'No tienes pagos pendientes por liquidar. Usa <strong>📅 Por pagar</strong> para programar uno.' : 'No tienes cobros pendientes registrados. Usa <strong>📅 Por cobrar</strong> para crear uno.') +
            '</div>';
        return;
    }

    // Verificar si el seleccionado sigue existiendo
    if (MONARCA_ASISTENTE_PEND_SEL) {
        var existe = lista.some(function(x) {
            return x.fuente === MONARCA_ASISTENTE_PEND_SEL.fuente && x.id === MONARCA_ASISTENTE_PEND_SEL.id;
        });
        if (!existe) MONARCA_ASISTENTE_PEND_SEL = null;
    }

    cont.innerHTML = lista.map(function(item) {
        var sel = Boolean(MONARCA_ASISTENTE_PEND_SEL && MONARCA_ASISTENTE_PEND_SEL.fuente === item.fuente && MONARCA_ASISTENTE_PEND_SEL.id === item.id);
        return '<button type="button" class="asistente-pend-item' + (sel ? ' is-selected' : '') + '" onclick="seleccionarPendienteAsistenteFinanza(\'' + _escaparHtmlAsistente(item.fuente) + '\',\'' + _escaparHtmlAsistente(item.id) + '\')">' +
            '<div style="min-width:0; flex:1;">' +
                '<div class="asistente-pend-item-title">' + _escaparHtmlAsistente(item.titulo) + '</div>' +
                '<div class="asistente-pend-item-sub">' + _escaparHtmlAsistente(item.subtitulo) + '</div>' +
            '</div>' +
            '<span class="asistente-pend-item-amt' + (esGasto ? '' : ' is-ingreso') + '">$' + (Number(item.montoUsd) || 0).toFixed(2) + '</span>' +
        '</button>';
    }).join('');
}

function seleccionarPendienteAsistenteFinanza(fuente, id) {
    var inTipo = document.getElementById('asistente-fin-tipo');
    var esGasto = !inTipo || inTipo.value === 'gasto';
    var lista = _obtenerListaPendientesAsistenteFinanza(esGasto);
    var item = lista.find(function(x) { return x.fuente === fuente && x.id === id; });
    if (!item) return;

    MONARCA_ASISTENTE_PEND_SEL = { fuente: fuente, id: id, titulo: item.titulo, montoUsd: item.montoUsd };
    renderizarListaPendientesAsistenteFinanza();

    var inCon = document.getElementById('asistente-fin-concepto');
    var inMon = document.getElementById('asistente-fin-monto');
    var inMoneda = document.getElementById('asistente-fin-moneda');
    var selTasa = document.getElementById('asistente-fin-tasa-tipo');
    if (inCon) inCon.value = item.titulo;

    if (inMon) {
        var mon = inMoneda ? inMoneda.value : 'VES';
        if (mon === 'USD') {
            inMon.value = (Number(item.montoUsd) || 0).toFixed(2);
        } else {
            var conv1 = _obtenerConversionAsistenteFinanza(1, 'USD', selTasa ? selTasa.value : 'bcv');
            if (conv1 && conv1.tasaUsada > 0) {
                inMon.value = (Number(item.montoUsd) * conv1.tasaUsada).toFixed(2);
            } else {
                seleccionarMonedaAsistenteFinanza('USD', true);
                inMon.value = (Number(item.montoUsd) || 0).toFixed(2);
            }
        }
        alCambiarMontoAsistenteFinanza(inMon.value);
        inMon.focus();
    }
}

function seleccionarModoOperacionAsistenteFinanza(modo) {
    var m = (modo === 'programar' || modo === 'pendientes') ? modo : 'ahora';
    MONARCA_ASISTENTE_FIN_MODO_OP = m;
    var hid = document.getElementById('asistente-fin-modo-op');
    if (hid) hid.value = m;

    var inTipo = document.getElementById('asistente-fin-tipo');
    var esGasto = !inTipo || inTipo.value === 'gasto';

    var bA = document.getElementById('btn-asist-modo-ahora');
    var bP = document.getElementById('btn-asist-modo-programar');
    var bL = document.getElementById('btn-asist-modo-pendientes');
    if (bA) bA.classList.toggle('is-active', m === 'ahora');
    var icoCal = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>';
    var icoDoc = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>';
    var icoBolt = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
    var icoCheck = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';

    if (bP) {
        bP.classList.toggle('is-active', m === 'programar');
        bP.innerHTML = icoCal + '<span>' + (esGasto ? 'Por pagar' : 'Por cobrar') + '</span>';
    }
    if (bL) {
        bL.classList.toggle('is-active', m === 'pendientes');
        var cnt = _obtenerListaPendientesAsistenteFinanza(esGasto).length;
        bL.innerHTML = icoDoc + '<span>Pendientes</span><span id="asist-pend-count-badge" class="asist-pend-badge">' + cnt + '</span>';
    }

    var pendPanel = document.getElementById('asistente-fin-pendientes-panel');
    var progWrap = document.getElementById('asistente-fin-programar-wrap');
    var trjWrap = document.getElementById('asistente-fin-tarjeta-wrap');
    var extraGasto = document.getElementById('asistente-fin-extra-gasto');
    var conWrap = document.getElementById('asistente-fin-concepto-wrap');
    var lblMonto = document.getElementById('lbl-asistente-fin-monto');
    var lblProgTit = document.getElementById('lbl-asistente-fin-prog-titulo');
    var btnSubmit = document.querySelector('#modal-asistente-rapido .btn-guardar-asistente');

    if (pendPanel) pendPanel.style.display = (m === 'pendientes') ? 'block' : 'none';
    if (progWrap) progWrap.style.display = (m === 'programar') ? 'block' : 'none';
    if (trjWrap) trjWrap.style.display = (m === 'programar') ? 'none' : 'block';
    if (extraGasto) extraGasto.style.display = (esGasto && m !== 'pendientes') ? 'block' : 'none';
    if (conWrap) conWrap.style.display = (m === 'pendientes') ? 'none' : 'block';
    if (lblMonto) {
        lblMonto.textContent = (m === 'pendientes')
            ? (esGasto ? 'Monto Real Pagado' : 'Monto Real Cobrado')
            : (m === 'programar' ? 'Monto Estimado' : 'Monto');
    }
    if (lblProgTit) {
        lblProgTit.textContent = esGasto ? 'Cuándo pagar y recordar' : 'Cuándo cobrar y recordar';
    }
    if (m === 'programar') {
        var inF = document.getElementById('asistente-fin-prog-fecha');
        var inH = document.getElementById('asistente-fin-prog-hora');
        var baseD = new Date(Date.now() + 2 * 3600000);
        var fDef = baseD.getFullYear() + '-' + String(baseD.getMonth() + 1).padStart(2, '0') + '-' + String(baseD.getDate()).padStart(2, '0');
        var hDef = String(baseD.getHours()).padStart(2, '0') + ':' + String(baseD.getMinutes()).padStart(2, '0');
        if (inF && !inF.value) inF.value = fDef;
        if (inH && !inH.value) inH.value = hDef;
    }
    if (m === 'pendientes') {
        renderizarListaPendientesAsistenteFinanza();
    }
    if (btnSubmit && TAB_ASISTENTE_ACTIVO === 'finanza') {
        if (m === 'programar') {
            btnSubmit.innerHTML = icoCal + '<span>' + (esGasto ? 'Programar Pago' : 'Programar Cobro') + '</span>';
        } else if (m === 'pendientes') {
            btnSubmit.innerHTML = icoCheck + '<span>' + (esGasto ? 'Confirmar Pago Real' : 'Confirmar Cobro Real') + '</span>';
        } else {
            btnSubmit.innerHTML = icoBolt + '<span>Guardar al Instante</span>';
        }
    }
}

function alCambiarTipoAsistenteFinanza() {
    var inTipo = document.getElementById('asistente-fin-tipo');
    var extraGasto = document.getElementById('asistente-fin-extra-gasto');
    var quickCon = document.getElementById('asistente-fin-quick-concepts');
    var lblTrj = document.getElementById('label-asistente-fin-tarjeta');
    var txtChk = document.getElementById('texto-asistente-fin-aplicar-ahora');
    var lblGasto = document.getElementById('lbl-asistente-tipo-gasto');
    var lblIngreso = document.getElementById('lbl-asistente-tipo-ingreso');
    var radGasto = document.getElementById('radio-asistente-tipo-gasto');
    var radIngreso = document.getElementById('radio-asistente-tipo-ingreso');
    var heroCard = document.getElementById('asistente-fin-hero-card');
    if (!inTipo) return;

    var esGasto = inTipo.value === 'gasto';
    MONARCA_ASISTENTE_PEND_SEL = null;
    if (lblGasto) lblGasto.classList.toggle('is-active', esGasto);
    if (lblIngreso) lblIngreso.classList.toggle('is-active', !esGasto);
    if (radGasto) radGasto.checked = esGasto;
    if (radIngreso) radIngreso.checked = !esGasto;
    if (heroCard) heroCard.classList.toggle('is-ingreso', !esGasto);

    if (extraGasto) extraGasto.style.display = (esGasto && MONARCA_ASISTENTE_FIN_MODO_OP !== 'pendientes') ? 'block' : 'none';
    if (quickCon) quickCon.style.display = esGasto ? 'flex' : 'none';
    if (lblTrj) {
        lblTrj.textContent = esGasto ? 'Descontar de Tarjeta / Cuenta' : 'Acreditar en Tarjeta / Cuenta';
        lblTrj.style.color = esGasto ? '#f87171' : '#34d399';
    }
    if (txtChk) {
        txtChk.textContent = esGasto ? 'Descontar automáticamente de la tarjeta al guardar' : 'Acreditar automáticamente a la tarjeta al guardar';
    }

    seleccionarModoOperacionAsistenteFinanza(MONARCA_ASISTENTE_FIN_MODO_OP);
    var mon = document.getElementById('asistente-fin-monto');
    alCambiarMontoAsistenteFinanza(mon ? mon.value : '');
}

function alCambiarMontoAsistenteFinanza(val) {
    var inTipo = document.getElementById('asistente-fin-tipo');
    var inM = document.getElementById('asistente-fin-monto');
    var inMoneda = document.getElementById('asistente-fin-moneda');
    var selTasa = document.getElementById('asistente-fin-tasa-tipo');
    var prev = document.getElementById('asistente-fin-conv-preview');
    var selTrj = document.getElementById('asistente-fin-tarjeta');
    var chkAplicar = document.getElementById('asistente-fin-aplicar-ahora');

    var esGasto = !inTipo || inTipo.value === 'gasto';
    var mon = inMoneda ? inMoneda.value : 'VES';
    var tasaModo = selTasa ? selTasa.value : 'bcv';
    _guardarPrefsAsistenteFinanza({ tasaTipo: tasaModo });

    var rawVal = (val !== undefined && val !== null && val !== '') ? parseFloat(val) : (inM ? parseFloat(inM.value) : 0);
    if (isNaN(rawVal) || rawVal < 0) rawVal = 0;

    var conv = _obtenerConversionAsistenteFinanza(rawVal, mon, tasaModo);

    if (prev) {
        var tasaHintTxt = conv.tasaUsada > 0 ? ('Tasa ' + conv.tasaLabel + ': ' + Number(conv.tasaUsada).toFixed(2) + ' Bs/$') : 'Sin tasa en caché';
        var saldoDescTxt = '';

        var trjId = selTrj ? selTrj.value : '';
        var aplicarAhora = !chkAplicar || !!chkAplicar.checked;
        if (rawVal > 0 && aplicarAhora && trjId && trjId !== '__EFECTIVO__' && typeof asegurarArrayTarjetasFinanzas === 'function' && typeof calcularEstadoTarjetaEnVivo === 'function') {
            var trj = asegurarArrayTarjetasFinanzas().find(function(x) { return x && x.id === trjId; });
            if (trj) {
                var est = calcularEstadoTarjetaEnVivo(trj);
                var nomTrj = _escaparHtmlAsistente((typeof construirTituloTarjeta === 'function') ? construirTituloTarjeta(trj) : 'Tarjeta');
                if (est.monedaBase === 'VES') {
                    var deltaBs = (mon === 'VES') ? rawVal : (est.tasaActual > 0 && conv.valido ? conv.usd * est.tasaActual : 0);
                    var nuevoBs = esGasto ? (est.saldoBs - deltaBs) : (est.saldoBs + deltaBs);
                    if (esGasto && deltaBs > est.saldoBs + 0.01) {
                        saldoDescTxt = '<br><span style="color:#fbbf24;">⚠️ ' + nomTrj + ' tiene ' + _formatearBsAsistente(est.saldoBs) + ' (faltarían ' + _formatearBsAsistente(deltaBs - est.saldoBs) + ').</span>';
                    } else if (deltaBs > 0) {
                        saldoDescTxt = '<br><span style="color:#94a3b8;">Quedarán <strong style="color:#e2e8f0;">' + _formatearBsAsistente(Math.max(0, nuevoBs)) + '</strong> en ' + nomTrj + '.</span>';
                    }
                } else if (conv.valido && conv.usd > 0) {
                    var nuevoUsd = esGasto ? (est.saldoUsd - conv.usd) : (est.saldoUsd + conv.usd);
                    if (esGasto && conv.usd > est.saldoUsd + 0.01) {
                        saldoDescTxt = '<br><span style="color:#fbbf24;">⚠️ ' + nomTrj + ' tiene $' + est.saldoUsd.toFixed(2) + ' USDT.</span>';
                    } else {
                        saldoDescTxt = '<br><span style="color:#94a3b8;">Quedarán <strong style="color:#e2e8f0;">$' + Math.max(0, nuevoUsd).toFixed(2) + ' USDT</strong> en ' + nomTrj + '.</span>';
                    }
                }
            }
        }

        if (rawVal > 0 && mon === 'VES') {
            prev.style.display = 'block';
            prev.innerHTML = conv.valido
                ? ('Equivale a <strong style="color:' + (esGasto ? '#f87171' : '#34d399') + ';">$' + conv.usd.toFixed(2) + ' USD</strong> · ' + tasaHintTxt + saldoDescTxt)
                : '⚠️ No hay tasa en caché para convertir Bs. a USD.';
        } else if (rawVal > 0 && mon === 'USD') {
            prev.style.display = 'block';
            prev.innerHTML = (conv.tasaUsada > 0
                ? ('En $ <strong style="color:' + (esGasto ? '#f87171' : '#34d399') + ';">$' + conv.usd.toFixed(2) + ' USD</strong> · Ref. ' + _formatearBsAsistente(conv.bs) + ' (' + conv.tasaLabel + ')')
                : ('Monto directo: <strong>$' + conv.usd.toFixed(2) + ' USD</strong>')) + saldoDescTxt;
        } else if (mon === 'VES' && conv.tasaUsada > 0) {
            prev.style.display = 'block';
            prev.innerHTML = '💱 Escribe en Bs. · Calculando cambio a <strong style="color:#7dd3fc;">' + tasaHintTxt + '</strong>';
        } else {
            prev.style.display = 'none';
        }
    }

    var box = document.getElementById('contenedor-freno-impulso-asistente');
    if (!esGasto || rawVal <= 0 || !conv.valido || conv.usd <= 0) {
        if (box) box.style.display = 'none';
        return;
    }
    var selCat = document.getElementById('asistente-fin-categoria');
    var esPres = selCat && typeof esCategoriaPrestamoNombre === 'function' && esCategoriaPrestamoNombre(selCat.value);
    if (esPres) {
        if (box) box.style.display = 'none';
        return;
    }
    if (typeof actualizarComparadorFrenoGasto === 'function') {
        actualizarComparadorFrenoGasto(conv.usd, 'contenedor-freno-impulso-asistente');
    }
}

function alCambiarCategoriaAsistenteFinanza(esManual) {
    if (esManual === true) {
        MONARCA_ASISTENTE_CAT_MANUAL = true;
    }
    var inCat = document.getElementById('asistente-fin-categoria');
    var inPilar = document.getElementById('asistente-fin-pilar');
    if (!inCat) return;

    _refrescarChipsCategoriaAsistente(inCat.value);

    if (inPilar) {
        var cat = inCat.value.toLowerCase();
        if (cat.indexOf('invers') !== -1 || cat.indexOf('trabajo') !== -1 || cat.indexOf('negocio') !== -1 || cat.indexOf('préstam') !== -1 || cat.indexOf('prestam') !== -1) {
            inPilar.value = 'inversion';
        } else if (cat.indexOf('entretenimiento') !== -1 || cat.indexOf('ocio') !== -1 || cat.indexOf('capricho') !== -1 || cat.indexOf('juego') !== -1 || cat.indexOf('divers') !== -1 || cat.indexOf('salida') !== -1) {
            inPilar.value = 'caprichos';
        } else {
            inPilar.value = 'gastos';
        }
    }
    alCambiarMontoAsistenteFinanza();
}

function actualizarVisibilidadOpcionAutoPC(cat, boxId, chkId) {
    var esEmily = Boolean(cat && String(cat).toLowerCase().indexOf('emily') !== -1);
    var boxAutoPC = document.getElementById(boxId);
    var chkAutoPC = document.getElementById(chkId);
    if (boxAutoPC) {
        boxAutoPC.style.display = esEmily ? 'block' : 'none';
    }
    if (chkAutoPC) {
        chkAutoPC.checked = esEmily;
    }
    if (esEmily && typeof window.actualizarBannerModoProgramacionAutoPCUI === 'function') {
        window.actualizarBannerModoProgramacionAutoPCUI();
    }
    return esEmily;
}

function registrarIdeaEnMonarca(textoOriginal, cat, subcat, programarAhora, imagenAdjunta) {
    var imgsAdjuntas = Array.isArray(imagenAdjunta)
        ? imagenAdjunta.filter(function(im) { return im && im.dataUrl; }).slice(0, 6)
        : ((imagenAdjunta && imagenAdjunta.dataUrl) ? [imagenAdjunta] : []);
    var tieneImg = imgsAdjuntas.length > 0;

    var promptBase = (typeof obtenerTextoPromptLimpio === 'function')
        ? obtenerTextoPromptLimpio(textoOriginal)
        : String(textoOriginal || '').trim().replace(/\s*\([0-9]+\/[0-9]+\)\s*$/, '').trim();
    if (!promptBase) {
        promptBase = tieneImg
            ? (imgsAdjuntas.length > 1
                ? ('Revisar ' + imgsAdjuntas.length + ' imágenes / capturas adjuntas')
                : 'Revisar imagen / captura adjunta')
            : String(textoOriginal || '').trim();
    }

    var texto = String(textoOriginal || '').trim();
    if (!texto && tieneImg) {
        texto = imgsAdjuntas.length > 1
            ? ('🖼️ ' + imgsAdjuntas.length + ' imágenes / capturas adjuntas')
            : '🖼️ Imagen / captura adjunta';
    }
    var esEmily = Boolean(cat && String(cat).toLowerCase().indexOf('emily') !== -1);
    var enviarPC = Boolean(esEmily && programarAhora);

    var modoProg = (typeof window.obtenerModoProgramacionAutoPC === 'function')
        ? window.obtenerModoProgramacionAutoPC()
        : 'asistido';
    var promptFinal = (enviarPC && typeof window.aplicarModoProgramacionAPromptAutoPC === 'function')
        ? window.aplicarModoProgramacionAPromptAutoPC(promptBase, modoProg)
        : promptBase;

    var ahora = new Date();
    var dd = String(ahora.getDate()).padStart(2, '0');
    var mm = String(ahora.getMonth() + 1).padStart(2, '0');
    var fechaCorta = dd + "/" + mm;

    if (!texto.endsWith(fechaCorta) && texto.indexOf('(' + fechaCorta + ')') === -1) {
        texto += " (" + fechaCorta + ")";
    }

    if (!APP_STATE.ideas) APP_STATE.ideas = [];
    var nuevaId = Date.now();
    while (APP_STATE.ideas.some(function(it) { return it && Number(it.id) === nuevaId; })) {
        nuevaId++;
    }

    var imagenIds = imgsAdjuntas.map(function(_im, idx) {
        return idx === 0 ? ('IMG-' + nuevaId) : ('IMG-' + nuevaId + '-' + idx);
    });
    var imagenId = imagenIds[0] || null;
    var firstImg = imgsAdjuntas[0] || null;

    var nuevaIdeaObj = {
        id: nuevaId,
        texto: texto,
        textoPrompt: promptFinal,
        categoria: cat,
        subcategoria: subcat,
        fecha: fechaCorta,
        timestamp: nuevaId,
        fechaActualizacion: nuevaId,
        hecha: false,
        autopcStatus: enviarPC ? 'pending' : null,
        autopcPendienteSubida: enviarPC,
        autopcModoProgramacion: enviarPC ? modoProg : null
    };

    if (tieneImg && firstImg && imagenId) {
        nuevaIdeaObj.tieneImagen = true;
        nuevaIdeaObj.imagenId = imagenId;
        nuevaIdeaObj.imagenNombre = String(firstImg.fileName || 'captura.png');
        nuevaIdeaObj.imagenMime = String(firstImg.mimeType || 'image/jpeg');
        nuevaIdeaObj.imagenWidth = Number(firstImg.width) || 0;
        nuevaIdeaObj.imagenHeight = Number(firstImg.height) || 0;
        nuevaIdeaObj.imagenIds = imagenIds;
        nuevaIdeaObj.imagenes = imgsAdjuntas.map(function(im, idx) {
            var entry = {
                id: imagenIds[idx],
                nombre: String(im.fileName || ('captura_' + (idx + 1) + '.png')),
                mimeType: String(im.mimeType || 'image/jpeg'),
                width: Number(im.width) || 0,
                height: Number(im.height) || 0
            };
            if (!esEmily && im.dataUrl && String(im.dataUrl).length <= 180000) {
                entry.dataUrl = String(im.dataUrl);
            }
            return entry;
        });
        nuevaIdeaObj.imagenPendienteSubida = true;
    }

    APP_STATE.ideas.unshift(nuevaIdeaObj);

    if (tieneImg && imagenId) {
        if (typeof guardarImagenesIdeaAdjuntas === 'function') {
            guardarImagenesIdeaAdjuntas(nuevaIdeaObj, imgsAdjuntas, !enviarPC);
        } else if (typeof guardarImagenIdeaAdjunta === 'function') {
            guardarImagenIdeaAdjunta(nuevaIdeaObj, firstImg, !enviarPC);
        }
    }

    MonarcaDB.save(APP_STATE);
    sumarExp(10);

    if (enviarPC && typeof window.enviarIdeaAAutoPC === 'function') {
        window.enviarIdeaAAutoPC(nuevaId, true);
    }

    return {
        id: nuevaId,
        enviadaAutoPC: enviarPC,
        tieneImagen: tieneImg,
        imagenesCount: imgsAdjuntas.length,
        imagenId: imagenId,
        imagenIds: imagenIds
    };
}

function alCambiarCategoriaAsistenteIdea() {
    var catSelect = document.getElementById('asistente-idea-cat');
    var subcatSelect = document.getElementById('asistente-idea-subcat');
    if (!catSelect || !subcatSelect) return;

    var cat = catSelect.value || "✨ Emily";
    var estructura = (typeof ESTRUCTURA_BANCO_IDEAS !== 'undefined') ? ESTRUCTURA_BANCO_IDEAS : null;
    var info = estructura ? estructura[cat] : null;
    if (!info && estructura && cat.indexOf('Emily') !== -1) {
        info = estructura["✨ Emily"];
    }

    var actualSub = subcatSelect.value;
    subcatSelect.innerHTML = '';
    var subs = (info && Array.isArray(info.subcategorias) && info.subcategorias.length > 0)
        ? info.subcategorias
        : ["General"];

    subs.forEach(function(sub) {
        var opt = document.createElement('option');
        opt.value = sub;
        opt.innerText = sub;
        subcatSelect.appendChild(opt);
    });

    if (actualSub && subs.indexOf(actualSub) !== -1) {
        subcatSelect.value = actualSub;
    }

    actualizarVisibilidadOpcionAutoPC(cat, 'box-opcion-autopc-asistente', 'chk-asistente-idea-programar-ahora');
}

function inicializarFormularioAsistenteRecordatorio(forzarReset) {
    var inTit = document.getElementById('asistente-rec-titulo');
    var inFecha = document.getElementById('asistente-rec-fecha');
    var inHora = document.getElementById('asistente-rec-hora');
    var inPersona = document.getElementById('asistente-rec-persona');
    var inDesc = document.getElementById('asistente-rec-desc');

    var base = new Date(Date.now() + 15 * 60000);
    var fechaDefault = base.getFullYear() + '-' + String(base.getMonth() + 1).padStart(2, '0') + '-' + String(base.getDate()).padStart(2, '0');
    var horaDefault = String(base.getHours()).padStart(2, '0') + ':' + String(base.getMinutes()).padStart(2, '0');

    if (forzarReset) {
        if (inTit) inTit.value = '';
        if (inDesc) inDesc.value = '';
        if (inFecha) inFecha.value = fechaDefault;
        if (inHora) inHora.value = horaDefault;
        if (inPersona) inPersona.value = '';
    } else {
        if (inFecha && !inFecha.value) inFecha.value = fechaDefault;
        if (inHora && !inHora.value) inHora.value = horaDefault;
    }

    if (typeof refrescarSelectoresPersonasCalendario === 'function') {
        refrescarSelectoresPersonasCalendario();
    } else if (inPersona && !inPersona.options.length) {
        var optEmpty = document.createElement('option');
        optEmpty.value = '';
        optEmpty.textContent = '-- Sin persona vinculada --';
        inPersona.appendChild(optEmpty);
    }
}

function abrirAsistenteRapido() {
    var m = document.getElementById('modal-asistente-rapido');
    if (m) {
        MONARCA_ASISTENTE_CAT_MANUAL = false;
        var prefs = _obtenerPrefsAsistenteFinanza();
        var selTasa = document.getElementById('asistente-fin-tasa-tipo');
        if (selTasa && prefs.tasaTipo) selTasa.value = prefs.tasaTipo;

        m.style.display = 'flex';
        MONARCA_ASISTENTE_FIN_MODO_OP = 'ahora';
        MONARCA_ASISTENTE_PEND_SEL = null;
        var chkApOpen = document.getElementById('asistente-fin-aplicar-ahora');
        if (chkApOpen) chkApOpen.checked = true;
        poblarCategoriasAsistenteFinanza(true);
        poblarTarjetasAsistenteFinanza();
        seleccionarMonedaAsistenteFinanza(prefs.moneda, true);
        alCambiarTipoAsistenteFinanza();
        alCambiarCategoriaAsistenteIdea();
        inicializarFormularioAsistenteRecordatorio(false);
        cambiarTabAsistenteRapido(TAB_ASISTENTE_ACTIVO);

        if (typeof actualizarTasasBCV === 'function') {
            var tasaActualCheck = _obtenerConversionAsistenteFinanza(1, 'VES', prefs.tasaTipo);
            if (!tasaActualCheck.valido) {
                Promise.resolve(actualizarTasasBCV(false)).then(function() {
                    poblarTarjetasAsistenteFinanza();
                    var monEl = document.getElementById('asistente-fin-monto');
                    alCambiarMontoAsistenteFinanza(monEl ? monEl.value : '');
                }).catch(function() {});
            }
        }

        setTimeout(function() {
            if (TAB_ASISTENTE_ACTIVO === 'finanza') {
                var mon = document.getElementById('asistente-fin-monto');
                if (mon) mon.focus();
            } else if (TAB_ASISTENTE_ACTIVO === 'idea') {
                var nom = document.getElementById('asistente-idea-nombre');
                if (nom) nom.focus();
            } else if (TAB_ASISTENTE_ACTIVO === 'recordatorio') {
                var recTit = document.getElementById('asistente-rec-titulo');
                if (recTit) recTit.focus();
            }
        }, 100);
    }
}

function cerrarAsistenteRapido() {
    var m = document.getElementById('modal-asistente-rapido');
    if (m) m.style.display = 'none';
    var box = document.getElementById('contenedor-freno-impulso-asistente');
    if (box) box.style.display = 'none';
    var selCatAsis = document.getElementById('asistente-idea-cat');
    actualizarVisibilidadOpcionAutoPC(
        selCatAsis ? selCatAsis.value : '✨ Emily',
        'box-opcion-autopc-asistente',
        'chk-asistente-idea-programar-ahora'
    );
    if (typeof limpiarImagenBorradorIdea === 'function') {
        limpiarImagenBorradorIdea('asistente');
    }
}

function cambiarTabAsistenteRapido(tab) {
    TAB_ASISTENTE_ACTIVO = tab;
    var btns = document.querySelectorAll('.btn-tab-asistente');
    btns.forEach(function(b) {
        if (b.getAttribute('data-tab') === tab) {
            b.classList.add('active');
        } else {
            b.classList.remove('active');
        }
    });

    ['finanza', 'idea', 'recordatorio', 'quest', 'mente'].forEach(function(t) {
        var sec = document.getElementById('asistente-sec-' + t);
        if (sec) sec.style.display = (t === tab) ? 'block' : 'none';
    });

    if (tab === 'finanza') {
        seleccionarModoOperacionAsistenteFinanza(MONARCA_ASISTENTE_FIN_MODO_OP);
    } else {
        var btnSubTab = document.querySelector('#modal-asistente-rapido .btn-guardar-asistente');
        if (btnSubTab) btnSubTab.innerHTML = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg><span>Guardar al Instante</span>';
    }

    if (tab === 'idea') {
        alCambiarCategoriaAsistenteIdea();
        var nom = document.getElementById('asistente-idea-nombre');
        if (nom) setTimeout(function() { nom.focus(); }, 60);
    } else if (tab === 'recordatorio') {
        inicializarFormularioAsistenteRecordatorio(false);
        var recTit = document.getElementById('asistente-rec-titulo');
        if (recTit) setTimeout(function() { recTit.focus(); }, 60);
    }
}

function guardarCapturaRapida() {
    var tab = TAB_ASISTENTE_ACTIVO;
    var fechaHoy = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

    if (tab === 'finanza') {
        seleccionarModoOperacionAsistenteFinanza(MONARCA_ASISTENTE_FIN_MODO_OP);
    } else {
        var btnSubTab = document.querySelector('#modal-asistente-rapido .btn-guardar-asistente');
        if (btnSubTab) btnSubTab.innerHTML = '<svg class="onyx-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg><span>Guardar al Instante</span>';
    }

    if (tab === 'idea') {
        var inNom = document.getElementById('asistente-idea-nombre');
        var inCat = document.getElementById('asistente-idea-cat');
        var inSub = document.getElementById('asistente-idea-subcat');
        var chkAutoPC = document.getElementById('chk-asistente-idea-programar-ahora');
        var texto = inNom ? inNom.value.trim() : "";
        var cat = inCat ? inCat.value : "✨ Emily";
        var subcat = inSub ? inSub.value : "General";
        var programarAhora = Boolean(chkAutoPC && chkAutoPC.checked);
        var imagenesAdjuntas = (typeof obtenerImagenesBorradorIdea === 'function')
            ? obtenerImagenesBorradorIdea('asistente')
            : ((typeof obtenerImagenBorradorIdea === 'function' && obtenerImagenBorradorIdea('asistente'))
                ? [obtenerImagenBorradorIdea('asistente')]
                : []);

        if (!texto && (!imagenesAdjuntas || imagenesAdjuntas.length === 0)) { alert("Escribe el contenido de tu idea o adjunta una imagen."); if (inNom) inNom.focus(); return; }

        var resIdea = registrarIdeaEnMonarca(texto, cat, subcat, programarAhora, imagenesAdjuntas);

        if (inNom) inNom.value = "";
        actualizarVisibilidadOpcionAutoPC(cat, 'box-opcion-autopc-asistente', 'chk-asistente-idea-programar-ahora');
        if (typeof limpiarImagenBorradorIdea === 'function') {
            limpiarImagenBorradorIdea('asistente');
        }
        cerrarAsistenteRapido();
        if (typeof renderizarBancoIdeas === 'function') renderizarBancoIdeas(APP_STATE.ideas);
        alert(
            "💡 Idea publicada en \"" + cat + "\" (+10 EXP)"
            + (resIdea.tieneImagen ? ("\n🖼️ " + (resIdea.imagenesCount || 1) + (resIdea.imagenesCount > 1 ? " imágenes adjuntas guardadas." : " imagen adjunta guardada.")) : "")
            + (resIdea.enviadaAutoPC ? "\n🤖 Enviada a la cola de Auto-PC." : ".")
        );

    } else if (tab === 'recordatorio') {
        var inRecTit = document.getElementById('asistente-rec-titulo');
        var inRecFecha = document.getElementById('asistente-rec-fecha');
        var inRecHora = document.getElementById('asistente-rec-hora');
        var inRecPersona = document.getElementById('asistente-rec-persona');
        var inRecDesc = document.getElementById('asistente-rec-desc');

        var recTit = inRecTit ? inRecTit.value.trim() : '';
        var recFecha = inRecFecha ? inRecFecha.value : '';
        var recHora = inRecHora ? inRecHora.value : '';
        var recPersonaId = inRecPersona ? inRecPersona.value : '';
        var recDesc = inRecDesc ? inRecDesc.value.trim() : '';

        if (!recTit) {
            alert('Ingresa el nombre del recordatorio.');
            if (inRecTit) inRecTit.focus();
            return;
        }
        if (!recFecha || !recHora) {
            alert('Selecciona fecha y hora exacta para el recordatorio.');
            if (!recFecha && inRecFecha) inRecFecha.focus();
            else if (inRecHora) inRecHora.focus();
            return;
        }

        var recGuardado = null;
        if (typeof window.crearGuardarRecordatorioCalendario === 'function') {
            recGuardado = window.crearGuardarRecordatorioCalendario({
                titulo: recTit,
                descripcion: recDesc,
                fecha: recFecha,
                hora: recHora,
                personaId: recPersonaId
            });
        } else {
            if (!APP_STATE.calendario) APP_STATE.calendario = [];
            var tsRec = Date.now();
            recGuardado = {
                id: 'REC-' + tsRec + '-' + Math.random().toString(36).substr(2, 4),
                tipo: 'recordatorio',
                titulo: recTit,
                descripcion: recDesc,
                fecha: recFecha,
                hora: recHora,
                personaId: recPersonaId || '',
                personaNombre: '',
                completado: false,
                fechaCompletada: null,
                pospuestoHasta: null,
                notificadoParaTs: null,
                notificadoEn: null,
                timestamp: tsRec,
                fechaActualizacion: tsRec
            };
            APP_STATE.calendario.push(recGuardado);
            if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
            if (typeof renderizarCalendario === 'function') renderizarCalendario();
            if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
            if (typeof programarAlarmasCalendarioNativas === 'function') programarAlarmasCalendarioNativas();
            if (typeof verificarDisparadoresCalendario === 'function') verificarDisparadoresCalendario();
        }

        inicializarFormularioAsistenteRecordatorio(true);
        cerrarAsistenteRapido();
        alert(
            '🔔 Recordatorio programado para ' + recFecha + ' a las ' + recHora
            + (recGuardado && recGuardado.personaNombre ? '\n👤 Persona vinculada: ' + recGuardado.personaNombre : '')
            + '\n📅 Guardado en tu Calendario.'
        );

    } else if (tab === 'quest') {
        var inTit = document.getElementById('asistente-quest-titulo');
        var inMin = document.getElementById('asistente-quest-minutos');
        var tit = inTit ? inTit.value.trim() : "";
        var min = inMin ? (Number(inMin.value) || 20) : 20;

        if (!tit) { alert("Ingresa el título del quest o tarea."); if (inTit) inTit.focus(); return; }

        if (!APP_STATE.questsDiarios) APP_STATE.questsDiarios = [];
        var durMs = min * 60 * 1000;
        var nuevaQuest = {
            id: "QD-" + Date.now(),
            titulo: tit,
            categoria: "Acción Rápida",
            descripcion: "Tarea añadida desde Asistente Rápido",
            duracionMinutos: min,
            duracionSegundos: min * 60,
            tiempoInicio: Date.now(),
            tiempoFinEstimado: Date.now() + durMs,
            estado: "en_progreso",
            expRecompensa: 25,
            penitencia: { expDeduccion: 10, mensaje: "Exceso de tiempo en tarea" }
        };
        APP_STATE.questsDiarios.push(nuevaQuest);
        MonarcaDB.save(APP_STATE);
        if (inTit) inTit.value = "";
        cerrarAsistenteRapido();
        if (typeof renderizarQuestsDiarios === 'function') renderizarQuestsDiarios();
        alert("⏳ Quest rápido activado (" + min + " min). ¡En marcha!");

    } else if (tab === 'mente') {
        var inMente = document.getElementById('asistente-mente-desc');
        var txt = inMente ? inMente.value.trim() : "";
        if (!txt) { alert("Ingresa el registro o reflexión mental."); if (inMente) inMente.focus(); return; }

        if (!APP_STATE.salud) APP_STATE.salud = [];
        APP_STATE.salud.unshift({ fecha: fechaHoy, valor: txt });
        if (APP_STATE.fatiga) {
            APP_STATE.fatiga.mente = Math.max(0, (APP_STATE.fatiga.mente || 0) - 20);
        }
        sumarExp(15);
        MonarcaDB.save(APP_STATE);
        if (inMente) inMente.value = "";
        cerrarAsistenteRapido();
        if (typeof renderizarMente === 'function') renderizarMente();
        alert("🧠 Registro mental guardado (+15 EXP).");

    } else if (tab === 'finanza') {
        var inCon = document.getElementById('asistente-fin-concepto');
        var inMon = document.getElementById('asistente-fin-monto');
        var inMoneda = document.getElementById('asistente-fin-moneda');
        var selTasa = document.getElementById('asistente-fin-tasa-tipo');
        var inTipo = document.getElementById('asistente-fin-tipo');
        var inCat = document.getElementById('asistente-fin-categoria');
        var inPilar = document.getElementById('asistente-fin-pilar');
        var selTrj = document.getElementById('asistente-fin-tarjeta');
        var chkAplicar = document.getElementById('asistente-fin-aplicar-ahora');

        var esGasto = inTipo ? inTipo.value === 'gasto' : true;
        var modoOp = MONARCA_ASISTENTE_FIN_MODO_OP || 'ahora';
        var cat = (inCat && inCat.value) ? inCat.value : "Otros";
        var con = inCon ? inCon.value.trim() : "";
        if (!con && esGasto && modoOp !== 'pendientes') con = cat;
        var rawMonto = inMon ? (parseFloat(inMon.value) || 0) : 0;
        var monIn = inMoneda ? inMoneda.value : 'VES';
        var tasaModo = selTasa ? selTasa.value : 'bcv';
        var pilar = (inPilar && inPilar.value) ? inPilar.value : "gastos";
        var trjId = selTrj ? selTrj.value : '';
        var aplicarAhora = (modoOp === 'programar') ? false : (chkAplicar ? !!chkAplicar.checked : true);

        if (modoOp === 'pendientes' && !MONARCA_ASISTENTE_PEND_SEL) {
            alert(esGasto ? "Selecciona primero el pago pendiente que vas a liquidar." : "Selecciona primero el cobro pendiente que recibiste.");
            return;
        }
        if (rawMonto <= 0) {
            alert("Ingresa un monto válido mayor a 0.");
            if (inMon) inMon.focus();
            return;
        }
        if (modoOp !== 'pendientes' && !con) {
            alert(esGasto ? "Ingresa el concepto del pago." : "Ingresa el concepto del ingreso.");
            if (inCon) inCon.focus();
            return;
        }

        var conv = _obtenerConversionAsistenteFinanza(rawMonto, monIn, tasaModo);
        if (!conv.valido || conv.usd <= 0) {
            alert("No hay tasa API en caché para convertir Bolívares a $ USD. Cambia a $ USD o actualiza las tasas en Finanzas.");
            return;
        }

        var tarjetasDisp = (typeof asegurarArrayTarjetasFinanzas === 'function') ? asegurarArrayTarjetasFinanzas() : [];
        if (modoOp !== 'programar' && aplicarAhora && tarjetasDisp.length > 0 && !trjId) {
            alert(esGasto ? "Selecciona la tarjeta/cuenta de donde sale este dinero (o elige Efectivo)." : "Selecciona la tarjeta/cuenta donde entra este dinero (o elige Efectivo).");
            if (selTrj) selTrj.focus();
            return;
        }

        if (!APP_STATE.finanzas) APP_STATE.finanzas = DEFAULT_STATE.finanzas;
        var ahora = new Date();
        var nowMs = Date.now();
        var diaHoy = ahora.getDate();
        var mesStr = String(ahora.getMonth() + 1).padStart(2, '0');
        var diaStr = String(diaHoy).padStart(2, '0');
        var fechaISO = ahora.getFullYear() + '-' + mesStr + '-' + diaStr;

        // MODO 1: PROGRAMAR PAGO / COBRO FUTURO (NO DEBITA NI ACREDITA AÚN + RECORDATORIO OPCIONAL)
        if (modoOp === 'programar') {
            var inProgF = document.getElementById('asistente-fin-prog-fecha');
            var inProgH = document.getElementById('asistente-fin-prog-hora');
            var chkProgRec = document.getElementById('asistente-fin-prog-recordar');
            var fechaProg = (inProgF && inProgF.value) ? inProgF.value : fechaISO;
            var horaProg = (inProgH && inProgH.value) ? inProgH.value : '18:00';
            var diaProg = parseInt(fechaProg.split('-')[2], 10) || diaHoy;
            var recIdCreado = null;

            if (chkProgRec && chkProgRec.checked && typeof window.crearGuardarRecordatorioCalendario === 'function') {
                var recObj = window.crearGuardarRecordatorioCalendario({
                    titulo: (esGasto ? '💳 Pagar: ' : '💰 Cobrar: ') + con + ' ($' + conv.usd.toFixed(2) + ')',
                    descripcion: (esGasto ? 'Pago programado desde Captura Rápida' : 'Cobro pendiente desde Captura Rápida') + (monIn === 'VES' ? (' · ' + _formatearBsAsistente(conv.bs)) : ''),
                    fecha: fechaProg,
                    hora: horaProg,
                    personaId: ''
                });
                if (recObj && recObj.id) recIdCreado = recObj.id;
            }

            if (esGasto) {
                if (!APP_STATE.finanzas.gastos) APP_STATE.finanzas.gastos = [];
                APP_STATE.finanzas.gastos.unshift({
                    id: "GAS-" + nowMs,
                    tipo: 'programado',
                    esPuntual: true,
                    categoria: cat,
                    concepto: con,
                    dia: diaProg,
                    fecha: fechaProg,
                    monto: conv.usd,
                    monedaOrigen: monIn,
                    montoOriginalBs: (monIn === 'VES') ? conv.bs : 0,
                    tasaTipo: tasaModo,
                    tasaUsada: conv.tasaUsada || 0,
                    pilar: pilar,
                    tarjetaId: null,
                    pagado: false,
                    montoAbonado: 0,
                    presupuestoEstimado: conv.usd,
                    recordatorioId: recIdCreado,
                    timestamp: nowMs,
                    fechaActualizacion: nowMs
                });
            } else {
                if (!APP_STATE.finanzas.ingresos) APP_STATE.finanzas.ingresos = [];
                APP_STATE.finanzas.ingresos.unshift({
                    id: "ING-" + nowMs,
                    fuente: con,
                    tipo: 'aleatoria',
                    dia: diaProg,
                    fecha: fechaProg,
                    monto: conv.usd,
                    monedaOrigen: monIn,
                    montoOriginalBs: (monIn === 'VES') ? conv.bs : 0,
                    tasaTipo: tasaModo,
                    tasaUsada: conv.tasaUsada || 0,
                    tarjetaId: null,
                    tarjetasDistribucion: [],
                    cobrado: false,
                    montoCobrado: 0,
                    recordatorioId: recIdCreado,
                    timestamp: nowMs,
                    fechaActualizacion: nowMs
                });
            }

            MonarcaDB.save(APP_STATE);
            if (inCon) inCon.value = "";
            if (inMon) inMon.value = "";
            cerrarAsistenteRapido();
            if (typeof renderizarFinanzas === 'function') renderizarFinanzas(APP_STATE.finanzas);
            if (typeof cargarFinanzas === 'function') cargarFinanzas();
            if (typeof renderizarPulsoDiarioHome === 'function') renderizarPulsoDiarioHome();
            var msgProg = (esGasto ? '📅 Pago programado: ' : '📅 Cobro programado: ') + con + ' ($' + conv.usd.toFixed(2) + ') · ' + fechaProg + (recIdCreado ? ' + 🔔 Recordatorio' : '');
            if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca(msgProg, '📅');
            else alert(msgProg);
            return;
        }

        // MODO 2: LIQUIDAR PAGO / COBRO PENDIENTE CON MONTO REAL
        if (modoOp === 'pendientes') {
            var selP = MONARCA_ASISTENTE_PEND_SEL;
            var objPend = null;
            var tituloLiq = selP.titulo || con || 'Movimiento';

            if (selP.fuente === 'gasto') {
                objPend = (APP_STATE.finanzas.gastos || []).find(function(x) { return x && String(x.id) === selP.id; });
                if (!objPend) { alert("No se encontró ese pago pendiente."); return; }
                tituloLiq = objPend.concepto || tituloLiq;
                objPend.monto = conv.usd;
                objPend.montoAbonado = conv.usd;
                objPend.monedaOrigen = monIn;
                objPend.montoOriginalBs = (monIn === 'VES') ? conv.bs : 0;
                objPend.tasaTipo = tasaModo;
                objPend.tasaUsada = conv.tasaUsada || 0;
                objPend.tarjetaId = (trjId && trjId !== '__EFECTIVO__') ? trjId : null;
                objPend.pagado = true;
                objPend.fechaPago = new Date().toISOString();
                objPend.fechaActualizacion = nowMs;
            } else if (selP.fuente === 'compra') {
                objPend = (APP_STATE.finanzas.comprasPlanificadas || []).find(function(x) { return x && String(x.id) === selP.id; });
                if (!objPend) { alert("No se encontró esa deuda pendiente."); return; }
                tituloLiq = objPend.nombre || objPend.concepto || tituloLiq;
                objPend.montoAbonado = (Number(objPend.montoAbonado) || 0) + conv.usd;
                objPend.pagado = true;
                objPend.fechaPago = new Date().toISOString();
                objPend.fechaActualizacion = nowMs;
                if (!APP_STATE.finanzas.gastos) APP_STATE.finanzas.gastos = [];
                APP_STATE.finanzas.gastos.unshift({
                    id: "GAS-" + nowMs,
                    tipo: 'ocasional',
                    categoria: 'Deudas & Cuotas',
                    concepto: 'Pago deuda: ' + tituloLiq,
                    dia: diaHoy,
                    fecha: fechaISO,
                    monto: conv.usd,
                    monedaOrigen: monIn,
                    montoOriginalBs: (monIn === 'VES') ? conv.bs : 0,
                    tasaTipo: tasaModo,
                    tasaUsada: conv.tasaUsada || 0,
                    pilar: 'gastos',
                    tarjetaId: (trjId && trjId !== '__EFECTIVO__') ? trjId : null,
                    pagado: true,
                    montoAbonado: conv.usd,
                    fechaPago: new Date().toISOString(),
                    timestamp: nowMs,
                    fechaActualizacion: nowMs
                });
            } else if (selP.fuente === 'ingreso') {
                objPend = (APP_STATE.finanzas.ingresos || []).find(function(x) { return x && String(x.id) === selP.id; });
                if (!objPend) { alert("No se encontró ese cobro pendiente."); return; }
                tituloLiq = objPend.fuente || tituloLiq;
                objPend.monto = conv.usd;
                objPend.montoCobrado = conv.usd;
                objPend.monedaOrigen = monIn;
                objPend.montoOriginalBs = (monIn === 'VES') ? conv.bs : 0;
                objPend.tasaTipo = tasaModo;
                objPend.tasaUsada = conv.tasaUsada || 0;
                objPend.tarjetaId = (trjId && trjId !== '__EFECTIVO__') ? trjId : null;
                objPend.tarjetasDistribucion = (trjId && trjId !== '__EFECTIVO__') ? [{ tarjetaId: trjId, montoUsd: conv.usd }] : [];
                objPend.cobrado = true;
                objPend.fechaCobro = new Date().toISOString();
                objPend.fechaActualizacion = nowMs;
            }

            if (aplicarAhora && trjId && trjId !== '__EFECTIVO__' && typeof aplicarTarjetasMovimientoFinanzas === 'function') {
                aplicarTarjetasMovimientoFinanzas(
                    objPend,
                    !esGasto,
                    [{ tarjetaId: trjId, montoUsd: conv.usd }],
                    (esGasto ? 'Pago pendiente: ' : 'Cobro pendiente: ') + tituloLiq
                );
            }

            // Si tenía un recordatorio vinculado en el calendario, marcarlo como completado
            if (objPend && objPend.recordatorioId && Array.isArray(APP_STATE.calendario)) {
                var recVinc = APP_STATE.calendario.find(function(r) { return r && r.id === objPend.recordatorioId; });
                if (recVinc) {
                    recVinc.completado = true;
                    recVinc.fechaCompletada = new Date().toISOString();
                }
            }

            _guardarPrefsAsistenteFinanza({ moneda: monIn, tasaTipo: tasaModo, tarjetaId: trjId });
            MONARCA_ASISTENTE_PEND_SEL = null;
            sumarExp(15);
            MonarcaDB.save(APP_STATE);
            if (inCon) inCon.value = "";
            if (inMon) inMon.value = "";
            cerrarAsistenteRapido();
            if (typeof renderizarFinanzas === 'function') renderizarFinanzas(APP_STATE.finanzas);
            if (typeof renderizarTarjetasFinanzas === 'function') renderizarTarjetasFinanzas();
            if (typeof cargarFinanzas === 'function') cargarFinanzas();
            if (typeof renderizarCalendario === 'function') renderizarCalendario();
            if (typeof renderizarPulsoDiarioHome === 'function') renderizarPulsoDiarioHome();

            var resLiq = monIn === 'VES'
                ? (_formatearBsAsistente(conv.bs) + ' ($' + conv.usd.toFixed(2) + ')')
                : ('$' + conv.usd.toFixed(2));
            var msgLiq = (esGasto ? '✅ Pago liquidado: ' : '✅ Cobro recibido: ') + tituloLiq + ' · ' + resLiq + ' (+15 EXP)';
            if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca(msgLiq, '✅');
            else alert(msgLiq);
            return;
        }

        var itemCreado = null;

        if (esGasto) {
            if (!APP_STATE.finanzas.gastos) APP_STATE.finanzas.gastos = [];
            itemCreado = {
                id: "GAS-" + nowMs,
                tipo: 'ocasional',
                categoria: cat,
                concepto: con,
                dia: diaHoy,
                fecha: fechaISO,
                monto: conv.usd,
                monedaOrigen: monIn,
                montoOriginalBs: (monIn === 'VES') ? conv.bs : 0,
                tasaTipo: tasaModo,
                tasaUsada: conv.tasaUsada || 0,
                pilar: pilar,
                tarjetaId: trjId || null,
                pagado: aplicarAhora,
                montoAbonado: aplicarAhora ? conv.usd : 0,
                fechaPago: aplicarAhora ? new Date().toISOString() : undefined,
                presupuestoEstimado: conv.usd,
                timestamp: nowMs,
                fechaActualizacion: nowMs
            };
            APP_STATE.finanzas.gastos.unshift(itemCreado);
        } else {
            if (!APP_STATE.finanzas.ingresos) APP_STATE.finanzas.ingresos = [];
            itemCreado = {
                id: "ING-" + nowMs,
                fuente: con,
                tipo: 'aleatoria',
                dia: diaHoy,
                fecha: fechaISO,
                monto: conv.usd,
                monedaOrigen: monIn,
                montoOriginalBs: (monIn === 'VES') ? conv.bs : 0,
                tasaTipo: tasaModo,
                tasaUsada: conv.tasaUsada || 0,
                tarjetaId: (trjId && trjId !== '__EFECTIVO__') ? trjId : null,
                tarjetasDistribucion: (trjId && trjId !== '__EFECTIVO__') ? [{ tarjetaId: trjId, montoUsd: conv.usd }] : [],
                cobrado: aplicarAhora,
                montoCobrado: aplicarAhora ? conv.usd : 0,
                fechaCobro: aplicarAhora ? new Date().toISOString() : undefined,
                timestamp: nowMs,
                fechaActualizacion: nowMs
            };
            APP_STATE.finanzas.ingresos.unshift(itemCreado);
        }

        if (aplicarAhora && trjId && trjId !== '__EFECTIVO__' && typeof aplicarTarjetasMovimientoFinanzas === 'function') {
            var movAplicado = aplicarTarjetasMovimientoFinanzas(
                itemCreado,
                !esGasto,
                [{ tarjetaId: trjId, montoUsd: conv.usd }],
                (esGasto ? 'Gasto: ' : 'Ingreso: ') + con
            );
            if (!movAplicado || movAplicado.length === 0) {
                if (esGasto) {
                    itemCreado.pagado = false;
                    itemCreado.montoAbonado = 0;
                    delete itemCreado.fechaPago;
                } else {
                    itemCreado.cobrado = false;
                    itemCreado.montoCobrado = 0;
                    delete itemCreado.fechaCobro;
                }
                alert("Guardado pendiente: no hay tasa disponible para actualizar el saldo de la tarjeta seleccionada.");
            }
        }

        _guardarPrefsAsistenteFinanza({ moneda: monIn, tasaTipo: tasaModo, tarjetaId: trjId });
        sumarExp(10);
        MonarcaDB.save(APP_STATE);
        if (inCon) inCon.value = "";
        if (inMon) inMon.value = "";
        cerrarAsistenteRapido();
        if (typeof renderizarFinanzas === 'function') renderizarFinanzas(APP_STATE.finanzas);
        if (typeof renderizarTarjetasFinanzas === 'function') renderizarTarjetasFinanzas();
        if (typeof cargarFinanzas === 'function') cargarFinanzas();
        if (typeof renderizarPulsoDiarioHome === 'function') renderizarPulsoDiarioHome();

        var resumenMonto = monIn === 'VES'
            ? (_formatearBsAsistente(conv.bs) + ' ($' + conv.usd.toFixed(2) + ')')
            : ('$' + conv.usd.toFixed(2));
        var msgExito = (esGasto ? 'Gasto ' : 'Ingreso ') + resumenMonto + ' · ' + con + ' (+10 EXP)';
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca(msgExito, esGasto ? '🔴' : '🟢');
        } else {
            alert((esGasto ? '🔴 ' : '🟢 ') + msgExito);
        }
    }
}

/* ==========================================================================
   SISTEMA DE HUD EXECUTIVE Y CENTRO DE NOTIFICACIONES & ALERTAS
   ========================================================================== */

function mostrarToastMonarca(mensaje, icono) {
    try {
        var toast = document.getElementById('monarca-toast-global');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'monarca-toast-global';
            toast.style.cssText = 'position:fixed;bottom:88px;left:50%;transform:translateX(-50%);background:rgba(15,20,30,0.96);color:#f8fafc;padding:10px 18px;border-radius:24px;border:1px solid rgba(255,255,255,0.18);font-size:12.5px;font-weight:600;z-index:99999;box-shadow:0 12px 32px rgba(0,0,0,0.75);pointer-events:none;transition:all 0.25s cubic-bezier(0.16,1,0.3,1);display:flex;align-items:center;gap:8px;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);white-space:nowrap;';
            document.body.appendChild(toast);
        }
        toast.innerHTML = '<span>' + (icono || '✨') + '</span> <span>' + mensaje + '</span>';
        toast.style.opacity = '1';
        toast.style.display = 'flex';
        clearTimeout(toast._timeout);
        toast._timeout = setTimeout(function() {
            toast.style.opacity = '0';
            setTimeout(function() { if (toast) toast.style.display = 'none'; }, 260);
        }, 2800);
    } catch(e) {}
}

var MONARCA_HOME_DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
var MONARCA_HOME_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
var MONARCA_HOME_MESES_CORTOS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

function obtenerNumeroSemanaISO(fecha) {
    var d = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()));
    var diaNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - diaNum);
    var inicioAnio = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - inicioAnio) / 86400000) + 1) / 7);
}

var MONARCA_HOME_CLOCK_TIMER = null;
var MONARCA_HOME_ULTIMA_CLAVE_DIA = '';

function actualizarRelojHome(fechaCustom) {
    var ahora = (fechaCustom instanceof Date && !isNaN(fechaCustom.getTime())) ? fechaCustom : new Date();
    var h24 = ahora.getHours();
    var min = ahora.getMinutes();
    var seg = ahora.getSeconds();
    var ampm = h24 >= 12 ? 'PM' : 'AM';
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;

    var hmTxt = String(h12).padStart(2, '0') + ':' + String(min).padStart(2, '0');
    var segTxt = ':' + String(seg).padStart(2, '0');

    var elHm = document.getElementById('home-reloj-hm');
    var elSeg = document.getElementById('home-reloj-seg');
    var elAmPm = document.getElementById('home-reloj-ampm');
    var elTime = document.getElementById('home-reloj-tiempo');

    if (elHm) elHm.textContent = hmTxt;
    if (elSeg) elSeg.textContent = segTxt;
    if (elAmPm) elAmPm.textContent = ampm;
    if (elTime) {
        elTime.setAttribute('datetime', String(h24).padStart(2, '0') + ':' + String(min).padStart(2, '0') + ':' + String(seg).padStart(2, '0'));
    }

    // Si cruza la medianoche estando abierto en Home, refrescar automáticamente la fecha
    if (!(fechaCustom instanceof Date)) {
        var claveHoy = ahora.getFullYear() + '-' + (ahora.getMonth() + 1) + '-' + ahora.getDate();
        if (MONARCA_HOME_ULTIMA_CLAVE_DIA && MONARCA_HOME_ULTIMA_CLAVE_DIA !== claveHoy) {
            renderizarVistaHome(ahora);
        }
    }
}

function detenerRelojHome() {
    if (MONARCA_HOME_CLOCK_TIMER) {
        clearInterval(MONARCA_HOME_CLOCK_TIMER);
        MONARCA_HOME_CLOCK_TIMER = null;
    }
}

function iniciarRelojHome() {
    detenerRelojHome();
    actualizarRelojHome();
    MONARCA_HOME_CLOCK_TIMER = setInterval(function() {
        if (document.hidden || (window.VISTA_ACTUAL && window.VISTA_ACTUAL !== 'vista-home')) {
            detenerRelojHome();
            return;
        }
        actualizarRelojHome();
    }, 1000);
}

function renderizarVistaHome(fechaCustom) {
    var ahora = (fechaCustom instanceof Date && !isNaN(fechaCustom.getTime())) ? fechaCustom : new Date();
    var diaIdx = ahora.getDay();
    var diaNum = ahora.getDate();
    var mesIdx = ahora.getMonth();
    var anio = ahora.getFullYear();
    var hora = ahora.getHours();

    MONARCA_HOME_ULTIMA_CLAVE_DIA = anio + '-' + (mesIdx + 1) + '-' + diaNum;

    var diaNombre = MONARCA_HOME_DIAS[diaIdx] || 'Hoy';
    var mesNombre = MONARCA_HOME_MESES[mesIdx] || '';
    var mesCap = mesNombre ? (mesNombre.charAt(0).toUpperCase() + mesNombre.slice(1)) : '';
    var mesCorto = MONARCA_HOME_MESES_CORTOS[mesIdx] || '---';

    var saludoBase = hora < 12 ? 'Buenos días' : (hora < 19 ? 'Buenas tardes' : 'Buenas noches');
    var tituloJugador = (window.APP_STATE && APP_STATE.jugador && APP_STATE.jugador.titulo) ? String(APP_STATE.jugador.titulo).trim() : 'Gabriel';
    var primerNombre = tituloJugador.split(/\s+/)[0] || 'Gabriel';

    var semanaAnio = obtenerNumeroSemanaISO(ahora);
    var inicioAnioLocal = new Date(anio, 0, 1);
    var diaDelAnio = Math.floor((new Date(anio, mesIdx, diaNum) - inicioAnioLocal) / 86400000) + 1;

    var elSaludo = document.getElementById('home-saludo-contexto');
    var elMesCorto = document.getElementById('home-fecha-mes-corto');
    var elDiaNum = document.getElementById('home-fecha-dia-num');
    var elDiaSemana = document.getElementById('home-fecha-dia-semana');
    var elFechaComp = document.getElementById('home-fecha-completa');
    var elFechaMeta = document.getElementById('home-fecha-meta');

    if (elSaludo) elSaludo.textContent = saludoBase + ', ' + primerNombre;
    if (elMesCorto) elMesCorto.textContent = mesCorto;
    if (elDiaNum) elDiaNum.textContent = String(diaNum).padStart(2, '0');
    if (elDiaSemana) elDiaSemana.textContent = diaNombre;
    if (elFechaComp) elFechaComp.textContent = diaNum + ' de ' + mesCap + ' de ' + anio;
    if (elFechaMeta) elFechaMeta.textContent = 'Semana ' + semanaAnio + ' · Día ' + diaDelAnio + ' del año';

    if (fechaCustom instanceof Date) {
        actualizarRelojHome(ahora);
    } else if (!document.hidden && (!window.VISTA_ACTUAL || window.VISTA_ACTUAL === 'vista-home')) {
        iniciarRelojHome();
    } else {
        actualizarRelojHome(ahora);
    }

    if (typeof renderizarPulsoDiarioHome === 'function') {
        renderizarPulsoDiarioHome(ahora);
    }

    if (!(fechaCustom instanceof Date)) {
        if (typeof window !== 'undefined' && window.MONARCA_ESTADO_ACTUALIZACION && window.MONARCA_ESTADO_ACTUALIZACION.ultimaComprobacionMs) {
            aplicarUIEstadoActualizacionHome();
        }
        verificarActualizacionAppHome(false);
    }
}

function _formatearHora12CompactaHome(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return '';
    var p = hhmm.trim().split(':');
    if (p.length < 2) return hhmm;
    var h = parseInt(p[0], 10);
    var m = parseInt(p[1], 10);
    if (isNaN(h) || isNaN(m)) return hhmm;
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ':' + String(m).padStart(2, '0') + ' ' + ampm;
}

function renderizarPulsoDiarioHome(fechaRef) {
    if (typeof document === 'undefined') return;
    var ahora = (fechaRef instanceof Date && !isNaN(fechaRef.getTime())) ? fechaRef : new Date();
    var st = (typeof window !== 'undefined' && window.APP_STATE) ? window.APP_STATE : DEFAULT_STATE;
    if (typeof window !== 'undefined' && typeof window.renderizarBannerSuenoHome === 'function') {
        try { window.renderizarBannerSuenoHome(ahora); } catch (eSuenoHome) {}
    }

    // 1. Quests de hoy
    var qList = Array.isArray(st.questsDiarios) ? st.questsDiarios.filter(Boolean) : [];
    var qTotal = qList.length;
    var qDone = 0;
    var qActivas = 0;
    var qPen = 0;
    for (var i = 0; i < qList.length; i++) {
        var est = qList[i].estado;
        if (est === 'completada') qDone++;
        else if (est === 'en_curso' || est === 'sonando') qActivas++;
        else if (est === 'penalizada') qPen++;
    }
    var qPct = qTotal > 0 ? Math.round((qDone / qTotal) * 100) : 0;
    var elQVal = document.getElementById('home-kpi-quests-val');
    var elQBar = document.getElementById('home-kpi-quests-bar');
    var elQSub = document.getElementById('home-kpi-quests-sub');
    var elQCard = document.getElementById('home-kpi-quests');
    if (elQVal) elQVal.textContent = qTotal > 0 ? (qDone + ' / ' + qTotal) : 'Sin quests';
    if (elQBar) elQBar.style.width = qPct + '%';
    if (elQSub) {
        if (qTotal === 0) {
            elQSub.textContent = 'Crea tu primera quest →';
        } else if (qActivas > 0) {
            elQSub.textContent = qActivas + ' en curso ahora';
        } else if (qDone === qTotal) {
            elQSub.textContent = '100% completado hoy';
        } else {
            var pend = qTotal - qDone;
            elQSub.textContent = pend + (pend === 1 ? ' pendiente' : ' pendientes') + (qPen > 0 ? (' · ' + qPen + ' penalizadas') : '');
        }
    }
    if (elQCard) elQCard.classList.toggle('is-complete', qTotal > 0 && qDone === qTotal);

    // 2. Nivel, EXP y Fatiga
    var jug = st.jugador || {};
    var lvl = Number(jug.nivel) || 1;
    var exp = Math.max(0, Number(jug.exp) || 0);
    var expMax = Math.max(1, Number(jug.expMax) || 100);
    var expPct = Math.min(100, Math.round((exp / expMax) * 100));
    var fatFis = (st.fatiga && typeof st.fatiga.promedioHoy === 'number') ? Math.round(st.fatiga.promedioHoy) : 0;
    var fatMen = (st.fatigaMentalDiaria && typeof st.fatigaMentalDiaria.nivel === 'number') ? Math.round(st.fatigaMentalDiaria.nivel) : 0;
    var elNVal = document.getElementById('home-kpi-nivel-val');
    var elNBar = document.getElementById('home-kpi-nivel-bar');
    var elNSub = document.getElementById('home-kpi-nivel-sub');
    if (elNVal) elNVal.textContent = 'Nivel ' + lvl;
    if (elNBar) elNBar.style.width = expPct + '%';
    if (elNSub) elNSub.textContent = 'EXP ' + exp + '/' + expMax + ' · Fatiga ' + fatFis + '% / ' + fatMen + '%';

    // 3. Agenda de hoy (eventos, recordatorios, destacados y cronograma semanal)
    var hoyStr = obtenerClaveFechaLocal(ahora);
    var mmddHoy = hoyStr.slice(5, 10);
    var diaIdx = (ahora.getDay() + 6) % 7;
    var nowHHMM = String(ahora.getHours()).padStart(2, '0') + ':' + String(ahora.getMinutes()).padStart(2, '0');
    var itemsHoy = [];

    if (Array.isArray(st.calendario)) {
        for (var j = 0; j < st.calendario.length; j++) {
            var c = st.calendario[j];
            if (!c) continue;
            var tipo = c.tipo || 'recordatorio';
            var matchHoy = (c.fecha === hoyStr);
            if (!matchHoy && tipo === 'destacado' && c.repetirAnualmente && c.fecha && String(c.fecha).slice(5, 10) === mmddHoy) {
                matchHoy = true;
            }
            if (!matchHoy) continue;
            itemsHoy.push({
                hora: String(c.horaInicio || c.hora || '').trim(),
                titulo: String(c.titulo || c.nombre || 'Evento').trim()
            });
        }
    }
    if (Array.isArray(st.cronogramaSemanal)) {
        for (var k = 0; k < st.cronogramaSemanal.length; k++) {
            var b = st.cronogramaSemanal[k];
            if (!b || Number(b.diaSemana) !== diaIdx) continue;
            itemsHoy.push({
                hora: String(b.horaInicio || '').trim(),
                titulo: String(b.titulo || b.nombre || 'Bloque horario').trim()
            });
        }
    }
    itemsHoy.sort(function(a, b) {
        return String(a.hora || '99:99').localeCompare(String(b.hora || '99:99'));
    });

    var proxItem = null;
    for (var m = 0; m < itemsHoy.length; m++) {
        if (itemsHoy[m].hora && itemsHoy[m].hora >= nowHHMM) {
            proxItem = itemsHoy[m];
            break;
        }
    }
    var elAVal = document.getElementById('home-kpi-agenda-val');
    var elASub = document.getElementById('home-kpi-agenda-sub');
    if (elAVal) {
        elAVal.textContent = itemsHoy.length > 0
            ? (itemsHoy.length + (itemsHoy.length === 1 ? ' actividad' : ' actividades'))
            : 'Despejada';
    }
    if (elASub) {
        if (proxItem) {
            elASub.textContent = _formatearHora12CompactaHome(proxItem.hora) + ' · ' + proxItem.titulo;
        } else if (itemsHoy.length > 0) {
            elASub.textContent = itemsHoy[itemsHoy.length - 1].titulo;
        } else {
            elASub.textContent = 'Sin eventos pendientes hoy';
        }
    }

    // 4. Estado rápido de la App IA
    var tieneKeyIA = false;
    try {
        if (typeof window.obtenerApiKeyGeminiIA === 'function') {
            tieneKeyIA = !!window.obtenerApiKeyGeminiIA();
        } else {
            var rawK = localStorage.getItem('monarca_ia_gemini_api_key');
            if (rawK && String(rawK).trim()) tieneKeyIA = true;
            else if (st.iaConfig && st.iaConfig.sincronizarApiKeyNube && st.iaConfig.apiKeyCloud) tieneKeyIA = true;
        }
    } catch (eIa) {}

    var iaConvs = Array.isArray(st.iaConversaciones) ? st.iaConversaciones.filter(Boolean) : [];
    var modId = (st.iaConfig && st.iaConfig.modelo) ? st.iaConfig.modelo : 'gemini-3.8-flash';
    var modLabelMap = {
        'gemini-3.8-flash': 'Gemini 3.8 Flash',
        'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
        'gemini-4-argon': 'Gemini 4 Argon'
    };
    var modNombre = modLabelMap[modId] || 'Gemini 3.8 Flash';

    var elIaVal = document.getElementById('home-kpi-ia-val');
    var elIaSub = document.getElementById('home-kpi-ia-sub');
    var elIaCard = document.getElementById('home-kpi-ia');
    if (elIaVal) {
        elIaVal.textContent = tieneKeyIA
            ? (iaConvs.length > 0 ? (iaConvs.length + (iaConvs.length === 1 ? ' chat' : ' chats')) : 'En línea')
            : 'Conectar';
    }
    if (elIaSub) {
        elIaSub.textContent = tieneKeyIA ? '14 Asistentes · En línea' : 'Conecta tu llave gratuita';
    }
    if (elIaCard) {
        elIaCard.classList.toggle('is-online', tieneKeyIA);
    }

    // 5. Spotlight dinámico de Vocabulario Semanal (solo si hay palabras activas en práctica)
    var spot = document.getElementById('home-vocab-spotlight');
    if (spot) {
        var voc = Array.isArray(st.vocabulario)
            ? st.vocabulario.filter(function(w) { return w && w.enSemanaActual !== false && !w.dominada && w.palabra; })
            : [];
        if (voc.length > 0) {
            var inicioAnio = new Date(ahora.getFullYear(), 0, 1);
            var diaAnio = Math.floor((new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()) - inicioAnio) / 86400000) + 1;
            var elegida = voc[diaAnio % voc.length];
            var elWord = document.getElementById('home-vocab-spot-word');
            var elDef = document.getElementById('home-vocab-spot-def');
            var elCta = document.getElementById('home-vocab-spot-cta');
            if (elWord) elWord.textContent = String(elegida.palabra);
            if (elDef) elDef.textContent = String(elegida.significado || elegida.definicion || elegida.contexto || 'En práctica semanal');
            if (elCta) elCta.textContent = (Number(elegida.usos) || 0) + '/' + (Number(elegida.metaUsos) || 5) + ' usos →';
            spot.style.display = 'flex';
        } else {
            spot.style.display = 'none';
        }
    }

    // Sincronizar también insignia de versión del Menú Principal
    var verMenu = document.getElementById('menu-app-version');
    if (verMenu && typeof MONARCA_APP_VERSION !== 'undefined') {
        verMenu.textContent = 'v' + String(MONARCA_APP_VERSION).replace(/^v/i, '');
    }
}

function enviarConsultaRapidaDesdeHome(ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    var input = document.getElementById('home-ia-quick-input');
    var texto = input ? String(input.value || '').trim() : '';
    if (input) input.value = '';

    cambiarVista('vista-ia');

    if (!texto) {
        setTimeout(function() {
            var comp = document.getElementById('ia-composer-input');
            if (comp) {
                try { comp.focus(); } catch (e) {}
            }
        }, 120);
        return;
    }

    setTimeout(function() {
        var tieneKey = (typeof window.obtenerApiKeyGeminiIA === 'function') && !!window.obtenerApiKeyGeminiIA();
        if (typeof window.crearNuevaConversacionIA === 'function') {
            var convActual = (typeof window.obtenerConversacionActivaIA === 'function') ? window.obtenerConversacionActivaIA() : null;
            if (!convActual || (Array.isArray(convActual.mensajes) && convActual.mensajes.length > 0)) {
                window.crearNuevaConversacionIA({ forzarNueva: true, sinFocus: true });
            }
        }
        if (!tieneKey) {
            var comp = document.getElementById('ia-composer-input');
            if (comp) {
                comp.value = texto;
                if (typeof window.autoAjustarAlturaComposerIA === 'function') window.autoAjustarAlturaComposerIA();
            }
            if (typeof window.mostrarToastMonarca === 'function') {
                window.mostrarToastMonarca('Conecta tu API Key gratuita de Gemini para enviar tu pregunta', '🔑');
            }
            if (typeof window.abrirModalConfigIA === 'function') window.abrirModalConfigIA();
            return;
        }
        if (typeof window.enviarMensajeIA === 'function') {
            window.enviarMensajeIA(texto);
        }
    }, 80);
}

function abrirVocabularioDesdeHome() {
    window.TAB_CONOCIMIENTO_ACTIVO = 'vocabulario';
    cambiarVista('vista-conocimiento');
    if (typeof window.cambiarTabConocimiento === 'function') {
        window.cambiarTabConocimiento('vocabulario');
    }
}

if (typeof window !== 'undefined') {
    window.renderizarPulsoDiarioHome = renderizarPulsoDiarioHome;
    window.enviarConsultaRapidaDesdeHome = enviarConsultaRapidaDesdeHome;
    window.abrirVocabularioDesdeHome = abrirVocabularioDesdeHome;
}

var MONARCA_APP_VERSION = '13.00';
var MONARCA_APP_VERSION_FECHA = '2026-12-22';
var MONARCA_GITHUB_RELEASE_API = 'https://api.github.com/repos/gabrielenriqueariasalvarado-ux/sistema-monarca/releases/tags/latest-apk';
var MONARCA_GITHUB_PAGES_VERSION_URL = 'https://gabrielenriqueariasalvarado-ux.github.io/sistema-monarca/version.json';
var MONARCA_APK_DOWNLOAD_URL = 'https://github.com/gabrielenriqueariasalvarado-ux/sistema-monarca/releases/download/latest-apk/Sistema-Monarca.apk';

if (typeof window !== 'undefined') {
    window.MONARCA_APP_VERSION = MONARCA_APP_VERSION;
    window.MONARCA_ESTADO_ACTUALIZACION = {
        comprobando: false,
        estado: 'checking',
        versionLocal: MONARCA_APP_VERSION,
        versionRemota: null,
        fechaRemota: '',
        resumenRemoto: '',
        fuente: '',
        apkUrl: MONARCA_APK_DOWNLOAD_URL,
        swPendiente: false,
        ultimaComprobacionMs: 0,
        entorno: null
    };
}

function parsearSegmentosVersion(v) {
    return String(v || '')
        .replace(/^[^0-9]*/, '')
        .split(/[^0-9]+/)
        .filter(function(p) { return p.length > 0; })
        .map(function(n) { return parseInt(n, 10) || 0; });
}

function compararVersionesSemver(vLocal, vRemota) {
    var a = parsearSegmentosVersion(vLocal);
    var b = parsearSegmentosVersion(vRemota);
    var len = Math.max(a.length, b.length);
    for (var i = 0; i < len; i++) {
        var na = a[i] || 0;
        var nb = b[i] || 0;
        if (na < nb) return -1;
        if (na > nb) return 1;
    }
    return 0;
}

function extraerVersionDeTexto(txt) {
    if (!txt) return null;
    var m = String(txt).match(/v?([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i);
    return m ? m[1] : null;
}

function detectarEntornoAppMonarca() {
    try {
        if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) {
            var plat = (typeof window.Capacitor.getPlatform === 'function') ? window.Capacitor.getPlatform() : 'android';
            return {
                esNativo: true,
                esPwa: false,
                etiqueta: plat === 'ios' ? 'App iOS (Nativa)' : 'App Android (APK)'
            };
        }
        if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
            return { esNativo: false, esPwa: true, etiqueta: 'PWA Instalada' };
        }
    } catch(e) {}
    return { esNativo: false, esPwa: false, etiqueta: 'Web / Navegador' };
}

function formatearHoraCorta(ms) {
    var d = new Date(ms || Date.now());
    var h24 = d.getHours();
    var m = String(d.getMinutes()).padStart(2, '0');
    var ampm = h24 >= 12 ? 'PM' : 'AM';
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return String(h12).padStart(2, '0') + ':' + m + ' ' + ampm;
}

function formatearFechaReleaseCorta(isoStr) {
    if (!isoStr) return '';
    try {
        var soloFecha = String(isoStr).trim().match(/^([0-9]+)-([0-9]+)-([0-9]+)$/);
        if (soloFecha) {
            return soloFecha[3].padStart(2, '0') + '/' + soloFecha[2].padStart(2, '0') + '/' + soloFecha[1].slice(-2);
        }
        var d = new Date(isoStr);
        if (isNaN(d.getTime())) return String(isoStr).slice(0, 10);
        return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getFullYear()).slice(-2);
    } catch(e) {
        return '';
    }
}

function aplicarUIEstadoActualizacionHome() {
    var card = document.getElementById('home-update-card');
    if (!card || !window.MONARCA_ESTADO_ACTUALIZACION) return;

    var st = window.MONARCA_ESTADO_ACTUALIZACION;
    var verLocal = String((window.MONARCA_APP_VERSION || st.versionLocal || MONARCA_APP_VERSION)).replace(/^v/i, '');
    var verRemota = st.versionRemota ? String(st.versionRemota).replace(/^v/i, '') : '';
    var entorno = st.entorno || detectarEntornoAppMonarca();

    var iconEl = document.getElementById('home-update-status-icon');
    var tituloEl = document.getElementById('home-update-titulo');
    var btnCheck = document.getElementById('btn-home-check-update');
    var valLocalEl = document.getElementById('home-ver-local');
    var valRemotaEl = document.getElementById('home-ver-remota');
    var valEntornoEl = document.getElementById('home-ver-entorno');
    var detalleEl = document.getElementById('home-update-detalle-banner');
    var accionesEl = document.getElementById('home-update-acciones');

    var ICO_REFRESH = '<svg class="onyx-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>';
    var ICO_REFRESH_SM = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>';
    var ICO_CHECK = '<svg class="onyx-ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    var ICO_WARN = '<svg class="onyx-ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
    var ICO_WIFI_OFF = '<svg class="onyx-ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"></path><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"></path><path d="M10.71 5.05A16 16 0 0 1 22.58 9"></path><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"></path><path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path><line x1="12" y1="20" x2="12.01" y2="20"></line></svg>';
    var ICO_UPDATE = '<svg class="onyx-ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';
    var ICO_SPARK = '<svg class="onyx-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2 6.5L20.5 12 14 14.5 12 21l-2-6.5L3.5 12 10 9.5 12 3z"></path></svg>';
    var ICO_PHONE_SM = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>';
    var ICO_DOWN_SM = '<svg class="onyx-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';

    if (valLocalEl) valLocalEl.textContent = 'v' + verLocal;
    if (valEntornoEl) valEntornoEl.textContent = entorno.etiqueta;
    if (btnCheck) {
        btnCheck.disabled = !!st.comprobando;
        btnCheck.innerHTML = st.comprobando
            ? '<span class="onyx-spin">' + ICO_REFRESH_SM + '</span><span>Revisando...</span>'
            : ICO_REFRESH_SM + '<span>Comprobar</span>';
    }

    card.classList.remove('is-checking', 'is-uptodate', 'is-outdated', 'is-offline');

    if (st.comprobando && !st.ultimaComprobacionMs) {
        card.classList.add('is-checking');
        if (iconEl) iconEl.innerHTML = '<span class="onyx-spin">' + ICO_REFRESH + '</span>';
        if (tituloEl) tituloEl.textContent = 'Comprobando versión...';
        if (valRemotaEl) valRemotaEl.textContent = 'Verificando...';
        if (detalleEl) detalleEl.textContent = 'Consultando si existen cambios nuevos publicados para tu dispositivo...';
        if (accionesEl) { accionesEl.style.display = 'none'; accionesEl.innerHTML = ''; }
        return;
    }

    if (st.estado === 'offline') {
        card.classList.add('is-offline');
        if (iconEl) iconEl.innerHTML = ICO_WIFI_OFF;
        if (tituloEl) tituloEl.textContent = 'Sin conexión para comprobar';
        if (valRemotaEl) valRemotaEl.textContent = verRemota ? ('v' + verRemota) : 'Sin red';
        if (detalleEl) {
            detalleEl.textContent = 'No se pudo conectar al servidor para verificar si hay cambios nuevos. Sigues operando con la versión local v' + verLocal + '.';
        }
        if (accionesEl) { accionesEl.style.display = 'none'; accionesEl.innerHTML = ''; }
        return;
    }

    if (!verRemota) {
        card.classList.add('is-checking');
        if (iconEl) iconEl.innerHTML = ICO_WARN;
        if (tituloEl) tituloEl.textContent = 'No se pudo leer la versión remota';
        if (valRemotaEl) valRemotaEl.textContent = '--';
        if (detalleEl) detalleEl.textContent = 'Versión instalada: v' + verLocal + '. Pulsa Comprobar para reintentar.';
        if (accionesEl) { accionesEl.style.display = 'none'; accionesEl.innerHTML = ''; }
        return;
    }

    var fechaTxt = st.fechaRemota ? (' · ' + formatearFechaReleaseCorta(st.fechaRemota)) : '';
    if (valRemotaEl) valRemotaEl.textContent = 'v' + verRemota + fechaTxt;

    var cmp = compararVersionesSemver(verLocal, verRemota);
    var horaTxt = st.ultimaComprobacionMs ? (' (revisado ' + formatearHoraCorta(st.ultimaComprobacionMs) + ')') : '';

    if (cmp < 0 || st.swPendiente) {
        card.classList.add('is-outdated');
        if (iconEl) iconEl.innerHTML = ICO_UPDATE;
        if (tituloEl) {
            tituloEl.textContent = st.swPendiente && cmp === 0
                ? 'Nueva versión lista para aplicar (v' + verRemota + ')'
                : 'Actualización pendiente (v' + verRemota + ')';
        }
        var desc = 'Tu dispositivo aún mantiene la versión anterior v' + verLocal + ' y no ha descargado los cambios de la v' + verRemota + '.';
        if (st.resumenRemoto) {
            desc += ' Novedades: ' + st.resumenRemoto;
        }
        if (detalleEl) detalleEl.textContent = desc;

        if (accionesEl) {
            var apkLink = monarcaEscHtml(st.apkUrl || MONARCA_APK_DOWNLOAD_URL);
            if (entorno.esNativo) {
                accionesEl.innerHTML =
                    '<a class="home-btn-descargar-update" href="' + apkLink + '" target="_blank" rel="noopener noreferrer">' +
                        ICO_DOWN_SM + '<span>Descargar APK v' + monarcaEscHtml(verRemota) + '</span>' +
                    '</a>' +
                    '<button type="button" class="home-btn-secundaria-update" onclick="verificarActualizacionAppHome(true)">' +
                        ICO_REFRESH_SM + '<span>Ya instalé · Revalidar</span>' +
                    '</button>';
            } else {
                accionesEl.innerHTML =
                    '<button type="button" class="home-btn-descargar-update" onclick="aplicarActualizacionWebHome()">' +
                        ICO_DOWN_SM + '<span>Actualizar Web a v' + monarcaEscHtml(verRemota) + '</span>' +
                    '</button>' +
                    '<a class="home-btn-secundaria-update" href="' + apkLink + '" target="_blank" rel="noopener noreferrer">' +
                        ICO_PHONE_SM + '<span>Descargar APK</span>' +
                    '</a>';
            }
            accionesEl.style.display = 'flex';
        }
    } else if (cmp > 0) {
        card.classList.add('is-uptodate');
        if (iconEl) iconEl.innerHTML = ICO_SPARK;
        if (tituloEl) tituloEl.textContent = 'Versión adelantada en este dispositivo';
        if (detalleEl) {
            detalleEl.textContent = 'Tu dispositivo ya tiene la v' + verLocal + ', mientras el servidor público muestra v' + verRemota + horaTxt + '.';
        }
        if (accionesEl) { accionesEl.style.display = 'none'; accionesEl.innerHTML = ''; }
    } else {
        card.classList.add('is-uptodate');
        if (iconEl) iconEl.innerHTML = ICO_CHECK;
        if (tituloEl) tituloEl.textContent = 'App actualizada en tu teléfono';
        if (detalleEl) {
            detalleEl.textContent = 'Tu dispositivo ya tiene la última versión (v' + verLocal + ') con todos los cambios al día' + horaTxt + '.';
        }
        if (accionesEl) { accionesEl.style.display = 'none'; accionesEl.innerHTML = ''; }
    }
}

async function verificarActualizacionAppHome(forzarManual) {
    if (typeof window === 'undefined') return null;
    var st = window.MONARCA_ESTADO_ACTUALIZACION;
    if (!st) return null;

    var entorno = detectarEntornoAppMonarca();
    st.entorno = entorno;
    st.versionLocal = String(window.MONARCA_APP_VERSION || MONARCA_APP_VERSION).replace(/^v/i, '');

    if (!forzarManual && st.ultimaComprobacionMs && (Date.now() - st.ultimaComprobacionMs) < 30000) {
        aplicarUIEstadoActualizacionHome();
        return st;
    }
    if (st.comprobando) return st;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        st.estado = 'offline';
        st.comprobando = false;
        st.ultimaComprobacionMs = Date.now();
        aplicarUIEstadoActualizacionHome();
        return st;
    }

    st.comprobando = true;
    aplicarUIEstadoActualizacionHome();

    var swPendiente = false;
    try {
        if (!entorno.esNativo && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            var reg = await navigator.serviceWorker.getRegistration();
            if (reg) {
                try { await reg.update(); } catch(igSw) {}
                if (reg.waiting) swPendiente = true;
            }
        }
    } catch(eSw) {}

    var encontrado = null;

    async function intentarReleaseGitHub() {
        var r = await fetch(MONARCA_GITHUB_RELEASE_API, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var rel = await r.json();
        var ver = extraerVersionDeTexto(rel && rel.name) || extraerVersionDeTexto(rel && rel.body);
        if (!ver) throw new Error('Version no encontrada en release');
        var asset = (rel && Array.isArray(rel.assets) && rel.assets[0]) ? rel.assets[0] : null;
        return {
            version: ver,
            fecha: (asset && asset.updated_at) || (rel && rel.published_at) || '',
            resumen: '',
            apkUrl: (asset && asset.browser_download_url) || MONARCA_APK_DOWNLOAD_URL,
            fuente: 'Release APK GitHub'
        };
    }

    async function intentarVersionJson(baseUrl, fuenteLbl) {
        var sep = baseUrl.indexOf('?') !== -1 ? '&' : '?';
        var r = await fetch(baseUrl + sep + 't=' + Date.now(), { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var data = await r.json();
        var ver = extraerVersionDeTexto(data && data.version);
        if (!ver) throw new Error('Version invalida en version.json');
        return {
            version: ver,
            fecha: (data && data.fecha) || '',
            resumen: (data && data.resumen) || '',
            apkUrl: (data && data.apkUrl) || MONARCA_APK_DOWNLOAD_URL,
            fuente: fuenteLbl
        };
    }

    try {
        if (entorno.esNativo) {
            try {
                encontrado = await intentarReleaseGitHub();
            } catch(eRel) {
                encontrado = await intentarVersionJson(MONARCA_GITHUB_PAGES_VERSION_URL, 'Servidor Web GitHub Pages');
            }
        } else {
            var puedeLocalHttp = (typeof location !== 'undefined' && location.protocol && location.protocol.indexOf('http') === 0);
            if (puedeLocalHttp) {
                try {
                    encontrado = await intentarVersionJson('./version.json', 'Servidor Web');
                } catch(eLoc) {}
            }
            if (!encontrado) {
                try {
                    encontrado = await intentarVersionJson(MONARCA_GITHUB_PAGES_VERSION_URL, 'GitHub Pages');
                } catch(ePages) {}
            }
            if (!encontrado) {
                encontrado = await intentarReleaseGitHub();
            }
        }
    } catch(errNet) {
        encontrado = null;
    }

    st.comprobando = false;
    st.swPendiente = swPendiente;
    st.ultimaComprobacionMs = Date.now();

    if (encontrado) {
        st.versionRemota = encontrado.version;
        st.fechaRemota = encontrado.fecha;
        st.resumenRemoto = encontrado.resumen;
        st.apkUrl = encontrado.apkUrl || MONARCA_APK_DOWNLOAD_URL;
        st.fuente = encontrado.fuente;
        var cmpRes = compararVersionesSemver(st.versionLocal, st.versionRemota);
        st.estado = (cmpRes < 0 || swPendiente) ? 'outdated' : 'uptodate';
    } else {
        st.estado = 'offline';
    }

    aplicarUIEstadoActualizacionHome();
    return st;
}

async function aplicarActualizacionWebHome() {
    try {
        if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
            var keys = await caches.keys();
            await Promise.all(keys.map(function(k) { return caches.delete(k); }));
        }
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            var regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(function(r) { return r.update().catch(function() {}); }));
        }
    } catch(e) {}
    location.reload();
}

function abrirSeccionHome() {
    if (typeof cambiarVista === 'function') {
        cambiarVista('vista-home');
    }
}

if (typeof window !== 'undefined') {
    window.renderizarVistaHome = renderizarVistaHome;
    window.actualizarRelojHome = actualizarRelojHome;
    window.iniciarRelojHome = iniciarRelojHome;
    window.detenerRelojHome = detenerRelojHome;
    window.abrirSeccionHome = abrirSeccionHome;
    window.compararVersionesSemver = compararVersionesSemver;
    window.verificarActualizacionAppHome = verificarActualizacionAppHome;
    window.aplicarActualizacionWebHome = aplicarActualizacionWebHome;
    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            detenerRelojHome();
        } else if (window.VISTA_ACTUAL === 'vista-home') {
            renderizarVistaHome();
        }
    });
    window.addEventListener('focus', function() {
        if (window.VISTA_ACTUAL === 'vista-home') {
            renderizarVistaHome();
        }
    });
}

function abrirSeccionPerfil() {
    mostrarToastMonarca('Perfil Monarca · Próximamente disponible. En preparación.', '👤');
}

var MONARCA_NOTIFS_DISPATCH_KEY = 'monarca_notifs_telefono_despachadas_v1';
var MONARCA_ALERTAS_GENERALES = [];
var _MONARCA_PUENTE_NOTIFS_INICIADO = false;
var _MONARCA_CANAL_PROMESA = null;
var _MONARCA_CANAL_LISTO = false;
var _MONARCA_DISPATCH_CACHE = null;

function _cargarRegistroNotifsTelefono() {
    if (_MONARCA_DISPATCH_CACHE) return _MONARCA_DISPATCH_CACHE;
    var base = { keys: {}, activeAlertIds: {} };
    try {
        var raw = localStorage.getItem(MONARCA_NOTIFS_DISPATCH_KEY);
        if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                if (parsed.keys && typeof parsed.keys === 'object') base.keys = parsed.keys;
                if (parsed.activeAlertIds && typeof parsed.activeAlertIds === 'object') base.activeAlertIds = parsed.activeAlertIds;
            }
        }
    } catch(e) {}
    _MONARCA_DISPATCH_CACHE = base;
    return base;
}

function _guardarRegistroNotifsTelefono(reg) {
    _MONARCA_DISPATCH_CACHE = reg;
    try {
        var kList = Object.keys(reg.keys || {});
        if (kList.length > 90) {
            kList.sort(function(a, b) {
                return ((reg.keys[a] && reg.keys[a].ts) || 0) - ((reg.keys[b] && reg.keys[b].ts) || 0);
            });
            kList.slice(0, kList.length - 90).forEach(function(oldK) {
                delete reg.keys[oldK];
            });
        }
        var raw = JSON.stringify(reg);
        if (typeof MonarcaDB !== 'undefined' && typeof MonarcaDB.safeSetRaw === 'function') {
            MonarcaDB.safeSetRaw(MONARCA_NOTIFS_DISPATCH_KEY, raw);
        } else {
            localStorage.setItem(MONARCA_NOTIFS_DISPATCH_KEY, raw);
        }
    } catch(e) {}
}

function obtenerIdNumericoNotifMonarca(rawKey) {
    var s = String(rawKey || 'monarca');
    var hash = 2166136261;
    for (var i = 0; i < s.length; i++) {
        hash ^= s.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    var positivo = hash >>> 0;
    return 800000 + (positivo % 990000000);
}

function asegurarCanalYAccionesNotifMonarca() {
    var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
    var ln = plugins ? plugins.LocalNotifications : null;
    if (!ln) return Promise.resolve(false);
    if (_MONARCA_CANAL_PROMESA) return _MONARCA_CANAL_PROMESA;

    var tareas = [];
    if (typeof ln.createChannel === 'function') {
        tareas.push(
            Promise.resolve().then(function() {
                return ln.createChannel({
                    id: 'monarca_alerts_channel',
                    name: 'Alertas Sistema Monarca',
                    description: 'Notificaciones unificadas del Sistema Monarca con confirmación ✓ Okey',
                    importance: 4,
                    visibility: 1,
                    vibration: true,
                    lights: true,
                    lightColor: '#6366f1'
                });
            }).catch(function() {})
        );
        tareas.push(
            Promise.resolve().then(function() {
                return ln.createChannel({
                    id: 'monarca_autopc_plan_channel_v2',
                    name: 'Auto-PC · Plan de Implementación',
                    description: 'Avisos urgentes cuando Antigravity pausa esperando tu respuesta del Implementation Plan',
                    importance: 5,
                    visibility: 1,
                    vibration: true,
                    lights: true,
                    lightColor: '#a855f7'
                });
            }).catch(function() {})
        );
    }
    if (typeof ln.registerActionTypes === 'function') {
        tareas.push(
            Promise.resolve().then(function() {
                return ln.registerActionTypes({
                    types: [
                        {
                            id: 'MONARCA_ALERT_OKEY',
                            actions: [{
                                id: 'okey',
                                title: '✓ Okey',
                                foreground: true
                            }]
                        },
                        {
                            id: 'MONARCA_AUTOPC_PLAN_OPEN',
                            actions: [{
                                id: 'abrir_plan',
                                title: '📋 Ver Plan',
                                foreground: true
                            }]
                        }
                    ]
                });
            }).catch(function() {})
        );
    }

    _MONARCA_CANAL_PROMESA = Promise.all(tareas).then(function() {
        _MONARCA_CANAL_LISTO = true;
        return true;
    }).catch(function() {
        _MONARCA_CANAL_PROMESA = null;
        return false;
    });
    return _MONARCA_CANAL_PROMESA;
}

function registrarNotifProgramadaTelefono(dispatchKey, idNum, futureAtMs) {
    if (!dispatchKey) return;
    var reg = _cargarRegistroNotifsTelefono();
    reg.keys[String(dispatchKey)] = {
        idNum: Number(idNum) || obtenerIdNumericoNotifMonarca(dispatchKey),
        ts: Date.now(),
        futureAt: Number(futureAtMs) || 0
    };
    _guardarRegistroNotifsTelefono(reg);
}

function cancelarNotificacionTelefonoPorAlerta(alertId, idNumOpcional) {
    var keyId = String(alertId || '').trim();
    if (!keyId && !idNumOpcional) return;
    var idNum = Number(idNumOpcional) || obtenerIdNumericoNotifMonarca(keyId);

    var reg = _cargarRegistroNotifsTelefono();
    if (keyId && reg.activeAlertIds) {
        delete reg.activeAlertIds[keyId];
    }
    if (keyId && reg.keys) {
        Object.keys(reg.keys).forEach(function(k) {
            if (k === keyId || k.indexOf(keyId + '@') === 0) {
                delete reg.keys[k];
            }
        });
    }
    _guardarRegistroNotifsTelefono(reg);

    var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
    var ln = plugins ? plugins.LocalNotifications : null;
    if (ln) {
        try {
            if (typeof ln.cancel === 'function') {
                ln.cancel({ notifications: [{ id: idNum }] }).catch(function() {});
            }
        } catch(e) {}
        try {
            if (typeof ln.removeDeliveredNotifications === 'function') {
                ln.removeDeliveredNotifications({ notifications: [{ id: idNum }] }).catch(function() {});
            }
        } catch(e) {}
    }

    if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller && typeof navigator.serviceWorker.ready === 'object') {
        try {
            navigator.serviceWorker.ready.then(function(swReg) {
                if (swReg && typeof swReg.getNotifications === 'function') {
                    return swReg.getNotifications({ tag: keyId }).then(function(lista) {
                        (lista || []).forEach(function(n) { try { n.close(); } catch(e) {} });
                    });
                }
            }).catch(function() {});
        } catch(e) {}
    }
}

function limpiarNotificacionesTelefonoPorFiltro(fnPredicate) {
    if (typeof fnPredicate !== 'function') return 0;
    try {
        var reg = _cargarRegistroNotifsTelefono();
        var idsParaLimpiar = {};
        Object.keys(reg.activeAlertIds || {}).forEach(function(aId) {
            if (fnPredicate(aId, { idNum: reg.activeAlertIds[aId] })) {
                var num = Number(reg.activeAlertIds[aId]) || obtenerIdNumericoNotifMonarca(aId);
                if (num) idsParaLimpiar[num] = { id: num };
                delete reg.activeAlertIds[aId];
            }
        });
        Object.keys(reg.keys || {}).forEach(function(dk) {
            var entry = reg.keys[dk];
            if (fnPredicate(dk, entry)) {
                var num2 = (entry && entry.idNum) ? Number(entry.idNum) : 0;
                if (num2) idsParaLimpiar[num2] = { id: num2 };
                delete reg.keys[dk];
            }
        });
        _guardarRegistroNotifsTelefono(reg);

        var cancelArr = Object.keys(idsParaLimpiar).map(function(k) { return idsParaLimpiar[k]; });
        var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
        var ln = plugins ? plugins.LocalNotifications : null;
        if (cancelArr.length > 0 && ln) {
            try {
                if (typeof ln.cancel === 'function') ln.cancel({ notifications: cancelArr }).catch(function() {});
                if (typeof ln.removeDeliveredNotifications === 'function') ln.removeDeliveredNotifications({ notifications: cancelArr }).catch(function() {});
            } catch (eLn) {}
        }
        return cancelArr.length;
    } catch (e) {
        return 0;
    }
}

function _cargarGeneralesAckSession() {
    try {
        var raw = sessionStorage.getItem('monarca_general_alerts_ack');
        return raw ? JSON.parse(raw) : {};
    } catch(e) { return {}; }
}

function _marcarGeneralAckSession(id) {
    if (!id) return;
    try {
        var m = _cargarGeneralesAckSession();
        m[String(id)] = Date.now();
        sessionStorage.setItem('monarca_general_alerts_ack', JSON.stringify(m));
    } catch(e) {}
}

function registrarAlertaGeneralMonarca(opts) {
    if (!opts || !opts.titulo) return null;
    var baseId = String(opts.id || ('alerta-gen-' + (opts.tag || Date.now()))).replace(/[^a-zA-Z0-9_@.-]/g, '_');
    var ackMap = _cargarGeneralesAckSession();
    if (ackMap[baseId] && !opts.forzarReapertura) {
        return null;
    }
    var safeId = baseId.replace(/'/g, "\\'");
    var ts = Number(opts.timestamp) || Date.now();
    var nueva = {
        id: baseId,
        tipo: opts.tipo || 'general',
        icono: opts.icono || '🔔',
        badge: opts.badge || 'Sistema Monarca',
        color: opts.color || '#818cf8',
        titulo: String(opts.titulo),
        metaLinea: opts.metaLinea || ('🕒 ' + new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })),
        descripcion: String(opts.descripcion || ''),
        acciones: Array.isArray(opts.acciones) ? opts.acciones : [
            { tipo: 'primary', texto: '✓ Okey', fn: "descartarAlertaGeneralMonarca('" + safeId + "')" }
        ],
        _sortTs: ts,
        _dispatchKey: baseId + '@' + ts,
        _phoneMeta: {
            monarcaAlertId: baseId,
            monarcaAlertTipo: opts.phoneTipo || 'general',
            tag: opts.tag || baseId
        }
    };
    MONARCA_ALERTAS_GENERALES = MONARCA_ALERTAS_GENERALES.filter(function(a) { return a && a.id !== baseId; });
    MONARCA_ALERTAS_GENERALES.unshift(nueva);
    if (MONARCA_ALERTAS_GENERALES.length > 25) {
        MONARCA_ALERTAS_GENERALES = MONARCA_ALERTAS_GENERALES.slice(0, 25);
    }
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    var modal = document.getElementById('modal-centro-notificaciones');
    if (modal && modal.style.display === 'flex' && typeof renderizarCentroNotificaciones === 'function') {
        renderizarCentroNotificaciones();
    }
    return nueva;
}

function descartarAlertaGeneralMonarca(alertaId) {
    var key = String(alertaId || '').trim();
    if (!key) return;
    _marcarGeneralAckSession(key);
    MONARCA_ALERTAS_GENERALES = MONARCA_ALERTAS_GENERALES.filter(function(a) { return a && a.id !== key; });
    cancelarNotificacionTelefonoPorAlerta(key);
    if (typeof actualizarBadgeNotificaciones === 'function') actualizarBadgeNotificaciones();
    if (typeof renderizarCentroNotificaciones === 'function') renderizarCentroNotificaciones();
}

function obtenerAlertasGeneralesActivas() {
    var ackMap = _cargarGeneralesAckSession();
    return Array.isArray(MONARCA_ALERTAS_GENERALES)
        ? MONARCA_ALERTAS_GENERALES.filter(function(a) { return a && a.id && !ackMap[String(a.id)]; })
        : [];
}

function confirmarAlertaOkeySistema(metaOrId) {
    var extra = (metaOrId && typeof metaOrId === 'object') ? metaOrId : null;
    var alertId = extra ? String(extra.monarcaAlertId || extra.id || '') : String(metaOrId || '');
    var tipo = extra ? String(extra.monarcaAlertTipo || extra.tipo || '') : '';
    var notifNumId = extra && extra.notifId ? Number(extra.notifId) : (alertId ? obtenerIdNumericoNotifMonarca(alertId) : 0);

    if ((!tipo || !extra) && alertId) {
        var encontradas = obtenerAlertasSistemaMonarca();
        var match = encontradas.find(function(a) { return a && String(a.id) === alertId; });
        if (match) {
            var origExtra = extra;
            extra = Object.assign({}, match._phoneMeta || {}, {
                monarcaAlertId: match.id,
                monarcaAlertTipo: (match._phoneMeta && match._phoneMeta.monarcaAlertTipo) || match.tipo,
                autopcNotifId: match.autopcNotifId || (match._phoneMeta && match._phoneMeta.autopcNotifId),
                calId: match.calId || (match._phoneMeta && match._phoneMeta.calId),
                questId: match.questId || (match._phoneMeta && match._phoneMeta.questId),
                dueMs: match._sortTs
            });
            if (origExtra) {
                Object.keys(origExtra).forEach(function(k) {
                    var v = origExtra[k];
                    if (v !== undefined && v !== null && v !== '') {
                        extra[k] = v;
                    }
                });
            }
            tipo = String(extra.monarcaAlertTipo || '');
        }
    }

    if (tipo === 'autopc' || (alertId.indexOf('alerta-autopc-') === 0 && extra && extra.autopcNotifId)) {
        var autopcId = (extra && extra.autopcNotifId) ? extra.autopcNotifId : alertId.replace('alerta-autopc-', '');
        if (typeof window.descartarNotificacionAutoPC === 'function') {
            window.descartarNotificacionAutoPC(autopcId);
        }
    } else if (tipo === 'cal-rec' || tipo === 'urgente' || alertId.indexOf('alerta-cal-rec-') === 0) {
        var calRecId = (extra && extra.calId) ? extra.calId : alertId.replace('alerta-cal-rec-', '');
        var dueMs = extra && extra.dueMs ? Number(extra.dueMs) : Date.now();
        if (typeof window.confirmarOkeyRecordatorioCalendario === 'function') {
            window.confirmarOkeyRecordatorioCalendario(calRecId, dueMs);
        }
    } else if (tipo === 'cal-ev' || tipo === 'info' || alertId.indexOf('alerta-cal-ev-') === 0) {
        var calEvId = (extra && extra.calId) ? extra.calId : alertId.replace('alerta-cal-ev-', '');
        if (typeof window.descartarAvisoEventoCalendario === 'function') {
            window.descartarAvisoEventoCalendario(calEvId);
        }
    } else if (tipo === 'cal-cro' || alertId.indexOf('alerta-cal-cro-') === 0) {
        var croId = (extra && extra.calCroId) ? extra.calCroId : '';
        var croFecha = (extra && extra.fechaClave) ? extra.fechaClave : '';
        if (!croId && alertId.indexOf('alerta-cal-cro-') === 0) {
            var sufCro = alertId.replace('alerta-cal-cro-', '');
            var mF = sufCro.match(/^(.*)-(\d{4}-\d{2}-\d{2})$/);
            if (mF) {
                croId = mF[1];
                croFecha = croFecha || mF[2];
            } else {
                croId = sufCro;
            }
        }
        if (typeof window.confirmarOkeyAvisoCronograma === 'function') {
            window.confirmarOkeyAvisoCronograma(croId, croFecha);
        }
    } else if (tipo === 'cal-boom' || alertId.indexOf('alerta-cal-boom-') === 0) {
        var boomFecha = (extra && extra.fechaClave) ? extra.fechaClave : alertId.replace('alerta-cal-boom-', '');
        if (typeof window.confirmarOkeyAvisoBoom === 'function') {
            window.confirmarOkeyAvisoBoom(boomFecha);
        }
    } else if (tipo === 'cal-serie' || alertId.indexOf('alerta-cal-serie-') === 0) {
        var sStepKey = (extra && (extra.serieStepKey || extra.cycleKey)) ? (extra.serieStepKey || extra.cycleKey) : '';
        var sFecha = (extra && extra.fechaClave) ? extra.fechaClave : '';
        if (typeof window.confirmarOkeySeriePreAvisoCal === 'function') {
            window.confirmarOkeySeriePreAvisoCal(sStepKey, sFecha, alertId);
        }
    } else if (tipo === 'quest' || alertId.indexOf('alerta-quest-act-') === 0) {
        var qId = (extra && extra.questId) ? extra.questId : alertId.replace('alerta-quest-act-', '');
        if (typeof window.confirmarAlertaOkeyQuest === 'function') {
            window.confirmarAlertaOkeyQuest(qId);
        }
    } else if (tipo === 'quest-pen' || tipo === 'quest-penitencia' || alertId.indexOf('alerta-quest-pen-') === 0) {
        var qPenId = (extra && extra.questId) ? extra.questId : alertId.replace('alerta-quest-pen-', '');
        if (typeof window.confirmarAlertaOkeyPenitenciaQuest === 'function') {
            window.confirmarAlertaOkeyPenitenciaQuest(qPenId);
        }
    } else if (tipo === 'sueno' || alertId === 'alerta-sueno-hora-dormir') {
        if (typeof window.confirmarOkeyAlertaSueno === 'function') {
            window.confirmarOkeyAlertaSueno(extra && extra.cycleKey);
        }
    } else if (alertId) {
        descartarAlertaGeneralMonarca(alertId);
    }

    if (alertId || notifNumId) {
        cancelarNotificacionTelefonoPorAlerta(alertId, notifNumId);
    }
}

function confirmarTodasAlertasOkeySistema() {
    var alertas = obtenerAlertasSistemaMonarca().slice();
    if (alertas.length === 0) return;
    var hayAutoPC = alertas.some(function(a) { return a && a.tipo === 'autopc'; });
    if (hayAutoPC && typeof window.descartarTodasNotificacionesAutoPC === 'function') {
        window.descartarTodasNotificacionesAutoPC();
    }
    alertas.forEach(function(a) {
        if (!a || (hayAutoPC && a.tipo === 'autopc')) return;
        confirmarAlertaOkeySistema(Object.assign({
            monarcaAlertId: a.id,
            monarcaAlertTipo: (a._phoneMeta && a._phoneMeta.monarcaAlertTipo) || a.tipo,
            autopcNotifId: a.autopcNotifId,
            calId: a.calId,
            questId: a.questId,
            dueMs: a._sortTs
        }, a._phoneMeta || {}));
    });
    if (typeof mostrarToastMonarca === 'function') {
        mostrarToastMonarca('Todas las alertas confirmadas con ✓ Okey', '✅');
    }
}

function manejarAccionNotificacionTelefono(event) {
    try {
        var actionId = (event && event.actionId) ? String(event.actionId) : 'tap';
        var notif = (event && event.notification) ? event.notification : event;
        var extra = (notif && notif.extra && typeof notif.extra === 'object')
            ? Object.assign({}, notif.extra)
            : {};
        if (notif && notif.id) {
            extra.notifId = notif.id;
        }

        if (actionId === 'okey') {
            confirmarAlertaOkeySistema(extra);
            return;
        }

        if (extra.monarcaAlertTipo === 'sueno') {
            if (typeof cambiarVista === 'function') cambiarVista('vista-estado-personal');
            setTimeout(function() {
                if (typeof window.cambiarSeccionEstadoPersonal === 'function') {
                    window.cambiarSeccionEstadoPersonal('descanso');
                }
            }, 80);
            return;
        }

        if (extra.monarcaAlertTipo === 'block_end') {
            if (typeof window.evaluarCierresPendientesCalendario === 'function') {
                window.evaluarCierresPendientesCalendario(extra.calKey || '', extra.fechaClave || '');
            } else if (typeof cambiarVista === 'function') {
                cambiarVista('vista-calendario');
            }
            return;
        }

        if (extra.monarcaAlertTipo === 'autopc-plan' || extra.monarcaAlertTipo === 'autopc' || extra.openView === 'vista-autopc') {
            if (typeof cambiarVista === 'function') {
                cambiarVista('vista-autopc');
            }
            if (typeof cargarVistaAutoPC === 'function') {
                cargarVistaAutoPC();
            }
            setTimeout(function() {
                var targetPlan = document.getElementById('perfil-autopc-plan-box') || document.getElementById('autopc-live-monitor-card') || document.getElementById('perfil-autopc-monitor-card');
                if (targetPlan && typeof targetPlan.scrollIntoView === 'function') {
                    targetPlan.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }, 180);
            return;
        }

        if (extra.openView === 'vista-perfil') {
            if (typeof cambiarVista === 'function') {
                cambiarVista('vista-perfil');
            }
            if (typeof cargarPerfil === 'function') {
                cargarPerfil();
            }
            return;
        }

        if (extra.monarcaAlertTipo === 'rest-timer') {
            if (typeof window.sincronizarDescansoGymAlVolver === 'function') {
                window.sincronizarDescansoGymAlVolver();
            }
            if (typeof cambiarVista === 'function' && window.RUTINA_ACTIVA && window.RUTINA_ACTIVA.rutina) {
                cambiarVista('vista-detalle-rutina-dinamica');
            }
            return;
        }

        if ((extra.monarcaAlertTipo === 'quest' || (!extra.monarcaAlertTipo && extra.questId)) && extra.questId && typeof window.emitirAlertaQuestActivada === 'function' && window.APP_STATE) {
            var q = (APP_STATE.questsDiarios || []).find(function(item) { return item && String(item.id) === String(extra.questId); });
            if (q) {
                window.emitirAlertaQuestActivada(q, false);
                return;
            }
        }

        abrirCentroNotificaciones();
    } catch(e) {
        console.warn('[Notificaciones Monarca Acción]', e);
    }
}

var _MONARCA_PLAN_NOTIF_DISPATCHED = {};

function procesarAccionesAutoPCNativas() {
    try {
        var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
        var alarm = plugins ? plugins.MonarcaAlarm : null;
        if (!alarm || typeof alarm.consumirAccionAutoPC !== 'function') return;
        alarm.consumirAccionAutoPC().then(function(res) {
            var act = res && res.action ? String(res.action) : '';
            if (act === 'open_plan') {
                manejarAccionNotificacionTelefono({
                    actionId: 'tap',
                    notification: {
                        extra: {
                            monarcaAlertTipo: 'autopc-plan',
                            openView: 'vista-autopc',
                            planId: (res && res.planId) || ''
                        }
                    }
                });
            }
        }).catch(function() {});
    } catch (e) {}
}

function notificarInmediatoPlanAutoPCTelefono(planInfo) {
    try {
        if (!planInfo || !planInfo.planId || planInfo.decisionEnviada) return false;
        var pid = String(planInfo.planId || '').trim();
        var ts = Number(planInfo.planUpdatedAt) || Date.now();
        var dKey = pid + '@' + ts;
        if (_MONARCA_PLAN_NOTIF_DISPATCHED[dKey]) return false;
        _MONARCA_PLAN_NOTIF_DISPATCHED[dKey] = Date.now();

        var titulo = '📋 Antigravity espera tu respuesta (Plan)';
        var reqTxt = String(planInfo.requestText || 'Solicitud activa').trim();
        if (reqTxt.length > 90) reqTxt = reqTxt.slice(0, 87) + '…';
        var msgTxt = String(planInfo.planMessage || '').replace(/\s+/g, ' ').trim();
        var cuerpo = msgTxt
            ? (reqTxt + ' · ' + (msgTxt.length > 110 ? msgTxt.slice(0, 107) + '…' : msgTxt))
            : ('Revisa el Implementation Plan de: ' + reqTxt + ' · Toca para aprobar o responder.');
        var extraMeta = {
            monarcaAlertId: 'alerta-autopc-plan-' + pid.replace(/[^a-zA-Z0-9_@.-]/g, '_'),
            monarcaAlertTipo: 'autopc-plan',
            openView: 'vista-autopc',
            planId: pid,
            requestId: String(planInfo.requestId || ''),
            dueMs: ts
        };

        var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
        var alarm = plugins ? plugins.MonarcaAlarm : null;
        var ln = plugins ? plugins.LocalNotifications : null;

        if (alarm && typeof alarm.notificarPlanAutoPC === 'function') {
            alarm.notificarPlanAutoPC({
                planId: pid,
                requestId: String(planInfo.requestId || ''),
                title: titulo,
                body: cuerpo,
                requestText: reqTxt,
                updatedAt: ts
            }).catch(function() {});
        }

        if (ln && typeof ln.schedule === 'function') {
            var idNum = obtenerIdNumericoNotifMonarca(extraMeta.monarcaAlertId);
            var doSchedule = function() {
                return ln.schedule({
                    notifications: [{
                        id: idNum,
                        title: titulo,
                        body: cuerpo,
                        schedule: { at: new Date(Date.now() + 250), allowWhileIdle: true },
                        channelId: 'monarca_autopc_plan_channel_v2',
                        actionTypeId: 'MONARCA_AUTOPC_PLAN_OPEN',
                        autoCancel: true,
                        extra: extraMeta
                    }]
                });
            };
            Promise.resolve()
                .then(function() { return asegurarCanalYAccionesNotifMonarca(); })
                .then(doSchedule)
                .catch(function() {});
        } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
                navigator.serviceWorker.ready.then(function(swReg) {
                    return swReg.showNotification(titulo, {
                        body: cuerpo,
                        icon: 'icons/icon-192.png',
                        badge: 'icons/icon-192.png',
                        tag: extraMeta.monarcaAlertId,
                        renotify: true,
                        requireInteraction: true,
                        data: extraMeta,
                        actions: [{ action: 'abrir_plan', title: '📋 Ver Plan' }]
                    });
                }).catch(function() {});
            } else {
                var nDirect = new Notification(titulo, { body: cuerpo, icon: 'icons/icon-192.png', tag: extraMeta.monarcaAlertId });
                nDirect.onclick = function() {
                    try { window.focus(); } catch (eF) {}
                    manejarAccionNotificacionTelefono({ actionId: 'tap', notification: { extra: extraMeta } });
                };
            }
        }
        return true;
    } catch (e) {
        return false;
    }
}

function inicializarPuenteNotificacionesTelefono() {
    if (_MONARCA_PUENTE_NOTIFS_INICIADO || typeof window === 'undefined') return;
    _MONARCA_PUENTE_NOTIFS_INICIADO = true;

    asegurarCanalYAccionesNotifMonarca();

    var plugins = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
    var ln = plugins ? plugins.LocalNotifications : null;
    var alarm = plugins ? plugins.MonarcaAlarm : null;
    if (alarm && typeof alarm.addListener === 'function') {
        try {
            alarm.addListener('autopcAction', function(ev) {
                if (ev && ev.action === 'open_plan') {
                    manejarAccionNotificacionTelefono({
                        actionId: 'tap',
                        notification: {
                            extra: {
                                monarcaAlertTipo: 'autopc-plan',
                                openView: 'vista-perfil',
                                planId: ev.planId || ''
                            }
                        }
                    });
                }
            });
        } catch (eAp) {}
        setTimeout(procesarAccionesAutoPCNativas, 450);
    }

    if (ln && typeof ln.addListener === 'function') {
        try {
            ln.addListener('localNotificationActionPerformed', function(event) {
                manejarAccionNotificacionTelefono(event);
            });
        } catch(e) {}
        try {
            ln.addListener('localNotificationReceived', function() {
                if (typeof window.verificarDisparadoresCalendario === 'function') {
                    window.verificarDisparadoresCalendario();
                } else if (typeof actualizarBadgeNotificaciones === 'function') {
                    actualizarBadgeNotificaciones();
                }
                var modal = document.getElementById('modal-centro-notificaciones');
                if (modal && modal.style.display === 'flex' && typeof renderizarCentroNotificaciones === 'function') {
                    renderizarCentroNotificaciones();
                }
            });
        } catch(e) {}
    }

    if (typeof navigator !== 'undefined' && navigator.serviceWorker && typeof navigator.serviceWorker.addEventListener === 'function') {
        try {
            navigator.serviceWorker.addEventListener('message', function(ev) {
                var data = ev && ev.data;
                if (data && data.type === 'MONARCA_NOTIF_ACTION') {
                    manejarAccionNotificacionTelefono({
                        actionId: data.actionId || 'tap',
                        notification: { extra: data.extra || {} }
                    });
                }
            });
        } catch(e) {}
    }

    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            if (typeof window.sincronizarVigilanciaNativaAutoPC === 'function') {
                window.sincronizarVigilanciaNativaAutoPC(true);
            }
        } else {
            procesarAccionesAutoPCNativas();
            if (typeof window.sincronizarVigilanciaNativaAutoPC === 'function') {
                window.sincronizarVigilanciaNativaAutoPC(false);
            }
        }
    });
}

function despacharNotificacionesTelefonoSiNuevas(alertas) {
    try {
        inicializarPuenteNotificacionesTelefono();
        var lista = Array.isArray(alertas) ? alertas : [];
        var reg = _cargarRegistroNotifsTelefono();
        var plugins = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : null;
        var ln = plugins ? plugins.LocalNotifications : null;
        var alarm = plugins ? plugins.MonarcaAlarm : null;

        // 1. Limpiar de la barra del teléfono alertas que ya no están activas (ej. sincronizadas desde otro dispositivo)
        var activasAhoraMap = {};
        lista.forEach(function(a) {
            if (a && a.id) {
                activasAhoraMap[String(a.id)] = obtenerIdNumericoNotifMonarca(a.id);
            }
        });

        var idsParaLimpiar = [];
        Object.keys(reg.activeAlertIds || {}).forEach(function(prevAlertId) {
            if (!activasAhoraMap[prevAlertId]) {
                var prevNumId = Number(reg.activeAlertIds[prevAlertId]) || obtenerIdNumericoNotifMonarca(prevAlertId);
                idsParaLimpiar.push({ id: prevNumId });
                delete reg.activeAlertIds[prevAlertId];
                Object.keys(reg.keys || {}).forEach(function(k) {
                    if (k === prevAlertId || k.indexOf(prevAlertId + '@') === 0) {
                        delete reg.keys[k];
                    }
                });
            }
        });
        if (idsParaLimpiar.length > 0 && ln) {
            try {
                if (typeof ln.cancel === 'function') ln.cancel({ notifications: idsParaLimpiar }).catch(function() {});
                if (typeof ln.removeDeliveredNotifications === 'function') ln.removeDeliveredNotifications({ notifications: idsParaLimpiar }).catch(function() {});
            } catch(e) {}
        }

        // 2. Enviar al teléfono todas las alertas nuevas aún no despachadas
        var ahora = Date.now();
        var loteNativo = [];
        var loteWeb = [];

        lista.forEach(function(a) {
            if (!a || !a.id) return;
            var alertId = String(a.id);
            var idNum = obtenerIdNumericoNotifMonarca(alertId);
            var dKey = String(a._dispatchKey || (alertId + '@' + (a._sortTs || a.titulo || '')));

            reg.activeAlertIds[alertId] = idNum;
            var tipoPhoneA = (a._phoneMeta && a._phoneMeta.monarcaAlertTipo) || a.tipo || 'general';
            if (tipoPhoneA === 'cal-serie' && a._sortTs && (ahora - Number(a._sortTs)) > 150000) {
                return;
            }
            var previa = reg.keys[dKey];
            if (previa) {
                // Si ya se despachó o si Capacitor ya la programó como alarma futura exacta, no duplicar
                if (!previa.futureAt || ln) {
                    return;
                }
            }

            reg.keys[dKey] = { idNum: idNum, ts: ahora };

            var titulo = (a.icono ? (a.icono + ' ') : '🔔 ') + (a.titulo || 'Notificación Monarca');
            var partesCuerpo = [];
            if (a.metaLinea) partesCuerpo.push(a.metaLinea);
            if (a.descripcion && a.descripcion !== a.metaLinea) partesCuerpo.push(a.descripcion);
            var cuerpo = partesCuerpo.join(' · ') || 'Pulsa ✓ Okey para confirmar.';

            var extraMeta = Object.assign({
                monarcaAlertId: alertId,
                monarcaAlertTipo: (a._phoneMeta && a._phoneMeta.monarcaAlertTipo) || a.tipo || 'general',
                autopcNotifId: a.autopcNotifId || null,
                calId: a.calId || null,
                questId: a.questId || null,
                dueMs: a._sortTs || ahora,
                dispatchKey: dKey
            }, a._phoneMeta || {});

            var esPlanAutoPC = a.tipo === 'autopc-plan' || extraMeta.monarcaAlertTipo === 'autopc-plan';
            if (esPlanAutoPC && alarm && typeof alarm.notificarPlanAutoPC === 'function') {
                alarm.notificarPlanAutoPC({
                    planId: String(extraMeta.planId || alertId),
                    requestId: String(extraMeta.requestId || ''),
                    title: titulo,
                    body: cuerpo,
                    requestText: String(a.metaLinea || ''),
                    updatedAt: Number(a._sortTs) || ahora
                }).catch(function() {});
            }

            if (ln && typeof ln.schedule === 'function') {
                loteNativo.push({
                    id: idNum,
                    title: titulo,
                    body: cuerpo,
                    schedule: { at: new Date(ahora + 250), allowWhileIdle: true },
                    channelId: esPlanAutoPC ? 'monarca_autopc_plan_channel_v2' : 'monarca_alerts_channel',
                    actionTypeId: esPlanAutoPC ? 'MONARCA_AUTOPC_PLAN_OPEN' : 'MONARCA_ALERT_OKEY',
                    autoCancel: true,
                    extra: extraMeta
                });
            } else {
                loteWeb.push({ id: alertId, titulo: titulo, cuerpo: cuerpo, extra: extraMeta, esPlan: esPlanAutoPC });
            }
        });

        _guardarRegistroNotifsTelefono(reg);

        if (loteNativo.length > 0 && ln && typeof ln.schedule === 'function') {
            if (_MONARCA_CANAL_LISTO) {
                ln.schedule({ notifications: loteNativo }).catch(function(err) {
                    console.warn('[LocalNotifications Schedule]', err);
                });
            } else {
                asegurarCanalYAccionesNotifMonarca().then(function() {
                    return ln.schedule({ notifications: loteNativo });
                }).catch(function(err) {
                    console.warn('[LocalNotifications Schedule]', err);
                });
            }
        } else if (loteWeb.length > 0 && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            loteWeb.forEach(function(item) {
                try {
                    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
                        navigator.serviceWorker.ready.then(function(swReg) {
                            return swReg.showNotification(item.titulo, {
                                body: item.cuerpo,
                                icon: 'icons/icon-192.png',
                                badge: 'icons/icon-192.png',
                                tag: item.id,
                                renotify: true,
                                requireInteraction: Boolean(item.esPlan),
                                data: item.extra,
                                actions: [
                                    item.esPlan
                                        ? { action: 'abrir_plan', title: '📋 Ver Plan' }
                                        : { action: 'okey', title: '✓ Okey' }
                                ]
                            });
                        }).catch(function() {
                            try {
                                var nFallback = new Notification(item.titulo, {
                                    body: item.cuerpo,
                                    icon: 'icons/icon-192.png',
                                    tag: item.id
                                });
                                nFallback.onclick = function() {
                                    try { window.focus(); } catch(e) {}
                                    manejarAccionNotificacionTelefono({ actionId: 'tap', notification: { extra: item.extra } });
                                };
                            } catch(e2) {}
                        });
                    } else {
                        var nWeb = new Notification(item.titulo, {
                            body: item.cuerpo,
                            icon: 'icons/icon-192.png',
                            tag: item.id
                        });
                        nWeb.onclick = function() {
                            try { window.focus(); } catch(e) {}
                            manejarAccionNotificacionTelefono({ actionId: 'tap', notification: { extra: item.extra } });
                        };
                    }
                } catch(e) {}
            });
        }
    } catch(e) {
        console.warn('[Despacho Teléfono]', e);
    }
}

function abrirCentroNotificaciones() {
    var modal = document.getElementById('modal-centro-notificaciones');
    if (!modal) return;
    modal.style.display = 'flex';
    renderizarCentroNotificaciones();
    actualizarBadgeNotificaciones();
}

function cerrarCentroNotificaciones() {
    var modal = document.getElementById('modal-centro-notificaciones');
    if (modal) modal.style.display = 'none';
}

function monarcaEscHtml(str) {
    if (str === null || typeof str === 'undefined') return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function obtenerAlertasSistemaMonarca() {
    var combinadas = [];
    var fuentes = [
        window.obtenerAlertasAutoPCActivas,
        window.obtenerAlertasSuenoActivas,
        window.obtenerAlertasCalendarioActivas,
        window.obtenerAlertasQuestsActivas,
        window.obtenerAlertasFinanzasRetrasadasActivas,
        window.obtenerAlertasFocoActivas,
        obtenerAlertasGeneralesActivas
    ];
    fuentes.forEach(function(fn) {
        if (typeof fn === 'function') {
            try {
                var res = fn() || [];
                if (Array.isArray(res) && res.length > 0) {
                    combinadas = combinadas.concat(res);
                }
            } catch(e) {
                console.warn('[Alertas Sistema Monarca]', e);
            }
        }
    });

    var vistos = {};
    return combinadas.filter(function(a) {
        if (!a || !a.id) return false;
        var k = String(a.id);
        if (vistos[k]) return false;
        vistos[k] = true;
        return true;
    });
}

var TAB_CENTRO_NOTIFS_ACTIVO = 'bandeja'; // 'bandeja' | 'recordatorios'

function obtenerRecordatoriosPendientesMonarca() {
    var cal = (window.APP_STATE && Array.isArray(APP_STATE.calendario)) ? APP_STATE.calendario : [];
    return cal.filter(function(r) {
        return r && r.tipo === 'recordatorio' && !r.completado;
    }).sort(function(a, b) {
        var fa = String(a.fecha || '9999-99-99') + ' ' + String(a.hora || '23:59');
        var fb = String(b.fecha || '9999-99-99') + ' ' + String(b.hora || '23:59');
        return fa.localeCompare(fb);
    });
}

function cambiarTabCentroNotificaciones(tab) {
    TAB_CENTRO_NOTIFS_ACTIVO = (tab === 'recordatorios') ? 'recordatorios' : 'bandeja';
    renderizarCentroNotificaciones();
}

function completarRecordatorioDesdeCentro(recId) {
    if (!window.APP_STATE || !Array.isArray(APP_STATE.calendario)) return;
    var r = APP_STATE.calendario.find(function(x) { return x && String(x.id) === String(recId); });
    if (!r) return;
    r.completado = true;
    r.fechaCompletada = new Date().toISOString();
    r.fechaActualizacion = Date.now();
    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    if (typeof renderizarCalendario === 'function') renderizarCalendario();
    renderizarCentroNotificaciones();
    actualizarBadgeNotificaciones();
    if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('✅ Recordatorio completado: ' + r.titulo, '✅');
}

function posponerRecordatorioUnaHoraDesdeCentro(recId) {
    if (!window.APP_STATE || !Array.isArray(APP_STATE.calendario)) return;
    var r = APP_STATE.calendario.find(function(x) { return x && String(x.id) === String(recId); });
    if (!r) return;
    r.pospuestoHasta = Date.now() + 3600000;
    r.notificadoEn = Date.now();
    r.fechaActualizacion = Date.now();
    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    renderizarCentroNotificaciones();
    actualizarBadgeNotificaciones();
    if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('⏰ Pospuesto 1 hora: ' + r.titulo, '⏰');
}

function eliminarRecordatorioDesdeCentro(recId) {
    if (!window.APP_STATE || !Array.isArray(APP_STATE.calendario)) return;
    if (!confirm('¿Eliminar este recordatorio permanentemente?')) return;
    if (typeof registrarEliminado === 'function') registrarEliminado('calendario', recId);
    APP_STATE.calendario = APP_STATE.calendario.filter(function(x) { return !(x && String(x.id) === String(recId)); });
    if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
    if (typeof renderizarCalendario === 'function') renderizarCalendario();
    renderizarCentroNotificaciones();
    actualizarBadgeNotificaciones();
}

function limpiarBandejaNotificacionesTotal() {
    try {
        if (typeof descartarTodasNotificacionesAutoPC === 'function') descartarTodasNotificacionesAutoPC();
    } catch (e1) {}
    try {
        if (typeof confirmarTodasAlertasOkeySistema === 'function') confirmarTodasAlertasOkeySistema();
    } catch (e2) {}
    try {
        if (window.APP_STATE && Array.isArray(APP_STATE.alertasGenerales)) {
            APP_STATE.alertasGenerales = [];
            if (typeof MonarcaDB !== 'undefined') MonarcaDB.save(APP_STATE);
        }
    } catch (e3) {}
    renderizarCentroNotificaciones();
    actualizarBadgeNotificaciones();
    if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('🧹 Bandeja de notificaciones limpia', '✨');
}

function abrirNuevoRecordatorioDesdeCentro() {
    cerrarCentroNotificaciones();
    TAB_ASISTENTE_ACTIVO = 'recordatorio';
    if (typeof abrirAsistenteRapido === 'function') abrirAsistenteRapido();
}

window.cambiarTabCentroNotificaciones = cambiarTabCentroNotificaciones;
window.completarRecordatorioDesdeCentro = completarRecordatorioDesdeCentro;
window.posponerRecordatorioUnaHoraDesdeCentro = posponerRecordatorioUnaHoraDesdeCentro;
window.eliminarRecordatorioDesdeCentro = eliminarRecordatorioDesdeCentro;
window.limpiarBandejaNotificacionesTotal = limpiarBandejaNotificacionesTotal;
window.abrirNuevoRecordatorioDesdeCentro = abrirNuevoRecordatorioDesdeCentro;

function _limpiarEmojisNotifOnyx(txt) {
    return String(txt || '')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

function _obtenerIconoOnyxAlerta(a) {
    var id = String((a && a.id) || '').toLowerCase();
    var badge = String((a && a.badge) || '').toLowerCase();
    var titulo = String((a && a.titulo) || '').toLowerCase();
    if (id.indexOf('autopc') !== -1 || badge.indexOf('auto-pc') !== -1) {
        return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>';
    }
    if (id.indexOf('sueno') !== -1 || titulo.indexOf('dormir') !== -1 || titulo.indexOf('sueño') !== -1) {
        return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
    }
    if (id.indexOf('fin') !== -1 || badge.indexOf('pago') !== -1 || badge.indexOf('cobro') !== -1 || badge.indexOf('finanza') !== -1) {
        return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>';
    }
    if (id.indexOf('cal') !== -1 || badge.indexOf('agenda') !== -1 || badge.indexOf('hora') !== -1) {
        return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>';
    }
    return '<svg class="onyx-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>';
}

function renderizarCentroNotificaciones() {
    var cont = document.getElementById('contenedor-alertas-notificaciones');
    var txtResumen = document.getElementById('texto-resumen-alertas');
    var btnLimpiarTotal = document.getElementById('btn-limpiar-bandeja-total');
    var badgeCamp = document.getElementById('badge-notif-campana-rec');
    var btnCamp = document.getElementById('btn-notif-campana-rec');
    var cBan = document.getElementById('count-tab-notif-bandeja');
    var cRec = document.getElementById('count-tab-notif-recordatorios');
    var tBan = document.getElementById('tab-centro-notif-bandeja');
    var tRec = document.getElementById('tab-centro-notif-recordatorios');
    if (!cont) return;

    var icoClock = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 14"></polyline></svg>';
    var icoCheck = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    var icoTrash = '<svg class="onyx-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>';
    var icoPlay = '<svg class="onyx-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
    var icoPause = '<svg class="onyx-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
    var icoMute = '<svg class="onyx-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';
    var icoBellLg = '<svg class="onyx-ico" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>';
    var icoCheckLg = '<svg class="onyx-ico" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="9 12 11 14 15 10"></polyline></svg>';

    var alertas = obtenerAlertasSistemaMonarca();
    var recsPend = obtenerRecordatoriosPendientesMonarca();

    if (badgeCamp) badgeCamp.textContent = String(recsPend.length);
    if (btnCamp) btnCamp.classList.toggle('has-pending', recsPend.length > 0);
    if (cBan) cBan.textContent = String(alertas.length);
    if (cRec) cRec.textContent = String(recsPend.length);

    var esRecTab = TAB_CENTRO_NOTIFS_ACTIVO === 'recordatorios';
    if (tBan) tBan.classList.toggle('is-active', !esRecTab);
    if (tRec) tRec.classList.toggle('is-active', esRecTab);
    if (btnLimpiarTotal) {
        btnLimpiarTotal.style.display = (!esRecTab && alertas.length > 0) ? 'inline-flex' : 'none';
    }

    if (esRecTab) {
        if (txtResumen) {
            txtResumen.textContent = recsPend.length + (recsPend.length === 1 ? ' recordatorio pendiente · aviso c/1h' : ' recordatorios pendientes · aviso c/1h');
        }
        var nowMs = Date.now();
        var recHtml = '<div class="onyx-notif-rec-topbar">' +
            '<span class="onyx-notif-rec-hint">Los recordatorios vencidos te avisan cada <strong>1 hora</strong> hasta completarlos.</span>' +
            '<button type="button" class="onyx-notif-new-btn" onclick="abrirNuevoRecordatorioDesdeCentro()">+ Nuevo</button>' +
        '</div>';

        if (recsPend.length === 0) {
            recHtml += '<div class="onyx-notif-empty">' +
                '<div class="onyx-notif-empty-ico">' + icoBellLg + '</div>' +
                '<div class="onyx-notif-empty-title">Sin recordatorios pendientes</div>' +
                '<div class="onyx-notif-empty-sub">Todo lo que programes con alarma aparecerá aquí.</div>' +
            '</div>';
        } else {
            recsPend.forEach(function(r) {
                var targetMs = (typeof obtenerFechaHoraMs === 'function' && r.fecha && r.hora) ? obtenerFechaHoraMs(r.fecha, r.hora) : NaN;
                var vencido = !isNaN(targetMs) && nowMs >= targetMs;
                var pospuesto = r.pospuestoHasta && r.pospuestoHasta > nowMs;
                var badgeTxt = pospuesto ? 'Pospuesto' : (vencido ? 'EN HORA · c/1h' : 'Programado');
                var estadoCls = vencido ? 'is-overdue' : (pospuesto ? 'is-snoozed' : 'is-scheduled');
                recHtml += '<div class="onyx-notif-card ' + estadoCls + '">' +
                    '<div class="onyx-notif-card-top">' +
                        '<span class="onyx-notif-card-time">' + icoClock + '<span>' + monarcaEscHtml(r.hora || '--:--') + ' · ' + monarcaEscHtml(r.fecha || '') + '</span></span>' +
                        '<span class="onyx-notif-status-pill ' + estadoCls + '">' + (vencido ? '<span class="onyx-notif-dot"></span>' : '') + badgeTxt + '</span>' +
                    '</div>' +
                    '<div class="onyx-notif-card-title">' + monarcaEscHtml(_limpiarEmojisNotifOnyx(r.titulo || 'Recordatorio')) + '</div>' +
                    (r.descripcion ? '<div class="onyx-notif-card-desc">' + monarcaEscHtml(_limpiarEmojisNotifOnyx(r.descripcion)) + '</div>' : '') +
                    '<div class="onyx-notif-card-actions">' +
                        '<button type="button" class="onyx-notif-act-btn is-primary" onclick="completarRecordatorioDesdeCentro(\'' + monarcaEscHtml(r.id) + '\')">' + icoCheck + '<span>Completar</span></button>' +
                        '<button type="button" class="onyx-notif-act-btn" onclick="posponerRecordatorioUnaHoraDesdeCentro(\'' + monarcaEscHtml(r.id) + '\')">' + icoClock + '<span>+1h</span></button>' +
                        '<button type="button" class="onyx-notif-act-btn is-danger" onclick="eliminarRecordatorioDesdeCentro(\'' + monarcaEscHtml(r.id) + '\')" title="Eliminar" aria-label="Eliminar recordatorio">' + icoTrash + '</button>' +
                    '</div>' +
                '</div>';
            });
        }
        cont.innerHTML = recHtml;
        return;
    }

    if (txtResumen) {
        txtResumen.textContent = alertas.length + (alertas.length === 1 ? ' notificación en bandeja' : ' notificaciones en bandeja');
    }

    var hoyClaveNotif = (typeof obtenerClaveFechaLocal === 'function') ? obtenerClaveFechaLocal() : new Date().toISOString().slice(0, 10);
    var boomVacActivaNotif = (typeof window._esFechaEnVacacionesBoomCal === 'function')
        ? window._esFechaEnVacacionesBoomCal(hoyClaveNotif)
        : Boolean(window.APP_STATE && APP_STATE.subappBoom && APP_STATE.subappBoom.config && APP_STATE.subappBoom.config.vacacionesActivas);
    var tieneCalNotifs = alertas.some(function(a) { return a && a.id && String(a.id).indexOf('alerta-cal-') === 0; });

    var html = '';
    if (boomVacActivaNotif || tieneCalNotifs || (window.APP_STATE && APP_STATE.subappBoom)) {
        html += '<div class="onyx-notif-boom-bar' + (boomVacActivaNotif ? ' is-paused' : '') + '">' +
            '<div class="onyx-notif-boom-txt">' +
                (boomVacActivaNotif ? '<span class="onyx-notif-dot is-amber"></span><span>Vacaciones Boom activas · Avisos y turnos pausados</span>' : '<span>Control rápido de avisos y voz Boom</span>') +
            '</div>' +
            '<div class="onyx-notif-boom-btns">' +
                '<button type="button" class="onyx-notif-act-btn' + (boomVacActivaNotif ? ' is-emerald' : '') + '" onclick="if(typeof toggleVacacionesBoomCalendario===\'function\') toggleVacacionesBoomCalendario()">' + (boomVacActivaNotif ? (icoPlay + '<span>Reanudar Boom</span>') : (icoPause + '<span>Vacaciones</span>')) + '</button>' +
                '<button type="button" class="onyx-notif-act-btn is-danger" onclick="if(typeof detenerVozYAlertasCalendario===\'function\') detenerVozYAlertasCalendario(true)">' + icoMute + '<span>Silenciar voz</span></button>' +
            '</div>' +
        '</div>';
    }

    if (alertas.length === 0) {
        html += '<div class="onyx-notif-empty">' +
            '<div class="onyx-notif-empty-ico">' + icoCheckLg + '</div>' +
            '<div class="onyx-notif-empty-title">Todo al día</div>' +
            '<div class="onyx-notif-empty-sub">No tienes recordatorios pendientes ni avisos activos.</div>' +
        '</div>';
    } else {
        alertas.forEach(function(a) {
            var accionesHtml = '';
            if (Array.isArray(a.acciones) && a.acciones.length > 0) {
                a.acciones.forEach(function(ac) {
                    var esPrimaria = ac.tipo === 'primary';
                    var txtLimpio = _limpiarEmojisNotifOnyx(ac.texto);
                    accionesHtml += '<button type="button" class="onyx-notif-act-btn' + (esPrimaria ? ' is-primary' : '') + '" onclick="' + ac.fn + '">' +
                        (esPrimaria ? icoCheck : '') + '<span>' + monarcaEscHtml(txtLimpio || ac.texto) + '</span>' +
                    '</button>';
                });
            } else if (a.accionTexto && a.accionFn) {
                accionesHtml = '<button type="button" class="onyx-notif-act-btn" onclick="' + a.accionFn + '">' +
                    '<span>' + monarcaEscHtml(_limpiarEmojisNotifOnyx(a.accionTexto)) + ' →</span>' +
                '</button>';
            }

            var accentColor = a.color || '#a1a1aa';
            var metaLimpia = a.metaLinea ? _limpiarEmojisNotifOnyx(a.metaLinea) : '';
            var descLimpia = a.descripcion ? _limpiarEmojisNotifOnyx(a.descripcion) : '';
            var titLimpio = _limpiarEmojisNotifOnyx(a.titulo);
            var badgeLimpio = _limpiarEmojisNotifOnyx(a.badge || 'Aviso');

            html += '<div class="onyx-notif-card" data-alerta-id="' + monarcaEscHtml(a.id) + '" style="--notif-accent:' + monarcaEscHtml(accentColor) + ';">' +
                '<div class="onyx-notif-card-head">' +
                    '<div class="onyx-notif-card-head-left">' +
                        '<span class="onyx-notif-card-ico">' + _obtenerIconoOnyxAlerta(a) + '</span>' +
                        '<span class="onyx-notif-card-title">' + monarcaEscHtml(titLimpio || a.titulo) + '</span>' +
                    '</div>' +
                    '<span class="onyx-notif-badge">' + monarcaEscHtml(badgeLimpio || 'Aviso') + '</span>' +
                '</div>' +
                (metaLimpia ? '<div class="onyx-notif-card-meta">' + icoClock + '<span>' + monarcaEscHtml(metaLimpia) + '</span></div>' : '') +
                (descLimpia ? '<p class="onyx-notif-card-desc">' + monarcaEscHtml(descLimpia) + '</p>' : '') +
                (accionesHtml ? '<div class="onyx-notif-card-actions">' + accionesHtml + '</div>' : '') +
            '</div>';
        });
    }

    // Mostrar próximos eventos, bloques de horario y recordatorios programados hoy sin inflar la campana
    if (typeof window.obtenerProximosRecordatoriosHoy === 'function') {
        try {
            var proximos = window.obtenerProximosRecordatoriosHoy() || [];
            if (proximos.length > 0) {
                html += '<div class="onyx-notif-upcoming">' +
                    '<div class="onyx-notif-upcoming-lbl">Próximos hoy · Horario y Eventos (aviso 30 min antes)</div>';
                proximos.forEach(function(p) {
                    var badgeAviso = p.etiquetaAviso || 'Pendiente';
                    var esAvisoPrevio = badgeAviso.indexOf('Aviso') !== -1;
                    html += '<div class="onyx-notif-upcoming-row">' +
                        '<div class="onyx-notif-upcoming-copy">' +
                            '<div class="onyx-notif-upcoming-title">' + icoClock + '<span>' + monarcaEscHtml(p.hora || '--:--') + ' · ' + monarcaEscHtml(_limpiarEmojisNotifOnyx(p.titulo)) + '</span></div>' +
                            (p.personaNombre ? '<div class="onyx-notif-upcoming-sub">' + monarcaEscHtml(p.personaNombre) + '</div>' : '') +
                        '</div>' +
                        '<span class="onyx-notif-upcoming-pill' + (esAvisoPrevio ? ' is-soon' : '') + '">' + monarcaEscHtml(_limpiarEmojisNotifOnyx(badgeAviso)) + '</span>' +
                    '</div>';
                });
                html += '</div>';
            }
        } catch(e) {}
    }

    cont.innerHTML = html;
}

function actualizarBadgeNotificaciones() {
    try {
        var alertas = obtenerAlertasSistemaMonarca();
        despacharNotificacionesTelefonoSiNuevas(alertas);

        var badge = document.getElementById('hud-badge-notificaciones');
        if (!badge) return;
        if (alertas.length > 0) {
            badge.textContent = alertas.length;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    } catch(e) {}
}

if (typeof window !== 'undefined') {
    window.obtenerIdNumericoNotifMonarca = obtenerIdNumericoNotifMonarca;
    window.asegurarCanalYAccionesNotifMonarca = asegurarCanalYAccionesNotifMonarca;
    window.registrarNotifProgramadaTelefono = registrarNotifProgramadaTelefono;
    window.cancelarNotificacionTelefonoPorAlerta = cancelarNotificacionTelefonoPorAlerta;
    window.limpiarNotificacionesTelefonoPorFiltro = limpiarNotificacionesTelefonoPorFiltro;
    window.registrarAlertaGeneralMonarca = registrarAlertaGeneralMonarca;
    window.descartarAlertaGeneralMonarca = descartarAlertaGeneralMonarca;
    window.confirmarAlertaOkeySistema = confirmarAlertaOkeySistema;
    window.confirmarTodasAlertasOkeySistema = confirmarTodasAlertasOkeySistema;
    window.manejarAccionNotificacionTelefono = manejarAccionNotificacionTelefono;
    window.procesarAccionesAutoPCNativas = procesarAccionesAutoPCNativas;
    window.notificarInmediatoPlanAutoPCTelefono = notificarInmediatoPlanAutoPCTelefono;

    window.addEventListener('DOMContentLoaded', function() {
        inicializarPuenteNotificacionesTelefono();
    });
    window.addEventListener('load', function() {
        inicializarPuenteNotificacionesTelefono();
        setTimeout(function() {
            actualizarBadgeNotificaciones();
            if (typeof window.sincronizarVigilanciaNativaAutoPC === 'function') {
                window.sincronizarVigilanciaNativaAutoPC(false);
            }
        }, 1200);
    });
}






// ==========================================================================
// BOTÓN FLOTANTE DISCRETO "↑ SUBIR" EN SCROLL LARGO (v12.49)
// ==========================================================================
(function() {
    if (typeof document === 'undefined') return;
    function initScrollTopMonarca() {
        if (document.getElementById('btn-monarca-scroll-top')) return;
        var btn = document.createElement('button');
        btn.id = 'btn-monarca-scroll-top';
        btn.type = 'button';
        btn.className = 'monarca-scroll-top-btn';
        btn.title = 'Volver arriba';
        btn.setAttribute('aria-label', 'Volver arriba');
        btn.textContent = '↑';
        btn.onclick = function() {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        document.body.appendChild(btn);

        var ticking = false;
        window.addEventListener('scroll', function() {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(function() {
                ticking = false;
                var y = window.scrollY || document.documentElement.scrollTop || 0;
                btn.classList.toggle('is-visible', y > 420);
            });
        }, { passive: true });
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initScrollTopMonarca);
    } else {
        initScrollTopMonarca();
    }
})();
