import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';

const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const HOURS_12 = Array.from({ length: 12 }, (_, idx) => idx + 1);
const MINUTES_60 = Array.from({ length: 60 }, (_, idx) => idx);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseIso(iso: string): { year: number; month0: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y || 2026, month0: (m || 1) - 1, day: d || 1 };
}

function addDaysIso(iso: string, delta: number): string {
  const { year, month0, day } = parseIso(iso);
  const dt = new Date(Date.UTC(year, month0, day + delta));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function formatDateButtonLabel(iso: string | null, todayIso: string): string {
  if (!iso) {
    return 'Elegir fecha';
  }
  if (iso === todayIso) {
    return 'Hoy';
  }
  if (iso === addDaysIso(todayIso, 1)) {
    return 'Mañana';
  }
  const { year, month0, day } = parseIso(iso);
  const todayYear = parseIso(todayIso).year;
  const suffix = year !== todayYear ? ` ${year}` : '';
  return `${day} de ${MONTHS_ES[month0]}${suffix}`;
}

function parse24hTo12h(hhmm: string | null): {
  hour12: number;
  minute: number;
  period: 'AM' | 'PM';
} {
  const match = /^(\d{1,2}):(\d{2})/.exec((hhmm ?? '').trim());
  if (!match) {
    return { hour12: 7, minute: 0, period: 'AM' };
  }
  const h24 = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

function to24hString(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = hour12 % 12;
  if (period === 'PM') {
    h24 += 12;
  }
  return `${pad2(h24)}:${pad2(minute)}`;
}

function format12hDisplay(hhmm: string | null): string {
  if (!hhmm) {
    return 'Sin hora';
  }
  const { hour12, minute, period } = parse24hTo12h(hhmm);
  return `${hour12}:${pad2(minute)} ${period === 'AM' ? 'a. m.' : 'p. m.'}`;
}

export interface DatePickerFieldProps {
  label?: string;
  value: string | null;
  todayIso: string;
  allowNoDate?: boolean;
  onChange: (nextIso: string | null) => void;
}

/**
 * Cross-platform visual date picker with quick presets (Hoy, Mañana, optional Sin fecha)
 * and a collapsible Mon–Sun mini-calendar grid.
 */
export function DatePickerField({
  label = 'Fecha',
  value,
  todayIso,
  allowNoDate = false,
  onChange,
}: DatePickerFieldProps) {
  const { colors } = useTheme();
  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  const initialAnchor = parseIso(value ?? todayIso);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialAnchor.year);
  const [viewMonth0, setViewMonth0] = useState(initialAnchor.month0);

  const monthCells = useMemo(() => {
    const first = new Date(Date.UTC(viewYear, viewMonth0, 1));
    const leading = (first.getUTCDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth0 + 1, 0)).getUTCDate();
    const total = Math.ceil((leading + daysInMonth) / 7) * 7;

    return Array.from({ length: total }, (_, idx) => {
      const dt = new Date(Date.UTC(viewYear, viewMonth0, 1 - leading + idx));
      const iso = `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
      return {
        iso,
        day: dt.getUTCDate(),
        inMonth: dt.getUTCMonth() === viewMonth0,
        isToday: iso === todayIso,
      };
    });
  }, [viewYear, viewMonth0, todayIso]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth0 + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth0(dt.getUTCMonth());
  };

  const monthHeading = `${MONTHS_ES[viewMonth0].charAt(0).toUpperCase()}${MONTHS_ES[viewMonth0].slice(1)} ${viewYear}`;
  const isCustomDate = Boolean(value && value !== todayIso && value !== tomorrowIso);

  return (
    <View style={styles.container}>
      <AppText variant="label">{label}</AppText>

      <View style={styles.chipRow}>
        <Button
          label="Hoy"
          variant={value === todayIso ? 'primary' : 'secondary'}
          onPress={() => {
            onChange(todayIso);
            setCalendarOpen(false);
          }}
        />
        <Button
          label="Mañana"
          variant={value === tomorrowIso ? 'primary' : 'secondary'}
          onPress={() => {
            onChange(tomorrowIso);
            setCalendarOpen(false);
          }}
        />
        <Button
          label={isCustomDate ? formatDateButtonLabel(value, todayIso) : 'Calendario'}
          variant={calendarOpen || isCustomDate ? 'primary' : 'secondary'}
          icon={
            <Calendar
              size={tokens.icon.size.sm}
              color={
                calendarOpen || isCustomDate ? colors['text-on-brand'] : colors['text-primary']
              }
            />
          }
          onPress={() => {
            if (!calendarOpen && value) {
              const parsed = parseIso(value);
              setViewYear(parsed.year);
              setViewMonth0(parsed.month0);
            }
            setCalendarOpen((prev) => !prev);
          }}
        />
        {allowNoDate ? (
          <Button
            label="Sin fecha"
            variant={value === null ? 'primary' : 'secondary'}
            onPress={() => {
              onChange(null);
              setCalendarOpen(false);
            }}
          />
        ) : null}
      </View>

      {calendarOpen ? (
        <View
          style={[
            styles.pickerBox,
            { backgroundColor: colors.surface, borderColor: colors['border-subtle'] },
          ]}
        >
          <View style={styles.calendarHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mes anterior"
              onPress={() => shiftMonth(-1)}
              style={styles.navBtn}
            >
              <ChevronLeft size={18} color={colors['text-primary']} />
            </Pressable>
            <AppText variant="label">{monthHeading}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mes siguiente"
              onPress={() => shiftMonth(1)}
              style={styles.navBtn}
            >
              <ChevronRight size={18} color={colors['text-primary']} />
            </Pressable>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAYS_SHORT.map((wd) => (
              <View key={wd} style={styles.weekdayCell}>
                <AppText variant="caption" tone="tertiary">
                  {wd}
                </AppText>
              </View>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {monthCells.map((cell) => {
              const selected = cell.iso === value;
              return (
                <Pressable
                  key={cell.iso}
                  accessibilityRole="button"
                  accessibilityLabel={cell.iso}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onChange(cell.iso);
                    setCalendarOpen(false);
                  }}
                  style={[
                    styles.dayCell,
                    {
                      backgroundColor: selected
                        ? colors.brand
                        : cell.isToday
                          ? colors['brand-subtle']
                          : 'transparent',
                    },
                  ]}
                >
                  <AppText
                    variant={selected || cell.isToday ? 'label' : 'body-sm'}
                    tone={
                      selected
                        ? 'onBrand'
                        : cell.isToday
                          ? 'brand'
                          : cell.inMonth
                            ? 'primary'
                            : 'tertiary'
                    }
                  >
                    {cell.day}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

export interface TimePickerFieldProps {
  label?: string;
  helperText?: string;
  value: string | null;
  allowClear?: boolean;
  onChange: (nextHHMM: string | null) => void;
}

/**
 * Cross-platform 12-hour visual time selector (hours 1–12, minutes 00–59, a. m. / p. m.)
 * emitting canonical 24-hour HH:mm strings without manual text entry.
 */
export function TimePickerField({
  label = 'Hora',
  helperText,
  value,
  allowClear = true,
  onChange,
}: TimePickerFieldProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  const parsed = parse24hTo12h(value);

  const updateParts = (next: { hour12?: number; minute?: number; period?: 'AM' | 'PM' }) => {
    const h = next.hour12 ?? parsed.hour12;
    const m = next.minute ?? parsed.minute;
    const p = next.period ?? parsed.period;
    onChange(to24hString(h, m, p));
  };

  return (
    <View style={styles.container}>
      <AppText variant="label">{label}</AppText>

      <View style={styles.timeTriggerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${format12hDisplay(value)}`}
          onPress={() => {
            if (!open && !value) {
              onChange(to24hString(parsed.hour12, parsed.minute, parsed.period));
            }
            setOpen((prev) => !prev);
          }}
          style={[
            styles.timeTrigger,
            {
              backgroundColor: colors.surface,
              borderColor: open ? colors.brand : colors['border-subtle'],
            },
          ]}
        >
          <Clock size={tokens.icon.size.sm} color={colors['brand-text']} />
          <AppText variant="body" tone={value ? 'primary' : 'tertiary'}>
            {format12hDisplay(value)}
          </AppText>
        </Pressable>

        {allowClear && value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quitar hora"
            onPress={() => {
              onChange(null);
              setOpen(false);
            }}
            style={[
              styles.clearBtn,
              { backgroundColor: colors.surface, borderColor: colors['border-subtle'] },
            ]}
          >
            <X size={16} color={colors['text-secondary']} />
          </Pressable>
        ) : null}
      </View>

      {helperText ? (
        <AppText variant="caption" tone="tertiary">
          {helperText}
        </AppText>
      ) : null}

      {open ? (
        <View
          style={[
            styles.pickerBox,
            { backgroundColor: colors.surface, borderColor: colors['border-subtle'] },
          ]}
        >
          <View style={styles.timeColumns}>
            {/* Column 1: 12 hours */}
            <View style={styles.timeColumn}>
              <AppText variant="caption" tone="tertiary" style={styles.colHeader}>
                HORA
              </AppText>
              <ScrollView style={styles.wheelList} nestedScrollEnabled>
                {HOURS_12.map((h) => {
                  const selected = Boolean(value) && parsed.hour12 === h;
                  return (
                    <Pressable
                      key={h}
                      accessibilityRole="button"
                      onPress={() => updateParts({ hour12: h })}
                      style={[
                        styles.wheelOption,
                        { backgroundColor: selected ? colors.brand : 'transparent' },
                      ]}
                    >
                      <AppText
                        variant={selected ? 'body-strong' : 'body-sm'}
                        tone={selected ? 'onBrand' : 'primary'}
                      >
                        {h}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Column 2: 60 minutes */}
            <View style={styles.timeColumn}>
              <AppText variant="caption" tone="tertiary" style={styles.colHeader}>
                MIN
              </AppText>
              <ScrollView style={styles.wheelList} nestedScrollEnabled>
                {MINUTES_60.map((m) => {
                  const selected = Boolean(value) && parsed.minute === m;
                  return (
                    <Pressable
                      key={m}
                      accessibilityRole="button"
                      onPress={() => updateParts({ minute: m })}
                      style={[
                        styles.wheelOption,
                        { backgroundColor: selected ? colors.brand : 'transparent' },
                      ]}
                    >
                      <AppText
                        variant={selected ? 'body-strong' : 'body-sm'}
                        tone={selected ? 'onBrand' : 'primary'}
                      >
                        {pad2(m)}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Column 3: AM / PM */}
            <View style={styles.periodColumn}>
              <AppText variant="caption" tone="tertiary" style={styles.colHeader}>
                PERÍODO
              </AppText>
              <View style={styles.periodButtons}>
                {(['AM', 'PM'] as const).map((period) => {
                  const selected = Boolean(value) && parsed.period === period;
                  return (
                    <Pressable
                      key={period}
                      accessibilityRole="button"
                      onPress={() => updateParts({ period })}
                      style={[
                        styles.periodOption,
                        {
                          backgroundColor: selected ? colors.brand : colors['surface-sunken'],
                          borderColor: selected ? colors.brand : colors['border-subtle'],
                        },
                      ]}
                    >
                      <AppText
                        variant={selected ? 'label' : 'body-sm'}
                        tone={selected ? 'onBrand' : 'primary'}
                      >
                        {period === 'AM' ? 'a. m.' : 'p. m.'}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={styles.pickerFooter}>
            <Button label="Listo" variant="secondary" onPress={() => setOpen(false)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['2'],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  pickerBox: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['3'],
    gap: tokens.space['2'],
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayCell: {
    width: '14.285%',
    alignItems: 'center',
    paddingVertical: tokens.space['1'],
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    height: 38,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeTriggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  timeTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    minHeight: tokens.layout.minTouchTarget,
    paddingHorizontal: tokens.space['3'],
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
  },
  clearBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeColumns: {
    flexDirection: 'row',
    gap: tokens.space['2'],
  },
  timeColumn: {
    flex: 1,
    gap: tokens.space['1'],
  },
  periodColumn: {
    flex: 1,
    gap: tokens.space['1'],
  },
  colHeader: {
    textAlign: 'center',
  },
  wheelList: {
    maxHeight: 168,
  },
  wheelOption: {
    height: 36,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodButtons: {
    gap: tokens.space['2'],
    paddingTop: tokens.space['1'],
  },
  periodOption: {
    minHeight: 44,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerFooter: {
    alignItems: 'flex-end',
  },
});
