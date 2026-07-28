# Odin Web 🃏

Odin Web is a web version of the card game Odin. Experience strategic gameplay in real-time through any device.

> **Disclaimer**: This is a fan-made project and is not affiliated with Helvetiq, the creators of Odin. I do not own any rights to the game Odin.  
> If you want to buy the original game, check out their [official website](https://helvetiq.com/intl/odin).

---

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher recommended)
- npm

### Installation

1. **Clone the repository**:
    ```bash
    git clone https://github.com/yourusername/odinweb.git
    cd odinweb
    ```

2. **Install dependencies**:
    ```bash
    npm install
    ```

### Configuration

The project uses a shared `.env` file for both frontend and backend configuration. Copy the provided `.env.example` file to `.env` and edit it to your liking:
```bash
cp .env.example .env
```

- **`HTTP_BIND_ADDRESS`**: Interface to bind the HTTP server (default: `127.0.0.1`).
- **`HTTP_PORT`**: Port for the HTTP frontend server (default: `8080`).
- **`WS_BIND_ADDRESS`**: Interface to bind the backend WebSocket server (default: `127.0.0.1`).
- **`WS_FQDN`**: Domain/IP used by client browsers to connect to WebSockets (default: `localhost`).
- **`WS_PORT`**: Port for the WebSocket server (default: `9999`).

### Running the Application

To run the project, start both the backend server and the frontend development server.

1. **Start the Backend Server**:
    ```bash
    node server.js
    ```

2. **Start the Frontend**:
    ```bash
    npm run dev
    ```

---

## 🎮 How to Play

1. **Create or Join**: Start a new game and share the session code, or enter a code to join an existing game.
2. **Wait for Players**: Once all players have joined, the game begins automatically.
3. **Gameplay**:
    - Each player starts with 9 cards.
    - Play a "homogeneous" combination (cards of the same color or same number).
    - Your combination must be higher in value or count than the one in the center.
    - After playing, you must pick up one card from the previous combination in the center.
4. **Winning**: The goal is to clear your hand. The game ends when a player reaches the score limit.

> 📖 Read the [full rules](rules.pdf) for more details.

---

## 📱 Screenshots

| Dark Theme | Light Theme |
| :---: | :---: |
| <img src="screenshot/home_dark.png" alt="Lobby Dark Theme" width="50%" /> | <img src="screenshot/home_light.png" alt="Lobby Light Theme" width="50%" /> |

---

<picture>
    <img src="screenshot/game_1.png" alt="Gameplay Dark Theme" width="30%" />
    <img src="screenshot/game_2.png" alt="Gameplay Light Theme" width="30%" />
    <img src="screenshot/victory.png" alt="Victory Screen" width="30%" />
</picture>