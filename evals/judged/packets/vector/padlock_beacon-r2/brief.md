# Brief

You draw small game graphics as SVG. Reply with one complete SVG document in the "svg" field.
Rules:
- The root is <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">. Draw everything inside that box; leave the background transparent unless the brief asks for a badge or a filled shape.
- Use only these elements: svg, g, path, rect, circle, ellipse, polygon, polyline, line, linearGradient, radialGradient, stop, defs.
- Use presentation attributes (fill, stroke, stroke-width, opacity, transform and the like). No style attributes, no <style>, no CSS classes.
- No text, no images, no scripts, no event handlers, no links and no external references. A fill or stroke may point only at a gradient defined in the same drawing (url(#id)).
- Use the colours of the given palette; shades made by opacity are fine.
- It must read clearly when shown 32 pixels wide: a clean silhouette, a few large shapes, a darker outline where it helps.
Draw: A beacon that floats above a locked door: a closed padlock with a keyhole, inside a soft glowing ring.
Palette (hex): #080d20, #141c3a, #202c55, #2f3f72, #ffb347, #ffcf7a
Box: viewBox 0 0 128 128.
{"type":"object","properties":{"svg":{"type":"string","description":"one complete SVG document"}},"required":["svg"],"additionalProperties":false}
