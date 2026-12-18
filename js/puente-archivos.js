// ==========================================================================
// PUENTE DE ARCHIVOS & MENSAJES PC <-> TELÉFONO (v12.35)
// ==========================================================================
// - Intercambio en tiempo real entre PC y Teléfono (o bóveda personal):
//   mensajes, enlaces, imágenes (incl. Ctrl+V), audios, notas de voz,
//   videos y cualquier tipo de documento o archivo.
// - Sincronizado en tiempo real con Firebase Firestore + Firebase Storage.

(function() {
    'use strict';

    var CACHE_KEY = 'monarca_puente_archivos_cache_v1';
    var PUENTE = {
        items: [],
        filtro: 'todos', // todos | mensaje | imagen | audio | video | documento
        busqueda: '',
        subiendo: false,
        grabando: false,
        mediaRecorder: null,
        audioChunks: [],
        unsub: null,
        iniciado: false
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
        if (mime.indexOf('image/') === 0 || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name)) return 'imagen';
        if (mime.indexOf('audio/') === 0 || /\.(mp3|m4a|wav|ogg|aac|opus|webm)$/i.test(name)) return 'audio';
        if (mime.indexOf('video/') === 0 || /\.(mp4|mov|mkv|avi|webm|m4v)$/i.test(name)) return 'video';
        return 'documento';
    }

    function iconoTipoPuente(tipo, nombre) {
        if (tipo === 'imagen') return '🖼️';
        if (tipo === 'audio') return '🎵';
        if (tipo === 'video') return '🎬';
        if (tipo === 'mensaje') return '💬';
        var n = String(nombre || '').toLowerCase();
        if (/\.pdf$/.test(n)) return '📕';
        if (/\.(zip|rar|7z)$/.test(n)) return '🗜️';
        if (/\.(docx?|txt|md)$/.test(n)) return '📝';
        if (/\.(xlsx?|csv)$/.test(n)) return '📊';
        if (/\.apk$/.test(n)) return '🤖';
        return '📄';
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
            localStorage.setItem(CACHE_KEY, JSON.stringify(PUENTE.items.slice(0, 120)));
        } catch (e) {}
    }

    function conectarTiempoRealPuente() {
        if (PUENTE.unsub) return;
        if (window.MonarcaCloud && typeof window.MonarcaCloud.escucharPuenteArchivos === 'function') {
            PUENTE.unsub = window.MonarcaCloud.escucharPuenteArchivos(function(lista) {
                PUENTE.items = (Array.isArray(lista) ? lista : []).sort(function(a, b) {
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
            .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:#38bdf8; text-decoration:underline; word-break:break-all;">$1</a>')
            .replace(/\n/g, '<br>');
    }

    function renderizarListaItemsPuente() {
        var feed = document.getElementById('puente-archivos-feed');
        if (!feed) return;

        var filtrados = PUENTE.items.filter(function(it) {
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
                    '<div style="font-size:34px; margin-bottom:8px;">📡</div>' +
                    '<strong>' + (PUENTE.items.length === 0 ? 'Tu Puente PC ↔ Teléfono está listo' : 'Sin resultados para este filtro') + '</strong>' +
                    '<p>Envía mensajes, enlaces, fotos (puedes pegar con Ctrl+V en PC), notas de voz, videos o documentos y aparecerán al instante en todos tus dispositivos.</p>' +
                '</div>';
            return;
        }

        feed.innerHTML = filtrados.map(function(it) {
            var esPC = (it.origen === 'PC');
            var ico = iconoTipoPuente(it.tipo, it.nombreArchivo);
            var tam = formatearTamanoBytes(it.tamano);
            var mediaHtml = '';

            if (it.tipo === 'imagen' && it.urlDescarga) {
                mediaHtml =
                    '<a href="' + escP(it.urlDescarga) + '" target="_blank" rel="noopener noreferrer" class="puente-img-wrap">' +
                        '<img src="' + escP(it.urlDescarga) + '" alt="' + escP(it.nombreArchivo || 'Imagen') + '" loading="lazy">' +
                    '</a>';
            } else if (it.tipo === 'audio' && it.urlDescarga) {
                mediaHtml =
                    '<div class="puente-media-box">' +
                        '<div class="puente-file-name">' + ico + ' ' + escP(it.nombreArchivo || 'Audio') + (tam ? (' · ' + tam) : '') + '</div>' +
                        '<audio controls preload="metadata" src="' + escP(it.urlDescarga) + '" style="width:100%; margin-top:6px; height:36px;"></audio>' +
                    '</div>';
            } else if (it.tipo === 'video' && it.urlDescarga) {
                mediaHtml =
                    '<div class="puente-media-box">' +
                        '<video controls playsinline preload="metadata" src="' + escP(it.urlDescarga) + '" class="puente-video-el"></video>' +
                        '<div class="puente-file-name" style="margin-top:6px;">' + ico + ' ' + escP(it.nombreArchivo || 'Video') + (tam ? (' · ' + tam) : '') + '</div>' +
                    '</div>';
            } else if (it.urlDescarga) {
                mediaHtml =
                    '<div class="puente-doc-card">' +
                        '<span class="puente-doc-ico">' + ico + '</span>' +
                        '<div class="puente-doc-meta">' +
                            '<strong>' + escP(it.nombreArchivo || 'Archivo') + '</strong>' +
                            '<small>' + (tam || 'Documento') + '</small>' +
                        '</div>' +
                        '<a href="' + escP(it.urlDescarga) + '" target="_blank" rel="noopener noreferrer" download="' + escP(it.nombreArchivo || 'archivo') + '" class="puente-dl-pill">⬇️ Abrir</a>' +
                    '</div>';
            }

            var txtHtml = it.texto
                ? '<div class="puente-msg-text">' + enlazarTextoConLinks(it.texto) + '</div>'
                : '';

            var actionsHtml = '<div class="puente-item-actions">';
            actionsHtml += '<button type="button" class="puente-act-btn' + (it.fijado ? ' is-pinned' : '') + '" onclick="PuenteArchivos.toggleFijar(\'' + escP(it.id) + '\')">' + (it.fijado ? '📌 Fijado' : '📌 Fijar') + '</button>';
            if (it.texto) {
                actionsHtml += '<button type="button" class="puente-act-btn" onclick="PuenteArchivos.copiarTexto(\'' + escP(it.id) + '\')">📋 Copiar</button>';
            }
            if (it.urlDescarga) {
                actionsHtml += '<a href="' + escP(it.urlDescarga) + '" target="_blank" rel="noopener noreferrer" download="' + escP(it.nombreArchivo || 'archivo') + '" class="puente-act-btn">⬇️ Descargar</a>';
            }
            actionsHtml += '<button type="button" class="puente-act-btn is-del" onclick="PuenteArchivos.eliminar(\'' + escP(it.id) + '\')">🗑️ Borrar</button>';
            actionsHtml += '</div>';

            return '<article class="puente-item-card' + (it.fijado ? ' is-pinned-card' : '') + '">' +
                '<div class="puente-item-head">' +
                    '<span class="puente-origin-badge ' + (esPC ? 'is-pc' : 'is-mob') + '">' + (esPC ? '💻 Desde PC' : '📱 Desde Teléfono') + '</span>' +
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
        var disp = esDispositivoMovil() ? '📱 Estás en Teléfono' : '💻 Estás en PC';
        var filtros = [
            { id: 'todos', label: 'Todos (' + PUENTE.items.length + ')' },
            { id: 'mensaje', label: '💬 Mensajes' },
            { id: 'imagen', label: '🖼️ Imágenes' },
            { id: 'audio', label: '🎵 Audios' },
            { id: 'video', label: '🎬 Videos' },
            { id: 'documento', label: '📄 Docs' }
        ];

        host.innerHTML =
            '<div class="puente-shell">' +
                '<div class="puente-hero-bar">' +
                    '<div>' +
                        '<h2 style="margin:0; font-size:17px; color:#f8fafc; font-weight:800;">📡 Puente PC ↔ Teléfono</h2>' +
                        '<div style="font-size:11.5px; color:#94a3b8; margin-top:2px;">' + disp + ' · Sincronización en vivo en la nube</div>' +
                    '</div>' +
                    '<span class="puente-live-dot">● En vivo</span>' +
                '</div>' +

                '<div class="puente-filters-row">' +
                    filtros.map(function(f) {
                        return '<button type="button" class="puente-filter-pill' + (PUENTE.filtro === f.id ? ' is-active' : '') + '" onclick="PuenteArchivos.setFiltro(\'' + f.id + '\')">' + escP(f.label) + '</button>';
                    }).join('') +
                '</div>' +

                '<div class="puente-search-box">' +
                    '<input type="text" id="puente-search-input" placeholder="Buscar mensaje, enlace o archivo..." value="' + escP(PUENTE.busqueda) + '" oninput="PuenteArchivos.setBusqueda(this.value)">' +
                '</div>' +

                '<div id="puente-upload-status" class="puente-upload-status" style="display:' + (PUENTE.subiendo ? 'block' : 'none') + ';">⏳ Subiendo a la nube...</div>' +

                '<div id="puente-archivos-feed" class="puente-feed"></div>' +

                '<div class="puente-composer">' +
                    '<input type="file" id="puente-file-any" multiple style="display:none;" onchange="PuenteArchivos.manejarArchivos(this.files); this.value=\'\';">' +
                    '<input type="file" id="puente-file-media" accept="image/*,video/*,audio/*" multiple style="display:none;" onchange="PuenteArchivos.manejarArchivos(this.files); this.value=\'\';">' +
                    '<div class="puente-composer-tools">' +
                        '<button type="button" class="puente-tool-btn" onclick="document.getElementById(\'puente-file-any\').click()" title="Enviar cualquier archivo o documento">📎 Archivo</button>' +
                        '<button type="button" class="puente-tool-btn" onclick="document.getElementById(\'puente-file-media\').click()" title="Enviar fotos, videos o audios">🖼️ Media</button>' +
                        '<button type="button" id="puente-btn-rec" class="puente-tool-btn' + (PUENTE.grabando ? ' is-recording' : '') + '" onclick="PuenteArchivos.toggleGrabarAudio()" title="Grabar y enviar nota de voz">' + (PUENTE.grabando ? '⏹ Detener' : '🎤 Audio') + '</button>' +
                    '</div>' +
                    '<div class="puente-composer-row">' +
                        '<textarea id="puente-msg-input" rows="1" placeholder="Escribe un mensaje, pega un enlace o Ctrl+V una imagen..." onkeydown="if(event.key===\'Enter\' && !event.shiftKey){ event.preventDefault(); PuenteArchivos.enviarMensaje(); }"></textarea>' +
                        '<button type="button" class="puente-send-btn" onclick="PuenteArchivos.enviarMensaje()" title="Enviar">➤</button>' +
                    '</div>' +
                '</div>' +
            '</div>';

        renderizarListaItemsPuente();

        // Soporte Drag & Drop de archivos directamente sobre la vista en PC
        var shell = host.querySelector('.puente-shell');
        if (shell && !shell._puenteDropBound) {
            shell._puenteDropBound = true;
            shell.addEventListener('dragover', function(ev) {
                ev.preventDefault();
                shell.classList.add('is-drag-over');
            });
            shell.addEventListener('dragleave', function() {
                shell.classList.remove('is-drag-over');
            });
            shell.addEventListener('drop', function(ev) {
                ev.preventDefault();
                shell.classList.remove('is-drag-over');
                if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length > 0) {
                    manejarArchivosPuente(ev.dataTransfer.files);
                }
            });
        }

        // Soporte Ctrl+V para pegar capturas/imágenes directamente en PC
        var inp = document.getElementById('puente-msg-input');
        if (inp && !inp._puentePasteBound) {
            inp._puentePasteBound = true;
            inp.addEventListener('paste', function(ev) {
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
            if (file.size > 45 * 1024 * 1024) {
                alert('El archivo "' + file.name + '" supera el límite de 45 MB por archivo.');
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
            alert('Sin conexión con Firebase Storage/Firestore.');
            return;
        }
        PUENTE.subiendo = true;
        var st = document.getElementById('puente-upload-status');
        if (st) {
            st.style.display = 'block';
            st.textContent = blob ? ('⏳ Subiendo "' + (meta.nombreArchivo || 'archivo') + '"...') : '⏳ Enviando mensaje...';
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
            if (typeof mostrarToastMonarca === 'function') {
                mostrarToastMonarca(blob ? '📡 Archivo enviado al Puente PC ↔ Teléfono' : '💬 Mensaje guardado en el Puente', '📡');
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
            if (btn) { btn.classList.remove('is-recording'); btn.textContent = '🎤 Audio'; }
            return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert('Tu navegador no permite grabar audio directo; usa 📎 Archivo para subir un audio.');
            return;
        }
        try {
            var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            PUENTE.audioChunks = [];
            var rec = new MediaRecorder(stream);
            PUENTE.mediaRecorder = rec;
            PUENTE.grabando = true;
            if (btn) { btn.classList.add('is-recording'); btn.textContent = '⏹ Detener'; }

            rec.ondataavailable = function(e) {
                if (e.data && e.data.size > 0) PUENTE.audioChunks.push(e.data);
            };
            rec.onstop = function() {
                stream.getTracks().forEach(function(t) { t.stop(); });
                var blob = new Blob(PUENTE.audioChunks, { type: rec.mimeType || 'audio/webm' });
                var ext = (rec.mimeType && rec.mimeType.indexOf('mp4') !== -1) ? 'm4a' : 'webm';
                _subirElementoPuente({
                    tipo: 'audio',
                    texto: '',
                    nombreArchivo: 'Nota_de_voz_' + new Date().toISOString().slice(11, 19).replace(/:/g, '-') + '.' + ext,
                    mimeType: blob.type,
                    tamano: blob.size
                }, blob);
            };
            rec.start();
        } catch (err) {
            alert('No se pudo acceder al micrófono: ' + (err && err.message ? err.message : 'permiso denegado'));
        }
    }

    function copiarTextoPuente(id) {
        var it = PUENTE.items.find(function(x) { return x && x.id === id; });
        if (!it || !it.texto) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(it.texto).then(function() {
                if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('📋 Copiado al portapapeles', '📋');
            });
        }
    }

    async function toggleFijarPuente(id) {
        var it = PUENTE.items.find(function(x) { return x && x.id === id; });
        if (!it) return;
        var nuevo = !it.fijado;
        it.fijado = nuevo;
        if (window.MonarcaCloud && typeof window.MonarcaCloud.toggleFijadoPuenteArchivos === 'function') {
            await window.MonarcaCloud.toggleFijadoPuenteArchivos(it.id, nuevo);
        }
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca(nuevo ? '📌 Elemento fijado arriba' : 'Elemento desfijado', '📌');
        }
    }

    async function eliminarItemPuente(id) {
        var it = PUENTE.items.find(function(x) { return x && x.id === id; });
        if (!it) return;
        if (!confirm('¿Eliminar este elemento del Puente de Archivos?')) return;
        if (window.MonarcaCloud && typeof window.MonarcaCloud.eliminarItemPuenteArchivos === 'function') {
            await window.MonarcaCloud.eliminarItemPuenteArchivos(it.id, it.rutaStorage || '');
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
        document.addEventListener('DOMContentLoaded', function() {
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
        copiarTexto: copiarTextoPuente,
        toggleFijar: toggleFijarPuente,
        eliminar: eliminarItemPuente
    };
})();
