# A cave of quartz: crystals grow from the foot of every pillar and rise between the windows.

# One crystal. It leans by an angle, has a length and half a width, and closes to a point.
record Shard, x : Float64, lean : Float64, length : Float64, half : Float64 do
  # Tone at a point of the wall, or nil outside: a light face, a middle face, a dark face.
  def tone(px, py) : Int32?
    dx, up = px - x, 24 - py
    along = dx * Math.sin(lean) + up * Math.cos(lean)
    across = dx * Math.cos(lean) - up * Math.sin(lean)
    reach = Math.min(half, (length - along) * 0.6)
    return if across.abs >= reach
    side = across / reach
    side < -0.3 ? 3 : side > 0.35 ? 2 : 1
  end
end

dice = Random.new(22)
shards = [] of Shard
60.times do |pillar|
  x = pillar * 16.0
  if pillar.even?
    # A great fan: its side crystals pass behind the windows and show their points above them.
    shards << Shard.new(x, 0.0, dice.rand(21.5..23.0), 3.0)
    {-1, 1}.each do |side|
      shards << Shard.new(x + side, side * dice.rand(0.38..0.44), dice.rand(23.5..25.0), 1.9)
      shards << Shard.new(x + side * 2, side * dice.rand(0.8..0.9), dice.rand(9.0..11.0), 1.6)
    end
    shards << Shard.new(x + 1.5, 0.12, dice.rand(8.0..11.0), 1.6)
  else
    shards << Shard.new(x, 0.0, dice.rand(12.0..15.5), 2.6)
    {-1, 1}.each do |side|
      shards << Shard.new(x + side, side * dice.rand(0.4..0.6), dice.rand(7.0..10.0), 1.7)
    end
  end
  shards << Shard.new(x + 8 + dice.rand(-1.5..1.5), dice.rand(-0.3..0.3), 4.5, 1.7)
end

# Paint from the tallest to the shortest, so the small ones stand in front.
cave = Array.new(24) { Array.new(960, 0) }
shards.sort_by { |shard| -shard.length }.each do |shard|
  (shard.x.to_i - 24..shard.x.to_i + 24).each do |x|
    24.times do |y|
      shard.tone(x + 0.5, y + 0.5).try { |tone| cave[y][x % 960] = tone }
    end
  end
end

# A glint hangs over every small cluster.
{ {0, 0, 3}, {0, -1, 4}, {0, 1, 4}, {-1, 0, 4}, {1, 0, 4} }.each do |dx, dy, tone|
  (16...960).step(32) { |x| cave[3 + dy][x + dx] = tone }
end

cave.each { |row| puts row.join }
