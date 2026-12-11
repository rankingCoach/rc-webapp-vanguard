import React from 'react';
import styles from './DotsChart.module.scss';

interface DotsChartProps {
  percentage: number;
}

export const DotsChart = ({ percentage }: DotsChartProps) => {
  const totalDots = 100;
  const filledDots = Math.round((percentage / 100) * totalDots);

  return (
    <div className={styles.dotsChart}>
      {Array.from({ length: totalDots }, (_, index) => (
        <div key={index} className={index < filledDots ? styles.dotsChartDotFilled : styles.dotsChartDotEmpty} />
      ))}
    </div>
  );
};
