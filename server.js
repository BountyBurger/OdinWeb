
import { WebSocketServer } from 'ws';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import { v4 as uuidv4 } from 'uuid';
import { loadEnv } from './loadEnv.js';

loadEnv();

const DB_FILENAME = './game.db';

// --- LOGGING SYSTEM ---
const verbosity = process.argv.includes('-vv') ? 2 : (process.argv.includes('-v') ? 1 : 0);

function log(level, message, data = null) {
    if (level <= verbosity) {
        const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
        const prefix = level === 2 ? '[DEBUG]' : (level === 1 ? '[INFO]' : '[BASIC]');
        console.log(`${timestamp} ${prefix} ${message}`);
        if (data && level === 2) {
            console.dir(data, { depth: null });
        }
    }
}

log(0, `Server starting... Verbosity level: ${verbosity}`);

// --- GAME LOGIC CONSTANTS & UTILS ---
const COLORS = ['yellow', 'blue', 'green', 'pink', 'brown', 'red'];
const MAX_NUMBER = 9;

const createDeck = () => {
    const deck = [];
    COLORS.forEach(color => {
        for (let i = 1; i <= MAX_NUMBER; i++) {
            deck.push({ id: `${color}-${i}`, color: color, number: i });
        }
    });
    return deck;
};

const shuffleDeck = (deck) => {
    const newDeck = [...deck];
    for (let i = newDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
    }
    return newDeck;
};

const getCombinationValue = (cards) => {
    if (!cards || cards.length === 0) return 0;
    const sortedValues = cards.map(c => c.number).sort((a, b) => b - a);
    return parseInt(sortedValues.join(''), 10);
};

const isHomogeneous = (cards) => {
    if (cards.length <= 1) return true;
    const firstColor = cards[0].color;
    const firstNumber = cards[0].number;
    const allSameColor = cards.every(c => c.color === firstColor);
    const allSameNumber = cards.every(c => c.number === firstNumber);
    return allSameColor || allSameNumber;
};

const isValidCombination = (cardsToPlay, centerCards) => {
    if (!cardsToPlay || cardsToPlay.length === 0) return { valid: false, reason: "No cards selected" };
    if (!isHomogeneous(cardsToPlay)) return { valid: false, reason: "Not homogeneous" };
    if (!centerCards || centerCards.length === 0) {
        if (cardsToPlay.length !== 1) return { valid: false, reason: "Must play exactly one card" };
        return { valid: true };
    }
    const playValue = getCombinationValue(cardsToPlay);
    const centerValue = getCombinationValue(centerCards);
    if (playValue <= centerValue) return { valid: false, reason: "Value too low" };
    const centerCount = centerCards.length;
    const playCount = cardsToPlay.length;
    if (playCount !== centerCount && playCount !== centerCount + 1) return { valid: false, reason: "Wrong card count" };
    return { valid: true };
};

// --- DATABASE & SESSION MANAGEMENT ---
let db;
const games = new Map(); // sessionCode -> gameState

async function initDB() {
    db = await open({ filename: DB_FILENAME, driver: sqlite3.Database });
    await db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      code TEXT PRIMARY KEY,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
    log(0, 'Database initialized.');
}

initDB().catch(err => {
    log(0, 'CRITICAL: Database initialization failed', err);
});

function generateSessionCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 5; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    return code;
}

const bindAddress = process.env.WS_BIND_ADDRESS || process.env.BIND_ADDRESS || '127.0.0.1';
const wsArgIndex = process.argv.indexOf('-w');
const wsPort = (wsArgIndex !== -1 && process.argv[wsArgIndex + 1])
    ? parseInt(process.argv[wsArgIndex + 1], 10)
    : parseInt(process.env.WS_PORT || '9999', 10);

const wss = new WebSocketServer({ host: bindAddress, port: wsPort });

