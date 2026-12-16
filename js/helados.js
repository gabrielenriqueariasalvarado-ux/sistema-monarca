// ==========================================================================
// SUB-APP LABORES: HELADOS · RECETAS POR LITRO, MATERIALES Y PRODUCCIÓN (v12.05)
// ==========================================================================
// - Gestión de stock de materiales/insumos (ml, g, unids, kg, L) con alertas de compra.
// - Calculadora "¿Qué necesito comprar para preparar X litros de [Receta]?".
// - Recetas estandarizadas a 1 Litro (vasitos, conos, paletas, tetas, tarrinas).
// - Producción de lotes por litros: descuenta ingredientes del stock de materiales
//   y genera/suma automáticamente los helados terminados en Almacén & Ventas.

(function() {
    'use strict';

    var HELADOS_FORMATOS = [
        { id: 'Vasitos', icono: '🍨' },
        { id: 'Conos', icono: '🍦' },
        { id: 'Paletas', icono: '🍡' },
        { id: 'Tetas / Bolis', icono: '🧊' },
        { id: 'Tarrinas', icono: '🥣' },
        { id: 'Otro', icono: '🍧' }
    ];

    var HELADOS_UI = {
        tab: 'recetas',        // 'recetas' | 'materiales' | 'almacen' | 'notas'
        calcRecetaId: '',
        calcLitros: 2
    };

    function escHel(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function fmtNumHel(n) {
        var v = Number(n) || 0;
        if (Math.abs(v - Math.round(v)) < 0.005) return String(Math.round(v));
        return v.toFixed(2).replace(/\.?0+$/, '');
    }

    function genIdHel(pref) {
        return pref + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    }

    function asegurarEstructuraHelados() {
        if (typeof asegurarEstructuraReposteria === 'function') {
            asegurarEstructuraReposteria();
        } else {
            if (!window.APP_STATE) window.APP_STATE = {};
            if (!APP_STATE.subappReposteria) {
                APP_STATE.subappReposteria = { enPlaneacion: false, notasPlaneacion: '', notasUpdatedAt: 0, ideas: [] };
            }
        }
        var st = APP_STATE.subappReposteria;
        if (!Array.isArray(st.materiales)) st.materiales = [];
        if (!Array.isArray(st.recetas)) st.recetas = [];
        if (!Array.isArray(st.producciones)) st.producciones = [];
        if (!Array.isArray(st.ideas)) st.ideas = [];
        return st;
    }

    function guardarHelados(forzarCloud) {
        if (typeof MonarcaDB !== 'undefined' && typeof MonarcaDB.save === 'function') {
            MonarcaDB.save(APP_STATE, !!forzarCloud);
        }
    }

    function buscarMaterialHelados(matId) {
        var st = asegurarEstructuraHelados();
        return st.materiales.find(function(m) { return m && m.id === matId; }) || null;
    }

    function buscarRecetaHelados(recId) {
        var st = asegurarEstructuraHelados();
        return st.recetas.find(function(r) { return r && r.id === recId; }) || null;
    }

    // ==========================================================================
    // 1. CÁLCULOS DE COSTO, CAPACIDAD EN LITROS Y FALTANTES
    // ==========================================================================

    function evaluarRecetaHelados(receta) {
        var ings = Array.isArray(receta && receta.ingredientes) ? receta.ingredientes : [];
        var costoPorLitro = 0;
        var maxLitros = ings.length > 0 ? Infinity : 0;
        var faltantes1L = [];

        ings.forEach(function(ing) {
            var cant = Math.max(0, Number(ing.cantidadPorLitro) || 0);
            var mat = buscarMaterialHelados(ing.materialId);
            if (!mat || cant <= 0) return;

            var costoU = Math.max(0, Number(mat.costoUnitario) || 0);
            costoPorLitro += cant * costoU;

            var stk = Math.max(0, Number(mat.stock) || 0);
            var litPosibles = stk / cant;
            if (litPosibles < maxLitros) maxLitros = litPosibles;

            if (stk < cant) {
                faltantes1L.push({
                    material: mat,
                    necesita: cant,
                    tiene: stk,
                    falta: Math.round((cant - stk) * 100) / 100
                });
            }
        });

        if (!isFinite(maxLitros)) maxLitros = 0;
        maxLitros = Math.floor(maxLitros * 10) / 10;

        var rend = Math.max(1, Number(receta && receta.rendimientoPorLitro) || 1);
        var costoUnidad = costoPorLitro / rend;
        var precioVenta = Math.max(0, Number(receta && receta.precioVenta) || 0);
        var gananciaUnidad = precioVenta - costoUnidad;

        return {
            costoPorLitro: Math.round(costoPorLitro * 100) / 100,
            costoUnidad: Math.round(costoUnidad * 100) / 100,
            precioVenta: precioVenta,
            gananciaUnidad: Math.round(gananciaUnidad * 100) / 100,
            maxLitros: maxLitros,
            faltantes1L: faltantes1L
        };
    }

    function obtenerMaterialesBajoStock() {
        var st = asegurarEstructuraHelados();
        return st.materiales.filter(function(m) {
            if (!m) return false;
            var stk = Number(m.stock) || 0;
            var min = Number(m.stockMinimo) || 0;
            return stk <= min;
        });
    }

    // ==========================================================================
    // 2. RENDER PRINCIPAL DE LA SUB-APP HELADOS
    // ==========================================================================

    function renderizarSubAppHelados() {
        var st = asegurarEstructuraHelados();
        var cont = document.getElementById('subapp-reposteria-content');
        if (!cont) return;

        var snap = (typeof obtenerSnapshotAlmacenReposteria === 'function')
            ? obtenerSnapshotAlmacenReposteria()
            : { totalProductos: 0, totalStock: 0, valorStock: 0, totalCategorias: 0, totalVendidos: 0, productos: [] };

        var bajos = obtenerMaterialesBajoStock();
        var tab = HELADOS_UI.tab || 'recetas';

        var bodyHtml = '';
        if (tab === 'recetas') bodyHtml = renderTabRecetasHelados(st);
        else if (tab === 'materiales') bodyHtml = renderTabMaterialesHelados(st, bajos);
        else if (tab === 'almacen') bodyHtml = renderTabAlmacenHelados(snap, st);
        else bodyHtml = renderTabNotasHelados(st);

        cont.innerHTML = `
            <!-- KPIs 2x2 -->
            <div class="lab-kpi-grid-2x2" style="gap: 10px; margin-bottom: 14px;">
                <div class="hel-kpi-card">
                    <span class="hel-kpi-lbl">Recetas (Base 1L)</span>
                    <div class="hel-kpi-val">${st.recetas.length} <span class="hel-kpi-unit">recetas</span></div>
                </div>
                <div class="hel-kpi-card ${bajos.length > 0 ? 'is-warn' : ''}" onclick="cambiarTabHelados('materiales')" style="cursor:pointer;">
                    <span class="hel-kpi-lbl">Materiales / Stock</span>
                    <div class="hel-kpi-val">${st.materiales.length} <span class="hel-kpi-unit" style="color:${bajos.length > 0 ? '#fca5a5' : '#94a3b8'};">${bajos.length > 0 ? '· ' + bajos.length + ' por comprar' : 'insumos'}</span></div>
                </div>
                <div class="hel-kpi-card" onclick="cambiarTabHelados('almacen')" style="cursor:pointer;">
                    <span class="hel-kpi-lbl">Helados en Almacén</span>
                    <div class="hel-kpi-val" style="color:#fbcfe8;">${snap.totalStock} <span class="hel-kpi-unit">unids</span></div>
                </div>
                <div class="hel-kpi-card">
                    <span class="hel-kpi-lbl">Valor en Almacén</span>
                    <div class="hel-kpi-val" style="color:#34d399;">$${Number(snap.valorStock || 0).toFixed(2)}</div>
                </div>
            </div>

            <!-- 4 Pestañas Compactas -->
            <div class="hel-tabs-bar">
                <button type="button" class="hel-tab-btn ${tab === 'recetas' ? 'active' : ''}" onclick="cambiarTabHelados('recetas')">
                    🍨 Recetas
                </button>
                <button type="button" class="hel-tab-btn ${tab === 'materiales' ? 'active' : ''}" onclick="cambiarTabHelados('materiales')">
                    🧪 Materiales${bajos.length > 0 ? ' <span class="hel-tab-badge">' + bajos.length + '</span>' : ''}
                </button>
                <button type="button" class="hel-tab-btn ${tab === 'almacen' ? 'active' : ''}" onclick="cambiarTabHelados('almacen')">
                    📦 Almacén (${snap.totalStock})
                </button>
                <button type="button" class="hel-tab-btn ${tab === 'notas' ? 'active' : ''}" onclick="cambiarTabHelados('notas')">
                    📝 Notas
                </button>
            </div>

            <div class="hel-tab-panel">${bodyHtml}</div>
        `;
    }

    function cambiarTabHelados(t) {
        HELADOS_UI.tab = t || 'recetas';
        renderizarSubAppHelados();
    }

    // ==========================================================================
    // 3. PESTAÑA 1: RECETAS (BASE 1 LITRO) Y PRODUCCIÓN DE LOTES
    // ==========================================================================

    function renderTabRecetasHelados(st) {
        var header = `
            <div class="hel-sec-head">
                <div>
                    <h3>🍨 Recetas de Helados (Medidas por 1 Litro)</h3>
                    <p>Al preparar un lote se restan los materiales de tu stock y se generan los helados en Almacén.</p>
                </div>
                <button type="button" class="hel-btn-pink" onclick="abrirModalRecetaHelados(null)">+ Nueva Receta (1L)</button>
            </div>
        `;

        if (st.recetas.length === 0) {
            return header + `
                <div class="hel-empty">
                    <div style="font-size:36px; margin-bottom:8px;">🍨</div>
                    <h4>Crea tu primera receta base de 1 Litro</h4>
                    <p>Define qué materiales lleva 1 litro de tu helado (vasitos, conos, paletas o tetas), cuántas unidades rinde y su precio. Luego solo eliges cuántos litros preparas y el sistema descuenta el stock y sube los helados al Almacén.</p>
                    <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap; margin-top:12px;">
                        ${st.materiales.length === 0 ? `<button type="button" class="hel-btn-ghost" onclick="cambiarTabHelados('materiales')">1. Agregar Materiales primero</button>` : ''}
                        <button type="button" class="hel-btn-pink" onclick="abrirModalRecetaHelados(null)">+ Crear Primera Receta</button>
                    </div>
                </div>
            `;
        }

        var cards = '<div class="hel-grid">' + st.recetas.map(function(rec) {
            var ev = evaluarRecetaHelados(rec);
            var ings = Array.isArray(rec.ingredientes) ? rec.ingredientes : [];
            var fmtObj = HELADOS_FORMATOS.find(function(f) { return f.id === rec.formato; }) || HELADOS_FORMATOS[0];
            var puede1L = ev.maxLitros >= 1;

            var ingPills = ings.map(function(ing) {
                var mat = buscarMaterialHelados(ing.materialId);
                if (!mat) return '';
                var falta = (Number(mat.stock) || 0) < (Number(ing.cantidadPorLitro) || 0);
                return `<span class="hel-ing-chip ${falta ? 'is-low' : ''}">${escHel(mat.nombre)}: <strong>${fmtNumHel(ing.cantidadPorLitro)} ${escHel(mat.unidad)}</strong></span>`;
            }).join('');

            var capBadge = ings.length === 0
                ? '<span class="hel-cap-pill is-neutral">Sin ingredientes vinculados</span>'
                : (puede1L
                    ? `<span class="hel-cap-pill is-ok">✓ Alcanza para ${fmtNumHel(ev.maxLitros)} L</span>`
                    : `<span class="hel-cap-pill is-low">⚠️ Falta material para 1L</span>`);

            return `
                <article class="hel-card">
                    <div class="hel-card-top">
                        <div style="min-width:0;">
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">
                                <span class="hel-fmt-badge">${fmtObj.icono} ${escHel(rec.formato || 'Vasitos')}</span>
                                <span class="hel-rend-badge">1L → ${Number(rec.rendimientoPorLitro) || 1} unids</span>
                            </div>
                            <h4 class="hel-card-title">${escHel(rec.nombre)}</h4>
                        </div>
                        <details class="ep-row-menu">
                            <summary title="Opciones">⋮</summary>
                            <div class="ep-row-menu-pop">
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirModalRecetaHelados('${escHel(rec.id)}')">✏️ Editar receta</button>
                                <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirCalculadoraDesdeReceta('${escHel(rec.id)}')">🛒 Calcular compras</button>
                                <button type="button" class="is-danger" onclick="this.closest('details').removeAttribute('open'); eliminarRecetaHelados('${escHel(rec.id)}')">🗑️ Eliminar</button>
                            </div>
                        </details>
                    </div>

                    <div class="hel-card-stats">
                        <div><span>Venta/u</span><strong>$${ev.precioVenta.toFixed(2)}</strong></div>
                        <div><span>Costo/u</span><strong>$${ev.costoUnidad.toFixed(2)}</strong></div>
                        <div><span>Ganancia/u</span><strong style="color:${ev.gananciaUnidad >= 0 ? '#34d399' : '#fca5a5'};">$${ev.gananciaUnidad.toFixed(2)}</strong></div>
                    </div>

                    <div style="margin: 6px 0;">${capBadge}</div>

                    <div class="hel-ing-wrap">${ingPills || '<span style="font-size:11.5px; color:#64748b;">Edita la receta para vincular materiales del stock.</span>'}</div>

                    <div class="hel-card-foot">
                        <button type="button" class="hel-btn-produce" onclick="abrirModalProducirLoteHelados('${escHel(rec.id)}')">
                            🏭 Preparar Lote (Litros)
                        </button>
                    </div>
                </article>
            `;
        }).join('') + '</div>';

        return header + cards;
    }

    // ==========================================================================
    // 4. PESTAÑA 2: MATERIALES (STOCK DE INSUMOS) + LISTA DE COMPRAS
    // ==========================================================================

    function renderTabMaterialesHelados(st, bajos) {
        var header = `
            <div class="hel-sec-head">
                <div>
                    <h3>🧪 Stock de Materiales & Insumos</h3>
                    <p>Controla lo que tienes en casa y lo que te falta comprar para preparar más litros.</p>
                </div>
                <button type="button" class="hel-btn-pink" onclick="abrirModalMaterialHelados(null)">+ Nuevo Material</button>
            </div>
        `;

        // Bloque 1: Calculadora de Compras por Litros
        var calcHtml = '';
        if (st.recetas.length > 0) {
            if (!HELADOS_UI.calcRecetaId || !buscarRecetaHelados(HELADOS_UI.calcRecetaId)) {
                HELADOS_UI.calcRecetaId = st.recetas[0].id;
            }
            var recSel = buscarRecetaHelados(HELADOS_UI.calcRecetaId);
            var litPlan = Math.max(0.5, Number(HELADOS_UI.calcLitros) || 1);
            var filasCalc = '';
            var hayFaltanteCalc = false;

            if (recSel && Array.isArray(recSel.ingredientes) && recSel.ingredientes.length > 0) {
                filasCalc = recSel.ingredientes.map(function(ing) {
                    var mat = buscarMaterialHelados(ing.materialId);
                    if (!mat) return '';
                    var nec = Math.round((Number(ing.cantidadPorLitro) || 0) * litPlan * 100) / 100;
                    var tiene = Math.max(0, Number(mat.stock) || 0);
                    var falta = Math.max(0, Math.round((nec - tiene) * 100) / 100);
                    if (falta > 0) hayFaltanteCalc = true;
                    return `
                        <div class="hel-calc-row ${falta > 0 ? 'is-missing' : 'is-ok'}">
                            <div>
                                <strong>${escHel(mat.nombre)}</strong>
                                <span class="hel-calc-sub">Necesitas ${fmtNumHel(nec)} ${escHel(mat.unidad)} · Tienes ${fmtNumHel(tiene)} ${escHel(mat.unidad)}</span>
                            </div>
                            <span class="hel-calc-badge ${falta > 0 ? 'is-missing' : 'is-ok'}">
                                ${falta > 0 ? ('Comprar ' + fmtNumHel(falta) + ' ' + escHel(mat.unidad)) : '✓ Alcanza'}
                            </span>
                        </div>
                    `;
                }).join('');
            } else {
                filasCalc = '<div style="font-size:12px; color:#94a3b8;">Esta receta aún no tiene materiales vinculados.</div>';
            }

            var unidsEst = recSel ? Math.round((Number(recSel.rendimientoPorLitro) || 1) * litPlan) : 0;
            calcHtml = `
                <div class="hel-box-card" style="border-color: rgba(56, 189, 248, 0.3); margin-bottom: 14px;">
                    <div style="font-size:13px; font-weight:800; color:#7dd3fc; margin-bottom:8px;">🛒 Calculadora: ¿Qué necesito comprar para preparar más helados?</div>
                    <div class="hel-calc-controls">
                        <select class="modal-input" style="flex:1; min-width:160px; background:#0b0e15;" onchange="HELADOS_UI_setCalcReceta(this.value)">
                            ${st.recetas.map(function(r) {
                                return '<option value="' + escHel(r.id) + '"' + (r.id === HELADOS_UI.calcRecetaId ? ' selected' : '') + '>' + escHel(r.nombre) + ' (' + escHel(r.formato) + ')</option>';
                            }).join('')}
                        </select>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <input type="number" step="0.5" min="0.5" value="${litPlan}" class="modal-input" style="width:76px; text-align:center; background:#0b0e15;" onchange="HELADOS_UI_setCalcLitros(this.value)" />
                            <span style="font-size:12px; font-weight:700; color:#cbd5e1;">Litros (${unidsEst} uds)</span>
                        </div>
                    </div>
                    <div class="hel-calc-list">${filasCalc}</div>
                    <div style="font-size:11.5px; color:${hayFaltanteCalc ? '#fcd34d' : '#6ee7b7'}; margin-top:8px; font-weight:700;">
                        ${hayFaltanteCalc ? '⚠️ Te faltan los materiales marcados en rojo para completar este lote.' : '✅ Tienes todos los materiales suficientes para preparar estos ' + fmtNumHel(litPlan) + ' litros.'}
                    </div>
                </div>
            `;
        }

        // Bloque 2: Alerta rápida de materiales en stock bajo
        var alertaBajosHtml = '';
        if (bajos.length > 0) {
            alertaBajosHtml = `
                <div class="hel-box-card" style="border-color: rgba(239, 68, 68, 0.35); background: rgba(127, 29, 29, 0.16); margin-bottom: 14px;">
                    <div style="font-size:12.5px; font-weight:800; color:#fca5a5; margin-bottom:6px;">🚨 Materiales agotados o en mínimo (${bajos.length})</div>
                    <div style="display:flex; flex-wrap:wrap; gap:6px;">
                        ${bajos.map(function(m) {
                            return `<button type="button" class="hel-low-chip" onclick="reponerMaterialHelados('${escHel(m.id)}')">
                                ${escHel(m.nombre)}: <strong>${fmtNumHel(m.stock)} ${escHel(m.unidad)}</strong> (+ Reponer)
                            </button>`;
                        }).join('')}
                    </div>
                </div>
            `;
        }

        // Bloque 3: Lista de Materiales
        var listaHtml = '';
        if (st.materiales.length === 0) {
            listaHtml = `
                <div class="hel-empty">
                    <div style="font-size:34px; margin-bottom:8px;">🧪</div>
                    <h4>Aún no has registrado materiales</h4>
                    <p>Agrega tus ingredientes y empaques (leche, azúcar, CMC, saborizantes, vasitos, conos, palitos) para llevar su stock exacto.</p>
                    <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap; margin-top:12px;">
                        <button type="button" class="hel-btn-pink" onclick="abrirModalMaterialHelados(null)">+ Agregar Material</button>
                        <button type="button" class="hel-btn-ghost" onclick="cargarMaterialesBaseHeladeria()">✨ Cargar plantilla básica de heladería</button>
                    </div>
                </div>
            `;
        } else {
            listaHtml = '<div class="hel-mat-list">' + st.materiales.map(function(m) {
                var stk = Number(m.stock) || 0;
                var min = Number(m.stockMinimo) || 0;
                var esBajo = stk <= min;
                var costoU = Number(m.costoUnitario) || 0;
                return `
                    <div class="hel-mat-row ${esBajo ? 'is-low' : ''}">
                        <div style="min-width:0; flex:1;">
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                <strong style="font-size:14px; color:#f8fafc;">${escHel(m.nombre)}</strong>
                                ${esBajo ? '<span class="hel-low-tag">Comprar</span>' : ''}
                            </div>
                            <div style="font-size:11.5px; color:#94a3b8; margin-top:2px;">
                                Mínimo: ${fmtNumHel(min)} ${escHel(m.unidad)}${costoU > 0 ? ' · $' + costoU.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') + '/' + escHel(m.unidad) : ''}
                            </div>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                            <span class="hel-mat-stock ${esBajo ? 'is-low' : ''}">${fmtNumHel(stk)} ${escHel(m.unidad)}</span>
                            <button type="button" class="hel-btn-reponer" onclick="reponerMaterialHelados('${escHel(m.id)}')">+ Reponer</button>
                            <details class="ep-row-menu">
                                <summary title="Opciones">⋮</summary>
                                <div class="ep-row-menu-pop">
                                    <button type="button" onclick="this.closest('details').removeAttribute('open'); abrirModalMaterialHelados('${escHel(m.id)}')">✏️ Editar</button>
                                    <button type="button" class="is-danger" onclick="this.closest('details').removeAttribute('open'); eliminarMaterialHelados('${escHel(m.id)}')">🗑️ Eliminar</button>
                                </div>
                            </details>
                        </div>
                    </div>
                `;
            }).join('') + '</div>';
        }

        return header + calcHtml + alertaBajosHtml + listaHtml;
    }

    // ==========================================================================
    // 5. PESTAÑA 3: ALMACÉN DE HELADOS TERMINADOS + HISTORIAL DE PRODUCCIÓN
    // ==========================================================================

    function renderTabAlmacenHelados(snap, st) {
        var prods = Array.isArray(snap.productos) ? snap.productos : [];
        var prodsHtml = '';

        if (prods.length === 0) {
            prodsHtml = `
                <div class="hel-empty">
                    <div style="font-size:34px; margin-bottom:8px;">📦</div>
                    <h4>Sin helados listos en Almacén</h4>
                    <p>Cuando prepares un lote desde <strong>🍨 Recetas</strong>, los helados aparecerán aquí y en <strong>Almacén & Ventas</strong> automáticamente listos para vender.</p>
                    <button type="button" class="hel-btn-pink" style="margin-top:10px;" onclick="cambiarTabHelados('recetas')">Ir a Recetas →</button>
                </div>
            `;
        } else {
            prodsHtml = '<div class="hel-grid">' + prods.map(function(p) {
                var stk = Math.max(0, Number(p.stock) || 0);
                var pv = Number(p.precioVenta != null ? p.precioVenta : (p.costo || 0));
                return `
                    <div class="hel-card" style="padding:12px 14px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                            <div style="min-width:0;">
                                <span style="font-size:10.5px; font-weight:800; color:#f472b6;">${escHel(p.categoriaIcono || '🍨')} ${escHel(p.categoriaNombre || 'Helados')}</span>
                                <h4 class="hel-card-title" style="font-size:14.5px; margin-top:2px;">${escHel(p.nombre)}</h4>
                            </div>
                            <span class="hel-mat-stock ${stk <= 0 ? 'is-low' : ''}">${stk} uds</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.06);">
                            <strong style="font-size:14px; color:#34d399;">$${pv.toFixed(2)}</strong>
                            <div style="display:flex; gap:6px;">
                                <button type="button" class="hel-btn-ghost-xs" onclick="if(typeof ajustarStockRapido==='function'){ ajustarStockRapido('${escHel(p.id)}', -1); renderizarSubAppHelados(); }">-1</button>
                                <button type="button" class="hel-btn-ghost-xs" onclick="if(typeof ajustarStockRapido==='function'){ ajustarStockRapido('${escHel(p.id)}', 1); renderizarSubAppHelados(); }">+1</button>
                                <button type="button" class="hel-btn-reponer" onclick="abrirAlmacenReposteriaDesdeLabor()">Vender →</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('') + '</div>';
        }

        var hist = Array.isArray(st.producciones) ? st.producciones.slice(0, 8) : [];
        var histHtml = hist.length > 0 ? `
            <div class="hel-box-card" style="margin-top:14px;">
                <div style="font-size:13px; font-weight:800; color:#f8fafc; margin-bottom:8px;">🏭 Últimos Lotes Producidos</div>
                <div style="display:flex; flex-direction:column; gap:6px;">
                    ${hist.map(function(h) {
                        return `
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:12px; padding:8px 10px; border-radius:9px; background:rgba(2,6,23,0.55); border:1px solid rgba(255,255,255,0.06);">
                                <div>
                                    <strong style="color:#f8fafc;">${escHel(h.recetaNombre)}</strong>
                                    <span style="color:#94a3b8;"> · ${fmtNumHel(h.litros)}L → +${h.unidadesGeneradas} ${escHel(h.formato || 'uds')}</span>
                                </div>
                                <span style="color:#64748b; font-size:11px;">${escHel(h.fechaISO || '')}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        return `
            <div class="hel-sec-head">
                <div>
                    <h3>📦 Helados Terminados en Almacén</h3>
                    <p>${snap.totalStock} unidades listas · ${snap.totalVendidos} vendidas</p>
                </div>
                <button type="button" class="hel-btn-ghost" onclick="abrirAlmacenReposteriaDesdeLabor()">Abrir Almacén →</button>
            </div>
            ${prodsHtml}
            ${histHtml}
        `;
    }

    // ==========================================================================
    // 6. PESTAÑA 4: APUNTES E IDEAS (CONSERVADO)
    // ==========================================================================

    function renderTabNotasHelados(st) {
        var ideas = st.ideas || [];
        var ideasHtml = ideas.length === 0
            ? '<div style="text-align:center; padding:16px; color:#94a3b8; font-size:12px;">Sin ideas anotadas todavía.</div>'
            : ideas.map(function(idea) {
                var ev = idea.estado === 'evaluada';
                return `
                    <div style="background:#0f1422; border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:10px 12px; display:flex; justify-content:space-between; gap:8px;">
                        <div style="min-width:0; flex:1;">
                            <div style="font-size:13px; font-weight:700; color:${ev ? '#94a3b8' : '#f8fafc'}; text-decoration:${ev ? 'line-through' : 'none'};">${escHel(idea.titulo)}</div>
                            ${idea.detalle ? '<div style="font-size:11.5px; color:#94a3b8; margin-top:2px;">' + escHel(idea.detalle) + '</div>' : ''}
                        </div>
                        <div style="display:flex; gap:5px;">
                            <button type="button" class="hel-btn-ghost-xs" onclick="toggleIdeaReposteria('${escHel(idea.id)}')">${ev ? '↩️' : '✓'}</button>
                            <button type="button" class="hel-btn-ghost-xs" style="color:#fca5a5;" onclick="eliminarIdeaReposteria('${escHel(idea.id)}')">🗑️</button>
                        </div>
                    </div>
                `;
            }).join('');

        return `
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:14px;">
                <div class="hel-box-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <h4 style="margin:0; font-size:14px; font-weight:800; color:#f8fafc;">📝 Apuntes de Helados</h4>
                        <span id="rep-notas-status" style="font-size:11px; color:#94a3b8;">Notas libres</span>
                    </div>
                    <textarea id="rep-notas-planeacion" class="modal-input" rows="5" placeholder="Anota aquí pruebas de sabores, proveedores, tiempos de congelación...">${escHel(st.notasPlaneacion || '')}</textarea>
                    <div style="display:flex; justify-content:flex-end; margin-top:8px;">
                        <button type="button" class="hel-btn-pink" onclick="guardarNotasReposteria()">💾 Guardar Apuntes</button>
                    </div>
                </div>
                <div class="hel-box-card">
                    <h4 style="margin:0 0 8px 0; font-size:14px; font-weight:800; color:#f8fafc;">💡 Ideas de Sabores</h4>
                    <div style="display:flex; flex-direction:column; gap:7px; margin-bottom:10px;">
                        <input type="text" id="rep-idea-titulo" class="modal-input" placeholder="Ej: Paleta de Oreo, Teta de Parchita...">
                        <input type="hidden" id="rep-idea-categoria" value="🍨 Sabores & Helados">
                        <div style="display:flex; gap:6px;">
                            <input type="text" id="rep-idea-detalle" class="modal-input" placeholder="Detalle o precio estimado..." style="flex:1;">
                            <button type="button" class="hel-btn-pink" onclick="agregarIdeaReposteria()">+ Agregar</button>
                        </div>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:7px;">${ideasHtml}</div>
                </div>
            </div>
        `;
    }

    // ==========================================================================
    // 7. MODALES: MATERIALES, RECETAS (BASE 1L) Y PRODUCIR LOTE
    // ==========================================================================

    function crearOActualizarModalHelados(id, htmlInterno) {
        var prev = document.getElementById(id);
        if (prev) prev.remove();
        var wrap = document.createElement('div');
        wrap.id = id;
        wrap.className = 'modal-overlay';
        wrap.style.display = 'flex';
        wrap.onclick = function(e) { if (e.target === wrap) wrap.remove(); };
        wrap.innerHTML = htmlInterno;
        document.body.appendChild(wrap);
        return wrap;
    }

    function abrirModalMaterialHelados(matId) {
        var mat = matId ? buscarMaterialHelados(matId) : null;
        var units = ['g', 'ml', 'unids', 'kg', 'L'];
        crearOActualizarModalHelados('modal-hel-material', `
            <div class="modal-system-window" style="max-width:460px; width:94%;">
                <div class="modal-system-header">
                    <span style="font-weight:800; font-size:13.5px;">🧪 ${mat ? 'Editar Material' : 'Nuevo Material / Insumo'}</span>
                    <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-hel-material').remove()">&times;</button>
                </div>
                <div class="modal-body-scroll" style="padding:16px; display:flex; flex-direction:column; gap:10px;">
                    <input type="hidden" id="hel-mat-id" value="${escHel(mat ? mat.id : '')}">
                    <div class="modal-form-group" style="margin:0;">
                        <label>Nombre del material:</label>
                        <input type="text" id="hel-mat-nombre" class="modal-input" placeholder="Ej: Leche líquida, Azúcar, CMC, Vasitos 4oz..." value="${escHel(mat ? mat.nombre : '')}">
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        <div class="modal-form-group" style="margin:0;">
                            <label>Unidad de medida:</label>
                            <select id="hel-mat-unidad" class="modal-input">
                                ${units.map(function(u) { return '<option value="' + u + '"' + (mat && mat.unidad === u ? ' selected' : '') + '>' + u + '</option>'; }).join('')}
                            </select>
                        </div>
                        <div class="modal-form-group" style="margin:0;">
                            <label>Stock actual:</label>
                            <input type="number" step="any" min="0" id="hel-mat-stock" class="modal-input" value="${mat ? (Number(mat.stock) || 0) : 0}">
                        </div>
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        <div class="modal-form-group" style="margin:0;">
                            <label>Stock mínimo (aviso comprar):</label>
                            <input type="number" step="any" min="0" id="hel-mat-min" class="modal-input" value="${mat ? (Number(mat.stockMinimo) || 0) : 0}">
                        </div>
                        <div class="modal-form-group" style="margin:0;">
                            <label>Costo por unidad ($ opc.):</label>
                            <input type="number" step="any" min="0" id="hel-mat-costo" class="modal-input" placeholder="Ej: 0.002" value="${mat && mat.costoUnitario ? mat.costoUnitario : ''}">
                        </div>
                    </div>
                    <div style="font-size:11px; color:#94a3b8;">
                        💡 Tip: Si compras 1 litro de leche ($1.50) y lo mides en <strong>ml</strong>, pon stock <code>1000</code> ml y costo <code>0.0015</code> por ml (o déjalo vacío si no necesitas costo).
                    </div>
                </div>
                <div class="modal-system-footer" style="display:flex; justify-content:flex-end; gap:8px;">
                    <button type="button" class="hel-btn-ghost" onclick="document.getElementById('modal-hel-material').remove()">Cancelar</button>
                    <button type="button" class="hel-btn-pink" onclick="guardarMaterialHelados()">Guardar Material</button>
                </div>
            </div>
        `);
    }

    function guardarMaterialHelados() {
        var st = asegurarEstructuraHelados();
        var id = document.getElementById('hel-mat-id').value.trim();
        var nombre = document.getElementById('hel-mat-nombre').value.trim();
        if (!nombre) { alert('Escribe el nombre del material.'); return; }

        var unidad = document.getElementById('hel-mat-unidad').value || 'g';
        var stock = Math.max(0, parseFloat(document.getElementById('hel-mat-stock').value) || 0);
        var min = Math.max(0, parseFloat(document.getElementById('hel-mat-min').value) || 0);
        var costo = Math.max(0, parseFloat(document.getElementById('hel-mat-costo').value) || 0);

        var exist = id ? buscarMaterialHelados(id) : null;
        if (exist) {
            exist.nombre = nombre;
            exist.unidad = unidad;
            exist.stock = stock;
            exist.stockMinimo = min;
            exist.costoUnitario = costo;
            exist.updatedAt = Date.now();
        } else {
            st.materiales.push({
                id: genIdHel('HMAT'),
                nombre: nombre,
                unidad: unidad,
                stock: stock,
                stockMinimo: min,
                costoUnitario: costo,
                updatedAt: Date.now()
            });
        }

        guardarHelados();
        var m = document.getElementById('modal-hel-material');
        if (m) m.remove();
        renderizarSubAppHelados();
        if (typeof renderizarLabores === 'function') renderizarLabores();
    }

    function reponerMaterialHelados(matId) {
        var mat = buscarMaterialHelados(matId);
        if (!mat) return;
        var cantStr = prompt('¿Cuánto vas a sumar al stock de "' + mat.nombre + '" (' + mat.unidad + ')?\nStock actual: ' + fmtNumHel(mat.stock) + ' ' + mat.unidad, '');
        if (cantStr === null) return;
        var cant = parseFloat(cantStr);
        if (isNaN(cant) || cant <= 0) return;
        mat.stock = Math.round(((Number(mat.stock) || 0) + cant) * 100) / 100;
        mat.updatedAt = Date.now();
        guardarHelados();
        renderizarSubAppHelados();
        if (typeof renderizarLabores === 'function') renderizarLabores();
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('🧪 +' + fmtNumHel(cant) + ' ' + mat.unidad + ' de ' + mat.nombre);
    }

    function eliminarMaterialHelados(matId) {
        var st = asegurarEstructuraHelados();
        var mat = buscarMaterialHelados(matId);
        if (!mat || !confirm('¿Eliminar el material "' + mat.nombre + '"?')) return;
        if (typeof registrarTombstone === 'function') registrarTombstone('subappReposteria_materiales', matId);
        st.materiales = st.materiales.filter(function(m) { return m && m.id !== matId; });
        guardarHelados(true);
        renderizarSubAppHelados();
    }

    function cargarMaterialesBaseHeladeria() {
        var st = asegurarEstructuraHelados();
        var base = [
            { nombre: 'Leche líquida', unidad: 'ml', stock: 0, stockMinimo: 1000, costoUnitario: 0.0015 },
            { nombre: 'Azúcar', unidad: 'g', stock: 0, stockMinimo: 500, costoUnitario: 0.0015 },
            { nombre: 'Leche en polvo', unidad: 'g', stock: 0, stockMinimo: 200, costoUnitario: 0.008 },
            { nombre: 'CMC (Estabilizante)', unidad: 'g', stock: 0, stockMinimo: 20, costoUnitario: 0.02 },
            { nombre: 'Esencia / Saborizante', unidad: 'ml', stock: 0, stockMinimo: 30, costoUnitario: 0.02 },
            { nombre: 'Vasitos', unidad: 'unids', stock: 0, stockMinimo: 20, costoUnitario: 0.05 },
            { nombre: 'Conos', unidad: 'unids', stock: 0, stockMinimo: 20, costoUnitario: 0.08 },
            { nombre: 'Palitos / Bolsitas', unidad: 'unids', stock: 0, stockMinimo: 25, costoUnitario: 0.03 }
        ];
        var now = Date.now();
        base.forEach(function(b, idx) {
            st.materiales.push({
                id: 'HMAT-' + (now + idx),
                nombre: b.nombre,
                unidad: b.unidad,
                stock: b.stock,
                stockMinimo: b.stockMinimo,
                costoUnitario: b.costoUnitario,
                updatedAt: now
            });
        });
        guardarHelados();
        renderizarSubAppHelados();
    }

    // --- Modal Crear/Editar Receta (Base 1 Litro) ---

    function buildIngredienteRowHTML(materiales, matIdSel, cantSel) {
        var opts = materiales.map(function(m) {
            return '<option value="' + escHel(m.id) + '"' + (m.id === matIdSel ? ' selected' : '') + '>' + escHel(m.nombre) + ' (' + escHel(m.unidad) + ')</option>';
        }).join('');
        return `
            <div class="hel-ing-edit-row">
                <select class="modal-input hel-rec-ing-mat" style="flex:1; background:#0b0e15;">${opts}</select>
                <input type="number" step="any" min="0" class="modal-input hel-rec-ing-cant" placeholder="Cant/1L" value="${cantSel != null ? cantSel : ''}" style="width:92px; background:#0b0e15;">
                <button type="button" class="hel-btn-ghost-xs" style="color:#fca5a5;" onclick="this.parentElement.remove()">✕</button>
            </div>
        `;
    }

    function abrirModalRecetaHelados(recId) {
        var st = asegurarEstructuraHelados();
        var rec = recId ? buscarRecetaHelados(recId) : null;
        var mats = st.materiales;

        var ingsRows = '';
        if (mats.length > 0) {
            var listaIng = (rec && Array.isArray(rec.ingredientes) && rec.ingredientes.length > 0)
                ? rec.ingredientes
                : [{ materialId: mats[0].id, cantidadPorLitro: '' }];
            ingsRows = listaIng.map(function(ing) {
                return buildIngredienteRowHTML(mats, ing.materialId, ing.cantidadPorLitro);
            }).join('');
        }

        crearOActualizarModalHelados('modal-hel-receta', `
            <div class="modal-system-window" style="max-width:520px; width:95%; max-height:90vh; display:flex; flex-direction:column;">
                <div class="modal-system-header">
                    <span style="font-weight:800; font-size:13.5px;">🍨 ${rec ? 'Editar Receta (Base 1 Litro)' : 'Nueva Receta (Base 1 Litro)'}</span>
                    <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-hel-receta').remove()">&times;</button>
                </div>
                <div class="modal-body-scroll" style="padding:16px; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:10px;">
                    <input type="hidden" id="hel-rec-id" value="${escHel(rec ? rec.id : '')}">
                    <div class="modal-form-group" style="margin:0;">
                        <label>Nombre del Helado / Sabor:</label>
                        <input type="text" id="hel-rec-nombre" class="modal-input" placeholder="Ej: Helado de Mantecado, Paleta de Fresa..." value="${escHel(rec ? rec.nombre : '')}">
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">
                        <div class="modal-form-group" style="margin:0;">
                            <label>Presentación:</label>
                            <select id="hel-rec-formato" class="modal-input">
                                ${HELADOS_FORMATOS.map(function(f) { return '<option value="' + f.id + '"' + (rec && rec.formato === f.id ? ' selected' : '') + '>' + f.icono + ' ' + f.id + '</option>'; }).join('')}
                            </select>
                        </div>
                        <div class="modal-form-group" style="margin:0;">
                            <label>Unids por 1L:</label>
                            <input type="number" min="1" step="1" id="hel-rec-rend" class="modal-input" value="${rec ? (Number(rec.rendimientoPorLitro) || 10) : 10}">
                        </div>
                        <div class="modal-form-group" style="margin:0;">
                            <label>Precio venta ($):</label>
                            <input type="number" min="0" step="0.05" id="hel-rec-precio" class="modal-input" value="${rec ? (Number(rec.precioVenta) || 1) : 1}">
                        </div>
                    </div>

                    <div style="border-top:1px solid rgba(255,255,255,0.08); padding-top:10px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <label style="font-size:11.5px; font-weight:800; color:#fbcfe8; text-transform:uppercase;">🧪 Materiales para preparar 1 Litro</label>
                            ${mats.length > 0 ? '<button type="button" class="hel-btn-ghost-xs" onclick="agregarFilaIngredienteRecetaHelados()">+ Ingrediente</button>' : ''}
                        </div>
                        <div id="hel-rec-ings-container" style="display:flex; flex-direction:column; gap:7px;">
                            ${mats.length > 0 ? ingsRows : '<div style="font-size:12px; color:#fcd34d; background:rgba(245,158,11,0.1); padding:10px; border-radius:9px;">Primero agrega tus materiales en la pestaña <strong>🧪 Materiales</strong> para poder vincularlos a la receta.</div>'}
                        </div>
                    </div>
                </div>
                <div class="modal-system-footer" style="display:flex; justify-content:flex-end; gap:8px;">
                    <button type="button" class="hel-btn-ghost" onclick="document.getElementById('modal-hel-receta').remove()">Cancelar</button>
                    <button type="button" class="hel-btn-pink" onclick="guardarRecetaHelados()">Guardar Receta</button>
                </div>
            </div>
        `);
    }

    function agregarFilaIngredienteRecetaHelados() {
        var st = asegurarEstructuraHelados();
        var cont = document.getElementById('hel-rec-ings-container');
        if (!cont || st.materiales.length === 0) return;
        var tmp = document.createElement('div');
        tmp.innerHTML = buildIngredienteRowHTML(st.materiales, st.materiales[0].id, '');
        cont.appendChild(tmp.firstElementChild);
    }

    function guardarRecetaHelados() {
        var st = asegurarEstructuraHelados();
        var id = document.getElementById('hel-rec-id').value.trim();
        var nombre = document.getElementById('hel-rec-nombre').value.trim();
        if (!nombre) { alert('Escribe el nombre del helado.'); return; }

        var formato = document.getElementById('hel-rec-formato').value || 'Vasitos';
        var rend = Math.max(1, parseInt(document.getElementById('hel-rec-rend').value, 10) || 10);
        var precio = Math.max(0, parseFloat(document.getElementById('hel-rec-precio').value) || 0);

        var filas = document.querySelectorAll('#hel-rec-ings-container .hel-ing-edit-row');
        var ingredientes = [];
        filas.forEach(function(f) {
            var matSel = f.querySelector('.hel-rec-ing-mat');
            var cantIn = f.querySelector('.hel-rec-ing-cant');
            var mId = matSel ? matSel.value : '';
            var cant = cantIn ? parseFloat(cantIn.value) : 0;
            if (mId && cant > 0) {
                ingredientes.push({ materialId: mId, cantidadPorLitro: cant });
            }
        });

        var exist = id ? buscarRecetaHelados(id) : null;
        if (exist) {
            exist.nombre = nombre;
            exist.formato = formato;
            exist.rendimientoPorLitro = rend;
            exist.precioVenta = precio;
            exist.ingredientes = ingredientes;
            exist.updatedAt = Date.now();
        } else {
            st.recetas.unshift({
                id: genIdHel('HREC'),
                nombre: nombre,
                formato: formato,
                rendimientoPorLitro: rend,
                precioVenta: precio,
                ingredientes: ingredientes,
                updatedAt: Date.now()
            });
        }

        guardarHelados();
        var m = document.getElementById('modal-hel-receta');
        if (m) m.remove();
        renderizarSubAppHelados();
        if (typeof renderizarLabores === 'function') renderizarLabores();
    }

    function eliminarRecetaHelados(recId) {
        var st = asegurarEstructuraHelados();
        var rec = buscarRecetaHelados(recId);
        if (!rec || !confirm('¿Eliminar la receta "' + rec.nombre + '"?')) return;
        if (typeof registrarTombstone === 'function') registrarTombstone('subappReposteria_recetas', recId);
        st.recetas = st.recetas.filter(function(r) { return r && r.id !== recId; });
        guardarHelados(true);
        renderizarSubAppHelados();
    }

    // --- Modal Producir Lote (Descuenta Materiales -> Crea Helados en Almacén) ---

    function abrirModalProducirLoteHelados(recId) {
        var rec = buscarRecetaHelados(recId);
        if (!rec) return;
        crearOActualizarModalHelados('modal-hel-producir', `
            <div class="modal-system-window" style="max-width:480px; width:94%;">
                <div class="modal-system-header">
                    <span style="font-weight:800; font-size:13.5px;">🏭 Preparar Lote · ${escHel(rec.nombre)}</span>
                    <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-hel-producir').remove()">&times;</button>
                </div>
                <div class="modal-body-scroll" style="padding:16px; display:flex; flex-direction:column; gap:12px;">
                    <input type="hidden" id="hel-prod-rec-id" value="${escHel(rec.id)}">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; background:rgba(236,72,153,0.1); border:1px solid rgba(244,114,182,0.3); border-radius:12px; padding:12px;">
                        <div>
                            <div style="font-size:11px; font-weight:800; color:#fbcfe8; text-transform:uppercase;">¿Cuántos Litros vas a preparar?</div>
                            <div style="font-size:11.5px; color:#cbd5e1;">Rinde ${Number(rec.rendimientoPorLitro) || 1} ${escHel(rec.formato)} por litro</div>
                        </div>
                        <input type="number" id="hel-prod-litros" step="0.5" min="0.5" value="1" class="modal-input" style="width:86px; text-align:center; font-size:17px; font-weight:800;" oninput="actualizarPreviewProduccionHelados()">
                    </div>
                    <div id="hel-prod-preview"></div>
                </div>
                <div class="modal-system-footer" style="display:flex; justify-content:flex-end; gap:8px;">
                    <button type="button" class="hel-btn-ghost" onclick="document.getElementById('modal-hel-producir').remove()">Cancelar</button>
                    <button type="button" id="hel-btn-confirmar-prod" class="hel-btn-produce" style="width:auto; padding:9px 16px;" onclick="confirmarProduccionLoteHelados()">🏭 Confirmar y Enviar a Almacén</button>
                </div>
            </div>
        `);
        actualizarPreviewProduccionHelados();
    }

    function actualizarPreviewProduccionHelados() {
        var recId = (document.getElementById('hel-prod-rec-id') || {}).value;
        var litros = Math.max(0.1, parseFloat((document.getElementById('hel-prod-litros') || {}).value) || 0);
        var rec = buscarRecetaHelados(recId);
        var prevEl = document.getElementById('hel-prod-preview');
        if (!rec || !prevEl) return;

        var unids = Math.max(1, Math.round((Number(rec.rendimientoPorLitro) || 1) * litros));
        var ings = Array.isArray(rec.ingredientes) ? rec.ingredientes : [];
        var faltan = false;

        var rows = ings.map(function(ing) {
            var mat = buscarMaterialHelados(ing.materialId);
            if (!mat) return '';
            var usar = Math.round((Number(ing.cantidadPorLitro) || 0) * litros * 100) / 100;
            var stk = Math.max(0, Number(mat.stock) || 0);
            var queda = Math.round((stk - usar) * 100) / 100;
            if (queda < 0) faltan = true;
            return `
                <div class="hel-calc-row ${queda < 0 ? 'is-missing' : 'is-ok'}">
                    <span><strong>${escHel(mat.nombre)}</strong>: -${fmtNumHel(usar)} ${escHel(mat.unidad)}</span>
                    <span class="hel-calc-badge ${queda < 0 ? 'is-missing' : 'is-ok'}">${queda < 0 ? ('Faltan ' + fmtNumHel(Math.abs(queda))) : ('Quedan ' + fmtNumHel(queda))}</span>
                </div>
            `;
        }).join('');

        prevEl.innerHTML = `
            <div style="background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35); border-radius:11px; padding:10px 12px; margin-bottom:10px; font-size:13px; color:#6ee7b7; font-weight:700;">
                📦 Se generarán <strong>+${unids} ${escHel(rec.formato)}</strong> de "${escHel(rec.nombre)}" en Almacén ($${(Number(rec.precioVenta) || 0).toFixed(2)} c/u).
            </div>
            <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:6px;">Se descontará del Stock de Materiales:</div>
            <div class="hel-calc-list">${rows || '<div style="font-size:12px; color:#94a3b8;">Esta receta no tiene materiales vinculados (solo sumará los helados al Almacén).</div>'}</div>
            ${faltan ? '<div style="margin-top:8px; font-size:11.5px; color:#fca5a5;">⚠️ Hay materiales en rojo con stock insuficiente (si confirmas, quedarán en 0).</div>' : ''}
        `;
    }

    function asegurarCategoriaHeladosEnAlmacen() {
        if (typeof asegurarEstructuraInventario === 'function') asegurarEstructuraInventario();
        if (!APP_STATE.inventario) APP_STATE.inventario = { categorias: [], productos: [], ventas: [] };
        if (!Array.isArray(APP_STATE.inventario.categorias)) APP_STATE.inventario.categorias = [];

        var cat = APP_STATE.inventario.categorias.find(function(c) {
            return c && c.apartado === 'reposteria' && /helad/i.test(c.nombre || '');
        });
        if (!cat) {
            cat = {
                id: 'CAT-HELADOS-AUTO',
                nombre: 'Helados',
                icono: '🍨',
                apartado: 'reposteria',
                timestamp: Date.now()
            };
            APP_STATE.inventario.categorias.push(cat);
        }
        return cat;
    }

    function confirmarProduccionLoteHelados() {
        var st = asegurarEstructuraHelados();
        var recId = (document.getElementById('hel-prod-rec-id') || {}).value;
        var litros = Math.max(0.1, parseFloat((document.getElementById('hel-prod-litros') || {}).value) || 0);
        var rec = buscarRecetaHelados(recId);
        if (!rec || litros <= 0) return;

        var ev = evaluarRecetaHelados(rec);
        var unids = Math.max(1, Math.round((Number(rec.rendimientoPorLitro) || 1) * litros));
        var now = Date.now();

        // 1. Restar materiales del stock
        (rec.ingredientes || []).forEach(function(ing) {
            var mat = buscarMaterialHelados(ing.materialId);
            if (!mat) return;
            var usar = Math.round((Number(ing.cantidadPorLitro) || 0) * litros * 100) / 100;
            mat.stock = Math.max(0, Math.round(((Number(mat.stock) || 0) - usar) * 100) / 100);
            mat.updatedAt = now;
        });

        // 2. Generar o sumar helados terminados en Almacén & Ventas
        var catHel = asegurarCategoriaHeladosEnAlmacen();
        if (!Array.isArray(APP_STATE.inventario.productos)) APP_STATE.inventario.productos = [];
        var nombreProducto = rec.nombre + (rec.formato ? (' (' + rec.formato + ')') : '');
        var prodExist = APP_STATE.inventario.productos.find(function(p) {
            return p && (p.recetaHeladoId === rec.id || (p.apartado === 'reposteria' && String(p.nombre || '').toLowerCase() === nombreProducto.toLowerCase()));
        });

        if (prodExist) {
            prodExist.stock = (Number(prodExist.stock) || 0) + unids;
            prodExist.precioVenta = Number(rec.precioVenta) || prodExist.precioVenta || 0;
            if (ev.costoUnidad > 0) prodExist.costo = ev.costoUnidad;
            prodExist.apartado = 'reposteria';
            prodExist.recetaHeladoId = rec.id;
            prodExist.fechaActualizacion = now;
        } else {
            APP_STATE.inventario.productos.unshift({
                id: 'PROD-HEL-' + now,
                tipoPublicacion: 'catalogo',
                apartado: 'reposteria',
                recetaHeladoId: rec.id,
                nombre: nombreProducto,
                categoriaId: catHel.id,
                categoriaNombre: catHel.nombre,
                categoriaIcono: catHel.icono,
                marca: 'Artesanal',
                estado: 'Nuevo',
                costo: ev.costoUnidad || 0,
                precioVenta: Number(rec.precioVenta) || 0,
                stock: unids,
                totalVendidos: 0,
                variantes: [],
                timestamp: now,
                fechaActualizacion: now
            });
        }

        // 3. Registrar en historial de producción
        var hoyIso = (typeof obtenerClaveFechaLocal === 'function') ? obtenerClaveFechaLocal() : new Date().toISOString().slice(0, 10);
        st.producciones.unshift({
            id: 'HPROD-' + now,
            recetaId: rec.id,
            recetaNombre: rec.nombre,
            formato: rec.formato || 'unids',
            litros: litros,
            unidadesGeneradas: unids,
            costoTotal: Math.round(ev.costoPorLitro * litros * 100) / 100,
            fechaISO: hoyIso,
            timestamp: now
        });
        if (st.producciones.length > 40) st.producciones = st.producciones.slice(0, 40);

        guardarHelados();
        var mod = document.getElementById('modal-hel-producir');
        if (mod) mod.remove();

        renderizarSubAppHelados();
        if (typeof renderizarInventario === 'function') renderizarInventario();
        if (typeof renderizarLabores === 'function') renderizarLabores();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('🍨 Lote listo: +' + unids + ' ' + (rec.formato || 'helados') + ' en Almacén (materiales descontados)');
        }
    }

    function abrirCalculadoraDesdeReceta(recId) {
        HELADOS_UI.calcRecetaId = recId;
        HELADOS_UI.tab = 'materiales';
        renderizarSubAppHelados();
    }

    function HELADOS_UI_setCalcReceta(id) {
        HELADOS_UI.calcRecetaId = id;
        renderizarSubAppHelados();
    }

    function HELADOS_UI_setCalcLitros(val) {
        HELADOS_UI.calcLitros = Math.max(0.5, parseFloat(val) || 1);
        renderizarSubAppHelados();
    }

    // Exportar globales y enganchar renderizarSubAppReposteria -> renderizarSubAppHelados
    window.asegurarEstructuraHelados = asegurarEstructuraHelados;
    window.renderizarSubAppHelados = renderizarSubAppHelados;
    window.renderizarSubAppReposteria = renderizarSubAppHelados;
    window.cambiarTabHelados = cambiarTabHelados;
    window.abrirModalMaterialHelados = abrirModalMaterialHelados;
    window.guardarMaterialHelados = guardarMaterialHelados;
    window.reponerMaterialHelados = reponerMaterialHelados;
    window.eliminarMaterialHelados = eliminarMaterialHelados;
    window.cargarMaterialesBaseHeladeria = cargarMaterialesBaseHeladeria;
    window.abrirModalRecetaHelados = abrirModalRecetaHelados;
    window.agregarFilaIngredienteRecetaHelados = agregarFilaIngredienteRecetaHelados;
    window.guardarRecetaHelados = guardarRecetaHelados;
    window.eliminarRecetaHelados = eliminarRecetaHelados;
    window.abrirModalProducirLoteHelados = abrirModalProducirLoteHelados;
    window.actualizarPreviewProduccionHelados = actualizarPreviewProduccionHelados;
    window.confirmarProduccionLoteHelados = confirmarProduccionLoteHelados;
    window.abrirCalculadoraDesdeReceta = abrirCalculadoraDesdeReceta;
    window.HELADOS_UI_setCalcReceta = HELADOS_UI_setCalcReceta;
    window.HELADOS_UI_setCalcLitros = HELADOS_UI_setCalcLitros;
})();
