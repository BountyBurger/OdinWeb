
import { useReducer, useEffect } from 'react';
import { createDeck, shuffleDeck, dealCards, isValidCombination, canPlayHomogeneousHand } from '../utils/gameLogic';



const initialState = {
    players: [],
    deck: [],
    tableCenter: [], // { cards: [], playedBy: playerId }
    activePlayerIndex: 0,
    roundPassStatus: [], // Array of player IDs who passed
    gameStatus: 'LOBBY', // LOBBY, PLAYING, RESOLVING_PICKUP, MANCHE_OVER, GAME_OVER
    turnPhase: 'SELECT', // SELECT, PICKUP
    mancheNumber: 1,
    startPlayerIndex: 0,
    message: "Welcome to Odin!",
    pendingPlay: null, // Stores the card combo waiting for pickup resolution
    scoreLimit: 15,
};

const gameReducer = (state, action) => {
    switch (action.type) {
        case 'START_GAME': {
            const numPlayers = action.payload?.numPlayers || 4;
            const deck = shuffleDeck(createDeck());
            const { players } = dealCards(deck, numPlayers, 9);
            // Determine start player (random for first game)
            const startPlayerIndex = Math.floor(Math.random() * numPlayers);

            return {
                ...state,
                players,
                deck,
                tableCenter: [],
                activePlayerIndex: startPlayerIndex,
                startPlayerIndex,
                roundPassStatus: [],
                gameStatus: 'PLAYING',
                turnPhase: 'SELECT',
                mancheNumber: 1,
                scoreLimit: action.payload?.targetScore || 15,
                message: `Game started! ${players[startPlayerIndex].name} goes first.`,
            };
        }

        case 'START_MANCHE': {
            // Rotate start player
            const nextStartPlayerIndex = (state.startPlayerIndex + 1) % state.players.length;
            const deck = shuffleDeck(createDeck());
            // Keep existing scores, reset hands
            const players = state.players.map(p => ({ ...p, hand: [] }));

            // Redistribution logic
            const { players: newPlayers } = dealCards(deck, state.players.length, 9);
            // Merge new hands with existing player stats (scores)
            const mergedPlayers = players.map((p, i) => ({
                ...p,
                hand: newPlayers[i].hand
            }));

            return {
                ...state,
                players: mergedPlayers,
                deck,
                tableCenter: [],
                activePlayerIndex: nextStartPlayerIndex,
                startPlayerIndex: nextStartPlayerIndex,
                roundPassStatus: [],
                gameStatus: 'PLAYING',
                turnPhase: 'SELECT',
                mancheNumber: state.mancheNumber + 1,
                message: `Round ${state.mancheNumber + 1} started! ${mergedPlayers[nextStartPlayerIndex].name} goes first.`,
            };
        }

        case 'PLAY_CARDS': {
            const { playerId, cards } = action.payload;
            const playerIndex = state.players.findIndex(p => p.id === playerId);
            const player = state.players[playerIndex];

            // Validation - Standard
            const validation = isValidCombination(cards, state.tableCenter.cards);

            let isSpecialWin = false;

            // Check Special Case 1: Homogeneous Hand Start
            if (!state.tableCenter.cards || state.tableCenter.cards.length === 0) {
                if (cards.length > 1 && canPlayHomogeneousHand(player.hand) && cards.length === player.hand.length) {
                    // Allowed instant win
                    isSpecialWin = true;
                } else if (!validation.valid) {
                    // If not special win, standard validation failed
                    return { ...state, message: `Invalid move: ${validation.reason}` };
                }
            } else {
                if (!validation.valid) {
                    return { ...state, message: `Invalid move: ${validation.reason}` };
                }
            }

            // Logic for removing cards from hand
            const newHand = player.hand.filter(c => !cards.find(played => played.id === c.id));
            const newPlayers = [...state.players];
            newPlayers[playerIndex] = { ...player, hand: newHand };

            // Sort played cards descending (Game Rule check: "largest possible number")
            // Also nice for UI
            const sortedCards = [...cards].sort((a, b) => b.number - a.number);

            // --- MANCHE OVER CHECK ---
            // If player played all their cards, they win the manche immediately.
            // Rule: "When a player can play all of his cards, he should not pick a card from the center"
            if (isSpecialWin || newHand.length === 0) {
                // Calculate scores (remaining cards in other players' hands)
                const scoresUpdated = newPlayers.map(p => ({
                    ...p,
                    score: p.score + p.hand.length
                }));

                // Check Game Over (Score Limit)
                const gameOver = scoresUpdated.some(p => p.score >= state.scoreLimit);

                return {
                    ...state,
                    players: scoresUpdated,
                    gameStatus: gameOver ? 'GAME_OVER' : 'MANCHE_OVER',
                    message: isSpecialWin
                        ? `Round Over! ${player.name} played a homogeneous hand!`
                        : `Round Over! ${player.name} finished their hand!`,
                    tableCenter: { cards: sortedCards, playedBy: playerId }
                };
            }

            // Standard Play flow
            // If center was NOT empty, player must pickup a card unless they just won.
            if (state.tableCenter.cards && state.tableCenter.cards.length > 0) {
                return {
                    ...state,
                    message: "Pick a card from the previous combination.",
                    turnPhase: 'PICKUP',
                    pendingPlay: {
                        cards: sortedCards,
                        previousCenter: state.tableCenter,
                        playerIndex
                    },
                    players: newPlayers
                };
            } else {
                // Normal turn end when center was empty (start of round)
                const nextPlayer = (state.activePlayerIndex + 1) % state.players.length;

                return {
                    ...state,
                    players: newPlayers,
                    tableCenter: { cards: sortedCards, playedBy: playerId },
                    activePlayerIndex: nextPlayer,
                    roundPassStatus: [],
                    message: `${newPlayers[nextPlayer].name}'s turn.`,
                };
            }
        }

        case 'RESOLVE_PICKUP': {
            const { cardId } = action.payload;
            // pendingPlay contains { cards (new center), previousCenter, playerIndex }
            const { cards, previousCenter, playerIndex } = state.pendingPlay;

            // Find the card in previous center
            const pickedCard = previousCenter.cards.find(c => c.id === cardId);
            if (!pickedCard) return state; // Should not happen

            // Add to player hand - IMMUTABLE UPDATE FIX
            const newPlayers = state.players.map((p, i) => {
                if (i === playerIndex) {
                    return { ...p, hand: [...p.hand, pickedCard] };
                }
                return p;
            });

            // New center is the cards played
            const newCenter = { cards, playedBy: newPlayers[playerIndex].id };

            // Check Case 2: Empty Hand After Play?
            // Wait, "The player does not take a card from the table center".
            // But here we DID take a card. So Case 2 cannot trigger here.
            // Even if hand is empty now? (Impossible, we just added a picked card).

            const nextPlayer = (state.activePlayerIndex + 1) % state.players.length;

            return {
                ...state,
                players: newPlayers,
                tableCenter: newCenter,
                activePlayerIndex: nextPlayer,
                turnPhase: 'SELECT',
                pendingPlay: null,
                roundPassStatus: [], // Reset passes
                message: `${newPlayers[nextPlayer].name}'s turn.`,
            };
        }

        case 'PASS': {
            const { playerId } = action.payload;
            if (state.roundPassStatus.includes(playerId)) return state;

            const newPassStatus = [...state.roundPassStatus, playerId];

            // Check if everyone passed (except maybe the person who owns the center)
            // Rule: "A round ends when all players have passed, except possibly the last player who played a combination"
            // In a 4 player game, if I played last, and then P2, P3, P4 pass. That is 3 passes.
            // If checks: currently 4 players.
            // If 3 people passed consistently?
            // Actually, if everyone else passes, it comes back to me.

            let nextPlayer = (state.activePlayerIndex + 1) % state.players.length;

            // Logic: if nextPlayer is the one who played the current table center, Round Over.
            // OR if table center is empty (start of round) and everyone passes? (Unlikely, start player must play).

            if (state.tableCenter.playedBy === state.players[nextPlayer].id) {
                // Round Over
                // Discard center.
                // That player starts new round.
                return {
                    ...state,
                    tableCenter: [], // Discard
                    activePlayerIndex: nextPlayer,
                    roundPassStatus: [],
                    message: "Round over! Center cleared.",
                };
            }

            return {
                ...state,
                roundPassStatus: newPassStatus,
                activePlayerIndex: nextPlayer,
                message: `${state.players[nextPlayer].name}'s turn. (Passed)`
            };
        }

        case 'SORT_HAND': {
            const { playerId, criterion } = action.payload;
            const playerIndex = state.players.findIndex(p => p.id === playerId);
            if (playerIndex === -1) return state;

            const player = state.players[playerIndex];
            const sortedHand = [...player.hand].sort((a, b) => {
                if (criterion === 'number') {
                    // Number desc, then Color
                    if (b.number !== a.number) return b.number - a.number;
                    return a.color.localeCompare(b.color);
                } else {
                    // Color, then Number desc
                    if (a.color !== b.color) return a.color.localeCompare(b.color);
                    return b.number - a.number;
                }
            });

            const newPlayers = [...state.players];
            newPlayers[playerIndex] = { ...player, hand: sortedHand };

            return {
                ...state,
                players: newPlayers
            };
        }

        default:
            return state;
    }
};