function broadcast(sessionCode) {
    const game = games.get(sessionCode);
    if (!game) {
        log(2, `Broadcasting failed: Game not found for code ${sessionCode}`);
        return;
    }

    log(2, `Broadcasting state to ${game.players.length} players in session ${sessionCode}`);

    game.players.forEach(p => {
        const ws = p.socket;
        if (ws && ws.readyState === 1) {
            const filteredPlayers = game.players.map((other) => {
                if (other.id === p.id) {
                    return { id: other.id, name: other.name, hand: other.hand, score: other.score };
                } else {
                    return { id: other.id, name: other.name, handCount: other.hand.length, score: other.score };
                }
            });

            const stateUpdate = {
                type: 'STATE_UPDATE',
                state: {
                    players: filteredPlayers,
                    tableCenter: game.tableCenter,
                    activePlayerIndex: game.activePlayerIndex,
                    gameStatus: game.gameStatus,
                    turnPhase: game.turnPhase,
                    mancheNumber: game.mancheNumber,
                    message: game.message,
                    myId: p.id,
                    myIndex: game.players.findIndex(pl => pl.id === p.id),
                    sessionCode: game.sessionCode,
                    scoreLimit: game.scoreLimit,
                    maxPlayers: game.maxPlayers || 4,
                    turnTimeRemaining: game.turnTimeRemaining !== undefined ? game.turnTimeRemaining : null
                }
            };
            ws.send(JSON.stringify(stateUpdate));
        } else {
            log(2, `Player ${p.name} (${p.id}) socket not ready for broadcast`);
        }
    });
}

// --- TURN TIMER SYSTEM ---
function stopTurnTimer(game) {
    if (game.timerInterval) {
        clearInterval(game.timerInterval);
        game.timerInterval = null;
    }
    game.turnTimeRemaining = null;
}

function startTurnTimer(sessionCode) {
    const game = games.get(sessionCode);
    if (!game) return;

    // Clear existing timer if any
    stopTurnTimer(game);

    // Only run timer if game status is PLAYING
    if (game.gameStatus !== 'PLAYING') {
        return;
    }

    game.turnTimeRemaining = 60;

    // Broadcast initial state with 60 seconds
    broadcast(sessionCode);

    game.timerInterval = setInterval(() => {
        const currentGame = games.get(sessionCode);
        if (!currentGame || currentGame.gameStatus !== 'PLAYING') {
            if (currentGame) {
                stopTurnTimer(currentGame);
            }
            return;
        }

        currentGame.turnTimeRemaining -= 1;

        if (currentGame.turnTimeRemaining <= 0) {
            stopTurnTimer(currentGame);
            skipCurrentPlayerTurn(currentGame);
        } else {
            broadcast(sessionCode);
        }
    }, 1000);
}

function skipCurrentPlayerTurn(game) {
    if (!game || game.gameStatus !== 'PLAYING') return;

    const currentPlayer = game.players[game.activePlayerIndex];
    log(1, `Time out: Skipping turn for ${currentPlayer.name}`);

    if (game.turnPhase === 'PICKUP') {
        // Automatically pick the first card from the center
        if (game.tableCenter && game.tableCenter.cards && game.tableCenter.cards.length > 0) {
            const pickedCard = game.tableCenter.cards[0];
            currentPlayer.hand.push(pickedCard);
            log(1, `Auto-picked ${pickedCard.color} ${pickedCard.number} for ${currentPlayer.name} due to timeout`);
        }

        game.tableCenter = { cards: game.pendingPlay.cards, playedBy: currentPlayer.id };
        game.activePlayerIndex = (game.activePlayerIndex + 1) % game.players.length;
        game.turnPhase = 'SELECT';
        game.pendingPlay = null;
        game.message = `${currentPlayer.name} ran out of time. Auto-picked a card. ${game.players[game.activePlayerIndex].name}'s turn.`;
    } else {
        // SELECT phase
        const centerEmpty = !game.tableCenter.cards || game.tableCenter.cards.length === 0;
        if (centerEmpty) {
            // Cannot pass normally, but we force turn transition and center remains empty
            game.activePlayerIndex = (game.activePlayerIndex + 1) % game.players.length;
            game.message = `${currentPlayer.name} ran out of time. Turn skipped. ${game.players[game.activePlayerIndex].name}'s turn.`;
        } else {
            // Normal pass flow
            let nextIdx = (game.activePlayerIndex + 1) % game.players.length;
            if (game.tableCenter.playedBy === game.players[nextIdx].id) {
                game.tableCenter = { cards: [], playedBy: null };
                game.message = `${currentPlayer.name} ran out of time and passed. Round over! Center cleared. ${game.players[nextIdx].name}'s turn.`;
            } else {
                game.message = `${currentPlayer.name} ran out of time and passed. ${game.players[nextIdx].name}'s turn.`;
            }
            game.activePlayerIndex = nextIdx;
        }
    }

    // Start the timer for the next player and broadcast
    startTurnTimer(game.sessionCode);
}

