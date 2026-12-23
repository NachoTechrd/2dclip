const assert = require('node:assert/strict');
const Module = require('node:module');
const test = require('node:test');

const origLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'mongodb') {
    return { MongoClient: class {}, ObjectId: class {} };
  }
  if (request === 'jsonwebtoken') {
    return { verify: () => null };
  }
  if (request === 'cloudinary') {
    return { v2: { config: () => {}, uploader: { upload: async () => ({}) } } };
  }
  return origLoad.apply(this, arguments);
};

const storyboardHandler = require('../api/nakkio-storyboard');
const webDirector = require('../api/azure-ai');
const azureImage = require('../api/azure-image');
const speech = require('../api/azure-tts');
const {resolveAIConfig} = require('../lib/ai-provider');

function makeResCapture() {
  let statusCode = 0;
  let jsonBody = null;
  const headers = {};
  const res = {
    setHeader(k, v) { headers[k] = v; },
    status(code) {
      statusCode = code;
      return {
        json(obj) { jsonBody = obj; return obj; },
        end() { return undefined; },
      };
    },
  };
  return { res, getStatus: () => statusCode, getBody: () => jsonBody };
}

test('las preferencias antiguas no sustituyen una pareja válida del servidor', () => {
  const env = {AZURE_OPENAI_ENDPOINT:' "https://main.openai.azure.com/openai/v1/" ', AZURE_OPENAI_API_KEY:'server'};
  const profile = {azureOpenaiEndpoint:'https://personal.openai.azure.com',azureOpenaiApiKey:'personal'};
  for (const azureEndpoint of ['incompleto', 'https://', 'https://otro.example', 'https://invalido .openai.azure.com']) {
    const config = resolveAIConfig({azureEndpoint,azureApiKey:'otro'}, {}, env);
    assert.equal(config.endpoint,'https://main.openai.azure.com/openai/v1/');
    assert.equal(config.apiKey,'server');
  }
  assert.equal(resolveAIConfig({useServerAI:true},profile,env).apiKey,'server');
  assert.equal(resolveAIConfig({useServerAI:false,azureEndpoint:'https://'},profile,env).configured,false);
  assert.equal(resolveAIConfig({},profile,env).apiKey,'personal');
  assert.equal(resolveAIConfig({azureEndpoint:'https://personal.openai.azure.com'}, {}, env).endpoint, 'https://main.openai.azure.com/openai/v1/');
  assert.equal(resolveAIConfig({}, {}, {...env,AZURE_OPENAI_ENDPOINT:'https://'}).configured,false);
  assert.equal(resolveAIConfig({}, {}, {...env,NAKKIO_AI_PROVIDER:'gateway'}).configured,false);
});

test('una API local recibe el guion de ambos editores, la imagen y la voz sin credenciales Azure', async () => {
  const original = process.env;
  const calls = [];
  const server = require('node:http').createServer(async (req,res) => {
    const chunks = [];
    for await (const part of req) chunks.push(part);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    calls.push({url:req.url, headers:req.headers, body});
    if (body.model === 'offline') {
      res.writeHead(503);
      return res.end('sensitive error');
    }
    if (req.url === '/v1/audio/speech') {
      res.setHeader('content-type','audio/mpeg');
      return res.end(Buffer.alloc(200));
    }
    res.setHeader('content-type','application/json');
    if (req.url === '/v1/images/generations') return res.end(JSON.stringify({data:[{url:'https://cdn.example.com/theme.webp'}]}));
    const content = JSON.stringify({scenes:[{script:'Primer paso',card1:'Inicio'},{script:'Segundo paso',card1:'Final'}]});
    res.end(JSON.stringify({choices:[{message:{content}}]}));
  });
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  try {
    process.env = {...original, VERCEL:'', NAK_2DCLIP_SECRET:'', NAKKIO_AI_PROVIDER:'gateway',
      NAKKIO_AI_BASE_URL:'http://127.0.0.1:'+server.address().port+'/v1/', NAKKIO_AI_API_KEY:'gateway-test',
      NAKKIO_AI_CHAT_MODEL:'local', NAKKIO_AI_IMAGE_MODEL:'image', NAKKIO_AI_TTS_MODEL:'speech',
      AZURE_OPENAI_API_KEY:'azure-test', AZURE_SPEECH_REGION:'eastus', AZURE_SPEECH_KEY:'speech-test'};
    async function send(handler,body,method='POST',expected=200) {
      const cap = makeResCapture();
      await handler({method,headers:{},body},cap.res);
      assert.equal(cap.getStatus(), expected);
      assert.doesNotMatch(JSON.stringify(cap.getBody()), /gateway-test|127\.0\.0\.1|sensitive error/);
      return cap.getBody();
    }
    assert.equal((await send(webDirector,{},'GET')).provider,'gateway');
    for (const handler of [webDirector,storyboardHandler]) {
      const out = await send(handler,{action:'director',topic:'Prueba',motionStyle:'editorial',azureApiKey:'other'});
      assert.equal(out.config.scenes.length,2);
      assert.equal(out.provider,'gateway');
    }
    assert.equal((await send(azureImage,{prompt:'Bosque',style:'editorial'})).url,'https://cdn.example.com/theme.webp');
    assert.equal((await send(speech,{text:'Hola',uploadToCdn:false})).provider,'gateway');
    assert.deepEqual(calls.map(c=>c.url),['/v1/chat/completions','/v1/chat/completions','/v1/images/generations','/v1/audio/speech']);
    assert.deepEqual(calls.map(c=>c.body.model),['local','local','image','speech']);
    for (const call of calls) {
      assert.equal(call.headers.authorization,'Bearer gateway-test');
      assert.equal(call.headers['api-key'],undefined);
      assert.doesNotMatch(JSON.stringify(call.body), /azure-test|speech-test/);
    }
    process.env.NAKKIO_AI_IMAGE_MODEL='offline';
    await send(azureImage,{prompt:'Bosque'},'POST',502);
    assert.equal(calls.length,5);
  } finally {
    process.env = original;
    server.closeAllConnections();
    server.close();
  }
});

