
const COLORS = [
    'Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'Pink', 'Brown', 'Black', 'White',
    'Cyan', 'Magenta', 'Lime', 'Teal', 'Indigo', 'Violet', 'Gold', 'Silver', 'Bronze', 'Crimson'
];

const ANIMALS = [
    'Lion', 'Tiger', 'Bear', 'Wolf', 'Fox', 'Eagle', 'Shark', 'Dolphin', 'Panda', 'Koala',
    'Rabbit', 'Deer', 'Owl', 'Hawk', 'Falcon', 'Panther', 'Leopard', 'Cheetah', 'Whale', 'Seal'
];

export function generateRandomNickname() {
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
    const digits = Math.floor(Math.random() * 90 + 10); // 10-99
    return `${color}${animal}${digits}`;
}