function initGame(sessionCode, isNewGame = true) {
    const game = games.get(sessionCode);
    log(1, `${isNewGame ? 'Initializing' : 'Starting next manche for'} game session: ${sessionCode}`);
    const deck = shuffleDeck(createDeck());
    let cardIdx = 0;
    game.players.forEach(p => {
        p.hand = deck.slice(cardIdx, cardIdx + 9);
        cardIdx += 9;
        if (isNewGame) p.score = 0;
    });
    game.deck = deck.slice(cardIdx);
    game.tableCenter = { cards: [], playedBy: null };
    game.activePlayerIndex = Math.floor(Math.random() * game.players.length);
    game.gameStatus = 'PLAYING';
    game.turnPhase = 'SELECT';
    if (isNewGame) {
        game.mancheNumber = 1;
    } else {
        game.mancheNumber = (game.mancheNumber || 1) + 1;
    }
    game.message = `${game.players[game.activePlayerIndex].name} starts the ${isNewGame ? 'game' : 'round'}!`;

    log(2, `Game ${isNewGame ? 'initialized' : 'manche started'} with random first player index: ${game.activePlayerIndex}`);
    startTurnTimer(sessionCode);
}

async function handlePlayerDisconnect(ws) {
    const { sessionCode, playerId } = ws;
    if (!sessionCode) return;

    log(2, `Connection closed (Player: ${playerId || 'Unknown'}, Session: ${sessionCode})`);

    const game = games.get(sessionCode);
    if (!game) return;

    // Check if all players in this game are disconnected
    const allDisconnected = game.players.every(p => !p.socket || p.socket.readyState !== 1 || p.socket === ws);

    if (allDisconnected) {
        log(1, `All players disconnected from game ${sessionCode}. Cleaning up game and connections.`);

        // Stop timer if running
        stopTurnTimer(game);

        // Close any remaining open or connecting sockets for this game
        game.players.forEach(p => {
            if (p.socket) {
                try {
                    if (p.socket.readyState === 0 || p.socket.readyState === 1) {
                        p.socket.close();
                    }
                } catch (e) {
                    log(2, `Error closing socket for player ${p.id}`, e);
                }
            }
        });

        // Delete game from memory
        games.delete(sessionCode);

        // Delete session from DB
        try {
            if (db) {
                await db.run('DELETE FROM sessions WHERE LOWER(code) = LOWER(?)', sessionCode);
                log(1, `Deleted session ${sessionCode} from database.`);
            }
        } catch (err) {
            log(0, `Error deleting session ${sessionCode} from database`, err);
        }
    }
}

