const NS = "http://www.w3.org/2000/svg";
const svgNode = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};
const findSVG = (n) =>
  n?.tagName?.toLowerCase() === "svg"
    ? n
    : [...((n?.shadowRoot || n)?.children || [])].map(findSVG).find(Boolean);
export function flattenSVG(svg) {
  const clone = svg.cloneNode(true),
    src = [svg, ...svg.querySelectorAll("*")],
    dst = [clone, ...clone.querySelectorAll("*")];
  const properties = [
    "fill",
    "fill-opacity",
    "stroke",
    "stroke-width",
    "stroke-opacity",
    "stroke-linecap",
    "stroke-linejoin",
    "opacity",
    "font-family",
    "font-size",
    "font-weight",
    "text-anchor",
    "dominant-baseline",
    "visibility",
    "display",
    "color",
  ];
  src.forEach((e, i) => {
    const style = getComputedStyle(e);
    dst[i].removeAttribute("style");
    for (const key of properties)
      dst[i].style.setProperty(key, style.getPropertyValue(key));
  });
  return clone;
}

// Flatten only the current board. Multiple Studio slides often use identical
// part IDs and the world transform is the editor's zoom, not the drawing scale.
export function circuitSVG(host) {
  const scene = svgNode('svg');
  const bounds = host.canvas.rectangles(true);
  for (const part of host.diagram.parts) {
    const element = host.elements.get(part.id);
    const body = element?.closest('.part-body');
    const original = findSVG(body);
    if (!original) continue;
    const style = getComputedStyle(body);
    const [x, y] = style.transformOrigin.split(' ').map(parseFloat);
    const matrix = style.transform === 'none' ? '' : style.transform;
    const group = svgNode('g', {
      transform: 'translate(' + part.left + ',' + part.top + ') translate(' + x + ',' + y + ') ' +
        matrix + ' translate(' + -x + ',' + -y + ')',
      opacity: style.opacity
    });
    const image = flattenSVG(original);
    image.setAttribute('width', body.offsetWidth);
    image.setAttribute('height', body.offsetHeight);
    group.append(image);
    const canvas = element.shadowRoot?.querySelector('canvas');
    if (canvas) group.append(svgNode('image', {
      href: canvas.toDataURL(), x: canvas.offsetLeft, y: canvas.offsetTop,
      width: canvas.offsetWidth, height: canvas.offsetHeight
    }));
    scene.append(group);
  }
  for (const layer of [host.wires, host.attachments.layer, host.mechanisms.layer]) {
    if (!layer.childElementCount) continue;
    const box = layer.getBBox();
    bounds.push({ x: box.x, y: box.y, w: box.width, h: box.height });
    for (const child of layer.children) {
      if (layer === host.wires && !child.matches('defs, .wire-line, .terminal.connected')) continue;
      scene.append(flattenSVG(child));
    }
  }
  if (!bounds.length) throw Error('Add parts before exporting a diagram.');
  const left = Math.floor(Math.min(...bounds.map(r => r.x))) - 22;
  const top = Math.floor(Math.min(...bounds.map(r => r.y))) - 22;
  const width = Math.ceil(Math.max(...bounds.map(r => r.x + r.w))) + 22 - left;
  const height = Math.ceil(Math.max(...bounds.map(r => r.y + r.h))) + 22 - top;
  scene.setAttribute('width', width);
  scene.setAttribute('height', height);
  scene.setAttribute('viewBox', [left, top, width, height].join(' '));
  scene.prepend(svgNode('rect', { x: left, y: top, width, height, fill: getComputedStyle(host.stage).backgroundColor }));
  return { svg: new XMLSerializer().serializeToString(scene), width, height };
}

export async function circuitPNG({ svg, width, height }) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(2, 4096 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    if (!blob) throw Error('Could not render the circuit image.');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
