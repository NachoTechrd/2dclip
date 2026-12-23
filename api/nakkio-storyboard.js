// api/nakkio-storyboard.js - Director Creativo Multi-Tenant 2DClip PRO para NAKKIO Community Manager
const crypto = require('crypto');
const {
  getAzureConfig,
  buildAzureCandidateUrls,
  normalizeAiScriptPayload,
} = require('./_shared');
const { PRESENTER_BRIEF } = require('../js/presenter');

const NARRATIVE_FORMULAS = [
  'curiosidad_atom',
  'dolor_solucion',
  'antes_despues',
  'demo_producto',
  'oferta_flash',
  'autoridad_mito',
];

const MOTION_STYLES = [
  'classic',
  'editorial',
  'cinematic',
  'presenter',
  'saas_pro',
  'editorial_kinetic',
];

const HIGHLIGHT_STYLES = [
  'hl-tiktok-green',
  'hl-pill',
  'hl-box',
  'hl-glow',
  'hl-purple-neon',
  'hl-mrbeast',
  'hl-clean-white',
  'hl-red-alert',
  'hl-underline',
];

const EDITORIAL_HIGHLIGHT_POOL = [
  'hl-pill',
  'hl-clean-white',
  'hl-glow',
  'hl-purple-neon',
  'hl-tiktok-green',
];

const ALL_31_SVGS = [
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/agente_robot_ia.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/emprendedor_exito.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/dueno_negocio_estresado.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/banquero_traje_corbata.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/tecnico_experto_lentes.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/personajes/multitud_ciudadanos.svg',
  'ELEMENTOS/pack_animados_rutas_y_caminatas/animados/persona_caminando_ciclo.svg',
  'ELEMENTOS/pack_animados_rutas_y_caminatas/animados/perro_caminando_animado.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/cohete_despegue_pro.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/cerebro_neuronal_3d.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/celular_whatsapp_venta.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/candado_seguridad_cyber.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/placa_chip_micro_soldadura.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/grafica_crecimiento_verde.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/fajo_billetes_100.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/lingotes_oro_3d.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/lupa_forense_detective.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/recibo_la_cuenta.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/trofeo_exito_oro.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/mazo_juez_sentencia.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/rejas_carcel_prision.svg',
  'ELEMENTOS/pack_animados_rutas_y_caminatas/animados/ruta_mapa_vuelo_gps.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/tienda_comercio_pos.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/servidor_datacenter_ia.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/banco_central_clasico.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/torre_corporativa_25d.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/edificios/tribunal_corte_justicia.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/sellos/sello_verificado_pro.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/sellos/sello_mito_falso.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/sellos/sello_estafa_peligro.svg',
  'ELEMENTOS/pack_elementos_virales_2d_nt/elementos/sellos/sello_tu_pagas.svg',
];

const CLASSIC_GRAPHICS = [
  'saas_3d_product_fanout',
  'saas_iphone_whatsapp_flow',
  'saas_ios_toggle_action',
  'saas_pos_scanner_register',
  'saas_growth_chart_ticker',
  'saas_nfc_qr_plaque',
  'nakkio_chat',
  'posent_terminal',
  'ntradar_scanner',
  'ntdesweb_code',
  'ai_brain_workflow',
  'checklist_pro',
  'comparison_split',
  'strike_cards',
  'actor_rocket_launch',
  'actor_money_rain',
  'actor_owner_stressed',
  'actor_magnifying_glass',
  'actor_iceberg_deep',
  'bacteria_microscope_25d',
  'eye_blindspot_test_25d',
  'viral_hook_scoreboard_25d',
  'micro_soldering_chip',
  'clock_time_warp',
  'cta_conversion',
];

const CLASSIC_ENVIRONMENTS = [
  'env_saas_studio',
  'env_saas_tech',
  'env_saas_retail',
  'env_saas_gold',
  'env_saas_dark_slate',
  'env_saas_dark_emerald',
  'env_saas_clean_light',
  'env_store_business',
  'env_ai_lab',
  'env_cyber_city',
  'env_radial_fire',
  'env_brain_xray',
  'env_tv_livingroom',
  'env_ocean_nature',
  'env_studio_ringlight',
  'env_earth_magma',
  'env_door_room',
  'env_dark_grid',
];

