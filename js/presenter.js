const PRESENTER_CAMERAS = { wide: 'Plano general', close: 'Primer plano', insert: 'Detalle del portátil' };
const PRESENTER_ACTIONS = { address: 'Hablar a cámara', look: 'Mirar el portátil', point: 'Señalar', react: 'Sorprenderse' };

function presenterWord(word) {
    return String(word || '').toLocaleLowerCase('es').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

function presenterDirection(scene) {
    const words = String(scene.script || '').trim().split(/\s+/).map(presenterWord);
    const cues = [];
    let previous = -1;
    for (const cue of (Array.isArray(scene.cues) ? scene.cues.slice(0, 8) : [])) {
        if (!cue || !Object.hasOwn(PRESENTER_ACTIONS, cue.action)) continue;
        const anchor = presenterWord(cue.word);
        const index = words.findIndex((word, i) => i > previous && word && word === anchor);
        if (index < 0) continue;
        cues.push({ index, word: words[index], action: cue.action });
        previous = index;
    }
    return { camera: Object.hasOwn(PRESENTER_CAMERAS, scene.camera) ? scene.camera : 'wide', cues };
}

function directPresenter(scene, index) {
    const direction = presenterDirection(scene);
    return {
        script: String(scene.script || ''), duration: scene.duration,
        graphicType: 'presenter_desk',
        camera: Object.hasOwn(PRESENTER_CAMERAS, scene.camera) ? direction.camera : ['wide', 'close', 'insert'][index % 3],
        cues: direction.cues.map(({word, action}) => ({word, action})),
        card1: String(scene.card1 || '').slice(0, 24),
        sfx: 'none', sfxBeat2: 'none', sfxBeat3: 'none',
    };
}

// Each shot crops the same world. Keep face and desk in frame across delivery formats.
function presenterViewBox(camera, aspect) {
    const ratio = ({ '16:9': 16/9, '1:1': 1, '4:5': 0.8 })[String(aspect).replace('-', ':')] || 9/16;
    const [cx, cy, minWidth, minHeight] = ({
        wide: [197, 310, 333, 321], close: [149, 254, 192, 175], insert: [281, 357, 151, 134],
    })[camera];
    const w = Math.max(minWidth, minHeight * ratio);
    const h = w / ratio;
    return [cx - w/2, cy - h/2, w, h].join(' ');
}

function buildPresenterShot(scene, aspect) {
    const { camera } = presenterDirection(scene);
    const label = String(scene.card1 || '').slice(0, 24);
    const screenImage = getSceneClipUrl(scene.screenImage);
    return `<svg class="presenter-stage" data-camera="${camera}" data-action="address" viewBox="${presenterViewBox(camera, aspect)}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${PRESENTER_CAMERAS[camera]} de la presentadora en el taller">
      <defs>
        <linearGradient id="p-wall" x2=".9" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#40334c"/><stop offset=".62" stop-color="#76505d"/><stop offset="1" stop-color="#c58072"/></linearGradient>
        <linearGradient id="p-sky" x2="0" y2="1"><stop stop-color="#82729e"/><stop offset=".62" stop-color="#ffad87"/><stop offset="1" stop-color="#f9cb85"/></linearGradient>
        <linearGradient id="p-coat" x2=".8" y2=".8"><stop stop-color="#ffb478"/><stop offset=".5" stop-color="#ea805c"/><stop offset="1" stop-color="#af534e"/></linearGradient>
        <linearGradient id="p-skin" x2="1" y2=".5"><stop stop-color="#ad6351"/><stop offset=".42" stop-color="#db8d67"/><stop offset="1" stop-color="#f0ad80"/></linearGradient>
        <linearGradient id="p-desk" x2="0" y2="1"><stop stop-color="#d89a79"/><stop offset="1" stop-color="#aa6d64"/></linearGradient>
        <clipPath id="p-window"><rect x="224" y="95" width="136" height="181" rx="65"/></clipPath>
        <clipPath id="p-display"><rect x="237" y="319" width="91" height="58" rx="3"/></clipPath>
      </defs>
      <g class="presenter-camera">
      <rect x="-600" y="-650" width="1600" height="1900" fill="url(#p-wall)"/>
      <g fill="none" stroke="#e7a69a" opacity=".15"><path d="M-90 20V412M-7 20V412M76 20V412M159 20V412M242 20V412M325 20V412M408 20V412M491 20V412"/></g>
      <rect x="217" y="88" width="150" height="196" rx="72" fill="#4d3e50"/>
      <g clip-path="url(#p-window)"><rect x="224" y="95" width="136" height="181" fill="url(#p-sky)"/>
      <circle cx="313" cy="181" r="21" fill="#ffe7ae"/><path d="m210 250 38-37 26 10 34-28 57 37v54H210" fill="#ad7e87"/><path d="m202 270 50-24 34 8 47-27 47 8v55H202" fill="#726783"/>
      <path d="M287 94v186M221 223h144" stroke="#70515f" stroke-width="6"/></g>
      <path d="M-60 176h139v6H-60" fill="#372f42"/><g fill="#c39d86"><path d="M11 152h9v24h-9zM24 144h6v32h-6z"/><path d="m33 148 6-2 8 28-6 2z" fill="#e09b75"/></g>
      <g transform="translate(60 165)"><path d="M0 0q-14-7-13-20Q0-17 1-5q3-20 14-23Q17-12 3 0" fill="#7eaa99"/><path d="M-9-2H11L8 11H-5Z" fill="#d48b72"/></g>
      <path d="M54 422v-92q0-39 42-40h58q39 2 38 40v92" fill="#313544"/><path d="M62 389v-64q0-26 28-28" fill="none" stroke="#635260" stroke-width="4"/>
      <g class="presenter-breath"><g class="presenter-torso">
        <path d="M64 395q2-75 23-102l32-16h34l34 15q23 14 34 100Z" fill="url(#p-coat)" stroke="#623d46" stroke-width="2"/>
        <path d="m116 279 18 60 24-59-11-7h-20Z" fill="#f0d9b5"/>
        <path d="m114 280-14 16 12 6-6 6 28 31M157 279l13 12-9 9 6 5-32 35" fill="none" stroke="#ae5952" stroke-width="2"/>
        <path d="m144 346 23-2-2 14-9 5-10-5Z" fill="#c86b56"/><path d="m144 346 23-2" stroke="#ffc095" stroke-width="2"/>
        <circle cx="134" cy="351" r="2" fill="#704650"/><circle cx="134" cy="368" r="2" fill="#704650"/>
        <path d="M123 265v16q12 13 25 0v-25" fill="url(#p-skin)"/>
        <g class="presenter-head">
          <path d="M98 244q-11-6-11-19-8-7-5-17-6-15 6-23-2-17 16-21 8-16 24-12 13-12 27-2 17-4 25 11 16 3 17 18 13 13 2 27 2 19-15 27l-5 13Z" fill="#332c3a"/>
          <path d="M91 194q-2-14 11-16m6-8q8-9 17-6m9-6q9-4 17 2m9 4q11-1 15 9" fill="none" stroke="#654658" stroke-width="3" stroke-linecap="round"/>
          <path d="M103 206q11-3 17-20 8 12 23 6 7 9 22 6 0 8 13 10l-1 30q-1 24-24 33-14 6-28-2-19-9-23-27-13 2-16-11-3-13 8-13l8 5Z" fill="url(#p-skin)" stroke="#633f46" stroke-width="1.8"/>
          <circle cx="99" cy="243" r="5" fill="none" stroke="#ffd184" stroke-width="2.4"/>
          <g class="presenter-brows" stroke="#513646" stroke-width="3" fill="none" stroke-linecap="round"><path d="M115 211q8-4 14-1m21-1q7-4 14 0"/></g>
          <g class="presenter-eyes"><g fill="#fff0d8"><ellipse cx="124" cy="221" rx="8" ry="4"/><ellipse cx="157" cy="220" rx="7" ry="4"/></g><g class="presenter-gaze" fill="#352f3b"><circle cx="125" cy="221" r="3.6"/><circle cx="157" cy="220" r="3.6"/></g></g>
          <g stroke="#463745" stroke-width="2.6" fill="none"><rect x="108" y="212" width="29" height="18" rx="8"/><rect x="145" y="211" width="28" height="18" rx="8"/><path d="M137 217q4-3 8 0m-38-1-10-2"/></g>
          <path d="m142 222-2 12 6 1" fill="none" stroke="#aa6056" stroke-width="2" stroke-linecap="round"/>
          <g fill="#a96557"><circle cx="117" cy="237" r="1"/><circle cx="121" cy="235" r="1"/><circle cx="125" cy="237" r=".8"/><circle cx="159" cy="234" r=".9"/><circle cx="163" cy="233" r=".8"/></g>
          <g class="presenter-mouth"><path d="M130 246q10 3 23-2-2 10-11 10-9 0-12-8" fill="#733f48"/><path d="M133 247q8 1 17-1l-2 3-12 1Z" fill="#ffdfba"/></g>
        </g>
        <path d="M94 307q-14 19-13 46l35 21" fill="none" stroke="#c16d58" stroke-width="21" stroke-linecap="round"/>
        <g transform="translate(179 306)"><g class="presenter-upper">
          <path d="M0 0Q7 14 15 36" fill="none" stroke="#d47559" stroke-width="23" stroke-linecap="round"/>
          <g transform="translate(15 36)"><g class="presenter-forearm">
          <path d="M0 0Q15 -1 35 -9" fill="none" stroke="#e49870" stroke-width="13" stroke-linecap="round"/>
          <path d="m26-12 8-2 7-6q3-2 4 1l-3 5 14-3q5 0 2 3l-13 6q-3 6-11 5l-8-2Z" fill="#efab7b"/>
          </g></g>
        </g></g></g>
      <path d="m-600 379 1600-4v110H-600" fill="url(#p-desk)"/><path d="M-600 421h1600v500H-600" fill="#593f4d"/><path d="M-600 422h1600" stroke="#f0ae86" stroke-width="3"/>
      <path d="m103 385 57-3 19 10-61 4Z" fill="#f5d9ac"/><path d="m120 388 21-1m-16 4 27-2" stroke="#c69c88" stroke-width="1.4"/>
      <path d="m105 369 13-3 10 5 7 9q1 4-3 3l-7-7 5 7q0 3-3 2l-8-8 3 6q0 3-3 1l-9-8Z" fill="#e59e77"/>
      <path d="m122 381 24-10 2 2-24 10-5 1Z" fill="#42555b"/>
      <ellipse cx="275" cy="391" rx="71" ry="7" fill="#80575d" opacity=".55"/>
      <path d="m217 383 16-68q1-4 6-4h89q7 0 7 6v65l-15 5Z" fill="#354653" stroke="#293541" stroke-width="2"/>
      <rect x="233" y="315" width="99" height="66" rx="6" fill="#8aa59e"/><g clip-path="url(#p-display)">
      <rect x="237" y="319" width="91" height="58" fill="#234951"/>
      ${scene.screenArt === 'moon' ? `<g class="presenter-sun"><circle cx="295" cy="345" r="12" fill="#ffdc9d"/><path d="M288 341q4-7 11-4" fill="none" stroke="#fff0c3" stroke-width="1.5"/><g fill="#e7bf89"><circle cx="297" cy="350" r="2.6"/><circle cx="291" cy="346" r="1.4"/></g></g>
      <path d="m227 366 31-20 21 13 18-8 36 13v20H227" fill="#57867c"/><path d="m233 369 30-8 24 8 23-11 23 9v17H233" fill="#376764"/>` :
      `<rect x="244" y="325" width="77" height="34" rx="3" fill="#f5d9ac"/><path d="M251 334h36m-36 6h59m-59 6h47" stroke="#b58678" stroke-width="2"/><path d="m301 331 3 3 7-7" fill="none" stroke="#47786e" stroke-width="2.4"/>`}
      ${screenImage ? `<image href="${escapeStageText(screenImage)}" x="237" y="319" width="91" height="58" preserveAspectRatio="xMidYMid meet"/>` : ''}
      ${label ? `<rect x="237" y="364" width="91" height="13" fill="#1c3942"/><text x="282" y="373" text-anchor="middle" fill="#fff3d8" font-family="system-ui,sans-serif" font-weight="600" font-size="${label.length > 16 ? 5.4 : 6.6}">${escapeStageText(label)}</text>` : ''}
      </g><path d="m232 381 99 1-16 7H207q-3-1-2-3Z" fill="#a6b4a7"/><path d="m206 389 109 1 16-5" fill="none" stroke="#435a60" stroke-width="2"/>
      <ellipse cx="82" cy="390" rx="22" ry="4" fill="#976a66"/><path d="M69 367h23v18q-2 8-12 6-10 0-11-7Z" fill="#f4c587"/><path d="M92 371q15-2 9 8-4 4-9 3" fill="none" stroke="#e9b579" stroke-width="4"/>
      </g></svg>`;
}

let presenterPlayback = null;
function mountPresenter(svg, scene) {
    presenterPlayback = svg ? { svg, cues: presenterDirection(scene).cues, lastWord: -1, mouthAnimation: null } : null;
}

function cuePresenterWord(index, word) {
    const player = presenterPlayback;
    if (!player || index < 0 || index === player.lastWord) return;
    player.lastWord = index;
    const cue = player.cues.filter(cue => cue.index <= index).at(-1);
    player.svg.dataset.action = cue?.action || 'address';
    const mouth = player.svg.querySelector('.presenter-mouth');
    player.mouthAnimation?.cancel();
    player.mouthAnimation = mouth.animate([
        { transform: 'scaleY(.24)' }, { transform: 'scaleY(1)' , offset: .36 }, { transform: 'scaleY(.24)' },
    ], { duration: Math.min(340, 130 + String(word || '').length * 19), easing: 'ease-in-out' });
}
const PRESENTER_BRIEF = `Escribe un reel original de cinco planos narrado por una presentadora en su taller con un portátil. Responde únicamente con JSON {"scenes":[...]}. Cada escena lleva script (una frase breve en español), duration en milisegundos, graphicType "presenter_desk", camera ("wide", "close" o "insert"), card1 (rótulo opcional de hasta 24 caracteres para el portátil) y cues. Cada cue es {"word":"palabra literal del guion","action":"point"}. Usa entre uno y tres por plano, en el orden en que aparecen esas palabras. Las acciones disponibles son address (habla a cámara), look (mira el portátil), point (lo señala) y react (reacciona). Decide los cambios de encuadre por lo que la frase muestra. En insert solo se ve el detalle del portátil. El primer plano debe hacer comprensible la pregunta y el último resolverla. Mantén el mismo personaje y cuarto durante todo el reel.`;
if (typeof module !== 'undefined') module.exports = { PRESENTER_BRIEF };
