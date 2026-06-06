import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText, Line } from 'react-native-svg';
import { colors } from '../../theme/tokens';

type Props = {
  data: { label: string; values: number[] }[];
  labels: string[];
  segmentColors: string[];
  chartWidth: number;
  title: string;
};

export function StackedBarChart({ data, labels, segmentColors, chartWidth, title }: Props) {
  const H = 200, LP = 36;
  const barW = Math.min(60, (chartWidth - LP) / data.length - 20);
  const gap = ((chartWidth - LP) - barW * data.length) / (data.length + 1);
  const maxVal = Math.max(...data.map(d => d.values.reduce((a, b) => a + b, 0)), 1);

  return (
    <View style={{ marginTop: 12 }}>
      <Text style={s.title}>{title}</Text>
      <View style={s.legendRow}>
        {labels.map((l, i) => (
          <View key={l} style={s.legendItem}>
            <View style={[s.dot, { backgroundColor: segmentColors[i] }]} />
            <Text style={s.legendText}>{l}</Text>
          </View>
        ))}
      </View>
      <View style={{ alignItems: 'center' }}>
        <Svg width={chartWidth} height={H + 30}>
          <Rect x={LP} y={6} width={Math.max(chartWidth - LP - 6, 0)} height={H - 6} rx={18} fill="#FAFAF7" />
          {[0, 0.25, 0.5, 0.75, 1].map(f => (
            <React.Fragment key={f}>
              <Line x1={LP} y1={H - H * f} x2={chartWidth} y2={H - H * f} stroke={colors.border} strokeWidth={0.5} />
              <SvgText x={2} y={H - H * f + 4} fontSize={9} fill={colors.textMuted}>{Math.round(maxVal * f)}</SvgText>
            </React.Fragment>
          ))}
          {data.map((entry, i) => {
            const x = LP + gap + i * (barW + gap);
            let cumY = 0;
            return (
              <React.Fragment key={entry.label}>
                {entry.values.map((val, si) => {
                  const h = (val / maxVal) * H; const y = H - cumY - h; cumY += h;
                  return (
                    <React.Fragment key={si}>
                      <Rect x={x} y={y} width={barW} height={h} rx={8} fill={segmentColors[si]} opacity={0.9} />
                      {h > 14 && <SvgText x={x + barW / 2} y={y + h / 2 + 4} fontSize={9} fill="#fff" textAnchor="middle" fontWeight="bold">{val}</SvgText>}
                    </React.Fragment>
                  );
                })}
                <SvgText x={x + barW / 2} y={H + 16} fontSize={9} fill={colors.textMuted} textAnchor="middle">{entry.label}</SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: 4 },
  legendRow: { flexDirection: 'row', gap: 14, justifyContent: 'center', marginBottom: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 10, color: colors.textMuted },
});
