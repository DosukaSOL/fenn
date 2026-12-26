/*
 * Fenn: a hand-rigged SVG puppet.
 *
 * One file is the whole character, shared by the desktop app and the website.
 * Call Fenn.mount(element) and then set a mood; fenn-character.css animates it.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Fenn = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MOODS = ['idle', 'scan', 'found', 'danger', 'sleep', 'happy'];

  const EAR_TIP = 'M84 167C112 170 140 147 168 132C148 116 126 103 110 101C94 101 84 118 84 160Z';
  const EAR_INNER = 'M102 166C113 163 124 157 134 150C158 182 176 220 187 244L164 283C124 262 105 222 102 166Z';
  const EAR_DEEP = 'M169 207C151 208 146 226 150 244C154 262 160 272 165 280L187 244C181 228 176 217 169 207Z';

  const SVG = `
<svg class="fenn" viewBox="56 74 492 446" role="img" aria-label="Fenn, a small fennec fox with very large ears" xmlns="http://www.w3.org/2000/svg">
  <ellipse class="fenn-shadow" cx="332" cy="496" rx="156" ry="12"/>
  <g class="fenn-all">
    <g class="fenn-tail">
      <path class="sand line" d="M388 430C406 416 402 395 412 370C426 332 470 312 500 313C522 314 529 326 524 337C520 348 523 358 524 372C527 400 522 430 500 456C478 484 440 492 388 484Z"/>
      <path class="shade" d="M396 432C412 435 425 446 429 455C468 450 497 420 498 384C506 393 512 400 523 399C518 432 500 480 438 486L396 482Z"/>
      <path class="ink" d="M419 358C430 366 440 356 448 361C458 366 456 379 470 380C480 380 488 373 498 382C506 392 508 401 525 399L524 337C529 326 522 314 500 313C470 312 436 326 419 358Z"/>
    </g>
    <g class="fenn-sound" aria-hidden="true">
      <path d="M62 132C55 148 55 166 60 182"/>
      <path d="M502 132C509 148 509 166 504 182"/>
    </g>
    <g class="fenn-ear fenn-ear-l">
      <path class="sand" d="M153 302C128 290 108 268 97 237L112 224L90 212C86 197 84 180 84 160C84 118 94 101 110 101C150 104 214 152 254 207L262 262L200 310Z"/>
      <path class="shade" d="M168 132C204 160 238 186 254 207L228 216C213 182 197 152 168 132Z"/>
      <path class="coral" d="${EAR_INNER}"/><path class="coral-deep" d="${EAR_DEEP}"/>
      <path class="ink" d="${EAR_TIP}"/>
      <path class="line" d="M153 302C128 290 108 268 97 237L112 224L90 212C86 197 84 180 84 160C84 118 94 101 110 101C150 104 214 152 254 207L264 226"/>
    </g>
    <g class="fenn-ear fenn-ear-r"><g transform="translate(562 0) scale(-1 1)">
      <path class="sand" d="M153 302C112 282 84 232 84 160C84 118 94 101 110 101C150 104 214 152 254 207L262 262L200 310Z"/>
      <path class="cream" d="M168 132C204 160 238 186 254 207L244 214C224 182 197 154 168 132Z"/>
      <path class="coral" d="${EAR_INNER}"/><path class="coral-deep" d="${EAR_DEEP}"/>
      <path class="ink" d="${EAR_TIP}"/>
      <path class="line" d="M153 302C112 282 84 232 84 160C84 118 94 101 110 101C150 104 214 152 254 207L264 226"/>
    </g></g>
    <g class="fenn-body">
      <path class="sand line" d="M224 378C218 415 220 445 224 464C210 465 206 474 206 483C206 492 212 495 224 495L254 495C264 499 290 499 300 495L372 493C390 492 396 478 396 455C396 425 375 395 338 378Z"/>
      <path class="shade" d="M388 470C388 440 380 424 372 412C384 432 376 470 356 489L372 489C382 488 387 482 388 470Z"/>
      <path class="shade" d="M227 384L340 384L356 397C324 395 304 401 286 405C262 412 240 408 223 401Z"/>
      <path class="cream" d="M231 404C248 411 266 411 286 407C278 420 272 434 270 449C256 446 241 438 240 424C230 425 227 414 231 404Z"/>
      <path class="shade-deep" d="M254 446L269 450L263 468L259 468Z"/>
      <path class="detail" d="M251 442L258 470M275 433L266 466M316 440L302 484M346 430C326 432 318 448 318 467"/>
      <path class="sand line" d="M286 471C270 462 254 466 253 482C253 494 264 497 276 497C290 497 298 494 301 488"/>
      <path class="line thin" d="M240 468C233 464 224 463 217 465M340 473C322 463 305 470 304 484C304 490 307 493 313 494"/>
      <path class="detail toes" d="M219 479C216 484 217 489 220 491M232 480C231 485 233 489 236 491M264 482C261 487 262 492 266 494M279 483C278 488 279 492 282 494M315 482C312 486 313 490 316 492M328 483C327 487 328 490 331 492"/>
    </g>
    <g class="fenn-head">
      <path class="sand" d="M232 212L330 212L330 240L232 240Z"/>
      <path class="sand" d="M160 305C146 312 142 324 142 336C144 368 196 391 276 391C356 391 406 364 408 334C408 320 400 310 389 301C386 272 376 256 362 247C346 222 320 206 276 206C236 206 205 222 190 243C172 258 164 280 160 305Z"/>
      <path class="cream" d="M147 341C153 335 160 340 164 339C168 326 188 327 191 345L222 352C232 336 246 333 258 333C274 333 285 341 293 353L338 346C342 327 364 326 373 340C384 337 392 342 396 353C376 374 330 388 270 388C208 388 158 372 147 341Z"/>
      <path class="line" d="M160 305C146 312 142 324 142 336C144 364 188 385 241 388"/>
      <path class="line" d="M389 301C400 310 408 320 408 334C404 362 372 380 315 385"/>
      <path class="line thin" d="M189 244C174 258 163 282 160 305"/>
      <path class="line" d="M221 219C240 204 275 205 304 208"/>
      <g class="fenn-face">
        <g class="fenn-eyes eye-flat">
          <g class="fenn-pupils">
            <path class="ink" d="M197 305C195 328 203 337 215 337C227 337 234 326 232 306Z"/>
            <path class="ink" d="M296 306C294 326 302 337 315 337C328 337 336 324 334 304Z"/>
          </g>
          <path class="lid" d="M187 304L233 307M293 307L345 304"/>
        </g>
        <g class="fenn-eyes eye-open">
          <ellipse class="ink" cx="214" cy="314" rx="19" ry="24"/><ellipse class="ink" cx="315" cy="314" rx="19" ry="24"/>
          <circle class="cream" cx="221" cy="304" r="6"/><circle class="cream" cx="322" cy="304" r="6"/>
        </g>
        <g class="fenn-eyes eye-shut"><path class="lid" d="M194 316C204 326 224 326 234 316M295 316C305 326 325 326 335 316"/></g>
        <g class="fenn-eyes eye-smile"><path class="lid" d="M194 322C202 304 226 304 234 322M295 322C303 304 327 304 335 322"/></g>
        <g class="fenn-eyes eye-worry">
          <ellipse class="cream ringed" cx="214" cy="315" rx="20" ry="21"/><ellipse class="cream ringed" cx="315" cy="315" rx="20" ry="21"/>
          <circle class="ink" cx="217" cy="317" r="7"/><circle class="ink" cx="312" cy="317" r="7"/>
          <path class="brow" d="M192 288L226 278M337 288L303 278"/>
        </g>
        <path class="ink fenn-nose" d="M240 345C240 337 248 338 255 338C264 338 270 338 270 345C268 352 262 357 255 358C248 357 242 352 240 345Z"/>
        <path class="mouth mouth-flat" d="M255 357V365M245 367C251 365 260 365 267 367"/>
        <path class="mouth mouth-smile" d="M255 357V363M239 361C243 373 253 371 255 363C257 371 268 373 272 361"/>
        <path class="mouth mouth-wobble" d="M255 357V363M239 371C243 364 249 364 253 369C257 374 264 373 271 366"/>
        <ellipse class="ink mouth-o" cx="255" cy="369" rx="6" ry="6.5"/>
      </g>
    </g>
    <g class="fenn-zzz" aria-hidden="true"><path d="M268 168H288L268 190H288"/><path d="M296 132H311L296 149H311"/><path d="M320 102H331L320 115H331"/></g>
  </g>
</svg>`;

  function mount(el, mood) {
    el.innerHTML = SVG; // constant markup defined above, never user input
    const svg = el.querySelector('svg');
    setMood(svg, mood || 'idle');
    return svg;
  }

  function setMood(svg, mood) {
    svg.setAttribute('data-mood', MOODS.includes(mood) ? mood : 'idle');
  }

  return { SVG, MOODS, mount, setMood };
});
