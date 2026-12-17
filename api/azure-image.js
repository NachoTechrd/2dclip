// Ilustraciones y fondos con Azure Foundry y Cloudinary.
const { getUserSettingsFromRequest, getAzureConfig, buildAzureCandidateUrls, uploadToCloudinary } = require('./_shared');

function buildStyledImagePrompt(userPrompt, stylePreset = 'vector25d') {
    const clean = String(userPrompt || '').trim();
    const styles = {
        editorial: 'Single atmospheric environment for an animated explainer. Soft directional light, cinematic depth, subtle detail near the edges. Leave the center uncluttered. No lettering, logos, interface, charts or watermarks.',
        vector25d: 'Clean modern 2.5D stylized vector digital illustration, vibrant depth, soft volumetric lighting, crisp edges, isolated composition, dark slate atmospheric backdrop, NO text, NO letters, NO watermarks.',
        backdrop916: 'Cinematic vertical 9:16 stylized environment scene background, dramatic volumetric lighting, depth of field, rich color grading, clean composition leaving space in center for foreground graphics, NO text.',
        cinemaShot: 'Full-bleed portrait 9:16 shot for a stylized 3D short film. Foreground, midground and background depth. Plausible shadows, controlled highlights, purposeful composition and readable silhouettes. Keep the main action near the middle of the frame and the upper third uncluttered. No text, logos or watermarks.',
        isometric_saas: 'Polished isometric 3D SaaS tech diorama icon illustration, glowing emerald and cyan glassmorphism accents, studio dark background, crisp glossy vector render, NO text.',
        sticker_prop: 'Bold 2.5D glossy studio object prop centered cleanly against a deep dark vignette background, expressive silhouette, vibrant rim light, NO text.'
    };
    const suffix = styles[stylePreset] || styles.vector25d;
    return `${clean}. ${suffix}`;
}

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Guest-Id');

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido. Usa POST.' });

    const userSettings = await getUserSettingsFromRequest(req);
    const body = req.body || {};
    const azConfig = getAzureConfig(body, userSettings);

    if (!azConfig.endpoint || !azConfig.apiKey) return res.status(400).json({error:azConfig.error});
    if (!azConfig.imageDeployment) return res.status(400).json({error:'Falta NAKKIO_AI_IMAGE_MODEL en el servidor.'});

    const { prompt, style = 'vector25d', size = '1024x1536', quality = 'medium' } = body;
    if (!prompt || !String(prompt).trim()) {
        return res.status(400).json({ error: 'Describe la imagen que deseas generar.' });
    }

    const styledPrompt = buildStyledImagePrompt(prompt, style);
    const gateway = azConfig.provider === 'gateway';
    let candidates = gateway ? [] : buildAzureCandidateUrls(azConfig.endpoint, azConfig.imageDeployment, 'image');

    // Misma ruta y dimensiones que aiImageGeneration de Nakkio. FLUX recibe ancho y alto.
    const flux = !gateway && /^Nakkio-FLUX\.2-(pro|flex)$/i.exec(azConfig.imageDeployment);
    if (flux) {
        const service = new URL(candidates[0].url);
        service.hostname = service.hostname.replace(/\.openai\.azure\.com$/i, '.services.ai.azure.com');
        const variant = flux[1].toLowerCase();
        candidates = [{ url: `${service.origin}/providers/blackforestlabs/v1/flux-2-${variant}?api-version=preview` }];
    }
    const [width, height] = size === '1024x1024' ? [1024,1024] : size === '1536x1024' ? [1344,768]
        : body.aspectRatio === '4:5' ? [896,1120] : [768,1344];
    let generatedItem = null;
    let lastError = '';
    if (gateway) {
        try {
            generatedItem = await require('../lib/ai-provider').gatewayImage(azConfig, styledPrompt, size);
        } catch (err) {
            return res.status(502).json({error:err.message});
        }
    }

    for (const candidate of candidates) {
        const sizeCandidates = size === '1024x1536' ? ['1024x1536', '1024x1792', '1024x1024'] : [size, '1024x1024'];
        const uniqueSizes = flux ? [size] : [...new Set(sizeCandidates)];

        for (const trySize of uniqueSizes) {
            const payloadVariants = flux ? [
                { prompt: styledPrompt.slice(0,4000), width, height, output_format: 'png', model: azConfig.imageDeployment }
            ] : [
                { prompt: styledPrompt, n: 1, size: trySize, quality },
                { prompt: styledPrompt, n: 1, size: trySize }
            ];

            for (const pVar of payloadVariants) {
                if (candidate.useModelField && azConfig.imageDeployment) {
                    pVar.model = azConfig.imageDeployment;
                }
                try {
                    const resp = await fetch(candidate.url, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'api-key': azConfig.apiKey,
                            ...(!flux && { 'Authorization': `Bearer ${azConfig.apiKey}` })
                        },
                        body: JSON.stringify(pVar)
                    });

                    if (resp.ok) {
                        const data = await resp.json().catch(() => null);
                        const output = data?.image || data?.sample;
                        const item = data?.data?.[0] || (flux && typeof output === 'string' &&
                            (/^https:\/\//i.test(output) ? { url: output } : { b64_json: output }));
                        if (item && (item.b64_json || item.url)) {
                            generatedItem = item;
                            break;
                        }
                    } else {
                        const errJson = await resp.json().catch(() => ({}));
                        lastError = errJson.error?.message || `HTTP ${resp.status}`;
                        if (resp.status === 401 || resp.status === 403) {
                            return res.status(resp.status).json({ error: `Azure rechazó la clave (${resp.status}): ${lastError}` });
                        }
                        if (resp.status === 404) break;
                    }
                } catch (err) {
                    lastError = err.message;
                }
            }
            if (generatedItem) break;
        }
        if (generatedItem) break;
    }

    if (!generatedItem) {
        return res.status(502).json({
            error: lastError || `No se pudo generar la imagen con ${azConfig.imageDeployment}.`
        });
    }

    try {
        const sourceFile = generatedItem.b64_json
            ? `data:image/png;base64,${generatedItem.b64_json}`
            : generatedItem.url;

        let finalUrl = sourceFile;
        try {
            const uploaded = await uploadToCloudinary(sourceFile, 'image', '2dclip_azure_ai');
            if (uploaded && uploaded.secure_url) {
                finalUrl = uploaded.secure_url;
            }
        } catch (cldErr) {
            console.warn('Aviso: no se pudo subir imagen Azure a Cloudinary, devolviendo resultado directo:', cldErr.message);
            if (generatedItem.url) finalUrl = generatedItem.url;
        }

        return res.status(200).json({
            success: true,
            url: finalUrl,
            deployment: azConfig.imageDeployment,
            provider: azConfig.provider
        });
    } catch (err) {
        return res.status(500).json({ error: err.message || 'Error procesando imagen generada.' });
    }
};
module.exports.config = { maxDuration: 60 };

