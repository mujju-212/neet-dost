import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, shadow, spacing, typography } from '../../theme/tokens';

/* ─── Pill ─── */
export function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[s.pill, active && s.pillActive]} onPress={onPress} activeOpacity={0.8}>
      <Text style={[s.pillText, active && s.pillTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ─── Year Range Selector ─── */
export function YearRangeSelector({
  years, fromYear, toYear, onFromChange, onToChange,
}: {
  years: number[]; fromYear: number | null; toYear: number | null;
  onFromChange: (y: number | null) => void; onToChange: (y: number | null) => void;
}) {
  const sortedYears = [...years].sort((a, b) => a - b);
  const fromOptions = toYear ? sortedYears.filter((year) => year <= toYear) : sortedYears;
  const toOptions = fromYear ? sortedYears.filter((year) => year >= fromYear) : sortedYears;

  return (
    <View style={s.rangeWrap}>
      <View style={s.rangeCol}>
        <Text style={s.rangeLabel}>From</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={s.pillRow}>
            <Pill label="All" active={!fromYear} onPress={() => onFromChange(null)} />
            {fromOptions.map(y => (
              <Pill key={y} label={String(y)} active={fromYear === y}
                onPress={() => {
                  const next = fromYear === y ? null : y;
                  onFromChange(next);
                  if (next && toYear && toYear < next) onToChange(next);
                }} />
            ))}
          </View>
        </ScrollView>
      </View>
      <View style={s.rangeCol}>
        <Text style={s.rangeLabel}>To</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={s.pillRow}>
            <Pill label="All" active={!toYear} onPress={() => onToChange(null)} />
            {toOptions.map(y => (
              <Pill key={y} label={String(y)} active={toYear === y}
                onPress={() => {
                  const next = toYear === y ? null : y;
                  onToChange(next);
                  if (next && fromYear && fromYear > next) onFromChange(next);
                }} />
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

/* ─── DataTable ─── */
export function DataTable({ headers, rows, grandTotal, onRowPress }: {
  headers: { label: string; width: number; group?: string; groupBg?: string }[];
  rows: (string | number)[][];
  grandTotal?: (string | number)[];
  onRowPress?: (row: (string | number)[], rowIndex: number) => void;
}) {
  const groups = headers.reduce<{ label: string; width: number; bg: string }[]>((acc, h) => {
    const g = h.group ?? '';
    const last = acc[acc.length - 1];
    if (last && last.label === g) last.width += h.width;
    else acc.push({ label: g, width: h.width, bg: h.groupBg ?? 'transparent' });
    return acc;
  }, []);
  const hasGroups = groups.some(g => g.label);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
      <View>
        {hasGroups && (
          <View style={[s.tRow, { borderBottomWidth: 0 }]}>
            {groups.map((g, i) => (
              <View key={i} style={[s.groupCell, { width: g.width, backgroundColor: g.bg }]}>
                <Text style={s.groupText}>{g.label}</Text>
              </View>
            ))}
          </View>
        )}
        <View style={[s.tRow, s.tHeader]}>
          {headers.map((h, i) => <Text key={i} style={[s.tH, { width: h.width }]}>{h.label}</Text>)}
        </View>
        {rows.map((row, ri) => {
          const rowContent = (
            <View style={[s.tRow, onRowPress && s.tRowPressable, ri % 2 === 0 && s.tAlt]}>
              {row.map((cell, ci) => (
                <Text key={ci} style={[s.tD, { width: headers[ci]?.width ?? 50, fontWeight: ci === 0 ? '700' : '400' }]}>{cell}</Text>
              ))}
            </View>
          );

          if (!onRowPress) {
            return <View key={ri}>{rowContent}</View>;
          }

          return (
            <TouchableOpacity key={ri} activeOpacity={0.8} onPress={() => onRowPress(row, ri)}>
              {rowContent}
            </TouchableOpacity>
          );
        })}
        {grandTotal && (
          <View style={[s.tRow, s.tGrand]}>
            {grandTotal.map((cell, ci) => (
              <Text key={ci} style={[s.tD, { width: headers[ci]?.width ?? 50, fontWeight: '800' }]}>{cell}</Text>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  pillActive: { backgroundColor: colors.lime },
  pillText: { fontSize: 11, fontWeight: '600', color: colors.textSoft },
  pillTextActive: { color: colors.black, fontWeight: '700' },
  pillRow: { flexDirection: 'row', gap: 6 },
  rangeWrap: { gap: 8 },
  rangeCol: { gap: 4 },
  rangeLabel: { fontSize: 10, fontWeight: '700', color: colors.textMuted, marginLeft: 2 },
  tRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 7, alignItems: 'center' },
  tRowPressable: { backgroundColor: '#FDFDF9' },
  tHeader: { backgroundColor: '#F5F5F1' },
  tAlt: { backgroundColor: '#FAFAF8' },
  tGrand: { backgroundColor: '#F3F7D7', borderTopWidth: 2, borderTopColor: colors.limeDeep },
  groupCell: { paddingVertical: 5, alignItems: 'center', borderRadius: 4 },
  groupText: { fontSize: 10, fontWeight: '700', color: colors.text },
  tH: { fontSize: 10, fontWeight: '700', color: colors.textSoft, textAlign: 'center', paddingHorizontal: 2 },
  tD: { fontSize: 11, color: colors.text, textAlign: 'center', paddingHorizontal: 2 },
});