const DYNAMIC_ACCENT_PALETTES = [
  '#22D3EE',
  '#34D399',
  '#FDE047',
  '#A855F7',
  '#FB7185',
  '#38BDF8',
  '#F97316',
];

function safeTimingEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function pickFromPool(allItems, requested, excludedList = [], autoKeywords = new Set(['auto', ''])) {
  const clean = String(requested || '').trim();
  if (clean && !autoKeywords.has(clean.toLowerCase()) && allItems.includes(clean)) {
    return clean;
  }
  const excluded = new Set((Array.isArray(excludedList) ? excludedList : []).map((v) => String(v || '').trim()));
  const pool = allItems.filter((item) => !excluded.has(item));
  const finalPool = pool.length > 0 ? pool : allItems;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

function pickFormula({ requestedFormula, excludeFormulas = [] }) {
  return pickFromPool(NARRATIVE_FORMULAS, requestedFormula, excludeFormulas);
}

function pickMotionStyle({ requestedMotionStyle, excludeMotionStyles = [] }) {
  if (requestedMotionStyle && requestedMotionStyle !== 'auto' && MOTION_STYLES.includes(requestedMotionStyle)) {
    return requestedMotionStyle;
  }
  return pickFromPool(MOTION_STYLES, requestedMotionStyle, excludeMotionStyles);
}

function pickHighlightStyle({ requestedHighlightStyle, excludeHighlightStyles = [], motionStyle = 'classic' }) {
  const basePool = motionStyle === 'classic' ? HIGHLIGHT_STYLES : EDITORIAL_HIGHLIGHT_POOL;
  return pickFromPool(basePool, requestedHighlightStyle, excludeHighlightStyles);
}

function buildNakkioDirectorPrompt({
  brand,
  domain,
  businessType,
  businessDescription,
  topic,
  tone,
  targetAudience,
  focusProducts,
  ctaText,
  formula,
  motionStyle = 'classic',
  highlightStyle,
  aspectRatio,
  brandColors,
  productImageUrl,
  excludeGraphics = [],
  excludeEnvironments = [],
  recentTopics = [],
}) {
  const brandName = String(brand || 'Nuestra Tienda').trim();
  const brandTag = brandName.startsWith('@')
    ? brandName
    : `@${brandName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'tienda'}`;
  const cleanDomain = String(domain || 'nakkio.com').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const productsText = Array.isArray(focusProducts) && focusProducts.length > 0
    ? focusProducts.slice(0, 5).map((p) => `- ${p}`).join('\n')
    : `- Servicios y productos principales de ${brandName}`;

  const formulaGuides = {
    curiosidad_atom: 'Abre con un dato curioso o error oculto irresistible del rubro; revela en la escena 3 el mecanismo real y cierra con CTA.',
    dolor_solucion: 'Escena 1 ataca el dolor/frustración común del cliente; Escena 2 muestra qué lo causa; Escena 3-4 presentan la solución exacta del negocio; Escena 5 CTA.',
    antes_despues: 'Contrasta el caos o resultado pobre del "Antes" vs la transformación limpia del "Ahora" trabajando con la marca.',
    demo_producto: 'Destaca un producto/servicio estrella concreto, sus 3 ventajas medibles en uso real, garantía y llamado directo.',
    oferta_flash: 'Gancho de oportunidad inmediata sin inventar descuentos falsos; urgencia real basada en disponibilidad/atención rápida.',
    autoridad_mito: 'Desmiente un mito común de la industria (usa sello_mito_falso.svg si aplica) y demuestra por qué el método profesional del negocio sí funciona.',
  };

  const recentGraphicsHint = Array.isArray(excludeGraphics) && excludeGraphics.length > 0
    ? `\n   - ANTI-REPETICIÓN CRÍTICA: Esta cuenta ya usó recientemente los gráficos [${excludeGraphics.slice(0, 8).join(', ')}]. PRIORIZA otros distintos del catálogo.`
    : '';
  const recentEnvsHint = Array.isArray(excludeEnvironments) && excludeEnvironments.length > 0
    ? `\n   - EVITA iniciar con los mismos entornos recientes [${excludeEnvironments.slice(0, 6).join(', ')}].`
    : '';
  const recentTopicsHint = Array.isArray(recentTopics) && recentTopics.length > 0
    ? `\nTEMAS RECIENTES DE ESTA CUENTA (NO repitas ángulo ni frases):\n${recentTopics.slice(0, 5).map((t) => `- ${t}`).join('\n')}`
    : '';

  const customPrimary = brandColors?.primary && brandColors.primary.toLowerCase() !== '#22d3ee'
    ? brandColors.primary
    : DYNAMIC_ACCENT_PALETTES[Math.floor(Math.random() * DYNAMIC_ACCENT_PALETTES.length)];

  const visualRules = [
    `- environment permitidos (varía según cada escena): ${CLASSIC_ENVIRONMENTS.map((e) => `"${e}"`).join(', ')}.`,
    `- graphicType clásicos/2.5D permitidos (NUNCA repitas dos iguales seguidos): ${CLASSIC_GRAPHICS.map((g) => `"${g}"`).join(', ')}.`,
    '- graphicType editoriales/cinemáticos/personajes: "editorial_flow", "editorial_steps", "editorial_metric", "editorial_end", "editorial_image", "cinematic_chat", "cinematic_choice", "figure_lift", "figure_press", "figure_release", "figure_signal", "presenter_desk".',
    `- overlayImg1 (CATÁLOGO DE 31 SVGs 2.5D — úsalos en escenas 2.5D clásicas y déjalo "" en editorial/presenter/cinematic): ${ALL_31_SVGS.map((s) => `"${s}"`).join(', ')}.`,
    '- cameraMotion permitidos: "cam-dynamic-push", "cam-dutch-tilt", "cam-snap-zoom", "cam-whip-pan", "cam-drift-left", "cam-zoom-in", "cam-zoom-out", "cam-impact-shake".',
    '- transition permitidos: "trans-zoom-burst", "trans-slide-left", "trans-flash-white", "trans-glitch", "trans-crossfade", "trans-flash-wipe".',
    '- sfx / sfxBeat2 / sfxBeat3 permitidos: "FXS/vine boom.mp3", "FXS/whoosh.mp3", "FXS/whoosh 2.mp3", "FXS/pop 2.mp3", "FXS/pop.mp3", "FXS/cash.mp3", "FXS/coin.mp3", "FXS/punch.mp3", "FXS/transition.mp3", "FXS/cartoon transition.mp3", "FXS/camera shutter.mp3", "FXS/paper swipe.mp3", "FXS/sudden-suspense.mp3", "none".',
  ].join('\n');

  let styleDirectiveBlock = '';
  let sampleSceneJson = '';

  if (motionStyle === 'presenter') {
    styleDirectiveBlock = `ESTILO SELECCIONADO: "presenter" (PRESENTADORA ANIMADA EN TALLER).
${PRESENTER_BRIEF}
REGLAS EXTRA PARA MARCA REAL:
- Todas las escenas usan "graphicType": "presenter_desk".
- Alterna "camera": "wide", "close" e "insert" para dar dinamismo real de realización (ej: wide -> close -> insert -> close -> wide).
- En escenas "insert" (o donde muestras oferta/producto), incluye "card1" corto (<= 24 caracteres) para la pantalla del portátil${productImageUrl ? ` y en una escena clave pon "screenImage": "${productImageUrl}"` : ''}.
- Incluye "cues" por escena con 1 a 3 palabras literales EXACTAS del "script" en orden ("address", "look", "point", "react").
- "bannerTop" y "bannerHighlight" breves (<= 4 palabras); deja "overlayImg1" vacío "". SFX suaves ("FXS/paper swipe.mp3" o "none").`;
    sampleSceneJson = `{
      "id": "hook",
      "duration": 4000,
      "environment": "env_saas_studio",
      "cameraMotion": "cam-drift-left",
      "transition": "trans-crossfade",
      "script": "¿Sabes por qué pierdes clientes cada tarde sin darte cuenta?",
      "bannerTop": "ATENCIÓN AL CLIENTE",
      "bannerHighlight": "SIN PERDER VENTAS",
      "bottomRibbon": "",
      "timerBadge": "",
      "graphicType": "presenter_desk",
      "camera": "wide",
      "cues": [{"word": "clientes", "action": "address"}, {"word": "cuenta", "action": "look"}],
      "card1": "${brandName.slice(0, 24)}",
      "overlayImg1": "",
      "visualDecision": "svg_25d",
      "sfx": "FXS/paper swipe.mp3",
      "sfxBeat2": "none",
      "sfxBeat3": "none",
      "headlineColor": "${customPrimary}",
      "reactionEmoji": "",
      "stampText": ""
    }`;
  } else if (motionStyle === 'cinematic') {
    styleDirectiveBlock = `ESTILO SELECCIONADO: "cinematic" (HISTORIA VISUAL CINEMATOGRÁFICA).
- Trata cada escena como un plano visual limpio con cámara suave ("cam-zoom-in", "cam-zoom-out", "cam-drift-left") y "trans-crossfade" o "trans-flash-wipe".
- Pide "visualDecision": "custom_bg" en 2 a 4 escenas con "customBgPrompt" en inglés cinematográfico descriptivo (iluminación dramática de estudio, enfoque comercial, SIN texto ni letras).
- Usa "graphicType": "editorial_image" cuando la escena luzca el fondo o producto, "cinematic_chat" para simular atención real por mensaje (card1 consulta, card2 respuesta, card3 resultado), y "cinematic_choice" cuando plantees una decisión A vs B (card1 y card2).${productImageUrl ? `\n- Reserva 1 escena destacada con "graphicType": "editorial_image" para mostrar la foto real del producto.` : ''}
- Deja "bannerTop" y "bannerHighlight" minimalistas (2-4 palabras) o vacíos cuando la voz ya lo dice todo. "overlayImg1": "".`;
    sampleSceneJson = `{
      "id": "hook",
      "duration": 4200,
      "environment": "env_cyber_city",
      "cameraMotion": "cam-zoom-in",
      "transition": "trans-crossfade",
      "script": "Imagina responder cada mensaje al instante mientras descansas.",
      "bannerTop": "TU NEGOCIO 24/7",
      "bannerHighlight": "RESPUESTA INMEDIATA",
      "bottomRibbon": "",
      "timerBadge": "",
      "graphicType": "cinematic_chat",
      "overlayImg1": "",
      "visualDecision": "custom_bg",
      "customBgPrompt": "Sleek dark minimalist flagship retail studio with soft cyan rim lighting and shallow depth of field, moody commercial look, no text",
      "sfx": "FXS/sudden-suspense.mp3",
      "sfxBeat2": "FXS/whoosh.mp3",
      "sfxBeat3": "none",
      "headlineColor": "${customPrimary}",
      "reactionEmoji": "",
      "card1": "¿Tienen disponible hoy?",
      "card2": "Sí, listo para envío",
      "card3": "Pedido confirmado",
      "stampText": ""
    }`;
  } else if (motionStyle === 'saas_pro') {
    styleDirectiveBlock = `ESTILO SELECCIONADO: "saas_pro" (TARJETAS SAAS MODERNAS + TIPOGRAFÍA CINÉTICA + KARAOKE).
- Usa layouts SaaS limpios de alto contraste (alterna sin repetir dos seguidos): "saas_hero_factory", "saas_compare", "saas_grid_2x2", "saas_alert_clones", "saas_stack_badges", "saas_radial_kpi", "saas_hub_fanout", "saas_price_drop", "saas_chat_demo".
- Termina SIEMPRE con "saas_cta_clean" (card1=${brandName}, card2=${String(ctaText || 'Escríbenos hoy').slice(0, 32)}).
- Opcionalmente incluye "customBgPrompt" en inglés (10-20 palabras, atmósfera limpia oscura/minimal sin texto) para escenas que se beneficien de fondo IA.
- Usa "focusWord" con la palabra clave exacta del guion para el recuadro de énfasis.`;
    sampleSceneJson = `{
      "id": "hook",
      "duration": 4200,
      "environment": "env_saas_dark_slate",
      "cameraMotion": "cam-drift-left",
      "transition": "trans-crossfade",
      "script": "Deja de perder tiempo haciendo todo a mano en tu negocio.",
      "bannerTop": "NAKKIO AI",
      "bannerHighlight": "Todo en automático",
      "bottomRibbon": "",
      "timerBadge": "",
      "graphicType": "saas_hero_factory",
      "overlayImg1": "",
      "visualDecision": "svg_25d",
      "customBgPrompt": "clean dark minimal tech studio backdrop with subtle cyan rim light, no text",
      "sfx": "FXS/pop.mp3",
      "sfxBeat2": "FXS/paper swipe.mp3",
      "sfxBeat3": "none",
      "headlineColor": "${customPrimary}",
      "reactionEmoji": "",
      "card1": "${brandName}",
      "card2": "Automatización real",
      "card3": "24/7 activo",
      "stampText": ""
    }`;
  } else if (motionStyle === 'editorial_kinetic') {
    styleDirectiveBlock = `ESTILO SELECCIONADO: "editorial_kinetic" (PROMPT-MOTION EDITORIAL 30s + SUBTÍTULOS ARRIBA + TIPOGRAFÍA CINÉTICA + SVG/3D).
- Diseña 10 escenas cortas y dinámicas (3s c/u = 30s) usando: "hud_radar", "kinetic_type", "pill_cursor", "swiss_annotated", "metrics_counter", "code_terminal", "split_compare", "audio_wave", "timeline_steps", "phone_3d".
- Subtítulos karaoke SIEMPRE en la zona segura superior (top: 108px) para no chocar con los botones de Reels/TikTok.
- Cero ruido visual: alto contraste, tipografía editorial gigante, curvas spring y datos 100% reales.`;
    sampleSceneJson = `{
      "id": "hook",
      "duration": 3000,
      "type": "hud_radar",
      "kicker": "${brandName} // 2026",
      "label": "Innovación real",
      "script": "Tu negocio merece mucho más que respuestas automáticas."
    }`;
  } else if (motionStyle === 'editorial') {
    styleDirectiveBlock = `ESTILO SELECCIONADO: "editorial". ${require('../js/reel-motion').brief}
En el cierre usa card1=${brandName} y card2=${String(ctaText || 'Escríbenos hoy').slice(0, 32)}.`;
    sampleSceneJson = `{
      "id": "hook",
      "duration": 4100,
      "environment": "env_saas_studio",
      "cameraMotion": "cam-drift-left",
      "transition": "trans-crossfade",
      "script": "Tres detalles que marcan la diferencia cuando eliges bien.",
      "bannerTop": "Más claridad",
      "bannerHighlight": "en cada elección",
      "bottomRibbon": "",
      "timerBadge": "",
      "graphicType": "editorial_flow",
      "overlayImg1": "",
      "visualDecision": "svg_25d",
      "sfx": "FXS/paper swipe.mp3",
      "sfxBeat2": "none",
      "sfxBeat3": "none",
      "headlineColor": "${customPrimary}",
      "reactionEmoji": "",
      "card1": "Tu necesidad",
      "card2": "Asesoría real",
      "card3": "Entrega hoy",
      "stampText": ""
    }`;
  } else {
    styleDirectiveBlock = `ESTILO SELECCIONADO: "classic" (DIRECTOR HÍBRIDO PRO 2.5D — ESTILO ATOM / HORMOZI).
- Alto dinamismo visual: combina gráficos 2.5D interactivos + SVGs del catálogo en disco + trío sonoro completo (sfx impacto -> sfxBeat2 transición -> sfxBeat3 remate/dato).
- CADA escena DEBE tener un "graphicType" distinto y un "environment" distinto que encaje con el tema (por ejemplo: Escena 1 gancho con "viral_hook_scoreboard_25d" o "saas_3d_product_fanout", Escena 2 dolor con "actor_owner_stressed" o "strike_cards", Escena 3 solución con "saas_iphone_whatsapp_flow" / "nakkio_chat" / "ai_brain_workflow" / "micro_soldering_chip", Escena 4 prueba con "comparison_split" / "checklist_pro" / "saas_growth_chart_ticker" / "posent_terminal", Escena 5 cierre con "cta_conversion" / "actor_rocket_launch").
- Incluye un "overlayImg1" apropiado de la lista de 31 SVGs en al menos 3 escenas para dar riqueza visual real.
- Usa "visualDecision": "custom_bg" en Escena 1 (y máximo otra escena) con "customBgPrompt" en inglés limpio sin texto; en las demás "svg_25d".
- Pon UNA sola palabra clave en MAYÚSCULAS dentro de "script" por escena para que el motor kinético la dispare.`;
    sampleSceneJson = `{
      "id": "hook",
      "duration": 3800,
      "environment": "env_saas_retail",
      "cameraMotion": "cam-snap-zoom",
      "transition": "trans-zoom-burst",
      "script": "¿Por qué muchos clientes preguntan y NUNCA vuelven a escribir?",
      "bannerTop": "TE PASA A DIARIO",
      "bannerHighlight": "PREGUNTAN Y SE VAN",
      "bottomRibbon": "${brandName} • Respuesta en segundos",
      "timerBadge": "01",
      "graphicType": "saas_iphone_whatsapp_flow",
      "overlayImg1": "ELEMENTOS/pack_elementos_virales_2d_nt/elementos/objetos/celular_whatsapp_venta.svg",
      "visualDecision": "custom_bg",
      "customBgPrompt": "Sleek modern tech retail studio moody rim lighting bokeh dark background, no text, no letters",
      "sfx": "FXS/vine boom.mp3",
      "sfxBeat2": "FXS/whoosh.mp3",
      "sfxBeat3": "FXS/pop 2.mp3",
      "headlineColor": "${customPrimary}",
      "reactionEmoji": "⚡",
      "card1": "¿Precio por favor?",
      "card2": "Atendido al instante",
      "card3": "CIERRE LISTO",
      "stampText": ""
    }`;
  }

  const format = { '1:1':'1:1 cuadrado', '16:9':'16:9 horizontal', '4:5':'4:5 vertical' }[aspectRatio] || '9:16 vertical Reel/Short';
  const system = `Eres el Director Creativo PRO de Motion Graphics 2D para negocios reales en Latinoamérica y República Dominicana (motor 2DClip Studio PRO v2).
Debes crear guiones de 5 escenas para formato ${format} totalmente personalizados al negocio real del cliente.

REGLAS CRÍTICAS:
1. FIDELIDAD TOTAL AL NEGOCIO: Usa exclusivamente el nombre comercial (${brandName}), productos/servicios listados y dominio (${cleanDomain}). NUNCA inventes precios ni promociones que no se indicaron.
2. ORTOGRAFÍA PERFECTA EN ESPAÑOL: Tildes correctas (á, é, í, ó, ú, ñ) y signos (¿ ¡). Frases cortas habladas con ritmo natural (${motionStyle === 'editorial' ? 'gancho de hasta 8 palabras y después 8 a 14' : '10 a 16'} palabras por escena en "script"; cero emojis dentro de "script").
3. FÓRMULA NARRATIVA OBLIGATORIA (${formula}): ${formulaGuides[formula] || formulaGuides.curiosidad_atom}
4. IDENTIDAD Y VARIEDAD REAL:
   - Color principal de acento para esta pieza: "${customPrimary}" (secundario "${brandColors?.secondary || '#10B981'}"). Úsalo de forma coherente en headlineColor.
   - VARÍA entre escenas los gráficos, fondos, cámaras y SVGs para no generar dos videos iguales.${recentGraphicsHint}${recentEnvsHint}${productImageUrl ? '\n   - Hay foto real de producto disponible: asegúrate de lucirla en una escena destacada.' : ''}

${styleDirectiveBlock}

CATÁLOGO DISPONIBLE EN 2DCLIP STUDIO PRO:
${motionStyle === 'editorial' ? 'Usa solo los gráficos y sonidos del estilo seleccionado.' : visualRules}

RESPONDE EXCLUSIVAMENTE CON UN JSON VÁLIDO:
{
  "title": "Título breve atractivo",
  "brand": "${brandTag}",
  "domain": "${cleanDomain}",
  "priceTag": "DESTACADO",
  "ctaText": "${String(ctaText || `ESCRÍBENOS A ${brandName}`).slice(0, 40).toUpperCase()}",
  "motionStyle": "${motionStyle}",${motionStyle === 'editorial' ? '\n  "themePrompt": "Atmospheric setting specific to the subject with a clear center, no text or logos",' : ''}
  "highlightStyle": "${highlightStyle}",
  "scenes": [
    ${sampleSceneJson}
  ]
}`;

  const user = [
    `NEGOCIO: ${brandName}`,
    `RUBRO: ${businessType || 'Comercio y servicios'}`,
    businessDescription ? `DESCRIPCIÓN: ${String(businessDescription).slice(0, 400)}` : '',
    tone ? `TONO: ${tone}` : '',
    targetAudience ? `PÚBLICO: ${targetAudience}` : '',
    `PRODUCTOS / SERVICIOS REALES:\n${productsText}`,
    `TEMA DEL VIDEO: ${String(topic || '').trim() || `Oferta destacada de ${brandName}`}`,
    `FÓRMULA NARRATIVA: ${formula}`,
    `ESTILO VISUAL: ${motionStyle}`,
    `FORMATO: ${format}`,
    recentTopicsHint,
  ]
    .filter(Boolean)
    .join('\n');

  return { system, user, brandTag, cleanDomain };
}

async function callAzureChat(azConfig, messages) {
  if (azConfig.provider === 'gateway') return require('../lib/ai-provider').gatewayChat(azConfig, messages);
  const candidates = buildAzureCandidateUrls(azConfig.endpoint, azConfig.chatDeployment, 'chat');
  if (candidates.length === 0) {
    throw new Error('AZURE_OPENAI_ENDPOINT inválido o no configurado en 2DClip.');
  }

  const isReasoningModel = /gpt-5|^o[134]/i.test(String(azConfig.chatDeployment || ''));
  let lastError = '';
  for (const candidate of candidates) {
    const variants = isReasoningModel
      ? [
          { useMaxCompletionTokens: true, omitTemperature: true, reasoningEffort: 'low' },
          { useMaxCompletionTokens: true, omitTemperature: true },
          { useMaxCompletionTokens: true, omitTemperature: true, omitResponseFormat: true },
        ]
      : [
          { useMaxCompletionTokens: false, omitTemperature: false },
          { useMaxCompletionTokens: true, omitTemperature: false },
          { useMaxCompletionTokens: false, omitTemperature: false, omitResponseFormat: true },
        ];

    for (const opts of variants) {
      const payload = { messages };
      if (candidate.useModelField && azConfig.chatDeployment) {
        payload.model = azConfig.chatDeployment;
      }
      if (opts.useMaxCompletionTokens) {
        payload.max_completion_tokens = 2600;
      } else {
        payload.max_tokens = 2600;
      }
      if (opts.reasoningEffort) payload.reasoning_effort = opts.reasoningEffort;
      if (!opts.omitTemperature) payload.temperature = 0.78;
      if (!opts.omitResponseFormat) payload.response_format = { type: 'json_object' };

      try {
        const resp = await fetch(candidate.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': azConfig.apiKey,
            Authorization: `Bearer ${azConfig.apiKey}`,
          },
          body: JSON.stringify(payload),
        });
        if (resp.ok) {
          const data = await resp.json().catch(() => null);
          const content = data?.choices?.[0]?.message?.content;
          if (content && String(content).trim()) {
            return { content: String(content), model: data?.model || azConfig.chatDeployment };
          }
        } else {
          const errJson = await resp.json().catch(() => ({}));
          lastError = errJson.error?.message || `HTTP ${resp.status}`;
          if (resp.status === 401 || resp.status === 403) {
            throw new Error(`Azure rechazó API key (${resp.status}): ${lastError}`);
          }
          if (resp.status === 404) break;
        }
      } catch (err) {
        lastError = err.message;
        if (err.message.includes('Azure rechazó')) throw err;
      }
    }
  }
  throw new Error(lastError || 'No se pudo obtener respuesta de Azure OpenAI.');
}

