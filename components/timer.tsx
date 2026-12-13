"use client";

import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";

type Props = {
  endTime: string;
};

export default function Timer({ endTime }: Props) {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      forceUpdate((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const getTimeLeft = () => {
    const end = new Date(endTime);
    const now = new Date();

    const diff = end.getTime() - now.getTime();

    if (diff <= 0) return "Ended";

    const totalSeconds = Math.floor(diff / 1000);
    const totalMinutes = Math.floor(diff / (1000 * 60));
    const totalHours = Math.floor(diff / (1000 * 60 * 60));

    const seconds = totalSeconds % 60;
    const minutes = totalMinutes % 60;

    if (totalSeconds < 60) return `${seconds}s`;

    if (totalHours < 24) {
      return `${totalHours}h ${minutes}m ${seconds}s`;
    }

    return formatDistanceToNow(end, { addSuffix: true });
  };

  return <span>{getTimeLeft()}</span>;
}