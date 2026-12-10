// thermolink-server: reads ThermoLink packets and serves a live dashboard.
//
//	thermolink-server -serial /dev/ttyUSB0      a real sensor node (Arduino)
//	thermolink-server -replay build/uart.bin    a capture, replayed at 10 packets/s
//	thermolink-server -demo                     a simulated sensor
//
// Endpoints: /api/stream (Server-Sent Events), /api/history, /api/stats,
// and the dashboard itself on /.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"math"
	"math/rand"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"time"
)

func main() {
	listen := flag.String("listen", ":8080", "HTTP address")
	web := flag.String("web", "dashboard", "directory with the dashboard files")
	serial := flag.String("serial", "", "serial device of a sensor node, e.g. /dev/ttyUSB0")
	baud := flag.Int("baud", 38400, "baud rate used with -serial (configured with stty)")
	replay := flag.String("replay", "", "replay a captured byte stream in a loop")
	demo := flag.Bool("demo", false, "simulate a sensor node")
	flag.Parse()

	var src io.Reader
	var name string
	switch {
	case *serial != "":
		name = "serial " + *serial
		if err := configureSerial(*serial, *baud); err != nil {
			log.Printf("stty failed (%v); using the port as it is", err)
		}
		f, err := os.Open(*serial)
		if err != nil {
			log.Fatal(err)
		}
		src = f
	case *replay != "":
		name = "replay " + *replay
		data, err := os.ReadFile(*replay)
		if err != nil {
			log.Fatal(err)
		}
		src = &paced{data: data, chunk: PacketLen, every: 100 * time.Millisecond}
	default:
		*demo = true
		name = "demo"
		src = newDemo()
	}

	hub := NewHub(name, 600)
	go pump(src, hub)

	mux := http.NewServeMux()
	mux.HandleFunc("/api/stream", func(w http.ResponseWriter, r *http.Request) { stream(w, r, hub) })
	mux.HandleFunc("/api/history", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, hub.History()) })
	mux.HandleFunc("/api/stats", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, hub.Stats()) })
	mux.Handle("/", http.FileServer(http.Dir(*web)))

	log.Printf("ThermoLink server: source %s, dashboard on http://localhost%s", name, *listen)
	log.Fatal(http.ListenAndServe(*listen, mux))
}

// pump decodes bytes from the source and publishes every packet.
func pump(src io.Reader, hub *Hub) {
	var dec Decoder
	buf := make([]byte, 256)
	for {
		n, err := src.Read(buf)
		for _, p := range dec.Push(buf[:n]) {
			hub.Publish(p, dec.CRCErrors)
		}
		if err != nil {
			log.Printf("source ended: %v", err)
			return
		}
	}
}

func stream(w http.ResponseWriter, r *http.Request, hub *Hub) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming unsupported", http.StatusInternalServerError)
		return
	}
	h := w.Header()
	h.Set("Content-Type", "text/event-stream")
	h.Set("Cache-Control", "no-cache")
	h.Set("Access-Control-Allow-Origin", "*")
	ch := hub.Subscribe()
	defer hub.Unsubscribe(ch)

	fmt.Fprint(w, "retry: 2000\n\n")
	flusher.Flush()
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case msg := <-ch:
			fmt.Fprintf(w, "event: reading\ndata: %s\n\n", msg)
			flusher.Flush()
		case <-tick.C:
			s, _ := json.Marshal(hub.Stats())
			fmt.Fprintf(w, "event: stats\ndata: %s\n\n", s)
			flusher.Flush()
		}
	}
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	_ = json.NewEncoder(w).Encode(v)
}

func configureSerial(dev string, baud int) error {
	flagName := "-F"
	if runtime.GOOS == "darwin" || runtime.GOOS == "freebsd" {
		flagName = "-f"
	}
	return exec.Command("stty", flagName, dev, fmt.Sprint(baud), "raw", "-echo").Run()
}

// paced replays a byte slice in a loop, one chunk per interval.
type paced struct {
	data  []byte
	pos   int
	chunk int
	every time.Duration
}

func (p *paced) Read(b []byte) (int, error) {
	if len(p.data) == 0 {
		return 0, io.EOF
	}
	time.Sleep(p.every)
	n := copy(b[:min(len(b), p.chunk)], p.data[p.pos:])
	p.pos += n
	if p.pos >= len(p.data) {
		p.pos = 0
	}
	return n, nil
}

// demo simulates the sensor node: a slowly drifting room temperature with
// occasional heat events, sent through the same NTC + ADC + packet path.
type demo struct {
	seq      uint8
	t        float64 // true temperature, C
	phase    float64
	heat     float64
	alarm    bool
	rng      *rand.Rand
	pending  []byte
	interval time.Duration
}

func newDemo() *demo {
	return &demo{t: 24, rng: rand.New(rand.NewSource(time.Now().UnixNano())), interval: 100 * time.Millisecond}
}

func (d *demo) Read(b []byte) (int, error) {
	if len(d.pending) == 0 {
		time.Sleep(d.interval)
		d.phase += 0.01
		if d.heat <= 0 && d.rng.Float64() < 0.004 {
			d.heat = 45 // a heat event, enough to trip the alarm
		}
		d.heat *= 0.995
		target := 24 + 4*math.Sin(d.phase) + d.heat
		d.t += (target-d.t)*0.05 + d.rng.NormFloat64()*0.03
		d.pending = d.packet().Encode()
	}
	n := copy(b, d.pending)
	d.pending = d.pending[n:]
	return n, nil
}

// packet runs the same physics and conversion as the firmware (beta model,
// 10-bit ADC, 16x oversampling, alarm hysteresis).
func (d *demo) packet() Packet {
	const vcc, rTop, r25, beta, t0 = 5.0, 10e3, 10e3, 3950.0, 298.15
	r := r25 * math.Exp(beta*(1/(d.t+273.15)-1/t0))
	v := vcc * r / (rTop + r)
	code := math.Min(1023, math.Floor(v*1024/vcc))
	vq := (code + 0.5) * vcc / 1024
	tq := 1/(1/t0+math.Log(rTop*vq/(vcc-vq)/r25)/beta) - 273.15
	centi := int16(math.Round(tq * 100))
	if !d.alarm && centi >= 6000 {
		d.alarm = true
	} else if d.alarm && centi < 5700 {
		d.alarm = false
	}
	var flags uint8
	if d.alarm {
		flags |= FlagAlarm
	}
	p := Packet{Seq: d.seq, TempCenti: centi, Raw: uint16(code) * 16, Flags: flags}
	d.seq++
	return p
}
