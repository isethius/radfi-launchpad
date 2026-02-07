/**
 * JackpotBanner Component
 * 
 * Casino-style lottery banner with countdown timer and prize display.
 * Creates excitement and gamified feel.
 */

import { useState, useEffect } from 'react';
import { Trophy } from 'lucide-react';

interface JackpotBannerProps {
    jackpotAmountBtc?: number;
    feePercentToJackpot?: number;
}

export function JackpotBanner({
    jackpotAmountBtc = 0.00125,
    feePercentToJackpot = 0.25
}: JackpotBannerProps) {
    const [timeLeft, setTimeLeft] = useState({ hours: 1, minutes: 42, seconds: 8 });

    // Countdown timer
    useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                let { hours, minutes, seconds } = prev;

                if (seconds > 0) {
                    seconds--;
                } else if (minutes > 0) {
                    minutes--;
                    seconds = 59;
                } else if (hours > 0) {
                    hours--;
                    minutes = 59;
                    seconds = 59;
                } else {
                    // Reset to random time between 1-3 hours
                    hours = Math.floor(Math.random() * 3) + 1;
                    minutes = Math.floor(Math.random() * 60);
                    seconds = Math.floor(Math.random() * 60);
                }

                return { hours, minutes, seconds };
            });
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    const formatDigit = (n: number) => n.toString().padStart(2, '0');

    return (
        <div className="jackpot-banner">
            {/* Timer */}
            <div className="flex items-center gap-2">
                <span className="text-text-secondary">🎰</span>
                <span className="text-text-secondary">NEXT WINNER IN</span>
                <div className="flex gap-1">
                    <span className="slot-digit">{formatDigit(timeLeft.hours)[0]}</span>
                    <span className="slot-digit">{formatDigit(timeLeft.hours)[1]}</span>
                    <span className="text-matrix-green mx-0.5">:</span>
                    <span className="slot-digit">{formatDigit(timeLeft.minutes)[0]}</span>
                    <span className="slot-digit">{formatDigit(timeLeft.minutes)[1]}</span>
                    <span className="text-matrix-green mx-0.5">:</span>
                    <span className="slot-digit">{formatDigit(timeLeft.seconds)[0]}</span>
                    <span className="slot-digit">{formatDigit(timeLeft.seconds)[1]}</span>
                </div>
            </div>

            {/* Jackpot Amount */}
            <div className="flex items-center gap-2 text-yellow-400">
                <Trophy className="w-4 h-4" />
                <span>JACKPOT:</span>
                <span className="font-mono font-bold">{jackpotAmountBtc.toFixed(5)} BTC</span>
            </div>

            {/* Fee info */}
            <div className="text-text-muted text-xs">
                {feePercentToJackpot}% of fees → Random trader wins!
            </div>
        </div>
    );
}

export default JackpotBanner;
