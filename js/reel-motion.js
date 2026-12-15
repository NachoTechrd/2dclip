// The same director is used by the web studio, both AI providers and the worker.
const ReelMotion = (() => {
    const types = ['editorial_flow', 'cinematic_chat', 'editorial_steps', 'editorial_metric', 'editorial_end'];
    const brief = `Estilo editorial animado. Devuelve solo JSON con title, brand, domain y 5 scenes.
En cada escena incluye id, duration en milisegundos (3500-5500), script hablado de 8-14 palabras, bannerTop de 2-4 palabras, bannerHighlight corto, card1, card2, card3 y graphicType.
Abre en el primer segundo con una pregunta o problema cotidiano de 8 palabras como máximo. Cada frase revela una sola acción concreta que el espectador ve suceder. Enseña el mecanismo, luego el resultado. Varía la composición sin repetir dos seguidas:
editorial_flow: origen, proceso y resultado. cinematic_chat: pregunta, respuesta y resultado.
editorial_steps: tres acciones sucesivas. editorial_metric: solo con cifra real del contexto, unidad incluida en card1, significado en card2 y contexto en card3.
Termina con editorial_end: marca en card1, acción concreta en card2, destino real en card3 o vacío.
Máximo 24 caracteres por tarjeta. No inventes precios, cifras, garantías ni datos de contacto.
Usa palabras literales del guion al inicio de card2 y card3 para sincronizar sus entradas. Opcional beatFractions: dos fracciones crecientes entre 0.15 y 0.75 según la locución.
Incluye un único themePrompt en la raíz del JSON: describe en inglés un entorno real del tema en 12-28 palabras, luz y profundidad, sin texto ni logos y con el centro despejado. Las escenas conservan visualDecision "svg_25d", sin fotos individuales, emojis ni sellos. SFX discretos: sfx, sfxBeat2 y sfxBeat3, elige "none", "FXS/pop.mp3" o "FXS/paper swipe.mp3".`;

    const clamp = x => Math.max(0, Math.min(1, x));
    const ease = x => 1 - (1 - clamp(x)) ** 4;
    const clean = text => String(text || '').trim();
    const tokens = text => clean(text).split(/\s+/).filter(Boolean);
    function chunks(words) {
        const groups = [];
        let group = [], size = 0;
        words.forEach((word,globalIndex) => {
            if (group.length && (group.length >= 4 || size + word.length > 24 || /[.?!:;]$/.test(words[globalIndex-1]))) {
                groups.push(group);
                group = [];
                size = 0;
            }
            group.push({word,globalIndex});
            size += word.length+1;
        });
        if (group.length) groups.push(group);
        return groups;
    }
    function prepare(config, topic) {
        config.motionStyle = 'editorial';
        config.themePrompt = clean(config.themePrompt || topic || config.title || config.scenes[0]?.script).slice(0,320);
        let last;
        config.scenes.forEach((scene, i, all) => {
            const final = i === all.length - 1;
            const fallback = types.slice(0, 3).filter(t => t !== last);
            if (final) {
                if (scene.graphicType !== 'editorial_end') {
                    scene.card1 = config.brandName || config.brand || scene.bannerTop;
                    scene.card2 = scene.bannerHighlight || scene.bottomRibbon || scene.script;
                    scene.card3 = '';
                }
                scene.graphicType = 'editorial_end';
            } else if (!types.includes(scene.graphicType) || scene.graphicType === 'editorial_end' ||
                scene.graphicType === last || (scene.graphicType === 'editorial_metric' && !/\d/.test(scene.card1))) {
                scene.graphicType = fallback[i % fallback.length];
            }
            last = scene.graphicType;
            scene.card1 = clean(scene.card1 || scene.bannerHighlight || scene.bannerTop || scene.script);
            scene.card2 = clean(scene.card2 || (final && (config.ctaText || scene.bannerHighlight)) || '');
            scene.card3 = clean(scene.card3);
            Object.assign(scene, { visualDecision: 'svg_25d', customBgPrompt: '', imagePrompt: '', customBgUrl: '', clipUrl: '',
                overlayImg1: '', overlayImg2: '', reactionEmoji: '', stampText: '', timerBadge: '', bottomRibbon: '' });
            scene.sfx ??= 'none';
            scene.sfxBeat2 ??= 'FXS/pop.mp3';
            scene.sfxBeat3 ??= 'none';
        });
        return config;
    }

    function wordStarts(scene, duration) {
        const words = tokens(scene.script);
        const marks = scene.elevenWordTimings;
        if (Array.isArray(marks) && marks.length === words.length &&
            marks.every((m, i) => m?.wordIndex === i && Number.isFinite(m.startMs) &&
                m.startMs >= 0 && m.startMs < duration && (!i || m.startMs >= marks[i-1].startMs))) {
            return marks.map(m => m.startMs);
        }
        const weights = words.map(w => Math.max(2.5, w.length ** .83) + (/[.,?!:;]$/.test(w) ? 2 : 0));
        const ms = (duration - 240) / (weights.reduce((a,b) => a+b, 0) || 1);
        let start = 0;
        return weights.map(weight => { const t = start; start += weight * ms; return Math.round(t); });
    }

    function beats(scene, duration) {
        const [b,c] = Array.isArray(scene.beatFractions) ? scene.beatFractions : [];
        if (Number.isFinite(b) && Number.isFinite(c) && b > 0 && b < c && c < 1) return [0,b,c];
        const starts = wordStarts(scene, duration);
        const key = w => w.toLowerCase().replace(/[^a-záéíóúñü0-9]/g, '');
        const script = tokens(scene.script).map(key);
        function match(label, min, max, fallback) {
            const words = tokens(label).map(key).filter(w => w.length >= 4 || /\d/.test(w));
            const i = script.findIndex((w,i) => words.includes(w) && starts[i] >= duration*min && starts[i] <= duration*max);
            return i < 0 ? fallback : starts[i]/duration;
        }
        const end = scene.graphicType === 'editorial_end';
        const middle = match(scene.card2, .14, .46, end ? .2 : .31);
        return [0, middle, match(scene.card3, middle+.15, .76, end ? Math.max(.5,middle+.16) : .65)];
    }

    function supports(scene) {
        return types.includes(scene.graphicType) && Boolean(clean(scene.card1)) && !scene.customBgUrl && !scene.clipUrl
            && !scene.overlayImg1 && !scene.overlayImg2 && !scene.jailBars && !scene.stampText;
    }
    return { brief, prepare, wordStarts, beats, supports, chunks, ease, clamp };
})();
if (typeof module !== 'undefined') module.exports = ReelMotion;
