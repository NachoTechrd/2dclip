/* The four blocking diagrams for each short are in portrait stage coordinates (360 by 640).
   Each shot records start x/y, control x/y, finish x/y and the actor's start/end scale. */
const STORY_BLOCKING = {
    faro: [[48,412,106,303,192,264,.38,.8],[180,429,254,300,176,204,.74,1.08],[245,376,229,232,124,149,.62,.33],[65,330,129,242,248,135,.45,.29]],
    tren: [[326,418,177,397,45,383,.75,1.08],[279,443,225,403,155,408,.46,.78],[321,389,240,412,72,333,1.25,.65],[290,418,225,431,164,423,.68,.76]],
    paraguas: [[109,275,154,231,210,214,.88,1.26],[172,300,198,253,214,230,.98,1.37],[63,380,140,304,270,262,.68,.83],[251,284,198,310,139,346,.68,.56]],
    luna: [[91,380,149,301,213,227,.57,.94],[62,367,192,249,265,299,.83,1.48],[80,342,163,236,263,271,.94,1.14],[96,284,159,260,232,225,.55,.25]],
    carta: [[88,385,133,365,177,352,.65,1.18],[255,401,191,371,132,341,1.05,.78],[72,379,144,312,239,298,.58,.91],[238,344,173,289,98,311,.85,.6]],
    reloj: [[156,319,190,255,306,196,.89,.62],[252,231,224,290,145,361,1.4,1.05],[46,295,178,208,285,292,.65,.87],[251,335,207,286,177,268,.78,.57]],
    llave: [[135,245,165,279,192,426,.92,1.08],[82,312,153,357,207,384,1.2,1.06],[249,322,219,269,171,259,.74,.89],[180,390,205,384,211,397,.64,.56]],
    barco: [[65,407,134,403,204,391,.85,1.12],[294,399,215,413,150,415,.96,1.15],[54,443,144,353,272,331,1.3,.74],[69,400,159,394,222,388,.82,.94]],
    cometa: [[145,416,169,317,208,216,.67,.92],[103,355,142,313,186,273,1.22,1.07],[66,365,151,224,273,162,.83,.6],[279,206,203,176,128,211,.5,.44]],
    pez: [[70,382,169,402,259,360,.82,1.04],[52,408,166,389,269,369,1.38,.99],[75,425,175,348,268,383,.85,.69],[70,336,177,264,279,331,.71,.95]],
    boton: [[162,257,180,322,231,411,.6,.87],[294,431,199,382,92,365,1.04,.82],[78,413,145,355,198,330,1.15,1.21],[176,337,183,333,184,336,.77,.79]],
    cassette: [[231,333,200,355,158,377,.86,1.16],[99,306,155,333,196,355,1.1,1.52],[88,417,120,399,142,399,.47,.57],[210,363,175,373,154,384,.97,.88]],
    semilla: [[145,315,197,368,224,402,.65,.86],[97,332,151,365,188,382,1.08,1.36],[83,263,158,240,274,424,.78,.31],[229,351,201,389,170,409,.32,.28]],
    estrella: [[79,159,173,234,199,386,.69,1.0],[129,384,177,342,189,320,1.12,1.27],[163,429,184,311,211,232,.9,.72],[81,345,175,219,253,122,.83,.26]],
    avion: [[75,389,167,315,285,277,.81,.96],[44,370,196,291,306,242,1.08,.77],[51,272,176,255,262,386,.82,.55],[301,210,205,297,156,379,.64,.76]],
    brujula: [[113,351,147,349,186,338,.88,1.16],[165,376,177,331,193,313,1.16,1.46],[74,399,128,337,186,292,.79,.73],[235,381,208,399,180,410,.83,.76]],
    cuchara: [[60,284,141,314,210,391,.84,1.19],[239,391,196,372,143,368,1.0,1.21],[76,361,155,336,203,324,1.25,1.66],[194,393,183,398,171,400,.9,.85]],
    farol: [[133,281,154,321,197,356,.82,1.08],[73,374,151,311,198,287,.84,1.02],[272,320,196,292,117,270,.83,.58],[179,310,185,244,184,194,.77,.69]],
    pluma: [[75,418,141,332,224,265,.75,1.08],[96,379,158,330,223,272,1.17,1.32],[262,263,227,300,178,365,1.03,1.14],[59,383,129,342,201,365,.85,.71]],
    caracol: [[65,435,121,416,172,411,.65,.87],[55,400,153,366,257,346,1.26,1.2],[293,395,221,351,143,327,.81,.7],[75,424,145,397,190,404,.58,.68]],
};

function buildStoryShot(scene) {
    if (!Object.hasOwn(STORY_OBJECTS, scene.storyObject)) return '';
    const art = escapeStageText(scene.customBgUrl || '');
    return `<svg class="story-stage" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeStageText(scene.shotDescription || 'Plano ilustrado')}">
        <defs><radialGradient id="story-glow"><stop stop-color="#ffed96" stop-opacity=".85"/><stop offset=".45" stop-color="#ffc054" stop-opacity=".42"/><stop offset="1" stop-color="#ffc054" stop-opacity="0"/></radialGradient></defs>
        <g class="story-camera">
            <image href="${art}" x="-4" y="-5" width="368" height="650" preserveAspectRatio="xMidYMid slice"/>
            <g class="story-position"><g class="story-puppet">${STORY_OBJECTS[scene.storyObject]}</g></g>
        </g>
    </svg>`;
}

function getStoryPose(path, index, fraction) {
    const t = Math.max(0, Math.min(1, fraction));
    const u = t*t*(3-2*t);
    const v = 1-u;
    const [x0,y0,cx,cy,x1,y1,s0,s1] = path;
    return {
        x: v*v*x0 + 2*v*u*cx + u*u*x1,
        y: v*v*y0 + 2*v*u*cy + u*u*y1,
        size: s0+(s1-s0)*u,
        zoom: index===3 ? 1.08-.07*u : 1.025+.065*u,
        pivotX: index===1 ? cx : 180,
        pivotY: index===1 ? cy : 305,
    };
}

let storyFrameRequest = 0;
function mountStoryShot(container, scene, duration, playing) {
    cancelAnimationFrame(storyFrameRequest);
    const svg = container.querySelector('.story-stage');
    if (!svg) return;
    const index = Math.min(3, Math.max(0, Number(scene.storyShot) || 0));
    const path = STORY_BLOCKING[scene.storyObject][index];
    const camera = svg.querySelector('.story-camera');
    const position = svg.querySelector('.story-position');
    const started = performance.now();
    function draw(fraction) {
        const {x,y,size,zoom,pivotX,pivotY} = getStoryPose(path, index, fraction);
        camera.setAttribute('transform', `translate(${pivotX} ${pivotY}) scale(${zoom}) translate(${-pivotX} ${-pivotY})`);
        position.setAttribute('transform', `translate(${x} ${y}) scale(${size})`);
    }
    svg.seekFrame = draw;
    draw(0);
    function tick(now) {
        if (!svg.isConnected || svg.closest('[data-film-paused]')) return;
        const t = (now-started)/duration;
        draw(t);
        if (t < 1) storyFrameRequest = requestAnimationFrame(tick);
    }
    if (playing) storyFrameRequest = requestAnimationFrame(tick);
}
