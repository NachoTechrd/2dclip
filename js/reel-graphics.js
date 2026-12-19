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
    const easeBack = ReelMotion.easeBack || (x => { const t = clamp(x), c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); });
    const animStyle = scene.animStyle || 'spring_pop';
    const ambientFx = scene.ambientFx || 'aurora_grid';
    const cameraDrift = scene.cameraDrift || 'dolly_in';
    const energy = Number.isFinite(Number(scene.energy)) ? Math.max(0.6, Math.min(1.35, Number(scene.energy))) : 1.0;
    const tau = Math.PI * 2;
    const white = '#f6faff', muted = '#adc3dd';
    const labels = [scene.card1, scene.card2, scene.card3].map(v => String(v || '').trim());
    const age = fractions.map(f => time - f * duration);
    const entEase = animStyle === 'spring_pop' ? easeBack : ease;
    const enter = age.map((ms,i) => entEase((ms + (i ? 0 : 160)) / (animStyle === 'slide_glide' ? 540 : 470)));
    const active = labels.findLastIndex((label,i) => label && age[i] >= 0);
    const phase = (time / 1000) * energy;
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
        g.addColorStop(0,bright ? '#1a3b5f' : '#12243d');
        g.addColorStop(1,'#071224');
        ctx.save();
        if (bright) {
            ctx.shadowColor = accent + '55';
            ctx.shadowBlur = 28;
        }
        box(-w/2,-h/2,w,h,32,g,bright ? accent : '#3a597c',bright ? 3.2 : 2);
        ctx.restore();
        box(-w/2+10,-h/2+9,w-20,h-18,24,null,'#ffffff12');
        // Animated specular glass sheen sweeping diagonally across panels
        const sweep = ((phase * 0.42 + (bright ? 0.15 : 0.6)) % 1.9) - 0.45;
        if (sweep > -0.3 && sweep < 1.3) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(-w/2, -h/2, w, h, 32);
            ctx.clip();
            const sx = -w/2 + sweep * (w + 180) - 90;
            const sg = ctx.createLinearGradient(sx, -h/2, sx + 140, h/2);
            sg.addColorStop(0, 'rgba(255,255,255,0)');
            sg.addColorStop(0.5, bright ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.06)');
            sg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(sx - 40, -h/2, 220, h);
            ctx.restore();
        }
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

    // ---- SAAS PRO MOTION GRAPHICS (Reference-grade dark glass & progressive beats) ----
    const s4 = [
        String(scene.card1 || '').trim(),
        String(scene.card2 || '').trim(),
        String(scene.card3 || '').trim(),
        String(scene.card4 || '').trim(),
    ];
    const subs = [
        String(scene.sub1 || '').trim(),
        String(scene.sub2 || '').trim(),
        String(scene.sub3 || '').trim(),
        String(scene.sub4 || '').trim(),
    ];
    const badges = [
        String(scene.badge1 || '').trim(),
        String(scene.badge2 || '').trim(),
        String(scene.badge3 || '').trim(),
        String(scene.badge4 || '').trim(),
    ];
    const enter4 = [0, 0.22, 0.44, 0.66].map(f => ease((time - f * duration + 140) / 420));

    function pill(x, y, w, h, fill, strokeCol, txt, txtCol, fs=24) {
        box(x - w/2, y - h/2, w, h, h/2, fill, strokeCol, 2);
        text(txt, x, y + 1, fs, w - 20, txtCol);
    }

    function waveform(cx, cy, bars, col) {
        const gap = 18;
        const startX = cx - ((bars - 1) * gap) / 2;
        for (let k = 0; k < bars; k++) {
            const centerBoost = 1 - Math.abs(k - (bars - 1) / 2) / ((bars + 1) / 2);
            const h = 10 + centerBoost * 24 + Math.sin(phase * 7 + k * 0.9) * 8;
            stroke([[startX + k * gap, cy - h], [startX + k * gap, cy + h]], col, 7);
        }
    }

    // 1) saas_hero_factory: Minimalist factory/engine outline + reels flowing out along curved dotted path
    function saasHeroFactory() {
        const p0 = enter[0], p1 = enter[1], p2 = enter[2];
        // Subtle floor glow
        const gGlow = ctx.createRadialGradient(450, 560, 20, 450, 560, 380);
        gGlow.addColorStop(0, accent + '26');
        gGlow.addColorStop(1, 'transparent');
        ctx.fillStyle = gGlow;
        ctx.fillRect(0, 140, 900, 680);

        // Factory wireframe on the left
        layer(270, 430 + 26 * (1 - p0), p0, 0.94 + 0.06 * p0, () => {
            // Chimneys
            box(-120, -205, 42, 115, 8, '#0b192c', '#38bdf8', 4);
            box(-112, -188, 26, 12, 4, '#22d399', null);
            box(-48, -172, 36, 86, 8, '#0b192c', '#38bdf8', 4);
            box(-41, -158, 22, 10, 4, '#22d399', null);
            // Animated smoke puffs
            for (let s = 0; s < 3; s++) {
                const cyc = (phase * 0.65 + s * 0.33) % 1;
                const sx = -98 + s * 22 + Math.sin(phase * 2 + s) * 10;
                const sy = -222 - cyc * 75;
                dot(sx, sy, 14 + cyc * 14, `rgba(148,184,220,${(1 - cyc) * 0.32})`);
            }
            // Sawtooth roof body
            ctx.beginPath();
            ctx.moveTo(-185, 115);
            ctx.lineTo(-185, -105);
            ctx.lineTo(-65, -45);
            ctx.lineTo(-65, -105);
            ctx.lineTo(55, -45);
            ctx.lineTo(55, -105);
            ctx.lineTo(175, -45);
            ctx.lineTo(175, 115);
            ctx.closePath();
            const fg = ctx.createLinearGradient(0, -105, 0, 115);
            fg.addColorStop(0, '#0f213a');
            fg.addColorStop(1, '#081120');
            ctx.fillStyle = fg;
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 4;
            ctx.stroke();
            // Base platform
            box(-202, 112, 404, 16, 8, '#172d4a', '#38bdf866', 2);
            // Windows + glowing green door
            box(-140, 2, 52, 54, 10, '#0d2238', '#38bdf8', 3);
            box(-55, 2, 52, 54, 10, '#0e352f', '#22d399', 3);
            box(30, 2, 52, 54, 10, '#0d2238', '#38bdf8', 3);
            box(106, -12, 54, 126, 10, '#0f3c33', '#22d399', 3);
            // Brand mini badge on roof
            box(16, -150, 74, 74, 18, '#0b1220', '#334155', 2);
            text((s4[0] || 'AI').slice(0, 4).toUpperCase(), 53, -112, 28, 60, accent);
        });

        // Curved dashed conveyor arc
        if (p1 > 0.05) {
            ctx.save();
            ctx.setLineDash([12, 12]);
            ctx.lineDashOffset = -phase * 48;
            ctx.beginPath();
            ctx.moveTo(415, 445);
            ctx.quadraticCurveTo(540, 345, 675, 345);
            ctx.strokeStyle = '#22d399aa';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.restore();
        }

        // Flying output reel card #1 (smaller, mid-arc)
        layer(520, 415 - 12 * Math.sin(phase * 3), p1 * 0.55, 0.72, () => {
            ctx.rotate(-0.08);
            box(-75, -105, 150, 210, 24, '#091525cc', '#22d39977', 3);
            text('REEL', 0, -68, 20, 110, '#94a3b8');
            waveform(0, -10, 5, '#38bdf8');
            box(-50, 44, 100, 36, 10, '#0d2e29', '#22d399', 2);
            text('AUTO', 0, 62, 18, 86, '#22d399');
        });

        // Main output reel card #2 (foreground hero)
        layer(690, 340 + 10 * Math.sin(phase * 2.6), p1, 0.92 + 0.08 * p1, () => {
            ctx.rotate(-0.05);
            box(-102, -138, 204, 276, 30, '#0a1628', '#22d399', 4);
            text((s4[1] || 'REEL PRO').slice(0, 14).toUpperCase(), 0, -96, 22, 170, '#cbd5e1');
            waveform(0, -16, 7, '#38bdf8');
            box(-72, 54, 144, 52, 14, '#0c332c', '#22d399', 3);
            text((s4[2] || 'AUTO 24/7').slice(0, 12).toUpperCase(), 0, 81, 24, 128, '#34d399');
        });

        // Optional bottom summary pill
        if (scene.footerText || s4[3]) {
            layer(450, 690 + 22 * (1 - p2), p2, 1, () => {
                pill(0, 0, 640, 74, '#091628ee', accent + 'aa', (scene.footerText || s4[3]).toUpperCase(), accent, 27);
            });
        }
    }

    // 2) saas_compare: App dashboard panel + progress bar + 2 side-by-side comparison cards (amber/warn vs emerald/optimal)
    function saasCompare() {
        const p0 = enter[0], p1 = enter[1], p2 = enter[2];
        const pct = Math.max(10, Math.min(95, Number(scene.progressPct) || 32));
        layer(450, 405 + 24 * (1 - p0), p0, 0.95 + 0.05 * p0, () => {
            // Outer glass dashboard frame
            const g = ctx.createLinearGradient(-410, -340, 410, 340);
            g.addColorStop(0, '#0c182c');
            g.addColorStop(1, '#070f1d');
            box(-410, -335, 820, 670, 36, g, '#38bdf8cc', 3.5);

            // Header bar: icon + title left, badge right
            box(-365, -295, 58, 58, 14, '#0b1220', '#293b56', 2);
            text((s4[0] || 'AI').slice(0, 2).toUpperCase(), -336, -265, 24, 46, accent);
            text(s4[0] || currentConfig?.brandName || 'NAKKIO PRO', -288, -265, 34, 380, white, 'left');
            pill(240, -266, 250, 52, '#0c2d27', '#22d399', (badges[0] || 'PLAN · $0').toUpperCase(), '#34d399', 22);

            // Progress bar section
            text(subs[0] || 'Uso y rendimiento', -362, -182, 26, 360, '#cbd5e1', 'left');
            text((badges[1] || `BAJO CONSUMO · ${pct}%`).toUpperCase(), 362, -182, 25, 340, '#34d399', 'right');
            box(-365, -148, 730, 36, 18, '#162540', '#253959', 2);
            const fillW = Math.max(60, 730 * (pct / 100) * ease(time / 900));
            box(-365, -148, fillW, 36, 18, '#22d399', null);

            // Left comparison card (Warning / Slow / Expensive)
            layer(-190, 96 + 24 * (1 - p1), 0.35 + 0.65 * p1, 0.96 + 0.04 * p1, () => {
                box(-175, -190, 350, 380, 28, '#121b30', '#eab308bb', 3);
                text(s4[1] || 'Método tradicional', 0, -110, 34, 305, '#facc15');
                text(subs[1] || 'Lento y costoso', 0, -56, 23, 305, '#94a3b8');
                // High yellow bar
                box(-130, 8, 260, 32, 12, '#1f2937', null);
                box(-130, 8, 224 * p1, 32, 12, '#eab308', null);
                text((badges[2] || 'EVITAR AL INICIO').toUpperCase(), 0, 108, 22, 290, '#eab308');
            });

            // Right comparison card (Optimal / Emerald / Animated waveform)
            layer(190, 96 + 24 * (1 - p2), 0.35 + 0.65 * p2, 0.96 + 0.04 * p2, () => {
                box(-175, -190, 350, 380, 28, '#0a2426', '#22d399', 4);
                text(s4[2] || 'Con IA Pro', 0, -110, 34, 305, white);
                text(subs[2] || 'Rápido · 24/7', 0, -56, 23, 305, '#cbd5e1');
                waveform(0, 24, 7, '#34d399');
                box(-112, 92, 224, 54, 14, '#22d399', null);
                text((badges[3] || 'ÓPTIMO').toUpperCase(), 0, 120, 24, 200, '#041210');
            });
        });
    }

    // 3) saas_grid_2x2: 2x2 grid illuminating progressively per beat + bottom status counter bar
    function saasGrid2x2() {
        const items = [
            { title: s4[0] || 'Paso 1', sub: subs[0] || 'Motor visual', badge: badges[0] || '$0', col: '#38bdf8' },
            { title: s4[1] || 'Paso 2', sub: subs[1] || 'Edición exacta', badge: badges[1] || '$0', col: '#f59e0b' },
            { title: s4[2] || 'Paso 3', sub: subs[2] || 'Subtítulos auto', badge: badges[2] || '$0', col: '#a855f7' },
            { title: s4[3] || 'Paso 4', sub: subs[3] || 'Voz profesional', badge: badges[3] || '$0', col: '#22d399' },
        ];
        const coords = [[-204, 220], [204, 220], [-204, 504], [204, 504]];
        let litCount = 0;

        items.forEach((it, i) => {
            const p = enter4[i];
            const lit = p > 0.35;
            if (lit) litCount++;
            const [ox, oy] = coords[i];
            layer(450 + ox, oy + 18 * (1 - p), lit ? (0.45 + 0.55 * p) : 0.28, lit ? (0.96 + 0.04 * p) : 0.96, () => {
                const bg = lit ? '#0d1a2e' : '#0a1220';
                box(-188, -124, 376, 248, 28, bg, lit ? it.col : '#1e2c42', lit ? 4 : 2);
                // Top-right badge
                if (lit && it.badge) {
                    box(104, -104, 66, 36, 10, '#0c352d', '#22d39988', 2);
                    text(it.badge, 137, -85, 20, 56, '#34d399');
                }
                // Crisp vector icon per slot
                if (i === 0) {
                    ctx.save(); ctx.translate(0, -48); ctx.rotate(0.45 + phase * 0.25);
                    box(-28, -28, 56, 56, 14, it.col + '18', lit ? it.col : '#475569', 4);
                    ctx.restore();
                } else if (i === 1) {
                    box(-62, -72, 46, 46, 11, it.col + '28', lit ? it.col : '#475569', 3.5);
                    stroke([[0, -76], [0, -22]], lit ? white : '#475569', 4);
                    box(16, -72, 46, 46, 11, it.col + '28', lit ? it.col : '#475569', 3.5);
                } else if (i === 2) {
                    box(-42, -72, 84, 12, 6, lit ? it.col + '99' : '#334155', null);
                    box(-58, -50, 116, 12, 6, lit ? it.col : '#334155', null);
                    box(-30, -28, 60, 12, 6, lit ? it.col + '88' : '#334155', null);
                } else {
                    waveform(0, -48, 7, lit ? it.col : '#334155');
                }
                text(it.title, 0, 26, 36, 330, lit ? white : '#64748b');
                text(it.sub, 0, 74, 24, 330, lit ? it.col : '#475569');
            });
        });

        // Bottom summary bar
        const foot = (scene.footerText || `SISTEMA ACTIVO: ${litCount}/4 LISTAS · $0`).replace(/\{n\}/g, String(litCount));
        layer(450, 720, enter[0], 1, () => {
            box(-386, -42, 772, 84, 22, '#091824', '#22d399aa', 3);
            text(foot.toUpperCase(), 0, 1, 29, 710, '#34d399');
        });
    }

    // 4) saas_alert_clones: 4 identical red wireframe cards ("IGUAL") + red warning banner below
    function saasAlertClones() {
        const cloneLabel = (badges[0] || 'IGUAL').toUpperCase();
        const xs = [132, 344, 556, 768];
        xs.forEach((cx, i) => {
            const p = enter4[i];
            layer(cx, 330 + 26 * (1 - p), p, 0.94 + 0.06 * p, () => {
                box(-88, -190, 176, 380, 24, '#0f1322', '#f43f5ecc', 3);
                box(-62, -158, 124, 30, 9, '#232c3d', null);
                box(-62, -106, 124, 152, 16, '#232c3d', null);
                box(-62, 66, 124, 22, 8, '#232c3d', null);
                text(cloneLabel, 0, 134, 24, 148, '#fb7185');
            });
        });
        // Bottom alert banner
        const pFoot = enter[1];
        layer(450, 650 + 24 * (1 - pFoot), pFoot, 0.96 + 0.04 * pFoot, () => {
            box(-396, -74, 792, 148, 26, '#131627', '#f43f5ecc', 3);
            box(-374, -46, 8, 92, 4, '#f43f5e', null);
            text(s4[0] || 'Todos se ven exactamente iguales', -342, -18, 34, 520, white, 'left');
            text(s4[1] || subs[0] || 'Falta identidad visual propia', -342, 28, 24, 520, '#94a3b8', 'left');
            box(210, -24, 156, 48, 12, '#3b1525', '#f43f5e', 2);
            text((badges[1] || 'GENÉRICO').toUpperCase(), 288, 1, 21, 136, '#fb7185');
        });
    }

    // 5) saas_stack_badges: 3 colored-accent rows with progressive beat reveal + optional 4th lock summary card
    function saasStackBadges() {
        const hasLock = Boolean(s4[3] || scene.footerText);
        const rows = [
            { title: s4[0] || 'Transiciones', sub: subs[0] || 'Cortes y ritmo detectados', badge: badges[0] || 'ACTIVO', col: '#22d399' },
            { title: s4[1] || 'Animaciones', sub: subs[1] || 'Curvas, zoom y entradas', badge: badges[1] || 'ACTIVO', col: '#38bdf8' },
            { title: s4[2] || 'Diseño de sonido', sub: subs[2] || 'Impactos y golpes de voz', badge: badges[2] || 'ACTIVO', col: '#f59e0b' },
        ];
        const baseY = hasLock ? 146 : 206;
        const stepY = hasLock ? 164 : 186;
        rows.forEach((rw, i) => {
            const p = enter4[i];
            const lit = p > 0.3;
            layer(450 - 26 * (1 - p), baseY + i * stepY, lit ? (0.4 + 0.6 * p) : 0.30, 0.97 + 0.03 * p, () => {
                box(-398, -68, 796, 136, 26, lit ? '#0d182d' : '#09111f', lit ? rw.col + 'cc' : '#243247', lit ? 3.2 : 2);
                box(-372, -42, 8, 84, 4, lit ? rw.col : '#334155', null);
                text(rw.title, -338, -18, 36, 480, lit ? white : '#64748b', 'left');
                text(rw.sub, -338, 28, 24, 480, lit ? '#94a3b8' : '#475569', 'left');
                box(204, -24, 166, 48, 12, lit ? rw.col + '1f' : '#111a2c', lit ? rw.col : '#334155', 2.5);
                text(rw.badge.toUpperCase(), 287, 1, 20, 148, lit ? rw.col : '#475569');
            });
        });
        if (hasLock) {
            const pLock = enter4[3];
            layer(450, 678 + 26 * (1 - pLock), pLock, 0.95 + 0.05 * pLock, () => {
                box(-398, -82, 796, 164, 28, '#082223', '#22d399', 4);
                ctx.save(); ctx.translate(-310, 0);
                arc(0, -18, 22, '#34d399', 5, Math.PI, Math.PI);
                box(-30, -16, 60, 48, 12, '#0c332d', '#34d399', 4.5);
                dot(0, 8, 6, '#34d399');
                ctx.restore();
                text(s4[3] || scene.footerText || 'Sistema Activo 24/7', -235, -20, 38, 590, white, 'left');
                text((subs[3] || badges[3] || 'REGLA FIJA ACTIVA EN CADA REEL').toUpperCase(), -235, 28, 23, 590, '#34d399', 'left');
            });
        }
    }

    // 6) saas_radial_kpi: Giant glowing radial ring (24/7, 3 SEG, $0) + orbiting energy dots (ref: WhatsApp v2_01)
    function saasRadialKpi() {
        const p0 = enter[0], p1 = enter[1];
        layer(450, 360, p0, 0.88 + 0.12 * p0, () => {
            // Soft outer aura
            const g = ctx.createRadialGradient(0, 0, 80, 0, 0, 300);
            g.addColorStop(0, accent + '30');
            g.addColorStop(1, 'transparent');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, 300, 0, tau); ctx.fill();

            // Orbiting ambient orbs
            for (let k = 0; k < 4; k++) {
                const ang = phase * 0.65 + k * (tau / 4) - 0.5;
                const rr = 232 + (k % 2) * 34;
                dot(Math.cos(ang) * rr, Math.sin(ang) * rr, 11 + (k % 2) * 5, (k % 2 ? '#38bdf8' : accent) + '66');
            }
            // Dark inner disc + dual arc ring
            ctx.beginPath(); ctx.arc(0, 0, 178, 0, tau);
            ctx.fillStyle = '#091426'; ctx.fill();
            arc(0, 0, 186, '#1c3654', 18);
            const sweep = tau * 0.72 * ease(time / 950);
            arc(0, 0, 186, accent, 18, -Math.PI * 0.85 + phase * 0.35, sweep);
            text(s4[0] || '24/7', 0, -18, 92, 310, accent);
            text((s4[1] || subs[0] || 'RESPUESTA ACTIVA').toUpperCase(), 0, 56, 25, 290, white);
        });
        if (s4[2] || scene.footerText) {
            layer(450, 648 + 20 * (1 - p1), p1, 1, () => {
                pill(0, 0, 620, 74, '#091628ee', accent + 'aa', (s4[2] || scene.footerText).toUpperCase(), accent, 27);
            });
        }
    }

    // 7) saas_funnel_merge: 2 top channel cards (WhatsApp emerald + Instagram pink) converging with glowing pulse lines into 1 AI card (ref: v2_04)
    function saasFunnelMerge() {
        const p0 = enter[0], p1 = enter[1], p2 = enter[2];
        const colL = '#22d399', colR = '#ec4899';
        // Converging energy lines from top cards into bottom AI card
        if (p1 > 0.05) {
            stroke([[245, 278], [415, 452]], colL + '88', 4);
            stroke([[655, 278], [485, 452]], colR + '88', 4);
            const tPulse = (phase * 0.9) % 1;
            const lx = 245 + (415 - 245) * tPulse, ly = 278 + (452 - 278) * tPulse;
            const rx = 655 + (485 - 655) * ((tPulse + 0.5) % 1), ry = 278 + (452 - 278) * ((tPulse + 0.5) % 1);
            dot(lx, ly, 16, colL + '44'); dot(lx, ly, 7, white);
            dot(rx, ry, 16, colR + '44'); dot(rx, ry, 7, white);
        }
        // Top-left card (Channel 1)
        layer(245, 200 + 22 * (1 - p0), p0, 0.95 + 0.05 * p0, () => {
            box(-190, -78, 380, 156, 26, '#0b182a', colL + 'cc', 3);
            box(-168, -48, 7, 96, 4, colL, null);
            text(s4[0] || 'WhatsApp', -138, -16, 36, 300, white, 'left');
            text(subs[0] || 'Mensajes 24/7', -138, 30, 23, 300, '#94a3b8', 'left');
        });
        // Top-right card (Channel 2)
        layer(655, 200 + 22 * (1 - p1), p1, 0.95 + 0.05 * p1, () => {
            box(-190, -78, 380, 156, 26, '#151226', colR + 'cc', 3);
            box(-168, -48, 7, 96, 4, colR, null);
            text(s4[1] || 'Instagram', -138, -16, 36, 300, white, 'left');
            text(subs[1] || 'DMs al instante', -138, 30, 23, 300, '#94a3b8', 'left');
        });
        // Bottom unified AI Hub card
        layer(450, 535 + 26 * (1 - p2), p2, 0.94 + 0.06 * p2, () => {
            box(-396, -86, 792, 172, 28, '#0b172b', '#38bdf8', 3.5);
            box(-368, -54, 8, 108, 4, '#38bdf8', null);
            text(s4[2] || 'Asistente con IA', -334, -20, 42, 480, white, 'left');
            text(subs[2] || 'Conectado directo a tu negocio', -334, 30, 25, 480, '#94a3b8', 'left');
            box(212, -26, 154, 52, 14, '#0c2942', '#38bdf8', 2.5);
            text((badges[2] || 'EN LÍNEA').toUpperCase(), 289, 1, 21, 134, '#7dd3fc');
        });
    }

    // 8) saas_cloud_toggles: Glowing vector cloud/core above connected to 2 toggle-switch cards below (ref: Dokploy v1_03, v1_08)
    function saasCloudToggles() {
        const p0 = enter[0], p1 = enter[1], p2 = enter[2];
        // Connecting curved lines from cloud to bottom cards
        if (p1 > 0.05) {
            ctx.save(); ctx.strokeStyle = accent + 'aa'; ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.moveTo(355, 320); ctx.quadraticCurveTo(240, 385, 240, 468); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(545, 320); ctx.quadraticCurveTo(660, 385, 660, 468); ctx.stroke();
            const tp = (phase * 0.85) % 1;
            dot(355 - 115 * tp, 320 + 148 * tp, 9, white);
            dot(545 + 115 * tp, 320 + 148 * tp, 9, white);
            ctx.restore();
        }
        // Vector cloud silhouette at top
        layer(450, 225 + 20 * (1 - p0), p0, 0.94 + 0.06 * p0, () => {
            ctx.beginPath();
            ctx.moveTo(-165, 86);
            ctx.bezierCurveTo(-225, 86, -230, -4, -162, -16);
            ctx.bezierCurveTo(-150, -102, -32, -124, 24, -62);
            ctx.bezierCurveTo(88, -100, 178, -58, 172, 6);
            ctx.bezierCurveTo(228, 14, 224, 86, 165, 86);
            ctx.closePath();
            ctx.fillStyle = '#091525'; ctx.fill();
            ctx.strokeStyle = accent; ctx.lineWidth = 4.5; ctx.stroke();
            text((s4[0] || 'TU NUBE PROPIA').toUpperCase(), 0, 12, 34, 340, white);
            text((subs[0] || 'CONTROL TOTAL').toUpperCase(), 0, 52, 22, 300, accent);
        });
        // Two switch/toggle cards below
        const cards = [
            { x: 245, p: p1, title: s4[1] || 'ACTUALIZAR', on: p1 > 0.55, tag: badges[1] || 'TÚ' },
            { x: 655, p: p2, title: s4[2] || 'CONTROLAR', on: p2 > 0.55, tag: badges[2] || 'TÚ' },
        ];
        cards.forEach(c => {
            layer(c.x, 560 + 22 * (1 - c.p), c.p, 0.95 + 0.05 * c.p, () => {
                box(-186, -92, 372, 184, 26, '#0b1526', accent + 'cc', 3.2);
                text(c.title.toUpperCase(), 0, -34, 30, 320, white);
                // Animated toggle track + knob
                box(-96, 8, 192, 66, 33, accent + '1c', accent, 3);
                const knobX = c.on ? 58 : -58;
                ctx.beginPath(); ctx.arc(knobX, 41, 24, 0, tau);
                ctx.fillStyle = accent; ctx.fill();
                text(c.tag.slice(0, 4).toUpperCase(), knobX, 42, 16, 42, '#050c15');
            });
        });
    }

    // 9) saas_hub_fanout: Central glowing hub orb fanning out to 3 module cards with checkmarks (ref: Dokploy v1_06)
    function saasHubFanout() {
        const p0 = enter[0];
        const mods = [
            { x: 185, title: s4[1] || 'Calendarios', col: '#38bdf8', p: enter4[1] },
            { x: 450, title: s4[2] || 'Estadísticas', col: accent, p: enter4[2] },
            { x: 715, title: s4[3] || 'Sistemas', col: '#a855f7', p: enter4[3] },
        ];
        // Fanout lines
        mods.forEach(m => {
            stroke([[450, 225], [m.x, 420]], m.p > 0.3 ? m.col + 'aa' : '#25354a', 3);
            if (m.p > 0.3) {
                const tp = (phase * 0.9) % 1;
                dot(450 + (m.x - 450) * tp, 225 + (420 - 225) * tp, 7, white);
            }
        });
        // Central glowing orb
        layer(450, 175, p0, 0.9 + 0.1 * p0, () => {
            arc(0, 0, 118, accent + '33', 2);
            ctx.save(); ctx.setLineDash([10, 8]); ctx.rotate(phase * 0.6);
            arc(0, 0, 98, accent, 3.5); ctx.restore();
            const g = ctx.createRadialGradient(-20, -25, 10, 0, 0, 82);
            g.addColorStop(0, accent);
            g.addColorStop(1, '#112a1c');
            ctx.beginPath(); ctx.arc(0, 0, 78, 0, tau);
            ctx.fillStyle = g; ctx.fill();
            ctx.strokeStyle = white; ctx.lineWidth = 3; ctx.stroke();
            text((s4[0] || currentConfig?.brandName || 'HUB').slice(0, 8).toUpperCase(), 0, 2, 28, 130, '#04120c');
        });
        // 3 fanned cards
        mods.forEach((m, i) => {
            const lit = m.p > 0.35;
            layer(m.x, 515 + 22 * (1 - m.p), lit ? 1 : 0.32, lit ? 1 : 0.94, () => {
                box(-118, -108, 236, 216, 26, lit ? '#0b182c' : '#08111f', lit ? m.col : '#1e2c42', lit ? 3.5 : 2);
                if (lit) {
                    arc(78, -68, 20, '#22d399', 3);
                    stroke([[69, -68], [75, -62], [88, -75]], '#22d399', 4);
                }
                // Mini icon box
                box(-38, -66, 76, 66, 16, m.col + '20', lit ? m.col : '#334155', 3);
                dot(-14, -33, 6, lit ? m.col : '#475569');
                dot(14, -33, 6, lit ? white : '#475569');
                text(m.title, 0, 52, 28, 204, lit ? white : '#64748b');
            });
        });
        layer(450, 710, enter[1], 1, () => {
            pill(0, 0, 580, 68, '#091824', accent + '99', (scene.footerText || 'INSTALADO EN SEGUNDOS').toUpperCase(), accent, 25);
        });
    }

    // 10) saas_cta_clean: Ultra-clean Apple/SaaS conversion card with bookmark/bolt icon
    function saasCtaClean() {
        const p0 = enter[0], p1 = enter[1];
        layer(450, 340 + 24 * (1 - p0), p0, 0.94 + 0.06 * p0, () => {
            box(-396, -104, 792, 208, 30, '#0c182c', accent, 3.5);
            ctx.save(); ctx.translate(-305, 0);
            ctx.beginPath();
            ctx.moveTo(-26, -42); ctx.lineTo(26, -42); ctx.lineTo(26, 42);
            ctx.lineTo(0, 20); ctx.lineTo(-26, 42); ctx.closePath();
            ctx.strokeStyle = accent; ctx.lineWidth = 4.5; ctx.stroke();
            ctx.restore();
            text(s4[0] || 'Guarda este video', -230, -20, 44, 580, white, 'left');
            text(s4[1] || subs[0] || 'Para consultarlo a futuro', -230, 34, 27, 580, '#94a3b8', 'left');
        });
        if (s4[2] || scene.footerText) {
            layer(450, 530 + 20 * (1 - p1), p1, 1, () => {
                pill(0, 0, 540, 68, '#0c2d27', '#22d399', (s4[2] || scene.footerText).toUpperCase(), '#34d399', 26);
            });
        }
    }

    // 11) saas_price_drop: High-converting crossed-out price slamming into glowing new offer pill
    function saasPriceDrop() {
        const p0 = enter[0], p1 = enter[1], p2 = enter[2];
        const oldPrice = s4[0] || '$2,500';
        const oldLabel = subs[0] || 'AGENCIA TRADICIONAL';
        const newPrice = s4[1] || '$1';
        const newLabel = subs[1] || 'PRIMER MES CON IA';
        const ctaFoot = scene.footerText || s4[2] || 'ACTIVA TU PRUEBA HOY';
        // Top crossed-out old price card
        layer(450, 195 + 24 * (1 - p0), p0, 0.94 + 0.06 * p0, () => {
            panel(740, 154, false);
            text(oldLabel.toUpperCase(), 0, -40, 22, 660, '#94a3b8');
            text(oldPrice, 0, 18, 66, 620, '#cbd5e1');
            // Animated diagonal red strikethrough slashing across old price
            const sp = ease((time - 280) / 360);
            if (sp > 0) {
                stroke([[-210, 40], [-210 + 420 * sp, 40 - 48 * sp]], '#f43f5e', 9);
            }
        });
        // Downward energy arrow
        link(450, 276, 450, 344, 1);
        // Giant glowing new price hero card
        layer(450, 468, p1, 0.78 + 0.22 * p1, () => {
            // Rotating spark halo
            for (let k = 0; k < 10; k++) {
                const a = phase * 0.75 + (k * tau) / 10;
                const r1 = 175 + Math.sin(phase * 3 + k) * 10;
                const r2 = r1 + 18;
                stroke([[Math.cos(a) * r1 * 1.6, Math.sin(a) * r1 * 0.56], [Math.cos(a) * r2 * 1.6, Math.sin(a) * r2 * 0.56]], accent + '55', 3);
            }
            ctx.save();
            ctx.shadowColor = accent + '88';
            ctx.shadowBlur = 42;
            box(-390, -112, 780, 224, 34, '#081b28', accent, 4);
            ctx.restore();
            pill(0, -112, 260, 46, accent, accent, badges[1] || 'OFERTA REAL', '#04121d', 20);
            text(newPrice, 0, -4, 108, 680, white);
            text(newLabel.toUpperCase(), 0, 70, 25, 680, accent);
        });
        layer(450, 686 + 18 * (1 - p2), Math.max(0.25, p2), 1, () => {
            pill(0, 0, 600, 70, '#0c2d27', '#22d399', ctaFoot.toUpperCase(), '#6ee7b7', 26);
        });
    }

    // 12) saas_chat_demo: Live animated WhatsApp/AI conversation with typing dots + ✓✓ + speed badge
    function saasChatDemo() {
        const p0 = enter[0], p1 = enter[1], p2 = enter[2];
        const userMsg = s4[0] || '¿Tienes disponibilidad hoy?';
        const botMsg = s4[1] || '¡Sí! Te agendo en 1 click';
        const resultLabel = s4[2] || subs[1] || 'Respuesta en 3 seg · 24/7';
        const foot = scene.footerText || 'CIERRE AUTOMÁTICO WHATSAPP';
        // Phone chat container frame
        layer(450, 398, 1, 1, () => {
            box(-408, -280, 816, 560, 34, '#081321eb', '#2a4665', 2.5);
            // Header bar
            box(-408, -280, 816, 76, 34, '#0c1f33', null, 0);
            dot(-352, -242, 22, accent + '33');
            dot(-352, -242, 10, accent);
            text(scene.chapterLabel || 'ASISTENTE IA', -312, -248, 25, 420, white, 'left');
            text('en línea • responde al instante', -312, -222, 18, 420, '#34d399', 'left');
            pill(288, -242, 168, 38, '#0b3329', '#22d399', 'IA ACTIVA', '#6ee7b7', 17);
        });
        // Incoming customer bubble (left)
        layer(328 - 44 * (1 - p0), 255, p0, 0.94 + 0.06 * p0, () => {
            box(-255, -52, 510, 104, 24, '#18283f', '#385272', 2);
            text('Cliente', -222, -24, 18, 440, '#94a3b8', 'left');
            text(userMsg, -222, 16, 28, 450, white, 'left');
        });
        // Typing indicator briefly before bot reply pops
        const typingAlpha = p0 > 0.7 && p1 < 0.35 ? 1 - p1 * 2.5 : 0;
        if (typingAlpha > 0.02) {
            layer(610, 388, typingAlpha, 1, () => {
                box(-95, -34, 190, 68, 34, '#0b323d', accent, 2.5);
                for (let k = 0; k < 3; k++) {
                    dot(-34 + k * 34, Math.sin(phase * 9 - k * 0.9) * 8, 9, accent);
                }
            });
        }
        // Outgoing AI instant reply bubble (right) with ✓✓
        layer(548 + 48 * (1 - p1), 418, p1, 0.9 + 0.1 * p1, () => {
            ctx.save();
            ctx.shadowColor = accent + '44';
            ctx.shadowBlur = 24;
            box(-280, -64, 560, 128, 26, '#093132', '#22d399', 3);
            ctx.restore();
            text('NAKKIO AI', -246, -32, 18, 440, '#6ee7b7', 'left');
            text(botMsg, -246, 12, 29, 490, white, 'left');
            // Double checkmarks ✓✓
            stroke([[222, 34], [231, 43], [248, 25]], '#38bdf8', 3.5);
            stroke([[236, 34], [245, 43], [262, 25]], '#38bdf8', 3.5);
        });
        // Instant result chip inside bottom of phone
        layer(450, 588 + 16 * (1 - p2), Math.max(0.2, p2), 0.95 + 0.05 * p2, () => {
            pill(0, 0, 590, 64, '#0c2335', accent + 'aa', resultLabel.toUpperCase(), accent, 24);
        });
        layer(450, 738, Math.max(0.35, p1), 1, () => {
            pill(0, 0, 560, 58, '#091824', '#334155', foot.toUpperCase(), '#cbd5e1', 21);
        });
    }

    // Dynamic AI-choreographed ambient stage layer (aurora, scrolling 3D grid, bokeh, radar pulse, laser horizon)
    const isSaas = typeof currentConfig !== 'undefined' && currentConfig?.motionStyle === 'saas_pro';
    if (isSaas || scene.ambientFx) {
        ctx.save();
        // 1. Drifting bi-tone ambient aurora glow (always subtle, never blocks readability)
        const ax = 450 + Math.sin(phase * 0.85) * 140;
        const ay = 340 + Math.cos(phase * 0.65) * 90;
        const ag = ctx.createRadialGradient(ax, ay, 20, ax, ay, 420);
        ag.addColorStop(0, accent + '2e');
        ag.addColorStop(0.55, accent + '0d');
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ag;
        ctx.fillRect(0, 0, 900, 820);

        if (ambientFx === 'cyber_pulse') {
            for (let k = 0; k < 3; k++) {
                const rp = (phase * 0.45 + k / 3) % 1;
                arc(450, 405, 90 + rp * 340, accent + Math.round((1 - rp) * 62).toString(16).padStart(2, '0'), 2.5);
            }
        } else if (ambientFx === 'bokeh_drift') {
            for (let k = 0; k < 8; k++) {
                const bx = ((k * 147 + phase * (18 + (k % 3) * 8)) % 980) - 40;
                const by = 110 + ((k * 103 + Math.sin(phase * 0.9 + k) * 42) % 620);
                const br = 22 + (k % 4) * 18;
                const bg = ctx.createRadialGradient(bx, by, 2, bx, by, br);
                bg.addColorStop(0, (k % 2 ? '#ffffff' : accent) + '24');
                bg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = bg;
                ctx.beginPath(); ctx.arc(bx, by, br, 0, tau); ctx.fill();
            }
        } else if (ambientFx === 'laser_horizon') {
            const hy = 575;
            const beam = ctx.createLinearGradient(0, hy - 3, 900, hy + 3);
            beam.addColorStop(0, 'rgba(0,0,0,0)');
            beam.addColorStop(0.5, accent + 'cc');
            beam.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = beam;
            ctx.fillRect(0, hy - 2, 900, 4);
            // Traveling horizontal scanline pulse
            const sy = 140 + ((phase * 145) % 440);
            ctx.fillStyle = accent + '1f';
            ctx.fillRect(0, sy, 900, 2);
        }

        // Animated scrolling 3D perspective floor grid (for aurora_grid & laser_horizon)
        if (isSaas && (ambientFx === 'aurora_grid' || ambientFx === 'laser_horizon')) {
            const horizonY = 582;
            ctx.strokeStyle = accent + '26';
            ctx.lineWidth = 1.6;
            for (let i = -8; i <= 8; i++) {
                ctx.beginPath();
                ctx.moveTo(450 + i * 50, horizonY);
                ctx.lineTo(450 + i * 195, 820);
                ctx.stroke();
            }
            const scroll = (phase * 0.55) % 1;
            for (let r = 0; r < 7; r++) {
                const raw = (r + scroll) / 7;
                const t = raw ** 1.85;
                const y = horizonY + t * (820 - horizonY);
                ctx.strokeStyle = accent + Math.round(14 + raw * 38).toString(16).padStart(2, '0');
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(900, y);
                ctx.stroke();
            }
        }

        // Kinetic foreground floating dust / sparks
        const pCount = ambientFx === 'minimal_glow' ? 10 : 22;
        for (let k = 0; k < pCount; k++) {
            const px = ((k * 173 + phase * (16 + (k % 5) * 9)) % 890) + 5;
            const py = ((k * 97 + Math.sin(phase * 1.4 + k) * 34 - phase * (k % 3) * 14) % 780 + 780) % 780 + 20;
            const pr = 1.8 + (k % 3) * 1.4;
            dot(px, py, pr, (k % 3 === 0 ? '#ffffff' : accent) + (k % 2 ? '5e' : '3d'));
        }
        ctx.restore();
    }

    // AI-driven dynamic camera choreography (no more flat frozen canvas!)
    const prog = clamp(time / Math.max(1, duration));
    let push = 1 + 0.055 * ease(prog);
    let camX = 0, camY = 0, camRot = 0;
    if (cameraDrift === 'dolly_out') {
        push = 1.07 - 0.07 * ease(prog);
    } else if (cameraDrift === 'pan_left') {
        push = 1.045;
        camX = (0.5 - prog) * 26 * energy;
    } else if (cameraDrift === 'pan_right') {
        push = 1.045;
        camX = (prog - 0.5) * 26 * energy;
    } else if (cameraDrift === 'float_orbit') {
        push = 1.035 + 0.02 * Math.sin(phase * 1.2);
        camX = Math.sin(phase * 0.9) * 14 * energy;
        camY = Math.cos(phase * 0.75) * 10 * energy;
        camRot = Math.sin(phase * 0.65) * 0.011 * energy;
    }
    if (animStyle === 'orbit_float') {
        camY += Math.sin(phase * 2.1) * 8 * energy;
    } else if (animStyle === 'slide_glide') {
        camX += (1 - ease(time / 480)) * 55;
    } else if (animStyle === 'focus_zoom') {
        push *= 0.92 + 0.08 * easeBack(time / 560);
    }
    ctx.save();
    ctx.translate(450 + camX, 410 + camY);
    if (camRot) ctx.rotate(camRot);
    ctx.scale(push, push);
    ctx.translate(-450, -410);
    {
        const renderers = {
            editorial_metric: metric,
            editorial_steps: steps,
            editorial_flow: flow,
            cinematic_chat: chat,
            editorial_end: end,
            saas_hero_factory: saasHeroFactory,
            saas_compare: saasCompare,
            saas_grid_2x2: saasGrid2x2,
            saas_alert_clones: saasAlertClones,
            saas_stack_badges: saasStackBadges,
            saas_radial_kpi: saasRadialKpi,
            saas_funnel_merge: saasFunnelMerge,
            saas_cloud_toggles: saasCloudToggles,
            saas_hub_fanout: saasHubFanout,
            saas_price_drop: saasPriceDrop,
            saas_chat_demo: saasChatDemo,
            saas_cta_clean: saasCtaClean,
        };
        (renderers[scene.graphicType] || saasHeroFactory)();
    }
    ctx.restore();
    ctx.restore();
}
