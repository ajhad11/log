import { useEffect, useState } from 'react';

export const useCountdown = (targetIsoString) => {
  const [timeLeft, setTimeLeft] = useState('--:--');

  useEffect(() => {
    if (!targetIsoString) return;

    const update = () => {
      const target = new Date(targetIsoString).getTime();
      const now = Date.now();
      const diff = Math.max(0, Math.floor((target - now) / 1000));
      const mins = String(Math.floor(diff / 60)).padStart(2, '0');
      const secs = String(diff % 60).padStart(2, '0');
      setTimeLeft(`${mins}m ${secs}s`);
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [targetIsoString]);

  return timeLeft;
};
