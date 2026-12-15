// Use catalog drawings as part of a node, never as a full-frame overlay.
const reelIcons = new Map();
function reelIcon(label) {
    const icon = [
        [/\b(tienda|comercio|negocio|local)\b/i, 'tienda_comercio_pos'],
        [/\b(ia|inteligencia artificial|neuronal)\b/i, 'cerebro_neuronal_3d'],
        [/\b(seguridad|protege|seguro|privado)\b/i, 'candado_seguridad_cyber'],
        [/\b(servidor|hosting|servidores)\b/i, 'servidor_datacenter_ia'],
        [/\b(crecimiento|estadísticas|gráfica)\b/i, 'grafica_crecimiento_verde'],
        [/\b(recibo|factura)\b/i, 'recibo_la_cuenta'],
        [/\b(chip|microchip)\b/i, 'placa_chip_micro_soldadura'],
    ].find(([pattern]) => pattern.test(label))?.[1];
    if (!icon) return null;
    if (!reelIcons.has(icon)) {
        const path = resolveCatalogAssetByBasename(icon+'.svg');
        if (!path) return null;
        const image = new Image();
        image.src = '/'+path;
        reelIcons.set(icon,image);
    }
    return reelIcons.get(icon);
}

// Draw by absolute scene time. Seeking backwards never depends on previous frames.
function drawReelGraphic(canvas, scene, time, duration, fractions, accent) {
    const ctx = canvas.getContext('2d');
    const { ease, clamp } = ReelMotion;
    const tau = Math.PI * 2;
    const white = '#f6faff', muted = '#adc3dd';
    const labels = [scene.card1, scene.card2, scene.card3].map(v => String(v || '').trim());
    const age = fractions.map(f => time - f * duration);
    const enter = age.map((ms,i) => ease((ms + (i ? 0 : 150)) / 500));
    const active = labels.findLastIndex((label,i) => label && age[i] >= 0);
    const phase = time / 1000;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.scale(canvas.width / 900, canvas.height / 820);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.textBaseline = 'middle';

    function layer(x,y,alpha,scale,draw) {
        if (alpha <= 0 || scale <= 0) return;
        ctx.save();
        ctx.translate(x,y);
        ctx.globalAlpha *= clamp(alpha);
        ctx.scale(scale,scale);
        draw();
        ctx.restore();
    }
    function box(x,y,w,h,r,fill,stroke,width=2) {
        ctx.beginPath();
        ctx.roundRect(x,y,w,h,r);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
    }
    function arc(x,y,r,color,w,start=0,length=tau) {
        ctx.beginPath();
        ctx.arc(x,y,r,start,start+length);
        ctx.strokeStyle=color;
        ctx.lineWidth=w;
        ctx.stroke();
    }
    function dot(x,y,r,color) {
        ctx.beginPath();
        ctx.arc(x,y,r,0,tau);
        ctx.fillStyle=color;
        ctx.fill();
    }
    function stroke(points,color,width=5) {
        ctx.beginPath();
        points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
        ctx.lineWidth=width;
        ctx.strokeStyle=color;
        ctx.stroke();
    }
    function text(str,x,y,size,max,color=white,align='center',reveal=1) {
        ctx.textAlign=align;
        ctx.fillStyle=color;
        ctx.font='700 '+size+'px ReelSans, Arial, sans-serif';
        if (ctx.measureText(str).width > max && str.includes(' ')) {
            const parts = str.split(' ');
            let n = 1;
            for (let i=2; i<parts.length; i++) {
                if (Math.abs(parts.slice(0,i).join(' ').length-str.length/2) <
                    Math.abs(parts.slice(0,n).join(' ').length-str.length/2)) n=i;
            }
            ctx.font='700 '+size*.82+'px ReelSans, Arial, sans-serif';
            const visible = Math.ceil(parts.length*reveal);
            ctx.fillText(parts.slice(0,Math.min(n,visible)).join(' '),x,y-size*.46,max);
            ctx.fillText(parts.slice(n,visible).join(' '),x,y+size*.46,max);
        } else {
            const parts=str.split(' ');
            ctx.fillText(parts.slice(0,Math.ceil(parts.length*reveal)).join(' '),x,y,max);
        }
    }
    function panel(w,h,bright) {
        const g=ctx.createLinearGradient(-w/2,-h/2,w/2,h/2);
        g.addColorStop(0,bright ? '#183453' : '#13243c');
        g.addColorStop(1,'#081327');
        box(-w/2,-h/2,w,h,32,g,bright ? accent : '#36506d',bright ? 3 : 2);
        box(-w/2+10,-h/2+9,w-20,h-18,24,null,'#ffffff0b');
    }
    function orbit(r) {
        arc(0,0,r,accent+'36',2);
        for (let i=0;i<3;i++) {
            const a=phase*1.1+i*tau/3;
            arc(0,0,r,accent,4,a-.55,.55);
            dot(Math.cos(a)*r,Math.sin(a)*r,8,white);
        }
    }
    function check(x,y,p) {
        const a=clamp(3*p), b=clamp((p-.33)*1.5);
        stroke([[x-19,y],[x-19+14*a,y+14*a],[x-19+14*a+26*b,y+14*a-30*b]],accent,7);
    }
    function link(x1,y1,x2,y2,i) {
        const p=ease((age[i]+270)/400);
        const x=t=>x1+(x2-x1)*t, y=t=>y1+(y2-y1)*t;
        stroke([[x1,y1],[x2,y2]],'#334b67',3);
        if (!p) return;
        stroke([[x1,y1],[x(p),y(p)]],accent,4);
        const t=p<1 ? p : (phase*1.05+i*.5)%1;
        dot(x(t),y(t),13,accent+'44');
        dot(x(t),y(t),6,white);
    }
    function chatIcon(x,y) {
        box(x-39,y-30,78,56,19,null,accent,6);
        stroke([[x-16,y+26],[x-16,y+42],[x+6,y+26]],accent,5);
        for(let i=0;i<3;i++) dot(x-16+i*16,y-2+3*Math.sin(phase*6-i),4,white);
    }
    function metric() {
        layer(450,310,enter[0],.81+.19*enter[0],()=>{
            orbit(228);
            arc(0,0,194,'#1c334d',13);
            const value=labels[0];
            const number=value.match(/^([$€]?)(\d{1,6})(%|\s[a-záéíóú]+)?$/i);
            const p=ease(time/Math.min(1200,duration*.3));
            const ratio=number?.[3]==='%' ? clamp(Number(number[2])/100) : 1;
            arc(0,0,194,accent,13,-Math.PI/2,tau*p*ratio);
            const count=number && p<1 ? number[1]+Math.round(Number(number[2])*p)+(number[3]||'') : value;
            text(count,0,0,112,335);
        });
        layer(450,635+30*(1-enter[1]),enter[1],1,()=>text(labels[1],0,0,57,750));
        layer(450,741,enter[2],1,()=>text(labels[2],0,0,40,745,accent));
    }
    function flow() {
        const nodes=labels.map((label,i)=>({label,i})).filter(n=>n.label);
        const ys=nodes.length===3 ? [136,410,684] : nodes.length===2 ? [260,560] : [410];
        nodes.forEach(({i},j)=>{ if(j) link(450,ys[j-1]+86,450,ys[j]-86,i); });
        nodes.forEach(({label,i},j)=>{
            const p=enter[i];
            layer(450,ys[j]+38*(1-p),.22+.78*p,.93+.07*p,()=>{
                panel(746,172,i===active);
                layer(-267,0,1,1,()=>{
                    const image=reelIcon(label);
                    if (image?.complete && image.naturalWidth) {
                        const size=164+5*Math.sin(phase*3+i);
                        ctx.drawImage(image,-size/2,-size/2,size,size);
                        return;
                    }
                    if(i===0) chatIcon(0,0);
                    if(i===1) {
                        orbit(49);
                        for(let k=0;k<5;k++) {
                            const h=10+Math.sin(phase*5+k)*8+(2-Math.abs(2-k))*5;
                            stroke([[-22+k*11,-h],[-22+k*11,h]],white,6);
                        }
                    }
                    if(i===2) { arc(0,0,41,accent,5); check(0,0,clamp(age[2]/340)); }
                });
                text(label,-158,1,52,482,white,'left');
            });
        });
    }
    function steps() {
        labels.forEach((label,i)=>{
            if(!label) return;
            const p=enter[i], done=age[i]>360;
            layer(450-52*(1-p),186+224*i,.23+.77*p,.965+.035*p,()=>{
                panel(786,174,i===active);
                arc(-292,0,48,accent+'46',4);
                arc(-292,0,48,accent,5,-tau/4,tau*ease(age[i]/500));
                if (done) check(-292,0,clamp((age[i]-360)/200));
                else text('0'+(i+1),-292,0,40,65,accent);
                text(label,-198,0,50,540,white,'left');
                const interval = ((fractions[i+1] ?? 1) - fractions[i])*duration;
                box(-194,65,520*clamp(age[i]/interval),4,2,accent);
            });
        });
    }
    function chat() {
        const reply=enter[1];
        const offset = labels[2] ? 0 : 100;
        ctx.translate(0,offset);
        layer(450,161+46*(1-enter[0]),enter[0],1,()=>{
            chatIcon(-310,-25);
            const reveal=clamp((time+100)/Math.min(2400,duration*fractions[1]*.65));
            text(labels[0],-217,-20,54,578,white,'left',reveal);
        });
        link(450,240,450,305,1);
        layer(450+175*(1-reply),410,.95,.53+.47*reply,()=>{
            panel(320+434*reply,190,reply>.4);
            if(reply<.55) {
                for(let i=0;i<3;i++) dot(-48+i*48,Math.sin(phase*8-i)*13,14,accent);
            } else layer(0,0,(reply-.55)/.45,1,()=>text(labels[1],0,0,55,650));
        });
        if(labels[2]) {
            link(450,505,450,600,2);
            layer(450,665+26*(1-enter[2]),enter[2],.9+.1*enter[2],()=>{
                box(-367,-70,734,140,29,accent+'16',accent);
                text(labels[2],0,0,47,647,accent);
            });
        }
    }
    function end() {
        layer(450,191,1,1,()=>{
            orbit(104);
            stroke([[-42,32],[38,-40],[-25,-39]],white,13);
            stroke([[38,-40],[38,23]],white,13);
        });
        text(labels[0],450,421,88,810);
        layer(450,594+40*(1-enter[1]),enter[1],.94+.06*enter[1],()=>{
            box(-378,-76,756,152,40,accent);
            text(labels[1],0,0,55,681,'#061020');
        });
        layer(450,752,enter[2],1,()=>text(labels[2],0,0,38,700,muted));
    }
    const push=1+.023*clamp(time/duration);
    layer(450,410,1,push,()=>{
        ctx.translate(-450,-410);
        ({editorial_metric:metric,editorial_steps:steps,editorial_flow:flow,cinematic_chat:chat,editorial_end:end})[scene.graphicType]();
    });
    ctx.restore();
}
