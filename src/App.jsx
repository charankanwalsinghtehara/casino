
import React, { useEffect, useRef, useState } from "react";
import FunnyMusicPlayer from "./FunnyMusicPlayer";
const SUITS = ["♠", "♥", "♣", "♦"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const STARTING_CHIPS = 500;

const QUESTS = [
  { id: "wins", icon: "♟", name: "Make Marty sweat", description: "Win 3 hands.", goal: 3, reward: 100 },
  { id: "blackjacks", icon: "♠", name: "Show-off behaviour", description: "Hit a natural blackjack.", goal: 1, reward: 150 },
  { id: "fiveCards", icon: "▤", name: "This is fine", description: "Reach 5 cards without busting.", goal: 1, reward: 125 },
];

function freshDeck() {
  const cards = SUITS.flatMap((suit) =>
    RANKS.map((rank) => ({ suit, rank }))
  );

  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }

  return cards;
}

function handValue(cards) {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    if (card.rank === "A") {
      total += 11;
      aces++;
    } else {
      total += ["J", "Q", "K"].includes(card.rank)
        ? 10
        : Number(card.rank);
    }
  }

  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }

  return total;
}

function isSoftHand(cards) {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    if (card.rank === "A") {
      total += 11;
      aces++;
    } else {
      total += ["J", "Q", "K"].includes(card.rank)
        ? 10
        : Number(card.rank);
    }
  }

  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }

  return aces > 0;
}

function cardValue(card) {
  if (card.rank === "A") return 11;
  if (["J", "Q", "K"].includes(card.rank)) return 10;
  return Number(card.rank);
}

// A simple basic-strategy guide, not a guarantee of winning.
function getHint(player, dealerCard, chips, bet) {
  const total = handValue(player);
  const dealer = cardValue(dealerCard);
  const soft = isSoftHand(player);
  const canDouble = player.length === 2 && chips >= bet;

  if (total > 21) {
    return {
      action: "BUST",
      reason: "Your hand is over 21. This round is already lost.",
    };
  }

  if (total === 21) {
    return {
      action: "STAND",
      reason: "You have 21. There is no reason to risk another card.",
    };
  }

  if (soft && total >= 19) {
    return {
      action: "STAND",
      reason: "Your soft total is strong. Keep your hand.",
    };
  }

  if (soft && total === 18) {
    if (canDouble && dealer >= 3 && dealer <= 6) {
      return {
        action: "DOUBLE DOWN",
        reason: "Soft 18 against a dealer's weak card is a good doubling opportunity.",
      };
    }

    return {
      action: dealer >= 9 ? "HIT" : "STAND",
      reason: dealer >= 9
        ? "The dealer has a strong upcard. Try improving your hand."
        : "Soft 18 is a reasonable hand to keep against this upcard.",
    };
  }

  if (soft && total <= 17) {
    if (canDouble && total >= 15 && dealer >= 4 && dealer <= 6) {
      return {
        action: "DOUBLE DOWN",
        reason: "The dealer has a weak upcard. Consider increasing your bet.",
      };
    }

    return {
      action: "HIT",
      reason: "Your soft hand has room to improve without immediately risking a bust.",
    };
  }

  if (canDouble && total === 11) {
    return {
      action: "DOUBLE DOWN",
      reason: "11 is a strong doubling opportunity.",
    };
  }

  if (canDouble && total === 10 && dealer <= 9) {
    return {
      action: "DOUBLE DOWN",
      reason: "Your 10 gives you a good chance of improving with one card.",
    };
  }

  if (canDouble && total === 9 && dealer >= 3 && dealer <= 6) {
    return {
      action: "DOUBLE DOWN",
      reason: "The dealer has a weak upcard and your 9 has room to improve.",
    };
  }

  if (total <= 11) {
    return {
      action: "HIT",
      reason: "Your total is low enough to take another card safely.",
    };
  }

  if (total === 12) {
    return {
      action: dealer >= 4 && dealer <= 6 ? "STAND" : "HIT",
      reason: dealer >= 4 && dealer <= 6
        ? "The dealer has a weak upcard. Let them take the risk."
        : "The dealer has a stronger upcard. Try improving your total.",
    };
  }

  if (total >= 13 && total <= 16) {
    return {
      action: dealer >= 2 && dealer <= 6 ? "STAND" : "HIT",
      reason: dealer >= 2 && dealer <= 6
        ? "The dealer may bust with this weak upcard. Stand."
        : "The dealer has a strong upcard. You may need to improve your hand.",
    };
  }

  return {
    action: "STAND",
    reason: "Your hand is strong enough. Avoid unnecessary risk.",
  };
}

function readSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem("lucky-table-save"));

    if (
      saved &&
      Number.isFinite(saved.chips) &&
      saved.stats &&
      Array.isArray(saved.claimed)
    ) {
      return saved;
    }
  } catch {
    // Start fresh if saved data is unavailable.
  }

  return {
    chips: STARTING_CHIPS,
    stats: {
      wins: 0,
      losses: 0,
      pushes: 0,
      blackjacks: 0,
      fiveCards: 0,
      streak: 0,
      bestStreak: 0,
    },
    claimed: [],
  };
}

function PlayingCard({ card, hidden = false, animate = false }) {
  if (hidden) {
    return (
      <div
        className={`playing-card card-back ${animate ? "deal-in" : ""}`}
        aria-label="Face-down card"
      />
    );
  }

  const red = card.suit === "♥" || card.suit === "♦";

  return (
    <div
      className={`playing-card ${red ? "red-card" : ""} ${animate ? "deal-in" : ""}`}
      aria-label={`${card.rank} of ${card.suit}`}
    >
      <span className="card-corner">
        {card.rank}
        <br />
        {card.suit}
      </span>
      <span className="card-center">{card.suit}</span>
      <span className="card-corner bottom-corner">
        {card.rank}
        <br />
        {card.suit}
      </span>
    </div>
  );
}

