import {
  boostText,
  cardNumber,
  FLAT_PARTS,
  PARTS,
  readPack,
  type CardFacts,
  type CardHead,
  type CardPart,
} from "@/lib/arena-cards/pack";

import shader from "./card-shader.glsl?raw";

/**
 * Draws every 3D card with one WebGL context, because browsers allow only a few. Each card on screen copies its picture
 * from here onto its own canvas. The shader traces a clear holder, a label and a foil card in real 3D.
 */
const VERTEX =
  "#version 300 es\nin vec2 p;out vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
const UNIFORMS = ["uRes", "uRot", "uZoom", "uSport", "uLo", "uMid", "uHi", "uMetal"] as const;
const SAMPLERS = ["tTop", "tBg", "tMask", "tBack", "tLab"] as const;
const SPORT_CODE: Record<CardHead["sport"], number> = { football: 0, rugby: 1, basketball: 2 };
const DISPLAY = "800 {}px Montserrat, sans-serif";
const BODY = "700 {}px Inter, sans-serif";

interface Engine {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
}
let engine: Engine | null | undefined;

function build(): Engine | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;
  const compile = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `#version 300 es\n${shader}`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("card shader failed", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  SAMPLERS.forEach((name, i) => gl.uniform1i(gl.getUniformLocation(program, name), i));
  const at = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Engine["at"];
  canvas.addEventListener("webglcontextlost", () => {
    engine = undefined;
  });
  return { canvas, gl, at };
}

function getEngine(): Engine | null {
  if (engine === undefined) engine = build();
  return engine;
}

/** Whether this browser can draw the card with its graphics card. */
export const hasWebGl = () => getEngine() !== null;

/** Words on a card that belong to this copy: its number, its boost and who holds it. */
export interface CardWords {
  made: string;
  of: string;
  /** "Rare football card, 007 of 500" */
  line: string;
  /** Two lines under the plate on the back. */
  note: [string, string];
  label: string;
}

type Draw = (c: CanvasRenderingContext2D) => void;
function text(
  c: CanvasRenderingContext2D,
  words: string,
  x: number,
  y: number,
  font: string,
  size: number,
  fill: string,
  max?: number,
) {
  c.font = font.replace("{}", String(size));
  c.fillStyle = fill;
  c.fillText(words, x, y, max);
}

/** Places on the card, in the units it was designed in: 1260 by 1760, and 1400 by 420 for each label. */
function printing(
  head: CardHead,
  facts: CardFacts,
  words: CardWords,
): Partial<Record<CardPart, Draw>> {
  const boost = boostText(facts.boost);
  const foot = facts.number === null ? words.made : words.of;
  return {
    top: (c) => {
      c.textAlign = "center";
      text(c, boost, 1027, 1540, DISPLAY, 92, "#4ade80");
      c.textAlign = "right";
      c.lineJoin = "round";
      c.lineWidth = 16;
      c.strokeStyle = "rgba(7,16,11,.62)";
      c.font = DISPLAY.replace("{}", "50");
      c.strokeText(foot, 1160, 1712);
      text(c, foot, 1160, 1712, DISPLAY, 50, "#fff");
    },
    // Red is foil. Taking it out under the words keeps them easy to read while the foil moves.
    mask: (c) => {
      c.strokeStyle = "#00f";
      c.lineJoin = "round";
      c.textAlign = "center";
      c.lineWidth = 6;
      c.font = DISPLAY.replace("{}", "92");
      c.strokeText(boost, 1027, 1540);
      text(c, boost, 1027, 1540, DISPLAY, 92, "#00f");
      c.textAlign = "right";
      c.lineWidth = 14;
      c.font = DISPLAY.replace("{}", "50");
      c.strokeText(foot, 1160, 1712);
      text(c, foot, 1160, 1712, DISPLAY, 50, "#00f");
    },
    back: (c) => {
      c.textAlign = "center";
      text(c, words.line, 630, 1044, BODY, 44, head.accent, 690);
      text(c, words.note[0], 630, 1278, BODY, 44, "#fff", 780);
      text(c, words.note[1], 630, 1338, BODY, 44, "#fff", 780);
    },
    label: (c) => {
      c.textAlign = "center";
      const big = facts.number === null ? String(facts.edition) : cardNumber(facts.number);
      text(c, big, 1211, 218, DISPLAY, big.length > 3 ? 104 : 126, "#fff", 270);
      const small = facts.number === null ? words.made : words.of;
      text(c, small.replace(big, "").trim(), 1211, 292, BODY, 56, "#fff", 270);
      text(c, words.label, 700, 420 + 318, BODY, 58, head.accent, 1240);
    },
  };
}

