// Fan controller: an 8-bit PWM whose duty follows the received temperature.
// Hardware-friendly curve (no divider): duty = (t - 30.00 C) / 16 centi-degrees,
// i.e. 0 at 30 C rising to 250 at 70 C, full on above that or on a sensor fault.
// prescale sets the PWM frequency: 16 MHz / 64 / 256 = 976 Hz, like the firmware.
`timescale 1ns / 1ps
`default_nettype none

module fan_pwm #(
    parameter integer PRESCALE = 64
) (
    input  wire              clk,
    input  wire              rst,
    input  wire signed [15:0] temp_centi,
    input  wire              fault,
    output reg  [7:0]        duty,
    output reg               pwm
);
    wire signed [16:0] over = temp_centi - 16'sd3000;

    always @* begin
        if (fault || temp_centi >= 16'sd7000) duty = 8'd255;
        else if (over <= 0) duty = 8'd0;
        else duty = over[11:4];          // (t - 3000) / 16, at most 249
    end

    reg [$clog2(PRESCALE)-1:0] pre = 0;
    reg [7:0] phase = 0;
    always @(posedge clk) begin
        if (rst) begin
            pre   <= 0;
            phase <= 0;
            pwm   <= 1'b0;
        end else begin
            pre <= pre + 1'b1;
            if (pre == PRESCALE - 1) begin
                pre   <= 0;
                phase <= phase + 1'b1;
            end
            pwm <= (duty == 8'd255) ? 1'b1 : (phase < duty);
        end
    end
endmodule

`default_nettype wire
