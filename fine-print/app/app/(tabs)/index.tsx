import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ItemCard } from '@/components/ItemCard';
import { Button, Chip, H1, P } from '@/components/ui';
import { addItems, useItems } from '@/lib/data';
import { AREAS, areaOf, daysLeft, money, sortByWhen, yearly, type Area } from '@/lib/model';
import { sampleItems } from '@/lib/samples';
import { supabase } from '@/lib/supabase';
import { serif, useTheme } from '@/lib/theme';

export default function TodoScreen() {
  const { c, areaColor } = useTheme();
  const { items, loading, error, reload } = useItems();
  const [filter, setFilter] = useState<'all' | Area>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Surface Gmail's forwarding confirmation code, which arrives at the forwarding address.
  useEffect(() => {
    const since = new Date(Date.now() - 2 * 864e5).toISOString();
    supabase.from('inbound_emails').select('note').eq('status', 'gmail_confirmation').gte('received_at', since)
      .order('received_at', { ascending: false }).limit(1)
      .then(({ data }) => setNotice(data?.[0]?.note ?? null));
  }, []);

  const open = useMemo(() => items.filter((x) => x.status === 'open'), [items]);
  const shown = useMemo(() => open.filter((x) => filter === 'all' || areaOf(x) === filter).sort(sortByWhen), [open, filter]);
  const week = open.filter((x) => { const n = daysLeft(x); return n !== null && n <= 7; }).length;
  const overdue = open.filter((x) => { const n = daysLeft(x); return !x.starts_at && n !== null && n < 0; }).length;
  const owed = open.filter((x) => x.dir === 'owed').reduce((a, x) => a + Number(x.amount || 0), 0);
  const cost = open.filter((x) => x.dir === 'cost').reduce((a, x) => a + yearly(x), 0);
  const events = open.filter((x) => { const n = daysLeft(x); return x.starts_at && n !== null && n >= 0 && n <= 7; }).length;
  const counts = open.reduce<Record<string, number>>((a, x) => ({ ...a, [areaOf(x)]: (a[areaOf(x)] ?? 0) + 1 }), {});

  const header = (
    <View>
      <P mute style={{ marginTop: 8 }}>Things that need you in the next 7 days</P>
      <Text style={[s.big, { color: c.ink }]}>
        {week}{overdue ? <Text style={{ fontSize: 20, color: c.mute }}>  {overdue} overdue</Text> : null}
      </Text>
      <View style={[s.stats, { borderTopColor: c.ink }]}>
        {[[money(owed), 'you may be owed'], [money(cost), 'yearly costs you could stop'], [String(events), 'events this week']].map(([v, l], i) => (
          <View key={l} style={[s.stat, i ? { borderLeftWidth: 1, borderLeftColor: c.rule, paddingLeft: 10 } : null]}>
            <Text style={[s.statNum, { color: c.ink }]}>{v}</Text>
            <Text style={{ color: c.mute, fontSize: 12 }}>{l}</Text>
          </View>
        ))}
      </View>
      {notice ? (
        <View style={[s.banner, { backgroundColor: c.pale }]}><P>{notice}</P></View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 20, marginBottom: 4 }}>
        <Chip label={`All ${open.length}`} on={filter === 'all'} onPress={() => setFilter('all')} />
        {(Object.keys(AREAS) as Area[]).map((a) => (
          <Chip key={a} label={`${AREAS[a]} ${counts[a] ?? 0}`} color={areaColor(a)} on={filter === a} onPress={() => setFilter(a)} />
        ))}
      </ScrollView>
      {error ? <P style={{ color: c.red }}>{error}</P> : null}
    </View>
  );

  const empty = loading ? undefined : items.length === 0 ? (
    <View style={[s.empty, { backgroundColor: c.pale }]}>
      <H1>Nothing tracked yet</H1>
      <P style={{ marginBottom: 14 }}>Set up your forwarding address and Fine Print finds the trials about to charge you, the rental car due back, the cabin balance, the follow-up you promised, and every practice and game.</P>
      <View style={{ gap: 8 }}>
        <Button label="Set up email forwarding" onPress={() => router.push('/settings')} />
        <Button label="Try it with sample items" ghost onPress={() => addItems(sampleItems()).catch(() => {})} />
      </View>
    </View>
  ) : (
    <P mute style={{ marginTop: 16 }}>You're caught up. Nothing open here needs you.</P>
  );

  return (
    <FlatList
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 18, paddingBottom: 48 }}
      data={shown}
      keyExtractor={(x) => x.id}
      renderItem={({ item }) => <ItemCard x={item} />}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
    />
  );
}

const s = StyleSheet.create({
  big: { fontFamily: serif, fontWeight: '600', fontSize: 76, lineHeight: 82 },
  stats: { flexDirection: 'row', borderTopWidth: 2, marginTop: 10 },
  stat: { flex: 1, paddingTop: 10, paddingRight: 8 },
  statNum: { fontFamily: serif, fontWeight: '600', fontSize: 22 },
  banner: { padding: 14, marginTop: 16 },
  empty: { padding: 20, marginTop: 12 },
});
