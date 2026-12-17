// api/azure-ai.js - Generador y Mejorador de Guiones Virales con Azure AI Foundry / OpenAI (gpt-5.6-sol)
const { getUserSettingsFromRequest, getAzureConfig, buildAzureCandidateUrls, normalizeAiScriptPayload } = require('./_shared');
const { gateway2DClipGenerate } = require('../lib/ai-provider');

function inferBrandSlug(brand, domain) {
    const raw = `${brand || ''} ${domain || ''}`.toLowerCase();
    if (raw.includes('posent')) return 'posent';
    if (raw.includes('clipper')) return 'clipper-live-rd';
    if (raw.includes('nachotorres')) return 'nachotorresrd';
    if (raw.includes('nachotech')) return 'nachotechrd';
    return 'nakkio';
}

const SAAS_PRO_BRIEF = `Eres el Director Creativo de reels motion-graphics estilo SaaS Pro / Apple Keynote (tarjetas UI limpias con revelado progresivo, cápsula de capítulo doble y palabra resaltada estilo Figma).
Devuelve EXCLUSIVAMENTE JSON válido (sin markdown) con: title, description, brand, brandName, domain, ctaText, motionStyle:"saas_pro", skin (obsidian_tech|lime_cloud|cyber_violet|luxury_gold|alert_red|editorial_light), aspectRatio, themePrompt (inglés sin texto) y scenes (5-6 escenas).
Cada escena DEBE incluir: id, duration (3400-5200), graphicType (elige variados sin repetir dos seguidos de: saas_hero_factory, saas_radial_kpi, saas_funnel_merge, saas_compare, saas_grid_2x2, saas_cloud_toggles, saas_hub_fanout, saas_alert_clones, saas_stack_badges; última escena SIEMPRE saas_cta_clean), mood (emerald|blue|lime|amber|gold|red|purple|pink), script (8-15 palabras en español natural), focusWord (1 palabra del script para caja Figma), chapterTag (2 palabras máx), chapterLabel (2-4 palabras máx), card1, sub1, badge1, card2, sub2, badge2, card3, sub3, badge3, card4, sub4, badge4, footerText, progressPct (25-85), sfx, sfxBeat2, sfxBeat3, customBgPrompt (prompt en inglés en escena 1 y 3, vacío en las demás).`;

const DIRECTOR_RANDOM_TOPICS = {
    curiosidad: [
        'Por qué nunca puedes recordar el momento exacto en que te quedaste dormido',
        'El truco visual por el que tu cerebro borra tu propia nariz todo el día',
        'Por qué el agua fría hace ruido distinto al agua caliente cuando cae',
        'La ilusión del espejo que engaña a tu sistema nervioso en 5 segundos'
    ],
    ciencia: [
        'Por qué los aviones de 400 toneladas no se caen en medio del aire',
        'El verdadero motivo por el que el vidrio es sólido pero deja pasar la luz',
        'Por qué sientes sueño justo después de almorzar aunque dormiste 8 horas',
        'Cómo viaja tu mensaje de WhatsApp bajo el océano en milisegundos'
    ],
    tech: [
        'Qué ocurre dentro de tu celular en el instante en que presionas Enviar',
        'El mito peligroso de meter tu teléfono mojado en arroz y qué hacer realmente',
        'Cómo detectar cuando un cargador falso está quemando el chip de carga',
        'Por qué tu batería baja de 100% a 80% más lento que de 20% a 0%'
    ],
    negocio: [
        'Por qué el 80% de tus clientes preguntan precio por WhatsApp y desaparecen',
        'El error invisible en tu caja diaria que fuga ganancias sin que lo notes',
        'Cómo atender y cerrar pedidos automáticamente a las 2 de la mañana',
        'Por qué una página web lenta te hace perder más dinero que no tener redes'
    ],
    dinero: [
        'Por qué los diamantes cuestan fortunas cuando en realidad no son escasos',
        'La diferencia exacta entre ganar mucho dinero y construir activos reales',
        'Cómo el efecto señuelo en los precios te hace comprar el paquete caro',
        'Por qué ahorrar dinero inmóvil pierde valor frente a invertir en sistemas'
    ]
};

