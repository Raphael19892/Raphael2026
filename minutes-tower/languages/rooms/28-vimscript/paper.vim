" Tulips from the Netherlands, where Vim was born. The picture is made the Vim way:
" text is put in the buffer, then edited with substitute commands and printed.

" left half of a tulip; the fifth letter is the stem line
let s:half = [
      \ '.t..t', '.tt.t', '.tttt', '.twtt', '.twtt', '..ttt',
      \ '....l', '.l..l', '.ll.l', '..lll', '....l', '..l.l']

function! s:Mirror(h) abort
  " the light falls from the left only, so the mirrored side loses its shine
  return a:h . tr(join(reverse(split(a:h, '\zs'))[1:], ''), 'w', 't')
endfunction

" twelve rows: a tulip, and in the open corner a small star-shaped blossom
let s:star = ['...t...', '..ttt..', '.l.t.l.', 'tttwttt', '.l.t.l.', '..ttt..', '...t...']
let s:rows = []
for s:i in range(12)
  let s:right = s:i >= 2 ? get(s:star, s:i - 2, '.......') : '.......'
  call add(s:rows, '.' . s:Mirror(s:half[s:i]) . '.....' . s:right . '..')
endfor

" half drop: lines 13 to 24 are the same rows turned twelve places
call setline(1, s:rows)
call append(line('$'), map(copy(s:rows), 'strpart(v:val, 12) . strpart(v:val, 0, 12)'))

" paint the letters: paper, petals, leaves, shine
%substitute/\./0/g
%substitute/t/1/g
%substitute/l/2/g
%substitute/w/3/g

%print
qall!
