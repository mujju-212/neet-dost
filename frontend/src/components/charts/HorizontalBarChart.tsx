import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText, Line } from 'react-native-svg';
import { colors } from '../../theme/tokens';

type Item = { label: string; value: number };

type HorizontalBarChartProps = {
  data: Item[];
  title: string;
  chartWidth: number;
  barColor?: string;
  maxValue?: number;
  tickValues?: number[];
  formatValue?: (value: number) => string;
};

export function HorizontalBarChart({
  data,
  title,
  chartWidth,
  barColor,
  maxValue,
  tickValues,
  formatValue,
}: HorizontalBarChartProps) {
  const maxVal = Math.max(maxValue ?? Math.max(...data.map(d => d.value), 1), 1);
  const H = data.length * 28 + 30;
  const LP = 150, RP = 54;
  const barArea = chartWidth - LP - RP;
  const fill = barColor ?? '#6B8EC2';
  const ticks = tickValues ?? [0, 5, 10, 15, 20, 25].filter(v => v <= maxVal + 5);

  return (
    <View style={{ marginTop: 12 }}>
      <Text style={s.title}>{title}</Text>
      <Svg width={chartWidth} height={H}>
        {data.map((item, i) => {
          const y = i * 28 + 10;
          const w = (item.value / maxVal) * barArea;
          return (
            <React.Fragment key={item.label}>
              <SvgText x={LP - 8} y={y + 14} fontSize={9} fill={colors.textMuted} textAnchor="end">{item.label}</SvgText>
              <Rect x={LP} y={y + 2} width={barArea} height={18} rx={9} fill="#F3F3EE" />
              <Rect x={LP} y={y + 2} width={w} height={18} rx={9} fill={fill} opacity={0.88} />
              <SvgText x={LP + barArea + 6} y={y + 14} fontSize={9} fill={colors.text} fontWeight="bold">
                {formatValue ? formatValue(item.value) : item.value}
              </SvgText>
            </React.Fragment>
          );
        })}
        {ticks.map((v: number) => {
          const x = LP + (v / maxVal) * barArea;
          return <Line key={v} x1={x} y1={0} x2={x} y2={H} stroke={colors.border} strokeWidth={0.3} />;
        })}
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: 4 },
});
