/**
 * SISTEMA MONARCA · PC MONITOREO REMOTO + EDITOR DE CAPTURAS (v12.87)
 * - Captura remota de pantalla de la laptop desde el teléfono (MQTT + Firestore)
 * - Visor / Editor en pantalla completa: Zoom, Mover, Rayar (colores/grosor),
 *   Recortar (selección táctil/mouse), Deshacer y Guardar / Descargar PNG.
 */
(function (global) {
    'use strict';

    var FS_BASE = 'https://firestore.googleapis.com/v1/projects/sistema-ba326/databases/(default)/documents/solicitudes_autopc';
    var DOC_CAPTURA = '_monitoreo_pantalla';
    var DOC_CMD = '_cmd_monitoreo';

    var MON_STATE = {
        capturando: false,
        requestIdPendiente: '',
        pollTimer: null,
        pollIntentos: 0,
        ultima: null, // { imageDataUrl, width, height, sizeBytes, windowTitle, capturedAt, requestId }
        historial: [], // hasta 6 capturas en memoria de sesión
        errorMsg: ''
    };

    var ED_STATE = {
        abierto: false,
        herramienta: 'pan', // 'pan' | 'draw' | 'crop'
        zoom: 1,
        panX: 0,
        panY: 0,
        color: '#f43f5e',
        grosor: 5,
        dibujando: false,
        moviendo: false,
        recortando: false,
        lastPt: null,
        panStart: null,
        cropRect: null, // { x1, y1, x2, y2 } en coordenadas del canvas
        undoStack: []
    };

    function _esc(s) {
        if (typeof global.escaparHTML === 'function') return global.escaparHTML(s);
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function _fmtHora(ts) {
        if (!ts) return '—';
        try {
            return new Date(Number(ts)).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        } catch (e) {
            return '—';
        }
    }

    function _fmtHace(ts) {
        if (!ts) return '';
        var diff = Math.max(0, Math.floor((Date.now() - Number(ts)) / 1000));
        if (diff < 60) return 'hace ' + diff + 's';
        if (diff < 3600) return 'hace ' + Math.floor(diff / 60) + ' min';
        return 'hace ' + Math.floor(diff / 3600) + ' h';
    }

    function _fsDecode(v) {
        if (!v || typeof v !== 'object') return null;
        if ('stringValue' in v) return v.stringValue;
        if ('integerValue' in v) return Number(v.integerValue);
        if ('doubleValue' in v) return Number(v.doubleValue);
        if ('booleanValue' in v) return Boolean(v.booleanValue);
        return null;
    }

    async function leerUltimaCapturaRemota(silencioso) {
        try {
            var resp = await fetch(FS_BASE + '/' + DOC_CAPTURA + '?t=' + Date.now(), { cache: 'no-store' });
            if (!resp.ok) {
                if (!silencioso && resp.status !== 404) {
                    MON_STATE.errorMsg = 'No se pudo consultar la captura (' + resp.status + ').';
                    renderizarPanelMonitoreoPC();
                }
                return null;
            }
            var doc = await resp.json();
            var f = doc && doc.fields;
            if (!f || !f.imageDataUrl) return null;
            var cap = {
                requestId: String(_fsDecode(f.requestId) || ''),
                imageDataUrl: String(_fsDecode(f.imageDataUrl) || ''),
                width: Number(_fsDecode(f.width) || 0),
                height: Number(_fsDecode(f.height) || 0),
                sizeBytes: Number(_fsDecode(f.sizeBytes) || 0),
                windowTitle: String(_fsDecode(f.windowTitle) || ''),
                capturedAt: Number(_fsDecode(f.capturedAt) || _fsDecode(f.updatedAt) || 0)
            };
            if (!cap.imageDataUrl) return null;

            var esNueva = !MON_STATE.ultima ||
                MON_STATE.ultima.capturedAt !== cap.capturedAt ||
                MON_STATE.ultima.requestId !== cap.requestId;

            MON_STATE.ultima = cap;
            MON_STATE.errorMsg = '';

            if (esNueva) {
                MON_STATE.historial = [cap].concat(
                    MON_STATE.historial.filter(function (x) { return x.capturedAt !== cap.capturedAt; })
                ).slice(0, 6);
            }

            if (MON_STATE.capturando && (
                (MON_STATE.requestIdPendiente && cap.requestId === MON_STATE.requestIdPendiente) ||
                (esNueva && cap.capturedAt > Date.now() - 45000)
            )) {
                _detenerPollCaptura();
                MON_STATE.capturando = false;
                MON_STATE.requestIdPendiente = '';
                if (typeof global.mostrarToastMonarca === 'function') {
                    global.mostrarToastMonarca('Captura recibida de tu PC', '✓');
                }
            }
            renderizarPanelMonitoreoPC();
            return cap;
        } catch (e) {
            if (!silencioso) {
                MON_STATE.errorMsg = 'Error de red al leer captura.';
                renderizarPanelMonitoreoPC();
            }
            return null;
        }
    }

    function _detenerPollCaptura() {
        if (MON_STATE.pollTimer) {
            clearInterval(MON_STATE.pollTimer);
            MON_STATE.pollTimer = null;
        }
    }

    async function solicitarCapturaPantallaPC() {
        if (MON_STATE.capturando) return;
        var reqId = 'sc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        MON_STATE.capturando = true;
        MON_STATE.requestIdPendiente = reqId;
        MON_STATE.errorMsg = '';
        MON_STATE.pollIntentos = 0;
        renderizarPanelMonitoreoPC();

        // 1. Disparo ultrarrápido por MQTT si está conectado
        var enviadoMqtt = false;
        try {
            if (global.MonarcaMQTT && typeof global.MonarcaMQTT.enviarComando === 'function') {
                enviadoMqtt = Boolean(global.MonarcaMQTT.enviarComando('capture_screen', { requestId: reqId }));
            }
        } catch (e) {}

        // 2. Respaldo en Firestore (_cmd_monitoreo) por si MQTT no está conectado
        try {
            await fetch(FS_BASE + '/' + DOC_CMD, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fields: {
                        requestId: { stringValue: reqId },
                        requestedAt: { integerValue: String(Date.now()) },
                        source: { stringValue: enviadoMqtt ? 'mqtt+fs' : 'fs' }
                    }
                })
            });
        } catch (e2) {}

        _detenerPollCaptura();
        MON_STATE.pollTimer = setInterval(function () {
            MON_STATE.pollIntentos++;
            leerUltimaCapturaRemota(true);
            if (MON_STATE.pollIntentos >= 18) { // ~27s timeout
                _detenerPollCaptura();
                if (MON_STATE.capturando) {
                    MON_STATE.capturando = false;
                    MON_STATE.errorMsg = 'Tu PC no respondió a tiempo. Verifica que Auto-PC esté abierto y actualizado.';
                    renderizarPanelMonitoreoPC();
                }
            }
        }, 1500);
    }

    function seleccionarCapturaHistorial(idx) {
        var item = MON_STATE.historial[idx];
        if (!item) return;
        MON_STATE.ultima = item;
        renderizarPanelMonitoreoPC();
    }

    function descargarCapturaDirecta(dataUrl) {
        var url = dataUrl || (MON_STATE.ultima && MON_STATE.ultima.imageDataUrl);
        if (!url) return;
        var a = document.createElement('a');
        var ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        a.href = url;
        a.download = 'monitoreo-pc-' + ts + '.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        if (typeof global.mostrarToastMonarca === 'function') {
            global.mostrarToastMonarca('Captura guardada en descargas', '✓');
        }
    }

    function renderizarPanelMonitoreoPC() {
        var root = document.getElementById('contenedor-pc-monitoreo-root');
        if (!root) return;

        var cap = MON_STATE.ultima;
        var statusTxt = MON_STATE.capturando
            ? 'Capturando pantalla de tu laptop...'
            : (cap ? ('Última captura · ' + _fmtHora(cap.capturedAt) + ' (' + _fmtHace(cap.capturedAt) + ')') : 'Sin captura aún');

        var html = '<div class="pcmon-shell">' +
            '<div class="pcmon-head">' +
                '<div>' +
                    '<div class="pcmon-title">Monitoreo Remoto de Pantalla</div>' +
                    '<div class="pcmon-sub">' + _esc(statusTxt) + '</div>' +
                '</div>' +
                '<div class="pcmon-head-btns">' +
                    '<button type="button" class="onyx-ep-ghost-btn" onclick="PCMonitoreo.refrescar()" title="Leer última captura">↻</button>' +
                    '<button type="button" class="onyx-ep-primary-btn" onclick="PCMonitoreo.capturar()" ' + (MON_STATE.capturando ? 'disabled' : '') + '>' +
                        (MON_STATE.capturando ? 'Capturando...' : 'Capturar pantalla') +
                    '</button>' +
                '</div>' +
            '</div>';

        if (MON_STATE.errorMsg) {
            html += '<div class="pcmon-alert">' + _esc(MON_STATE.errorMsg) + '</div>';
        }

        if (cap && cap.imageDataUrl) {
            var metaParts = [];
            if (cap.width && cap.height) metaParts.push(cap.width + '×' + cap.height);
            if (cap.sizeBytes) metaParts.push(Math.round(cap.sizeBytes / 1024) + ' KB');
            if (cap.windowTitle) metaParts.push(cap.windowTitle);

            html += '<div class="pcmon-preview-wrap" onclick="PCMonitoreo.abrirEditor()">' +
                '<img src="' + cap.imageDataUrl + '" alt="Pantalla de PC" class="pcmon-preview-img">' +
                '<div class="pcmon-preview-overlay">Toca para agrandar, recortar o rayar</div>' +
            '</div>' +
            '<div class="pcmon-meta-row">' +
                '<span class="pcmon-meta-txt">' + _esc(metaParts.join(' · ') || 'Captura lista') + '</span>' +
                '<div class="pcmon-action-row">' +
                    '<button type="button" class="onyx-ep-ghost-btn" onclick="PCMonitoreo.guardar()">Guardar</button>' +
                    '<button type="button" class="onyx-ep-primary-btn" onclick="PCMonitoreo.abrirEditor()">Abrir / Editar</button>' +
                '</div>' +
            '</div>';
        } else {
            html += '<div class="pcmon-empty">' +
                '<svg class="onyx-ico" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>' +
                '<div class="pcmon-empty-title">Ver pantalla de tu laptop en vivo</div>' +
                '<div class="pcmon-empty-sub">Pulsa <strong>Capturar pantalla</strong> para recibir una imagen instantánea de tu PC. Podrás ampliarla, recortarla, rayarla y guardarla.</div>' +
            '</div>';
        }

        if (MON_STATE.historial.length > 1) {
            html += '<div class="pcmon-hist-bar">' +
                MON_STATE.historial.map(function (h, i) {
                    var active = cap && h.capturedAt === cap.capturedAt;
                    return '<button type="button" class="pcmon-hist-thumb' + (active ? ' is-active' : '') + '" onclick="PCMonitoreo.verHistorial(' + i + ')" title="' + _esc(_fmtHora(h.capturedAt)) + '">' +
                        '<img src="' + h.imageDataUrl + '" alt="Captura ' + (i + 1) + '">' +
                        '<span>' + _esc(_fmtHora(h.capturedAt).slice(0, 5)) + '</span>' +
                    '</button>';
                }).join('') +
            '</div>';
        }

        html += '</div>';
        root.innerHTML = html;
    }

    // =========================================================================
    // VISOR / EDITOR FULLSCREEN (ZOOM · MOVER · RAYAR · RECORTAR · GUARDAR)
    // =========================================================================
    function _asegurarModalEditor() {
        var modal = document.getElementById('modal-editor-captura-pc');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'modal-editor-captura-pc';
        modal.className = 'pcmon-editor-modal';
        modal.style.display = 'none';
        modal.innerHTML =
            '<div class="pcmon-ed-top">' +
                '<button type="button" class="pcmon-ed-btn" onclick="PCMonitoreo.cerrarEditor()">✕ Cerrar</button>' +
                '<div class="pcmon-ed-zoom-grp">' +
                    '<button type="button" class="pcmon-ed-btn" onclick="PCMonitoreo.zoom(-0.35)">−</button>' +
                    '<span id="pcmon-ed-zoom-lbl" class="pcmon-ed-zoom-lbl">100%</span>' +
                    '<button type="button" class="pcmon-ed-btn" onclick="PCMonitoreo.zoom(0.35)">+</button>' +
                    '<button type="button" class="pcmon-ed-btn" onclick="PCMonitoreo.resetVista()">1:1</button>' +
                '</div>' +
                '<div style="display:flex; gap:6px;">' +
                    '<button type="button" class="pcmon-ed-btn" onclick="PCMonitoreo.deshacer()" title="Deshacer">↶</button>' +
                    '<button type="button" class="pcmon-ed-btn is-white" onclick="PCMonitoreo.guardarEditada()">Guardar</button>' +
                '</div>' +
            '</div>' +
            '<div id="pcmon-ed-stage" class="pcmon-ed-stage">' +
                '<div id="pcmon-ed-wrap" class="pcmon-ed-canvas-wrap">' +
                    '<canvas id="pcmon-ed-canvas"></canvas>' +
                    '<div id="pcmon-ed-crop-box" class="pcmon-ed-crop-box" style="display:none;"></div>' +
                '</div>' +
            '</div>' +
            '<div class="pcmon-ed-bottom">' +
                '<div class="pcmon-ed-tools">' +
                    '<button type="button" class="pcmon-ed-tool is-active" data-tool="pan" onclick="PCMonitoreo.setTool(\'pan\')">Mover</button>' +
                    '<button type="button" class="pcmon-ed-tool" data-tool="draw" onclick="PCMonitoreo.setTool(\'draw\')">Rayar</button>' +
                    '<button type="button" class="pcmon-ed-tool" data-tool="crop" onclick="PCMonitoreo.setTool(\'crop\')">Recortar</button>' +
                '</div>' +
                '<div id="pcmon-ed-draw-opts" class="pcmon-ed-subopts" style="display:none;">' +
                    '<button type="button" class="pcmon-swatch is-active" style="background:#f43f5e;" data-color="#f43f5e" onclick="PCMonitoreo.setColor(\'#f43f5e\')"></button>' +
                    '<button type="button" class="pcmon-swatch" style="background:#ffffff;" data-color="#ffffff" onclick="PCMonitoreo.setColor(\'#ffffff\')"></button>' +
                    '<button type="button" class="pcmon-swatch" style="background:#facc15;" data-color="#facc15" onclick="PCMonitoreo.setColor(\'#facc15\')"></button>' +
                    '<button type="button" class="pcmon-swatch" style="background:#10b981;" data-color="#10b981" onclick="PCMonitoreo.setColor(\'#10b981\')"></button>' +
                    '<button type="button" class="pcmon-ed-btn" id="pcmon-ed-size-btn" onclick="PCMonitoreo.ciclarGrosor()">Grosor: M</button>' +
                '</div>' +
                '<div id="pcmon-ed-crop-opts" class="pcmon-ed-subopts" style="display:none;">' +
                    '<span class="pcmon-ed-hint">Arrastra sobre la imagen</span>' +
                    '<button type="button" class="pcmon-ed-btn is-white" onclick="PCMonitoreo.aplicarRecorte()">Aplicar recorte</button>' +
                '</div>' +
            '</div>';

        document.body.appendChild(modal);
        _enlazarEventosCanvas();
        return modal;
    }

    function _aplicarTransformVista() {
        var wrap = document.getElementById('pcmon-ed-wrap');
        var lbl = document.getElementById('pcmon-ed-zoom-lbl');
        if (wrap) {
            wrap.style.transform = 'translate(' + ED_STATE.panX + 'px, ' + ED_STATE.panY + 'px) scale(' + ED_STATE.zoom + ')';
        }
        if (lbl) {
            lbl.textContent = Math.round(ED_STATE.zoom * 100) + '%';
        }
    }

    function _guardarEstadoUndo() {
        var canvas = document.getElementById('pcmon-ed-canvas');
        if (!canvas || !canvas.width || !canvas.height) return;
        try {
            ED_STATE.undoStack.push(canvas.toDataURL('image/png'));
            if (ED_STATE.undoStack.length > 15) ED_STATE.undoStack.shift();
        } catch (e) {}
    }

    function _obtenerCoordCanvas(ev) {
        var canvas = document.getElementById('pcmon-ed-canvas');
        if (!canvas) return { x: 0, y: 0 };
        var rect = canvas.getBoundingClientRect();
        var clientX = (ev.touches && ev.touches[0]) ? ev.touches[0].clientX : ev.clientX;
        var clientY = (ev.touches && ev.touches[0]) ? ev.touches[0].clientY : ev.clientY;
        var scaleX = canvas.width / Math.max(1, rect.width);
        var scaleY = canvas.height / Math.max(1, rect.height);
        return {
            x: Math.max(0, Math.min(canvas.width, (clientX - rect.left) * scaleX)),
            y: Math.max(0, Math.min(canvas.height, (clientY - rect.top) * scaleY)),
            clientX: clientX,
            clientY: clientY
        };
    }

    function _renderizarCajaRecorte() {
        var box = document.getElementById('pcmon-ed-crop-box');
        var canvas = document.getElementById('pcmon-ed-canvas');
        if (!box || !canvas || !ED_STATE.cropRect) {
            if (box) box.style.display = 'none';
            return;
        }
        var r = ED_STATE.cropRect;
        var x = Math.min(r.x1, r.x2);
        var y = Math.min(r.y1, r.y2);
        var w = Math.abs(r.x2 - r.x1);
        var h = Math.abs(r.y2 - r.y1);
        if (w < 4 || h < 4) {
            box.style.display = 'none';
            return;
        }
        box.style.display = 'block';
        box.style.left = ((x / canvas.width) * 100) + '%';
        box.style.top = ((y / canvas.height) * 100) + '%';
        box.style.width = ((w / canvas.width) * 100) + '%';
        box.style.height = ((h / canvas.height) * 100) + '%';
    }

    function _enlazarEventosCanvas() {
        var stage = document.getElementById('pcmon-ed-stage');
        var canvas = document.getElementById('pcmon-ed-canvas');
        if (!stage || !canvas) return;

        function onDown(ev) {
            if (!ED_STATE.abierto) return;
            var pt = _obtenerCoordCanvas(ev);
            if (ED_STATE.herramienta === 'pan') {
                ED_STATE.moviendo = true;
                ED_STATE.panStart = { x: pt.clientX - ED_STATE.panX, y: pt.clientY - ED_STATE.panY };
            } else if (ED_STATE.herramienta === 'draw') {
                if (ev.target !== canvas) return;
                ev.preventDefault();
                _guardarEstadoUndo();
                ED_STATE.dibujando = true;
                ED_STATE.lastPt = pt;
                var ctx = canvas.getContext('2d');
                ctx.beginPath();
                ctx.fillStyle = ED_STATE.color;
                ctx.arc(pt.x, pt.y, Math.max(1.5, ED_STATE.grosor / 2), 0, Math.PI * 2);
                ctx.fill();
            } else if (ED_STATE.herramienta === 'crop') {
                if (ev.target !== canvas) return;
                ev.preventDefault();
                ED_STATE.recortando = true;
                ED_STATE.cropRect = { x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
                _renderizarCajaRecorte();
            }
        }

        function onMove(ev) {
            if (!ED_STATE.abierto) return;
            if (!ED_STATE.moviendo && !ED_STATE.dibujando && !ED_STATE.recortando) return;
            ev.preventDefault();
            var pt = _obtenerCoordCanvas(ev);
            if (ED_STATE.moviendo && ED_STATE.panStart) {
                ED_STATE.panX = pt.clientX - ED_STATE.panStart.x;
                ED_STATE.panY = pt.clientY - ED_STATE.panStart.y;
                _aplicarTransformVista();
            } else if (ED_STATE.dibujando && ED_STATE.lastPt) {
                var ctx = canvas.getContext('2d');
                ctx.beginPath();
                ctx.strokeStyle = ED_STATE.color;
                ctx.lineWidth = ED_STATE.grosor;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.moveTo(ED_STATE.lastPt.x, ED_STATE.lastPt.y);
                ctx.lineTo(pt.x, pt.y);
                ctx.stroke();
                ED_STATE.lastPt = pt;
            } else if (ED_STATE.recortando && ED_STATE.cropRect) {
                ED_STATE.cropRect.x2 = pt.x;
                ED_STATE.cropRect.y2 = pt.y;
                _renderizarCajaRecorte();
            }
        }

        function onUp() {
            ED_STATE.moviendo = false;
            ED_STATE.dibujando = false;
            ED_STATE.recortando = false;
            ED_STATE.lastPt = null;
        }

        stage.addEventListener('mousedown', onDown);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        stage.addEventListener('touchstart', onDown, { passive: false });
        stage.addEventListener('touchmove', onMove, { passive: false });
        stage.addEventListener('touchend', onUp);
    }

    function abrirEditorCapturaPC() {
        var cap = MON_STATE.ultima;
        if (!cap || !cap.imageDataUrl) return;
        var modal = _asegurarModalEditor();
        var canvas = document.getElementById('pcmon-ed-canvas');
        var img = new Image();
        img.onload = function () {
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            var ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            ED_STATE.abierto = true;
            ED_STATE.zoom = 1;
            ED_STATE.panX = 0;
            ED_STATE.panY = 0;
            ED_STATE.cropRect = null;
            ED_STATE.undoStack = [];
            setHerramientaEditor('pan');
            _renderizarCajaRecorte();
            _aplicarTransformVista();
            modal.style.display = 'flex';
        };
        img.src = cap.imageDataUrl;
    }

    function cerrarEditorCapturaPC() {
        var modal = document.getElementById('modal-editor-captura-pc');
        if (modal) modal.style.display = 'none';
        ED_STATE.abierto = false;
        ED_STATE.cropRect = null;
    }

    function setHerramientaEditor(tool) {
        ED_STATE.herramienta = tool;
        if (tool !== 'crop') {
            ED_STATE.cropRect = null;
            _renderizarCajaRecorte();
        }
        document.querySelectorAll('.pcmon-ed-tool').forEach(function (el) {
            el.classList.toggle('is-active', el.getAttribute('data-tool') === tool);
        });
        var dOpt = document.getElementById('pcmon-ed-draw-opts');
        var cOpt = document.getElementById('pcmon-ed-crop-opts');
        if (dOpt) dOpt.style.display = (tool === 'draw') ? 'flex' : 'none';
        if (cOpt) cOpt.style.display = (tool === 'crop') ? 'flex' : 'none';
    }

    function ajustarZoomEditor(delta) {
        ED_STATE.zoom = Math.max(0.5, Math.min(3.5, Math.round((ED_STATE.zoom + delta) * 100) / 100));
        _aplicarTransformVista();
    }

    function resetVistaEditor() {
        ED_STATE.zoom = 1;
        ED_STATE.panX = 0;
        ED_STATE.panY = 0;
        _aplicarTransformVista();
    }

    function setColorEditor(hex) {
        ED_STATE.color = hex;
        document.querySelectorAll('.pcmon-swatch').forEach(function (el) {
            el.classList.toggle('is-active', el.getAttribute('data-color') === hex);
        });
    }

    function ciclarGrosorEditor() {
        var btn = document.getElementById('pcmon-ed-size-btn');
        if (ED_STATE.grosor <= 3) {
            ED_STATE.grosor = 6;
            if (btn) btn.textContent = 'Grosor: M';
        } else if (ED_STATE.grosor <= 7) {
            ED_STATE.grosor = 12;
            if (btn) btn.textContent = 'Grosor: G';
        } else {
            ED_STATE.grosor = 3;
            if (btn) btn.textContent = 'Grosor: S';
        }
    }

    function aplicarRecorteEditor() {
        var canvas = document.getElementById('pcmon-ed-canvas');
        var r = ED_STATE.cropRect;
        if (!canvas || !r) return;
        var x = Math.round(Math.min(r.x1, r.x2));
        var y = Math.round(Math.min(r.y1, r.y2));
        var w = Math.round(Math.abs(r.x2 - r.x1));
        var h = Math.round(Math.abs(r.y2 - r.y1));
        if (w < 16 || h < 16) return;

        _guardarEstadoUndo();
        var tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        tmp.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, w, h);

        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(tmp, 0, 0);
        ED_STATE.cropRect = null;
        _renderizarCajaRecorte();
        resetVistaEditor();
        setHerramientaEditor('pan');
    }

    function deshacerEditor() {
        if (!ED_STATE.undoStack.length) return;
        var prevUrl = ED_STATE.undoStack.pop();
        var canvas = document.getElementById('pcmon-ed-canvas');
        if (!canvas || !prevUrl) return;
        var img = new Image();
        img.onload = function () {
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            canvas.getContext('2d').drawImage(img, 0, 0);
        };
        img.src = prevUrl;
    }

    function guardarImagenEditada() {
        var canvas = document.getElementById('pcmon-ed-canvas');
        if (!canvas) return;
        var dataUrl = canvas.toDataURL('image/png');
        if (MON_STATE.ultima) {
            MON_STATE.ultima = Object.assign({}, MON_STATE.ultima, {
                imageDataUrl: dataUrl,
                width: canvas.width,
                height: canvas.height
            });
            renderizarPanelMonitoreoPC();
        }
        descargarCapturaDirecta(dataUrl);
    }

    // =========================================================================
    // SELECTOR DE PROYECTOS Y CONVERSACIONES REALES DE ANTIGRAVITY (EN VIVO)
    // =========================================================================
    var AG_PROJ_STATE = {
        agProyectos: [], // [{ name, conversations: [{ title, age }] }]
        proyectosFallback: [],
        activo: '',
        convActiva: '',
        cambiando: false,
        statusMsg: '',
        cargado: false
    };

    function _limpiarEtiquetaAG(raw) {
        var s = String(raw || '').trim();
        if (!s) return '';
        if (/^[^,]+,\s*\d+\s+turns?$/i.test(s)) return '';
        s = s.replace(/^.*?,\s*\d+\s+turns?\s+/i, '');
        s = s.replace(/(lun|mar|mi[eé]|jue|vie|s[aá]b|dom)\.?,?\s+\d{1,2}\s+[a-z]{3}\.?[\s\S]*?\b\d+\s+turns?\b/gi, ' ');
        s = s.replace(/\b(Project options|New Conversation in Project|Archive conversation|More options|Create New Project|Customize Sidebar|Scroll turns up|Scroll turns down|Turn \d+ of \d+)\b/gi, ' ');
        s = s.replace(/\s{2,}/g, ' ').trim();
        return s;
    }

    var _AG_NOISE_PROJS = { plugins: 1, automations: 1, settings: 1, projects: 1, 'new conversation': 1 };

    function _fmtEdadAG(age) {
        var a = String(age || '').trim().toLowerCase();
        if (!a) return '';
        if (a === 'now') return 'ahora';
        var m = a.match(/^(\d+)\s*(s|m|h|d|w|mo|y)$/);
        if (!m) return age;
        var n = Number(m[1]);
        var u = m[2];
        if (u === 's') return n + 's';
        if (u === 'm') return n + ' min';
        if (u === 'h') return n + ' h';
        if (u === 'd') return n === 1 ? '1 día' : (n + ' días');
        if (u === 'w') return n === 1 ? '1 sem' : (n + ' sem');
        if (u === 'mo') return n === 1 ? '1 mes' : (n + ' meses');
        if (u === 'y') return n === 1 ? '1 año' : (n + ' años');
        return age;
    }

    function _sanearProyectosAG(lista) {
        if (!Array.isArray(lista)) return [];
        var out = [];
        lista.forEach(function (p) {
            if (!p) return;
            var pNom = _limpiarEtiquetaAG(p.name);
            if (!pNom || _AG_NOISE_PROJS[pNom.toLowerCase()]) return;
            var convs = [];
            (Array.isArray(p.conversations) ? p.conversations : []).forEach(function (c) {
                if (!c) return;
                var cTit = _limpiarEtiquetaAG(c.title);
                if (!cTit || cTit.length < 2 || /\b\d+\s+turns?\b/i.test(cTit)) return;
                convs.push({ title: cTit, age: String(c.age || '').trim() });
            });
            out.push({ name: pNom, conversations: convs });
        });
        return out;
    }

    async function cargarProyectosAG(silencioso) {
        try {
            var resp = await fetch(FS_BASE + '/_code_workspace?t=' + Date.now(), { cache: 'no-store' });
            if (!resp.ok) return;
            var doc = await resp.json();
            var f = doc && doc.fields;
            if (!f) return;

            var rawAg = String(_fsDecode(f.agProjectsJson) || '[]');
            var parsedAg = [];
            try { parsedAg = JSON.parse(rawAg); } catch (e) { parsedAg = []; }
            AG_PROJ_STATE.agProyectos = _sanearProyectosAG(parsedAg);

            var rawProjs = String(_fsDecode(f.projectsJson) || '[]');
            var parsed = [];
            try { parsed = JSON.parse(rawProjs); } catch (e2) { parsed = []; }
            AG_PROJ_STATE.proyectosFallback = Array.isArray(parsed) ? parsed : [];

            AG_PROJ_STATE.activo = String(_fsDecode(f.activeProject) || AG_PROJ_STATE.activo || '');
            AG_PROJ_STATE.convActiva = String(_fsDecode(f.activeConversation) || AG_PROJ_STATE.convActiva || '');
            var msg = String(_fsDecode(f.statusMessage) || '');
            if (msg && AG_PROJ_STATE.cambiando) {
                AG_PROJ_STATE.statusMsg = msg;
                AG_PROJ_STATE.cambiando = false;
            }
            AG_PROJ_STATE.cargado = true;
            renderizarSelectorProyectosAG();
        } catch (e) {
            if (!silencioso) renderizarSelectorProyectosAG();
        }
    }

    async function sincronizarSidebarAG() {
        var reqId = 'sb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        AG_PROJ_STATE.statusMsg = 'Leyendo barra izquierda de Antigravity...';
        renderizarSelectorProyectosAG();
        try {
            if (global.MonarcaMQTT && typeof global.MonarcaMQTT.enviarComando === 'function') {
                global.MonarcaMQTT.enviarComando('sync_ag_sidebar', { requestId: reqId });
            }
        } catch (e) {}
        try {
            await fetch(FS_BASE + '/_cmd_code', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fields: {
                        action: { stringValue: 'sync_ag_sidebar' },
                        requestId: { stringValue: reqId },
                        requestedAt: { integerValue: String(Date.now()) }
                    }
                })
            });
        } catch (e2) {}
        setTimeout(function () { cargarProyectosAG(true); }, 1800);
        setTimeout(function () { cargarProyectosAG(true); }, 4200);
    }

    async function cambiarProyectoAG(nombre, convTitle) {
        var clean = String(nombre || '').trim();
        var cleanConv = String(convTitle || '').trim();
        if ((!clean && !cleanConv) || AG_PROJ_STATE.cambiando) return;
        var reqId = 'sw_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        AG_PROJ_STATE.cambiando = true;
        AG_PROJ_STATE.statusMsg = 'Moviendo cursor a "' + (cleanConv || clean) + '" en Antigravity...';
        renderizarSelectorProyectosAG();

        var sentMqtt = false;
        try {
            if (global.MonarcaMQTT && typeof global.MonarcaMQTT.enviarComando === 'function') {
                sentMqtt = Boolean(global.MonarcaMQTT.enviarComando('switch_ag_conversation', {
                    project: clean,
                    conversationTitle: cleanConv,
                    requestId: reqId
                }));
            }
        } catch (e) {}

        try {
            await fetch(FS_BASE + '/_cmd_code', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fields: {
                        action: { stringValue: 'switch_ag_conversation' },
                        project: { stringValue: clean },
                        conversationTitle: { stringValue: cleanConv },
                        requestId: { stringValue: reqId },
                        requestedAt: { integerValue: String(Date.now()) },
                        source: { stringValue: sentMqtt ? 'mqtt+fs' : 'fs' }
                    }
                })
            });
        } catch (e2) {}

        var tries = 0;
        var t = setInterval(function () {
            tries++;
            cargarProyectosAG(true);
            if (!AG_PROJ_STATE.cambiando || tries >= 10) {
                clearInterval(t);
                if (AG_PROJ_STATE.cambiando) {
                    AG_PROJ_STATE.cambiando = false;
                    if (clean) AG_PROJ_STATE.activo = clean;
                    if (cleanConv) AG_PROJ_STATE.convActiva = cleanConv;
                    AG_PROJ_STATE.statusMsg = 'Selección enviada a Antigravity.';
                    renderizarSelectorProyectosAG();
                }
            }
        }, 1200);
    }

    function seleccionarProyectoDropdownAG(nombre) {
        AG_PROJ_STATE.proyectoSeleccionado = String(nombre || '').trim();
        renderizarSelectorProyectosAG();
    }

    function toggleFormNuevoProyectoAG(modo) {
        if (modo) {
            AG_PROJ_STATE.modoNuevo = modo;
            AG_PROJ_STATE.mostrarFormNuevo = true;
        } else {
            AG_PROJ_STATE.mostrarFormNuevo = !AG_PROJ_STATE.mostrarFormNuevo;
            if (!AG_PROJ_STATE.modoNuevo) AG_PROJ_STATE.modoNuevo = 'nueva';
        }
        renderizarSelectorProyectosAG();
        if (AG_PROJ_STATE.mostrarFormNuevo && AG_PROJ_STATE.modoNuevo === 'nueva') {
            setTimeout(function () {
                var inp = document.getElementById('ag-new-folder-inp');
                if (inp) inp.focus();
            }, 40);
        }
    }

    async function confirmarCrearProyectoAG() {
        var esNueva = (AG_PROJ_STATE.modoNuevo !== 'existente');
        var folderName = '';
        if (esNueva) {
            var inp = document.getElementById('ag-new-folder-inp');
            folderName = inp ? String(inp.value || '').trim() : '';
        } else {
            var sel = document.getElementById('ag-existing-folder-sel');
            folderName = sel ? String(sel.value || '').trim() : '';
        }
        if (!folderName) return;

        var reqId = 'agp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        AG_PROJ_STATE.mostrarFormNuevo = false;
        AG_PROJ_STATE.cambiando = true;
        AG_PROJ_STATE.statusMsg = (esNueva ? 'Creando carpeta y proyecto "' : 'Agregando carpeta "') + folderName + '" en Antigravity...';
        renderizarSelectorProyectosAG();

        try {
            if (global.MonarcaMQTT && typeof global.MonarcaMQTT.enviarComando === 'function') {
                global.MonarcaMQTT.enviarComando('create_ag_project', {
                    folderName: folderName,
                    isNewFolder: esNueva,
                    requestId: reqId
                });
            }
        } catch (e) {}

        try {
            await fetch(FS_BASE + '/_cmd_code', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fields: {
                        action: { stringValue: 'create_ag_project' },
                        folderName: { stringValue: folderName },
                        isNewFolder: { booleanValue: esNueva },
                        requestId: { stringValue: reqId },
                        requestedAt: { integerValue: String(Date.now()) }
                    }
                })
            });
        } catch (e2) {}

        var tries = 0;
        var t = setInterval(function () {
            tries++;
            cargarProyectosAG(true);
            if (!AG_PROJ_STATE.cambiando || tries >= 12) {
                clearInterval(t);
                if (AG_PROJ_STATE.cambiando) {
                    AG_PROJ_STATE.cambiando = false;
                    AG_PROJ_STATE.statusMsg = 'Proyecto "' + folderName + '" solicitado en Antigravity.';
                    renderizarSelectorProyectosAG();
                }
            }
        }, 1500);
    }

    function renderizarSelectorProyectosAG() {
        var root = document.getElementById('contenedor-ag-proyectos-root');
        if (!root) return;
        var agProjs = AG_PROJ_STATE.agProyectos || [];
        var desktopFolders = AG_PROJ_STATE.proyectosFallback || [];
        var activo = AG_PROJ_STATE.activo || '';
        var convActiva = AG_PROJ_STATE.convActiva || '';

        // Determinar proyecto seleccionado en el desplegable
        var selProj = AG_PROJ_STATE.proyectoSeleccionado || '';
        if (!selProj && agProjs.length) {
            var matchActivo = agProjs.find(function (p) { return p && p.name && activo && p.name.toLowerCase() === activo.toLowerCase(); });
            selProj = (matchActivo && matchActivo.name) || (agProjs[0] && agProjs[0].name) || '';
            AG_PROJ_STATE.proyectoSeleccionado = selProj;
        }

        var projObj = agProjs.find(function (p) { return p && p.name && p.name.toLowerCase() === selProj.toLowerCase(); }) || agProjs[0] || null;

        var formNuevoHtml = '';
        if (AG_PROJ_STATE.mostrarFormNuevo) {
            var modoN = AG_PROJ_STATE.modoNuevo || 'nueva';
            var folderOpts = desktopFolders.map(function (f) {
                var fn = String((f && f.name) || f || '').trim();
                return fn ? '<option value="' + _esc(fn) + '">' + _esc(fn) + '</option>' : '';
            }).join('');

            formNuevoHtml =
                '<div class="ag-newproj-box">' +
                    '<div class="ag-newproj-tabs">' +
                        '<button type="button" class="ag-newproj-tab' + (modoN === 'nueva' ? ' is-active' : '') + '" onclick="PCMonitoreo.nuevoProyecto(\'nueva\')">Nueva carpeta</button>' +
                        '<button type="button" class="ag-newproj-tab' + (modoN === 'existente' ? ' is-active' : '') + '" onclick="PCMonitoreo.nuevoProyecto(\'existente\')">Carpeta existente</button>' +
                    '</div>' +
                    (modoN === 'nueva'
                        ? '<input type="text" id="ag-new-folder-inp" class="ag-newproj-input" placeholder="Nombre de la nueva carpeta (ej. TiendaWeb)">'
                        : (folderOpts
                            ? '<select id="ag-existing-folder-sel" class="ag-proj-select" style="width:100%;">' + folderOpts + '</select>'
                            : '<div class="ag-proj-empty">Sin carpetas detectadas en Escritorio. Pulsa ↻ primero.</div>')) +
                    '<div class="ag-newproj-actions">' +
                        '<button type="button" class="onyx-ep-ghost-btn" onclick="PCMonitoreo.nuevoProyecto()">Cancelar</button>' +
                        '<button type="button" class="onyx-ep-primary-btn" onclick="PCMonitoreo.confirmarNuevoProyecto()">Crear en Antigravity</button>' +
                    '</div>' +
                '</div>';
        }

        var bodyHtml = '';
        if (agProjs.length && projObj) {
            var optionsHtml = agProjs.map(function (p) {
                var pNom = String((p && p.name) || '').trim();
                var cnt = Array.isArray(p.conversations) ? p.conversations.length : 0;
                var sel = (pNom.toLowerCase() === projObj.name.toLowerCase()) ? ' selected' : '';
                return '<option value="' + _esc(pNom) + '"' + sel + '>' + _esc(pNom) + (cnt ? (' (' + cnt + ')') : '') + '</option>';
            }).join('');

            var convs = Array.isArray(projObj.conversations) ? projObj.conversations : [];
            var pEsc = _esc(projObj.name).replace(/'/g, '&#39;');

            var convsHtml = convs.length
                ? convs.map(function (c) {
                    var cTitle = String((c && c.title) || '').trim();
                    if (!cTitle) return '';
                    var cAge = _fmtEdadAG(c && c.age);
                    var cEsc = _esc(cTitle).replace(/'/g, '&#39;');
                    var baseC = cTitle.replace(/\.+$/, '').toLowerCase();
                    var isConvOn = convActiva && (
                        convActiva.toLowerCase().indexOf(baseC) === 0 ||
                        baseC.indexOf(convActiva.toLowerCase()) === 0
                    );
                    return '<button type="button" class="ag-conv-row' + (isConvOn ? ' is-active' : '') + '" ' +
                        (AG_PROJ_STATE.cambiando ? 'disabled ' : '') +
                        'onclick="PCMonitoreo.cambiarProyecto(\'' + pEsc + '\', \'' + cEsc + '\')">' +
                        '<span class="ag-conv-title">' + _esc(cTitle) + '</span>' +
                        (cAge ? '<span class="ag-conv-age">' + _esc(cAge) + '</span>' : '') +
                    '</button>';
                }).join('')
                : '<div class="ag-proj-empty" style="padding:8px 4px;">Sin conversaciones abiertas en ' + _esc(projObj.name) + '.</div>';

            bodyHtml =
                '<div class="ag-proj-select-row">' +
                    '<select class="ag-proj-select" onchange="PCMonitoreo.seleccionarProyecto(this.value)" aria-label="Proyecto de Antigravity">' +
                        optionsHtml +
                    '</select>' +
                    '<button type="button" class="onyx-ep-ghost-btn" onclick="PCMonitoreo.nuevoProyecto()" title="Crear nuevo proyecto en Antigravity">+ Nuevo</button>' +
                '</div>' +
                formNuevoHtml +
                '<div class="ag-conv-list-clean">' + convsHtml + '</div>';
        } else {
            bodyHtml = formNuevoHtml + '<div class="ag-proj-empty">Reinicia Auto-PC y pulsa ↻ para sincronizar tus proyectos y conversaciones de Antigravity.</div>';
        }

        root.innerHTML =
            '<div class="ag-proj-card">' +
                '<div class="ag-proj-head">' +
                    '<div>' +
                        '<div class="ag-proj-title">Antigravity · Proyectos</div>' +
                        '<div class="ag-proj-sub">' + _esc(AG_PROJ_STATE.statusMsg || (activo ? ('Activo: ' + activo) : 'Elige un proyecto y toca una conversación')) + '</div>' +
                    '</div>' +
                    '<button type="button" class="onyx-ep-ghost-btn" onclick="PCMonitoreo.sincronizarSidebar()" title="Escanear barra de Antigravity ahora">↻</button>' +
                '</div>' +
                bodyHtml +
            '</div>';
    }

    // =========================================================================
    // CMD REMOTO EN AUTO-PC (v12.94)
    // - Abre/restaura la ventana CMD al entrar a la pestaña CMD
    // - La minimiza automáticamente al salir de la pestaña CMD o de la app PC
    // - Permite ejecutar comandos puntuales (en consola Emily o directo en la ventana CMD)
    // =========================================================================
    var DOC_CMD_OUT = '_cmd_terminal_out';
    var CMD_CWD_DESKTOP = '__DESKTOP__';
    var CMD_STATE = {
        abiertoEnPC: false,
        ejecutando: false,
        modo: 'capture', // 'capture' (ver salida aquí) | 'window' (escribir directo en ventana CMD)
        cwdProject: CMD_CWD_DESKTOP,
        statusMsg: 'Al abrir esta pestaña se muestra CMD en tu PC; al salir se minimiza.',
        lastReqId: '',
        pollTimer: null,
        historial: [] // { command, output, exitCode, mode, ok, ts }
    };

    function _enviarOrdenCMD(payload) {
        var reqId = 'cmd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        var act = String((payload && payload.action) || '');
        var proj = String((payload && payload.project) || '');
        var cmdStr = String((payload && payload.command) || '');
        var modeStr = String((payload && payload.mode) || 'capture');
        CMD_STATE.lastReqId = reqId;
        var enviadoMqtt = false;
        try {
            if (global.MonarcaMQTT && typeof global.MonarcaMQTT.enviarComando === 'function') {
                enviadoMqtt = Boolean(global.MonarcaMQTT.enviarComando(act, {
                    project: proj,
                    command: cmdStr,
                    mode: modeStr,
                    requestId: reqId
                }));
            }
        } catch (e) {}

        var fsFields = {
            action: { stringValue: act },
            project: { stringValue: proj },
            command: { stringValue: cmdStr },
            mode: { stringValue: modeStr },
            requestId: { stringValue: reqId },
            requestedAt: { integerValue: String(Date.now()) },
            source: { stringValue: enviadoMqtt ? 'mqtt+fs' : 'fs' }
        };
        fetch(FS_BASE + '/_cmd_code', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fields: fsFields })
        }).catch(function () {});

        return { reqId: reqId, enviadoMqtt: enviadoMqtt };
    }

    function _detenerPollCMD() {
        if (CMD_STATE.pollTimer) {
            clearInterval(CMD_STATE.pollTimer);
            CMD_STATE.pollTimer = null;
        }
    }

    function _aplicarResultadoCMD(res) {
        if (!res || typeof res !== 'object') return;
        var reqId = String(res.requestId || '');
        if (reqId && CMD_STATE.lastReqId && reqId !== CMD_STATE.lastReqId && res.action === 'cmd_exec') {
            return;
        }
        var act = String(res.action || '');
        if (act === 'cmd_open') {
            CMD_STATE.abiertoEnPC = !!res.ok;
            CMD_STATE.statusMsg = String(res.output || (res.ok ? 'CMD visible en PC.' : 'No se pudo abrir CMD.'));
            renderizarPanelCmdPC();
            return;
        }
        if (act === 'cmd_minimize') {
            CMD_STATE.abiertoEnPC = false;
            CMD_STATE.statusMsg = String(res.output || 'CMD minimizado en PC.');
            renderizarPanelCmdPC();
            return;
        }
        if (act === 'cmd_close') {
            CMD_STATE.abiertoEnPC = false;
            CMD_STATE.statusMsg = String(res.output || 'CMD cerrado en PC.');
            renderizarPanelCmdPC();
            return;
        }
        if (act === 'cmd_exec') {
            _detenerPollCMD();
            CMD_STATE.ejecutando = false;
            var yaExiste = reqId && CMD_STATE.historial.some(function (h) { return h.reqId === reqId; });
            if (!yaExiste) {
                CMD_STATE.historial.push({
                    reqId: reqId,
                    command: String(res.command || ''),
                    cwd: String(res.cwd || ''),
                    mode: String(res.mode || 'capture'),
                    ok: !!res.ok,
                    exitCode: Number(res.exitCode || 0),
                    output: String(res.output || res.error || '(Sin salida)'),
                    ts: Date.now()
                });
                if (CMD_STATE.historial.length > 30) {
                    CMD_STATE.historial = CMD_STATE.historial.slice(-30);
                }
            }
            CMD_STATE.statusMsg = res.ok
                ? ('Listo (exit ' + Number(res.exitCode || 0) + ')')
                : ('Error: ' + String(res.error || ('exit ' + Number(res.exitCode || -1))));
            renderizarPanelCmdPC();
            setTimeout(function () {
                var box = document.getElementById('pc-cmd-console-out');
                if (box) box.scrollTop = box.scrollHeight;
            }, 30);
        }
    }

    async function _leerSalidaCMDFirestore(reqIdEsperado) {
        try {
            var resp = await fetch(FS_BASE + '/' + DOC_CMD_OUT + '?t=' + Date.now(), { cache: 'no-store' });
            if (!resp.ok) return false;
            var doc = await resp.json();
            var f = doc && doc.fields;
            if (!f) return false;
            var rid = String(_fsDecode(f.requestId) || '');
            if (reqIdEsperado && rid !== reqIdEsperado) return false;
            _aplicarResultadoCMD({
                ok: !!_fsDecode(f.ok),
                action: String(_fsDecode(f.action) || 'cmd_exec'),
                command: String(_fsDecode(f.command) || ''),
                cwd: String(_fsDecode(f.cwd) || ''),
                mode: String(_fsDecode(f.mode) || 'capture'),
                exitCode: Number(_fsDecode(f.exitCode) || 0),
                output: String(_fsDecode(f.output) || ''),
                error: String(_fsDecode(f.error) || ''),
                windowOpen: !!_fsDecode(f.windowOpen),
                requestId: rid
            });
            return true;
        } catch (e) {
            return false;
        }
    }

    function alEntrarCMD() {
        var proj = CMD_STATE.cwdProject || CMD_CWD_DESKTOP;
        CMD_STATE.abiertoEnPC = true;
        CMD_STATE.statusMsg = 'Abriendo ventana CMD en tu PC...';
        renderizarPanelCmdPC();
        _enviarOrdenCMD({ action: 'cmd_open', project: proj });
    }

    function alSalirCMD() {
        if (!CMD_STATE.abiertoEnPC) return;
        CMD_STATE.abiertoEnPC = false;
        CMD_STATE.statusMsg = 'CMD minimizado en tu PC.';
        _enviarOrdenCMD({ action: 'cmd_minimize', project: '' });
    }

    function cerrarVentanaCMD() {
        CMD_STATE.abiertoEnPC = false;
        CMD_STATE.statusMsg = 'Cerrando ventana CMD en tu PC...';
        renderizarPanelCmdPC();
        _enviarOrdenCMD({ action: 'cmd_close', project: '' });
    }

    function setModoCMD(m) {
        CMD_STATE.modo = (m === 'window') ? 'window' : 'capture';
        renderizarPanelCmdPC();
    }

    function setCwdCMD(proj) {
        var val = String(proj || '').trim();
        CMD_STATE.cwdProject = val || CMD_CWD_DESKTOP;
        CMD_STATE.statusMsg = 'Carpeta CMD: ' + (CMD_STATE.cwdProject === CMD_CWD_DESKTOP ? 'Escritorio (general)' : CMD_STATE.cwdProject);
        renderizarPanelCmdPC();
    }

    function limpiarConsolaCMD() {
        CMD_STATE.historial = [];
        renderizarPanelCmdPC();
    }

    function ejecutarComandoCMD(cmdDirecto) {
        var inp = document.getElementById('pc-cmd-input');
        var raw = (typeof cmdDirecto === 'string' && cmdDirecto.trim())
            ? cmdDirecto.trim()
            : (inp ? String(inp.value || '').trim() : '');
        if (!raw || CMD_STATE.ejecutando) return;
        if (inp) inp.value = '';

        var proj = CMD_STATE.cwdProject || CMD_CWD_DESKTOP;
        CMD_STATE.ejecutando = true;
        CMD_STATE.statusMsg = 'Ejecutando "' + raw.slice(0, 42) + '"...';
        renderizarPanelCmdPC();

        var sent = _enviarOrdenCMD({
            action: 'cmd_exec',
            command: raw,
            project: proj,
            mode: CMD_STATE.modo
        });

        _detenerPollCMD();
        var tries = 0;
        CMD_STATE.pollTimer = setInterval(function () {
            tries++;
            _leerSalidaCMDFirestore(sent.reqId).then(function (ok) {
                if (ok || tries >= 18) {
                    _detenerPollCMD();
                    if (CMD_STATE.ejecutando) {
                        CMD_STATE.ejecutando = false;
                        CMD_STATE.statusMsg = 'Sin respuesta del PC (verifica que Auto-PC esté abierto).';
                        renderizarPanelCmdPC();
                    }
                }
            });
        }, 1500);
    }

    function renderizarPanelCmdPC() {
        var root = document.getElementById('contenedor-pc-cmd-root');
        if (!root) return;

        var carpetas = AG_PROJ_STATE.proyectosFallback || [];
        var cwdSel = CMD_STATE.cwdProject || CMD_CWD_DESKTOP;
        var optsHtml = '<option value="' + CMD_CWD_DESKTOP + '"' + (cwdSel === CMD_CWD_DESKTOP ? ' selected' : '') + '>Escritorio (general)</option>' +
            carpetas.map(function (f) {
                var n = String(f.name || '').trim();
                if (!n) return '';
                return '<option value="' + _esc(n) + '"' + (n === cwdSel ? ' selected' : '') + '>' + _esc(n) + '</option>';
            }).join('');

        var logsHtml = '';
        if (!CMD_STATE.historial.length) {
            logsHtml = '<div class="pc-cmd-empty">Escribe un comando abajo (ej. <code>dir</code>, <code>git status</code>, <code>ipconfig</code>) o toca un acceso rápido.</div>';
        } else {
            logsHtml = CMD_STATE.historial.map(function (h) {
                return '<div class="pc-cmd-entry">' +
                    '<div class="pc-cmd-entry-cmd">' +
                        '<span class="pc-cmd-prompt">&gt;</span> ' + _esc(h.command) +
                        '<span class="pc-cmd-badge ' + (h.ok ? 'is-ok' : 'is-err') + '">' + (h.mode === 'window' ? 'CMD' : ('exit ' + h.exitCode)) + '</span>' +
                    '</div>' +
                    '<pre class="pc-cmd-entry-out">' + _esc(h.output) + '</pre>' +
                '</div>';
            }).join('');
        }

        root.innerHTML =
            '<div class="pc-cmd-card">' +
                '<div class="pc-cmd-head">' +
                    '<div>' +
                        '<div class="ag-proj-title">CMD · Terminal Remota</div>' +
                        '<div class="ag-proj-sub">' + _esc(CMD_STATE.statusMsg) + '</div>' +
                    '</div>' +
                    '<div class="pc-cmd-head-actions">' +
                        '<button type="button" class="onyx-ep-ghost-btn" onclick="PCCmd.alEntrar()" title="Mostrar CMD en PC">Mostrar</button>' +
                        '<button type="button" class="onyx-ep-ghost-btn" onclick="PCCmd.minimizar()" title="Minimizar CMD en PC">Minimizar</button>' +
                        '<button type="button" class="onyx-ep-ghost-btn" onclick="PCCmd.cerrar()" title="Cerrar ventana CMD">Cerrar</button>' +
                    '</div>' +
                '</div>' +

                '<div class="pc-cmd-toolbar">' +
                    '<select class="ag-proj-select pc-cmd-cwd-select" onchange="PCCmd.setCwd(this.value)" title="Carpeta de trabajo">' + optsHtml + '</select>' +
                    '<div class="pc-cmd-mode-group">' +
                        '<button type="button" class="ag-newproj-tab ' + (CMD_STATE.modo === 'capture' ? 'is-active' : '') + '" onclick="PCCmd.setModo(\'capture\')">Ver aquí</button>' +
                        '<button type="button" class="ag-newproj-tab ' + (CMD_STATE.modo === 'window' ? 'is-active' : '') + '" onclick="PCCmd.setModo(\'window\')">Ventana CMD</button>' +
                    '</div>' +
                '</div>' +

                '<div class="pc-cmd-quick-row">' +
                    '<button type="button" class="pc-cmd-chip" onclick="PCCmd.ejecutar(\'dir\')">dir</button>' +
                    '<button type="button" class="pc-cmd-chip" onclick="PCCmd.ejecutar(\'git status\')">git status</button>' +
                    '<button type="button" class="pc-cmd-chip" onclick="PCCmd.ejecutar(\'ipconfig\')">ipconfig</button>' +
                    '<button type="button" class="pc-cmd-chip" onclick="PCCmd.ejecutar(\'python --version\')">python --version</button>' +
                    '<button type="button" class="pc-cmd-chip" onclick="PCCmd.limpiar()">Limpiar</button>' +
                '</div>' +

                '<div id="pc-cmd-console-out" class="pc-cmd-console">' + logsHtml + '</div>' +

                '<div class="pc-cmd-input-row">' +
                    '<input id="pc-cmd-input" class="ag-newproj-input pc-cmd-input" type="text" placeholder="Escribe un comando CMD..." onkeydown="if(event.key===\'Enter\'){event.preventDefault();PCCmd.ejecutar();}">' +
                    '<button type="button" class="onyx-ep-primary-btn" ' + (CMD_STATE.ejecutando ? 'disabled ' : '') + 'onclick="PCCmd.ejecutar()">' + (CMD_STATE.ejecutando ? '...' : 'Ejecutar') + '</button>' +
                '</div>' +
            '</div>';
    }

    // Escuchar eventos MQTT de captura completada, proyectos o terminal CMD en tiempo real
    global.addEventListener('monarca-mqtt-event', function (ev) {
        var d = ev && ev.detail;
        if (d && d.type === 'screen_captured') {
            leerUltimaCapturaRemota(true);
        } else if (d && d.type === 'code_workspace_updated') {
            cargarProyectosAG(true);
        } else if (d && d.type === 'cmd_terminal_event') {
            _aplicarResultadoCMD(d.payload || d);
        }
    });

    // =========================================================================
    // AUTO-PC GUARDIÁN REMOTO (Abrir / Reiniciar / Cerrar Auto-PC aunque esté cerrado)
    // =========================================================================
    var DOC_GUARDIAN_CMD = '_cmd_guardian';
    var DOC_GUARDIAN_STATUS = '_guardian_status';
    var GUARDIAN_STATE = {
        alive: false,
        autopcRunning: false,
        updatedAt: 0,
        ocupado: false,
        statusMsg: 'Servicio ligero en PC para abrir, reiniciar o cerrar Auto-PC.'
    };

    async function refrescarGuardianPC() {
        try {
            var resp = await fetch(FS_BASE + '/' + DOC_GUARDIAN_STATUS + '?t=' + Date.now(), { cache: 'no-store' });
            if (!resp.ok) {
                renderizarPanelGuardianPC();
                return false;
            }
            var doc = await resp.json();
            var f = doc && doc.fields;
            if (!f) return false;
            var upd = Number(_fsDecode(f.updatedAt) || 0);
            GUARDIAN_STATE.updatedAt = upd;
            GUARDIAN_STATE.alive = Boolean(_fsDecode(f.alive)) && upd > 0 && (Date.now() - upd) < 65000;
            GUARDIAN_STATE.autopcRunning = Boolean(_fsDecode(f.autopcRunning));
            var msg = String(_fsDecode(f.lastMessage) || '').trim();
            if (msg) GUARDIAN_STATE.statusMsg = msg;
            renderizarPanelGuardianPC();
            return true;
        } catch (e) {
            return false;
        }
    }

    async function enviarOrdenGuardianPC(action) {
        if (GUARDIAN_STATE.ocupado) return;
        var cleanAct = String(action || '').trim();
        if (!cleanAct) return;
        var reqId = 'gd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        var labels = {
            open_autopc: 'Abriendo Auto-PC en tu laptop...',
            restart_autopc: 'Reiniciando Auto-PC en tu laptop...',
            close_autopc: 'Cerrando Auto-PC en tu laptop...'
        };
        GUARDIAN_STATE.ocupado = true;
        GUARDIAN_STATE.statusMsg = labels[cleanAct] || 'Enviando orden al Guardián...';
        renderizarPanelGuardianPC();

        try {
            await fetch(FS_BASE + '/' + DOC_GUARDIAN_CMD, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fields: {
                        action: { stringValue: cleanAct },
                        requestId: { stringValue: reqId },
                        requestedAt: { integerValue: String(Date.now()) }
                    }
                })
            });
        } catch (e) {}

        var tries = 0;
        var poll = setInterval(function () {
            tries++;
            refrescarGuardianPC().then(function () {
                if (tries >= 6) {
                    clearInterval(poll);
                    GUARDIAN_STATE.ocupado = false;
                    renderizarPanelGuardianPC();
                }
            });
        }, 1600);
    }

    function renderizarPanelGuardianPC() {
        var root = document.getElementById('contenedor-pc-guardian-root');
        if (!root) return;
        var onlineTxt = GUARDIAN_STATE.alive ? 'Guardián activo' : 'Guardián sin señal';
        var appTxt = GUARDIAN_STATE.autopcRunning ? 'Auto-PC abierto' : 'Auto-PC cerrado';
        var dis = GUARDIAN_STATE.ocupado ? 'disabled ' : '';
        root.innerHTML =
            '<div class="pc-guardian-card">' +
                '<div class="pc-guardian-head">' +
                    '<div>' +
                        '<div class="ag-proj-title">Auto-PC · Control de Proceso</div>' +
                        '<div class="ag-proj-sub">' + _esc(GUARDIAN_STATE.statusMsg) + '</div>' +
                    '</div>' +
                    '<div class="pc-guardian-pills">' +
                        '<span class="pc-guardian-pill ' + (GUARDIAN_STATE.alive ? 'is-on' : '') + '">' + onlineTxt + '</span>' +
                        '<span class="pc-guardian-pill ' + (GUARDIAN_STATE.autopcRunning ? 'is-on' : '') + '">' + appTxt + '</span>' +
                    '</div>' +
                '</div>' +
                '<div class="pc-guardian-actions">' +
                    '<button type="button" class="onyx-ep-primary-btn" ' + dis + 'onclick="PCGuardian.abrir()">Abrir Auto-PC</button>' +
                    '<button type="button" class="onyx-ep-ghost-btn" ' + dis + 'onclick="PCGuardian.reiniciar()">Reiniciar Auto-PC</button>' +
                    '<button type="button" class="onyx-ep-ghost-btn pc-guardian-danger" ' + dis + 'onclick="PCGuardian.cerrar()">Cerrar Auto-PC</button>' +
                '</div>' +
            '</div>';
    }

    global.renderizarPanelMonitoreoPC = renderizarPanelMonitoreoPC;
    global.renderizarSelectorProyectosAG = renderizarSelectorProyectosAG;
    global.renderizarPanelCmdPC = renderizarPanelCmdPC;
    global.renderizarPanelGuardianPC = renderizarPanelGuardianPC;
    global.PCGuardian = {
        render: renderizarPanelGuardianPC,
        refrescar: refrescarGuardianPC,
        abrir: function () { enviarOrdenGuardianPC('open_autopc'); },
        reiniciar: function () { enviarOrdenGuardianPC('restart_autopc'); },
        cerrar: function () { enviarOrdenGuardianPC('close_autopc'); }
    };
    global.PCCmd = {
        render: renderizarPanelCmdPC,
        alEntrar: alEntrarCMD,
        alSalir: alSalirCMD,
        minimizar: function () {
            CMD_STATE.abiertoEnPC = false;
            CMD_STATE.statusMsg = 'Minimizando CMD en PC...';
            renderizarPanelCmdPC();
            _enviarOrdenCMD({ action: 'cmd_minimize', project: '' });
        },
        cerrar: cerrarVentanaCMD,
        setModo: setModoCMD,
        setCwd: setCwdCMD,
        limpiar: limpiarConsolaCMD,
        ejecutar: ejecutarComandoCMD
    };
    global.PCMonitoreo = {
        render: renderizarPanelMonitoreoPC,
        capturar: solicitarCapturaPantallaPC,
        refrescar: function () { leerUltimaCapturaRemota(false); },
        verHistorial: seleccionarCapturaHistorial,
        guardar: function () { descargarCapturaDirecta(); },
        abrirEditor: abrirEditorCapturaPC,
        cerrarEditor: cerrarEditorCapturaPC,
        setTool: setHerramientaEditor,
        zoom: ajustarZoomEditor,
        resetVista: resetVistaEditor,
        setColor: setColorEditor,
        ciclarGrosor: ciclarGrosorEditor,
        aplicarRecorte: aplicarRecorteEditor,
        deshacer: deshacerEditor,
        guardarEditada: guardarImagenEditada,
        cargarProyectos: function () { cargarProyectosAG(false); },
        sincronizarSidebar: sincronizarSidebarAG,
        seleccionarProyecto: seleccionarProyectoDropdownAG,
        nuevoProyecto: toggleFormNuevoProyectoAG,
        confirmarNuevoProyecto: confirmarCrearProyectoAG,
        cambiarProyecto: cambiarProyectoAG
    };
})(window);
