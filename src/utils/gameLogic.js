
export const COLORS = ['yellow', 'blue', 'green', 'pink', 'brown', 'red'];
export const MAX_NUMBER = 9;

export const createDeck = () => {
    const deck = [];
    COLORS.forEach(color => {
        for (let i = 1; i <= MAX_NUMBER; i++) {
            deck.push({
                id: `${color}-${i}`,
                color: color,
                number: i
            });
        }
    });
    return deck;
};

export const shuffleDeck = (deck) => {
    const newDeck = [...deck];
    for (let i = newDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
    }
    return newDeck;
};

export const dealCards = (deck, numPlayers = 4, cardsPerPlayer = 9) => {
    const players = Array.from({ length: numPlayers }, (_, i) => ({
        id: `player-${i + 1}`,
        name: `Player ${i + 1}`,
        hand: [],
        score: 0 // Track overall game score
    }));

    // Check if deck has enough cards
    if (deck.length < numPlayers * cardsPerPlayer) {
        throw new Error("Not enough cards in the deck to deal.");
    }

    let currentCardIndex = 0;
    for (let i = 0; i < cardsPerPlayer; i++) {
        for (let p = 0; p < numPlayers; p++) {
            players[p].hand.push(deck[currentCardIndex]);
            currentCardIndex++;
        }
    }

    return {
        players,
        remainingDeck: deck.slice(currentCardIndex)
    };
};

// --- Game Rules Logic ---

export const getCombinationValue = (cards) => {
    if (!cards || cards.length === 0) return 0;
    // Sort numbers descending
    const sortedValues = cards.map(c => c.number).sort((a, b) => b - a);
    // Concatenate
    return parseInt(sortedValues.join(''), 10);
};

export const isHomogeneous = (cards) => {
    if (cards.length <= 1) return true;
    const firstColor = cards[0].color;
    const firstNumber = cards[0].number;

    const allSameColor = cards.every(c => c.color === firstColor);
    const allSameNumber = cards.every(c => c.number === firstNumber);

    return allSameColor || allSameNumber;
};

export const isValidCombination = (cardsToPlay, centerCards) => {
    if (!cardsToPlay || cardsToPlay.length === 0) return { valid: false, reason: "No cards selected" };

    // Homogeneity check
    if (!isHomogeneous(cardsToPlay)) {
        return { valid: false, reason: "Combination must be all same color or all same number" };
    }

    // Start of round (center empty)
    if (!centerCards || centerCards.length === 0) {
        // "The active player must play exactly one card" -> Wait, rule says "Start of a Round: The active player must play exactly one card"
        // BUT Rule Case 1 says "Homogeneous Hand at Round Start... The player may play all cards in a single combination"
        // So normally 1 card, unless special case.
        // Let's assume standard rule first. The "Homogeneous Hand" case is an exception handled at state level perhaps?
        // Actually, let's look at 4.1 "Play a Combination". It says "Number of cards... equal to... center OR +1".
        // If center is empty (size 0), then 1 card (0+1) is valid.
        // Does 4.1 apply to the very first turn of a round?
        // "3. Start of a Round: The active player must play exactly one card"
        // This seems to be a specific constraint for the first move of a round.
        // UNLESS Case 1 applies.

        // Let's enforce single card for empty center, unless we handle the special instant win separately.
        // Actually, if I have a homogeneous hand, I can dump it all. 
        // We can pass `isHomogeneousHand` flag if needed, but sticking to 1 card for now is safer for general play.

        if (cardsToPlay.length !== 1) {
            // We need to check if it's the "Homogeneous Hand" special case. 
            // Ideally the caller checks this validation specifically.
            // For standard play, return fail.
            return { valid: false, reason: "Must play exactly one card to start a round (unless instant win)" };
        }
        return { valid: true };
    }

    const playValue = getCombinationValue(cardsToPlay);
    const centerValue = getCombinationValue(centerCards);

    // 1. Strictly Higher Value
    if (playValue <= centerValue) {
        return { valid: false, reason: `Value ${playValue} must be strictly higher than ${centerValue}` };
    }

    // 2. Allowed Number of Cards
    const centerCount = centerCards.length;
    const playCount = cardsToPlay.length;
    if (playCount !== centerCount && playCount !== centerCount + 1) {
        return { valid: false, reason: `Must play ${centerCount} or ${centerCount + 1} cards` };
    }

    return { valid: true };
};

export const canPlayHomogeneousHand = (hand) => {
    return isHomogeneous(hand);
};
