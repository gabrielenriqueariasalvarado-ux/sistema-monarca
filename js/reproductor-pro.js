// ==========================================================================
// REPRODUCTOR PRO ESTILO SPOTIFY (v12.31)
// ==========================================================================
// - Vista Inicio: Pills (Todas | Música | Wrapped), Grid 2x4 de Playlists,
//   Tarjeta Wrapped 2026 con estadísticas reales, Carrusel de Estaciones por Artista.
// - Vista Tu Biblioteca: Playlists, Artistas, Carpetas, Pistas, Top + Vista Lista/Grid.
// - Vista Buscar: Buscador instantáneo por canción, artista o playlist.
// - Mini-Player Spotify flotante + Reproductor Pantalla Completa "Now Playing"
//   con scrubber, controles Spotify, Sleep Timer, "Acerca del artista" y "Créditos".

(function() {
    'use strict';

    var SP_UI = {
        tab: 'inicio',       // 'inicio' | 'buscar' | 'biblioteca'
        homeFilter: 'todas', // 'todas' | 'musica' | 'wrapped'
        libFilter: 'playlists', // 'playlists' | 'artistas' | 'carpetas' | 'pistas' | 'top'
        libGridMode: false,
        libSortAZ: false,
        nowPlayingOpen: false,
        selectedArtist: null,
        timerId: null
    };

    var STATION_COLORS = [
        'linear-gradient(150deg, #5eead4 0%, #0d9488 100%)',
        'linear-gradient(150deg, #fdba74 0%, #ea580c 100%)',
        'linear-gradient(150deg, #fde047 0%, #ca8a04 100%)',
        'linear-gradient(150deg, #c4b5fd 0%, #7c3aed 100%)',
        'linear-gradient(150deg, #f9a8d4 0%, #db2777 100%)',
        'linear-gradient(150deg, #93c5fd 0%, #2563eb 100%)'
    ];

    var PLAYLIST_GRADIENTS = [
        'linear-gradient(135deg, #4338ca, #38bdf8)',
        'linear-gradient(135deg, #be123c, #fb7185)',
        'linear-gradient(135deg, #047857, #34d399)',
        'linear-gradient(135deg, #b45309, #fbbf24)',
        'linear-gradient(135deg, #7e22ce, #e879f9)',
        'linear-gradient(135deg, #0f766e, #2dd4bf)'
    ];

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getMP() {
        return window.MonarcaPlayer || null;
    }

    function getState() {
        var mp = getMP();
        return (mp && typeof mp.getState === 'function') ? mp.getState() : null;
    }

    function parseTrackMeta(c) {
        if (!c) return { titulo: 'Sin título', artista: 'Artista desconocido' };
        var titulo = String(c.titulo || c.nombre || 'Sin título').replace(/\.(mp3|m4a|wav|ogg|aac|flac)$/i, '').trim();
        var artista = String(c.artista || '').trim();
        if ((!artista || /^artista desconocido$/i.test(artista)) && titulo.indexOf(' - ') !== -1) {
            var parts = titulo.split(' - ');
            artista = parts[0].trim();
            titulo = parts.slice(1).join(' - ').trim() || titulo;
        }
        return {
            titulo: titulo || 'Sin título',
            artista: artista || 'Artista desconocido'
        };
    }

    function getArtworkForSong(st, songId) {
        if (!st || !st.artworkCache || !songId) return '';
        var art = st.artworkCache[songId];
        return (art && art !== 'none') ? art : '';
    }

    function getArtworkForPlaylist(st, pl) {
        if (!st || !pl || !Array.isArray(pl.cancionIds)) return '';
        for (var i = 0; i < pl.cancionIds.length; i++) {
            var art = getArtworkForSong(st, pl.cancionIds[i]);
            if (art) return art;
        }
        return '';
    }

    function agruparArtistas(st) {
        var map = {};
        var songs = (st && Array.isArray(st.canciones)) ? st.canciones : [];
        songs.forEach(function(c) {
            if (!c) return;
            var meta = parseTrackMeta(c);
            var key = meta.artista;
            if (!key || /^artista desconocido$/i.test(key)) return;
            if (!map[key]) {
                map[key] = { nombre: key, canciones: [], art: '' };
            }
            map[key].canciones.push(c);
            if (!map[key].art) {
                map[key].art = getArtworkForSong(st, c.id);
            }
        });
        return Object.keys(map).map(function(k) { return map[k]; }).sort(function(a, b) {
            return b.canciones.length - a.canciones.length;
        });
    }

    function calcularResumenWrapped(st) {
        var stats = (st && st.playStats && typeof st.playStats === 'object') ? st.playStats : {};
        var totalPlays = 0;
        Object.keys(stats).forEach(function(k) {
            var v = stats[k];
            totalPlays += (typeof v === 'number') ? v : (Number(v && v.count) || 0);
        });
        var mp = getMP();
        var topList = (mp && typeof mp.obtenerTopCancionesLista === 'function') ? mp.obtenerTopCancionesLista() : [];
        var topSong = topList[0] ? parseTrackMeta(topList[0]) : null;
        return {
            totalPlays: totalPlays,
            topSong: topSong,
            totalSongs: (st && Array.isArray(st.canciones)) ? st.canciones.length : 0,
            totalPlaylists: (st && Array.isArray(st.playlists)) ? st.playlists.length : 0
        };
    }

    function fmtSec(sec) {
        var s = Math.max(0, Math.floor(Number(sec) || 0));
        var m = Math.floor(s / 60);
        var r = s % 60;
        return m + ':' + (r < 10 ? '0' : '') + r;
    }

    // ==========================================================================
    // 1. NAVEGACIÓN DE TABS SPOTIFY (INICIO | BUSCAR | TU BIBLIOTECA | CREAR)
    // ==========================================================================

    function setTabSpotify(tab) {
        SP_UI.tab = tab;
        SP_UI.selectedArtist = null;

        ['inicio', 'buscar', 'biblioteca'].forEach(function(t) {
            var btn = document.getElementById('sp-nav-' + t);
            if (btn) {
                btn.classList.toggle('is-active', t === tab);
                btn.classList.toggle('is-green', t === tab);
            }
        });

        var homePane = document.getElementById('sp-pane-inicio');
        var libCard = document.querySelector('#vista-reproductor .player-library-card');
        var heroCard = document.getElementById('player-hero-card');
        var searchWrap = document.querySelector('#vista-reproductor .player-search-wrap');
        var subtabsBar = document.querySelector('#vista-reproductor .player-subtabs-bar');
        var libHeader = document.querySelector('#vista-reproductor .player-lib-header');
        var spLibTop = document.getElementById('sp-library-topbar');

        // El hero card original queda oculto cuando usamos la experiencia Spotify Pro
        // (todos sus IDs siguen vivos para el motor de audio)
        if (heroCard) heroCard.classList.add('sp-hidden-engine');

        if (tab === 'inicio') {
            if (homePane) homePane.style.display = 'block';
            if (libCard) libCard.style.display = 'none';
            renderInicioSpotify();
        } else if (tab === 'buscar') {
            if (homePane) homePane.style.display = 'none';
            if (libCard) libCard.style.display = 'block';
            if (spLibTop) spLibTop.style.display = 'none';
            if (libHeader) libHeader.style.display = 'none';
            if (subtabsBar) subtabsBar.style.display = 'none';
            if (searchWrap) searchWrap.style.display = 'block';
            var mp = getMP();
            if (mp && typeof mp.cambiarSubtab === 'function') mp.cambiarSubtab('todas');
            var inp = document.getElementById('input-buscar-cancion-player');
            if (inp) setTimeout(function() { inp.focus(); }, 60);
        } else {
            // 'biblioteca'
            if (homePane) homePane.style.display = 'none';
            if (libCard) libCard.style.display = 'block';
            if (spLibTop) spLibTop.style.display = 'block';
            if (libHeader) libHeader.style.display = 'none';
            if (subtabsBar) subtabsBar.style.display = 'none';
            if (searchWrap) searchWrap.style.display = 'none';
            renderBibliotecaSpotifyBar();
            aplicarFiltroBibliotecaSpotify(SP_UI.libFilter);
        }

        actualizarMiniPlayerSpotify();
    }

    function setHomeFilterSpotify(f) {
        SP_UI.homeFilter = f;
        renderInicioSpotify();
    }

    function aplicarFiltroBibliotecaSpotify(f) {
        SP_UI.libFilter = f;
        SP_UI.selectedArtist = null;
        renderBibliotecaSpotifyBar();

        var customHost = document.getElementById('sp-lib-custom-host');
        var nativeList = document.getElementById('reproductor-lista-canciones');
        var mp = getMP();

        if (f === 'artistas') {
            if (customHost) customHost.style.display = 'block';
            if (nativeList) nativeList.style.display = 'none';
            renderArtistasBiblioteca();
            return;
        }

        if (customHost) customHost.style.display = 'none';
        if (nativeList) nativeList.style.display = 'block';

        if (mp && typeof mp.cambiarSubtab === 'function') {
            if (f === 'playlists') mp.cambiarSubtab('playlists');
            else if (f === 'carpetas') mp.cambiarSubtab('carpetas');
            else if (f === 'top') mp.cambiarSubtab('top');
            else mp.cambiarSubtab('todas');
        }
    }

    function renderBibliotecaSpotifyBar() {
        var host = document.getElementById('sp-library-topbar');
        if (!host) return;
        var st = getState();
        var nSongs = (st && Array.isArray(st.canciones)) ? st.canciones.length : 0;
        var pills = [
            { id: 'playlists', label: 'Playlists' },
            { id: 'artistas', label: 'Artistas' },
            { id: 'pistas', label: 'Pistas (' + nSongs + ')' },
            { id: 'carpetas', label: 'Carpetas' },
            { id: 'top', label: 'Top' }
        ];

        host.innerHTML =
            '<div class="sp-lib-head">' +
                '<div class="sp-lib-head-left">' +
                    '<div class="sp-avatar-circle">G</div>' +
                    '<h2>Tu biblioteca</h2>' +
                '</div>' +
                '<div class="sp-lib-head-actions">' +
                    '<button type="button" class="sp-icon-btn" onclick="SpMusic.setTab(\'buscar\')" title="Buscar">🔍</button>' +
                    '<button type="button" class="sp-icon-btn" onclick="SpMusic.toggleCrearSheet(true)" title="Crear lista o importar">＋</button>' +
                '</div>' +
            '</div>' +
            '<div class="sp-pills-row">' +
                pills.map(function(p) {
                    return '<button type="button" class="sp-pill' + (SP_UI.libFilter === p.id ? ' is-active' : '') + '" onclick="SpMusic.setLibFilter(\'' + p.id + '\')">' + esc(p.label) + '</button>';
                }).join('') +
            '</div>';
    }

    function renderArtistasBiblioteca() {
        var host = document.getElementById('sp-lib-custom-host');
        if (!host) return;
        var st = getState();
        var artistas = agruparArtistas(st);

        if (SP_UI.selectedArtist) {
            var artObj = artistas.find(function(a) { return a.nombre === SP_UI.selectedArtist; });
            var tracks = artObj ? artObj.canciones : [];
            host.innerHTML =
                '<div class="sp-artist-detail-head">' +
                    '<button type="button" class="sp-pill" onclick="SpMusic.cerrarArtista()">← Artistas</button>' +
                    '<div class="sp-artist-detail-title">' + esc(SP_UI.selectedArtist) + ' <small>(' + tracks.length + ' pistas)</small></div>' +
                    (tracks.length ? '<button type="button" class="sp-play-green-btn" onclick="window.MonarcaPlayer.reproducirPorId(\'' + esc(tracks[0].id) + '\')">▶</button>' : '') +
                '</div>' +
                '<div class="sp-track-rows">' +
                    tracks.map(function(c) {
                        var m = parseTrackMeta(c);
                        var art = getArtworkForSong(st, c.id);
                        var active = st && st.cancionActual && st.cancionActual.id === c.id;
                        return '<div class="sp-track-row' + (active ? ' is-playing' : '') + '" onclick="window.MonarcaPlayer.reproducirPorId(\'' + esc(c.id) + '\')">' +
                            '<div class="sp-track-thumb">' + (art ? '<img src="' + esc(art) + '" alt="">' : '🎵') + '</div>' +
                            '<div class="sp-track-info"><strong>' + esc(m.titulo) + '</strong><small>' + esc(m.artista) + '</small></div>' +
                            '<button type="button" class="sp-row-plus" onclick="event.stopPropagation(); window.MonarcaPlayer.abrirModalAgregarPlaylist(\'' + esc(c.id) + '\')" title="Añadir a playlist">⊕</button>' +
                        '</div>';
                    }).join('') +
                '</div>';
            return;
        }

        if (!artistas.length) {
            host.innerHTML = '<div class="sp-empty-box">Aún no hay artistas detectados en tus pistas. Importa tus MP3 o concede permiso de música para ver tus artistas aquí.</div>';
            return;
        }

        host.innerHTML = '<div class="sp-lib-rows">' +
            artistas.map(function(a, idx) {
                var ini = a.nombre.slice(0, 2).toUpperCase();
                return '<div class="sp-lib-row" onclick="SpMusic.abrirArtista(\'' + esc(a.nombre).replace(/'/g, '&#39;') + '\')">' +
                    '<div class="sp-lib-thumb is-round" style="background:' + STATION_COLORS[idx % STATION_COLORS.length] + ';">' +
                        (a.art ? '<img src="' + esc(a.art) + '" alt="">' : '<span>' + esc(ini) + '</span>') +
                    '</div>' +
                    '<div class="sp-lib-meta">' +
                        '<strong>' + esc(a.nombre) + '</strong>' +
                        '<small>Artista · ' + a.canciones.length + (a.canciones.length === 1 ? ' pista' : ' pistas') + '</small>' +
                    '</div>' +
                '</div>';
            }).join('') +
        '</div>';
    }

    // ==========================================================================
    // 2. VISTA INICIO ESTILO SPOTIFY (GRID 2x4 + WRAPPED + ESTACIONES RADIO)
    // ==========================================================================

    function renderInicioSpotify() {
        var host = document.getElementById('sp-pane-inicio');
        if (!host) return;
        var st = getState();
        var playlists = (st && Array.isArray(st.playlists)) ? st.playlists : [];
        var artistas = agruparArtistas(st);

        // Construir tarjetas rápidas 2 columnas simétricas (Playlists + Top + Todas)
        var quickCards = [];
        playlists.slice(0, 6).forEach(function(pl, idx) {
            var isCurPl = st && st.playlistSeleccionada === pl.id && st.reproduciendo;
            quickCards.push({
                title: pl.nombre || 'Playlist',
                art: getArtworkForPlaylist(st, pl),
                bg: PLAYLIST_GRADIENTS[idx % PLAYLIST_GRADIENTS.length],
                ico: '🎵',
                playing: isCurPl,
                onclick: "SpMusic.abrirPlaylistDesdeInicio('" + esc(pl.id) + "')"
            });
        });

        quickCards.push({
            title: 'Top Más Escuchadas',
            art: '',
            bg: 'linear-gradient(135deg, #4f46e5, #a855f7)',
            ico: '♥',
            playing: false,
            onclick: "SpMusic.setTab('biblioteca'); SpMusic.setLibFilter('top');"
        });

        // Asegurar cuadrícula simétrica par (2 columnas sin tarjetas huérfanas)
        if (quickCards.length % 2 !== 0) {
            quickCards.push({
                title: 'Todas mis pistas',
                art: '',
                bg: 'linear-gradient(135deg, #059669, #10b981)',
                ico: '🎧',
                playing: false,
                onclick: "SpMusic.setTab('biblioteca'); SpMusic.setLibFilter('pistas');"
            });
        }

        var html = '';

        // Grid 2 columnas limpio de Playlists rápidas
        html += '<div class="sp-quick-grid">' +
            quickCards.slice(0, 8).map(function(c) {
                return '<button type="button" class="sp-quick-card" onclick="' + c.onclick + '">' +
                    '<div class="sp-quick-thumb" style="background:' + c.bg + ';">' +
                        (c.art ? '<img src="' + esc(c.art) + '" alt="">' : '<span>' + c.ico + '</span>') +
                    '</div>' +
                    '<span class="sp-quick-title">' + esc(c.title) + '</span>' +
                    (c.playing ? '<span class="sp-eq-dots">•••</span>' : '') +
                '</button>';
            }).join('') +
        '</div>';

        // Controles rápidos de biblioteca y reproducción (reemplazando la barra inferior duplicada)
        var shufOn = !!(st && st.shuffle);
        var smartOn = !!(st && st.modoInteligente);
        html +=
            '<div class="sp-quick-tools-bar">' +
                '<button type="button" class="sp-tool-chip' + (shufOn ? ' is-on' : '') + '" onclick="window.MonarcaPlayer && window.MonarcaPlayer.toggleShuffle(); SpMusic.refresh();">🔀 Aleatorio</button>' +
                '<button type="button" class="sp-tool-chip' + (smartOn ? ' is-on' : '') + '" onclick="window.MonarcaPlayer && window.MonarcaPlayer.toggleModoInteligente(); SpMusic.refresh();">✨ Inteligente</button>' +
                '<button type="button" class="sp-tool-chip" onclick="SpMusic.abrirNowPlaying(true); setTimeout(function(){ SpMusic.toggleSleepSheet(); }, 80);">🌙 Dormir</button>' +
                '<button type="button" class="sp-tool-chip" onclick="window.MonarcaPlayer && window.MonarcaPlayer.solicitarPermisoYScanNativo && window.MonarcaPlayer.solicitarPermisoYScanNativo();">🔄 Escanear</button>' +
            '</div>';

        // Carrusel "Estaciones recomendadas" por Artista
        html += '<div class="sp-section-title">Estaciones por artista</div>';
        if (artistas.length > 0) {
            html += '<div class="sp-stations-carousel">' +
                artistas.slice(0, 10).map(function(a, idx) {
                    var bg = STATION_COLORS[idx % STATION_COLORS.length];
                    var ini = a.nombre.slice(0, 2).toUpperCase();
                    return '<div class="sp-station-card" style="background:' + bg + ';" onclick="SpMusic.reproducirEstacionArtista(\'' + esc(a.nombre).replace(/'/g, '&#39;') + '\')">' +
                        '<div class="sp-station-top"><span>●</span><span>RADIO</span></div>' +
                        '<div class="sp-station-circle">' +
                            (a.art ? '<img src="' + esc(a.art) + '" alt="">' : '<span>' + esc(ini) + '</span>') +
                        '</div>' +
                        '<div class="sp-station-name">' + esc(a.nombre) + '</div>' +
                        '<div class="sp-station-sub">' + a.canciones.length + ' pistas en tu biblioteca</div>' +
                    '</div>';
                }).join('') +
            '</div>';
        } else {
            html += '<div class="sp-empty-box">Importa tus canciones MP3 o escanea tu carpeta SnapTube para generar tus Estaciones por artista automáticamente.<br><br>' +
                '<button type="button" class="sp-wrapped-cta" onclick="SpMusic.toggleCrearSheet(true)">+ Importar Música</button>' +
            '</div>';
        }

        host.innerHTML = html;
    }

    function abrirPlaylistDesdeInicio(plId) {
        SP_UI.libFilter = 'playlists';
        setTabSpotify('biblioteca');
        var mp = getMP();
        if (mp && typeof mp.seleccionarPlaylist === 'function') {
            mp.seleccionarPlaylist(plId);
        }
    }

    function reproducirEstacionArtista(nombreArtista) {
        var st = getState();
        var artistas = agruparArtistas(st);
        var artObj = artistas.find(function(a) { return a.nombre === nombreArtista; });
        if (artObj && artObj.canciones.length > 0 && window.MonarcaPlayer) {
            window.MonarcaPlayer.reproducirPorId(artObj.canciones[0].id);
            SP_UI.selectedArtist = nombreArtista;
            SP_UI.libFilter = 'artistas';
            setTabSpotify('biblioteca');
            SP_UI.selectedArtist = nombreArtista;
            renderArtistasBiblioteca();
        }
    }

    // ==========================================================================
    // 3. MINI-PLAYER FLOTANTE + PANTALLA COMPLETA "NOW PLAYING" (SPOTIFY)
    // ==========================================================================

    function actualizarMiniPlayerSpotify() {
        var st = getState();
        var mini = document.getElementById('sp-mini-player');
        if (!mini) return;

        var cur = st && st.cancionActual;
        var playing = !!(st && st.reproduciendo);
        var meta = cur ? parseTrackMeta(cur) : { titulo: 'Sin canción activa', artista: 'Elige una pista de tu biblioteca' };
        var art = cur ? getArtworkForSong(st, cur.id) : '';

        var img = document.getElementById('sp-mini-art-img');
        var ph = document.getElementById('sp-mini-art-ph');
        if (img && ph) {
            if (art) {
                img.src = art;
                img.style.display = 'block';
                ph.style.display = 'none';
            } else {
                img.style.display = 'none';
                ph.style.display = 'flex';
            }
        }

        var tEl = document.getElementById('sp-mini-title');
        var aEl = document.getElementById('sp-mini-artist');
        var pBtn = document.getElementById('sp-mini-play-btn');
        if (tEl) tEl.textContent = meta.titulo;
        if (aEl) aEl.textContent = meta.artista;
        if (pBtn) pBtn.textContent = playing ? '⏸' : '▶';

        // Progreso real desde el slider existente
        var slider = document.getElementById('player-seek-slider');
        var pct = slider ? (Number(slider.getAttribute('aria-valuenow')) || 0) : 0;
        var bar = document.getElementById('sp-mini-progress-fill');
        if (bar) bar.style.width = Math.max(0, Math.min(100, pct)) + '%';

        if (SP_UI.nowPlayingOpen) {
            sincronizarNowPlayingUI();
        }
    }

    function abrirNowPlayingSpotify(abrir) {
        SP_UI.nowPlayingOpen = (typeof abrir === 'boolean') ? abrir : !SP_UI.nowPlayingOpen;
        var ov = document.getElementById('sp-now-playing-overlay');
        if (!ov) return;
        ov.style.display = SP_UI.nowPlayingOpen ? 'flex' : 'none';
        if (SP_UI.nowPlayingOpen) {
            sincronizarNowPlayingUI();
        }
    }

    function sincronizarNowPlayingUI() {
        var st = getState();
        var cur = st && st.cancionActual;
        var playing = !!(st && st.reproduciendo);
        var meta = cur ? parseTrackMeta(cur) : { titulo: 'Ninguna canción', artista: 'Tu biblioteca' };
        var art = cur ? getArtworkForSong(st, cur.id) : '';

        // Contexto superior ("Reproduciendo desde Playlist · X")
        var ctxSub = document.getElementById('sp-np-context-name');
        if (ctxSub) {
            var plName = 'Tu biblioteca';
            if (st && st.playlistSeleccionada && Array.isArray(st.playlists)) {
                var plFound = st.playlists.find(function(p) { return p.id === st.playlistSeleccionada; });
                if (plFound) plName = plFound.nombre;
            } else if (cur && cur.carpeta) {
                plName = cur.carpeta;
            }
            ctxSub.textContent = plName;
        }

        // Fondo dinámico y carátula
        var bg = document.getElementById('sp-np-bg-blur');
        var img = document.getElementById('sp-np-art-img');
        var ph = document.getElementById('sp-np-art-ph');
        if (bg) {
            bg.style.backgroundImage = art ? ('url("' + art.replace(/"/g, '\\"') + '")') : 'none';
        }
        if (img && ph) {
            if (art) {
                img.src = art;
                img.style.display = 'block';
                ph.style.display = 'none';
            } else {
                img.style.display = 'none';
                ph.style.display = 'flex';
            }
        }

        var tEl = document.getElementById('sp-np-title');
        var aEl = document.getElementById('sp-np-artist');
        if (tEl) tEl.textContent = meta.titulo;
        if (aEl) aEl.textContent = meta.artista;

        var playBtn = document.getElementById('sp-np-play-btn');
        if (playBtn) playBtn.textContent = playing ? '⏸' : '▶';

        var shufBtn = document.getElementById('sp-np-shuffle-btn');
        if (shufBtn) shufBtn.classList.toggle('is-green-active', !!(st && st.shuffle));

        var repBtn = document.getElementById('sp-np-repeat-btn');
        if (repBtn) {
            var rep = (st && st.repeat) || 'off';
            repBtn.classList.toggle('is-green-active', rep !== 'off');
            repBtn.textContent = rep === 'one' ? '🔂' : '🔁';
        }

        var smartBtn = document.getElementById('sp-np-smart-btn');
        if (smartBtn) smartBtn.classList.toggle('is-green-active', !!(st && st.modoInteligente));

        // Tiempos y scrubber
        var tCur = document.getElementById('player-time-current');
        var tDur = document.getElementById('player-time-duration');
        var npCur = document.getElementById('sp-np-time-cur');
        var npDur = document.getElementById('sp-np-time-dur');
        if (npCur && tCur) npCur.textContent = tCur.textContent;
        if (npDur && tDur) npDur.textContent = tDur.textContent;

        var sliderOrig = document.getElementById('player-seek-slider');
        var pct = sliderOrig ? (Number(sliderOrig.getAttribute('aria-valuenow')) || 0) : 0;
        var npRange = document.getElementById('sp-np-seek-range');
        if (npRange && document.activeElement !== npRange) {
            npRange.value = pct;
            npRange.style.setProperty('--sp-pct', pct + '%');
        }

        // Tarjeta "Acerca del artista" y "Créditos" (justo debajo al bajar)
        var aboutBox = document.getElementById('sp-np-about-artist');
        if (aboutBox) {
            var artistas = agruparArtistas(st);
            var artData = artistas.find(function(x) { return x.nombre === meta.artista; });
            var countTracks = artData ? artData.canciones.length : 1;
            var mp = getMP();
            var playsCur = (cur && mp && typeof mp.obtenerReproduccionesCancion === 'function') ? mp.obtenerReproduccionesCancion(cur) : 0;

            aboutBox.innerHTML =
                '<div class="sp-np-card">' +
                    '<div class="sp-np-card-banner" style="' + (art ? ('background-image:url(\'' + art.replace(/'/g, "\\'") + '\')') : 'background:linear-gradient(135deg,#1e293b,#0f172a)') + ';">' +
                        '<span class="sp-np-card-badge">Acerca del artista</span>' +
                    '</div>' +
                    '<div class="sp-np-card-body">' +
                        '<div class="sp-np-artist-row">' +
                            '<div>' +
                                '<div class="sp-np-artist-name">' + esc(meta.artista) + ' <span style="color:#38bdf8;">✔</span></div>' +
                                '<div class="sp-np-artist-sub">' + countTracks + (countTracks === 1 ? ' pista en tu biblioteca' : ' pistas en tu biblioteca') + ' · 🎧 ' + playsCur + ' rep.</div>' +
                            '</div>' +
                            '<button type="button" class="sp-outline-pill" onclick="SpMusic.abrirNowPlaying(false); SpMusic.reproducirEstacionArtista(\'' + esc(meta.artista).replace(/'/g, '&#39;') + '\')">Ver pistas</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="sp-np-card sp-np-credits-card">' +
                    '<div class="sp-np-credits-head"><strong>Detalles y Créditos</strong><span>Offline Pro</span></div>' +
                    '<div class="sp-np-credit-row"><div><strong>' + esc(meta.artista) + '</strong><small>Artista principal</small></div></div>' +
                    '<div class="sp-np-credit-row"><div><strong>' + esc((cur && cur.carpeta) || 'Biblioteca Principal') + '</strong><small>Carpeta / Origen</small></div></div>' +
                    '<div class="sp-np-credit-row"><div><strong>' + playsCur + ' reproducciones</strong><small>Historial en tu dispositivo</small></div></div>' +
                '</div>';
        }
    }

    function seekDesdeNowPlaying(pctVal) {
        var mp = getMP();
        if (mp && typeof mp.cambiarSeek === 'function') {
            mp.cambiarSeek(Number(pctVal));
        }
        var r = document.getElementById('sp-np-seek-range');
        if (r) r.style.setProperty('--sp-pct', pctVal + '%');
    }

    function toggleCrearSheet(abrir) {
        var sheet = document.getElementById('sp-create-sheet');
        var back = document.getElementById('sp-create-backdrop');
        if (!sheet || !back) return;
        var show = (typeof abrir === 'boolean') ? abrir : (sheet.style.display !== 'block');
        sheet.style.display = show ? 'block' : 'none';
        back.style.display = show ? 'block' : 'none';
    }

    function toggleSleepSheetNowPlaying() {
        var box = document.getElementById('sp-np-sleep-box');
        if (!box) return;
        box.style.display = (box.style.display === 'flex') ? 'none' : 'flex';
    }

    function iniciarPollingUI() {
        if (SP_UI.timerId) clearInterval(SP_UI.timerId);
        var lastSongs = -1;
        var lastPls = -1;
        SP_UI.timerId = setInterval(function() {
            var vista = document.getElementById('vista-reproductor');
            if (!vista || !vista.classList.contains('active')) return;
            var st = getState();
            var nSongs = (st && Array.isArray(st.canciones)) ? st.canciones.length : 0;
            var nPls = (st && Array.isArray(st.playlists)) ? st.playlists.length : 0;
            if (nSongs !== lastSongs || nPls !== lastPls) {
                lastSongs = nSongs;
                lastPls = nPls;
                if (SP_UI.tab === 'inicio') renderInicioSpotify();
                else if (SP_UI.tab === 'biblioteca') renderBibliotecaSpotifyBar();
            }
            var volOrig = document.getElementById('player-volume-slider');
            var volNp = document.getElementById('sp-np-vol-range');
            if (volOrig && volNp && document.activeElement !== volNp) {
                volNp.value = volOrig.value;
            }
            actualizarMiniPlayerSpotify();
        }, 700);
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('keydown', function(ev) {
            if (ev.key !== 'Escape') return;
            if (SP_UI.nowPlayingOpen) {
                abrirNowPlayingSpotify(false);
            } else if (typeof window.cerrarConsejeroUniversalIA === 'function') {
                var m = document.getElementById('modal-consejero-universal-ia');
                if (m && m.style.display !== 'none') window.cerrarConsejeroUniversalIA();
            }
        });
    }

    function initSpotifyPro() {
        var vista = document.getElementById('vista-reproductor');
        if (!vista) return;
        setTabSpotify('inicio');
        iniciarPollingUI();
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function() { setTimeout(initSpotifyPro, 420); });
        } else {
            setTimeout(initSpotifyPro, 450);
        }
    }

    window.SpMusic = {
        setTab: setTabSpotify,
        setHomeFilter: setHomeFilterSpotify,
        setLibFilter: aplicarFiltroBibliotecaSpotify,
        abrirPlaylistDesdeInicio: abrirPlaylistDesdeInicio,
        reproducirEstacionArtista: reproducirEstacionArtista,
        abrirArtista: function(nom) { SP_UI.selectedArtist = nom; renderArtistasBiblioteca(); },
        cerrarArtista: function() { SP_UI.selectedArtist = null; renderArtistasBiblioteca(); },
        abrirNowPlaying: abrirNowPlayingSpotify,
        seek: seekDesdeNowPlaying,
        toggleCrearSheet: toggleCrearSheet,
        toggleSleepSheet: toggleSleepSheetNowPlaying,
        refresh: function() {
            if (SP_UI.tab === 'inicio') renderInicioSpotify();
            actualizarMiniPlayerSpotify();
        }
    };
})();
