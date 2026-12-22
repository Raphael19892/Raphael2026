// Glossy balls. The scene is described as real 3D spheres; then one ray per tile
// is shot with trace(), and the surface normal decides which of four tiles to lay.
#version 3.7;
global_settings { assumed_gamma 1.0 }
camera { location <0, 0, -10> look_at 0 }

#declare Light = vnormalize(<-1, 1, -1.2>);

// a big ball and a small one, repeated all around so the edges meet
#declare Balls = union {
  #for (I, -1, 1)
    #for (J, -1, 1)
      #for (K, 0, 1)
        // half drop: the second set sits 12 across and 12 down
        #declare O = <24*I + 12*K, -(24*J + 12*K), 0>;
        sphere { O + <5.5, -5.5, 0>, 5.3 }
        sphere { O + <17.5, -5.5, 0>, 1.6 }
      #end
    #end
  #end
}

#fopen Out "tile.txt" write
#for (Y, 0, 23)
  #declare Row = "";
  #for (X, 0, 23)
    #declare Normal = <0, 0, 0>;
    #declare Hit = trace(Balls, <X + 0.5, -(Y + 0.5), -50>, z, Normal);
    #if (vlength(Normal) = 0)
      #declare Ink = 0;                        // the ray missed: bare paper
    #else
      #declare Lit = vdot(vnormalize(Normal), Light);
      #if (Lit > 0.975)
        #declare Ink = 3;                      // the shine
      #else
        #if (Lit > 0.36) #declare Ink = 1; #else #declare Ink = 2; #end
      #end
    #end
    #declare Row = concat(Row, str(Ink, 0, 0));
  #end
  #write (Out, Row, "\n")
#end
#fclose Out
