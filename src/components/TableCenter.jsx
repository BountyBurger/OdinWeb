
import React from 'react';
import Card from './Card';
import './TableCenter.css';

const TableCenter = ({ tableCenter, players, onCardClick, isPickupPhase, isLanding }) => {
    const cards = tableCenter && tableCenter.cards ? tableCenter.cards : [];
    
    const playedByPlayer = players?.find(p => p.id === tableCenter?.playedBy);
    const playerName = playedByPlayer ? playedByPlayer.name : 'Unknown';

    return (
        <div id="table-center" className={`table-center ${isPickupPhase ? 'pickup-phase' : ''} ${isLanding ? 'landing-active' : ''}`}>
            <div className="center-label">
                {isPickupPhase ? "PICK A CARD TO TAKE" : "CURRENT COMBINATION"}
            </div>
            <div className="center-cards" id="center-cards-container">
                {cards.length === 0 ? (
                    <div className="empty-center-placeholder">Center is Empty</div>
                ) : (
                    cards.map((card) => (
                        <div
                            key={card.id}
                            className={`center-card-wrapper ${isPickupPhase ? 'clickable' : ''}`}
                            onClick={() => isPickupPhase && onCardClick(card.id)}
                        >
                            <Card color={card.color} number={card.number} />
                        </div>
                    ))
                )}
            </div>
            {tableCenter && tableCenter.playedBy && (
                <div className="played-by-label">Played by: {playerName}</div>
            )}
        </div>
    );
};

export default TableCenter;
