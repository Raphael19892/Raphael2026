# A necklace of rubies: large brilliant cuts behind the windows, small stones between them.
# Every facet has one flat tone (0 wall, 1 main, 2 deep, 3 light, 4 gold); light falls from the left.
CROWN    = [1, 3, 0, 1, 2]     # five triangles between the flat top and the rim
PAVILION = [1, 3, 1, 2, 0, 2]  # six blades that meet in the point below

# A small stone, already cut.
CHIP = <<~STONE.lines(chomp: true)
  .1331.
  331122
  .3112.
  ..12..
STONE

# Tone of a large stone, or nil beside it. x is measured from its middle.
def brilliant(x, y)
  case y
  when 1..5
    slope = y - 0.5
    CROWN[[slope - 10, -slope, slope, 10 - slope].count { |edge| x > edge }] if x.abs < 10 + slope
  when 6
    3 if x.abs < 15
  when 7..22
    half = [15, 23 - y].min
    blades = y < 20 ? -3..2 : -1..0 # only the two middle blades reach the point
    PAVILION[(x * 3 / half).floor.clamp(blades) + 3] if x.abs < half
  end
end

# Between two large stones: a gold clasp, and under it three small stones on a chain.
def pendant(x, y)
  return unless x.between?(0, 5) && y > 5

  row = (y - 10) % 5
  return (4 if x.between?(2, 3)) if y < 10 || row == 4

  CHIP[row][x][/\d/]
end

puts(Array.new(24) do |y|
  Array.new(960) do |x|
    brilliant((x + 16) % 32 - 15.5, y) || pendant(x % 32 - 13, y) || 0
  end.join
end)
