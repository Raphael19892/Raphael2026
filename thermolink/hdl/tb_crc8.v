// Runs the CRC-8 hardware block over the shared vectors (spec/crc_vectors.txt):
// lines of "LEN CRC BYTES..." in hex, after one comment line.
`timescale 1ns / 1ps
`default_nettype none

module tb_crc8;
    reg  [7:0] crc_in, data;
    wire [7:0] crc_out;
    crc8 dut (.crc_in(crc_in), .data(data), .crc_out(crc_out));

    integer fd, len, expected, byte_val, k, pass, fail, r;
    reg [8*256-1:0] comment;
    reg [7:0] crc;

    initial begin
        pass = 0;
        fail = 0;
        fd = $fopen("spec/crc_vectors.txt", "r");
        if (fd == 0) begin
            $display("CRC_VERILOG cannot open vectors");
            $finish;
        end
        r = $fgets(comment, fd);                        // skip the header line
        while ($fscanf(fd, "%h %h", len, expected) == 2) begin
            crc = 8'h00;
            for (k = 0; k < len; k = k + 1) begin
                r = $fscanf(fd, "%h", byte_val);
                crc_in = crc;
                data = byte_val[7:0];
                #1 crc = crc_out;
            end
            if (crc == expected[7:0]) pass = pass + 1;
            else begin
                fail = fail + 1;
                $display("mismatch: len %0d got %02x want %02x", len, crc, expected);
            end
        end
        $fclose(fd);
        $display("CRC_VERILOG pass=%0d fail=%0d", pass, fail);
        $finish;
    end
endmodule

`default_nettype wire
