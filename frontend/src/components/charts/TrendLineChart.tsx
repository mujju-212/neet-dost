import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { colors, typography } from '../../theme/tokens';
import type { TrendSeries } from '../../types';

type TrendLineChartProps = {
  years: number[];
  lines: TrendSeries[];
  chartWidth?: number;
};

function buildPath(values: number[], width: number, height: number, padding: number) {
  const min = 0;
  const max = Math.max(...values, 6);
  const range = max - min || 1;
  const stepX = values.length > 1 ? (width - padding * 2) / (values.length - 1) : width;

  return values
    .map((value, index) => {
      const x = padding + index * stepX;
      const y = height - padding - ((value - min) / range) * (height - padding * 2);
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

export function TrendLineChart({ years, lines, chartWidth = 320 }: TrendLineChartProps) {
  const width = chartWidth;
  const height = 170;
  const padding = 24;
  const maxValue = Math.max(...lines.flatMap((line) => line.values), 4);
  const tickValues = Array.from({ length: Math.min(Math.max(maxValue, 4), 6) + 1 }, (_, index) => index);

  return (
    <View>
      <Svg width={width} height={height}>
        {tickValues.map((tick, index) => {
          const y = height - padding - ((tick - 0) / Math.max(maxValue, 1)) * (height - padding * 2);
          return (
            <React.Fragment key={`grid-${tick}`}>
              <Line
                x1={padding}
                x2={width - padding}
                y1={y}
                y2={y}
                stroke={index === 0 ? '#E8E8E3' : '#F0F0ED'}
                strokeWidth={1}
              />
              <SvgTextLabel x={6} y={y + 4}>{tick}</SvgTextLabel>
            </React.Fragment>
          );
        })}

        {lines.map((line) => (
          <Path
            key={line.label}
            d={buildPath(line.values, width, height, padding)}
            fill="none"
            stroke={line.color}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {lines.map((line) => {
          const stepX = line.values.length > 1 ? (width - padding * 2) / (line.values.length - 1) : 0;
          return line.values.map((value, index) => {
            const x = padding + index * stepX;
            const y = height - padding - (value / Math.max(maxValue, 1)) * (height - padding * 2);
            return <Circle key={`${line.label}-${index}`} cx={x} cy={y} r={index === line.values.length - 1 ? 4 : 3} fill={line.color} />;
          });
        })}
      </Svg>

      <View style={styles.xAxis}>
        {years.map((year) => (
          <Text key={year} style={styles.axisLabel}>
            {String(year).slice(-2)}
          </Text>
        ))}
      </View>

      <View style={styles.legend}>
        {lines.map((line) => (
          <View key={line.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: line.color }]} />
            <Text style={styles.legendText}>{line.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function SvgTextLabel({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return (
    <SvgText
      x={x}
      y={y}
      fontSize={9}
      fill={colors.textMuted}
    >
      {children}
    </SvgText>
  );
}

const styles = StyleSheet.create({
  xAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingHorizontal: 14,
  },
  axisLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  legend: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  legendText: {
    fontSize: typography.caption,
    color: colors.textSoft,
  },
});
