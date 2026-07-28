
import React, { useState, useEffect } from 'react';
import Card from './Card';
import './PlayerHand.css';

const sortCards = (cards, criterion) => {
    if (!criterion) return cards;
    return [...cards].sort((a, b) => {
        if (criterion === 'number') {
            if (b.number !== a.number) return b.number - a.number;
            return a.color.localeCompare(b.color);
        } else { // criterion === 'color'
            if (a.color !== b.color) return a.color.localeCompare(b.color);
            return b.number - a.number;
        }
    });
};

const PlayerHand = ({ player, isMe, isActive, onPlay, onPass, isPickupPhase, turnTimeRemaining }) => {
    const [selectedCardIds, setSelectedCardIds] = useState([]);
    const [localHand, setLocalHand] = useState(player.hand || []);
    const [sortCriterion, setSortCriterion] = useState(null);

    // Sync local hand with player.hand from props while maintaining sort order if set or preserving hand order when unchanged
    useEffect(() => {
        if (!isMe || !player.hand) return;

        setLocalHand(prevLocalHand => {
            const serverCards = player.hand;
            const localIds = new Set(prevLocalHand.map(c => c.id));

            const isSameSet = serverCards.length === prevLocalHand.length &&
                serverCards.every(c => localIds.has(c.id));

            if (isSameSet) {
                return prevLocalHand;
            }

            const serverIds = new Set(serverCards.map(c => c.id));
            if (sortCriterion) {
                return sortCards(serverCards, sortCriterion);
            } else {
                const existingRemaining = prevLocalHand.filter(c => serverIds.has(c.id));
                const newCards = serverCards.filter(c => !localIds.has(c.id));
                return [...existingRemaining, ...newCards];
            }
        });
    }, [player.hand, isMe, sortCriterion]);

    // Clear selection when turn ends
    useEffect(() => {
        if (!isActive) {
            setSelectedCardIds([]);
        }
    }, [isActive]);

    const handleSort = (criterion) => {
        const nextCriterion = sortCriterion === criterion ? null : criterion;
        setSortCriterion(nextCriterion);
        if (nextCriterion) {
            setLocalHand(prev => sortCards(prev, nextCriterion));
        } else {
            setLocalHand(player.hand || []);
        }
    };

    const toggleCardSelection = (cardId) => {
        if (!isMe || !isActive || isPickupPhase) return;

        setSelectedCardIds(prev => {
            if (prev.includes(cardId)) {
                return prev.filter(id => id !== cardId);
            } else {
                return [...prev, cardId];
            }
        });
    };

    const handlePlay = () => {
        const cardsToPlay = localHand.filter(c => selectedCardIds.includes(c.id));
        const cardRects = selectedCardIds.map(id => {
            const el = document.querySelector(`[data-card-id="${id}"]`);
            return el ? el.getBoundingClientRect() : null;
        }).filter(Boolean);
        onPlay(cardsToPlay, cardRects);
        setSelectedCardIds([]);
    };

    const cardCount = isMe ? player.hand.length : player.handCount;

    return (
        <div 
            className={`player-hand-container ${isActive ? 'active-turn' : ''} ${isMe ? 'my-hand' : 'opponent-hand'}`}
            data-player-id={player.id}
        >
            <div className="player-header">
                <h3 className="player-name">
                    {player.name} {isMe ? '(You)' : ''}{' '}
                    {isActive ? (
                        <span className={`turn-indicator ${turnTimeRemaining !== null && turnTimeRemaining <= 10 ? 'warning' : ''}`}>
                            {isMe ? `- Your Turn (${turnTimeRemaining}s)` : `is thinking... (${turnTimeRemaining}s)`}
                        </span>
                    ) : ''}
                </h3>
                <div className="player-controls">
                    {isMe && (
                        <div className="sort-controls">
                            <span className="sort-label">Sort by:</span>
                            <div className="sort-button-group">
                                <button
                                    className={`btn-sort ${sortCriterion === 'number' ? 'active' : ''}`}
                                    onClick={() => handleSort('number')}
                                    title="Sort by Number"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="m3 16 4 4 4-4" /><path d="M7 20V4" /><path d="M11 4h10" /><path d="M11 8h7" /><path d="M11 12h4" />
                                    </svg>
                                    <span>Value</span>
                                </button>
                                <button
                                    className={`btn-sort ${sortCriterion === 'color' ? 'active' : ''}`}
                                    onClick={() => handleSort('color')}
                                    title="Sort by Color"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
                                        <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
                                        <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
                                        <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
                                        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.688-1.688h1.906c3.08 0 5.626-2.546 5.626-5.625 0-4.875-4.5-8.75-10-8.75Z" />
                                    </svg>
                                    <span>Color</span>
                                </button>
                            </div>
                        </div>
                    )}
                    <div className="player-stats">
                        <span>Score: {player.score}</span>
                        <span>Cards: {cardCount}</span>
                    </div>
                </div>
            </div>

            <div className="cards-list">
                {isMe ? (
                    localHand.map((card) => (
                        <div key={card.id} className="card-wrapper" data-card-id={card.id}>
                            <Card
                                color={card.color}
                                number={card.number}
                                isSelected={selectedCardIds.includes(card.id)}
                                onClick={() => toggleCardSelection(card.id)}
                            />
                        </div>
                    ))
                ) : (
                    Array.from({ length: player.handCount }).map((_, i) => (
                        <div key={i} className="card-wrapper facedown">
                            <div className="card card-back"></div>
                        </div>
                    ))
                )}
            </div>

            {isMe && isActive && !isPickupPhase && (
                <div className="action-buttons">
                    <button
                        className="btn-play"
                        disabled={selectedCardIds.length === 0}
                        onClick={handlePlay}
                    >
                        Play Selected
                    </button>
                    <button className="btn-pass" onClick={onPass}>
                        Pass
                    </button>
                </div>
            )}

            {isMe && isActive && isPickupPhase && (
                <div className="pickup-message">
                    Please pick a card from the center...
                </div>
            )}
        </div>
    );
};

export default PlayerHand;