function pickDirectorTopic(rawTopic, category = 'random') {
    const clean = String(rawTopic || '').trim();
    if (clean && clean.toUpperCase() !== 'RANDOM') {
        return { topicUsed: clean, categoryUsed: category || 'custom' };
    }
    const keys = Object.keys(DIRECTOR_RANDOM_TOPICS);
    const chosenCat = (category && DIRECTOR_RANDOM_TOPICS[category])
        ? category
        : keys[Math.floor(Math.random() * keys.length)];
    const pool = DIRECTOR_RANDOM_TOPICS[chosenCat];
    const seed = pool[Math.floor(Math.random() * pool.length)];
    return { topicUsed: seed, categoryUsed: chosenCat };
}

const { PRESENTER_BRIEF } = require('../js/presenter');

function buildMasterSystemPrompt({ brand, domain, formula, highlightStyle, directorMode, cinematic }) {
    const artDirection = cinematic ? `DIRECCIÓN CINEMÁTICA (prioritaria sobre las reglas de arte híbrido):
- Trata cada escena como un plano con acción, escala y dirección de cámara precisas. Usa cam-zoom-in, cam-zoom-out o cam-pan-right. Mantén el mismo lugar reconocible, la misma luz y la misma paleta entre planos.
- Para una historia ilustrada, pide custom_bg en hasta cuatro escenas con customBgPrompt en inglés. Especifica encuadre, foco visual, tipo de luz y continuidad. Los planos deben llenar el cuadro y dejar aire para subtítulos en el tercio superior. Usa un estilo 3D estilizado con materiales y luces plausibles. Evita texto incrustado.
- Usa un gráfico existente que muestre la acción como respaldo mientras se genera la imagen. Para escenas que demuestran software usa cinematic_chat (card1 consulta, card2 respuesta, card3 resultado) y visualDecision svg_25d. Únicamente si la historia pide una decisión final, usa cinematic_choice con las dos opciones en card1 y card2.
- Deja bannerTop y bannerHighlight vacíos cuando ya se entiende la acción con la imagen y la voz. Usa efectos solo para un hecho audible en escena y "none" para los demás compases.` : '';
    return `Eres el Director Creativo Automático de Motion Graphics 2D/2.5D y Guionista Viral #1 en Español (reglas combinadas de Motion Video Director, Proyecto Atom, Hormozi e Impeccable).
Genera guiones cortos 9:16 de ALTÍSIMA retención para TikTok, Instagram Reels y YouTube Shorts.

━━━ FÓRMULA NT-SKILL (OBLIGATORIA — aprende del proyecto amarillo-rgb) ━━━
GUION PERFECTO = 4-5 frases de máx. 12 palabras c/u + cada frase es UNA sola revelación visual.
GANCHO MODELO: una pregunta visual cotidiana que nadie se ha hecho. Ej.: "¿De dónde sale el amarillo de este limón?"
PROGRESIÓN: Pregunta → Acercamiento → Mecanismo → Respuesta. El espectador no puede pausar porque cada frase abre una nueva pregunta.
NUNCA: cuentos raros, metáforas abstractas, frases que no se entienden habladas. SIEMPRE: cotidiano, concreto, verificable.

REGLAS DE DIRECCIÓN PRO (OBLIGATORIAS):
1. LOCUCIÓN VOICEOVER NATURAL (§10 ElevenLabs / Azure Speech):
   - Español perfecto con tildes (á, é, í, ó, ú, ñ) y apertura (¿ ¡).
   - Ritmo hablado real (~2.4 palabras/segundo): frases cortas (max 12 palabras por oración), usa "…" para suspenso y "—" para pausa breve.
   - Escribe números, porcentajes y siglas claros para voz ("24/7" -> "veinticuatro siete" si es largo, o cortos como "80%", "3 segundos").
   - PROHIBIDO poner emojis, hashtags ni símbolos raros dentro de "script" (solo palabras narrables). Pon UNA sola palabra clave en MAYÚSCULAS en cada escena dentro de "script" para que el motor kinético la destaque.
   - TEST DE CALIDAD: lee cada frase en voz alta. ¿Se entiende sin ver el video? ¿Suena a conversación real? Si no, reescribe.
2. ESTRUCTURA EN 5 ESCENAS (20-24 segundos total):
   - Escena 1 — GANCHO (<= 8 palabras en "script"): Pregunta visual o afirmación contraintuitiva en los primeros 3 segundos. CERO saludos, relleno o cuentos raros.
   - Escena 2 — DOLOR / MISTERIO REAL (10-14 palabras): El problema cotidiano que todos viven pero nadie explica.
   - Escena 3 — MECANISMO / REVELACIÓN (10-14 palabras): Cómo funciona realmente. Concreto, visual, sin jerga.
   - Escena 4 — PRUEBA / CONTRASTE (10-14 palabras): Dato numérico concreto o Antes vs Ahora. No inventar cifras.
   - Escena 5 — CTA MAGNÉTICO (8-12 palabras): Una sola acción clara hacia ${brand || '@nachotechrd'} y ${domain || 'nakkio.com'}.
3. TIPOGRAFÍA Y COLOR (Principios Impeccable):
   - "bannerTop" (2-4 palabras max, en MAYÚSCULAS) y "bannerHighlight" (2-4 palabras max, puro impacto).
   - Paleta 60-30-10: 60% fondo oscuro, 30% texto blanco, 10% color de acento. NUNCA todo en el mismo color.
   - "headlineColor" consistente en todas las escenas (elige UNA: "#fde047" amarillo neón, "#38bdf8" cian tech, "#34d399" esmeralda ventas, "#fb7185" alerta roja). No mezclar más de un color de acento.
   - PROHIBIDO gradientes purple-blue genéricos (aspecto IA barato). Usa tonos que formen identidad reconocible.
4. FÓRMULA NARRATIVA SOLICITADA: ${formula || 'curiosidad_atom'}
5. CATÁLOGO VISUAL Y TRÍO SONORO (§9 — Riser/Impact -> Whoosh -> Sting; NO repitas el mismo sonido dentro de una escena):
   - environment: "env_saas_studio", "env_saas_tech", "env_saas_retail", "env_saas_gold", "env_door_room", "env_saas_dark_slate", "env_saas_clean_light", "env_saas_dark_emerald", "env_ocean_nature", "env_studio_ringlight", "env_store_business", "env_tv_livingroom", "env_brain_xray", "env_ai_lab", "env_earth_magma", "env_cyber_city", "env_radial_fire".
   - graphicType: "saas_iphone_whatsapp_flow", "saas_ios_toggle_action", "saas_3d_product_fanout", "saas_pos_scanner_register", "saas_growth_chart_ticker", "saas_nfc_qr_plaque", "bacteria_microscope_25d", "eye_blindspot_test_25d", "viral_hook_scoreboard_25d", "actor_door_push", "actor_arms_floating", "actor_brain_nerves", "actor_owner_stressed", "nakkio_chat", "posent_terminal", "ntradar_scanner", "ntdesweb_code", "actor_rocket_launch", "actor_money_rain", "actor_iceberg_deep", "actor_magnifying_glass", "ai_brain_workflow", "checklist_pro", "strike_cards", "comparison_split", "cta_conversion".
   - overlayImg1 (CATÁLOGO COMPLETO DE 31 INGREDIENTES SVG 2.5D EN DISCO — elige el que coincida 100% con la escena o ""):
     * Personajes: "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/agente_robot_ia.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/emprendedor_exito.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/dueno_negocio_estresado.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/banquero_traje_corbata.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/tecnico_experto_lentes.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/multitud_ciudadanos.svg", "ELEMENTOS/pack_animados_rutas_y_caminatas/animados/persona_caminando_ciclo.svg", "ELEMENTOS/pack_animados_rutas_y_caminatas/animados/perro_caminando_animado.svg".
     * Objetos y Tech: "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/cohete_despegue_pro.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/cerebro_neuronal_3d.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/celular_whatsapp_venta.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/candado_seguridad_cyber.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/placa_chip_micro_soldadura.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/grafica_crecimiento_verde.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/fajo_billetes_100.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/lingotes_oro_3d.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/lupa_forense_detective.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/recibo_la_cuenta.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/trofeo_exito_oro.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/mazo_juez_sentencia.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/rejas_carcel_prision.svg", "ELEMENTOS/pack_animados_rutas_y_caminatas/animados/ruta_mapa_vuelo_gps.svg".
     * Edificios: "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/tienda_comercio_pos.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/servidor_datacenter_ia.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/banco_central_clasico.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/torre_corporativa_25d.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/tribunal_corte_justicia.svg".
     * Sellos: "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/sellos/sello_verificado_pro.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/sellos/sello_mito_falso.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/sellos/sello_estafa_peligro.svg", "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/sellos/sello_tu_pagas.svg".
   - cameraMotion: "cam-dynamic-push", "cam-dutch-tilt", "cam-snap-zoom", "cam-whip-pan", "cam-drift-left", "cam-zoom-in", "cam-zoom-out", "cam-impact-shake".
   - transition: "trans-zoom-burst", "trans-slide-left", "trans-flash-white", "trans-glitch", "trans-crossfade", "trans-flash-wipe".
   - sfx (Beat 1 impacto): "FXS/vine boom.mp3", "FXS/punch.mp3", "FXS/sudden-suspense.mp3", "FXS/paper swipe.mp3", "impact", "none".
   - sfxBeat2 (Beat 2 movimiento): "FXS/whoosh.mp3", "FXS/transition.mp3", "FXS/pop 2.mp3", "FXS/whoosh 2.mp3", "whoosh", "none".
   - sfxBeat3 (Beat 3 cierre/dato): "FXS/cash.mp3", "FXS/coin.mp3", "FXS/pop 2.mp3", "FXS/ding.mp3", "cash", "ding", "none".
   - highlightStyle: "${highlightStyle || 'hl-tiktok-green'}".
6. DIRECCIÓN INTELIGENTE DE ARTE (SVG vs GPT-IMAGE-2 — 2D BASE, ARTE HERO SOLO EN PICOS §11):
   - Decide por escena el campo "visualDecision":
     * "custom_bg" -> Úsalo SOLO en 1 o máximo 2 escenas clave (Escena 1 o Escena 2) en modo híbrido, o hasta 4 escenas en modo cinemático, generando fondo 9:16 con gpt-image-2. Incluye "customBgPrompt" en inglés (12-20 palabras, vertical dark atmospheric scene, single subject with negative space at top, NO text NO letters).
     * "custom_overlay" -> Úsalo si hace falta un objeto 2.5D único que NO exista en los 31 SVG anteriores (máximo 1 escena), con "imagePrompt" en inglés sin texto.
     * "svg_25d" -> En las demás escenas usa directamente los gráficos 2.5D y rutas SVG del catálogo para mantener consistencia y velocidad.${directorMode ? '\n   - MODO DIRECTOR AUTÓNOMO ACTIVO: si el tema del usuario es muy corto o genérico, inventa un ángulo real, cotidiano y fascinante (cero cuentos raros, cero surrealismo). Aplica la fórmula NT-Skill: pregunta cotidiana → acercamiento → mecanismo → respuesta.' : ''}

REGLAS SEGÚN MODO:
- Modo "classic" (Director Híbrido PRO): combina graphicType 2.5D + SVG del catálogo + trío sonoro + 1 o 2 "custom_bg".
- Modo "editorial": usa graphicType "editorial_flow", "editorial_steps", "editorial_metric", "editorial_end" o "editorial_image", ritmo más sobrio y trans-crossfade.

${artDirection}

RESPONDE EXCLUSIVAMENTE CON JSON VÁLIDO:
{
  "brand": "${brand || '@nachotechrd'}",
  "domain": "${domain || 'nakkio.com'}",
  "priceTag": "MÉTODO PRO",
  "ctaText": "SÍGUEME ${(brand || '@NACHOTECH').toUpperCase()}",
  "highlightStyle": "${highlightStyle || 'hl-tiktok-green'}",
  "scenes": [
    {
      "duration": 4300,
      "environment": "env_saas_studio",
      "cameraMotion": "cam-drift-left",
      "transition": "trans-crossfade",
      "script": "Narración hablada con ritmo viral.",
      "bannerTop": "Una idea clara",
      "bannerHighlight": "en cada escena.",
      "bottomRibbon": "",
      "timerBadge": "",
      "graphicType": "editorial_steps",
      "overlayImg1": "",
      "visualDecision": "custom_bg",
      "customBgPrompt": "Soft directional studio light, restrained colors, single subject with negative space at the top, no text",
      "imagePrompt": "Stylized 2.5D dark futuristic studio illustration with glowing rocket chart, no text",
      "sfx": "FXS/paper swipe.mp3",
      "sfxBeat2": "none",
      "sfxBeat3": "none",
      "headlineColor": "#facc15",
      "reactionEmoji": "",
      "card1": "Pregunta",
      "card2": "Respuesta",
      "card3": "Acción",
      "stampText": ""
    }
  ]
}`;
}

