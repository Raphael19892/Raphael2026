exec maxima --very-quiet --init-mac=/dev/null --batch-string="load(\"$PWD/paper.mac\")\$" </dev/null \
  | sed -n 's/^\([0-3]\{24\}\) *$/\1/p'