function extractJsonObject(rawText) {
  let clean = String(rawText || '').trim();
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fenced) {
    clean = fenced[1].trim();
  } else {
    const f = clean.indexOf('{');
    const l = clean.lastIndexOf('}');
    if (f !== -1 && l > f) clean = clean.slice(f, l + 1);
  }
  return JSON.parse(clean);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Nakkio-Secret');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    const az = getAzureConfig({}, {});
    return res.status(200).json({
      success: true,
      service: '2dclip-nakkio-director',
      configured: az.configured,
      provider: az.provider,
      formulas: NARRATIVE_FORMULAS,
      motionStyles: MOTION_STYLES,
      highlightStyles: HIGHLIGHT_STYLES,
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido. Usa POST.' });
  }

  const expectedSecret = String(process.env.NAK_2DCLIP_SECRET || '').trim();
  if (expectedSecret) {
    const supplied = req.headers['x-nakkio-secret'] || '';
    if (!safeTimingEqual(supplied, expectedSecret)) {
      return res.status(401).json({ error: 'No autorizado (X-Nakkio-Secret inválido).' });
    }
  }

  const body = req.body || {};
  const rawAz = body.azureConfig || {};
  const normalizedAzInput = {
    ...body,
    ...rawAz,
    azureEndpoint: rawAz.azureEndpoint || rawAz.endpoint || body.azureEndpoint || body.endpoint,
    azureApiKey: rawAz.azureApiKey || rawAz.apiKey || body.azureApiKey || body.apiKey,
    azureDeployment:
      rawAz.azureDeployment || rawAz.chatDeployment || rawAz.deployment || body.azureDeployment,
  };
  const azConfig = getAzureConfig(normalizedAzInput, {});
  if (!azConfig.configured) return res.status(400).json({error:azConfig.error});

  try {
    return res.status(200).json(await directVideo(body, azConfig));
  } catch (err) {
    console.error('[nakkio-storyboard] Error:', err);
    return res.status(502).json({ error: err.message || 'Error generando guion 2DClip PRO.' });
  }
};

