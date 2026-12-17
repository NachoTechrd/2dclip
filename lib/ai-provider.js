// Configuración del servidor. La URL y la clave del gateway nunca vienen del navegador.
const clean = value => typeof value === 'string'
    ? value.trim().replace(/^["'“‘]|["'”’]$/g, '').trim() : '';

function azureEndpoint(value) {
    const raw = clean(value);
    if (!raw) return '';
    try {
        const url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
        if (url.protocol !== 'https:' || url.username || url.password || url.port ||
            !/\.(openai\.azure\.com|services\.ai\.azure\.com|cognitiveservices\.azure\.com|api\.cognitive\.microsoft\.com|models\.ai\.azure\.com)$/i.test(url.hostname)) return '';
        url.hash = '';
        return url.href;
    } catch { return ''; }
}

function gatewayEndpoint(value) {
    try {
        const url = new URL(clean(value));
        const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname) && !process.env.VERCEL;
        if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return '';
        if (url.username || url.password || url.search || url.hash) return '';
        return url.href.replace(/\/+$/, '');
    } catch { return ''; }
}

function resolveAIConfig(body = {}, account = {}, env = process.env) {
    const provider = clean(env.NAKKIO_AI_PROVIDER).toLowerCase() || 'azure';
    if (provider !== 'azure') {
        const endpoint = provider === 'gateway' ? gatewayEndpoint(env.NAKKIO_AI_BASE_URL || env.NAKKIO_API_BASE) : '';
        const apiKey = clean(env.NAKKIO_AI_API_KEY || env.NAKKIO_API_KEY);
        const chatDeployment = clean(env.NAKKIO_AI_CHAT_MODEL) || 'auto';
        return {
            provider: 'gateway', endpoint, apiKey, chatDeployment,
            imageDeployment: clean(env.NAKKIO_AI_IMAGE_MODEL) || 'cloudflare/@cf/black-forest-labs/flux-1-schnell',
            ttsDeployment: clean(env.NAKKIO_AI_TTS_MODEL) || 'local/piper-es-claude-high',
            voice: clean(env.NAKKIO_AI_VOICE) || 'alloy',
            configured: Boolean(endpoint && apiKey && chatDeployment),
            error: provider === 'gateway' ? 'Revisa NAKKIO_AI_BASE_URL, NAKKIO_AI_API_KEY y el modelo del servidor.'
                : 'NAKKIO_AI_PROVIDER debe ser azure o gateway.',
        };
    }

    // Mantener la dirección y la clave de cada origen juntas, incluso con ajustes antiguos.
    const server = { endpoint: azureEndpoint(env.AZURE_OPENAI_ENDPOINT), apiKey: clean(env.AZURE_OPENAI_API_KEY) };
    const personal = [
        {endpoint:azureEndpoint(body.azureEndpoint), apiKey:clean(body.azureApiKey),
            chat:clean(body.azureDeployment), image:clean(body.azureImageDeployment), tts:clean(body.azureTtsDeployment)},
        {endpoint:azureEndpoint(account.azureOpenaiEndpoint), apiKey:clean(account.azureOpenaiApiKey),
            chat:clean(account.azureOpenaiDeployment), image:clean(account.azureImageDeployment), tts:clean(account.azureTtsDeployment)},
    ];
    const valid = item => Boolean(item.endpoint && item.apiKey);
    const active = body.useServerAI === false ? personal[0]
        : body.useServerAI === true && valid(server) ? server : personal.find(valid) || server;
    const localSpeech = body.useServerAI !== true && (clean(body.azureSpeechKey) || clean(account.azureSpeechKey));
    const region = (localSpeech && (clean(body.azureSpeechRegion) || clean(account.azureSpeechRegion))) ||
        clean(env.AZURE_SPEECH_REGION) || clean(env.AZURE_REGION);
    return {
        provider, endpoint: active.endpoint, apiKey: active.apiKey, configured: valid(active),
        chatDeployment: active.chat || clean(env.AZURE_OPENAI_DEPLOYMENT) || 'nt-2d-clip-gpt-5.6-sol-1',
        imageDeployment: active.image || clean(env.AZURE_IMAGE_DEPLOYMENT) || 'gpt-image-2',
        ttsDeployment: active.tts || clean(env.AZURE_TTS_DEPLOYMENT) || clean(env.AZURE_OPENAI_TTS_DEPLOYMENT),
        speechKey: localSpeech || clean(env.AZURE_SPEECH_KEY) || clean(env.AZURE_SPEECH_API_KEY),
        speechRegion: /^[a-z0-9-]+$/i.test(region) ? region : '',
        error: !active.endpoint ? 'La dirección de Azure no es válida. Revisa AZURE_OPENAI_ENDPOINT en el servidor o usa una dirección de Azure y su propia clave.'
            : 'Falta AZURE_OPENAI_API_KEY en el servidor o la clave de tu cuenta de Azure.',
    };
}

async function gatewayRequest(config, path, payload) {
    if (!config.endpoint || !config.apiKey || !payload.model) throw new Error(config.error);
    let response;
    try {
        response = await fetch(config.endpoint + path, {
            method: 'POST', redirect: 'error', signal: AbortSignal.timeout(50000),
            headers: {Authorization: 'Bearer ' + config.apiKey, 'Content-Type':'application/json'},
            body: JSON.stringify(payload),
        });
    } catch {
        throw new Error('No se pudo conectar con la API de IA de Nakkio. Verifica que sea accesible desde el servidor.');
    }
    if (!response.ok) throw new Error('La API de IA de Nakkio respondió con HTTP ' + response.status + '.');
    return response;
}

async function gatewayChat(config, messages, json = true) {
    const response = await gatewayRequest(config, '/chat/completions', {
        model: config.chatDeployment, messages, stream: false,
        ...(json && {response_format:{type:'json_object'}}),
    });
    const data = await response.json().catch(() => null);
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('El servidor no devolvió texto en choices[0].message.content.');
    return {content, model: data.model || config.chatDeployment};
}

async function gatewayImage(config, prompt, size) {
    const response = await gatewayRequest(config, '/images/generations', {
        model:config.imageDeployment, prompt, n:1, size,
    });
    const data = await response.json().catch(() => null);
    const image = data?.data?.[0];
    if (image?.b64_json || /^https:\/\//i.test(image?.url)) return image;
    throw new Error('El servidor no devolvió una imagen en data[0].');
}

async function gatewaySpeech(config, input, speed) {
    const response = await gatewayRequest(config, '/audio/speech', {
        model:config.ttsDeployment, input, voice:config.voice, response_format:'mp3', speed,
    });
    const type = response.headers.get('content-type') || '';
    if (!/^(audio\/(mpeg|mp3)|application\/octet-stream)\b/i.test(type)) throw new Error('El servidor debe devolver audio MP3.');
    const audio = Buffer.from(await response.arrayBuffer());
    if (audio.length < 100) throw new Error('El servidor devolvió audio vacío.');
    return audio;
}

async function gateway2DClipGenerate(config, payload) {
    if (!config.endpoint || !config.apiKey) throw new Error(config.error);
    let response;
    try {
        response = await fetch(config.endpoint + '/2dclip/generate', {
            method: 'POST', redirect: 'error', signal: AbortSignal.timeout(55000),
            headers: { Authorization: 'Bearer ' + config.apiKey, 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
    } catch {
        throw new Error('No se pudo conectar con /v1/2dclip/generate en NAKKIO Server.');
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.project?.scenes) {
        throw new Error(data?.error?.message || ('NAKKIO Server /2dclip/generate HTTP ' + response.status));
    }
    return data;
}

module.exports = {resolveAIConfig, gatewayChat, gatewayImage, gatewaySpeech, gateway2DClipGenerate};