/** The words are drawn once, so the brand's fonts have to be here first. */
const fonts = () =>
  Promise.all([
    document.fonts.load("800 50px Montserrat"),
    document.fonts.load("700 44px Inter"),
  ]).catch(() => undefined);

export interface CardModel {
  head: CardHead;
  textures: WebGLTexture[];
  engine: Engine;
}

/** Unpacks a card file, prints this copy's own words on it and hands it to the graphics card. Null: no 3D here. */
export async function loadModel(
  file: Uint8Array,
  facts: CardFacts,
  words: CardWords,
): Promise<CardModel | null> {
  const e = getEngine();
  if (!e) return null;
  const { head, parts } = readPack(file);
  await fonts();
  const print = printing(head, facts, words);
  const pictures = await Promise.all(
    parts.map((bytes) => createImageBitmap(new Blob([bytes], { type: "image/webp" }))),
  );
  const { gl } = e;
  const smooth = gl.getExtension("EXT_texture_filter_anisotropic");
  const textures = pictures.map((picture, i) => {
    const part = PARTS[i]!;
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    const c = canvas.getContext("2d")!;
    c.drawImage(picture, 0, 0);
    picture.close();
    const scale = canvas.width / (part === "label" ? 1400 : 1260);
    c.scale(scale, scale);
    print[part]?.(c);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (smooth) gl.texParameterf(gl.TEXTURE_2D, smooth.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    canvas.width = 0;
    return texture;
  });
  return { head, textures, engine: e };
}

export function dropModel(model: CardModel) {
  model.textures.forEach((t) => model.engine.gl.deleteTexture(t));
}

/** One picture of the card, turned by rx and ry radians, onto a canvas of any size. False once the 3D context is lost. */
export function drawModel(
  model: CardModel,
  to: HTMLCanvasElement,
  rx: number,
  ry: number,
): boolean {
  if (engine !== model.engine) return false;
  const { gl, canvas, at } = model.engine;
  const { width: w, height: h } = to;
  if (!w || !h) return true;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  model.textures.forEach((t, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
  });
  gl.uniform2f(at.uRes, w, h);
  gl.uniform2f(at.uRot, rx, ry);
  gl.uniform1f(at.uZoom, Math.min(0.93, (0.93 * (w / h)) / 0.7));
  gl.uniform1f(at.uSport, SPORT_CODE[model.head.sport]);
  gl.uniform3fv(at.uLo, model.head.lo);
  gl.uniform3fv(at.uMid, model.head.mid);
  gl.uniform3fv(at.uHi, model.head.hi);
  gl.uniform3fv(at.uMetal, model.head.metal);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const c = to.getContext("2d");
  c?.clearRect(0, 0, w, h);
  c?.drawImage(canvas, 0, 0);
  return true;
}

/**
 * The holder seen straight on, for a browser that has no WebGL: front and back, each in two lights, with this copy's own
 * words printed on them. The page turns these two sides in 3D with CSS.
 */
export async function loadSides(
  file: Uint8Array,
  facts: CardFacts,
  words: CardWords,
): Promise<HTMLCanvasElement[]> {
  const { head, parts } = readPack(file, FLAT_PARTS.length);
  await fonts();
  const print = printing(head, facts, words);
  return Promise.all(
    parts.map(async (bytes, i) => {
      const picture = await createImageBitmap(new Blob([bytes], { type: "image/webp" }));
      const canvas = document.createElement("canvas");
      const w = (canvas.width = picture.width);
      const h = (canvas.height = picture.height);
      const c = canvas.getContext("2d")!;
      c.drawImage(picture, 0, 0);
      picture.close();
      // Millimetres on the card to pixels here. The card lies a little deeper than the face of the holder.
      const mm = (w / 2 / 41) * 0.9903;
      const front = i < 2;
      const place = (left: number, top: number, unit: number, up = 0) =>
        c.setTransform(
          mm * unit,
          0,
          0,
          mm * unit,
          w / 2 + left * mm,
          h / 2 - top * mm - up * mm * unit,
        );
      place(-31.5, 30.8, 63 / 1260);
      print[front ? "top" : "back"]?.(c);
      // Both labels are printed in one go; only the one on this side may show.
      place(-35, 59.1, 70 / 1400, front ? 0 : 420);
      c.beginPath();
      c.rect(0, front ? 0 : 420, 1400, 420);
      c.clip();
      print.label?.(c);
      return canvas;
    }),
  );
}
