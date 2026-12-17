const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const ReelMotion = require('../js/reel-motion');

test('el director editorial convierte imágenes sugeridas en composiciones y conserva los rótulos', () => {
    const config = ReelMotion.prepare({brand: 'Tienda', scenes: [
        {graphicType:'editorial_image', visualDecision:'custom_bg', bannerHighlight:'Tu tienda'},
        {graphicType:'editorial_metric', card1:'Sin cifra', visualDecision:'custom_overlay'},
        {graphicType:'cinematic_chat', card1:'¿Hay citas?', card2:'Elige la hora'},
        {graphicType:'editorial_end', card1:'Tienda', card2:'Llámanos'},
    ]});
    assert.equal(config.motionStyle,'editorial');
    assert.ok(config.scenes.every(s => s.visualDecision === 'svg_25d' && ReelMotion.supports(s)));
    assert.notEqual(config.scenes[1].graphicType,'editorial_metric');
    assert.equal(config.scenes[2].card2,'Elige la hora');
    assert.equal(config.scenes.at(-1).card3,'');
    assert.equal(ReelMotion.supports({...config.scenes[0], overlayImg1:'mi-logo.webp'}), false);
});

test('los compases usan palabras, respetan ajustes manuales y descartan tiempos corruptos', () => {
    const scene = {script:'Elige tu hora y confirma hoy',card2:'Hora',card3:'Confirma',
        elevenWordTimings:[0,200,930,1600,2300,3100].map((startMs,wordIndex)=>({startMs,wordIndex}))};
    assert.deepEqual(ReelMotion.beats(scene,4000),[0,.2325,.575]);
    assert.deepEqual(ReelMotion.beats({...scene,beatFractions:[.22,.69]},4000),[0,.22,.69]);
    scene.elevenWordTimings[2].startMs=10;
    const [start,b,c]=ReelMotion.beats(scene,4000);
    assert.ok(start===0 && b>0 && b<c && c<1);
    assert.notEqual(ReelMotion.wordStarts(scene,4000)[2],10);
});

test('los subtítulos mantienen los índices y separan preguntas de respuestas', () => {
    const chunks=ReelMotion.chunks('¿Hay citas? Sí, elige una hora.'.split(' '));
    assert.equal(chunks[0].at(-1).word,'citas?');
    assert.deepEqual(chunks.flat().map(w=>w.globalIndex),[0,1,2,3,4,5]);
});

test('un chat o gráfico no pide imágenes aunque esté activa la generación automática', async () => {
    const requests = [];
    const context = vm.createContext({
        window: {},
        document:{getElementById:()=>({checked:true})},
        getCloudHeaders:()=>({}),
        fetch:async (url,init)=>{
            requests.push(JSON.parse(init.body));
            return {ok:true,json:async()=>({success:true,url:'foto.webp'})};
        },
    });
    vm.runInContext(readFileSync(require.resolve('../js/ai-services'),'utf8'),context);
    const scenes = [
        {graphicType:'cinematic_chat',visualDecision:'custom_bg'},
        {graphicType:'editorial_steps',visualDecision:'custom_overlay'},
        {graphicType:'editorial_flow',visualDecision:'svg_25d'},
        {graphicType:'editorial_image',visualDecision:'custom_bg',customBgPrompt:'product'},
    ];
    await context.applyHybridDirectorArtwork({scenes},{},null,{cinematic:true});
    assert.deepEqual(requests.map(r=>r.prompt),['product']);
    assert.equal(scenes[0].graphicType,'cinematic_chat');
    assert.equal(scenes[3].customBgUrl,'foto.webp');
    await context.applyHybridDirectorArtwork({scenes},{},null);
    assert.equal(requests.length,1);
});

test('saas_pro soporta los 6 gráficos SaaS y conserva fondos IA por escena', () => {
    const cfg = ReelMotion.prepare({
        title: 'Fábrica $0',
        brand: '@nakkioai',
        motionStyle: 'saas_pro',
        scenes: [
            { id: '1', graphicType: 'saas_hero_factory', script: 'Cero dólares cuesta empezar.', card1: 'NK', card2: 'REEL PRO', customBgUrl: 'https://cdn.example.com/bg1.jpg', customBgPrompt: 'dark studio glow' },
            { id: '2', graphicType: 'saas_compare', script: 'Compara agencia frente a IA.', card1: 'NAKKIO', card2: 'Agencia', card3: 'IA Pro' },
            { id: '3', graphicType: 'saas_grid_2x2', script: 'Cuatro herramientas gratis.', card1: '2DClip', card2: 'FFmpeg', card3: 'Whisper', card4: 'Piper' },
            { id: '4', graphicType: 'saas_alert_clones', script: 'Todos se ven igual.', card1: 'Todos iguales' },
            { id: '5', graphicType: 'saas_stack_badges', script: 'Regla fija activa.', card1: 'Transiciones', card2: 'Animaciones', card3: 'Sonido', card4: 'Guía Maestra' },
            { id: '6', graphicType: 'saas_cta_clean', script: 'Guarda este video.', card1: 'Guarda este video', card2: 'Para futuro' }
        ]
    }, 'Fábrica de reels');
    assert.equal(cfg.motionStyle, 'saas_pro');
    assert.equal(cfg.scenes[0].customBgUrl, 'https://cdn.example.com/bg1.jpg');
    assert.equal(cfg.scenes[0].visualDecision, 'custom_bg');
    assert.equal(cfg.scenes.every(ReelMotion.supports), true);
});
