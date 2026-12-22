# Elixir means a magic potion: flasks that bubble, described by pattern matching.
defmodule Potion do
  # half: the left half of each row of the flask, mirrored to make the whole
  defp half(0), do: "....33"
  defp half(1), do: "....33"
  defp half(2), do: "...111"
  defp half(3), do: "....1."
  defp half(4), do: "....1."
  defp half(5), do: "...1.."
  defp half(6), do: "..1222"
  defp half(7), do: ".12222"
  defp half(8), do: ".12222"
  defp half(9), do: ".12222"
  defp half(10), do: "..1222"
  defp half(11), do: "...111"

  def flask(y), do: (half(y) <> String.reverse(half(y))) |> String.replace(".", "0")

  # bubbles rising inside and above the liquid
  def cell(5, 8, "2"), do: "0"
  def cell(7, 7, "2"), do: "0"
  def cell(6, 9, "2"), do: "3"
  def cell(_, _, ink), do: ink

  # a drop and two small bubbles in the empty quarters
  def drop(5, 3), do: "2"
  def drop(5, 4), do: "2"
  def drop(x, y) when x in 4..6 and y in 5..7 and {x, y} != {4, 5}, do: "2"
  def drop(9, 8), do: "1"
  def drop(2, 9), do: "1"
  def drop(_, _), do: "0"

  def at(x, y) when div(x, 12) == div(y, 12) do
    {u, v} = {rem(x, 12), rem(y, 12)}
    cell(u, v, String.at(flask(v), u))
  end

  def at(x, y), do: drop(rem(x, 12), rem(y, 12))
end

for y <- 0..23 do
  0..23 |> Enum.map_join(&Potion.at(&1, y)) |> IO.puts()
end