test('Crear con IA y Nakkio usan el mismo director, modelo y fondo de proyecto', async () => {
  const original = global.fetch;
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({url, body: JSON.parse(options.body)});
    const content = JSON.stringify({title:'Tu tienda', themePrompt:'A quiet electronics shop at sunset', scenes:[
      {script:'¿Hay alguien en la tienda?', graphicType:'cinematic_chat', card1:'¿Abierto?', customBgUrl:'photo.png'},
      {script:'Consulta los horarios', graphicType:'editorial_end', card1:'Tienda', card2:'Consulta aquí'},
    ]});
    return {ok:true, json:async()=>({choices:[{message:{content}}]})};
  };
  try {
    const body = {action:'director', brand:'Tienda', topic:'Horarios', aspectRatio:'1:1', motionStyle:'editorial',
      excludeMotionStyles:['editorial'], formula:'demo_producto', highlightStyle:'hl-pill',
      azureConfig:{azureEndpoint:'https://demo.openai.azure.com',azureApiKey:'test-key',azureDeployment:'gpt-4o'}};
    for (const handler of [webDirector, storyboardHandler]) {
      const cap = makeResCapture();
      await handler({method:'POST', headers:{}, body:handler === webDirector ? {...body,...body.azureConfig} : body},cap.res);
      assert.equal(cap.getStatus(),200);
      const {config} = cap.getBody();
      assert.equal(config.motionStyle,'editorial');
      assert.equal(config.themePrompt,'A quiet electronics shop at sunset');
      assert.equal(config.aspectRatio,'1:1');
      assert.equal(config.scenes[0].customBgUrl,'');
    }
    assert.equal(calls.length,2);
    assert.equal(calls[0].url,calls[1].url);
    assert.equal(calls[0].body.model,calls[1].body.model);
    for (const call of calls) assert.match(call.body.messages[0].content,/themePrompt/);
  } finally { global.fetch = original; }
});

test('el fondo FLUX de Nakkio se solicita una sola vez con las dimensiones de cada formato', async () => {
  const original = global.fetch;
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({url, body:JSON.parse(options.body)});
    return {ok:true,json:async()=>({sample:'https://cdn.example.com/image.webp'})};
  };
  try {
    for (const [size,aspectRatio,w,h] of [['1024x1536','9:16',768,1344],['1024x1024','1:1',1024,1024],
      ['1536x1024','16:9',1344,768],['1024x1536','4:5',896,1120]]) {
      const cap = makeResCapture();
      await azureImage({method:'POST',headers:{},body:{size,aspectRatio,prompt:'Tienda',style:'editorial',
        azureEndpoint:'https://demo.openai.azure.com/openai/v1',azureApiKey:'test-key',
        azureImageDeployment:'Nakkio-FLUX.2-pro'}},cap.res);
      assert.equal(cap.getStatus(),200);
      assert.equal(cap.getBody().url,'https://cdn.example.com/image.webp');
      const {url,body} = calls.at(-1);
      assert.equal(url,'https://demo.services.ai.azure.com/providers/blackforestlabs/v1/flux-2-pro?api-version=preview');
      assert.deepEqual([body.width,body.height],[w,h]);
      assert.match(body.prompt,/Tienda.*Leave the center uncluttered/);
    }
    assert.equal(calls.length,4);
  } finally { global.fetch = original; }
});

test('GET /api/nakkio-storyboard expone formulas, motionStyles y highlightStyles', async () => {
  const cap = makeResCapture();
  await storyboardHandler({ method: 'GET', headers: {} }, cap.res);
  assert.equal(cap.getStatus(), 200);
  const body = cap.getBody();
  assert.equal(body.success, true);
  assert.deepEqual(body.motionStyles, ['classic', 'editorial', 'cinematic', 'presenter', 'saas_pro', 'editorial_kinetic']);
  assert.ok(body.highlightStyles.includes('hl-mrbeast'));
  assert.ok(body.highlightStyles.includes('hl-clean-white'));
  assert.ok(body.formulas.includes('curiosidad_atom'));
});

