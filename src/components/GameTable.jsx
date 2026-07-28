
import React, { useEffect, useState, useRef } from 'react';
import PlayerHand from './PlayerHand';
import TableCenter from './TableCenter';
import { useGame } from '../hooks/useGame';
import GameOverOverlay from './GameOverOverlay';
import CardAnimationOverlay from './CardAnimationOverlay';
import './GameTable.css';

const GameTable = ({ gameData, playerId, onAction }) => {
    const { players, tableCenter, activePlayerIndex, gameStatus, message, turnPhase, mancheNumber, scoreLimit, turnTimeRemaining } = gameData;

    const [activeAnimations, setActiveAnimations] = useState([]);
    const [isLanding, setIsLanding] = useState(false);
    const [displayedTableCenter, setDisplayedTableCenter] = useState(tableCenter);

    const prevTableCenterRef = useRef(tableCenter);
    const pendingPlayRectsRef = useRef(null);

    // Determine if it's currently our turn
    const activePlayer = players ? players[activePlayerIndex] : null;
    const isMyTurn = activePlayer && activePlayer.id === playerId;

    useEffect(() => {
        const prevTC = prevTableCenterRef.current;
        prevTableCenterRef.current = tableCenter;

        const hasCards = tableCenter && tableCenter.cards && tableCenter.cards.length > 0;
        
        const isNewPlay = hasCards && (
            !prevTC ||
            !prevTC.cards ||
            prevTC.cards.length === 0 ||
            prevTC.playedBy !== tableCenter.playedBy ||
            JSON.stringify(prevTC.cards.map(c => c.id)) !== JSON.stringify(tableCenter.cards.map(c => c.id))
        );

        if (isNewPlay) {
            const playedBy = tableCenter.playedBy;
            const playedCards = tableCenter.cards;
            const pendingRects = pendingPlayRectsRef.current;
            pendingPlayRectsRef.current = null;

            const targetContainer = document.getElementById('center-cards-container') || document.getElementById('table-center');
            const targetRect = targetContainer ? targetContainer.getBoundingClientRect() : null;

            const sampleCard = document.querySelector('.card');
            const cardRect = sampleCard ? sampleCard.getBoundingClientRect() : null;
            const cardWidth = cardRect && cardRect.width > 0 ? cardRect.width : 100;
            const cardHeight = cardRect && cardRect.height > 0 ? cardRect.height : 140;
            const gap = 10;
            const N = playedCards.length;
            const totalWidth = N * cardWidth + (N - 1) * gap;

            let baseTargetX = window.innerWidth / 2 - cardWidth / 2;
            let baseTargetY = window.innerHeight / 2 - cardHeight / 2;

            if (targetRect) {
                baseTargetX = targetRect.left + (targetRect.width - totalWidth) / 2;
                baseTargetY = targetRect.top + (targetRect.height - cardHeight) / 2;
            }

            const isMePlay = playedBy === playerId;
            const playerHandEl = document.querySelector(`[data-player-id="${playedBy}"]`);
            const playerHandRect = playerHandEl ? playerHandEl.getBoundingClientRect() : null;

            let baseStartX = window.innerWidth / 2 - cardWidth / 2;
            let baseStartY = window.innerHeight - 200;

            if (playerHandRect) {
                baseStartX = playerHandRect.left + playerHandRect.width / 2 - cardWidth / 2;
                baseStartY = playerHandRect.top + playerHandRect.height / 2 - cardHeight / 2;
            }

            const newAnims = playedCards.map((card, i) => {
                let startPos;
                if (isMePlay && pendingRects && pendingRects[i]) {
                    startPos = {
                        x: pendingRects[i].left,
                        y: pendingRects[i].top
                    };
                } else {
                    startPos = {
                        x: baseStartX + (i - (N - 1) / 2) * 20,
                        y: baseStartY
                    };
                }

                const targetPos = {
                    x: baseTargetX + i * (cardWidth + gap),
                    y: baseTargetY
                };

                const startRotation = (Math.random() - 0.5) * 20;

                return {
                    id: `${card.id}-${Date.now()}-${i}`,
                    card,
                    startPos,
                    targetPos,
                    startRotation,
                    shouldFlip: !isMePlay
                };
            });

            setActiveAnimations(newAnims);

            const landingTimer = setTimeout(() => {
                setDisplayedTableCenter(tableCenter);
                setIsLanding(true);
                setTimeout(() => setIsLanding(false), 600);
            }, 450);

            const animTimer = setTimeout(() => {
                setActiveAnimations([]);
            }, 600);

            return () => {
                clearTimeout(landingTimer);
                clearTimeout(animTimer);
            };
        } else {
            setDisplayedTableCenter(tableCenter);
        }
    }, [tableCenter, playerId]);

    if (!players || players.length === 0) return <div className="loading">Loading...</div>;

    // Reorder players so "Me" is always first
    const myIndex = players.findIndex(p => p.id === playerId);
    const displayedPlayers = myIndex !== -1 
        ? [...players.slice(myIndex), ...players.slice(0, myIndex)]
        : players;

    const handlePlayCards = (cards, cardRects) => {
        pendingPlayRectsRef.current = cardRects;
        onAction('PLAY_CARDS', { cards });
    };

    return (
        <div className="game-table">
            <CardAnimationOverlay animations={activeAnimations} />

            <GameOverOverlay 
                gameStatus={gameStatus} 
                players={players} 
                onRestart={() => onAction('START_MANCHE', {})} 
                isMyTurn={isMyTurn}
            />

            <div className="game-header">
                <div className="title-row">
                    <h1>Odin Web</h1>
                    <div className="game-badges">
                        <span className="manche-tag">Round {mancheNumber}</span>
                        <span className="score-limit-tag">Target: {scoreLimit} pts</span>
                    </div>
                </div>
                <div className="game-message">{message}</div>
            </div>

            {turnTimeRemaining !== undefined && turnTimeRemaining !== null && (
                <div className="turn-timer-container">
                    <div className="timer-bar-wrapper">
                        <div 
                            className={`timer-bar ${turnTimeRemaining <= 10 ? 'warning' : ''}`} 
                            style={{ width: `${(turnTimeRemaining / 60) * 100}%` }}
                        />
                    </div>
                    <div className={`timer-text ${turnTimeRemaining <= 10 ? 'warning' : ''}`}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 14" />
                        </svg>
                        <span>Time Remaining: {turnTimeRemaining}s</span>
                    </div>
                </div>
            )}

            <TableCenter
                tableCenter={displayedTableCenter}
                players={players}
                isPickupPhase={turnPhase === 'PICKUP' && isMyTurn}
                onCardClick={(cardId) => onAction('RESOLVE_PICKUP', { cardId })}
                isLanding={isLanding}
            />

            <div className="players-container">
                {displayedPlayers.map((player) => {
                    const isMe = player.id === playerId;
                    const isActive = player.id === activePlayer?.id;
                    
                    return (
                        <PlayerHand
                            key={player.id}
                            player={player}
                            isMe={isMe}
                            isActive={isActive}
                            isPickupPhase={turnPhase === 'PICKUP'}
                            onPlay={handlePlayCards}
                            onPass={() => onAction('PASS', {})}
                            onSort={(criterion) => {
                                // Sort remains local for UI convenience or can be sent to server
                            }}
                            turnTimeRemaining={isActive ? turnTimeRemaining : null}
                        />
                    );
                })}
            </div>
        </div>
    );
};

export default GameTable;
