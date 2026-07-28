
import React from 'react';
import './Card.css';

const Card = ({ color, number, isSelected, onClick }) => {
    return (
        <div
            className={`card card-${color} ${isSelected ? 'selected' : ''}`}
            onClick={onClick}
        >
            <div className="card-corner top-left">
                <span className="card-number">{number}</span>
            </div>
            <div className="card-center">
                <span className="card-number-large">{number}</span>
            </div>
            <div className="card-corner bottom-right">
                <span className="card-number">{number}</span>
            </div>
        </div>
    );
};

export default Card;
