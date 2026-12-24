// ==========================================================================
// PUENTE DE ARCHIVOS & MENSAJES PC <-> TELÉFONO (v12.81 · ONYX OLED)
// ==========================================================================
// - Intercambio en tiempo real 100% sobre Firestore (inline + fragmentos),
//   sin depender de Firebase Storage (elimina el error storage/unknown).
// - Selector nativo de Galería (accept="image/*") en Android, grabador de
//   notas de voz, videos, documentos y enlaces.

(function () {
    'use strict';

    var CACHE_KEY = 'monarca_puente_archivos_cache_v2';
    var PUENTE = {
        items: [],
        blobCache: {}, // id -> objectUrl para archivos en fragmentos
        filtro: 'todos', // todos | mensaje | imagen | audio | video | documento
        busqueda: '',
        subiendo: false,
        grabando: false,
        recSeconds: 0,
        recTimer: null,
        mediaRecorder: null,
        audioChunks: [],
        unsub: null,
        iniciado: false
    };

    var P_ICO = {
        gallery: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>',
        clip: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>',
        mic: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line></svg>',
        stop: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg>',
        send: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>',
        file: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>',
        dl: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>'
    };

    function escP(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function esDispositivoMovil() {
        return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
    }

    function formatearTamanoBytes(bytes) {
        var b = Number(bytes) || 0;
        if (b <= 0) return '';
        if (b < 1024) return b + ' B';
        if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
        return (b / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function formatearFechaHoraP(ts) {
        var d = new Date(Number(ts) || Date.now());
        if (isNaN(d.getTime())) return '';
        var meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        var h = d.getHours();
        var m = String(d.getMinutes()).padStart(2, '0');
        var ampm = h >= 12 ? 'p.m.' : 'a.m.';
        var h12 = h % 12 || 12;
        return d.getDate() + ' ' + meses[d.getMonth()] + ' · ' + h12 + ':' + m + ' ' + ampm;
    }

    function detectarCategoriaArchivo(file) {
        if (!file) return 'mensaje';
        var mime = String(file.type || '').toLowerCase();
        var name = String(file.name || '').toLowerCase();
        if (mime.indexOf('image/') === 0 || /\.(png|jpe?g|gif|webp|bmp|svg|heic)$/i.test(name)) return 'imagen';
        if (mime.indexOf('audio/') === 0 || /\.(mp3|m4a|wav|ogg|aac|opus|webm)$/i.test(name)) return 'audio';
        if (mime.indexOf('video/') === 0 || /\.(mp4|mov|mkv|avi|m4v)$/i.test(name)) return 'video';
        return 'documento';
    }

    function cargarCacheLocal() {
        try {
            var raw = localStorage.getItem(CACHE_KEY);
            if (raw) {
                var arr = JSON.parse(raw);
                if (Array.isArray(arr)) PUENTE.items = arr;
            }
        } catch (e) {}
    }

    function guardarCacheLocal() {
        try {
            // Guardar solo metadatos ligeros en localStorage para no llenar cuota
            var lite = PUENTE.items.slice(0, 80).map(function (it) {
                return {
                    id: it.id,
                    tipo: it.tipo,
                    texto: it.texto,
                    nombreArchivo: it.nombreArchivo,
                    mimeType: it.mimeType,
                    tamano: it.tamano,
                    storageMode: it.storageMode,
                    chunksCount: it.chunksCount,
                    fijado: !!it.fijado,
                    origen: it.origen,
                    fecha: it.fecha
                };
            });
            localStorage.setItem(CACHE_KEY, JSON.stringify(lite));
        } catch (e) {}
    }

    function conectarTiempoRealPuente() {
        if (PUENTE.unsub) return;
        if (window.MonarcaCloud && typeof window.MonarcaCloud.escucharPuenteArchivos === 'function') {
            PUENTE.unsub = window.MonarcaCloud.escucharPuenteArchivos(function (lista) {
                PUENTE.items = (Array.isArray(lista) ? lista : []).sort(function (a, b) {
                    var fa = (a && a.fijado) ? 1 : 0;
                    var fb = (b && b.fijado) ? 1 : 0;
                    if (fb !== fa) return fb - fa;
                    return (Number(b && b.fecha) || 0) - (Number(a && a.fecha) || 0);
                });
                guardarCacheLocal();
                actualizarBadgePerfilPuente();
                var vista = document.getElementById('vista-puente-archivos');
                if (vista && vista.classList.contains('active')) {
                    renderizarVistaPuenteArchivos();
                }
            });
        }
    }

    function actualizarBadgePerfilPuente() {
        var b = document.getElementById('perfil-puente-badge-count');
        if (b) {
            var n = PUENTE.items.length;
            b.textContent = n > 0 ? (n + (n === 1 ? ' elemento' : ' elementos')) : 'Listo · PC ↔ Móvil';
        }
    }

    function abrirVistaPuenteArchivos() {
        if (!PUENTE.iniciado) {
            cargarCacheLocal();
            PUENTE.iniciado = true;
        }
        conectarTiempoRealPuente();
        if (typeof cambiarVista === 'function') {
            cambiarVista('vista-puente-archivos');
        }
        renderizarVistaPuenteArchivos();
    }

    function setFiltroPuente(f) {
        PUENTE.filtro = f || 'todos';
        renderizarVistaPuenteArchivos();
    }

    function setBusquedaPuente(q) {
        PUENTE.busqueda = String(q || '').trim().toLowerCase();
        renderizarListaItemsPuente();
    }

    function enlazarTextoConLinks(txt) {
        var safe = escP(txt || '');
        return safe
            .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:#ffffff; text-decoration:underline; word-break:break-all;">$1</a>')
            .replace(/\n/g, '<br>');
    }

    function _obtenerFuenteMedia(it) {
        if (!it) return '';
        if (PUENTE.blobCache[it.id]) return PUENTE.blobCache[it.id];
        if (it.dataUrl) return it.dataUrl;
        if (it.urlDescarga) return it.urlDescarga;
        return '';
    }

    function _dataUrlABlob(dataUrl, fallbackMime) {
        var parts = String(dataUrl || '').split(',');
        var mimeMatch = parts[0] && parts[0].match(/:(.*?);/);
        var mime = (mimeMatch && mimeMatch[1]) || fallbackMime || 'application/octet-stream';
        var bin = atob(parts[1] || '');
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return new Blob([arr], { type: mime });
    }

    async function cargarMediaChunksPuente(id, descargarDespues) {
        var it = PUENTE.items.find(function (x) { return x && x.id === id; });
        if (!it) return '';
        var src = _obtenerFuenteMedia(it);
        if (!src && it.storageMode === 'chunks' && it.chunksCount > 0) {
            if (!window.MonarcaCloud || typeof window.MonarcaCloud.descargarArchivoPuenteChunks !== 'function') {
                alert('Sin conexión con la nube para descargar este archivo.');
                return '';
            }
            var btn = document.getElementById('puente-load-btn-' + id);
            if (btn) { btn.disabled = true; btn.textContent = 'Cargando...'; }
            try {
                var fullDataUrl = await window.MonarcaCloud.descargarArchivoPuenteChunks(it.id, it.chunksCount);
                var blob = _dataUrlABlob(fullDataUrl, it.mimeType);
                src = URL.createObjectURL(blob);
                PUENTE.blobCache[it.id] = src;
                renderizarListaItemsPuente();
            } catch (err) {
                alert('No se pudo cargar el archivo: ' + (err && err.message ? err.message : err));
                if (btn) { btn.disabled = false; btn.textContent = 'Cargar archivo'; }
                return '';
            }
        }
        if (descargarDespues && src) {
            _dispararDescarga(src, it.nombreArchivo || 'archivo', it.mimeType);
        }
        return src;
    }

    function _dispararDescarga(src, nombre, mime) {
        var urlFinal = src;
        var temporal = false;
        if (String(src).indexOf('data:') === 0) {
            var b = _dataUrlABlob(src, mime);
            urlFinal = URL.createObjectURL(b);
            temporal = true;
        }
        var a = document.createElement('a');
        a.href = urlFinal;
        a.download = nombre || 'archivo';
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
            try { document.body.removeChild(a); } catch (e) {}
            if (temporal) URL.revokeObjectURL(urlFinal);
        }, 1200);
    }

    function descargarItemPuente(id) {
        cargarMediaChunksPuente(id, true);
    }

    function renderizarListaItemsPuente() {
        var feed = document.getElementById('puente-archivos-feed');
        if (!feed) return;

        var filtrados = PUENTE.items.filter(function (it) {
            if (!it) return false;
            if (PUENTE.filtro !== 'todos' && it.tipo !== PUENTE.filtro) return false;
            if (PUENTE.busqueda) {
                var hay = (String(it.texto || '') + ' ' + String(it.nombreArchivo || '') + ' ' + String(it.origen || '')).toLowerCase();
                if (hay.indexOf(PUENTE.busqueda) === -1) return false;
            }
            return true;
        });

        if (filtrados.length === 0) {
            feed.innerHTML =
                '<div class="puente-empty">' +
                    '<strong>' + (PUENTE.items.length === 0 ? 'Tu Puente PC ↔ Teléfono está listo' : 'Sin resultados para este filtro') + '</strong>' +
                    '<p>Envía mensajes, enlaces, fotos desde tu Galería, notas de voz o archivos y aparecerán en vivo en todos tus dispositivos.</p>' +
                '</div>';
            return;
        }

        feed.innerHTML = filtrados.map(function (it) {
            var esPC = (it.origen === 'PC');
            var tam = formatearTamanoBytes(it.tamano);
            var src = _obtenerFuenteMedia(it);
            var esChunkPendiente = (!src && it.storageMode === 'chunks' && it.chunksCount > 0);
            var mediaHtml = '';

            if (esChunkPendiente) {
                mediaHtml =
                    '<div class="puente-doc-card">' +
                        '<span class="puente-doc-ico">' + P_ICO.file + '</span>' +
                        '<div class="puente-doc-meta">' +
                            '<strong>' + escP(it.nombreArchivo || 'Archivo') + '</strong>' +
                            '<small>' + (tam || 'Archivo en la nube') + '</small>' +
                        '</div>' +
                        '<button type="button" id="puente-load-btn-' + escP(it.id) + '" class="puente-dl-pill" onclick="PuenteArchivos.cargarChunks(\'' + escP(it.id) + '\', false)">' +
                            (it.tipo === 'audio' || it.tipo === 'video' ? 'Cargar' : 'Abrir') +
                        '</button>' +
                    '</div>';
            } else if (it.tipo === 'imagen' && src) {
                mediaHtml =
                    '<div class="puente-img-wrap" onclick="PuenteArchivos.descargar(\'' + escP(it.id) + '\')">' +
                        '<img src="' + escP(src) + '" alt="' + escP(it.nombreArchivo || 'Imagen') + '" loading="lazy">' +
                    '</div>';
            } else if (it.tipo === 'audio' && src) {
                mediaHtml =
                    '<div class="puente-media-box">' +
                        '<div class="puente-file-name">' + escP(it.nombreArchivo || 'Nota de voz') + (tam ? (' · ' + tam) : '') + '</div>' +
                        '<audio controls preload="metadata" src="' + escP(src) + '" style="width:100%; margin-top:6px; height:36px;"></audio>' +
                    '</div>';
            } else if (it.tipo === 'video' && src) {
                mediaHtml =
                    '<div class="puente-media-box">' +
                        '<video controls playsinline preload="metadata" src="' + escP(src) + '" class="puente-video-el"></video>' +
                        '<div class="puente-file-name" style="margin-top:6px;">' + escP(it.nombreArchivo || 'Video') + (tam ? (' · ' + tam) : '') + '</div>' +
                    '</div>';
            } else if (src || it.nombreArchivo) {
                mediaHtml =
                    '<div class="puente-doc-card">' +
                        '<span class="puente-doc-ico">' + P_ICO.file + '</span>' +
                        '<div class="puente-doc-meta">' +
                            '<strong>' + escP(it.nombreArchivo || 'Archivo') + '</strong>' +
                            '<small>' + (tam || 'Documento') + '</small>' +
                        '</div>' +
                        '<button type="button" class="puente-dl-pill" onclick="PuenteArchivos.descargar(\'' + escP(it.id) + '\')">' + P_ICO.dl + ' Guardar</button>' +
                    '</div>';
            }

            var txtHtml = it.texto
                ? '<div class="puente-msg-text">' + enlazarTextoConLinks(it.texto) + '</div>'
                : '';

            var actionsHtml = '<div class="puente-item-actions">';
            actionsHtml += '<button type="button" class="puente-act-btn' + (it.fijado ? ' is-pinned' : '') + '" onclick="PuenteArchivos.toggleFijar(\'' + escP(it.id) + '\')">' + (it.fijado ? 'Fijado' : 'Fijar') + '</button>';
            if (it.texto) {
                actionsHtml += '<button type="button" class="puente-act-btn" onclick="PuenteArchivos.copiarTexto(\'' + escP(it.id) + '\')">Copiar</button>';
            }
            if (src || esChunkPendiente) {
                actionsHtml += '<button type="button" class="puente-act-btn" onclick="PuenteArchivos.descargar(\'' + escP(it.id) + '\')">Descargar</button>';
            }
            actionsHtml += '<button type="button" class="puente-act-btn is-del" onclick="PuenteArchivos.eliminar(\'' + escP(it.id) + '\')">Borrar</button>';
            actionsHtml += '</div>';

            return '<article class="puente-item-card' + (it.fijado ? ' is-pinned-card' : '') + '">' +
                '<div class="puente-item-head">' +
                    '<span class="puente-origin-badge ' + (esPC ? 'is-pc' : 'is-mob') + '">' + (esPC ? 'Desde PC' : 'Desde Teléfono') + '</span>' +
                    '<span class="puente-item-time">' + formatearFechaHoraP(it.fecha) + '</span>' +
                '</div>' +
                mediaHtml +
                txtHtml +
                actionsHtml +
            '</article>';
        }).join('');
    }

    function renderizarVistaPuenteArchivos() {
        var host = document.getElementById('contenedor-vista-puente-archivos');
        if (!host) return;
        var disp = esDispositivoMovil() ? 'Teléfono' : 'PC';
        var filtros = [
            { id: 'todos', label: 'Todos (' + PUENTE.items.length + ')' },
            { id: 'mensaje', label: 'Mensajes' },
            { id: 'imagen', label: 'Imágenes' },
            { id: 'audio', label: 'Audios' },
            { id: 'video', label: 'Videos' },
            { id: 'documento', label: 'Docs' }
        ];

        host.innerHTML =
            '<div class="puente-shell">' +
                '<div class="puente-hero-bar">' +
                    '<div>' +
                        '<div style="font-size:13px; color:#f4f4f5; font-weight:800;">Sincronización en vivo · ' + disp + '</div>' +
                        '<div style="font-size:11px; color:#71717a; margin-top:2px;">Fotos, notas de voz, enlaces y archivos hasta 6 MB</div>' +
                    '</div>' +
                    '<span class="puente-live-dot">● En vivo</span>' +
                '</div>' +

                '<div class="puente-filters-row">' +
                    filtros.map(function (f) {
                        return '<button type="button" class="puente-filter-pill' + (PUENTE.filtro === f.id ? ' is-active' : '') + '" onclick="PuenteArchivos.setFiltro(\'' + f.id + '\')">' + escP(f.label) + '</button>';
                    }).join('') +
                '</div>' +

                '<div class="puente-search-box">' +
                    '<input type="text" id="puente-search-input" placeholder="Buscar mensaje, enlace o archivo..." value="' + escP(PUENTE.busqueda) + '" oninput="PuenteArchivos.setBusqueda(this.value)">' +
                '</div>' +

                '<div id="puente-upload-status" class="puente-upload-status" style="display:' + (PUENTE.subiendo ? 'block' : 'none') + ';">Subiendo a la nube...</div>' +

                '<div id="puente-archivos-feed" class="puente-feed"></div>' +

                '<div class="puente-composer">' +
                    '<input type="file" id="puente-file-gallery" accept="image/*" multiple style="display:none;" onchange="PuenteArchivos.manejarArchivos(this.files); this.value=\'\';">' +
                    '<input type="file" id="puente-file-any" accept="*/*" multiple style="display:none;" onchange="PuenteArchivos.manejarArchivos(this.files); this.value=\'\';">' +
                    '<div class="puente-composer-tools">' +
                        '<button type="button" class="puente-tool-btn" onclick="document.getElementById(\'puente-file-gallery\').click()" title="Abrir Galería de fotos">' + P_ICO.gallery + '<span>Galería</span></button>' +
                        '<button type="button" class="puente-tool-btn" onclick="document.getElementById(\'puente-file-any\').click()" title="Enviar documento, video o archivo">' + P_ICO.clip + '<span>Archivo</span></button>' +
                        '<button type="button" id="puente-btn-rec" class="puente-tool-btn' + (PUENTE.grabando ? ' is-recording' : '') + '" onclick="PuenteArchivos.toggleGrabarAudio()" title="Grabar nota de voz">' + (PUENTE.grabando ? (P_ICO.stop + '<span>Detener (' + PUENTE.recSeconds + 's)</span>') : (P_ICO.mic + '<span>Audio</span>')) + '</button>' +
                    '</div>' +
                    '<div class="puente-composer-row">' +
                        '<textarea id="puente-msg-input" rows="1" placeholder="Escribe un mensaje, pega un enlace o Ctrl+V una imagen..." onkeydown="if(event.key===\'Enter\' && !event.shiftKey){ event.preventDefault(); PuenteArchivos.enviarMensaje(); }"></textarea>' +
                        '<button type="button" class="puente-send-btn" onclick="PuenteArchivos.enviarMensaje()" title="Enviar">' + P_ICO.send + '</button>' +
                    '</div>' +
                '</div>' +
            '</div>';

        renderizarListaItemsPuente();

        var shell = host.querySelector('.puente-shell');
        if (shell && !shell._puenteDropBound) {
            shell._puenteDropBound = true;
            shell.addEventListener('dragover', function (ev) { ev.preventDefault(); shell.classList.add('is-drag-over'); });
            shell.addEventListener('dragleave', function () { shell.classList.remove('is-drag-over'); });
            shell.addEventListener('drop', function (ev) {
                ev.preventDefault();
                shell.classList.remove('is-drag-over');
                if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length > 0) {
                    manejarArchivosPuente(ev.dataTransfer.files);
                }
            });
        }

        var inp = document.getElementById('puente-msg-input');
        if (inp && !inp._puentePasteBound) {
            inp._puentePasteBound = true;
            inp.addEventListener('paste', function (ev) {
                var cd = ev.clipboardData || window.clipboardData;
                if (!cd || !cd.items) return;
                var files = [];
                for (var i = 0; i < cd.items.length; i++) {
                    if (cd.items[i].kind === 'file') {
                        var f = cd.items[i].getAsFile();
                        if (f) files.push(f);
                    }
                }
                if (files.length > 0) {
                    ev.preventDefault();
                    manejarArchivosPuente(files);
                }
            });
        }
    }

    async function enviarMensajePuente() {
        var inp = document.getElementById('puente-msg-input');
        var txt = inp ? inp.value.trim() : '';
        if (!txt) return;
        if (!window.MonarcaCloud || typeof window.MonarcaCloud.subirItemPuenteArchivos !== 'function') {
            alert('Esperando conexión con la nube. Intenta de nuevo en unos segundos.');
            return;
        }
        if (inp) inp.value = '';
        await _subirElementoPuente({
            tipo: 'mensaje',
            texto: txt,
            nombreArchivo: '',
            mimeType: 'text/plain',
            tamano: txt.length
        }, null);
    }

    async function manejarArchivosPuente(fileList) {
        if (!fileList || !fileList.length) return;
        var inp = document.getElementById('puente-msg-input');
        var caption = inp ? inp.value.trim() : '';
        if (inp && caption) inp.value = '';

        var arr = Array.prototype.slice.call(fileList);
        for (var i = 0; i < arr.length; i++) {
            var file = arr[i];
            if (file.size > 6 * 1024 * 1024 && !/^image\//i.test(file.type || '')) {
                alert('El archivo "' + file.name + '" supera el límite de 6 MB.');
                continue;
            }
            var tipo = detectarCategoriaArchivo(file);
            await _subirElementoPuente({
                tipo: tipo,
                texto: (i === 0 ? caption : ''),
                nombreArchivo: file.name || ('archivo_' + Date.now()),
                mimeType: file.type || 'application/octet-stream',
                tamano: file.size || 0
            }, file);
        }
    }

    async function _subirElementoPuente(meta, blob) {
        if (!window.MonarcaCloud || typeof window.MonarcaCloud.subirItemPuenteArchivos !== 'function') {
            alert('Sin conexión con Firestore.');
            return;
        }
        PUENTE.subiendo = true;
        var st = document.getElementById('puente-upload-status');
        if (st) {
            st.style.display = 'block';
            st.textContent = blob ? ('Subiendo "' + (meta.nombreArchivo || 'archivo') + '"...') : 'Enviando mensaje...';
        }
        try {
            var id = 'p_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
            await window.MonarcaCloud.subirItemPuenteArchivos({
                id: id,
                tipo: meta.tipo,
                texto: meta.texto || '',
                nombreArchivo: meta.nombreArchivo || '',
                mimeType: meta.mimeType || '',
                tamano: meta.tamano || 0,
                origen: esDispositivoMovil() ? 'Móvil' : 'PC',
                fecha: Date.now()
            }, blob);
            if (typeof mostrarNotificacionSistema === 'function') {
                mostrarNotificacionSistema(blob ? 'Archivo enviado al Puente' : 'Mensaje enviado al Puente', 'success');
            }
        } catch (err) {
            console.error('[PuenteArchivos] Error subiendo:', err);
            alert('No se pudo subir: ' + (err && err.message ? err.message : 'revisa tu conexión'));
        } finally {
            PUENTE.subiendo = false;
            if (st) st.style.display = 'none';
        }
    }

    async function toggleGrabarAudioPuente() {
        var btn = document.getElementById('puente-btn-rec');
        if (PUENTE.grabando && PUENTE.mediaRecorder) {
            try { PUENTE.mediaRecorder.stop(); } catch (e) {}
            PUENTE.grabando = false;
            if (PUENTE.recTimer) { clearInterval(PUENTE.recTimer); PUENTE.recTimer = null; }
            if (btn) { btn.classList.remove('is-recording'); btn.innerHTML = P_ICO.mic + '<span>Audio</span>'; }
            return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert('Tu navegador no permite grabar audio directo; usa Archivo para subir un audio.');
            return;
        }
        try {
            var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            PUENTE.audioChunks = [];
            var opts = {};
            if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported) {
                if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) opts.mimeType = 'audio/webm;codecs=opus';
                else if (MediaRecorder.isTypeSupported('audio/mp4')) opts.mimeType = 'audio/mp4';
            }
            var rec = new MediaRecorder(stream, opts);
            PUENTE.mediaRecorder = rec;
            PUENTE.grabando = true;
            PUENTE.recSeconds = 0;
            if (btn) { btn.classList.add('is-recording'); btn.innerHTML = P_ICO.stop + '<span>Detener (0s)</span>'; }
            PUENTE.recTimer = setInterval(function () {
                PUENTE.recSeconds++;
                var bNow = document.getElementById('puente-btn-rec');
                if (bNow && PUENTE.grabando) bNow.innerHTML = P_ICO.stop + '<span>Detener (' + PUENTE.recSeconds + 's)</span>';
            }, 1000);

            rec.ondataavailable = function (e) {
                if (e.data && e.data.size > 0) PUENTE.audioChunks.push(e.data);
            };
            rec.onstop = function () {
                stream.getTracks().forEach(function (t) { t.stop(); });
                if (PUENTE.recTimer) { clearInterval(PUENTE.recTimer); PUENTE.recTimer = null; }
                var mimeRec = rec.mimeType || 'audio/webm';
                var blob = new Blob(PUENTE.audioChunks, { type: mimeRec });
                var ext = mimeRec.indexOf('mp4') !== -1 ? 'm4a' : 'webm';
                _subirElementoPuente({
                    tipo: 'audio',
                    texto: '',
                    nombreArchivo: 'Nota_de_voz_' + new Date().toISOString().slice(11, 19).replace(/:/g, '-') + '.' + ext,
                    mimeType: mimeRec,
                    tamano: blob.size
                }, blob);
            };
            rec.start();
        } catch (err) {
            alert('No se pudo acceder al micrófono: ' + (err && err.message ? err.message : 'permiso denegado'));
        }
    }

    function copiarTextoPuente(id) {
        var it = PUENTE.items.find(function (x) { return x && x.id === id; });
        if (!it || !it.texto) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(it.texto).then(function () {
                if (typeof mostrarNotificacionSistema === 'function') mostrarNotificacionSistema('Copiado al portapapeles', 'success');
            });
        }
    }

    async function toggleFijarPuente(id) {
        var it = PUENTE.items.find(function (x) { return x && x.id === id; });
        if (!it) return;
        var nuevo = !it.fijado;
        it.fijado = nuevo;
        if (window.MonarcaCloud && typeof window.MonarcaCloud.toggleFijadoPuenteArchivos === 'function') {
            await window.MonarcaCloud.toggleFijadoPuenteArchivos(it.id, nuevo);
        }
    }

    async function eliminarItemPuente(id) {
        var it = PUENTE.items.find(function (x) { return x && x.id === id; });
        if (!it) return;
        if (!confirm('¿Eliminar este elemento del Puente de Archivos?')) return;
        if (window.MonarcaCloud && typeof window.MonarcaCloud.eliminarItemPuenteArchivos === 'function') {
            await window.MonarcaCloud.eliminarItemPuenteArchivos(it.id, it.rutaStorage || '', it.chunksCount || 0);
        }
    }

    function obtenerConteoPuenteArchivos() {
        if (!PUENTE.iniciado) {
            cargarCacheLocal();
            PUENTE.iniciado = true;
        }
        return PUENTE.items.length;
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', function () {
            cargarCacheLocal();
            PUENTE.iniciado = true;
            setTimeout(conectarTiempoRealPuente, 1500);
        });
    }

    window.abrirVistaPuenteArchivos = abrirVistaPuenteArchivos;
    window.obtenerConteoPuenteArchivos = obtenerConteoPuenteArchivos;
    window.PuenteArchivos = {
        abrir: abrirVistaPuenteArchivos,
        render: renderizarVistaPuenteArchivos,
        setFiltro: setFiltroPuente,
        setBusqueda: setBusquedaPuente,
        enviarMensaje: enviarMensajePuente,
        manejarArchivos: manejarArchivosPuente,
        toggleGrabarAudio: toggleGrabarAudioPuente,
        cargarChunks: cargarMediaChunksPuente,
        descargar: descargarItemPuente,
        copiarTexto: copiarTextoPuente,
        toggleFijar: toggleFijarPuente,
        eliminar: eliminarItemPuente
    };
})();