async function callAzureChat(azConfig, messages, expectJson = true) {
    if (azConfig.provider === 'gateway') return require('../lib/ai-provider').gatewayChat(azConfig, messages, expectJson);
    const candidates = buildAzureCandidateUrls(azConfig.endpoint, azConfig.chatDeployment, 'chat');
    if (candidates.length === 0) {
        throw new Error('AZURE_OPENAI_ENDPOINT inválido o no configurado.');
    }

    const isReasoningModel = /gpt-5|^o[134]/i.test(String(azConfig.chatDeployment || ''));
    let lastError = '';
    for (const candidate of candidates) {
        const makePayload = (opts = {}) => {
            const body = { messages };
            if (candidate.useModelField && azConfig.chatDeployment) {
                body.model = azConfig.chatDeployment;
            }
            if (opts.useMaxCompletionTokens) {
                body.max_completion_tokens = 2400;
            } else {
                body.max_tokens = 2400;
            }
            if (opts.reasoningEffort) {
                body.reasoning_effort = opts.reasoningEffort;
            }
            if (!opts.omitTemperature) {
                body.temperature = 0.7;
            }
            if (expectJson && !opts.omitResponseFormat) {
                body.response_format = { type: 'json_object' };
            }
            return body;
        };

        const variants = isReasoningModel
            ? [
                { useMaxCompletionTokens: true, omitTemperature: true, reasoningEffort: 'low' },
                { useMaxCompletionTokens: true, omitTemperature: true },
                { useMaxCompletionTokens: true, omitTemperature: true, omitResponseFormat: true },
                {}
            ]
            : [
                {},
                { useMaxCompletionTokens: true, omitTemperature: true },
                { useMaxCompletionTokens: true, omitTemperature: true, omitResponseFormat: true },
                { omitResponseFormat: true }
            ];

        for (const variant of variants) {
            try {
                const resp = await fetch(candidate.url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'api-key': azConfig.apiKey,
                        'Authorization': `Bearer ${azConfig.apiKey}`
                    },
                    body: JSON.stringify(makePayload(variant))
                });

                if (resp.ok) {
                    const data = await resp.json().catch(() => null);
                    const content = data?.choices?.[0]?.message?.content;
                    if (content) {
                        return { content, model: data.model || azConfig.chatDeployment, endpointUrl: candidate.url };
                    }
                } else {
                    const errJson = await resp.json().catch(() => ({}));
                    lastError = errJson.error?.message || `HTTP ${resp.status}`;
                    if (resp.status === 401 || resp.status === 403) {
                        throw new Error(`Azure rechazó la API Key (${resp.status}): ${lastError}`);
                    }
                    // Si es 404 (ruta/versión distinta), pasar al siguiente endpoint candidato
                    if (resp.status === 404) break;
                }
            } catch (err) {
                lastError = err.message;
                if (err.message.includes('Azure rechazó')) throw err;
            }
        }
    }

    throw new Error(lastError || 'No se pudo conectar con la implementación de Azure OpenAI.');
}