// Both entry points resolve their own credentials and permissions before calling the director.
async function directVideo(body, azConfig) {
  const aspectRatio = ['1:1', '16:9', '4:5'].includes(body.aspectRatio) ? body.aspectRatio : '9:16';
  const formulaUsed = pickFormula({
    requestedFormula: body.formula,
    excludeFormulas: body.excludeFormulas,
  });
  const motionStyleUsed = pickMotionStyle({
    requestedMotionStyle: body.motionStyle,
    excludeMotionStyles: body.excludeMotionStyles,
  });
  const highlightStyleUsed = pickHighlightStyle({
    requestedHighlightStyle: body.highlightStyle,
    excludeHighlightStyles: body.excludeHighlightStyles,
    motionStyle: motionStyleUsed,
  });

    const { system, user, brandTag, cleanDomain } = buildNakkioDirectorPrompt({
      brand: body.brand,
      domain: body.domain,
      businessType: body.businessType,
      businessDescription: body.businessDescription,
      tone: body.tone,
      targetAudience: body.targetAudience,
      focusProducts: body.focusProducts,
      ctaText: body.ctaText,
      topic: body.topic,
      formula: formulaUsed,
      motionStyle: motionStyleUsed,
      highlightStyle: highlightStyleUsed,
      aspectRatio,
      brandColors: body.brandColors,
      productImageUrl: body.productImageUrl,
      excludeGraphics: body.excludeGraphics,
      excludeEnvironments: body.excludeEnvironments,
      recentTopics: body.recentTopics,
    });

    const result = await callAzureChat(azConfig, [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]);

    const parsed = normalizeAiScriptPayload(extractJsonObject(result.content));
    if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length < 2) {
      throw new Error('La IA respondió sin escenas válidas.');
    }

    parsed.brand = parsed.brand || brandTag;
    parsed.domain = parsed.domain || cleanDomain;
    parsed.motionStyle = motionStyleUsed;
    if (motionStyleUsed === 'editorial' || motionStyleUsed === 'saas_pro') require('../js/reel-motion').prepare(parsed, body.topic);
    parsed.highlightStyle = parsed.highlightStyle || highlightStyleUsed;
    parsed.aspectRatio = aspectRatio;
    if (body.brandColors && typeof body.brandColors === 'object') parsed.brandColors = body.brandColors;
    if (parsed.motionStyle === 'presenter') {
      parsed.scenes = parsed.scenes.map((sc) => ({
        ...sc,
        graphicType: 'presenter_desk',
        overlayImg1: '',
      }));
    }

    return {
      success: true,
      formulaUsed,
      motionStyleUsed: parsed.motionStyle,
      provider: azConfig.provider,
      highlightStyleUsed: parsed.highlightStyle,
      model: result.model || azConfig.chatDeployment,
      config: parsed,
    };
}
module.exports.directVideo = directVideo;
module.exports.config = { maxDuration: 60 };

