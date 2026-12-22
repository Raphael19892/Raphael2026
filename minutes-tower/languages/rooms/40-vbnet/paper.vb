' Buttons for everyone: one with four holes, one with two.
Imports System
Imports System.Linq

Module Wallpaper

    Const Size As Integer = 24

    Class Button
        Public Property Left As Integer
        Public Property Top As Integer
        Public Property Face As Char
        Public Property Rim As Char
        Public Property Holes As String()

        ' The colour this button gives to a tile, or Nothing outside it.
        Public Function ColourAt(x As Integer, y As Integer) As Char?
            Dim col = (x - Left + Size) Mod Size
            Dim row = (y - Top + Size) Mod Size
            If col > 10 OrElse row > 10 Then Return Nothing
            Dim dx = col - 5, dy = row - 5
            Dim r = dx * dx + dy * dy
            Select Case r
                Case Is > 30 : Return Nothing
                Case Is > 13 : Return Rim
                Case Else
                    Dim mark = Holes(row - 2)(col - 2)
                    Return If(mark = "."c, Face, mark)
            End Select
        End Function
    End Class

    Sub Main()
        ' Inner 7 by 7 of each button: 0 is a hole, 3 is the thread.
        Dim four = {".......", ".00.00.", ".03.30.", "...3...", ".03.30.", ".00.00.", "......."}
        Dim two = {".......", ".......", ".00.00.", ".03330.", ".00.00.", ".......", "......."}

        Dim buttons = {
            New Button With {.Left = 0, .Top = 0, .Face = "1"c, .Rim = "2"c, .Holes = four},
            New Button With {.Left = 12, .Top = 12, .Face = "2"c, .Rim = "1"c, .Holes = two}}

        For y = 0 To Size - 1
            Dim row = y
            Dim line = From x In Enumerable.Range(0, Size)
                       Let hit = buttons.Select(Function(b) b.ColourAt(x, row)).
                                         FirstOrDefault(Function(c) c.HasValue)
                       Select If(hit, "0"c)
            Console.WriteLine(String.Concat(line))
        Next
    End Sub

End Module
