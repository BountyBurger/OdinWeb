
import React, { useEffect, useState } from 'react';
import './Notification.css';

const Notification = ({ message, onClose, type = 'error' }) => {
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
        if (!message) return;

        const timer = setTimeout(() => {
            handleClose();
        }, 5000);

        return () => clearTimeout(timer);
    }, [message]);

    const handleClose = () => {
        setIsExiting(true);
        setTimeout(() => {
            onClose();
            setIsExiting(false);
        }, 300);
    };

    if (!message) return null;

    return (
        <div className={`notification-container ${type} ${isExiting ? 'exit' : 'enter'}`}>
            <div className="notification-content">
                <div className="notification-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                </div>
                <div className="notification-message">
                    <span className="notification-title">Invalid Play</span>
                    <p>{message}</p>
                </div>
                <button className="notification-close" onClick={handleClose}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                </button>
            </div>
            <div className="notification-progress"></div>
        </div>
    );
};

export default Notification;
