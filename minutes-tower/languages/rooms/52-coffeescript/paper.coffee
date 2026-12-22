# Coffee beans, tumbled left and right, roasted by comprehensions.

SIZE = 24

beans = [
  { at: [5.5, 5.5],   tilt: 35 }
  { at: [17.5, 17.5], tilt: -35 }
]
crumbs = [[17, 5], [5, 17]]

# the nearest copy on a wrapping wall
wrap = (d) -> d - SIZE * Math.round d / SIZE

roast = (x, y, {at: [cx, cy], tilt}) ->
  [dx, dy] = [wrap(x - cx), wrap(y - cy)]
  turn = tilt * Math.PI / 180
  along  = dx * Math.sin(turn) - dy * Math.cos(turn)
  across = dx * Math.cos(turn) + dy * Math.sin(turn)
  r = (along / 6.0) ** 2 + (across / 4.3) ** 2
  crease = 1.15 * Math.sin along * Math.PI / 4.6
  switch
    when r > 1 then null
    when Math.abs(across - crease) < .62 and Math.abs(along) < 4.8 then 0
    when across - crease > 1.9 then 2
    else 1

crumb = (x, y) ->
  for [cx, cy] in crumbs
    d = Math.abs(x - cx) + Math.abs(y - cy)
    return (if d is 0 then 3 else 2) if d <= 1
  0

cell = (x, y) ->
  (ink for bean in beans when (ink = roast x, y, bean)?)[0] ? crumb x, y

console.log (cell x, y for x in [0...SIZE]).join '' for y in [0...SIZE]
