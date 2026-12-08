import React, { useState } from "react";

const SUITS = ["♠", "♥", "♣", "♦"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const STARTING_CHIPS = 500;
const QUESTS = [
  { id: "wins", icon: "♟", name: "Make Marty sweat", description: "Win 3 hands. He hates that.", goal: 3, reward: 100 },
  { id: "blackjacks", icon: "♠", name: "Show-off behaviour", description: "Hit a natural blackjack", goal: 1, reward: 150 },
  { id: "fiveCards", icon: "▤", name: "This is fine", description: "Reach 5 cards without busting", goal: 1, reward: 125 },
];

function freshDeck() {
  const cards = SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank })));
  for (let index = cards.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[swapIndex]] = [cards[swapIndex], cards[index]];
  }
  return cards;
}

function handValue(cards) {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    if (card.rank === "A") {
      total += 11;
      aces += 1;
    } else {
      total += ["J", "Q", "K"].includes(card.rank) ? 10 : Number(card.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function readSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem("lucky-table-save"));
    if (saved && Number.isFinite(saved.chips) && saved.stats && Array.isArray(saved.claimed)) {
      return saved;
    }
  } catch {
    // Start fresh if saved browser data is unavailable or malformed.
  }
  return {
    chips: STARTING_CHIPS,
    stats: { wins: 0, losses: 0, pushes: 0, blackjacks: 0, fiveCards: 0, streak: 0, bestStreak: 0 },
    claimed: [],
  };
}

function PlayingCard({ card, hidden = false, animate = false }) {
  if (hidden) {
    return <div className={`playing-card card-back ${animate ? "deal-in" : ""}`} aria-label="Face-down card" />;
  }
  const red = card.suit === "♥" || card.suit === "♦";
  return (
    <div className={`playing-card ${red ? "red-card" : ""} ${animate ? "deal-in" : ""}`} aria-label={`${card.rank} of ${card.suit}`}>
      <span className="card-corner">{card.rank}<br />{card.suit}</span>
      <span className="card-center">{card.suit}</span>
      <span className="card-corner bottom-corner">{card.rank}<br />{card.suit}</span>
    </div>
  );
}

