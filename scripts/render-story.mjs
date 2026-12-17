import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import vm from 'node:vm';
import cloudinaryModule from 'cloudinary';
import { prepareMediaTools } from './media-tools.mjs';

const key = process.argv[2];
if (!/^[a-z]+$/.test(key || '')) throw Error('Identificador de historia inválido');
const revision = process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA;
const edition = process.env.STORY_EDITION || revision?.slice(0,8);
if (!edition) throw Error('Define STORY_EDITION para identificar esta colección');
const runtime = vm.createContext({key});
for (const name of ['templates-data','story-objects','story-shots','stage-renderer']) {
    vm.runInContext(await readFile('js/'+name+'.js','utf8'), runtime);
}
const {story, object, paths, poseAt, chunkWords} = vm.runInContext(`({
    story:TEMPLATES[key], object:STORY_OBJECTS[key], paths:STORY_BLOCKING[key],
    poseAt:getStoryPose, chunkWords:buildSubtitleChunks,
})`, runtime);
if (story?.scenes.length !== 4) throw Error('El corto debe tener cuatro planos');

const width = 1080;
const height = 1920;
const fps = 30;
const frames = story.scenes.map(scene => Math.round(scene.duration*fps/1000));
const canvas = createCanvas(width,height);
const ctx = canvas.getContext('2d');
if (!GlobalFonts.registerFromPath('assets/fonts/AtkinsonHyperlegible-Bold.ttf','Story Captions')) {
    throw Error('Falta la fuente de los subtítulos');
}

function articulatedObject(ms) {
    const wave = period => Math.sin(ms*2*Math.PI/period);
    const transforms = {
        wing:`scale(1 ${.71+.33*wave(290)})`, turn:`rotate(${ms*.24})`, roll:`rotate(${ms*.06})`,
        steam:`translate(0 ${-13*(ms%1300)/1300})`, trail:`rotate(${6*wave(3500)})`, sway:`rotate(${7*wave(3500)})`,
        tick:`rotate(${17*wave(4400)})`, needle:`rotate(${16+70*wave(4600)})`,
        fin:`scale(${.94+.1*wave(1300)} 1)`, creep:`scale(${.94+.1*wave(1300)} 1)`, bob:`rotate(${5*wave(2700)})`,
    };
    return object.replace(/class="([a-z]+)"/g, (_, part) => part === 'shine'
        ? `opacity="${.8+.2*wave(1700)}"`
        : `transform="${transforms[part] || ''}"`);
}