export const useGame = () => {
    const [state, dispatch] = useReducer(gameReducer, initialState);

    const startGame = () => dispatch({ type: 'START_GAME' });
    const startManche = () => dispatch({ type: 'START_MANCHE' });

    const playCards = (playerId, cards) => {
        if (state.gameStatus !== 'PLAYING') return;
        if (state.players[state.activePlayerIndex].id !== playerId) return;
        if (state.turnPhase !== 'SELECT') return;

        dispatch({ type: 'PLAY_CARDS', payload: { playerId, cards } });
    };

    const passTurn = (playerId) => {
        if (state.gameStatus !== 'PLAYING') return;
        if (state.players[state.activePlayerIndex].id !== playerId) return;

        // Can't pass if start of round (Center empty)? "The active player must play exactly one card"
        if (!state.tableCenter.cards || state.tableCenter.cards.length === 0) {
            // Cannot pass start of round
            return;
        }

        dispatch({ type: 'PASS', payload: { playerId } });
    };

    const resolvePickup = (cardId) => {
        if (state.turnPhase !== 'PICKUP') return;
        dispatch({ type: 'RESOLVE_PICKUP', payload: { cardId } });
    };

    const sortHand = (playerId, criterion) => {
        dispatch({ type: 'SORT_HAND', payload: { playerId, criterion } });
    };

    return {
        state,
        startGame,
        startManche,
        playCards,
        passTurn,
        resolvePickup,
        sortHand
    };
};
