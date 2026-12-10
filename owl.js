// Owly — original mascot, drawn entirely in SVG so it can be re-dressed and exported.
(function () {
  const INK = '#120e2e';

  const ACCESSORIES = {
    none: () => '',
    glasses: () => `
      <g fill="none" stroke="${INK}" stroke-width="9">
        <circle cx="150" cy="178" r="52"/><circle cx="250" cy="178" r="52"/>
        <path d="M198 172 Q200 164 202 172" stroke-linecap="round"/>
        <path d="M98 170 L74 160 M302 170 L326 160" stroke-linecap="round"/>
      </g>
      <path d="M118 150 Q132 138 150 138" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>`,
    cap: () => `
      <g stroke="${INK}" stroke-width="8" stroke-linejoin="round">
        <path d="M130 92 Q200 70 270 92 L262 126 Q200 110 138 126Z" fill="#2a2170"/>
        <path d="M80 78 L200 36 L320 78 L200 118Z" fill="#3b2f9a"/>
      </g>
      <path d="M200 78 Q270 86 292 104 L298 150" fill="none" stroke="#ffd36e" stroke-width="7" stroke-linecap="round"/>
      <circle cx="298" cy="158" r="12" fill="#ffd36e" stroke="${INK}" stroke-width="5"/>`,
    headphones: () => `
      <path d="M82 190 C70 80 330 80 318 190" fill="none" stroke="${INK}" stroke-width="22" stroke-linecap="round"/>
      <path d="M82 190 C70 80 330 80 318 190" fill="none" stroke="#ff8fb1" stroke-width="10" stroke-linecap="round"/>
      <g stroke="${INK}" stroke-width="7"><rect x="54" y="170" width="44" height="76" rx="20" fill="#ff8fb1"/><rect x="302" y="170" width="44" height="76" rx="20" fill="#ff8fb1"/></g>`,
    crown: () => `
      <path d="M140 96 L130 40 L170 70 L200 26 L230 70 L270 40 L260 96Z" fill="#ffd36e" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
      <circle cx="200" cy="74" r="9" fill="#ff8fb1" stroke="${INK}" stroke-width="4"/>`,
    scarf: () => `
      <g stroke="${INK}" stroke-width="8" stroke-linejoin="round">
        <path d="M100 250 Q200 290 300 250 L304 282 Q200 324 96 282Z" fill="#ff6f6f"/>
        <path d="M232 282 L250 362 L284 352 L262 274Z" fill="#ff6f6f"/>
      </g>
      <path d="M130 270 L136 296 M170 280 L174 306 M244 300 L270 292 M250 326 L276 318" stroke="#ffd0c4" stroke-width="7" stroke-linecap="round"/>`,
    astronaut: () => `
      <circle cx="200" cy="200" r="182" fill="#bfe6ff" fill-opacity=".22" stroke="${INK}" stroke-width="10"/>
      <circle cx="200" cy="200" r="182" fill="none" stroke="#fff" stroke-width="5" opacity=".8" stroke-dasharray="90 900" stroke-dashoffset="-560"/>
      <path d="M64 330 Q200 396 336 330" fill="none" stroke="#dfe4f2" stroke-width="26" stroke-linecap="round"/>
      <path d="M64 330 Q200 396 336 330" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" opacity=".5"/>`
  };

  function owlSVG(opts = {}) {
    const body = opts.body || '#6c5ce7';
    const belly = opts.belly || '#fff1cf';
    const acc = opts.acc || 'none';
    const bg = opts.bg && opts.bg !== 'transparent' ? opts.bg : null;
    const back = !!opts.back;
    const cls = opts.cls || '';
    const dark = shade(body, -0.28);

    if (back) {
      return `<svg class="owl ${cls}" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <g stroke="${INK}" stroke-width="9" stroke-linejoin="round">
          <path d="M120 118 L102 50 L166 98Z M280 118 L298 50 L234 98Z" fill="${body}"/>
          <path d="M200 70 C300 70 330 150 330 230 C330 320 275 370 200 370 C125 370 70 320 70 230 C70 150 100 70 200 70Z" fill="${body}"/>
          <path d="M84 214 C60 250 66 310 104 334 M316 214 C340 250 334 310 296 334" fill="none"/>
          <path d="M178 352 L200 388 L222 352Z" fill="${dark}"/>
        </g>
      </svg>`;
    }

    return `<svg class="owl ${cls}" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Owly${acc !== 'none' ? ' with ' + acc : ''}">
      ${bg ? `<rect width="400" height="400" fill="${bg}"/>` : ''}
      <g class="owl-body">
        <g stroke="${INK}" stroke-width="9" stroke-linejoin="round">
          <path class="tuft" d="M120 118 L102 50 L166 98Z M280 118 L298 50 L234 98Z" fill="${body}"/>
          <path d="M200 70 C300 70 330 150 330 230 C330 320 275 370 200 370 C125 370 70 320 70 230 C70 150 100 70 200 70Z" fill="${body}"/>
          <path d="M200 214 C258 214 282 262 278 304 C272 346 242 360 200 360 C158 360 128 346 122 304 C118 262 142 214 200 214Z" fill="${belly}"/>
          <path class="wing wing-l" d="M84 214 C52 246 56 316 102 336 C110 292 108 250 84 214Z" fill="${dark}"/>
          <path class="wing wing-r" d="M316 214 C348 246 344 316 298 336 C290 292 292 250 316 214Z" fill="${dark}"/>
        </g>
        <g fill="none" stroke="${shade(belly, -0.25)}" stroke-width="6" stroke-linecap="round">
          <path d="M170 262 q10 10 20 0 M210 262 q10 10 20 0 M150 296 q10 10 20 0 M190 296 q10 10 20 0 M230 296 q10 10 20 0 M175 328 q10 10 20 0 M215 328 q10 10 20 0"/>
        </g>
        <g class="eyes" stroke="${INK}" stroke-width="8">
          <circle cx="150" cy="178" r="46" fill="#fff"/>
          <circle cx="250" cy="178" r="46" fill="#fff"/>
          <g class="pupils" stroke="none">
            <g class="pupil-l"><circle cx="150" cy="180" r="28" fill="#ffb43b"/><circle cx="150" cy="180" r="15" fill="${INK}"/><circle cx="141" cy="171" r="6" fill="#fff"/></g>
            <g class="pupil-r"><circle cx="250" cy="180" r="28" fill="#ffb43b"/><circle cx="250" cy="180" r="15" fill="${INK}"/><circle cx="241" cy="171" r="6" fill="#fff"/></g>
          </g>
          ${opts.noLids ? '' : `<g class="lids" fill="${body}" stroke="${INK}">
            <circle class="lid" cx="150" cy="178" r="46"/>
            <circle class="lid" cx="250" cy="178" r="46"/>
          </g>`}
        </g>
        <path class="beak" d="M184 214 Q200 206 216 214 L200 244Z" fill="#ffb43b" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <g fill="#ffb43b" stroke="${INK}" stroke-width="6" stroke-linejoin="round">
          <path d="M158 362 q6 20 14 0 q6 20 14 0 q-14 -12 -28 0Z"/>
          <path d="M214 362 q6 20 14 0 q6 20 14 0 q-14 -12 -28 0Z"/>
        </g>
        <g class="acc">${(ACCESSORIES[acc] || ACCESSORIES.none)()}</g>
      </g>
    </svg>`;
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = c => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
    return '#' + [f(r), f(g), f(b)].map(c => c.toString(16).padStart(2, '0')).join('');
  }

  window.Owl = { svg: owlSVG, accessories: Object.keys(ACCESSORIES) };
})();