async function loadSpriteCycle() {
    const sprites = [];
    const glow = '<radialGradient id="story-glow"><stop stop-color="#ffed96" stop-opacity=".85"/><stop offset=".45" stop-color="#ffc054" stop-opacity=".42"/><stop offset="1" stop-color="#ffc054" stop-opacity="0"/></radialGradient>';
    for (let n=0; n<90; n++) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="-96 -96 192 192"><defs>${glow}</defs>${articulatedObject(n*1000/fps)}</svg>`;
        sprites.push(await loadImage(Buffer.from(svg)));
    }
    return sprites;
}

function captionLayout(group) {
    const rows = [{words:[],width:0}];
    const space = ctx.measureText(' ').width;
    for (const item of group) {
        const wordWidth = ctx.measureText(item.word).width;
        let row = rows.at(-1);
        if (row.words.length && row.width+space+wordWidth>800) {
            row = {words:[],width:0};
            rows.push(row);
        }
        if (row.words.length) row.width += space;
        row.words.push({...item,x:row.width});
        row.width += wordWidth;
    }
    return {rows,width:Math.max(...rows.map(row => row.width))+52,height:rows.length*63+24};
}

function drawCaption(layout, activeWord) {
    const y = height*.89-layout.height;
    ctx.fillStyle = 'rgba(23,23,33,.86)';
    ctx.beginPath();
    ctx.roundRect((width-layout.width)/2,y,layout.width,layout.height,20);
    ctx.fill();
    layout.rows.forEach((row,i) => {
        for (const item of row.words) {
            ctx.fillStyle = item.globalIndex===activeWord ? '#fffdf2' : '#e1dcd5';
            ctx.fillText(item.word,(width-row.width)/2+item.x,y+57+i*63);
        }
    });
}

async function drawScene(index, sprites, encoder) {
    const scene = story.scenes[index];
    const background = await loadImage(resolve('.'+scene.customBgUrl));
    const fit = Math.max(368/background.width,650/background.height);
    const bw = background.width*fit, bh = background.height*fit;
    ctx.font = 'bold 50px "Story Captions"';
    ctx.textBaseline = 'alphabetic';
    const groups = chunkWords(scene.script.split(/\s+/),6,33);
    const layouts = groups.map(captionLayout);
    for (let frame=0; frame<frames[index]; frame++) {
        const ms = frame*1000/fps;
        const {x,y,size,pivotX,pivotY,zoom} = poseAt(paths[index],index,ms/scene.duration);
        ctx.save();
        ctx.scale(3,3);
        ctx.translate(pivotX,pivotY);
        ctx.scale(zoom,zoom);
        ctx.translate(-pivotX,-pivotY);
        ctx.drawImage(background,(360-bw)/2,(640-bh)/2,bw,bh);
        ctx.translate(x,y);
        ctx.scale(size,size);
        ctx.drawImage(sprites[frame%sprites.length],-96,-96,192,192);
        ctx.restore();
        const word = scene.elevenWordTimings.findLastIndex(mark => mark.startMs<=ms);
        const group = groups.findIndex(items => items.at(-1).globalIndex>=word);
        drawCaption(layouts[Math.max(0,group)],word);
        if (encoder.exitCode!==null || encoder.stdin.destroyed) throw Error('FFmpeg interrumpió la codificación');
        if (!encoder.stdin.write(await canvas.encode('jpeg',94))) await once(encoder.stdin,'drain');
    }
    console.log(key+' · plano '+(index+1));
}

const tools = await prepareMediaTools();
const out = resolve('output',key+'.mp4');
let encoder;
try {
    await mkdir('output',{recursive:true});
    const sprites = await loadSpriteCycle();
    const inputs = story.scenes.flatMap(scene => ['-i',resolve('.'+scene.customAudioUrl)]);
    const filters = frames.map((n,i) => `[${i+1}:a]aresample=48000,apad,atrim=end_sample=${n*48000/fps},asetpts=PTS-STARTPTS[a${i}]`);
    filters.push('[a0][a1][a2][a3]concat=n=4:v=0:a=1[audio]');
    encoder = spawn(tools.ffmpeg, ['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
        '-vcodec','mjpeg','-i','pipe:0',...inputs,'-filter_complex',filters.join(';'),'-map','0:v','-map','[audio]',
        '-c:v','libx264','-threads','2','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',out],
        {stdio:['pipe','inherit','inherit']});
    const finished = once(encoder,'exit');
    encoder.stdin.on('error',()=>{});
    for (let i=0; i<story.scenes.length; i++) await drawScene(i,sprites,encoder);
    encoder.stdin.end();
    if ((await finished)[0]!==0) throw Error('Falló la codificación MP4');
    const info = JSON.parse(execFileSync(tools.ffprobe,['-v','error','-show_streams','-show_format','-of','json',out]));
    const video = info.streams.find(s=>s.codec_type==='video');
    const audio = info.streams.find(s=>s.codec_type==='audio');
    const duration = Number(info.format.duration);
    if (video?.width!==width || video.height!==height || video.r_frame_rate!=='30/1' || video.codec_name!=='h264' ||
        Number(video.nb_frames)!==frames.reduce((sum,n)=>sum+n,0) || audio?.codec_name!=='aac' || duration<20 || duration>35) {
        throw Error('MP4 fuera de especificación');
    }
    const file = await cloudinaryModule.v2.uploader.upload(out,{resource_type:'video',folder:'2dclip_stories/'+edition,public_id:key,overwrite:true});
    await writeFile(resolve('output',key+'.json'),JSON.stringify({key,url:file.secure_url,duration,width,height,frames:Number(video.nb_frames)}));
} finally {
    encoder?.kill();
    await tools.cleanup();
}
