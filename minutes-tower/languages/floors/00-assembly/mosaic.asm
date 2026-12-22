; Midnight. The wall counts in binary, the only way the machine itself can count.
; Each column of tiles is one number, in Gray code: from column to column one bit changes.
; Slow bit 9 is the lintel, bits 8-4 are the lamps of a pillar, fast bits 3-0 are the hem.
        global  _start

        section .rodata
plan:   db      9,9,9,9, -1, 8,8,-1, 7,7,-1, 6,6,-1, 5,5,-1, 4,4,-1, 3,2,1,0    ; row -> bit
glyph:  db      '0000002222000000', '0000001111000000'          ; lamp: off, just went off
        db      '0000003333000000', '0000004444000000'          ;       on, just went on
        db      '0222222222222220', '0200000000000020', '0200000000000020', '0222222222222220'
        db      '0333333333333330', '0111111111111110', '0111111111111110', '0111111111111110'

        section .bss
wall:   resb    24 * 961

        section .text
_start: mov     edi, wall
        xor     ebp, ebp                ; ebp = row
row:    xor     ebx, ebx                ; ebx = column
tile:   lea     eax, [rbx + 952]
        call    gray
        mov     r9d, eax                ; the number of the pillar before ...
        lea     eax, [rbx + 8]
        mov     esi, eax
        and     esi, 15                 ; esi = place inside the apartment, pillar in the middle
        call    gray
        mov     r8d, eax                ; ... the number of this one ...
        xor     r9d, eax                ; ... and the bit that flipped between them
        movsx   ecx, byte [plan + rbp]  ; which bit does this row show? (-1 is always dark)
        xor     edx, edx
        bt      r8d, ecx                ; the bit falls into the carry flag
        adc     edx, edx                ; and from there into edx
        lea     eax, [rdx + '0']        ; the hem is plain ones and zeros
        cmp     ecx, 4
        jl      put
        cmp     ecx, 9
        je      lintel
        bt      r9d, ecx
        adc     edx, edx                ; lamp picture: on * 2 + flipped
        jmp     look
lintel: lea     edx, [rdx * 4 + rbp + 4]
look:   shl     edx, 4
        add     edx, esi
        mov     al, [glyph + rdx]
put:    stosb
        inc     ebx
        cmp     ebx, 960
        jb      tile
        mov     al, 10
        stosb
        inc     ebp
        cmp     ebp, 24
        jb      row
        mov     edx, 24 * 961           ; write(1, wall, size)
        mov     esi, wall
        mov     edi, 1
        mov     eax, edi
        syscall
        xor     edi, edi                ; exit(0)
        mov     eax, 60
        syscall

gray:   cmp     eax, 960                ; the tower is round: of 1024 codes keep the middle
        jb      .in                     ; 960, and the last is again one bit from the first
        sub     eax, 960
.in:    add     eax, 32
        mov     edx, eax
        shr     edx, 1
        xor     eax, edx
        ret
