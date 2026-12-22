      *> Three o'clock. A savings account, one pillar for every month
      *> of five years. The balance stands there, counted out in coins.
       IDENTIFICATION DIVISION.
       PROGRAM-ID. SAVINGS.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
      *> Money in, money out. A whole year adds up to nothing.
       01  YEAR-IN-WORDS       PIC X(24)
                               VALUE "+2+1-1+2+2+1-2-2+1-2-1-1".
       01  YEAR-IN-NUMBERS     REDEFINES YEAR-IN-WORDS.
           05  MOVEMENT        PIC S9 SIGN LEADING SEPARATE
                               OCCURS 12 TIMES.
       01  BALANCE-IN-COINS    PIC 99 VALUE 2.
       01  MONTH-NO            PIC 99.
       01  COIN-NO             PIC 99.
       01  LINE-NO             PIC 99.
       01  COL-NO              PIC 9(4).
       01  LEDGER.
           05  LEDGER-LINE     PIC X(966) OCCURS 24 TIMES.

       PROCEDURE DIVISION.
       MAIN-PARAGRAPH.
           MOVE ALL "0" TO LEDGER
           PERFORM RULE-THE-PAPER
           PERFORM STACK-THE-COINS
               VARYING MONTH-NO FROM 0 BY 1 UNTIL MONTH-NO > 60
           PERFORM VARYING LINE-NO FROM 1 BY 1 UNTIL LINE-NO > 24
               DISPLAY LEDGER-LINE(LINE-NO)(4:960)
           END-PERFORM
           STOP RUN.

      *> Thin lines for the entries, a double line under each year.
       RULE-THE-PAPER.
           MOVE ALL "2" TO LEDGER-LINE(4)  LEDGER-LINE(10)
                           LEDGER-LINE(16) LEDGER-LINE(21)
           MOVE ALL "3" TO LEDGER-LINE(22) LEDGER-LINE(24)
           PERFORM VARYING COL-NO FROM 186 BY 192 UNTIL COL-NO > 960
               MOVE "0000" TO LEDGER-LINE(22)(COL-NO:4)
                              LEDGER-LINE(24)(COL-NO:4)
           END-PERFORM.

      *> A coin is six tiles wide and two high. The top one is gold.
       STACK-THE-COINS.
           COMPUTE COL-NO = 16 * MONTH-NO + 1
           PERFORM VARYING COIN-NO FROM 1 BY 1
                   UNTIL COIN-NO > BALANCE-IN-COINS
               COMPUTE LINE-NO = 21 - 2 * COIN-NO
               MOVE "133331" TO LEDGER-LINE(LINE-NO)(COL-NO:6)
               MOVE "211112" TO LEDGER-LINE(LINE-NO + 1)(COL-NO:6)
           END-PERFORM
           MOVE "144441" TO LEDGER-LINE(LINE-NO)(COL-NO:6)
           ADD MOVEMENT(FUNCTION MOD(MONTH-NO 12) + 1)
               TO BALANCE-IN-COINS.
