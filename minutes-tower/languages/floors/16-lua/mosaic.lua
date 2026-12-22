-- Lua means moon in Portuguese. Sixty nights, one between every two windows: the moon fills and
-- empties twice on its way round the tower, above the sea of Rio de Janeiro, where Lua was born.
local WIDTH, HEIGHT, MONTH = 960, 24, 30

-- A tile nobody painted answers 0, the colour of the wall.
local wall, floor = { __index = function() return 0 end }, {}
for y = 0, HEIGHT - 1 do floor[y] = setmetatable({}, wall) end

local function put(x, y, glaze)
  if floor[y] then floor[y][x % WIDTH] = glaze end
end

-- The sunlit face of the moon, craters and all.
local face = {
  "  3333  ",
  " 311333 ",
  "33113333",
  "33333313",
  "31333333",
  "33333113",
  " 333113 ",
  "  3333  ",
}

local function moon(cx, top, angle)
  local side = angle < math.pi and 1 or -1        -- it fills from the right, then empties from there
  for row, tiles in ipairs(face) do
    local edge = math.cos(angle) * math.sqrt(16 - (row - 4.5) ^ 2)
    for column, glaze in tiles:gmatch("()(%d)") do
      local lit = side * (column - 4.5) > edge
      put(cx + column - 5, top + row - 1, lit and glaze or 2)
    end
  end
end

local function star(cx, cy, rays)
  put(cx, cy, 3)
  for i = 1, rays do
    put(cx - i, cy, 3) put(cx + i, cy, 3) put(cx, cy - i, 3) put(cx, cy + i, 3)
  end
end

-- A coroutine wakes up once a night, says where the moon stands, and goes back to sleep.
local nights = coroutine.wrap(function()
  for night = 0, 2 * MONTH - 1 do
    coroutine.yield(night, 2 * math.pi * (night % MONTH) / MONTH)
  end
end)

local surf = { 4, 3, 2, 2, 1, 1, 2, 2 }
for x = 0, WIDTH - 1 do
  local crest = 19.6 + 2.3 * math.sin(2 * math.pi * x / 64)
  for y = math.ceil(crest - 0.5), HEIGHT - 1 do
    put(x, y, surf[math.floor(y + 0.5 - crest) + 1])
  end
end

for night, angle in nights do
  moon(16 * night, 1, angle)
  local dark = (1 + math.cos(angle + math.pi / MONTH)) / 2     -- dark nights have bigger stars
  local rays = math.floor(2.4 * dark + 0.5)
  star(16 * night + 7 + night % 2, rays == 2 and 2 or 1 + 5 * night % 3, rays)
  star(16 * night - night % 2, 12 + 7 * night % 3, math.min(rays, 1))
end

for y = 0, HEIGHT - 1 do
  local row = {}
  for x = 0, WIDTH - 1 do row[#row + 1] = floor[y][x] end
  print(table.concat(row))
end
