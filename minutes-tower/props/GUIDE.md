# Prop drawings: style guide

The residents of the Tower of Minutes are paper-theatre figures: flat cut-outs, warm light, seen
through a window at a size of a few centimetres on a phone. Each one has an object. These drawings
are the objects. They must look as if one illustrator cut them all from the same painted paper.

## Look
* Flat gouache cut-outs. Big confident shapes first, then two to eight smaller ones. 5 to 16 shapes.
* No outlines. Edges come from colour against colour. Thin strokes only for things that are thin
  (string, wire, spokes, whiskers), never thinner than 3 units.
* One light, from the upper left. Each main form gets one darker plane on its lower right and, if it
  helps, one lighter edge on its upper left. That is all the shading there is.
* Round, slightly wonky, warm. Curves (C, S, Q, A), not only rectangles. True proportions, and the one
  detail that makes the thing itself: the bird in the cuckoo clock, the drip on the bucket.
* Animals have character: a pose, a look, dot eyes. Not cute mascots, more like dignified neighbours.
* It must be recognised in half a second at 90 pixels.
* No letters, digits or writing anywhere (use dashes or dots for text on paper), no faces on things
  that have none, no human hands.

## Palette (only these colours, exactly)
ink #2b2a3a, night #3d4a6b, sea #2f7f86, sky #8cc7d6, ice #d6ecec, leaf #6da35c, moss #3c6b4a,
lemon #f6d55f, honey #e5a13a, orange #e37b40, tomato #d3493f, rose #ea9ba0, plum #7d3f63, lilac #a99bd0,
wood #ab7145, cocoa #6b4230, sand #ecd3a6, cream #fbf0da, white #fffaf0, steel #9aa6b2, slate #5f6d7e

`opacity` is allowed for glass (about 0.35) and for one soft shadow (ink at 0.15).

## File
`props/svg/<id>.svg`, one root <svg> with xmlns, viewBox and, for hand props, data-grip.
Allowed elements: path, circle, ellipse, rect (rx allowed), line, polyline, polygon.
Allowed attributes: geometry, fill, stroke, stroke-width, stroke-linecap, stroke-linejoin, opacity.
No g, transform, style, class, defs, gradient, filter, clip, mask, text, image. Numbers with at most one decimal.

The `place` of each prop is in props/props.json:
* table: viewBox "0 0 200 200". Stands on the line y=192, centred on x=100. A human head is about 110
  units tall at this scale. Keep relative size believable, but nothing smaller than 85 units across.
* hand: viewBox "0 0 200 200". Drawn as held up in front of the chest, centred. Add
  data-grip="x,y" for one hand or data-grip="x,y x,y" for two: the points on the object where the
  resident's hands sit (a hand is a circle of about 30 units, drawn on top of the object there), so
  choose points that do not hide the important part.
* hang: viewBox "0 0 200 200". Hangs from the top edge at x=100, on a string or hook that starts at y=0.
* wall: viewBox "0 0 200 200", centred, as hung on a wall.
* air: viewBox "0 0 200 200", centred. A balloon or kite includes its string, leaving at the bottom.
* floor: viewBox "0 0 200 380". Stands on the line y=376, for things as tall as a person.
* over: viewBox "0 0 300 300". Held above the head: the handle ends at x=150, y=290, with data-grip there.

## Check and look
    python3 tools/check_props.py id1 id2 ...
    node tools/props_sheet.mjs id1 id2 ...      # prints the path of a contact sheet PNG
Open the sheet with the Read tool. Every prop is shown large, then at phone size on a light and on a
dark wall, beside a head for scale. Redraw whatever looks clumsy, generic or unlike the rest.
