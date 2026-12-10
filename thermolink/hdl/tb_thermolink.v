// Replays the UART byte stream captured from the firmware simulation into
// the receiver, bit by bit at 38400 baud, with one deliberately corrupted
// packet. Prints every decoded packet so tools/verify.py can compare them
// with the firmware log, and measures the fan PWM duty at the end.
//
//   vvp tb +NBYTES=<n> +CORRUPT=<packet index or -1>
`timescale 1ns / 1ps
`default_nettype none

module tb_thermolink;
    localparam integer CLKS_PER_BIT = 417;

    reg clk = 1'b0;
    always #31.25 clk = ~clk;              // 16 MHz

    reg rst = 1'b1;
    reg rx  = 1'b1;

    wire led_alarm, led_crc_error, fan_pwm_out, pkt_valid, crc_err;
    wire [7:0] seq, flags, fan_duty;
    wire signed [15:0] temp_centi;
    wire [15:0] raw, good_count, bad_count;

    thermolink_top #(.CLKS_PER_BIT(CLKS_PER_BIT), .PWM_PRESCALE(1)) dut (
        .clk(clk), .rst(rst), .uart_rx_pin(rx),
        .led_alarm(led_alarm), .led_crc_error(led_crc_error), .fan_pwm_out(fan_pwm_out),
        .seq(seq), .temp_centi(temp_centi), .raw(raw), .flags(flags), .fan_duty(fan_duty),
        .pkt_valid(pkt_valid), .crc_err(crc_err), .good_count(good_count), .bad_count(bad_count));

    reg [7:0] stream [0:65535];
    integer nbytes, corrupt, i, b, high, err_led_seen;

    task send_byte(input [7:0] value);
        integer k;
        begin
            rx = 1'b0;                                      // start bit
            repeat (CLKS_PER_BIT) @(posedge clk);
            for (k = 0; k < 8; k = k + 1) begin              // data, LSB first
                rx = value[k];
                repeat (CLKS_PER_BIT) @(posedge clk);
            end
            rx = 1'b1;                                      // stop bit
            repeat (CLKS_PER_BIT) @(posedge clk);
        end
    endtask

    always @(posedge clk) begin
        if (pkt_valid) $display("PKT %0d %0d %0d %0d %0d", seq, temp_centi, raw, flags, fan_duty);
        if (crc_err) $display("CRCERR");
        if (led_crc_error) err_led_seen = 1;
    end

    initial begin
        if (!$value$plusargs("NBYTES=%d", nbytes)) nbytes = 0;
        if (!$value$plusargs("CORRUPT=%d", corrupt)) corrupt = -1;
        err_led_seen = 0;
        $readmemh("build/uart.hex", stream, 0, nbytes - 1);

        repeat (20) @(posedge clk);
        rst = 1'b0;
        repeat (CLKS_PER_BIT) @(posedge clk);

        for (i = 0; i < nbytes; i = i + 1) begin
            b = stream[i];
            if (i == corrupt * 8 + 2) b = b ^ 8'h01;      // flip one bit of the temperature
            send_byte(b[7:0]);
        end
        repeat (4 * CLKS_PER_BIT) @(posedge clk);

        // measure the fan PWM over four full periods (256 clocks each)
        high = 0;
        repeat (1024) begin
            @(posedge clk);
            if (fan_pwm_out) high = high + 1;
        end
        $display("PWM duty=%0d measured=%0d", fan_duty, (high + 2) / 4);
        $display("LEDS alarm=%0d crc_error_seen=%0d", led_alarm, err_led_seen);
        $display("SUMMARY good=%0d bad=%0d", good_count, bad_count);
        $finish;
    end
endmodule

`default_nettype wire
