// ==========================================================================
// RED UNIFICADA DE ASISTENTES IA ESPECIALIZADOS + GEMINI CENTRAL (v12.28)
// ==========================================================================
// - 1 Asistente IA especializado por cada app de Sistema Monarca, con su
//   propio color, icono, personalidad y conexión en vivo a APP_STATE.
// - Inyección automática en la esquina SUPERIOR DERECHA de cada apartado.
// - Todos los Asistentes se concentran y reportan a la app central de Gemini
//   (#vista-ia), que cuenta con la información general 360° de todo el sistema.

(function() {
    'use strict';

    var ASISTENTES_CATALOGO = [
        {
            id: 'planes',
            nombre: 'Asistente de Foco',
            app: 'Foco',
            etiqueta: 'Foco',
            icono: '🎯',
            color: '#38bdf8',
            vista: 'vista-planes',
            rol: 'Especialista en metas, fases, borradores y ejecución diaria.',
            prompts: [
                '¿Qué es lo más importante que debo ejecutar hoy en mis planes?',
                'Revisa si tengo tareas atrasadas en mis planes y cómo ponerme al día.',
                '¿Cómo coordino mis planes activos sin sobrecargarme?'
            ]
        },
        {
            id: 'finanzas',
            nombre: 'Asistente Financiero',
            app: 'Finanzas',
            etiqueta: 'Capital',
            icono: '💰',
            color: '#10b981',
            vista: 'vista-finanzas',
            rol: 'Especialista en flujo de caja, tasa BCV, Binance USDT, Krece y deudas.',
            prompts: [
                '¿Cómo debo mover y proteger mi dinero hoy entre Bs. y USDT?',
                '¿Qué deudas o pagos programados debo priorizar esta quincena?',
                'Evalúa mi balance actual y dime cuánto puedo invertir o ahorrar.'
            ]
        },
        {
            id: 'labores',
            nombre: 'Asistente de Labores',
            app: 'Labores',
            etiqueta: 'Ingresos',
            icono: '💼',
            color: '#6366f1',
            vista: 'vista-labores',
            rol: 'Especialista en trabajos, horarios, ingresos por hora y negocios (Boom, Barbería, Trainer, Helados, Trading).',
            prompts: [
                '¿En qué labor estoy generando mejor retorno por hora y cómo escalarla?',
                'Ayúdame a organizar mis trabajos aleatorios y horarios sin quemarme.',
                'Dame 3 ideas concretas para aumentar mis ingresos esta semana con mis labores actuales.'
            ]
        },
        {
            id: 'ejercicios',
            nombre: 'Asistente de Entrenamiento',
            app: 'Entrenamiento',
            etiqueta: 'Físico',
            icono: '🏋️',
            color: '#f59e0b',
            vista: 'vista-ejercicios',
            rol: 'Especialista en hipertrofia, sobrecarga progresiva, cargas y recuperación muscular.',
            prompts: [
                'Según mis rutinas y fatiga actual, ¿qué me conviene entrenar hoy?',
                '¿Cómo aplico sobrecarga progresiva en mi próxima sesión sin lesionarme?',
                'Optimiza el orden y descanso de mi rutina actual.'
            ]
        },
        {
            id: 'progresion',
            nombre: 'Asistente de Hábitos & Skills',
            app: 'Acciones y Desarrollo',
            etiqueta: 'Disciplina',
            icono: '⚔️',
            color: '#a855f7',
            vista: 'vista-acciones-progresion',
            rol: 'Especialista en disciplina, hábitos diarios, checklists y evolución de habilidades.',
            prompts: [
                '¿Qué hábitos o penitencias debo atacar primero hoy para no perder racha?',
                '¿Cómo distribuir mi tiempo esta semana para subir de rango mis Skills?',
                'Ayúdame a simplificar mis rutinas para cumplir el 100% todos los días.'
            ]
        },
        {
            id: 'conocimiento',
            nombre: 'Asistente de Estudio',
            app: 'Conocimiento & Estudio',
            etiqueta: 'Estudio',
            icono: '📚',
            color: '#06b6d4',
            vista: 'vista-conocimiento',
            rol: 'Especialista académico, técnicas de retención activa, Pomodoro, preguntas pendientes y libros.',
            prompts: [
                'Ayúdame a responder mis preguntas pendientes de estudio con claridad.',
                'Diseña un bloque Pomodoro óptimo para estudiar mis temas actuales.',
                '¿Qué conocimientos debería repasar hoy para fijarlos a largo plazo?'
            ]
        },
        {
            id: 'inventario',
            nombre: 'Asistente de Almacén & Ventas',
            app: 'Almacén & Ventas',
            etiqueta: 'Stock',
            icono: '📦',
            color: '#ec4899',
            vista: 'vista-inventario',
            rol: 'Especialista en stock, cobranza de créditos vencidos y reinversión de ventas.',
            prompts: [
                '¿Qué cobros a crédito tengo pendientes o vencidos y cómo cobrarlos hoy?',
                '¿Cómo reinvierto lo recaudado para rotar más rápido mi inventario?',
                'Analiza el estado actual de mi almacén y ventas.'
            ]
        },
        {
            id: 'estado',
            nombre: 'Asistente de Energía & Salud',
            app: 'Estado Personal',
            etiqueta: 'Vitalidad',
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
            nombre: 'Asistente de Ideas & Proyectos',
            app: 'Banco de Ideas',
            etiqueta: 'Creativo',
            icono: '💡',
            color: '#eab308',
            vista: 'vista-ideas',
            rol: 'Especialista en curaduría de ideas, priorización de proyectos y cola de desarrollo.',
            prompts: [
                '¿Cuáles de mis ideas pendientes tienen mayor impacto y debería priorizar?',
                'Ayúdame a convertir mi mejor idea en un plan ejecutable.',
                'Limpia y organiza mis prioridades entre ideas y desarrollo.'
            ]
        },
        {
            id: 'calendario',
            nombre: 'Asistente de Agenda',
            app: 'Calendario',
            etiqueta: 'Agenda',
            icono: '📅',
            color: '#14b8a6',
            vista: 'vista-calendario',
            rol: 'Especialista en agenda, recordatorios, horarios y gestión del tiempo.',
            prompts: [
                'Resume mis recordatorios y compromisos próximos en orden de urgencia.',
                '¿Cómo organizo mi bloque de hoy para cumplir todo sin retrasos?',
                'Detecta si tengo pendientes vencidos que deba reprogramar.'
            ]
        },
        {
            id: 'perfil',
            nombre: 'Asistente de Perfil & Sistema',
            app: 'Perfil & Auto-PC',
            etiqueta: 'Sistema',
            icono: '👤',
            color: '#3b82f6',
            vista: 'vista-perfil',
            rol: 'Especialista en progreso del perfil, documentos por vencer (Papeles), sincronización y Auto-PC.',
            prompts: [
                '¿Tengo documentos o papeles próximos a vencer que deba renovar?',
                'Evalúa mis atributos actuales (STR, INT, VIT, MP) y qué área debo subir.',
                'Resume el estado actual de mi sistema y sincronización.'
            ]
        },
        {
            id: 'personas',
            nombre: 'Asistente de Personas',
            app: 'Personas',
            etiqueta: 'Contactos',
            icono: '👥',
            color: '#8b5cf6',
            vista: 'vista-personas',
            rol: 'Especialista en seguimiento de contactos, conversaciones pendientes y relaciones clave.',
            prompts: [
                '¿Con qué personas tengo temas pendientes por conversar pronto?',
                'Ayúdame a redactar un mensaje claro para retomar un tema pendiente.',
                'Organiza mis conversaciones pendientes por prioridad.'
            ]
        },
        {
            id: 'reproductor',
            nombre: 'Asistente de Música & Enfoque',
            app: 'Reproductor',
            etiqueta: 'Audio',
            icono: '🎵',
            color: '#84cc16',
            vista: 'vista-reproductor',
            rol: 'Especialista en playlists de entrenamiento, concentración y gestión de tu biblioteca offline.',
            prompts: [
                'Sugiéreme cómo organizar mis listas para entrenar vs. estudiar.',
                '¿Qué tipo de ritmo me ayuda a mantener enfoque profundo en Pomodoro?',
                'Ideas para estructurar mis playlists offline.'
            ]
        },
        {
            id: 'curriculum',
            nombre: 'Asistente de Currículum',
            app: 'Currículum',
            etiqueta: 'Carrera',
            icono: '📄',
            color: '#f97316',
            vista: 'vista-curriculum',
            rol: 'Especialista en marca profesional, redacción de logros, CV de alto impacto y entrevistas.',
            prompts: [
                'Ayúdame a redactar un resumen profesional potente basado en mis habilidades.',
                '¿Cómo destaco mis proyectos y experiencia técnica en mi currículum?',
                'Dame una estructura moderna para mi CV enfocada en resultados.'
            ]
        }
    ];

    var CONS_UI = {
        activeId: null,
        loading: false,
        iaSubTab: 'chat', // 'chat' | 'asistentes'
        modalTab: 'chat', // 'chat' | 'acciones'
        recognition: null
    };

    function escC(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Genera el personaje burbuja holográfica luminosa estilo orbe con ojos verticales
    // y un rasgo único que diferencia a cada apartado (v12.32)
    function crearSvgBurbujaAsistente(def, size) {
        var sz = size || 30;
        var c1 = (def && def.color) || '#818cf8';
        var id = (def && def.id) || 'general';
        var uid = 'orb_' + id + '_' + sz + '_' + Math.floor(Math.random() * 99999);
        var trait = '';

        if (id === 'finanzas') {
            // Corona dorada minimalista arriba de la burbuja
            trait = '<path d="M24 15 L27 9 L32 13 L37 9 L40 15 Z" fill="#fbbf24" stroke="#fef08a" stroke-width="1"/>';
        } else if (id === 'planes') {
            // Órbita planetaria luminosa alrededor
            trait = '<ellipse cx="32" cy="34" rx="26" ry="9" fill="none" stroke="' + c1 + '" stroke-width="1.8" stroke-opacity="0.85" transform="rotate(-18 32 34)"/>';
        } else if (id === 'labores') {
            // Corbatín/acento ejecutivo abajo
            trait = '<path d="M27 51 L32 54 L37 51 L32 48 Z" fill="' + c1 + '" stroke="#e0e7ff" stroke-width="0.9"/>';
        } else if (id === 'ejercicios') {
            // Rayo energético en la esquina superior
            trait = '<path d="M44 10 L39 18 L43 18 L40 25 L48 16 L43.5 16 Z" fill="#fbbf24"/>';
        } else if (id === 'progresion') {
            // Dos cuernitos/crestas de disciplina
            trait = '<path d="M21 17 L18 9 L26 14 Z M43 17 L46 9 L38 14 Z" fill="' + c1 + '" stroke="#f3e8ff" stroke-width="0.9"/>';
        } else if (id === 'conocimiento') {
            // Halo de sabiduría flotante arriba
            trait = '<ellipse cx="32" cy="11" rx="11" ry="3.2" fill="none" stroke="#67e8f9" stroke-width="2"/>';
        } else if (id === 'inventario') {
            // Diamante/gema brillante arriba
            trait = '<polygon points="32,7 37,13 32,18 27,13" fill="#f472b6" stroke="#fbcfe8" stroke-width="1"/>';
        } else if (id === 'estado') {
            // Corazón luminoso pequeño en la esquina superior derecha
            trait = '<path d="M45 14 c-1.5-2.5-5-1.2-5 1.4 0 2.4 5 5.2 5 5.2 s5-2.8 5-5.2 c0-2.6-3.5-3.9-5-1.4z" fill="#fb7185"/>';
        } else if (id === 'ideas') {
            // Destellos de chispa creativa arriba
            trait = '<path d="M32 6 V11 M23 9 L26 13 M41 9 L38 13" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>';
        } else if (id === 'calendario') {
            // Mini anillo reloj superior
            trait = '<circle cx="46" cy="16" r="5" fill="#0f172a" stroke="#2dd4bf" stroke-width="1.6"/><path d="M46 13.5 V16 L48 17" stroke="#99f6e4" stroke-width="1.4" stroke-linecap="round" fill="none"/>';
        } else if (id === 'perfil') {
            // Estrella polar arriba
            trait = '<path d="M32 6 L33.8 11 L39 12.5 L33.8 14 L32 19 L30.2 14 L25 12.5 L30.2 11 Z" fill="#93c5fd"/>';
        } else if (id === 'personas') {
            // Mini burbuja compañera al lado
            trait = '<circle cx="51" cy="21" r="6" fill="rgba(139,92,246,0.35)" stroke="#c4b5fd" stroke-width="1.5"/><rect x="49" y="19" width="1.6" height="3.6" rx="0.8" fill="#fff"/><rect x="51.6" y="19" width="1.6" height="3.6" rx="0.8" fill="#fff"/>';
        } else if (id === 'reproductor') {
            // Audífonos sobre la burbuja
            trait = '<path d="M13 33 A19 19 0 0 1 51 33" fill="none" stroke="#a3e635" stroke-width="2.6" stroke-linecap="round"/><rect x="10" y="29" width="5" height="10" rx="2.5" fill="#a3e635"/><rect x="49" y="29" width="5" height="10" rx="2.5" fill="#a3e635"/>';
        } else if (id === 'curriculum') {
            // Medalla estrella en esquina
            trait = '<circle cx="46" cy="16" r="5.5" fill="#f97316" stroke="#ffedd5" stroke-width="1.2"/><circle cx="46" cy="16" r="2" fill="#fff"/>';
        }

        return '<svg class="asist-orb-svg" width="' + sz + '" height="' + sz + '" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
            '<defs>' +
                '<radialGradient id="' + uid + '_g" cx="35%" cy="30%" r="72%">' +
                    '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.34"/>' +
                    '<stop offset="38%" stop-color="' + c1 + '" stop-opacity="0.35"/>' +
                    '<stop offset="78%" stop-color="#1e1b4b" stop-opacity="0.86"/>' +
                    '<stop offset="100%" stop-color="' + c1 + '" stop-opacity="0.72"/>' +
                '</radialGradient>' +
                '<linearGradient id="' + uid + '_rim" x1="0%" y1="0%" x2="100%" y2="100%">' +
                    '<stop offset="0%" stop-color="#e0e7ff" stop-opacity="0.95"/>' +
                    '<stop offset="55%" stop-color="' + c1 + '" stop-opacity="0.9"/>' +
                    '<stop offset="100%" stop-color="#38bdf8" stop-opacity="0.9"/>' +
                '</linearGradient>' +
            '</defs>' +
            // Halo exterior difuso
            '<circle cx="32" cy="34" r="22" fill="' + c1 + '" fill-opacity="0.22"/>' +
            // Burbuja translúcida principal
            '<circle cx="32" cy="34" r="19" fill="url(#' + uid + '_g)" stroke="url(#' + uid + '_rim)" stroke-width="2.4"/>' +
            // Brillo especular de cristal
            '<path d="M20 26 A14 14 0 0 1 31 19" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>' +
            // Dos ojos verticales estilo burbuja (referencia exacta)
            '<rect x="21.5" y="26.5" width="4.4" height="11.5" rx="2.2" fill="#e2e8f0"/>' +
            '<rect x="29.5" y="26.5" width="4.4" height="11.5" rx="2.2" fill="#e2e8f0"/>' +
            // Destellos/estrellas flotantes alrededor
            '<circle cx="10" cy="44" r="1.4" fill="#93c5fd"/>' +
            '<circle cx="53" cy="14" r="1.6" fill="' + c1 + '"/>' +
            '<circle cx="49" cy="54" r="1.5" fill="#93c5fd"/>' +
            trait +
        '</svg>';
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
        if (id === 'perfil') {
            var lvl = (APP_STATE.jugador && APP_STATE.jugador.nivel) || 1;
            var nPap = Array.isArray(APP_STATE.papeles) ? APP_STATE.papeles.length : 0;
            return 'Nivel ' + lvl + ' · ' + nPap + ' documentos';
        }
        if (id === 'personas') {
            var nPer = Array.isArray(APP_STATE.personas) ? APP_STATE.personas.length : 0;
            return nPer + (nPer === 1 ? ' contacto' : ' contactos');
        }
        if (id === 'reproductor') {
            var nLis = (APP_STATE.reproductor && Array.isArray(APP_STATE.reproductor.playlists)) ? APP_STATE.reproductor.playlists.length : 0;
            return nLis > 0 ? (nLis + ' listas') : 'Audio offline';
        }
        if (id === 'curriculum') {
            return 'Perfil profesional';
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
        } else if (id === 'perfil') {
            var jug = APP_STATE.jugador || {};
            var stats = jug.stats || {};
            var paps = Array.isArray(APP_STATE.papeles) ? APP_STATE.papeles : [];
            s += 'PERFIL: Nivel ' + (jug.nivel || 1) + ' | STR:' + (stats.STR || 0) + ' INT:' + (stats.INT || 0) + ' VIT:' + (stats.VIT || 0) + ' MP:' + (stats.MP || 0) + '\n';
            s += 'DOCUMENTOS / PAPELES:\n' + (paps.length ? paps.slice(0, 10).map(function(d) { return '- ' + (d.nombre || 'Doc') + ' (vence: ' + (d.fechaVencimiento || 'sin fecha') + ')'; }).join('\n') : '- Ninguno registrado') + '\n';
        } else if (id === 'personas') {
            var pers = Array.isArray(APP_STATE.personas) ? APP_STATE.personas : [];
            s += 'PERSONAS Y TEMAS PENDIENTES:\n';
            if (pers.length) {
                pers.slice(0, 12).forEach(function(p) {
                    if (!p) return;
                    var temas = Array.isArray(p.temas) ? p.temas.filter(function(t) { return t && !t.hecho; }).map(function(t) { return t.texto || t; }).slice(0, 3) : [];
                    s += '- ' + (p.nombre || 'Contacto') + (temas.length ? (' | Temas: ' + temas.join('; ')) : '') + '\n';
                });
            } else {
                s += '- Ninguno registrado\n';
            }
        } else if (id === 'reproductor') {
            s += 'MÓDULO: Reproductor MP3 offline de Sistema Monarca.\n';
        } else if (id === 'curriculum') {
            var skillsTxt = (APP_STATE.skills || []).map(function(sk) { return sk.nombre + ' (' + (Number(sk.horas) || 0).toFixed(1) + 'h)'; }).join(', ');
            s += 'SKILLS REGISTRADAS: ' + (skillsTxt || 'ninguna') + '\n';
            s += 'LABORES ACTUALES: Boom Solutions, Barbería, Personal Trainer, Helados, Trading.\n';
        }

        return s;
    }

    // ==========================================================================
    // 1B. PUENTE 360° HACIA GEMINI CENTRAL (#vista-ia)
    // ==========================================================================

    function obtenerResumenRedAsistentesParaGemini() {
        if (typeof APP_STATE === 'undefined' || !APP_STATE) return '';
        asegurarEstadoConsejeros();
        var lineas = ['=== RED DE ASISTENTES ESPECIALIZADOS POR APP (CONECTADOS A GEMINI) ==='];
        ASISTENTES_CATALOGO.forEach(function(a) {
            var resumen = obtenerResumenCortoApp(a.id);
            var hist = Array.isArray(APP_STATE.consejerosHistorial[a.id]) ? APP_STATE.consejerosHistorial[a.id] : [];
            var ultUser = null;
            var ultAi = null;
            for (var i = hist.length - 1; i >= 0; i--) {
                if (!ultAi && hist[i] && hist[i].role === 'assistant') ultAi = hist[i].text;
                if (!ultUser && hist[i] && hist[i].role === 'user') ultUser = hist[i].text;
                if (ultUser && ultAi) break;
            }
            var nota = '';
            if (ultUser) {
                nota = ' | Última consulta: "' + String(ultUser).replace(/\s+/g, ' ').slice(0, 70) + '"';
            }
            lineas.push('- ' + a.icono + ' ' + a.nombre + ' (' + a.app + '): ' + resumen + nota);
        });
        return lineas.join('\n');
    }

    // ==========================================================================
    // 2. HUB DE ASISTENTES DENTRO DE #vista-ia (GEMINI CENTRAL)
    // ==========================================================================

    function cambiarSubTabVistaIA(tab) {
        var esAsist = (tab === 'asistentes' || tab === 'consejeros');
        CONS_UI.iaSubTab = esAsist ? 'asistentes' : 'chat';
        var feed = document.getElementById('ia-messages-feed');
        var comp = document.querySelector('#vista-ia .ia-composer-wrap');
        var hub = document.getElementById('ia-consejeros-hub-panel');
        var bChat = document.getElementById('ia-subtab-btn-chat');
        var bCons = document.getElementById('ia-subtab-btn-consejeros');

        if (bChat) bChat.classList.toggle('is-active', CONS_UI.iaSubTab === 'chat');
        if (bCons) bCons.classList.toggle('is-active', CONS_UI.iaSubTab === 'asistentes');

        if (CONS_UI.iaSubTab === 'asistentes') {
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
                <h2>Red de Asistentes IA · Gemini</h2>
                <p>Cada apartado tiene su propio Asistente especializado en la esquina superior derecha. Todos se concentran aquí en Gemini con visión general 360° de todo tu sistema.</p>
                <button type="button" class="asist-gemini-master-btn" onclick="cambiarSubTabVistaIA('chat')">
                    <span>✦</span> Abrir Chat General Gemini (Todo el Sistema)
                </button>
            </div>

            <div class="cons-hub-grid">
                ${ASISTENTES_CATALOGO.map(function(c) {
                    var hist = APP_STATE.consejerosHistorial[c.id] || [];
                    var ultCount = hist.filter(function(m) { return m.role === 'user'; }).length;
                    var resumenApp = obtenerResumenCortoApp(c.id);
                    return `
                        <article class="cons-hub-card" style="--cons-accent: ${c.color};" onclick="abrirConsejeroAppIA('${c.id}')">
                            <div class="cons-hub-card-top">
                                <span class="cons-hub-ico">${crearSvgBurbujaAsistente(c, 36)}</span>
                                <span class="cons-hub-pill" style="border-color: ${c.color}55; color: ${c.color};">${ultCount > 0 ? ('💬 ' + ultCount) : escC(c.etiqueta)}</span>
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

    function lanzarConsejeroDesdeSheetIA(asistenteId) {
        toggleSheetMasIA(false);
        abrirConsejeroAppIA(asistenteId);
    }

    // ==========================================================================
    // 3. PANTALLA COMPLETA DE ASISTENTE ESPECIALIZADO ESTILO GEMINI NEON (v12.30)
    // ==========================================================================

    function cambiarTabAsistenteModal(tab) {
        CONS_UI.modalTab = (tab === 'acciones') ? 'acciones' : 'chat';
        var bChat = document.getElementById('asist-gem-tab-chat');
        var bAcc = document.getElementById('asist-gem-tab-acciones');
        if (bChat) bChat.classList.toggle('is-active', CONS_UI.modalTab === 'chat');
        if (bAcc) bAcc.classList.toggle('is-active', CONS_UI.modalTab === 'acciones');
        renderizarChatConsejeroUniversal();
    }

    function autoAjustarInputAsistente(el) {
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = Math.min(110, el.scrollHeight) + 'px';
    }

    function toggleSheetPlusAsistente(forzar) {
        var sheet = document.getElementById('asist-gem-sheet');
        var back = document.getElementById('asist-gem-sheet-backdrop');
        if (!sheet || !back) return;
        var abrir = (typeof forzar === 'boolean') ? forzar : (sheet.style.display !== 'block');
        sheet.style.display = abrir ? 'block' : 'none';
        back.style.display = abrir ? 'block' : 'none';
    }

    function toggleDrawerSwitchAsistente(forzar) {
        var drawer = document.getElementById('asist-gem-drawer');
        var back = document.getElementById('asist-gem-drawer-backdrop');
        if (!drawer || !back) return;
        var abrir = (typeof forzar === 'boolean') ? forzar : (drawer.style.display !== 'flex');
        if (abrir) {
            var list = document.getElementById('asist-gem-drawer-list');
            if (list) {
                list.innerHTML = ASISTENTES_CATALOGO.map(function(c) {
                    var active = c.id === CONS_UI.activeId;
                    return '<button type="button" class="asist-gem-drawer-item' + (active ? ' is-current' : '') + '" style="--item-accent:' + c.color + ';" onclick="toggleDrawerSwitchAsistente(false); abrirConsejeroAppIA(\'' + c.id + '\')">' +
                        '<span class="asist-gem-drawer-dot"></span>' +
                        crearSvgBurbujaAsistente(c, 24) +
                        '<span style="flex:1; min-width:0; font-size:13px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + escC(c.nombre) + '</span>' +
                        '</button>';
                }).join('');
            }
        }
        drawer.style.display = abrir ? 'flex' : 'none';
        back.style.display = abrir ? 'block' : 'none';
    }

    function irAGeminiGeneralDesdeAsistente() {
        cerrarConsejeroUniversalIA();
        if (typeof cambiarVista === 'function') {
            cambiarVista('vista-ia');
        }
        cambiarSubTabVistaIA('chat');
        setTimeout(function() {
            var inp = document.getElementById('ia-composer-input');
            if (inp) inp.focus();
        }, 120);
    }

    function abrirGemini360Rapido() {
        irAGeminiGeneralDesdeAsistente();
    }

    function enviarResumenEnVivoAsistente() {
        var def = ASISTENTES_CATALOGO.find(function(c) { return c.id === CONS_UI.activeId; }) || ASISTENTES_CATALOGO[0];
        enviarConsultaRapidaConsejeroUniversal('Haz un diagnóstico en vivo de mi apartado "' + def.app + '" y dime las 3 acciones más urgentes o inteligentes para hoy.');
    }

    function toggleDictadoVozAsistente() {
        var btn = document.getElementById('asist-gem-btn-mic');
        var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            alert('Tu navegador no soporta dictado por voz.');
            return;
        }
        if (CONS_UI.recognition) {
            try { CONS_UI.recognition.stop(); } catch (e) {}
            CONS_UI.recognition = null;
            if (btn) btn.classList.remove('is-listening');
            return;
        }
        var rec = new SR();
        rec.lang = 'es-VE';
        rec.interimResults = false;
        CONS_UI.recognition = rec;
        if (btn) btn.classList.add('is-listening');
        rec.onresult = function(ev) {
            var txt = (ev.results && ev.results[0] && ev.results[0][0]) ? ev.results[0][0].transcript : '';
            var inp = document.getElementById('cons-uni-input');
            if (inp && txt) {
                inp.value = (inp.value ? (inp.value + ' ') : '') + txt;
                autoAjustarInputAsistente(inp);
                inp.focus();
            }
        };
        rec.onend = rec.onerror = function() {
            CONS_UI.recognition = null;
            if (btn) btn.classList.remove('is-listening');
        };
        try { rec.start(); } catch (e) {}
    }

    function abrirConsejeroAppIA(asistenteId) {
        // Si es Planes y estamos dentro de un plan activo con el editor en vivo, usar el editor especializado
        if (asistenteId === 'planes' && document.getElementById('vista-planes') && document.getElementById('vista-planes').classList.contains('active') && typeof abrirAsistenteIAPlanes === 'function') {
            abrirAsistenteIAPlanes('edit');
            return;
        }

        asegurarEstadoConsejeros();
        var def = ASISTENTES_CATALOGO.find(function(c) { return c.id === asistenteId; }) || ASISTENTES_CATALOGO[0];
        CONS_UI.activeId = def.id;
        CONS_UI.loading = false;
        CONS_UI.modalTab = 'chat';

        if (!Array.isArray(APP_STATE.consejerosHistorial[def.id])) {
            APP_STATE.consejerosHistorial[def.id] = [];
        }

        var modal = document.getElementById('modal-consejero-universal-ia');
        if (!modal) return;
        var shell = document.getElementById('asist-gem-shell');
        if (shell) shell.style.setProperty('--asist-accent', def.color || '#38bdf8');

        var brandSpec = document.getElementById('cons-uni-brand-spec');
        if (brandSpec) brandSpec.textContent = def.etiqueta || def.app;

        var avatar = document.getElementById('cons-uni-avatar-badge');
        if (avatar) {
            avatar.innerHTML = crearSvgBurbujaAsistente(def, 34);
            avatar.title = def.nombre + ' · Conectado a Gemini';
        }

        var heroIco = document.getElementById('cons-uni-hero-ico');
        if (heroIco) heroIco.innerHTML = crearSvgBurbujaAsistente(def, 74);

        var nombreUsr = (APP_STATE && APP_STATE.perfil && APP_STATE.perfil.nombre) ? APP_STATE.perfil.nombre : 'Gabriel Enrique';
        var heroGreet = document.getElementById('cons-uni-hero-greeting');
        if (heroGreet) {
            var partes = String(nombreUsr).trim().split(/\s+/);
            heroGreet.innerHTML = 'Comencemos, ' + escC(partes[0] || 'Gabriel') + (partes.length > 1 ? ('<br>' + escC(partes.slice(1).join(' '))) : '');
        }

        var resumenVivo = obtenerResumenCortoApp(def.id);
        var titleEl = document.getElementById('cons-uni-title');
        if (titleEl) titleEl.textContent = def.icono + ' ' + def.nombre;

        var subEl = document.getElementById('cons-uni-sub');
        if (subEl) subEl.textContent = def.icono + ' ' + def.nombre + ' · ' + resumenVivo;

        var liveBadge = document.getElementById('cons-uni-actions-live');
        if (liveBadge) liveBadge.textContent = resumenVivo;

        var inp = document.getElementById('cons-uni-input');
        if (inp) {
            inp.placeholder = 'Pregúntale a tu Asistente...';
            inp.style.height = 'auto';
        }

        // Poblar pestaña Acciones + Bottom Sheet "+"
        var chips = document.getElementById('cons-uni-quick-chips');
        if (chips) {
            chips.innerHTML = (def.prompts || []).map(function(pr) {
                var safePr = escC(pr).replace(/'/g, '&#39;');
                return '<button type="button" class="asist-gem-action-card" onclick="enviarConsultaRapidaConsejeroUniversal(\'' + safePr + '\')">' +
                    '<span>' + escC(pr) + '</span>' +
                    '<span class="asist-gem-action-arrow">→</span>' +
                    '</button>';
            }).join('');
        }

        var sheetRows = document.getElementById('asist-gem-sheet-prompts');
        if (sheetRows) {
            sheetRows.innerHTML = (def.prompts || []).map(function(pr) {
                var safePr = escC(pr).replace(/'/g, '&#39;');
                return '<button type="button" class="asist-gem-sheet-row" onclick="toggleSheetPlusAsistente(false); enviarConsultaRapidaConsejeroUniversal(\'' + safePr + '\')">' +
                    '<span>' + def.icono + '</span>' +
                    '<div><strong>' + escC(pr) + '</strong><small>' + escC(def.nombre) + '</small></div>' +
                    '</button>';
            }).join('');
        }

        toggleSheetPlusAsistente(false);
        toggleDrawerSwitchAsistente(false);
        cambiarTabAsistenteModal('chat');
        modal.style.display = 'flex';
    }

    function cerrarConsejeroUniversalIA() {
        toggleSheetPlusAsistente(false);
        toggleDrawerSwitchAsistente(false);
        var modal = document.getElementById('modal-consejero-universal-ia');
        if (modal) modal.style.display = 'none';
        if (CONS_UI.iaSubTab === 'asistentes') renderizarHubConsejerosEnIA();
    }

    function limpiarChatConsejeroUniversal() {
        if (!CONS_UI.activeId) return;
        asegurarEstadoConsejeros();
        APP_STATE.consejerosHistorial[CONS_UI.activeId] = [];
        guardarEstadoConsejeros();
        CONS_UI.modalTab = 'chat';
        cambiarTabAsistenteModal('chat');
    }

    function renderizarChatConsejeroUniversal() {
        var hero = document.getElementById('cons-uni-hero');
        var body = document.getElementById('cons-uni-chat-body');
        var actionsPane = document.getElementById('cons-uni-actions-pane');
        var st = document.getElementById('cons-uni-status');
        var btn = document.getElementById('cons-uni-btn-send');
        var msgs = (CONS_UI.activeId && APP_STATE.consejerosHistorial[CONS_UI.activeId]) || [];
        var tieneMensajes = msgs.length > 0 || CONS_UI.loading;

        if (CONS_UI.modalTab === 'acciones') {
            if (hero) hero.style.display = 'none';
            if (body) body.style.display = 'none';
            if (actionsPane) actionsPane.style.display = 'block';
        } else {
            if (actionsPane) actionsPane.style.display = 'none';
            if (!tieneMensajes) {
                if (hero) hero.style.display = 'flex';
                if (body) body.style.display = 'none';
            } else {
                if (hero) hero.style.display = 'none';
                if (body) body.style.display = 'flex';
            }
        }

        if (body) {
            var html = msgs.map(function(m, idx) {
                var safe = escC(m.text || '')
                    .replace(/`([^`]+)`/g, '<code class="asist-inline-code">$1</code>')
                    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
                    .replace(/\n/g, '<br>');
                if (m.role === 'user') {
                    return '<div class="asist-gem-msg is-user"><div class="asist-gem-bubble">' + safe + '</div></div>';
                }
                return '<div class="asist-gem-msg is-ai"><span class="asist-gem-msg-star">✦</span><div class="asist-gem-bubble">' + safe +
                    '<div class="asist-msg-tools">' +
                        '<button type="button" class="asist-msg-tool-btn" onclick="copiarMensajeAsistente(' + idx + ')">📋 Copiar</button>' +
                        '<button type="button" class="asist-msg-tool-btn" onclick="leerMensajeAsistente(' + idx + ')">🔊 Leer</button>' +
                    '</div>' +
                '</div></div>';
            }).join('');
            if (CONS_UI.loading) {
                html += '<div class="asist-gem-msg is-ai"><span class="asist-gem-msg-star">✦</span><div class="asist-gem-bubble" style="color:#94a3b8;">Analizando tus datos en vivo...</div></div>';
            }
            body.innerHTML = html;
            body.scrollTop = body.scrollHeight;
        }
        if (st) st.textContent = CONS_UI.loading ? '✦ Pensando con tus datos en vivo...' : '';
        if (btn) btn.disabled = CONS_UI.loading;
    }

    function copiarMensajeAsistente(idx) {
        var msgs = (CONS_UI.activeId && APP_STATE.consejerosHistorial[CONS_UI.activeId]) || [];
        var m = msgs[idx];
        if (!m || !m.text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(m.text).then(function() {
                if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('📋 Respuesta copiada', '📋');
            });
        }
    }

    function leerMensajeAsistente(idx) {
        var msgs = (CONS_UI.activeId && APP_STATE.consejerosHistorial[CONS_UI.activeId]) || [];
        var m = msgs[idx];
        if (!m || !m.text || !('speechSynthesis' in window)) return;
        try {
            if (window.speechSynthesis.speaking) {
                window.speechSynthesis.cancel();
                return;
            }
            var limpio = String(m.text).replace(/[*_`#]/g, '').trim();
            var u = new SpeechSynthesisUtterance(limpio);
            u.lang = 'es-VE';
            window.speechSynthesis.speak(u);
        } catch (e) {}
    }

    function enviarConsultaRapidaConsejeroUniversal(texto) {
        CONS_UI.modalTab = 'chat';
        var bChat = document.getElementById('asist-gem-tab-chat');
        var bAcc = document.getElementById('asist-gem-tab-acciones');
        if (bChat) bChat.classList.add('is-active');
        if (bAcc) bAcc.classList.remove('is-active');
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
        var def = ASISTENTES_CATALOGO.find(function(c) { return c.id === CONS_UI.activeId; }) || ASISTENTES_CATALOGO[0];
        var msgs = APP_STATE.consejerosHistorial[def.id] || [];
        msgs.push({ role: 'user', text: txt });
        APP_STATE.consejerosHistorial[def.id] = msgs.slice(-30);
        if (inp) {
            inp.value = '';
            inp.style.height = 'auto';
        }
        CONS_UI.modalTab = 'chat';
        CONS_UI.loading = true;
        guardarEstadoConsejeros();
        renderizarChatConsejeroUniversal();

        var sys = (def.id === 'finanzas')
            ? ('Eres el Asistente Financiero IA de Sistema Monarca (contexto Venezuela: Bolívares a tasa BCV, Binance USDT, tarjetas bancarias y créditos Krece). ' +
               'Analiza los números EXACTOS de las cuentas, cobros pendientes, pagos programados y deudas del usuario.\n' +
               'Responde en español, con montos concretos, orden de prioridad claro (qué pagar primero, cuánto dejar en Bs. para liquidez inmediata y cuánto proteger en USDT/ahorro) en máximo 180 palabras usando viñetas limpias.')
            : ('Eres el ' + def.nombre + ' de Sistema Monarca (Emily), un asistente de IA especializado exclusivamente en el apartado "' + def.app + '".\n' +
               'Especialidad: ' + def.rol + '\n' +
               'Tienes acceso en tiempo real a los datos vivos de "' + def.app + '" y además tu memoria se sincroniza con la app central de Gemini.\n' +
               'Responde en español, con recomendaciones concretas, accionables y precisas (máximo 180 palabras, usando viñetas limpias).');

        var ctx = construirContextoEnVivoConsejero(def.id) + '\nCONVERSACIÓN:\n' +
            msgs.slice(-10).map(function(m) { return (m.role === 'user' ? 'USUARIO: ' : 'ASISTENTE: ') + m.text; }).join('\n');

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
    // 4. INYECCIÓN AUTOMÁTICA DEL BOTÓN "[icono] Asistente" EN LA ESQUINA
    //    SUPERIOR DERECHA DE CADA APARTADO (CON ACENTO PROPIO POR APP)
    // ==========================================================================

    function crearBotonAsistenteApp(asistenteId) {
        var def = ASISTENTES_CATALOGO.find(function(c) { return c.id === asistenteId; }) || ASISTENTES_CATALOGO[0];
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cons-app-quick-btn';
        btn.setAttribute('data-asistente-id', def.id);
        btn.style.setProperty('--asist-accent', def.color);
        btn.title = def.nombre + ' · ' + def.etiqueta + ' (Conectado a Gemini)';
        btn.innerHTML =
            crearSvgBurbujaAsistente(def, 28) +
            '<span class="asist-lbl">Asistente</span>';
        btn.onclick = function(ev) {
            ev.stopPropagation();
            abrirConsejeroAppIA(def.id);
        };
        return btn;
    }

    function inyectarBotonesConsejeroEnApps() {
        var vistas = [
            { view: 'vista-planes', id: 'planes', targetSel: '#vista-planes .pl-top-actions' },
            { view: 'vista-finanzas', id: 'finanzas', targetSel: '#vista-finanzas .ad-compact-header' },
            { view: 'vista-acciones-progresion', id: 'progresion', targetSel: '#vista-acciones-progresion .ad-compact-header' },
            { view: 'vista-conocimiento', id: 'conocimiento', targetSel: '#vista-conocimiento .ad-compact-header' },
            { view: 'vista-perfil', id: 'perfil', targetSel: '#vista-perfil .ad-compact-header' },
            { view: 'vista-autopc', id: 'perfil' },
            { view: 'vista-papeles', id: 'perfil' },
            { view: 'vista-puente-archivos', id: 'perfil' },
            { view: 'vista-labores', id: 'labores' },
            { view: 'vista-subapp-boom', id: 'labores' },
            { view: 'vista-subapp-barberia', id: 'labores' },
            { view: 'vista-subapp-trainer', id: 'labores' },
            { view: 'vista-subapp-reposteria', id: 'labores' },
            { view: 'vista-subapp-trading', id: 'labores' },
            { view: 'vista-subapp-influencer', id: 'labores' },
            { view: 'vista-subapp-aleatorios', id: 'labores' },
            { view: 'vista-ejercicios', id: 'ejercicios' },
            { view: 'vista-estado-personal', id: 'estado' },
            { view: 'vista-inventario', id: 'inventario' },
            { view: 'vista-ideas', id: 'ideas' },
            { view: 'vista-calendario', id: 'calendario' },
            { view: 'vista-personas', id: 'personas' },
            { view: 'vista-reproductor', id: 'reproductor' },
            { view: 'vista-curriculum', id: 'curriculum' },
            { view: 'vista-ruleta', id: 'progresion' },
            { view: 'vista-yo', id: 'perfil' }
        ];

        vistas.forEach(function(item) {
            var viewEl = document.getElementById(item.view);
            if (!viewEl) return;
            if (viewEl.querySelector('.cons-app-quick-btn')) return;

            var btn = crearBotonAsistenteApp(item.id);

            if (item.targetSel) {
                var target = document.querySelector(item.targetSel);
                if (target) {
                    if (target.classList.contains('ad-compact-header')) {
                        btn.classList.add('is-right-aligned');
                    }
                    target.appendChild(btn);
                    return;
                }
            }

            // Si ya existe una fila superior .cp-ctx-top-row o .ad-compact-header directa, anexar a la derecha
            var existingRow = viewEl.querySelector(':scope > .cp-ctx-top-row, :scope > .ad-compact-header');
            if (existingRow) {
                btn.classList.add('is-right-aligned');
                existingRow.appendChild(btn);
                return;
            }

            // Si tiene .btn-back-system en la parte superior, envolver en .cp-ctx-top-row para alinear izquierda / derecha
            var backBtn = viewEl.querySelector(':scope > .btn-back-system, .btn-back-system');
            if (backBtn && backBtn.parentNode) {
                if (backBtn.parentNode.classList && (backBtn.parentNode.classList.contains('cp-ctx-top-row') || backBtn.parentNode.classList.contains('ad-compact-header'))) {
                    btn.classList.add('is-right-aligned');
                    backBtn.parentNode.appendChild(btn);
                } else {
                    var row = document.createElement('div');
                    row.className = 'cp-ctx-top-row';
                    backBtn.parentNode.insertBefore(row, backBtn);
                    row.appendChild(backBtn);
                    row.appendChild(btn);
                }
            }
        });
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function() { setTimeout(inyectarBotonesConsejeroEnApps, 320); });
        } else {
            setTimeout(inyectarBotonesConsejeroEnApps, 380);
        }
    }

    // Exportar globales (nuevos nombres + alias de compatibilidad)
    window.crearSvgBurbujaAsistente = crearSvgBurbujaAsistente;
    window.ASISTENTES_CATALOGO = ASISTENTES_CATALOGO;
    window.CONSEJEROS_CATALOGO = ASISTENTES_CATALOGO;
    window.obtenerResumenRedAsistentesParaGemini = obtenerResumenRedAsistentesParaGemini;
    window.cambiarSubTabVistaIA = cambiarSubTabVistaIA;
    window.renderizarHubConsejerosEnIA = renderizarHubConsejerosEnIA;
    window.toggleSheetMasIA = toggleSheetMasIA;
    window.lanzarConsejeroDesdeSheetIA = lanzarConsejeroDesdeSheetIA;
    window.abrirAsistenteAppIA = abrirConsejeroAppIA;
    window.abrirConsejeroAppIA = abrirConsejeroAppIA;
    window.cerrarConsejeroUniversalIA = cerrarConsejeroUniversalIA;
    window.limpiarChatConsejeroUniversal = limpiarChatConsejeroUniversal;
    window.enviarConsultaRapidaConsejeroUniversal = enviarConsultaRapidaConsejeroUniversal;
    window.enviarMensajeConsejeroUniversal = enviarMensajeConsejeroUniversal;
    window.inyectarBotonesConsejeroEnApps = inyectarBotonesConsejeroEnApps;
    window.cambiarTabAsistenteModal = cambiarTabAsistenteModal;
    window.autoAjustarInputAsistente = autoAjustarInputAsistente;
    window.toggleSheetPlusAsistente = toggleSheetPlusAsistente;
    window.toggleDrawerSwitchAsistente = toggleDrawerSwitchAsistente;
    window.irAGeminiGeneralDesdeAsistente = irAGeminiGeneralDesdeAsistente;
    window.abrirGemini360Rapido = abrirGemini360Rapido;
    window.enviarResumenEnVivoAsistente = enviarResumenEnVivoAsistente;
    window.toggleDictadoVozAsistente = toggleDictadoVozAsistente;
    window.copiarMensajeAsistente = copiarMensajeAsistente;
    window.leerMensajeAsistente = leerMensajeAsistente;

    // ==========================================================================
    // v12.82: RENDICIÓN DE CUENTAS AUTOMÁTICA POR ASISTENTE AL ENTRAR (CADA 3H)
    // ==========================================================================
    var BRIEFING_STORAGE_KEY = 'monarca_asist_briefing_ts_v1';
    var BRIEFING_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 horas

    function _leerBriefingTimestamps() {
        try {
            var raw = localStorage.getItem(BRIEFING_STORAGE_KEY);
            return raw ? (JSON.parse(raw) || {}) : {};
        } catch (e) {
            return {};
        }
    }

    function _marcarBriefingVisto(asistId) {
        try {
            var map = _leerBriefingTimestamps();
            map[asistId] = Date.now();
            localStorage.setItem(BRIEFING_STORAGE_KEY, JSON.stringify(map));
        } catch (e) {}
    }

    function _hoyBriefingISO() {
        if (typeof obtenerClaveFechaLocal === 'function') return obtenerClaveFechaLocal();
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function _generarDatosBriefingApp(asist) {
        var st = window.APP_STATE || {};
        var hoy = _hoyBriefingISO();
        var id = asist.id;
        var puntos = [];
        var cierre = 'Todo listo para que operes este apartado.';

        if (id === 'finanzas') {
            var fin = st.finanzas || {};
            var tasas = (typeof leerCacheTasasBCV === 'function') ? (leerCacheTasasBCV() || {}) : {};
            var resTrj = (typeof obtenerResumenGlobalTarjetas === 'function') ? obtenerResumenGlobalTarjetas(tasas) : null;
            var dispUsd = resTrj ? Number(resTrj.totalUsdHoy || 0) : 0;
            var gasPend = (fin.gastos || []).filter(function (g) { return g && g.tipo === 'programado' && !g.pagado; });
            var ingPend = (fin.ingresos || []).filter(function (i) { return i && !i.cobrado; });
            var deudasAct = (fin.deudas || []).filter(function (d) { return d && !d.pagada; });
            var arqHoy = (fin.arqueosMatutinos || []).find(function (a) { return a && a.fechaISO === hoy; });

            puntos.push({ k: 'Saldo en cuentas', v: '$' + dispUsd.toFixed(2) + (Number(tasas.usd) > 0 ? (' · BCV Bs. ' + Number(tasas.usd).toFixed(2)) : '') });
            puntos.push({ k: 'Pendientes del flujo', v: gasPend.length + ' pago(s) programado(s) · ' + ingPend.length + ' cobro(s) por recibir' });
            puntos.push({ k: 'Deudas activas', v: deudasAct.length + ' cuenta(s) en curso' });
            puntos.push({ k: 'Rendición matutina', v: arqHoy ? (arqHoy.estado === 'cuadrado' ? 'Cuadrada hoy ✓' : 'Ajustada hoy') : 'Pendiente por revisar hoy' });
            cierre = arqHoy ? 'Tu flujo está actualizado. Revisa Planificación si tienes pagos próximos.' : 'Recuerda hacer tu Rendición de Cuentas matutina para confirmar tus saldos.';
        } else if (id === 'planes') {
            var pls = Array.isArray(st.planes) ? st.planes : [];
            var actP = pls.filter(function (p) { return p && p.estado !== 'completado'; });
            var borr = Array.isArray(st.planesBorradores) ? st.planesBorradores.length : 0;
            puntos.push({ k: 'Planes activos', v: actP.length + ' en ejecución' + (borr ? (' · ' + borr + ' borrador(es)') : '') });
            if (actP[0]) puntos.push({ k: 'Foco principal', v: actP[0].title || actP[0].titulo || 'Plan activo' });
            cierre = 'Avanza al menos un paso clave hoy en tu plan principal.';
        } else if (id === 'labores') {
            var ale = (st.trabajosAleatorios || []).filter(function (t) { return t && !t.completado; });
            var recHel = (st.helados && Array.isArray(st.helados.recetas)) ? st.helados.recetas.length : 0;
            puntos.push({ k: 'Trabajos aleatorios', v: ale.length + ' pendiente(s)' });
            puntos.push({ k: 'Recetas de helados', v: recHel + ' registrada(s)' });
            cierre = 'Prioriza la labor con mayor retorno hoy.';
        } else if (id === 'progresion') {
            var qs = Array.isArray(st.questsDiarios) ? st.questsDiarios : [];
            var qPend = qs.filter(function (q) { return q && q.estado !== 'completada'; });
            var pens = (st.penitencias || []).filter(function (p) { return p && !p.completada; });
            puntos.push({ k: 'Quests de hoy', v: qPend.length + ' pendiente(s) de ' + qs.length });
            puntos.push({ k: 'Penitencias activas', v: pens.length === 0 ? 'Sin penitencias ✓' : (pens.length + ' por cumplir') });
            puntos.push({ k: 'Skills en progreso', v: (st.skills || []).length + ' habilidad(es) activas' });
            cierre = qPend.length > 0 ? ('Siguiente enfoque: ' + (qPend[0].titulo || 'Quest diaria')) : 'Todas tus quests diarias completadas.';
        } else if (id === 'ejercicios') {
            var ruts = Array.isArray(st.rutinas) ? st.rutinas : [];
            var fat = st.fatiga || {};
            puntos.push({ k: 'Rutinas disponibles', v: ruts.length + ' rutina(s) lista(s)' });
            puntos.push({ k: 'Desgaste físico', v: (Number(fat.fisico) || 0) + '% acumulado' });
            cierre = 'Mantén técnica limpia y sobrecarga progresiva en la sesión de hoy.';
        } else if (id === 'estado') {
            var fE = st.fatiga || {};
            var hid = st.hidratacion || {};
            puntos.push({ k: 'Desgaste actual', v: 'Físico ' + (Number(fE.fisico) || 0) + '% · Mental ' + (Number(fE.mente) || 0) + '%' });
            puntos.push({ k: 'Hidratación hoy', v: (Number(hid.mlHoy) || 0) + ' / 2500 ml' });
            cierre = 'Cuida tu hidratación y descanso para sostener el rendimiento del día.';
        } else if (id === 'ideas') {
            var ideasP = (st.ideas || []).filter(function (i) { return i && !i.hecha; });
            puntos.push({ k: 'Ideas pendientes', v: ideasP.length + ' por revisar o ejecutar' });
            if (ideasP[0]) puntos.push({ k: 'Más reciente', v: String(ideasP[0].texto || '').slice(0, 75) });
            cierre = 'Puedes enviar tus solicitudes prioritarias directo a Auto-PC.';
        } else if (id === 'conocimiento') {
            var pregs = (st.conocimientoPreguntas || []).filter(function (p) { return p && !p.respondida; });
            var libs = Array.isArray(st.librosEstudio) ? st.librosEstudio.length : 0;
            var cons = Array.isArray(st.conocimientos) ? st.conocimientos.length : 0;
            puntos.push({ k: 'Preguntas abiertas', v: pregs.length + ' por responder' });
            puntos.push({ k: 'Biblioteca', v: cons + ' conocimiento(s) · ' + libs + ' libro(s)/curso(s)' });
            cierre = 'Un bloque Pomodoro de 25 min hoy consolida lo aprendido.';
        } else if (id === 'inventario') {
            var inv = st.inventario || {};
            var prods = Array.isArray(inv.productos) ? inv.productos : [];
            var vts = Array.isArray(inv.ventas) ? inv.ventas : [];
            var cobPend = 0;
            vts.forEach(function (v) {
                if (v && Array.isArray(v.cuotas)) {
                    v.cuotas.forEach(function (c) { if (c && !c.pagada) cobPend += (Number(c.monto) || 0); });
                }
            });
            puntos.push({ k: 'Stock actual', v: prods.length + ' producto(s) registrado(s)' });
            puntos.push({ k: 'Ventas & Créditos', v: vts.length + ' venta(s) · $' + cobPend.toFixed(2) + ' por cobrar' });
            cierre = cobPend > 0 ? 'Revisa tus cuotas por cobrar en Vendidos.' : 'Almacén y cobranzas bajo control.';
        } else if (id === 'calendario') {
            var cal = Array.isArray(st.calendario) ? st.calendario : [];
            var deHoy = cal.filter(function (r) { return r && !r.completado && String(r.fecha || '').slice(0, 10) === hoy; });
            var prox = cal.filter(function (r) { return r && !r.completado; });
            puntos.push({ k: 'Para hoy', v: deHoy.length + ' recordatorio(s)' });
            puntos.push({ k: 'Total pendientes', v: prox.length + ' en agenda' });
            cierre = deHoy[0] ? ('Próximo hoy: ' + (deHoy[0].hora ? deHoy[0].hora + ' · ' : '') + (deHoy[0].titulo || 'Evento')) : 'Agenda despejada por hoy.';
        } else if (id === 'personas') {
            var pers = Array.isArray(st.personas) ? st.personas : [];
            var conTemas = pers.filter(function (p) { return p && Array.isArray(p.temas) && p.temas.some(function (t) { return t && !t.hecho; }); });
            puntos.push({ k: 'Contactos', v: pers.length + ' registrado(s)' });
            puntos.push({ k: 'Con temas pendientes', v: conTemas.length + ' persona(s)' });
            cierre = conTemas[0] ? ('Pendiente por hablar con: ' + conTemas[0].nombre) : 'Sin conversaciones pendientes.';
        } else if (id === 'perfil') {
            var jug = st.jugador || {};
            puntos.push({ k: 'Rango actual', v: 'Nivel ' + (jug.nivel || 1) + ' · EXP ' + (jug.exp || 0) + '/' + (jug.expMax || 100) });
            puntos.push({ k: 'Documentos', v: (Array.isArray(st.papeles) ? st.papeles.length : 0) + ' guardado(s)' });
            cierre = 'Tu perfil y sincronización en la nube están operativos.';
        } else if (id === 'reproductor') {
            var mpSt = (window.MonarcaPlayer && typeof window.MonarcaPlayer.getState === 'function') ? window.MonarcaPlayer.getState() : null;
            var nP = (mpSt && Array.isArray(mpSt.canciones)) ? mpSt.canciones.length : 0;
            var nPl = (mpSt && Array.isArray(mpSt.playlists)) ? mpSt.playlists.length : 0;
            puntos.push({ k: 'Biblioteca offline', v: nP + ' pista(s) · ' + nPl + ' playlist(s)' });
            cierre = 'Elige tu playlist o activa Modo Inteligente para enfocarte.';
        } else {
            puntos.push({ k: 'Módulo activo', v: asist.app });
            puntos.push({ k: 'Rol del asistente', v: asist.rol });
        }

        return { puntos: puntos, cierre: cierre };
    }

    function _asegurarModalBriefingDOM() {
        var m = document.getElementById('modal-asistente-briefing-3h');
        if (m) return m;
        m = document.createElement('div');
        m.id = 'modal-asistente-briefing-3h';
        m.className = 'modal-overlay asist-briefing-overlay';
        m.style.display = 'none';
        m.innerHTML = '<div class="asist-briefing-card" id="asist-briefing-card-inner"></div>';
        m.addEventListener('click', function (e) {
            if (e.target === m) cerrarBriefingAsistente();
        });
        document.body.appendChild(m);
        return m;
    }

    function cerrarBriefingAsistente() {
        var m = document.getElementById('modal-asistente-briefing-3h');
        if (m) m.style.display = 'none';
    }

    function mostrarBriefingAsistenteParaVista(vistaId, forzar) {
        var asist = ASISTENTES_CATALOGO.find(function (a) { return a && a.vista === vistaId; });
        if (!asist) return;

        if (!forzar) {
            var tsMap = _leerBriefingTimestamps();
            var ultimo = Number(tsMap[asist.id]) || 0;
            if (ultimo && (Date.now() - ultimo) < BRIEFING_COOLDOWN_MS) return;
        }

        _marcarBriefingVisto(asist.id);
        var data = _generarDatosBriefingApp(asist);
        var modal = _asegurarModalBriefingDOM();
        var inner = document.getElementById('asist-briefing-card-inner');
        if (!inner) return;

        var avatarSvg = (typeof crearSvgBurbujaAsistente === 'function') ? crearSvgBurbujaAsistente(asist, 36) : '';
        inner.innerHTML =
            '<div class="asist-briefing-head">' +
                '<div class="asist-briefing-id">' +
                    '<span class="asist-briefing-ava">' + avatarSvg + '</span>' +
                    '<div>' +
                        '<div class="asist-briefing-name">' + asist.nombre + '</div>' +
                        '<div class="asist-briefing-kicker">Rendición de ' + asist.app + ' · cada 3h</div>' +
                    '</div>' +
                '</div>' +
                '<button type="button" class="asist-briefing-x" onclick="cerrarBriefingAsistente()" aria-label="Cerrar">&times;</button>' +
            '</div>' +
            '<div class="asist-briefing-points">' +
                data.puntos.map(function (pt) {
                    return '<div class="asist-briefing-row"><span>' + pt.k + '</span><strong>' + pt.v + '</strong></div>';
                }).join('') +
            '</div>' +
            '<div class="asist-briefing-note">' + data.cierre + '</div>' +
            '<div class="asist-briefing-actions">' +
                '<button type="button" class="asist-briefing-ghost" onclick="cerrarBriefingAsistente(); abrirConsejeroAppIA(\'' + asist.id + '\');">Hablar con Asistente</button>' +
                '<button type="button" class="asist-briefing-ok" onclick="cerrarBriefingAsistente()">Entendido</button>' +
            '</div>';

        modal.style.display = 'flex';
    }

    function _instalarHookBriefingEnCambiarVista() {
        if (typeof window.cambiarVista !== 'function' || window.cambiarVista._briefing3hWrapped) return;
        var orig = window.cambiarVista;
        var wrapped = function (vistaId) {
            var res = orig.apply(this, arguments);
            if (vistaId && vistaId !== 'vista-menu' && vistaId !== 'vista-ia') {
                setTimeout(function () {
                    mostrarBriefingAsistenteParaVista(vistaId, false);
                }, 380);
            }
            return res;
        };
        wrapped._briefing3hWrapped = true;
        window.cambiarVista = wrapped;
    }

    window.cerrarBriefingAsistente = cerrarBriefingAsistente;
    window.mostrarBriefingAsistenteParaVista = mostrarBriefingAsistenteParaVista;

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () { setTimeout(_instalarHookBriefingEnCambiarVista, 250); });
        } else {
            setTimeout(_instalarHookBriefingEnCambiarVista, 250);
        }
    }
})();
