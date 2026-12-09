//! A tiny synthesiser on SDL audio: wind that follows the speed, ring
//! chimes, warning beeps and a crash. No sound files.

use sdl2::audio::{AudioCallback, AudioDevice, AudioSpecDesired};
use std::f64::consts::PI;

#[derive(Clone, Copy)]
enum Wave {
    Sine,
    Triangle,
    Square,
}

struct Tone {
    freq: f64,
    vol: f64,
    dur: f64,
    delay: f64,
    wave: Wave,
    t: f64,
    phase: f64,
}

/// Runs on the audio thread; the game changes its targets through
/// `AudioDevice::lock`.
pub struct Synth {
    rate: f64,
    tones: Vec<Tone>,
    wind_freq_target: f32,
    wind_gain_target: f32,
    master_target: f32,
    crash_on: bool,
    crash_t: f64,
    wind_freq: f32,
    wind_gain: f32,
    master: f32,
    brown: f32,
    sv_low: f32,
    sv_band: f32,
    crash_lp: f32,
    rng: u32,
}

impl Synth {
    fn new(rate: i32) -> Self {
        Synth {
            rate: f64::from(rate),
            tones: Vec::new(),
            wind_freq_target: 400.0,
            wind_gain_target: 0.0,
            master_target: 0.8,
            crash_on: false,
            crash_t: 0.0,
            wind_freq: 400.0,
            wind_gain: 0.0,
            master: 0.8,
            brown: 0.0,
            sv_low: 0.0,
            sv_band: 0.0,
            crash_lp: 0.0,
            rng: 0x1234_5678,
        }
    }

    fn tone(&mut self, freq: f64, delay: f64, dur: f64, wave: Wave, vol: f64) {
        self.tones.push(Tone { freq, vol, dur, delay, wave, t: 0.0, phase: 0.0 });
    }
}

impl AudioCallback for Synth {
    type Channel = f32;

    fn callback(&mut self, out: &mut [f32]) {
        let dt = 1.0 / self.rate;
        let k_wind_f = (1.0 - (-dt / 0.1).exp()) as f32;
        let k_wind_g = (1.0 - (-dt / 0.2).exp()) as f32;
        let k_master = (1.0 - (-dt / 0.05).exp()) as f32;

        for sample in out.iter_mut() {
            self.rng = self.rng.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let white = (self.rng >> 8) as f32 / (1u32 << 24) as f32 * 2.0 - 1.0;

            // wind: brown noise through a band-pass whose centre rises with speed
            self.brown = (self.brown + 0.02 * white) / 1.02;
            let x = self.brown * 3.5;
            self.wind_freq += (self.wind_freq_target - self.wind_freq) * k_wind_f;
            self.wind_gain += (self.wind_gain_target - self.wind_gain) * k_wind_g;
            let f = (2.0 * (PI * f64::from(self.wind_freq.min(4000.0)) / self.rate).sin()) as f32;
            self.sv_low += f * self.sv_band;
            let high = x - self.sv_low - 1.4 * self.sv_band;
            self.sv_band += f * high;
            let mut s = f64::from(self.sv_band * self.wind_gain);

            for t in self.tones.iter_mut() {
                if t.delay > 0.0 {
                    t.delay -= dt;
                    continue;
                }
                t.t += dt;
                let env = if t.t < 0.01 {
                    t.vol * t.t / 0.01
                } else {
                    t.vol * (0.001f64.ln() * (t.t - 0.01) / (t.dur - 0.01)).exp()
                };
                let ph = t.phase.fract();
                let w = match t.wave {
                    Wave::Sine => (2.0 * PI * ph).sin(),
                    Wave::Triangle => 4.0 * (ph - 0.5).abs() - 1.0,
                    Wave::Square => {
                        if ph < 0.5 {
                            1.0
                        } else {
                            -1.0
                        }
                    }
                };
                s += w * env;
                t.phase += t.freq * dt;
            }

            if self.crash_on {
                self.crash_t += dt;
                let fc = 1800.0 * (60.0f64 / 1800.0).powf((self.crash_t / 1.2).min(1.0));
                let a = (1.0 - (-2.0 * PI * fc * dt).exp()) as f32;
                self.crash_lp += a * (white - self.crash_lp);
                s += f64::from(self.crash_lp) * 1.6 * 0.001f64.powf(self.crash_t / 1.4);
                if self.crash_t > 1.5 {
                    self.crash_on = false;
                }
            }

            self.master += (self.master_target - self.master) * k_master;
            *sample = (s * f64::from(self.master)).tanh() as f32;
        }
        self.tones.retain(|t| !(t.delay <= 0.0 && t.t > t.dur + 0.05));
    }
}

/// Game-facing handle; every call is a no-op when there is no audio device.
pub struct Audio {
    device: Option<AudioDevice<Synth>>,
    enabled: bool,
}

impl Audio {
    pub fn new(sub: Option<&sdl2::AudioSubsystem>) -> Self {
        let device = sub.and_then(|a| {
            let want = AudioSpecDesired { freq: Some(48_000), channels: Some(1), samples: Some(1024) };
            match a.open_playback(None, &want, |spec| Synth::new(spec.freq)) {
                Ok(d) => {
                    d.resume();
                    Some(d)
                }
                Err(e) => {
                    eprintln!("No audio: {e}");
                    None
                }
            }
        });
        Audio { device, enabled: true }
    }

    /// An Audio that makes no sound (tests, no audio subsystem).
    #[allow(dead_code)]
    pub fn silent() -> Self {
        Audio { device: None, enabled: true }
    }

    fn with(&mut self, f: impl FnOnce(&mut Synth)) {
        if let Some(d) = &mut self.device {
            f(&mut d.lock());
        }
    }

    pub fn enabled(&self) -> bool {
        self.enabled
    }

    pub fn set_enabled(&mut self, on: bool) {
        self.enabled = on;
        self.with(|s| s.master_target = if on { 0.8 } else { 0.0 });
    }

    pub fn set_paused(&mut self, paused: bool) {
        if let Some(d) = &self.device {
            if paused {
                d.pause()
            } else {
                d.resume()
            }
        }
    }

    pub fn wind(&mut self, speed: f64, active: bool) {
        self.with(|s| {
            s.wind_freq_target = (250.0 + speed * 7.0) as f32;
            s.wind_gain_target = if active { 0.12 + speed / 180.0 * 0.35 } else { 0.06 } as f32;
        });
    }

    pub fn ring(&mut self, combo: i32) {
        const SCALE: [i32; 11] = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
        let step = SCALE[combo.clamp(0, 10) as usize];
        let base = 523.25 * 2f64.powf(f64::from(step) / 12.0);
        self.with(|s| {
            s.tone(base, 0.00, 0.50, Wave::Sine, 0.22);
            s.tone(base * 1.5, 0.07, 0.45, Wave::Sine, 0.12);
            s.tone(base * 2.0, 0.14, 0.60, Wave::Triangle, 0.07);
        });
    }

    pub fn miss(&mut self) {
        self.with(|s| s.tone(180.0, 0.0, 0.35, Wave::Triangle, 0.15));
    }

    pub fn warn(&mut self) {
        self.with(|s| s.tone(880.0, 0.0, 0.12, Wave::Square, 0.06));
    }

    pub fn crash(&mut self) {
        self.with(|s| {
            s.crash_on = true;
            s.crash_t = 0.0;
            s.tone(70.0, 0.0, 0.8, Wave::Sine, 0.5);
        });
    }
}
