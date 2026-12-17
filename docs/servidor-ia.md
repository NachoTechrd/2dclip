# Una API de IA para 2DClip y Nakkio

El estudio y el director que usa Nakkio leen las mismas variables del servidor. El navegador sigue llamando a 2DClip. Solo el servidor se comunica con los modelos. La API propia decide si cada identificador de modelo corresponde a un modelo local o a un proveedor externo.

## Mantener Azure activo

Deja `NAKKIO_AI_PROVIDER` sin definir o usa `azure`. Configura `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_DEPLOYMENT`, `AZURE_IMAGE_DEPLOYMENT` y `AZURE_TTS_DEPLOYMENT` en el servidor. El endpoint de ejemplo es `https://mi-recurso.openai.azure.com/`.

Al abrir **Crear con IA**, la opción del servidor tiene prioridad. Si ya configuraste una dirección y una clave personales puedes marcar la casilla para ese clip. La dirección y la clave deben pertenecer a la misma cuenta.

## Conectar tu servidor cuando esté listo

Este adaptador define un contrato compatible con OpenAI. Sustituye los valores de ejemplo en Vercel o en el entorno del proceso. Guarda la clave únicamente como secreto en el servidor.

```dotenv
NAKKIO_AI_PROVIDER=gateway
NAKKIO_AI_BASE_URL=https://ia.example.com/v1
NAKKIO_AI_API_KEY=REEMPLAZAR_EN_EL_SERVIDOR
NAKKIO_AI_CHAT_MODEL=guionista
NAKKIO_AI_IMAGE_MODEL=fondos
NAKKIO_AI_TTS_MODEL=narrador
NAKKIO_AI_VOICE=alloy
```

La URL debe incluir el prefijo de la API y ser accesible desde el servidor que ejecuta 2DClip. En Vercel, usa una dirección HTTPS autenticada que llegue a tu servidor. `localhost` en Vercel apunta al propio entorno de ejecución. En desarrollo, si ambos procesos corren en la misma máquina, puedes probar con `http://127.0.0.1:8000/v1`. El adaptador no sigue redirecciones.

## Contrato de las tres operaciones

Todas reciben POST con JSON y `Authorization: Bearer <clave>`. Las rutas se añaden a la URL base. La respuesta debe completarse en menos de 50 segundos.

| Ruta | Solicitud | Respuesta |
| --- | --- | --- |
| `/chat/completions` | `model`, `messages`, `stream: false` y para el guion `response_format: {"type":"json_object"}` | `choices[0].message.content` como texto. Para guiones, el texto contiene JSON con `title`, `themePrompt` y `scenes`. |
| `/images/generations` | `model`, `prompt`, `n: 1`, `size` | `data[0].url` HTTPS o `data[0].b64_json` PNG. El render remoto necesita una URL HTTPS, directa o de Cloudinary. |
| `/audio/speech` | `model`, `input`, `voice`, `speed`, `response_format: "mp3"` | Binario MP3 con `Content-Type: audio/mpeg`. |

Puedes empezar solo con el modelo de texto. Si falta el de imagen o voz, el editor conserva la animación y dispone de la voz del navegador. Si hay un error del servidor, el adaptador no reenvía automáticamente la solicitud a Azure.

## Verificar y volver a Azure

1. Haz un nuevo despliegue de 2DClip después de cambiar variables. Comprueba que `GET /api/azure-ai` y `GET /api/nakkio-storyboard` devuelvan `provider: "gateway"` y `configured: true`. Esto comprueba la configuración sin consumir inferencia.
2. En **Crear con IA**, pulsa **Probar**. El estudio envía una solicitud breve de texto. Luego prueba un clip con fondo y voz. Los nombres históricos de las rutas `/api/azure-*` se conservan para los clientes existentes.
3. Para volver a Azure, cambia `NAKKIO_AI_PROVIDER` a `azure` y vuelve a desplegar.

Ejecuta `npm test` para verificar el contrato con un servidor de prueba local. Las pruebas no requieren claves reales.

Las funciones de cuenta, proyectos y archivos utilizan `MONGODB_URI`, `JWT_SECRET` y `CLOUDINARY_URL`. Configura estos secretos en el entorno del servidor por separado.
