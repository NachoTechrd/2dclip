const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const context = vm.createContext({ URL });
for (const source of ['templates-data.js', 'story-objects.js', 'story-shots.js', 'presenter.js', 'figure-shots.js', 'editorial-motion.js', 'stage-renderer.js']) {
    const path = resolve(__dirname, '../js', source);
    vm.runInContext(readFileSync(path, 'utf8'), context, { filename: path });
}
const evaluate = (expression) => vm.runInContext(expression, context);

test('cada corto tiene cuatro composiciones, voz alineada y entre 20 y 35 segundos', () => {
    const stories = evaluate('Object.values(TEMPLATES)');
    assert.equal(stories.length, 20);
    let scripts = new Set();
    for (const story of stories) {
        assert.equal(story.scenes.length, 4);
        assert.equal(story.aspectRatio, '9:16');
        const total = story.scenes.reduce((sum, s) => sum+s.duration, 0);
        assert.ok(total >= 20000 && total <= 35000, story.title);
        assert.equal(new Set(story.scenes.map(s => s.customBgUrl)).size, 4);
        for (const [i,s] of story.scenes.entries()) {
            assert.equal(s.storyShot, i);
            assert.equal(s.storyObject, story._templateKey);
            assert.equal(s.elevenWordTimings.length, s.script.split(/\s+/).length);
            assert.ok(s.elevenWordTimings.every((w,j,a) => w.wordIndex === j && w.startMs < s.duration && (!j || w.startMs >= a[j-1].startMs)));
            assert.equal(readFileSync(resolve(__dirname,'..',s.customBgUrl.slice(1))).toString('ascii',8,12),'WEBP');
            assert.ok(readFileSync(resolve(__dirname,'..',s.customAudioUrl.slice(1))).length > 1000);
            const graphic = evaluate('buildEditorialGraphic('+JSON.stringify(s)+')');
            assert.match(graphic,/story-puppet/);
            assert.ok(graphic.includes(s.customBgUrl));
            scripts.add(s.script);
        }
    }
    assert.equal(scripts.size,80);
});

test('los rótulos del gráfico se tratan como texto', () => {
    const markup = evaluate('buildEditorialGraphic({graphicType: "editorial_steps", card1: "<h1>A & B</h1>"})');
    assert.ok(markup.includes('&lt;h1&gt;A &amp; B&lt;/h1&gt;'));
    assert.ok(!markup.includes('<h1>'));
    assert.equal(evaluate('buildEditorialGraphic({graphicType: "editorial_image"})'), '');
});

test('los compases son válidos y la duración cubre el guion', () => {
    assert.equal(evaluate('STAGE_BEAT_FRACTIONS.join(",")'), '0,0.32,0.64');
    const durations = evaluate('TEMPLATES.faro.scenes.map(scene => { globalThis.ttsRate = 1.12; return getSceneDurationMs(scene); })');
    assert.ok(durations.every(duration => duration >= 2500 && duration <= 16000));
    assert.ok(durations.reduce((sum, duration) => sum + duration, 0) >= 15000);
});

test('los formatos de escenas anteriores se pueden reproducir en proyectos guardados', () => {
    const choice = evaluate("buildEditorialGraphic({graphicType:'cinematic_choice',card1:'Abrir',card2:'Volver'})");
    assert.match(choice, /<span>A<\/span>/);
    assert.match(choice, /<span>B<\/span>/);
    const chat = evaluate("buildEditorialGraphic({graphicType:'cinematic_chat',card1:'Hola',card2:'Respuesta',card3:'Fin'})");
    assert.match(chat,/cinema-chat-out editorial-reveal-2/);
    assert.match(chat,/cinema-chat-action editorial-reveal-3/);
});

test('una captura acepta un enlace HTTPS directo sin credenciales', () => {
    const url = 'https://example.com/captura.mp4';
    assert.equal(evaluate('getSceneClipUrl("  ' + url + '  ")'), url);
    for (const invalid of ['/local.mp4', 'javascript:alert(1)', 'https://user:pass@example.com/captura.mp4']) {
        assert.equal(evaluate('getSceneClipUrl(' + JSON.stringify(invalid) + ')'), '');
    }
});

