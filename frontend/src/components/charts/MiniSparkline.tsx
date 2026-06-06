import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

type MiniSparklineProps = {
  values: number[];
  color: string;
  width: number;
  height: number;
  strokeWidth?: number;
  area?: boolean;
  showEndpoint?: boolean;
};

function buildLinePath(values: number[], width: number, height: number) {
  if (!values.length) {
    return '';
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = values.length > 1 ? width / (values.length - 1) : width;

  return values
    .map((value, index) => {
      const x = index * stepX;
      const y = height - ((value - min) / range) * height;
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

function buildAreaPath(values: number[], width: number, height: number) {
  if (!values.length) {
    return '';
  }

  const linePath = buildLinePath(values, width, height);
  return `${linePath} L ${width} ${height} L 0 ${height} Z`;
}

export function MiniSparkline({
  values,
  color,
  width,
  height,
  strokeWidth = 2.5,
  area = false,
  showEndpoint = false,
}: MiniSparklineProps) {
  const linePath = buildLinePath(values, width, height - 4);
  const areaPath = buildAreaPath(values, width, height - 4);
  const lastValue = values[values.length - 1] ?? 0;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const endY = (height - 4) - ((lastValue - min) / range) * (height - 4);

  return (
    <Svg width={width} height={height}>
      {area ? (
        <>
          <Defs>
            <LinearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <Stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </LinearGradient>
          </Defs>
          <Path d={areaPath} fill="url(#sparkFill)" />
        </>
      ) : null}
      <Path d={linePath} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      {showEndpoint ? <Circle cx={width - 4} cy={endY} r={4} fill={color} stroke="#fff" strokeWidth={2} /> : null}
    </Svg>
  );
}
