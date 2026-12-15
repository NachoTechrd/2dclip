const EDITORIAL_GRAPHICS = {
    ...FIGURE_SHOTS,
    story_actor: 'Objeto animado de la historia',
    presenter_desk: 'Presentadora en el taller',
    editorial_flow: 'Flujo editorial',
    editorial_steps: 'Secuencia editorial',
    editorial_metric: 'Dato editorial',
    editorial_end: 'Cierre editorial',
    editorial_image: 'Imagen a cuadro completo',
    cinematic_choice: 'Decisión A/B',
    cinematic_chat: 'Conversación en pantalla',
};

function escapeStageText(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
}

function getSceneClipUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
        const url = new URL(value.trim());
        return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch {
        return '';
    }
}

function buildEditorialGraphic(scene, aspect) {
    if (scene.graphicType === 'story_actor') return buildStoryShot(scene);
    if (scene.graphicType === 'presenter_desk') return buildPresenterShot(scene, aspect);
    if (Object.hasOwn(FIGURE_SHOTS, scene.graphicType)) return buildFigureShot(scene.graphicType);
    if (scene.graphicType === 'editorial_image') return '';
    const [first, second, third] = [scene.card1, scene.card2, scene.card3].map(escapeStageText);
    if (scene.graphicType === 'cinematic_choice') {
        return `<div class="cinema-choices">
            ${[first, second].map((label, index) => label ? `
                <div class="cinema-choice"><span>${'AB'[index]}</span><strong>${label}</strong></div>
            ` : '').join('')}
        </div>`;
    }
    if (scene.graphicType === 'cinematic_chat') {
        return `<div class="cinema-chat">
            <div class="cinema-chat-top"><i></i><i></i><i></i></div>
            ${first ? `<div class="cinema-chat-in">${first}</div>` : ''}
            ${second ? `<div class="cinema-chat-out editorial-reveal-2">${second}</div>` : ''}
            ${third ? `<div class="cinema-chat-action editorial-reveal-3">${third}<span aria-hidden="true">↗</span></div>` : ''}
        </div>`;
    }
    if (scene.graphicType === 'editorial_flow') {
        return `<div class="editorial-visual editorial-flow">
            <div class="editorial-flow-node"><i></i>${first}</div>
            <div class="editorial-flow-link editorial-reveal-2"></div>
            <div class="editorial-flow-node editorial-reveal-2"><i></i>${second}</div>
            <div class="editorial-flow-link editorial-reveal-3"></div>
            <div class="editorial-flow-node editorial-reveal-3"><i></i>${third}</div>
        </div>`;
    }
    if (scene.graphicType === 'editorial_steps') {
        const rows = [first, second, third].filter(Boolean);
        return `<div class="editorial-visual editorial-steps">${rows.map((label, index) => `
            <div class="editorial-step editorial-reveal-${index + 1}"><span>0${index + 1}</span><strong>${label}</strong></div>
        `).join('')}</div>`;
    }
    if (scene.graphicType === 'editorial_metric') {
        return `<div class="editorial-visual editorial-metric">
            <div class="editorial-metric-ring"><strong>${first}</strong></div>
            <b class="editorial-reveal-2">${second}</b><small class="editorial-reveal-3">${third}</small>
        </div>`;
    }
    return `<div class="editorial-visual editorial-end">
        <div class="editorial-end-mark"><i></i><i></i><i></i></div>
        <strong class="editorial-reveal-2">${first}</strong><span class="editorial-reveal-3">${second}</span>
    </div>`;
}
