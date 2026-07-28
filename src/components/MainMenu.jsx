
import React, { useState, useEffect } from 'react';
import { generateRandomNickname } from '../utils/nicknameGenerator';

export default function MainMenu({ onCreateGame, onJoinGame, error }) {
    const [joinCode, setJoinCode] = useState('');
    const [nickname, setNickname] = useState('');
    const [targetScore, setTargetScore] = useState(15);
    const [maxPlayers, setMaxPlayers] = useState(4);

    useEffect(() => {
        setNickname(generateRandomNickname());
    }, []);

    const handleJoin = () => {
        if (joinCode.length === 5 && nickname.trim()) {
            onJoinGame(joinCode, nickname);
        }
    };

    const handleCreate = () => {
        if (nickname.trim()) {
            onCreateGame(nickname, targetScore, maxPlayers);
        }
    };

    return (
        <div className="main-menu menu-card">
            <h1 className="title">Odin Web</h1>

            <div className="nickname-section">
                <label htmlFor="nickname">Your Nickname</label>
                <input
                    id="nickname"
                    type="text"
                    placeholder="Nickname"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="input-nickname"
                />
            </div>

            <div className="menu-actions">
                <div className="action-group">
                    <h2>Start New</h2>
                    <div className="score-setting">
                        <label htmlFor="targetScore">Points to win</label>
                        <input
                            id="targetScore"
                            type="number"
                            min="1"
                            max="999"
                            value={targetScore}
                            onChange={(e) => setTargetScore(parseInt(e.target.value) || 15)}
                            className="input-score"
                        />
                    </div>
                    <div className="score-setting">
                        <label htmlFor="maxPlayers">Number of players</label>
                        <select
                            id="maxPlayers"
                            value={maxPlayers}
                            onChange={(e) => setMaxPlayers(parseInt(e.target.value, 10))}
                            className="input-score"
                        >
                            <option value={2}>2 Players</option>
                            <option value={3}>3 Players</option>
                            <option value={4}>4 Players</option>
                            <option value={5}>5 Players</option>
                            <option value={6}>6 Players</option>
                        </select>
                    </div>
                    <button className="btn btn-primary" onClick={handleCreate} disabled={!nickname.trim()}>
                        Create Game
                    </button>
                </div>

                <div className="divider">OR</div>

                <div className="action-group">
                    <h2>Join Existing</h2>
                    <div className="input-group">
                        <input
                            type="text"
                            maxLength={5}
                            placeholder="Enter Code"
                            value={joinCode}
                            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                            className="input-code"
                        />
                        <button
                            className="btn btn-secondary"
                            onClick={handleJoin}
                            disabled={joinCode.length !== 5 || !nickname.trim()}
                        >
                            Join
                        </button>
                    </div>
                </div>
            </div>

            {error && <div className="error-msg">{error}</div>}
        </div>
    );
}