test('Auto rota entre los estilos unificados respetando excludeMotionStyles', async () => {
  const original = global.fetch;
  global.fetch = async () => ({ok:true,json:async()=>({
    choices:[{message:{content:JSON.stringify({
      motionStyle:'cinematic', scenes:[
        {graphicType:'cinematic_chat',visualDecision:'custom_bg',card1:'¿Abren hoy?',card2:'Consulta el horario'},
        {graphicType:'editorial_end',card1:'Tienda',card2:'Escríbenos'},
      ],
    })}}],
  })});
  try {
    const cap = makeResCapture();
    await storyboardHandler({ method:'POST',headers:{},body:{
      brand:'Tienda',topic:'Horarios',motionStyle:'auto',excludeMotionStyles:['editorial'],
      azureConfig:{azureEndpoint:'https://demo.openai.azure.com',azureApiKey:'test-key',azureDeployment:'gpt-4o'},
    }},cap.res);
    assert.equal(cap.getStatus(),200);
    const {motionStyleUsed,config}=cap.getBody();
    assert.notEqual(motionStyleUsed,'editorial');
    assert.ok(['classic','cinematic','presenter','saas_pro','editorial_kinetic'].includes(motionStyleUsed));
    assert.equal(config.motionStyle,motionStyleUsed);
  } finally { global.fetch=original; }
});

test('POST /api/nakkio-storyboard rota motionStyle/highlightStyle evitando excluidos y conserva presenter cues', async () => {
  const origFetch = global.fetch;
  const capturedPayloads = [];
  global.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    capturedPayloads.push(body);
    return {
      ok: true,
      async json() {
        return {
          model: 'nt-2d-clip-gpt-5.6-sol-1',
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: 'Test Presenter',
                  brand: '@tienda',
                  domain: 'nakkio.com',
                  motionStyle: 'presenter',
                  highlightStyle: 'hl-clean-white',
                  scenes: [
                    {
                      id: 'hook',
                      duration: 4.0,
                      graphicType: 'product_showcase',
                      camera: 'wide',
                      script: 'Mira tu catálogo ahora.',
                      bannerTop: 'Tu tienda',
                      bannerHighlight: 'Lista hoy',
                      cues: [{ word: 'ahora', action: 'point' }],
                    },
                    {
                      id: 'cta',
                      duration: 4.0,
                      graphicType: 'cta_conversion',
                      camera: 'close',
                      script: 'Escríbenos hoy mismo.',
                      bannerTop: 'Pide aquí',
                      bannerHighlight: 'WhatsApp 24/7',
                    },
                  ],
                }),
              },
            },
          ],
        };
      },
    };
  };

  try {
    const cap = makeResCapture();
    await storyboardHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          brand: 'Mi Tienda',
          topic: 'Reparación',
          excludeMotionStyles: ['classic', 'editorial', 'cinematic', 'saas_pro', 'editorial_kinetic'],
          excludeHighlightStyles: ['hl-pill', 'hl-glow', 'hl-purple-neon', 'hl-tiktok-green'],
          excludeFormulas: ['curiosidad_atom', 'dolor_solucion', 'antes_despues', 'demo_producto', 'oferta_flash'],
          azureConfig: {
            azureEndpoint: 'https://demo.openai.azure.com',
            azureApiKey: 'test-key',
            azureDeployment: 'gpt-4o',
          },
        },
      },
      cap.res
    );

    assert.equal(cap.getStatus(), 200);
    const out = cap.getBody();
    assert.equal(out.success, true);
    assert.equal(out.motionStyleUsed, 'presenter');
    assert.equal(out.highlightStyleUsed, 'hl-clean-white');
    assert.equal(out.formulaUsed, 'autoridad_mito');
    assert.equal(out.config.motionStyle, 'presenter');
    assert.equal(out.config.scenes[0].graphicType, 'presenter_desk');
    assert.equal(out.config.scenes[1].graphicType, 'presenter_desk');
    assert.equal(out.config.scenes[0].duration, 4000);
    assert.match(capturedPayloads[0].messages[0].content, /ESTILO SELECCIONADO: "presenter"/);
  } finally {
    global.fetch = origFetch;
  }
});

test('el rediseño individual solo acepta escenas disponibles en el banco', async () => {
  const original = global.fetch;
  try {
    for (const [sceneId,status] of [['calendar_slot',200],['unknown',502]]) {
      const content = JSON.stringify({sceneId,headline:'Tu agenda'});
      global.fetch = async () => ({ok:true,json:async()=>({choices:[{message:{content}}]})});
      const cap = makeResCapture();
      const body = {action:'direct_scene', scene:{script:'Elige una cita.'},layouts:['calendar_slot'],
        azureEndpoint:'https://demo.openai.azure.com',azureApiKey:'test-key',azureDeployment:'gpt-4o'};
      await webDirector({method:'POST',headers:{},body},cap.res);
      assert.equal(cap.getStatus(),status);
      if (status===200) assert.equal(cap.getBody().design.sceneId,sceneId);
    }
  } finally {global.fetch=original;}
});