test('los planos del brazo conservan dos hombros articulados y compases propios', () => {
    const template = evaluate('({scenes:Object.keys(FIGURE_SHOTS).map(graphicType=>({graphicType,beatFractions:[0.24,0.68]}))})');
    assert.equal(template.scenes.length, 4);
    for (const [index, scene] of template.scenes.entries()) {
        const markup = evaluate('buildEditorialGraphic(' + JSON.stringify(scene) + ')');
        assert.match(markup, /class="figure-arm figure-arm-left"/);
        assert.match(markup, /class="figure-arm figure-arm-right"/);
        assert.equal((markup.match(/class="figure-forearm"/g) || []).length, 2);
        const fractions = evaluate('getStageBeatFractions(' + JSON.stringify(scene) + ')');
        assert.deepEqual(Array.from(fractions), [0, ...scene.beatFractions]);
    }
    assert.equal(evaluate('getStageBeatFractions({beatFractions: [0.8, 0.2]})'), evaluate('STAGE_BEAT_FRACTIONS'));
    assert.equal(evaluate('getStageBeatFractions({beatFractions: ["0.2", 0.8]})'), evaluate('STAGE_BEAT_FRACTIONS'));
});

test('el reproductor conserva la escena editada hasta que el campo pierde el foco', () => {
    const editor = { contains: element => element?.inEditor };
    const document = {
        activeElement: { tagName: 'TEXTAREA', inEditor: true },
        getElementById(id) {
            return id === 'active-scene-editor' ? editor : null;
        }
    };
    const runtime = vm.createContext({
        document,
        requestAnimationFrame: () => 1,
        isPlaying: true,
        currentConfig: { scenes: [{}, {}] },
        currentSceneIndex: 0,
        sceneStartTime: 0,
        getSceneDurationMs: () => 3000,
        getStageBeatFractions: () => [0, 0.32, 0.64],
        isCurrentSpeechPlaying: false,
        speechFinishTimestamp: 0,
        isRecordingWebM: false,
        isCleanRecordingActive: false,
    });
    vm.runInContext(readFileSync(resolve(__dirname, '../js/timeline-editor.js'), 'utf8'), runtime);
    vm.runInContext(`
        loopMode = 'all';
        const shown = [];
        renderScene = index => shown.push(['video', index]);
        renderActiveSceneEditor = () => shown.push(['editor', currentSceneIndex]);
        tickLoop(3500);
    `, runtime);
    assert.equal(runtime.currentSceneIndex, 0);
    document.activeElement = { tagName: 'BUTTON', inEditor: true };
    vm.runInContext('tickLoop(3700)', runtime);
    assert.equal(runtime.currentSceneIndex, 1);
    assert.equal(vm.runInContext('JSON.stringify(shown)', runtime), '[["video",1],["editor",1]]');
});

test('la dirección del personaje ancla gestos a palabras sucesivas y descarta referencias inválidas', () => {
    const result = evaluate(`presenterDirection({
        camera: 'inventado', script: '¡Mira! Mira aquí.',
        cues: [{word: 'mira',action:'look'}, {word:'nada',action:'point'},
            {word: 'mira',action:'point'}, {word:'aquí',action:'invalid'}]
    })`);
    assert.equal(result.camera, 'wide');
    assert.deepEqual(Array.from(result.cues, cue => [cue.index, cue.action]), [[0,'look'],[1,'point']]);
});

test('los tres planos del taller comparten personaje y resuelven todos sus gestos', () => {
    const result = evaluate(`['wide','close','insert'].map(camera => ({graphicType:'presenter_desk', script:'Mira aquí', camera, cues:[{word:'aquí',action:'point'}]})).map(scene => ({
        art: buildEditorialGraphic(scene, '9:16'), direction: presenterDirection(scene), count: scene.cues.length
    }))`);
    assert.equal(new Set(Array.from(result, shot => shot.direction.camera)).size, 3);
    for (const shot of result) {
        assert.equal(shot.direction.cues.length, shot.count);
        assert.match(shot.art, /class="presenter-head"/);
        assert.match(shot.art, /class="presenter-forearm"/);
    }
    const card = evaluate(`buildPresenterShot({ card1: '<script>', screenImage:'javascript:alert(1)' }, '16:9')`);
    assert.match(card, /&lt;script&gt;/);
    assert.doesNotMatch(card, /<image|javascript:/);
});

test('la dirección generada solo conserva los controles del taller y admite guiones nuevos', () => {
    const scene = evaluate(`directPresenter({script: 'Voy a señalar aquí.', camera:'close',
        cues:[{word:'señalar', action:'point'}], overlayImg1:'sobrante', card1:'Boceto'}, 0)`);
    assert.equal(scene.camera, 'close');
    assert.equal(scene.graphicType, 'presenter_desk');
    assert.equal(scene.cues[0].word, 'señalar');
    assert.equal(scene.overlayImg1, undefined);
    for (const aspect of ['9:16','1:1','4:5','16:9']) {
        const [, , width, height] = evaluate(`presenterViewBox('wide', '${aspect}')`).split(' ').map(Number);
        const [w, h] = aspect.split(':').map(Number);
        assert.ok(Math.abs(width/height - w/h) < .0001);
    }
});
