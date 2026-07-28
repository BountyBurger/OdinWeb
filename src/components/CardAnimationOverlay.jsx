import React, { useEffect, useState } from 'react';
import Card from './Card';
import './CardAnimationOverlay.css';

const CardAnimationOverlay = ({ animations = [] }) => {
    if (!animations || animations.length === 0) return null;

    return (
        <div className="card-animation-overlay">
            {animations.map((anim) => {
                const { id, card, startPos, targetPos, startRotation = 0, shouldFlip = false } = anim;

                const midX = (startPos.x + targetPos.x) / 2;
                const midY = Math.min(startPos.y, targetPos.y) - 70;

                const style = {
                    '--start-x': `${startPos.x}px`,
                    '--start-y': `${startPos.y}px`,
                    '--mid-x': `${midX}px`,
                    '--mid-y': `${midY}px`,
                    '--target-x': `${targetPos.x}px`,
                    '--target-y': `${targetPos.y}px`,
                    '--start-rot': `${startRotation}deg`,
                };

                return (
                    <div
                        key={id}
                        className={`flying-card-container ${shouldFlip ? 'flip' : ''}`}
                        style={style}
                    >
                        <div className="flying-card-trail" />
                        <div className="flying-card-inner">
                            <Card color={card.color} number={card.number} />
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default CardAnimationOverlay;
