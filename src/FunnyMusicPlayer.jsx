import React, { useEffect, useRef, useState } from "react";
import "./FunnyMusicPlayer.css";

const tracks = [
  {
    name: "Suspicious Banana 🍌",
    bpm: 220,
    notes: [659, 0, 784, 880, 0, 784, 523, 0, 659, 784, 0, 523],
  },
  {
    name: "Marty's Tax Fraud 🕵️",
    bpm: 190,
    notes: [392, 440, 523, 0, 392, 330, 440, 0, 523, 494, 392, 0],
  },
  {
    name: "Chicken on the Run 🐔",
    bpm: 240,
    notes: [880, 0, 880, 659, 784, 0, 988, 784, 659, 0, 523, 659],
  },
  {
    name: "Oops I'm Rich 💸",
    bpm: 175,
    notes: [523, 659, 784, 1047, 0, 988, 784, 659, 523, 0, 784, 1047],
  },
  {
    name: "Grandma's Gambling Problem 👵",
    bpm: 160,
    notes: [440, 523, 392, 0, 440, 659, 523, 0, 392, 440, 523, 659],
  },
  {
    name: "The Last Brain Cell 🧠",
    bpm: 210,
    notes: [330, 0, 330, 392, 0, 262, 330, 0, 494, 392, 262, 0],
  },
];

export default function FunnyMusicPlayer() {
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(35);

  const audioRef = useRef(null);
  const beatRef = useRef(0);

  const track = tracks[trackIndex];

  function playTone(frequency, duration, loudness = 0.12) {
    const audio = audioRef.current;
    if (!audio || !frequency) return;

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);

    gain.gain.setValueAtTime(
      loudness * (volume / 100),
      audio.currentTime
    );
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audio.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  }

  async function togglePlay() {
    if (playing) {
      setPlaying(false);
      return;
    }

    const AudioContext =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContext) {
      alert("Your browser does not support audio.");
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new AudioContext();
    }

    await audioRef.current.resume();
    setPlaying(true);
  }

  function nextTrack() {
    setTrackIndex((current) => (current + 1) % tracks.length);
    beatRef.current = 0;
  }

  function previousTrack() {
    setTrackIndex((current) =>
      (current - 1 + tracks.length) % tracks.length
    );
    beatRef.current = 0;
  }

  useEffect(() => {
    if (!playing) return;

    const beatDuration = 60000 / track.bpm;

    const interval = setInterval(() => {
      const index = beatRef.current % track.notes.length;
      const note = track.notes[index];

      if (note) {
        playTone(note, 0.18, 0.10);

        // Little bass notes for extra silliness
        if (index % 4 === 0) {
          playTone(note / 2, 0.28, 0.07);
        }
      }

      beatRef.current++;
    }, beatDuration);

    return () => clearInterval(interval);
  }, [playing, trackIndex, volume]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.close();
        audioRef.current = null;
      }
    };
  }, []);

  return (
    <div className="funny-player">
      <div className="music-info">
        <span className="music-icon">♫</span>
        <div>
          <small>CASINO RADIO</small>
          <strong>{track.name}</strong>
          <span className="music-status">
            {playing ? "♪ NOW PLAYING" : "PAUSED"}
          </span>
        </div>
      </div>

      <div className="music-controls">
        <button onClick={previousTrack} aria-label="Previous track">
          ⏮
        </button>

        <button
          className="music-play"
          onClick={togglePlay}
          aria-label={playing ? "Pause music" : "Play music"}
        >
          {playing ? "Ⅱ" : "▶"}
        </button>

        <button onClick={nextTrack} aria-label="Next track">
          ⏭
        </button>
      </div>

      <div className="music-volume">
        <span>VOL</span>
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
        />
        <span>{volume}%</span>
      </div>

      <div className="track-counter">
        TRACK {trackIndex + 1} / {tracks.length}
      </div>
    </div>
  );
}
