// ==========================================================================
// SUB-APP LABORES: TRADING · BINANCE SPOT, P2P USDT/VES & PAPER TRADING (v12.08)
// ==========================================================================
// - Spot en vivo: Binance Public REST (klines OHLCV) + WebSocket en tiempo real.
// - Motor de Indicadores: RSI(14), SMA(20), EMA(9), Bandas de Bollinger(20, 2σ).
// - P2P USDT/VES: Calculadora de Spread/Margen neto + Historial propio con SMA.
// - Paper Trading: Simulador con comisiones (0.1%), Stop-Loss, Take-Profit y Auto-Bot.

(function() {
    'use strict';

    var TRADING_PARES = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT'];
    var TRADING_INTERVALOS = ['1m', '5m', '15m', '1h', '4h'];

    var TRADING_AYUDA = {
        spot: {
            titulo: '📊 ¿Qué es Mercado Spot (En Vivo)?',
            texto: 'En Spot compras una criptomoneda (como Bitcoin o Ethereum) usando USDT cuando su precio está barato, y la vendes de vuelta a USDT cuando sube para quedarte con la ganancia. Esta pantalla lee precios reales de Binance gratis sin necesitar API Key.'
        },
        par_intervalo: {
            titulo: '🪙 Par e Intervalo de Velas',
            texto: '• Par (ej. BTC/USDT): Es la moneda que estás analizando contra dólares digitales (USDT).\n• Intervalo (1m, 15m, 1h, 4h): Es cuánto dura cada vela del gráfico. 1m/5m es para movimientos muy rápidos; 15m/1h es más estable y tiene menos falsas alarmas.'
        },
        ws_live: {
            titulo: '📡 En vivo (WS) vs REST',
            texto: '• ● En vivo (WS): Conexión WebSocket directa con Binance que actualiza el precio al instante sin saturar tu IP.\n• ○ REST: Consulta puntual de las últimas velas. Al salir de Trading el WebSocket se cierra solo para ahorrar batería.'
        },
        senal: {
            titulo: '🚦 Señal: COMPRAR / VENDER / ESPERAR',
            texto: 'Es el semáforo automático que combina RSI, Media Móvil y Bandas de Bollinger:\n• 🟢 COMPRAR: Varios indicadores coinciden en que el precio cayó demasiado (posible rebote).\n• 🔴 VENDER: El precio subió mucho y podría corregir.\n• 🟡 ESPERAR: Mercado normal, mejor no apresurarse.'
        },
        rsi: {
            titulo: '📉 ¿Qué es el RSI (14)?',
            texto: 'Índice de Fuerza Relativa (de 0 a 100) calculado con las últimas 14 velas:\n• Menor a 30 (Sobrevendido): Mucha gente vendió de golpe; suele ser zona barata para buscar compra.\n• Mayor a 70 (Sobrecomprado): Subió muy rápido; suele ser zona cara para tomar ganancias.'
        },
        sma: {
            titulo: '📏 ¿Qué es SMA 20 y Desvío %?',
            texto: 'SMA 20 es el precio promedio de las últimas 20 velas.\nEl Desvío % te dice qué tan lejos está el precio actual de ese promedio: si está en negativo (ej. -2%), está más barato que su promedio reciente; si está en positivo (+2%), está más caro.'
        },
        bollinger: {
            titulo: '🎯 ¿Qué son las Bandas de Bollinger?',
            texto: 'Miden la volatilidad del precio creando un "túnel":\n• Banda Inferior (verde): Cuando el precio la toca o la rompe hacia abajo, estadísticamente está muy bajo (posible compra).\n• Banda Superior (roja): Cuando la toca hacia arriba, está estirado (posible venta).'
        },
        diagnostico: {
            titulo: '🧠 Diagnóstico del Motor Matemático',
            texto: 'Te explica en palabras sencillas por qué el sistema dice COMPRAR, VENDER o ESPERAR en este momento, listando exactamente qué reglas se cumplieron.'
        },
        grafica: {
            titulo: '📈 ¿Cómo leer la Gráfica?',
            texto: '• Línea azul: Evolución del precio real de las últimas 45 velas.\n• Línea punteada roja arriba: Banda Superior de Bollinger (zona cara).\n• Línea punteada verde abajo: Banda Inferior de Bollinger (zona barata).'
        },
        p2p_general: {
            titulo: '💱 ¿Qué es el Mercado P2P (USDT/VES)?',
            texto: 'En Binance P2P compras y vendes USDT directamente contra Bolívares (pago móvil/bancos). Como Binance P2P no tiene gráficas de velas nativas, aquí anotas el mejor precio de compra y venta para ir creando tu propio historial y detectar oportunidades de arbitraje.'
        },
        p2p_spread: {
            titulo: '💰 ¿Qué es el Spread Neto?',
            texto: 'Es tu ganancia real en porcentaje al comprar USDT barato y venderlo más caro, ya descontando la comisión de Binance P2P. Si supera tu margen mínimo (ej. 1.5%), aparece en verde como rentable.'
        },
        p2p_media: {
            titulo: '📊 ¿Qué es la Media Compra P2P?',
            texto: 'Es el promedio de todos los precios de compra en Bs. que has registrado en tu historial. Si el precio actual está POR DEBAJO de tu media, es buen momento para comprar USDT barato.'
        },
        paper_general: {
            titulo: '🧪 ¿Qué es Paper Trading?',
            texto: 'Es un simulador con dinero virtual (ej. $100 USDT ficticios) usando precios REALES de Binance en vivo. Sirve para probar tus estrategias durante varios días y comprobar si realmente dan ganancia antes de arriesgar un solo dólar real.'
        },
        paper_posicion: {
            titulo: '🛡️ Stop-Loss y Take-Profit',
            texto: '• Entrada: Precio al que compraste.\n• Stop-Loss (rojo): Límite automático de pérdida; si el precio cae hasta ahí, se vende solo para proteger tu capital.\n• Take-Profit (verde): Meta automática de ganancia; si el precio sube hasta ahí, asegura tu profit.'
        },
        reglas: {
            titulo: '⚙️ ¿Qué hace cada Regla del Bot?',
            texto: '• RSI Compra/Venta: Umbrales de sobreventa (30) y sobrecompra (70).\n• Desvío SMA %: Qué tanto debe alejarse del promedio para activar señal.\n• Comisión Spot/P2P: Se descuenta en cada operación para calcular ganancia real.\n• Stop-Loss / Take-Profit: Protegen tus trades simulados.\n• Auto-Bot: Si lo activas, el simulador compra y vende solo cuando haya señal fuerte mientras esta pantalla esté abierta.'
        }
    };

    function abrirGuiaCompletaTrading() {
        var prev = document.getElementById('modal-tr-guia-maestra');
        if (prev) prev.remove();
        var wrap = document.createElement('div');
        wrap.id = 'modal-tr-guia-maestra';
        wrap.className = 'modal-overlay';
        wrap.style.display = 'flex';
        wrap.onclick = function(e) { if (e.target === wrap) wrap.remove(); };
        wrap.innerHTML = `
            <div class="modal-system-window" style="max-width:520px; width:94%; max-height:88vh; display:flex; flex-direction:column;">
                <div class="modal-system-header">
                    <span style="font-weight:800; font-size:14px; color:#7dd3fc;">❓ Guía Maestra de Trading (Cómo usarlo al 100%)</span>
                    <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-tr-guia-maestra').remove()">&times;</button>
                </div>
                <div style="padding:16px; overflow-y:auto; display:flex; flex-direction:column; gap:12px; font-size:12.5px; color:#e2e8f0; line-height:1.55;">
                    <div style="padding:11px 12px; border-radius:11px; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.25);">
                        <strong style="color:#7dd3fc; display:block; margin-bottom:4px;">🎯 ¿Qué tiene este apartado?</strong>
                        • <strong>📊 Spot Live:</strong> Precios en vivo (Binance / OKX / Coinbase), gráfica de velas y motor matemático automático (RSI, SMA 20 y Bandas de Bollinger).<br>
                        • <strong>💱 P2P VES:</strong> Monitor de compra/venta USDT ↔ Bolívares con historial local, media móvil y calculadora de ganancia neta real.<br>
                        • <strong>🧪 Paper Trading:</strong> Simulador con <strong>$100 USDT virtuales</strong> usando precios reales para practicar sin arriesgar tu dinero.<br>
                        • <strong>⚙️ Reglas:</strong> Configura tus umbrales de RSI, Stop-Loss, Take-Profit, comisiones y el <strong>Auto-Bot simulado</strong>.
                    </div>

                    <div style="padding:11px 12px; border-radius:11px; background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.25);">
                        <strong style="color:#6ee7b7; display:block; margin-bottom:4px;">🚀 Flujo más eficiente paso a paso</strong>
                        1. <strong>Empieza en Spot Live (15m o 1h):</strong> Mira la señal del semáforo (🟢 COMPRAR / 🔴 VENDER / 🟡 ESPERAR) y lee el <em>Diagnóstico Matemático</em>.<br>
                        2. <strong>Practica primero en Paper Trading:</strong> Cuando veas señal 🟢 COMPRAR (ej. RSI ≤ 30 o tocando Banda Inferior), toca <strong>Simular Compra</strong>. Deja que tu Stop-Loss (-2%) y Take-Profit (+4%) trabajen.<br>
                        3. <strong>Usa P2P VES en Venezuela:</strong> Cada vez que abras Binance P2P, anota aquí el mejor precio de Compra y Venta. Cuando el <strong>Spread Neto</strong> salga en verde y tu calculadora confirme ganancia, sabes que vale la pena arbitrar.<br>
                        4. <strong>Ajusta Reglas tras 5–10 pruebas:</strong> Solo pasa a dinero real cuando tu historial de Paper Trading sea positivo de forma constante.
                    </div>

                    <div style="padding:11px 12px; border-radius:11px; background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.28);">
                        <strong style="color:#fcd34d; display:block; margin-bottom:4px;">🛡️ Reglas de oro para proteger tu capital</strong>
                        • <strong>Nunca compres sin Stop-Loss:</strong> Una caída sin freno puede borrar semanas de ganancia.<br>
                        • <strong>Respeta las comisiones:</strong> En Spot (0.1% x 2 = 0.2%) y en P2P (0.2%): si el margen no supera eso, NO entres.<br>
                        • <strong>Paciencia en 🟡 ESPERAR:</strong> No operar cuando no hay señal clara también es ganar dinero.
                    </div>
                </div>
                <div class="modal-system-footer" style="display:flex; justify-content:flex-end;">
                    <button type="button" class="est-btn-primary" style="flex:none; padding:8px 18px;" onclick="document.getElementById('modal-tr-guia-maestra').remove()">¡Entendido, a practicar!</button>
                </div>
            </div>
        `;
        document.body.appendChild(wrap);
    }

    function btnAyudaTr(clave) {
        return '<button type="button" class="tr-help-btn" onclick="event.stopPropagation(); mostrarAyudaTrading(\'' + clave + '\')" title="¿Qué es esto?">?</button>';
    }

    function mostrarAyudaTrading(clave) {
        var info = TRADING_AYUDA[clave];
        if (!info) return;
        var prev = document.getElementById('modal-tr-ayuda');
        if (prev) prev.remove();
        var wrap = document.createElement('div');
        wrap.id = 'modal-tr-ayuda';
        wrap.className = 'modal-overlay';
        wrap.style.display = 'flex';
        wrap.onclick = function(e) { if (e.target === wrap) wrap.remove(); };
        wrap.innerHTML = `
            <div class="modal-system-window" style="max-width:440px; width:92%;">
                <div class="modal-system-header">
                    <span style="font-weight:800; font-size:13.5px; color:#7dd3fc;">${escTr(info.titulo)}</span>
                    <button type="button" class="modal-close-btn" onclick="document.getElementById('modal-tr-ayuda').remove()">&times;</button>
                </div>
                <div style="padding:16px 18px; font-size:13px; color:#e2e8f0; line-height:1.55; white-space:pre-line;">${escTr(info.texto)}</div>
                <div class="modal-system-footer" style="display:flex; justify-content:flex-end;">
                    <button type="button" class="est-btn-primary" style="flex:none; padding:8px 18px;" onclick="document.getElementById('modal-tr-ayuda').remove()">Entendido</button>
                </div>
            </div>
        `;
        document.body.appendChild(wrap);
    }

    var TRADING_RT = {
        tab: 'spot',          // 'spot' | 'p2p' | 'paper' | 'reglas'
        symbol: 'BTCUSDT',
        interval: '15m',
        candles: [],          // [{ t, o, h, l, c, v }]
        lastPrice: 0,
        ws: null,
        wsConnected: false,
        restPollTimer: null,
        dataSourceLabel: 'Binance',
        loadingSpot: false,
        spotError: '',
        chartInstance: null,
        lastSignal: null
    };

    function escTr(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function asegurarEstadoTrading() {
        if (!window.APP_STATE) window.APP_STATE = {};
        if (!APP_STATE.subappTrading || typeof APP_STATE.subappTrading !== 'object') {
            APP_STATE.subappTrading = {};
        }
        var st = APP_STATE.subappTrading;
        if (!st.config || typeof st.config !== 'object') {
            st.config = {
                rsiBuy: 30,
                rsiSell: 70,
                maDeviationPct: 1.5,
                feePct: 0.1,
                stopLossPct: 2.0,
                takeProfitPct: 4.0,
                p2pMinMarginPct: 1.5,
                p2pFeePct: 0.2,
                autoBotPaper: false
            };
        }
        if (!st.paper || typeof st.paper !== 'object') {
            st.paper = {
                capitalInicial: 100,
                usdtDisponible: 100,
                posicion: null, // { symbol, qty, entryPrice, stopLossPrice, takeProfitPrice, openedAt }
                historial: []   // [{ id, tipo, symbol, price, qty, feeUsd, pnlUsd, motivo, fecha }]
            };
        }
        if (!Array.isArray(st.paper.historial)) st.paper.historial = [];
        if (!Array.isArray(st.p2pHistorial)) st.p2pHistorial = [];
        return st;
    }

    function guardarTrading() {
        if (typeof MonarcaDB !== 'undefined' && typeof MonarcaDB.save === 'function') {
            MonarcaDB.save(APP_STATE);
        }
    }

    // ==========================================================================
    // 1. INDICADORES MATEMÁTICOS (RSI 14, SMA 20, EMA 9, BOLLINGER 20/2)
    // ==========================================================================

    function calcularSMA(arr, periodo) {
        if (!Array.isArray(arr) || arr.length < periodo) return null;
        var sum = 0;
        for (var i = arr.length - periodo; i < arr.length; i++) sum += arr[i];
        return sum / periodo;
    }

    function calcularEMA(arr, periodo) {
        if (!Array.isArray(arr) || arr.length < periodo) return null;
        var k = 2 / (periodo + 1);
        var ema = calcularSMA(arr.slice(0, periodo), periodo);
        for (var i = periodo; i < arr.length; i++) {
            ema = arr[i] * k + ema * (1 - k);
        }
        return ema;
    }

    function calcularRSI(closes, periodo) {
        periodo = periodo || 14;
        if (!Array.isArray(closes) || closes.length <= periodo) return null;
        var gains = 0;
        var losses = 0;
        for (var i = 1; i <= periodo; i++) {
            var diff = closes[i] - closes[i - 1];
            if (diff >= 0) gains += diff;
            else losses += Math.abs(diff);
        }
        var avgGain = gains / periodo;
        var avgLoss = losses / periodo;
        for (var j = periodo + 1; j < closes.length; j++) {
            var d = closes[j] - closes[j - 1];
            var g = d > 0 ? d : 0;
            var l = d < 0 ? Math.abs(d) : 0;
            avgGain = ((avgGain * (periodo - 1)) + g) / periodo;
            avgLoss = ((avgLoss * (periodo - 1)) + l) / periodo;
        }
        if (avgLoss === 0) return 100;
        var rs = avgGain / avgLoss;
        return 100 - (100 / (1 + rs));
    }

    function calcularBollinger(closes, periodo, mult) {
        periodo = periodo || 20;
        mult = mult || 2;
        if (!Array.isArray(closes) || closes.length < periodo) return null;
        var slice = closes.slice(closes.length - periodo);
        var mean = calcularSMA(slice, periodo);
        var sqSum = 0;
        for (var i = 0; i < slice.length; i++) {
            var d = slice[i] - mean;
            sqSum += d * d;
        }
        var std = Math.sqrt(sqSum / periodo);
        return {
            upper: mean + mult * std,
            middle: mean,
            lower: mean - mult * std,
            std: std
        };
    }

    function evaluarSenalSpot(candles, cfg) {
        if (!Array.isArray(candles) || candles.length < 21) return null;
        var closes = candles.map(function(c) { return c.c; });
        var price = closes[closes.length - 1];
        var rsi = calcularRSI(closes, 14);
        var sma20 = calcularSMA(closes, 20);
        var ema9 = calcularEMA(closes, 9);
        var bb = calcularBollinger(closes, 20, 2);

        var puntosCompra = 0;
        var puntosVenta = 0;
        var razones = [];

        if (rsi !== null) {
            if (rsi <= cfg.rsiBuy) {
                puntosCompra += 2;
                razones.push('RSI (' + rsi.toFixed(1) + ') en zona de sobreventa (≤' + cfg.rsiBuy + ')');
            } else if (rsi >= cfg.rsiSell) {
                puntosVenta += 2;
                razones.push('RSI (' + rsi.toFixed(1) + ') en zona de sobrecompra (≥' + cfg.rsiSell + ')');
            }
        }

        if (bb) {
            if (price <= bb.lower) {
                puntosCompra += 2;
                razones.push('Precio tocó/rompió Banda Inferior de Bollinger ($' + bb.lower.toFixed(2) + ')');
            } else if (price >= bb.upper) {
                puntosVenta += 2;
                razones.push('Precio tocó/rompió Banda Superior de Bollinger ($' + bb.upper.toFixed(2) + ')');
            }
        }

        var desvioPct = sma20 ? (((price - sma20) / sma20) * 100) : 0;
        if (desvioPct <= -Math.abs(cfg.maDeviationPct)) {
            puntosCompra += 1;
            razones.push('Precio ' + desvioPct.toFixed(2) + '% debajo de SMA20');
        } else if (desvioPct >= Math.abs(cfg.maDeviationPct)) {
            puntosVenta += 1;
            razones.push('Precio +' + desvioPct.toFixed(2) + '% encima de SMA20');
        }

        var accion = 'NEUTRAL';
        if (puntosCompra >= 2 && puntosCompra > puntosVenta) accion = 'COMPRAR';
        else if (puntosVenta >= 2 && puntosVenta > puntosCompra) accion = 'VENDER';

        return {
            price: price,
            rsi: rsi,
            sma20: sma20,
            ema9: ema9,
            bb: bb,
            desvioPct: desvioPct,
            accion: accion,
            razones: razones.length > 0 ? razones : ['Mercado en rango estable — esperar señal clara (RSI / Bollinger).']
        };
    }

    // ==========================================================================
    // 2. CONEXIÓN REAL A BINANCE SPOT (REST + WEBSOCKET)
    // ==========================================================================

    function cerrarWebSocketTrading() {
        if (TRADING_RT.ws) {
            try { TRADING_RT.ws.close(); } catch (e) {}
            TRADING_RT.ws = null;
        }
        if (TRADING_RT.restPollTimer) {
            clearInterval(TRADING_RT.restPollTimer);
            TRADING_RT.restPollTimer = null;
        }
        TRADING_RT.wsConnected = false;
    }

    async function _fetchJsonTimeoutTr(url, ms) {
        var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var t = ctrl ? setTimeout(function() { ctrl.abort(); }, ms || 6000) : null;
        try {
            var r = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
            if (!r.ok) return null;
            return await r.json();
        } catch (e) {
            return null;
        } finally {
            if (t) clearTimeout(t);
        }
    }

    async function _descargarVelasMultiExchange(sym, intv) {
        // 1) Mirrors oficiales de Binance (sin geo-bloqueo en data-api.binance.vision)
        var binanceUrls = [
            'https://data-api.binance.vision/api/v3/klines?symbol=' + sym + '&interval=' + intv + '&limit=80',
            'https://api1.binance.com/api/v3/klines?symbol=' + sym + '&interval=' + intv + '&limit=80',
            'https://api2.binance.com/api/v3/klines?symbol=' + sym + '&interval=' + intv + '&limit=80',
            'https://api.binance.com/api/v3/klines?symbol=' + sym + '&interval=' + intv + '&limit=80'
        ];
        for (var i = 0; i < binanceUrls.length; i++) {
            var d = await _fetchJsonTimeoutTr(binanceUrls[i], 5500);
            if (Array.isArray(d) && d.length > 5) {
                return {
                    source: 'Binance',
                    candles: d.map(function(k) {
                        return { t: Number(k[0]), o: parseFloat(k[1]), h: parseFloat(k[2]), l: parseFloat(k[3]), c: parseFloat(k[4]), v: parseFloat(k[5]) };
                    })
                };
            }
        }

        // 2) Fallback OKX Public API (CORS abierto, raramente bloqueado en ISP locales)
        var okxInst = sym.replace('USDT', '-USDT');
        var okxBarMap = { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1H', '4h': '4H' };
        var okxBar = okxBarMap[intv] || '15m';
        var okxJson = await _fetchJsonTimeoutTr('https://www.okx.com/api/v5/market/candles?instId=' + encodeURIComponent(okxInst) + '&bar=' + okxBar + '&limit=80', 6000);
        if (okxJson && Array.isArray(okxJson.data) && okxJson.data.length > 5) {
            return {
                source: 'OKX Live',
                candles: okxJson.data.slice().reverse().map(function(k) {
                    return { t: Number(k[0]), o: parseFloat(k[1]), h: parseFloat(k[2]), l: parseFloat(k[3]), c: parseFloat(k[4]), v: parseFloat(k[5]) };
                })
            };
        }

        // 3) Fallback Coinbase Exchange Public API
        var cbProd = sym.replace('USDT', '-USD');
        var cbGranMap = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400 };
        var cbGran = cbGranMap[intv] || 900;
        var cbData = await _fetchJsonTimeoutTr('https://api.exchange.coinbase.com/products/' + encodeURIComponent(cbProd) + '/candles?granularity=' + cbGran, 6000);
        if (Array.isArray(cbData) && cbData.length > 5) {
            return {
                source: 'Coinbase Live',
                candles: cbData.slice(0, 80).reverse().map(function(k) {
                    return { t: Number(k[0]) * 1000, o: parseFloat(k[3]), h: parseFloat(k[2]), l: parseFloat(k[1]), c: parseFloat(k[4]), v: parseFloat(k[5]) };
                })
            };
        }
        return null;
    }

    async function cargarVelasBinanceSpot(symbol, interval, silencioso) {
        if (!silencioso) {
            TRADING_RT.loadingSpot = true;
            TRADING_RT.spotError = '';
            renderizarSubAppTrading();
        }

        var sym = String(symbol || TRADING_RT.symbol).toUpperCase();
        var intv = String(interval || TRADING_RT.interval);
        var res = await _descargarVelasMultiExchange(sym, intv);

        TRADING_RT.loadingSpot = false;
        if (!res || !Array.isArray(res.candles) || res.candles.length === 0) {
            if (!silencioso) {
                TRADING_RT.spotError = 'No se pudo conectar con Binance, OKX ni Coinbase. Verifica tu señal de internet e intenta refrescar.';
                renderizarSubAppTrading();
            }
            return;
        }

        TRADING_RT.dataSourceLabel = res.source;
        TRADING_RT.candles = res.candles;
        TRADING_RT.lastPrice = TRADING_RT.candles[TRADING_RT.candles.length - 1].c;
        TRADING_RT.lastSignal = evaluarSenalSpot(TRADING_RT.candles, asegurarEstadoTrading().config);

        if (!silencioso) {
            conectarWebSocketBinanceSpot(sym, intv);
        }
        renderizarSubAppTrading();
    }

    function conectarWebSocketBinanceSpot(symbol, interval) {
        cerrarWebSocketTrading();
        var vista = document.getElementById('vista-subapp-trading');
        if (!vista || !vista.classList.contains('active')) return;

        // Respaldo automático REST cada 15s por si el ISP bloquea WebSockets
        TRADING_RT.restPollTimer = setInterval(function() {
            var vNow = document.getElementById('vista-subapp-trading');
            if (!vNow || !vNow.classList.contains('active')) {
                cerrarWebSocketTrading();
                return;
            }
            if (!TRADING_RT.wsConnected) {
                cargarVelasBinanceSpot(TRADING_RT.symbol, TRADING_RT.interval, true);
            }
        }, 15000);

        var stream = symbol.toLowerCase() + '@kline_' + interval;
        try {
            var ws = new WebSocket('wss://data-stream.binance.vision/ws/' + stream);
            TRADING_RT.ws = ws;

            ws.onopen = function() {
                TRADING_RT.wsConnected = true;
                var badge = document.getElementById('tr-ws-status');
                if (badge) {
                    badge.textContent = '● En vivo (WS)';
                    badge.className = 'tr-ws-pill is-live';
                }
            };

            ws.onmessage = function(ev) {
                var vistaAct = document.getElementById('vista-subapp-trading');
                if (!vistaAct || !vistaAct.classList.contains('active')) {
                    cerrarWebSocketTrading();
                    return;
                }
                try {
                    var msg = JSON.parse(ev.data);
                    if (!msg || !msg.k) return;
                    var k = msg.k;
                    var candle = {
                        t: Number(k.t),
                        o: parseFloat(k.o),
                        h: parseFloat(k.h),
                        l: parseFloat(k.l),
                        c: parseFloat(k.c),
                        v: parseFloat(k.v)
                    };
                    if (TRADING_RT.candles.length > 0) {
                        var last = TRADING_RT.candles[TRADING_RT.candles.length - 1];
                        if (last.t === candle.t) TRADING_RT.candles[TRADING_RT.candles.length - 1] = candle;
                        else {
                            TRADING_RT.candles.push(candle);
                            if (TRADING_RT.candles.length > 100) TRADING_RT.candles.shift();
                        }
                    }
                    TRADING_RT.lastPrice = candle.c;
                    var st = asegurarEstadoTrading();
                    TRADING_RT.lastSignal = evaluarSenalSpot(TRADING_RT.candles, st.config);

                    // Actualizar precio en vivo sin destruir inputs
                    var elPrice = document.getElementById('tr-live-price');
                    if (elPrice) elPrice.textContent = '$' + formatPrecioTr(candle.c);

                    verificarStopLossYAutoBotPaper(candle.c, TRADING_RT.lastSignal);
                } catch (e) {}
            };

            ws.onclose = function() {
                TRADING_RT.wsConnected = false;
                var badge = document.getElementById('tr-ws-status');
                if (badge) {
                    badge.textContent = '○ Desconectado';
                    badge.className = 'tr-ws-pill';
                }
            };
        } catch (e) {}
    }

    function formatPrecioTr(p) {
        var n = Number(p) || 0;
        if (n >= 1000) return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (n >= 1) return n.toFixed(3);
        return n.toFixed(5);
    }

    // ==========================================================================
    // 3. PAPER TRADING (SIMULADOR CON COMISIONES, STOP-LOSS Y AUTO-BOT)
    // ==========================================================================

    function ejecutarCompraPaper(motivoOpt) {
        var st = asegurarEstadoTrading();
        var price = TRADING_RT.lastPrice;
        if (!(price > 0)) {
            alert('Espera a que cargue el precio en vivo de Binance.');
            return;
        }
        if (st.paper.posicion) {
            alert('Ya tienes una posición abierta en ' + st.paper.posicion.symbol + '. Ciérrala antes de abrir otra.');
            return;
        }
        var usdt = Math.max(0, Number(st.paper.usdtDisponible) || 0);
        if (usdt < 5) {
            alert('Capital virtual insuficiente ($' + usdt.toFixed(2) + '). Puedes recargar/reiniciar tu simulador.');
            return;
        }

        var feePct = Math.max(0, Number(st.config.feePct) || 0.1) / 100;
        var feeUsd = Math.round(usdt * feePct * 10000) / 10000;
        var neto = usdt - feeUsd;
        var qty = neto / price;
        var slPrice = price * (1 - (Math.max(0.2, Number(st.config.stopLossPct) || 2) / 100));
        var tpPrice = price * (1 + (Math.max(0.2, Number(st.config.takeProfitPct) || 4) / 100));

        st.paper.usdtDisponible = 0;
        st.paper.posicion = {
            symbol: TRADING_RT.symbol,
            qty: qty,
            entryPrice: price,
            invertidoUsd: usdt,
            stopLossPrice: slPrice,
            takeProfitPrice: tpPrice,
            openedAt: new Date().toISOString()
        };
        st.paper.historial.unshift({
            id: 'TRD-' + Date.now(),
            tipo: 'COMPRA',
            symbol: TRADING_RT.symbol,
            price: price,
            qty: qty,
            feeUsd: feeUsd,
            pnlUsd: 0,
            motivo: motivoOpt || 'Manual',
            fecha: new Date().toLocaleString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
        });
        guardarTrading();
        renderizarSubAppTrading();
        if (typeof renderizarLabores === 'function') renderizarLabores();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca('🟢 Paper Compra ' + TRADING_RT.symbol + ' a $' + formatPrecioTr(price));
        }
    }

    function ejecutarVentaPaper(motivoOpt) {
        var st = asegurarEstadoTrading();
        var pos = st.paper.posicion;
        if (!pos) return;
        var price = TRADING_RT.lastPrice || pos.entryPrice;
        var bruto = pos.qty * price;
        var feePct = Math.max(0, Number(st.config.feePct) || 0.1) / 100;
        var feeUsd = Math.round(bruto * feePct * 10000) / 10000;
        var neto = Math.round((bruto - feeUsd) * 100) / 100;
        var pnl = Math.round((neto - (pos.invertidoUsd || 0)) * 100) / 100;

        st.paper.usdtDisponible = neto;
        st.paper.posicion = null;
        st.paper.historial.unshift({
            id: 'TRD-' + Date.now(),
            tipo: 'VENTA',
            symbol: pos.symbol,
            price: price,
            qty: pos.qty,
            feeUsd: feeUsd,
            pnlUsd: pnl,
            motivo: motivoOpt || 'Manual',
            fecha: new Date().toLocaleString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
        });
        if (st.paper.historial.length > 50) st.paper.historial = st.paper.historial.slice(0, 50);
        guardarTrading();
        renderizarSubAppTrading();
        if (typeof renderizarLabores === 'function') renderizarLabores();
        if (typeof mostrarToastMonarca === 'function') {
            mostrarToastMonarca((pnl >= 0 ? '💰 Venta +' : '🛡️ Venta ') + '$' + pnl.toFixed(2) + ' (' + (motivoOpt || 'Manual') + ')');
        }
    }

    function verificarStopLossYAutoBotPaper(price, signal) {
        var st = asegurarEstadoTrading();
        var pos = st.paper.posicion;

        if (pos && pos.symbol === TRADING_RT.symbol) {
            if (price <= pos.stopLossPrice) {
                ejecutarVentaPaper('Stop-Loss automático');
                return;
            }
            if (price >= pos.takeProfitPrice) {
                ejecutarVentaPaper('Take-Profit automático');
                return;
            }
        }

        if (st.config.autoBotPaper && signal) {
            if (!pos && signal.accion === 'COMPRAR') {
                ejecutarCompraPaper('Auto-Bot (' + signal.razones[0] + ')');
            } else if (pos && pos.symbol === TRADING_RT.symbol && signal.accion === 'VENDER') {
                ejecutarVentaPaper('Auto-Bot (' + signal.razones[0] + ')');
            }
        }
    }

    function reiniciarPaperTrading() {
        var capStr = prompt('¿Con cuánto capital virtual (USDT) quieres iniciar el simulador?', '100');
        if (capStr === null) return;
        var cap = Math.max(10, parseFloat(capStr) || 100);
        var st = asegurarEstadoTrading();
        st.paper = { capitalInicial: cap, usdtDisponible: cap, posicion: null, historial: [] };
        guardarTrading();
        renderizarSubAppTrading();
    }

    // ==========================================================================
    // 4. P2P USDT/VES (SPREAD, MARGEN E HISTORIAL PROPIO)
    // ==========================================================================

    function registrarMuestraP2P() {
        var st = asegurarEstadoTrading();
        var inComp = document.getElementById('tr-p2p-compra');
        var inVent = document.getElementById('tr-p2p-venta');
        var compra = parseFloat(inComp ? inComp.value : '0') || 0;
        var venta = parseFloat(inVent ? inVent.value : '0') || 0;
        if (compra <= 0 || venta <= 0) {
            alert('Ingresa ambos precios P2P en Bs./USDT (Compra y Venta).');
            return;
        }
        var spreadBs = Math.round((venta - compra) * 100) / 100;
        var spreadPct = Math.round(((venta - compra) / compra) * 10000) / 100;
        var netoPct = Math.round((spreadPct - (Number(st.config.p2pFeePct) || 0.2)) * 100) / 100;

        st.p2pHistorial.unshift({
            id: 'P2P-' + Date.now(),
            compraBs: compra,
            ventaBs: venta,
            spreadBs: spreadBs,
            spreadPct: spreadPct,
            netoPct: netoPct,
            fecha: new Date().toLocaleString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
            timestamp: Date.now()
        });
        if (st.p2pHistorial.length > 60) st.p2pHistorial = st.p2pHistorial.slice(0, 60);
        guardarTrading();
        renderizarSubAppTrading();
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('💱 Muestra P2P guardada (Spread neto: ' + netoPct.toFixed(2) + '%)');
    }

    // ==========================================================================
    // 5. RENDER PRINCIPAL DE #vista-subapp-trading
    // ==========================================================================

    function cargarSubAppTrading() {
        asegurarEstadoTrading();
        renderizarSubAppTrading();
        if (TRADING_RT.candles.length === 0) {
            cargarVelasBinanceSpot(TRADING_RT.symbol, TRADING_RT.interval);
        } else if (!TRADING_RT.wsConnected) {
            conectarWebSocketBinanceSpot(TRADING_RT.symbol, TRADING_RT.interval);
        }
    }

    function cambiarTabTrading(tab) {
        TRADING_RT.tab = tab || 'spot';
        renderizarSubAppTrading();
    }

    function cambiarParOIntervaloTrading(symbol, interval) {
        if (symbol) TRADING_RT.symbol = symbol;
        if (interval) TRADING_RT.interval = interval;
        cargarVelasBinanceSpot(TRADING_RT.symbol, TRADING_RT.interval);
    }

    function guardarConfigTrading() {
        var st = asegurarEstadoTrading();
        st.config.rsiBuy = Math.max(5, Math.min(49, parseFloat(document.getElementById('tr-cfg-rsi-buy').value) || 30));
        st.config.rsiSell = Math.max(51, Math.min(95, parseFloat(document.getElementById('tr-cfg-rsi-sell').value) || 70));
        st.config.maDeviationPct = Math.max(0.2, parseFloat(document.getElementById('tr-cfg-ma-dev').value) || 1.5);
        st.config.feePct = Math.max(0, parseFloat(document.getElementById('tr-cfg-fee').value) || 0.1);
        st.config.stopLossPct = Math.max(0.2, parseFloat(document.getElementById('tr-cfg-sl').value) || 2.0);
        st.config.takeProfitPct = Math.max(0.2, parseFloat(document.getElementById('tr-cfg-tp').value) || 4.0);
        st.config.p2pMinMarginPct = Math.max(0.1, parseFloat(document.getElementById('tr-cfg-p2p-min').value) || 1.5);
        st.config.p2pFeePct = Math.max(0, parseFloat(document.getElementById('tr-cfg-p2p-fee').value) || 0.2);
        var chkAuto = document.getElementById('tr-cfg-autobot');
        if (chkAuto) st.config.autoBotPaper = !!chkAuto.checked;

        TRADING_RT.lastSignal = evaluarSenalSpot(TRADING_RT.candles, st.config);
        guardarTrading();
        renderizarSubAppTrading();
        if (typeof mostrarToastMonarca === 'function') mostrarToastMonarca('⚙️ Reglas de Trading guardadas');
    }

    function renderizarSubAppTrading() {
        var st = asegurarEstadoTrading();
        var cont = document.getElementById('subapp-trading-content');
        if (!cont) return;

        var tab = TRADING_RT.tab;
        var sig = TRADING_RT.lastSignal;
        var paper = st.paper;
        var valorPaper = paper.posicion
            ? (paper.posicion.qty * (TRADING_RT.lastPrice || paper.posicion.entryPrice))
            : paper.usdtDisponible;
        var pnlGlobal = valorPaper - (paper.capitalInicial || 100);

        var bodyHtml = '';
        if (tab === 'spot') bodyHtml = renderTabSpotHTML(st, sig);
        else if (tab === 'p2p') bodyHtml = renderTabP2PHTML(st);
        else if (tab === 'paper') bodyHtml = renderTabPaperHTML(st, valorPaper, pnlGlobal);
        else bodyHtml = renderTabReglasHTML(st);

        cont.innerHTML = `
            <div class="hel-tabs-bar" style="margin-bottom:14px;">
                <button type="button" class="hel-tab-btn ${tab === 'spot' ? 'active' : ''}" onclick="cambiarTabTrading('spot')">📊 Spot Live</button>
                <button type="button" class="hel-tab-btn ${tab === 'p2p' ? 'active' : ''}" onclick="cambiarTabTrading('p2p')">💱 P2P VES</button>
                <button type="button" class="hel-tab-btn ${tab === 'paper' ? 'active' : ''}" onclick="cambiarTabTrading('paper')">🧪 Paper</button>
                <button type="button" class="hel-tab-btn ${tab === 'reglas' ? 'active' : ''}" onclick="cambiarTabTrading('reglas')">⚙️ Reglas</button>
            </div>
            ${bodyHtml}
        `;

        if (tab === 'spot' && TRADING_RT.candles.length > 0) {
            setTimeout(renderGraficaSpotTrading, 30);
        }
    }

    function renderTabSpotHTML(st, sig) {
        var parOpts = TRADING_PARES.map(function(p) {
            return '<option value="' + p + '"' + (p === TRADING_RT.symbol ? ' selected' : '') + '>' + p.replace('USDT', '/USDT') + '</option>';
        }).join('');
        var intOpts = TRADING_INTERVALOS.map(function(iv) {
            return '<option value="' + iv + '"' + (iv === TRADING_RT.interval ? ' selected' : '') + '>' + iv + '</option>';
        }).join('');

        var accClass = sig ? (sig.accion === 'COMPRAR' ? 'is-buy' : (sig.accion === 'VENDER' ? 'is-sell' : 'is-wait')) : 'is-wait';
        var accLabel = sig ? (sig.accion === 'COMPRAR' ? '🟢 SEÑAL: COMPRAR' : (sig.accion === 'VENDER' ? '🔴 SEÑAL: VENDER' : '🟡 ESPERAR / NEUTRAL')) : '⏳ Analizando...';

        return `
            <div class="tr-controls-row">
                <select class="modal-input" style="flex:1; background:#0b0e15;" onchange="cambiarParOIntervaloTrading(this.value, null)">${parOpts}</select>
                <select class="modal-input" style="width:84px; background:#0b0e15;" onchange="cambiarParOIntervaloTrading(null, this.value)">${intOpts}</select>
                <button type="button" class="hel-btn-ghost" onclick="cargarVelasBinanceSpot()">🔄</button>
                ${btnAyudaTr('par_intervalo')}
            </div>

            ${TRADING_RT.spotError ? '<div class="tr-alert-err">' + escTr(TRADING_RT.spotError) + '</div>' : ''}

            <div class="tr-price-hero">
                <div>
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="font-size:12px; font-weight:800; color:#94a3b8;">${escTr(TRADING_RT.symbol.replace('USDT', ' / USDT'))}</span>
                        ${btnAyudaTr('spot')}
                        <span id="tr-ws-status" class="tr-ws-pill ${TRADING_RT.wsConnected ? 'is-live' : ''}">${TRADING_RT.wsConnected ? '● En vivo (WS)' : ('● ' + escTr(TRADING_RT.dataSourceLabel || 'REST'))}</span>
                        ${btnAyudaTr('ws_live')}
                    </div>
                    <div id="tr-live-price" class="tr-big-price">${TRADING_RT.lastPrice > 0 ? ('$' + formatPrecioTr(TRADING_RT.lastPrice)) : 'Cargando...'}</div>
                </div>
                <div style="display:flex; align-items:center; gap:6px;">
                    <div class="tr-signal-badge ${accClass}">${accLabel}</div>
                    ${btnAyudaTr('senal')}
                </div>
            </div>

            ${sig ? `
                <div class="lab-kpi-grid-2x2" style="gap:8px; margin-bottom:12px;">
                    <div class="tr-ind-card">
                        <div class="tr-ind-head"><span>RSI (14)</span>${btnAyudaTr('rsi')}</div>
                        <strong style="color:${sig.rsi <= st.config.rsiBuy ? '#34d399' : (sig.rsi >= st.config.rsiSell ? '#f87171' : '#f8fafc')};">${sig.rsi !== null ? sig.rsi.toFixed(1) : '--'}</strong>
                        <small>${sig.rsi <= st.config.rsiBuy ? 'Sobrevendido' : (sig.rsi >= st.config.rsiSell ? 'Sobrecomprado' : 'Rango ' + st.config.rsiBuy + '-' + st.config.rsiSell)}</small>
                    </div>
                    <div class="tr-ind-card">
                        <div class="tr-ind-head"><span>SMA 20 / Desvío</span>${btnAyudaTr('sma')}</div>
                        <strong>$${sig.sma20 ? formatPrecioTr(sig.sma20) : '--'}</strong>
                        <small style="color:${sig.desvioPct >= 0 ? '#34d399' : '#f87171'};">${sig.desvioPct >= 0 ? '+' : ''}${sig.desvioPct.toFixed(2)}%</small>
                    </div>
                    <div class="tr-ind-card">
                        <div class="tr-ind-head"><span>Bollinger Inf.</span>${btnAyudaTr('bollinger')}</div>
                        <strong style="color:#6ee7b7;">$${sig.bb ? formatPrecioTr(sig.bb.lower) : '--'}</strong>
                        <small>Zona de compra</small>
                    </div>
                    <div class="tr-ind-card">
                        <div class="tr-ind-head"><span>Bollinger Sup.</span>${btnAyudaTr('bollinger')}</div>
                        <strong style="color:#fca5a5;">$${sig.bb ? formatPrecioTr(sig.bb.upper) : '--'}</strong>
                        <small>Zona de venta</small>
                    </div>
                </div>

                <div class="tr-reasons-box">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:4px;">
                        <span style="font-size:11px; font-weight:800; color:#fcd34d; text-transform:uppercase;">🧠 Diagnóstico del Motor Matemático</span>
                        ${btnAyudaTr('diagnostico')}
                    </div>
                    <ul style="margin:0; padding-left:16px; font-size:12px; color:#cbd5e1; line-height:1.45;">
                        ${sig.razones.map(function(r) { return '<li>' + escTr(r) + '</li>'; }).join('')}
                    </ul>
                </div>
            ` : ''}

            <div class="tr-chart-box" style="position:relative;">
                <div style="position:absolute; top:8px; right:8px; z-index:2;">${btnAyudaTr('grafica')}</div>
                <canvas id="tr-spot-canvas" height="170"></canvas>
            </div>

            <div style="display:flex; gap:8px; margin-top:10px;">
                <button type="button" class="est-btn-success" onclick="ejecutarCompraPaper('Compra desde Spot Live')">🟢 Simular Compra</button>
                <button type="button" class="est-btn-danger" style="flex:1;" onclick="ejecutarVentaPaper('Venta desde Spot Live')">🔴 Simular Venta</button>
            </div>
        `;
    }

    function renderGraficaSpotTrading() {
        var canvas = document.getElementById('tr-spot-canvas');
        if (!canvas || typeof Chart === 'undefined' || TRADING_RT.candles.length < 5) return;
        if (TRADING_RT.chartInstance) {
            try { TRADING_RT.chartInstance.destroy(); } catch (e) {}
        }

        var candles = TRADING_RT.candles.slice(-45);
        var labels = candles.map(function(c) {
            var d = new Date(c.t);
            return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        });
        var closes = candles.map(function(c) { return c.c; });

        var bb = TRADING_RT.lastSignal ? TRADING_RT.lastSignal.bb : null;
        var datasets = [{
            label: TRADING_RT.symbol,
            data: closes,
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.12)',
            borderWidth: 2,
            pointRadius: 0,
            fill: true,
            tension: 0.2
        }];
        if (bb) {
            datasets.push({
                label: 'BB Sup',
                data: closes.map(function() { return bb.upper; }),
                borderColor: 'rgba(248, 113, 113, 0.45)',
                borderDash: [4, 4],
                borderWidth: 1,
                pointRadius: 0
            });
            datasets.push({
                label: 'BB Inf',
                data: closes.map(function() { return bb.lower; }),
                borderColor: 'rgba(52, 211, 153, 0.45)',
                borderDash: [4, 4],
                borderWidth: 1,
                pointRadius: 0
            });
        }

        TRADING_RT.chartInstance = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: { labels: labels, datasets: datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { ticks: { color: '#64748b', maxTicksLimit: 6, font: { size: 10 } }, grid: { display: false } },
                    y: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } }
                }
            }
        });
    }

    function renderTabP2PHTML(st) {
        var hist = st.p2pHistorial || [];
        var ult = hist[0] || null;
        var promCompra = hist.length > 0 ? (hist.reduce(function(a, x) { return a + (Number(x.compraBs) || 0); }, 0) / hist.length) : 0;
        var promVenta = hist.length > 0 ? (hist.reduce(function(a, x) { return a + (Number(x.ventaBs) || 0); }, 0) / hist.length) : 0;

        var tasaRef = (typeof leerCacheTasasBCV === 'function') ? leerCacheTasasBCV() : null;
        var bcvTxt = (tasaRef && tasaRef.bcv) ? ('BCV Ref: Bs. ' + Number(tasaRef.bcv).toFixed(2)) : '';

        return `
            <div class="hel-box-card" style="margin-bottom:12px; border-color:rgba(245,158,11,0.35);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <div style="display:flex; align-items:center; gap:6px;">
                        <strong style="font-size:13.5px; color:#fcd34d;">💱 Monitor P2P · USDT / VES</strong>
                        ${btnAyudaTr('p2p_general')}
                    </div>
                    <span style="font-size:11px; color:#94a3b8;">${escTr(bcvTxt)}</span>
                </div>
                <p style="font-size:12px; color:#94a3b8; margin:0 0 10px 0;">
                    Registra el mejor precio de Compra y Venta de Binance P2P para construir tu historial propio, calcular la media móvil y saber si el spread cubre comisiones (${st.config.p2pFeePct}%) y tu margen mínimo (${st.config.p2pMinMarginPct}%).
                </p>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
                    <div>
                        <label style="font-size:10.5px; color:#94a3b8; display:block; margin-bottom:3px;">Mejor Compra (Bs/USDT)</label>
                        <input type="number" step="0.01" id="tr-p2p-compra" class="modal-input" placeholder="Ej: 980.00" value="${ult ? ult.compraBs : ''}" oninput="actualizarCalcGananciaP2P()">
                    </div>
                    <div>
                        <label style="font-size:10.5px; color:#94a3b8; display:block; margin-bottom:3px;">Mejor Venta (Bs/USDT)</label>
                        <input type="number" step="0.01" id="tr-p2p-venta" class="modal-input" placeholder="Ej: 1005.00" value="${ult ? ult.ventaBs : ''}" oninput="actualizarCalcGananciaP2P()">
                    </div>
                </div>
                <div style="margin-bottom:8px; padding:8px 10px; border-radius:9px; background:rgba(15,23,42,0.75); border:1px solid rgba(148,163,184,0.16);">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:5px;">
                        <label for="tr-p2p-capital" style="font-size:11px; color:#cbd5e1; font-weight:700;">💵 Capital a mover (USDT):</label>
                        <input type="number" id="tr-p2p-capital" class="modal-input" style="width:95px; padding:4px 8px; font-size:12px;" value="50" min="1" step="5" oninput="actualizarCalcGananciaP2P()">
                    </div>
                    <div id="tr-p2p-calc-out" style="font-size:11.5px; color:#94a3b8; line-height:1.4;">
                        Escribe compra y venta arriba para calcular tu ganancia neta real.
                    </div>
                </div>
                <button type="button" class="est-btn-primary" style="width:100%;" onclick="registrarMuestraP2P()">💾 Guardar Muestra y Evaluar Spread</button>
            </div>

            ${ult ? `
                <div class="lab-kpi-grid-2x2" style="gap:8px; margin-bottom:12px;">
                    <div class="tr-ind-card">
                        <div class="tr-ind-head"><span>Spread Neto</span>${btnAyudaTr('p2p_spread')}</div>
                        <strong style="color:${ult.netoPct >= st.config.p2pMinMarginPct ? '#34d399' : '#fca5a5'};">${ult.netoPct.toFixed(2)}%</strong>
                        <small>${ult.netoPct >= st.config.p2pMinMarginPct ? '🟢 Rentable operar' : '🔴 Debajo del mínimo'}</small>
                    </div>
                    <div class="tr-ind-card">
                        <div class="tr-ind-head"><span>Media Compra (${hist.length})</span>${btnAyudaTr('p2p_media')}</div>
                        <strong>Bs. ${promCompra.toFixed(2)}</strong>
                        <small>${ult.compraBs <= promCompra ? '🟢 Bajo promedio (Comprar)' : '🟡 Encima del promedio'}</small>
                    </div>
                </div>
            ` : ''}

            <div class="hel-box-card">
                <div style="font-size:12.5px; font-weight:800; color:#f8fafc; margin-bottom:8px;">📊 Tu Historial Local P2P (${hist.length} muestras)</div>
                ${hist.length === 0 ? '<div style="font-size:12px; color:#94a3b8;">Aún no hay muestras registradas. Guarda precios cada 10–30 min o al revisar Binance P2P.</div>' : `
                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${hist.slice(0, 12).map(function(h) {
                            return `<div class="est-log-row">
                                <div style="font-size:12px;">
                                    <strong style="color:#f8fafc;">C: ${h.compraBs.toFixed(2)} · V: ${h.ventaBs.toFixed(2)}</strong>
                                    <span style="color:#64748b; display:block; font-size:10.5px;">${escTr(h.fecha)}</span>
                                </div>
                                <span class="hel-calc-badge ${h.netoPct >= st.config.p2pMinMarginPct ? 'is-ok' : 'is-missing'}">${h.netoPct >= 0 ? '+' : ''}${h.netoPct.toFixed(2)}% neto</span>
                            </div>`;
                        }).join('')}
                    </div>
                `}
            </div>
        `;
    }

    function renderTabPaperHTML(st, valorPaper, pnlGlobal) {
        var paper = st.paper;
        var pos = paper.posicion;
        return `
            <div class="lab-kpi-grid-2x2" style="gap:8px; margin-bottom:12px;">
                <div class="tr-ind-card">
                    <div class="tr-ind-head"><span>Valor Simulador</span>${btnAyudaTr('paper_general')}</div>
                    <strong style="color:#7dd3fc;">$${valorPaper.toFixed(2)}</strong>
                    <small>Inicial: $${(paper.capitalInicial || 100).toFixed(2)}</small>
                </div>
                <div class="tr-ind-card">
                    <div class="tr-ind-head"><span>Ganancia / Pérdida</span>${btnAyudaTr('paper_posicion')}</div>
                    <strong style="color:${pnlGlobal >= 0 ? '#34d399' : '#fca5a5'};">${pnlGlobal >= 0 ? '+' : ''}$${pnlGlobal.toFixed(2)}</strong>
                    <small>Comisión: ${st.config.feePct}% · SL: -${st.config.stopLossPct}%</small>
                </div>
            </div>

            <div class="hel-box-card" style="margin-bottom:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <div style="display:flex; align-items:center; gap:6px;">
                        <strong style="font-size:13px; color:#f8fafc;">🧪 Posición Simulada Activa</strong>
                        ${btnAyudaTr('paper_posicion')}
                    </div>
                    <button type="button" class="est-quick-btn" onclick="reiniciarPaperTrading()">🔄 Reiniciar</button>
                </div>
                ${pos ? `
                    <div style="font-size:12.5px; color:#cbd5e1; line-height:1.5; margin-bottom:10px;">
                        <strong>${escTr(pos.symbol)}</strong> · Entrada: <strong>$${formatPrecioTr(pos.entryPrice)}</strong><br>
                        🛡️ Stop-Loss: <strong style="color:#fca5a5;">$${formatPrecioTr(pos.stopLossPrice)}</strong> · 🎯 Take-Profit: <strong style="color:#6ee7b7;">$${formatPrecioTr(pos.takeProfitPrice)}</strong>
                    </div>
                    <button type="button" class="est-btn-danger" style="width:100%;" onclick="ejecutarVentaPaper('Cierre manual')">🔴 Cerrar Posición al Precio Actual ($${formatPrecioTr(TRADING_RT.lastPrice || pos.entryPrice)})</button>
                ` : `
                    <div style="font-size:12px; color:#94a3b8; margin-bottom:10px;">Sin posición abierta · Disponible: <strong>$${paper.usdtDisponible.toFixed(2)} USDT</strong></div>
                    <button type="button" class="est-btn-success" style="width:100%;" onclick="ejecutarCompraPaper('Entrada manual')">🟢 Abrir Compra Simulada en ${escTr(TRADING_RT.symbol)}</button>
                `}
            </div>

            <div class="hel-box-card">
                <div style="font-size:12.5px; font-weight:800; color:#f8fafc; margin-bottom:8px;">📜 Historial Paper Trading (${paper.historial.length})</div>
                ${paper.historial.length === 0 ? '<div style="font-size:12px; color:#94a3b8;">Aún no hay operaciones simuladas.</div>' : `
                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${paper.historial.slice(0, 15).map(function(h) {
                            return `<div class="est-log-row">
                                <div style="font-size:12px;">
                                    <strong style="color:${h.tipo === 'COMPRA' ? '#6ee7b7' : '#fca5a5'};">${h.tipo} ${escTr(h.symbol)}</strong> @ $${formatPrecioTr(h.price)}
                                    <span style="color:#64748b; display:block; font-size:10.5px;">${escTr(h.motivo)} · ${escTr(h.fecha)}</span>
                                </div>
                                ${h.tipo === 'VENTA' ? '<span class="hel-calc-badge ' + (h.pnlUsd >= 0 ? 'is-ok' : 'is-missing') + '">' + (h.pnlUsd >= 0 ? '+' : '') + '$' + h.pnlUsd.toFixed(2) + '</span>' : '<span style="font-size:11px; color:#94a3b8;">Fee $' + h.feeUsd.toFixed(2) + '</span>'}
                            </div>`;
                        }).join('')}
                    </div>
                `}
            </div>
        `;
    }

    function renderTabReglasHTML(st) {
        var c = st.config;
        return `
            <div class="hel-box-card" style="margin-bottom:12px;">
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                    <h4 style="margin:0; font-size:14px; color:#f8fafc;">⚙️ Reglas Matemáticas del Bot</h4>
                    ${btnAyudaTr('reglas')}
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                    <div><label style="font-size:10.5px; color:#94a3b8;">RSI Compra (≤)</label><input type="number" id="tr-cfg-rsi-buy" class="modal-input" value="${c.rsiBuy}"></div>
                    <div><label style="font-size:10.5px; color:#94a3b8;">RSI Venta (≥)</label><input type="number" id="tr-cfg-rsi-sell" class="modal-input" value="${c.rsiSell}"></div>
                    <div><label style="font-size:10.5px; color:#94a3b8;">Desvío SMA (%)</label><input type="number" step="0.1" id="tr-cfg-ma-dev" class="modal-input" value="${c.maDeviationPct}"></div>
                    <div><label style="font-size:10.5px; color:#94a3b8;">Comisión Spot (%)</label><input type="number" step="0.05" id="tr-cfg-fee" class="modal-input" value="${c.feePct}"></div>
                    <div><label style="font-size:10.5px; color:#94a3b8;">Stop-Loss (%)</label><input type="number" step="0.1" id="tr-cfg-sl" class="modal-input" value="${c.stopLossPct}"></div>
                    <div><label style="font-size:10.5px; color:#94a3b8;">Take-Profit (%)</label><input type="number" step="0.1" id="tr-cfg-tp" class="modal-input" value="${c.takeProfitPct}"></div>
                    <div><label style="font-size:10.5px; color:#94a3b8;">Margen mín. P2P (%)</label><input type="number" step="0.1" id="tr-cfg-p2p-min" class="modal-input" value="${c.p2pMinMarginPct}"></div>
                    <div><label style="font-size:10.5px; color:#94a3b8;">Comisión P2P (%)</label><input type="number" step="0.05" id="tr-cfg-p2p-fee" class="modal-input" value="${c.p2pFeePct}"></div>
                </div>
                <label style="display:flex; align-items:center; gap:8px; font-size:12px; color:#cbd5e1; margin-bottom:10px; cursor:pointer;">
                    <input type="checkbox" id="tr-cfg-autobot" ${c.autoBotPaper ? 'checked' : ''} style="accent-color:#10b981;">
                    <span>Activar Auto-Bot en Paper Trading (ejecuta simulaciones automáticas con señales en vivo)</span>
                </label>
                <button type="button" class="est-btn-primary" style="width:100%;" onclick="guardarConfigTrading()">💾 Guardar Reglas</button>
            </div>

            <div class="hel-box-card" style="font-size:12px; color:#cbd5e1; line-height:1.5;">
                <strong style="color:#fcd34d; display:block; margin-bottom:6px;">📘 Guía Rápida de Estrategias Integrada</strong>
                • <strong>Spot (REST + WebSocket):</strong> Velas OHLCV + stream en vivo sin consumir límites de IP.<br>
                • <strong>RSI (14):</strong> &lt;30 sobrevendido (comprar) · &gt;70 sobrecomprado (vender).<br>
                • <strong>Bollinger (20, 2σ):</strong> Compra en banda inferior · Vende en banda superior.<br>
                • <strong>P2P (USDT/VES):</strong> Historial propio + media móvil + spread neto descontando comisiones.<br>
                • <strong>Seguridad:</strong> Valida siempre en <em>Paper Trading</em> con Stop-Loss antes de usar capital real.
            </div>
        `;
    }

    window.cargarSubAppTrading = cargarSubAppTrading;
    window.cerrarWebSocketTrading = cerrarWebSocketTrading;
    window.renderizarSubAppTrading = renderizarSubAppTrading;
    window.cambiarTabTrading = cambiarTabTrading;
    window.cambiarParOIntervaloTrading = cambiarParOIntervaloTrading;
    window.cargarVelasBinanceSpot = cargarVelasBinanceSpot;
    window.ejecutarCompraPaper = ejecutarCompraPaper;
    window.ejecutarVentaPaper = ejecutarVentaPaper;
    window.reiniciarPaperTrading = reiniciarPaperTrading;
    window.registrarMuestraP2P = registrarMuestraP2P;
    window.guardarConfigTrading = guardarConfigTrading;
    function actualizarCalcGananciaP2P() {
        var c = parseFloat((document.getElementById('tr-p2p-compra') || {}).value) || 0;
        var v = parseFloat((document.getElementById('tr-p2p-venta') || {}).value) || 0;
        var cap = parseFloat((document.getElementById('tr-p2p-capital') || {}).value) || 50;
        var out = document.getElementById('tr-p2p-calc-out');
        if (!out) return;
        if (c <= 0 || v <= 0) {
            out.innerHTML = 'Escribe compra y venta arriba para calcular tu ganancia neta real.';
            return;
        }
        var st = asegurarEstadoTrading();
        var feePct = Number(st.config.p2pFeePct) || 0.2;
        var gastoBs = cap * c;
        var brutoBs = cap * v;
        var feeBs = brutoBs * (feePct / 100);
        var netoBs = brutoBs - gastoBs - feeBs;
        var netoUsd = netoBs / c;
        var pctNeto = (netoBs / gastoBs) * 100;
        var col = netoBs > 0 ? '#34d399' : '#f87171';
        out.innerHTML = 'Gastas <strong>Bs. ' + gastoBs.toFixed(2) + '</strong> → Recibes <strong>Bs. ' + (brutoBs - feeBs).toFixed(2) + '</strong><br>' +
            'Ganancia neta: <strong style="color:' + col + ';">' + (netoBs >= 0 ? '+' : '') + 'Bs. ' + netoBs.toFixed(2) + ' (' + (netoUsd >= 0 ? '+' : '') + '$' + netoUsd.toFixed(2) + ' · ' + pctNeto.toFixed(2) + '%)</strong>';
    }

    window.abrirGuiaCompletaTrading = abrirGuiaCompletaTrading;
    window.actualizarCalcGananciaP2P = actualizarCalcGananciaP2P;
    window.mostrarAyudaTrading = mostrarAyudaTrading;
})();
