import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

type DonutChartProps = {
  size: number;
  strokeWidth: number;
  segments: { value: number; color: string }[];
  trackColor?: string;
};

export function DonutChart({
  size,
  strokeWidth,
  segments,
  trackColor = '#ECECE8',
}: DonutChartProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1;
  let offset = 0;

  return (
    <View>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        {segments.map((segment) => {
          const length = (segment.value / total) * circumference;
          const dashOffset = circumference - offset;
          offset += length;
          return (
            <Circle
              key={`${segment.color}-${segment.value}`}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={segment.color}
              strokeWidth={strokeWidth}
              fill="transparent"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
        })}
      </Svg>
    </View>
  );
}
