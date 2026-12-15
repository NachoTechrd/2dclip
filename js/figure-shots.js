const FIGURE_SHOTS = {
    figure_lift: 'Personaje · Levantar el brazo',
    figure_press: 'Personaje · Presionar el marco',
    figure_release: 'Personaje · Soltar la presión',
    figure_signal: 'Personaje · Señal al hombro',
};

function buildFigureShot(type) {
    const nerve = type === 'figure_signal';
    const arm = (side, x, mirror = 1) => `
        <g transform="translate(${x} 255)">
            <g class="figure-arm figure-arm-${side}">
                <g transform="scale(${mirror} 1)">
                    <path d="M2 8 Q5 28 3 52" class="figure-skin" stroke-width="19"/>
                    <path d="M-9-6Q7-13 14 0L15 22Q4 29-9 24L-11 7Z" fill="url(#figure-fabric)"/>
                    <g transform="translate(3 51)">
                        <g class="figure-forearm">
                            <path d="M0 0Q3 25 0 48" class="figure-skin" stroke-width="15"/>
                            <path d="M-7 45Q-12 56-7 64Q-2 71 4 66Q12 58 6 47Z" fill="url(#figure-skin)"/>
                            <path d="M-2 55-2 64M3 55 2 64" stroke="#935e4d" stroke-width="1" opacity=".65"/>
                            ${nerve && side === 'right' ? '<path class="figure-nerve" d="M0 0Q4 19 0 49"/>' : ''}
                        </g>
                    </g>
                    ${nerve && side === 'right' ? '<path class="figure-nerve" d="M0 0Q5 20 3 51"/><circle class="figure-joint" cx="3" cy="51" r="3"/>' : ''}
                </g>
            </g>
        </g>`;

    return `
    <svg class="figure-shot ${type}" viewBox="0 0 360 640" aria-hidden="true">
        <defs>
            <linearGradient id="figure-room" x2="0" y2="100%"><stop stop-color="#172d2b"/><stop offset=".7" stop-color="#325950"/><stop offset="1" stop-color="#142822"/></linearGradient>
            <linearGradient id="figure-light" x2="48%" y2="100%"><stop stop-color="#6d4d39"/><stop offset=".57" stop-color="#b7835e"/><stop offset="1" stop-color="#e5b47e"/></linearGradient>
            <linearGradient id="figure-floor" x2="0" y2="100%"><stop stop-color="#827458"/><stop offset="1" stop-color="#2d352d"/></linearGradient>
            <linearGradient id="figure-wood"><stop stop-color="#46312d"/><stop offset=".38" stop-color="#8a654b"/><stop offset=".67" stop-color="#a8825f"/><stop offset="1" stop-color="#634335"/></linearGradient>
            <linearGradient id="figure-skin"><stop stop-color="#9a5144"/><stop offset=".42" stop-color="#d28869"/><stop offset=".76" stop-color="#edaa84"/><stop offset="1" stop-color="#b86f58"/></linearGradient>
            <linearGradient id="figure-fabric"><stop stop-color="#362846"/><stop offset=".51" stop-color="#705580"/><stop offset=".84" stop-color="#90709d"/><stop offset="1" stop-color="#624774"/></linearGradient>
            <linearGradient id="figure-pants"><stop stop-color="#293941"/><stop offset=".62" stop-color="#536863"/><stop offset="1" stop-color="#354950"/></linearGradient>
            <radialGradient id="figure-vignette"><stop offset=".41" stop-color="#051013" stop-opacity="0"/><stop offset="1" stop-color="#051013" stop-opacity=".48"/></radialGradient>
        </defs>
        <rect width="360" height="640" fill="#162c29"/>
        <g class="figure-camera">
            <path d="M-80-100H440V530H-80Z" fill="url(#figure-room)"/>
            <path d="M-80 512H440V745H-80Z" fill="url(#figure-floor)"/>
            <path d="M109 498-54 715M146 498 74 715M180 498V715M214 498 285 715M248 498 416 715M-60 567H420M-60 623H420" stroke="#262b25" opacity=".38" fill="none"/>
            <path d="M-70 506H430V521H-70Z" fill="#102420" opacity=".64"/>
            <path d="M94 159H267V510H94Z" fill="url(#figure-light)"/>
            <path d="M206 163H267V511L227 508 205 474ZM95 449 225 421 261 509H96Z" fill="#3f2c28" opacity=".35"/>
            <path d="M120 513H257L322 579 203 625 110 569Z" fill="#f1bc7e" opacity=".24"/>
            <path d="M77 513V142H284V513" stroke="#101e1c" stroke-width="6" fill="none" opacity=".57"/>
            <path d="M82 513V146H279V513H266V160H94V513Z" fill="url(#figure-wood)"/>
            <path d="M86 510V151H275M98 166H262V505" stroke="#d2a57c" stroke-opacity=".7" fill="none"/>
            <path d="M95 161 104 172V502L95 512ZM266 161 252 172V502L266 512Z" fill="#392a23" opacity=".66"/>
            <ellipse cx="180" cy="537" rx="64" ry="10" fill="#17221a" opacity=".57"/>

            <g class="figure-subject">
                <path d="M153 349Q177 341 207 350L211 418 206 516 188 520 179 421 171 520 151 516 148 418Z" fill="url(#figure-pants)"/>
                <path d="M180 369V410M157 385 159 504M200 387 198 501" fill="none" stroke="#a6b4a3" stroke-width="1.5" opacity=".46"/>
                <path d="M151 508 172 510V533Q156 542 135 535L136 528Q144 520 150 518ZM188 510 205 508 212 519Q222 522 226 530L223 536Q204 542 188 533Z" fill="#e8d4b9"/>
                <path d="M137 534Q153 537 171 532M189 532Q204 539 224 534" fill="none" stroke="#745a49" stroke-width="2.4"/>
                <path d="M169 217H192L194 247H166Z" fill="url(#figure-skin)"/>
                <path d="M145 246 161 236Q180 252 198 237L215 245 210 294Q208 319 213 351 180 367 147 352 153 318 150 295Z" fill="url(#figure-fabric)"/>
                <path d="M161 238Q180 255 198 239M155 306Q167 319 159 345M207 347Q194 354 169 351" fill="none" stroke="#d2aad2" stroke-width="1.5" opacity=".45"/>
                ${arm('left', 144)}
                ${arm('right', 216, -1)}
                <path d="M153 212Q141 201 145 182Q146 167 156 160Q151 151 163 142Q179 133 189 145Q194 150 192 157Q213 164 215 182Q215 203 205 211Z" fill="#262025"/>
                <path d="M154 192Q146 185 148 198Q151 207 157 206M203 191Q212 185 211 198Q208 207 203 206" fill="url(#figure-skin)"/>
                <path d="M155 181Q161 161 179 161Q199 161 205 181L204 200Q202 213 191 224 180 230 169 224Q156 215 155 199Z" fill="url(#figure-skin)"/>
                <path d="M152 191Q142 176 159 162Q173 148 192 156Q211 163 208 191Q205 184 197 179Q184 178 175 167Q169 179 154 186Z" fill="#33262a"/>
                <path d="M157 169Q174 154 187 160M166 148Q176 141 184 148" stroke="#925e55" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55"/>
                <path d="M162 191Q168 188 173 191M188 191Q194 188 200 191M166 197Q169 195 172 197M189 197Q192 195 196 197M181 198 178 205 182 206M174 213Q180 217 187 212" stroke="#663a38" stroke-width="1.45" fill="none" stroke-linecap="round"/>
                <circle cx="153" cy="206" r="2" fill="#f5c487"/><circle cx="206" cy="206" r="2" fill="#f5c487"/>
                ${nerve ? '<path class="figure-nerve" d="M179 185Q181 208 179 229Q187 248 216 255"/><circle class="figure-joint" cx="179" cy="185" r="4"/><circle class="figure-joint" cx="216" cy="255" r="4"/>' : ''}
            </g>
            ${type === 'figure_press' ? '<path class="figure-contact" d="M91 344v28M269 344v28M76 347l-7 8m7 12-7-8m215-12 7 8m-7 12 7-8"/>' : ''}
        </g>
        <rect width="360" height="640" fill="url(#figure-vignette)" pointer-events="none"/>
    </svg>`;
}
