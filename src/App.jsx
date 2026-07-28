import React, { useState, useEffect, useRef } from 'react';
import GameTable from './components/GameTable';
import MainMenu from './components/MainMenu';
import Notification from './components/Notification';
import AnimatedBackground from './components/AnimatedBackground';
import ReconnectModal from './components/ReconnectModal';
import './App.css';

const saveSavedSession = (session) => {
  const data = JSON.stringify(session);
  sessionStorage.setItem('odin_saved_session', data);
};

const clearSavedSession = () => {
  sessionStorage.removeItem('odin_saved_session');
  localStorage.removeItem('odin_saved_session');
};

const getSavedSession = () => {
  try {
    const sessionVal = sessionStorage.getItem('odin_saved_session');
    return sessionVal ? JSON.parse(sessionVal) : null;
  } catch {
    return null;
  }
};

function App() {
  const [gameState, setGameState] = useState('MENU'); // MENU, LOBBY, PLAYING
  const [sessionCode, setSessionCode] = useState(null);
  const [playerId, setPlayerId] = useState(null);
  const [gameData, setGameData] = useState(null);
  const [error, setError] = useState(null);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const [reconnectSession, setReconnectSession] = useState(getSavedSession);
  const ws = useRef(null);

  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    const rawFqdn = typeof __WS_FQDN__ !== 'undefined' ? __WS_FQDN__ : 'localhost';
    const wsPort = typeof __WS_PORT__ !== 'undefined' ? __WS_PORT__ : '9999';
    const cleanFqdn = rawFqdn.replace(/^wss?:\/\//, '');
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws.current = new WebSocket(`${wsProtocol}//${cleanFqdn}:${wsPort}`);

    ws.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'JOIN_SUCCESS') {
          setSessionCode(data.code);
          setPlayerId(data.playerId);
          setGameState('LOBBY');
          setError(null);
          setReconnectSession(null);
          saveSavedSession({ code: data.code, playerId: data.playerId });
        } else if (data.type === 'STATE_UPDATE') {
          setGameData(data.state);
          if (data.state.gameStatus !== 'LOBBY') {
            setGameState('PLAYING');
          }
          if (data.state.gameStatus === 'GAME_OVER') {
            clearSavedSession();
          }
        } else if (data.type === 'ERROR') {
          setError(data.message);
          if (data.message === 'Game session expired' || data.message === 'Game not found') {
            clearSavedSession();
            setReconnectSession(null);
          }
        }
      } catch (err) {
        console.error("Failed to parse message", err);
      }
    };

    return () => {
      if (ws.current) ws.current.close();
    };
  }, []);

  const handleCreateGame = (nickname, targetScore, maxPlayers) => {
    ws.current.send(JSON.stringify({ type: 'CREATE_GAME', nickname, targetScore, maxPlayers }));
  };

  const handleJoinGame = (code, nickname) => {
    ws.current.send(JSON.stringify({ type: 'JOIN_GAME', code, nickname }));
  };

  const handleConfirmReconnect = () => {
    if (reconnectSession && ws.current) {
      ws.current.send(JSON.stringify({
        type: 'RECONNECT_GAME',
        code: reconnectSession.code,
        playerId: reconnectSession.playerId
      }));
    }
  };

  const handleCancelReconnect = () => {
    clearSavedSession();
    setReconnectSession(null);
  };

  const sendAction = (type, payload) => {
    ws.current.send(JSON.stringify({ type, ...payload }));
  };

  return (
    <div className="App">
      <AnimatedBackground />
      <Notification 
        message={error} 
        onClose={() => setError(null)} 
      />

      {reconnectSession && (
        <ReconnectModal 
          sessionCode={reconnectSession.code}
          onConfirm={handleConfirmReconnect}
          onCancel={handleCancelReconnect}
        />
      )}

      <div className="theme-toggle">
        <button className="theme-toggle-btn" onClick={toggleTheme} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
          {theme === 'dark' ? (
            <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58a.996.996 0 00-1.41 0 .996.996 0 000 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37a.996.996 0 00-1.41 0 .996.996 0 000 1.41l1.06 1.06c.39.39 1.03.39 1.41 0a.996.996 0 000-1.41l-1.06-1.06zm1.06-12.37a.996.996 0 00-1.41-1.41l-1.06 1.06a.996.996 0 000 1.41c.39.39 1.03.39 1.41 0l1.06-1.06zm-12.37 12.37a.996.996 0 00-1.41-1.41l-1.06 1.06a.996.996 0 000 1.41c.39.39 1.03.39 1.41 0l1.06-1.06z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M12.1 22c4.07 0 7.7-2.43 9.15-6.05.14-.35-.04-.75-.41-.88-.09-.03-.18-.04-.28-.03-.31.02-.63.03-.96.03-5.52 0-10-4.48-10-10 0-.33.01-.65.03-.96.04-.4-.22-.76-.61-.83-.1-.02-.2-.02-.3-.01C5.08 4.4 2.1 8.83 2.1 13.9 2.1 18.36 5.68 22 12.1 22z" />
            </svg>
          )}
        </button>
      </div>

      {gameState === 'MENU' && (
        <div className="menu-container">
          <MainMenu
            onCreateGame={handleCreateGame}
            onJoinGame={handleJoinGame}
            error={error}
          />
        </div>
      )}

      {gameState === 'LOBBY' && (
        <div className="lobby-container">
          <div className="lobby-header">
            <h1 className="title">Waiting for Players...</h1>
            <div className="code-display">
              Code: <span className="highlight-code">{sessionCode}</span>
            </div>
            <div className="player-count">
              {gameData ? gameData.players.length : 1} / {gameData?.maxPlayers || 4} Players joined
            </div>
            {gameData && (
              <ul className="lobby-player-list">
                {[...gameData.players]
                  .sort((a, b) => (a.id === playerId ? -1 : b.id === playerId ? 1 : 0))
                  .map(p => (
                    <li key={p.id} className={p.id === playerId ? 'is-me' : ''}>
                      {p.name} {p.id === playerId ? '(You)' : ''}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {gameState === 'PLAYING' && gameData && (
        <GameTable
          gameData={gameData}
          playerId={playerId}
          onAction={sendAction}
        />
      )}
    </div>
  );
}

export default App;


