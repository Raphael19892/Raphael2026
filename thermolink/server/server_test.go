package main

import (
	"bufio"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestCRCSharedVectors(t *testing.T) {
	f, err := os.Open("../spec/crc_vectors.txt")
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	n := 0
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := sc.Text()
		if strings.HasPrefix(line, "#") || strings.TrimSpace(line) == "" {
			continue
		}
		fields := strings.Fields(line)
		data, err := hex.DecodeString(strings.Join(fields[2:], ""))
		if err != nil {
			t.Fatal(err)
		}
		want, _ := strconv.ParseUint(fields[1], 16, 8)
		if got := CRC8(data); got != byte(want) {
			t.Errorf("%s: got %02x want %02x", line, got, want)
		}
		n++
	}
	if n < 50 || CRC8([]byte("123456789")) != 0xF4 {
		t.Fatalf("only %d vectors or wrong check value", n)
	}
}

func TestDecoderResync(t *testing.T) {
	a := Packet{Seq: 1, TempCenti: 2500, Raw: 8000}.Encode()
	b := Packet{Seq: 2, TempCenti: -1234, Raw: 15000, Flags: FlagAlarm}.Encode()
	bad := Packet{Seq: 9, TempCenti: 100}.Encode()
	bad[2] ^= 0x40
	stream := append(append(append([]byte{0x00, 0xA5, 0x77}, a...), bad...), b...)
	var d Decoder
	var got []Packet
	for i := 0; i < len(stream); i += 5 { // odd chunk size
		end := min(i+5, len(stream))
		got = append(got, d.Push(stream[i:end])...)
	}
	if len(got) != 2 || got[0].Seq != 1 || got[1].TempCenti != -1234 || d.CRCErrors == 0 {
		t.Fatalf("got %+v, crc errors %d", got, d.CRCErrors)
	}
}

func TestHubStatsAndLoss(t *testing.T) {
	h := NewHub("test", 3)
	for _, s := range []uint8{254, 255, 2} {
		h.Publish(Packet{Seq: s, TempCenti: int16(s) * 10}, 0)
	}
	st := h.Stats()
	if st.Packets != 3 || st.Lost != 2 || len(h.History()) != 3 {
		t.Fatalf("stats %+v", st)
	}
}

func TestStreamDeliversReadings(t *testing.T) {
	h := NewHub("test", 10)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { stream(w, r, h) }))
	defer srv.Close()
	resp, err := http.Get(srv.URL)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	go func() {
		time.Sleep(50 * time.Millisecond)
		h.Publish(Packet{Seq: 7, TempCenti: 2345}, 0)
	}()
	sc := bufio.NewScanner(resp.Body)
	deadline := time.After(3 * time.Second)
	for {
		select {
		case <-deadline:
			t.Fatal("no reading received")
		default:
		}
		if !sc.Scan() {
			t.Fatal("stream closed")
		}
		if strings.HasPrefix(sc.Text(), "data: {\"seq\":7") {
			if !strings.Contains(sc.Text(), `"temp_c":23.45`) {
				t.Fatalf("bad event %s", sc.Text())
			}
			return
		}
	}
}

func TestDemoProducesValidPackets(t *testing.T) {
	d := newDemo()
	d.interval = 0
	var dec Decoder
	buf := make([]byte, 64)
	var got []Packet
	for len(got) < 20 {
		n, _ := d.Read(buf)
		got = append(got, dec.Push(buf[:n])...)
	}
	if dec.CRCErrors != 0 || got[0].TempCenti < 1500 || got[0].TempCenti > 3500 {
		t.Fatalf("demo packet %+v, crc errors %d", got[0], dec.CRCErrors)
	}
}