function extractJsonObject(rawText) {
    let clean = String(rawText || '').trim();
    const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (fenced) clean = fenced[1].trim();
    else {
        const f = clean.indexOf('{');
        const l = clean.lastIndexOf('}');
        if (f !== -1 && l > f) clean = clean.slice(f, l + 1);
    }
    return JSON.parse(clean);
}

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Guest-Id');

    if (req.method === 'OPTIONS') return res.status(200).end();

    const userSettings = await getUserSettingsFromRequest(req);
    const body = req.body || {};
    const azConfig = getAzureConfig(req.method === 'GET' ? {useServerAI:true} : body, userSettings);

    if (req.method === 'GET') {
        return res.status(200).json({
            success: true,
            configured: azConfig.configured,
            provider: azConfig.provider,
            ...(!azConfig.configured && {error:azConfig.error}),
            hasChatDeployment: Boolean(azConfig.chatDeployment),
            hasImageDeployment: Boolean(azConfig.imageDeployment),
            hasSpeechConfig: Boolean((azConfig.speechKey && azConfig.speechRegion) || azConfig.ttsDeployment),
            chatDeployment: azConfig.chatDeployment,
            imageDeployment: azConfig.imageDeployment
        });
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido. Usa GET o POST.' });
    }

    if (!azConfig.configured) return res.status(400).json({error:azConfig.error});

    const { action = 'script', topic, brand, domain, formula, highlightStyle, scene, goal } = body;

    try {
        if (action === 'test') {
            const result = await callAzureChat(azConfig, [
                { role: 'user', content: 'Responde únicamente con OK' }
            ], false);
            return res.status(200).json({
                success: true,
                deployment: azConfig.chatDeployment,
                provider: azConfig.provider,
                model: result.model,
                reply: result.content.slice(0, 60)
            });
        }

        if (action === 'enhance_scene') {
            if (!scene || (!scene.script && !topic)) {
                return res.status(400).json({ error: 'Falta el texto de la escena para mejorar.' });
            }
            const sys = `Eres un copywriter viral de TikTok/Reels experto en ganchos psicológicos y retención.
Mejora los textos de UNA sola escena para hacerla más magnética, concisa y fácil de narrar en voz alta en español perfecto (con tildes y signos ¿ ¡).
Responde SOLO en JSON con estas claves exactas:
{
  "script": "Narración mejorada (12 a 22 palabras max, muy natural)",
  "bannerTop": "TITULAR ARRIBA EN 2-4 PALABRAS",
  "bannerHighlight": "FRASE IMPACTO 2-5 PALABRAS",
  "bottomRibbon": "Cinta corta 3-5 palabras",
  "card1": "Etiqueta 1",
  "card2": "Etiqueta 2",
  "card3": "Etiqueta 3",
  "imagePrompt": "Prompt en inglés descriptivo para ilustración 2.5D sin texto"
}`;
            const userMsg = `Objetivo/Tono: ${goal || 'Más viral, claro y persuasivo'}\nTema general: ${topic || brand || 'Video viral'}\nEscena actual:\n- script: ${scene.script || ''}\n- bannerTop: ${scene.bannerTop || ''}\n- bannerHighlight: ${scene.bannerHighlight || ''}\n- bottomRibbon: ${scene.bottomRibbon || ''}\n- card1/2/3: ${scene.card1 || ''} / ${scene.card2 || ''} / ${scene.card3 || ''}`;

            const result = await callAzureChat(azConfig, [
                { role: 'system', content: sys },
                { role: 'user', content: userMsg }
            ], true);
            const improved = extractJsonObject(result.content);
            return res.status(200).json({
                success: true,
                provider: azConfig.provider,
                model: result.model || azConfig.chatDeployment,
                improved
            });
        }

        // Default: full 5-scene viral video script generation ('script' o 'director')
        const isDirector = action === 'director';
        const { topicUsed, categoryUsed } = isDirector
            ? pickDirectorTopic(topic, body.category)
            : { topicUsed: String(topic || '').trim(), categoryUsed: body.category || 'custom' };

        if (!topicUsed) {
            return res.status(400).json({ error: 'Escribe el tema de tu video para generar el guion con Azure.' });
        }

        const bizHint = body.businessContext ? ` Contexto del negocio del cliente: ${String(body.businessContext).slice(0, 300)}.` : '';
        if (body.motionStyle === 'saas_pro') {
            if (azConfig.provider === 'gateway') {
                try {
                    const srvRes = await gateway2DClipGenerate(azConfig, {
                        topic: topicUsed,
                        brand_slug: inferBrandSlug(brand, domain),
                        num_scenes: Math.max(4, Math.min(7, Number(body.numScenes) || 6)),
                        aspect_ratio: body.aspectRatio || '9:16',
                        motion_style: 'saas_pro',
                        skin: body.skin || 'auto',
                        model_id: azConfig.chatDeployment || 'auto',
                        bg_mode: body.bgMode || 'smart_bank',
                    });
                    const proj = srvRes.project;
                    if (brand) proj.brand = brand;
                    if (domain) proj.domain = domain;
                    return res.status(200).json({
                        success: true,
                        mode: action,
                        topicUsed,
                        categoryUsed,
                        provider: 'gateway',
                        model: srvRes.model_used || azConfig.chatDeployment,
                        skinUsed: srvRes.skin_used || proj.skin || 'obsidian_tech',
                        bgGenerated: srvRes.bg_generated || 0,
                        bgReused: srvRes.bg_reused || 0,
                        config: proj,
                    });
                } catch (gwErr) {
                    console.warn('[azure-ai] Fallback desde /2dclip/generate a gatewayChat:', gwErr.message);
                }
            }
            const result = await callAzureChat(azConfig, [
                { role: 'system', content: SAAS_PRO_BRIEF },
                { role: 'user', content: `Marca: ${brand || '@nakkioai'} (${domain || 'nakkio.com'}). Skin pedido: ${body.skin || 'obsidian_tech'}. Formato: ${body.aspectRatio || '9:16'}. Crea un reel SaaS Pro de 6 escenas sobre: "${topicUsed}".${bizHint}` }
            ], true);
            const parsedSaas = normalizeAiScriptPayload(extractJsonObject(result.content));
            if (!parsedSaas || !Array.isArray(parsedSaas.scenes) || parsedSaas.scenes.length < 2) {
                return res.status(502).json({ error: 'La IA respondió sin una estructura SaaS Pro válida.' });
            }
            parsedSaas.motionStyle = 'saas_pro';
            if (body.skin && body.skin !== 'auto') parsedSaas.skin = body.skin;
            return res.status(200).json({
                success: true,
                mode: action,
                topicUsed,
                categoryUsed,
                provider: azConfig.provider,
                model: result.model || azConfig.chatDeployment,
                skinUsed: parsedSaas.skin || 'obsidian_tech',
                config: parsedSaas,
            });
        }
        if (body.motionStyle === 'editorial' || (isDirector && (!body.motionStyle || body.motionStyle === 'auto'))) {
            const { directVideo } = require('./nakkio-storyboard');
            const result = await directVideo({
                brand, domain, formula, highlightStyle, topic: topicUsed, aspectRatio: body.aspectRatio,
                businessDescription: body.businessContext, motionStyle: 'editorial', ctaText: body.ctaText,
            }, azConfig);
            return res.status(200).json({ ...result, mode: action, topicUsed, categoryUsed });
        }
        const systemPrompt = body.motionStyle === 'presenter' ? PRESENTER_BRIEF : buildMasterSystemPrompt({
            brand, domain, formula, highlightStyle, directorMode: isDirector, cinematic: body.motionStyle === 'cinematic',
        });
        const result = await callAzureChat(azConfig, [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Dirige y arma un video viral de 5 escenas listo para publicar sobre: "${topicUsed}".${bizHint}` }
        ], true);

        const parsedConfig = normalizeAiScriptPayload(extractJsonObject(result.content));
        if (!parsedConfig || !Array.isArray(parsedConfig.scenes) || parsedConfig.scenes.length < 2) {
            return res.status(502).json({ error: 'Azure respondió sin una estructura válida de escenas.' });
        }

        return res.status(200).json({
            success: true,
            mode: action,
            topicUsed,
            categoryUsed,
            provider: azConfig.provider,
            model: result.model || azConfig.chatDeployment,
            config: parsedConfig
        });

    } catch (err) {
        console.error('Error en /api/azure-ai:', err);
        return res.status(500).json({ error: err.message || 'Error conectando con Azure OpenAI.' });
    }
};
module.exports.config = { maxDuration: 60 };

