// Only the bundled catalogue supplies HTML and CSS. Project files contain IDs and plain text.
// Upgraded to route across all 48 real Motion Lab scenes with cohesive editorial palette locking.
const SceneBank = (() => {
    const director = typeof module !== 'undefined' ? require('./auto-director') : AutoDirector;

    // Semantic beat-to-scene router covering all 48 real layouts in MOTION_LAB_DATA.
    const BEAT_RULES = [
        [/cita|reserva|horario|agenda|turno/i, ['calendar_slot']],
        [/chat|mensaje|whatsapp|responde|escr[ií]be|dm|inbox/i, ['saas_chat_flow', 'notification_stack']],
        [/recibo|factura|caja|pos|venta|pedido|cobro/i, ['pos_receipt_pop', 'metric_impact', 'dashboard_mini']],
        [/precio|costo|plan|gratis|descuento|oferta|%\s*off|ahorr/i, ['pricing_highlight', 'metric_impact', 'countdown_alert']],
        [/mito|falso|verdad|mentira|realidad|error|no sabes/i, ['myth_vs_fact', 'versus_battle', 'before_after_split']],
        [/antes|despu[eé]s|compara|contra|vs\b|diferencia/i, ['before_after_split', 'versus_battle', 'split_showcase']],
        [/paso|primero|despu[eé]s|luego|lista|gu[ií]a|check|tarea/i, ['checklist_upgrade', 'timeline_3_nodes', 'kanban_move', 'funnel_steps']],
        [/alerta|aviso|urgente|hoy|ya\b|l[ií]mite|ahora|espera/i, ['countdown_alert', 'notification_stack', 'hook_flash_word']],
        [/b[uú]squeda|busca|encuentra|google|seo|mapa|ubicaci|direcci/i, ['location_pin_card', 'search_instant', 'radar_sweep']],
        [/audio|voz|m[uú]sica|sonido|escucha|podcast/i, ['waveform_audio', 'pulse_rings']],
        [/c[oó]digo|api|json|git|deploy|terminal|cli|script|python|server/i, ['terminal_code', 'code_diff_card', 'api_json_card', 'pipeline_cli', 'circuit_board']],
        [/conecta|integra|ecosistema|canales|automatiz|red\b|flujo/i, ['orbit_ecosystem', 'pipeline_cli', 'signal_journey', 'grid_blueprint']],
        [/dato|cifra|crece|sube|porciento|estad[ií]stic|gr[aá]fic|metric|resultado/i, ['bar_race_3', 'donut_breakdown', 'growth_curve', 'stat_spotlight', 'metric_impact']],
        [/noticia|titular|historia|caso|editorial|revista|art[ií]culo/i, ['newspaper_cut', 'quote_magazine', 'ribbon_marquee']],
        [/secreto|gancho|mira|ojo|atenci[oó]n|por qu[eé]|sab[ií]as/i, ['hook_flash_word', 'word_stagger_tower', 'kinetic_stack', 'neon_outline_type']],
        [/encuesta|vota|opinas|elige|comenta|sigue|cta|escr[ií]benos/i, ['story_poll_card', 'reels_cta_sheet', 'end_cta_clean']],
        [/dise[nñ]o|app|pantalla|m[oó]vil|tel[eé]fono|reel|video|clip/i, ['phone_frame_promo', 'split_showcase', 'tech_xray_callout', 'spotlight_cards']],
        [/equipo|sistema|futuro|ia\b|inteligencia|nube|pro\b/i, ['starfield_hero', 'radar_sweep', 'circuit_board', 'grid_blueprint', 'glass_badge_stack']],
    ];

    // Numeric / fixed-example templates avoided unless AI specifically fills them.
    const EXAMPLE_TEMPLATES = new Set(['search_instant', 'story_poll_card', 'funnel_steps', 'api_json_card']);

    // High-contrast cohesive editorial palettes inspired by word-by-word motion reels.
    const EDITORIAL_PALETTES = {
        cream_acid: { id: 'cream_acid', bg: '#f4efe1', surface: '#141414', ink: '#121212', muted: '#4f4a40', accent: '#76e030', accent2: '#f59e0b' },
        obsidian_crimson: { id: 'obsidian_crimson', bg: '#0c0c0e', surface: '#1b1b20', ink: '#f5f2eb', muted: '#9c968d', accent: '#e11d48', accent2: '#ffffff' },
        obsidian_cyan: { id: 'obsidian_cyan', bg: '#070b14', surface: '#0f172a', ink: '#f8fafc', muted: '#94a3b8', accent: '#00d4ff', accent2: '#2563eb' },
        editorial_ink: { id: 'editorial_ink', bg: '#f5f2eb', surface: '#e7e0d2', ink: '#111111', muted: '#57534e', accent: '#2563eb', accent2: '#0f172a' },
    };

    function allSafeScenes(data) {
        if (!data?.scenes?.length) return [];
        return data.scenes.map(s => s.id).filter(id => !EXAMPLE_TEMPLATES.has(id));
    }

    function suggest(scene, recent = [], data = (typeof window !== 'undefined' ? window.MOTION_LAB_DATA : null), opts = {}) {
        if (!data?.styles?.length || !data?.scenes?.length) return null;
        const text = String(scene?.script || scene?.bannerTop || '');
        const safeIds = new Set(allSafeScenes(data));
        const recentScenes = new Set((recent || []).map(r => (typeof r === 'string' ? r : r?.sceneId)).filter(Boolean));
        const recentStyles = (recent || []).map(r => (typeof r === 'string' ? r : r?.styleId)).filter(Boolean);

        // Collect all matching semantic scenes across all 48 layouts.
        const matched = [];
        for (const [pattern, ids] of BEAT_RULES) {
            if (pattern.test(text)) {
                for (const id of ids) {
                    if (safeIds.has(id) && !matched.includes(id)) matched.push(id);
                }
            }
        }

        // Fallback rotates through ALL safe layouts (never stuck on the same 4).
        const basePool = matched.length ? matched : [...safeIds];
        const freshPool = basePool.filter(id => !recentScenes.has(id));
        const chosenSceneId = director.pick(freshPool.length ? freshPool : basePool, [...recentScenes].slice(0, 4));

        const matchingStyles = data.styles.filter(s => s.sceneId === chosenSceneId);
        const stylePool = matchingStyles.length ? matchingStyles : data.styles;
        const styleId = director.pick(stylePool.map(s => s.id), recentStyles.slice(0, 6));
        const style = data.styles.find(s => s.id === styleId) || data.styles[0];

        // Lock one cohesive editorial palette across the whole video when requested.
        const lockedPalette = opts.paletteId ? (EDITORIAL_PALETTES[opts.paletteId] || opts.palette || null) : (opts.palette || null);
        return {
            styleId: style.id,
            sceneId: chosenSceneId,
            palette: lockedPalette || undefined,
            lockPalette: Boolean(opts.lockPalette || lockedPalette),
            fromCards: true,
        };
    }

    // Build a word/phrase-level beat timeline for a full script (1.2s–2.6s visual cuts).
    function buildBeatTimeline(scriptText, totalDurationMs = 15000, opts = {}) {
        const data = opts.data || (typeof window !== 'undefined' ? window.MOTION_LAB_DATA : null);
        const raw = String(scriptText || '').trim();
        if (!raw) return [];
        const clauses = raw
            .split(/(?<=[.!?;:,])\s+|\s+[-—]\s+/)
            .map(s => s.trim())
            .filter(Boolean);

        // Further split long clauses so each visual beat stays punchy (~4–7 words).
        const beatsText = [];
        for (const c of clauses) {
            const words = c.split(/\s+/);
            if (words.length <= 7) {
                beatsText.push(c);
            } else {
                for (let i = 0; i < words.length; i += 5) {
                    beatsText.push(words.slice(i, i + 5).join(' '));
                }
            }
        }
        const totalWords = beatsText.reduce((n, b) => n + b.split(/\s+/).length, 0) || 1;
        const paletteKey = opts.paletteId || 'obsidian_crimson';
        const lockedPalette = EDITORIAL_PALETTES[paletteKey] || EDITORIAL_PALETTES.obsidian_crimson;
        const recent = [];
        const transitions = (data?.transitions || []).map(t => t.id);
        let cursorMs = 0;

        return beatsText.map((txt, idx) => {
            const wCount = txt.split(/\s+/).length;
            const rawMs = Math.round((wCount / totalWords) * totalDurationMs);
            const durMs = idx === beatsText.length - 1
                ? Math.max(900, totalDurationMs - cursorMs)
                : Math.max(1000, Math.min(2800, rawMs));
            const preset = suggest({ script: txt }, recent, data, { palette: lockedPalette, lockPalette: true });
            const transitionId = transitions.length ? transitions[idx % transitions.length] : 'cut';
            if (preset) recent.unshift(preset.sceneId, preset.styleId);
            const words = txt.match(/[\p{L}\p{N}%]+/gu) || [];
            const heroWord = words.reduce((a, b) => (b.length > a.length ? b : a), words[0] || '');
            const beat = {
                index: idx,
                startMs: cursorMs,
                endMs: cursorMs + durMs,
                durationMs: durMs,
                text: txt,
                heroWord,
                sceneId: preset?.sceneId || 'kinetic_stack',
                styleId: preset?.styleId || '',
                transitionId,
                palette: lockedPalette,
            };
            cursorMs += durMs;
            return beat;
        });
    }

    function fromDesign(design, data, previous) {
        if (!design || !data.scenes.some(item => item.id === design.sceneId)) return null;
        const styles = data.styles.filter(s => s.sceneId === design.sceneId);
        const styleId = director.pick((styles.length ? styles : data.styles).map(s => s.id), [previous]);
        const content = {};
        for (const key of ['headline', 'eyebrow', 'item1', 'item2', 'item3', 'subline', 'metric', 'cta']) {
            if (typeof design[key] === 'string') content[key] = design[key].trim().slice(0, key === 'headline' ? 48 : 34);
        }
        if (!content.headline && !content.item1) return null;
        return { styleId, sceneId: design.sceneId, content, aiDirected: true };
    }

    function eligibleLayouts(data, previous) {
        return data.scenes.map(s => s.id).filter(id => id !== previous && !EXAMPLE_TEMPLATES.has(id));
    }

    function mount(stage, scene, duration, offline, manual) {
        const previous = stage.querySelector('.director-insert');
        previous?.dispose();
        previous?.remove();
        const preset = scene.motionLabPreset;
        if (!preset) return;
        const data = window.MOTION_LAB_DATA;
        const layout = data?.scenes.find(entry => entry.id === preset?.sceneId);
        if (!layout) return;
        const style = data.styles.find(entry => entry.id === preset.styleId) || data.styles[0];
        const font = data.fontPairs.find(f => f.id === preset.fontPairId) || style.fonts;
        const content = preset.aiDirected ? { ...preset.content } :
            { ...preset.content, item1: scene.card1, item2: scene.card2, item3: scene.card3 };
        if (preset.fromCards) Object.assign(content, {
            headline: scene.bannerTop || scene.card1, eyebrow: scene.chapterTag || '',
            metric: scene.bannerHighlight, subline: scene.footerText || '', cta: ''
        });
        const host = document.createElement('div');
        host.className = 'director-insert';
        host.style.cssText = 'position:absolute;inset:0;z-index:25;overflow:hidden;pointer-events:none;background:' + (preset.palette?.bg || style.palette.bg);
        const root = host.attachShadow({ mode: 'open' });
        const css = document.createElement('style');
        css.textContent = layout.css + ' .art{position:absolute;width:320px;height:568px;top:50%;left:50%;transform-origin:center;color:var(--ml-ink);overflow-wrap:anywhere} .art>div{padding-bottom:112px}';
        const art = document.createElement('div');
        art.className = 'art';
        const palette = style.palette;
        for (const [name, key] of Object.entries({ bg: 'bg', surface: 'surface', ink: 'ink', muted: 'muted', accent: 'accent', 'accent-2': 'accent2' })) {
            const custom = preset.palette?.[key];
            art.style.setProperty('--ml-' + name, /^#[a-f0-9]{6}$/i.test(custom) ? custom : palette[key]);
        }
        art.style.setProperty('--ml-font-display', font.display);
        art.style.setProperty('--ml-font-body', font.body);
        art.style.setProperty('--ml-speed', Math.max(.65, Math.min(2, Number(preset.speed || style.speed) || 1)));
        art.innerHTML = layout.html;
        const walker = document.createTreeWalker(art, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            node.data = node.data.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => String(content[key] ?? '').slice(0, key === 'headline' ? 48 : 34));
        }
        root.append(css, art);
        stage.append(host);
        const fit = () => art.style.transform = 'translate(-50%,-50%) scale(' + Math.min(stage.clientWidth / 320, stage.clientHeight / 568) + ')';
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(stage);
        host.dispose = () => observer.disconnect();

        // Preserve curated/locked Motion Lab palettes instead of clobbering them with flat skin colors.
        if (preset.fromCards && !preset.lockPalette && !preset.palette && stage.dataset.saasSkin) {
            const light = stage.dataset.saasSkin === 'editorial_light';
            const accent = { obsidian_tech: '#38bdf8', lime_cloud: '#a3e635', cyber_violet: '#c084fc', luxury_gold: '#fbbf24', alert_red: '#fb7185' };
            const surface = light ? '#f1f5f9' : '#081321';
            host.style.background = surface;
            art.style.setProperty('--ml-bg', surface);
            art.style.setProperty('--ml-surface', light ? '#e2e8f0' : '#142338');
            art.style.setProperty('--ml-ink', light ? '#0f172a' : '#f8fafc');
            art.style.setProperty('--ml-muted', light ? '#475569' : '#94a3b8');
            art.style.setProperty('--ml-accent', accent[stage.dataset.saasSkin] || '#2563eb');
            art.style.setProperty('--ml-accent-2', light ? '#0369a1' : '#22d399');
        }
        const animations = art.getAnimations({ subtree: true });
        const last = Math.max(1, ...animations.map(a => a.effect.getComputedTiming().endTime).filter(Number.isFinite));
        host.pause = () => animations.forEach(a => a.pause());
        const speed = Math.max(1, last / (duration * .83));
        for (const a of animations) a.playbackRate = speed;
        const seek = ms => animations.forEach(a => { a.pause(); a.currentTime = ms * speed; });
        if ((!offline && matchMedia('(prefers-reduced-motion: reduce)').matches) || (!isPlaying && !manual)) seek(duration);
        else if (manual) seek(0);
        return seek;
    }

    return { suggest, buildBeatTimeline, mount, fromDesign, eligibleLayouts, EDITORIAL_PALETTES };
})();
if (typeof module !== 'undefined') module.exports = SceneBank;
