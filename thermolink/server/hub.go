package main

// Hub keeps the recent history and statistics and fans readings out to
// every connected dashboard (Server-Sent Events).

import (
	"encoding/json"
	"math"
	"sync"
	"time"
)

type Reading struct {
	Seq       uint8   `json:"seq"`
	TempCenti int16   `json:"temp_centi"`
	TempC     float64 `json:"temp_c"`
	Raw       uint16  `json:"raw"`
	Flags     uint8   `json:"flags"`
	Alarm     bool    `json:"alarm"`
	Fault     bool    `json:"fault"`
	Time      int64   `json:"t"` // unix milliseconds
}

type Stats struct {
	Source    string  `json:"source"`
	Packets   uint64  `json:"packets"`
	CRCErrors uint64  `json:"crc_errors"`
	Lost      uint64  `json:"lost"`
	Min       float64 `json:"min"`
	Max       float64 `json:"max"`
	Mean      float64 `json:"mean"`
	Since     int64   `json:"since"`
}

type Hub struct {
	mu      sync.Mutex
	history []Reading
	limit   int
	stats   Stats
	sum     float64
	valid   uint64
	lastSeq int
	subs    map[chan []byte]struct{}
}

func NewHub(source string, limit int) *Hub {
	return &Hub{
		limit:   limit,
		lastSeq: -1,
		subs:    map[chan []byte]struct{}{},
		stats:   Stats{Source: source, Min: math.NaN(), Max: math.NaN(), Since: time.Now().UnixMilli()},
	}
}

func (h *Hub) Publish(p Packet, crcErrors uint64) Reading {
	r := Reading{
		Seq: p.Seq, TempCenti: p.TempCenti, TempC: float64(p.TempCenti) / 100,
		Raw: p.Raw, Flags: p.Flags, Alarm: p.Flags&FlagAlarm != 0, Fault: p.Flags&FlagFault != 0,
		Time: time.Now().UnixMilli(),
	}
	msg, _ := json.Marshal(r)

	h.mu.Lock()
	defer h.mu.Unlock()
	h.history = append(h.history, r)
	if len(h.history) > h.limit {
		h.history = h.history[len(h.history)-h.limit:]
	}
	s := &h.stats
	s.Packets++
	s.CRCErrors = crcErrors
	if h.lastSeq >= 0 {
		// A gap of half the sequence space or more means the source
		// restarted (MCU reset, replay looped), not that packets were lost.
		if gap := uint8(int(p.Seq) - h.lastSeq - 1); gap < 128 {
			s.Lost += uint64(gap)
		}
	}
	h.lastSeq = int(p.Seq)
	if !r.Fault {
		h.valid++
		h.sum += r.TempC
		if math.IsNaN(s.Min) || r.TempC < s.Min {
			s.Min = r.TempC
		}
		if math.IsNaN(s.Max) || r.TempC > s.Max {
			s.Max = r.TempC
		}
		s.Mean = math.Round(h.sum/float64(h.valid)*100) / 100
	}
	for ch := range h.subs {
		select {
		case ch <- msg:
		default: // slow client: drop rather than block the sensor
		}
	}
	return r
}

func (h *Hub) Subscribe() chan []byte {
	ch := make(chan []byte, 64)
	h.mu.Lock()
	h.subs[ch] = struct{}{}
	h.mu.Unlock()
	return ch
}

func (h *Hub) Unsubscribe(ch chan []byte) {
	h.mu.Lock()
	delete(h.subs, ch)
	h.mu.Unlock()
}

func (h *Hub) History() []Reading {
	h.mu.Lock()
	defer h.mu.Unlock()
	return append([]Reading(nil), h.history...)
}

func (h *Hub) Stats() Stats {
	h.mu.Lock()
	defer h.mu.Unlock()
	s := h.stats
	if math.IsNaN(s.Min) { // JSON has no NaN
		s.Min, s.Max = 0, 0
	}
	return s
}