function App() {
  const saved = useState(readSavedState)[0];
  const [chips, setChips] = useState(saved.chips);
  const [stats, setStats] = useState(saved.stats);
  const [claimed, setClaimed] = useState(saved.claimed);
  const [bet, setBet] = useState(25);
  const [game, setGame] = useState({ phase: "idle", player: [], dealer: [], deck: [], bet: 0, result: "" });

  function persist(nextChips, nextStats, nextClaimed) {
    try {
      localStorage.setItem("lucky-table-save", JSON.stringify({
        chips: nextChips,
        stats: nextStats,
        claimed: nextClaimed,
      }));
    } catch {
      // The game remains playable when browser storage is disabled.
    }
  }

  function finishRound({ player, dealer, deck, wager, outcome, blackjack = false, bankroll = chips }) {
    const payout = outcome === "win" ? wager * (blackjack ? 2.5 : 2) : outcome === "push" ? wager : 0;
    const nextChips = bankroll + payout;
    const nextStats = {
      ...stats,
      wins: stats.wins + (outcome === "win" ? 1 : 0),
      losses: stats.losses + (outcome === "loss" ? 1 : 0),
      pushes: stats.pushes + (outcome === "push" ? 1 : 0),
      blackjacks: stats.blackjacks + (blackjack ? 1 : 0),
      fiveCards: stats.fiveCards + (player.length >= 5 && handValue(player) <= 21 ? 1 : 0),
      streak: outcome === "win" ? stats.streak + 1 : 0,
      bestStreak: outcome === "win" ? Math.max(stats.bestStreak, stats.streak + 1) : stats.bestStreak,
    };
    const messages = {
      win: blackjack ? "BLACKJACK! Marty says he meant to do that." : "You win. Marty is checking the rulebook again.",
      loss: handValue(player) > 21 ? "Bust. Marty says this was your idea." : "Marty wins. He will be weird about it.",
      push: "A push. Nobody wins. Marty still takes credit.",
    };
    setChips(nextChips);
    setStats(nextStats);
    setGame({ phase: "done", player, dealer, deck, bet: wager, result: outcome, message: messages[outcome] });
    persist(nextChips, nextStats, claimed);
  }

  function startRound() {
    if (chips < bet || bet <= 0) return;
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
        finishRound({ player, dealer, deck, wager: bet, outcome: "push", bankroll: nextChips });
      } else if (playerNatural) {
        finishRound({ player, dealer, deck, wager: bet, outcome: "win", blackjack: true, bankroll: nextChips });
      } else {
        finishRound({ player, dealer, deck, wager: bet, outcome: "loss", bankroll: nextChips });
      }
      return;
    }
    setGame({ phase: "playing", player, dealer, deck, bet, result: "", message: "" });
  }

  function hit() {
    if (game.phase !== "playing") return;
    const player = [...game.player, game.deck.pop()];
    const nextGame = { ...game, player };
    if (handValue(player) > 21) {
      finishRound({ ...nextGame, wager: game.bet, outcome: "loss" });
    } else {
      setGame(nextGame);
    }
  }

  function stand() {
    if (game.phase !== "playing") return;
    const dealer = [...game.dealer];
    const deck = [...game.deck];
    while (handValue(dealer) < 17) dealer.push(deck.pop());
    const playerTotal = handValue(game.player);
    const dealerTotal = handValue(dealer);
    const outcome = dealerTotal > 21 || playerTotal > dealerTotal
      ? "win"
      : playerTotal < dealerTotal
        ? "loss"
        : "push";
    finishRound({ player: game.player, dealer, deck, wager: game.bet, outcome });
  }

  function doubleDown() {
    if (game.phase !== "playing" || game.player.length !== 2 || chips < game.bet) return;
    const nextChips = chips - game.bet;
    const wager = game.bet * 2;
    const player = [...game.player, game.deck.pop()];
    const deck = [...game.deck];
    setChips(nextChips);
    persist(nextChips, stats, claimed);
    if (handValue(player) > 21) {
      finishRound({ player, dealer: game.dealer, deck, wager, outcome: "loss", bankroll: nextChips });
    } else {
      const dealer = [...game.dealer];
      while (handValue(dealer) < 17) dealer.push(deck.pop());
      const dealerTotal = handValue(dealer);
      const playerTotal = handValue(player);
      const outcome = dealerTotal > 21 || playerTotal > dealerTotal
        ? "win"
        : playerTotal < dealerTotal
          ? "loss"
          : "push";
      finishRound({ player, dealer, deck, wager, outcome, bankroll: nextChips });
    }
  }

  function claimQuest(quest) {
    if (claimed.includes(quest.id) || stats[quest.id] < quest.goal) return;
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
  const statusText = game.phase === "idle"
    ? "Marty shuffled the deck. Allegedly."
    : isPlaying
      ? "Your move. Marty is judging your posture."
      : game.message;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Marty's Den 21 home">
          <span className="brand-mark">🐾</span>
          <span>MARTY'S <span className="brand-light">DEN 21</span></span>
        </a>
        <div className="topbar-right">
          <span className="online-indicator"><i /> MARTY'S ON SHIFT</span>
          <span className="topbar-divider" />
          <div className="wallet"><span className="coin-icon">◉</span><span>{chips.toLocaleString()}</span><small>CHIPS</small></div>
          <button className="avatar" aria-label="Player profile">?</button>
        </div>
      </header>

      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="sparkle">✦</span> MARTY'S BACKROOM BLACKJACK · HUMANS WELCOME</div>
          <h1>Feeling lucky? <span>Marty isn't.</span></h1>
          <p>He's a raccoon. He's bad at math. Somehow, it's his table.</p>
        </div>
        <div className="streak-card">
          <span className="streak-flame">♨</span>
          <div><small>MARTY'S CURRENT PANIC</small><strong>{stats.streak} <span>{stats.streak === 1 ? "win" : "wins"}</span></strong></div>
          <span className="streak-best">MAX {stats.bestStreak}</span>
        </div>
      </section>

      <div className="dashboard">
        <aside className="quest-panel">
          <div className="panel-heading">
            <div><span className="section-kicker">OPTIONAL NONSENSE</span><h2>Side quests <span className="quest-spark">✦</span></h2></div>
            <span className="quest-count">{claimed.length}/{QUESTS.length}</span>
          </div>
          <p className="panel-intro">Do something impressive. Get paid in pretend money.</p>
          <div className="quest-list">
            {QUESTS.map((quest) => {
              const progress = Math.min(stats[quest.id] ?? 0, quest.goal);
              const isClaimed = claimed.includes(quest.id);
              const isReady = progress >= quest.goal && !isClaimed;
              return (
                <article className={`quest-card ${isClaimed ? "quest-done" : ""}`} key={quest.id}>
                  <div className="quest-card-top">
                    <span className="quest-icon">{quest.icon}</span>
                    <span className={`quest-state ${isClaimed ? "state-done" : isReady ? "state-ready" : ""}`}>
                      {isClaimed ? "CLAIMED" : isReady ? "READY" : "IN PROGRESS"}
                    </span>
                  </div>
                  <h3>{quest.name}</h3>
                  <p>{quest.description}</p>
                  <div className="quest-progress-line">
                    <div className="progress-track"><span style={{ width: `${(progress / quest.goal) * 100}%` }} /></div>
                    <small>{progress}/{quest.goal}</small>
                  </div>
                  <div className="quest-footer">
                    <span><b>◉ {quest.reward}</b> bonus chips</span>
                    <button className="claim-button" disabled={!isReady} onClick={() => claimQuest(quest)}>
                      {isClaimed ? "DONE ✓" : isReady ? "CLAIM" : "LOCKED"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="quest-tip"><span>✧</span><p>Marty says he can count cards. Marty is a raccoon.</p></div>
        </aside>

        <section className="table-column" aria-label="Blackjack table">
          <div className="table-frame">
            <div className="table-topline"><span>BLACKJACK <b>21</b></span><span className="table-label"><i /> MANAGEMENT: ONE RACCOON</span></div>
            <div className="felt">
              <div className="felt-ornament ornament-left">✳</div>
              <div className="felt-ornament ornament-right">✳</div>
              <div className="table-rule"><span>MARTY STANDS ON 17. HE'S VERY FIRM ABOUT IT.</span></div>

              <div className="hand-area dealer-area">
                <div className="hand-label"><span className="dealer-mascot">🦝</span><span>MARTY · DEALER</span><b>{isPlaying ? "?" : game.dealer.length ? dealerTotal : "—"}</b></div>
                <div className="cards-row">
                  {game.dealer.map((card, index) => (
                    <PlayingCard key={`${card.rank}${card.suit}-${index}`} card={card} hidden={isPlaying && index === 1} animate={game.phase === "playing" && index > 0} />
                  ))}
                  {!game.dealer.length && <span className="empty-hand">Marty's on a snack break</span>}
                </div>
              </div>

              <div className={`round-message ${game.result ? `message-${game.result}` : ""}`} aria-live="polite">
                <span className="message-line" />
                <strong>{statusText}</strong>
                <span className="message-line" />
              </div>

              <div className="hand-area player-area">
                <div className="hand-label"><span>YOU, APPARENTLY</span><b>{game.player.length ? playerTotal : "—"}</b></div>
                <div className="cards-row">
                  {game.player.map((card, index) => <PlayingCard key={`${card.rank}${card.suit}-${index}`} card={card} animate={game.phase === "playing" && index > 1} />)}
                  {!game.player.length && <span className="empty-hand">Your questionable decisions go here</span>}
                </div>
              </div>
              <div className="felt-bottom-label">✦ &nbsp; MARTY'S HOUSE · MARTY'S RULES &nbsp; ✦</div>
            </div>
            <div className="table-bottomline"><span>♣ &nbsp; VIRTUAL CHIPS · ZERO FINANCIAL ADVICE</span><span>GOOD LUCK, YOU'LL NEED IT</span></div>
          </div>

          <div className="control-panel">
            <div className="bet-control">
              <div className="control-label"><span>YOUR BET</span><small>MARTY ACCEPTS CHIPS ONLY</small></div>
              <div className="bet-options">
                {[10, 25, 50, 100].map((amount) => (
                  <button key={amount} className={`bet-chip ${bet === amount ? "selected" : ""}`} disabled={isPlaying || chips < amount} onClick={() => setBet(amount)}>
                    <span>◉</span>{amount}
                  </button>
                ))}
              </div>
            </div>
            <div className="action-buttons">
              {isPlaying ? (
                <>
                  <button className="action-button secondary-action" onClick={stand}><span>Ⅱ</span> I'M GOOD</button>
                  <button className="action-button secondary-action" onClick={doubleDown} disabled={game.player.length !== 2 || chips < game.bet}><span>×2</span> DOUBLE IT</button>
                  <button className="action-button primary-action" onClick={hit}><span>＋</span> ONE MORE</button>
                </>
              ) : (
                <button className="action-button primary-action deal-button" onClick={startRound} disabled={!canStart}>
                  <span>♠</span> {game.phase === "done" ? "MAKE ANOTHER BAD CALL" : "DEAL ME IN"} <span className="button-arrow">→</span>
                </button>
              )}
            </div>
          </div>
          {!isPlaying && chips < bet && <p className="no-chips-note">Short on chips? Marty says “have you tried winning?” Rude, but fair.</p>}

          <div className="stats-strip">
            <div><span className="stat-icon">↗</span><small>MARTY'S HUMILIATIONS</small><strong>{stats.wins}</strong></div>
            <div><span className="stat-icon">♧</span><small>BLACKJACKS (SHOW-OFF)</small><strong>{stats.blackjacks}</strong></div>
            <div><span className="stat-icon">◎</span><small>BAD IDEAS LOGGED</small><strong>{stats.wins + stats.losses + stats.pushes}</strong></div>
            <div><span className="stat-icon">◈</span><small>BEST RUN, SOMEHOW</small><strong>{stats.bestStreak}</strong></div>
          </div>
        </section>
      </div>
      <footer className="page-footer"><span>MARTY'S DEN 21 · EST. FIVE MINUTES AGO</span><span>THE RACCOON IS NOT A FINANCIAL ADVISOR <b>✦</b></span></footer>
    </main>
  );
}

export default App;
