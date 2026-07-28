
import React, { useEffect, useState } from 'react';
import './GameOverOverlay.css';

const GameOverOverlay = ({ gameStatus, players, onRestart, isMyTurn }) => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        if (gameStatus === 'MANCHE_OVER' || gameStatus === 'GAME_OVER') {
            const timer = setTimeout(() => setVisible(true), 100);
            return () => clearTimeout(timer);
        } else {
            setVisible(false);
        }
    }, [gameStatus]);

    if (!visible) return null;

    // Sort players by score (ascending, lowest is best in some games, but here we check who cleared hand)
    // Actually, let's just display them as they are or by score.
    const sortedPlayers = [...players].sort((a, b) => a.score - b.score);

    const isGameOver = gameStatus === 'GAME_OVER';

    return (
        <div className="game-over-overlay">
            <div className="confetti-container">
                {[...Array(20)].map((_, i) => (
                    <div 
                        key={i} 
                        className="confetti" 
                        style={{
                            left: `${Math.random() * 100}%`,
                            animationDuration: `${Math.random() * 3 + 2}s`,
                            animationDelay: `${Math.random() * 2}s`,
                            backgroundColor: ['#ffd700', '#ff8c00', '#ffffff', '#ff0080'][Math.floor(Math.random() * 4)]
                        }}
                    />
                ))}
            </div>
            
            <div className="overlay-content">
                <h2>{isGameOver ? 'Game Over!' : 'Round Over'}</h2>
                
                <div className="scores-list">
                    {sortedPlayers.map((player, index) => (
                        <div key={player.id} className={`player-score-item ${index === 0 ? 'is-winner' : ''}`}>
                            <span className="player-name">
                                {index === 0 && '👑 '}
                                {player.name}
                            </span>
                            <span className="score-value">{player.score} pts</span>
                        </div>
                    ))}
                </div>

                <div className="overlay-actions">
                    {!isGameOver && (
                        <button 
                            className="overlay-button" 
                            onClick={onRestart}
                            disabled={!isMyTurn}
                            style={{ opacity: isMyTurn ? 1 : 0.5, cursor: isMyTurn ? 'pointer' : 'not-allowed' }}
                        >
                            {isMyTurn ? 'Start Next Round' : 'Waiting for round host...'}
                        </button>
                    )}
                    {isGameOver && (
                        <button className="overlay-button" onClick={() => window.location.reload()}>
                            Main Menu
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default GameOverOverlay;