function App() {
  const saved = useState(readSavedState)[0];

  const [chips, setChips] = useState(saved.chips);
  const [stats, setStats] = useState(saved.stats);
  const [claimed, setClaimed] = useState(saved.claimed);

  const [bet, setBet] = useState(25);
  const [game, setGame] = useState({
    phase: "idle",
    player: [],
    dealer: [],
    deck: [],
    bet: 0,
    result: "",
    message: "",
  });

  const [hint, setHint] = useState(null);
  const [musicOn, setMusicOn] = useState(false);
  const [musicVolume, setMusicVolume] = useState(25);

  const audioRef = useRef(null);

  function persist(nextChips, nextStats, nextClaimed) {
    try {
      localStorage.setItem(
        "lucky-table-save",
        JSON.stringify({
          chips: nextChips,
          stats: nextStats,
          claimed: nextClaimed,
        })
      );
    } catch {
      // The game remains playable without browser storage.
    }
  }

  // Original, lightweight ambient music using the Web Audio API.
  function startMusic() {
    if (audioRef.current) return;

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      alert("Your browser does not support background audio.");
      return;
    }

    const context = new AudioContextClass();
    const master = context.createGain();

    master.gain.value = (musicVolume / 100) * 0.12;
    master.connect(context.destination);

    const notes = [130.81, 164.81, 196, 164.81];
    const oscillators = [];

    // Soft background chord.
    [130.81, 164.81, 196].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.value = index === 0 ? 0.35 : 0.2;

      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start();

      oscillators.push(oscillator);
    });

    // A slow, gentle repeating lounge melody.
    const melody = context.createOscillator();
    const melodyGain = context.createGain();

    melody.type = "sine";
    melody.frequency.value = 261.63;
    melodyGain.gain.value = 0.12;

    melody.connect(melodyGain);
    melodyGain.connect(master);
    melody.start();

    oscillators.push(melody);

    let noteIndex = 0;

    const interval = window.setInterval(() => {
      if (context.state === "closed") return;

      melody.frequency.setTargetAtTime(
        notes[noteIndex % notes.length] * 2,
        context.currentTime,
        0.5
      );

      noteIndex++;
    }, 2500);

    audioRef.current = {
      context,
      master,
      oscillators,
      interval,
    };

    context.resume();
  }

  function stopMusic() {
    if (!audioRef.current) return;

    const audio = audioRef.current;

    window.clearInterval(audio.interval);

    audio.oscillators.forEach((oscillator) => {
      try {
        oscillator.stop();
      } catch {
        // Oscillator may already be stopped.
      }
    });

    audio.context.close();
    audioRef.current = null;
  }

  function toggleMusic() {
    if (musicOn) {
      stopMusic();
      setMusicOn(false);
    } else {
      startMusic();
      setMusicOn(true);
    }
  }

  function changeVolume(value) {
    const volume = Number(value);
    setMusicVolume(volume);

    if (audioRef.current) {
      audioRef.current.master.gain.setTargetAtTime(
        (volume / 100) * 0.12,
        audioRef.current.context.currentTime,
        0.1
      );
    }
  }

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        const audio = audioRef.current;
        window.clearInterval(audio.interval);
        audio.context.close();
        audioRef.current = null;
      }
    };
  }, []);

  function finishRound({
    player,
    dealer,
    deck,
    wager,
    outcome,
    blackjack = false,
    bankroll = chips,
  }) {
    const payout =
      outcome === "win"
        ? wager * (blackjack ? 2.5 : 2)
        : outcome === "push"
          ? wager
          : 0;

    const nextChips = bankroll + payout;

    const nextStats = {
      ...stats,
      wins: stats.wins + (outcome === "win" ? 1 : 0),
      losses: stats.losses + (outcome === "loss" ? 1 : 0),
      pushes: stats.pushes + (outcome === "push" ? 1 : 0),
      blackjacks: stats.blackjacks + (blackjack ? 1 : 0),
      fiveCards:
        stats.fiveCards +
        (player.length >= 5 && handValue(player) <= 21 ? 1 : 0),
      streak: outcome === "win" ? stats.streak + 1 : 0,
      bestStreak:
        outcome === "win"
          ? Math.max(stats.bestStreak, stats.streak + 1)
          : stats.bestStreak,
    };

    const messages = {
      win: blackjack
        ? "BLACKJACK! Marty says he meant to do that."
        : "You win. Marty is checking the rulebook again.",
      loss:
        handValue(player) > 21
          ? "Bust. Marty says this was your idea."
          : "Marty wins. He will be weird about it.",
      push: "A push. Nobody wins. Marty still takes credit.",
    };

    setChips(nextChips);
    setStats(nextStats);

    setGame({
      phase: "done",
      player,
      dealer,
      deck,
      bet: wager,
      result: outcome,
      message: messages[outcome],
    });

    setHint(null);
    persist(nextChips, nextStats, claimed);
  }

  function startRound() {
    if (chips < bet || bet <= 0) return;

    setHint(null);

    const deck = freshDeck();
    const player = [deck.pop(), deck.pop()];
    const dealer = [deck.pop(), deck.pop()];

    const nextChips = chips - bet;
    setChips(nextChips);
    persist(nextChips, stats, claimed);

    const playerNatural = handValue(player) === 21;
    const dealerNatural = handValue(dealer) === 21;

    if (playerNatural || dealerNatural) {
      if (playerNatural && dealerNatural) {
        finishRound({
          player,
          dealer,
          deck,
          wager: bet,
          outcome: "push",
          bankroll: nextChips,
        });
      } else if (playerNatural) {
        finishRound({
          player,
          dealer,
          deck,
          wager: bet,
          outcome: "win",
          blackjack: true,
          bankroll: nextChips,
        });
      } else {
        finishRound({
          player,
          dealer,
          deck,
          wager: bet,
          outcome: "loss",
          bankroll: nextChips,
        });
      }

      return;
    }

    setGame({
      phase: "playing",
      player,
      dealer,
      deck,
      bet,
      result: "",
      message: "",
    });
  }

  function hit() {
    if (game.phase !== "playing") return;

    setHint(null);

    const player = [...game.player, game.deck.pop()];
    const nextGame = { ...game, player };

    if (handValue(player) > 21) {
      finishRound({
        ...nextGame,
        wager: game.bet,
        outcome: "loss",
      });
    } else {
      setGame(nextGame);
    }
  }

  function stand() {
    if (game.phase !== "playing") return;

    setHint(null);

    const dealer = [...game.dealer];
    const deck = [...game.deck];

    while (handValue(dealer) < 17) {
      dealer.push(deck.pop());
    }

    const playerTotal = handValue(game.player);
    const dealerTotal = handValue(dealer);

    const outcome =
      dealerTotal > 21 || playerTotal > dealerTotal
        ? "win"
        : playerTotal < dealerTotal
          ? "loss"
          : "push";

    finishRound({
      player: game.player,
      dealer,
      deck,
      wager: game.bet,
      outcome,
    });
  }

  function doubleDown() {
    if (
      game.phase !== "playing" ||
      game.player.length !== 2 ||
      chips < game.bet
    ) {
      return;
    }

    setHint(null);

    const nextChips = chips - game.bet;
    const wager = game.bet * 2;
    const player = [...game.player, game.deck.pop()];
    const deck = [...game.deck];

    setChips(nextChips);
    persist(nextChips, stats, claimed);

    if (handValue(player) > 21) {
      finishRound({
        player,
        dealer: game.dealer,
        deck,
        wager,
        outcome: "loss",
        bankroll: nextChips,
      });
    } else {
      const dealer = [...game.dealer];

      while (handValue(dealer) < 17) {
        dealer.push(deck.pop());
      }

      const dealerTotal = handValue(dealer);
      const playerTotal = handValue(player);

      const outcome =
        dealerTotal > 21 || playerTotal > dealerTotal
          ? "win"
          : playerTotal < dealerTotal
            ? "loss"
            : "push";

      finishRound({
        player,
        dealer,
        deck,
        wager,
        outcome,
        bankroll: nextChips,
      });
    }
  }

  function showHint() {
    if (game.phase !== "playing" || !game.dealer[0]) return;

    setHint(
      getHint(game.player, game.dealer[0], chips, game.bet)
    );
  }

  function claimQuest(quest) {
    if (
      claimed.includes(quest.id) ||
      stats[quest.id] < quest.goal
    ) {
      return;
    }

    const nextChips = chips + quest.reward;
    const nextClaimed = [...claimed, quest.id];

    setChips(nextChips);
    setClaimed(nextClaimed);
    persist(nextChips, stats, nextClaimed);
  }

  const playerTotal = handValue(game.player);
  const dealerTotal = handValue(game.dealer);
  const isPlaying = game.phase === "playing";
  const canStart = !isPlaying && chips >= bet;

  const statusText =
    game.phase === "idle"
      ? "Marty shuffled the deck. Allegedly."
      : isPlaying
        ? "Your move. Marty is judging your posture."
        : game.message;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Marty's Den 21 home">
          <span className="brand-mark">♠</span>
          <span>
            MARTY'S <span className="brand-light">DEN 21</span>
          </span>
        </a>

        <div className="topbar-right">
          <button
            className={`music-button ${musicOn ? "music-active" : ""}`}
            onClick={toggleMusic}
            aria-label={musicOn ? "Turn music off" : "Turn music on"}
          >
            {musicOn ? "♫ Music on" : "♫ Music off"}
          </button>

          {musicOn && (
            <input
              className="volume-control"
              type="range"
              min="0"
              max="100"
              value={musicVolume}
              onChange={(e) => changeVolume(e.target.value)}
              aria-label="Music volume"
            />
          )}

          <span className="online-indicator">
            <i /> MARTY'S ON SHIFT
          </span>

          <div className="wallet">
            <span className="coin-icon">◉</span>
            <span>{chips.toLocaleString()}</span>
            <small>CHIPS</small>
          </div>
        </div>
      </header>

      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            MARTY'S BACKROOM BLACKJACK
          </div>
          <h1>
            Feeling lucky? <span>Marty isn't.</span>
          </h1>
          <p>He's a raccoon. He's bad at math. Somehow, it's his table.</p>
        </div>

        <div className="streak-card">
          <div>
            <small>WIN STREAK</small>
            <strong>
              {stats.streak}{" "}
              <span>{stats.streak === 1 ? "win" : "wins"}</span>
            </strong>
          </div>
          <span className="streak-best">BEST {stats.bestStreak}</span>
        </div>
      </section>

      <div className="dashboard">
        <aside className="quest-panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">EXTRA REWARDS</span>
              <h2>Side quests</h2>
            </div>
            <span className="quest-count">
              {claimed.length}/{QUESTS.length}
            </span>
          </div>

          <p className="panel-intro">
            Complete challenges to earn bonus chips.
          </p>

          <div className="quest-list">
            {QUESTS.map((quest) => {
              const progress = Math.min(
                stats[quest.id] ?? 0,
                quest.goal
              );

              const isClaimed = claimed.includes(quest.id);
              const isReady =
                progress >= quest.goal && !isClaimed;

              return (
                <article
                  className={`quest-card ${isClaimed ? "quest-done" : ""}`}
                  key={quest.id}
                >
                  <div className="quest-card-top">
                    <span className="quest-icon">{quest.icon}</span>
                    <span
                      className={`quest-state ${
                        isClaimed
                          ? "state-done"
                          : isReady
                            ? "state-ready"
                            : ""
                      }`}
                    >
                      {isClaimed
                        ? "CLAIMED"
                        : isReady
                          ? "READY"
                          : "IN PROGRESS"}
                    </span>
                  </div>

                  <h3>{quest.name}</h3>
                  <p>{quest.description}</p>

                  <div className="quest-progress-line">
                    <div className="progress-track">
                      <span
                        style={{
                          width: `${(progress / quest.goal) * 100}%`,
                        }}
                      />
                    </div>
                    <small>
                      {progress}/{quest.goal}
                    </small>
                  </div>

                  <div className="quest-footer">
                    <span>
                      <b>◉ {quest.reward}</b> bonus chips
                    </span>
                    <button
                      className="claim-button"
                      disabled={!isReady}
                      onClick={() => claimQuest(quest)}
                    >
                      {isClaimed
                        ? "DONE ✓"
                        : isReady
                          ? "CLAIM"
                          : "LOCKED"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="quest-tip">
            <span>✧</span>
            <p>Marty says he can count cards. Marty is a raccoon.</p>
          </div>
        </aside>

        <section className="table-column" aria-label="Blackjack table">
          <div className="table-frame">
            <div className="table-topline">
              <span>
                BLACKJACK <b>21</b>
              </span>
              <span className="table-label">
                <i /> DEALER: MARTY
              </span>
            </div>

            <div className="felt">
              <div className="table-rule">
                <span>MARTY STANDS ON 17</span>
              </div>

              <div className="hand-area dealer-area">
                <div className="hand-label">
                  <span className="dealer-mascot">🦝</span>
                  <span>MARTY · DEALER</span>
                  <b>
                    {isPlaying
                      ? "?"
                      : game.dealer.length
                        ? dealerTotal
                        : "—"}
                  </b>
                </div>

                <div className="cards-row">
                  {game.dealer.map((card, index) => (
                    <PlayingCard
                      key={`${card.rank}${card.suit}-${index}`}
                      card={card}
                      hidden={isPlaying && index === 1}
                      animate={
                        game.phase === "playing" && index > 0
                      }
                    />
                  ))}

                  {!game.dealer.length && (
                    <span className="empty-hand">
                      Waiting for the next hand
                    </span>
                  )}
                </div>
              </div>

              <div
                className={`round-message ${
                  game.result ? `message-${game.result}` : ""
                }`}
                aria-live="polite"
              >
                <span className="message-line" />
                <strong>{statusText}</strong>
                <span className="message-line" />
              </div>

              <div className="hand-area player-area">
                <div className="hand-label">
                  <span>YOUR HAND</span>
                  <b>{game.player.length ? playerTotal : "—"}</b>
                </div>

                <div className="cards-row">
                  {game.player.map((card, index) => (
                    <PlayingCard
                      key={`${card.rank}${card.suit}-${index}`}
                      card={card}
                      animate={
                        game.phase === "playing" && index > 1
                      }
                    />
                  ))}

                  {!game.player.length && (
                    <span className="empty-hand">
                      Your cards will appear here
                    </span>
                  )}
                </div>
              </div>

              <div className="felt-bottom-label">
                MARTY'S DEN · ESTABLISHED FIVE MINUTES AGO
              </div>
            </div>

            <div className="table-bottomline">
              <span>VIRTUAL CHIPS · NO REAL-MONEY PLAY</span>
              <span>GOOD LUCK</span>
            </div>
          </div>

          {isPlaying && (
            <div className="hint-section">
              <button className="hint-button" onClick={showHint}>
                <span>✦</span> GET A HINT
              </button>

              {hint && (
                <div className="hint-result" aria-live="polite">
                  <div className="hint-result-top">
                    <span>BLACKJACK ADVICE</span>
                    <strong>{hint.action}</strong>
                  </div>
                  <p>{hint.reason}</p>
                  <small>
                    Basic strategy guidance. The result is never guaranteed.
                  </small>
                </div>
              )}
            </div>
          )}

          <div className="control-panel">
            <div className="bet-control">
              <div className="control-label">
                <span>YOUR BET</span>
                <small>SELECT YOUR WAGER</small>
              </div>

              <div className="bet-options">
                {[10, 25, 50, 100].map((amount) => (
                  <button
                    key={amount}
                    className={`bet-chip ${
                      bet === amount ? "selected" : ""
                    }`}
                    disabled={isPlaying || chips < amount}
                    onClick={() => setBet(amount)}
                  >
                    <span>◉</span> {amount}
                  </button>
                ))}
              </div>
            </div>

            <div className="action-buttons">
              {isPlaying ? (
                <>
                  <button
                    className="action-button secondary-action"
                    onClick={stand}
                  >
                    STAND
                  </button>

                  <button
                    className="action-button secondary-action"
                    onClick={doubleDown}
                    disabled={
                      game.player.length !== 2 ||
                      chips < game.bet
                    }
                  >
                    DOUBLE
                  </button>

                  <button
                    className="action-button primary-action"
                    onClick={hit}
                  >
                    HIT
                  </button>
                </>
              ) : (
                <button
                  className="action-button primary-action deal-button"
                  onClick={startRound}
                  disabled={!canStart}
                >
                  {game.phase === "done" ? "PLAY AGAIN" : "DEAL CARDS"}
                  <span className="button-arrow">→</span>
                </button>
              )}
            </div>
          </div>

          {!isPlaying && chips < bet && (
            <p className="no-chips-note">
              Not enough chips for this bet. Choose a smaller wager.
            </p>
          )}

          <div className="stats-strip">
            <div>
              <small>WINS</small>
              <strong>{stats.wins}</strong>
            </div>
            <div>
              <small>LOSSES</small>
              <strong>{stats.losses}</strong>
            </div>
            <div>
              <small>BLACKJACKS</small>
              <strong>{stats.blackjacks}</strong>
            </div>
            <div>
              <small>BEST STREAK</small>
              <strong>{stats.bestStreak}</strong>
            </div>
          </div>
        </section>
      </div>

      <footer className="page-footer">
        <span>MARTY'S DEN 21</span>
        <span>VIRTUAL CHIPS · JUST FOR FUN</span>
      </footer>
    </main>
  );
}

export default App;