wss.on('connection', (ws) => {
    log(2, 'New WebSocket connection attempt');

    ws.on('message', async (message) => {
        try {
            const data = JSON.parse(message);
            const { type } = data;
            log(2, `Received message: ${type}`, data);

            if (type === 'CREATE_GAME') {
                const code = generateSessionCode();
                log(1, `Creating new game session: ${code}`);

                await db.run('INSERT INTO sessions (code) VALUES (?)', code);
                const playerId = uuidv4();

                const nickname = data.nickname || 'Player 1';
                const scoreLimit = data.targetScore || 15;
                const maxPlayers = data.maxPlayers ? Math.min(Math.max(parseInt(data.maxPlayers, 10) || 4, 2), 6) : 4;

                games.set(code, {
                    players: [{ id: playerId, name: nickname, socket: ws, hand: [], score: 0 }],
                    gameStatus: 'LOBBY',
                    sessionCode: code,
                    scoreLimit: scoreLimit,
                    maxPlayers: maxPlayers
                });

                ws.sessionCode = code;
                ws.playerId = playerId;

                ws.send(JSON.stringify({ type: 'JOIN_SUCCESS', code, playerId }));
                broadcast(code);
                log(2, `Game session ${code} created for player ${playerId}`);
            }

            else if (type === 'JOIN_GAME') {
                const { code } = data;
                log(1, `Join attempt for code: ${code}`);

                // Case-insensitive check
                const session = await db.get('SELECT * FROM sessions WHERE LOWER(code) = LOWER(?)', code);

                if (session) {
                    log(2, `Session found in DB: ${session.code}`);
                    const game = games.get(session.code);

                    if (game) {
                        const targetPlayerCount = game.maxPlayers || 4;
                        if (game.players.length >= targetPlayerCount) {
                            log(1, `Join failed: Game ${session.code} is full`);
                            ws.send(JSON.stringify({ type: 'ERROR', message: 'Game full' }));
                            return;
                        }

                        const playerId = uuidv4();
                        const nickname = data.nickname || `Player ${game.players.length + 1}`;
                        game.players.push({
                            id: playerId,
                            name: nickname,
                            socket: ws,
                            hand: [],
                            score: 0
                        });

                        ws.sessionCode = session.code;
                        ws.playerId = playerId;

                        log(1, `Player joined game ${session.code}. Total players: ${game.players.length}`);
                        ws.send(JSON.stringify({ type: 'JOIN_SUCCESS', code: session.code, playerId }));

                        if (game.players.length === targetPlayerCount) {
                            log(1, `Game ${session.code} is now full, starting game...`);
                            initGame(session.code);
                        } else {
                            broadcast(session.code);
                        }
                    } else {
                        log(1, `Join failed: Game state not found in memory for code ${session.code}`);
                        ws.send(JSON.stringify({ type: 'ERROR', message: 'Game session expired' }));
                    }
                } else {
                    log(1, `Join failed: Code ${code} not found in database`);
                    ws.send(JSON.stringify({ type: 'ERROR', message: 'Game not found' }));
                }
            }

            else if (type === 'RECONNECT_GAME') {
                const { code, playerId } = data;
                log(1, `Reconnect attempt for code: ${code}, playerId: ${playerId}`);

                if (!code || !playerId) {
                    ws.send(JSON.stringify({ type: 'ERROR', message: 'Game session expired' }));
                    return;
                }

                let sessionCodeUpper = code.toUpperCase();
                let game = games.get(sessionCodeUpper);
                if (!game) {
                    for (const [key, value] of games.entries()) {
                        if (key.toLowerCase() === code.toLowerCase()) {
                            game = value;
                            sessionCodeUpper = key;
                            break;
                        }
                    }
                }

                if (game) {
                    const player = game.players.find(p => p.id === playerId);
                    if (player) {
                        log(1, `Player ${player.name} (${playerId}) reconnected to game ${sessionCodeUpper}`);
                        player.socket = ws;
                        ws.sessionCode = sessionCodeUpper;
                        ws.playerId = playerId;

                        ws.send(JSON.stringify({ type: 'JOIN_SUCCESS', code: sessionCodeUpper, playerId }));
                        broadcast(sessionCodeUpper);
                    } else {
                        log(1, `Reconnect failed: Player ${playerId} not found in game ${sessionCodeUpper}`);
                        ws.send(JSON.stringify({ type: 'ERROR', message: 'Game session expired' }));
                    }
                } else {
                    log(1, `Reconnect failed: Game ${code} not found in memory`);
                    ws.send(JSON.stringify({ type: 'ERROR', message: 'Game session expired' }));
                }
            }

            else if (type === 'PLAY_CARDS') {
                const game = games.get(ws.sessionCode);
                if (!game || game.gameStatus !== 'PLAYING') {
                    log(2, `PLAY_CARDS ignored: Game not in PLAYING state or not found`);
                    return;
                }

                const currentPlayer = game.players[game.activePlayerIndex];
                if (currentPlayer.id !== ws.playerId) {
                    log(2, `PLAY_CARDS ignored: Not player ${ws.playerId} turn (Expected ${currentPlayer.id})`);
                    return;
                }

                const validation = isValidCombination(data.cards, game.tableCenter.cards);
                if (!validation.valid) {
                    log(1, `Invalid play by ${currentPlayer.name}: ${validation.reason}`);
                    ws.send(JSON.stringify({ type: 'ERROR', message: validation.reason }));
                    return;
                }

                log(1, `${currentPlayer.name} played ${data.cards.length} cards`);
                currentPlayer.hand = currentPlayer.hand.filter(c => !data.cards.find(pc => pc.id === c.id));
                const sortedPlayed = [...data.cards].sort((a, b) => b.number - a.number);

                if (currentPlayer.hand.length === 0) {
                    log(1, `Player ${currentPlayer.name} cleared their hand! Manche over.`);
                    game.players.forEach(p => p.score += p.hand.length);
                    const gameOver = game.players.some(p => p.score >= game.scoreLimit);
                    game.gameStatus = gameOver ? 'GAME_OVER' : 'MANCHE_OVER';
                    game.tableCenter = { cards: sortedPlayed, playedBy: currentPlayer.id };

                    if (gameOver) {
                        const winner = [...game.players].sort((a, b) => a.score - b.score)[0];
                        game.message = `Game Over! ${winner.name} wins with ${winner.score} points!`;
                    } else {
                        game.message = `${currentPlayer.name} cleared their hand!`;
                    }
                    stopTurnTimer(game);
                    broadcast(ws.sessionCode);
                } else if (game.tableCenter.cards && game.tableCenter.cards.length > 0) {
                    game.turnPhase = 'PICKUP';
                    game.pendingPlay = { cards: sortedPlayed, playerIndex: game.activePlayerIndex };
                    game.message = "Pick a card from the previous combination.";
                    log(2, `Entering PICKUP phase for ${currentPlayer.name}`);
                    startTurnTimer(ws.sessionCode);
                } else {
                    game.tableCenter = { cards: sortedPlayed, playedBy: currentPlayer.id };
                    game.activePlayerIndex = (game.activePlayerIndex + 1) % game.players.length;
                    game.message = `${game.players[game.activePlayerIndex].name}'s turn.`;
                    log(2, `Turn passed to ${game.players[game.activePlayerIndex].name}`);
                    startTurnTimer(ws.sessionCode);
                }
            }

            else if (type === 'RESOLVE_PICKUP') {
                const game = games.get(ws.sessionCode);
                if (!game || game.turnPhase !== 'PICKUP') return;
                const currentPlayer = game.players[game.activePlayerIndex];
                if (currentPlayer.id !== ws.playerId) return;

                const pickedCard = game.tableCenter.cards.find(c => c.id === data.cardId);
                if (!pickedCard) {
                    log(1, `Error: Card ${data.cardId} not found in center for pickup`);
                    ws.send(JSON.stringify({ type: 'ERROR', message: 'Card not found in center' }));
                    return;
                }

                currentPlayer.hand.push(pickedCard);
                log(1, `${currentPlayer.name} picked up ${pickedCard.color} ${pickedCard.number}`);

                game.tableCenter = { cards: game.pendingPlay.cards, playedBy: currentPlayer.id };
                game.activePlayerIndex = (game.activePlayerIndex + 1) % game.players.length;
                game.turnPhase = 'SELECT';
                game.pendingPlay = null;
                game.message = `${game.players[game.activePlayerIndex].name}'s turn.`;

                startTurnTimer(ws.sessionCode);
            }

            else if (type === 'PASS') {
                const game = games.get(ws.sessionCode);
                if (!game || game.gameStatus !== 'PLAYING') return;
                const currentPlayer = game.players[game.activePlayerIndex];
                if (currentPlayer.id !== ws.playerId) return;

                if (!game.tableCenter.cards || game.tableCenter.cards.length === 0) {
                    log(1, `${currentPlayer.name} tried to pass on empty center - invalid.`);
                    ws.send(JSON.stringify({ type: 'ERROR', message: 'Cannot pass on empty center' }));
                    return;
                }

                log(1, `${currentPlayer.name} passed`);
                let nextIdx = (game.activePlayerIndex + 1) % game.players.length;
                if (game.tableCenter.playedBy === game.players[nextIdx].id) {
                    log(1, `Round over! Center cleared after all passed back to ${game.players[nextIdx].name}`);
                    game.tableCenter = { cards: [], playedBy: null };
                    game.message = "Round over! Center cleared.";
                } else {
                    game.message = `${game.players[nextIdx].name}'s turn.`;
                }
                game.activePlayerIndex = nextIdx;
                startTurnTimer(ws.sessionCode);
            }

            else if (type === 'START_MANCHE') {
                const game = games.get(ws.sessionCode);
                if (!game || game.gameStatus !== 'MANCHE_OVER') return;
                log(1, `Starting next manche for session ${ws.sessionCode}`);
                initGame(ws.sessionCode, false);
            }

        } catch (error) {
            log(0, 'CRITICAL: Message handling error', error);
        }
    });

    ws.on('close', () => {
        handlePlayerDisconnect(ws);
    });

    ws.on('error', (err) => {
        log(2, `WebSocket error for player ${ws.playerId || 'Unknown'}:`, err);
        handlePlayerDisconnect(ws);
    });
});

log(0, `WebSocket server started on ${bindAddress}:${wsPort}`);
